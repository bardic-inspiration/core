// Creating a 5e character and taking it from level 1 to 20 (SRD 5.2 pages 19 to 26), with the test classes of
// tests/fixtures/dnd-classes: the Adept (d10, full caster), the Sentry (d10, half caster) and the Binder (d8, Pact
// Magic).

import { describe, expect, it } from 'vitest';
import { CompileError, Match, type ExportDoc } from '../src/index.ts';
import {
  build, CLASSES, classRegistry, creation, created, exported, hero, levelUp, links, load, playing, random, registry, type Pick,
} from './dnd-build.ts';
import { read } from './helpers.ts';

const value = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
const abilities = (match: Match) => hero(match).ability;
/** The level-ups of a character made at `level`, each one in the class named. */
const classes = (...names: string[]): Pick[] => names.map((cls) => ['takeClass', { cls }]);
/** Where the Standard Array goes, 15 first. */
const scores = (...to: string[]): Pick[] => to.map((ability) => ['assignScore', { to: ability }]);
/** An Ability Score Improvement, one raise at a time. */
const asi = (...up: string[]): Pick[] => [['pickFeat', { feat: 'abilityScoreImprovement' }], ...up.map((of): Pick => ['raiseScore', { of }])];
/** Every test class's primary ability at 13 or more: Str 15, Dex 14, Wis 13, Cha 12 and 2, Con 10, Int 8. */
const able: Pick[] = [...scores('str', 'dex', 'wis', 'cha', 'con', 'int'), ['chooseBackground', { background: 'acolyte' }]];
/** A build of `level` played to the first decision that offers `intent`. */
function until(intent: string, fields: Record<string, unknown> = {}, picks: Pick[] = [], reg = registry, nth = 1): Match {
  const match = new Match(reg, load(creation(fields, reg), undefined, reg), 1);
  const left = [...picks];
  for (let decision = match.advance(); decision; decision = match.advance()) {
    if (decision.options.some((option) => option.intent === intent) && --nth === 0) return match;
    const at = left.findIndex(([name, params = {}]) => decision.options.some((o) => o.intent === name && Object.entries(params).every(([k, v]) => o.params[k] === v)));
    const [name, params = {}] = at >= 0 ? left.splice(at, 1)[0] : ['', {}];
    const index = decision.options.findIndex((o) => o.intent === name && Object.entries(params).every(([k, v]) => o.params[k] === v));
    match.submit(Math.max(index, 0));
  }
  throw new Error(`never offered ${intent}`);
}
const options = (match: Match, intent: string, name: string) => match.advance()!.options.filter((o) => o.intent === intent).map((o) => o.params[name]);

/** An export taken into a match nobody fights in, where the referee rules what happens to it, and exported again. */
function afield(doc: ExportDoc, rule: (match: Match) => void, rolls: number[] = [], reg = registry): Match {
  const match = new Match(reg, load(playing(reg), { hero: doc }, reg), 1, { rolls: [10, ...rolls] });
  match.advance();
  rule(match);
  match.advance();
  return match;
}
const ruled = (match: Match, intent: string, params: Record<string, unknown> = {}) => {
  match.adjudicate('referee', 'hero', intent, params);
  match.advance();
};
const takes = (match: Match, intent: string, params: Record<string, unknown> = {}) => {
  const decision = match.advance()!;
  const index = decision.options.findIndex((o) => o.intent === intent && Object.entries(params).every(([k, v]) => o.params[k] === v));
  if (index < 0) throw new Error(`cannot ${intent}: ${JSON.stringify(decision.options)}`);
  match.submit(index);
  match.advance();
};

const issues = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof CompileError) return error.issues.map((issue) => issue.message).join('\n');
    throw error;
  }
  return '';
};

describe('creating a character', () => {
  it('starts in the class chosen, at level 1 with 0 XP', () => {
    const match = created({}, classes('binder'));
    expect([hero(match).classOrder, value(match, 'classed["binder"]'), value(match, 'characterLevel'), hero(match).xp, hero(match).building])
      .toEqual([['binder'], true, 1, 0, false]);
  });

  it('asks for a background and a species, which set size and Speed, and two standard languages beside Common', () => {
    const match = created({}, [['chooseSpecies', { species: 'halfling' }], ['chooseBackground', { background: 'soldier' }], ['pickLanguage', { language: 'elvish' }], ['pickLanguage', { language: 'orc' }]]);
    expect([hero(match).size, hero(match).speed, abilities(match).con, hero(match).languages]).toEqual(['small', 30, 14, ['common', 'elvish', 'orc']]);
  });

  it('offers no rare language, which a feature may grant', () => {
    expect(options(until('pickLanguage'), 'pickLanguage', 'language'))
      .toEqual(['commonSign', 'draconic', 'dwarvish', 'elvish', 'giant', 'gnomish', 'goblin', 'halfling', 'orc']);
    expect(hero(created({ startLevel: 2 }, classes('adept', 'adept'))).languages).toContain('druidic');
  });

  it('puts the Standard Array where the player chooses', () => {
    const match = created({}, [...scores('cha', 'wis', 'int', 'con', 'dex', 'str'), ['chooseBackground', { background: 'soldier' }]]);
    // The Soldier raises Strength, Dexterity and Constitution by 1.
    expect(abilities(match)).toEqual({ cha: 15, wis: 14, int: 13, con: 13, dex: 11, str: 9 });
  });

  it('rolls four d6s six times and keeps the highest three of each', () => {
    const match = created({}, [['scoreBy', { by: 'random' }]], 1,
      [6, 6, 6, 1, 5, 5, 1, 5, 4, 4, 4, 4, 3, 2, 2, 1, 1, 1, 1, 1, 6, 1, 6, 1]);
    // 18, 15, 12, 7, 3 and 13, and the Acolyte's 1 more in Intelligence, Wisdom and Charisma.
    expect(abilities(match)).toEqual({ str: 18, dex: 15, con: 12, int: 8, wis: 4, cha: 14 });
  });

  it('buys scores of 8 to 15 with 27 points', () => {
    const match = until('buyScore', {}, [['scoreBy', { by: 'pointCost' }]]);
    expect(options(match, 'buyScore', 'value')).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    for (const bought of [15, 15, 15]) takes(match, 'buyScore', { value: bought });
    expect(options(match, 'buyScore', 'value')).toEqual([8]);
    build(match);
    expect(abilities(match)).toEqual({ str: 15, dex: 15, con: 15, int: 9, wis: 9, cha: 9 });
  });

  it('gives the class’s Hit Die, its maximum and the Constitution modifier in Hit Points', () => {
    // Constitution 13, so +1: the whole d10, and the whole d8.
    expect([hero(created({}, classes('adept'))).hp, value(created({}, classes('adept')), 'hitDicePool["d10"]')]).toEqual([11, 1]);
    expect([hero(created({}, classes('binder'))).hp, value(created({}, classes('binder')), 'hitDiceLeftBy["d8"]')]).toEqual([9, 1]);
  });

  it('trains it with the armor and weapons of its class', () => {
    const match = created({}, classes('adept'));
    expect([hero(match).armorTraining, hero(match).weaponTraining, hero(match).saves, hero(match).skills])
      .toEqual([['light', 'medium', 'shield'], ['simple', 'martial'], ['str', 'con'], ['athletics', 'history', 'insight', 'religion']]);
  });

  it('gives the class’s equipment, and lets its coins buy more at once', () => {
    const arms = created({}, [['adeptKit', { kit: 'arms' }], ['buyWeapon', { weapon: 'javelin' }]]);
    expect([links(arms, 'wields'), hero(arms).extra, hero(arms).stowed, links(arms, 'dons'), value(arms, 'wealth'), value(arms, 'hands')])
      .toEqual([['mace', 'javelin'], ['javelin', 'javelin'], ['javelin', 'javelin', 'javelin'], ['chain-shirt', 'round-shield'], 1750, 1]);
    const coins = created({}, [['adeptKit', { kit: 'coins' }], ['buyArmor', { armor: 'chain-shirt' }], ['buyWeapon', { weapon: 'saber' }], ['doneShopping']]);
    expect([links(coins, 'dons'), links(coins, 'wields'), value(coins, 'wealth')]).toEqual([['chain-shirt'], ['saber'], 1800]);
  });

  it('starts a higher-level one with the least XP of its level, and takes each level in turn', () => {
    const match = created({ startLevel: 5 });
    expect([hero(match).xp, value(match, 'characterLevel'), hero(match).adeptLevel]).toEqual([6500, 5, 5]);
  });
});

describe('a new level', () => {
  it('comes when XP reaches the table’s threshold', () => {
    const levels = (xp: number) => value(created({ xp }), 'characterLevel');
    expect([levels(299), levels(300), levels(900), levels(354999), levels(355000)]).toEqual([1, 2, 3, 19, 20]);
  });

  it('is taken in a class chosen each time', () => {
    const match = created({ startLevel: 3 }, [...classes('adept', 'binder', 'adept'), ...able]);
    expect([hero(match).adeptLevel, hero(match).binderLevel]).toEqual([2, 1]);
  });

  it('adds a Hit Die rolled or its fixed value, with Constitution, and at least 1', () => {
    const rolled = created({ startLevel: 3 }, [...classes('adept', 'adept', 'adept'), ['rollHitPoints'], ['fixedHitPoints']], 1, [2]);
    expect(hero(rolled).hp).toBe(11 + (2 + 1) + (6 + 1));
    // Constitution 8 is -1: a 1 rolled still adds 1.
    const frail = scores('str', 'dex', 'int', 'wis', 'cha', 'con');
    expect(hero(created({ startLevel: 2 }, [...classes('adept', 'adept'), ...frail, ['rollHitPoints']], 1, [1])).hp).toBe(9 + 1);
  });

  it('brings that class level’s features and their choices', () => {
    const match = created({ startLevel: 3 }, [['adeptStyle', { style: 'strike' }], ['adeptPath', { path: 'seer' }]]);
    expect([hero(match).adeptStyle, hero(match).adeptPath, links(match, 'always'), value(match, 'featureUses["adeptSurge"]')])
      .toEqual(['strike', 'seer', ['adept-sight'], 3]);
  });

  it('raises the numbers that use the Proficiency Bonus when that rises', () => {
    const at = (startLevel: number) => created({ startLevel });
    expect([4, 5].map((level) => [value(at(level), 'pb'), value(at(level), 'skillBonus["history"]')])).toEqual([[2, 3], [3, 4]]);
  });

  it('gives a feat where the class says, which may raise an ability to 20 and no higher', () => {
    const match = created({ startLevel: 12 }, [...asi('str', 'str'), ...asi('str', 'str'), ...asi('str', 'dex')]);
    // 15, then 2, 2 and 1, the last raise going elsewhere.
    expect(abilities(match).str).toBe(20);
    expect(value(match, 'mod["str"]')).toBe(5);
  });

  it('adds 1 Hit Point for each level when the Constitution modifier rises by 1', () => {
    const before = created({ startLevel: 3 });
    const after = created({ startLevel: 4 }, asi('con', 'con'));
    // Constitution 13 to 15: the three levels behind it gain 1 each, beside what level 4 gives.
    expect(value(after, 'hpMax') - value(before, 'hpMax')).toBe((6 + 2) + 3);
  });
});

describe('multiclassing', () => {
  it('takes a level in a new class on advancing', () => {
    const match = created({ startLevel: 2 }, [...classes('adept', 'binder'), ...able]);
    expect([hero(match).classOrder, value(match, 'characterLevel'), value(match, 'classLevels["binder"]')]).toEqual([['adept', 'binder'], 2, 1]);
  });

  it('asks 13 in the primary ability of the new class and of each it has', () => {
    // Only the test classes: the ruleset's own are offered beside them.
    const second = (picks: Pick[]) => options(until('takeClass', { startLevel: 2 }, [...classes('adept'), ...picks, ['fixedHitPoints']], registry, 2), 'takeClass', 'cls')
      .filter((cls) => CLASSES.includes(cls as string));
    // Charisma 8 is short of the Binder, and Wisdom 10 of the Sentry.
    expect(second([])).toEqual(['adept']);
    expect(second(scores('dex', 'str', 'wis', 'con', 'int', 'cha'))).toEqual(['adept', 'sentry']);
    expect(second(able)).toEqual(['adept', 'binder', 'sentry']);
    // Strength 10 is short of the Adept it has, whatever the new class asks.
    expect(second([...scores('dex', 'wis', 'con', 'int', 'str', 'cha'), ['chooseBackground', { background: 'soldier' }]])).toEqual(['adept']);
  });

  it('takes XP by total level, not by the level in a class', () => {
    const match = created({ xp: 899 }, [...classes('adept', 'binder'), ...able]);
    expect(value(match, 'characterLevel')).toBe(2);
  });

  it('gives a new class’s later-level Hit Points, the level 1 ones only at level 1', () => {
    const match = created({ startLevel: 2 }, [...classes('adept', 'binder'), ...able, ['fixedHitPoints']]);
    expect(value(match, 'hpMax')).toBe(10 + 5);
  });

  it('keeps Hit Dice of each size apart, and spends the one chosen', () => {
    const match = created({ startLevel: 3 }, [...classes('adept', 'binder', 'sentry'), ...able]);
    expect([value(match, 'hitDicePool["d10"]'), value(match, 'hitDicePool["d8"]'), value(match, 'hitDiceLeft')]).toEqual([2, 1, 3]);
    const rested = afield(exported(match), (field) => {
      ruled(field, 'hurt', { amount: 20, damageType: 'fire' });
      ruled(field, 'shortRest');
      expect(options(field, 'spendHitDie', 'die')).toEqual(['d10', 'd8']);
      takes(field, 'spendHitDie', { die: 'd8' });
      takes(field, 'keepHitDice');
    }, [5]);
    expect([value(rested, 'hitDiceLeftBy["d8"]'), value(rested, 'hitDiceLeftBy["d10"]')]).toEqual([0, 2]);
    ruled(rested, 'longRest');
    expect([value(rested, 'hitDiceLeftBy["d8"]'), value(rested, 'hitDiceLeft')]).toEqual([1, 3]);
  });

  it('takes the Proficiency Bonus of its total level', () => {
    expect(value(created({ startLevel: 5 }, [...classes('adept', 'adept', 'adept', 'binder', 'binder'), ...able]), 'pb')).toBe(3);
  });

  it('grants only some of a second class’s proficiencies', () => {
    const match = created({ startLevel: 2 }, [...classes('binder', 'adept'), ...able]);
    expect([hero(match).saves, hero(match).armorTraining, hero(match).weaponTraining, hero(match).skills.length])
      .toEqual([['wis', 'cha'], ['light'], ['simple'], 5]);
  });

  it('gives a new class’s level 1 features', () => {
    const match = created({ startLevel: 2 }, [...classes('binder', 'adept'), ...able, ['adeptStyle', { style: 'strike' }]]);
    expect([hero(match).adeptLevel, hero(match).adeptStyle, value(match, 'featureUses["adeptSurge"]')]).toEqual([1, 'strike', 2]);
  });

  it('counts one Armor Class calculation, the best', () => {
    // Dexterity 15, Wisdom 13, Constitution 14: the Adept's Guard gives 14, the Sentry's feature 13.
    const match = created({ startLevel: 2 }, [...classes('adept', 'sentry'), ...scores('dex', 'str', 'wis', 'con', 'int', 'cha'),
      ['chooseBackground', { background: 'soldier' }], ['adeptStyle', { style: 'guard' }], ['adeptKit', { kit: 'coins' }], ['doneShopping']]);
    expect(value(match, 'ac')).toBe(14);
  });

  const two = (names: string[], reg = registry) => {
    const picks = [...classes(...names), ...able];
    return value(created({ startLevel: names.length }, picks, 1, undefined, reg), 'curAttacksPerAction');
  };
  const five = (cls: string) => Array<string>(5).fill(cls);

  it('does not stack Extra Attack from two classes', () => {
    expect([two(five('adept')), two([...five('adept'), ...five('sentry')])]).toEqual([2, 2]);
  });

  it('adds no attack for a Pact feature that gives Extra Attack to one who has it', () => {
    // A Binder's blade, as Thirsting Blade: a second source of two attacks.
    const blade = classRegistry(undefined, [{
      format: 4, module: { id: 'blade', title: 'Blade' }, requires: ['core', 'combat', 'binder'],
      kinds: { creature: { derived: { ownAttacksPerAction: { sources: { blade: 'self.binderLevel >= 5 ? 2 : 0' } } } } },
    }]);
    expect([two(five('binder'), blade), two([...five('adept'), ...five('binder')], blade)]).toEqual([2, 2]);
  });

  it('adds up caster levels as each kind of class says, with Pact Magic apart', () => {
    const match = created({ startLevel: 6 }, [...classes('adept', 'adept', 'sentry', 'sentry', 'sentry', 'binder'), ...able]);
    // Two full levels and half of three rounded up: 4. One of Pact Magic.
    expect([value(match, 'casterLevel'), value(match, 'slotsTotal'), value(match, 'pactLevel'), value(match, 'pactLeft')])
      .toEqual([4, [0, 4, 3, 0, 0, 0, 0, 0, 0, 0], 1, 1]);
  });
});

describe('Expertise', () => {
  it('is chosen among skills the character is proficient in and has no Expertise in', () => {
    const match = until('pickExpertise', { startLevel: 3 });
    expect(options(match, 'pickExpertise', 'skill')).toEqual(['athletics', 'history', 'insight']);
    build(match);
    expect([hero(match).expertise, value(match, 'proficiencyHalves["athletics"]')]).toEqual([['athletics'], 4]);
  });
});

describe('a feature with uses', () => {
  it('is spent in play, and a Rest returns what it says', () => {
    const match = afield(exported(created({ startLevel: 3 })), (field) => {
      takes(field, 'adeptSurge');
      takes(field, 'endTurn');
      takes(field, 'adeptSurge');
      expect(hero(field).usesSpent).toEqual({ adeptSurge: 2 });
      ruled(field, 'shortRest');
      while (field.advance()!.options.some((o) => o.intent === 'keepHitDice')) takes(field, 'keepHitDice');
    });
    expect(hero(match).usesSpent).toEqual({ adeptSurge: 1 });
    ruled(match, 'longRest');
    expect(hero(match).usesSpent).toEqual({ adeptSurge: 0 });
  });
});

describe('a built character', () => {
  it('exports, imports, plays, and levels up again', () => {
    const first = created();
    const played = afield(exported(first), (field) => {
      ruled(field, 'awardXp', { amount: 300 });
      ruled(field, 'hurt', { amount: 4, damageType: 'fire' });
    });
    const carried = exported(played);
    expect(carried.build.steps).toHaveLength(1);
    const again = build(new Match(registry, load(levelUp(), { hero: carried }), 2), [['fixedHitPoints']]);
    // What it lost stays lost: a level adds to the maximum alone.
    expect([value(again, 'characterLevel'), value(again, 'hpMax'), hero(again).hp, hero(again).building]).toEqual([2, 18, 7, false]);
    const next = exported(again);
    expect(next.build.steps).toHaveLength(2);
    expect(issues(() => load(playing(), { hero: next }))).toBe('');
  });

  it('is refused with a choice changed by hand', () => {
    const doc = exported(created());
    expect(issues(() => load(playing(), { hero: doc }))).toBe('');
    for (const [field, forged] of [['skills', ['athletics', 'stealth']], ['adeptStyle', 'strike'], ['hpBase', 12], ['languages', ['common', 'abyssal', 'orc']]] as const) {
      const copy = structuredClone(doc);
      copy.entities[0].fields[field] = forged as never;
      expect(issues(() => load(playing(), { hero: copy })), field).toMatch(/was built with/);
    }
  });
});

describe('random seats', () => {
  it('build characters to level 20, of one class and several, that pass every check', () => {
    const taken = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      // A settlement with a check that fails throws, so reaching the end is the proof.
      const match = build(new Match(registry, load(creation({ startLevel: 20 })), seed), [], random(seed));
      expect([value(match, 'characterLevel'), match.outcome?.result]).toEqual([20, 'complete']);
      for (const name of hero(match).classOrder) taken.add(name);
      if (seed <= 2) expect(issues(() => load(playing(), { hero: exported(match) }))).toBe('');
    }
    expect([...taken].filter((cls) => CLASSES.includes(cls)).sort()).toEqual(['adept', 'binder', 'sentry']);
  });
});
