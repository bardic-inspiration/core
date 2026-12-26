// The rules of `modules/ranger.yaml` and the Hunter's Mark of `content/ranger.yaml`, each with known rolls.

import { describe, expect, it } from 'vitest';
import { loadContent, loadScenario, Match as Play, type ExportDoc, type Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { build, classRegistry, exported, hero, links, random, type Pick } from './dnd-build.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, offers, rule, signals, table, targets, value, type Table, type Who } from './dnd-table.ts';

const content = readYaml('rulesets/dnd-5e-2024/content/ranger.yaml') as { entries: Record<string, any> };
const MARK = { id: 'hunters-mark', ...content.entries['hunters-mark'] };

const act = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => {
  rollSaves(match);
  choose(match, seat, intent, params);
  rollSaves(match);
};
const may = (match: Match, intent: string) => offers(match).includes(intent);
const me = (match: Match, ...names: string[]) => names.map((name) => fields(match, 'a')[name]);
const hp = (match: Match, id = 'b') => fields(match, id).hp as number;

/** `a`, a Ranger of a level with its Hunter's Mark, a club and a bow. */
const ranger = (level: number, a: Partial<Who> = {}): Who => ({
  id: 'a', wields: ['club'], ...a,
  fields: {
    ownRangerLevel: level, classOrder: ['ranger'], hpBase: 40,
    castingAs: { ranger: 'wis' }, sourceClass: { ranger: 'ranger' }, alwaysBy: { ranger: ['hunters-mark'] },
    perDay: { 'ranger/hunters-mark': 2 }, ...a.fields,
  },
});
/** `a` beside `b`, who can take a beating, and any others. */
const hunt = (level: number, rolls: number[] = [], a: Partial<Who> = {}, b: Partial<Who> = {}, others: Who[] = [], more: Table = {}) => {
  const who = [ranger(level, a), { id: 'b', ...b, fields: { hitDice: 40, ...b.fields } }, ...others];
  return table(who, {
    rolls, initiative: who.map((_, i) => (i === 0 ? 20 : 1)), entities: [MARK], links: [{ rel: 'always', from: 'a', to: 'hunters-mark' }], ...more,
  });
};
const mark = (match: Match, target = 'b') => act(match, 'cast', { spell: 'hunters-mark', pool: 'free', target });
const swing = (match: Match, weapon = 'club', target = 'b') => act(match, 'attack', { weapon, target });
const beside = (id: string, at: [number, number], more: Partial<Who> = {}): Who => ({ id, at, side: 'b', ...more, fields: { hitDice: 40, ...more.fields } });
/** The referee's turns go by until `a` takes another. */
const round = (match: Match, ...others: string[]) => {
  act(match, 'endTurn');
  for (const id of others) act(match, 'endTurn', {}, id);
};

it('is listed by the ruleset', () => {
  expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('ranger');
});

describe('Favored Enemy', () => {
  it("casts Hunter's Mark as a Bonus Action with no slot, for 1d6 Force on each hit", () => {
    // To hit 15, the club 3, the mark 4.
    const match = hunt(1, [15, 3, 4]);
    mark(match);
    const before = hp(match);
    expect([me(match, 'bonus', 'slotsSpent'), fields(match, 'a').usesSpent['ranger/hunters-mark']]).toEqual([[0, {}], 1]);
    swing(match);
    expect(before - hp(match)).toBe(3 + 3 + 4);
  });

  it('doubles the die on a Critical Hit', () => {
    const match = hunt(1, [20, 3, 3, 4, 5]);
    mark(match);
    const before = hp(match);
    swing(match);
    expect(before - hp(match)).toBe(3 + 3 + 3 + 4 + 5);
  });

  it("adds nothing to a hit on another, or to another's hit on the quarry", () => {
    const match = hunt(1, [15, 3], {}, {}, [beside('c', [1, 3])]);
    mark(match);
    const before = hp(match, 'c');
    swing(match, 'club', 'c');
    expect(before - hp(match, 'c')).toBe(6);
  });

  it('has 2 free castings, more by level, and they return on a Long Rest', () => {
    const match = hunt(1, [], { fields: { usesSpent: { 'ranger/hunters-mark': 2 } } });
    expect(may(match, 'cast')).toBe(true);
    expect(targets(match, 'cast').length).toBeGreaterThan(0);
    rule(match, 'a', 'longRest');
    expect(fields(match, 'a').usesSpent['ranger/hunters-mark']).toBe(0);
  });
});

describe('Ranger spellcasting', () => {
  const RITE = { id: 'rite', kind: 'spell', fields: { name: 'rite', level: 1, form: 'save', range: 30, save: 'wis', material: true } };
  const FOCUS = { id: 'sprig', kind: 'item', fields: { ...content.entries['ranger-mistletoe'].fields } };

  it('uses a Druidic Focus for the Material components of its spells', () => {
    const offered = (holds: boolean) => {
      const match = hunt(1, [], { wields: [], fields: { alwaysBy: { ranger: ['hunters-mark', 'rite'] } } }, {}, [], {
        entities: [MARK, RITE, FOCUS],
        links: [{ rel: 'always', from: 'a', to: 'rite' }, ...(holds ? [{ rel: 'holds', from: 'a', to: 'sprig' }] : [])],
      });
      return may(match, 'cast');
    };
    expect([offered(true), offered(false)]).toEqual([true, false]);
  });

  it('gets every slot back on a Long Rest and none on a Short Rest', () => {
    const match = hunt(5, [], { fields: { slotsSpent: { '1': 4, '2': 2 } } });
    rule(match, 'a', 'shortRest');
    expect(fields(match, 'a').slotsSpent).toEqual({ '1': 4, '2': 2 });
    rule(match, 'a', 'longRest');
    expect(fields(match, 'a').slotsSpent).toEqual({ '1': 0, '2': 0 });
  });

  it("lasts longer on Hunter's Mark from a higher slot", () => {
    for (const [level, slot, seconds] of [[1, 1, 3600], [9, 3, 28800], [17, 5, 86400]]) {
      const match = hunt(level);
      act(match, 'cast', { spell: 'hunters-mark', pool: 'slot', slot, target: 'b' });
      expect(Object.values(match.state.entities).find((one) => one.kind === 'ongoing')!.fields.left).toBe(seconds);
    }
  });
});

describe('Hunter’s Mark at higher levels', () => {
  it('is a d10 for a Ranger of level 20', () => {
    // Advantage from Precise Hunter: two d20s.
    const match = hunt(20, [15, 2, 3, 9]);
    mark(match);
    const before = hp(match);
    swing(match);
    expect(before - hp(match)).toBe(3 + 3 + 9);
    expect(signals(match, 'attack.rolled')).toHaveLength(1);
  });

  it('gives Precise Hunter Advantage against the quarry from level 17', () => {
    for (const [level, rolls, wanted] of [[16, [1], false], [17, [1, 18, 3, 4], true]] as const) {
      const match = hunt(level, [...rolls]);
      mark(match);
      swing(match);
      expect(signals(match, 'attack.rolled')[0].hit).toBe(wanted);
    }
  });

  it('keeps Concentration through damage from level 13', () => {
    for (const [level, rolls, kept] of [[12, [1], 0], [13, [], 1]] as const) {
      const match = hunt(level, [...rolls]);
      mark(match);
      rule(match, 'a', 'hurt', { amount: 10, damageType: 'fire' });
      rollSaves(match);
      expect(Object.values(match.state.entities).filter((e) => e.kind === 'ongoing')).toHaveLength(kept);
    }
  });

  it('moves to another creature as a Bonus Action once the quarry drops', () => {
    const match = hunt(2, [15, 6, 6, 15, 3, 2], {}, { fields: { hitDice: 1, hp: 5 } }, [beside('c', [1, 3])]);
    mark(match);
    expect(may(match, 'rangerMoveMark')).toBe(false);
    swing(match);
    act(match, 'finishOff');
    round(match, 'c');
    expect(targets(match, 'rangerMoveMark')).toEqual(['c']);
    act(match, 'rangerMoveMark', { target: 'c' });
    const before = hp(match, 'c');
    swing(match, 'club', 'c');
    expect([me(match, 'bonus'), before - hp(match, 'c')]).toEqual([[0], 3 + 3 + 2]);
  });
});

describe('Hunter’s Lore', () => {
  /** What the one now deciding is told of a quarry. */
  const lore = (match: Match) => ((match.request().reports as Record<string, any[]>).rangerLore ?? []).map((one) => one.fields);
  const b = { fields: { resists: ['fire'], immune: ['poison'], vulnerable: ['cold'], conditionImmunities: ['charmed'] } };

  it('shows the quarry’s Immunities, Resistances and Vulnerabilities from level 3, and to no one else', () => {
    const match = hunt(3, [], {}, b);
    mark(match);
    rollSaves(match);
    expect(lore(match)).toEqual([{ resists: ['fire'], immune: ['poison'], vulnerable: ['cold'], unaffected: ['charmed'] }]);
    act(match, 'endTurn');
    expect(lore(match)).toEqual([]);
  });

  it('shows nothing before level 3', () => {
    const match = hunt(2, [], {}, b);
    mark(match);
    rollSaves(match);
    expect(lore(match)).toEqual([]);
  });
});

describe('Colossus Slayer', () => {
  const slayer = { fields: { rangerPrey: 'colossus' } };

  it('adds 1d8 once a turn to a weapon hit on a creature that is missing Hit Points', () => {
    // Full: to hit and 3. Hurt: to hit, 3 and 7. A second turn's first hit gets it again.
    const match = hunt(5, [15, 3, 15, 3, 7, 15, 3, 5, 15, 3], slayer);
    const took = () => {
      const before = hp(match);
      swing(match);
      return before - hp(match);
    };
    const first = [took(), took()];
    round(match, 'b');
    expect([first, took(), took()]).toEqual([[6, 13], 11, 6]);
  });

  it('gives none against a creature with all its Hit Points', () => {
    const match = hunt(3, [15, 3], slayer);
    const before = hp(match);
    swing(match);
    expect(before - hp(match)).toBe(6);
  });
});

describe('Horde Breaker', () => {
  const horde = { fields: { rangerPrey: 'horde' } };

  it('attacks a second creature within 5 feet of the first, once a turn', () => {
    const match = hunt(3, [15, 3, 15, 4], horde, {}, [beside('c', [2, 3])]);
    swing(match);
    expect(targets(match, 'rangerBreak')).toEqual(['c']);
    const before = hp(match, 'c');
    act(match, 'rangerBreak', { target: 'c' });
    expect([before - hp(match, 'c'), may(match, 'rangerBreak')]).toEqual([7, false]);
  });

  it('is offered after a miss too', () => {
    const match = hunt(3, [1], horde, {}, [beside('c', [2, 3])]);
    swing(match);
    expect(may(match, 'rangerBreak')).toBe(true);
  });

  it('reaches no creature far from the first, out of range or attacked already this turn', () => {
    const far = hunt(3, [15, 3], horde, {}, [beside('c', [6, 2])]);
    swing(far);
    expect(may(far, 'rangerBreak')).toBe(false);
    const attacked = hunt(5, [15, 3, 15, 3], horde, {}, [beside('c', [2, 3])]);
    swing(attacked, 'club', 'c');
    expect(may(attacked, 'rangerBreak')).toBe(true);
    act(attacked, 'holdReaction');
    swing(attacked, 'club', 'b');
    expect(may(attacked, 'rangerBreak')).toBe(false);
  });
});

describe("Hunter's Prey and Defensive Tactics on a rest", () => {
  it('may be changed for the other option', () => {
    for (const rest of ['shortRest', 'longRest']) {
      const match = hunt(7, [], { fields: { rangerPrey: 'colossus', rangerTactic: 'escape' } });
      rule(match, 'a', rest);
      act(match, 'rangerChangePrey');
      act(match, 'rangerChangeTactic');
      expect(me(match, 'rangerPrey', 'rangerTactic')).toEqual(['horde', 'defense']);
    }
  });

  it('may be kept', () => {
    const match = hunt(3, [], { fields: { rangerPrey: 'horde' } });
    rule(match, 'a', 'shortRest');
    act(match, 'rangerKeepHunt');
    expect(me(match, 'rangerPrey')).toEqual(['horde']);
  });
});

describe('Defensive Tactics', () => {
  it('Escape the Horde gives Opportunity Attacks Disadvantage', () => {
    for (const [tactic, rolls, wanted] of [['escape', [18, 2], 0], ['none', [18, 3], 1]] as const) {
      const match = hunt(7, [...rolls], { at: [1, 2], fields: { rangerTactic: tactic } }, { at: [2, 2], wields: ['club'] });
      act(match, 'move', { mode: 'walk', to: { x: 0, y: 2, z: 0 } });
      act(match, 'opportunityAttack', {}, 'b');
      expect(signals(match, 'attack.rolled')[0].hit ? 1 : 0).toBe(wanted);
    }
  });

  it('Multiattack Defense gives one that has hit Disadvantage on its other attacks that turn', () => {
    for (const [tactic, rolls, hits] of [['defense', [15, 3, 18, 2], [true, false]], ['none', [15, 3, 18, 3], [true, true]]] as const) {
      const match = hunt(7, [...rolls], { fields: { rangerTactic: tactic } }, { wields: ['club'], fields: { ownRangerLevel: 5, classOrder: ['ranger'], hpBase: 40 } });
      act(match, 'endTurn');
      act(match, 'attack', { weapon: 'club', target: 'a' }, 'b');
      act(match, 'attack', { weapon: 'club', target: 'a' }, 'b');
      expect(signals(match, 'attack.rolled').map((one) => one.hit)).toEqual(hits);
    }
  });
});

describe('Superior Hunter’s Prey', () => {
  it("deals the mark's extra damage to a second creature within 30 feet, once a turn", () => {
    // To hit, the club, the mark's own die on the first, then the spill; then a second hit with no spill.
    const match = hunt(11, [15, 3, 5, 4, 15, 3, 2], {}, {}, [beside('c', [3, 2])]);
    mark(match);
    swing(match);
    expect(targets(match, 'rangerSpill')).toEqual(['c']);
    const before = hp(match, 'c');
    act(match, 'rangerSpill', { target: 'c' });
    swing(match);
    expect([before - hp(match, 'c'), may(match, 'rangerSpill')]).toEqual([4, false]);
  });
});

describe('Superior Hunter’s Prey at range', () => {
  it('reaches no creature past 30 feet of the first', () => {
    const match = hunt(11, [15, 3, 4], {}, {}, [beside('c', [9, 2])]);
    mark(match);
    swing(match);
    expect(may(match, 'rangerSpill')).toBe(false);
  });
});

describe('Superior Hunter’s Defense', () => {
  it('halves the damage and more of its type until the turn ends, as a Reaction', () => {
    const match = hunt(15);
    rule(match, 'a', 'hurt', { amount: 10, damageType: 'fire' });
    act(match, 'rangerWard');
    const after = hp(match, 'a');
    rule(match, 'a', 'hurt', { amount: 10, damageType: 'fire' });
    expect([60 - 0, me(match, 'reaction'), after - hp(match, 'a')].slice(1)).toEqual([[0], 5]);
    round(match, 'b');
    const later = hp(match, 'a');
    rule(match, 'a', 'hurt', { amount: 10, damageType: 'fire' });
    expect(may(match, 'rangerWard')).toBe(true);
    act(match, 'holdReaction');
    expect(later - hp(match, 'a')).toBe(10);
  });
});

describe('Extra Attack', () => {
  it('gives two attacks from level 5', () => {
    for (const [level, attacks] of [[4, 1], [5, 2]]) {
      const match = hunt(level, Array(8).fill(2));
      let made = 0;
      for (; may(match, 'attack'); made++) swing(match);
      expect(made).toBe(attacks);
    }
  });
});

describe('Weapon Mastery', () => {
  it('has 2 kinds, any of them changed on a Long Rest', () => {
    const match = hunt(1);
    expect([value(match, 'a', "masteryMax['ranger']"), value(match, 'a', "masterySwaps['ranger']")]).toEqual([2, 99]);
  });
});

describe('Roving', () => {
  it('adds 10 feet of Speed out of Heavy armor, and Climb and Swim Speeds equal to it, from level 6', () => {
    const speeds = (level: number) => {
      const match = hunt(level);
      return [value(match, 'a', 'speeds[0]'), value(match, 'a', 'speeds[2]'), value(match, 'a', 'speeds[3]'), value(match, 'a', 'curClimb'), value(match, 'a', 'curSwim')];
    };
    expect([speeds(5), speeds(6)]).toEqual([[30, 30, 30, 0, 0], [40, 40, 40, 30, 30]]);
  });
});

describe('Roving in Heavy armor', () => {
  it('adds no Speed', () => {
    const match = hunt(6, [], {}, {}, [], {
      entities: [MARK, { id: 'plate', kind: 'armor', fields: { name: 'Plate', category: 'heavy', ac: 18 } }],
      links: [{ rel: 'always', from: 'a', to: 'hunters-mark' }, { rel: 'dons', from: 'a', to: 'plate' }],
    });
    expect(value(match, 'a', 'speeds[0]')).toBe(30);
  });
});

describe('Tireless', () => {
  it('gives 1 Temporary Hit Point at least', () => {
    const match = hunt(10, [1], { fields: { ability: { str: 16, dex: 14, con: 12, int: 10, wis: 6, cha: 8 } } });
    act(match, 'rangerTireless');
    expect(me(match, 'tempHp')).toEqual([1]);
  });

  it('gives 1d8 plus the Wisdom modifier in Temporary Hit Points as a Magic action', () => {
    const match = hunt(10, [6]);
    act(match, 'rangerTireless');
    expect([me(match, 'tempHp', 'action'), may(match, 'rangerTireless')]).toEqual([[7, 0], false]);
  });

  it('has uses equal to the Wisdom modifier, once at least, all back on a Long Rest', () => {
    for (const [wis, uses] of [[8, 1], [13, 1], [16, 3]]) {
      const match = hunt(10, [], { fields: { ability: { str: 16, dex: 14, con: 12, int: 10, wis, cha: 8 } } });
      expect(value(match, 'a', "featureUses['tireless']")).toBe(uses);
    }
    const match = hunt(10, [], { fields: { usesSpent: { tireless: 1 } } });
    rule(match, 'a', 'shortRest');
    expect(fields(match, 'a').usesSpent.tireless).toBe(1);
    rule(match, 'a', 'longRest');
    expect(fields(match, 'a').usesSpent.tireless).toBe(0);
  });

  it('takes a level of Exhaustion off after a Short Rest', () => {
    for (const [level, left] of [[9, 2], [10, 1]]) {
      const match = hunt(level, [], { fields: { exhaustion: 2 } });
      rule(match, 'a', 'shortRest');
      expect(fields(match, 'a').exhaustion).toBe(left);
    }
  });
});

describe('Nature’s Veil', () => {
  it('makes the Ranger Invisible as a Bonus Action until the end of its next turn', () => {
    const match = hunt(14);
    act(match, 'rangerVeil');
    const unseen = () => value(match, 'a', 'invisible');
    expect([me(match, 'bonus'), unseen()]).toEqual([[0], true]);
    round(match, 'b');
    expect(unseen()).toBe(true);
    act(match, 'endTurn');
    expect(unseen()).toBe(false);
  });

  it('has uses equal to the Wisdom modifier, once at least, all back on a Long Rest', () => {
    const match = hunt(14, [], { fields: { ability: { str: 16, dex: 14, con: 12, int: 10, wis: 16, cha: 8 }, usesSpent: { naturesVeil: 3 } } });
    expect([value(match, 'a', "featureUses['naturesVeil']"), may(match, 'rangerVeil')]).toEqual([3, false]);
    rule(match, 'a', 'longRest');
    expect(fields(match, 'a').usesSpent.naturesVeil).toBe(0);
  });
});

describe('Feral Senses', () => {
  it('gives Blindsight out to 30 feet from level 18', () => {
    expect([value(hunt(17), 'a', 'curBlindsight'), value(hunt(18), 'a', 'curBlindsight')]).toEqual([0, 30]);
  });
});

describe('a Ranger being built', () => {
  const reg = classRegistry(['ranger']);
  const version = { ruleset: { id: reg.id, version: reg.version } };
  const druid = ['druid-a', 'druid-b', 'druid-c'];
  const spells = [1, 2, 3, 4, 5].flatMap((level) => [1, 2, 3, 4].map((n) => `ranger-${level}-${n}`));
  /** Spells for a Ranger to prepare and Druid cantrips to learn, whatever the ruleset's own content holds. */
  const stock = {
    format: 4, content: { id: 'ranger-test', version: reg.version }, ...version, extensions: [],
    entries: {
      ...Object.fromEntries(spells.map((id) => [id, { kind: 'spell', fields: { classes: ['ranger'], name: id, level: Number(id.split('-')[1]), form: 'heal', reach: 'touch', die: 4, dice: 1 } }])),
      ...Object.fromEntries(druid.map((id) => [id, { kind: 'spell', fields: { classes: ['druid'], name: id, level: 0, form: 'attack', range: 60, die: 8, dice: 1 } }])),
      'test-spells': { kind: 'catalogue', fields: { name: 'Test spells' }, links: [...spells, ...druid].map((to) => ({ rel: 'offersSpells', to })) },
    },
  };
  const content = loadContent(reg, [
    ...['characters', 'weapons', 'armor', 'gear', 'armory', 'ranger'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)), stock,
  ]);
  const ENTITIES = ['armory', 'ranger-supplies', 'test-spells', 'quiver'].map((id) => ({ id, from: id }));
  const doc = (extra: Record<string, unknown>) => ({
    format: 4, ...version, seats: { player: {}, referee: { referee: true } },
    space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 3000 }, entities: ENTITIES, ...extra,
  });
  const creation = (fields: Record<string, unknown>) => loadScenario(reg, doc({
    scenario: { id: 'creation' }, build: true,
    entities: [...ENTITIES, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], ...fields } }],
  }), { content });
  const made = (level: number, picks: Pick[] = [], seed = 1) => build(new Play(reg, creation({ startLevel: level }), seed), picks);
  const first: Pick = ['takeClass', { cls: 'ranger' }];
  /** The Ranger picked at every level: the ruleset offers other classes beside it. */
  const levels = (level: number, picks: Pick[] = []) => made(level, [...Array<Pick>(level).fill(first), ...picks]);
  const known = (match: Match, rel = 'knows') => links(match, rel).map((id) => id.split('/').pop()!);
  const playing = (out: ExportDoc) => loadScenario(reg, doc({
    scenario: { id: 'playing' }, slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
  }), { content, entrants: { hero: out } });

  it('has its Hit Die, saves, skills, training and two masteries at level 1', () => {
    const match = made(1, [first, ['pickSkill', { skill: 'stealth' }], ['pickSkill', { skill: 'survival' }], ['pickSkill', { skill: 'nature' }], ['rangerKit', { kit: 'hunting' }]]);
    const h = hero(match);
    expect([h.saves, h.armorTraining, h.weaponTraining]).toEqual([['str', 'dex'], ['light', 'medium', 'shield'], ['simple', 'martial']]);
    expect(h.skills).toEqual(expect.arrayContaining(['stealth', 'survival', 'nature']));
    expect(h.masteredBy.ranger).toHaveLength(2);
    expect([value(match, 'hero', "classHitDie['ranger']"), value(match, 'hero', "classPrimary['ranger']")]).toEqual([10, expect.any(Boolean)]);
    expect(h.ammo.arrow).toBe(20);
    expect([...links(match, 'wields'), ...links(match, 'holds'), ...links(match, 'dons')].join()).toMatch(/scimitar.*|longbow/);
    expect(links(match, 'holds').join()).toContain('ranger-mistletoe');
  });

  it('may take 150 Gold Pieces in place of the gear', () => {
    const match = made(1, [first, ['rangerKit', { kit: 'coins' }]]);
    expect(hero(match).purse.gp).toBe(150 + 8);
  });

  it('takes Dexterity and Wisdom of 13 both as its primary abilities', () => {
    const scores: Pick[] = ['dex', 'wis', 'str', 'con', 'int', 'cha'].map((to) => ['assignScore', { to }]);
    expect(value(made(1, [first, ...scores]), 'hero', "classPrimary['ranger']")).toBe(true);
  });

  it('casts with Wisdom, prepares from its own list and always has Hunter\'s Mark', () => {
    const match = made(1, [first]);
    const h = hero(match);
    expect([h.castingAs.ranger, h.sourceClass.ranger]).toEqual(['wis', 'ranger']);
    expect(known(match, 'always')).toContain('hunters-mark');
    expect(known(match).filter((id) => id.startsWith('ranger-1-'))).toHaveLength(2);
  });

  it('prepares as many spells as its table says, of the levels it has slots for', () => {
    for (const [level, count, top] of [[1, 2, 1], [5, 6, 2], [9, 9, 3], [17, 14, 5]]) {
      const match = levels(level);
      expect([level, value(match, 'hero', "prepareMax['ranger']"), value(match, 'hero', "prepareLevel['ranger']")]).toEqual([level, count, top]);
    }
    const match = levels(9);
    expect(known(match).filter((id) => id.startsWith('ranger-'))).toHaveLength(9);
    expect(known(match).some((id) => id.startsWith('ranger-4-'))).toBe(false);
  });

  it('counts half its level, rounded up, toward its slots', () => {
    expect(value(levels(5), 'hero', 'halfCasterLevel')).toBe(5);
    expect(value(levels(5), 'hero', 'casterLevel')).toBe(3);
  });

  it('may replace one prepared spell after a Long Rest', () => {
    const match = new Play(reg, playing(exported(levels(3))), 1);
    match.advance();
    expect(value(match, 'hero', "longSwaps['ranger']")).toBe(1);
    rule(match, 'hero', 'longRest');
    expect(offers(match)).toEqual(expect.arrayContaining(['unprepareSpell']));
  });

  it('may change a kind of weapon it has mastered after a Long Rest', () => {
    const match = new Play(reg, playing(exported(made(1, [['quickRanger']]))), 1);
    match.advance();
    rule(match, 'hero', 'longRest');
    // It is asked about its spells first.
    while (!may(match, 'changeMastery')) {
      const done = match.request().options.findIndex((option) => ['holdPrepared'].includes(option.intent));
      expect(done, match.request().options.map((option) => option.intent).join()).toBeGreaterThanOrEqual(0);
      match.submit(done);
      match.advance();
    }
  });

  it('gains Expertise, two languages and a Fighting Style at level 2', () => {
    const one = hero(levels(1));
    const match = levels(2, [['pickLanguage', { language: 'primordial' }]]);
    const two = hero(match);
    expect([two.expertise.length - one.expertise.length, two.languages.length - one.languages.length]).toEqual([1, 2]);
    expect(two.languages).toContain('primordial');
    expect(two.styleFeature).toBe(true);
  });

  it('may take Druidic Warrior, two Druid cantrips cast with Wisdom, and change one at each later level', () => {
    const picks: Pick[] = [['rangerDruidicWarrior'], ['pickSpell', { spell: 'druid-a' }], ['pickSpell', { spell: 'druid-b' }]];
    const two = levels(2, picks);
    expect([hero(two).rangerDruidic, known(two, 'always').filter((id) => id.startsWith('druid')).sort()]).toEqual([true, ['druid-a', 'druid-b']]);
    expect(hero(two).ownFeats).toEqual(hero(levels(1)).ownFeats);
    const three = levels(3, [...picks, ['forgetSpell', { spell: 'druid-a' }], ['pickSpell', { spell: 'druid-c' }]]);
    expect(known(three, 'always').filter((id) => id.startsWith('druid')).sort()).toEqual(['druid-b', 'druid-c']);
  });

  it('has Favored Enemy castings by level', () => {
    for (const [level, uses] of [[1, 2], [5, 3], [9, 4], [13, 5], [17, 6]]) {
      expect(hero(levels(level)).perDay['ranger/hunters-mark']).toBe(uses);
    }
  });

  it("chooses a Hunter's Prey at 3 and Defensive Tactics at 7", () => {
    const match = levels(7, [['rangerHorde'], ['rangerDefense']]);
    expect([hero(match).rangerPrey, hero(match).rangerTactic]).toEqual(['horde', 'defense']);
    expect([hero(levels(2)).rangerPrey, hero(levels(6)).rangerTactic]).toEqual(['none', 'none']);
  });

  it('has Extra Attack and Expertise in two more skills at 9', () => {
    expect(value(levels(5), 'hero', 'ownAttacksPerAction')).toBe(2);
    expect(hero(levels(9)).expertise.length - hero(levels(8)).expertise.length).toBe(2);
  });

  // Its background, the builder's acolyte, gives one feat more.
  it('has a feat at 4, 8, 12 and 16 and an Epic Boon at 19', () => {
    const feats = (level: number) => hero(levels(level)).ownFeats.length;
    const base = feats(2);
    expect([4, 8, 12, 16, 19].map((level) => feats(level) - base)).toEqual([1, 2, 3, 4, 5]);
  });

  it('gets only one skill, Martial weapons, Light and Medium armor and Shields by multiclassing in', () => {
    const scores: Pick[] = ['dex', 'wis', 'str', 'con', 'int', 'cha'].map((to) => ['assignScore', { to }]);
    const both = classRegistry(['adept', 'ranger']);
    const reg2 = both;
    const match = build(new Play(reg2, loadScenario(reg2, {
      ...doc({ scenario: { id: 'creation' }, build: true }), ruleset: { id: reg2.id, version: reg2.version },
      entities: [{ id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 2 } }],
    }, { content: loadContent(reg2, ['characters', 'weapons', 'armor', 'gear', 'armory', 'ranger'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`))) }), 1),
    [['takeClass', { cls: 'adept' }], ...scores, ['takeClass', { cls: 'ranger' }]]);
    const h = hero(match);
    expect([h.ownRangerLevel, h.saves.includes('dex'), h.armorTraining.includes('medium'), h.weaponTraining.includes('martial')]).toEqual([1, false, true, true]);
  });

  it('can be built quickly with a longbow, two blades and the mastery of two', () => {
    const match = made(1, [['quickRanger']]);
    const h = hero(match);
    expect([h.ownRangerLevel, h.saves]).toEqual([1, ['str', 'dex']]);
    expect([...h.masteredBy.ranger].sort()).toEqual(['longbow', 'shortsword']);
    expect(h.ammo.arrow).toBe(20);
  });

  it('is built at random from level 1 to 20, passing every check, and exports and imports', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const match = build(new Play(reg, creation({ startLevel: 20 }), seed), Array<Pick>(20).fill(first), random(seed));
      expect([match.outcome?.result, value(match, 'hero', 'characterLevel')]).toEqual(['complete', 20]);
      expect(() => playing(exported(match))).not.toThrow();
    }
  });
});
