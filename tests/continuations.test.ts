// Continuations: a format 5 match saved at a decision, restored or forked, plays on as the original would, and a
// snapshot that is not the match it claims to be is refused before anything runs.

import { describe, expect, it } from 'vitest';
import { fork, loadScenario, Match, replay, RuleError, type Registry, type Scenario, type Snapshot, compile as compileRuleset } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { compileWith, tiny, tinyScenario } from './helpers.ts';


/**
 * One mage who meets a figure, then strikes. The strike emits a hit whose amount comes back changed: a reaction
 * rolls a die, and asks the mage again whether it wards, which adds to the amount in flight.
 */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5,
    ruleset: { id: 'cont', version: '1.0.0' },
    globals: { dealt: { type: 'int', default: 0 }, which: { type: 'string', default: '' } },
    kinds: {
      mage: {
        public: true, agent: { seat: 'owner' }, fields: { owner: { type: 'seat', public: true }, hp: { type: 'int', default: 30, public: true } },
        checks: [{ that: 'self.hp >= 0', message: 'hp cannot be negative' }],
      },
      figure: { fields: { name: { type: 'string', default: 'figure' } } },
    },
    reports: { contact: { subject: 'figure', fields: { description: 'string' } } },
    signals: { hit: { params: { target: 'mage' }, returns: { amount: 'int' } } },
    reactions: [{
      on: 'hit',
      do: [
        { roll: { d: 6, as: 'r' } },
        { let: { amount: 'amount + r' } },
        { prompt: { agent: 'target', offer: ['ward', 'shrug'], as: { extra: 'n' }, default: { n: '0' } } },
        { let: { amount: 'amount + extra' } },
      ],
    }],
    intents: {
      point: {
        actor: 'mage',
        params: { mark: { type: 'string', contact: 'contact' } },
        effects: [{ each: 'who', in: 'targets(mark)', do: [{ set: { 'game.which': 'who.name' } }] }],
      },
      strike: {
        actor: 'mage',
        effects: [
          { emit: 'hit', with: { target: 'actor', amount: '10' }, as: { took: 'amount' } },
          { set: { 'game.dealt': 'took', 'actor.hp': 'actor.hp - took' } },
        ],
      },
      ward: { actor: 'mage', returns: { n: 'int' }, effects: [{ let: { n: '3' } }] },
      shrug: { actor: 'mage', returns: { n: 'int' }, effects: [{ let: { n: '0' } }] },
    },
    flow: [
      { let: { m: 'all.mage[0]', f: "all.figure.filter(x, x.id == 'f1')[0]" } },
      { observe: { to: 'm', report: 'contact', key: "'old'", subject: 'f', with: { description: "'a pilgrim'" } } },
      { prompt: { agent: 'm', offer: ['point', 'strike'] } },
      { prompt: { agent: 'm', offer: ['point', 'strike'] } },
    ],
  };
  change(doc);
  return doc;
};
const scenarioDoc = (): any => ({
  format: 5, scenario: { id: 'duel' }, ruleset: { id: 'cont', version: '1.0.0' }, seats: { a: {}, ref: { referee: true } },
  entities: [{ id: 'm1', kind: 'mage', fields: { owner: 'a' } }, { id: 'f1', kind: 'figure', fields: { name: 'Ada' } }],
  end: [{ when: 'false', outcome: {} }],
});
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });
const start = (change?: (doc: any) => void, rolls?: number[]): { registry: Registry; scenario: Scenario; match: Match } => {
  const registry = compile(change);
  const scenario = loadScenario(registry, scenarioDoc());
  return { registry, scenario, match: new Match(registry, scenario, 'seed', rolls ? { rolls } : undefined) };
};
const take = (match: Match, intent: string): void => {
  const decision = match.advance()!;
  match.submit(decision.options.findIndex((option) => option.intent === intent));
};
const refused = (run: () => unknown): RuleError => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    return error as RuleError;
  }
  throw new Error('expected a refusal');
};
const world = (match: Match) => JSON.stringify({ log: match.log, state: match.state, snapshot: match.snapshot() });

/** The match at the ward prompt inside the damage reaction: a value in flight, and a roll made. */
const inReaction = (rolls?: number[]) => {
  const run = start(undefined, rolls);
  take(run.match, 'strike');
  expect(run.match.advance()!.options.map((option) => option.intent)).toEqual(['ward', 'shrug']);
  return run;
};

describe('a snapshot', () => {
  it('is format 5 plain data, holding no driver object and no strategy cache', () => {
    const { match } = inReaction();
    const snapshot = match.snapshot();
    expect(snapshot.format).toBe(5);
    expect(Object.keys(snapshot).sort()).toEqual(['decisions', 'format', 'log', 'offered', 'seed', 'stack', 'state'].sort());
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });

  it('is never shared with the match it came from', () => {
    const { match } = inReaction();
    const snapshot = match.snapshot();
    snapshot.log.length = 0;
    expect(match.log.length).toBeGreaterThan(0);
  });
});

describe('restoring and forking inside a nested choice', () => {
  it('gives the original continuation inside the damage reaction, with a pending return value and a queued roll', () => {
    const { match, registry, scenario } = inReaction([4, 2]);
    const snapshot = match.snapshot();
    expect(snapshot.rolls).toEqual([2]);
    const restored = Match.restore(registry, scenario, snapshot);
    take(match, 'ward');
    take(restored, 'ward');
    match.advance();
    restored.advance();
    // 10 + the roll of 4 + the ward's 3.
    expect(match.state.game.dealt).toBe(17);
    expect(restored.state.game.dealt).toBe(17);
    expect(world(restored)).toBe(world(match));
  });

  it('gives it again from a fork, which starts from the snapshot or from the beginning', () => {
    const { match, registry, scenario } = inReaction([4, 2]);
    const snapshot = match.snapshot();
    take(match, 'ward');
    match.advance();
    const at = match.log.findIndex((entry) => entry.t === 'intent' && entry.intent === 'ward');
    for (const from of [undefined, snapshot]) {
      const branch = fork(registry, scenario, match.log, at, { from, rolls: from ? undefined : [2] });
      take(branch, 'ward');
      branch.advance();
      expect(branch.log).toEqual(match.log);
      expect(branch.state).toEqual(match.state);
    }
    const other = fork(registry, scenario, match.log, at, { from: snapshot });
    take(other, 'shrug');
    other.advance();
    expect(other.state.game.dealt).toBe(14);
    expect(match.state.game.dealt).toBe(17);
  });

  it('gives the original continuation after a seat draw that was not yet committed', () => {
    const { match, registry, scenario } = start();
    match.advance();
    const first = match.pick(1000);
    const snapshot = match.snapshot();
    expect(snapshot.drawn).toBeDefined();
    const restored = Match.restore(registry, scenario, snapshot);
    restored.advance();
    const second = match.pick(1000);
    expect(restored.pick(1000)).toBe(second);
    expect(second).not.toBe(first);
    take(match, 'strike');
    take(restored, 'strike');
    expect(world(restored)).toBe(world(match));
  });

  it('keeps the option\'s contact bindings through a restore, and refuses ones the log does not hold', () => {
    const { match, registry, scenario } = start();
    const decision = match.advance()!;
    const snapshot = match.snapshot();
    expect(snapshot.offered).toEqual(decision.options.map(() => null).map((_, i) => snapshot.offered![i]));
    expect(snapshot.offered!.some((bindings) => bindings && Object.keys(bindings).length > 0)).toBe(true);
    const restored = Match.restore(registry, scenario, snapshot);
    take(restored, 'point');
    restored.advance();
    expect(restored.state.game.which).toBe('Ada');
    const forged = structuredClone(snapshot);
    const held = forged.offered!.find((bindings) => bindings && Object.keys(bindings).length > 0)!;
    held[Object.keys(held)[0]] = { id: 'f1', created: 99 };
    expect(refused(() => Match.restore(registry, scenario, forged).advance()).code).toBe('diverged');
  });

  it('keeps a private alias and a recall edit, and a branch that corrects a memory leaves the original as it was', () => {
    const { match, registry, scenario } = start((doc) => {
      doc.flow.splice(2, 0,
        { replaceMemory: { to: 'm', report: 'contact', key: "'old'", with: { description: "'a stranger'" } } });
    });
    match.advance();
    const snapshot = match.snapshot();
    const before = JSON.stringify(match.state.experience);
    expect(match.state.experience.m1.contact.old.edit).toEqual({ fields: { description: 'a stranger' } });
    const restored = Match.restore(registry, scenario, snapshot);
    expect(JSON.stringify(restored.state.experience)).toBe(before);
    expect(restored.state.experience.m1.contact.old.current!.subject).toEqual(match.state.experience.m1.contact.old.current!.subject);
    restored.advance();
    restored.author('ref', [{ create: { kind: 'figure', id: 'f2', fields: { name: 'Bo' } } }]);
    expect(match.state.entities.f2).toBeUndefined();
    expect(JSON.stringify(match.state.experience)).toBe(before);
    take(match, 'point');
    match.advance();
    expect(match.state.game.which).toBe('Ada');
  });
});

describe('a snapshot that is not this match', () => {
  const taken = () => {
    const run = inReaction();
    return { ...run, snapshot: run.match.snapshot() };
  };
  const refusedRestore = (run: ReturnType<typeof taken>, change: (snapshot: Snapshot) => void, registry = run.registry, scenario = run.scenario): RuleError => {
    // Through JSON, as a saved snapshot comes back: a clone in memory would share state and log entries.
    const snapshot: Snapshot = JSON.parse(JSON.stringify(run.snapshot));
    change(snapshot);
    return refused(() => Match.restore(registry, scenario, snapshot));
  };

  it('is refused when its format is missing, legacy or another', () => {
    const run = taken();
    for (const format of [undefined, 3, 4, 6]) {
      const error = refusedRestore(run, (snapshot) => { (snapshot as any).format = format; });
      expect(error.code).toBe('diverged');
      expect(error.message).toMatch(/snapshot is not a format 5 snapshot.*expected format 5/);
    }
    const bare = refusedRestore(run, (snapshot) => { delete (snapshot as any).log; });
    expect(bare.code).toBe('diverged');
    expect(bare.message).toMatch(/format 5 snapshot: its log does not start with its seed/);
  });

  it('is refused when its seed metadata is not this ruleset, scenario or map', () => {
    const run = taken();
    const seed = (snapshot: Snapshot) => snapshot.log[0] as any;
    expect(refusedRestore(run, (s) => { seed(s).scenarioHash = 'x'; }).message).toMatch(/snapshot is incompatible.*scenarioHash/);
    expect(refusedRestore(run, (s) => { seed(s).mapHash = 'x'; }).message).toMatch(/mapHash/);
    expect(refusedRestore(run, (s) => { seed(s).ruleset.id = 'other'; }).message).toMatch(/ruleset\.id/);
    expect(refusedRestore(run, (s) => { seed(s).ruleset.version = '9.0.0'; }).message).toMatch(/ruleset\.version/);
    expect(refusedRestore(run, (s) => { seed(s).extensions = [{ id: 'x', version: '1.0.0' }]; }).message).toMatch(/extensions/);
    expect(refusedRestore(run, (s) => { seed(s).format = 3; }).message).toMatch(/format/);
    expect(refusedRestore(run, (s) => { s.seed = 'other'; }).message).toMatch(/seed/);
    const elsewhere = compile((doc) => { doc.ruleset.id = 'other'; });
    expect(refusedRestore(run, () => {}, elsewhere, loadScenario(elsewhere, { ...scenarioDoc(), ruleset: { id: 'other', version: '1.0.0' } })).code).toBe('diverged');
  });

  it('is refused when its state or its bindings disagree with its log', () => {
    const run = taken();
    expect(refusedRestore(run, (s) => { s.state.game.dealt = 99; }).message).toMatch(/state is not what its log folds to/);
    expect(refusedRestore(run, (s) => { s.state.entities.m1.fields.hp = 1; }).code).toBe('diverged');
    const refusedBinding = refusedRestore(run, (s) => {
      s.stack.push({ f: 'block', block: 'x', pc: 0, vars: {}, boundary: false, targets: [{ param: 'mark', kind: 'figure', binding: { id: 'f1', created: 42 } }] } as any);
    });
    expect(refusedBinding.message).toMatch(/binding of "mark"/);
  });

  it('is refused at a pending decision whose offer bindings were taken out', () => {
    const run = taken();
    expect(run.snapshot.offered).toBeDefined();
    expect(refusedRestore(run, (s) => { delete s.offered; }).message).toMatch(/pending decision.*offered/);
  });
  it('is refused by a replay or a fork when it is not a prefix of the log, before any decision is asked', () => {
    const run = taken();
    take(run.match, 'ward');
    run.match.advance();
    const other = new Match(run.registry, run.scenario, 'other');
    other.advance();
    const stray = other.snapshot();
    const at = run.match.log.findIndex((entry) => entry.t === 'intent' && entry.intent === 'ward');
    expect(refused(() => replay(run.registry, run.scenario, run.match.log, { from: stray })).code).toBe('diverged');
    expect(refused(() => fork(run.registry, run.scenario, run.match.log, at, { from: stray })).code).toBe('diverged');
    const tampered: Snapshot = JSON.parse(JSON.stringify(run.snapshot));
    (tampered.log[2] as any).fields = { hp: 1 };
    expect(refused(() => replay(run.registry, run.scenario, run.match.log, { from: tampered })).code).toBe('diverged');
    expect(replay(run.registry, run.scenario, run.match.log, { from: run.snapshot }).state).toEqual(run.match.state);
  });
});

describe('a snapshot that is this match', () => {
  it.each([
    ['number', '-0.0', true],
    ['number', '-0.0', false],
    ['list<number>', '[1.0, -0.0]', true],
    ['list<number>', '[1.0, -0.0]', false],
  ] as const)('keeps a repeated %s report of %s out of both logs after JSON restore (recall %s)', (type, n, recall) => {
    const doc = tiny();
    doc.reports = { reading: { fields: { n: type }, ...(recall ? {} : { recall: false }) } };
    const tell = { observe: { to: 'all.token[0]', report: 'reading', key: "'k'", with: { n } } };
    doc.flow = [tell, { prompt: { agent: 'all.token[0]', offer: ['bump'] } }, tell];
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    match.advance();
    const restored = Match.restore(registry, scenario, JSON.parse(JSON.stringify(match.snapshot())));
    for (const run of [match, restored]) {
      take(run, 'bump');
      run.advance();
      expect(run.log.filter((event) => event.t === 'observe')).toHaveLength(1);
      expect(world(replay(registry, scenario, run.log))).toBe(world(run));
    }
    expect(world(restored)).toBe(world(match));
  });

  it.each([
    ['reports', 'observe'],
    ['recall', 'observe'],
    ['recall', 'restoreMemory'],
    ['recall', 'replaceMemory'],
    ['recall', 'fabricate'],
  ] as const)('can replay a decision gated on signed zero in %s after %s, with and without JSON restore', (read, op) => {
    const doc = tiny();
    doc.reports = { probe: { fields: { n: 'number', list: 'list<number>' } } };
    const agent = 'all.token[0]';
    const target = { to: agent, report: 'probe', key: "'k'" };
    const payload = (n: string) => ({ ...target, with: { n, list: `[1.0, ${n}]` } });
    const fields = `${read}.probe[0].fields`;
    doc.intents.check = { actor: 'token', gate: `1.0 / ${fields}.n > 0.0 && 1.0 / ${fields}.list[1] > 0.0`, effects: [] };
    doc.flow = [
      { observe: payload('-0.0') }, { observe: payload('0.0') },
      ...(op === 'restoreMemory' ? [{ forget: target }] : []),
      ...(op === 'replaceMemory' || op === 'fabricate' ? [{ [op]: payload('-0.0') }] : []),
      { prompt: { agent, offer: ['bump'] } },
      ...(op === 'restoreMemory' ? [{ restoreMemory: target }] : []),
      { prompt: { agent, offer: ['bump', 'check'] } },
    ];
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    match.advance();
    const restored = Match.restore(registry, scenario, JSON.parse(JSON.stringify(match.snapshot())));
    for (const run of [restored, match]) {
      take(run, 'bump');
      expect(run.advance()!.options.map((option) => option.intent)).toEqual(['bump', 'check']);
      take(run, 'check');
      expect(run.advance()).toBeNull();
      expect(run.log.filter((event) => event.t === 'observe')).toHaveLength(1);
      expect(world(replay(registry, scenario, run.log))).toBe(world(run));
    }
    expect(world(restored)).toBe(world(match));
  });

  it('reads canonical evidence from a snapshot even when its in-memory fields hold negative zero', () => {
    const doc = tiny();
    doc.reports = { probe: { fields: { n: 'number' } } };
    const agent = 'all.token[0]';
    const target = { to: agent, report: 'probe', key: "'k'", with: { n: '0.0' } };
    doc.flow = [{ observe: target }, { replaceMemory: target }, { prompt: { agent, offer: ['bump'] } }];
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    match.advance();
    const snapshot = match.snapshot();
    const entry = snapshot.state.experience.t1.probe.k;
    entry.current!.fields.n = entry.base!.n = entry.edit!.fields!.n = -0;
    const restored = Match.restore(registry, scenario, snapshot);
    expect(restored.state.experience).toEqual(match.state.experience);
    expect(entry.current!.fields.n).toBe(-0);
  });

  /** The mage points at the figure, and is asked again while the intent's effects still hold the binding. */
  const pointing = () => start((doc) => {
    doc.intents.point.effects.unshift({ prompt: { agent: 'actor', offer: ['shrug'], as: { extra: 'n' }, default: { n: '0' } } });
  });

  it('keeps a binding to an entity destroyed since, when its id has been created again', () => {
    const { match, registry, scenario } = pointing();
    take(match, 'point');
    match.advance();
    match.author('ref', [{ destroy: 'f1' }, { create: { kind: 'figure', id: 'f1', fields: { name: 'Bo' } } }]);
    const restored = Match.restore(registry, scenario, JSON.parse(JSON.stringify(match.snapshot())));
    for (const run of [match, restored]) {
      take(run, 'shrug');
      run.advance();
      // The binding was to the first f1, which is gone: the new one is not its target.
      expect(run.state.game.which).toBe('');
    }
    expect(world(restored)).toBe(world(match));
  });

  it('is taken between two referee changes at a pending decision, and plays and replays as the original', () => {
    const { match, registry, scenario } = start();
    match.advance();
    match.author('ref', [{ create: { kind: 'figure', id: 'f2' } }]);
    const snapshot = match.snapshot();
    const restored = Match.restore(registry, scenario, JSON.parse(JSON.stringify(snapshot)));
    for (const run of [match, restored]) run.author('ref', [{ create: { kind: 'figure', id: 'f3' } }]);
    expect(restored.log).toEqual(match.log);
    expect(replay(registry, scenario, match.log, { from: snapshot }).log).toEqual(match.log);
  });
});

describe('a match a referee ended at a pending decision', () => {
  it('is restored ended, with its outcome and nothing left to decide', () => {
    const registry = compileWith(tiny());
    const doc = tinyScenario();
    doc.seats.ref = { referee: true };
    const scenario = loadScenario(registry, doc);
    const match = new Match(registry, scenario, 1);
    expect(match.advance()).not.toBeNull();
    match.author('ref', ['t1', 't2'].map((id) => ({ set: { id, field: 'value', value: 3 } })));
    expect(match.outcome).toEqual({ result: 'done', turns: 0 });
    const restored = Match.restore(registry, scenario, JSON.parse(JSON.stringify(match.snapshot())));
    expect(restored.outcome).toEqual(match.outcome);
    expect(restored.advance()).toBeNull();
    expect(restored.log).toEqual(match.log);
    expect(restored.state).toEqual(match.state);
  });
});

describe('a match stopped by a failed check', () => {
  it('stays stopped after a restore, and its snapshot says so', () => {
    const { match, registry, scenario } = start((doc) => { doc.intents.strike.effects.push({ set: { 'actor.hp': '0 - 1' } }); });
    take(match, 'strike');
    take(match, 'shrug');
    const error = refused(() => match.advance());
    expect(error.code).toBe('invalid-value');
    const snapshot = match.snapshot();
    expect(snapshot.stopped).toEqual({ message: error.message });
    const restored = Match.restore(registry, scenario, snapshot);
    const again = refused(() => restored.advance());
    expect(again.code).toBe('invalid-value');
    expect(again.message).toBe(error.message);
  });
});
