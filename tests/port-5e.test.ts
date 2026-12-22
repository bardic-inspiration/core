// The 5e slice port plays the rules format 3's does, and each creature acts on what it has been told: its own state, the
// creatures it can see, and what a reaction tells it (docs/format.md "The staged project"; "The ports"). The first half
// compares it with the original over a range of seeds, in lockstep, and says what differs and why. The second half
// plays a ward, an opportunity attack and a nested counter from a restore at their decisions, and pairs of matches that
// differ in one thing a creature cannot see.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileBehaviors, loadMap, loadScenario, Match, type Behaviors, type GameEvent, type Registry } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { readProject } from '../src/node.ts';
import { kit4, loadProject4, measure4, readRecords, STAGED_DIR, stagedRecords } from '../scripts/staged.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';
import { entriesOf, lockstep, pairOf } from './ports.ts';
import { choose } from './helpers.ts';

const NAME = 'dnd-5e-2024-slice';
const DIR = join(STAGED_DIR, 'rulesets', NAME);
const pair = pairOf(NAME);

// ---- Against format 3 ---------------------------------------------------------------------------------------------

type Cause = 'a resistance it has not seen' | 'a ward it cannot know of' | 'an enemy out of sight' | 'an ally out of sight' | 'a tie broken by key order';

interface Survey {
  scenario: string;
  seed: number;
  decisions: number;
  difference: unknown;
  taken: Record<string, number>;
  logs: { was: GameEvent[]; now: GameEvent[] };
  scores: { compared: number; differing: Partial<Record<Cause, number>>; unexplained: string[] };
}

const RUNS: [string, number][] = [['worg-vs-scout', 6], ['mage-duel', 4], ['pack-ambush', 3]];
const surveys: Survey[] = [];
let surveyed = false;

/** Plays each scenario in lockstep with format 3 over a range of seeds, once, and compares what each behavior scores. */
function survey(): Survey[] {
  if (surveyed) return surveys;
  surveyed = true;
  for (const [scenario, count] of RUNS) {
    for (let seed = 1; seed <= count; seed++) {
      const scores: Survey['scores'] = { compared: 0, differing: {}, unexplained: [] };
      const found = lockstep(pair, scenario, seed, {
        // Format 3 passes the acting creature, the roll that hit it and the spell cast as parameters, and a Counterspell
        // names the caster. Format 4 says each of these in a report.
        ignore: ['actor', 'total', 'casting', 'caster'],
        // Contacts are offered in key order, where format 3 offered creatures in the order they were made.
        unordered: true,
        each: ({ was, now, seat, leftOrder, rightOrder }) => {
          const named = (pair.shipped.scenarios[scenario] as { doc: { seats: Record<string, { behavior?: string }> } }).doc.seats[seat].behavior;
          if (!named) return;
          const decision = now.advance()!;
          const options = was.request().options;
          const before = was.request().scores(pair.shipped.behaviors.byName.get(named)!);
          const after = now.scores(pair.port.behaviors.byName.get(named)!, decision.seat, decision.options, decision.agent);
          const contacts = now.evidenceRequest().reports.contact;
          const kn = now.evidenceRequest().reports.known[0].fields;
          const alive = Object.entries(was.state.entities).filter(([, entity]) => entity.kind === 'creature' && !entity.fields.defeated);
          const sees = (side: (value: string) => boolean) => alive.filter(([, entity]) => side(entity.fields.side as string)).length
            - contacts.filter((contact) => side(contact.fields.side as string)).length;
          leftOrder.forEach((place, rank) => {
            scores.compared++;
            const [a, b] = [before[place], after[rightOrder[rank]]];
            if (a === b) return;
            const option = options[place];
            const spell = option.params.spell === undefined ? undefined : was.state.entities[option.params.spell as string]?.fields;
            const resisted = (id: string) => ((was.state.entities[id]?.fields.resists ?? []) as string[]).includes(spell?.damageType as string);
            let cause: Cause | undefined;
            if (option.intent === 'cast' && spell?.form === 'darts') cause = 'a ward it cannot know of';
            else if (option.intent === 'cast' && resisted(option.params.target as string)) cause = 'a resistance it has not seen';
            else if (option.intent === 'castAt' && alive.some(([id]) => resisted(id))) cause = 'a resistance it has not seen';
            else if (sees((side) => side !== kn.side) > 0) cause = 'an enemy out of sight';
            else if (sees((side) => side === kn.side) > 0) cause = 'an ally out of sight';
            // `sortBy` keeps the order it is given for equal keys: creation order in format 3, key order here.
            else if (['defender', 'packHunter'].includes(named) && option.intent === 'move') cause = 'a tie broken by key order';
            if (cause) scores.differing[cause] = (scores.differing[cause] ?? 0) + 1;
            else scores.unexplained.push(`${scenario}#${seed} ${named} ${JSON.stringify(option)}: ${a} -> ${b}`);
          });
        },
      });
      surveys.push({ scenario, seed, decisions: found.decisions, difference: found.difference, taken: found.taken, logs: found.logs, scores });
    }
  }
  return surveys;
}

describe('the 5e slice in format 4, against format 3', () => {
  it('offers the same moves at every position, in every scenario, over a range of seeds', () => {
    const taken: Record<string, number> = {};
    let decisions = 0;
    for (const run of survey()) {
      expect(run.difference).toBeNull();
      decisions += run.decisions;
      for (const [intent, n] of Object.entries(run.taken)) taken[intent] = (taken[intent] ?? 0) + n;
    }
    expect(decisions).toBeGreaterThan(6000);
    // The comparison reached every kind of reaction, and the spells.
    for (const intent of ['attack', 'cast', 'castAt', 'castStep', 'move', 'opportunityAttack', 'castWard', 'counterspell']) {
      expect(taken[intent] ?? 0, `${intent} in ${JSON.stringify(taken)}`).toBeGreaterThan(0);
    }
  }, 600000);

  it('rolls the same dice, and writes the same to the creatures, the ground and the end', () => {
    for (const run of survey()) {
      const creatures = new Set((pair.shipped.scenarios[run.scenario].doc.entities ?? []).filter((entity) => entity.kind === 'creature').map((entity) => entity.id));
      const writes = (log: GameEvent[]) => entriesOf(log, 'set').filter((entry) => creatures.has((entry as { id: string }).id));
      expect(entriesOf(run.logs.now, 'roll')).toEqual(entriesOf(run.logs.was, 'roll'));
      expect(writes(run.logs.now)).toEqual(writes(run.logs.was));
      expect(entriesOf(run.logs.now, 'ground')).toEqual(entriesOf(run.logs.was, 'ground'));
      expect(entriesOf(run.logs.now, 'end', ['seq'])).toEqual(entriesOf(run.logs.was, 'end', ['seq']));
      // What lasts is made and unmade the same; only the ids differ, since format 3 counted the wounds and castings it made.
      const lasting = (log: GameEvent[]) => entriesOf(log, 'create', ['id']).filter((entry) => ['effect', 'exposure'].includes((entry as { kind: string }).kind));
      expect(lasting(run.logs.now)).toEqual(lasting(run.logs.was));
    }
  }, 600000);

  it('makes no entity for damage or a spell in flight, where format 3 made a `wound` and a `casting`', () => {
    for (const run of survey()) {
      const kinds = (log: GameEvent[]) => new Set(entriesOf(log, 'create').map((entry) => (entry as { kind: string }).kind));
      expect(kinds(run.logs.now).has('wound')).toBe(false);
      expect(kinds(run.logs.now).has('casting')).toBe(false);
    }
    expect([...pair.port.registry.kinds.keys()].filter((kind) => ['wound', 'casting'].includes(kind))).toEqual([]);
    expect(pair.port.registry.signals.get('wound.incoming')!.returns.get('amount')).toBeDefined();
    expect(pair.port.registry.signals.get('spell.cast')!.returns.get('countered')).toBeDefined();
    // Format 3 made some of each.
    const made = survey().flatMap((run) => entriesOf(run.logs.was, 'create').map((entry) => (entry as { kind: string }).kind));
    expect(made).toContain('wound');
    expect(made).toContain('casting');
  }, 600000);

  it('scores the same everywhere a creature could know what format 3 read, and differs only for what it could not', () => {
    const differing: Partial<Record<Cause, number>> = {};
    let compared = 0;
    for (const run of survey()) {
      expect(run.scores.unexplained).toEqual([]);
      compared += run.scores.compared;
      for (const [cause, n] of Object.entries(run.scores.differing)) differing[cause as Cause] = (differing[cause as Cause] ?? 0) + n;
    }
    expect(compared).toBeGreaterThan(60000);
    // Every cause is real: some score is different because of it.
    for (const cause of ['a resistance it has not seen', 'a ward it cannot know of', 'an enemy out of sight', 'an ally out of sight', 'a tie broken by key order'] as Cause[]) {
      expect(differing[cause], cause).toBeGreaterThan(0);
    }
    // And it is a small part of what is scored.
    expect(Object.values(differing).reduce((sum, n) => sum + n!, 0) / compared).toBeLessThan(0.1);
  }, 600000);
});

describe('the 5e slice, as recorded', () => {
  const records = [...readRecords(stagedRecords()).values()].filter((record) => record.ruleset === NAME);

  it('has a record for every scenario and seed, and every match ends', () => {
    expect(records).toHaveLength(120);
    for (const scenario of ['mage-duel', 'pack-ambush', 'worg-vs-scout']) {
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
  { id: 'sword', kind: 'weapon', fields: { name: 'Sword', ability: 'str', dice: 1, die: 8, damageType: 'slashing' } },
  { id: 'fire-bolt', kind: 'spell', fields: { name: 'Fire Bolt', level: 0, form: 'attack', range: 120, dice: 2, die: 10, damageType: 'fire' } },
  { id: 'magic-missile', kind: 'spell', fields: { name: 'Magic Missile', level: 1, form: 'darts', range: 120, count: 3, countPerLevel: 1, dice: 1, die: 4, flat: 1, damageType: 'force' } },
  { id: 'shield', kind: 'spell', fields: { name: 'Shield', level: 1, form: 'ward', time: 'reaction' } },
  { id: 'counterspell', kind: 'spell', fields: { name: 'Counterspell', level: 3, form: 'counter', time: 'reaction', range: 60, save: 'con' } },
];

const BASE = { size: 'medium', cr: '1', ac: 10, hitDice: 4, speed: 30, ability: { str: 16, dex: 10, con: 10, int: 16, wis: 10, cha: 10 } };

interface Table {
  registry: Registry;
  behaviors: Behaviors;
  /** A scenario of these creatures, on open ground or behind a wall of rock at x = 5. */
  scenario: (who: Who[], options?: { walled?: boolean; behaviors?: Record<string, string> }) => ReturnType<typeof loadScenario>;
}

function table(): Table {
  const docs = readProject(DIR);
  const registry = compileFormat4({ kit: kit4(), base: docs.ruleset, extensions: [] });
  const behaviors = compileBehaviors(registry, [docs.behaviors.default as never]);
  const wall = {
    format: 4, map: { id: 'wall' }, ruleset: { id: NAME, version: '0.6.0' }, legend: { '.': {}, '#': { terrain: 'rock' } },
    rows: Array.from({ length: 5 }, () => '.....#......'),
  };
  loadMap(registry, wall as never);
  return {
    registry, behaviors,
    scenario: (who, options = {}) => loadScenario(registry, {
      format: 4, scenario: { id: 'test' }, ruleset: { id: NAME, version: '0.6.0' },
      seats: { ...Object.fromEntries(who.map((one) => [one.seat, options.behaviors?.[one.seat] ? { behavior: options.behaviors[one.seat] } : {}])), referee: { referee: true } },
      ...(options.walled ? { map: 'wall' } : { space: { width: 12, height: 5 } }),
      entities: [
        ...who.map((one) => ({ id: one.id, kind: 'creature', fields: { name: one.id, seat: one.seat, side: one.side, ...BASE, pos: one.at, ...one.fields } })),
        ...ITEMS,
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

const reportsOf = (match: Match, name: string) => match.evidenceRequest().reports[name] as { key: string; fields: Record<string, unknown> }[];
const optionsOf = (match: Match) => match.evidenceRequest().options.map((option) => `${option.intent}${JSON.stringify(option.params)}`);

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
    expect(reportsOf(match, 'incoming')).toEqual([{ key: 'hit', fields: { total: 17 } }]);
    expect(reportsOf(match, 'contact').map((contact) => contact.key)).toEqual(['s', 'w']);
    expect(reportsOf(match, 'me')[0].fields).toMatchObject({ wardReady: true, armorClass: 10, slotLevels: [1], reaction: 1 });
    expect(optionsOf(match)).toEqual(['castWard{"spell":"shield","slot":1}', 'holdReaction{}']);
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
  const walk = (match: Match, to: { x: number; y: number }[]): void => {
    for (const step of to) choose(match, 'm', 'move', { to: step });
  };
  const play = (): Match => {
    const match = new Match(t.registry, t.scenario([
      { id: 'm', seat: 'm', side: 'blue', at: [5, 2], wields: ['sword'] },
      { id: 'f', seat: 'f', side: 'red', at: [2, 2], wields: ['sword'] },
    ]), 1, { rolls: [1, 20] });
    choose(match, 'f', 'endTurn');
    walk(match, [{ x: 4, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }]);
    return match;
  };

  it('asks the foe about the mover as it is now, not as the foe last saw it', () => {
    const match = play();
    expect(agent(match)).toBe('f');
    expect(reportsOf(match, 'leaving')).toEqual([{ key: 'leaving', fields: { who: 'm' } }]);
    // The mover is next to the foe, one step into its reach: not at x = 5, where the foe last saw it.
    expect(reportsOf(match, 'contact').find((contact) => contact.key === 'm')!.fields).toMatchObject({ pos: { x: 3, y: 2 }, side: 'blue' });
    expect(optionsOf(match)).toEqual(['opportunityAttack{"target":"m","weapon":"sword"}', 'holdReaction{}']);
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
    expect(optionsOf(first)).toEqual(['counterspell{"caster":"ember","spell":"counterspell","slot":3}', 'holdReaction{}']);
    choose(first, 'rime', 'counterspell', { caster: 'ember', spell: 'counterspell', slot: 3 });
    // And now Ember, who is told of Rime's Counterspell, which is level 3.
    expect(agent(first)).toBe('ember');
    expect(reportsOf(first, 'casting')).toEqual([{ key: 'casting', fields: { caster: 'rime', level: 3 } }]);
    expect(optionsOf(first)).toEqual(['counterspell{"caster":"rime","spell":"counterspell","slot":3}', 'holdReaction{}']);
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

describe('a creature it cannot see', () => {
  const OBSERVER: Who = { id: 'a', seat: 'a', side: 'blue', at: [1, 2], wields: ['sword'] };
  const FOE: Who = { id: 'b', seat: 'b', side: 'red', at: [3, 2], wields: ['sword'] };
  const plan: [string, Record<string, unknown>?][] = [['move', { to: { x: 1, y: 1 } }], ['endTurn'], ['move', { to: { x: 1, y: 2 } }], ['endTurn']];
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
      { fields: { hitDice: 12, ac: 18, hp: 3 } },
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
    const found = firstDifference(hidden.seen, shown.seen)!;
    expect(found.index).toBe(0);
    expect(found.path[0]).toBe('request');
    expect(found.path[2]).toBe('contact');
    expect((shown.seen[0].request.reports as { contact: { key: string }[] }).contact.map((contact) => contact.key)).toEqual(['a', 'b', 'c']);
    // What it last saw is recalled, once a creature has gone from sight; the one behind the wall was never seen.
    expect((hidden.seen[0].request.recall as { contact: { key: string }[] }).contact.map((contact) => contact.key)).toEqual(['a', 'b']);
    expect((shown.seen[0].request.recall as { contact: { key: string }[] }).contact.map((contact) => contact.key)).toEqual(['a', 'b', 'c']);
  });
});

describe('a fact it has not been told', () => {
  const CASTER: Who = { id: 'a', seat: 'a', side: 'blue', at: [1, 2], knows: ['fire-bolt', 'magic-missile'] };
  const sturdy = { ac: 5, hitDice: 8 };
  const target = (change: Partial<Who>): Who => ({ id: 'b', seat: 'b', side: 'red', at: [4, 2], fields: sturdy, ...change });
  const plan: [string, Record<string, unknown>?][] = [
    ['cast', { spell: 'fire-bolt', slot: 0, target: 'b' }], ['endTurn'],
    ['cast', { spell: 'magic-missile', slot: 1, target: 'b' }], ['endTurn'],
  ];
  const run = (change: Partial<Who>) => seen([{ ...CASTER, fields: { slots: { 1: 3 } } }, target(change)], 'a', plan, { behaviors: { a: 'artillery' }, decisions: 6 });

  it('gives the caster equal requests and scores whatever the target resists, can ward with, or has left', () => {
    const plain = run({});
    expect(plain.seen.length).toBeGreaterThanOrEqual(5);
    // The bolt hits, so the caster has seen what the target does: hit points go down.
    expect((plain.seen[1].request.reports as { contact: { fields: { hp: number } }[] }).contact.find((c) => (c as unknown as { key: string }).key === 'b')!.fields.hp).toBeLessThan(
      (plain.seen[0].request.reports as { contact: { fields: { hp: number } }[] }).contact.find((c) => (c as unknown as { key: string }).key === 'b')!.fields.hp);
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
    const plain = run({});
    const resisting = run({ fields: { ...sturdy, resists: ['fire'] } });
    const found = firstDifference(plain.seen, resisting.seen)!;
    // Nothing differs at the first decision, or before the bolt lands: the next decision is the first to see it.
    expect(found.index).toBe(1);
    expect(plain.seen.every((one) => (one.request.reports as { resist: unknown[] }).resist.length === 0)).toBe(true);
    expect(resisting.seen[0].request.reports).toEqual(plain.seen[0].request.reports);
    expect((resisting.seen[1].request.reports as { resist: unknown[] }).resist).toEqual([{ key: 'b/fire', fields: { damageType: 'fire' } }]);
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

describe('the Second Wind extension', () => {
  const project = loadProject4(DIR, { extensions: ['second-wind'] });

  it('adds an intent that reads its own report, and the seats that score it use it', () => {
    let taken = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { log } = measure4(project.registry, project.scenarios['worg-vs-scout'], project.behaviors, seed);
      const winds = entriesOf(log, 'intent').filter((entry) => (entry as { intent: string }).intent === 'secondWind');
      taken += winds.length;
      // It is told how many it has left at the start of each of its turns and after it uses one, and nobody else is.
      const told = (log.filter((entry) => entry.t === 'observe' && (entry as { report: string }).report === 'wind') as unknown as { agent: string; fields: { left: number } }[]);
      expect(told.every((entry) => ['worg', 'scout'].includes(entry.agent))).toBe(true);
      expect(told.some((entry) => entry.fields.left === 0)).toBe(winds.length > 0);
    }
    expect(taken).toBeGreaterThan(0);
  });
});
