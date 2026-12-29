import { describe, expect, it } from 'vitest';
import {
  CompileError, Match, RandomSeat, RuleError, UtilitySeat, compile, compileBehaviors, loadScenario, replay,
  type RangeSpec, type RulesetDoc, type Seat,
} from '../src/index.ts';

function rangedRuleset(overrides: Partial<RulesetDoc> = {}): RulesetDoc {
  return {
    format: 5,
    ruleset: { id: 'ranged-test', version: '0.1.0' },
    seats: ['a'],
    globals: {
      picked: { type: 'int', default: 0 },
      pickedNum: { type: 'number', default: 0 },
      secret: { type: 'int', default: 5, visible: false },
    },
    kinds: {
      actor: {
        public: true,
        agent: { seat: 'seat' },
        fields: {
          seat: 'seat',
          minVal: { type: 'int', default: 2, public: true },
          maxVal: { type: 'int', default: 10, public: true },
          stepVal: { type: 'int', default: 2, public: true },
        },
      },
    },
    intents: {
      bet: {
        actor: 'actor',
        params: {
          amount: {
            type: 'int',
            range: { min: 'actor.minVal', max: 'actor.maxVal', step: 'actor.stepVal' },
          },
        },
        effects: [{ set: { 'game.picked': 'amount' } }],
      },
      scale: {
        actor: 'actor',
        params: {
          factor: {
            type: 'number',
            range: { min: 0.5, max: 2.5 },
          },
        },
        effects: [{ set: { 'game.pickedNum': 'factor' } }],
      },
      pass: {
        actor: 'actor',
        effects: [],
      },
    },
    flow: [
      { prompt: { agent: 'all.actor.first()', offer: ['bet', 'scale', 'pass'] } },
    ],
    ...overrides,
  };
}

function makeScenario(registry: ReturnType<typeof compile>, game?: Record<string, unknown>) {
  return loadScenario(registry, {
    format: 5,
    scenario: { id: 's' },
    ruleset: { id: registry.id, version: registry.version },
    seats: { a: {} },
    entities: [{ id: 'a1', kind: 'actor', fields: { seat: 'a', ...game } }],
  });
}

function withStep(type: string, step?: number | string) {
  return rangedRuleset({
    intents: {
      bet: { actor: 'actor', params: { amount: { type, range: { min: 1, max: 5, step } } }, effects: [] },
    },
    flow: [{ prompt: { agent: 'all.actor.first()', offer: ['bet'] } }],
  });
}

describe('ranged parameters: compile-time checks', () => {
  it.each([
    ['int', 0], ['int', -1], ['int', 0.5], ['number', 0], ['number', -0.5],
  ] as const)('refuses a literal %s step of %s', (type, step) => {
    expect(() => compile({ base: withStep(type, step) })).toThrow(expect.objectContaining({
      issues: [expect.objectContaining({ code: 'invalid', path: 'ruleset.intents.bet.params.amount.range.step' })],
    }));
  });

  it('refuses declaring both range and in on the same param', () => {
    const doc = rangedRuleset({
      intents: {
        bad: {
          actor: 'actor',
          params: {
            x: { type: 'int', in: '[1, 2]', range: { min: 1, max: 5 } },
          },
          effects: [],
        },
      },
      flow: [{ prompt: { agent: 'all.actor.first()', offer: ['bad'] } }],
    });
    expect(() => compile({ base: doc })).toThrow(CompileError);
  });

  it('refuses range on non-numeric parameter types', () => {
    const doc = rangedRuleset({
      intents: {
        bad: {
          actor: 'actor',
          params: {
            x: { type: 'string', range: { min: 1, max: 5 } },
          },
          effects: [],
        },
      },
      flow: [{ prompt: { agent: 'all.actor.first()', offer: ['bad'] } }],
    });
    expect(() => compile({ base: doc })).toThrow(CompileError);
  });

  it('refuses reading a ranged param inside min, max, or step', () => {
    const doc = rangedRuleset({
      intents: {
        bad: {
          actor: 'actor',
          params: {
            x: { type: 'int', range: { min: 1, max: 10 } },
            y: { type: 'int', range: { min: 'x', max: 10 } },
          },
          effects: [],
        },
      },
      flow: [{ prompt: { agent: 'all.actor.first()', offer: ['bad'] } }],
    });
    expect(() => compile({ base: doc })).toThrow(CompileError);
  });

  it('refuses reading a ranged param inside any gate on that intent', () => {
    const doc = rangedRuleset({
      intents: {
        bad: {
          actor: 'actor',
          params: {
            x: { type: 'int', range: { min: 1, max: 10 } },
          },
          gate: 'x > 2',
          effects: [],
        },
      },
      flow: [{ prompt: { agent: 'all.actor.first()', offer: ['bad'] } }],
    });
    expect(() => compile({ base: doc })).toThrow(CompileError);
  });
});

it('keeps driver-facing range bounds immutable through submit', () => {
  const registry = compile({ base: rangedRuleset() });
  const match = new Match(registry, makeScenario(registry), 1);
  const index = match.advance()!.options.findIndex(o => o.intent === 'bet');
  const { ranges } = match.request().options[index];
  expect(Reflect.set(ranges!.amount, 'max', 20)).toBe(false);
  expect(() => match.submit(index, { amount: 20 })).toThrow(/outside/);
  match.submit(index, { amount: 10 });
});

describe('ranged parameters: enumeration, submit, choose, explain, replay', () => {
  it('offers ranged options with evaluated RangeSpec and omits empty ranges', () => {
    const registry = compile({ base: rangedRuleset() });
    const match = new Match(registry, makeScenario(registry), 'seed-1');
    const decision = match.advance()!;
    expect(decision.options).toHaveLength(3);

    const betOpt = decision.options.find((o) => o.intent === 'bet')!;
    expect(betOpt.params).toEqual({});
    expect(betOpt.ranges).toEqual({
      amount: { type: 'int', min: 2, max: 10, step: 2 } satisfies RangeSpec,
    });

    const scaleOpt = decision.options.find((o) => o.intent === 'scale')!;
    expect(scaleOpt.ranges).toEqual({
      factor: { type: 'number', min: 0.5, max: 2.5 } satisfies RangeSpec,
    });

    const passOpt = decision.options.find((o) => o.intent === 'pass')!;
    expect(passOpt.ranges).toBeUndefined();

    // min > max omits the binding before its step is evaluated.
    const matchEmpty = new Match(registry, makeScenario(registry, { minVal: 12, maxVal: 10, stepVal: 0 }), 'seed-1');
    const decEmpty = matchEmpty.advance()!;
    expect(decEmpty.options.find((o) => o.intent === 'bet')).toBeUndefined();
  });

  it.each([
    ['int', 'actor.stepVal - 2'], ['int', '1 - actor.stepVal'], ['int', '1.0 / 2.0'],
    ['number', 'actor.stepVal - 2'], ['number', '1 - actor.stepVal'],
    ['int', '0.0 / 0.0'], ['number', '1.0 / 0.0'],
  ])('stops play for an invalid %s step computed from %s', (type, step) => {
    const registry = compile({ base: withStep(type, step) });
    const match = new Match(registry, makeScenario(registry), 1);
    expect(() => match.advance()).toThrow(expect.objectContaining({
      name: 'RuleError', code: 'invalid-value', message: expect.stringMatching(/intents\.bet\.params\.amount\.range\.step/),
    }));
  });

  it('defaults step to 1 for int', () => {
    const registry = compile({ base: withStep('int') });
    const match = new Match(registry, makeScenario(registry), 'seed-1');
    const dec = match.advance()!;
    expect(dec.options).toHaveLength(1);
    expect(dec.options[0].intent).toBe('bet');
    expect(dec.options[0].ranges).toEqual({ amount: { type: 'int', min: 1, max: 5, step: 1 } });
  });

  it('validates values on submit and choose, throwing RuleError(invalid-value) and recording nothing', () => {
    const registry = compile({ base: rangedRuleset() });
    const match = new Match(registry, makeScenario(registry), 'seed-1');
    const dec = match.advance()!;
    const betIdx = dec.options.findIndex((o) => o.intent === 'bet');
    const passIdx = dec.options.findIndex((o) => o.intent === 'pass');
    const logLen = match.log.length;

    const expectInvalid = (fn: () => void) => {
      try {
        fn();
        expect.unreachable('expected RuleError');
      } catch (err) {
        expect(err).toBeInstanceOf(RuleError);
        expect((err as RuleError).code).toBe('invalid-value');
      }
      expect(match.log.length).toBe(logLen);
    };

    // Missing values for ranged option
    expectInvalid(() => match.submit(betIdx));
    // Passing values for non-ranged option
    expectInvalid(() => match.submit(passIdx, { amount: 2 }));
    // Out of bounds
    expectInvalid(() => match.submit(betIdx, { amount: 0 }));
    expectInvalid(() => match.submit(betIdx, { amount: 12 }));
    // Misaligned step (min=2, step=2 -> 3 is not aligned)
    expectInvalid(() => match.submit(betIdx, { amount: 3 }));
    // Non-finite
    expectInvalid(() => match.submit(betIdx, { amount: Number.NaN }));
    expectInvalid(() => match.submit(betIdx, { amount: Number.POSITIVE_INFINITY }));
    // Unknown extra key
    expectInvalid(() => match.submit(betIdx, { amount: 4, extra: 1 }));

    // Valid submit via choose
    match.choose({ intent: 'bet' }, { amount: 6 });
    match.advance();
    expect(match.state.game.picked).toBe(6);

    const intentEvent = match.log.find((e) => e.t === 'intent');
    expect(intentEvent).toMatchObject({
      t: 'intent',
      intent: 'bet',
      params: { amount: 6 },
      of: 3,
      ranged: true,
    });
  });

  it('includes ranges in match.explain() and replays ranged choices identically', () => {
    const registry = compile({ base: rangedRuleset() });
    const scenario = makeScenario(registry);
    const match = new Match(registry, scenario, 'seed-1');
    match.advance();

    const explanation = match.explain();
    const betExplain = explanation.intents.find((i) => i.intent === 'bet')!;
    expect(betExplain.candidates).toHaveLength(1);
    expect(betExplain.candidates[0].legal).toBe(true);
    expect(betExplain.candidates[0].ranges).toEqual({
      amount: { type: 'int', min: 2, max: 10, step: 2 },
    });

    match.choose({ intent: 'bet' }, { amount: 8 });
    match.advance();

    const replayed = replay(registry, scenario, match.log);
    expect(replayed.log).toEqual(match.log);
    expect(replayed.state.game.picked).toBe(8);
  });

  it('supports Seat.choose returning { index, values } and RandomSeat on ranged options', () => {
    const registry = compile({ base: rangedRuleset() });
    const scenario = makeScenario(registry);
    const customSeat: Seat = {
      name: 'custom',
      choose(req) {
        const idx = req.options.findIndex((o) => o.intent === 'scale');
        return { index: idx, values: { factor: 1.75 } };
      },
    };
    const match = new Match(registry, scenario, 'seed-1');
    match.run({ a: customSeat });
    expect(match.state.game.pickedNum).toBe(1.75);

    // RandomSeat handles ranged options without throwing
    const matchRand = new Match(registry, scenario, 'seed-2');
    matchRand.run({ a: new RandomSeat() });
    expect(matchRand.state.ended).not.toBeNull();
  });

  it('supports scripted behavior chooseParam with clamping, snapping (ties toward min), and default to min', () => {
    const registry = compile({ base: rangedRuleset() });
    const scenario = makeScenario(registry, { minVal: 0, maxVal: 10, stepVal: 4 });
    // Aligned values for bet.amount: 0, 4, 8
    const behaviors = compileBehaviors(registry, {
      format: 5,
      behaviorSet: { id: 'test' },
      ruleset: { id: 'ranged-test', version: '0.1.0' },
      behaviors: {
        tie: {
          intents: { bet: 10 },
          chooseParam: { bet: { amount: 2 } }, // tie between 0 and 4 -> 0
        },
        high: {
          intents: { bet: 10 },
          chooseParam: { bet: { amount: 10 } }, // 10 clamped, nearest aligned <= 10 is 8
        },
        defaultMin: {
          intents: { bet: 10 }, // no chooseParam -> min (0)
        },
      },
    });

    const m1 = new Match(registry, scenario, 's1');
    m1.run({ a: new UtilitySeat(behaviors.byName.get('tie')!) });
    expect(m1.state.game.picked).toBe(0);

    const m2 = new Match(registry, scenario, 's1');
    m2.run({ a: new UtilitySeat(behaviors.byName.get('high')!) });
    expect(m2.state.game.picked).toBe(8);

    const m3 = new Match(registry, scenario, 's1');
    m3.run({ a: new UtilitySeat(behaviors.byName.get('defaultMin')!) });
    expect(m3.state.game.picked).toBe(0);
  });

  it('traces host calls of derived values evaluated in range bounds when later read by a gate', () => {
    const reg = compile({
      base: {
        format: 5,
        ruleset: { id: 'range-trace', version: '0.1.0' },
        seats: ['a'],
        space: { grid: 'square', adjacency: 4, unit: 1 },
        kinds: {
          unit: {
            public: true,
            agent: { seat: 'seat' },
            fields: { seat: 'seat', pos: { type: 'cell', public: true } },
            derived: {
              nearby: { type: 'int', value: 'cellsWithin(self.pos, 1).size()' },
            },
          },
        },
        intents: {
          first: {
            actor: 'unit', params: { n: { type: 'int', range: { min: '1', max: 'actor.nearby' } } },
            effects: [],
          },
          second: {
            actor: 'unit',
            gate: 'actor.nearby > 0',
            effects: [],
          },
        },
        flow: [
          { prompt: { agent: 'all.unit.first()', offer: ['first', 'second'] } },
        ],
      },
    });
    const scen = loadScenario(reg, {
      format: 5,
      scenario: { id: 's' },
      ruleset: { id: 'range-trace', version: '0.1.0' },
      seats: { a: {} },
      space: { width: 3, height: 3 },
      entities: [{ id: 'u1', kind: 'unit', fields: { seat: 'a', pos: [1, 1] } }],
    });
    const match = new Match(reg, scen, 1);
    match.advance();
    const explained = match.explain();
    const second = explained.intents.find((i) => i.intent === 'second')!;
    expect(second.candidates[0].gates[0].calls.map((c) => c.fn)).toContain('cellsInRange');
  });

  it.each(['withNaN', 'allNaN'])('stops before choosing a ranged option under best for %s', (name) => {
    const registry = compile({ base: rangedRuleset() });
    const scenario = makeScenario(registry);
    const behaviors = compileBehaviors(registry, {
      format: 5,
      behaviorSet: { id: 'nan-test' },
      ruleset: { id: 'ranged-test', version: '0.1.0' },
      behaviors: {
        withNaN: {
          intents: { bet: '0.0 / 0.0', pass: '1' },
        },
        allNaN: {
          intents: { bet: '0.0 / 0.0', pass: '0.0 / 0.0', scale: '0.0 / 0.0' },
        },
      },
    });

    const match = new Match(registry, scenario, 1);
    const seat = new UtilitySeat(behaviors.byName.get(name)!);
    expect(() => match.run({ a: seat })).toThrow(expect.objectContaining({
      name: 'RuleError', code: 'invalid-value', message: expect.stringMatching(new RegExp(`behaviors\\.${name}\\.intents\\.bet.*NaN`)),
    }));
  });

  it('handles decimal float steps in submit, RandomSeat, and UtilitySeat without IEEE-754 drift', () => {
    const doc = rangedRuleset({
      intents: {
        tenth: {
          actor: 'actor',
          params: {
            x: { type: 'number', range: { min: 0, max: 1.7, step: 0.1 } },
          },
          effects: [{ set: { 'game.pickedNum': 'x' } }],
        },
        fifth: {
          actor: 'actor',
          params: {
            x: { type: 'number', range: { min: 0.1, max: 0.7, step: 0.2 } },
          },
          effects: [{ set: { 'game.pickedNum': 'x' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.actor.first()', offer: ['tenth', 'fifth'] } },
      ],
    });
    const registry = compile({ base: doc });
    const scenario = makeScenario(registry);

    // Exact decimal values submit cleanly; misaligned values throw invalid-value
    for (const [intent, valid, invalid] of [
      ['tenth', [0, 0.3, 1.7], [0.35, 0.3001, 1.8]],
      ['fifth', [0.1, 0.3, 0.5, 0.7], [0.2, 0.4, 0.9]],
    ] as const) {
      for (const v of valid) {
        const m = new Match(registry, scenario, 's');
        m.advance();
        m.choose({ intent }, { x: v });
        m.advance();
        expect(m.state.game.pickedNum).toBe(v);
      }
      for (const v of invalid) {
        const m = new Match(registry, scenario, 's');
        m.advance();
        expect(() => m.choose({ intent }, { x: v })).toThrow(RuleError);
      }
    }

    // RandomSeat never throws and can reach max on both ranges
    const seenTenth = new Set<number>();
    const seenFifth = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const m = new Match(registry, scenario, `dec-${i}`);
      m.run({ a: new RandomSeat() });
      const ev = m.log.find((e) => e.t === 'intent');
      if (ev && ev.t === 'intent') {
        if (ev.intent === 'tenth') seenTenth.add(ev.params.x as number);
        if (ev.intent === 'fifth') seenFifth.add(ev.params.x as number);
      }
    }
    expect(seenTenth.has(1.7)).toBe(true);
    expect(seenFifth.has(0.7)).toBe(true);

    // UtilitySeat snaps to max (1.7, 0.7), exact step (0.3), and ties toward min (0.4 -> 0.3)
    const behaviors = compileBehaviors(registry, {
      format: 5,
      behaviorSet: { id: 'dec' },
      ruleset: { id: 'ranged-test', version: '0.1.0' },
      behaviors: {
        maxTenth: { intents: { tenth: 10 }, chooseParam: { tenth: { x: 1.7 } } },
        maxFifth: { intents: { fifth: 10 }, chooseParam: { fifth: { x: 0.7 } } },
        tieFifth: { intents: { fifth: 10 }, chooseParam: { fifth: { x: 0.4 } } },
      },
    });
    for (const [name, expected] of [['maxTenth', 1.7], ['maxFifth', 0.7], ['tieFifth', 0.3]] as const) {
      const m = new Match(registry, scenario, 's');
      m.run({ a: new UtilitySeat(behaviors.byName.get(name)!) });
      expect(m.state.game.pickedNum).toBe(expected);
    }
  });

  it('omits int ranged options with non-integer min or max bounds', () => {
    const doc = rangedRuleset({
      intents: {
        badBoth: {
          actor: 'actor', params: { n: { type: 'int', range: { min: '1.5', max: '3.5' } } },
          effects: [],
        },
        badMin: {
          actor: 'actor', params: { n: { type: 'int', range: { min: '1.5', max: '3' } } },
          effects: [],
        },
        badMax: {
          actor: 'actor', params: { n: { type: 'int', range: { min: '1', max: '3.5' } } },
          effects: [],
        },
        wholeDouble: {
          actor: 'actor', params: { n: { type: 'int', range: { min: '1.0', max: '3.0' } } },
          effects: [],
        },
      },
      flow: [
        { prompt: { agent: 'all.actor.first()', offer: ['badBoth', 'badMin', 'badMax', 'wholeDouble'] } },
      ],
    });
    const registry = compile({ base: doc });
    const match = new Match(registry, makeScenario(registry), 'seed-1');
    const dec = match.advance()!;
    expect(dec.options.map((o) => o.intent)).toEqual(['wholeDouble']);
    expect(dec.options[0].ranges).toEqual({ n: { type: 'int', min: 1, max: 3, step: 1 } });
  });
});
