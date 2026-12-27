// `npm run check` runs its stages side by side (scripts/gate.ts), and must fail when any of them does. GitHub runs it in
// shares, which together must be all of it, and its `gate` must pass only when every share has.

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { TestSpecification } from 'vitest/node';
import { parse } from 'yaml';
import { sideBySide, stages } from '../scripts/gate.ts';
import { LongestFirst, SECONDS, SPAWNING } from './sequencer.ts';

const stage = (name: string, code: string) => ({ name, args: ['-e', code] });
/** Says it has started, waits, and ends. */
const slow = (name: string, exit = 0) => stage(name, `console.log('${name} starts'); setTimeout(() => { console.log('${name} ends'); process.exitCode = ${exit}; }, 300)`);
const runAll = async (...stages: ReturnType<typeof stage>[]) => {
  let output = '';
  const failed = await sideBySide(stages, (chunk) => { output += chunk; });
  return { failed, output: output.trim().split('\n') };
};

describe('stages run side by side', () => {
  it('print one after another, in the order given, whichever ends first', async () => {
    expect(await runAll(slow('one'), stage('two', "console.log('two')"), slow('three'))).toEqual({
      failed: [], output: ['one starts', 'one ends', 'two', 'three starts', 'three ends'],
    });
  });

  it('are named when they fail, and stop no other', async () => {
    const { failed, output } = await runAll(stage('one', "console.error('broken'); process.exitCode = 2"), slow('two'), slow('three', 1));
    expect(failed).toEqual(['one', 'three']);
    expect(output).toEqual(['broken', 'two starts', 'two ends', 'three starts', 'three ends']);
  });

  it('fail when a signal stops them', async () => {
    expect((await runAll(stage('one', "process.kill(process.pid, 'SIGKILL')"))).failed).toEqual(['one']);
  });
});

const files = readdirSync('tests', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.test.ts')).map((file) => file.replaceAll('\\', '/'));
const share = async (index: number, count: number) => {
  const specs = files.map((file) => ({ moduleId: `/repo/tests/${file}` }) as TestSpecification);
  const sequencer = new LongestFirst({ config: { shard: { index, count } } } as never);
  return (await sequencer.shard(specs)).map(({ moduleId }) => moduleId.slice('/repo/tests/'.length));
};

describe('the shares of a run', () => {
  it('hold every test file once between them, however many there are', async () => {
    for (let count = 1; count <= 8; count++) {
      const shares = await Promise.all(Array.from({ length: count }, (_, at) => share(at + 1, count)));
      expect(shares.flat().sort()).toEqual([...files].sort());
    }
  });

  it('are weighed by files that exist', () => {
    expect([...Object.keys(SECONDS), ...SPAWNING].filter((name) => !files.includes(`${name}.test.ts`))).toEqual([]);
  });

  it('run scripts/check.ts in one of them, and their part of the tests in each', () => {
    const [checks, tests] = stages([]);
    expect([checks.args.at(-1), tests.args.slice(1)]).toEqual(['scripts/check.ts', ['run']]);
    expect(stages(['--shard=1/3'])).toEqual([checks, { name: 'tests', args: [...tests.args, '--shard=1/3'] }]);
    for (const at of [2, 3]) expect(stages([`--shard=${at}/3`])).toEqual([{ name: 'tests', args: [...tests.args, `--shard=${at}/3`] }]);
  });

  it('are refused when named wrongly, rather than run as something else', () => {
    for (const args of [['--shard=0/3'], ['--shard=4/3'], ['--shard=2'], ['--shard', '2/3'], ['tests'], ['--shard=1/3', 'tests']]) {
      expect(() => stages(args)).toThrow('npm run check takes');
    }
  });
});

interface Job { needs?: unknown; if?: string; strategy?: unknown; steps: { run?: string; env?: Record<string, string>; if?: string }[]; [key: string]: unknown }

describe("GitHub's gate", () => {
  const { jobs } = parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as { jobs: Record<string, Job> };

  it('has a job for every share it splits the check into', () => {
    const { matrix } = jobs.share.strategy as { matrix: { share: number[] } };
    // Nothing beside `share`: an `exclude` would take a share away and leave the count.
    expect(Object.keys(matrix)).toEqual(['share']);
    expect(matrix.share).toEqual(matrix.share.map((_, at) => at + 1));
    expect(jobs.share.steps.at(-1)).toEqual({ name: 'Check', run: 'npm run check -- --shard=${{ matrix.share }}/${{ strategy.job-total }}' });
    expect(jobs.share.if).toBe("${{ !cancelled() && needs.classify.outputs.docs-only != 'true' }}");
    expect(JSON.stringify(jobs)).not.toContain('continue-on-error');
  });

  it('always reports, on every job before it', () => {
    expect(Object.keys(jobs)).toEqual(['classify', 'share', 'gate']);
    expect(jobs.gate.needs).toEqual(['classify', 'share']);
    // A job that GitHub skips counts as passed, so this one is never skipped.
    expect(jobs.gate.if).toBe('${{ always() }}');
    expect(jobs.gate.steps).toHaveLength(1);
    expect(jobs.gate.steps[0].if).toBeUndefined();
    expect(jobs.gate.steps[0].env).toEqual({
      CLASSIFY: '${{ needs.classify.result }}',
      DOCS_ONLY: '${{ needs.classify.outputs.docs-only }}',
      SHARES: '${{ needs.share.result }}',
    });
  });

  it('passes only when every share passed, or the change is docs alone', () => {
    const results = ['success', 'failure', 'cancelled', 'skipped', ''];
    const passed: string[] = [];
    for (const CLASSIFY of results) {
      for (const SHARES of results) {
        for (const DOCS_ONLY of ['true', 'false', '']) {
          // As GitHub runs a step: bash, stopping at the first command that fails.
          const { status } = spawnSync('bash', ['-eo', 'pipefail', '-c', jobs.gate.steps[0].run!], { env: { ...process.env, CLASSIFY, SHARES, DOCS_ONLY } });
          if (status === 0) passed.push([CLASSIFY, SHARES, DOCS_ONLY].join());
        }
      }
    }
    expect(passed).toEqual(['success,success,true', 'success,success,false', 'success,success,', 'success,skipped,true']);
  });
});
