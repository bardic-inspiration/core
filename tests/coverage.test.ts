import { describe, expect, it } from 'vitest';
import {
  compile,
  createCoverage,
  loadScenario,
  Match,
  playMatch,
  RandomSeat,
  replay,
  RuleError,
  type CoverageReport,
  type CoverageTracker,
} from '../src/index.ts';

function kitchenSinkRuleset() {
  return compile({
    base: {
      format: 4,
      ruleset: { id: 'coverage-test', version: '1.0.0' },
      globals: {
        step: { type: 'int', default: 0 },
        flag: { type: 'bool', default: false },
        items: { type: 'list<int>', default: [] },
        loops: { type: 'int', default: 0 },
        allowSecret: { type: 'bool', default: false },
      },
      kinds: {
        player: {
          public: true,
          agent: { seat: 'seat' },
          fields: { seat: 'seat', allow: { type: 'bool', default: false, public: true } },
        },
      },
      signals: {
        ping: { params: { val: 'int' } },
      },
      reactions: [
        {
          on: 'ping',
          when: 'val > 0',
          do: [{ set: { 'game.flag': 'true' } }],
        },
        {
          on: 'ping',
          do: [{ set: { 'game.step': 'game.step + 1' } }],
        },
      ],
      procedures: {
        bump: {
          params: { amount: 'int' },
          do: [{ set: { 'game.step': 'game.step + amount' } }],
        },
        unused: {
          do: [{ set: { 'game.step': '999' } }],
        },
      },
      intents: {
        runIf: {
          actor: 'player',
          params: { takeThen: { type: 'bool', in: '[true, false]' } },
          effects: [
            {
              if: 'takeThen',
              then: [{ call: 'bump', with: { amount: '1' } }],
              else: [{ emit: 'ping', with: { val: '0' } }],
            },
            {
              if: 'takeThen',
              then: [{ emit: 'ping', with: { val: '2' } }],
            },
          ],
        },
        runLoops: {
          actor: 'player',
          effects: [
            {
              each: 'x',
              in: 'game.items',
              do: [{ set: { 'game.step': 'game.step + x' } }],
            },
            {
              while: 'game.loops > 0',
              do: [{ set: { 'game.loops': 'game.loops - 1' } }],
            },
          ],
        },
        secret: {
          actor: 'player',
          gate: 'actor.allow',
          effects: [{ set: { 'game.step': 'game.step + 10' } }],
        },
        finish: {
          actor: 'player',
          effects: [{ set: { 'game.step': '100' } }],
        },
      },
      flow: [
        {
          prompt: {
            agent: 'all.player.first()',
            offer: ['secret'],
            ifNone: [{ set: { 'game.step': 'game.step + 0' } }],
          },
        },
        {
          while: 'game.step < 100',
          do: [
            {
              prompt: {
                agent: 'all.player.first()',
                offer: ['runIf', 'runLoops', 'finish'],
              },
            },
          ],
        },
      ],
    },
  });
}

function makeScenario(
  registry: ReturnType<typeof kitchenSinkRuleset>,
  globals?: Record<string, unknown>,
) {
  return loadScenario(registry, {
    format: 4,
    scenario: { id: 'test' },
    ruleset: { id: 'coverage-test', version: '1.0.0' },
    seats: { player: {}, ref: { referee: true } },
    entities: [{ id: 'p1', kind: 'player', fields: { seat: 'player', allow: globals?.allowSecret === true } }],
    ...(globals ? { game: globals } : {}),
    end: [{ when: 'game.step >= 100', outcome: { done: true } }],
  });
}

describe('createCoverage', () => {
  it('starts with zero counts and lists every construct path as uncovered', () => {
    const registry = kitchenSinkRuleset();
    const tracker: CoverageTracker = createCoverage(registry);
    const report: CoverageReport = tracker.report();

    expect(report.intents).toEqual({
      runIf: { offered: 0, chosen: 0 },
      runLoops: { offered: 0, chosen: 0 },
      secret: { offered: 0, chosen: 0 },
      finish: { offered: 0, chosen: 0 },
    });
    expect(report.procedures).toEqual({
      bump: { called: 0 },
      unused: { called: 0 },
    });
    expect(report.reactions).toEqual({
      'ping.0': { triggered: 0, matched: 0 },
      'ping.1': { triggered: 0, matched: 0 },
    });
    expect(report.summary.overall.covered).toBe(0);
    expect(report.summary.overall.total).toBeGreaterThan(0);
    expect(report.summary.overall.ratio).toBe(0);
    expect(report.uncovered.length).toBe(report.summary.overall.total);
    expect(report.uncovered).toContain('intents.runIf.offered');
    expect(report.uncovered).toContain('procedures.bump.called');
    expect(report.uncovered).toContain('reactions.ping.0.triggered');
    expect(report.uncovered).toContain('reactions.ping.0.matched');
  });

  it('tracks intents, procedures, reactions, and every branch type accurately', () => {
    const registry = kitchenSinkRuleset();
    const tracker = createCoverage(registry);

    // Match 1: prompt.ifNone taken, runIf(false) takes else + implicit else, runLoops with empty items & 0 loops, finish.
    const m1 = new Match(registry, makeScenario(registry, { items: [], loops: 0, allowSecret: false }), 'seed-1', { coverage: tracker });
    expect(m1.advance()).not.toBeNull();
    m1.choose({ intent: 'runIf', params: { takeThen: false } });
    expect(m1.advance()).not.toBeNull();
    m1.choose({ intent: 'runLoops' });
    expect(m1.advance()).not.toBeNull();
    m1.choose({ intent: 'finish' });
    expect(m1.advance()).toBeNull();

    const r1 = tracker.report();
    expect(r1.intents.secret).toEqual({ offered: 0, chosen: 0 });
    expect(r1.intents.runIf).toEqual({ offered: 3, chosen: 1 });
    expect(r1.intents.runLoops).toEqual({ offered: 3, chosen: 1 });
    expect(r1.intents.finish).toEqual({ offered: 3, chosen: 1 });
    expect(r1.procedures.bump).toEqual({ called: 0 });
    expect(r1.procedures.unused).toEqual({ called: 0 });
    // ping emitted once with val: 0 -> reaction 0 triggered (not matched), reaction 1 triggered & matched
    expect(r1.reactions['ping.0']).toEqual({ triggered: 1, matched: 0 });
    expect(r1.reactions['ping.1']).toEqual({ triggered: 1, matched: 1 });
    // Branches in intents.runIf.effects: 0 (if/else), 1 (if without else)
    expect(r1.branches['intents.runIf.effects.0']).toEqual({ op: 'if', then: 0, else: 1 });
    expect(r1.branches['intents.runIf.effects.1']).toEqual({ op: 'if', then: 0, else: 1 });
    // Branches in intents.runLoops.effects: 0 (each), 1 (while)
    expect(r1.branches['intents.runLoops.effects.0']).toEqual({ op: 'each', entered: 0, empty: 1 });
    expect(r1.branches['intents.runLoops.effects.1']).toEqual({ op: 'while', entered: 0, skipped: 1 });
    // Flow prompt 0 took ifNone
    expect(r1.branches['flow.0']).toEqual({ op: 'prompt', asked: 0, ifNone: 1 });
    // Flow while 1 was entered
    expect(r1.branches['flow.1']).toEqual({ op: 'while', entered: 1, skipped: 0 });
    // Prompt inside flow.1.do.0 was asked 3 times
    expect(r1.branches['flow.1.do.0']).toEqual({ op: 'prompt', asked: 3, ifNone: 0 });

    // Match 2: allowSecret = true (prompt 0 asked), runIf(true) calls bump + emits ping(2), runLoops with items & loops, adjudicate secret.
    const m2 = new Match(registry, makeScenario(registry, { items: [1, 2], loops: 2, allowSecret: true }), 'seed-2', { coverage: tracker });
    expect(m2.advance()).not.toBeNull();
    m2.choose({ intent: 'secret' });
    expect(m2.advance()).not.toBeNull();
    m2.choose({ intent: 'runIf', params: { takeThen: true } });
    expect(m2.advance()).not.toBeNull();
    m2.choose({ intent: 'runLoops' });
    expect(m2.advance()).not.toBeNull();
    // Adjudicate secret
    m2.adjudicate('ref', 'p1', 'secret', {});
    expect(m2.advance()).not.toBeNull();
    m2.choose({ intent: 'finish' });
    expect(m2.advance()).toBeNull();

    const r2 = tracker.report();
    expect(r2.intents.secret).toEqual({ offered: 1, chosen: 2 });
    expect(r2.procedures.bump).toEqual({ called: 1 });
    expect(r2.reactions['ping.0']).toEqual({ triggered: 2, matched: 1 });
    expect(r2.reactions['ping.1']).toEqual({ triggered: 2, matched: 2 });
    expect(r2.branches['intents.runIf.effects.0']).toEqual({ op: 'if', then: 1, else: 1 });
    expect(r2.branches['intents.runIf.effects.1']).toEqual({ op: 'if', then: 1, else: 1 });
    expect(r2.branches['intents.runLoops.effects.0']).toEqual({ op: 'each', entered: 1, empty: 1 });
    expect(r2.branches['intents.runLoops.effects.1']).toEqual({ op: 'while', entered: 1, skipped: 1 });
    expect(r2.branches['flow.0']).toEqual({ op: 'prompt', asked: 1, ifNone: 1 });
    expect(r2.uncovered).toContain('procedures.unused.called');
    expect(r2.uncovered).not.toContain('intents.secret.offered');
    expect(r2.uncovered).not.toContain('intents.secret.chosen');
    expect(r2.uncovered).not.toContain('procedures.bump.called');
    expect(r2.uncovered).not.toContain('reactions.ping.0.matched');
    expect(r2.uncovered).not.toContain('branches.intents.runIf.effects.0.then');
    expect(r2.uncovered).not.toContain('branches.intents.runIf.effects.1.else');
    expect(r2.uncovered).not.toContain('branches.intents.runLoops.effects.0.entered');
    expect(r2.uncovered).not.toContain('branches.intents.runLoops.effects.1.entered');
    expect(r2.uncovered).not.toContain('branches.flow.0.asked');
    expect(r2.uncovered).not.toContain('branches.flow.0.ifNone');
    expect(r2.summary.overall.covered + r2.uncovered.length).toBe(r2.summary.overall.total);
  });

  it('produces identical logs with and without a coverage tracker', () => {
    const registry = kitchenSinkRuleset();
    const scenario = makeScenario(registry, { items: [1], loops: 1, allowSecret: true });
    const seats = { player: new RandomSeat() };

    const plain = playMatch(registry, scenario, 'same-seed', seats);
    const tracker = createCoverage(registry);
    const tracked = playMatch(registry, scenario, 'same-seed', seats, { coverage: tracker });

    expect(tracked.log).toEqual(plain.log);
    expect(tracked.record).toEqual(plain.record);
    expect(tracker.report().summary.overall.covered).toBeGreaterThan(0);
  });

  it('accumulates across playMatch and replay', () => {
    const registry = kitchenSinkRuleset();
    const scenario = makeScenario(registry, { items: [1], loops: 1, allowSecret: true });
    const seats = { player: new RandomSeat() };

    const tracker = createCoverage(registry);
    const { log } = playMatch(registry, scenario, 'acc-seed', seats, { coverage: tracker });
    const afterPlay = tracker.report();

    replay(registry, scenario, log, { coverage: tracker });
    const afterReplay = tracker.report();

    expect(afterReplay.intents.finish.chosen).toBe(afterPlay.intents.finish.chosen * 2);
    const beforePrompt = afterPlay.branches['flow.0'];
    const afterPrompt = afterReplay.branches['flow.0'];
    expect(beforePrompt.op).toBe('prompt');
    expect(afterPrompt.op).toBe('prompt');
    if (beforePrompt.op === 'prompt' && afterPrompt.op === 'prompt') {
      expect(afterPrompt.asked).toBe(beforePrompt.asked * 2);
    }
  });

  it('throws RuleError(wrong-registry) when tracker belongs to another registry', () => {
    const r1 = kitchenSinkRuleset();
    const r2 = kitchenSinkRuleset();
    const scenario = makeScenario(r1);
    const trackerForR2 = createCoverage(r2);

    try {
      new Match(r1, scenario, 's', { coverage: trackerForR2 });
      expect.unreachable('expected RuleError');
    } catch (err) {
      expect(err).toBeInstanceOf(RuleError);
      expect((err as RuleError).code).toBe('wrong-registry');
    }

    try {
      playMatch(r1, scenario, 's', { player: new RandomSeat() }, { coverage: trackerForR2 });
      expect.unreachable('expected RuleError');
    } catch (err) {
      expect(err).toBeInstanceOf(RuleError);
      expect((err as RuleError).code).toBe('wrong-registry');
    }

    const { log } = playMatch(r1, scenario, 's', { player: new RandomSeat() });
    try {
      replay(r1, scenario, log, { coverage: trackerForR2 });
      expect.unreachable('expected RuleError');
    } catch (err) {
      expect(err).toBeInstanceOf(RuleError);
      expect((err as RuleError).code).toBe('wrong-registry');
    }
  });

  it('does not double-count active while or each frames across Match.restore', () => {
    const registry = compile({
      base: {
        format: 4,
        ruleset: { id: 'cov-restore', version: '1.0.0' },
        globals: { n: { type: 'int', default: 0 } },
        kinds: { actor: { agent: { seat: 's' }, fields: { s: 'seat' } } },
        intents: { step: { actor: 'actor', effects: [{ set: { 'game.n': 'game.n + 1' } }] } },
        flow: [
          {
            while: 'game.n < 2',
            do: [
              {
                each: 'a',
                in: 'all.actor',
                do: [{ prompt: { agent: 'a', offer: ['step'] } }],
              },
            ],
          },
        ],
      },
    });
    const scenario = loadScenario(registry, {
      format: 4,
      scenario: { id: 's' },
      ruleset: { id: 'cov-restore', version: '1.0.0' },
      seats: { a: {} },
      entities: [{ id: 'p1', kind: 'actor', fields: { s: 'a' } }],
    });

    const mHead = new Match(registry, scenario, 1);
    mHead.advance();
    const snap = mHead.snapshot();

    const tail = createCoverage(registry);
    const mTail = Match.restore(registry, scenario, snap, { coverage: tail });
    mTail.advance();
    mTail.submit(0);
    mTail.advance();
    mTail.submit(0);
    mTail.advance();

    const branches = tail.report().branches;
    expect(branches['flow.0']).toEqual({ op: 'while', entered: 0, skipped: 0 });
    expect(branches['flow.0.do.0']).toEqual({ op: 'each', entered: 1, empty: 0 });
  });
});
