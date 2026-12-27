// The rules of `modules/fighter.yaml`, each with known rolls.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { loadContent, loadScenario, Match as Play, type ExportDoc } from '../src/index.ts';
import { build, classRegistry, created, exported, hero, links, random, type Pick } from './dnd-build.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, offering, offers, rule, signals, table, type Table, value, type Who } from './dnd-table.ts';

const act = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => {
  rollSaves(match);
  // Heroic Warrior's Heroic Inspiration asks after every D20 Test.
  if (!intent.startsWith('keep')) keep(match);
  choose(match, seat, intent, params);
  rollSaves(match);
  if (!intent.startsWith('keep')) keep(match);
};
const keep = (match: Match) => {
  // It asks after damage dice too.
  for (let kept; (kept = ['keepDice', 'keepSummed'].find((one) => offers(match).includes(one))); ) {
    choose(match, match.advance()!.seat, kept, {});
    rollSaves(match);
  }
};
const may = (match: Match, intent: string) => offers(match).includes(intent);
const me = (match: Match, ...names: string[]) => names.map((name) => fields(match, 'a')[name]);

/** `a`, a Fighter of a level, with a club beside `b`, who can take a beating. */
const fighter = (level: number, a: Partial<Who> = {}): Who =>
  ({ id: 'a', wields: ['club'], ...a, fields: { ownFighterLevel: level, classOrder: ['fighter'], hpBase: 40, ...a.fields } });
const pair = (level: number, rolls: number[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}) =>
  table([fighter(level, a), { id: 'b', ...b, fields: { hitDice: 40, ...b.fields } }], { rolls, initiative: level >= 3 ? [20, 20, 1] : [20, 1], ...more });
const swing = (match: Match, weapon = 'club') => act(match, 'attack', { weapon, target: 'b' });
const used = (match: Match, feature: string) => fields(match, 'a').usesSpent?.[feature] ?? 0;

it('is listed by the ruleset', () => {
  expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('fighter');
});

describe('Second Wind', () => {
  it('regains 1d10 plus the Fighter level as a Bonus Action', () => {
    const match = pair(3, [6], { fields: { hp: 1 } });
    act(match, 'fighterSecondWind');
    expect([me(match, 'hp', 'bonus'), used(match, 'secondWind'), may(match, 'fighterSecondWind')]).toEqual([[10, 0], 1, false]);
  });

  it('has 2 uses, 3 from level 4 and 4 from level 10', () => {
    for (const [level, uses] of [[1, 2], [4, 3], [10, 4]]) {
      expect(value(pair(level, []), 'a', "featureUses['secondWind']")).toBe(uses);
    }
  });

  it('gets one use back from a Short Rest and all from a Long Rest', () => {
    const match = pair(4, [], { fields: { usesSpent: { secondWind: 3, indomitable: 1 } } });
    rule(match, 'a', 'shortRest');
    expect([used(match, 'secondWind'), used(match, 'indomitable')]).toEqual([2, 1]);
    rule(match, 'a', 'longRest');
    expect([used(match, 'secondWind'), used(match, 'indomitable')]).toEqual([0, 0]);
  });

  it('moves up to half Speed from level 5, with no Opportunity Attack', () => {
    const match = pair(5, [6], { at: [1, 2], fields: { hp: 1 } }, { at: [2, 2], wields: ['club'] });
    act(match, 'fighterSecondWind');
    expect(may(match, 'move')).toBe(true);
    act(match, 'move', { mode: 'walk', to: { x: 0, y: 2, z: 0 } });
    act(match, 'endReadied');
    expect([signals(match, 'attack.rolled').length, fields(match, 'a').movement]).toEqual([0, 30]);
  });
});

describe('Action Surge', () => {
  it('gives one more action, which is not the Magic action', () => {
    const match = pair(2, [2, 2], {}, { at: [2, 2] });
    act(match, 'actionSurge');
    const kinds = value(match, 'a', 'extraKinds[0]') as string[];
    expect([kinds.includes('attack'), kinds.includes('magic') || kinds.includes('magicItem'), used(match, 'actionSurge')]).toEqual([true, false, 1]);
    swing(match);
    swing(match);
    expect([signals(match, 'attack.rolled').length, may(match, 'attack'), may(match, 'actionSurge')]).toEqual([2, false, false]);
  });

  it('has one use before level 17 and two from it, but only once on a turn', () => {
    expect(value(pair(16, []), 'a', "featureUses['actionSurge']")).toBe(1);
    const match = pair(17, []);
    act(match, 'actionSurge');
    expect([value(match, 'a', "featureUses['actionSurge']"), may(match, 'actionSurge')]).toEqual([2, false]);
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    expect(may(match, 'actionSurge')).toBe(true);
  });
});

describe('Extra Attack', () => {
  it('gives two attacks at level 5, three at 11 and four at 20', () => {
    for (const [level, attacks] of [[4, 1], [5, 2], [11, 3], [20, 4]]) {
      const match = pair(level, Array(12).fill(2), { at: [1, 2] }, { at: [2, 2] });
      let made = 0;
      for (; may(match, 'attack'); made++) swing(match);
      expect([level, made]).toEqual([level, attacks]);
    }
  });
});

describe('Weapon Mastery', () => {
  it('has 3 kinds, more by level, one of them changed on a Long Rest', () => {
    for (const [level, kinds] of [[1, 3], [4, 4], [10, 5], [16, 6]]) {
      const match = pair(level, []);
      expect([value(match, 'a', "masteryMax['fighter']"), value(match, 'a', "masterySwaps['fighter']")]).toEqual([kinds, 1]);
    }
  });
});

describe('the change of a mastery', () => {
  it('is offered after a Long Rest, for one kind of weapon', () => {
    const weapons = ['maul', 'pick'].map((id) => ({ id, kind: 'weapon', fields: { name: id, category: 'martial', mastery: 'topple', dice: 1, die: 8, damageType: 'bludgeoning' } }));
    const match = pair(1, [], { wields: ['maul'], fields: { masteredBy: { fighter: ['maul'] } } }, {}, {
      entities: [...weapons, ...offering(weapons).entities], links: offering(weapons).links,
    });
    rule(match, 'a', 'longRest');
    act(match, 'changeMastery', { from: 'maul', to: 'pick' });
    expect([fields(match, 'a').masteredBy.fighter, may(match, 'changeMastery')]).toEqual([['pick'], false]);
  });
});

describe('Tactical Master', () => {
  const skilled = { wields: ['maul'], fields: { masteredBy: { fighter: ['maul'] } } };
  const maul = { id: 'maul', kind: 'weapon', fields: { name: 'maul', category: 'martial', mastery: 'topple', dice: 1, die: 8, damageType: 'bludgeoning' } };

  it('uses Sap in place of the weapon’s own property for an attack', () => {
    const match = pair(9, [15, 2], skilled, {}, { entities: [maul] });
    swing(match, 'maul');
    act(match, 'tacticalMaster', { property: 'sap' });
    expect(value(match, 'b', 'effects.exists(e, e.sapped)')).toBe(true);
  });

  it('is not offered before level 9, or for a weapon it has not mastered', () => {
    for (const [level, a] of [[8, skilled], [9, {}]] as [number, Partial<Who>][]) {
      const match = pair(level, [15, 2], { wields: ['maul'], ...a }, {}, { entities: [maul] });
      swing(match, 'maul');
      expect(may(match, 'tacticalMaster')).toBe(false);
    }
  });
});

describe('Studied Attacks', () => {
  const far = { fields: { statedAc: 30 } };
  const edges = (match: Match) => signals(match, 'attack.rolled').map((s) => s.edge);

  it('gives Advantage on the next attack roll against one it missed', () => {
    const match = pair(13, [2, 2, 2, 2, 2], {}, far);
    swing(match);
    swing(match);
    swing(match);
    expect(edges(match)).toEqual([0, 1, 1]);
  });

  it('is used up by the roll that follows, and lasts to the end of the next turn', () => {
    const hit = pair(13, [1, 15, 15, 4, 2]);
    swing(hit);
    swing(hit);
    swing(hit);
    expect(edges(hit)).toEqual([0, 1, 0]);
    const late = pair(13, [2, 2], {}, far);
    swing(late);
    act(late, 'endTurn');
    act(late, 'endTurn', {}, 'b');
    expect(value(late, 'b', 'effects.exists(e, e.studied)')).toBe(true);
    act(late, 'endTurn');
    expect(value(late, 'b', 'effects.exists(e, e.studied)')).toBe(false);
  });

  it('is not had before level 13', () => {
    const match = pair(12, [2, 2, 2], {}, far);
    swing(match);
    swing(match);
    expect(edges(match)).toEqual([0, 0]);
  });
});

describe('Improved and Superior Critical', () => {
  it('makes a Critical Hit on 19 from level 3 and on 18 from level 15', () => {
    for (const [level, roll, critical] of [[2, 19, false], [3, 19, true], [3, 18, false], [15, 18, true]] as [number, number, boolean][]) {
      const match = pair(level, [roll, 2, 2, 2]);
      swing(match);
      if (may(match, 'tacticalMaster')) act(match, 'holdReaction');
      expect([level, roll, signals(match, 'attack.rolled')[0].critical]).toEqual([level, roll, critical]);
    }
  });
});

describe('Remarkable Athlete', () => {
  it('has Advantage on Initiative and on Strength (Athletics) checks', () => {
    const match = pair(3, []);
    expect([value(match, 'a', 'quickToAct'), value(pair(2, []), 'a', 'quickToAct')]).toEqual([true, false]);
    rule(match, 'a', 'callFor', { dc: 30, other: '', near: false });
    act(match, 'skillCheck', { skill: 'athletics' });
    expect(d20s(match)).toBe(5);
  });

  it('moves up to half Speed with no Opportunity Attack right after a Critical Hit', () => {
    const match = pair(3, [19, 2, 2], {}, { wields: ['club'] });
    swing(match);
    act(match, 'move', { mode: 'walk', to: { x: 0, y: 2, z: 0 } });
    act(match, 'endReadied');
    expect([signals(match, 'attack.rolled').length, fields(match, 'a').movement]).toEqual([1, 30]);
  });
});

describe('Tactical Mind', () => {
  const check = (match: Match, dc: number) => {
    rule(match, 'a', 'callFor', { dc, other: '', near: false });
    act(match, 'skillCheck', { skill: 'arcana' });
  };

  it('adds 1d10 to a failed check, spending a Second Wind where that makes it succeed', () => {
    const match = pair(2, [5, 6]);
    check(match, 10);
    act(match, 'tacticalMind');
    expect([signals(match, 'check.rolled').at(-1), used(match, 'secondWind')]).toMatchObject([{ total: 11, success: true }, 1]);
  });

  it('spends nothing where the check still fails', () => {
    const match = pair(2, [5, 2]);
    check(match, 20);
    act(match, 'tacticalMind');
    expect([signals(match, 'check.rolled').at(-1), used(match, 'secondWind')]).toMatchObject([{ total: 7, success: false }, 0]);
  });

  it('is not offered for a check that succeeds, or before level 2', () => {
    for (const [level, dc] of [[2, 5], [1, 10]]) {
      const match = pair(level, [5]);
      check(match, dc);
      expect(may(match, 'tacticalMind')).toBe(false);
    }
  });
});

describe('Indomitable', () => {
  const save = (match: Match, dc = 15) => rule(match, 'a', 'askSave', { ability: 'wis', dc });

  it('rerolls a failed save adding the Fighter level, and is used up', () => {
    const match = pair(9, [2, 6]);
    save(match);
    act(match, 'indomitable');
    expect([signals(match, 'save.rolled').at(-1), used(match, 'indomitable'), value(match, 'a', 'swaysSaves')])
      .toMatchObject([{ saved: true }, 1, false]);
  });

  it('keeps the new roll, though it fails', () => {
    const match = pair(9, [2, 2]);
    save(match, 30);
    act(match, 'indomitable');
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ saved: false });
  });

  it('has two uses from level 13 and three from 17, which only a Long Rest returns', () => {
    for (const [level, uses] of [[9, 1], [13, 2], [17, 3]]) {
      const match = pair(level, []);
      expect([value(match, 'a', "featureUses['indomitable']"), value(match, 'a', "shortRestUses['indomitable']")])
        .toEqual([uses, 0]);
    }
  });

  it('rerolls a Death Saving Throw too', () => {
    const match = table([{ id: 'b' }, fighter(9, { fields: { hp: 0 }, has: 'unconscious' })], { initiative: [20, 1], rolls: [3, 4] });
    act(match, 'endTurn', {}, 'b');
    act(match, 'indomitable');
    expect(me(match, 'successes', 'failures')).toEqual([1, 0]);
  });
});

describe('Heroic Warrior', () => {
  it('gives Heroic Inspiration at the start of a turn without it, from level 10', () => {
    expect(me(pair(10, []), 'inspiration')).toEqual([true]);
    expect(me(pair(9, []), 'inspiration')).toEqual([false]);
  });
});

describe('Survivor', () => {
  it('regains 5 plus its Constitution modifier at the start of a turn while Bloodied', () => {
    expect(me(pair(18, [], { fields: { hp: 5 } }), 'hp')).toEqual([11]);
    expect(me(pair(18, [], { fields: { hp: 30 } }), 'hp')).toEqual([30]);
    expect(me(pair(17, [], { fields: { hp: 5 } }), 'hp')).toEqual([5]);
  });

  const dying = (rolls: number[]) => {
    const match = table([{ id: 'b' }, fighter(18, { fields: { hp: 0 }, has: 'unconscious' })], { initiative: [20, 1], rolls });
    act(match, 'endTurn', {}, 'b');
    return match;
  };

  it('has Advantage on Death Saving Throws', () => {
    const match = dying([3, 12]);
    expect([d20s(match) >= 4, me(match, 'successes')]).toEqual([true, [1]]);
  });

  it('counts an 18 or 19 on one as a 20', () => {
    // The 20 gives 1 Hit Point, and Heroic Rally, at the same start of turn, 6 more.
    for (const roll of [18, 19]) expect(me(dying([roll, 2]), 'hp')).toEqual([7]);
    expect(me(dying([17, 2]), 'hp')).toEqual([0]);
  });
});

describe('a Fighter being built', () => {
  const reg = classRegistry(['fighter']);
  const content = loadContent(reg, ['characters', 'weapons', 'armor', 'gear', 'armory', 'fighter']
    .map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
  const ENTITIES = [
    { id: 'armory', from: 'armory' }, ...['dungeoneers-pack', 'quiver'].map((id) => ({ id, from: id })),
  ];
  const doc = (extra: Record<string, unknown>) => ({
    format: 4, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
    space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, entities: ENTITIES, ...extra,
  });
  const creation = (fields: Record<string, unknown>) => loadScenario(reg, doc({
    scenario: { id: 'creation' }, build: true,
    entities: [...ENTITIES, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], ...fields } }],
  }), { content });
  it('takes Strength or Dexterity as its primary ability, with a d10 Hit Die', () => {
    const match = made(1, [first]);
    expect([value(match, 'hero', "classPrimary['fighter']"), value(match, 'hero', "classHitDie['fighter']"), sheet(match).classOrder])
      .toEqual([true, 10, ['fighter']]);
  });

  const made = (level: number, picks: Pick[] = [], seed = 1) => build(new Play(reg, creation({ startLevel: level }), seed), picks);
  const first: Pick = ['takeClass', { cls: 'fighter' }];
  const sheet = (match: Match) => hero(match);

  it('has its Hit Die, saves, skills and training, and chooses the Fighting Style and masteries', () => {
    const match = made(1, [first, ['pickSkill', { skill: 'athletics' }], ['pickSkill', { skill: 'perception' }], ['fighterKit', { kit: 'greatsword' }], ['pickFeat', { feat: 'archery' }]]);
    const h = sheet(match);
    expect([h.saves, h.armorTraining, h.weaponTraining, h.fighterStyle]).toEqual(
      [['str', 'con'], ['light', 'medium', 'heavy', 'shield'], ['simple', 'martial'], 'archery']);
    expect(h.skills).toEqual(expect.arrayContaining(['athletics', 'perception']));
    expect(h.masteredBy.fighter).toHaveLength(3);
    expect(value(match, 'hero', "classHitDie['fighter']")).toBe(10);
  });

  it('gets only Martial weapons, Light and Medium armor and Shields by multiclassing in', () => {
    const both = classRegistry(['adept', 'fighter']);
    // The Standard Array, 15 first.
    const able: Pick[] = ['str', 'dex', 'wis', 'cha', 'con', 'int'].map((to) => ['assignScore', { to }]);
    const match = created({ startLevel: 2 }, [['takeClass', { cls: 'adept' }], ...able, ['takeClass', { cls: 'fighter' }]], 1, undefined, both);
    const h = sheet(match);
    expect([h.ownFighterLevel, h.saves, h.armorTraining, h.fighterStyle !== '']).toEqual([1, ['str', 'con'], ['light', 'medium', 'shield'], true]);
    expect(h.armorTraining).not.toContain('heavy');
  });

  it('starts with one of two packages of gear or with coins', () => {
    const held = (kit: string) => links(made(1, [first, ['fighterKit', { kit }]]), 'wields')
      .concat(links(made(1, [first, ['fighterKit', { kit }]]), 'holds'));
    expect(held('greatsword').join()).toContain('greatsword');
    expect(held('greatsword').join()).toContain('dungeoneers-pack');
    expect(sheet(made(1, [first, ['fighterKit', { kit: 'archer' }]])).ammo.arrow).toBe(20);
    // The background's 8 Gold Pieces are on top.
    expect(sheet(made(1, [first, ['fighterKit', { kit: 'coins' }]])).purse.gp).toBe(155 + 8);
  });

  it('may replace its Fighting Style feat at a later level', () => {
    const match = made(2, [first, ['pickFeat', { feat: 'archery' }], first, ['changeStyle', { style: 'defense' }]]);
    expect([sheet(match).ownFeats, sheet(match).fighterStyle]).toEqual([['magicInitiateCleric', 'defense'], 'defense']);
  });

  // Its background, the builder's acolyte, gives one feat more.
  it('has a feat at 4, 6, 8, 12, 14 and 16, an Epic Boon at 19 and a second Fighting Style at 7', () => {
    // The class is picked at every level: the ruleset offers others beside it.
    const feats = (level: number) => sheet(made(level, Array<Pick>(level).fill(first))).ownFeats.length;
    expect([3, 4, 6, 7, 8, 12, 14, 16, 19].map(feats)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('can be built quickly with chain mail, a greatsword and the Defense style', () => {
    const match = made(1, [['quickFighter']]);
    const h = sheet(match);
    expect([h.ownFighterLevel, h.ownFeats.includes('defense'), h.saves]).toEqual([1, true, ['str', 'con']]);
    expect(links(match, 'wields').concat(links(match, 'holds'), links(match, 'dons')).join()).toContain('chain-mail');
  });

  it('is built at random from level 1 to 20, passing every check, and exports and imports', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const match = build(new Play(reg, creation({ startLevel: 20 }), seed), [first], random(seed));
      expect([match.outcome?.result, value(match, 'hero', 'characterLevel')]).toEqual(['complete', 20]);
      const out: ExportDoc = exported(match);
      expect(() => loadScenario(reg, doc({
        scenario: { id: 'playing' }, entities: ENTITIES, slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
      }), { content, entrants: { hero: out } })).not.toThrow();
    }
  });
});
