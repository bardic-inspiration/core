// Batch experiments (docs/batches.md): the experiment file, and the rows a batch writes.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { loadExperiment, runExperiment, type BatchRow } from '../scripts/batch.ts';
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

const slice = { ruleset: 'rulesets/dnd-5e-2024', scenario: 'worg-vs-scout' };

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
    // Cut off after 20 rounds: what is asserted is who plays what in which order, and two random drivers can
    // wander for hundreds of rounds.
    const short = parse(readFileSync('rulesets/dnd-5e-2024/scenarios/worg-vs-scout.yaml', 'utf8'));
    short.end.push({ at: 'round', when: 'game.round > 20', outcome: { result: "'draw'", rounds: 'game.round' } });
    const played = await rowsOf(write({
      ...slice, scenario: write(short), seeds: ['a', 7],
      variants: { control: null, wounded: { worg: { hp: 5 } } },
      drivers: { chance: 'random', swapped: { wild: 'skirmisher' } },
    }));
    expect(played.map((row) => `${row.variant}/${row.driver}/${row.seed}`)).toEqual([
      'control/chance/a', 'control/chance/7', 'control/swapped/a', 'control/swapped/7',
      'wounded/chance/a', 'wounded/chance/7', 'wounded/swapped/a', 'wounded/swapped/7',
    ]);
    expect(played[0].record!.seats.ranger.driver).toBe('random');
    expect(played[2].record!.seats).toMatchObject({ wild: { driver: 'skirmisher' }, ranger: { driver: 'skirmisher' } });
  });

  it('changes the fields a variant names, and no others', () => {
    const { scenarios } = loadExperiment(write({
      ...slice, seeds: 1, variants: { control: {}, wounded: { worg: { hp: 5 }, scout: { side: 'monsters' } } },
    }));
    const fields = (at: number, id: string) => scenarios[at].doc.entities!.find((entity) => entity.id === id)!.fields!;
    expect(fields(0, 'worg').hp).toBeUndefined();
    expect(fields(1, 'worg')).toEqual({ ...fields(0, 'worg'), hp: 5 });
    expect(fields(1, 'scout')).toEqual({ ...fields(0, 'scout'), side: 'monsters' });
  });

  it('plays another scenario, by name or by path', async () => {
    const own = parse(readFileSync('rulesets/dnd-5e-2024/scenarios/worg-vs-scout.yaml', 'utf8'));
    own.scenario.id = 'from-elsewhere';
    const rows = await rowsOf(write({ ...slice, seeds: 1, variants: { named: 'mage-duel', mine: write(own) } }));
    expect(rows.map((row) => row.record!.scenario)).toEqual(['mage-duel', 'from-elsewhere']);
  });

  it('loads the extensions it names, with the behavior sets written for them', async () => {
    const spent = { worg: { rallies: 0 }, scout: { rallies: 0 } };
    const rows = await rowsOf(write({
      ...slice, extensions: ['rally'], seeds: 5, variants: { one: {}, none: spent },
      measures: { left: 'all.creature.map(c, c.rallies).sum()' },
    }));
    const taken = (variant: string) => rows.filter((row) => row.variant === variant)
      .reduce((sum, { record }) => sum + Object.values(record!.seats).reduce((n, seat) => n + (seat.intents.rally ?? 0), 0), 0);
    expect(rows.flatMap((row) => row.failures)).toEqual([]);
    expect(taken('one')).toBeGreaterThan(0);
    expect(taken('none')).toBe(0);
    expect(rows.filter((row) => row.variant === 'one').reduce((sum, row) => sum + row.measures!.left, 0)).toBe(10 - taken('one'));
    // The field is the extension's: without it, the variant is refused.
    expect(refusal({ ...slice, seeds: 1, variants: { none: spent } }).length).toBeGreaterThan(0);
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
      expect.stringMatching(/^\w+ variants\.b\.scenario\.entities\.0/),
      'invalid variants.c', 'unknown variants.d', 'invalid variants.e.worg',
      'invalid drivers.y', 'unknown drivers.x',
      'type measures.m', expect.stringMatching(/^\w+ measures\.n/), 'invalid measures.o',
    ]);
    // `wild` is a seat of the first scenario, and not of the second.
    expect(refusal({ ...slice, seeds: 1, variants: { a: {}, b: 'mage-duel' }, drivers: { x: { wild: 'hunter' } } }))
      .toEqual(['unknown drivers.x.bind.wild']);
    expect(refusal({ ...slice, seeds: 1, extensions: 'rally' })).toEqual(['invalid extensions']);
    expect(refusal({ ...slice, seeds: 1, extensions: ['third-rally', 'rally', 'toString'] })).toEqual(['unknown extensions.0', 'unknown extensions.2']);
    expect(refusal({ ...slice, seeds: 1, variants: {} })).toEqual(['invalid variants']);
  });
});
