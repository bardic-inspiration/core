// Spells that change hundreds of cells of the map, on the gatehouse yard: what each costs, counted and not timed, so that
// a slow machine changes nothing. Then that a state handed out before stays as it was, however much changes after.

import { describe, expect, it } from 'vitest';
import { fold, Match, replay, type GameEvent, type Registry, type State } from '../src/index.ts';
import { readMaps, readYaml } from '../src/load.ts';
import { Session } from '../src/runtime/session.ts';
import { apply, emptyState } from '../src/runtime/state.ts';
import { rule, table } from './dnd-table.ts';

const { levels, legend, rows } = (readMaps('dnd-5e-2024') as Record<string, { levels: number; legend: object; rows: string[][] }>).gatehouse;
type Entry = { kind: string; fields: Record<string, unknown>; links?: { rel: string; to: string }[] };
const entries: Record<string, Entry> = Object.assign({}, ...['spells-1', 'spells-2', 'spells-3', 'spells-4', 'spells-5', 'spells-plain-a', 'spells-plain-b', 'spells']
  .map((file) => (readYaml(`rulesets/dnd-5e-2024/content/${file}.yaml`) as { entries: Record<string, Entry> }).entries));

/** What a match has done so far. */
interface Work { writes: number; sessions: number; cells: number }

/**
 * A caster of level 20 in the yard, and an enemy two squares off, both with Hit Points to spare. Each spell takes an
 * action and no component, whatever it says, so that it appears as it is chosen.
 */
function yard(spell: string): Match {
  const { kind, fields, links = [] } = entries[spell];
  const tough = { hp: 100, hitDice: 40 };
  return table([
    { id: 'a', side: 'red', at: [6, 5, 2], knows: [spell], fields: { castsAs: 20, noMaterial: true, ...tough } },
    { id: 'b', side: 'blue', at: [8, 5, 2], fields: tough },
  ], {
    initiative: [20, 1], rolls: Array(400).fill(3), space: { levels, legend, rows },
    entities: [{ id: spell, kind, fields: { ...fields, castSeconds: 0, component: false } }, ...links.map(({ to }) => ({ from: to }))],
    links: links.map(({ rel, to }) => ({ rel, from: spell, to })),
  });
}
const ground = (log: readonly GameEvent[]) => log.filter((event) => event.t === 'ground');
/** Takes the option of the decision asked that `fits`, or else the last one, which says no more. */
const take = (match: Match, fits: (option: { intent: string; params: Record<string, unknown> }) => boolean = () => false): void => {
  const { options } = match.advance()!;
  const at = options.findIndex(fits);
  match.submit(at < 0 ? options.length - 1 : at);
  match.advance();
};
/** The cells a spell writes at least: one that is a `floor` writes the ground of its area and nothing above it. */
const many = (spell: string) => (entries[spell].fields.floor ? 70 : 300);
/** Casts the spell at the caster's own feet with the slot given, and answers what is asked until the ground has changed. */
function cast(match: Match, spell: string, slot?: number): void {
  take(match, ({ intent, params }) => (intent === 'castAt' || intent === 'cast') && params.spell === spell && (params.mark ?? 'a') === 'a' && (slot === undefined || params.slot === slot));
  for (let asked = 0; asked < 40 && ground(match.log).length === 0; asked++) take(match);
  expect(ground(match.log).length).toBeGreaterThan(many(spell));
}

/** Counts, while `run` runs, the entries that change the ground, the sessions made and the cells made for expressions. */
function counted(match: Match, run: () => void): Work {
  const registry = match.registry as Registry;
  const { cellData, globalsFor } = registry;
  const work: Work = { writes: 0, sessions: 0, cells: 0 };
  const from = match.log.length;
  registry.cellData = (values) => { work.cells++; return cellData(values); };
  registry.globalsFor = (session: Session) => { work.sessions++; return globalsFor(session); };
  try {
    run();
  } finally {
    Object.assign(registry, { cellData, globalsFor });
  }
  work.writes = ground(match.log.slice(from)).length;
  return work;
}

const writtenCells = (state: State): number => Object.values(state.ground).reduce((sum, row) => sum + Object.keys(row).length, 0);

/** The garbage that writes to the ground left, for each cell written by then: the middle of the last 100 of a log. A collection between two readings hides one. */
function garbage(log: readonly GameEvent[]): number {
  let state = emptyState();
  const costs = log.map((event) => {
    const before = process.memoryUsage().heapUsed;
    state = apply(state, event);
    return event.t === 'ground' ? process.memoryUsage().heapUsed - before : 0;
  }).filter((cost) => cost > 0).slice(-100).sort((a, b) => a - b);
  return costs[Math.floor(costs.length / 2)] / writtenCells(state);
}

/** A write starts one session. A cell is made once for what rules ask of it, and again for its checks and for each rule of what blocks. */
function cheap(work: Work, least = 300): void {
  expect(work.writes).toBeGreaterThan(least);
  expect(work.sessions / work.writes).toBeLessThan(1.5);
  expect(work.cells / work.writes).toBeLessThan(8);
}

it('allocates no more for a write when the same other rows hold many more cells', () => {
  const cost = (width: number) => {
    let state = emptyState();
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < (y === 0 ? 4 : width); x++) {
        state = apply(state, { t: 'ground', at: { x, y, z: 0 }, layer: 'light', value: 'bright' });
      }
    }
    // Change the same cell of the same four-cell row each time. A collection can hide one reading.
    const costs = Array.from({ length: 101 }, (_, i) => {
      const before = process.memoryUsage().heapUsed;
      state = apply(state, { t: 'ground', at: { x: 2, y: 0, z: 0 }, layer: 'light', value: i % 2 ? 'bright' : 'dim' });
      return process.memoryUsage().heapUsed - before;
    }).filter((cost) => cost > 0).sort((a, b) => a - b);
    return costs[Math.floor(costs.length / 2)];
  };
  const sparse = cost(1);
  expect(cost(32)).toBeLessThan(sparse * 1.5);
});

describe('a spell that changes many cells', () => {
  it.each([
    ['fog-cloud', 9], ['fog-cloud', 1], ['hallow-darkness', 5], ['spike-growth', 2], ['private-sanctum', 4], ['forbiddance', 6], ['plant-growth', 3],
    ['earthquake', 8], ['insect-plague', 5], ['sleet-storm', 3], ['daylight', 3], ['cloudkill', 5], ['incendiary-cloud', 8],
  ])('%s, cast with a slot of level %i, does no more for each than write to it', (spell, slot) => {
    const match = yard(spell);
    const work = counted(match, () => cast(match, spell, slot));
    cheap(work, many(spell));
    // What a write leaves whatever has been written is shared by fewer cells where few are.
    expect(garbage(match.log)).toBeLessThan((500 * 300) / many(spell));
  });

  it.each(['cloudkill', 'incendiary-cloud'])('%s, moving, does no more for each than write to it', (spell) => {
    const match = yard(spell);
    cast(match, spell);
    cheap(counted(match, () => {
      const from = ground(match.log).length;
      for (let turn = 0; turn < 40 && ground(match.log).length === from; turn++) take(match, ({ intent }) => ['rollSave', 'endTurn'].includes(intent));
    }));
  });

  it('taken up again does no more for each than write to it', () => {
    const match = yard('fog-cloud');
    cast(match, 'fog-cloud', 9);
    cheap(counted(match, () => rule(match, 'a', 'inflict', { condition: 'incapacitated', by: '', lasts: 0 })));
    expect(garbage(match.log)).toBeLessThan(500);
  });
});

describe('what was handed out before a spell changed the ground', () => {
  const lift = (match: Match) => rule(match, 'a', 'inflict', { condition: 'incapacitated', by: '', lasts: 0 });

  it('stays as it was, in a state, a snapshot and a fork, as the ground is changed and changed back', () => {
    const match = yard('fog-cloud');
    match.advance();
    const held: { value: unknown; as: unknown }[] = [];
    const hold = () => {
      const fork = Match.restore(match.registry, match.scenario, match.snapshot());
      for (const value of [match.state, match.snapshot(), fork.state]) held.push({ value, as: structuredClone(value) });
      return fork;
    };
    const before = hold();
    cast(match, 'fog-cloud', 9);
    const laid = hold();
    const snapshot = match.snapshot();
    lift(match);
    hold();
    // The fork taken first goes its own way, from ground nothing had changed.
    cast(before, 'fog-cloud', 1);
    expect(writtenCells(before.state)).toBeLessThan(writtenCells(match.state));
    // The one taken over the fog, and one restored there, end as the match did.
    const restored = Match.restore(match.registry, match.scenario, snapshot);
    for (const other of [laid, restored]) {
      lift(other);
      expect(other.log).toEqual(match.log);
      expect(other.state).toEqual(match.state);
    }
    for (const { value, as } of held) expect(value).toEqual(as);
  }, 30_000);

  it('is what replay and the log alone give', () => {
    const match = yard('fog-cloud');
    cast(match, 'fog-cloud', 9);
    lift(match);
    expect(fold(match.log)).toEqual(match.state);
    expect(replay(match.registry, match.scenario, match.log).log).toEqual(match.log);
  }, 30_000);
});
