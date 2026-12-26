// What a 5e creature is told of what happens to it and of what it does, as its player would be at a table, and that none
// of it gives away an enemy's numbers (docs/rulesets/dnd-5e-2024.md "What a creature is told").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { behaviorsFor, choose, read as readState, rollSaves } from './helpers.ts';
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

describe('a spell answered by a Counterspell that shows nothing', () => {
  it('is still named to the one asked to save against it', () => {
    const hush = { id: 'hush', kind: 'spell', fields: { name: 'hush', level: 3, form: 'counter', range: 60, save: 'con', time: 'reaction', verbal: false, somatic: false } };
    const match = table([
      { id: 'a', side: 'red', at: [5, 2], knows: ['scare'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [9, 2], knows: ['hush'], fields: { castsAs: 9 } },
      { id: 'c', side: 'blue', at: [6, 2] },
    ], { initiative: [20, 10, 1], entities: [...SPELLS, hush], rolls: [20] });
    act(match, 'a', 'cast', { spell: 'scare', target: 'c' });
    act(match, 'b', 'counterspell', { spell: 'hush', caster: 'a', via: '', slot: 3, pool: 'slot' });
    act(match, 'a', 'rollSave');
    expect([agent(match), intents(match)]).toEqual(['c', ['rollSave', 'failSave']]);
    expect(only(match, 'saving')).toMatchObject({ spell: 'scare', by: 'a' });
  });
});

describe('a computer player', () => {
  it('stops casting fire at what it has seen is immune to it', () => {
    const match = duel({ at: [9, 2], fields: { immune: ['fire'] } }, {}, { rolls: [15, 6, 15, 6], initiative: [20, 1] });
    const wizard = behaviorsFor(match.registry).byName.get('company')!;
    const burning = () => {
      asked(match);
      const { request, scores } = captureDecision(match, wizard) as any;
      const at = request.options.findIndex((o: any) => o.intent === 'cast' && o.params.spell === 'burn' && o.params.target === 'b');
      return scores[at];
    };
    expect(burning()).toBeGreaterThan(30);
    act(match, 'a', 'cast', { spell: 'burn', target: 'b' });
    expect(holds(match, 'a', 'resist')).toEqual([{ key: 'b/fire', fields: { to: 'fire', immune: true } }]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(burning()).toBeLessThan(1);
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

describe('a monster in another form', () => {
  const guised = (guise: string[], more: Record<string, unknown> = {}) => table([
    { id: 'b', side: 'blue', at: [5, 2] },
    { id: 'a', side: 'red', at: [8, 2], fields: { statBlock: ['imp-stats'], guise, ...more } },
  ], { initiative: [20, 1], blocks: [{ from: 'imp-stats' }] as never });
  const type = (match: Match) => reports(match, 'contact').find((r) => r.key === 'a').fields.creatureType;

  it('looks to be what the form is', () => {
    expect(type(guised(['imp-rat']))).toBe('beast');
    expect(type(guised([]))).toBe('fiend');
    expect(read(guised(['imp-rat']), "all.creature.filter(c, c.id == 'a')[0].ownCreatureType")).toBe('fiend');
  });

  it('is known for it by those who see it turn', () => {
    const match = guised([]);
    act(match, 'b', 'endTurn');
    act(match, 'a', 'monsterShift', { into: 'imp-rat' });
    expect(holds(match, 'b', 'used')).toEqual([{ key: 'a/imp-rat', fields: { who: 'a', what: 'form', id: 'imp-rat' } }]);
  });
});

describe('what a hidden creature is not given away by', () => {
  /** `a` acts, with `b` hidden from it: at one place, or at another. `c` is there to be seen. */
  const hidden = (at: [number, number], a: Partial<Who> = {}, more: Table = {}) => {
    const match = table([
      { id: 'a', side: 'red', at: [2, 2], wields: ['club'], knows: SPELLS.map((s) => s.id), ...a, fields: { castsAs: 9, ...a.fields } },
      { id: 'c', side: 'blue', at: [8, 2] },
      { id: 'b', side: 'blue', at: [8, 3] },
    ], { initiative: [20, 1, 1], entities: SPELLS, ...more });
    if (a.fields?.inspiration) act(match, 'a', 'keepDice');
    match.author('referee', [
      { create: { id: 'cloak', kind: 'effect', fields: { condition: 'invisible', source: 'b', hiding: true, dc: 30 } } },
      { link: { rel: 'affects', from: 'cloak', to: 'b' } },
      { set: { id: 'b', field: 'pos', value: cell(...at) } },
    ] as never);
    rule(match, 'a', 'dropProne');
    rule(match, 'a', 'standUp');
    match.advance();
    return match;
  };

  it('is a question of whom an area is to spare', () => {
    /** Everything `a` is asked, the saves between the questions rolled. */
    const questions = (match: Match) => {
      const views = sweep(match, cell(8));
      for (settle(match); intents(match)[0] === 'include'; settle(match)) { views.push(captureDecision(match)); choose(match, 'a', 'include', { take: true }); }
      return views;
    };
    const [near, far] = [hidden([8, 3]), hidden([15, 4])];
    const [inside, outside] = [questions(near), questions(far)];
    // It saved in the one run, and was not there in the other.
    expect([holds(near, 'b', 'withstood').length, holds(far, 'b', 'withstood').length]).toEqual([1, 0]);
    expect(inside).toHaveLength(1);
    expect(firstDifference(inside, outside)).toBeNull();
  });

  it('is whom a feature may spare: Careful Spell asks of those it knows the place of', () => {
    const careful = (at: [number, number]) => {
      const match = hidden(at, { fields: { castsAs: 9, ownSorcererLevel: 5, metaPick: ['careful'] }, knows: ['blast'] });
      match.adjudicate('referee', 'a', 'castAt', { spell: 'blast', via: '', slot: 3, pool: 'slot', mark: 'a', at: cell(8) });
      match.advance();
      return captureDecision(match);
    };
    const [inside, outside] = [careful([8, 3]), careful([15, 4])];
    expect((inside.request.reports as any).naming[0].fields.among).toEqual(['c']);
    expect(firstDifference([inside], [outside])).toBeNull();
  });

  it('is what one under Gaseous Form may not strike', () => {
    const misty = (at: [number, number]) => hidden(at, {}, { entities: [...SPELLS, { from: 'gaseous-form' }, { id: 'mist', kind: 'effect', fields: { source: 'a' } }] as never, links: [{ rel: 'affects', from: 'mist', to: 'a' }, { rel: 'gives', from: 'mist', to: 'gaseous-form' }] });
    const [near, far] = [misty([8, 3]), misty([15, 4])];
    expect([...only(near, 'me').charmers].sort()).toEqual(['a', 'c']);
    expect(asked(near).options.some((o) => o.intent === 'attack')).toBe(false);
    expect(firstDifference([captureDecision(near)], [captureDecision(far)])).toBeNull();
  });

  it('is the dice of a search in Dim Light, which one with Heroic Inspiration is told', () => {
    const LEGEND = { '.': {}, m: { light: 'dim' } };
    const space = { legend: LEGEND, rows: [Array.from({ length: 5 }, () => `..${'m'.repeat(14)}`)], levels: 3 };
    const seek = (dim: boolean) => {
      const match = hidden(dim ? [8, 3] : [1, 0], { fields: { inspiration: true } }, { space, rolls: [15, 4] });
      // Out of the seeker's sight, so that it has someone to look for in both.
      act(match, 'a', 'seek');
      return match;
    };
    const [dim, bright] = [seek(true), seek(false)];
    expect(only(dim, 'dice')).toMatchObject({ first: 15, second: 0, passed: false, failed: false });
    expect(firstDifference([captureDecision(dim)], [captureDecision(bright)])).toBeNull();
    expect(d20s(dim)).toBe(d20s(bright));
  });
});

describe('the Hide action', () => {
  const LEGEND = { '.': {}, d: { light: 'dark' } };
  const dark = { legend: LEGEND, rows: [['d.....', 'd.....', 'd.....']], levels: 3 };
  /** `a` stands in the dark, `b` in the light with a sense of its own or none. */
  const shade = (senses: Record<string, unknown>, a: Partial<Who> = {}, space: Record<string, unknown> = dark, rolls = [18]) =>
    table([{ id: 'a', side: 'red', at: [0, 1], ...a }, { id: 'b', side: 'blue', at: [4, 1], fields: senses }], { space, rolls, ...(a.has ? { initiative: [20, 20, 1] } : {}) });
  const SENSES = [{ blindsight: 60 }, { truesight: 60 }, { darkvision: 60 }];

  it('is offered by what shows, so that no sense of an enemy is told by it', () => {
    const plain = shade({});
    expect(asked(plain).options.map((o) => o.intent)).toContain('hide');
    for (const senses of SENSES) expect(firstDifference([captureDecision(shade(senses))], [captureDecision(plain)])).toBeNull();
    const open = { width: 6, height: 3, levels: 3 };
    const unseen = (senses: Record<string, unknown>) => captureDecision(shade(senses, { has: 'invisible' }, open));
    for (const senses of SENSES) expect(firstDifference([unseen(senses)], [unseen({})])).toBeNull();
  });

  it('comes to nothing before an enemy whose senses find it, with the same roll', () => {
    const hides = (match: Match) => { act(match, 'a', 'hide'); return [value(match, 'a', 'hidden'), d20s(match), value(match, 'a', 'action')]; };
    expect(hides(shade({}))).toEqual([true, 3, 0]);
    for (const senses of SENSES) expect(hides(shade(senses))).toEqual([false, 3, 0]);
    const open = { width: 6, height: 3, levels: 3 };
    expect(hides(shade({}, { has: 'invisible' }, open))[0]).toBe(true);
    expect(hides(shade({ truesight: 60 }, { has: 'invisible' }, open))[0]).toBe(false);
    expect(hides(shade({ blindsight: 60 }, { has: 'invisible' }, open))[0]).toBe(false);
  });

  it('is not offered in plain view', () => {
    expect(asked(shade({}, {}, { width: 6, height: 3, levels: 3 })).options.map((o) => o.intent)).not.toContain('hide');
  });
});
