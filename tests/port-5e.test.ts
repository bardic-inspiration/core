// In the 5e ruleset each creature acts on what it has been told: its own state, the creatures it can see, and what a
// reaction tells it (docs/format.md "The rulesets"). These plays a ward, an opportunity attack and a nested counter from
// a restore at their decisions, and pairs of matches that differ in one thing a creature cannot see.

import { standardKit } from '../src/kit.ts';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileBehaviors, loadMap, loadScenario, Match, UtilitySeat, type Behaviors, type GameEvent, type Registry, compile } from '../src/index.ts';
import { loadProject, readProject } from '../src/node.ts';
import { measure, readRecords, RECORDS_DIR, RULESETS_DIR } from '../scripts/measure.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';
import { fields, table as field } from './dnd-table.ts';
import { choose, entriesOf, play } from './helpers.ts';

const NAME = 'dnd-5e-2024';
const DIR = join(RULESETS_DIR, NAME);
const project = loadProject(DIR);

describe('the 5e ruleset', () => {
  it('makes no entity for damage or a spell in flight: the damage and the spell are returned values', () => {
    expect([...project.registry.kinds.keys()].filter((kind) => ['wound', 'casting'].includes(kind))).toEqual([]);
    expect(project.registry.signals.get('wound.incoming')!.returns.get('amount')).toBeDefined();
    expect(project.registry.signals.get('spell.cast')!.returns.get('countered')).toBeDefined();
    for (const [scenario, loaded] of Object.entries(project.scenarios)) {
      const { log } = play(project.registry, loaded, 1);
      const kinds = new Set(log.filter((event) => event.t === 'create').map((event) => (event as { kind: string }).kind));
      expect(kinds.has('wound'), scenario).toBe(false);
      expect(kinds.has('casting'), scenario).toBe(false);
    }
  });
});

describe('the 5e ruleset, as recorded', () => {
  const records = [...readRecords(RECORDS_DIR).values()].filter((record) => record.ruleset === NAME);

  it('has a record for every scenario and seed, and every match ends', () => {
    expect(records).toHaveLength(280);
    for (const scenario of ['devils-court', 'gatehouse', 'mage-duel', 'pack-ambush', 'ravine-bridge', 'sunken-crypt', 'worg-vs-scout']) {
      expect(records.filter((record) => record.scenario === scenario).map((record) => Number(record.seed)).sort((a, b) => a - b))
        .toEqual(Array.from({ length: 40 }, (_, at) => at + 1));
    }
    for (const record of records) expect(['win', 'draw']).toContain(record.outcome.result);
    // The `casting` and `wound` entities are not made, so neither is a `create` or `destroy` for them.
    for (const record of records) expect(record.byType.perceive).toBeUndefined();
  });
});

// ---- A table to play at ---------------------------------------------------------------------------------------

interface Who { id: string; seat: string; side: string; at: [number, number]; fields?: Record<string, unknown>; wields?: string[]; knows?: string[] }

const ITEMS = [
  { id: 'sword', kind: 'weapon', fields: { name: 'Sword', dice: 1, die: 8, damageType: 'slashing' } },
  { id: 'fire-bolt', kind: 'spell', fields: { name: 'Fire Bolt', level: 0, form: 'attack', range: 120, dice: 2, die: 10, damageType: 'fire' } },
  { id: 'magic-missile', kind: 'spell', fields: { name: 'Magic Missile', level: 1, form: 'darts', range: 120, count: 3, countPerLevel: 1, dice: 1, die: 4, flat: 1, damageType: 'force' } },
  { id: 'shield', kind: 'spell', fields: { name: 'Shield', level: 1, form: 'ward', time: 'reaction' } },
  { id: 'counterspell', kind: 'spell', fields: { name: 'Counterspell', level: 3, form: 'counter', time: 'reaction', range: 60, save: 'con' } },
];

const BASE = { size: 'medium', cr: '1', statedAc: 10, hitDice: 4, speed: 30, ability: { str: 16, dex: 10, con: 10, int: 16, wis: 10, cha: 10 } };

interface Table {
  registry: Registry;
  behaviors: Behaviors;
  /** A scenario of these creatures, on open ground or behind a wall of rock at x = 5. */
  scenario: (who: Who[], options?: { walled?: boolean; behaviors?: Record<string, string>; items?: unknown[] }) => ReturnType<typeof loadScenario>;
}

function table(): Table {
  const docs = readProject(DIR);
  const registry = compile({ kit: standardKit, base: docs.ruleset, modules: Object.values(docs.modules), extensions: [] });
  const behaviors = compileBehaviors(registry, [docs.behaviors.default as never]);
  const wall = {
    format: 5, map: { id: 'wall' }, ruleset: { id: NAME, version: '0.22.1' }, legend: { '.': {}, '#': { terrain: 'rock' } },
    rows: [Array.from({ length: 5 }, () => '.....#......')],
  };
  loadMap(registry, wall as never);
  return {
    registry, behaviors,
    scenario: (who, options = {}) => loadScenario(registry, {
      format: 5, scenario: { id: 'test' }, ruleset: { id: NAME, version: '0.22.1' },
      seats: { ...Object.fromEntries(who.map((one) => [one.seat, options.behaviors?.[one.seat] ? { behavior: options.behaviors[one.seat] } : {}])), referee: { referee: true } },
      ...(options.walled ? { map: 'wall' } : { space: { width: 12, height: 5, levels: 1 } }),
      entities: [
        ...who.map((one) => ({ id: one.id, kind: 'creature', fields: { name: one.id, seat: one.seat, side: one.side, ...BASE, pos: [...one.at, 0], ...one.fields } })),
        ...ITEMS, ...(options.items ?? []),
      ],
      links: who.flatMap((one) => [
        ...(one.wields ?? []).map((item) => ({ rel: 'wields', from: one.id, to: item })),
        ...(one.knows ?? []).map((item) => ({ rel: 'knows', from: one.id, to: item })),
      ]),
      end: [{ when: '!all.creature.exists(c, !c.defeated && all.creature.exists(d, !d.defeated && d.side != c.side))', outcome: { result: "'win'" } }],
      limits: { maxDecisions: 400 },
    } as never, { maps: { wall } }),
  };
}

const t = table();
const agent = (match: Match) => match.advance()!.agent;

/** Takes `holdReaction` when it is offered and `endTurn` when it is not: a creature that does nothing. */
function idle(match: Match): void {
  const decision = match.advance()!;
  const index = decision.options.findIndex((option) => option.intent === 'holdReaction');
  match.submit(index >= 0 ? index : decision.options.findIndex((option) => option.intent === 'endTurn'));
}

/** Takes the last option each time (a turn ends, a reaction is let go), for up to `limit` decisions: the same play from the same place. */
function playOn(match: Match, limit = 14): void {
  for (let decision = match.advance(), n = 0; decision && n < limit; decision = match.advance(), n++) match.submit(decision.options.length - 1);
}

/** Continues a match and a restore of it from the same decision, and expects them to be one match. */
function continuesFromARestore(match: Match, then: (match: Match) => void): Match {
  const restored = Match.restore(match.registry, match.scenario, JSON.parse(JSON.stringify(match.snapshot())));
  for (const one of [match, restored]) {
    then(one);
    playOn(one);
  }
  expect(restored.log).toEqual(match.log);
  expect(restored.state).toEqual(match.state);
  return restored;
}

const reportsOf = (match: Match, name: string) => match.request().reports[name] as { key: string; fields: Record<string, unknown> }[];
const optionsOf = (match: Match) => match.request().options.map((option) => `${option.intent}${JSON.stringify(option.params)}`);

it('tells a creature when only its weapon training changes', () => {
  const match = new Match(t.registry, t.scenario([
    { id: 'a', seat: 'a', side: 'red', at: [1, 2], wields: ['sword'] }, { id: 'b', seat: 'b', side: 'blue', at: [8, 2] },
  ]), 1, { rolls: [20, 1] });
  match.advance();
  expect(reportsOf(match, 'known')[0].fields.trained).toEqual(['sword']);
  match.author('referee', [{ set: { id: 'a', field: 'weaponTraining', value: [] } }]);
  choose(match, 'a', 'move', { to: { x: 2, y: 2, z: 0 } });
  match.advance();
  expect(reportsOf(match, 'known')[0].fields.trained).toEqual([]);
});

describe('a contact', () => {
  const contactsTold = (match: Match, to: string, key: string) =>
    match.log.filter((event) => event.t === 'observe' && event.agent === to && event.report === 'contact' && event.key === key);

  it('is told again only when what it says has changed, and the creature still holds it', () => {
    const match = new Match(t.registry, t.scenario([
      { id: 'a', seat: 'a', side: 'red', at: [1, 2] }, { id: 'b', seat: 'b', side: 'blue', at: [8, 2] },
    ]), 1, { rolls: [20, 1] });
    expect(agent(match)).toBe('a');
    expect(contactsTold(match, 'a', 'b')).toHaveLength(1);
    choose(match, 'a', 'move', { to: { x: 2, y: 2, z: 0 } });
    match.advance();
    // It moved, so its own contact changed. The other creature did nothing.
    expect(contactsTold(match, 'a', 'a')).toHaveLength(2);
    expect(contactsTold(match, 'a', 'b')).toHaveLength(1);
    expect(reportsOf(match, 'contact').map((report) => report.key)).toEqual(['a', 'b']);
    match.author('referee', [{ set: { id: 'b', field: 'hp', value: 3 } }]);
    choose(match, 'a', 'move', { to: { x: 3, y: 2, z: 0 } });
    match.advance();
    expect(contactsTold(match, 'a', 'b')).toHaveLength(2);
  });

  it('is told again when a creature comes back into sight unchanged', () => {
    const match = new Match(t.registry, t.scenario([
      { id: 'a', seat: 'a', side: 'red', at: [1, 2] }, { id: 'b', seat: 'b', side: 'blue', at: [8, 2] },
    ]), 1, { rolls: [20, 1] });
    match.advance();
    const terrain = (value: string) => match.author('referee', [{ ground: { at: [5, 2, 0], layer: 'terrain', value } }]);
    const keys = () => reportsOf(match, 'contact').map((report) => report.key);
    terrain('rock');
    choose(match, 'a', 'move', { to: { x: 2, y: 2, z: 0 } });
    match.advance();
    expect(keys()).toEqual(['a']);
    terrain('open');
    choose(match, 'a', 'move', { to: { x: 3, y: 2, z: 0 } });
    match.advance();
    expect(keys()).toEqual(['a', 'b']);
  });
});

describe('a ward', () => {
  // Initiative: the soldier goes first. A natural 12 and a +5 bonus is a 17: a hit on Armor Class 10 that is not a 20.
  const play = (): Match => {
    const match = new Match(t.registry, t.scenario([
      { id: 's', seat: 's', side: 'red', at: [1, 2], wields: ['sword'] },
      { id: 'w', seat: 'w', side: 'blue', at: [2, 2], fields: { slots: { 1: 2 } }, knows: ['shield'] },
    ]), 1, { rolls: [20, 1, 12] });
    choose(match, 's', 'attack', { weapon: 'sword', target: 'w' });
    return match;
  };

  it('asks the creature that was hit, and tells it the roll that hit before it chooses', () => {
    const match = play();
    expect(agent(match)).toBe('w');
    expect(reportsOf(match, 'incoming')).toEqual([{ key: 'hit', fields: { total: 17, sure: false } }]);
    expect(reportsOf(match, 'contact').map((contact) => contact.key)).toEqual(['s', 'w']);
    expect(reportsOf(match, 'me')[0].fields).toMatchObject({ armorClass: 10, reaction: 1 });
    expect(reportsOf(match, 'magicState')[0].fields).toMatchObject({ wardReady: true, slotLevels: [1] });
    expect(optionsOf(match)).toEqual(['castWard{"spell":"shield","via":"","slot":1,"pool":"slot"}', 'holdReaction{}']);
    // Nobody else has been told of the roll.
    expect(match.log.filter((entry) => entry.t === 'observe' && (entry as { report: string }).report === 'incoming')).toHaveLength(1);
  });

  it('continues the same way from a restore at its decision, with the ward or without it', () => {
    for (const intent of ['castWard', 'holdReaction']) {
      const match = play();
      match.advance();
      const restored = continuesFromARestore(match, (one) => choose(one, 'w', intent));
      const shielded = entriesOf(restored.log, 'create').some((entry) => (entry as { fields?: { condition?: string } }).fields?.condition === 'shielded');
      expect(shielded).toBe(intent === 'castWard');
      // The report was taken back after the choice, so a restored match does not hold it either.
      expect(restored.state.experience.w?.incoming).toBeUndefined();
    }
  });
});

describe('an opportunity attack', () => {
  // The foe goes first and ends its turn, having seen the mover across the ground. The mover then walks up to it and away.
  const walk = (match: Match, to: { x: number; y: number; z: number }[]): void => {
    for (const step of to) choose(match, 'm', 'move', { to: step });
  };
  const play = (): Match => {
    const match = new Match(t.registry, t.scenario([
      { id: 'm', seat: 'm', side: 'blue', at: [5, 2], wields: ['sword'] },
      { id: 'f', seat: 'f', side: 'red', at: [2, 2], wields: ['sword'] },
    ]), 1, { rolls: [1, 20] });
    choose(match, 'f', 'endTurn');
    walk(match, [{ x: 4, y: 2, z: 0 }, { x: 3, y: 2, z: 0 }, { x: 4, y: 2, z: 0 }]);
    return match;
  };

  it('asks the foe about the mover as it is now, not as the foe last saw it', () => {
    const match = play();
    expect(agent(match)).toBe('f');
    expect(reportsOf(match, 'leaving')).toEqual([{ key: 'leaving', fields: { who: 'm' } }]);
    // The mover is next to the foe, one step into its reach: not at x = 5, where the foe last saw it.
    expect(reportsOf(match, 'contact').find((contact) => contact.key === 'm')!.fields).toMatchObject({ pos: { x: 3, y: 2, z: 0 }, side: 'blue' });
    expect(optionsOf(match)).toEqual(['opportunityAttack{"target":"m","weapon":"sword"}', 'opportunityPunch{"target":"m"}', 'holdReaction{}']);
  });

  it('continues the same way from a restore at its decision, attacking or letting it go', () => {
    for (const intent of ['opportunityAttack', 'holdReaction']) {
      const match = play();
      match.advance();
      const restored = continuesFromARestore(match, (one) => choose(one, 'f', intent));
      expect(entriesOf(restored.log, 'intent').filter((entry) => (entry as { intent: string }).intent === 'opportunityAttack')).toHaveLength(intent === 'opportunityAttack' ? 1 : 0);
      expect(restored.state.experience.f?.leaving).toBeUndefined();
    }
  });
});

describe('a nested counter', () => {
  // Ember casts at Rime, who counters it; Ember, who spent no slot on a cantrip, counters the counter.
  const play = (): Match => {
    const match = new Match(t.registry, t.scenario([
      { id: 'ember', seat: 'ember', side: 'red', at: [1, 2], fields: { slots: { 3: 2 } }, knows: ['fire-bolt', 'counterspell'] },
      { id: 'rime', seat: 'rime', side: 'blue', at: [6, 2], fields: { slots: { 3: 2 } }, knows: ['counterspell'] },
    ]), 1, { rolls: [20, 1] });
    choose(match, 'ember', 'cast', { spell: 'fire-bolt', slot: 0, target: 'rime' });
    choose(match, 'rime', 'counterspell', { caster: 'ember', spell: 'counterspell', slot: 3 });
    return match;
  };

  it('asks each in turn, tells each of the spell it can see, and holds the outer spell until the inner one is settled', () => {
    const first = new Match(t.registry, t.scenario([
      { id: 'ember', seat: 'ember', side: 'red', at: [1, 2], fields: { slots: { 3: 2 } }, knows: ['fire-bolt', 'counterspell'] },
      { id: 'rime', seat: 'rime', side: 'blue', at: [6, 2], fields: { slots: { 3: 2 } }, knows: ['counterspell'] },
    ]), 1, { rolls: [20, 1] });
    choose(first, 'ember', 'cast', { spell: 'fire-bolt', slot: 0, target: 'rime' });
    // Rime is told of a cantrip, and not of Ember's slots.
    expect(agent(first)).toBe('rime');
    expect(reportsOf(first, 'casting')).toEqual([{ key: 'casting', fields: { caster: 'ember', level: 0 } }]);
    expect(optionsOf(first)).toEqual(['counterspell{"caster":"ember","spell":"counterspell","via":"","slot":3,"pool":"slot"}', 'holdReaction{}']);
    choose(first, 'rime', 'counterspell', { caster: 'ember', spell: 'counterspell', slot: 3 });
    // And now Ember, who is told of Rime's Counterspell, which is level 3.
    expect(agent(first)).toBe('ember');
    expect(reportsOf(first, 'casting')).toEqual([{ key: 'casting', fields: { caster: 'rime', level: 3 } }]);
    expect(optionsOf(first)).toEqual(['counterspell{"caster":"rime","spell":"counterspell","via":"","slot":3,"pool":"slot"}', 'holdReaction{}']);
    // The fire bolt has not landed: Rime has taken nothing, and Ember, who cast a cantrip, has spent no slot.
    expect(first.state.entities.rime.fields.hp).toBe(18);
    expect(first.state.entities.ember.fields.slotSpent).toBe(false);
    expect(entriesOf(first.log, 'signal').filter((entry) => (entry as { name: string }).name === 'spell.cast')).toHaveLength(2);
  });

  it('continues the same way from a restore at the inner decision, countering the counter or not', () => {
    for (const intent of ['counterspell', 'holdReaction']) {
      const match = play();
      match.advance();
      const restored = continuesFromARestore(match, (one) => choose(one, 'ember', intent));
      const casts = entriesOf(restored.log, 'signal').filter((entry) => (entry as { name: string }).name === 'spell.cast');
      expect(casts).toHaveLength(intent === 'counterspell' ? 3 : 2);
    }
  });

  it('continues the same way from a restore at the outer decision too', () => {
    const match = new Match(t.registry, t.scenario([
      { id: 'ember', seat: 'ember', side: 'red', at: [1, 2], fields: { slots: { 3: 2 } }, knows: ['fire-bolt', 'counterspell'] },
      { id: 'rime', seat: 'rime', side: 'blue', at: [6, 2], fields: { slots: { 3: 2 } }, knows: ['counterspell'] },
    ]), 1, { rolls: [20, 1] });
    choose(match, 'ember', 'cast', { spell: 'fire-bolt', slot: 0, target: 'rime' });
    match.advance();
    continuesFromARestore(match, (one) => choose(one, 'rime', 'counterspell', { caster: 'ember', spell: 'counterspell', slot: 3 }));
  });
});

// ---- What a creature cannot see -------------------------------------------------------------------------------------

/** Plays `who` with one creature scripted and the others idle, and returns what the scripted one's driver was given. */
function seen(who: Who[], seatOfInterest: string, plan: [string, Record<string, unknown>?][], options: { walled?: boolean; behaviors?: Record<string, string>; decisions?: number } = {}): { seen: CapturedDecision[]; match: Match } {
  const named = options.behaviors?.[seatOfInterest];
  const match = new Match(t.registry, t.scenario(who, options), 1, { rolls: Array.from({ length: 400 }, () => 3).map((value, at) => (at < who.length ? 20 - at : value)) });
  const out: CapturedDecision[] = [];
  const script = [...plan];
  for (let decision = match.advance(); decision && out.length < (options.decisions ?? plan.length + 2); decision = match.advance()) {
    if (decision.seat !== seatOfInterest) { idle(match); continue; }
    out.push(captureDecision(match, named ? t.behaviors.byName.get(named) : undefined));
    const [intent, want] = script.shift() ?? ['endTurn', {}];
    choose(match, seatOfInterest, intent, want);
  }
  return { seen: out, match };
}

describe('INV-6: a creature it cannot see', () => {
  const OBSERVER: Who = { id: 'a', seat: 'a', side: 'blue', at: [1, 2], wields: ['sword'] };
  const FOE: Who = { id: 'b', seat: 'b', side: 'red', at: [3, 2], wields: ['sword'] };
  const plan: [string, Record<string, unknown>?][] = [['move', { to: { x: 1, y: 1, z: 0 } }], ['endTurn'], ['move', { to: { x: 1, y: 2, z: 0 } }], ['endTurn']];
  const run = (lurker: Partial<Who>) => seen(
    [OBSERVER, FOE, { id: 'c', seat: 'c', side: 'red', at: [8, 2], wields: ['sword'], ...lurker }],
    'a', plan, { walled: true, behaviors: { a: 'hunter' }, decisions: 8 },
  );

  it('gives the observer equal requests whoever is behind the wall, and whatever it is', () => {
    const hidden = run({});
    expect(hidden.seen.length).toBeGreaterThanOrEqual(6);
    // Moved, stronger, an ally, with spells and slots of its own: nothing of it reaches the observer.
    for (const other of [
      { at: [10, 4] as [number, number] },
      { fields: { hitDice: 12, statedAc: 18, hp: 3 } },
      { side: 'blue' },
      { fields: { slots: { 1: 4 } }, knows: ['magic-missile', 'shield'] },
    ]) {
      const changed = run(other);
      expect(firstDifference(hidden.seen, changed.seen)).toBeNull();
    }
    // It is not in what the observer is told, and not in the options.
    expect(JSON.stringify(hidden.seen)).not.toMatch(/"c"/);
    expect(hidden.seen[0].request.reports).toMatchObject({ contact: [{ key: 'a' }, { key: 'b' }] });
  });

  it('gives the observer different requests once a rule reports it: the creature in sight is a contact and a target', () => {
    const hidden = run({});
    const shown = run({ at: [3, 4] });
    // What it is offered differs too, since a creature it has been told of stands in the way of some jumps.
    const reports = (seen: CapturedDecision[]) => seen.map((decision) => ({ ...decision, request: { reports: decision.request.reports } }));
    const found = firstDifference(reports(hidden.seen), reports(shown.seen))!;
    expect(found.index).toBe(0);
    expect(found.path[0]).toBe('request');
    expect(found.path[2]).toBe('contact');
    expect((shown.seen[0].request.reports as { contact: { key: string }[] }).contact.map((contact) => contact.key)).toEqual(['a', 'b', 'c']);
    // What it last saw is recalled, once a creature has gone from sight; the one behind the wall was never seen.
    expect((hidden.seen[0].request.recall as { contact: { key: string }[] }).contact.map((contact) => contact.key)).toEqual(['a', 'b']);
    expect((shown.seen[0].request.recall as { contact: { key: string }[] }).contact.map((contact) => contact.key)).toEqual(['a', 'b', 'c']);
  });
});

describe('INV-6: a fact it has not been told', () => {
  const CASTER: Who = { id: 'a', seat: 'a', side: 'blue', at: [1, 2], knows: ['fire-bolt', 'magic-missile'] };
  /** One Hit Point more than half, so any hit leaves it Bloodied. */
  const sturdy = { statedAc: 5, hitDice: 8, hp: 23 };
  const target = (change: Partial<Who>): Who => ({ id: 'b', seat: 'b', side: 'red', at: [4, 2], fields: sturdy, ...change });
  const plan: [string, Record<string, unknown>?][] = [
    ['cast', { spell: 'fire-bolt', slot: 0, target: 'b' }], ['endTurn'],
    ['cast', { spell: 'magic-missile', slot: 1, target: 'b' }], ['aim', { target: 'b' }], ['aim', { target: 'b' }], ['endTurn'],
  ];
  const run = (change: Partial<Who>) => seen([{ ...CASTER, fields: { slots: { 1: 3 } } }, target(change)], 'a', plan, { behaviors: { a: 'artillery' }, decisions: 8 });

  it('gives the caster equal requests and scores whatever the target resists, can ward with, or has left', () => {
    const plain = run({});
    expect(plain.seen.length).toBeGreaterThanOrEqual(5);
    // The bolt hits, so the caster has seen what that did: the target is Bloodied.
    const bloodied = (index: number) =>
      (plain.seen[index].request.reports as { contact: { key: string; fields: { bloodied: boolean } }[] }).contact.find((c) => c.key === 'b')!.fields.bloodied;
    expect([bloodied(0), bloodied(1)]).toEqual([false, true]);
    for (const change of [
      { fields: { ...sturdy, resists: ['cold'] } },
      { fields: { ...sturdy, slots: { 1: 2 } }, knows: ['shield'] },
      { fields: { ...sturdy, slots: { 3: 2 } }, knows: ['counterspell'] },
    ]) {
      // A ward is a prompt for the target, and the script holds it; the caster is told nothing of it.
      const other = run(change);
      expect(firstDifference(plain.seen, other.seen)).toBeNull();
    }
  });

  it('gives the caster different requests once a report tells it: a resistance it has seen at work', () => {
    // At full Hit Points neither is Bloodied by the bolt, so only the resistance tells them apart.
    const whole = { statedAc: 5, hitDice: 12 };
    const plain = run({ fields: whole });
    const resisting = run({ fields: { ...whole, resists: ['fire'] } });
    const found = firstDifference(plain.seen, resisting.seen)!;
    // Nothing differs at the first decision, or before the bolt lands: the next decision is the first to see it.
    expect(found.index).toBe(1);
    expect(plain.seen.every((one) => (one.request.reports as { resist: unknown[] }).resist.length === 0)).toBe(true);
    expect(resisting.seen[0].request.reports).toEqual(plain.seen[0].request.reports);
    expect((resisting.seen[1].request.reports as { resist: unknown[] }).resist).toEqual([{ key: 'b/fire', fields: { to: 'fire', immune: false } }]);
    // At its next turn it scores a fire spell at the target by what it has seen, and a force spell as before.
    const score = (one: CapturedDecision, spell: string) => {
      const options = one.request.options as { intent: string; params: Record<string, unknown> }[];
      return one.scores![options.findIndex((option) => option.intent === 'cast' && option.params.spell === spell && option.params.target === 'b')];
    };
    const [before, after] = [plain.seen[2], resisting.seen[2]];
    expect(score(after, 'fire-bolt')).toBeLessThan(score(before, 'fire-bolt'));
    expect(score(after, 'magic-missile')).toBe(score(before, 'magic-missile'));
  });
});

describe('the rally extension', () => {
  const project = loadProject(DIR, { extensions: ['rally'] });

  it('adds an intent that reads its own report, and the seats that score it use it', () => {
    let taken = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { log } = measure(project.registry, project.scenarios['worg-vs-scout'], project.behaviors, seed);
      const shouts = entriesOf(log, 'intent').filter((entry) => (entry as { intent: string }).intent === 'rally');
      taken += shouts.length;
      // It is told how many it has left at the start of each of its turns and after it uses one, and nobody else is.
      const told = (log.filter((entry) => entry.t === 'observe' && (entry as { report: string }).report === 'rallying') as unknown as { agent: string; fields: { left: number } }[]);
      expect(told.every((entry) => ['worg', 'scout'].includes(entry.agent))).toBe(true);
      expect(told.some((entry) => entry.fields.left === 0)).toBe(shouts.length > 0);
    }
    expect(taken).toBeGreaterThan(0);
  });

  it('gives Temporary Hit Points to the creature and to each ally within 10 feet, on every side', () => {
    const spots: Record<string, [number, number, number]> = {
      west: [8, 10, 0], far: [12, 10, 0], north: [10, 8, 0], corner: [8, 12, 0], left: [7, 10, 0], above: [10, 10, 2], beyond: [13, 10, 0], outside: [10, 7, 0], high: [10, 10, 3],
    };
    const match = field([
      { id: 'a', side: 'red', at: [10, 10], fields: { hp: 5 } }, { id: 'b', side: 'blue', at: [11, 11] },
      ...Object.entries(spots).map(([id, at]) => ({ id, side: 'red', at, fields: at[2] > 0 ? { flySpeed: 30, hold: 'flying' } : {} })),
    ], { reg: project.registry, rolls: [4], space: { width: 20, height: 20, levels: 5 } });
    choose(match, 'a', 'rally', {});
    match.advance();
    const given = Object.keys(match.state.entities).filter((id) => match.state.entities[id].kind === 'creature' && fields(match, id).tempHp > 0);
    expect(given.sort()).toEqual(['a', 'above', 'corner', 'far', 'north', 'west']);
  });
});

describe('what a creature out of sight does unseen', () => {
  const GLAIVE = { id: 'glaive', kind: 'weapon', fields: { name: 'Glaive', dice: 1, die: 10, damageType: 'slashing', reach: 10 } };

  it('leaves the observer\'s memory of it as it was when it is defeated there', () => {
    /** The observer sees c, c is moved behind the wall, and then, in one run, c is defeated there. */
    const run = (defeated: boolean): CapturedDecision[] => {
      const match = new Match(t.registry, t.scenario([
        { id: 'a', seat: 'a', side: 'blue', at: [1, 2], wields: ['sword'] },
        { id: 'c', seat: 'c', side: 'red', at: [3, 4], wields: ['sword'] },
        { id: 'd', seat: 'd', side: 'red', at: [10, 2], wields: ['sword'] },
      ], { walled: true }), 1, { rolls: [20, 10, 1] });
      expect(agent(match)).toBe('a');
      expect(reportsOf(match, 'contact').map((contact) => contact.key)).toEqual(['a', 'c']);
      match.author('referee', [{ set: { id: 'c', field: 'pos', value: { x: 8, y: 2, z: 0 } } }]);
      choose(match, 'a', 'endTurn');
      if (defeated) match.author('referee', [{ set: { id: 'c', field: 'defeated', value: true } }]);
      const out: CapturedDecision[] = [];
      for (let decision = match.advance(); decision && out.length < 2; decision = match.advance()) {
        if (decision.agent !== 'a') { idle(match); continue; }
        out.push(captureDecision(match));
        choose(match, 'a', 'endTurn');
      }
      return out;
    };
    const alive = run(false);
    expect(alive).toHaveLength(2);
    expect((alive[0].request.recall as { contact: { key: string }[] }).contact.map((contact) => contact.key)).toContain('c');
    expect(firstDifference(alive, run(true))).toBeNull();
  });

  it('asks no Opportunity Attack of a foe that cannot see the mover leave its reach', () => {
    // The foe's glaive reaches 10 feet, across the rock between them. The mover goes first, and steps away.
    const match = new Match(t.registry, t.scenario([
      { id: 'm', seat: 'm', side: 'blue', at: [4, 2], wields: ['sword'] },
      { id: 'f', seat: 'f', side: 'red', at: [6, 2], wields: ['glaive'] },
    ], { walled: true, items: [GLAIVE] }), 1, { rolls: [20, 1] });
    expect(agent(match)).toBe('m');
    expect(reportsOf(match, 'contact').map((contact) => contact.key)).toEqual(['m']);
    choose(match, 'm', 'move', { to: { x: 3, y: 2, z: 0 } });
    // The mover is asked again, having moved, and the foe was never told who left.
    expect(agent(match)).toBe('m');
    expect(match.state.entities.m.fields.pos).toEqual({ x: 3, y: 2, z: 0 });
    expect(match.log.filter((entry) => entry.t === 'observe' && entry.report === 'leaving')).toEqual([]);
  });
});

describe('a behavior with no enemy in sight', () => {
  const BOW = { id: 'bow', kind: 'weapon', fields: { name: 'Bow', dice: 1, die: 6, damageType: 'piercing', ranged: true, range: 80, longRange: 320 } };

  it.each(['sniper', 'skirmisher', 'medic'])('goes to where it last saw one, though it could shoot that far (%s)', (name) => {
    // a sees c across open ground, and then c is moved behind the wall: a still has a clear line to where c was.
    const match = new Match(t.registry, t.scenario([
      { id: 'a', seat: 'a', side: 'blue', at: [0, 0], wields: ['bow'] },
      { id: 'c', seat: 'c', side: 'red', at: [4, 4], wields: ['sword'] },
    ], { walled: true, items: [BOW] }), 1, { rolls: [20, 1] });
    expect(agent(match)).toBe('a');
    match.author('referee', [{ set: { id: 'c', field: 'pos', value: { x: 10, y: 2, z: 0 } } }]);
    choose(match, 'a', 'endTurn');
    while (agent(match) !== 'a') idle(match);
    expect(reportsOf(match, 'contact').map((contact) => contact.key)).toEqual(['a']);
    const seat = new UtilitySeat(t.behaviors.byName.get(name)!);
    const far = () => { const { x, y } = match.state.entities.a.fields.pos as { x: number; y: number }; return Math.max(Math.abs(x - 4), Math.abs(y - 4)); };
    let closest = far();
    const from = closest;
    for (let i = 0; i < 6 && agent(match) === 'a'; i++) {
      const choice = seat.choose(match.request());
      expect(typeof choice).toBe('number');
      match.submit(choice as number);
      closest = Math.min(closest, far());
    }
    // It walked up to the place, found nobody there, and no longer thinks of it.
    expect(from).toBe(4);
    expect(closest).toBeLessThanOrEqual(1);
    expect((match.experience('a').recall.contact).map((contact) => contact.key)).not.toContain('c');
  });
});
