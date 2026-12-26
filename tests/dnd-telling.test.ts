// What a 5e creature is told of what happens to it and of what it does, as its player would be at a table, and that none
// of it gives away an enemy's numbers (docs/rulesets/dnd-5e-2024.md "What a creature is told").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { d20s, inflict, rule, table, value, type Table, type Who } from './dnd-table.ts';

const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const cell = (x: number, y = 2, z = 0) => ({ x, y, z });
/** What is asked now, and of whom, with nothing answered on the way. */
const asked = (match: Match) => { match.advance(); return match.request(); };
const reports = (match: Match, report: string): any[] => (asked(match).reports as Record<string, any[]>)[report] ?? [];
const only = (match: Match, report: string): any => reports(match, report)[0]?.fields;
/** What another than the one deciding holds. */
const holds = (match: Match, id: string, report: string): any[] => (match.experience(id).reports as Record<string, any[]>)[report] ?? [];
/** One choice, whatever it then asks. */
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  match.advance();
};
const settle = (match: Match) => { rollSaves(match); match.advance(); };
/** Whose decision it is. */
const agent = (match: Match) => match.advance()?.agent;
const intents = (match: Match) => [...new Set(asked(match).options.map((o) => o.intent))];
/** `a` casts an area at a cell and takes in each it is asked about, until somebody is asked something else. */
const sweep = (match: Match, at: { x: number; y: number; z: number }): ReturnType<typeof captureDecision>[] => {
  match.adjudicate('referee', 'a', 'castAt', { spell: 'gust', via: '', slot: 1, pool: 'slot', mark: 'a', at });
  const views = [];
  while (intents(match)[0] === 'include') { views.push(captureDecision(match)); choose(match, 'a', 'include', { take: true }); }
  return views;
};
const spell = (id: string, more: Record<string, unknown>) => ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'wis', ...more } });

const SPELLS = [
  spell('scare', { applies: 'frightened', lasts: 60 }),
  spell('sting', { save: 'con', dice: 1, die: 6, damageType: 'poison' }),
  spell('burn', { form: 'attack', dice: 1, die: 6, damageType: 'fire' }),
  spell('people', { applies: 'charmed', lasts: 60, types: ['humanoid'] }),
  spell('cheer', { form: 'temporary', flat: 7 }),
  spell('gust', { form: 'area', shape: 'cube', size: 30, chooses: true, save: 'str', dice: 1, die: 6, damageType: 'cold' }),
];
/** `a` acts first and knows every spell here; `b` stands beside it. */
const duel = (b: Partial<Who> = {}, a: Partial<Who> = {}, more: Table = {}) => table([
  { id: 'a', side: 'red', at: [5, 2], wields: ['club'], knows: SPELLS.map((s) => s.id), ...a, fields: { castsAs: 9, ...a.fields } },
  { id: 'b', side: 'blue', at: [6, 2], wields: ['club'], ...b },
], { entities: SPELLS, ...more });
const cloak = (dc = 30) => ({
  entities: [...SPELLS, { id: 'cloak', kind: 'effect', fields: { condition: 'invisible', source: 'b', hiding: true, dc } }],
  links: [{ rel: 'affects', from: 'cloak', to: 'b' }],
});

describe('a saving throw a creature is asked about', () => {
  it('is told with its ability, what it is against and who forces it', () => {
    const match = duel();
    act(match, 'a', 'cast', { spell: 'scare', target: 'b' });
    expect([agent(match), intents(match)]).toEqual(['b', ['rollSave', 'failSave']]);
    expect(only(match, 'saving')).toEqual({ ability: 'wis', against: ['frightened'], magic: true, spell: 'scare', by: 'a' });
    act(match, 'b', 'rollSave');
    expect(holds(match, 'b', 'saving')).toEqual([]);
  });

  it('names no one its creature does not know of', () => {
    const match = duel({ at: [15, 2] }, { at: [1, 2] }, { space: { width: 16, height: 5, levels: 4 } });
    match.author('referee', [{ ground: { at: [1, 2, 0], layer: 'obscure', value: 'heavy' } }] as never);
    inflict(match, 'b', 'deafened');
    sweep(match, cell(14));
    expect(agent(match)).toBe('b');
    expect(only(match, 'saving')).toMatchObject({ ability: 'str', spell: 'gust', by: '' });
  });

  it('never tells the DC, nor anything else that depends on it', () => {
    const of = (cha: number) => {
      const match = duel({}, { fields: { castsAs: 9, castingAbility: 'cha', ability: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha } } });
      act(match, 'a', 'cast', { spell: 'scare', target: 'b' });
      return match;
    };
    const [low, high] = [of(8), of(20)];
    expect(value(low, 'a', 'spellDc')).not.toBe(value(high, 'a', 'spellDc'));
    expect(firstDifference([captureDecision(low)], [captureDecision(high)])).toBeNull();
  });

  it('against what a spell left names the spell and whose it was', () => {
    const match = duel({}, {}, { entities: [...SPELLS, spell('grip', { applies: 'restrained', lasts: 60, ends: 'saveAtTurnEnd', save: 'str' })], links: [{ rel: 'knows', from: 'a', to: 'grip' }], rolls: [1] });
    act(match, 'a', 'cast', { spell: 'grip', target: 'b' });
    act(match, 'b', 'rollSave');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(only(match, 'saving')).toEqual({ ability: 'str', against: ['restrained'], magic: true, spell: 'grip', by: 'a' });
  });

  it('to keep up a spell names that spell, and finds the creature knowing what it has left', () => {
    const match = duel({ knows: ['hold'], fields: { castsAs: 9 } }, {}, { initiative: [1, 20], rolls: [1, 20, 6] });
    act(match, 'b', 'cast', { spell: 'hold', target: 'a' });
    settle(match);
    rule(match, 'b', 'hurt', { amount: 5, damageType: 'slashing' });
    expect(only(match, 'saving')).toEqual({ ability: 'con', against: [], magic: false, spell: 'hold', by: '' });
    expect(only(match, 'me').hp).toBe(17);
  });
});

describe('how it came out', () => {
  it('is told to an attacker: hit or miss, and a Critical Hit', () => {
    for (const [roll, hit, critical] of [[19, true, false], [2, false, false], [20, true, true]] as const) {
      const match = duel({}, {}, { rolls: [roll] });
      act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
      expect(reports(match, 'landed')).toEqual([{ key: 'b', fields: { who: 'b', hit, critical, at: 1 } }]);
    }
  });

  it('gives no Armor Class away on the same side of the roll', () => {
    const of = (statedAc: number, roll: number) => {
      const match = duel({ fields: { statedAc } }, {}, { rolls: [roll, 3] });
      act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
      return [captureDecision(match)];
    };
    expect(firstDifference(of(10, 15), of(14, 15))).toBeNull();
    expect(firstDifference(of(10, 5), of(18, 5))).toMatchObject({ path: expect.arrayContaining(['landed']) });
  });

  it('is a miss at a place where nobody is, with the same roll and the same question', () => {
    const swing = (b: [number, number], roll: number, inspired = false) => {
      const match = table([
        { id: 'a', side: 'red', at: [5, 2], wields: ['bow'], fields: { inspiration: inspired, ammo: { none: 0, arrow: 20, bolt: 0, bullet: 0, needle: 0 } } },
        { id: 'b', side: 'blue', at: [9, 2] },
        { id: 'c', side: 'blue', at: [12, 4] },
      ], { initiative: [20, 1, 1], rolls: [roll, roll] });
      if (inspired) act(match, 'a', 'keepDice');
      // `b` hides after `a` has seen it, there or gone.
      match.author('referee', [
        { create: { id: 'cloak', kind: 'effect', fields: { condition: 'invisible', source: 'b', hiding: true, dc: 30 } } },
        { link: { rel: 'affects', from: 'cloak', to: 'b' } },
        { set: { id: 'b', field: 'pos', value: cell(...b) } },
      ] as never);
      rule(match, 'a', 'dropProne');
      rule(match, 'a', 'standUp');
      act(match, 'a', 'attackSpot', { weapon: 'bow', at: cell(9) });
      return match;
    };
    for (const roll of [2, 20]) {
      const gone = swing([14, 4], roll);
      expect(reports(gone, 'landed')).toEqual([{ key: 'unseen', fields: { who: '', hit: false, critical: false, at: 1 } }]);
    }
    expect(firstDifference([captureDecision(swing([9, 2], 2))], [captureDecision(swing([14, 4], 2))])).toBeNull();
    const [there, gone] = [swing([9, 2], 2, true), swing([14, 4], 2, true)];
    expect(asked(there).options.map((o) => o.intent)).toContain('rerollDie');
    expect(only(gone, 'dice')).toEqual({ test: 'attack', ability: 'dex', first: 2, second: 2, total: 6, passed: false, failed: true });
    expect(firstDifference([captureDecision(there)], [captureDecision(gone)])).toBeNull();
  });

  it('is told to a caster of each target it sees, and to the one that saved', () => {
    for (const [roll, saved] of [[20, true], [1, false]] as const) {
      const match = duel({}, {}, { rolls: [3, roll] });
      act(match, 'a', 'cast', { spell: 'sting', target: 'b' });
      settle(match);
      const fields = { who: 'b', saved, at: 1 };
      expect(reports(match, 'withstood')).toEqual([{ key: 'b', fields }]);
      expect(holds(match, 'b', 'withstood')).toEqual([{ key: 'b', fields }]);
    }
  });

  it('says nothing to a caster of one it does not see, which an area caught', () => {
    const blast = (more: Table) => {
      const match = duel({ at: [10, 2] }, {}, { ...more, rolls: [3, 1] });
      sweep(match, cell(10));
      settle(match);
      return match;
    };
    expect(reports(blast(cloak()), 'withstood')).toEqual([]);
  });

  it('seems a success where the spell does nothing to such a creature', () => {
    const of = (creatureType: string) => {
      const match = duel({ fields: { creatureType } }, {}, { rolls: [20] });
      act(match, 'a', 'cast', { spell: 'people', target: 'b' });
      settle(match);
      return reports(match, 'withstood');
    };
    expect(of('undead')).toEqual([{ key: 'b', fields: { who: 'b', saved: true, at: 1 } }]);
    expect(of('undead')).toEqual(of('humanoid'));
  });
});

describe('what a creature shrugs off', () => {
  it('is told to the one that tried it: half of the damage, or all', () => {
    for (const [fields, told] of [[{ immune: ['poison'] }, true], [{ resists: ['poison'] }, false]] as const) {
      const match = duel({ fields }, {}, { rolls: [3, 1] });
      act(match, 'a', 'cast', { spell: 'sting', target: 'b' });
      settle(match);
      expect(reports(match, 'resist')).toEqual([{ key: 'b/poison', fields: { to: 'poison', immune: told } }]);
    }
  });

  it('is told of a condition once a save against it has failed, and not before', () => {
    const of = (roll: number) => {
      const match = duel({ fields: { conditionImmunities: ['frightened'] } }, {}, { rolls: [roll] });
      act(match, 'a', 'cast', { spell: 'scare', target: 'b' });
      settle(match);
      return reports(match, 'resist');
    };
    expect(of(1)).toEqual([{ key: 'b/frightened', fields: { to: 'frightened', immune: true } }]);
    expect(of(20)).toEqual([]);
  });

  it('is told once, and taken back when such damage lands whole', () => {
    const match = duel({ at: [10, 2], fields: { immune: ['fire'] } }, { fields: { castsAs: 9, speed: 30 } }, { rolls: [15, 3, 15, 3, 15, 3] });
    const burn = () => { rule(match, 'a', 'cast', { spell: 'burn', via: '', slot: 1, pool: 'slot', target: 'b' }); settle(match); };
    const tellings = () => match.log.filter((e: any) => e.t === 'observe' && e.report === 'resist').length;
    burn();
    burn();
    expect(tellings()).toBe(1);
    match.author('referee', [{ set: { id: 'b', field: 'immune', value: [] } }] as never);
    burn();
    expect(reports(match, 'resist')).toEqual([]);
  });

  it('is not told of one the caster does not know is there', () => {
    const of = (fields: Record<string, unknown>) => {
      const match = duel({ at: [10, 2], fields }, {}, { ...cloak(), rolls: [3, 1] });
      sweep(match, cell(10));
      settle(match);
      return match;
    };
    for (const fields of [{ immune: ['cold'] }, { resists: ['cold'] }]) {
      expect(reports(of(fields), 'resist')).toEqual([]);
      expect(firstDifference([captureDecision(of(fields))], [captureDecision(of({}))])).toBeNull();
    }
  });
});

describe('its own state', () => {
  it('is all its own to know: its conditions, Exhaustion and Temporary Hit Points', () => {
    const match = duel();
    rule(match, 'a', 'tire', { levels: 2 });
    rule(match, 'a', 'grantTempHp', { amount: 6 });
    inflict(match, 'a', 'poisoned');
    inflict(match, 'a', 'deafened');
    expect(only(match, 'me')).toMatchObject({ conditions: ['poisoned', 'deafened'], exhaustion: 2, tempHp: 6 });
  });

  it('is told to one that has no turn to be told in', () => {
    const match = duel();
    inflict(match, 'b', 'paralyzed');
    expect(holds(match, 'b', 'me')[0].fields).toMatchObject({ conditions: ['paralyzed'], able: false });
  });

  it('names both amounts when it is asked which Temporary Hit Points to keep', () => {
    const match = duel({ fields: { tempHp: 3 } }, {});
    act(match, 'a', 'cast', { spell: 'cheer', target: 'b' });
    expect(asked(match).options.map((o) => o.intent)).toEqual(['keepTemporary', 'takeTemporary']);
    expect(only(match, 'temporary')).toEqual({ has: 3, gains: 7 });
    act(match, 'b', 'takeTemporary');
    expect(holds(match, 'b', 'temporary')).toEqual([]);
  });

  it('holds its Death Saving Throws, as they are made and as damage adds to them', () => {
    const match = duel({ fields: { fallsAtZero: true, hp: 1 } }, {}, { rolls: [12] });
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'slashing' });
    act(match, 'a', 'endTurn');
    settle(match);
    expect(holds(match, 'b', 'me')[0].fields).toMatchObject({ hp: 0, successes: 1, failures: 0 });
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'slashing' });
    expect(holds(match, 'b', 'me')[0].fields).toMatchObject({ successes: 1, failures: 1 });
  });
});

describe('who struck it', () => {
  it('is told with what it took, where it knows of the attacker', () => {
    const match = duel({}, {}, { rolls: [19, 4] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(holds(match, 'b', 'struck')).toEqual([{ key: 'a', fields: { who: 'a', amount: 7, at: 1 } }]);
  });

  it('is nobody where it does not', () => {
    const match = duel({ at: [15, 2] }, { at: [1, 2] }, { rolls: [3, 1] });
    match.author('referee', [{ ground: { at: [1, 2, 0], layer: 'obscure', value: 'heavy' } }] as never);
    inflict(match, 'b', 'deafened');
    sweep(match, cell(14));
    settle(match);
    expect(holds(match, 'b', 'struck').map((r) => [r.key, r.fields.who])).toEqual([['unseen', '']]);
  });
});

describe('a dead creature', () => {
  it('is told who calls it back, and with what', () => {
    const match = duel({ fields: { fallsAtZero: true } }, { knows: ['raise'], fields: { castsAs: 9, noMaterial: true } }, { entities: [spell('raise', { form: 'revive', reviveHp: 1, reach: 'touch', level: 3 })] });
    rule(match, 'b', 'hurt', { amount: 60, damageType: 'slashing' });
    act(match, 'a', 'dodge');
    match.author('referee', [{ set: { id: 'a', field: 'action', value: 1 } }] as never);
    rule(match, 'a', 'dropProne');
    act(match, 'a', 'castRevive', { spell: 'raise', body: 'b' });
    expect(agent(match)).toBe('b');
    expect(only(match, 'calling')).toEqual({ who: 'a', side: 'red', spell: 'raise' });
    expect(reports(match, 'aiming')).toEqual([]);
    act(match, 'b', 'comeBack');
    expect(holds(match, 'b', 'calling')).toEqual([]);
  });
});

describe('the dice of a creature with Heroic Inspiration', () => {
  it('for Initiative have no outcome to tell', () => {
    expect(only(duel({}, { fields: { inspiration: true } }), 'dice')).toEqual({ test: 'check', ability: 'dex', first: 20, second: 0, total: 22, passed: false, failed: false });
  });

  it('say what they were for, and whether they failed as they stand', () => {
    for (const [roll, passed] of [[18, true], [2, false]] as const) {
      const match = duel({}, { fields: { inspiration: true } }, { rolls: [roll] });
      act(match, 'a', 'keepDice');
      act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
      expect(only(match, 'dice')).toMatchObject({ test: 'attack', first: roll, passed, failed: !passed });
    }
  });

  it('say nothing of a search, whose failure is the GM\'s to know', () => {
    const match = duel({}, { fields: { inspiration: true } });
    act(match, 'a', 'keepDice');
    match.adjudicate('referee', 'a', 'callFor', { dc: 15, other: '', near: true });
    act(match, 'a', 'search', { skill: 'perception' });
    expect(only(match, 'dice')).toMatchObject({ test: 'check', passed: false, failed: false });
  });
});

describe('what a creature has seen another use', () => {
  it('is not a spell that strikes nobody or deceives, which looks like any other casting', () => {
    const fake = { from: 'phantasmal-force' };
    const match = duel({}, { knows: ['phantasmal-force', 'cheer'], fields: { castsAs: 9, noMaterial: true } }, { entities: [...SPELLS, fake], rolls: [1] });
    act(match, 'a', 'cast', { spell: 'phantasmal-force', target: 'b' });
    expect(only(match, 'saving')).toEqual({ ability: 'int', against: [], magic: true, spell: '', by: 'a' });
    settle(match);
    rule(match, 'a', 'cast', { spell: 'cheer', via: '', slot: 1, pool: 'slot', target: 'a' });
    expect(holds(match, 'b', 'acted')).toHaveLength(2);
    expect(holds(match, 'b', 'used')).toEqual([]);
  });

  it('is told to no one that sees the caster and not whom it strikes', () => {
    const match = table([
      { id: 'a', side: 'red', at: [5, 2], knows: ['sting'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [6, 2] },
      { id: 'c', side: 'blue', at: [12, 2] },
    ], { ...cloak(), initiative: [20, 1, 1], rolls: [3, 20] });
    match.adjudicate('referee', 'a', 'cast', { spell: 'sting', via: '', slot: 1, pool: 'slot', target: 'b' });
    settle(match);
    expect(holds(match, 'c', 'used')).toEqual([]);
  });

  it('is told the first time: a weapon, a spell and a form', () => {
    const match = duel({}, {}, { rolls: [19, 3, 3, 20, 3, 20] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    rule(match, 'a', 'cast', { spell: 'sting', via: '', slot: 1, pool: 'slot', target: 'b' });
    settle(match);
    rule(match, 'a', 'cast', { spell: 'sting', via: '', slot: 1, pool: 'slot', target: 'b' });
    settle(match);
    expect(holds(match, 'b', 'used')).toEqual([
      { key: 'a/club', fields: { who: 'a', what: 'weapon', id: 'club' } },
      { key: 'a/sting', fields: { who: 'a', what: 'spell', id: 'sting' } },
    ]);
    expect(match.log.filter((e: any) => e.t === 'observe' && e.report === 'used' && e.agent === 'b')).toHaveLength(2);
    expect(holds(match, 'a', 'used')).toEqual([]);
  });

  it('is not told to one that does not see it, nor before it is used', () => {
    const match = duel({ has: 'blinded' }, {}, { rolls: [19, 3] });
    expect(holds(match, 'b', 'used')).toEqual([]);
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(holds(match, 'b', 'used')).toEqual([]);
  });

  it('is not a casting that shows nothing: no deed, and no spell', () => {
    const cast = (castsBare: boolean) => {
      const match = duel({}, { fields: { castsAs: 9, immaterial: ['sting'] } }, { entities: SPELLS.map((s) => (s.id === 'sting' && castsBare ? { ...s, fields: { ...s.fields, verbal: false, somatic: false } } : s)), rolls: [3, 20] });
      act(match, 'a', 'cast', { spell: 'sting', target: 'b' });
      const { by } = only(match, 'saving');
      settle(match);
      return [holds(match, 'b', 'acted').length, holds(match, 'b', 'used').length, by];
    };
    expect(cast(false)).toEqual([1, 1, 'a']);
    expect(cast(true)).toEqual([0, 0, '']);
  });
});
