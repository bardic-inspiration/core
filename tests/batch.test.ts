// Batch experiments (docs/batches.md): the experiment file, the rows a batch
// writes, and the summary of them.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { loadExperiment, runExperiment, type BatchRow } from '../scripts/batch.ts';
import { interval, readRows, renderStats, summarizeRows } from '../scripts/stats.ts';
import { bindSeats, CompileError, playMatch } from '../src/index.ts';
import { loadProject } from '../src/node.ts';

const dir = mkdtempSync(join(tmpdir(), 'core-batch-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let files = 0;
const write = (doc: unknown): string => {
  const file = join(dir, `experiment-${files++}.yaml`);
  writeFileSync(file, typeof doc === 'string' ? doc : stringify(doc));
  return file;
};
const rowsOf = async (file: string): Promise<BatchRow[]> => {
  const rows: BatchRow[] = [];
  for await (const row of runExperiment(file, { workers: 2 })) rows.push(row);
  return rows;
};
const refusal = (doc: unknown): string[] => {
  try {
    loadExperiment(write(doc));
  } catch (error) {
    if (error instanceof CompileError) return error.issues.map((issue) => `${issue.code} ${issue.path}`);
    throw error;
  }
  return [];
};

const slice = { ruleset: 'rulesets/dnd-5e-2024-slice', scenario: 'worg-vs-scout' };

describe('an experiment file', () => {
  it('plays the scenario as written when it names no variants or drivers', async () => {
    const rows = await rowsOf(write({ ...slice, seeds: 2 }));
    expect(rows.map(({ variant, driver, seed }) => ({ variant, driver, seed }))).toEqual([
      { variant: 'base', driver: 'asWritten', seed: 1 },
      { variant: 'base', driver: 'asWritten', seed: 2 },
    ]);
    const { registry, behaviors, scenarios } = loadProject(slice.ruleset);
    const scenario = scenarios[slice.scenario];
    expect(rows[1].record).toEqual(playMatch(registry, scenario, 2, bindSeats(scenario, behaviors)).record);
    expect(rows[1].failures).toEqual([]);
    expect(rows[1]).not.toHaveProperty('measures');
  });

  it('plays every variant with every driver on every seed, in the order written', async () => {
    const played = await rowsOf(write({
      ...slice, seeds: ['a', 7],
      variants: { control: null, tougher: { worg: { hitDice: 20 } } },
      drivers: { chance: 'random', swapped: { wild: 'skirmisher' } },
    }));
    expect(played.map((row) => `${row.variant}/${row.driver}/${row.seed}`)).toEqual([
      'control/chance/a', 'control/chance/7', 'control/swapped/a', 'control/swapped/7',
      'tougher/chance/a', 'tougher/chance/7', 'tougher/swapped/a', 'tougher/swapped/7',
    ]);
    expect(played[0].record!.seats.ranger.driver).toBe('random');
    expect(played[2].record!.seats).toMatchObject({ wild: { driver: 'skirmisher' }, ranger: { driver: 'skirmisher' } });
  });

  it('changes the fields a variant names, and no others', () => {
    const { scenarios } = loadExperiment(write({
      ...slice, seeds: 1, variants: { control: {}, tougher: { worg: { hitDice: 20 }, scout: { ac: 5 } } },
    }));
    const fields = (at: number, id: string) => scenarios[at].doc.entities!.find((entity) => entity.id === id)!.fields!;
    expect(fields(0, 'worg').hitDice).toBe(4);
    expect(fields(1, 'worg')).toEqual({ ...fields(0, 'worg'), hitDice: 20 });
    expect(fields(1, 'scout')).toEqual({ ...fields(0, 'scout'), ac: 5 });
  });

  it('plays another scenario, by name or by path', async () => {
    const own = parse(readFileSync('rulesets/dnd-5e-2024-slice/scenarios/worg-vs-scout.yaml', 'utf8'));
    own.scenario.id = 'from-elsewhere';
    const rows = await rowsOf(write({ ...slice, seeds: 1, variants: { named: 'mage-duel', mine: write(own) } }));
    expect(rows.map((row) => row.record!.scenario)).toEqual(['mage-duel', 'from-elsewhere']);
  });

  it('loads the extensions it names, with the behavior sets written for them', async () => {
    const winds = { worg: { secondWinds: 0 }, scout: { secondWinds: 0 } };
    const rows = await rowsOf(write({
      ...slice, extensions: ['second-wind'], seeds: 5, variants: { one: {}, none: winds },
      measures: { left: 'all.creature.map(c, c.secondWinds).sum()' },
    }));
    const taken = (variant: string) => rows.filter((row) => row.variant === variant)
      .reduce((sum, { record }) => sum + Object.values(record!.seats).reduce((n, seat) => n + (seat.intents.secondWind ?? 0), 0), 0);
    expect(rows.flatMap((row) => row.failures)).toEqual([]);
    expect(taken('one')).toBeGreaterThan(0);
    expect(taken('none')).toBe(0);
    expect(rows.filter((row) => row.variant === 'one').reduce((sum, row) => sum + row.measures!.left, 0)).toBe(10 - taken('one'));
    // The field is the extension's: without it, the variant is refused.
    expect(refusal({ ...slice, seeds: 1, variants: { none: winds } }).length).toBeGreaterThan(0);
  });

  it('reads measures on the final state, counting a bool as 1 or 0', async () => {
    const rows = await rowsOf(write({
      ...slice, seeds: 3,
      measures: {
        scoutHp: "all.creature.filter(c, c.name == 'Scout').map(c, c.hp).sum()",
        scoutLives: "all.creature.exists(c, c.name == 'Scout' && !c.defeated)",
        rounds: 'game.round',
      },
    }));
    for (const { measures, record } of rows) {
      expect(measures!.scoutLives).toBe(record!.outcome.winner === 'adventurers' ? 1 : 0);
      expect(measures!.scoutHp > 0).toBe(measures!.scoutLives === 1);
      expect(measures!.rounds).toBe(record!.outcome.rounds);
    }
  });

  it('records a measure that cannot be read as a failure, and plays on', async () => {
    const rows = await rowsOf(write({
      ...slice, seeds: 2, measures: { ghost: "all.creature.filter(c, c.name == 'Ghost').first().hp", round: 'game.round' },
    }));
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(Object.keys(row.measures!)).toEqual(['round']);
      expect(row.failures).toEqual([expect.stringMatching(/^measures\.ghost: /)]);
    }
  });

  it('is refused with every reason found (INV-2)', () => {
    expect(refusal({ ...slice, seeds: 1, varients: {} })).toEqual(['unknown varients']);
    expect(refusal({ seeds: -1 })).toEqual(['invalid ruleset', 'invalid scenario', 'invalid seeds']);
    expect(refusal({ ...slice })).toEqual(['invalid seeds']);
    expect(refusal({ ...slice, seeds: [1, null] })).toEqual(['invalid seeds']);
    expect(refusal('- a list')).toEqual(['invalid experiment']);
    expect(refusal({ ...slice, ruleset: 'rulesets/nowhere', seeds: 1 })).toEqual(['invalid ruleset']);
    expect(refusal({ ...slice, scenario: 'nowhere', seeds: 1 })).toEqual(['unknown scenario']);
    expect(refusal({ ...slice, scenario: 'nowhere.yaml', seeds: 1 })).toEqual(['invalid scenario']);
    expect(refusal({
      ...slice, seeds: 1,
      variants: { a: { wrog: { hitDice: 1 } }, b: { worg: { hitDyce: 1 } }, c: 3, d: 'nowhere', e: { worg: 5 } },
      drivers: { x: 'nobody', y: 4 },
      measures: { m: "'text'", n: 'game.nothing', o: true },
    })).toEqual([
      'unknown variants.a.wrog',
      // The worg is refused, so what links to it is too.
      expect.stringMatching(/^\w+ variants\.b\.scenario\.entities\.0/), expect.stringMatching(/^\w+ variants\.b\.scenario\.links\.0/),
      'invalid variants.c', 'unknown variants.d', 'invalid variants.e.worg',
      'invalid drivers.y', 'unknown drivers.x',
      'type measures.m', expect.stringMatching(/^\w+ measures\.n/), 'invalid measures.o',
    ]);
    // `wild` is a seat of the first scenario, and not of the second.
    expect(refusal({ ...slice, seeds: 1, variants: { a: {}, b: 'mage-duel' }, drivers: { x: { wild: 'hunter' } } }))
      .toEqual(['unknown drivers.x.bind.wild']);
    expect(refusal({ ...slice, seeds: 1, extensions: 'second-wind' })).toEqual(['invalid extensions']);
    expect(refusal({ ...slice, seeds: 1, extensions: ['third-wind', 'second-wind', 'toString'] })).toEqual(['unknown extensions.0', 'unknown extensions.2']);
    expect(refusal({ ...slice, seeds: 1, variants: {} })).toEqual(['invalid variants']);
  });
});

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
