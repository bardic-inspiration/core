import { describe, expect, it } from 'vitest';
import {
  compile,
  fork,
  loadScenario,
  Match,
  replay,
  RuleError,
  summarize,
  type GameEvent,
} from '../src/index.ts';

function rollerRuleset() {
  return compile({
    base: {
      format: 4,
      ruleset: { id: 'roller', version: '1.0.0' },
      globals: {
        last: { type: 'int', default: 0 },
        count: { type: 'int', default: 0 },
      },
      kinds: {
        player: {
          agent: { seat: 'seat' },
          fields: { seat: 'seat' },
        },
      },
      intents: {
        rollOne: {

          actor: 'player',
          effects: [
            { roll: { d: 6, as: 'r' } },
            { set: { 'game.last': 'r', 'game.count': 'game.count + 1' } },
          ],
        },
        rollTwo: {

          actor: 'player',
          effects: [
            { roll: { n: 2, d: 6, as: 'r' } },
            { set: { 'game.last': 'r', 'game.count': 'game.count + 1' } },
          ],
        },
        finish: {

          actor: 'player',
          effects: [{ set: { 'game.count': '99' } }],
        },
      },
      flow: [{ while: 'game.count < 99', do: [{ prompt: { agent: 'all.player.first()', offer: ['rollOne', 'rollTwo', 'finish'] } }] }],
    },
  });
}

function rollerScenario(registry: ReturnType<typeof rollerRuleset>) {
  return loadScenario(registry, {
    format: 4,
    scenario: { id: 'test' },
    ruleset: { id: 'roller', version: '1.0.0' },
    seats: { player: {} },
    entities: [{ id: 'p1', kind: 'player', fields: { seat: 'player' } }],
    end: [{ when: 'game.count >= 99', outcome: { done: true } }],
  });
}

function takeIntent(match: Match, intent: string) {
  const decision = match.advance()!;
  const index = decision.options.findIndex((o) => o.intent === intent);
  if (index < 0) throw new Error(`intent ${intent} not legal`);
  match.submit(index);
}

describe('roll overrides', () => {
  const registry = rollerRuleset();
  const scenario = rollerScenario(registry);

  it('consumes values FIFO without advancing state.rng and falls back to seeded rolls once empty', () => {
    const input = [6, 2, 5];
    const match = new Match(registry, scenario, 'seed-a', { rolls: input });
    input.push(1); // mutating caller array after construction must not affect the match

    const initialRng = match.state.rng;

    // First roll: 1d6 -> consumes 6, rng unchanged, override: true
    takeIntent(match, 'rollOne');
    match.advance();
    expect(match.state.game.last).toBe(6);
    expect(match.state.rng).toBe(initialRng);

    // Second roll: 2d6 -> consumes [2, 5], rng unchanged, override: true
    takeIntent(match, 'rollTwo');
    match.advance();
    expect(match.state.game.last).toBe(7);
    expect(match.state.rng).toBe(initialRng);

    // Third roll: queue is now empty -> draws normally from seeded stream, rng advances, no override flag
    takeIntent(match, 'rollOne');
    match.advance();
    expect(match.state.rng).not.toBe(initialRng);

    const rollEvents = match.log.filter((e): e is Extract<GameEvent, { t: 'roll' }> => e.t === 'roll');
    expect(rollEvents).toHaveLength(3);
    expect(rollEvents[0]).toMatchObject({ t: 'roll', n: 1, d: 6, values: [6], rng: initialRng, override: true });
    expect(rollEvents[1]).toMatchObject({ t: 'roll', n: 2, d: 6, values: [2, 5], rng: initialRng, override: true });
    expect(rollEvents[2].override).toBeUndefined();
    expect(rollEvents[2].rng).not.toBe(initialRng);

    // Caller's array was not mutated by consuming
    expect(input).toEqual([6, 2, 5, 1]);
  });

  it('throws RuleError(invalid-value) when fewer than n values remain', () => {
    const match = new Match(registry, scenario, 1, { rolls: [4] });
    takeIntent(match, 'rollTwo');
    expect(() => match.advance()).toThrow(RuleError);
    try {
      const m2 = new Match(registry, scenario, 1, { rolls: [4] });
      takeIntent(m2, 'rollTwo');
      m2.advance();
    } catch (err) {
      expect(err).toBeInstanceOf(RuleError);
      expect((err as RuleError).code).toBe('invalid-value');
    }
  });

  it.each([0, -1, 7, 2.5, Number.NaN])('throws RuleError(invalid-value) for out-of-bounds or non-integer value %s', (bad) => {
    const match = new Match(registry, scenario, 1, { rolls: [bad] });
    takeIntent(match, 'rollOne');
    let caught: unknown;
    try {
      match.advance();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(RuleError);
    expect((caught as RuleError).code).toBe('invalid-value');
  });

  it('replays a log with overridden and seeded rolls standalone', () => {
    const match = new Match(registry, scenario, 'seed-replay', { rolls: [5, 1, 6] });
    takeIntent(match, 'rollOne');
    takeIntent(match, 'rollTwo');
    takeIntent(match, 'rollOne'); // seeded
    takeIntent(match, 'finish');
    match.advance();
    expect(match.outcome).toEqual({ done: true });

    const replayed = replay(registry, scenario, match.log);
    expect(replayed.log).toEqual(match.log);
    expect(replayed.state).toEqual(match.state);
  });

  it('rejects tampered override roll entries during replay', () => {
    const match = new Match(registry, scenario, 'seed-tamper', { rolls: [3] });
    takeIntent(match, 'rollOne');
    takeIntent(match, 'finish');
    match.advance();

    const rollIdx = match.log.findIndex((e) => e.t === 'roll');
    expect(rollIdx).toBeGreaterThan(0);

    const tamper = (patch: Partial<Extract<GameEvent, { t: 'roll' }>>) => {
      const copy = structuredClone(match.log);
      Object.assign(copy[rollIdx], patch);
      return copy;
    };

    expect(() => replay(registry, scenario, tamper({ values: [7] }))).toThrow(RuleError);
    expect(() => replay(registry, scenario, tamper({ values: [0] }))).toThrow(RuleError);
    expect(() => replay(registry, scenario, tamper({ values: [2.5] }))).toThrow(RuleError);
    expect(() => replay(registry, scenario, tamper({ d: 20 }))).toThrow(RuleError);
    expect(() => replay(registry, scenario, tamper({ n: 2, values: [3, 3] }))).toThrow(RuleError);
  });

  it('supports rolls in fork for the new branch after seq without affecting the replayed prefix', () => {
    const match = new Match(registry, scenario, 'seed-fork', { rolls: [1] });
    takeIntent(match, 'rollOne'); // seq of this intent is the fork point's predecessor
    match.advance();
    const forkSeq = match.log.length;
    takeIntent(match, 'rollOne'); // seeded roll in original
    takeIntent(match, 'finish');
    match.advance();

    const forked = fork(registry, scenario, match.log, forkSeq, { rolls: [6] });
    // Prefix had roll 1 (override: true), which was replayed from log, not from fork's rolls
    expect(forked.state.game.last).toBe(1);

    takeIntent(forked, 'rollOne');
    forked.advance();
    expect(forked.state.game.last).toBe(6);
    const lastRoll = [...forked.log].reverse().find((e) => e.t === 'roll');
    expect(lastRoll).toMatchObject({ t: 'roll', values: [6], override: true });
  });

  it('records overriddenRolls on MatchRecord when non-zero and omits it when zero', () => {
    const overridden = new Match(registry, scenario, 1, { rolls: [4, 2, 3] });
    takeIntent(overridden, 'rollOne');
    takeIntent(overridden, 'rollTwo');
    takeIntent(overridden, 'rollOne'); // seeded
    takeIntent(overridden, 'finish');
    overridden.advance();
    const recOver = summarize(registry, scenario, overridden.log);
    expect(recOver.overriddenRolls).toBe(2);

    const seeded = new Match(registry, scenario, 1);
    takeIntent(seeded, 'rollOne');
    takeIntent(seeded, 'finish');
    seeded.advance();
    const recSeeded = summarize(registry, scenario, seeded.log);
    expect('overriddenRolls' in recSeeded).toBe(false);
  });

  it('replays overridden rolls when writes precede a roll or multiple rolls occur in one advance', () => {
    const multiRegistry = compile({
      base: {
        format: 4,
        ruleset: { id: 'multi-roll', version: '1.0.0' },
        globals: {
          x: { type: 'int', default: 0 },
          done: { type: 'bool', default: false },
        },
        kinds: {
          player: { agent: { seat: 'seat' }, fields: { seat: 'seat' } },
        },
        intents: {
          twoAfterWrite: {

            actor: 'player',
            effects: [
              { set: { 'game.x': '1' } },
              { roll: { d: 6, as: 'a' } },
              { roll: { d: 8, as: 'b' } },
              { set: { 'game.x': 'a + b', 'game.done': 'true' } },
            ],
          },
        },
        flow: [{ prompt: { agent: 'all.player.first()', offer: ['twoAfterWrite'] } }],
      },
    });
    const multiScenario = loadScenario(multiRegistry, {
      format: 4,
      scenario: { id: 's' },
      ruleset: { id: 'multi-roll', version: '1.0.0' },
      seats: { player: {} },
      entities: [{ id: 'p1', kind: 'player', fields: { seat: 'player' } }],
      end: [{ when: 'game.done', outcome: { done: true } }],
    });

    const match = new Match(multiRegistry, multiScenario, 'seed-multi', { rolls: [6, 7] });
    match.advance();
    match.submit(0);
    match.advance();
    expect(match.state.game.x).toBe(13);

    const replayed = replay(multiRegistry, multiScenario, match.log);
    expect(replayed.log).toEqual(match.log);
    expect(replayed.state).toEqual(match.state);
  });

  it('INV-4: replay and forks from a snapshot consume queued overrides exactly once', () => {
    const match = new Match(registry, scenario, 1, { rolls: [6, 5, 4] });
    match.advance();
    const from = match.snapshot();
    takeIntent(match, 'rollTwo');
    match.advance();
    const beforeLastOverride = match.log.length;
    takeIntent(match, 'rollOne');
    match.advance();
    const beforeNaturalRoll = match.log.length;
    takeIntent(match, 'rollOne');
    takeIntent(match, 'finish');
    match.advance();
    expect(replay(registry, scenario, match.log, { from }).log).toEqual(match.log);
    expect(fork(registry, scenario, match.log, beforeLastOverride, { from }).snapshot().rolls).toEqual([4]);
    const branch = fork(registry, scenario, match.log, beforeNaturalRoll, { from });
    expect(branch.snapshot().rolls).toBeUndefined();
    takeIntent(branch, 'rollOne');
    takeIntent(branch, 'finish');
    branch.advance();
    expect(branch.log).toEqual(match.log);
    expect(from.rolls).toEqual([6, 5, 4]);
  });

  it('preserves unconsumed roll overrides across snapshot and Match.restore', () => {
    const match = new Match(registry, scenario, 'seed-snap', { rolls: [6, 4] });
    takeIntent(match, 'rollOne');
    match.advance();
    const snap = match.snapshot();

    const restored = Match.restore(registry, scenario, snap);
    takeIntent(restored, 'rollOne');
    restored.advance();
    expect(restored.state.game.last).toBe(4);
    const rollEvents = restored.log.filter((e): e is Extract<GameEvent, { t: 'roll' }> => e.t === 'roll');
    expect(rollEvents[1]).toMatchObject({ values: [4], override: true });
  });

  it('does not mark 0dN as overridden or consume queue items when override validation fails', () => {
    const zeroReg = compile({
      base: {
        format: 4,
        ruleset: { id: 'zero-roll', version: '1.0.0' },
        globals: { last: { type: 'int', default: -1 }, done: { type: 'bool', default: false } },
        kinds: { player: { agent: { seat: 'seat' }, fields: { seat: 'seat' } } },
        intents: {
          zero: { actor: 'player', effects: [{ roll: { n: '0', d: '6', as: 'r' } }, { set: { 'game.last': 'r' } }] },
          two: { actor: 'player', effects: [{ roll: { n: '2', d: '6', as: 'r' } }, { set: { 'game.last': 'r', 'game.done': 'true' } }] },
        },
        flow: [{ while: '!game.done', do: [{ prompt: { agent: 'all.player.first()', offer: ['zero', 'two'] } }] }],
      },
    });
    const zeroScen = loadScenario(zeroReg, {
      format: 4,
      scenario: { id: 's' },
      ruleset: { id: 'zero-roll', version: '1.0.0' },
      seats: { player: {} },
      entities: [{ id: 'p1', kind: 'player', fields: { seat: 'player' } }],
      end: [{ when: 'game.done', outcome: { done: true } }],
    });

    const m = new Match(zeroReg, zeroScen, 's0', { rolls: [5, 7] }); // 7 is invalid for d6, valid for d8
    takeIntent(m, 'zero');
    m.advance();
    const firstRoll = m.log.find((e) => e.t === 'roll');
    expect(firstRoll?.t === 'roll' && firstRoll.override).toBeUndefined();

    // Failing validation on 2d6 (7 > 6) must not consume [5, 7] from m's override queue.
    takeIntent(m, 'two');
    expect(() => m.advance()).toThrow(RuleError);
    expect(m.snapshot().rolls).toEqual([5, 7]);
  });
});
