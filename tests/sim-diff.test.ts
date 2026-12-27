// The Markdown a pull request pastes when the recorded matches change
// (docs/workflow.md "Versioned surfaces").

import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { diffRecords } from '../scripts/sim-diff.ts';

interface Change { version?: string; seed?: string; decisions?: number; logHash?: string; outcome?: Record<string, unknown> }
const record = (ruleset: string, scenario: string, change: Change = {}) => ({
  ruleset, version: '0.1.0', scenario, seed: '1', outcome: { result: 'win', winner: 'red' }, decisions: 5, logHash: 'aaaa', ...change,
});
const file = (...records: object[]): string => records.map((one) => JSON.stringify(one)).join('\n') + '\n';

describe('the difference between two sets of recorded matches', () => {
  it('says so when nothing changed', () => {
    const same = file(record('go', 'small'));
    expect(diffRecords(same, same)).toBe('No recorded match changed.\n');
  });

  it('counts the records that changed, apart from those that differ in more than version and hash', () => {
    const before = file(record('go', 'small'), record('go', 'small', { seed: '2' }), record('chess', 'std'));
    const after = file(
      record('go', 'small', { version: '0.2.0', logHash: 'bbbb' }),
      record('go', 'small', { version: '0.2.0', logHash: 'cccc', seed: '2', outcome: { result: 'draw' }, decisions: 9 }),
      record('chess', 'std'),
    );
    // Outcomes are listed by name, not by count, so the two columns line up.
    expect(diffRecords(before, after)).toBe([
      '2 of 3 recorded matches changed.',
      '',
      '| Scenario | Version | Changed | In more than version and hash |',
      '|---|---|---|---|',
      '| `go/small` | 0.1.0 → 0.2.0 | 2 of 2 | 1 |',
      '',
      '| Outcomes | Before | After |',
      '|---|---|---|',
      '| `go/small` | win: red 2 | draw 1, win: red 1 |',
      '',
    ].join('\n'));
  });

  it('leaves out the outcomes when only versions and hashes changed', () => {
    const text = diffRecords(file(record('go', 'small')), file(record('go', 'small', { logHash: 'bbbb' })));
    expect(text).toContain('| `go/small` | 0.1.0 | 1 of 1 | 0 |');
    expect(text).not.toContain('Outcomes');
  });

  it('counts a scenario that was added or removed', () => {
    const text = diffRecords(file(record('old', 'one')), file(record('new', 'one'), record('new', 'one', { seed: '2' })));
    expect(text).toContain('3 of 3 recorded matches changed.');
    expect(text).toContain('| `old/one` | removed | 1 of 1 | 1 |');
    expect(text).toContain('| `new/one` | new, 0.1.0 | 2 of 2 | 2 |');
    expect(text).toContain('| `old/one` | win: red 1 | none |');
    expect(text).toContain('| `new/one` | none | win: red 2 |');
  });

  it('does not count the order of keys, or of records, as a change', () => {
    const one = record('go', 'small');
    const reversed = Object.fromEntries(Object.entries(one).reverse());
    const two = record('go', 'small', { seed: '2' });
    expect(diffRecords(file(one, two), file(two, reversed))).toBe('No recorded match changed.\n');
  });
});

describe('npm run sim:diff', () => {
  const run = (base: string) => spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/sim-diff.ts', base], { encoding: 'utf8' });

  it('compares the working tree with the commit it is given', () => {
    const { status, stdout } = run('HEAD');
    expect(status).toBe(0);
    expect(stdout).toMatch(/recorded match/);
  });

  it('compares a file per ruleset, new, changed, or gone, with a base of files or of the single file', () => {
    const repoRoot = fileURLToPath(new URL('..', import.meta.url));
    const dir = mkdtempSync(join(tmpdir(), 'core-sim-diff-'));
    const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, stdio: 'pipe' });
    const write = (path: string, ...records: object[]) => writeFileSync(join(dir, path), file(...records), 'utf8');
    const diff = (base: string) => execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'scripts/sim-diff.ts', base], { cwd: dir, encoding: 'utf8' });
    try {
      mkdirSync(join(dir, 'scripts'));
      mkdirSync(join(dir, 'data'));
      for (const script of ['sim-diff.ts', 'measure.ts']) copyFileSync(join(repoRoot, 'scripts', script), join(dir, 'scripts', script));
      cpSync(join(repoRoot, 'src'), join(dir, 'src'), { recursive: true });
      copyFileSync(join(repoRoot, 'package.json'), join(dir, 'package.json'));
      symlinkSync(join(repoRoot, 'node_modules'), join(dir, 'node_modules'));
      git('init', '-q');
      write('data/matches.jsonl', record('go', 'small'), record('old', 'one'));
      git('add', 'data');
      git('commit', '-qm', 'single');

      rmSync(join(dir, 'data/matches.jsonl'));
      mkdirSync(join(dir, 'data/matches'));
      write('data/matches/go.jsonl', record('go', 'small'));
      write('data/matches/old.jsonl', record('old', 'one'));
      expect(diff('HEAD')).toBe('No recorded match changed.\n');
      git('add', '-A', 'data');
      git('commit', '-qm', 'split');

      rmSync(join(dir, 'data/matches/old.jsonl'));
      write('data/matches/go.jsonl', record('go', 'small', { logHash: 'bbbb' }));
      write('data/matches/new.jsonl', record('new', 'one'));
      const text = diff('HEAD');
      expect(text).toContain('3 of 3 recorded matches changed.');
      expect(text).toContain('| `go/small` | 0.1.0 | 1 of 1 | 0 |');
      expect(text).toContain('| `old/one` | removed | 1 of 1 | 1 |');
      expect(text).toContain('| `new/one` | new, 0.1.0 | 1 of 1 | 1 |');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses a base git does not know, naming it', () => {
    const { status, stderr } = run('no-such-branch');
    expect(status).toBe(1);
    expect(stderr).toMatch(/no-such-branch/);
  });
});
