// What a 5e creature is told, and what it must not be (INV-6): two runs that differ in one hidden fact give its driver
// the same request until the creature itself has found the fact out (docs/testing.md "Paired runs").

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { behaviorsFor, choose, loadScenario, read as readState, rollSaves } from './helpers.ts';
import { d20s, registry, rule, table, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'area', shape: 'cube', size: 15, range: 60, lasts: 600, onAppear: false, ...more } });
/** Everything a request may tell of the spells is told in both runs, so the catalogue is the same. */
const SPELLS = [
  spell('image', { illusory: true }),
  spell('nothing'),
  spell('force', { form: 'wall', barrier: true, length: 25, tall: 10 }),
  spell('air', { form: 'wall', length: 25, tall: 10 }),
  spell('ward', { form: 'wall', seals: true, length: 25, tall: 10 }),
  { id: 'no', kind: 'spell', fields: { name: 'no', level: 3, form: 'counter', range: 60, save: 'con', time: 'reaction' } },
  { id: 'dart', kind: 'spell', fields: { name: 'dart', level: 0, form: 'save', range: 120, die: 6, dice: 1, save: 'con' } },
];
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const cell = (x: number, y = 2, z = 0) => ({ x, y, z });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
/** What `b`'s driver is given now, when it is the one to decide. */
const driver = (match: Match) => {
  rollSaves(match);
  expect(match.advance()!.agent).toBe('b');
  return captureDecision(match);
};
const told = (match: Match, report: string): any[] => (match.request().reports as Record<string, any[]>)[report] ?? [];
const offered = (match: Match, intent: string) => match.request().options.filter((option) => option.intent === intent);

/** `a` in the west knows every spell, `b` stands in the east. */
function pair(b: Partial<Who> = {}, a: Partial<Who> = {}, more: Table = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: ['image', 'nothing', 'force', 'air', 'ward', 'dart'], ...a, fields: { castsAs: 9, ...a.fields } },
    { id: 'b', side: 'blue', at: [9, 2], ...b },
  ], { initiative: [20, 1], entities: SPELLS, ...more });
}
/** `a` raises a wall of `what` along x = 6 and ends its turn. */
const wall = (match: Match, what: string, x = 6) => {
  act(match, 'a', 'castWall', { spell: what, at: cell(x), up: 0 });
  act(match, 'a', 'runWall', { run: 'south', side: 1 });
  act(match, 'a', 'endTurn');
  return match;
};
const FORCE = [0, 1, 2, 3, 4].flatMap((y) => [0, 1].map((z) => cell(6, y, z)));

describe('an unseen wall', () => {
  it('of force, or a ward against teleports, tells a driver nothing until its creature has met it', () => {
    const none = driver(wall(pair(), 'air'));
    for (const what of ['force', 'ward']) {
      const match = wall(pair(), what);
      expect(read(match, `cellAt(cell(6, 2, 0)).${what === 'force' ? 'barrier' : 'sealed'}`)).toBe(true);
      expect(firstDifference([driver(match)], [none])).toBeNull();
    }
  });

  it('stops a step, which costs the feet to it, and is told to whom it stopped as far as it was met', () => {
    const match = wall(pair({ at: [7, 2] }), 'force');
    expect(offered(match, 'move').some((o) => (o.params.to as any).x === 6)).toBe(true);
    act(match, 'b', 'move', { mode: 'walk', to: cell(6) });
    expect([value(match, 'b', 'pos.x'), value(match, 'b', 'movement')]).toEqual([7, 25]);
    expect(told(match, 'force').map((r) => r.fields.cells)).toEqual([[cell(6)]]);
    // It is still allowed to try again.
    expect(offered(match, 'move').some((o) => (o.params.to as any).x === 6 && (o.params.to as any).y === 2)).toBe(true);
  });

  it('stops a step past its corner, and a creature two squares wide', () => {
    const corner = wall(pair({ at: [7, 4] }), 'force');
    expect(read(corner, 'walledStep(cell(7, 4, 0), cell(6, 3, 0), 1)')).toBe(true);
    const big = wall(pair({ at: [8, 1], fields: { size: 'large' } }), 'force');
    act(big, 'b', 'move', { mode: 'walk', to: cell(7, 1) });
    expect(value(big, 'b', 'pos.x')).toBe(7);
    act(big, 'b', 'move', { mode: 'walk', to: cell(6, 1) });
    expect(value(big, 'b', 'pos.x')).toBe(7);
    expect(told(big, 'force')[0].fields.cells).toHaveLength(4);
  });

  it('is told whole to its caster, and to one that sees the Invisible', () => {
    const match = pair({ fields: { truesight: 60 } });
    act(match, 'a', 'castWall', { spell: 'force', at: cell(6), up: 0 });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    expect(told(match, 'force')[0].fields.cells).toHaveLength(FORCE.length);
    act(match, 'a', 'endTurn');
    driver(match);
    expect(told(match, 'force')[0].fields.cells).toEqual(expect.arrayContaining(FORCE));
  });

  it('is felt to be gone from beside it, and not from afar', () => {
    for (const [x, left] of [[7, 0], [12, 1]] as const) {
      const match = wall(pair({ at: [7, 2] }), 'force');
      act(match, 'b', 'move', { mode: 'walk', to: cell(6) });
      if (x > 7) match.author('referee', [{ set: { id: 'b', field: 'pos', value: cell(x) } }] as never);
      rule(match, 'a', 'dismiss', { which: read(match, 'all.ongoing[0].id') });
      rule(match, 'b', 'dash');
      expect(told(match, 'force')).toHaveLength(left);
    }
  });

  it('stops an attack and a spell, whose attacker is told of it', () => {
    const bow = wall(pair({ wields: ['bow'], fields: { ammo: { none: 0, arrow: 20, bolt: 0, bullet: 0, needle: 0 } } }), 'force');
    act(bow, 'b', 'attack', { weapon: 'bow', target: 'a' });
    expect(value(bow, 'a', 'hp')).toBe(22);
    expect(told(bow, 'force').map((r) => r.fields.cells)).toEqual([[cell(6)]]);
    const cast = wall(pair({ knows: ['dart'], fields: { castsAs: 9 } }), 'force');
    act(cast, 'b', 'cast', { spell: 'dart', target: 'a' });
    expect(value(cast, 'a', 'hp')).toBe(22);
    expect([value(cast, 'b', 'action'), told(cast, 'force').length]).toEqual([0, 1]);
  });

  it('does not stop a spell cast from a space on the other side of it', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['force'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [9, 2], knows: ['dart'], fields: { castsAs: 9, castSpace: 'c' } },
      { id: 'c', side: 'blue', at: [3, 4] },
    ], { initiative: [20, 10, 1], entities: SPELLS, rolls: [1, 6] });
    driver(wall(match, 'force'));
    act(match, 'b', 'cast', { spell: 'dart', target: 'a' });
    expect([told(match, 'force'), value(match, 'a', 'hp') < value(match, 'a', 'hpMax')]).toEqual([[], true]);
  });

  it('is gone round by one that is made to flee, once it has met it', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['low-force', 'flee'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [7, 2], fields: { speed: 60 } },
    ], {
      initiative: [20, 1],
      rolls: [1],
      entities: [
        spell('low-force', { form: 'wall', barrier: true, length: 15, tall: 20 }),
        { id: 'flee', kind: 'spell', fields: { name: 'flee', level: 0, form: 'save', range: 120, save: 'wis', compels: 'away', compelsAt: 'now', time: 'bonus' } },
      ],
    });
    act(match, 'a', 'castWall', { spell: 'low-force', at: cell(9), up: 0 });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    act(match, 'a', 'cast', { spell: 'flee', target: 'b' });
    expect(value(match, 'b', 'feels').length).toBeGreaterThan(0);
    expect(value(match, 'b', 'pos.x')).toBeGreaterThan(9);
  });

  it('hides no one, as it is seen through', () => {
    const match = wall(pair(), 'force');
    driver(match);
    expect(told(match, 'me')[0].fields.mayHide).toBe(false);
  });
});

describe('an illusion', () => {
  /** The cells of a 15-foot Cube around `x`, as objects that fill them. */
  const crates = (cells: any[]) => cells.map((at, i) => ({ id: `crate-${i}`, kind: 'thing', fields: { name: 'crate', material: 'wood', size: 'medium', lies: [[at.x, at.y, at.z]] } }));
  /** `a` casts at a place off the line between the two, along which `b` looks. */
  const cast = (match: Match, what: string, at = cell(7, 4)) => {
    rule(match, 'a', 'castAt', { spell: what, via: '', slot: 1, pool: 'slot', mark: 'a', at });
    act(match, 'a', 'endTurn');
    return match;
  };
  const where = (match: Match) => read(match, 'all.ongoing[0].imaged');

  it('is told to one that sees it as something solid, as the real thing is', () => {
    const fake = cast(pair(), 'image');
    const cells = where(fake);
    expect(cells.length).toBeGreaterThan(1);
    const real = cast(pair({}, {}, { initiative: [20, 1], entities: [...SPELLS, ...crates(cells)] }), 'nothing');
    const [left, right] = [driver(fake), driver(real)];
    expect(told(fake, 'solid')).toHaveLength(1);
    expect(told(fake, 'solid')).toEqual(told(real, 'solid'));
    expect(firstDifference([left], [right])).toBeNull();
  });

  it('is told for what it is to its caster, to Truesight, and to one that has walked into it', () => {
    const match = pair();
    rule(match, 'a', 'castAt', { spell: 'image', via: '', slot: 1, pool: 'slot', mark: 'a', at: cell(7, 4) });
    expect([told(match, 'solid').length, told(match, 'figment').length]).toEqual([0, 1]);
    const true_ = cast(pair({ fields: { truesight: 120 } }), 'image');
    driver(true_);
    expect([told(true_, 'solid').length, told(true_, 'figment').length]).toEqual([0, 1]);
    const near = cast(pair(), 'image');
    driver(near);
    expect([told(near, 'solid').length, told(near, 'figment').length]).toEqual([1, 0]);
    act(near, 'b', 'move', { mode: 'walk', to: cell(8, 3) });
    expect(value(near, 'b', 'pos.x')).toBe(8);
    expect([told(near, 'solid').length, told(near, 'figment').length]).toEqual([0, 1]);
  });

  it('is told of only while it is in view', () => {
    const match = cast(pair({ has: 'blinded' }), 'image');
    driver(match);
    expect(told(match, 'solid')).toEqual([]);
  });

  it('is studied by the same action and roll as the real thing', () => {
    const run = (what: string, more: Table = {}, roll = 1) => {
      const match = cast(pair({}, {}, { initiative: [20, 1], entities: SPELLS, rolls: [roll], ...more }), what);
      driver(match);
      const at = told(match, 'solid')[0].fields.cells[0];
      act(match, 'b', 'studyIllusion', { at });
      return match;
    };
    const cells = where(run('image'));
    const [fake, real] = [run('image'), run('nothing', { entities: [...SPELLS, ...crates(cells)] })];
    const dice = (match: Match) => match.log.filter((e) => e.t === 'roll').length;
    expect(dice(fake)).toBe(dice(real));
    expect(told(fake, 'solid')).toEqual(told(real, 'solid'));
    expect(told(run('image', {}, 20), 'figment')).toHaveLength(1);
  });
});

describe('a Counterspell', () => {
  const counters = { knows: ['no'], fields: { castsAs: 9 } };
  const asked = (match: Match) => {
    act(match, 'a', 'cast', { spell: 'dart', target: 'a' === match.advance()!.agent ? 'b' : 'a' });
    return match.log.some((e: any) => e.t === 'observe' && e.report === 'casting');
  };
  it('is offered against a caster that is seen', () => {
    expect(asked(pair(counters))).toBe(true);
  });
  it('is neither offered against nor told of a caster out of sight or on another plane', () => {
    const fog = { space: { width: 16, height: 5, levels: 4 } };
    const hidden = pair(counters, {}, { ...fog, initiative: [20, 1], entities: SPELLS });
    hidden.author('referee', [{ ground: { at: [1, 2, 0], layer: 'obscure', value: 'heavy' } }]);
    expect(asked(hidden)).toBe(false);
    expect(asked(pair({ ...counters, has: 'blinded' }))).toBe(false);
    const away = pair({ ...counters, fields: { castsAs: 9, truesight: 120 } }, { fields: { castsAs: 9, plane: 'ethereal' } });
    expect(asked(away)).toBe(false);
  });
});

describe('what else a wall of force stops', () => {
  const state = (match: Match, path: string) => read(match, path);
  it('is a Counterspell, whose caster is told of it', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['force', 'dart'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [9, 2], knows: ['no'], fields: { castsAs: 9 } },
      { id: 'c', side: 'blue', at: [3, 4] },
    ], { initiative: [20, 10, 1], entities: SPELLS, rolls: [1, 1, 6] });
    // `b` lets the wall go up.
    act(match, 'a', 'castWall', { spell: 'force', at: cell(6), up: 0 });
    act(match, 'b', 'holdReaction');
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'c', 'endTurn');
    act(match, 'a', 'cast', { spell: 'dart', target: 'c' });
    act(match, 'b', 'counterspell', { spell: 'no', caster: 'a', via: '', slot: 3, pool: 'slot' });
    expect(value(match, 'c', 'hp')).toBeLessThan(value(match, 'c', 'hpMax') as number);
    expect(value(match, 'b', 'feels')).toEqual([cell(6)]);
  });

  it('is a change of shape, whose caster is told of it', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['force'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [9, 2], knows: ['polymorph'], fields: { castsAs: 9, noMaterial: true } },
    ], { initiative: [20, 1], entities: [...SPELLS, { from: 'polymorph' }, { from: 'wolf-stats' }] as never, rolls: [1] });
    wall(match, 'force');
    act(match, 'b', 'castShape', { spell: 'polymorph', target: 'a' });
    act(match, 'b', 'pickShape', { form: 'wolf-stats' });
    expect([value(match, 'a', 'shaped'), value(match, 'b', 'feels'), state(match, "all.ongoing.exists(w, w.spell.id == 'polymorph')")]).toEqual([false, [cell(6)], false]);
  });

  it("is an area's point of origin, which comes into being on the near side", () => {
    const match = wall(pair({ knows: ['nothing'], fields: { castsAs: 9 } }), 'force');
    rule(match, 'b', 'castAt', { spell: 'nothing', via: '', slot: 1, pool: 'slot', mark: 'a', at: cell(3) });
    expect([state(match, "all.ongoing.filter(w, w.spell.id == 'nothing')[0].origin.x"), value(match, 'b', 'feels')]).toEqual([7, [cell(6)]]);
  });

  it('is one who would mount across it, which costs it the feet of a step', () => {
    const steed = table([
      { id: 'b', side: 'blue', at: [7, 2] },
      { id: 'h', side: 'blue', at: [8, 3], fields: { size: 'large', mountable: true } },
    ], { initiative: [20, 1], entities: SPELLS });
    for (const at of [[8, 2, 0], [7, 3, 0]]) steed.author('referee', [{ ground: { at, layer: 'barrier', value: true } }] as never);
    act(steed, 'b', 'mount', { steed: 'h', control: 'independent' });
    expect([value(steed, 'b', 'riding'), value(steed, 'b', 'movement')]).toEqual([false, 25]);
    expect((value(steed, 'b', 'feels') as unknown[]).length).toBeGreaterThan(0);
  });

  it('is what one falls on to, which it then knows of', () => {
    const match = pair({ at: [9, 2, 3], fields: { flySpeed: 30, hold: 'flying' } });
    match.author('referee', [{ ground: { at: [9, 2, 0], layer: 'barrier', value: true } }] as never);
    rule(match, 'b', 'inflict', { condition: 'prone', by: '', lasts: 0 });
    expect([value(match, 'b', 'pos.z'), value(match, 'b', 'feels')]).toEqual([1, [cell(9)]]);
  });
});

describe('what a creature is told of others', () => {
  /** `b` decides, with `c`, hidden from it, at a place. */
  const unseen = (at: [number, number]) => {
    const match = table([
      { id: 'b', side: 'blue', at: [5, 2] },
      { id: 'a', side: 'red', at: [12, 2] },
      { id: 'c', side: 'red', at },
    ], {
      initiative: [20, 1, 1, 1],
      entities: [{ id: 'cloak', kind: 'effect', fields: { condition: 'invisible', source: 'c', hiding: true, dc: 30 } }],
      links: [{ rel: 'affects', from: 'cloak', to: 'c' }],
    });
    rule(match, 'b', 'dash');
    return driver(match);
  };
  it('is not that one it knows nothing of is beside it', () => {
    expect(firstDifference([unseen([6, 2])], [unseen([14, 4])])).toBeNull();
  });
});

describe('the creature type another looks to be', () => {
  const kind = (match: Match) => told(match, 'contact').find((r) => r.key === 'a').fields.creatureType;

  it('is told by whoever sees it, and not of one it only hears', () => {
    const walks = pair({}, { fields: { creatureType: 'undead' } });
    act(walks, 'a', 'endTurn');
    driver(walks);
    expect(kind(walks)).toBe('undead');
    const blind = pair({ has: 'blinded' }, { fields: { creatureType: 'undead' } });
    act(blind, 'a', 'endTurn');
    driver(blind);
    expect(told(blind, 'contact').find((r) => r.key === 'a').fields).toMatchObject({ seen: false, creatureType: '' });
  });

  it('is what has a medic turn the Undead it sees near it, and nobody else', () => {
    const medic = behaviorsFor(registry).byName.get('medic')!;
    const turning = (creatureType: string, at: [number, number]) => {
      const match = table([
        { id: 'a', at: [1, 2], fields: { ownClericLevel: 5, classOrder: ['cleric'], hitDice: 20 } },
        { id: 'b', at, fields: { creatureType, hitDice: 20 } },
      ]);
      match.advance();
      rollSaves(match);
      const { request, scores } = captureDecision(match, medic) as any;
      return scores[request.options.findIndex((o: any) => o.intent === 'clericTurnUndead')];
    };
    expect(turning('undead', [4, 2])).toBeGreaterThan(1);
    expect(turning('fiend', [4, 2])).toBeLessThan(1);
    expect(turning('undead', [9, 2])).toBeLessThan(1);
  });
});

describe('what a creature sees another do with its action', () => {
  const deeds = (match: Match, id = 'b') => match.experience(id).recall.acted.map(({ fields: { who, did, at } }: any) => [who, did, at]);

  it('is told to those that see it, with whose it was and in what round', () => {
    const match = pair({ at: [4, 2] }, { wields: ['club'] });
    act(match, 'a', 'dodge');
    expect(deeds(match)).toEqual([['a', 'dodge', 1]]);
    // Nobody is told of its own.
    expect(deeds(match, 'a')).toEqual([]);
    for (const [intent, params] of [['cast', { spell: 'dart', target: 'b' }], ['dash', {}], ['disengage', {}], ['attack', { weapon: 'club', target: 'b' }]] as const) {
      const one = pair({ at: [2, 2] }, { wields: ['club'] });
      act(one, 'a', intent, params);
      expect(deeds(one)).toEqual([['a', intent, 1]]);
    }
  });

  it('is not told to one that can\'t see it', () => {
    const match = pair({ at: [9, 2], has: 'blinded' });
    act(match, 'a', 'dodge');
    expect(deeds(match)).toEqual([]);
  });
});

describe('what a creature has found out', () => {
  it('may be exported with it, and is forgotten on another map', () => {
    for (const field of ['feels', 'toldForce', 'snags', 'seesThrough', 'imagines', 'beholds']) expect([field, registry.kinds.get('creature')!.fields.get(field)!.carry]).toEqual([field, true]);
    const match = pair({ fields: { feels: [[8, 2, 0]], snags: [[8, 2, 0]], seesThrough: [[8, 2, 0]] } });
    act(match, 'a', 'endTurn');
    driver(match);
    expect([told(match, 'force'), value(match, 'b', 'snags'), value(match, 'b', 'seesThrough')]).toEqual([[], [], []]);
  });
});

describe('a search', () => {
  it('for a hidden glyph takes the same roll where there is none, and finds one alone', () => {
    const glyph = spell('glyph', { size: 10, hidden: true, springs: true, triggers: ['enter'] });
    const search = (what: string, roll: number) => {
      const match = pair({ at: [12, 2] }, { knows: ['glyph', 'nothing'] }, { initiative: [20, 1], entities: [...SPELLS, glyph], rolls: [roll] });
      rule(match, 'a', 'castAt', { spell: what, via: '', slot: 1, pool: 'slot', mark: 'a', at: cell(7) });
      act(match, 'a', 'endTurn');
      driver(match);
      rule(match, 'b', 'searchGlyph', { at: cell(7) });
      return match;
    };
    const [there, none] = [search('glyph', 5), search('nothing', 5)];
    expect(firstDifference([driver(there)], [driver(none)])).toBeNull();
    // A roll is something a creature may be asked about, such as whether to reroll it.
    expect([d20s(there), d20s(none)]).toEqual([d20s(there), d20s(there)]);
    expect(told(search('glyph', 20), 'glyphs')).toHaveLength(1);
  });
});

describe('camouflaged ground', () => {
  const area = (id: string, more: Record<string, unknown> = {}) => spell(id, { shape: 'sphere', size: 10, range: 150, hidden: true, die: 4, damageType: 'piercing', ...more });
  const AREAS = [area('thorns', { leaves: 'difficult', stepDice: 2 }), area('none')];
  const put = (match: Match, x: number) => match.author('referee', [{ set: { id: 'b', field: 'pos', value: cell(x) } }] as never);
  /** `a` casts at x = 4 while `b` is behind a wall of rock, and `b` then stands at `x`, with its turn begun. */
  const thorns = (x: number, { what = 'thorns', b = {}, seen = false }: { what?: string; b?: Partial<Who>; seen?: boolean } = {}) => {
    const match = pair({ at: [seen ? x : 14, 2], ...b }, { knows: ['thorns', 'none'] }, {
      initiative: [20, 1],
      entities: [...SPELLS, ...AREAS],
      space: { legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [Array(5).fill('..........#.....')] },
    });
    rule(match, 'a', 'castAt', { spell: what, via: '', slot: 1, pool: 'slot', mark: 'a', at: cell(4) });
    put(match, x);
    act(match, 'a', 'endTurn');
    driver(match);
    return match;
  };
  const walk = (match: Match, x: number) => act(match, 'b', 'move', { mode: 'walk', to: cell(x) });
  const at = (match: Match) => [value(match, 'b', 'pos.x'), value(match, 'b', 'movement')];
  const knows = (match: Match) => [told(match, 'glyphs').length, told(match, 'gait')[0].fields.snags.length > 0];
  const unhurt = (match: Match) => value(match, 'b', 'hp') === value(match, 'b', 'hpMax');

  it('tells a driver nothing until its creature has found it', () => {
    for (const x of [14, 7]) {
      const there = thorns(x);
      expect([read(there, 'cellAt(cell(6, 2, 0)).snag'), read(there, 'cellAt(cell(7, 2, 0)).snag')]).toEqual([true, false]);
      expect(firstDifference([driver(there)], [driver(thorns(x, { what: 'none' }))])).toBeNull();
    }
  });

  it('is found by stepping into it, which costs what Difficult Terrain does and hurts', () => {
    const match = thorns(8);
    walk(match, 7);
    expect([at(match), knows(match), unhurt(match)]).toEqual([[7, 25], [0, false], true]);
    walk(match, 6);
    expect([at(match), knows(match), unhurt(match)]).toEqual([[6, 15], [1, true], false]);
  });

  it('stops one with too few feet left, which then knows of it and is offered no such step', () => {
    const match = thorns(7, { b: { fields: { speed: 5 } } });
    walk(match, 6);
    expect([at(match), knows(match), unhurt(match)]).toEqual([[7, 0], [1, true], true]);
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    driver(match);
    const to = offered(match, 'move').map((o) => (o.params.to as any).x);
    expect([to.includes(6), to.includes(8)]).toEqual([false, true]);
  });

  it('is under what else lies on it, whichever ends first', () => {
    for (const first of ['thorns', 'mud']) {
      const match = pair({ at: [14, 2] }, { knows: ['thorns', 'mud'] }, { initiative: [20, 1], entities: [...SPELLS, ...AREAS, area('mud', { leaves: 'difficult', hidden: false })] });
      const ground = () => ['terrain', 'snag'].map((layer) => read(match, `cellAt(cell(4, 2, 0)).${layer}`));
      const end = (id: string) => rule(match, 'a', 'dismiss', { which: read(match, `all.ongoing.filter(w, w.spell.id == '${id}')[0].id`) });
      const lay = (id: string) => rule(match, 'a', 'castAt', { spell: id, via: '', slot: 1, pool: 'slot', mark: 'a', at: cell(4) });
      lay('thorns');
      expect(ground()).toEqual(['open', true]);
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
      lay('mud');
      expect(ground()).toEqual(['difficult', false]);
      end(first);
      expect(ground()).toEqual(first === 'mud' ? ['open', true] : ['difficult', false]);
      end(first === 'mud' ? 'thorns' : 'mud');
      expect(ground()).toEqual(['open', false]);
    }
  });

  it('may be jumped over by one that knows of it, and by no other', () => {
    const over = (seen: boolean) => offered(thorns(7, { seen, b: { fields: { ability: { str: 20, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } } } }), 'jump').some((o) => (o.params.to as any).y === 2 && (o.params.to as any).x === 5);
    expect([over(true), over(false)]).toEqual([true, false]);
  });

  it('is known to its caster, and to whoever saw the place as it was cast', () => {
    const match = thorns(7, { seen: true });
    expect(['a', 'b'].map((id) => value(match, id, 'snags').length > 0)).toEqual([true, true]);
    expect(value(thorns(7, { seen: true, b: { has: 'blinded' } }), 'b', 'snags')).toEqual([]);
  });

  it('is found gone by one that sees the place, and not from elsewhere', () => {
    for (const [x, left] of [[7, 0], [14, 1]] as const) {
      const match = thorns(7, { seen: true });
      put(match, x);
      rule(match, 'a', 'dismiss', { which: read(match, 'all.ongoing[0].id') });
      rule(match, 'b', 'dash');
      expect([read(match, 'cellAt(cell(6, 2, 0)).snag'), ...knows(match)]).toEqual([false, left, left > 0]);
      expect(value(match, 'a', 'snags')).toEqual([]);
    }
  });
});

describe('a linked plant', () => {
  it('is told to one beside it that can make it out, for as long as it lasts', () => {
    const link = { id: 'link', kind: 'spell', fields: { name: 'link', level: 1, form: 'area', shape: 'sphere', size: 5, range: 60, onAppear: false, plantLink: true, lasts: 60 } };
    const beside = (b: Partial<Who>) => {
      const match = pair({ at: [8, 2], ...b }, { knows: ['link'] }, { initiative: [20, 1], entities: [...SPELLS, link] });
      rule(match, 'a', 'castAt', { spell: 'link', via: '', slot: 1, pool: 'slot', mark: 'a', at: cell(7) });
      act(match, 'a', 'endTurn');
      driver(match);
      return match;
    };
    const match = beside({});
    expect(told(match, 'plantways')).toHaveLength(1);
    for (const x of [9, 10]) act(match, 'b', 'move', { mode: 'walk', to: cell(x) });
    expect(told(match, 'plantways')).toEqual([]);
    expect(told(beside({ has: 'blinded' }), 'plantways')).toEqual([]);
  });
});

describe('a power a spell lends', () => {
  it('is told of only until the spell ends', () => {
    const lent = [['wading', 'walksWater'], ['vaporous', 'cloud']] as const;
    const entities = lent.flatMap(([id, power]) => [
      { id, kind: 'spell', fields: { name: id, level: 3, form: 'bestow', range: 30, lasts: 600, [power]: true } },
      { id: `${id}-on-b`, kind: 'effect', fields: { source: 'a' } },
    ]);
    const match = pair({}, {}, {
      initiative: [20, 1],
      entities: [...SPELLS, ...entities],
      links: lent.flatMap(([id]) => [{ rel: 'gives', from: `${id}-on-b`, to: id }, { rel: 'affects', from: `${id}-on-b`, to: 'b' }]),
    });
    act(match, 'a', 'endTurn');
    driver(match);
    expect(lent.map(([id]) => told(match, id).length)).toEqual([1, 1]);
    match.author('referee', lent.map(([id]) => ({ destroy: `${id}-on-b` })) as never);
    rule(match, 'b', 'dash');
    expect(lent.map(([id]) => told(match, id).length)).toEqual([0, 0]);
  });
});

describe('a readied action', () => {
  it('is not triggered by one its creature does not perceive', () => {
    const asked = (hidden: boolean) => {
      const match = table([
        { id: 'a', side: 'red', at: [1, 2] },
        { id: 'b', side: 'blue', at: [4, 2] },
      ], {
        initiative: [20, 1, 1],
        entities: hidden ? [{ id: 'cloak', kind: 'effect', fields: { condition: 'invisible', source: 'b', hiding: true, dc: 30 } }] : [],
        links: hidden ? [{ rel: 'affects', from: 'cloak', to: 'b' }] : [],
      });
      act(match, 'a', 'ready', { trigger: 'approach', response: 'attack' });
      act(match, 'a', 'endTurn');
      for (const x of [3, 2]) act(match, 'b', 'move', { mode: 'walk', to: cell(x) });
      return match.log.some((e: any) => e.t === 'observe' && e.report === 'leaving' && e.agent === 'a');
    };
    expect([asked(false), asked(true)]).toEqual([true, false]);
  });
});

describe('the shipped behaviors', () => {
  it('go round what looks solid and the force they have met, and do not attack through it', () => {
    const [hunter, skirmisher] = ['hunter', 'skirmisher'].map((name) => behaviorsFor(registry).byName.get(name)!);
    const steps = (match: Match) => {
      const { request, scores } = captureDecision(match, hunter) as any;
      return request.options.flatMap((o: any, i: number) => (o.intent === 'move' && scores[i] > 0 ? [`${o.params.to.x},${o.params.to.y}`] : []));
    };
    const match = wall(pair({ at: [7, 2] }), 'force');
    driver(match);
    expect(steps(match)).toContain('6,2');
    act(match, 'b', 'move', { mode: 'walk', to: cell(6) });
    expect(steps(match)).not.toContain('6,2');

    const image = pair({ at: [8, 2] });
    rule(image, 'a', 'castAt', { spell: 'image', via: '', slot: 1, pool: 'slot', mark: 'a', at: cell(6, 2) });
    act(image, 'a', 'endTurn');
    driver(image);
    expect(offered(image, 'move').some((o) => (o.params.to as any).x === 7 && (o.params.to as any).y === 2)).toBe(true);
    // It looks for a way round along what looks solid, and never steps into it.
    expect(steps(image).filter((step: string) => !step.startsWith('8,'))).toEqual([]);

    const bow = wall(pair({ wields: ['bow'], fields: { attacksPerAction: 2, ammo: { none: 0, arrow: 20, bolt: 0, bullet: 0, needle: 0 } } }), 'force');
    const shot = () => {
      const { request, scores } = captureDecision(bow, skirmisher) as any;
      return scores[request.options.findIndex((o: any) => o.intent === 'attack')];
    };
    driver(bow);
    expect(shot()).toBeGreaterThan(0);
    act(bow, 'b', 'attack', { weapon: 'bow', target: 'a' });
    expect(shot()).toBe(0);
  });
});

describe('the public layers', () => {
  it('are those whose every cell anyone who looks may know', () => {
    const layers = Object.entries(registry.space!.layers!).filter(([, layer]) => layer.public).map(([name]) => name).sort();
    expect(layers).toEqual(['cover', 'drag', 'gloom', 'grip', 'hindering', 'ice', 'light', 'low', 'made', 'obscure', 'sunlit', 'terrain']);
  });
});

describe("another creature's Hit Points", () => {
  const shipped = readContent(registry, 'dnd-5e-2024');
  const real = (id: string) => ({ id, kind: shipped.entries.get(id)!.kind, fields: { ...shipped.entries.get(id)!.fields } });
  const HEALS = ['cure-wounds', 'power-word-kill', 'mass-heal', 'hunters-mark'].map(real);
  const KIT = Object.keys(Object.fromEntries(shipped.entries)).find((id) => shipped.entries.get(id)!.fields.stabilizes && shipped.entries.get(id)!.kind === 'item')!;
  /** The features of three classes that count Hit Points, or the spells that do. */
  const CLASSED = { ownClericLevel: 6, ownPaladinLevel: 6, ownRangerLevel: 6, classOrder: ['cleric', 'paladin', 'ranger'], hpBase: 60 };
  const CASTER = { knows: HEALS.map((one) => one.id), fields: { castsAs: 20 } };
  /** Beside `b` stand a foe, `a`, and a friend, `c`, each with 22 at most. */
  const ward = (foe: number, friend: number, { fields = CLASSED, ...more }: Partial<Who> = {}) => table([
    { id: 'b', side: 'blue', at: [5, 2], wields: ['club'], ...more, fields },
    { id: 'a', side: 'red', at: [4, 2], fields: { hp: foe } },
    { id: 'c', side: 'blue', at: [6, 2], fields: { hp: friend }, ...(friend === 0 && { has: 'unconscious' }) },
  ], { initiative: [20, 1, 1, 1], entities: [...HEALS, real(KIT)], links: [{ rel: 'holds', from: 'b', to: KIT }] });
  const PROFILES = [...behaviorsFor(registry).byName.values()];
  const views = (match: Match) => {
    expect(match.advance()!.agent).toBe('b');
    return PROFILES.map((profile) => captureDecision(match, profile));
  };

  it('are told as Bloodied or not, and down at 0, and so score the same either side of a number', () => {
    for (const [one, other] of [[[22, 21], [12, 12]], [[11, 10], [1, 2]], [[22, 1], [13, 9]]]) {
      for (const who of [{}, CASTER]) expect(firstDifference(views(ward(one[0], one[1], who)), views(ward(other[0], other[1], who)))).toBeNull();
    }
    const match = ward(12, 11);
    const seen = Object.fromEntries(told(match, 'contact').map((r) => [r.key, r.fields]));
    expect([seen.a.bloodied, seen.a.down, seen.c.bloodied, seen.c.down]).toEqual([false, false, true, false]);
    expect(Object.keys(seen.a).filter((key) => /hp/i.test(key))).toEqual([]);
    // The control: the request differs at half, in what is told of the one that is Bloodied.
    expect(firstDifference(views(ward(12, 12, CASTER)), views(ward(11, 12, CASTER)))!.path.at(-1)).toBe('bloodied');
    const down = ward(22, 0);
    expect(told(down, 'contact').find((r) => r.key === 'c').fields).toMatchObject({ bloodied: true, down: true, unconscious: true });
  });

  it('are its own to know', () => {
    const match = ward(22, 22, { fields: { ...CLASSED, hp: 7 } });
    match.advance();
    expect([told(match, 'me')[0].fields.hp, told(match, 'known')[0].fields.hpMax]).toEqual([7, value(match, 'b', 'hpMax')]);
  });

  it('are no part of what a healer is asked, and what it gives beyond the need is lost', () => {
    for (const [first, params] of [['preserveLife', {}], ['layOnHands', { target: 'c' }], ['cast', { spell: 'mass-heal', target: 'c' }]] as const) {
      const asked = (hp: number) => {
        const match = ward(22, hp, first === 'cast' ? CASTER : {});
        act(match, 'b', first, params);
        return match;
      };
      expect(value(asked(3), 'c', 'hp')).not.toBe(value(asked(9), 'c', 'hp'));
      expect(firstDifference(views(asked(3)), views(asked(9))), first).toBeNull();
    }
    const match = ward(22, 9);
    act(match, 'b', 'preserveLife');
    act(match, 'b', 'restoreLife', { target: 'c', amount: 10 });
    // None goes past half, and the points are spent.
    expect([value(match, 'c', 'hp'), value(match, 'b', 'preserveLeft')]).toEqual([11, 20]);
  });

  it('are not asked about by Power Word Kill, which the effects settle', () => {
    const kill = (hp: number) => table([
      { id: 'b', side: 'blue', at: [5, 2], knows: ['power-word-kill'], fields: { castsAs: 20 } },
      { id: 'a', side: 'red', at: [4, 2], fields: { hitDice: 40, hp } },
    ], { initiative: [20, 1], entities: HEALS, rolls: Array(12).fill(1) });
    const [weak, strong] = [kill(95), kill(105)].map((match) => { match.advance(); return match; });
    expect(offered(weak, 'cast').map((o) => o.params.target)).toContain('a');
    expect(firstDifference(views(weak), views(strong))).toBeNull();
  });

  it('stay in the sight of the Game Master', () => {
    const match = ward(17, 3);
    match.adjudicate('referee', 'c', 'inflict', { condition: 'prone', by: '', lasts: 0 });
    expect([read(match, "all.creature.filter(c, c.id == 'a')[0].hp"), read(match, "all.creature.filter(c, c.id == 'c')[0].hp")]).toEqual([17, 3]);
  });
});

describe('what an unseen enemy carries', () => {
  const CATALOGUES = ['weapon', 'armor', 'spell', 'guise', 'legendaryAction'];
  /** A Guard, with the first turn, against `foe`, both as the content has them. */
  const guard = (foe: string): Match => {
    const match = new Match(registry, loadScenario(registry, {
      format: 5, scenario: { id: 'met' }, ruleset: { id: registry.id, version: registry.version }, seats: { b: {}, a: {} },
      space: { width: 20, height: 5, levels: 4 },
      entities: [
        { id: 'b', from: 'guard', fields: { seat: 'b', side: 'blue', pos: [1, 2, 0] } },
        { id: 'a', from: foe, fields: { seat: 'a', side: 'red', pos: [18, 2, 0] } },
      ],
      end: [{ when: 'false', outcome: { result: "'win'" } }],
    } as never, { content: readContent(registry, 'dnd-5e-2024') }), 1, { rolls: [20, 1] });
    match.advance();
    return match;
  };
  const entries = (match: Match) => Object.fromEntries(CATALOGUES.map((kind) => [kind, match.request().entities[kind].map(({ id }) => id)]));

  it('is not told to a Guard that meets a Mage, a Noble, a Werewolf or an Imp', () => {
    const bare = guard('guard');
    expect(entries(bare)).toEqual({ weapon: ['spear'], armor: [], spell: [], guise: [], legendaryAction: [] });
    for (const [foe, kind, id] of [['mage', 'spell', 'fireball'], ['noble', 'weapon', 'rapier'], ['werewolf', 'guise', 'werewolf-wolf'], ['imp', 'guise', 'imp-rat']]) {
      const match = guard(foe);
      expect(match.state.entities[id]?.kind, foe).toBe(kind);
      expect(match.advance()!.agent, foe).toBe('b');
      expect(entries(match), foe).toEqual(entries(bare));
      expect(Object.keys(match.agentView('b').entities), foe).not.toContain(id);
    }
  });

  it('gives a driver the same request whatever that is, until it is used', () => {
    const armed = (a: Partial<Who>) => table([
      { id: 'b', side: 'blue', at: [9, 2], wields: ['club'], fields: { mastered: ['club', 'bow'] } }, { id: 'a', side: 'red', at: [1, 2], ...a, fields: { castsAs: 5 } },
    ], { initiative: [20, 1] });
    const bare = armed({});
    for (const a of [{ knows: ['bolt'] }, { knows: ['blast', 'hold'] }, { wields: ['bow'] }]) {
      expect(firstDifference([driver(armed(a))], [driver(bare)]), JSON.stringify(a)).toBeNull();
    }
    // What it casts is told under an id that core gives, which doesn't count what the enemy carries.
    const held = (a: Partial<Who>, more: Table = {}) => {
      const match = table([
        { id: 'b', side: 'blue', at: [9, 2], knows: ['hold'], fields: { castsAs: 9 } }, { id: 'a', side: 'red', at: [1, 2], ...a },
      ], { initiative: [20, 1], ...more });
      act(match, 'b', 'cast', { spell: 'hold', target: 'a' });
      return driver(match);
    };
    const pack = { entities: [{ id: 'pack', kind: 'item', fields: { name: 'pack' } }] };
    expect(firstDifference([held({ knows: ['blast'] }, pack)], [held({})])).toBeNull();
    expect((held({}).request.reports as Record<string, { key: string }[]>).sustained).toMatchObject([{ key: 'ongoing#1' }]);
  });
});

describe('wounds that close by themselves', () => {
  const real = (id: string) => { const found = readContent(registry, 'dnd-5e-2024').entries.get(id)!; return { id, kind: found.kind, fields: found.fields }; };
  const more = { blocks: ['troll-stats', 'troll-rend'].map(real), links: [{ rel: 'strikes', from: 'troll-stats', to: 'troll-rend' }] };
  /** `b`'s first request after a Troll of so many of its 94 Hit Points has begun a turn. */
  const after = (hp: number, a: Partial<Who> = {}) => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], ...a, fields: { statBlock: ['troll-stats'], hp, ...a.fields } }, { id: 'b', side: 'blue', at: [12, 2] },
    ], { initiative: a.has ? [20, 20, 1] : [20, 1], ...more });
    act(match, 'a', 'endTurn');
    return match;
  };

  it('are seen to have closed, and nothing is told of how far gone it was or is', () => {
    const [one, other] = [after(60), after(80)];
    expect(value(one, 'a', 'hp')).not.toBe(value(other, 'a', 'hp'));
    expect(told(one, 'mending').map((r) => [r.key, r.fields])).toEqual([['a', { at: 1 }]]);
    expect(firstDifference([driver(one)], [driver(other)])).toBeNull();
    // The control: with nothing to close there is nothing to see.
    expect(told(after(94), 'mending')).toEqual([]);
  });

  it('are not told of to one that doesn’t see them', () => {
    const [hurt, whole] = [after(60, { has: 'invisible' }), after(94, { has: 'invisible' })];
    expect(firstDifference([driver(hurt)], [driver(whole)])).toBeNull();
  });
});

describe('a spell on a creature', () => {
  const real = (id: string) => { const found = readContent(registry, 'dnd-5e-2024').entries.get(id)!; return { id, kind: found.kind, fields: found.fields }; };
  const veil = { id: 'veil', kind: 'spell', fields: { name: 'veil', level: 1, form: 'bestow', reach: 'touch', friendly: true, acBonus: 2, lasts: 600 } };
  const facing = (cast: boolean) => {
    const match = table([
      { id: 'a', side: 'red', at: [2, 2], knows: ['veil'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [8, 2], knows: ['dispel-magic'], fields: { castsAs: 9 } },
    ], { initiative: [20, 1], entities: [veil, real('dispel-magic')] });
    if (cast) act(match, 'a', 'cast', { spell: 'veil', slot: 1, target: 'a' });
    act(match, 'a', 'endTurn');
    return match;
  };

  it('is unknown to one that would dispel it until it has tried, which tells it where there was none', () => {
    const [under, bare] = [facing(true), facing(false)];
    const nothing = (match: Match) => told(match, 'nothing').map((r) => [r.fields.target, r.fields.spell]);
    expect([nothing(under), nothing(bare)]).toEqual([[], []]);
    expect(offered(under, 'castDispel').length).toBe(offered(bare, 'castDispel').length);
    for (const match of [under, bare]) act(match, 'b', 'castDispel', { spell: 'dispel-magic', slot: 3, target: 'a' });
    expect([nothing(under), nothing(bare)]).toEqual([[], [['a', 'dispel-magic']]]);
  });
});

describe('what a creature is told of itself', () => {
  /** What `b` is given when it is `a` that has the fact, and what is told when `b` has it. */
  const both = (fields: Record<string, unknown>, more: Partial<Who> = {}, extra: Table = {}) => {
    const plain: Who = { id: 'a', side: 'red', at: [3, 2] };
    const as = (who: Who) => driver(ended(table([who, { id: 'b', side: 'blue', at: [9, 2] }], { initiative: [20, 1], ...extra })));
    return firstDifference([as({ ...plain, ...more, fields })], [as({ ...plain, ...more, fields: {} })]);
  };
  const ended = (match: Match) => { act(match, 'a', 'endTurn'); return match; };

  it('is told to nobody else: its modifiers, its Proficiency Bonus and what it is trained with', () => {
    const more = { wields: ['club'] };
    expect(both({ ability: { str: 16, dex: 20, con: 12, int: 10, wis: 13, cha: 8 } }, more)).toBeNull();
    expect(both({ cr: '9' }, more)).toBeNull();
    expect(both({ weaponTraining: ['simple'] }, more)).toBeNull();
    const match = table([{ id: 'a', at: [3, 2], wields: ['club'], fields: { cr: '9' } }, { id: 'b', at: [9, 2] }]);
    expect(told(match, 'known')[0].fields).toMatchObject({ dexMod: 2, pb: 4, strMod: 3 });
  });

  it('is told to nobody else: how it casts, and what of its spells spares its friends', () => {
    expect(both({ castsAs: 17 })).toBeNull();
    const mine = table([{ id: 'a', at: [3, 2], fields: { castsAs: 9 } }, { id: 'b', at: [9, 2] }]);
    expect(told(mine, 'magicState')[0].fields).toMatchObject({ attacks: [value(mine, 'a', 'spellAttack')], dcs: [value(mine, 'a', 'spellDc')], best: 0 });
    const evoker = (level: number) => ({ ownWizardLevel: level, wizardPath: 'evoker', classOrder: ['wizard'], hitDice: level, hpBase: 40, cr: '', statedAc: 0, castingAs: { wizard: 'int' }, sourceClass: { wizard: 'wizard' } });
    const told_ = (level: number) => told(table([{ id: 'a', at: [3, 2], fields: evoker(level) }, { id: 'b', at: [9, 2] }]), 'sculpting');
    expect([told_(5).length, told_(6).map((r) => r.fields)]).toEqual([0, [{ school: 'evocation' }]]);
  });

  it('is told to nobody else: what an attack of its own body does', () => {
    const block = (die: number): Table => ({
      blocks: [
        { id: 'beast', kind: 'statBlock', fields: { name: 'Beast', size: 'medium', creatureType: 'beast', cr: '1', hitDice: 4, ac: 12, speed: 30, ability: { str: 16, dex: 14, con: 12, int: 3, wis: 12, cha: 6 } } },
        { id: 'bite', kind: 'attack', fields: { name: 'Bite', ability: 'str', dice: 2, die, damageType: 'piercing' } },
      ],
      links: [{ rel: 'strikes', from: 'beast', to: 'bite' }],
    });
    const facing = (die: number, first = 'a') => table([
      { id: first, side: 'red', at: [3, 2], fields: { statBlock: ['beast'] } }, { id: 'b', side: 'blue', at: [9, 2] },
    ], { initiative: [20, 1], ...block(die) });
    expect(told(facing(6), 'blow').map((r) => r.fields)).toEqual([{ reach: 5, maxRange: 5, bonus: 5, damage: 10, kind: 'piercing' }]);
    expect(firstDifference([driver(ended(facing(6)))], [driver(ended(facing(10)))])).toBeNull();
  });

  it('is told to nobody else: that it tried to hide and failed', () => {
    const wall = ['.....', '..#..', '.....'];
    const space = { levels: 2, legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [wall, wall] };
    const hiding = (tries: boolean) => {
      const match = table([
        { id: 'a', side: 'red', at: [1, 1], fields: { nimbleEscape: true, ability: { str: 10, dex: 6, con: 10, int: 10, wis: 10, cha: 10 } } }, { id: 'b', side: 'blue', at: [3, 1] },
      ], { initiative: [20, 1], space, rolls: [1] });
      if (tries) act(match, 'a', 'nimbleHide');
      return match;
    };
    const failed = hiding(true);
    expect(told(failed, 'exposed').map((r) => r.fields)).toEqual([{ pos: cell(1, 1), at: 1 }]);
    expect(firstDifference([driver(ended(failed))], [driver(ended(hiding(false)))])).toBeNull();
  });

  it('is told to nobody else: which of its spells it has from a source that isn’t its best', () => {
    const tome = (via: string) => ({ ability: { str: 16, dex: 14, con: 12, int: 10, wis: 18, cha: 8 }, castingAs: { wizard: 'int', cleric: 'wis' }, castsAs: 9, preparedBy: { [via]: ['dart'] } });
    const of = (via: string) => table([{ id: 'a', side: 'red', at: [3, 2], knows: ['dart'], fields: tome(via) }, { id: 'b', side: 'blue', at: [9, 2] }], { initiative: [20, 1], entities: SPELLS });
    const book = (match: Match) => told(match, 'spellbook').map((r) => [r.fields.aside, r.fields.asideFrom]);
    expect([book(of('wizard')), book(of('cleric'))]).toEqual([[[['dart'], ['wizard']]], [[[], []]]]);
    expect(firstDifference([driver(ended(of('wizard')))], [driver(ended(of('cleric')))])).toBeNull();
  });

  it('is told to nobody else: that it can do only one thing in its turn', () => {
    const dazed = (oneDeed: boolean) => table([{ id: 'a', side: 'red', at: [3, 2] }, { id: 'b', side: 'blue', at: [9, 2] }], {
      initiative: [20, 1], entities: [{ id: 'daze', kind: 'effect', fields: { source: 'a', oneDeed } }], links: [{ rel: 'affects', from: 'daze', to: 'a' }],
    });
    const either = (match: Match) => told(match, 'me')[0].fields.either;
    expect([either(dazed(true)), either(dazed(false))]).toEqual([true, false]);
    expect(firstDifference([driver(ended(dazed(true)))], [driver(ended(dazed(false)))])).toBeNull();
  });

  it('is told to nobody else: whether what it raised has its orders, or what shapes it can take', () => {
    const wood = [{ id: 'hound', kind: 'statBlock', fields: { name: 'Hound', size: 'medium', creatureType: 'beast', cr: '1/4', hitDice: 2, ac: 12, speed: 40, ability: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 } } }];
    const lord = (ordered: boolean) => table([
      { id: 'a', side: 'red', at: [3, 2], knows: ['raise'], fields: { castsAs: 9 } }, { id: 'b', side: 'blue', at: [9, 2] },
      { id: 'pet', side: 'red', at: [2, 2], fields: { statBlock: ['hound'], ordered } },
    ], {
      initiative: [20, 10, 1], blocks: wood,
      entities: [
        { id: 'raise', kind: 'spell', fields: { name: 'raise', level: 2, form: 'summon', range: 60, lasts: 600, variants: ['hound'], commandCosts: true, orderHolds: true } },
        { id: 'work', kind: 'ongoing', fields: { spell: 'raise', caster: 'a', level: 2, left: 600 } },
      ],
      links: [{ rel: 'calls', from: 'raise', to: 'hound' }, { rel: 'raises', from: 'work', to: 'pet' }],
    });
    const orders = (match: Match) => told(match, 'servants').map((r) => r.fields.orders);
    expect([orders(lord(true)), orders(lord(false))]).toEqual([[true], [false]]);
    expect(firstDifference([driver(ended(lord(true)))], [driver(ended(lord(false)))])).toBeNull();

    const druid = (knownForms: string[]) => table([
      { id: 'a', side: 'red', at: [3, 2], fields: { ownDruidLevel: 2, classOrder: ['druid'], hpBase: 14, knownForms } }, { id: 'b', side: 'blue', at: [9, 2] },
    ], { initiative: [20, 1], blocks: wood });
    expect(told(druid(['hound']), 'druidForms').map((r) => r.fields)).toMatchObject([{ forms: ['hound'], paces: [40] }]);
    expect(told(druid([]), 'druidForms').map((r) => r.fields)).toMatchObject([{ forms: [], paces: [], blows: [] }]);
    expect(firstDifference([driver(ended(druid(['hound'])))], [driver(ended(druid([])))])).toBeNull();
  });
});

describe('one that aims a second ray', () => {
  const rays = { id: 'rays', kind: 'spell', fields: { name: 'rays', level: 0, form: 'attack', range: 120, count: 3, dice: 0, die: 6, flat: 1 } };
  const aiming = (statedAc: number) => {
    const match = table([
      { id: 'b', side: 'blue', at: [3, 2], knows: ['rays'], fields: { castsAs: 9 } }, { id: 'a', side: 'red', at: [9, 2], fields: { statedAc } }, { id: 'c', side: 'red', at: [9, 4] },
    ], { initiative: [20, 10, 1], entities: [rays], rolls: [12] });
    act(match, 'b', 'cast', { spell: 'rays', slot: 0, target: 'a' });
    return match;
  };

  it('is told whom it aimed the last at, and no more of that one than the ray showed', () => {
    const [low, high] = [aiming(10), aiming(13)];
    expect([value(low, 'a', 'armorClass'), value(high, 'a', 'armorClass')]).toEqual([10, 13]);
    expect(told(low, 'aiming').map((r) => r.fields.chosen)).toEqual([['a']]);
    expect(firstDifference([driver(low)], [driver(high)])).toBeNull();
    // The control: a ray that misses shows that it did.
    expect(firstDifference([driver(low)], [driver(aiming(30))])).not.toBeNull();
  });
});
