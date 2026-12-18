// Batch simulation (`simulate` and `aggregate`): matrix ordering, all driver
// forms, upfront CompileError refusal, verification, non-stopping RuleError
// capture, aggregation, and determinism (INV-3).

import { describe, expect, it } from 'vitest';
import {
  aggregate, compile, compileBehaviors, CompileError, loadScenario, playMatch, RandomSeat, simulate, summarize, UtilitySeat,
  type Seat, type SimResult,
} from '../src/index.ts';
import { compileWith, loadScenario as loadShippedScenario, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';
import { loadRuleset, readYaml } from '../src/load.ts';
import { CORE_VERSION } from '../src/version.ts';

const firstOptionSeat = (name = 'first'): Seat => ({
  name,
  choose: () => 0,
});

describe('simulate', () => {
  it('plays scenarios in order, then drivers in key order, then seeds in order', () => {
    const registry = compileWith(tiny());
    const behaviors = compileBehaviors(registry, tinyBehaviors({
      eager: { scores: { bump: 10 } },
      cautious: { scores: { bump: 1 } },
    }));
    const s1 = loadScenario(registry, { ...tinyScenario(), scenario: { id: 'first' } });
    const s2 = loadScenario(registry, { ...tinyScenario(), scenario: { id: 'second' } });

    const results = [...simulate({
      registry,
      scenarios: [s1, s2],
      drivers: { beta: 'eager', alpha: 'random' },
      behaviors,
      seeds: 2,
    })];

    expect(results.map((r) => [r.scenario, r.driver, r.seed])).toEqual([
      ['first', 'beta', 1],
      ['first', 'beta', 2],
      ['first', 'alpha', 1],
      ['first', 'alpha', 2],
      ['second', 'beta', 1],
      ['second', 'beta', 2],
      ['second', 'alpha', 1],
      ['second', 'alpha', 2],
    ]);
  });

  it('supports seeds as a count, zero, or an explicit list of numbers and strings', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());

    expect([...simulate({ registry, scenarios: [scenario], drivers: { r: 'random' }, seeds: 0 })]).toEqual([]);

    const listed = [...simulate({
      registry,
      scenarios: [scenario],
      drivers: { r: 'random' },
      seeds: ['alpha', 7, 'beta'],
    })];
    expect(listed.map((r) => r.seed)).toEqual(['alpha', 7, 'beta']);
    expect(listed.map((r) => r.record?.seed)).toEqual(['alpha', '7', 'beta']);

    expect(() => simulate({ registry, scenarios: [scenario], drivers: { r: 'random' }, seeds: -1 })).toThrow(CompileError);
    expect(() => simulate({ registry, scenarios: [scenario], drivers: { r: 'random' }, seeds: 1.5 })).toThrow(CompileError);
  });

  it('supports all five driver forms and skips referee seats for broadcast drivers', () => {
    const registry = compileWith(tiny());
    const behaviors = compileBehaviors(registry, tinyBehaviors({
      eager: { scores: { bump: 10 } },
    }));
    const scenario = loadScenario(registry, {
      ...tinyScenario(),
      seats: { a: { behavior: 'eager' }, b: {}, ref: { referee: true } },
    });
    const custom = firstOptionSeat('custom-driver');

    const results = [...simulate({
      registry,
      scenarios: [scenario],
      behaviors,
      drivers: {
        rand: 'random',
        beh: 'eager',
        seat: custom,
        obj: { b: custom },
        fn: (sc) => ({ a: sc.doc.scenario.id === 'pair' ? custom : 'eager' }),
      },
      seeds: [1],
    })];

    const byDriver = Object.fromEntries(results.map((r) => [r.driver, r]));
    expect(byDriver.rand.record?.seats).toEqual({
      a: expect.objectContaining({ driver: 'random' }),
      b: expect.objectContaining({ driver: 'random' }),
    });
    expect(byDriver.beh.record?.seats).toEqual({
      a: expect.objectContaining({ driver: 'eager' }),
      b: expect.objectContaining({ driver: 'eager' }),
    });
    expect(byDriver.seat.record?.seats).toEqual({
      a: expect.objectContaining({ driver: 'custom-driver' }),
      b: expect.objectContaining({ driver: 'custom-driver' }),
    });
    // obj overrides b and leaves a to scenario's default ('eager')
    expect(byDriver.obj.record?.seats).toEqual({
      a: expect.objectContaining({ driver: 'eager' }),
      b: expect.objectContaining({ driver: 'custom-driver' }),
    });
    // fn overrides a to custom and leaves b to scenario's default (RandomSeat)
    expect(byDriver.fn.record?.seats).toEqual({
      a: expect.objectContaining({ driver: 'custom-driver' }),
      b: expect.objectContaining({ driver: 'random' }),
    });
  });

  it('throws CompileError before any match is played for unknown behaviors or seats', () => {
    const registry = compileWith(tiny());
    const behaviors = compileBehaviors(registry, tinyBehaviors());
    const scenario = loadScenario(registry, tinyScenario());

    let calls = 0;
    const spySeat: Seat = {
      name: 'spy',
      choose() {
        calls += 1;
        return 0;
      },
    };

    try {
      simulate({
        registry,
        scenarios: [scenario],
        behaviors,
        drivers: { ok: spySeat, bad: 'nonexistent' },
        seeds: 3,
      });
      expect.unreachable('expected CompileError');
    } catch (error) {
      expect(error).toBeInstanceOf(CompileError);
      expect((error as CompileError).issues.some((i) => i.code === 'unknown')).toBe(true);
    }
    expect(calls).toBe(0);

    try {
      simulate({
        registry,
        scenarios: [scenario],
        behaviors,
        drivers: { ok: spySeat, badSeat: { ghost: 'eager' } },
        seeds: 3,
      });
      expect.unreachable('expected CompileError');
    } catch (error) {
      expect(error).toBeInstanceOf(CompileError);
      expect((error as CompileError).issues.some((i) => i.code === 'unknown')).toBe(true);
    }
    expect(calls).toBe(0);

    try {
      simulate({
        registry,
        scenarios: [scenario],
        behaviors,
        drivers: { ok: spySeat, badFn: () => ({ a: 'missing-behavior' }) },
        seeds: 3,
      });
      expect.unreachable('expected CompileError');
    } catch (error) {
      expect(error).toBeInstanceOf(CompileError);
      expect((error as CompileError).issues.some((i) => i.code === 'unknown')).toBe(true);
    }
    expect(calls).toBe(0);
  });

  it('matches playMatch output and honors keepMatch', () => {
    const registry = loadRuleset('checkers');
    const behaviors = compileBehaviors(registry, readYaml('rulesets/checkers/behaviors/default.yaml'));
    const scenario = loadShippedScenario(registry, readYaml('rulesets/checkers/scenarios/standard.yaml'));

    const expected = playMatch(registry, scenario, 1, {
      red: new UtilitySeat(behaviors.byName.get('simple')!),
      black: new RandomSeat(),
    });

    const [withoutMatch] = [...simulate({
      registry,
      scenarios: [scenario],
      behaviors,
      drivers: { mixed: { red: 'simple', black: new RandomSeat() } },
      seeds: [1],
    })];
    expect(withoutMatch.record).toEqual(expected.record);
    expect(withoutMatch.log).toEqual(expected.log);
    expect(withoutMatch.failures).toEqual([]);
    expect(withoutMatch.error).toBeUndefined();
    expect('match' in withoutMatch).toBe(false);

    const [withMatch] = [...simulate({
      registry,
      scenarios: [scenario],
      behaviors,
      drivers: { mixed: { red: 'simple', black: new RandomSeat() } },
      seeds: [1],
      keepMatch: true,
    })];
    expect(withMatch.match).toBeDefined();
    expect(withMatch.match?.log).toEqual(expected.log);
  });

  it('reports kind check violations when verify is true and skips them when verify is false', () => {
    // A ruleset whose intent sets value to -1, violating `self.value >= 0`.
    const ruleset = tiny();
    ruleset.intents.drop = {
      params: { token: { type: 'token', in: 'all.token.filter(t, t.owner == seat)' } },
      effects: [{ set: { 'token.value': '-1' } }],
    };
    ruleset.flow = [{ prompt: { agent: 'all.token.first()', offer: ['drop'] } }];
    const registry = compile({ base: ruleset });
    const scenario = loadScenario(registry, {
      ...tinyScenario(),
      end: [{ when: 'all.token.exists(t, t.value < 0)', outcome: { result: "'done'" } }],
    });

    const [verified] = [...simulate({
      registry,
      scenarios: [scenario],
      drivers: { r: 'random' },
      seeds: [1],
    })];
    expect(verified.error).toBeUndefined();
    expect(verified.record).toBeDefined();
    expect(verified.failures).toEqual(['t1: value cannot be negative']);

    const [unverified] = [...simulate({
      registry,
      scenarios: [scenario],
      drivers: { r: 'random' },
      seeds: [1],
      verify: false,
    })];
    expect(unverified.failures).toEqual([]);
    expect(unverified.record).toBeDefined();
  });

  it('captures RuleError without stopping the batch and omits record', () => {
    const ruleset = tiny();
    ruleset.intents.crash = {
      params: { token: { type: 'token', in: 'all.token.filter(t, t.owner == seat)' } },
      // Divide by zero on seed 1 via a roll, or deterministic expression error
      effects: [{ set: { 'token.value': '1 / 0' } }],
    };
    ruleset.flow = [{ prompt: { agent: 'all.token.first()', offer: ['crash'] } }];
    const registry = compile({ base: ruleset });
    const badScenario = loadScenario(registry, { ...tinyScenario(), scenario: { id: 'bad' } });

    // A second scenario using the same registry that ends cleanly at setup (no flow error).
    const goodScenario = loadScenario(registry, {
      ...tinyScenario(),
      scenario: { id: 'good' },
      end: [{ when: 'true', outcome: { result: "'win'", winner: "'a'", score: '10' } }],
    });

    const results = [...simulate({
      registry,
      scenarios: [badScenario, goodScenario],
      drivers: { r: 'random' },
      seeds: [1, 2],
    })];

    expect(results).toHaveLength(4);
    expect(results[0].scenario).toBe('bad');
    expect(results[0].record).toBeUndefined();
    expect('record' in results[0]).toBe(false);
    expect(results[0].error?.code).toBe('expression');
    expect(results[0].error?.message).toBeTruthy();
    expect(results[0].log.length).toBeGreaterThan(0);
    expect(results[0].failures).toEqual([]);

    expect(results[1].scenario).toBe('bad');
    expect(results[1].error?.code).toBe('expression');

    // Batch kept going and played goodScenario cleanly.
    expect(results[2].scenario).toBe('good');
    expect(results[2].error).toBeUndefined();
    expect(results[2].record?.outcome).toEqual({ result: 'win', winner: 'a', score: 10 });
    expect(results[3].scenario).toBe('good');
    expect(results[3].error).toBeUndefined();
  });

  it('propagates non-RuleError exceptions from a custom Seat and allows omitting behaviors', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());

    // Without `behaviors`, 'random', custom Seat, and `{}` (on behaviorless scenario) work.
    const ok = [...simulate({
      registry,
      scenarios: [scenario],
      drivers: { rand: 'random', custom: firstOptionSeat('first'), defaults: {} },
      seeds: [1],
    })];
    expect(ok).toHaveLength(3);
    for (const result of ok) expect(result.error).toBeUndefined();

    // Non-RuleError thrown by a driver propagates rather than being captured in `result.error`.
    const buggySeat: Seat = {
      name: 'buggy',
      choose() {
        throw new TypeError('driver bug');
      },
    };
    expect(() => [...simulate({
      registry,
      scenarios: [scenario],
      drivers: { buggy: buggySeat },
      seeds: [1],
    })]).toThrow(TypeError);
  });

  it('produces byte-identical results across independent runs (INV-3)', () => {
    const registry = compileWith(tiny());
    const behaviors = compileBehaviors(registry, tinyBehaviors());
    const scenario = loadScenario(registry, tinyScenario());

    const run1 = [...simulate({ registry, scenarios: [scenario], behaviors, drivers: { eager: 'eager', rand: 'random' }, seeds: 5 })];
    const run2 = [...simulate({ registry, scenarios: [scenario], behaviors, drivers: { eager: 'eager', rand: 'random' }, seeds: 5 })];
    expect(JSON.stringify(run1)).toBe(JSON.stringify(run2));
  });
});

describe('aggregate', () => {
  it('returns empty array for empty iterable', () => {
    expect(aggregate([])).toEqual([]);
  });

  it('summarizes outcomes, decisions, options, intents, failures, and numeric outcomeMeans in played order', () => {
    const makeResult = (overrides: Partial<SimResult> & { scenario: string; driver: string; seed: number }): SimResult => ({
      log: [],
      failures: [],
      ...overrides,
    });

    const sample: SimResult[] = [
      makeResult({
        scenario: 's1', driver: 'd1', seed: 1,
        record: {
          ruleset: 'r', version: '1.0.0', scenario: 's1', seed: '1',
          outcome: { result: 'win', winner: 'red', rounds: 4, note: 'fast' },
          decisions: 10, forced: 1, options: { mean: 2.5, max: 4 }, events: 30,
          byType: {}, signals: {}, entities: { start: 2, end: 1, created: 0, destroyed: 1 },
          seats: {
            red: { driver: 'd1', decisions: 5, intents: { move: 3, attack: 2 } },
            blue: { driver: 'd1', decisions: 5, intents: { move: 4, pass: 1 } },
          },
          logHash: '00000001',
        },
      }),
      makeResult({
        scenario: 's1', driver: 'd1', seed: 2,
        failures: ['t1: bad value'],
        record: {
          ruleset: 'r', version: '1.0.0', scenario: 's1', seed: '2',
          outcome: { result: 'draw', rounds: 8, bonus: 3 },
          decisions: 20, forced: 0, options: { mean: 3.5, max: 7 }, events: 50,
          byType: {}, signals: {}, entities: { start: 2, end: 2, created: 0, destroyed: 0 },
          seats: {
            red: { driver: 'd1', decisions: 10, intents: { move: 6, pass: 4 } },
            blue: { driver: 'd1', decisions: 10, intents: { attack: 5, pass: 5 } },
          },
          logHash: '00000002',
        },
      }),
      makeResult({
        scenario: 's1', driver: 'd1', seed: 3,
        error: { code: 'limit', message: 'hit limit' },
      }),
      makeResult({
        scenario: 's2', driver: 'd2', seed: 1,
        record: {
          ruleset: 'r', version: '1.0.0', scenario: 's2', seed: '1',
          outcome: { custom: 99 },
          decisions: 0, forced: 0, options: { mean: 0, max: 0 }, events: 5,
          byType: {}, signals: {}, entities: { start: 0, end: 0, created: 0, destroyed: 0 },
          seats: {},
          logHash: '00000003',
        },
      }),
      makeResult({
        scenario: 's2', driver: 'd2', seed: 2,
        record: {
          ruleset: 'r', version: '1.0.0', scenario: 's2', seed: '2',
          outcome: { winner: 'blue' },
          decisions: 0, forced: 0, options: { mean: 0, max: 0 }, events: 5,
          byType: {}, signals: {}, entities: { start: 0, end: 0, created: 0, destroyed: 0 },
          seats: {},
          logHash: '00000004',
        },
      }),
      makeResult({
        scenario: 's3', driver: 'err', seed: 1,
        error: { code: 'expression', message: 'boom' },
      }),
    ];

    const summaries = aggregate(sample);
    expect(summaries).toEqual([
      {
        scenario: 's1',
        driver: 'd1',
        matches: 3,
        failed: 2,
        outcomes: { draw: 1, 'win: red': 1 },
        decisions: 15,
        options: { mean: 3, max: 7 },
        intents: { attack: 7, move: 13, pass: 10 },
        outcomeMeans: { bonus: 3, rounds: 6 },
      },
      {
        scenario: 's2',
        driver: 'd2',
        matches: 2,
        failed: 0,
        outcomes: { blue: 1, unknown: 1 },
        decisions: 0,
        options: { mean: 0, max: 0 },
        intents: {},
        outcomeMeans: { custom: 99 },
      },
      {
        scenario: 's3',
        driver: 'err',
        matches: 1,
        failed: 1,
        outcomes: {},
        decisions: 0,
        options: { mean: 0, max: 0 },
        intents: {},
        outcomeMeans: {},
      },
    ]);
  });

  it('orders keys by UTF-16 code unit rather than locale in aggregate and summarize (INV-3)', () => {
    // In UTF-16 code units, 'B' (66) < '_' (95) < 'b' (98), so 'aB' precedes 'a_b'.
    // ICU locales such as en_US sort '_' before letters, placing 'a_b' first under localeCompare.
    const makeResult = (resultLabel: string, intentName: string, metric: string): SimResult => ({
      scenario: 'order',
      driver: 'd',
      seed: resultLabel,
      log: [],
      failures: [],
      record: {
        ruleset: 'r', version: '1.0.0', scenario: 'order', seed: resultLabel,
        outcome: { result: resultLabel, [metric]: 1 },
        decisions: 1, forced: 0, options: { mean: 1, max: 1 }, events: 1,
        byType: {}, signals: {}, entities: { start: 0, end: 0, created: 0, destroyed: 0 },
        seats: { a: { driver: 'd', decisions: 1, intents: { [intentName]: 1 } } },
        logHash: '00000000',
      },
    });

    const [summary] = aggregate([
      makeResult('a_b', 'a_b', 'a_b'),
      makeResult('aB', 'aB', 'aB'),
      makeResult('ab', 'ab', 'ab'),
    ]);
    expect(Object.keys(summary.outcomes)).toEqual(['aB', 'a_b', 'ab']);
    expect(Object.keys(summary.intents)).toEqual(['aB', 'a_b', 'ab']);
    expect(Object.keys(summary.outcomeMeans)).toEqual(['aB', 'a_b', 'ab']);

    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());
    const record = summarize(registry, scenario, [
      { seq: 0, t: 'seed', seed: '1', rng: 0, core: CORE_VERSION, format: 3, ruleset: { id: 'tiny', version: '1.0.0' }, extensions: [], mapHash: null, scenarioHash: '00000000' },
      { seq: 1, t: 'intent', seat: 'a', agent: 'p1', intent: 'a_b', params: {}, of: 3 },
      { seq: 2, t: 'signal', name: 'a_b', args: {} },
      { seq: 3, t: 'intent', seat: 'a', agent: 'p1', intent: 'aB', params: {}, of: 3 },
      { seq: 4, t: 'signal', name: 'aB', args: {} },
      { seq: 5, t: 'intent', seat: 'a', agent: 'p1', intent: 'ab', params: {}, of: 3 },
      { seq: 6, t: 'signal', name: 'ab', args: {} },
      { seq: 7, t: 'end', outcome: { result: 'done' } },
    ]);
    expect(Object.keys(record.signals)).toEqual(['aB', 'a_b', 'ab']);
    expect(Object.keys(record.seats.a.intents)).toEqual(['aB', 'a_b', 'ab']);
    expect(Object.keys(record.byType)).toEqual(['end', 'intent', 'seed', 'signal']);
  });
});
