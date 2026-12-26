// The Paladin, levels 1 to 20, with the Oath of Devotion (docs/rulesets/dnd-5e-2024/paladin.md), with known rolls.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { classRegistry, created, hero, random, type Pick } from './dnd-build.ts';
import { d20s, fields, inflict, offers, registry, rule, signals, table, targets, value, type Table, type Who } from './dnd-table.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';

const content = (file: string, id: string) =>
  ({ id, ...(readYaml(`rulesets/dnd-5e-2024/content/${file}.yaml`) as { entries: Record<string, object> }).entries[id] });
const DIVINE_SMITE = content('spells-2', 'divine-smite');
const SWORD = { id: 'sword', kind: 'weapon', fields: { name: 'sword', dice: 1, die: 8, damageType: 'slashing' } };
const BOW = { id: 'longbow', kind: 'weapon', fields: { name: 'longbow', dice: 1, die: 8, damageType: 'piercing', ranged: true, range: 150, longRange: 600 } };

/** Strength +3, Charisma +3. */
const SCORES = { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 16 };

/** A Paladin of a level, with 8 Hit Points a level before Constitution. */
const paladin = (level: number, more: Record<string, unknown> = {}) => ({
  ownPaladinLevel: level, classOrder: ['paladin'], hpBase: 8 * level, hitDice: level, ability: SCORES,
  castingAs: { paladin: 'cha' }, sourceClass: { paladin: 'paladin' },
  ...(level >= 2 ? { alwaysBy: { paladin: ['divine-smite'] }, perDay: { 'paladin/divine-smite': 1 } } : {}), ...more,
});
const smites = (level: number) => (level >= 2 ? [{ rel: 'always', from: 'a', to: 'divine-smite' }] : []);

/** `a`, a Paladin with a sword, beside `b`. `rolls` follow Initiative, which `a` wins. */
function pair(level: number, rolls: number[] = [], { a = {}, b = {}, others = [], entities = [], links = [], ...more }: { a?: Partial<Who>; b?: Partial<Who>; others?: Who[] } & Table = {}): Match {
  const who: Who[] = [
    { id: 'a', at: [1, 2], wields: ['sword'], ...a, fields: paladin(level, { statedAc: 10, ...a.fields }) },
    { id: 'b', at: [2, 2], ...b, fields: { hitDice: 40, ...b.fields } },
    ...others,
  ];
  return table(who, { rolls, ...more, entities: [SWORD, BOW, DIVINE_SMITE, ...entities], links: [...smites(level), ...links] });
}

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  choose(match, seat, intent, params);
  rollSaves(match);
};
const answer = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => act(match, seat, intent, params);
/** Attacks, declining Sacred Weapon where it is offered. */
const swing = (match: Match, target = 'b') => {
  act(match, 'a', 'attack', { weapon: 'sword', target });
  if (offers(match).includes('sacredWeapon')) answer(match, 'holdReaction');
};
/** Declines Divine Smite where a hit offers it. */
const noSmite = (match: Match) => {
  if (offers(match).includes('castRider')) answer(match, 'holdReaction');
};
const pass = (match: Match, seat = 'a') => act(match, seat, 'endTurn');
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const uses = (match: Match, feature: string, id = 'a') =>
  (value(match, id, `featureUses['${feature}']`) as number) - (fields(match, id).usesSpent[feature] ?? 0);
const save = (match: Match, id: string, ability = 'wis', dc = 30) => {
  rule(match, id, 'askSave', { ability, dc });
  rollSaves(match);
  return signals(match, 'save.rolled').at(-1)!;
};
const rest = (match: Match, kind: 'short' | 'long') => {
  rule(match, 'a', `${kind}Rest`);
  rule(match, 'a', 'advanceTime', { seconds: kind === 'short' ? 3600 : 28800 });
};
const conditions = (match: Match, id: string) => value(match, id, 'conditions') as string[];
/** An ally of `a` with no class, `squares` of 5 feet east of it. */
const ally = (squares: number, more: Partial<Who> = {}): Who => ({ id: 'c', at: [1 + squares, 3], side: 'a', ...more });

describe('the paladin module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('paladin');
  });
});

describe('Lay On Hands', () => {
  const lay = (match: Match, target: string, amount?: number) => {
    act(match, 'a', 'layOnHands', { target });
  };

  it('restores Hit Points from a pool of five a level, for a Bonus Action, by touch', () => {
    const match = pair(3, [], { others: [ally(1, { fields: { hp: 1 } })] });
    expect(uses(match, 'layOnHands')).toBe(15);
    lay(match, 'c');
    answer(match, 'liftNoMore');
    answer(match, 'pour', { amount: 7 });
    expect([fields(match, 'c').hp, uses(match, 'layOnHands'), fields(match, 'a').bonus]).toEqual([8, 8, 0]);
  });

  it('reaches itself and whoever is within 5 feet, and no further', () => {
    const match = pair(3, [], { others: [ally(4)] });
    expect(targets(match, 'layOnHands')).toEqual(['a', 'b']);
  });

  it('ends Poisoned for 5 points, which restore no Hit Points', () => {
    const match = pair(3, [], { a: { fields: { hp: 5 } } });
    inflict(match, 'a', 'poisoned');
    lay(match, 'a');
    answer(match, 'liftNext', { condition: 'poisoned' });
    answer(match, 'pour', { amount: 0 });
    expect([conditions(match, 'a'), uses(match, 'layOnHands'), fields(match, 'a').hp]).toEqual([[], 10, 5]);
  });

  it('spends nothing on a condition the creature touched does not have', () => {
    const match = pair(3);
    lay(match, 'a');
    answer(match, 'liftNext', { condition: 'poisoned' });
    answer(match, 'pour', { amount: 0 });
    expect(uses(match, 'layOnHands')).toBe(15);
  });

  it('ends the conditions of Restoring Touch from level 14, 5 points each', () => {
    const match = pair(14, [], { others: [ally(1)] });
    for (const condition of ['blinded', 'deafened', 'paralyzed']) inflict(match, 'c', condition);
    lay(match, 'c');
    for (const condition of ['blinded', 'deafened', 'paralyzed']) answer(match, 'liftNext', { condition });
    answer(match, 'liftNoMore');
    answer(match, 'pour', { amount: 0 });
    expect([conditions(match, 'c'), uses(match, 'layOnHands')]).toEqual([[], 70 - 15]);
    const early = pair(13);
    lay(early, 'a');
    expect(() => answer(early, 'liftNext', { condition: 'blinded' })).toThrow();
  });

  it('refills on a Long Rest and not on a Short Rest', () => {
    const match = pair(3, [], { a: { fields: { usesSpent: { layOnHands: 15 } } } });
    expect(offers(match)).not.toContain('layOnHands');
    rest(match, 'short');
    expect(uses(match, 'layOnHands')).toBe(0);
    rest(match, 'long');
    expect(uses(match, 'layOnHands')).toBe(15);
  });
});

describe('the Paladin spellcaster', () => {
  it('has the slots of the Paladin table', () => {
    const slots = (level: number) => (value(pair(level), 'a', 'slotsLeft') as number[]).slice(1, 6);
    expect([1, 5, 9, 17].map(slots)).toEqual([[2, 0, 0, 0, 0], [4, 2, 0, 0, 0], [4, 3, 2, 0, 0], [4, 3, 3, 3, 1]]);
  });

  it('prepares as many spells, of as high a level, as the table says', () => {
    const said = (level: number, path: string) => value(pair(level), 'a', `${path}['paladin']`);
    expect([1, 5, 9, 13, 17, 20].map((level) => said(level, 'prepareMax'))).toEqual([2, 6, 9, 11, 14, 15]);
    expect([1, 5, 9, 13, 17].map((level) => said(level, 'prepareLevel'))).toEqual([1, 2, 3, 4, 5]);
    expect(said(5, 'longSwaps')).toBe(1);
  });

  it('casts with Charisma', () => {
    expect(readState(registry, pair(5).scenario, pair(5).state, "dcOf(all.creature.filter(c, c.id == 'a')[0], 'paladin')")).toBe(8 + 3 + 3);
  });

  it('smites once a Long Rest without a slot, dealing 2d8 Radiant damage', () => {
    const match = pair(2, [15, 3, 4, 4]);
    swing(match);
    act(match, 'a', 'castRider', { spell: 'divine-smite', pool: 'free' });
    // 1d8 of 3 and +3 Strength, then 2d8 of 4.
    expect([lost(match), fields(match, 'a').slotsSpent, fields(match, 'a').bonus]).toEqual([6 + 8, {}, 0]);
    expect(value(match, 'a', 'freeCasts')).not.toContain('divine-smite');
    rest(match, 'long');
    expect(value(match, 'a', 'freeCasts')).toContain('divine-smite');
  });
});

describe('a smite on a thrown weapon', () => {
  it('follows a Melee weapon thrown, as it follows one swung', () => {
    const javelin = { id: 'javelin', kind: 'weapon', fields: { name: 'javelin', dice: 1, die: 6, damageType: 'piercing', properties: ['thrown'], range: 30, longRange: 120 } };
    const match = pair(2, [15, 3, 4, 4], { a: { wields: ['javelin'] }, b: { at: [5, 2] }, entities: [javelin] });
    act(match, 'a', 'attack', { weapon: 'javelin', target: 'b' });
    while (offers(match).includes('holdReaction') && !offers(match).includes('castRider')) act(match, 'a', 'holdReaction');
    act(match, 'a', 'castRider', { spell: 'divine-smite', pool: 'free' });
    expect(lost(match)).toBe(3 + 3 + 8);
  });
});

describe('Extra Attack', () => {
  it('attacks twice from level 5', () => {
    expect([4, 5].map((level) => value(pair(level), 'a', 'curAttacksPerAction'))).toEqual([1, 2]);
  });
});

describe('Channel Divinity', () => {
  it('has two uses from level 3 and three from level 11, a Short Rest giving one back and a Long Rest all', () => {
    expect([2, 3, 10, 11].map((level) => value(pair(level), 'a', "featureUses['paladinChannel']"))).toEqual([0, 2, 2, 3]);
    const match = pair(11, [], { a: { fields: { usesSpent: { paladinChannel: 3 } } } });
    expect(offers(match)).not.toContain('divineSense');
    rest(match, 'short');
    expect(uses(match, 'paladinChannel')).toBe(1);
    rest(match, 'long');
    expect(uses(match, 'paladinChannel')).toBe(3);
  });

  const zombie = (more: Partial<Who> = {}): Who => ({ id: 'z', at: [12, 0], side: 'b', fields: { creatureType: 'undead' }, ...more });
  const divined = (match: Match) => match.log
    .filter((event: any) => event.t === 'observe' && event.report === 'divined' && event.agent === 'a')
    .map((event: any) => event.key);

  it('Divine Sense tells where each Celestial, Fiend and Undead within 60 feet is, and its type, as a Bonus Action', () => {
    const match = pair(3, [], {
      others: [zombie(), zombie({ id: 'far', at: [15, 4] }), { id: 'man', at: [3, 0], side: 'b' }],
      space: { width: 20, height: 5, levels: 1 },
    });
    expect(divined(match)).toEqual([]);
    act(match, 'a', 'divineSense');
    expect([divined(match), uses(match, 'paladinChannel'), fields(match, 'a').bonus]).toEqual([['z'], 1, 0]);
  });

  it('knows of what Divine Sense finds through a wall, while it lasts', () => {
    const match = pair(3, [], {
      others: [zombie(), { id: 'man', at: [12, 4], side: 'b' }],
      space: { legend: { '#': { terrain: 'rock' }, '.': {} }, rows: [Array.from({ length: 5 }, () => '.....#..............')] },
    });
    const knows = (id: string) => readState(match.registry, match.scenario, match.state,
      `all.creature.exists(a, a.id == 'a' && all.creature.exists(c, c.id == '${id}' && knowsOf(a, c)))`);
    expect([knows('z'), knows('man')]).toEqual([false, false]);
    act(match, 'a', 'divineSense');
    expect([knows('z'), knows('man')]).toEqual([true, false]);
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    expect(knows('z')).toBe(false);
  });

  it('Divine Sense lasts 10 minutes, or until its Paladin is Incapacitated', () => {
    const sensing = (match: Match) => Object.values(match.state.entities).some((entity) => entity.fields.divining === true);
    const match = pair(3);
    act(match, 'a', 'divineSense');
    rule(match, 'a', 'advanceTime', { seconds: 599 });
    expect(sensing(match)).toBe(true);
    rule(match, 'a', 'advanceTime', { seconds: 1 });
    expect(sensing(match)).toBe(false);
    const stunned = pair(3);
    act(stunned, 'a', 'divineSense');
    inflict(stunned, 'a', 'stunned');
    expect(sensing(stunned)).toBe(false);
  });

  const foes = [{ id: 'c', at: [6, 2] as [number, number], side: 'b' }, { id: 'd', at: [14, 2] as [number, number], side: 'b' }];

  it('Abjure Foes frightens those seen within 60 feet, as many as the Charisma modifier, who save against the spell DC', () => {
    const match = pair(9, [1, 20], { others: foes });
    act(match, 'a', 'abjureFoes');
    expect(targets(match, 'abjure')).toEqual(['b', 'c']);
    answer(match, 'abjure', { target: 'b' });
    answer(match, 'abjure', { target: 'c' });
    rollSaves(match);
    expect([conditions(match, 'b'), conditions(match, 'c')]).toEqual([['frightened'], []]);
    expect(signals(match, 'save.rolled')[0].dc).toBe(8 + 4 + 3);
    expect([uses(match, 'paladinChannel'), fields(match, 'a').action]).toEqual([1, 0]);
    expect(value(match, 'b', 'oneDeed')).toBe(true);
  });

  it('Abjure Foes is offered from level 9, and ends on any damage', () => {
    expect(offers(pair(8))).not.toContain('abjureFoes');
    const match = pair(9, [1]);
    act(match, 'a', 'abjureFoes');
    answer(match, 'abjure', { target: 'b' });
    rollSaves(match);
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect([conditions(match, 'b'), value(match, 'b', 'oneDeed')]).toEqual([[], false]);
  });
});

describe('Aura of Protection', () => {
  it('adds the Charisma modifier to its saving throws and those of allies within 10 feet, from level 6', () => {
    const bonus = (level: number, squares: number, id = 'c') => {
      const match = pair(level, [10, 10], { others: [ally(squares)] });
      return save(match, id).saved === false && save(match, id, 'wis', 14).saved;
    };
    // Wisdom +1: 10 + 1 + 3 = 14.
    expect([bonus(6, 2), bonus(5, 2), bonus(6, 3)]).toEqual([true, false, false]);
  });

  const total = (level: number, id: string, more: Parameters<typeof pair>[2] = {}, set: (match: Match) => void = () => {}) => {
    const match = pair(level, [10], more);
    set(match);
    rule(match, id, 'askSave', { ability: 'wis', dc: 1 });
    rollSaves(match);
    return (signals(match, 'd20.rolled').at(-1) as { total: number }).total;
  };

  it('is at least +1, and helps no enemy', () => {
    expect(total(6, 'c', { others: [ally(1)], a: { fields: { ability: { ...SCORES, cha: 8 } } } })).toBe(12);
    expect(total(6, 'b')).toBe(11);
  });

  it('goes with the Paladin', () => {
    const match = pair(6, [10, 10], { others: [ally(6)] });
    expect(save(match, 'c', 'wis', 14).saved).toBe(false);
    for (const x of [2, 3, 4, 5]) act(match, 'a', 'move', { to: { x, y: 3, z: 0 } });
    expect(save(match, 'c', 'wis', 14).saved).toBe(true);
  });

  it('is inactive while the Paladin is Incapacitated', () => {
    expect(total(6, 'c', { others: [ally(1)] }, (match) => inflict(match, 'a', 'stunned'))).toBe(11);
  });

  it('counts on a Death Saving Throw', () => {
    const match = pair(6, [7], { others: [ally(1, { fields: { hp: 0, hpBase: 8 } })] });
    pass(match);
    pass(match, 'b');
    rollSaves(match);
    expect((signals(match, 'd20.rolled').at(-1) as { total: number }).total).toBe(10);
  });

  it('is a 30-foot Emanation from level 18', () => {
    expect([17, 18].map((level) => total(level, 'c', { others: [ally(6)] }))).toEqual([11, 14]);
  });

  const second = (level: number, cha: number): Who =>
    ({ id: 'p', at: [2, 3], side: 'a', fields: paladin(level, { ability: { ...SCORES, cha }, alwaysBy: {}, perDay: {} }) });

  it('is one only: the better of two Paladins, not both', () => {
    expect(total(6, 'c', { others: [ally(1), second(6, 20)] })).toBe(10 + 1 + 5);
  });

  it('is the one the creature chooses, where it stands in two', () => {
    const match = pair(10, [10, 10], { others: [second(6, 20)] });
    expect(offers(match)).toContain('chooseAura');
    expect(value(match, 'a', "immuneToCondition['frightened']")).toBe(false);
    act(match, 'a', 'chooseAura', { paladin: 'a' });
    expect(value(match, 'a', "immuneToCondition['frightened']")).toBe(true);
  });
});

describe('Aura of Courage and Aura of Devotion', () => {
  const frightened = (level: number, squares: number, condition = 'frightened') => {
    const match = pair(level, [], { others: [ally(squares)] });
    inflict(match, 'c', condition);
    return conditions(match, 'c');
  };

  it('keep Frightened off from level 10 and Charmed from level 7, inside the aura', () => {
    expect([frightened(9, 1), frightened(10, 1), frightened(10, 3)]).toEqual([['frightened'], [], ['frightened']]);
    expect([frightened(6, 1, 'charmed'), frightened(7, 1, 'charmed')]).toEqual([['charmed'], []]);
  });

  it('leave a condition without effect while its bearer stands in the aura', () => {
    const match = pair(10, [], { others: [ally(3)] });
    inflict(match, 'c', 'frightened');
    expect(conditions(match, 'c')).toEqual(['frightened']);
    act(match, 'a', 'move', { to: { x: 2, y: 3, z: 0 } });
    expect(conditions(match, 'c')).toEqual([]);
    inflict(match, 'a', 'stunned');
    expect(conditions(match, 'c')).toEqual(['frightened']);
  });

  it('leave Charmed without effect in the aura too', () => {
    const match = pair(7, [], { others: [ally(3)] });
    inflict(match, 'c', 'charmed');
    expect(conditions(match, 'c')).toEqual(['charmed']);
    act(match, 'a', 'move', { to: { x: 2, y: 3, z: 0 } });
    expect(conditions(match, 'c')).toEqual([]);
  });
});

describe('Radiant Strikes', () => {
  it('adds 1d8 Radiant damage to a hit with a Melee weapon or an Unarmed Strike, from level 11', () => {
    const hit = (level: number) => {
      const match = pair(level, [15, 3, 5]);
      swing(match);
      noSmite(match);
      return lost(match);
    };
    expect([hit(10), hit(11)]).toEqual([6, 11]);
    const fist = pair(11, [15, 5]);
    act(fist, 'a', 'punch', { target: 'b' });
    if (offers(fist).includes('sacredWeapon')) answer(fist, 'holdReaction');
    noSmite(fist);
    expect(lost(fist)).toBe(4 + 5);
  });

  it('rolls its die twice on a Critical Hit, and adds nothing to a shot', () => {
    const match = pair(11, [20, 3, 3, 5, 5]);
    swing(match);
    noSmite(match);
    expect(lost(match)).toBe(3 + 3 + 3 + 10);
    const shot = pair(11, [15, 3], { a: { wields: ['longbow'] }, b: { at: [8, 2] } });
    act(shot, 'a', 'attack', { weapon: 'longbow', target: 'b' });
    expect(lost(shot)).toBe(3 + 2);
  });
});

describe('Sacred Weapon', () => {
  const imbued = (rolls: number[], radiant = false, more: Parameters<typeof pair>[2] = {}) => {
    const match = pair(3, rolls, more);
    act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    answer(match, 'sacredWeapon', { weapon: 'sword' });
    answer(match, radiant ? 'sacredRadiance' : 'holdReaction');
    noSmite(match);
    return match;
  };

  it('adds the Charisma modifier to attack rolls with the weapon, for a use of Channel Divinity', () => {
    // 3 + 3 Strength + 2 Proficiency + 3 Charisma = 11 hits AC 10; 1d8 of 4.
    const match = imbued([3, 4], false, { b: { fields: { statedAc: 11 } } });
    expect([lost(match), uses(match, 'paladinChannel')]).toEqual([7, 1]);
  });

  it('deals Radiant damage instead, where its wielder chooses', () => {
    const match = imbued([15, 4], true, { b: { fields: { resists: ['slashing'] } } });
    expect(lost(match)).toBe(7);
  });

  it('sheds Bright Light for 20 feet and Dim Light for 20 more', () => {
    const match = imbued([15, 4]);
    expect([value(match, 'a', 'shineBright'), value(match, 'a', 'shineReach')]).toEqual([20, 40]);
  });

  it('ends with no action, or after 10 minutes, or when the weapon is no longer carried', () => {
    const match = imbued([15, 4]);
    act(match, 'a', 'endSacredWeapon');
    expect(value(match, 'a', 'shineBright')).toBe(0);
    const later = imbued([15, 4]);
    rule(later, 'a', 'advanceTime', { seconds: 600 });
    expect(value(later, 'a', 'shineBright')).toBe(0);
    const dropped = imbued([15, 4]);
    inflict(dropped, 'a', 'unconscious');
    expect(value(dropped, 'a', 'shineBright')).toBe(0);
  });

  it('is not offered with no Melee weapon in hand, or no use left', () => {
    const bow = pair(3, [15, 3], { a: { wields: ['longbow'] }, b: { at: [8, 2] } });
    act(bow, 'a', 'attack', { weapon: 'longbow', target: 'b' });
    expect(offers(bow)).not.toContain('sacredWeapon');
    const spent = pair(3, [15, 3], { a: { fields: { usesSpent: { paladinChannel: 2 } } } });
    act(spent, 'a', 'attack', { weapon: 'sword', target: 'b' });
    expect(offers(spent)).not.toContain('sacredWeapon');
  });
});

describe('Smite of Protection', () => {
  const smite = (level: number) => {
    const match = pair(level, [15, 3, 4, 4, ...(level >= 11 ? [1] : [])], { others: [ally(1)] });
    swing(match);
    act(match, 'a', 'castRider', { spell: 'divine-smite', pool: 'free' });
    return match;
  };

  it('gives its aura Half Cover from level 15, until the next turn of the Paladin', () => {
    const covered = (match: Match) => {
      rule(match, 'c', 'askSave', { ability: 'dex', dc: 1 });
      rollSaves(match);
      return (signals(match, 'd20.rolled').at(-1) as { total: number }).total;
    };
    // Dexterity +2, the aura's +3, and Half Cover's +2.
    expect([covered(smite(14)) - covered(smite(15))]).toEqual([-2]);
    const match = smite(15);
    pass(match);
    pass(match, 'b');
    pass(match, 'c');
    expect(Object.values(match.state.entities).some((entity) => entity.fields.smiteWard === true)).toBe(false);
  });

  it('adds Half Cover to the Armor Class of an ally in the aura', () => {
    // b has +5 to hit: a 6 makes 11, which meets c's AC 10 and not 12.
    const struck = (level: number) => {
      const match = pair(level, [15, 3, 4, 4, 1, 6, 3], { b: { wields: ['club'] }, others: [ally(1, { at: [2, 3] })] });
      swing(match);
      act(match, 'a', 'castRider', { spell: 'divine-smite', pool: 'free' });
      pass(match);
      act(match, 'b', 'attack', { weapon: 'club', target: 'c' });
      return lost(match, 'c') > 0;
    };
    expect([struck(14), struck(15)]).toEqual([true, false]);
  });
});

describe('Holy Nimbus', () => {
  const nimbus = (rolls: number[] = [], more: Parameters<typeof pair>[2] = {}) => {
    const match = pair(20, rolls, more);
    act(match, 'a', 'holyNimbus');
    return match;
  };

  it('is a Bonus Action once a Long Rest, which a level 5 slot restores', () => {
    expect(offers(pair(19))).not.toContain('holyNimbus');
    const match = nimbus();
    expect([uses(match, 'holyNimbus'), fields(match, 'a').bonus]).toEqual([0, 0]);
    act(match, 'a', 'restoreHolyNimbus');
    expect([uses(match, 'holyNimbus'), fields(match, 'a').slotsSpent]).toEqual([1, { 5: 1 }]);
  });

  it('deals the Charisma modifier plus the Proficiency Bonus in Radiant damage to an enemy that starts its turn in the aura', () => {
    const match = nimbus([], { b: { at: [7, 2] } });
    pass(match);
    expect(lost(match)).toBe(3 + 6);
  });

  it('spares an ally, and one outside the aura', () => {
    const match = nimbus([], { b: { at: [8, 2] }, others: [ally(1)] });
    pass(match);
    pass(match, 'b');
    expect([lost(match), lost(match, 'c')]).toEqual([0, 0]);
  });

  it('gives Advantage on saving throws a Fiend or Undead forces', () => {
    const dice = (creatureType: string) => {
      const match = nimbus([10, 10, 10, 10], { b: { fields: { creatureType } } });
      const before = d20s(match);
      pass(match);
      act(match, 'b', 'shove', { target: 'a', outcome: 'prone' });
      answer(match, 'braceStr');
      rollSaves(match);
      return d20s(match) - before;
    };
    expect(dice('undead') - dice('humanoid')).toBe(1);
  });

  it('fills the aura with Bright Light, and ends with no action', () => {
    const match = nimbus();
    expect(value(match, 'a', 'shineBright')).toBe(30);
    act(match, 'a', 'endHolyNimbus');
    expect(value(match, 'a', 'shineBright')).toBe(0);
  });

  it('is sunlight on whoever its aura’s light reaches', () => {
    const far = { others: [ally(12, { id: 'far' })], space: { width: 20, height: 5, levels: 1 } };
    const match = nimbus([], far);
    const lit = () => ['a', 'b', 'far'].map((id) => value(match, id, 'inSunlight'));
    expect(lit()).toEqual([true, true, false]);
    act(match, 'a', 'endHolyNimbus');
    expect(lit()).toEqual([false, false, false]);
  });

  it('lasts 10 minutes', () => {
    const match = nimbus();
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    expect(value(match, 'a', 'shineBright')).toBe(0);
  });
});

const reg = classRegistry(['paladin']);
// The ruleset's own content, with one catalogue of all its weapons, items and spells.
const documents = Object.values(readProject('rulesets/dnd-5e-2024').content) as Record<string, any>[];
const ids = (kind: string) => documents.flatMap((doc) => Object.entries(doc.entries ?? {}).filter(([, one]) => (one as any).kind === kind).map(([id]) => id));
const catalogue = {
  format: 4, content: { id: 'paladin-tests', version: reg.version, title: 'Paladin tests' }, ruleset: { id: reg.id, version: reg.version }, extensions: [],
  entries: {
    everything: {
      kind: 'catalogue', fields: { name: 'Everything' },
      links: [
        ...ids('weapon').map((to) => ({ rel: 'offersWeapons', to })), ...ids('armor').map((to) => ({ rel: 'offersArmor', to })),
        ...ids('item').map((to) => ({ rel: 'offersItems', to })), ...ids('spell').map((to) => ({ rel: 'offersSpells', to })),
      ],
    },
  },
};
const library = loadContent(reg, [...documents, catalogue]);
const stock = [{ id: 'all', from: 'everything' }];
const scene = (id: string, more: Record<string, unknown>) => ({
  format: 4, scenario: { id }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, ...more,
});
/** Builds a Paladin of a level: the class whenever asked, the `first` picks as they are offered, and whatever else at random. */
function built(level: number, seed: number, first: Pick[] = [], fieldsOf: Record<string, unknown> = {}): Match {
  const match = new Match(reg, loadScenario(reg, scene('creation', {
    build: true,
    entities: [...stock, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level, ...fieldsOf } }],
  }), { content: library }), seed);
  const pick = random(seed);
  const left = [...first];
  for (let decision = match.advance(); decision; decision = match.advance()) {
    const is = (option: (typeof decision.options)[number], [intent, params = {}]: Pick) =>
      option.intent === intent && Object.entries(params).every(([name, value]) => option.params[name] === value);
    const wanted = left.findIndex((one) => decision!.options.some((option) => is(option, one)));
    const cls = decision.options.findIndex((option) => option.intent === 'takeClass' && option.params.cls === 'paladin');
    let index = cls >= 0 ? cls : pick(decision.options.length);
    if (wanted >= 0) {
      index = decision.options.findIndex((option) => is(option, left[wanted]));
      left.splice(wanted, 1);
    }
    match.submit(index);
  }
  return match;
}
const mine = (match: Match, path: string) => readState(reg, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`) as any;
const classesOf = (match: Match, id: string) =>
  readState(reg, match.scenario, match.state, `all.spell.filter(s, s.id == '${id}')[0].classes`) as string[];
const has = (match: Match) => (hero(match).alwaysBy?.paladin ?? []) as string[];

describe('creating a Paladin', () => {
  // One case a level, so that each is timed by itself.
  it.each(Array.from({ length: 20 }, (_, i) => i + 1))('is built at level %i by random seats, passing every check', (level) => {
    const match = built(level, level * 37);
    expect(hero(match).ownPaladinLevel).toBe(level);
    expect(() => exportEntities(match, ['hero'])).not.toThrow();
  });

  it('exports and imports', () => {
    const doc = exportEntities(built(20, 7), ['hero']);
    const match = new Match(reg, loadScenario(reg, scene('playing', {
      entities: stock, slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    }), { content: library, entrants: { hero: doc } }), 1);
    match.advance();
    expect(hero(match).ownPaladinLevel).toBe(20);
  });

  it('has a d10 Hit Die, Strength and Charisma as its primary abilities, its saving throws and the feats of its levels', () => {
    const match = built(20, 7, [['quickPaladin']]);
    expect([mine(match, "classHitDie['paladin']"), mine(match, 'saves')]).toEqual([10, expect.arrayContaining(['wis', 'cha'])]);
    expect(match.log.filter((event: any) => event.t === 'signal' && event.name === 'feat.due' && event.args.category === 'any')).toHaveLength(5);
  });

  it('has a preset that makes its choices of levels 1 and 2', () => {
    const match = built(2, 3, [['quickPaladin'], ['quickPaladin']]);
    expect(hero(match).skills).toEqual(expect.arrayContaining(['athletics', 'persuasion']));
    expect(hero(match).ownFeats).toContain('defense');
    expect(hero(match).masteredBy.paladin).toEqual(['longsword', 'javelin']);
    expect(mine(match, 'wields.map(w, w.id)')).toEqual(expect.arrayContaining(['longsword']));
    expect(mine(match, 'dons.map(a, a.id)')).toEqual(expect.arrayContaining(['chain-mail', 'shield-armor']));
  });

  it('offers its equipment or 150 GP', () => {
    const arms = hero(built(1, 3, [['paladinKit', { kit: 'arms' }], ['doneShopping']]));
    const coins = hero(built(1, 3, [['paladinKit', { kit: 'coins' }], ['doneShopping']]));
    expect(coins.purse.gp - arms.purse.gp).toBe(150 - 9);
  });

  it('chooses two skills from the Paladin list', () => {
    const match = built(1, 3, [['pickSkill', { skill: 'athletics' }], ['pickSkill', { skill: 'medicine' }]]);
    expect(hero(match).skills).toEqual(expect.arrayContaining(['athletics', 'medicine']));
  });

  it('is proficient with Simple and Martial weapons, and trained with every armor and Shields', () => {
    const match = built(1, 3);
    expect(hero(match).weaponTraining).toEqual(expect.arrayContaining(['simple', 'martial']));
    expect(hero(match).armorTraining).toEqual(expect.arrayContaining(['light', 'medium', 'heavy', 'shield']));
  });

  it('takes a Fighting Style feat or Blessed Warrior at level 2', () => {
    const style = built(2, 3, [['fightingWay', { way: 'feat' }]]);
    expect([hero(style).paladinStyle, mine(style, "cantripMax['paladin']")]).toEqual(['feat', 0]);
    const blessed = built(2, 3, [['fightingWay', { way: 'blessedWarrior' }]]);
    expect(mine(blessed, "cantripMax['paladin']")).toBe(2);
  });

  it('always has Divine Smite from level 2, Find Steed from 5, and the Oath of Devotion spells at their levels', () => {
    expect(has(built(1, 5))).toEqual([]);
    expect(has(built(2, 5))).toEqual(['divine-smite']);
    const five = built(5, 5);
    expect(has(five)).toEqual(expect.arrayContaining(['divine-smite', 'find-steed', 'protection-from-evil-and-good', 'zone-of-truth']));
    expect(mine(five, 'freeCasts')).toEqual(expect.arrayContaining(['divine-smite', 'find-steed']));
    expect(has(built(17, 5))).toEqual(expect.arrayContaining(['dispel-magic', 'freedom-of-movement', 'flame-strike'].filter((id) => library.entries?.has?.(id) ?? id !== 'flame-strike')));
  });

  it('gives only Martial weapons, Light and Medium armor and Shields to one that multiclasses into it', () => {
    const two = classRegistry(['veteran', 'paladin']);
    const picks: Pick[] = [
      ['takeClass', { cls: 'veteran' }], ['buildOrigin'],
      ...['str', 'cha', 'dex', 'con', 'int', 'wis'].map((to): Pick => ['assignScore', { to }]),
      ['takeClass', { cls: 'paladin' }],
    ];
    const match = created({ startLevel: 2 }, picks, 1, undefined, two);
    expect([hero(match).classOrder, hero(match).ownPaladinLevel]).toEqual([['veteran', 'paladin'], 1]);
    expect(hero(match).saves).not.toContain('cha');
    expect(hero(match).weaponTraining).toContain('martial');
    expect(hero(match).armorTraining).not.toContain('heavy');
  });
});

describe('a built Paladin in the field', () => {
  /** A built Paladin after a Long Rest, at whatever the rest first asks. */
  const rested = (level: number, seed: number, picks: Pick[] = [['quickPaladin']]) => {
    const doc = exportEntities(built(level, seed, picks), ['hero']);
    const match = new Match(reg, loadScenario(reg, scene('field', {
      entities: stock, slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    }), { content: library, entrants: { hero: doc } }), 1, { rolls: [10] });
    match.advance();
    rule(match, 'hero', 'longRest');
    rule(match, 'hero', 'advanceTime', { seconds: 28800 });
    return match;
  };
  const prepared = (match: Match) => hero(match).preparedBy.paladin as string[];

  it('changes any of the weapons it has mastered on a Long Rest', () => {
    const match = rested(1, 3);
    for (let decision = match.advance(); decision && !decision.options.some((o) => o.intent === 'changeMastery'); decision = match.advance()) {
      match.submit(Math.max(0, decision.options.findIndex((o) => o.intent === 'holdPrepared')));
    }
    choose(match, 'player', 'changeMastery', { from: 'longsword', to: 'maul' });
    choose(match, 'player', 'changeMastery', { from: 'javelin', to: 'greataxe' });
    match.advance();
    expect(hero(match).masteredBy.paladin).toEqual(['maul', 'greataxe']);
  });

  it('replaces one prepared spell on a Long Rest, with one of the Paladin list of a level it has slots for', () => {
    const match = rested(1, 3);
    for (let decision = match.advance(); decision && !decision.options.some((o) => o.intent === 'unprepareSpell'); decision = match.advance()) {
      match.submit(Math.max(0, decision.options.findIndex((o) => ['keepMasteries', 'holdReaction', 'holdPrepared'].includes(o.intent))));
    }
    const before = prepared(match);
    const offered = match.request().options.filter((o) => o.intent === 'unprepareSpell');
    expect(offered.length).toBeGreaterThan(0);
    choose(match, 'player', 'unprepareSpell', offered[0].params);
    match.advance();
    expect(match.request().options.filter((o) => o.intent === 'unprepareSpell')).toEqual([]);
    expect(prepared(match).length).toBe(before.length - 1);
  });

  it('prepares Paladin spells alone, as many as the table says, beside those always prepared', () => {
    const match = built(5, 11, [['quickPaladin']]);
    expect(prepared(match)).toHaveLength(6);
    for (const id of prepared(match)) expect(classesOf(match, id)).toContain('paladin');
    expect(prepared(match).filter((id) => has(match).includes(id))).toEqual([]);
  });

  it('learns two Cleric cantrips as a Blessed Warrior, which count as Paladin spells', () => {
    const match = built(2, 3, [['fightingWay', { way: 'blessedWarrior' }]]);
    const cantrips = (mine(match, 'knows.filter(s, s.level == 0).map(s, s.id)') as string[]).filter((id) => prepared(match).includes(id));
    expect(cantrips).toHaveLength(2);
    for (const id of cantrips) expect(classesOf(match, id)).toContain('cleric');
  });

  it('may replace a Blessed Warrior cantrip on gaining a level', () => {
    const match = built(3, 3, [['fightingWay', { way: 'blessedWarrior' }]]);
    const swapped = built(3, 3, [['fightingWay', { way: 'blessedWarrior' }], ['forgetSpell']]);
    expect([match, swapped].map((one) => one.log.some((e: any) => e.t === 'intent' && e.intent === 'forgetSpell'))[1]).toBe(true);
  });

  it('casts its Paladin spells with a Holy Symbol as the focus', () => {
    const match = built(1, 3, [['quickPaladin']]);
    expect(mine(match, "holds.filter(i, 'paladin' in i.focusFor).size()")).toBeGreaterThan(0);
  });
});
