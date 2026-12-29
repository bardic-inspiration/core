// The format 5 log is the full record of play and evidence: replay and verify
// a match from its log alone, and stop at the first entry that differs.

import { describe, expect, it } from 'vitest';
import {
  compileBehaviors, fold, fork, hashLog, hashScenario, loadScenario as loadScenarioWith, Match, replay, RuleError, summarize,
  type GameEvent, type Registry, type Scenario, compile } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { compileWith, loadScenario, tiny, tinyScenario } from './helpers.ts';
import { compile as compileTill, debit, scenarioDoc as tillScenario } from './fixtures/till.ts';


/** Two scouts that report, charge by a ranged amount, are told and told to forget, and a stop scheduled by label. */
const ruleset = (): any => ({
  format: 5,
  ruleset: { id: 'logged', version: '1.0.0' },
  kinds: { scout: { agent: { seat: 'owner' }, fields: { owner: 'seat', pride: { type: 'int', default: 1 } } } },
  reports: { here: { fields: { pride: 'int' } }, tip: { fields: { text: 'string' } } },
  signals: { noise: {} },
  reactions: [{ on: 'noise', do: [{ set: { 'game.heard': 'game.heard + 1' } }] }],
  globals: { heard: { type: 'int', default: 0 } },
  intents: {
    wait: { actor: 'scout', effects: [{ emit: 'noise' }] },
    charge: {
      actor: 'scout',
      params: { power: { type: 'int', range: { min: '1', max: '3' } } },
      effects: [{ set: { 'actor.pride': 'actor.pride + power' } }],
    },
  },
  flow: [{
    while: 'true',
    do: [
      { each: 'c', in: 'all.scout', do: [
        { observe: { to: 'c', report: 'here', key: "'me'", with: { pride: 'c.pride' } } },
        { observe: { to: 'c', report: 'tip', key: "'old'", with: { text: "'cold'" } } },
        { replaceMemory: { to: 'c', report: 'tip', key: "'old'", with: { text: "'warm'" } } },
        { prompt: { agent: 'c', offer: ['wait', 'charge'] } },
        { withdraw: { to: 'c', report: 'here', key: "'me'" } },
        { forget: { to: 'c', report: 'tip', key: "'old'" } },
      ] },
      { evaluateEnd: 'round' },
    ],
  }],
});

const scenarioDoc = (at = 'round'): any => ({
  format: 5, scenario: { id: 'pair' }, ruleset: { id: 'logged', version: '1.0.0' },
  seats: { a: {}, b: {}, ref: { referee: true } },
  entities: [
    { id: 's1', kind: 'scout', fields: { owner: 'a' } },
    { id: 's2', kind: 'scout', fields: { owner: 'b' } },
  ],
  end: [{ at, when: 'all.scout.exists(s, s.pride >= 6)', outcome: { winner: "'someone'" } }],
  limits: { maxDecisions: 30 },
});

const registry: Registry = compile({ kit: standardKit, base: ruleset(), extensions: [] });
const load = (at?: string): Scenario => loadScenarioWith(registry, scenarioDoc(at));

/** Plays the match through, taking each decision by a draw from its seat's stream. */
const play = (seed = 'seed'): Match => {
  const match = new Match(registry, load(), seed);
  for (let decision = match.advance(); decision; decision = match.advance()) {
    const index = match.pick(decision.options.length);
    const option = decision.options[index];
    match.submit(index, option.ranges ? { power: 1 + (index % 3) } : undefined);
  }
  return match;
};

/** The same match with the referee changing a scout while a decision is pending. */
const refereed = (): Match => {
  const match = new Match(registry, load(), 'refereed');
  match.advance();
  match.author('ref', [{ set: { id: 's1', field: 'pride', value: 4 } }]);
  for (let decision = match.advance(); decision; decision = match.advance()) match.submit(0);
  return match;
};

const diverged = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    expect((error as RuleError).code).toBe('diverged');
    return (error as RuleError).message;
  }
  throw new Error('expected a divergence');
};

describe('the seed entry', () => {
  it('stamps format 5 with the rule, map and scenario metadata', () => {
    const [seed] = play().log;
    expect(seed).toMatchObject({
      t: 'seed', seed: 'seed', format: 5, ruleset: { id: 'logged', version: '1.0.0' }, extensions: [], mapHash: null, scenarioHash: hashScenario(load()),
    });
  });

  it.each([3, 4])('is refused by a format %i log', (format) => {
    const log = structuredClone(play().log);
    (log[0] as any).format = format;
    expect(diverged(() => replay(registry, load(), log))).toContain(`format (log has ${format}, running 5)`);
  });

  it('hashes the end schedules of a scenario', () => {
    expect(hashScenario(load('round'))).not.toBe(hashScenario(loadScenarioWith(registry, { ...scenarioDoc(), end: [{ when: 'all.scout.exists(s, s.pride >= 6)', outcome: { winner: "'someone'" } }] })));
    const other = compile({ kit: standardKit, base: ((): any => { const d = ruleset(); d.flow[0].do[1] = { evaluateEnd: 'later' }; return d; })(), extensions: [] });
    const later = loadScenarioWith(other, scenarioDoc('later'));
    expect(hashScenario(later)).not.toBe(hashScenario(load('round')));
    const log = play().log;
    expect(diverged(() => replay(registry, later, log))).toMatch(/scenarioHash/);
  });
});

describe('what a format 5 log holds', () => {
  it('has no perceive or checkpoint entry, and a state with no action memory or checkpoint counters', () => {
    const match = play();
    expect(match.log.some((entry) => ['perceive', 'checkpoint'].includes(entry.t))).toBe(false);
    for (const key of ['memory', 'checkpoints', 'checkpointsByLabel']) {
      expect(Object.hasOwn(match.state, key)).toBe(false);
      expect(Object.hasOwn(fold(match.log), key)).toBe(false);
    }
    const types = new Set(match.log.map((entry) => entry.t));
    for (const tag of ['observe', 'withdraw', 'memory', 'signal', 'intent']) expect(types.has(tag as GameEvent['t'])).toBe(true);
  });

  it('records an intent with its seat, agent, selection, ranged values, option count, draw position and cause', () => {
    const match = play();
    const intents = match.log.filter((entry) => entry.t === 'intent');
    const charge = intents.find((entry) => entry.intent === 'charge')!;
    expect(charge).toMatchObject({ t: 'intent', seat: expect.any(String), agent: expect.any(String), params: { power: expect.any(Number) }, ranged: true, of: 2, rng: expect.any(Number) });
    const wait = intents.find((entry) => entry.intent === 'wait')!;
    expect(wait).toMatchObject({ params: {}, of: 2, rng: expect.any(Number) });
    expect(wait).not.toHaveProperty('ranged');
    const signal = match.log.find((entry) => entry.t === 'signal')!;
    expect(signal.cause).toBe(match.log.find((entry) => entry.t === 'intent' && entry.intent === 'wait')!.seq);
    // The writes an intent's effects make point back at it.
    const set = match.log.find((entry) => entry.t === 'set')!;
    expect(set.cause).toBe(match.log.filter((entry) => entry.t === 'intent' && entry.intent === 'charge')[0].seq);
  });

  it('folds to the match state at every prefix, the empty one included, with nothing but the log', () => {
    // The state wherever the match stops, which is before and after each change of evidence: a report and a recall
    // edit are made before each decision, and withdrawn and forgotten after it.
    const match = new Match(registry, load(), 'seed');
    const stops: { length: number; state: unknown }[] = [];
    const stop = () => stops.push({ length: match.log.length, state: structuredClone(match.state) });
    stop();
    for (let decision = match.advance(); decision; decision = match.advance()) {
      stop();
      const index = match.pick(decision.options.length);
      match.submit(index, decision.options[index].ranges ? { power: 1 + (index % 3) } : undefined);
      stop();
    }
    stop();
    expect(new Set(stops.map(({ length }) => length)).size).toBeGreaterThan(10);
    for (const { length, state } of stops) expect(fold(match.log.slice(0, length))).toEqual(state);
    expect(fold([])).toEqual({ ...fold([]), experience: {} });
    expect(Object.hasOwn(fold([]), 'memory')).toBe(false);
    // Every prefix folds, and holds what its last entry says the agent has.
    for (let length = 1; length <= match.log.length; length++) {
      const entry = match.log[length - 1];
      const state = fold(match.log.slice(0, length));
      if (entry.t === 'observe') expect(state.experience[entry.agent][entry.report][entry.key].current!.fields).toEqual(entry.fields);
      if (entry.t === 'withdraw') expect(state.experience[entry.agent]?.[entry.report]?.[entry.key!]?.current).toBeUndefined();
      if (entry.t === 'memory' && entry.op === 'forget') expect(state.experience[entry.agent]?.[entry.report]?.[entry.key!]?.edit).toEqual({});
    }
    expect(fold(match.log)).toEqual(match.state);
    const held = match.log.map((_, length) => fold(match.log.slice(0, length + 1)).experience);
    expect(held.some((experience) => Object.keys(experience).length > 0)).toBe(true);
  });

  it('refuses an entry of a kind format 5 has not, such as a checkpoint, in fold and in replay', () => {
    const log = structuredClone(play().log);
    log.splice(3, 0, { t: 'checkpoint', label: 'x', count: 1, seq: 3 } as unknown as GameEvent);
    expect(() => fold(log)).toThrow(RuleError);
    expect(diverged(() => replay(registry, load(), log))).toMatch(/entry 3/);
  });

  it('is summarized by its event tags, with no checkpoint counters', () => {
    const match = play();
    const record = summarize(registry, load(), match.log);
    expect(record.byType).toMatchObject({ observe: expect.any(Number), withdraw: expect.any(Number), memory: expect.any(Number), signal: expect.any(Number) });
    expect(Object.keys(record.byType)).not.toContain('perceive');
    expect(Object.keys(record.byType)).not.toContain('checkpoint');
    expect(JSON.stringify(record)).not.toMatch(/checkpoint/);
    expect(record.logHash).toBe(hashLog(match.log));
  });

  it('hashes all the evidence', () => {
    const log = structuredClone(play().log);
    const hash = hashLog(log);
    for (const [index, entry] of log.entries()) {
      if (!['observe', 'withdraw', 'memory'].includes(entry.t)) continue;
      const changed = structuredClone(log);
      (changed[index] as any).agent = 'someone-else';
      expect(hashLog(changed)).not.toBe(hash);
    }
  });
});

/** Every single-field change to `entry`: each field altered, removed, and a new one added. */
const changes = (entry: GameEvent): [string, GameEvent][] => {
  const out: [string, GameEvent][] = [];
  const record = entry as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const value = record[key];
    const alter = typeof value === 'number' ? value + 1 : typeof value === 'string' ? `${value}!` : typeof value === 'boolean' ? !value
      : Array.isArray(value) ? [...value, 'extra'] : value !== null && typeof value === 'object' ? { ...(value as object), extra: 1 } : 'set';
    out.push([`${key} changed`, { ...record, [key]: alter } as unknown as GameEvent]);
    const { [key]: _gone, ...rest } = record;
    out.push([`${key} removed`, rest as unknown as GameEvent]);
  }
  out.push(['a field added', { ...record, extra: true } as unknown as GameEvent]);
  return out;
};

describe('replay', () => {
  it('needs only the log, the rules and the scenario: no behavior set, no driver', () => {
    const match = play();
    const replayed = replay(registry, load(), match.log);
    expect(replayed.log).toEqual(match.log);
    expect(replayed.state).toEqual(match.state);
    expect(compileBehaviors).toBeDefined();
  });

  it('replays a match a referee changed, through to the same log', () => {
    const match = refereed();
    expect(replay(registry, load(), match.log).log).toEqual(match.log);
  });

  for (const [name, make] of [['a played match', play], ['a refereed match', refereed]] as const) {
    it(`stops at the first entry that differs, for any one field of any entry of ${name}`, () => {
      const log = make().log;
      let tried = 0;
      for (const [index, entry] of log.entries()) {
        for (const [what, changed] of changes(entry)) {
          // A compatible version may differ in the seed; the rest of the seed may not.
          if (index === 0 && /^(core|ruleset|extensions)\b/.test(what) && !/removed/.test(what)) continue;
          // The draw position is the seat driver's, which replay does not have: a decision without one has drawn nothing to check.
          if (entry.t === 'intent' && /^rng/.test(what)) continue;
          const edited = log.map((other, at) => (at === index ? changed : other));
          let message: string;
          try { message = diverged(() => replay(registry, load(), edited)); } catch (e) { throw new Error(`${entry.t} at ${index}, ${what}: ${(e as Error).message}`); }
          // The replay names the entry that differs, and no earlier one.
          const named = /entry (\d+)/.exec(message);
          expect(named, `${entry.t} at ${index}, ${what}: ${message}`).not.toBeNull();
          // What a decision chose in range and what a referee authored are what replay re-submits: a legal change
          // to either shows at the first entry it changes.
          const input = (entry.t === 'intent' && /^(rng|params)/.test(what)) || (typeof (entry as any).by === 'string' && !/^(t|seq|by|cause|pending)\b/.test(what));
          if (input) expect(Number(named![1]), `${entry.t} at ${index}, ${what}: ${message}`).toBeGreaterThanOrEqual(index);
          else expect(Number(named![1]), `${entry.t} at ${index}, ${what}: ${message}`).toBe(index);
          tried += 1;
        }
      }
      expect(tried).toBeGreaterThan(log.length * 3);
    });
  }

  it('fails a changed receipt at its own entry', () => {
    const log = structuredClone(play().log);
    const at = log.findIndex((entry) => entry.t === 'observe' && entry.report === 'here');
    (log[at] as any).fields = { pride: 99 };
    expect(diverged(() => replay(registry, load(), log))).toMatch(new RegExp(`entry ${at}\\b`));
  });

  it('refuses an entry swapped with its neighbour, and one dropped or added', () => {
    const log = play().log;
    const swapped = structuredClone(log);
    [swapped[3], swapped[4]] = [swapped[4], swapped[3]];
    expect(diverged(() => replay(registry, load(), swapped))).toMatch(/entry 3\b/);
    const dropped = log.filter((_, index) => index !== 5);
    expect(diverged(() => replay(registry, load(), dropped))).toMatch(/entry 5\b/);
    const extra = [...log, { ...log[log.length - 1], seq: log.length }];
    expect(diverged(() => replay(registry, load(), extra))).toMatch(/entry \d+/);
  });
});

describe('replaying what a referee authored at a pending decision', () => {
  // A token over 50 has nothing to choose, so its prompt is passed over and `advance` logs nothing on the way.
  const rules = compileWith((() => {
    const doc = tiny();
    doc.intents.bump.gate = 'actor.value < 50';
    doc.kinds.token.public = true;
    doc.kinds.token.fields = { owner: { type: 'seat', public: true }, color: { type: 'color', public: true }, value: { type: 'int', default: 1, public: true } };
    const round = { each: 't', in: 'all.token', do: [{ prompt: { agent: 't', offer: ['bump'] } }] };
    doc.flow = [{ set: { 'game.turns': '10' } }, round, round];
    return doc;
  })());
  const scenario = loadScenario(rules, { ...tinyScenario(), seats: { a: {}, b: {}, ref: { referee: true } }, end: [{ when: 'game.turns == 10 && all.token.all(t, t.value == 7)', outcome: {} }] });
  const value = (id: string, to: number) => ({ set: { id, field: 'value', value: to } });
  const marks = (match: Match) => match.log.filter((entry) => entry.by !== undefined).map((entry) => entry.pending === true);
  const start = () => {
    const match = new Match(rules, scenario, 'seed');
    expect(match.advance()!.agent).toBe('t1');
    return match;
  };
  /** Two batches of two changes, at the prompts of `t1` and `t2`, with nothing logged between them. */
  const twoPrompts = () => {
    const match = start();
    const snapshots = [match.snapshot()];
    match.author('ref', [value('t2', 5), value('t1', 60)]);
    snapshots.push(match.snapshot());
    const between = match.log.length;
    expect(match.advance()!.agent).toBe('t2');
    expect(match.log).toHaveLength(between);
    snapshots.push(match.snapshot());
    match.author('ref', [value('t1', 1), value('t2', 6)]);
    snapshots.push(match.snapshot());
    expect(match.advance()!.agent).toBe('t2');
    match.submit(0);
    return { match, snapshots, between };
  };
  const finish = (match: Match) => {
    for (let decision = match.advance(); decision; decision = match.advance()) match.submit(0);
    return match;
  };

  it('marks the first entry of each batch, and no other', () => {
    expect(marks(twoPrompts().match)).toEqual([true, false, true, false]);
  });

  it('makes each batch again at its own prompt, though nothing was logged between them', () => {
    const { match, snapshots, between } = twoPrompts();
    const choice = match.log.findIndex((entry) => entry.t === 'intent');
    const log = structuredClone(match.log);
    finish(match);
    for (const from of [undefined, ...snapshots]) {
      expect(replay(rules, scenario, log, { from }).log).toEqual(log);
      const whole = replay(rules, scenario, match.log, { from });
      expect(whole.log).toEqual(match.log);
      expect(whole.state).toEqual(match.state);
      const forked = fork(rules, scenario, match.log, choice, { from });
      expect(forked.advance()!.agent).toBe('t2');
      expect(finish(forked).log).toEqual(match.log);
    }
    // Stopping before the second batch leaves the match between the two.
    const stopped = replay(rules, scenario, match.log, { until: between });
    expect(stopped.log).toEqual(match.log.slice(0, between));
    expect(stopped.advance()!.agent).toBe('t2');
    // Stopping inside it makes the part of it that comes before.
    expect(replay(rules, scenario, match.log, { until: between + 1 }).log).toEqual(match.log.slice(0, between + 1));
  });

  it('makes batches with no advance between them again, to the same match', () => {
    const match = start();
    match.author('ref', [value('t1', 60)]);
    match.author('ref', [value('t1', 3), value('t2', 4)]);
    expect(marks(match)).toEqual([true, false, false]);
    finish(match);
    expect(replay(rules, scenario, match.log).log).toEqual(match.log);
    expect(replay(rules, scenario, match.log).state).toEqual(match.state);

    // The second of three ends the match, so the third is refused and the `end` closes the log.
    const ended = start();
    ended.author('ref', [value('t1', 7)]);
    ended.author('ref', [value('t2', 7)]);
    expect(() => ended.author('ref', [value('t2', 8)])).toThrow(/has ended/);
    expect(ended.log.at(-1)!.t).toBe('end');
    expect(replay(rules, scenario, ended.log).log).toEqual(ended.log);
  });

  it('makes a batch again at the prompt a ruling left', () => {
    const match = start();
    match.adjudicate('ref', 't2', 'bump', {});
    match.author('ref', [value('t1', 60), value('t2', 4)]);
    expect(match.advance()!.agent).toBe('t2');
    match.author('ref', [value('t1', 1), value('t2', 5)]);
    match.advance();
    match.adjudicate('ref', 't2', 'bump', {});
    expect(marks(match)).toEqual([true, false, false, true, false, true]);
    finish(match);
    expect(replay(rules, scenario, match.log).log).toEqual(match.log);
  });
});

describe('replaying a match a failed check stopped', () => {
  const rules = compileTill((doc) => {
    doc.intents.boom = { actor: 'till', effects: [debit, { set: { 'game.after': '1 / 0' } }] };
    doc.flow[0].do[0].prompt.offer.push('boom');
  });
  const scenario = loadScenario(rules, tillScenario());
  const errorOf = (run: () => unknown): RuleError => {
    try { run(); } catch (error) {
      expect(error).toBeInstanceOf(RuleError);
      return error as RuleError;
    }
    throw new Error('nothing was raised');
  };
  /** A match stopped after `act`, with the error that stopped it. */
  const stop = (act: (match: Match) => void) => {
    const match = new Match(rules, scenario, 'seed');
    match.advance();
    const before = match.snapshot();
    act(match);
    return { match, before, error: errorOf(() => match.advance()) };
  };
  const expectStopped = (match: Match, live: Match, error: RuleError) => {
    expect(match.log).toEqual(live.log);
    expect(match.state).toEqual(live.state);
    expect(match.snapshot()).toEqual(live.snapshot());
    for (const step of [
      () => match.advance(),
      () => match.author('ref', [{ set: { id: 'till1', field: 'pot', value: 5 } }]),
      () => match.adjudicate('ref', 'till1', 'shrug', {}),
    ]) expect(errorOf(step)).toMatchObject({ code: 'invalid-value', message: error.message });
  };

  for (const [name, act] of [
    ['settlement', (match: Match) => match.choose({ intent: 'short' })],
    ['a `validate`', (match: Match) => match.choose({ intent: 'check' })],
    ['the settlement of a ruling', (match: Match) => match.adjudicate('ref', 'till1', 'short', {})],
    ['the settlement of a ruling after a referee\'s change', (match: Match) => {
      match.author('ref', [{ set: { id: 'till1', field: 'stack', value: 9 } }, { set: { id: 'till1', field: 'pot', value: 1 } }]);
      match.adjudicate('ref', 'till1', 'short', {});
    }],
  ] as const) {
    it(`returns the stopped match when ${name} stopped it`, () => {
      const { match, before, error } = stop(act);
      expect(error.message).toMatch(/till must balance/);
      expectStopped(replay(rules, scenario, match.log), match, error);
      expectStopped(replay(rules, scenario, match.log, { from: before }), match, error);
      expectStopped(replay(rules, scenario, match.log, { from: match.snapshot() }), match, error);
    });
  }

  it('is refused when the log goes on past the stop', () => {
    const { match } = stop((live) => live.choose({ intent: 'short' }));
    const seq = match.log.length;
    for (const extra of [
      { t: 'global', field: 'after', value: 1, seq },
      { t: 'set', id: 'till1', field: 'pot', value: 5, seq, by: 'ref' },
      { t: 'set', id: 'till1', field: 'pot', value: 5, seq, by: 'ref', pending: true },
      { t: 'intent', seat: 'a', agent: 'till1', intent: 'shrug', params: {}, of: 1, seq },
    ] as GameEvent[]) {
      const log = [...match.log, extra];
      for (const from of [undefined, match.snapshot()]) {
        expect(diverged(() => replay(rules, scenario, log, { from }))).toMatch(new RegExp(`entry ${seq}\\b.*till must balance`));
      }
      // Up to the stop the log is what the rules write, and an entry they never reach is no decision to fork at.
      expect(replay(rules, scenario, log, { until: seq }).snapshot().stopped).toBeDefined();
      if (extra.t === 'intent') expect(diverged(() => fork(rules, scenario, log, seq))).toMatch(new RegExp(`entry ${seq}\\b`));
    }
  });

  it('is refused when an entry before the stop differs, or is missing', () => {
    const { match } = stop((live) => live.choose({ intent: 'short' }));
    const last = match.log.length - 1;
    const changed = match.log.map((entry, at) => (at === last ? { ...entry, value: 4 } as GameEvent : entry));
    expect(diverged(() => replay(rules, scenario, changed))).toMatch(new RegExp(`entry ${last}\\b`));
    // A log cut at the choice is one the rules have yet to act on: the next step writes the rest and stops.
    const cut = replay(rules, scenario, match.log.slice(0, last));
    expect(cut.snapshot().stopped).toBeUndefined();
    expect(errorOf(() => cut.advance()).message).toMatch(/till must balance/);
    expect(cut.log).toEqual(match.log);
  });

  it('raises the stop at the next step when nothing was written after the last entry', () => {
    const late = compileTill((doc) => { doc.flow[0].do = [{ set: { 't.stack': '9' } }, { prompt: { agent: 't', offer: ['shrug'] } }]; });
    const live = new Match(late, loadScenario(late, tillScenario()), 'seed');
    live.advance();
    live.choose({ intent: 'shrug' });
    const error = errorOf(() => live.advance());
    expect(live.log.at(-1)!.t).toBe('intent');
    const again = replay(late, live.scenario, live.log);
    expect(again.log).toEqual(live.log);
    expect(errorOf(() => again.advance())).toMatchObject({ code: 'invalid-value', message: error.message });
    expect(again.snapshot()).toEqual(live.snapshot());
  });

  it('is refused when what the rules raise is not a failed check', () => {
    const { match, error } = stop((live) => live.choose({ intent: 'boom' }));
    expect(match.snapshot().stopped).toBeUndefined();
    expect(diverged(() => replay(rules, scenario, match.log))).toContain(error.message);
  });
});
