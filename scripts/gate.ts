// `npm run check`, the gate: the typecheck, then scripts/check.ts and the tests side by side. The checks take one
// core and the tests take the rest, so neither waits for the other. The tests' output is held until the checks have
// printed theirs. Both always run to the end, so one run shows every failure.
// GitHub runs it in shares, each a job of its own (.github/workflows/ci.yml): every share typechecks and runs its part
// of the tests, and the first runs scripts/check.ts too. All the shares together are `npm run check`.
//   npm run check
//   npm run check -- --shard=2/4

import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export interface Stage {
  name: string;
  /** What `node` runs: a script and its arguments. */
  args: string[];
}

/** Runs one stage, passing each piece of its output to `print`, and gives its exit code. */
function run({ args }: Stage, print: (chunk: Buffer) => void): Promise<number> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.stdout.isTTY && !process.env.NO_COLOR ? { FORCE_COLOR: '1', ...process.env } : process.env,
    });
    child.stdout.on('data', print);
    child.stderr.on('data', print);
    child.on('error', fail);
    // A stage that a signal stopped has no exit code, and has not passed.
    child.on('close', (code) => done(code ?? 1));
  });
}

/** Runs stages at once and writes the output of each in turn, live once those before it have ended. Gives the names of those that failed. */
export async function sideBySide(stages: Stage[], write: (chunk: Buffer) => unknown): Promise<string[]> {
  let shown = 0;
  const held: Buffer[][] = stages.map(() => []);
  const ended = stages.map(() => false);
  const flush = () => {
    for (; shown < stages.length; shown++) {
      for (const chunk of held[shown].splice(0)) write(chunk);
      if (!ended[shown]) return;
    }
  };
  const codes = await Promise.all(stages.map(async (stage, index) => {
    const code = await run(stage, (chunk) => {
      held[index].push(chunk);
      flush();
    });
    ended[index] = true;
    flush();
    return code;
  }));
  return stages.filter((_, index) => codes[index] !== 0).map(({ name }) => name);
}

/** What runs once the code typechecks: all of it, or the part of it that one share of `count` holds. */
export function stages(args: string[]): Stage[] {
  const share = /^--shard=([1-9]\d*)\/([1-9]\d*)$/.exec(args[0] ?? '');
  // An argument not understood must not quietly run less, or other, than was asked.
  if (args.length > 0 && (args.length > 1 || !share || Number(share[1]) > Number(share[2]))) {
    throw new Error(`npm run check takes nothing, or --shard=<share>/<count>, not "${args.join(' ')}"`);
  }
  const checks = { name: 'checks', args: ['--experimental-strip-types', '--no-warnings', 'scripts/check.ts'] };
  const tests = { name: 'tests', args: [join(root, 'node_modules', 'vitest/vitest.mjs'), 'run', ...args] };
  return !share || share[1] === '1' ? [checks, tests] : [tests];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const after = stages(process.argv.slice(2));
  const write = (chunk: Buffer) => process.stdout.write(chunk);
  let failed = await sideBySide([{ name: 'types', args: [join(root, 'node_modules', 'typescript/bin/tsc'), '--noEmit'] }], write);
  // Nothing else is worth running on code that does not typecheck.
  if (failed.length === 0) {
    failed = await sideBySide(after, write);
  }
  if (failed.length > 0) console.log(`\nFailed: ${failed.join(', ')}.`);
  process.exitCode = failed.length > 0 ? 1 : 0;
}
