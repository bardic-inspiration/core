// What a species' traits and a feat do in play (SRD 5.2 pages 84 to 88). Each creature is given the species or feat
// outright; tests/dnd-origins.test.ts has how a build gives them.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves, until } from './helpers.ts';
import { fields, inflict, offers, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const at = (x: number, y = 2, z = 0) => ({ x, y, z });
/** A creature of a level without a class, and one that can be asked for a saving throw against a condition. */
const reg = withModule({
  requires: ['core', 'combat', 'magic', 'characters', 'feats', 'origins'],
  kinds: { creature: { fields: { testLevel: { type: 'int', default: 0 } }, derived: { characterLevel: { sources: { test: 'self.testLevel' } } } } },
  intents: {
    doze: {
      actor: 'creature',
      effects: [{ each: 'one', in: "all.spell.filter(s, s.id == 'drowse')", do: [{ each: 'other', in: 'all.creature.filter(c, c.id != actor.id)', do: [{ call: 'afflict', with: { caster: 'actor', spell: 'one', target: 'other' } }] }] }],
    },
    against: {
      actor: 'creature', params: { of: { type: 'condition', in: "['poisoned', 'charmed', 'frightened', 'grappled', 'none']" }, ability: { type: 'ability', in: "['str', 'con', 'int', 'wis', 'cha']" } },
      effects: [{ set: { 'game.saveAgainst': 'of' } }, { call: 'savingThrow', with: { creature: 'actor', ability: 'ability', dc: 30 } }, { set: { 'game.saveAgainst': "'none'" } }],
    },
  },
});
const play = (who: Who[], options: Table = {}) => table(who, { reg, ...options });
/** `a` and a foe `b` beside it, `a` to move first. */
const pair = (a: Record<string, unknown> = {}, rolls: number[] = [], b: Record<string, unknown> = {}, options: Table = {}) =>
  play([{ id: 'a', at: [2, 2], fields: a, wields: ['club'] }, { id: 'b', at: [3, 2], wields: ['club'], fields: { hitDice: 20, ...b } }], { rolls, ...options });
const after = (match: Match, id: string) => (match.advance(), fields(match, id));
const read = (match: Match, id: string, path: string) => (match.advance(), value(match, id, path));
/** The dice of `sides` the log holds. */
const rolls = (match: Match, sides: number) => (match.advance(), match.log.filter((e: any) => e.t === 'roll' && e.d === sides).length);
const lost = (match: Match, id: string) => (read(match, id, 'hpMax') as number) - (after(match, id).hp as number);
const attack = (match: Match, by: string, target: string) => choose(match, by, 'attack', { target, weapon: 'club' });
const punch = (match: Match, by = 'a', target = 'b') => choose(match, by, 'punch', { target });
/** `a` ends its turn, and `b`'s comes. */
const pass = (match: Match, seat = 'a') => choose(match, seat, 'endTurn');
const offered = (match: Match, intent: string) => offers(match).includes(intent);

describe('a species’ saving throws', () => {
  const edge = (species: string, of: string, ability: string) => {
    const match = pair({ ownSpecies: species }, [2, 3]);
    rule(match, 'a', 'against', { of, ability });
    rollSaves(match);
    return rolls(match, 20) - 2;
  };

  it('have Advantage against Poisoned for a Dwarf, Charmed for an Elf and Frightened for a Halfling', () => {
    expect([edge('dwarf', 'poisoned', 'con'), edge('elf', 'charmed', 'wis'), edge('halfling', 'frightened', 'wis')]).toEqual([2, 2, 2]);
    expect([edge('dwarf', 'charmed', 'wis'), edge('orc', 'poisoned', 'con')]).toEqual([1, 1]);
  });

  it('have Advantage with Intelligence, Wisdom and Charisma for a Gnome', () => {
    expect(['int', 'wis', 'cha', 'str'].map((ability) => edge('gnome', 'none', ability))).toEqual([2, 2, 2, 1]);
  });
});

describe('a Dragonborn’s Breath Weapon', () => {
  const dragon = { ownSpecies: 'dragonborn', lineage: 'red' };
  const breathe = (match: Match, shape: string) => choose(match, 'a', 'breathWeapon', { shape, mark: 'b', at: at(3) });

  it('replaces an attack with a Cone or a Line, chosen each time, saved against with Dexterity for half', () => {
    const match = pair(dragon, [7, 2]);
    expect(offered(match, 'breathWeapon')).toBe(true);
    breathe(match, 'cone');
    rollSaves(match);
    // 1d10 of 7, against DC 8 + 1 of Constitution + 2, and the save of 2 + 2 fails.
    expect([lost(match, 'b'), after(match, 'a').action, after(match, 'a').usesSpent.breath]).toEqual([7, 0, 1]);
    const saved = pair(dragon, [7, 20]);
    breathe(saved, 'line');
    rollSaves(saved);
    expect(lost(saved, 'b')).toBe(3);
  });

  it('gives one behind cover its bonus to the Dexterity save', () => {
    const save = (cover: number) => {
      const match = play([{ id: 'a', at: [1, 2], fields: dragon }, { id: 'b', at: [3, 2], fields: { hitDice: 20 } }],
        { rolls: [7, 7], space: { legend: { '.': {}, h: { cover } }, rows: [['......', '......', '..h...']], levels: 1 } });
      choose(match, 'a', 'breathWeapon', { shape: 'cone', mark: 'b', at: at(3) });
      rollSaves(match);
      return signals(match, 'save.rolled').at(-1)!.saved as boolean;
    };
    // 7 and Dexterity 2 miss DC 11, and half cover's 2 make it.
    expect([save(0), save(2)]).toEqual([false, true]);
  });

  it('is used Proficiency Bonus times, and one of several attacks each time', () => {
    const match = pair({ ...dragon, attacksPerAction: 3 }, [1, 2, 1, 2]);
    for (const shape of ['cone', 'line']) {
      breathe(match, shape);
      rollSaves(match);
    }
    expect([after(match, 'a').attacksLeft, offered(match, 'breathWeapon')]).toEqual([1, false]);
  });

  it('deals 2d10, 3d10 and 4d10 from levels 5, 11 and 17', () => {
    for (const [testLevel, dice] of [[4, 1], [5, 2], [11, 3], [17, 4]]) {
      const match = pair({ ...dragon, testLevel }, [...Array(dice).fill(5), 2]);
      breathe(match, 'cone');
      rollSaves(match);
      expect([testLevel, lost(match, 'b')]).toEqual([testLevel, 5 * dice]);
    }
  });
});

describe('Draconic Flight', () => {
  const dragon = { ownSpecies: 'dragonborn', lineage: 'gold', testLevel: 5 };

  it('is a Fly Speed equal to Speed, once, from level 5', () => {
    expect(offered(pair({ ...dragon, testLevel: 4 }), 'draconicFlight')).toBe(false);
    const match = pair(dragon);
    choose(match, 'a', 'draconicFlight');
    expect([read(match, 'a', 'curFly'), after(match, 'a').bonus, offered(match, 'draconicFlight')]).toEqual([30, 0, false]);
  });

  it('ends when retracted or when its owner is Incapacitated', () => {
    const retracted = pair(dragon);
    choose(retracted, 'a', 'draconicFlight');
    choose(retracted, 'a', 'endTrait', { which: 'wings' });
    expect(read(retracted, 'a', 'curFly')).toBe(0);
    const stunned = pair(dragon);
    choose(stunned, 'a', 'draconicFlight');
    stunned.advance();
    inflict(stunned, 'a', 'stunned');
    expect(read(stunned, 'a', 'curFly')).toBe(0);
  });
});

describe('Stonecunning', () => {
  const room = { legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [['.....#..', '........', '........']], levels: 4 };
  const dwarf = (cell: [number, number]) => play([{ id: 'a', at: cell, fields: { ownSpecies: 'dwarf' } }, { id: 'z', at: [7, 2] }], { space: room });

  it('gives 60 feet of Tremorsense while on stone, Proficiency Bonus times', () => {
    expect(offered(dwarf([0, 2]), 'stonecunning')).toBe(false);
    const match = dwarf([4, 0]);
    choose(match, 'a', 'stonecunning');
    expect([read(match, 'a', 'curTremorsense'), after(match, 'a').usesSpent.stonecunning]).toEqual([60, 1]);
    // Off the stone, it senses nothing until it is back.
    choose(match, 'a', 'move', { mode: 'walk', to: at(3, 0) });
    expect(read(match, 'a', 'curTremorsense')).toBe(0);
  });
});

describe('an Elf’s Trance', () => {
  it('is a Long Rest of 4 hours, awake', () => {
    const match = pair({ ownSpecies: 'elf' });
    rule(match, 'a', 'startRest', { kind: 'long' });
    expect([after(match, 'a').restLeft, read(match, 'a', 'unconscious')]).toEqual([14400, false]);
    const other = pair({ ownSpecies: 'orc' });
    rule(other, 'a', 'startRest', { kind: 'long' });
    expect([after(other, 'a').restLeft, read(other, 'a', 'unconscious')]).toEqual([28800, true]);
  });
});

describe('an Elf and magical sleep', () => {
  const drowse = { id: 'drowse', kind: 'spell', fields: { name: 'drowse', level: 1, form: 'save', range: 60, save: 'wis', applies: 'unconscious', slumber: true, lasts: 60 } };
  it.each([['orc', true], ['elf', false]])('leaves an %s unconscious: %s', (species, out) => {
    const match = pair({ ownSpecies: species }, [], {}, { entities: [drowse] });
    // `b` casts it on `a`.
    match.advance();
    rule(match, 'b', 'doze');
    expect(read(match, 'a', 'unconscious')).toBe(out);
  });
});

describe('Giant Ancestry', () => {
  const giant = (lineage: string) => ({ ownSpecies: 'goliath', lineage });

  it('adds Fire’s Burn’s 1d10 to a hit, Proficiency Bonus times', () => {
    // 15 to hit, 3 of the club's d6, 8 of the d10.
    const match = pair(giant('fire'), [15, 3, 8]);
    attack(match, 'a', 'b');
    choose(match, 'a', 'useGiant');
    expect([lost(match, 'b'), after(match, 'a').usesSpent.giant]).toEqual([3 + 3 + 8, 1]);
    const spent = pair({ ...giant('fire'), usesSpent: { giant: 2 } }, [15, 3]);
    attack(spent, 'a', 'b');
    expect([lost(spent, 'b'), offered(spent, 'useGiant')]).toEqual([6, false]);
  });

  it('offers no Fire’s Burn on a hit that deals no damage', () => {
    const match = pair(giant('fire'), [15, 3], { immune: ['bludgeoning'] });
    attack(match, 'a', 'b');
    expect(offered(match, 'useGiant')).toBe(false);
  });

  it('adds Frost’s Chill’s 1d6 and takes 10 feet of Speed until its next turn', () => {
    const match = pair(giant('frost'), [15, 3, 4]);
    attack(match, 'a', 'b');
    choose(match, 'a', 'useGiant');
    expect([lost(match, 'b'), read(match, 'b', 'pace')]).toEqual([3 + 3 + 4, 20]);
    pass(match);
    pass(match, 'b');
    expect(read(match, 'b', 'pace')).toBe(30);
  });

  it('knocks a Large or smaller creature Prone with Hill’s Tumble', () => {
    const match = pair(giant('hill'), [15, 3]);
    attack(match, 'a', 'b');
    choose(match, 'a', 'useGiant');
    expect(read(match, 'b', 'prone')).toBe(true);
    const huge = pair(giant('hill'), [15, 3], { size: 'huge' });
    attack(huge, 'a', 'b');
    expect(offered(huge, 'useGiant')).toBe(false);
  });

  it('takes 1d12 and Constitution off damage with Stone’s Endurance, as a Reaction', () => {
    const match = pair(giant('stone'), [4]);
    rule(match, 'a', 'hurt', { amount: 10, damageType: 'fire' });
    choose(match, 'a', 'useGiant');
    expect([lost(match, 'a'), after(match, 'a').reaction]).toEqual([10 - 4 - 1, 0]);
  });

  it('takes Stone’s Endurance off all of a hit of two damage types, once', () => {
    const brand = { id: 'brand', kind: 'weapon', fields: { name: 'brand', dice: 1, die: 8, damageType: 'slashing', extraDice: 1, extraDie: 6, extraType: 'fire' } };
    const match = play([{ id: 'a', at: [2, 2], wields: ['brand'] }, { id: 'b', at: [3, 2], fields: { hitDice: 20, ...giant('stone') } }],
      { rolls: [15, 2, 3, 9], entities: [brand] });
    choose(match, 'a', 'attack', { target: 'b', weapon: 'brand' });
    choose(match, 'b', 'useGiant');
    // 2 and Strength's 3, then 3 of Fire: 8, against 9 and Constitution 1.
    expect([lost(match, 'b'), after(match, 'b').reaction]).toEqual([0, 0]);
  });

  it('answers damage from within 60 feet with Storm’s Thunder’s 1d8, as a Reaction', () => {
    const match = pair({}, [15, 3, 5], giant('storm'));
    attack(match, 'a', 'b');
    choose(match, 'b', 'useGiant');
    expect([lost(match, 'a'), after(match, 'b').reaction]).toEqual([5, 0]);
  });

  it('teleports 30 feet with Cloud’s Jaunt, as a Bonus Action', () => {
    const match = pair(giant('cloud'));
    choose(match, 'a', 'cloudJaunt', { to: at(8) });
    expect([after(match, 'a').pos, after(match, 'a').bonus, after(match, 'a').usesSpent.giant, after(match, 'a').movement])
      .toEqual([at(8), 0, 1, 30]);
  });
});

describe('a Goliath', () => {
  const goliath = { ownSpecies: 'goliath', lineage: 'hill', testLevel: 5 };

  it('is Large for 10 minutes with Large Form, once, where there is room, with 10 feet more Speed', () => {
    expect(offered(pair({ ...goliath, testLevel: 4 }), 'largeForm')).toBe(false);
    const narrow = { legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [['........']], levels: 1 };
    expect(offered(play([{ id: 'a', at: [2, 0], fields: goliath }, { id: 'z', at: [7, 0] }], { space: narrow }), 'largeForm')).toBe(false);
    const match = pair(goliath, [], {}, { space: { width: 10, height: 6, levels: 4 } });
    choose(match, 'a', 'largeForm');
    expect([read(match, 'a', 'curSize'), read(match, 'a', 'pace'), offered(match, 'largeForm')]).toEqual(['large', 40, false]);
    choose(match, 'a', 'endTrait', { which: 'large' });
    expect(read(match, 'a', 'curSize')).toBe('medium');
  });

  it('has Advantage on Strength checks while Large, and on a check to end a Grapple', () => {
    const match = pair(goliath, [], {}, { space: { width: 10, height: 6, levels: 4 } });
    choose(match, 'a', 'largeForm');
    match.advance();
    rule(match, 'a', 'abilityCheck', { ability: 'str' });
    expect(rolls(match, 20)).toBe(2 + 2);
    const held = play([{ id: 'a', at: [2, 2], fields: goliath, has: 'grappled', by: 'b' }, { id: 'b', at: [3, 2] }], { initiative: [20, 1], rolls: [2, 3] });
    choose(held, 'a', 'breakGrapple', { grappler: 'b', skill: 'athletics' });
    expect(rolls(held, 20)).toBe(2 + 2);
  });

  it('carries as a creature one size larger does', () => {
    expect(read(pair(goliath), 'a', 'carryCapacity')).toBe((read(pair({}), 'a', 'carryCapacity') as number) * 2);
  });
});

describe('a Halfling', () => {
  const halfling = { ownSpecies: 'halfling', size: 'small' };

  it('rerolls a 1 on a D20 Test, and uses the new roll', () => {
    const match = pair(halfling, [1, 15, 3]);
    attack(match, 'a', 'b');
    expect([lost(match, 'b'), rolls(match, 20)]).toEqual([6, 2 + 2]);
  });

  it('moves through the space of a creature a size larger', () => {
    const hall = { legend: { '.': {} }, rows: [['........']], levels: 1 };
    const through = (species: string) => {
      const match = play([{ id: 'a', at: [2, 0], fields: { ...halfling, ownSpecies: species } }, { id: 'b', at: [3, 0] }], { space: hall });
      rollSaves(match);
      return match.request().options.some((o) => o.intent === 'move' && JSON.stringify(o.params.to) === JSON.stringify(at(3, 0)));
    };
    expect([through('halfling'), through('orc')]).toEqual([true, false]);
  });

  it('can Hide behind a creature a size larger', () => {
    const may = (species: string) => read(play([{ id: 'a', at: [1, 2], fields: { ...halfling, ownSpecies: species } }, { id: 'ally', side: 'a', at: [2, 2] }, { id: 'b', at: [6, 2] }]), 'a', 'lurks');
    const hides = (species: string) => offered(play([{ id: 'a', at: [1, 2], fields: { ...halfling, ownSpecies: species } }, { id: 'ally', side: 'a', at: [2, 2] }, { id: 'b', at: [6, 2] }]), 'hide');
    expect([may('halfling'), hides('halfling'), hides('orc')]).toEqual([true, true, false]);
  });
});

describe('a Human', () => {
  it('gains Heroic Inspiration on finishing a Long Rest', () => {
    const match = pair({ ownSpecies: 'human' });
    rule(match, 'a', 'longRest');
    expect(after(match, 'a').inspiration).toBe(true);
  });
});

describe('an Orc', () => {
  const orc = { ownSpecies: 'orc' };

  it('Dashes as a Bonus Action for Temporary Hit Points, Proficiency Bonus times a Short Rest', () => {
    const match = pair(orc);
    choose(match, 'a', 'adrenalineRush');
    expect([after(match, 'a').movement, after(match, 'a').bonus, after(match, 'a').tempHp]).toEqual([60, 0, 2]);
    expect(offered(pair({ ...orc, usesSpent: { adrenaline: 2 } }), 'adrenalineRush')).toBe(false);
    const rested = pair({ ...orc, usesSpent: { adrenaline: 2 }, hitDiceSpent: 4 });
    rule(rested, 'a', 'shortRest');
    expect(after(rested, 'a').usesSpent.adrenaline).toBe(0);
  });

  it('may drop to 1 Hit Point in place of 0, once a Long Rest, unless killed outright', () => {
    const match = pair(orc);
    rule(match, 'a', 'hurt', { amount: 25, damageType: 'fire' });
    choose(match, 'a', 'endure');
    expect([after(match, 'a').hp, read(match, 'a', 'unconscious'), after(match, 'a').usesSpent.relentless]).toEqual([1, false, 1]);
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    expect(after(match, 'a').hp).toBe(0);
    // It can keep the trait, and drop.
    const falls = pair(orc);
    rule(falls, 'a', 'hurt', { amount: 25, damageType: 'fire' });
    choose(falls, 'a', 'dropDown');
    expect([after(falls, 'a').hp, after(falls, 'a').usesSpent]).toEqual([0, {}]);
    const slain = pair(orc);
    rule(slain, 'a', 'hurt', { amount: 100, damageType: 'fire' });
    expect(after(slain, 'a').dead).toBe(true);
  });
});

describe('Alert', () => {
  const alert = { ownFeats: ['alert'], testLevel: 5 };

  it('adds the Proficiency Bonus to Initiative', () => {
    const match = pair(alert, [], {}, { initiative: [10, 10] });
    expect(read(match, 'a', 'initiative')).toBe(10 + 2 + 3);
  });

  it('may swap Initiative with a willing ally', () => {
    const match = play([{ id: 'a', fields: alert }, { id: 'ally', side: 'a' }, { id: 'b', at: [8, 2] }], { initiative: [2, 18, 1] });
    choose(match, 'a', 'alertSwap', { with: 'ally' });
    choose(match, 'ally', 'alertAccept');
    expect([read(match, 'ally', 'initiative') < read(match, 'a', 'initiative'), read(match, 'a', 'initiative')]).toEqual([true, 20]);
  });
});

describe('Savage Attacker', () => {
  it('rolls a weapon’s damage dice again, once a turn, and uses either', () => {
    const match = pair({ ownFeats: ['savageAttacker'], attacksPerAction: 2 }, [15, 2, 5, 15, 2]);
    attack(match, 'a', 'b');
    choose(match, 'a', 'savageReroll');
    expect(lost(match, 'b')).toBe(5 + 3);
    attack(match, 'a', 'b');
    expect([offered(match, 'savageReroll'), lost(match, 'b')]).toEqual([false, 8 + 2 + 3]);
  });
});

describe('Savage Attacker and an Unarmed Strike', () => {
  it('rolls nothing again, since no weapon is used', () => {
    const match = play([{ id: 'a', at: [2, 2], fields: { ownFeats: ['savageAttacker'], ownMonkLevel: 1, classOrder: ['monk'], statedAc: 0 } }, { id: 'b', at: [3, 2], fields: { hitDice: 20 } }], { rolls: [15, 2] });
    punch(match);
    expect(offered(match, 'savageReroll')).toBe(false);
  });
});

describe('Grappler', () => {
  const grappler = { ownFeats: ['grappler'] };

  it('both damages and grapples with an Unarmed Strike of the Attack action, once a turn', () => {
    const match = pair({ ...grappler, attacksPerAction: 2 }, [15, 2]);
    punch(match);
    choose(match, 'a', 'grabToo');
    choose(match, 'b', 'braceStr');
    rollSaves(match);
    expect([lost(match, 'b'), read(match, 'b', 'conditions')]).toEqual([4, ['grappled']]);
    punch(match);
    expect(offered(match, 'grabToo')).toBe(false);
  });

  it('has no Punch and Grab with an Unarmed Strike of a Bonus Action', () => {
    const match = play([{ id: 'a', at: [2, 2], fields: { ...grappler, ownMonkLevel: 1, classOrder: ['monk'], statedAc: 0 } }, { id: 'b', at: [3, 2], fields: { hitDice: 20 } }], { rolls: [2, 15, 2] });
    // The Attack action's strike misses, and the Bonus Action's hits.
    punch(match);
    match.advance();
    choose(match, 'a', 'bonusStrike');
    punch(match);
    expect(offered(match, 'grabToo')).toBe(false);
  });

  it('has Advantage on attack rolls against a creature it has Grappled', () => {
    const match = play([{ id: 'a', at: [2, 2], fields: grappler, wields: ['club'] }, { id: 'b', at: [3, 2], has: 'grappled', by: 'a' }], { initiative: [20, 1], rolls: [2, 15, 3] });
    attack(match, 'a', 'b');
    expect(rolls(match, 20)).toBe(2 + 2);
  });

  it('drags a creature its size or smaller at no extra cost', () => {
    const left = (feats: string[]) => {
      const match = play([{ id: 'a', at: [2, 2], fields: { ownFeats: feats } }, { id: 'b', at: [3, 2], has: 'grappled', by: 'a' }], { initiative: [20, 1] });
      choose(match, 'a', 'move', { mode: 'walk', to: at(1) });
      return after(match, 'a').movement;
    };
    expect([left(['grappler']), left([])]).toEqual([25, 20]);
  });
});

describe('a Fighting Style feat', () => {
  it('Archery adds 2 to attack rolls with Ranged weapons', () => {
    const shot = (feats: string[]) => {
      const match = play([{ id: 'a', at: [0, 2], fields: { ownFeats: feats }, wields: ['bow'] }, { id: 'b', at: [8, 2], fields: { statedAc: 14 } }], { rolls: [9, 3] });
      choose(match, 'a', 'attack', { target: 'b', weapon: 'bow' });
      return lost(match, 'b') > 0;
    };
    // 9 + 2 of Dexterity + 2 of proficiency is 13 against Armor Class 14.
    expect([shot(['archery']), shot([])]).toEqual([true, false]);
  });

  it('Great Weapon Fighting counts a 1 or 2 as 3 for a weapon held in two hands', () => {
    const maul = { id: 'maul', kind: 'weapon', fields: { name: 'maul', properties: ['twoHanded'], dice: 2, die: 6, damageType: 'bludgeoning' } };
    const dealt = (feats: string[]) => {
      const match = play([{ id: 'a', at: [2, 2], fields: { ownFeats: feats }, wields: ['maul'] }, { id: 'b', at: [3, 2], fields: { hitDice: 20 } }], { rolls: [15, 1, 2], entities: [maul] });
      choose(match, 'a', 'attack', { target: 'b', weapon: 'maul' });
      return lost(match, 'b');
    };
    expect([dealt(['greatWeaponFighting']), dealt([])]).toEqual([9, 6]);
  });

  it('Two-Weapon Fighting adds the ability modifier to the Light weapon’s extra attack', () => {
    const knife = (id: string) => ({ id, kind: 'weapon', fields: { name: id, properties: ['light'], dice: 1, die: 4, damageType: 'piercing' } });
    const dealt = (feats: string[]) => {
      const match = play([{ id: 'a', at: [2, 2], fields: { ownFeats: feats }, wields: ['knife', 'shiv'] }, { id: 'b', at: [3, 2], fields: { hitDice: 20 } }], { rolls: [15, 2, 15, 2], entities: [knife('knife'), knife('shiv')] });
      choose(match, 'a', 'attack', { target: 'b', weapon: 'knife' });
      choose(match, 'a', 'offHandAttack', { target: 'b', weapon: 'shiv' });
      return lost(match, 'b');
    };
    expect([dealt(['twoWeaponFighting']), dealt([])]).toEqual([10, 7]);
  });

  it('Defense adds 1 to Armor Class while armor is worn', () => {
    const suit = { id: 'mail', kind: 'armor', fields: { name: 'mail', category: 'medium', ac: 13 } };
    const worn = (feats: string[], links: Record<string, unknown>[]) =>
      read(play([{ id: 'a', fields: { ownFeats: feats } }, { id: 'b' }], { entities: [suit], links }), 'a', 'armorClass') as number;
    const dons = [{ rel: 'dons', from: 'a', to: 'mail' }];
    expect([worn(['defense'], dons) - worn([], dons), worn(['defense'], []) - worn([], [])]).toEqual([1, 0]);
  });
});

describe('an Epic Boon', () => {
  const boon = (name: string, extra: Record<string, unknown> = {}) => ({ ownFeats: [name], testLevel: 19, ...extra });

  it('may raise an ability past 20, to 30', () => {
    expect(read(pair(boon('boonTruesight', { boonRaised: ['str'] })), 'a', 'abilityCap["str"]')).toBe(30);
  });

  it('Combat Prowess turns a miss into a hit, once until its next turn', () => {
    // 2 + 3 + 6 misses Armor Class 15.
    const match = pair(boon('boonCombatProwess', { attacksPerAction: 2 }), [2, 4, 2], { statedAc: 15 });
    attack(match, 'a', 'b');
    choose(match, 'a', 'aimTrue');
    expect(lost(match, 'b')).toBe(4 + 3);
    attack(match, 'a', 'b');
    expect([offered(match, 'aimTrue'), lost(match, 'b')]).toEqual([false, 7]);
  });

  it('Dimensional Travel teleports 30 feet right after the Attack action', () => {
    const match = pair(boon('boonDimensionalTravel'), [2]);
    expect(offered(match, 'blinkStep')).toBe(false);
    attack(match, 'a', 'b');
    choose(match, 'a', 'blinkStep', { to: at(8) });
    expect([after(match, 'a').pos, offered(match, 'blinkStep')]).toEqual([at(8), false]);
  });

  it('Fate adds or takes 2d4 from a D20 Test within 60 feet, until it next rolls Initiative or rests', () => {
    // 9 + 3 of Strength + 2 of proficiency hits Armor Class 13, and misses once 3 and 4 are taken from it.
    const match = pair({ attacksPerAction: 2 }, [9, 3, 4, 9, 4], { ...boon('boonFate'), statedAc: 13 });
    // An Initiative roll neither succeeds nor fails, so none was offered.
    attack(match, 'a', 'b');
    choose(match, 'b', 'fateBane');
    expect([lost(match, 'b'), after(match, 'b').fateSpent]).toEqual([0, true]);
    attack(match, 'a', 'b');
    expect([lost(match, 'b'), offered(match, 'fateBane')]).toEqual([4 + 3, false]);
    rule(match, 'b', 'shortRest');
    while (match.advance()!.options.some((o) => o.intent === 'keepHitDice')) choose(match, 'b', 'keepHitDice');
    expect(after(match, 'b').fateSpent).toBe(false);
  });

  it('Fate is told how the test comes out once Heroic Inspiration has changed it', () => {
    const match = pair({ inspiration: true }, [2, 12, 4], { ...boon('boonFate'), statedAc: 13 });
    choose(match, 'a', 'keepDice');
    attack(match, 'a', 'b');
    // 2 + 5 misses Armor Class 13, and 12 + 5 hits.
    choose(match, 'a', 'rerollDie');
    match.advance();
    expect(match.request().reports.fateRoll[0].fields).toEqual({ who: 'a', success: true, total: [] });
  });

  it('Irresistible Offense ignores Resistance to Bludgeoning, and a 20 adds the raised score', () => {
    const offense = boon('boonIrresistibleOffense', { boonRaised: ['str'], overwhelmBy: ['str'] });
    const match = pair(offense, [20, 3, 3], { resists: ['bludgeoning'] });
    attack(match, 'a', 'b');
    // 2d6 of a Critical Hit, 3 for Strength, and 16 of Strength.
    expect(lost(match, 'b')).toBe(3 + 3 + 3 + 16);
  });

  it('Spell Recall keeps a slot when a d4 matches its level', () => {
    const cast = (die: number) => {
      const match = play([{ id: 'a', at: [0, 2], fields: boon('boonSpellRecall', { slots: { '3': 1 } }), knows: ['blast'] }, { id: 'b', at: [8, 2], fields: { hitDice: 20 } }], { rolls: [die, 1, 1, 1, 1, 1, 1, 1, 1, 10] });
      until(match, 'a', 'castAt');
      const option = match.request().options.find((o) => o.intent === 'castAt' && o.params.mark === 'b')!;
      choose(match, 'a', 'castAt', option.params);
      rollSaves(match);
      return (after(match, 'a').slotsSpent['3'] ?? 0) as number;
    };
    expect([cast(3), cast(2)]).toEqual([0, 1]);
  });

  it('Night Spirit makes it Invisible in Dim Light or Darkness until it next acts, and resist there', () => {
    const dark = { legend: { '.': {}, d: { light: 'dark' } }, rows: [['dddddddd']], levels: 1 };
    const match = play([{ id: 'a', at: [1, 0], fields: boon('boonNightSpirit') }, { id: 'b', at: [6, 0] }], { space: dark });
    expect([read(match, 'a', 'resisting["fire"]'), read(match, 'a', 'resisting["psychic"]')]).toEqual([true, false]);
    choose(match, 'a', 'mergeShadows');
    expect(read(match, 'a', 'invisible')).toBe(true);
    choose(match, 'a', 'dodge');
    expect(read(match, 'a', 'invisible')).toBe(false);
  });

  it('Truesight sees truly to 60 feet', () => {
    expect(read(pair(boon('boonTruesight')), 'a', 'curTruesight')).toBe(60);
  });
});
