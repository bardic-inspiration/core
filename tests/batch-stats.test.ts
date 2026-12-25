// Batch experiments (docs/batches.md): the summary of a batch's rows, and the commands that play and summarize one.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import type { BatchRow } from '../scripts/batch.ts';
import { interval, readRows, renderStats, summarizeRows } from '../scripts/stats.ts';

const dir = mkdtempSync(join(tmpdir(), 'core-stats-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let files = 0;
const write = (doc: unknown): string => {
  const file = join(dir, `experiment-${files++}.yaml`);
  writeFileSync(file, stringify(doc));
  return file;
};

const slice = { ruleset: 'rulesets/dnd-5e-2024', scenario: 'worg-vs-scout' };

const row = (variant: string, seed: number, winner: string | null, rounds: number, change: Partial<BatchRow> = {}): BatchRow => ({
  variant, driver: 'asWritten', seed, failures: [], measures: { hp: rounds * 2 },
  record: {
    ruleset: 'r', version: '1.0.0', scenario: 's', seed: String(seed), outcome: { result: winner ? 'win' : 'draw', winner, rounds },
    decisions: 10 * rounds, forced: 0, options: { mean: 1, max: 1 }, events: 1, byType: {}, signals: {},
    entities: { start: 0, end: 0, created: 0, destroyed: 0 }, logHash: 'x',
    seats: { p1: { driver: 'fox', decisions: rounds, intents: { bite: rounds } } },
  },
  ...change,
});

describe('a summary of rows', () => {
  const rows = [
    row('control', 1, 'red', 1), row('control', 2, 'red', 2), row('control', 3, 'blue', 3), row('control', 4, null, 6),
    row('changed', 1, 'red', 4), row('changed', 2, 'red', 4),
  ];

  it('counts outcomes and winners, and gives a winner another variant had as 0', () => {
    const [control, changed] = summarizeRows(rows);
    expect(control).toMatchObject({ variant: 'control', driver: 'asWritten', matches: 4, failed: 0 });
    expect(Object.keys(control.outcomes)).toEqual(['draw', 'win: blue', 'win: red']);
    expect(control.winners.red).toMatchObject({ count: 2, share: 0.5 });
    expect(control.winners.blue).toMatchObject({ count: 1, share: 0.25 });
    expect(changed.winners.blue).toMatchObject({ count: 0, share: 0, low: 0 });
    expect(changed.winners.blue.high).toBeGreaterThan(0.5);
  });

  it('gives the mean, median, standard deviation, and range of each number', () => {
    const [control, changed] = summarizeRows(rows);
    expect(control.outcomeFields.rounds).toEqual({ n: 4, mean: 3, median: 2.5, sd: 2.1602, min: 1, max: 6 });
    expect(control.measures.hp).toEqual({ n: 4, mean: 6, median: 5, sd: 4.3205, min: 2, max: 12 });
    expect(control.decisions.mean).toBe(30);
    expect(changed.outcomeFields.rounds.sd).toBe(0);
    expect(summarizeRows([row('one', 1, 'red', 1)])[0].decisions.sd).toBeNull();
  });

  it('adds up what each seat did', () => {
    expect(summarizeRows(rows)[0].seats).toEqual({ p1: { driver: 'fox', decisions: 12, intents: { bite: 12 } } });
  });

  it('counts failures, and leaves a match that did not end out of the shares', () => {
    const [summary] = summarizeRows([
      row('v', 1, 'red', 1), row('v', 2, 'red', 1, { failures: ['fold'] }),
      row('v', 3, 'red', 1, { record: undefined, measures: undefined, error: { code: 'limit', message: 'too long' } }),
    ]);
    expect(summary).toMatchObject({ matches: 3, failed: 2, failures: { fold: 1, 'limit: too long': 1 } });
    expect(summary.winners.red).toMatchObject({ count: 2, share: 1 });
    expect(summary.decisions.n).toBe(2);
  });

  it('has a 95% interval that stays between 0 and 1', () => {
    // Wilson's score interval: 50 of 100 is 40.4% to 59.6%, and 0 of 100 is 0% to 3.7%.
    expect(interval(50, 100)).toEqual([0.4038, 0.5962]);
    expect(interval(0, 100)).toEqual([0, 0.037]);
    expect(interval(100, 100)).toEqual([0.963, 1]);
  });

  it('renders variants side by side, naming the driver only when there are several', () => {
    const text = renderStats(summarizeRows(rows));
    expect(text).toMatch(/\| +\| control +\| changed +\|/);
    expect(text).toMatch(/\| winner: blue +\| 25% \(5–70\) +\| 0% \(0–66\) +\|/);
    expect(text).toMatch(/\| outcome\.rounds +\| 3 \(median 2\.5, sd 2\.16, 1–6\) +\|/);
    const two = renderStats(summarizeRows([row('v', 1, 'red', 1), row('v', 1, 'red', 1, { driver: 'random' })]));
    expect(two).toMatch(/\| v \/ asWritten +\| v \/ random +\|/);
  });

  it('refuses a file that is not a batch', () => {
    expect(() => readRows('')).toThrow(/no rows/);
    expect(() => readRows(readFileSync('data/matches/checkers.jsonl', 'utf8'))).toThrow(/line 1/);
    expect(() => readRows('{"variant":')).toThrow(/line 1/);
  });
});

describe('the commands', () => {
  const run = (script: string, ...args: string[]) =>
    spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', `scripts/${script}.ts`, ...args], { encoding: 'utf8' });

  it('play the example in the docs, twice to the same bytes, and summarize it', () => {
    const example = /```yaml\n([\s\S]*?)```/.exec(readFileSync('docs/batches.md', 'utf8'))![1];
    const file = write({ ...parse(example), seeds: 3 });
    const outs = [join(dir, 'one.jsonl'), join(dir, 'nested/two.jsonl')];
    for (const out of outs) {
      const { status, stderr } = run('batch', file, '--out', out);
      expect(stderr).toBe('');
      expect(status).toBe(0);
    }
    const [one, two] = outs.map((out) => readFileSync(out, 'utf8'));
    expect(one).toBe(two);
    expect(readRows(one)).toHaveLength(9);

    const json = run('stats', outs[0], '--json');
    expect(JSON.parse(json.stdout)).toEqual(JSON.parse(JSON.stringify(summarizeRows(readRows(one)))));
    expect(run('stats', outs[0]).stdout).toContain('| control');
  });

  it('say what is wrong and exit 1', () => {
    for (const [script, ...args] of [
      ['batch'], ['batch', 'nowhere.yaml'], ['batch', write({ ...slice, seeds: 1, extra: 1 })], ['batch', 'a.yaml', '--uot', 'b'],
      ['batch', 'a.yaml', '--out'], ['stats'], ['stats', 'nowhere.jsonl'], ['stats', 'data/matches/checkers.jsonl'], ['stats', 'data/matches/checkers.jsonl', '--jsn'],
    ]) {
      const { status, stderr } = run(script, ...args);
      expect(status, `${script} ${args.join(' ')}`).toBe(1);
      expect(stderr).not.toBe('');
      expect(stderr).not.toContain('    at ');
    }
  });
});
