// The rules of `modules/monk.yaml` (docs/rulesets/dnd-5e-2024/monk.md), with known rolls.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { build, random, type Pick } from './dnd-build.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, offers, registry, rule, signals, table, targets, value, type Table, type Who } from './dnd-table.ts';

/** Strength +0, Dexterity +3, Wisdom +2. */
const ABILITY = { str: 10, dex: 16, con: 12, int: 10, wis: 14, cha: 8 };
const monk = (level: number, more: Record<string, unknown> = {}) => ({
  classOrder: ['monk'], ownMonkLevel: level, monkPath: level >= 3 ? 'openHand' : 'none', hitDice: level, hpBase: 100, statedAc: 0,
  ability: ABILITY, ...more,
});
const tough = { hitDice: 30 };

/** A Monk `a` beside `b`. `rolls` follow Initiative. */
const pair = (level: number, b: Partial<Who>, rolls: number[] = [], more: Table = {}, a: Partial<Who> = {}, others: Who[] = []) =>
  table([{ id: 'a', ...a, fields: monk(level, a.fields) }, { id: 'b', fields: tough, ...b }, ...others], { rolls, ...more });

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  choose(match, seat, intent, params);
  rollSaves(match);
};
const punch = (match: Match, target = 'b') => act(match, 'a', 'punch', { target });
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const focus = (match: Match, id = 'a') => {
  const all = value(match, id, "featureUses['focus']") as number;
  return all - ((fields(match, id).usesSpent ?? {}).focus ?? 0);
};
const blaze = { id: 'blaze', kind: 'spell', fields: { name: 'blaze', level: 3, form: 'area', shape: 'sphere', size: 20, range: 150, save: 'dex', dice: 8, die: 6, damageType: 'fire', half: true } };
/** `b` casts its blast over the Monk at [1, 2], on its turn. */
const blasted = (level: number, rolls: number[]) => {
  const match = table([{ id: 'b', at: [8, 2], fields: { ...tough, castsAs: 5 }, knows: ['blaze'] }, { id: 'a', at: [1, 2], fields: monk(level) }], { rolls, entities: [blaze] });
  act(match, 'b', 'castAt', { ...match.request().options.map((one) => one.params as Record<string, any>).find((one) => one.spell === 'blaze' && one.at?.x === 1 && one.at?.y === 2 && one.at?.z === 0)! });
  return match;
};
const hero = (match: Match) => match.state.entities.hero.fields as Record<string, any>;
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);

describe('Martial Arts', () => {
  it('rolls the Martial Arts die with Dexterity for an Unarmed Strike', () => {
    // 15 + 3 + 2 hits AC 10; 1d6 = 4, + 3.
    const match = pair(1, {}, [15, 4]);
    punch(match);
    expect(lost(match)).toBe(7);
  });

  it('grows the die by level, and gives it to a Monk weapon whose own is smaller', () => {
    const match = pair(11, {}, [15, 9], {}, { wields: ['club'] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(lost(match)).toBe(9 + 3);
    expect(signals(match, 'weapon.striking')[0]).toMatchObject({ weapon: 'club' });
  });

  it('is lost with a weapon that is no Monk weapon, and with a Shield', () => {
    const match = pair(1, {}, [15], {}, { wields: ['bow'] });
    punch(match);
    // Strength +0: the flat 1.
    expect(lost(match)).toBe(1);
    expect(offers(match)).not.toContain('bonusStrike');
  });

  it('gives a Bonus Unarmed Strike', () => {
    const match = pair(1, {}, [15, 4, 15, 2]);
    punch(match);
    act(match, 'a', 'bonusStrike');
    punch(match);
    expect([lost(match), fields(match, 'a').bonus]).toEqual([7 + 5, 0]);
  });

  it('sets the Grapple and Shove DC by Dexterity', () => {
    expect(value(pair(1, {}), 'a', 'unarmedDc')).toBe(8 + 3 + 2);
  });
});

describe('Unarmored Defense and Unarmored Movement', () => {
  it('is 10 plus Dexterity and Wisdom', () => {
    expect(value(pair(1, {}), 'a', 'armorClass')).toBe(15);
  });

  it('adds speed by level', () => {
    for (const [level, speed] of [[1, 30], [2, 40], [6, 45], [10, 50], [14, 55], [18, 60]]) {
      expect([level, value(pair(level, {}), 'a', 'speeds')[0]]).toEqual([level, speed]);
    }
  });
});

describe('Monk’s Focus', () => {
  it('has as many points as levels, from level 2, all back on a Short Rest', () => {
    expect([focus(pair(2, {})), focus(pair(7, {}))]).toEqual([2, 7]);
    expect(value(pair(7, {}), 'a', "shortRestUses['focus']")).toBe(7);
  });

  it('Flurry of Blows makes two Unarmed Strikes for a point, unarmed only', () => {
    const match = pair(2, {}, [15, 4, 15, 2], {}, { wields: ['club'] });
    act(match, 'a', 'flurryOfBlows');
    punch(match);
    punch(match);
    expect([lost(match), focus(match), fields(match, 'a').bonus, fields(match, 'a').action]).toEqual([12, 1, 0, 1]);
  });

  it('Heightened Flurry of Blows makes three', () => {
    const match = pair(10, {}, [15, 1, 15, 1, 15, 1]);
    act(match, 'a', 'flurryOfBlows');
    for (let strike = 0; strike < 3; strike++) {
      punch(match);
      act(match, 'a', 'holdReaction');
      act(match, 'a', 'holdReaction');
      act(match, 'a', 'holdReaction');
    }
    expect([lost(match), fields(match, 'a').action, focus(match)]).toEqual([12, 1, 9]);
  });

  it('Flurry of Blows may Grapple and Shove', () => {
    const match = pair(2, {}, [1, 1]);
    act(match, 'a', 'flurryOfBlows');
    act(match, 'a', 'grapple', { target: 'b' });
    act(match, 'b', 'braceStr');
    act(match, 'a', 'shove', { target: 'b', outcome: 'prone' });
    act(match, 'b', 'braceStr');
    expect([has(match, 'b', 'grappled'), has(match, 'b', 'prone'), fields(match, 'a').action]).toEqual([true, true, 1]);
  });

  it('Patient Defense disengages for free, and dodges too for a point', () => {
    const free = pair(2, {});
    act(free, 'a', 'disengage');
    act(free, 'a', 'payWith', { way: 'bonus' });
    expect([fields(free, 'a').disengaged, fields(free, 'a').bonus, focus(free)]).toEqual([true, 0, 2]);
    const paid = pair(2, {});
    act(paid, 'a', 'patientDefense');
    expect([fields(paid, 'a').disengaged, fields(paid, 'a').dodging, fields(paid, 'a').tempHp, focus(paid)]).toEqual([true, true, 0, 1]);
  });

  it('Heightened Patient Defense gives two Martial Arts dice of Temporary Hit Points', () => {
    const match = pair(10, {}, [5, 6]);
    act(match, 'a', 'patientDefense');
    expect(fields(match, 'a').tempHp).toBe(11);
  });

  it('Step of the Wind dashes for free, and for a point disengages and doubles jumps too', () => {
    const free = pair(2, {});
    act(free, 'a', 'windDash');
    expect([fields(free, 'a').movement, fields(free, 'a').disengaged, focus(free)]).toEqual([80, false, 2]);
    const paid = pair(2, {});
    act(paid, 'a', 'stepOfTheWind');
    expect([fields(paid, 'a').movement, fields(paid, 'a').disengaged, value(paid, 'a', 'jumpFactor'), focus(paid)]).toEqual([80, true, 2, 1]);
  });

  it('Heightened Step of the Wind takes a willing ally along', () => {
    const match = pair(10, { at: [6, 2] }, [], {}, {}, [{ id: 'c', side: 'a', at: [1, 3] }]);
    act(match, 'a', 'stepOfTheWind');
    act(match, 'a', 'windBring', { target: 'c' });
    act(match, 'c', 'monkYes');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 1, z: 0 } });
    expect(fields(match, 'c').pos).toEqual({ x: 1, y: 2, z: 0 });
  });
});

describe('Uncanny Metabolism and Perfect Focus', () => {
  const spent = (level: number, more: Record<string, unknown> = {}) => ({ fields: { usesSpent: { focus: level }, ...more } });

  it('regains every point and heals the level plus the die when Initiative is rolled, once a Long Rest', () => {
    const match = pair(5, {}, [], { rolls: [] }, spent(5, { hp: 50 }));
    expect(offers(match)).toContain('monkYes');
    const rolled = pair(5, {}, [6], {}, spent(5, { hp: 50 }));
    act(rolled, 'a', 'monkYes');
    expect([focus(rolled), fields(rolled, 'a').hp]).toEqual([5, 50 + 5 + 6]);
  });

  it('Perfect Focus tops the points up to 4 where Uncanny Metabolism is not used', () => {
    const match = pair(15, {}, [], {}, spent(15));
    act(match, 'a', 'holdReaction');
    expect(focus(match)).toBe(4);
  });
});

describe('Deflect Attacks', () => {
  // `b` moves first and punches the Monk.
  const struck = (level: number, rolls: number[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}) => {
    const match = table([{ id: 'b', fields: tough, wields: ['club'], ...b }, { id: 'a', ...a, fields: monk(level, a.fields) }], { rolls, ...more });
    act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
    return match;
  };

  it('takes 1d10 plus Dexterity and level off a hit, for the Reaction', () => {
    // A club: 15 hits, 1d6 = 6, + 3 Strength = 9. The reduction is 1 + 3 + 3.
    const match = struck(3, [15, 6, 1]);
    act(match, 'a', 'monkYes');
    expect([lost(match, 'a'), fields(match, 'a').reaction]).toEqual([2, 0]);
  });

  it('can turn what it stops to nothing on a creature within 5 feet, for a point', () => {
    // Reduction 10 + 3 + 3 leaves nothing. The redirect: the save fails, then two 1d6 and Dexterity.
    const match = struck(3, [15, 6, 10, 2, 4, 5]);
    act(match, 'a', 'monkYes');
    act(match, 'a', 'monkRedirect', { target: 'b' });
    expect([lost(match, 'a'), lost(match, 'b'), focus(match)]).toEqual([0, 4 + 5 + 3, 2]);
  });

  it('turns a ranged attack on one it sees within 60 feet', () => {
    const match = table([{ id: 'b', at: [8, 2], fields: tough, wields: ['bow'] }, { id: 'a', fields: monk(3) }], { rolls: [15, 6, 10, 2, 4, 5] });
    act(match, 'b', 'attack', { weapon: 'bow', target: 'a' });
    act(match, 'a', 'monkYes');
    expect(targets(match, 'monkRedirect')).toEqual(['b']);
  });

  it('gives one behind cover its bonus to the save against what is turned on it', () => {
    const saved = (cover: number) => {
      const walled = { legend: { '.': {}, h: { cover } }, rows: [['........', '........', '.....h..']], levels: 1 };
      const match = table([{ id: 'b', at: [7, 2], fields: tough, wields: ['bow'] }, { id: 'a', at: [2, 2], fields: monk(3) }], { rolls: [19, 6, 10, 8, 4, 5], space: walled });
      act(match, 'b', 'attack', { weapon: 'bow', target: 'a' });
      act(match, 'a', 'monkYes');
      act(match, 'a', 'monkRedirect', { target: 'b' });
      return signals(match, 'save.rolled').at(-1)!.saved;
    };
    expect([saved(0), saved(2)]).toEqual([false, true]);
  });

  it('works on any damage type only from level 13, as Deflect Energy', () => {
    const fire = { id: 'torch', kind: 'weapon', fields: { name: 'torch', dice: 1, die: 6, damageType: 'fire' } };
    const early = table([{ id: 'b', fields: tough, wields: ['torch'] }, { id: 'a', fields: monk(12) }], { rolls: [15, 6], entities: [fire] });
    act(early, 'b', 'attack', { weapon: 'torch', target: 'a' });
    expect([lost(early, 'a'), fields(early, 'a').reaction]).toEqual([9, 1]);
    const late = table([{ id: 'b', fields: tough, wields: ['torch'] }, { id: 'a', fields: monk(13) }], { rolls: [15, 6, 1], entities: [fire] });
    act(late, 'b', 'attack', { weapon: 'torch', target: 'a' });
    expect(offers(late)).toContain('monkYes');
  });
});

describe('a readied Unarmed Strike', () => {
  it('lets a bare-handed Monk strike, grapple or shove what sets it off', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: monk(1) }, { id: 'b', at: [3, 2], fields: tough }], { rolls: [15, 3] });
    act(match, 'a', 'ready', { trigger: 'approach', response: 'attack' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 2, y: 2, z: 0 } });
    expect(offers(match)).toEqual(expect.arrayContaining(['readyUnarmed', 'readyGrapple', 'readyShove']));
    act(match, 'a', 'readyUnarmed', { target: 'b' });
    expect([lost(match, 'b'), fields(match, 'a').reaction]).toEqual([3 + 3, 0]);
  });
});

describe('Slow Fall', () => {
  it('takes five times the level off a fall’s damage, for the Reaction', () => {
    // 30 feet up: 3d6 = 18, less 5 × 4 = 20.
    const match = table([{ id: 'a', at: [1, 2, 6], fields: monk(4) }, { id: 'b', at: [5, 2], fields: tough }], { rolls: [6, 6, 6], space: { width: 8, height: 5, levels: 8 } });
    act(match, 'a', 'monkYes');
    expect([fields(match, 'a').pos, lost(match, 'a'), signals(match, 'creature.falling')[0].feet]).toEqual([{ x: 1, y: 2, z: 0 }, 0, 30]);
  });
});

describe('Stunning Strike', () => {
  it('stuns on a failed Constitution save until the Monk’s next turn, once a turn', () => {
    // Hit, damage, save.
    const match = pair(5, {}, [15, 4, 2, 15, 4]);
    punch(match);
    act(match, 'a', 'monkStun');
    expect([has(match, 'b', 'stunned'), focus(match)]).toEqual([true, 4]);
    punch(match);
    expect(offers(match)).not.toContain('monkStun');
  });

  it('halves Speed and gives the next attack Advantage on a success', () => {
    const match = pair(5, {}, [15, 4, 19, 15, 15, 4]);
    punch(match);
    act(match, 'a', 'monkStun');
    expect([has(match, 'b', 'stunned'), value(match, 'b', 'speeds')[0]]).toEqual([false, 15]);
    punch(match);
    expect(signals(match, 'attack.rolled').map((one) => one.edge)).toEqual([0, 1]);
    expect(value(match, 'b', 'effects.exists(e, e.reeling)')).toBe(false);
  });
});

describe('Empowered Strikes', () => {
  it('deals Force damage where the Monk chooses it', () => {
    const match = pair(6, { fields: { ...tough, resists: ['bludgeoning'] } }, [15, 6]);
    punch(match);
    act(match, 'a', 'monkForce');
    act(match, 'a', 'holdReaction');
    expect(lost(match)).toBe(9);
  });
});

describe('Extra Attack', () => {
  it('attacks twice from level 5', () => {
    expect([value(pair(4, {}), 'a', 'curAttacksPerAction'), value(pair(5, {}), 'a', 'curAttacksPerAction')]).toEqual([1, 2]);
  });
});

describe('Evasion', () => {
  it('takes nothing from a half-on-success Dexterity save it makes, and half from one it fails', () => {
    for (const [die, hurt] of [[19, 0], [1, 24]]) {
      const match = blasted(7, [6, 6, 6, 6, 6, 6, 6, 6, die]);
      expect([die, lost(match, 'a')]).toEqual([die, hurt]);
    }
  });
});

describe('Acrobatic Movement', () => {
  const wall = {
    legend: { '.': { terrain: 'open' }, '#': { terrain: 'rock', grip: 'none' }, '~': { terrain: 'water' } },
    rows: [['.#~~', '....'], ['.#..', '....'], ['.#..', '....'], ['.#..', '....']].map((level) => level),
  };
  it('climbs a sheer wall on its turn at its Speed, and falls from it when the turn ends', () => {
    const map = { legend: wall.legend, rows: [['.#..'], ['.#..'], ['....'], ['....']] };
    const match = table([{ id: 'a', at: [0, 0], fields: monk(9) }, { id: 'b', at: [3, 0], fields: tough }], { space: map, rolls: [3] });
    act(match, 'a', 'move', { mode: 'climb', to: { x: 0, y: 0, z: 1 } });
    expect([fields(match, 'a').pos, fields(match, 'a').movement]).toEqual([{ x: 0, y: 0, z: 1 }, 40]);
    act(match, 'a', 'endTurn');
    expect(fields(match, 'a').pos).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('crosses water on its turn without being in it', () => {
    const map = { legend: wall.legend, rows: [['.~~.'], ['....']] };
    const match = table([{ id: 'a', at: [0, 0], fields: monk(9) }, { id: 'b', at: [3, 0], fields: tough }], { space: map });
    act(match, 'a', 'move', { mode: 'swim', to: { x: 1, y: 0, z: 0 } });
    expect([value(match, 'a', 'underwater'), fields(match, 'a').movement]).toEqual([false, 40]);
    act(match, 'a', 'endTurn');
    expect(value(match, 'a', 'underwater')).toBe(true);
  });
});

describe('Self-Restoration', () => {
  it('removes Charmed, Frightened or Poisoned at the end of its turn', () => {
    const match = pair(10, {}, [], {}, { has: 'poisoned' });
    act(match, 'a', 'endTurn');
    act(match, 'a', 'monkRestore', { condition: 'poisoned' });
    expect(has(match, 'a', 'poisoned')).toBe(false);
  });
});

describe('Disciplined Survivor', () => {
  it('rerolls a failed save for a point', () => {
    const match = blasted(14, [6, 6, 6, 6, 6, 6, 6, 6, 1, 19]);
    act(match, 'a', 'monkYes');
    expect([lost(match, 'a'), focus(match)]).toEqual([0, 13]);
  });
});

describe('Superior Defense', () => {
  it('gives Resistance to all but Force for 3 points at the start of its turn, until Incapacitated', () => {
    const match = pair(18, {});
    act(match, 'a', 'monkYes');
    expect([focus(match), value(match, 'a', "resisting['fire']"), value(match, 'a', "resisting['force']")]).toEqual([15, true, false]);
    rule(match, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect(value(match, 'a', "resisting['fire']")).toBe(false);
  });
});

describe('Body and Mind', () => {
  it('raises the Dexterity and Wisdom cap to 25', () => {
    expect([value(pair(20, {}), 'a', "abilityCap['dex']"), value(pair(20, {}), 'a', "abilityCap['str']")]).toEqual([25, 20]);
  });
});

describe('Open Hand Technique', () => {
  const flurry = (rolls: number[]) => {
    const match = pair(3, {}, rolls);
    act(match, 'a', 'flurryOfBlows');
    punch(match);
    return match;
  };

  it('addles, so the target makes no Opportunity Attack', () => {
    const match = flurry([15, 4]);
    act(match, 'a', 'openHand', { technique: 'addle' });
    expect(value(match, 'b', 'noOpportunity')).toBe(true);
  });

  it('pushes 15 feet on a failed Strength save', () => {
    const match = flurry([15, 4, 1]);
    act(match, 'a', 'openHand', { technique: 'push' });
    expect(fields(match, 'b').pos).toEqual({ x: 5, y: 2, z: 0 });
  });

  it('topples on a failed Dexterity save', () => {
    const match = flurry([15, 4, 1]);
    act(match, 'a', 'openHand', { technique: 'topple' });
    expect(has(match, 'b', 'prone')).toBe(true);
  });

  it('is offered for no other attack', () => {
    const match = pair(3, {}, [15, 4]);
    punch(match);
    expect(offers(match)).not.toContain('openHand');
  });
});

describe('Wholeness of Body', () => {
  it('heals the die plus Wisdom as a Bonus Action, Wisdom-many times', () => {
    const match = pair(6, {}, [5], {}, { fields: { hp: 50 } });
    act(match, 'a', 'holdReaction');
    act(match, 'a', 'wholenessOfBody');
    expect([fields(match, 'a').hp, value(match, 'a', "featureUses['wholenessOfBody']"), fields(match, 'a').bonus]).toEqual([57, 2, 0]);
  });
});

describe('Fleet Step', () => {
  it('uses Step of the Wind after another Bonus Action', () => {
    const match = pair(11, {});
    expect(offers(match)).toContain('windDash');
    act(match, 'a', 'bonusStrike');
    act(match, 'a', 'windDash');
    expect([fields(match, 'a').movement, offers(match).includes('windDash')]).toEqual([100, false]);
  });
});

describe('Fleet Step, "immediately"', () => {
  it('is lost with a step after the Bonus Action, and waits for the strike it gives', () => {
    const match = pair(11, {});
    act(match, 'a', 'bonusStrike');
    expect(offers(match)).toContain('windDash');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 1, z: 0 } });
    expect(offers(match)).not.toContain('windDash');
  });

  it('comes from level 11, for an Open Hand', () => {
    const match = pair(10, {});
    act(match, 'a', 'bonusStrike');
    expect(offers(match)).not.toContain('windDash');
  });
});

describe('Self-Restoration and food', () => {
  it('goes without food and drink and gains no Exhaustion', () => {
    const starved = (level: number) => {
      const match = pair(level, {});
      for (let day = 0; day < 6; day++) rule(match, 'a', 'endDay', { water: 0, food: 0 });
      return fields(match, 'a').exhaustion;
    };
    expect([starved(9), starved(10)]).toEqual([6, 0]);
  });
});

describe('Quivering Palm', () => {
  const started = () => {
    // Hit and damage, then no Force and no Stunning Strike.
    const match = pair(17, {}, [15, 4, 1, ...Array(10).fill(6)]);
    punch(match);
    act(match, 'a', 'holdReaction');
    act(match, 'a', 'holdReaction');
    act(match, 'a', 'monkPalm');
    return match;
  };

  it('costs 4 points and ends for 10d12 Force damage, in place of an attack, halved on a success', () => {
    const match = started();
    expect(focus(match)).toBe(13);
    const before = lost(match);
    act(match, 'a', 'quiveringPalm');
    expect(lost(match) - before).toBe(60);
    expect(offers(match)).not.toContain('quiveringPalm');
  });

  it('can be ended harmlessly', () => {
    const match = started();
    act(match, 'a', 'quiveringStill');
    expect(offers(match)).not.toContain('quiveringPalm');
    expect(value(match, 'b', 'effects.exists(e, e.quivering)')).toBe(false);
  });
});

describe('building a Monk', () => {
  const reg = registry;
  const content = loadContent(reg, ['characters', 'weapons', 'armor', 'armory'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
  const scenario = (extra: Record<string, unknown>) => loadScenario(reg, {
    format: 4, scenario: { id: 'monks' }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
    space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, ...extra,
  } as never, { content });
  const made = (picks: Pick[], level = 1, seed = 1, otherwise?: (count: number) => number) => {
    const doc = readYaml('rulesets/dnd-5e-2024/content/characters.yaml') as any;
    const blank = doc.entries['new-character'];
    return build(new Match(reg, scenario({
      build: true,
      entities: [{ id: 'armory', from: 'armory' },
        { id: 'hero', kind: 'creature', fields: { ...blank.fields, seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
    }), seed), picks, otherwise);
  };
  const monkOnly: Pick[] = Array(20).fill(['takeClass', { cls: 'monk' }]);

  it('gives what level 1 brings', () => {
    const match = made([['takeClass', { cls: 'monk' }], ['monkKit', { kit: 'arms' }], ['monkTool', { tool: 'flute' }],
      ['pickSkill', { skill: 'acrobatics' }], ['pickSkill', { skill: 'stealth' }]]);
    expect(hero(match).skills).toEqual(expect.arrayContaining(['acrobatics', 'stealth']));
    expect([...hero(match).saves].sort()).toEqual(['dex', 'str']);
    expect(hero(match).toolTraining).toContain('flute');
    expect(hero(match).purse.gp).toBeGreaterThanOrEqual(11);
    expect(value(match, 'hero', "weaponTrained['simple']")).toBe(true);
    expect(value(match, 'hero', "martialWith['light']")).toBe(true);
  });

  it('starts with the tool it chose, or its preset’s', () => {
    const supplies = loadContent(reg, ['characters', 'weapons', 'armor', 'armory', 'gear', 'monk'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
    const scene = loadScenario(reg, {
      format: 4, scenario: { id: 'kit' }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, build: true, end: [], limits: { maxDecisions: 2000 },
      entities: [{ id: 'armory', from: 'armory' }, { id: 'kit', from: 'monk-supplies' },
        { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0] } }],
    } as never, { content: supplies });
    const held = (picks: Pick[]) => {
      const match = build(new Match(reg, scene, 1), picks);
      return (match.state.links.holds ?? []).filter(([from]) => from === 'hero').map(([, to]) => to.split('/').pop());
    };
    expect(held([['quickMonk']])).toContain('woodcarvers-tools');
    expect(held([['takeClass', { cls: 'monk' }], ['monkKit', { kit: 'arms' }], ['monkTool', { tool: 'smiths' }]])).toContain('smiths-tools');
  });

  it('has a preset that makes every choice, the subclass at 3 among them', () => {
    const match = made(Array(3).fill(['quickMonk']), 3);
    expect([hero(match).ownMonkLevel, hero(match).monkPath, hero(match).skills.includes('acrobatics')]).toEqual([3, 'openHand', true]);
  });

  it('is proficient in every save from level 14, and raises Dexterity and Wisdom at 20', () => {
    const match = made(Array(20).fill(['quickMonk']), 20);
    expect([...hero(match).saves].sort()).toEqual(['cha', 'con', 'dex', 'int', 'str', 'wis']);
    expect(value(match, 'hero', "abilityCap['wis']")).toBe(25);
  });

  it('is built by random seats to level 20, passing every check, and one exports and imports', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const match = made(monkOnly, 20, seed, random(seed));
      expect([value(match, 'hero', 'characterLevel'), match.outcome?.result]).toEqual([20, 'complete']);
      if (seed === 1) {
        const taken = exportEntities(match, ['hero']);
        expect(() => loadScenario(reg, {
          format: 4, scenario: { id: 'after' }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
          space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, entities: [{ id: 'armory', from: 'armory' }],
          slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
        } as never, { content, entrants: { hero: taken } })).not.toThrow();
      }
    }
  });
});

describe('the Monk’s traits', () => {
  const content = loadContent(registry, ['characters', 'weapons', 'armor', 'armory'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));

  it('has a d8 Hit Point Die, and Dexterity and Wisdom as its primary abilities', () => {
    expect(value(pair(1, {}), 'a', "classHitDie['monk']")).toBe(8);
    for (const [dex, wis, able] of [[13, 13, true], [13, 12, false], [12, 13, false]]) {
      expect(value(pair(1, {}, [], {}, { fields: { ability: { ...ABILITY, dex, wis } } }), 'a', "classPrimary['monk']")).toBe(able);
    }
  });

  it('gives Martial Light weapons only to one that began as a Monk, and no armor training', () => {
    expect(value(pair(1, {}), 'a', "martialWith['light']")).toBe(true);
    const multi = pair(1, {}, [], {}, { fields: { classOrder: ['fighter', 'monk'] } });
    expect(value(multi, 'a', "martialWith['light']")).toBe(false);
    expect(fields(multi, 'a').armorTraining ?? []).toEqual([]);
  });

  it('counts Monk weapons as Simple Melee ones and Light Martial Melee ones', () => {
    const weapon = (id: string, more: Record<string, unknown>) => ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 4, damageType: 'slashing', ...more } });
    const kinds = [
      weapon('simple', {}), weapon('blade', { category: 'martial', properties: ['light'] }), weapon('great', { category: 'martial' }),
      weapon('shot', { ranged: true, range: 30, longRange: 120 }),
    ];
    const arts = (id: string) => value(pair(1, {}, [], { entities: kinds }, { wields: [id] }), 'a', 'martialArts');
    expect(['simple', 'blade', 'great', 'shot'].map(arts)).toEqual([true, true, false, false]);
  });

  it('loses Unarmored Defense, the speed and Martial Arts in armor', () => {
    const vest = { id: 'vest', kind: 'armor', fields: { name: 'vest', category: 'light', ac: 11 } };
    const match = pair(6, {}, [], { entities: [vest], links: [{ rel: 'dons', from: 'a', to: 'vest' }] });
    expect([value(match, 'a', 'armorClass'), value(match, 'a', 'speeds')[0], value(match, 'a', 'martialArts')]).toEqual([14, 30, false]);
  });

  it('saves against its features at 8 plus Wisdom and Proficiency', () => {
    const match = pair(5, {}, [15, 4, 12]);
    punch(match);
    act(match, 'a', 'monkStun');
    expect(signals(match, 'save.rolled')[0].dc).toBe(8 + 2 + 3);
  });

  it('regains every Focus Point on a Short Rest, and Wholeness of Body and Uncanny Metabolism on a Long one only', () => {
    const match = pair(6, {}, [], {}, { fields: { usesSpent: { focus: 6, wholenessOfBody: 1, uncannyMetabolism: 1 } } });
    rule(match, 'a', 'shortRest');
    expect([focus(match), fields(match, 'a').usesSpent.wholenessOfBody, fields(match, 'a').usesSpent.uncannyMetabolism]).toEqual([6, 1, 1]);
    rule(match, 'a', 'longRest');
    expect(Object.values(fields(match, 'a').usesSpent ?? {}).every((spent) => spent === 0)).toBe(true);
  });

  it('asks for a feat at levels 4, 8, 12, 16 and 19', () => {
    const match = build(new Match(registry, loadScenario(registry, {
      format: 4, scenario: { id: 'feats' }, ruleset: { id: registry.id, version: registry.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, build: true,
      entities: [{ id: 'armory', from: 'armory' },
        { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 19 } }],
    } as never, { content }), 1), Array(19).fill(['quickMonk']));
    expect(signals(match, 'feat.due').filter((one) => one.category === 'any')).toHaveLength(5);
  });

  it('keeps Evasion from no one who is Incapacitated', () => {
    const match = blasted(7, [6, 6, 6, 6, 6, 6, 6, 6, 19]);
    expect(lost(match, 'a')).toBe(0);
    const out = table([{ id: 'b', at: [8, 2], fields: { ...tough, castsAs: 5 }, knows: ['blaze'] }, { id: 'a', at: [1, 2], fields: monk(7), has: 'incapacitated' }],
      { rolls: [6, 6, 6, 6, 6, 6, 6, 6, 19], entities: [blaze] });
    act(out, 'b', 'castAt', { ...out.request().options.map((one) => one.params as Record<string, any>).find((one) => one.spell === 'blaze' && one.at?.x === 1 && one.at?.y === 2 && one.at?.z === 0)! });
    expect(lost(out, 'a')).toBe(24);
  });

  it('moves a carried ally with no Opportunity Attack on it', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: monk(10) }, { id: 'c', side: 'a', at: [1, 3] }, { id: 'b', at: [2, 3], wields: ['club'], fields: tough }], {});
    act(match, 'a', 'stepOfTheWind');
    act(match, 'a', 'windBring', { target: 'c' });
    act(match, 'c', 'monkYes');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 0, y: 1, z: 0 } });
    expect(signals(match, 'attack.rolled')).toEqual([]);
    expect(fields(match, 'c').pos).toEqual({ x: 0, y: 2, z: 0 });
  });
});

describe('Quivering Palm’s limits', () => {
  const marked = () => {
    const match = pair(17, {}, [15, 4, 1, ...Array(10).fill(1)], {}, {}, [{ id: 'c', at: [1, 3], fields: tough }]);
    punch(match);
    act(match, 'a', 'holdReaction');
    act(match, 'a', 'holdReaction');
    act(match, 'a', 'monkPalm');
    return match;
  };
  const vibrations = (match: Match, id: string) => value(match, id, 'effects.filter(e, e.quivering)') as unknown[];

  it('lasts a day for each Monk level', () => {
    expect(value(marked(), 'b', 'effects.filter(e, e.quivering).map(e, e.timeLeft)')).toEqual([17 * 86400]);
  });

  it('is in one creature at a time', () => {
    const match = marked();
    punch(match, 'c');
    expect(vibrations(match, 'b')).toHaveLength(1);
  });

  it('does nothing to one on another plane', () => {
    const mark = { id: 'mark', kind: 'effect', fields: { source: 'a', quivering: true } };
    const match = pair(17, { fields: { ...tough, plane: 'ethereal' } }, [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 1], { entities: [mark], links: [{ rel: 'affects', from: 'mark', to: 'b' }] });
    act(match, 'a', 'quiveringPalm');
    expect([lost(match), signals(match, 'save.rolled')]).toEqual([0, []]);
  });
});
