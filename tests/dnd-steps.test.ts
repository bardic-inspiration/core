// A 5e creature says what it does and then where: the first step costs nothing and can be taken back, the second offers
// each place once, and neither gives a long list or tells what is hidden.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent, readYaml } from '../src/load.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { behaviorsFor, choose, placeAt, read as readState, rollSaves } from './helpers.ts';
import { fields, registry, signals, table, type Table, type Who } from './dnd-table.ts';

const content = readContent(registry, 'dnd-5e-2024');
const wizardry = [...content.entries].filter(([, entry]) => entry.kind === 'spell' && (entry.fields.classes as string[] | undefined)?.includes('wizard')).map(([id]) => id);
const entity = (id: string) => ({ id, kind: content.entries.get(id)!.kind, fields: { ...content.entries.get(id)!.fields, castSeconds: 0 } });
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const cell = (x: number, y = 2, z = 0) => ({ x, y, z });
type Cell = ReturnType<typeof cell>;

/** `a`, a caster of level 20 in the west, knows the spells and acts first. `b`, an enemy, stands in the east. */
function duel(known: string[], b: Partial<Who> = {}, more: Table = {}, a: Partial<Who> = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: known, ...a, fields: { castsAs: 20, noMaterial: true, ...a.fields } },
    { id: 'b', side: 'blue', at: [6, 2], ...b },
  ], { initiative: [20, 1], ...more, entities: [...known.map(entity), ...(more.entities ?? [])] });
}
const options = (match: Match, intent?: string) => {
  rollSaves(match);
  return match.request().options.filter((option) => !intent || option.intent === intent);
};
const begin = (match: Match, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, 'a', intent, params);
  match.advance();
};
/** Every cell a place asked for may be at, with its height above `at` counted in. */
const places = (match: Match) => options(match, 'placeAt').flatMap((option) => {
  const at = option.params.at as Cell;
  return Array.from({ length: option.ranges!.up.max / 5 + 1 }, (_, k) => cell(at.x, at.y, at.z + k));
});
const text = (cells: Cell[]) => cells.map((c) => `${c.x},${c.y},${c.z}`).sort();

const { map: _, format: __, ruleset: ___, ...gatehouse } = readYaml('rulesets/dnd-5e-2024/maps/gatehouse.yaml') as Record<string, unknown>;

describe('the first step', () => {
  const steps: [string, string][] = [
    ['castWall', 'wall-of-stone'], ['castStep', 'misty-step'], ['castDispelArea', 'dispel-magic'], ['castStorm', 'fire-storm'],
    ['castDoor', 'dimension-door'], ['castWish', 'wish'], ['readySpell', 'fire-bolt'],
  ];
  it.each(steps)('%s pays for nothing until the second, and can be taken back', (intent, spell) => {
    const match = duel([spell]);
    const before = [options(match), structuredClone(match.state)];
    begin(match, intent);
    expect(options(match, 'takeBack')).toHaveLength(1);
    begin(match, 'takeBack');
    expect([options(match), match.state.entities]).toEqual([before[0], (before[1] as Match['state']).entities]);
    expect(signals(match, 'spell.cast')).toEqual([]);
  });

  it('can be taken back once a Wish has a use, too', () => {
    const match = duel(['wish', 'fire-bolt', 'wall-of-force']);
    for (const [use, params] of [['wishSpell', { spell: 'fire-bolt' }], ['wishPlace', { spell: 'wall-of-force' }], ['wishImmunity', {}]] as const) {
      begin(match, 'castWish');
      begin(match, use, params);
      expect(options(match, 'takeBack')).toHaveLength(1);
      begin(match, 'takeBack');
      expect([fields(match, 'a').action, fields(match, 'a').slotsSpent]).toEqual([1, {}]);
    }
  });

  it('is not offered where there is no place for it', () => {
    const box = { legend: { '.': {}, W: { terrain: 'rock' } }, rows: [['WWWWWW', 'WWWWWW', 'W.WWW.', 'WWWWWW', 'WWWWWW']] };
    expect(options(duel(['misty-step'], { at: [5, 2] }, { space: box }), 'castStep')).toEqual([]);
    expect(options(duel(['misty-step']), 'castStep')).toHaveLength(1);
  });

  it('readies no spell it has no slot for', () => {
    const match = duel(['burning-hands'], {}, {}, { fields: { castsAs: 1, slotsSpent: { 1: 2 } } });
    expect(options(match, 'readySpell')).toEqual([]);
  });
});

describe('the second step', () => {
  it('offers every cell a spell may be put at, each once, by its column and a height', () => {
    const match = duel(['dispel-magic'], { at: [13, 6, 2] }, { space: gatehouse }, { at: [3, 5, 2] });
    begin(match, 'castDispelArea');
    const legal = read(match, "cellsWithin(cell(3, 5, 2), 120).filter(p, lineOfSight(cell(3, 5, 2), p))") as Cell[];
    // And every solid cell with a side in sight, as a wall that a spell raised is.
    const every = 'range(space.width * space.height * space.levels).map(i, cell(i % space.width, floorDiv(i, space.width) % space.height, floorDiv(i, space.width * space.height)))';
    const key = (c: Cell) => `${c.x},${c.y},${c.z}`;
    const seen = new Set((read(match, `${every}.filter(p, lineOfSight(cell(3, 5, 2), p))`) as Cell[]).map(key));
    const walls = (read(match, `${every}.filter(p, solid(p) && distance(p, cell(3, 5, 2)) <= 120)`) as Cell[])
      .filter((c) => [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([x, y, z]) => seen.has(key({ x: c.x + x, y: c.y + y, z: c.z + z }))));
    expect(walls.length).toBeGreaterThan(0);
    expect(text(places(match))).toEqual(text([...legal, ...walls]));
    expect(options(match, 'placeAt').length).toBeLessThan(legal.length / 3);
  });

  it('offers a teleport no cell a creature it knows of is in, and passes over it in a column', () => {
    const match = duel(['misty-step'], { at: [3, 2] });
    begin(match, 'castStep');
    const column = options(match, 'placeAt').filter((o) => (o.params.at as Cell).x === 3 && (o.params.at as Cell).y === 2);
    expect(column.map((o) => [(o.params.at as Cell).z, o.ranges!.up.max])).toEqual([[1, 10]]);
  });

  it('raises a wall from the ground up to the height said', () => {
    const match = duel(['wall-of-force']);
    begin(match, 'castWall');
    expect(new Set(options(match, 'placeAt').map((o) => (o.params.at as Cell).z))).toEqual(new Set([0]));
    placeAt(match, 'a', cell(8), 10);
    begin(match, 'runWall', { run: 'south', side: 1 });
    expect(read(match, 'all.ongoing.map(w, w.cells.map(c, c.z).min())')).toEqual([2]);
  });
});

describe('what the steps tell', () => {
  /** What `a`'s driver is given for the first step and for the second. */
  const asked = (match: Match, intent: string) => {
    match.advance();
    rollSaves(match);
    const first = captureDecision(match);
    begin(match, intent);
    return [first, captureDecision(match)];
  };
  it('is the same with a creature it cannot see there, or a hidden wall of force', () => {
    const force = { id: 'force', kind: 'spell', fields: { name: 'force', level: 1, form: 'wall', barrier: true, length: 25, tall: 10, range: 60, lasts: 600 } };
    const run = (intent: string, spell: string, hide: (match: Match) => void, at: [number, number] = [12, 4]) => {
      const match = table([
        { id: 'a', side: 'red', at: [1, 2], knows: [spell], fields: { castsAs: 20, noMaterial: true } },
        { id: 'b', side: 'blue', at: [6, 2] },
        { id: 'c', side: 'blue', at, fields: { plane: 'ethereal' } },
      ], { initiative: [20, 2, 1], entities: [entity(spell), force] });
      hide(match);
      return asked(match, intent);
    };
    for (const [intent, spell] of [['castDispelArea', 'dispel-magic'], ['castStep', 'misty-step'], ['castWall', 'wall-of-stone'], ['castDoor', 'dimension-door']]) {
      const plain = run(intent, spell, () => {});
      const walled = run(intent, spell, (match) => match.author('referee', [{ ground: { at: [4, 2, 0], layer: 'barrier', value: true } }]));
      expect([intent, firstDifference(walled, plain)]).toEqual([intent, null]);
      const lurking = run(intent, spell, () => {}, [4, 2]);
      expect([intent, firstDifference(lurking, plain)]).toEqual([intent, null]);
    }
  });

  it('offers Dispel Magic at a place with nothing to dispel', () => {
    const match = duel(['dispel-magic']);
    // Once for each level of slot from the spell's own to 9.
    expect(options(match, 'castDispelArea').map((o) => o.params.slot)).toEqual([3, 4, 5, 6, 7, 8, 9]);
    begin(match, 'castDispelArea');
    expect(places(match)).toHaveLength(16 * 5 * 4);
  });
});

describe('the length of a list', () => {
  it('is a few hundred at most for each intent, for a caster of level 20 with every spell of the Wizard', () => {
    const match = duel(wizardry, { at: [13, 6, 2] }, { space: gatehouse }, { at: [3, 5, 2] });
    const longest = () => {
      const count: Record<string, number> = {};
      for (const option of options(match)) count[option.intent] = (count[option.intent] ?? 0) + 1;
      return Object.entries(count).filter(([intent, n]) => n > (intent.startsWith('cast') ? 600 : 300));
    };
    expect(longest()).toEqual([]);
    for (const intent of ['castDispelArea', 'castDoor', 'castStep', 'castWish', 'castWall']) {
      begin(match, intent);
      expect([intent, longest(), options(match).length > 1]).toEqual([intent, [], true]);
      begin(match, 'takeBack');
    }
  });
});

describe('an area', () => {
  it('is offered where a tall Cylinder rises to a creature from well below it', () => {
    const column = { id: 'column', kind: 'spell', fields: { name: 'column', level: 1, form: 'area', shape: 'cylinder', size: 5, height: 40, range: 150, save: 'dex', dice: 1, die: 6 } };
    const match = duel([], { at: [6, 2] }, { entities: [column], space: { width: 16, height: 5, levels: 6 } }, { knows: ['column'], at: [1, 2] });
    // One 25 feet up over the other: a Cylinder that catches both starts on the ground.
    const aims = read(match, "areaAims('cylinder', cell(1, 2, 0), 1, 150, 5, 40, [cell(6, 2, 5), cell(6, 2, 0)], [1, 1], 0)") as Cell[];
    expect(aims.some((aim) => aim.z === 0)).toBe(true);
  });
});

describe('the shipped spellcasters', () => {
  it.each(['artillery', 'controller'])('as %s step 30 feet away from an enemy beside them, and take nothing back', (name) => {
    const match = duel(['misty-step'], { at: [3, 2] }, {}, { at: [4, 2] });
    const behavior = behaviorsFor(registry).byName.get(name)!;
    const scored = () => {
      const decision = match.advance()!;
      return { options: decision.options, scores: match.explainChoice(behavior).options.map(({ score }) => score) };
    };
    const first = scored();
    const step = first.options.findIndex((option) => option.intent === 'castStep');
    expect(first.scores[step]).toBe(Math.max(...first.scores));
    match.submit(step);
    const second = scored();
    const best = second.options.filter((_option, i) => second.scores[i] === Math.max(...second.scores));
    expect(Math.min(...best.map((option) => (option.params.at as Cell).x))).toBeGreaterThanOrEqual(9);
    const back = second.options.findIndex((option) => option.intent === 'takeBack');
    expect(second.scores[back]).toBe(Math.min(...second.scores));
  });
});
