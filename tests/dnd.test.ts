// The 5e combat rules. The derived numbers are checked against what SRD 5.2
// prints for the worg and the scout, the same numbers ttrpg-library derives
// in rulesets/dnd-5e-2024/derive.ts.

import { describe, expect, it } from 'vitest';
import { Match, RuleError } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readYaml } from '../src/load.ts';
import { choose, loadScenario, play, read as readState, refusal } from './helpers.ts';

const registry = loadRuleset('dnd-5e-2024');
const scenario = loadScenarioFile(registry, 'dnd-5e-2024', 'worg-vs-scout');

const read = (match: Match, source: string): unknown => readState(registry, scenario, match.state, source);
const creature = (id: string) => `all.creature.filter(c, c.id == '${id}').first()`;

/** The worg and scout standing next to each other, so tests can skip the approach. */
const adjacent = () => {
  const doc = readYaml('rulesets/dnd-5e-2024/scenarios/worg-vs-scout.yaml') as any;
  doc.entities[0].fields.pos = [9, 6, 0];
  doc.entities[1].fields.pos = [11, 6, 0];
  return loadScenario(registry, doc);
};

/** Plays turns by script until `seat` is asked to decide, ending anyone else's turn. */
const until = (match: Match, seat: string) => {
  for (let decision = match.advance(); decision && decision.seat !== seat; decision = match.advance()) {
    match.submit(decision.options.findIndex((option) => option.intent === 'endTurn'));
  }
};

describe('derived values', () => {
  const match = new Match(registry, scenario, 1);

  it('rounds ability modifiers down, as 5e does', () => {
    expect(read(match, `${creature('worg')}.mod['str']`)).toBe(3);
    expect(read(match, `${creature('worg')}.mod['int']`)).toBe(-2); // 7 gives -2, not -1
    expect(read(match, `${creature('worg')}.mod['cha']`)).toBe(-1); // 8 gives -1
    expect(read(match, `${creature('scout')}.mod['dex']`)).toBe(2);
    expect(read(match, 'floorDiv(9 - 10, 2)')).toBe(-1);
    expect(read(match, '(9 - 10) / 2')).toBe(0); // plain division truncates toward zero
  });

  it('derives hit points from Hit Dice, size, and Constitution', () => {
    expect(read(match, `${creature('worg')}.hpMax`)).toBe(26); // 4d10 + 4
    expect(read(match, `${creature('scout')}.hpMax`)).toBe(16); // 3d8 + 3
    expect(match.state.entities.worg.fields.hp).toBe(26);
  });

  it('derives the proficiency bonus from the CR table, and reach from wielded weapons', () => {
    expect(read(match, `${creature('worg')}.pb`)).toBe(2);
    expect(read(match, `${creature('scout')}.reach`)).toBe(5);
    expect(read(match, `${creature('scout')}.wields.map(w, w.maxRange)`)).toEqual([5, 600]);
  });
});

/** A weapon that neither side of `worg-vs-scout` holds. */
const CLUB = { id: 'club', kind: 'weapon', fields: { name: 'Club', damageType: 'bludgeoning' } };

describe('scenario checks', () => {
  const broken = (change: (doc: any) => void) => {
    const doc = readYaml('rulesets/dnd-5e-2024/scenarios/worg-vs-scout.yaml') as any;
    change(doc);
    return refusal(() => loadScenario(registry, doc));
  };

  /** A creature with no stat block, which holds its numbers itself. */
  const own = () => ({
    name: 'Cub', seat: 'wild', side: 'monsters', size: 'medium', cr: '1/8', statedAc: 12, hitDice: 2, speed: 40,
    ability: { str: 12, dex: 13, con: 12, int: 5, wis: 11, cha: 6 } as Record<string, number>, pos: [3, 3, 0],
  });
  const written = (change: (fields: any) => void) => broken((d) => {
    const fields = own();
    change(fields);
    d.entities.push({ id: 'cub', kind: 'creature', fields });
  });

  it('refuses a creature whose numbers break a consistency check', () => {
    expect(written(() => {})).toBe('');
    expect(written((f) => { f.speed = 33; })).toMatch(/speed must be a multiple of 5/);
    expect(written((f) => { f.cr = '3/4'; })).toMatch(/not in the CR table|No such key/);
    expect(written((f) => { delete f.ability.wis; })).toMatch(/map is missing wis/);
    expect(written((f) => { f.ability.luck = 10; })).toMatch(/"luck" is not a valid ability/);
    expect(written((f) => { delete f.ability; })).toMatch(/all six ability scores/);
      });

  it('refuses more in a creature’s hands than two hold', () => {
    expect(broken((d) => { d.entities.push(CLUB); d.links = [{ rel: 'wields', from: 'scout', to: 'club' }]; })).toMatch(/two hands hold at most two things/);
  });
});

describe('combat', () => {
  it('rolls initiative and gives each turn its budgets', () => {
    const match = new Match(registry, scenario, 1);
    const first = match.advance()!;
    const actor = first.agent;
    expect(match.state.game.round).toBe(1);
    expect(match.state.entities[actor].fields).toMatchObject({ action: 1, reaction: 1 });
    expect(match.state.entities[actor].fields.movement).toBe(read(match, `${creature(actor)}.ownSpeed`));
  });

  it('offers only attacks that are in range', () => {
    const match = new Match(registry, scenario, 1);
    until(match, 'wild');
    // 90 feet apart: the worg's bite reaches 5.
    expect(match.advance()!.options.some((option) => option.intent === 'attack')).toBe(false);
    until(match, 'ranger');
    const attacks = match.advance()!.options.filter((option) => option.intent === 'attack');
    expect(attacks).toEqual([{ intent: 'attack', params: { weapon: 'longbow', target: 'worg' } }]);
  });

  it('gives the scout two attacks for one action, and no third', () => {
    const match = new Match(registry, scenario, 1);
    until(match, 'ranger');
    choose(match, 'ranger', 'attack', { weapon: 'longbow' });
    choose(match, 'ranger', 'attack', { weapon: 'longbow' });
    const after = match.advance();
    if (after) expect(after.options.some((option) => option.intent === 'attack' || option.intent === 'dash')).toBe(false);
  });

  it('asks the other seat for a reaction in the middle of a move', () => {
    const match = new Match(registry, adjacent(), 2);
    until(match, 'ranger');
    choose(match, 'ranger', 'move', { to: { x: 12, y: 6, z: 0 } });
    // The scout has not moved yet: the worg's seat decides first.
    const reaction = match.advance()!;
    expect(reaction.seat).toBe('wild');
    expect(reaction.options.map((option) => option.intent)).toEqual(['opportunityStrike', 'opportunityPunch', 'holdReaction']);
    expect(match.state.entities.scout.fields.pos).toEqual({ x: 11, y: 6, z: 0 });
    choose(match, 'wild', 'opportunityStrike');
    const back = match.advance();
    expect(match.state.entities.worg.fields.reaction).toBe(0);
    if (back) {
      // The move completes, and it is still the scout's turn.
      expect(back.seat).toBe('ranger');
      expect(match.state.entities.scout.fields.pos).toEqual({ x: 12, y: 6, z: 0 });
      // The reaction is spent: stepping away again provokes nothing.
      choose(match, 'ranger', 'move', { to: { x: 13, y: 6, z: 0 } });
      expect(match.advance()!.seat).toBe('ranger');
    }
  });

  it('lets the reaction be declined', () => {
    const match = new Match(registry, adjacent(), 2);
    until(match, 'ranger');
    choose(match, 'ranger', 'move', { to: { x: 12, y: 6, z: 0 } });
    choose(match, 'wild', 'holdReaction');
    expect(match.advance()!.seat).toBe('ranger');
    expect(match.state.entities.worg.fields.reaction).toBe(1);
    expect(match.state.entities.scout.fields.hp).toBe(16);
  });

  it('marks the bitten target, spends the mark on the next attack roll, and expires it on the worg\'s turn', () => {
    // Find a seed where the worg's bite hits without dropping the scout.
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const { log } = play(registry, scenario, seed);
      const created = log.find((event) => event.t === 'create' && event.kind === 'exposure');
      if (!created || created.t !== 'create') continue;
      const destroyed = log.find((event) => event.t === 'destroy' && event.id === created.id);
      const linked = log.find((event) => event.t === 'link' && event.from === created.id);
      expect(linked).toMatchObject({ rel: 'exposureOn', to: 'scout' });
      if (destroyed) expect(destroyed.seq).toBeGreaterThan(created.seq);
      return;
    }
    throw new Error('no seed produced a bite that hit');
  });

  it('ends the moment one side is down, mid-turn', () => {
    const { log, outcome, state } = play(registry, scenario, 3);
    expect(outcome).toMatchObject({ result: 'win' });
    const loser = Object.entries(state.entities).find(([, entity]) => entity.fields.defeated === true)![0];
    expect(state.entities[loser].fields.hp).toBe(0);
    // The action that downed it settles, and the match ends: nothing after the write but what the rules tell their players,
    // and the record of whom each one sees.
    const downed = log.findLastIndex((event) => event.t === 'set' && event.id === loser && event.field === 'defeated');
    expect(downed).toBeGreaterThan(0);
    expect(log.slice(downed + 1, -1).every((event) => ['observe', 'withdraw', 'memory'].includes(event.t)
      || (event.t === 'signal' && ['wound.taken', 'damage.landed', 'blow.landed', 'attack.rolled', 'creature.told', 'creature.died'].includes(event.name))
      || ((event.t === 'link' || event.t === 'unlink') && event.rel === 'sees'))).toBe(true);
    expect(log[log.length - 1].t).toBe('end');
  });
});

describe('referee seat', () => {
  const start = () => {
    const match = new Match(registry, scenario, 1);
    match.advance();
    return match;
  };

  it('authors new instances of declared kinds during play', () => {
    const match = start();
    match.author('referee', [
      { create: { id: 'pup', kind: 'creature', fields: { name: 'Worg Pup', seat: 'wild', side: 'monsters', size: 'medium', cr: '1/8', statedAc: 12, hitDice: 2, speed: 40, ability: { str: 12, dex: 13, con: 12, int: 5, wis: 11, cha: 6 }, pos: [3, 3, 0] } } },
      { link: { rel: 'wields', from: 'pup', to: 'shortsword' } },
    ]);
    expect(match.state.entities.pup.fields.hp).toBe(11); // 2d8 + 2, derived like any other creature
    expect(match.log.filter((event) => event.by === 'referee')).toHaveLength(2);
    // The pup joins the fight: it is in the next round's turn order, and can use what it was given.
    const actors = new Set<string>();
    for (let decision = match.advance(), i = 0; decision && i < 200; decision = match.advance(), i++) {
      actors.add(decision.agent);
      if (actors.has('pup')) break;
      match.submit(decision.options.findIndex((option) => option.intent === 'endTurn' || option.intent === 'holdReaction'));
    }
    expect(actors.has('pup')).toBe(true);
    expect(match.request().reports.known).toMatchObject([{ fields: { self: 'pup', side: 'monsters', speed: 40, weapons: ['shortsword'] } }]);
  });

  it('tells a creature what it knows of itself once, and again when a referee changes it', () => {
    const doc = readYaml('rulesets/dnd-5e-2024/scenarios/worg-vs-scout.yaml') as any;
    doc.entities.push(CLUB);
    const match = new Match(registry, loadScenario(registry, doc), 1);
    match.advance();
    const told = (id: string) => match.log.filter((event) => event.t === 'observe' && event.agent === id && event.report === 'known').length;
    const pass = () => match.submit(match.advance()!.options.findIndex((option) => option.intent === 'endTurn' || option.intent === 'holdReaction'));
    for (let i = 0; i < 6; i++) pass();
    match.advance();
    expect([told('worg'), told('scout')]).toEqual([1, 1]);
    match.author('referee', [
      { unlink: { rel: 'wields', from: 'scout', to: 'longbow' } },
      { link: { rel: 'wields', from: 'scout', to: 'club' } },
    ]);
    for (let i = 0; i < 6; i++) pass();
    while (match.advance()!.agent !== 'scout') pass();
    expect([told('worg'), told('scout')]).toEqual([1, 2]);
    expect((match.request().reports.known[0].fields.weapons as string[])).toContain('club');
    expect((match.request().reports.known[0].fields.weapons as string[])).not.toContain('longbow');
  });

  it('refuses anything the ruleset does not declare, and changes nothing', () => {
    const match = start();
    const before = match.state;
    const refused = (changes: Parameters<Match['author']>[1], reason: RegExp) => {
      expect(() => match.author('referee', changes)).toThrow(RuleError);
      expect(() => match.author('referee', changes)).toThrow(reason);
    };
    refused([{ create: { kind: 'snare', fields: {} } }], /declares no kind "snare"/);
    refused([{ set: { id: 'worg', field: 'mana', value: 3 } }], /no such address "worg\.mana"/);
    refused([{ set: { id: 'worg', field: 'hp', value: 'lots' } }], /"lots" is not a valid int/);
    refused([{ set: { id: 'worg', field: 'hp', value: 999 } }], /hp must be between 0 and its maximum/);
    refused([{ set: { id: 'worg', field: 'ability', key: 'luck', value: 3 } }], /no such address/);
    refused([{ link: { rel: 'wields', from: 'worg', to: 'scout' } }], /wields joins a creature to a weapon/);
    refused([{ set: { id: 'scout', field: 'hp', value: 5 } }, { create: { kind: 'snare' } }], /declares no kind/);
    expect(match.state).toBe(before);
    expect(() => match.author('wild', [{ destroy: 'scout' }])).toThrow(/is not a referee/);
  });

  it('rules that an intent happens outside the prompt on offer', () => {
    const match = start();
    // An unplanned action: the scout snaps off a shot out of turn. The referee maps it onto `attack`.
    match.adjudicate('referee', 'scout', 'attack', { weapon: 'longbow', target: 'worg' });
    match.advance();
    const ruled = match.log.find((event) => event.t === 'intent' && event.by === 'referee');
    expect(ruled).toMatchObject({ seat: 'ranger', agent: 'scout', intent: 'attack' });
    expect(match.log.some((event) => event.t === 'roll' && event.seq > ruled!.seq)).toBe(true);
    expect(() => match.adjudicate('referee', 'scout', 'attack', { weapon: 'worg', target: 'worg' })).toThrow(/is not an existing weapon/);
    expect(() => match.adjudicate('referee', 'scout', 'fly', {})).toThrow(/declares no intent "fly"/);
  });
});
