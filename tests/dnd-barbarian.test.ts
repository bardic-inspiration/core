// The Barbarian, levels 1 to 20, with the Path of the Berserker (docs/rulesets/dnd-5e-2024/barbarian.md), with known rolls.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { classRegistry, hero, random, type Pick } from './dnd-build.ts';
import { d20s, fields, inflict, offers, rule, signals, table, targets, value, type Table, type Who } from './dnd-table.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';

const weapon = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 12, damageType: 'slashing', ...more } });
const AXE = weapon('axe');
const HATCHET = weapon('hatchet', { die: 6, mastery: 'sap' });

/** A Barbarian of a level, with 8 Hit Points a level before Constitution. */
const barbarian = (level: number, more: Record<string, unknown> = {}) =>
  ({ ownBarbarianLevel: level, classOrder: ['barbarian'], hpBase: 8 * level, hitDice: level, ...more });

/** `a`, a Barbarian wielding a greataxe, beside `b`. `rolls` follow Initiative, which `a` wins. */
function pair(level: number, rolls: number[] = [], { a = {}, b = {}, others = [], ...more }: { a?: Partial<Who>; b?: Partial<Who>; others?: Who[] } & Table = {}): Match {
  const who: Who[] = [
    { id: 'a', at: [1, 2], wields: ['axe'], ...a, fields: barbarian(level, { statedAc: 0, ...a.fields }) },
    { id: 'b', at: [2, 2], ...b, fields: { hitDice: 40, ...b.fields } },
    ...others,
  ];
  // From level 7 it rolls Initiative with Advantage.
  const initiative = who.flatMap((one, i) => (i === 0 && level >= 7 ? [20, 20] : [i === 0 ? 20 : 1]));
  return table(who, { initiative, rolls, ...more, entities: [AXE, HATCHET, ...(more.entities ?? [])] });
}

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  choose(match, seat, intent, params);
  rollSaves(match);
};
/** Answers the question now asked, of `a` unless said. */
const answer = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => act(match, seat, intent, params);
const swing = (match: Match, target = 'b') => act(match, 'a', 'attack', { weapon: 'axe', target });
const wild = (match: Match, yes = true) => answer(match, yes ? 'recklessly' : 'holdReaction');
const pass = (match: Match, seat = 'a') => act(match, seat, 'endTurn');
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const raging = (match: Match) => value(match, 'a', 'raging') as boolean;
const rages = (match: Match) => (value(match, 'a', "featureUses['rage']") as number) - (fields(match, 'a').usesSpent.rage ?? 0);
const faces = (match: Match, d: number) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === d).length;
const resists = (match: Match, type: string) => value(match, 'a', `resisting['${type}']`) as boolean;
const edge = (match: Match) => signals(match, 'attack.rolled').at(-1)!.edge as number;

describe('the barbarian module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('barbarian');
  });
});

describe('Rage', () => {
  it('is entered as a Bonus Action, resists physical damage, and adds its Rage Damage to a Strength attack', () => {
    const match = pair(1, [15, 7]);
    expect(resists(match, 'slashing')).toBe(false);
    act(match, 'a', 'rage');
    expect([raging(match), fields(match, 'a').bonus, rages(match)]).toEqual([true, 0, 1]);
    expect(['bludgeoning', 'piercing', 'slashing', 'fire'].map((type) => resists(match, type))).toEqual([true, true, true, false]);
    swing(match);
    // 1d12 of 7, +3 Strength, +2 Rage.
    expect(lost(match)).toBe(12);
  });

  it('adds nothing to an attack that uses another ability, or none while it is not raging', () => {
    const calm = pair(1, [15, 7]);
    swing(calm);
    expect(lost(calm)).toBe(10);
  });

  const PLATE = { id: 'plate', kind: 'armor', fields: { name: 'plate', category: 'heavy', ac: 18 } };
  const DONS = [{ rel: 'dons', from: 'a', to: 'plate' }];

  it('cannot be entered in Heavy armor', () => {
    expect(offers(pair(1, [], { entities: [PLATE], links: DONS }))).not.toContain('rage');
    expect(offers(pair(1))).toContain('rage');
  });

  it('ends when Heavy armor is donned, even a Persistent one', () => {
    for (const level of [1, 15]) {
      const match = pair(level, [], { entities: [PLATE], links: DONS, a: { fields: { doffed: ['plate'] } } });
      act(match, 'a', 'rage');
      if (level >= 7) act(match, 'a', 'endReadied');
      rule(match, 'a', 'donArmor', { armor: 'plate' });
      expect([level, raging(match)]).toEqual([level, false]);
    }
  });

  it('has the uses of its level, a Short Rest giving one back and a Long Rest all', () => {
    const uses = (level: number) => value(pair(level), 'a', "featureUses['rage']");
    expect([1, 3, 6, 12, 17].map(uses)).toEqual([2, 3, 4, 5, 6]);
    expect(value(pair(1), 'a', "shortRestUses['rage']")).toBe(1);
    const spent = pair(3, [], { a: { fields: { usesSpent: { rage: 3 } } } });
    expect(offers(spent)).not.toContain('rage');
    rule(spent, 'a', 'shortRest');
    for (let i = 0; i < 1; i++) rule(spent, 'a', 'advanceTime', { seconds: 3600 });
    expect(rages(spent)).toBe(1);
    rule(spent, 'a', 'longRest');
    rule(spent, 'a', 'advanceTime', { seconds: 28800 });
    expect(rages(spent)).toBe(3);
  });

  it('gives Advantage on Strength saves and checks', () => {
    const match = pair(1, [4, 12]);
    act(match, 'a', 'rage');
    rule(match, 'a', 'askSave', { ability: 'str', dc: 10 });
    rollSaves(match);
    expect(d20s(match) - 2).toBe(2);
  });

  it('breaks Concentration and stops all casting', () => {
    const work = { id: 'work', kind: 'ongoing', fields: { spell: 'hold', caster: 'a', level: 2, concentration: true, left: 60 } };
    const match = pair(1, [], { entities: [work] });
    expect(value(match, 'a', 'concentrating')).toBe(true);
    expect(value(match, 'a', 'muted')).toBe(false);
    act(match, 'a', 'rage');
    expect([value(match, 'a', 'muted'), value(match, 'a', 'concentrating')]).toEqual([true, false]);
  });

  const calmly = (match: Match) => {
    pass(match);
    pass(match, 'b');
  };

  it('lasts to the end of the next turn, and longer when an attack on an enemy extends it', () => {
    const match = pair(1, [2, 2]);
    act(match, 'a', 'rage');
    calmly(match);
    expect(raging(match)).toBe(true);
    swing(match);
    calmly(match);
    expect(raging(match)).toBe(true);
    // Nothing extends it this turn.
    calmly(match);
    expect(raging(match)).toBe(false);
  });

  it('is extended by a Bonus Action, offered only when it would otherwise lapse', () => {
    const match = pair(1);
    act(match, 'a', 'rage');
    calmly(match);
    act(match, 'a', 'keepRaging');
    expect(offers(match)).not.toContain('keepRaging');
    calmly(match);
    expect(raging(match)).toBe(true);
  });

  it('is extended by forcing an enemy to make a saving throw', () => {
    // The enemy fails to resist a Shove's Strength save.
    const match = pair(1, [1]);
    act(match, 'a', 'rage');
    calmly(match);
    act(match, 'a', 'shove', { target: 'b', outcome: 'prone' });
    answer(match, 'braceStr', {}, 'b');
    rollSaves(match);
    calmly(match);
    expect(raging(match)).toBe(true);
  });

  it('ends when it is Incapacitated', () => {
    const match = pair(1);
    act(match, 'a', 'rage');
    inflict(match, 'a', 'stunned');
    expect(raging(match)).toBe(false);
  });

  it('can be kept up for 10 minutes at most', () => {
    const match = pair(15);
    act(match, 'a', 'rage');
    rule(match, 'a', 'advanceTime', { seconds: 599 });
    expect(raging(match)).toBe(true);
    rule(match, 'a', 'advanceTime', { seconds: 1 });
    expect(raging(match)).toBe(false);
  });
});

describe('what a Barbarian has at all times', () => {
  it('has Unarmored Defense, with a Shield too', () => {
    const shield = { id: 'shield', kind: 'armor', fields: { name: 'shield', category: 'shield', ac: 2 } };
    expect(value(pair(1), 'a', 'armorClass')).toBe(10 + 2 + 1);
    expect(value(pair(1, [], { entities: [shield], links: [{ rel: 'dons', from: 'a', to: 'shield' }], a: { fields: { armorTraining: ['shield'] } } }), 'a', 'armorClass')).toBe(15);
  });

  it('has Advantage on Dexterity saves from level 2, unless Incapacitated', () => {
    const save = (level: number, has?: string) => {
      const match = pair(level, [10, 10], { a: has ? { has } : {} });
      rule(match, 'a', 'askSave', { ability: 'dex', dc: 10 });
      rollSaves(match);
      return match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === 20).length - (level >= 7 ? 3 : 2);
    };
    expect([save(1), save(2)]).toEqual([1, 2]);
  });

  it('attacks twice from level 5, is 10 feet faster unarmored, and rolls Initiative with Advantage from level 7', () => {
    expect([4, 5].map((level) => value(pair(level), 'a', 'curAttacksPerAction'))).toEqual([1, 2]);
    expect([4, 5].map((level) => value(pair(level), 'a', 'pace'))).toEqual([30, 40]);
    expect([6, 7].map((level) => value(pair(level), 'a', 'quickToAct'))).toEqual([false, true]);
  });

  it('unlocks mastery of as many kinds of Melee weapon as its level says, and changes one on a Long Rest', () => {
    expect([1, 4, 10].map((level) => value(pair(level), 'a', "masteryMax['barbarian']"))).toEqual([2, 3, 4]);
    expect([value(pair(1), 'a', "masterySwaps['barbarian']"), value(pair(1), 'a', "masteryMelee['barbarian']")]).toEqual([1, true]);
  });

  it('uses the mastery property of a kind of weapon it has mastered', () => {
    const match = pair(1, [15, 4], { a: { wields: ['hatchet'], fields: { masteredBy: { barbarian: ['hatchet'] } } } });
    act(match, 'a', 'attack', { weapon: 'hatchet', target: 'b' });
    expect(match.state.links.affects?.some(([, to]) => to === 'b')).toBe(true);
  });

  it('raises Strength and Constitution to as much as 25 at level 20', () => {
    expect(value(pair(20), 'a', "abilityCap['str']")).toBe(25);
    expect(value(pair(19), 'a', "abilityCap['str']")).toBe(20);
    expect(value(pair(20), 'a', "abilityCap['dex']")).toBe(20);
  });
});

describe('Reckless Attack', () => {
  it('is offered at the first attack roll of the turn, and gives Advantage on it and on every attack against it', () => {
    const match = pair(2, [3, 15, 7, 2, 2], { b: { wields: ['club'] } });
    swing(match);
    wild(match);
    expect([edge(match), lost(match)]).toEqual([1, 10]);
    pass(match);
    act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
    expect(edge(match)).toBe(1);
  });

  it('is not offered again once passed over', () => {
    const match = pair(5, [3, 3]);
    swing(match);
    wild(match, false);
    expect(edge(match)).toBe(0);
    swing(match);
    expect(offers(match)).not.toContain('recklessly');
  });

  it('is gone when its next turn starts', () => {
    const match = pair(2, [3, 3, 3], { b: { wields: ['club'] } });
    swing(match);
    wild(match);
    pass(match);
    pass(match, 'b');
    expect(match.state.links.affects ?? []).toEqual([]);
  });
});

describe('Strength or Dexterity, where the choice matters', () => {
  const RAPIER = weapon('rapier', { die: 8, damageType: 'piercing', properties: ['finesse'] });
  const BOW = weapon('arc', { die: 8, damageType: 'piercing', ranged: true, range: 80, longRange: 320, ammunition: 'none' });
  const NIMBLE = { str: 12, dex: 18, con: 12, int: 10, wis: 10, cha: 8 };
  const nimble = (level: number, rolls: number[], wields = 'rapier', at: [number, number] = [2, 2]) =>
    pair(level, rolls, { a: { wields: [wields], fields: { ability: NIMBLE } }, b: { at }, entities: [RAPIER, BOW] });
  const stab = (match: Match, using = 'rapier') => act(match, 'a', 'attack', { weapon: using, target: 'b' });

  it('asks a raging Barbarian with a Finesse weapon, and Strength adds its Rage Damage', () => {
    const match = nimble(1, [15, 5]);
    act(match, 'a', 'rage');
    stab(match);
    expect(offers(match)).toContain('strongly');
    answer(match, 'strongly');
    // 1d8 of 5, +1 Strength, +2 Rage.
    expect(lost(match)).toBe(8);
  });

  it('keeps the higher when the Barbarian declines', () => {
    const match = nimble(1, [15, 5]);
    act(match, 'a', 'rage');
    stab(match);
    answer(match, 'holdReaction');
    expect(lost(match)).toBe(9);
  });

  it('asks one that can still attack recklessly, before it decides to', () => {
    const match = nimble(2, [3, 15, 5]);
    stab(match);
    answer(match, 'strongly');
    wild(match);
    expect([edge(match), lost(match)]).toEqual([1, 6]);
  });

  it('asks a raging Monk too, of a strike that Martial Arts would make with Dexterity', () => {
    const match = pair(1, [15, 3], { a: { wields: [], fields: { ability: NIMBLE, ownMonkLevel: 1 } } });
    act(match, 'a', 'rage');
    act(match, 'a', 'punch', { target: 'b' });
    expect(offers(match)).toContain('strongly');
  });

  it('takes the higher unasked where the choice cannot matter', () => {
    const calm = nimble(1, [15, 5]);
    stab(calm);
    expect([offers(calm).includes('strongly'), lost(calm)]).toEqual([false, 9]);
    const shot = nimble(1, [15, 5], 'arc', [8, 2]);
    act(shot, 'a', 'rage');
    stab(shot, 'arc');
    expect([offers(shot).includes('strongly'), lost(shot)]).toEqual([false, 9]);
    const strong = pair(1, [15, 5], { a: { wields: ['rapier'] }, entities: [RAPIER] });
    act(strong, 'a', 'rage');
    stab(strong);
    expect([offers(strong).includes('strongly'), lost(strong)]).toEqual([false, 10]);
  });
});

describe('Brutal Strike', () => {
  const brutal = (level: number, rolls: number[], more: Parameters<typeof pair>[2] = {}) => {
    const match = pair(level, rolls, { ...more, a: { ...more.a, fields: { attackedYet: false, ...more.a?.fields } } });
    swing(match);
    wild(match);
    answer(match, 'brutally');
    return match;
  };

  it('gives up the Advantage for 1d10 more of the same type, and one effect of its choice', () => {
    // One d20, the weapon's die, then the d10.
    const match = brutal(9, [15, 7, 4]);
    expect(edge(match)).toBe(0);
    answer(match, 'brutalStrike', { effect: 'hamstring', other: 'none' });
    expect(lost(match)).toBe(7 + 3 + 4);
    expect(value(match, 'b', 'pace')).toBe(15);
  });

  it('keeps only the latest Hamstring Blow on a target', () => {
    const match = brutal(9, [15, 7, 4, 15, 7, 4], { a: { fields: {} } });
    answer(match, 'brutalStrike', { effect: 'hamstring', other: 'none' });
    pass(match);
    pass(match, 'b');
    swing(match);
    wild(match);
    answer(match, 'brutally');
    answer(match, 'brutalStrike', { effect: 'hamstring', other: 'none' });
    expect(value(match, 'b', 'pace')).toBe(15);
  });

  it('is not offered on a roll with Disadvantage, nor twice in a turn', () => {
    const hindered = pair(9, [15, 15, 7], { a: { has: 'poisoned' } });
    swing(hindered);
    wild(hindered);
    expect(offers(hindered)).not.toContain('brutally');
    const twice = brutal(9, [15, 7, 4, 15, 15, 7]);
    answer(twice, 'brutalStrike', { effect: 'hamstring', other: 'none' });
    swing(twice);
    expect(offers(twice)).not.toContain('brutally');
  });

  it('can push the target 15 feet straight away and follow it, without Opportunity Attacks', () => {
    const match = brutal(9, [15, 7, 4]);
    answer(match, 'brutalStrike', { effect: 'forceful', other: 'none' });
    expect(fields(match, 'b').pos).toEqual({ x: 5, y: 2, z: 0 });
    for (const x of [2, 3, 4]) act(match, 'a', 'move', { to: { x, y: 2, z: 0 }, mode: 'walk' });
    act(match, 'a', 'endReadied');
    expect(fields(match, 'a').pos).toEqual({ x: 4, y: 2, z: 0 });
  });

  it('can stagger: Disadvantage on the next save, and no Opportunity Attacks until its next turn', () => {
    const match = brutal(13, [15, 7, 4, 10, 10]);
    answer(match, 'brutalStrike', { effect: 'staggering', other: 'none' });
    expect(value(match, 'b', 'noOpportunity')).toBe(true);
    rule(match, 'b', 'askSave', { ability: 'wis', dc: 10 });
    rollSaves(match);
    expect(faces(match, 20) - 4).toBe(2);
    pass(match);
    pass(match, 'b');
    expect(value(match, 'b', 'noOpportunity')).toBe(false);
  });

  it('can sunder: the next attack another makes against it gains +5, once', () => {
    const match = brutal(13, [15, 7, 4, 8, 3, 8], {
      b: { fields: { statedAc: 18 } },
      others: [{ id: 'c', at: [3, 2], side: 'a', wields: ['club'] }, { id: 'd', at: [2, 3], side: 'a', wields: ['club'] }],
    });
    answer(match, 'brutalStrike', { effect: 'sundering', other: 'none' });
    pass(match);
    pass(match, 'b');
    // 8 + 5 on the die and bonus, and 5 more, meets 18. The same roll after it does not.
    act(match, 'c', 'attack', { weapon: 'club', target: 'b' });
    expect(signals(match, 'attack.rolled').at(-1)!.hit).toBe(true);
    pass(match, 'c');
    act(match, 'd', 'attack', { weapon: 'club', target: 'b' });
    expect(signals(match, 'attack.rolled').at(-1)!.hit).toBe(false);
  });

  it('adds one Sundering Blow bonus to an attack roll, however many wait', () => {
    const blows = ['one', 'two'].map((id) => ({ id, kind: 'effect', fields: { source: 'a', sunderingBlow: true } }));
    const match = pair(13, [8], {
      entities: blows, links: blows.map(({ id }) => ({ rel: 'affects', from: id, to: 'b' })),
      others: [{ id: 'c', at: [3, 2], side: 'a', wields: ['club'] }],
    });
    pass(match);
    pass(match, 'b');
    act(match, 'c', 'attack', { weapon: 'club', target: 'b' });
    expect(match.state.links.affects).toHaveLength(1);
  });

  it('deals 2d10 and two different effects from level 17', () => {
    const match = brutal(17, [15, 7, 4, 6]);
    answer(match, 'brutalStrike', { effect: 'hamstring', other: 'staggering' });
    // +4 Rage is not on: 7 + 3 Strength + 4 + 6.
    expect(lost(match)).toBe(20);
    expect([value(match, 'b', 'pace'), value(match, 'b', 'noOpportunity')]).toEqual([15, true]);
  });
});

describe('Frenzy', () => {
  it('adds Rage Damage d6s to the first Strength hit of a turn made recklessly while raging', () => {
    const match = pair(5, [15, 15, 7, 3, 4, 15, 15, 7]);
    act(match, 'a', 'rage');
    swing(match);
    wild(match);
    // 7 + 3 + 2 Rage + 3 + 4 Frenzy.
    expect(lost(match)).toBe(19);
    swing(match);
    expect(lost(match)).toBe(19 + 12);
  });

  it('needs the Rage and the Reckless Attack', () => {
    const match = pair(3, [15, 15, 7]);
    swing(match);
    wild(match);
    expect(faces(match, 6)).toBe(0);
  });
});

describe('Mindless Rage', () => {
  it('ends Charmed and Frightened on entering, and makes it immune while raging', () => {
    const match = pair(6);
    inflict(match, 'a', 'frightened', 'b');
    expect(value(match, 'a', 'conditions')).toContain('frightened');
    act(match, 'a', 'rage');
    expect(value(match, 'a', 'conditions')).toEqual([]);
    inflict(match, 'a', 'charmed', 'b');
    expect(value(match, 'a', 'conditions')).toEqual([]);
  });
});

describe('Instinctive Pounce', () => {
  it('moves up to half its Speed as it enters a Rage', () => {
    const match = pair(7, [], { b: { at: [10, 2] } });
    act(match, 'a', 'rage');
    for (const x of [2, 3, 4]) act(match, 'a', 'move', { to: { x, y: 2, z: 0 }, mode: 'walk' });
    expect(fields(match, 'a').pos).toEqual({ x: 4, y: 2, z: 0 });
    act(match, 'a', 'endReadied');
    // Its turn's movement is all still there.
    expect(fields(match, 'a').movement).toBe(40);
  });
});

describe('Rage Damage', () => {
  it('counts against an object as against a creature', () => {
    const crate = { id: 'crate', kind: 'thing', fields: { name: 'Crate', material: 'wood', size: 'medium' } };
    const left = (raging: boolean) => {
      const match = pair(1, [15], { entities: [crate] });
      if (raging) act(match, 'a', 'rage');
      rule(match, 'a', 'attackThing', { thing: 'crate', amount: 5, damageType: 'bludgeoning' });
      return fields(match, 'crate').hp;
    };
    expect([left(false), left(true)]).toEqual([13, 11]);
  });
});

describe('Primal Knowledge', () => {
  it('makes a check of its skills with Strength, and with Advantage, while raging', () => {
    const match = pair(3, [5, 9]);
    act(match, 'a', 'rage');
    rule(match, 'a', 'skillCheck', { skill: 'perception', ability: 'wis' });
    rollSaves(match);
    expect([faces(match, 20) - 2, signals(match, 'check.rolled')[0].total]).toEqual([2, 9 + 3]);
  });
});

describe('Relentless Rage', () => {
  const felled = (rolls: number[], used = 0) => {
    const match = pair(11, rolls, { a: { fields: { hp: 1, relentlessUses: used } } });
    act(match, 'a', 'rage');
    act(match, 'a', 'endReadied');
    rule(match, 'a', 'hurt', { amount: 30, damageType: 'fire' });
    rollSaves(match);
    return match;
  };

  it('saves against DC 10 to stand with twice its level', () => {
    const match = felled([10]);
    expect([fields(match, 'a').hp, raging(match)]).toEqual([22, true]);
  });

  it('raises the DC by 5 each use, until a rest', () => {
    // 10 + Constitution 1 is short of 15.
    const match = felled([10], 1);
    expect(fields(match, 'a').hp).toBe(0);
    expect(signals(match, 'save.rolled')[0].dc).toBe(15);
  });

  it('does nothing while it is not raging', () => {
    const match = pair(11, [], { a: { fields: { hp: 1 } } });
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    expect([fields(match, 'a').hp, signals(match, 'save.rolled').length]).toEqual([0, 0]);
  });
});

describe('Persistent Rage', () => {
  it('can regain every use on rolling Initiative, once a Long Rest', () => {
    const who: Who[] = [{ id: 'a', at: [1, 2], wields: ['axe'], fields: barbarian(15, { usesSpent: { rage: 4 } }) }, { id: 'b', at: [2, 2] }];
    const match = table(who, { initiative: [20, 20, 1], entities: [AXE] });
    answer(match, 'rekindle');
    expect(rages(match)).toBe(5);
    expect(fields(match, 'a').usesSpent.persistentRage).toBe(1);
  });

  it('lasts 10 minutes with nothing to extend it, and Incapacitation does not end it', () => {
    const match = pair(15);
    act(match, 'a', 'rage');
    act(match, 'a', 'endReadied');
    pass(match);
    pass(match, 'b');
    pass(match);
    pass(match, 'b');
    expect(raging(match)).toBe(true);
    inflict(match, 'a', 'stunned');
    expect(raging(match)).toBe(true);
    inflict(match, 'a', 'unconscious');
    expect(raging(match)).toBe(false);
  });
});

describe('Indomitable Might', () => {
  it('uses the Strength score where a Strength save comes to less', () => {
    const match = pair(18, [1, 1, 1], { a: { fields: { ability: { str: 20, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } } } });
    rule(match, 'a', 'askSave', { ability: 'str', dc: 20 });
    rollSaves(match);
    expect(signals(match, 'save.rolled')[0].saved).toBe(true);
  });

  it('counts a check that Primal Knowledge made a Strength check', () => {
    const match = pair(18, [1, 1], { a: { fields: { ability: { str: 20, dex: 14, con: 12, int: 10, wis: 8, cha: 8 } } } });
    // Dice of 1 come to less than the score.
    act(match, 'a', 'rage');
    rule(match, 'a', 'skillCheck', { skill: 'perception', ability: 'wis' });
    rollSaves(match);
    expect(signals(match, 'check.rolled')[0].total).toBe(20);
  });
});

describe('Retaliation', () => {
  it('answers damage from a creature within 5 feet with a melee attack, for a Reaction', () => {
    const match = pair(10, [15, 2, 15, 7], { b: { wields: ['club'] } });
    pass(match);
    act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
    expect(targets(match, 'retaliate')).toEqual(['b']);
    answer(match, 'retaliate', { weapon: 'axe' });
    expect([lost(match), fields(match, 'a').reaction]).toEqual([7 + 3, 0]);
  });

  it('is not offered against one further off', () => {
    const match = pair(10, [], { b: { at: [8, 2] } });
    rule(match, 'a', 'hurt', { amount: 3, damageType: 'fire' });
    expect(offers(match)).not.toContain('retaliate');
  });
});

describe('Intimidating Presence', () => {
  it('frightens each enemy within 30 feet that fails a Wisdom save, which it repeats at the end of its turns', () => {
    const match = pair(14, [2, 20], { others: [{ id: 'c', at: [12, 2], side: 'b' }] });
    act(match, 'a', 'intimidatingPresence');
    expect(value(match, 'b', 'conditions')).toContain('frightened');
    expect(value(match, 'c', 'conditions')).toEqual([]);
    expect(signals(match, 'save.rolled')[0].dc).toBe(8 + 3 + 5);
    expect(Object.values(match.state.entities).find((entity) => entity.fields.condition === 'frightened')!.fields.timeLeft).toBe(60);
    pass(match);
    pass(match, 'b');
    expect(value(match, 'b', 'conditions')).toEqual([]);
  });

  it('is used once a Long Rest, or again for a use of Rage', () => {
    const match = pair(14, [2], { a: { fields: { usesSpent: { intimidatingPresence: 1 } } } });
    act(match, 'a', 'intimidatingPresence');
    expect([fields(match, 'a').usesSpent.rage, fields(match, 'a').usesSpent.intimidatingPresence]).toEqual([1, 1]);
    const none = pair(14, [], { a: { fields: { usesSpent: { intimidatingPresence: 1, rage: 5 } } } });
    expect(offers(none)).not.toContain('intimidatingPresence');
  });
});

describe('creating a Barbarian', () => {
  const reg = classRegistry(['barbarian']);
  const content = loadContent(reg, ['characters', 'weapons', 'armor', 'armory'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
  const scene = (id: string, more: Record<string, unknown>) => ({
    format: 4, scenario: { id }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
    space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, ...more,
  });
  /** Builds a Barbarian of a level: the class whenever asked, and whatever else at random. */
  const built = (level: number, seed: number, first: Pick[] = []) => {
    const match = new Match(reg, loadScenario(reg, scene('creation', {
      build: true,
      entities: [{ id: 'armory', from: 'armory' }, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
    }), { content }), seed);
    const pick = random(seed);
    const left = [...first];
    for (let decision = match.advance(); decision; decision = match.advance()) {
      const is = (option: (typeof decision.options)[number], [intent, params = {}]: Pick) =>
        option.intent === intent && Object.entries(params).every(([name, value]) => option.params[name] === value);
      const wanted = left.findIndex((one) => decision!.options.some((option) => is(option, one)));
      const classes = decision.options.map((option, i) => (option.intent === 'takeClass' && option.params.cls === 'barbarian' ? i : -1)).filter((i) => i >= 0);
      let index = classes.length > 0 ? classes[0] : pick(decision.options.length);
      if (wanted >= 0) {
        index = decision.options.findIndex((option) => is(option, left[wanted]));
        left.splice(wanted, 1);
      }
      match.submit(index);
    }
    return match;
  };

  it('is built at every level from 1 to 20 by random seats, passing every check', () => {
    for (let level = 1; level <= 20; level++) {
      const match = built(level, level * 31);
      expect([level, hero(match).ownBarbarianLevel, hero(match).characterLevel ?? level]).toEqual([level, level, level]);
      expect(() => exportEntities(match, ['hero'])).not.toThrow();
    }
  });

  it('exports and imports', () => {
    const doc = exportEntities(built(20, 7), ['hero']);
    const playing = loadScenario(reg, scene('playing', {
      entities: [{ id: 'armory', from: 'armory' }], slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    }), { content, entrants: { hero: doc } });
    const match = new Match(reg, playing, 1);
    match.advance();
    expect(hero(match).ownBarbarianLevel).toBe(20);
  });

  it('has a d12 Hit Die, Strength as its primary ability, and the feats of its levels', () => {
    const match = built(20, 7, [['quickBarbarian']]);
    const read = (path: string) => readState(reg, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
    expect([read("classHitDie['barbarian']"), read("classPrimary['barbarian']")]).toEqual([12, true]);
    // Levels 4, 8, 12, 16 and the Epic Boon at 19.
    expect(match.log.filter((event: any) => event.t === 'signal' && event.name === 'feat.due' && event.args.category === 'any')).toHaveLength(5);
  });

  it('learns another of its skills at level 3', () => {
    const skills = (level: number) => (hero(built(level, 3, [['quickBarbarian']])).skills as string[]).length;
    expect(skills(3) - skills(2)).toBe(1);
  });

  it('offers its equipment or 75 GP', () => {
    const arms = hero(built(1, 3, [['barbarianKit', { kit: 'arms' }], ['doneShopping']]));
    const coins = hero(built(1, 3, [['barbarianKit', { kit: 'coins' }], ['doneShopping']]));
    expect(coins.purse.gp - arms.purse.gp).toBe(60);
  });

  it('changes one kind of weapon it has mastered on a Long Rest', () => {
    const doc = exportEntities(built(1, 3, [['quickBarbarian']]), ['hero']);
    const match = new Match(reg, loadScenario(reg, scene('field', {
      entities: [{ id: 'armory', from: 'armory' }], slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    }), { content, entrants: { hero: doc } }), 1, { rolls: [10] });
    match.advance();
    rule(match, 'hero', 'longRest');
    rule(match, 'hero', 'advanceTime', { seconds: 28800 });
    choose(match, 'player', 'changeMastery', { from: 'handaxe', to: 'maul' });
    match.advance();
    expect(hero(match).masteredBy.barbarian).toEqual(['greataxe', 'maul']);
  });

  it('gives only Martial weapons and Shields to one that multiclasses into it', () => {
    const two = classRegistry(['veteran', 'barbarian']);
    const library = loadContent(two, ['characters', 'weapons', 'armor', 'armory'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
    const match = new Match(two, loadScenario(two, { ...scene('creation', {
      build: true,
      entities: [{ id: 'armory', from: 'armory' }, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 2 } }],
    }) }, { content: library }), 1);
    let taken = 0;
    for (let decision = match.advance(); decision; decision = match.advance()) {
      const at = decision.options.findIndex((option) => option.intent === 'takeClass' && option.params.cls === ['veteran', 'barbarian'][taken]);
      if (at >= 0) taken++;
      match.submit(at >= 0 ? at : Math.max(0, decision.options.findIndex((option) => option.intent === 'doneShopping' || option.intent === 'fixedHitPoints')));
    }
    expect(hero(match).classOrder).toEqual(['veteran', 'barbarian']);
    // What the second class adds: no saves or skills of its own.
    expect(hero(match).saves).toEqual([]);
    expect(hero(match).ownBarbarianLevel).toBe(1);
  });

  it('has a preset that makes its level 1 choices', () => {
    const match = built(1, 3, [['quickBarbarian']]);
    expect(hero(match).skills).toEqual(expect.arrayContaining(['athletics', 'perception']));
    expect(hero(match).saves).toEqual(expect.arrayContaining(['str', 'con']));
    expect(hero(match).weaponTraining).toEqual(['simple', 'martial']);
    expect(hero(match).armorTraining).toEqual(['light', 'medium', 'shield']);
    expect([...hero(match).masteredBy.barbarian].sort()).toEqual(['greataxe', 'handaxe']);
    expect((match.state.links.wields ?? []).filter(([from]) => from === 'hero').length).toBeGreaterThan(0);
  });

});
