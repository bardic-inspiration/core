// The spells with rules of their own, against what keeps magic from getting through (SRD 5.2): each works on a creature
// in the open, and does nothing to it in an Antimagic Field.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { rollSaves } from './helpers.ts';
import { act, cell, dice, end, field, has, lost, mage, NULL, ongoing, settle, ward } from './dnd-screens.ts';
import { fields, offers, rule, targets, value, type Table, type Who } from './dnd-table.ts';

const WIDE = { width: 60, height: 9, levels: 4 };
const ones = Array(80).fill(1);
/** Hits, then small dice. */
const hits = [15, ...ones];
type More = Table & { also?: string[]; a?: Partial<Who>; b?: Partial<Who>; others?: Who[] };
/**
 * `a` stands beside `b`, and `f` 10 feet beyond it, who puts up a field that takes in `b` and not `a`. `first` is what `a`
 * does on a turn before that, and `then` what it does on the next.
 */
const scene = (nulled: boolean, knows: string[], first: (match: Match) => void, then: (match: Match) => void, { a, b, others = [], ...more }: More = {}) => {
  const match = field([
    mage('a', [6, 2], 'red', knows, a), mage('f', [9, 2], 'red', [NULL]), ...others,
    { id: 'b', side: 'blue', at: [7, 2], ...b, fields: { hitDice: 20, ...b?.fields } },
  ], { rolls: hits, space: WIDE, ...more });
  first(match);
  end(match, 'a');
  if (nulled) ward(match, 'f');
  end(match, 'f', ...others.map((one) => one.id), 'b');
  then(match);
  rollSaves(match);
  return match;
};
const none = () => {};
const self = (spell: string, slot: number) => (match: Match) => act(match, 'a', 'cast', { spell, slot, target: 'a' });
const hurts = (match: Match) => lost(match, 'b') > 0;
const both = (run: (nulled: boolean) => unknown) => [run(false), run(true)];

describe('what a spell already cast does on a later turn', () => {
  const MADE = { rolls: ones };
  it.each<[string, string[], (match: Match) => void, (match: Match) => void, More]>([
    ['the flame of Produce Flame', ['produce-flame'], self('produce-flame', 0), (m) => act(m, 'a', 'hurlFlame', { target: 'b' }), { rolls: [15, 15, ...ones], also: ['produce-flame-hurl'] }],
    ['a Flame Blade', ['flame-blade'], self('flame-blade', 2), (m) => act(m, 'a', 'slashBlade', { target: 'b' }), {}],
    ['a Fey spirit', ['conjure-fey'], (m) => { act(m, 'a', 'castAt', { spell: 'conjure-fey', slot: 6, mark: 'a' }, false); if (offers(m).includes('holdReaction')) act(m, 'a', 'holdReaction'); },
      (m) => act(m, 'a', 'feySpiritStep', { to: cell(6, 3), target: 'b' }), {}],
    ['an Arcane Hand', ['arcane-hand'], (m) => { self('arcane-hand', 5)(m); act(m, 'a', 'holdReaction'); }, (m) => act(m, 'a', 'handAct', { to: cell(6, 3), deed: 'fist', target: 'b' }), {}],
    ['a hound', ['faithful-hound'], (m) => act(m, 'a', 'castAt', { spell: 'faithful-hound', slot: 4, mark: 'b' }), none, MADE],
  ])('%s strikes nobody in an Antimagic Field', (_, knows, first, then, more) => {
    expect(both((nulled) => hurts(scene(nulled, knows, first, then, more)))).toEqual([true, false]);
  });

  it('an Arcane Hand takes hold of nobody there', () => {
    expect(both((nulled) => has(scene(nulled, ['arcane-hand'], (m) => { self('arcane-hand', 5)(m); act(m, 'a', 'holdReaction'); },
      (m) => act(m, 'a', 'handAct', { to: cell(6, 3), deed: 'grasping', target: 'b' }), MADE), 'b', 'grappled'))).toEqual([true, false]);
  });

  it('Detect Thoughts probes no mind there', () => {
    expect(both((nulled) => scene(nulled, ['detect-thoughts'], self('detect-thoughts', 2), (m) => act(m, 'a', 'probeThoughts', { target: 'b' }), MADE).experience('b').reports.probed?.length ?? 0)).toEqual([1, 0]);
  });

  it('Dispel Evil and Good sends nothing home from there, and is spent', () => {
    expect(both((nulled) => {
      const match = scene(nulled, ['dispel-evil-and-good'], self('dispel-evil-and-good', 5), (m) => act(m, 'a', 'dismissOutsider', { target: 'b' }), { ...MADE, b: { fields: { creatureType: 'fiend' } } });
      return [fields(match, 'b').plane, ongoing(match).some((w) => w.spell === 'dispel-evil-and-good')];
    })).toEqual([['away', false], ['material', false]]);
  });

  it('a blow by one with Divine Favor deals no Radiant damage there', () => {
    expect(both((nulled) => lost(scene(nulled, ['divine-favor'], self('divine-favor', 1), (m) => act(m, 'a', 'attack', { target: 'b', weapon: 'club' }), { a: { wields: ['club'] } }), 'b'))).toEqual([5, 4]);
  });

  it('nor do the flames of a Fire Shield burn who strikes from there', () => {
    expect(both((nulled) => hurts(scene(nulled, ['fire-shield'], (m) => { act(m, 'a', 'cast', { spell: 'fire-shield', slot: 4, target: 'a' }, false); act(m, 'a', 'pickOption', { choice: 'fire-shield-warm' }); },
      (m) => { end(m, 'a', 'f'); act(m, 'b', 'punch', { target: 'a' }); }, { also: ['fire-shield-warm', 'fire-shield-chill'] })))).toEqual([true, false]);
  });
});

describe('a spell cast at one in an Antimagic Field', () => {
  it('Meteor Swarm leaves it alone', () => {
    expect(both((nulled) => hurts(scene(nulled, ['meteor-swarm'], none, (m) => act(m, 'a', 'castSwarm', { spell: 'meteor-swarm', slot: 9, target: 'b' }), { rolls: ones, a: { fields: { hitDice: 60 } } })))).toEqual([true, false]);
  });

  it('a smite adds nothing to the blow it rides on', () => {
    expect(both((nulled) => lost(scene(nulled, ['divine-smite'], none, (m) => { act(m, 'a', 'attack', { target: 'b', weapon: 'club' }, false); act(m, 'a', 'castRider', { spell: 'divine-smite', slot: 1 }); }, { a: { wields: ['club'] } }), 'b')))
      .toEqual([6, 4]);
  });

  it.each([['nightmare', 'dream', { spell: 'dream', via: '', slot: 5, pool: 'slot', target: 'b' }, (m: Match) => hurts(m)],
    ['scry', 'scrying', { via: '', target: 'b', known: 'firsthand', holding: 'nothing' }, (m: Match) => value(m, 'a', 'watches.size()') === 1]] as const)('%s doesn’t find it', (intent, spell, params, done) => {
    expect(both((nulled) => done(scene(nulled, [spell], none, (m) => rule(m, 'a', intent, params), { rolls: ones })))).toEqual([true, false]);
  });

  it('a Wish heals an ally in the open and none there', () => {
    expect(both((nulled) => lost(scene(nulled, ['wish'], (m) => rule(m, 'b', 'hurt', { amount: 20, damageType: 'fire' }), (m) => { act(m, 'a', 'castWish', { slot: 9, pool: 'slot' }); act(m, 'a', 'wishHealth'); }, { rolls: ones, b: { side: 'red' } }), 'b')))
      .toEqual([0, 20]);
  });
});

describe('a steed’s gifts', () => {
  it('frighten nobody in an Antimagic Field', () => {
    const glare = (nulled: boolean) => {
      const match = field([mage('a', [1, 2], 'red', []), { id: 's', side: 'red', at: [6, 2], fields: { statBlock: ['steed-fiend'], seat: 'a' } }, mage('f', [9, 2], 'red', [NULL]), { id: 'b', side: 'blue', at: [7, 2] }],
        { initiative: [10, 9, 20, 1], rolls: ones, blocks: [{ from: 'steed-fiend' }] });
      if (nulled) ward(match, 'f');
      end(match, 'f', 'a');
      if (targets(match, 'fellGlare').includes('b')) act(match, 'a', 'fellGlare', { target: 'b' });
      return has(match, 'b', 'frightened');
    };
    expect(both(glare)).toEqual([true, false]);
  });
});

describe('an Arcane Sword', () => {
  const made = { entities: [{ id: 'small-sword', kind: 'item', fields: { name: 'small sword', componentFor: 'arcane-sword' } }], links: [{ rel: 'holds', from: 'a', to: 'small-sword' }] };
  it('strikes from where it is, past force that is before its caster', () => {
    const run = (x: number) => {
      const match = field([mage('a', [1, 2], 'red', ['arcane-sword']), mage('c', [2, 3], 'red', ['wall-of-force']), { id: 'b', side: 'blue', at: [9, 2], fields: { hitDice: 20 } }], { rolls: Array(40).fill(4).map((n, i) => (i % 5 ? n : 15)), space: WIDE, ...made });
      act(match, 'a', 'cast', { spell: 'arcane-sword', slot: 7, target: 'b' });
      const at = ongoing(match)[0].aim;
      end(match, 'a');
      act(match, 'c', 'castWall', { spell: 'wall-of-force', at: cell(x), up: 0 }, false);
      act(match, 'c', 'runWall', { run: 'south', side: 1 });
      end(match, 'c', 'b');
      const before = lost(match, 'b');
      act(match, 'a', 'swordStrike', { target: 'b' });
      return [at.x, lost(match, 'b') > before];
    };
    // It hovers in a space beside its target.
    expect(run(4)).toEqual([8, true]);
  });

  it('and strikes nobody in an Antimagic Field', () => {
    expect(both((nulled) => {
      let before = 0;
      const match = scene(nulled, ['arcane-sword'], (m) => { act(m, 'a', 'cast', { spell: 'arcane-sword', slot: 7, target: 'b' }); before = lost(m, 'b'); }, (m) => act(m, 'a', 'swordStrike', { target: 'b' }), { rolls: Array(40).fill(4).map((n, i) => (i % 5 ? n : 15)), ...made });
      return lost(match, 'b') > before;
    })).toEqual([true, false]);
  });
});

describe('a Prismatic Wall between a caster and its target', () => {
  /** `b` is behind a wall across the middle, and `c`, who casts, before it. */
  const walled = (knows: string[], c: Partial<Who> = {}, { others = [], ...more }: More = {}, gone = 0) => {
    const match = field([mage('a', [20, 4], 'blue', ['prismatic-wall']), mage('c', [1, 4], 'red', knows, c), { id: 'b', side: 'blue', at: [10, 4], fields: { hitDice: 60 } }, ...others], { rolls: ones, space: { width: 30, height: 9, levels: 8 }, ...more });
    act(match, 'a', 'castWall', { spell: 'prismatic-wall', at: cell(9, 4), up: 0 }, false);
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    for (const means of ['cold', 'wind', 'force', 'passage', 'fire', 'daylight'].slice(0, gone)) rule(match, 'a', 'breakLayer', { means });
    end(match, 'a');
    return match;
  };
  it.each([['at one behind it', 12], ['on this side of it', 8]])('stops a Fireball cast %s, until its indigo layer is gone', (_, x) => {
    const run = (gone: number) => {
      const match = walled(['fireball'], {}, {}, gone);
      rule(match, 'c', 'castAt', { spell: 'fireball', via: '', slot: 3, pool: 'slot', mark: 'b', at: cell(x, 4) });
      settle(match);
      return hurts(match);
    };
    expect([run(0), run(6)]).toEqual([false, true]);
  });

  it('lets no lasting area be cast beyond it', () => {
    const run = (gone: number) => {
      const match = walled(['moonbeam'], {}, {}, gone);
      act(match, 'c', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
      return ongoing(match).some((w) => w.spell === 'moonbeam');
    };
    expect([run(0), run(6)]).toEqual([false, true]);
  });

  it('stops a Fire Storm called down beyond it', () => {
    const run = (gone: number) => {
      const match = walled(['fire-storm'], {}, {}, gone);
      act(match, 'c', 'castStorm', { spell: 'fire-storm', slot: 7, at: cell(10, 4) });
      return hurts(match);
    };
    expect([run(0), run(6)]).toEqual([false, true]);
  });

  it('stops what a magic weapon fires by its orange layer, and what a plain one does by its red', () => {
    const bow = (magical: boolean) => ({ id: 'b-1', kind: 'weapon', fields: { name: 'bow', dice: 1, die: 6, damageType: 'piercing', ranged: true, range: 150, longRange: 600, magical } });
    const run = (magical: boolean, gone: number) => {
      const match = walled([], { wields: ['b-1'] }, { entities: [bow(magical)], rolls: Array(20).fill(6) }, gone);
      if (targets(match, 'attack').includes('b')) act(match, 'c', 'attack', { target: 'b', weapon: 'b-1' });
      else act(match, 'c', 'attackSpot', { weapon: 'b-1', at: cell(10, 4) });
      return hurts(match);
    };
    expect([run(false, 0), run(false, 1), run(true, 1), run(true, 2)]).toEqual([false, true, false, true]);
  });

  it('may be shaped into a globe in the air, closed above and below', () => {
    const match = field([mage('a', [1, 4], 'blue', ['prismatic-wall'])], { space: { width: 30, height: 12, levels: 14 } });
    act(match, 'a', 'castWall', { spell: 'prismatic-wall', at: cell(9, 5), up: 30 }, false);
    act(match, 'a', 'runWall', { run: 'dome', side: 1 });
    const cells: any[] = ongoing(match)[0].cells;
    const has = (x: number, y: number, z: number) => cells.some((p) => p.x === x && p.y === y && p.z === z);
    const levels = cells.filter((p) => p.x === 9 && p.y === 5).map((p) => p.z).sort((p, q) => p - q);
    expect(levels).toHaveLength(2);
    // As far below its middle as above it, and open inside.
    expect([levels[0] + levels[1], has(9, 5, 6), has(9 - (levels[1] - 6), 5, 6)]).toEqual([12, false, true]);
  });
});

describe('a Globe of Invulnerability', () => {
  it('keeps out the burst of a Delayed Blast Fireball its level screens', () => {
    const run = (up: boolean) => {
      const match = field([mage('a', [1, 2], 'red', ['delayed-blast-fireball']), mage('b', [10, 2], 'blue', ['globe-of-invulnerability'], { fields: { hitDice: 60 } })], { rolls: ones });
      act(match, 'a', 'castAt', { spell: 'delayed-blast-fireball', slot: 7, mark: 'b' });
      end(match, 'a');
      if (up) ward(match, 'b', 'globe-of-invulnerability', 8);
      end(match, 'b');
      act(match, 'a', 'dismiss');
      return hurts(match);
    };
    expect(both(run)).toEqual([true, false]);
  });
});

describe('a Symbol that is set off', () => {
  /** `a` draws it at its feet and steps away. `f`, `near` and `b` are in its sphere when `b` sets it off. */
  const triggered = (shelter: string | null) => {
    const match = field([
      mage('a', [1, 4], 'red', ['symbol']), mage('f', [12, 4], 'red', shelter ? [shelter] : [], { fields: { hitDice: 60 } }),
      { id: 'near', side: 'red', at: [8, 7], fields: { hitDice: 60 } }, { id: 'b', side: 'blue', at: [6, 4], fields: { hitDice: 60 } },
    ], {
      rolls: ones, space: WIDE, also: ['symbol-death', 'symbol-death-open'],
      entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'symbol' } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }],
    });
    const others = ['f', 'near', 'b'];
    act(match, 'a', 'beginCast', { spell: 'symbol' });
    for (let turn = 0; turn < 9; turn++) {
      end(match, 'a', ...others);
      act(match, 'a', 'keepCasting');
    }
    end(match, 'a', ...others);
    act(match, 'a', 'castAt', { spell: 'symbol', mark: 'a' }, false);
    act(match, 'a', 'pickOption', { choice: 'symbol-death' });
    act(match, 'a', 'move', { to: cell(0, 4), mode: 'walk' });
    end(match, 'a');
    if (shelter) ward(match, 'f', shelter, 8);
    end(match, 'f', 'near');
    const rolled = dice(match, 10);
    for (const x of [5, 4, 3, 2]) if (dice(match, 10) === rolled) act(match, 'b', 'move', { to: cell(x, 4), mode: 'walk' });
    return { hurt: ['near', 'b', 'f'].map((id) => lost(match, id)), rolls: dice(match, 10) - rolled };
  };
  it('deals what it rolls once to all in its sphere, and nothing to one that a ward keeps it from', () => {
    const open = triggered(null);
    expect(open.rolls).toBe(1);
    expect(open.hurt[0]).toBeGreaterThan(0);
    expect(new Set(open.hurt).size).toBe(1);
    for (const shelter of [NULL, 'globe-of-invulnerability']) {
      expect(triggered(shelter)).toEqual({ rolls: 1, hurt: [open.hurt[0], open.hurt[0], 0] });
    }
  });
});

describe('Telekinesis on a thing', () => {
  it.each([['rock', { '#': { terrain: 'rock' } }], ['nothing', { '#': {} }]])('has %s in its way', (what, legend) => {
    const rows = ['..........', '..........', '....#.....', '..........', '..........'];
    const match = field([mage('a', [6, 4], 'red', ['telekinesis']), { id: 'b', side: 'blue', at: [8, 2] }], {
      rolls: ones, space: { legend: { '.': {}, ...legend }, levels: 3, rows: [rows] }, entities: [{ id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', lies: [[6, 2, 0]] } }],
    });
    act(match, 'a', 'cast', { spell: 'telekinesis', slot: 5, target: 'b' }, false);
    act(match, 'a', 'heave', { dx: 0, dy: 0, dz: 0 });
    end(match, 'a', 'b');
    rule(match, 'a', 'heaveThing', { thing: 'crate', holder: '', dx: -4, dy: 0 });
    expect(match.state.entities.crate.fields.lies).toEqual([cell(what === 'rock' ? 6 : 2)]);
  });
});

describe('force between a creature and what comes at it', () => {
  /** `c` raises a wall of force across the row, between `a` or `m` and `b`, or doesn't. */
  const parted = (walled: boolean, first: Who, then: (match: Match) => void, more: More = {}) => {
    const match = field([mage('c', [1, 8], 'red', ['wall-of-force']), first, { id: 'b', side: 'blue', at: [9, 4], fields: { hitDice: 60 } }], { initiative: [20, 5, 1], rolls: ones, space: WIDE, ...more });
    if (walled) {
      act(match, 'c', 'castWall', { spell: 'wall-of-force', at: cell(8, 4), up: 0 }, false);
      act(match, 'c', 'runWall', { run: 'south', side: 1 });
    }
    end(match, 'c');
    then(match);
    return match;
  };
  it('stops a monster’s breath', () => {
    expect(both((walled) => hurts(parted(walled, { id: 'm', side: 'red', at: [6, 4], fields: { statBlock: ['gold-dragon-wyrmling-stats'] } }, (m) => {
      rollSaves(m);
      act(m, 'm', 'monsterBreathe', m.request().options.find((o) => o.intent === 'monsterBreathe' && o.params.deed === 'gold-fire-breath' && o.params.mark === 'b')!.params as Record<string, unknown>);
    }, { blocks: [{ from: 'gold-dragon-wyrmling-stats' }] })))).toEqual([true, false]);
  });

  it('stops a monster’s action on all about it', () => {
    const roar = { id: 'roar', kind: 'monsterAura', fields: { name: 'Roar', at: 'action', radius: 30, save: 'wis', dc: 16, dice: 1, die: 6, damageType: 'psychic' } };
    const block = { id: 'roarer', kind: 'statBlock', fields: { name: 'Roarer', creatureType: 'beast', size: 'medium', cr: '1', hitDice: 4, ac: 12, speed: 30, ability: { str: 10, dex: 10, con: 10, int: 3, wis: 10, cha: 10 }, auras: ['roar'] } };
    expect(both((walled) => hurts(parted(walled, { id: 'm', side: 'red', at: [6, 4], fields: { statBlock: ['roarer'] } }, (m) => act(m, 'm', 'monsterBurst', { deed: 'roar' }),
      { blocks: [roar, block] })))).toEqual([true, false]);
  });

  /** An action that takes in all within 20 feet of the creature it picks. */
  const BURST = { id: 'sleet', kind: 'monsterAura', fields: { name: 'Sleet', at: 'action', radius: 0, range: 60, sphere: 20, save: 'con', dc: 16, dice: 1, die: 6, damageType: 'cold' } };
  const SLEETER = { id: 'sleeter', kind: 'statBlock', fields: { name: 'Sleeter', creatureType: 'beast', size: 'medium', cr: '1', hitDice: 4, ac: 12, speed: 30, ability: { str: 10, dex: 10, con: 10, int: 3, wis: 10, cha: 10 }, auras: ['sleet'] } };
  const sleeter = (at: Who['at']): Who => ({ id: 'm', side: 'red', at, fields: { statBlock: ['sleeter'] } });
  const picked = (at: Who['at']): Who => ({ id: 'p', side: 'blue', at, fields: { hitDice: 60 } });
  const burst = (match: Match) => {
    act(match, 'm', 'monsterTarget', { deed: 'sleet', target: 'p' });
    return [lost(match, 'p') > 0, hurts(match)];
  };
  it('stops a monster’s sphere at a wall of force, whatever is on its own side of it', () => {
    expect(both((walled) => {
      const match = field([mage('c', [1, 8], 'red', ['wall-of-force']), sleeter([5, 4]), picked([7, 4]), { id: 'b', side: 'blue', at: [9, 4], fields: { hitDice: 60 } }], { initiative: [20, 15, 1, 1], rolls: ones, space: WIDE, blocks: [BURST, SLEETER] });
      if (walled) {
        act(match, 'c', 'castWall', { spell: 'wall-of-force', at: cell(8, 4), up: 0 }, false);
        act(match, 'c', 'runWall', { run: 'south', side: 1 });
      }
      end(match, 'c');
      return burst(match);
    })).toEqual([[true, true], [true, false]]);
  });

  it.each<[string, Who['at'], Who['at'], boolean]>([
    ['reaches one its monster has no line to', [0, 3], [2, 1], true],
    ['misses one its monster has a line to', [2, 1], [0, 3], false],
  ])('measures a monster’s sphere from its middle: it %s', (_, at, middle, hurt) => {
    // The rock lies between the west and `b`, and not between the north and either.
    const rows = ['..........', '..........', '..#.......', '..#.......', '..#.......'];
    const space = { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 3, rows: [0, 1, 2].map(() => rows) };
    const match = field([sleeter(at), picked(middle), { id: 'b', side: 'blue', at: [4, 3], fields: { hitDice: 60 } }], { initiative: [20, 1, 1], rolls: ones, space, blocks: [BURST, SLEETER] });
    expect(burst(match)).toEqual([true, hurt]);
  });

  it('stops a creature that Telekinesis pulls', () => {
    expect(both((walled) => fields(parted(walled, mage('a', [12, 7], 'red', ['telekinesis']), (m) => {
      act(m, 'a', 'cast', { spell: 'telekinesis', slot: 5, target: 'b' }, false);
      act(m, 'a', 'heave', { dx: -4, dy: 0, dz: 0 });
    }), 'b').pos)).toEqual([cell(5, 4), cell(9, 4)]);
  });
});

describe('a form that a spell gave', () => {
  /** `c`, an ally, is a wolf. */
  const wolf = (then: (match: Match) => void, more: Partial<Who> = {}) => {
    const match = field([mage('a', [1, 2], 'red', ['polymorph', NULL]), mage('f', [8, 2], 'red', [NULL]), { id: 'c', side: 'red', at: [2, 2], ...more, fields: { cr: '1', ...more.fields } }], {
      rolls: ones, also: ['wolf-stats', 'wolf-bite'],
    });
    act(match, 'a', 'castShape', { spell: 'polymorph', slot: 4, target: 'c' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    then(match);
    return [value(match, 'c', 'shaped'), fields(match, 'c').tempHp];
  };
  const into = (match: Match) => { end(match, 'a'); ward(match, 'f'); end(match, 'f'); for (const x of [3, 4, 5, 6]) act(match, 'c', 'move', { mode: 'walk', to: cell(x) }); };

  it('is out of effect in an Antimagic Field with its Temporary Hit Points, and comes back with them outside', () => {
    const [shaped, temp] = wolf(() => {});
    expect([shaped, temp > 0]).toEqual([true, true]);
    expect(wolf(into)).toEqual([false, 0]);
    expect(wolf((m) => { into(m); end(m, 'c', 'a'); act(m, 'f', 'dismiss'); })).toEqual([true, temp]);
  });

  it('has its creature told of its class outside the form alone', () => {
    const told = (match: Match): string[] => {
      const reports = match.request().reports as Record<string, unknown[]>;
      return Object.keys(reports).filter((type) => reports[type].length > 0).sort();
    };
    const seen: string[][] = [];
    const note = (match: Match) => { seen.push(told(match).filter((type) => type === 'fury')); };
    const barbarian = { cr: '', ownBarbarianLevel: 5, classOrder: ['barbarian'], hpBase: 50, hitDice: 5 };
    wolf((m) => {
      end(m, 'a'); ward(m, 'f'); end(m, 'f'); note(m);
      for (const x of [3, 4, 5, 6]) act(m, 'c', 'move', { mode: 'walk', to: cell(x) });
      note(m); end(m, 'c', 'a'); act(m, 'f', 'dismiss'); end(m, 'f'); note(m);
    }, { fields: barbarian });
    expect(seen).toEqual([[], ['fury'], []]);
  });

  it('asks nothing of a Shapechanger’s gear as it comes back, which is as it was', () => {
    const match = field([mage('a', [1, 2], 'red', ['shapechange'], { wields: ['club'], fields: { cr: '10' } }), mage('f', [8, 2], 'red', [NULL])], {
      rolls: ones, also: ['wolf-stats', 'wolf-bite'],
      entities: [{ id: 'circlet', kind: 'item', fields: { name: 'circlet', componentFor: 'shapechange' } }], links: [{ rel: 'holds', from: 'a', to: 'circlet' }],
    });
    act(match, 'a', 'castShape', { spell: 'shapechange', slot: 9, target: 'a' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    act(match, 'a', 'reshapeGear');
    end(match, 'a', 'f');
    for (const x of [2, 3, 4, 5, 6]) act(match, 'a', 'move', { mode: 'walk', to: cell(x) });
    end(match, 'a');
    ward(match, 'f');
    const during = value(match, 'a', 'shaped');
    act(match, 'f', 'dismiss');
    expect([during, value(match, 'a', 'shaped'), value(match, 'a', 'wields.size()'), offers(match).includes('dropGear')]).toEqual([false, true, 1, false]);
  });

  it('is gone for good when its spell ends meanwhile', () => {
    expect(wolf((m) => { into(m); end(m, 'c'); act(m, 'a', 'dismiss'); end(m, 'a'); act(m, 'f', 'dismiss'); })).toEqual([false, 0]);
  });
});
