// The D20 Test and the noncombat rules that use it, one unit of the coverage ledger at a time, with the dice given
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import { listedModules } from '../src/compile/modules.ts';
import { compile, Match, type GameEvent, type Registry } from '../src/index.ts';
import { loadKit, loadRuleset, readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { choose, loadScenario, read as readState, refusal, until } from './helpers.ts';

const NAME = 'dnd-5e-2024';
const registry = loadRuleset(NAME);

/** The ruleset with one more module, which reacts to the two signals of a D20 Test. */
function withModule(module: Record<string, unknown>): Registry {
  const base = structuredClone(readYaml(`rulesets/${NAME}/ruleset.yaml`)) as { modules: string[] };
  base.modules.push('test');
  const docs = readProject(`rulesets/${NAME}`);
  return compile({
    kit: loadKit(),
    base,
    modules: listedModules(base, {
      ...docs.modules,
      test: { format: 4, module: { id: 'test', title: 'Test' }, ruleset: { id: NAME, version: registry.version }, requires: ['core'], ...module },
    }),
  });
}

const BASE = { size: 'medium', cr: '1', statedAc: 10, hitDice: 4, speed: 30, ability: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } };

interface Who {
  id: string;
  side?: string;
  fields?: Record<string, unknown>;
}

/** A match where `a` takes its turn first: Initiative takes the first dice, one per creature, and `rolls` the rest. */
function table(who: Who[], rolls: number[], reg: Registry = registry): Match {
  const scenario = loadScenario(reg, {
    format: 4, scenario: { id: 'checks' }, ruleset: { id: reg.id, version: reg.version },
    seats: { ...Object.fromEntries(who.map((one) => [one.id, {}])), referee: { referee: true } },
    space: { width: 12, height: 5, levels: 1 },
    entities: who.map((one, i) => ({
      id: one.id, kind: 'creature',
      fields: { name: one.id, seat: one.id, side: one.side ?? one.id, ...BASE, pos: [1 + i * 2, 2, 0], ...one.fields },
    })),
    end: [{ when: 'false', outcome: { result: "'win'" } }],
    limits: { maxDecisions: 100 },
  } as never);
  const initiative = who.map((_, i) => (i === 0 ? 20 : 1));
  const match = new Match(reg, scenario, 1, { rolls: [...initiative, ...rolls] });
  match.advance();
  return match;
}

const two = (a: Record<string, unknown> = {}, b: Record<string, unknown> = {}, rolls: number[] = [], reg?: Registry): Match =>
  table([{ id: 'a', fields: a }, { id: 'b', fields: b }], rolls, reg);
const value = (match: Match, id: string, path: string) =>
  readState(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == '${id}').first().${path}`);
const fields = (match: Match, id: string) => match.state.entities[id].fields as Record<string, any>;
const signals = (match: Match, name: string) =>
  match.log.filter((event): event is GameEvent & { t: 'signal'; args: Record<string, unknown> } => event.t === 'signal' && event.name === name)
    .map((event) => event.args);
const last = (match: Match) => signals(match, 'check.rolled').at(-1)!;

/** The referee calls on `a`, who then chooses a noncombat rule. */
function call(match: Match, choice: string, params: Record<string, unknown> = {}, given: { dc?: number; other?: string; near?: boolean } = {}): void {
  match.adjudicate('referee', 'a', 'callFor', { dc: 10, other: '', near: true, ...given });
  choose(match, 'a', choice, params);
  match.advance();
}

/** The referee rules one noncombat rule outright, for the creature. */
function rule(match: Match, intent: string, params: Record<string, unknown>, id = 'a'): void {
  match.adjudicate('referee', id, intent, params);
  match.advance();
}

describe('a D20 Test', () => {
  it('has six abilities, each a score from 1 to 30, and an adventurer stops at 20', () => {
    const load = (ability: Record<string, number>, level = 0) => refusal(() => two({ ability: { ...BASE.ability, ...ability } }, {}, [], level
      ? withModule({ kinds: { creature: { derived: { characterLevel: { sources: { test: String(level) } } } } } }) : registry));
    expect(value(two(), 'a', 'mod')).toEqual({ str: 3, dex: 2, con: 1, int: 0, wis: 1, cha: -1 });
    expect(load({ str: 30 })).toBe('');
    expect(load({ str: 31 })).toMatch(/30 at most/);
    expect(load({ str: 20 }, 1)).toBe('');
    expect(load({ str: 21 }, 1)).toMatch(/stops at 20/);
  });

  it('succeeds when its total meets the DC, and fails below it', () => {
    for (const [die, success] of [[7, true], [6, false]] as const) {
      const match = two({}, {}, [die]);
      call(match, 'abilityCheck', { ability: 'str' });
      expect(last(match)).toMatchObject({ total: die + 3, dc: 10, success });
    }
  });

  it('adds the named ability, and the Proficiency Bonus of a relevant skill, once', () => {
    const match = two({ skills: ['athletics'] }, {}, [5, 5, 5]);
    call(match, 'skillCheck', { skill: 'athletics', ability: 'str' });
    expect(last(match).total).toBe(5 + 3 + 2);
    call(match, 'skillCheck', { skill: 'history', ability: 'int' });
    expect(last(match).total).toBe(5);
    // The GM may pair a skill with another ability.
    rule(match, 'skillCheck', { skill: 'athletics', ability: 'con' });
    expect(last(match).total).toBe(5 + 1 + 2);
  });

  it('lists eighteen skills, each with its usual ability', () => {
    const match = two();
    expect(Object.keys(value(match, 'a', 'skillBonus') as object)).toHaveLength(18);
    expect(value(match, 'a', 'skillBonus')).toMatchObject({ athletics: 3, stealth: 2, arcana: 0, perception: 1, persuasion: -1 });
  });

  it('doubles the Proficiency Bonus once for Expertise', () => {
    const match = two({ skills: ['stealth'], expertise: ['stealth'] }, {}, [5]);
    call(match, 'skillCheck', { skill: 'stealth', ability: 'dex' });
    expect(last(match).total).toBe(5 + 2 + 4);
    expect(refusal(() => two({ expertise: ['stealth'] }))).toMatch(/proficient/);
  });

  it('counts a Proficiency Bonus from two sources once', () => {
    const twice = withModule({ kinds: { creature: { derived: { proficiencyHalves: { sources: { again: "s == 'stealth' ? 2 : 0" } } } } } });
    const match = two({ skills: ['stealth'] }, {}, [], twice);
    expect(value(match, 'a', 'skillBonus.stealth')).toBe(2 + 2);
  });

  it('gives the Proficiency Bonus by level, as by Challenge Rating', () => {
    for (const [level, bonus] of [[1, 2], [5, 3], [9, 4], [13, 5], [17, 6], [29, 9]]) {
      const match = two({}, {}, [], withModule({ kinds: { creature: { derived: { characterLevel: { sources: { test: String(level) } } } } } }));
      expect(value(match, 'a', 'pb')).toBe(bonus);
    }
  });

  it('adds the ability and save proficiency to a saving throw, against the effect\'s DC', () => {
    const match = two({ saves: ['dex'] }, {}, [5]);
    match.adjudicate('referee', 'a', 'askSave', { ability: 'dex', dc: 9 });
    choose(match, 'a', 'rollSave');
    match.advance();
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ dc: 9, saved: true });
    expect(match.log.filter((event) => event.t === 'roll').at(-1)).toMatchObject({ values: [5] });
  });

  it('lets a creature fail a saving throw without rolling', () => {
    const match = two({}, {}, []);
    const rolls = () => match.log.filter((event) => event.t === 'roll').length;
    const before = rolls();
    match.adjudicate('referee', 'a', 'askSave', { ability: 'dex', dc: 1 });
    choose(match, 'a', 'failSave');
    match.advance();
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ saved: false });
    expect(rolls()).toBe(before);
  });

  it('adds one die however many sources give Advantage', () => {
    const many = withModule({
      reactions: [
        { on: 'd20.prepare', when: 'dc > 0', do: [{ let: { advantage: true } }] },
        { on: 'd20.prepare', when: 'dc > 0', do: [{ let: { advantage: true } }] },
      ],
    });
    const match = two({}, {}, [3, 17], many);
    call(match, 'abilityCheck', { ability: 'str' });
    expect(match.log.filter((event) => event.t === 'roll').slice(-2)).toMatchObject([{ values: [3] }, { values: [17] }]);
    expect(last(match).total).toBe(20);
  });

  it('treats checks, saves and attacks alike', () => {
    const bless = withModule({ reactions: [{ on: 'd20.prepare', do: [{ let: { bonus: 'bonus + 10' } }] }] });
    const match = two({}, {}, [1, 1, 1], bless);
    call(match, 'abilityCheck', { ability: 'str' });
    expect(last(match).total).toBe(14);
    match.adjudicate('referee', 'a', 'askSave', { ability: 'str', dc: 14 });
    choose(match, 'a', 'rollSave');
    match.advance();
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ saved: true });
    match.adjudicate('referee', 'a', 'attackAt', { ac: 13 });
    match.advance();
    expect(signals(match, 'check.rolled').at(-1)).toMatchObject({ total: 13, success: true });
  });

  it('lets a reaction change a roll before the die and after it', () => {
    const reactions = withModule({
      reactions: [
        { on: 'd20.prepare', when: "test == 'check'", do: [{ let: { bonus: 'bonus + 1' } }] },
        // Replaces the die with 15 when the total would fail.
        { on: 'd20.rolled', when: "test == 'check' && total < dc", do: [{ let: { first: 15 } }] },
      ],
    });
    const match = two({}, {}, [2], reactions);
    call(match, 'abilityCheck', { ability: 'str' });
    expect(last(match)).toMatchObject({ total: 15 + 3 + 1, success: true });
  });

  it('may be made to fail before the die', () => {
    const match = two({}, {}, [], withModule({ reactions: [{ on: 'd20.prepare', when: "test == 'check'", do: [{ let: { fails: true } }] }] }));
    const rolls = match.log.filter((event) => event.t === 'roll').length;
    call(match, 'abilityCheck', { ability: 'str' });
    expect(last(match)).toMatchObject({ success: false });
    expect(match.log.filter((event) => event.t === 'roll')).toHaveLength(rolls);
  });
});

describe('Heroic Inspiration', () => {
  it('rerolls the die just rolled, and keeps the new roll', () => {
    const match = two({ inspiration: true }, {}, [2, 18]);
    // Initiative is a check too, so it is asked about first.
    choose(match, 'a', 'keepDice');
    match.advance();
    match.adjudicate('referee', 'a', 'callFor', { dc: 10, other: '', near: true });
    choose(match, 'a', 'abilityCheck', { ability: 'str' });
    choose(match, 'a', 'rerollDie', { die: 1 });
    match.advance();
    expect(last(match).total).toBe(21);
    expect(fields(match, 'a').inspiration).toBe(false);
  });

  it('rerolls one of the two dice, the roller\'s choice', () => {
    const match = two({ inspiration: true, travelling: 'slow' }, {}, [4, 8, 1]);
    choose(match, 'a', 'keepDice');
    match.advance();
    match.adjudicate('referee', 'a', 'callFor', { dc: 10, other: '', near: true });
    choose(match, 'a', 'skillCheck', { skill: 'perception', ability: 'wis' });
    match.advance();
    expect(match.request().options.filter((option) => option.intent === 'rerollDie').map((option) => option.params.die)).toEqual([1, 2]);
    choose(match, 'a', 'rerollDie', { die: 2 });
    match.advance();
    // Advantage: the 4 stays, the 8 becomes a 1.
    expect(last(match).total).toBe(4 + 1);
  });

  it('is held once, and a second goes to a player character who has none', () => {
    const who = [{ id: 'a', side: 'party' }, { id: 'b', side: 'party' }, { id: 'c', side: 'other' }];
    const match = table(who, []);
    rule(match, 'grantInspiration', {});
    expect(fields(match, 'a').inspiration).toBe(true);
    match.adjudicate('referee', 'a', 'grantInspiration', {});
    match.advance();
    expect(match.request().options.filter((option) => option.intent === 'passInspiration').map((option) => option.params.to)).toEqual(['b']);
    choose(match, 'a', 'passInspiration', { to: 'b' });
    match.advance();
    expect(who.map((one) => fields(match, one.id).inspiration)).toEqual([true, true, false]);
  });
});

describe('passive scores', () => {
  it('are 10 and the check bonus, and 5 more or less with Advantage or Disadvantage', () => {
    const match = two({ skills: ['perception'] });
    expect(value(match, 'a', "passive['perception']")).toBe(13);
    expect(value(two({ travelling: 'slow' }), 'a', "passive['perception']")).toBe(16);
    expect(value(two({ travelling: 'fast' }), 'a', "passive['perception']")).toBe(6);
  });

  it('stand in for a roll', () => {
    const match = two();
    call(match, 'passiveCheck', { skill: 'perception' }, { dc: 11 });
    expect(last(match)).toMatchObject({ total: 11, success: true });
    rule(match, 'passiveCheck', { skill: 'perception' });
    expect(last(match)).toMatchObject({ total: 11, success: true });
  });
});

describe('a contest', () => {
  it('sets the first total as the other\'s DC, which the other meets to win', () => {
    for (const [mine, theirs, success] of [[10, 9, true], [10, 14, false]] as const) {
      // Stealth +2 against Perception +1.
      const match = two({}, {}, [mine, theirs]);
      call(match, 'contest', { skill: 'stealth', against: 'perception' }, { other: 'b' });
      expect(last(match)).toMatchObject({ total: mine + 2, dc: theirs + 1, success });
    }
  });

  it('is ruled by the referee', () => {
    const match = two({}, {}, [10, 1]);
    match.adjudicate('referee', 'a', 'callFor', { dc: 0, other: 'b', near: true });
    match.advance();
    rule(match, 'contest', { skill: 'athletics', against: 'athletics' });
    expect(last(match)).toMatchObject({ success: true });
  });
});

describe('Help', () => {
  const party = (rolls: number[]) => table([{ id: 'a', side: 'party', fields: { skills: ['athletics'] } }, { id: 'b', side: 'party' }], rolls);

  it('gives the ally Advantage on its next check with the skill, once', () => {
    const match = party([3, 12, 3]);
    call(match, 'help', { skill: 'athletics' }, { other: 'b' });
    rule(match, 'skillCheck', { skill: 'athletics', ability: 'str' }, 'b');
    expect(last(match).total).toBe(12 + 3);
    rule(match, 'skillCheck', { skill: 'athletics', ability: 'str' }, 'b');
    expect(last(match).total).toBe(3 + 3);
  });

  it('is offered only for a skill the helper is proficient in', () => {
    const match = party([]);
    match.adjudicate('referee', 'a', 'callFor', { dc: 10, other: 'b', near: true });
    match.advance();
    expect(match.request().options.filter((option) => option.intent === 'help').map((option) => option.params.skill)).toEqual(['athletics']);
  });

  it('lapses at the start of the helper\'s next turn', () => {
    const match = party([3, 12]);
    call(match, 'help', { skill: 'athletics' }, { other: 'b' });
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    until(match, 'a', 'endTurn');
    rule(match, 'skillCheck', { skill: 'athletics', ability: 'str' }, 'b');
    expect(last(match).total).toBe(3 + 3);
  });
});

describe('searching and studying', () => {
  it('finds a hidden object with a successful check made near it, and never from elsewhere', () => {
    for (const [near, success] of [[true, true], [false, false]] as const) {
      const match = two({}, {}, [20]);
      call(match, 'search', { skill: 'perception' }, { near });
      expect(last(match)).toMatchObject({ total: 21, success });
    }
  });

  it('searches with Wisdom and studies with Intelligence', () => {
    const match = two({ skills: ['history'] }, {}, [5, 5]);
    call(match, 'search', { skill: 'insight' });
    expect(last(match).total).toBe(6);
    call(match, 'study', { skill: 'history' });
    expect(last(match).total).toBe(7);
  });
});

describe('influence', () => {
  const press = (monster: Record<string, unknown>, rolls: number[]) => {
    const match = two({ skills: ['persuasion'] }, monster, rolls);
    call(match, 'influence', { skill: 'persuasion' }, { other: 'b' });
    return last(match);
  };

  it('has a DC of 15, or the monster\'s Intelligence if higher', () => {
    expect(press({}, [14])).toMatchObject({ total: 15, dc: 15, success: true });
    expect(press({ ability: { ...BASE.ability, int: 18 } }, [14])).toMatchObject({ dc: 18, success: false });
  });

  it('takes a monster to be Indifferent, with Advantage when Friendly and Disadvantage when Hostile', () => {
    expect(value(two(), 'b', 'attitude')).toBe('indifferent');
    expect(press({ attitude: 'friendly' }, [2, 16]).total).toBe(17);
    expect(press({ attitude: 'hostile' }, [16, 2]).total).toBe(3);
  });
});

describe('travel', () => {
  const set = (pace: string, terrain: string, road = false, a: Record<string, unknown> = {}, rolls: number[] = []) => {
    const match = two(a, {}, rolls);
    call(match, 'setOut', { pace, terrain, road });
    return match;
  };

  it('covers ground by the pace', () => {
    expect(['slow', 'normal', 'fast'].map((pace) => {
      const match = set(pace, 'grassland');
      return ['travelFeetPerMinute', 'travelMilesPerHour', 'travelMilesPerDay'].map((path) => value(match, 'a', path));
    })).toEqual([[200, 2, 18], [300, 3, 24], [400, 4, 30]]);
  });

  it('goes no faster than the terrain allows, and a good road raises that by one step', () => {
    expect(fields(set('fast', 'forest'), 'a').travelling).toBe('normal');
    expect(fields(set('fast', 'forest', true), 'a').travelling).toBe('fast');
    expect(fields(set('fast', 'mountain', true), 'a').travelling).toBe('normal');
    expect(fields(set('slow', 'forest'), 'a').travelling).toBe('slow');
  });

  const checks = (pace: string, rolls: number[]) => {
    const match = set(pace, 'grassland', false, {}, rolls);
    return (['perception', 'survival', 'stealth'] as const).map((skill) => {
      rule(match, 'skillCheck', { skill, ability: 'wis' });
      return (last(match).total as number) - 1;
    });
  };

  it('has Disadvantage on Perception, Survival and Stealth at a Fast pace', () => {
    expect(checks('fast', [10, 3, 10, 3, 10, 3])).toEqual([3, 3, 3]);
  });

  it('has Disadvantage on Stealth alone at a Normal pace', () => {
    expect(checks('normal', [3, 3, 10, 3])).toEqual([3, 3, 3]);
  });

  it('has Advantage on Perception and Survival at a Slow pace', () => {
    expect(checks('slow', [3, 10, 3, 10, 3])).toEqual([10, 10, 3]);
  });

  it.each([['forage', 'arctic', 20], ['navigate', 'forest', 15], ['lookOut', 'swamp', 20]] as const)(
    'sets the DC to %s by the terrain', (intent, terrain, dc) => {
      const match = two({}, {}, [19]);
      call(match, intent, { terrain });
      expect(last(match)).toMatchObject({ dc, success: 20 >= dc });
    });
});
