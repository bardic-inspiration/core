// Behaviors written from parts: helpers, considerations, response curves,
// weighted terms, and profiles that inherit (docs/format.md "Behaviors").

import { describe, expect, it } from 'vitest';
import {
  CompileError, compile, compileBehaviors, loadScenario, Match, RuleError,
  type BehaviorSpec, type Behaviors, type Registry, type SeatRequest,
} from '../src/index.ts';
import { exp } from '../src/lib/math.ts';
import { chooseRequestValues, scoreRequest } from '../src/runtime/request.ts';

/** A scout picks a mark among the contacts it has been told of. `trap` and `ledger` are private. */
const ruleset = () => ({
  format: 5,
  ruleset: { id: 'hunt', version: '1.0.0' },
  seats: ['a'],
  globals: { trap: { type: 'int', default: 1, visible: false } },
  kinds: {
    scout: {
      public: true,
      agent: { seat: 'owner' },
      fields: {
        owner: 'seat',
        nerve: { type: 'int', default: 2, public: true },
        purse: { type: 'int', default: 7 },
      },
    },
    ledger: { fields: { gold: { type: 'int', default: 3 } } },
  },
  reports: { contact: { fields: { health: 'number', away: 'int' } } },
  intents: {
    attack: {
      actor: 'scout',
      params: { mark: { type: 'string', in: 'reports.contact.map(r, r.key)' } },
      effects: [],
    },
    wait: { actor: 'scout', params: { seconds: { type: 'int', range: { min: 0, max: 10 } } }, effects: [] },
  },
  flow: [
    { observe: { to: 'all.scout.first()', report: 'contact', key: "'orc'", with: { health: '0.25', away: '4' } } },
    { observe: { to: 'all.scout.first()', report: 'contact', key: "'rat'", with: { health: '1.0', away: '1' } } },
    { prompt: { agent: 'all.scout.first()', offer: ['attack', 'wait'] } },
  ],
});

const registry: Registry = compile({ base: ruleset() });

const set = (parts: Record<string, unknown>) => ({
  format: 5, behaviorSet: { id: 'default' }, ruleset: { id: 'hunt', version: '1.0.0' }, behaviors: {}, ...parts,
});

const match = (): Match => {
  const scenario = loadScenario(registry, {
    format: 5, scenario: { id: 's' }, ruleset: { id: 'hunt', version: '1.0.0' }, seats: { a: {} },
    entities: [{ id: 's1', kind: 'scout', fields: { owner: 'a' } }],
  });
  const playing = new Match(registry, scenario, 1);
  playing.advance();
  return playing;
};

/** The scores of `attack orc`, `attack rat` and `wait`, in that order. */
const scores = (behaviors: Behaviors, name: string): number[] => {
  const playing = match();
  const options = playing.request().options;
  expect(options.map((option) => [option.intent, option.params.mark])).toEqual([['attack', 'orc'], ['attack', 'rat'], ['wait', undefined]]);
  return playing.explainChoice(behaviors.byName.get(name) as BehaviorSpec).options.map(({ score }) => score);
};

const refusal = (parts: Record<string, unknown> | Record<string, unknown>[]): CompileError => {
  try {
    compileBehaviors(registry, Array.isArray(parts) ? parts.map(set) : set(parts));
  } catch (error) {
    if (error instanceof CompileError) return error;
    throw error;
  }
  throw new Error('expected a refusal');
};

const flat = (value: number) => ({ input: String(value), curve: { kind: 'linear', slope: 1, offset: 0 } });

/** Scores `wait` alone, by one consideration over the input `x` with `curve`. */
const curved = (x: string, curve: Record<string, unknown>): number => {
  const behaviors = compileBehaviors(registry, set({
    considerations: { it: { input: x, curve } },
    behaviors: { one: { intents: { wait: { terms: [{ use: 'it', weight: 1 }] } } } },
  }));
  return scores(behaviors, 'one')[2];
};

describe('response curves', () => {
  it('gives `slope * x + offset` on a linear curve', () => {
    expect(curved('0.25', { kind: 'linear', slope: 2, offset: 0.125 })).toBe(0.625);
  });

  it('raises the input to the exponent on a polynomial curve, with slope, offset and inversion', () => {
    expect(curved('0.5', { kind: 'polynomial', exponent: 2 })).toBe(0.25);
    expect(curved('0.5', { kind: 'polynomial', exponent: 2, slope: 2, offset: 0.125 })).toBe(0.625);
    expect(curved('0.25', { kind: 'polynomial', exponent: 1, invert: true })).toBe(0.75);
  });

  it('clamps the base of a polynomial curve before raising it', () => {
    // -3 clamps to 0, so an even power does not turn it into 9.
    expect(curved('-3.0', { kind: 'polynomial', exponent: 2, offset: 0.25 })).toBe(0.25);
    expect(curved('5.0', { kind: 'polynomial', exponent: 2, slope: 0.5 })).toBe(0.5);
    expect(curved('3.0', { kind: 'polynomial', exponent: 1, invert: true, offset: 0.25 })).toBe(0.25);
  });

  it('gives `1 / (1 + exp(-k * (x - mid)))` on a logistic curve', () => {
    expect(curved('0.5', { kind: 'logistic', k: 4, mid: 0.5 })).toBe(0.5);
    expect(curved('1.0', { kind: 'logistic', k: 4, mid: 0.5 })).toBe(1 / (1 + exp(-2)));
    expect(curved('1.0', { kind: 'logistic', k: -4, mid: 0.5 })).toBe(1 / (1 + exp(2)));
  });

  it('gives `high` at and above the threshold of a step curve, and `low` below it', () => {
    expect(curved('0.5', { kind: 'step', threshold: 0.5 })).toBe(1);
    expect(curved('0.25', { kind: 'step', threshold: 0.5 })).toBe(0);
    expect(curved('0.25', { kind: 'step', threshold: 0.5, low: 0.25, high: 0.75 })).toBe(0.25);
  });

  it('clamps every curve to [0, 1]', () => {
    expect(curved('3.0', { kind: 'linear', slope: 1, offset: 0 })).toBe(1);
    expect(curved('-3.0', { kind: 'linear', slope: 1, offset: 0 })).toBe(0);
    expect(curved('1.0', { kind: 'polynomial', exponent: 1, offset: 1 })).toBe(1);
    expect(curved('1.0', { kind: 'step', threshold: 0, low: -2, high: 2 })).toBe(1);
  });

  it('takes a whole-number input', () => {
    expect(curved('5 - 3', { kind: 'linear', slope: 0.25, offset: 0 })).toBe(0.5);
  });

  it('raises a RuleError for an input that is not finite, under every curve', () => {
    for (const curve of [
      { kind: 'linear', slope: 0, offset: 0 }, { kind: 'polynomial', exponent: 0 },
      { kind: 'logistic', k: 1, mid: 0 }, { kind: 'step', threshold: 0 },
    ]) {
      for (const input of ['1.0 / 0.0', '-1.0 / 0.0', '0.0 / 0.0']) {
        expect(() => curved(input, curve), `${curve.kind} of ${input}`).toThrow(RuleError);
      }
    }
  });

  it('refuses a curve outside the four, a missing or unknown parameter, and a negative exponent', () => {
    for (const curve of [
      { kind: 'sine' }, { kind: 'linear', slope: 1 }, { kind: 'linear', slope: 1, offset: 0, mid: 1 },
      { kind: 'polynomial', exponent: -1 }, { kind: 'logistic', k: 1 }, { kind: 'step' },
      { kind: 'linear', slope: Infinity, offset: 0 }, { kind: 'linear', slope: '1', offset: 0 },
    ]) {
      expect(() => curved('0.5', curve), JSON.stringify(curve)).toThrow(CompileError);
    }
  });
});

describe('combining terms', () => {
  /** `wait` scored by one flat consideration for each `[value, weight]`. */
  const combined = (combine: string | undefined, parts: [number, number | string][]): number => {
    const behaviors = compileBehaviors(registry, set({
      considerations: Object.fromEntries(parts.map(([value], index) => [`c${index}`, flat(value)])),
      behaviors: { one: { intents: { wait: { ...(combine ? { combine } : {}), terms: parts.map(([, weight], index) => ({ use: `c${index}`, weight })) } } } },
    }));
    return scores(behaviors, 'one')[2];
  };

  it('adds weighted values under `sum`, which is the default, and takes negative weights', () => {
    expect(combined(undefined, [[0.5, 2], [0.25, -1]])).toBe(0.75);
    expect(combined('sum', [[0.5, 2], [0.25, -1]])).toBe(0.75);
  });

  it('takes the weighted geometric mean under `product`', () => {
    expect(combined('product', [[0.25, 1], [1, 1]])).toBe(0.5);
    expect(combined('product', [[0.5, 3]])).toBe(0.5);
    expect(combined('product', [[0.5, 1], [0.5, 7]])).toBeCloseTo(0.5, 12);
  });

  it('does not lower the score when a consideration that scores 1 is added under `product`', () => {
    for (const value of [0, 0.01, 0.3, 0.5, 0.999, 1]) {
      for (const weight of [0.001, 0.5, 1, 3, 400]) {
        for (const added of [0, 0.001, 1, 9]) {
          const before = combined('product', [[value, weight]]);
          const after = combined('product', [[value, weight], [1, added]]);
          expect(after, `${value}^${weight} with 1^${added}`).toBeGreaterThanOrEqual(before);
        }
      }
    }
  });

  it('does not underflow to 0 under `product` when weights are large and no value is 0', () => {
    expect(combined('product', [[0.01, 400], [0.01, 400]])).toBeCloseTo(0.01, 12);
  });

  it('is vetoed by a curved 0 under `product`, however small its weight', () => {
    expect(combined('product', [[1, 5], [0, 1]])).toBe(0);
    expect(combined('product', [[1, 1e300], [0, 1e-300]])).toBe(0);
  });

  it('gives a term of weight 0 no effect under `product`, even one that scores 0', () => {
    expect(combined('product', [[0.5, 1], [0, 0]])).toBe(0.5);
    expect(combined('product', [[0.5, 1], [0.1, 0]])).toBe(0.5);
  });

  it('scores 0 under `product` when every weight is 0', () => {
    expect(combined('product', [[0.5, 0], [1, 0]])).toBe(0);
  });

  it('refuses a negative literal weight under `product`, and raises a RuleError for a computed one', () => {
    expect(() => combined('product', [[0.5, -1]])).toThrow(CompileError);
    expect(() => combined('product', [[0.5, '-1']])).toThrow(CompileError);
    expect(() => combined('product', [[0.5, 'actor.nerve - 3']])).toThrow(RuleError);
  });

  it('reads a computed weight from the evidence', () => {
    expect(combined('sum', [[0.5, 'actor.nerve']])).toBe(1);
  });

  it('refuses a weight that is not a finite number', () => {
    expect(() => combined('sum', [[0.5, Infinity]])).toThrow(CompileError);
    expect(() => combined('sum', [[0.5, 'true']])).toThrow(CompileError);
    expect(() => combined('sum', [[0.5, '1.0 / 0.0']])).toThrow(RuleError);
  });

  it('refuses a score that overflows when terms add up', () => {
    expect(() => combined('sum', [[1, 1e308], [1, 1e308]])).toThrow(expect.objectContaining({
      code: 'invalid-value', message: expect.stringMatching(/behaviors\.one\.intents\.wait.*Infinity/),
    }));
  });

  it.each([
    ['1.0 / 0.0', 0],
    ['2.0', 1e308],
  ] as const)('refuses a non-finite score before or after scaling %s by %s', (wait, factor) => {
    const behaviors = compileBehaviors(registry, set({
      behaviors: { one: { intents: { wait }, goals: [{ name: 'x', when: 'true', scale: { wait: factor } }] } },
    }));
    expect(() => scores(behaviors, 'one')).toThrow(expect.objectContaining({
      code: 'invalid-value', message: expect.stringMatching(/behaviors\.one\.intents\.wait.*Infinity/),
    }));
  });

  it('applies goals after combining, in the order declared', () => {
    const behaviors = compileBehaviors(registry, set({
      considerations: { half: flat(0.5) },
      behaviors: {
        one: {
          intents: { wait: { terms: [{ use: 'half', weight: 2 }] } },
          goals: [{ name: 'x', when: 'true', scale: { wait: -3 } }],
        },
      },
    }));
    expect(scores(behaviors, 'one')[2]).toBe(-3);
  });

  it('keeps scalar `intents` entries as expressions, neither curved nor clamped', () => {
    const behaviors = compileBehaviors(registry, set({
      behaviors: { literal: { intents: { wait: 5 } }, scalar: { intents: { wait: '2 + 3', attack: -4 } } },
    }));
    expect(scores(behaviors, 'literal')).toEqual([0, 0, 5]);
    expect(scores(behaviors, 'scalar')).toEqual([-4, -4, 5]);
  });

  it.each([{ scores: { wait: 1 } }, { scores: { wait: 1 }, intents: { wait: 2 } }])(
    'refuses `scores` at the key itself in %j', (one) => {
      expect(refusal({ behaviors: { one } }).issues).toEqual([
        { code: 'schema', path: 'behaviors.0.behaviors.one.scores', message: 'unknown key "scores"' },
      ]);
    },
  );

  it('refuses a term that names no consideration, a repeated `use`, and terms that are empty or absent', () => {
    const one = (entry: unknown) => ({ considerations: { half: flat(0.5) }, behaviors: { one: { intents: { wait: entry } } } });
    expect(refusal(one({ terms: [{ use: 'whole', weight: 1 }] })).issues[0].code).toBe('unknown');
    expect(refusal(one({ terms: [{ use: 'half', weight: 1 }, { use: 'half', weight: 2 }] })).issues[0].code).toBe('duplicate');
    expect(refusal(one({ terms: [] })).issues[0].code).toBe('schema');
    expect(refusal(one({ combine: 'product' })).issues[0].code).toBe('invalid');
    expect(refusal(one({ terms: [{ use: 'half' }] })).issues[0].code).toBe('schema');
  });

  it('allows 32 terms on an intent and refuses a 33rd, inherited ones counted', () => {
    const names = Array.from({ length: 33 }, (_, i) => `c${i}`);
    const considerations = Object.fromEntries(names.map((name) => [name, flat(1)]));
    const terms = (from: number, to: number) => names.slice(from, to).map((use) => ({ use, weight: 1 }));
    const behaviors = compileBehaviors(registry, set({ considerations, behaviors: { full: { intents: { wait: { terms: terms(0, 32) } } } } }));
    expect(scores(behaviors, 'full')[2]).toBe(32);
    const over = refusal({ considerations, behaviors: { full: { intents: { wait: { terms: terms(0, 33) } } } } });
    expect(over.issues.map((issue) => issue.code)).toEqual(['invalid']);
    const inherited = refusal({
      considerations,
      behaviors: { full: { intents: { wait: { terms: terms(0, 32) } } }, more: { extends: 'full', intents: { wait: { terms: terms(32, 33) } } } },
    });
    expect(inherited.issues[0].path).toBe('behaviors.more.intents.wait.terms');
  });
});

describe('considerations and helpers', () => {
  const parts = {
    helpers: {
      hurt: { params: { mark: 'string' }, type: 'number', value: 'reports.contact.filter(r, r.key == mark).map(r, 1.0 - r.fields.health).sum()' },
      twiceHurt: { params: { mark: 'string' }, type: 'number', value: 'hurt(mark) * 2.0' },
      bold: { type: 'int', value: 'all.scout.map(s, s.nerve).sum()' },
    },
    considerations: {
      targetHurt: { params: { mark: 'string' }, input: 'hurt(mark)', curve: { kind: 'linear', slope: 1, offset: 0 } },
      nerve: { params: { actor: 'scout' }, input: 'actor.nerve', curve: { kind: 'linear', slope: 0.25, offset: 0 } },
    },
  };

  it("fills a consideration's params from the intent's params and `actor` of the same names", () => {
    const behaviors = compileBehaviors(registry, set({
      ...parts,
      behaviors: { hunter: { intents: { attack: { terms: [{ use: 'targetHurt', weight: 4 }, { use: 'nerve', weight: 1 }] } } } },
    }));
    expect(scores(behaviors, 'hunter')).toEqual([3.5, 0.5, 0]);
  });

  it('works a helper out again for each decision and each list of arguments, however often one asks for it', () => {
    const behaviors = compileBehaviors(registry, set({
      ...parts, behaviors: { hunter: { intents: { attack: 'twiceHurt(mark) + hurt(mark) + hurt(mark)', wait: "hurt('orc') + hurt('rat')" } } },
    }));
    const playing = match();
    const hunter = behaviors.byName.get('hunter') as BehaviorSpec;
    const before = playing.request();
    // The same offer after the orc has been healed, scored by the same behavior: nothing is left over from before.
    const reports = structuredClone(before.reports) as { contact: { key: string; fields: { health: number } }[] };
    reports.contact.find((one) => one.key === 'orc')!.fields.health = 0.5;
    const after = { ...before, reports } as unknown as SeatRequest;
    expect(scoreRequest(hunter, before)).toEqual([3, 0, 0.75]);
    expect(scoreRequest(hunter, after)).toEqual([2, 0, 0.5]);
    expect(scoreRequest(hunter, before)).toEqual([3, 0, 0.75]);
  });

  it('calls helpers from scores, weights, goals, chooseParam, other helpers and the request alone', () => {
    const behaviors = compileBehaviors(registry, set({
      ...parts,
      behaviors: {
        one: {
          intents: {
            attack: 'twiceHurt(mark) + double(bold())',
            wait: { terms: [{ use: 'nerve', weight: "hurt('orc') * 4.0" }] },
          },
          goals: [{ name: 'finish', when: "hurt(mark) > 0.5", scale: { attack: 10 } }],
          chooseParam: { wait: { seconds: 'bold() * 2' } },
        },
      },
    }));
    expect(scores(behaviors, 'one')).toEqual([35, 2, 1.5]);
    const playing = match();
    const request: SeatRequest = playing.request();
    const one = behaviors.byName.get('one')!;
    expect(scoreRequest(one, request)).toEqual([35, 2, 1.5]);
    expect(playing.explainChoice(one).options[2].chosenValues).toEqual({ seconds: 4 });
    expect(chooseRequestValues(one, request, 2)).toEqual({ seconds: 4 });
  });

  it('merges considerations and helpers by name, a later set replacing an earlier one', () => {
    const base = set({
      ...parts,
      behaviors: { hunter: { intents: { attack: { terms: [{ use: 'targetHurt', weight: 1 }] } } } },
    });
    const harder = set({ helpers: { hurt: { params: { mark: 'string' }, type: 'number', value: '0.125' } } });
    expect(scores(compileBehaviors(registry, [base, harder]), 'hunter')).toEqual([0.125, 0.125, 0]);
    const inverted = set({ considerations: { targetHurt: { params: { mark: 'string' }, input: 'hurt(mark)', curve: { kind: 'polynomial', exponent: 1, invert: true } } } });
    expect(scores(compileBehaviors(registry, [base, inverted]), 'hunter')).toEqual([0.25, 1, 0]);
  });

  it('merges terms across sets by `use`, and keeps the combination a later set does not give', () => {
    const considerations = { a: flat(0.5), b: flat(0.25), c: flat(1) };
    const base = set({ considerations, behaviors: { one: { intents: { wait: { combine: 'product', terms: [{ use: 'a', weight: 1 }, { use: 'b', weight: 1 }] } } } } });
    const over = set({ behaviors: { one: { intents: { wait: { terms: [{ use: 'b', weight: 0 }, { use: 'c', weight: 1 }] } } } } });
    expect(scores(compileBehaviors(registry, [base, over]), 'one')[2]).toBeCloseTo(Math.sqrt(0.5), 12);
    const summed = set({ behaviors: { one: { intents: { wait: { combine: 'sum' } } } } });
    expect(scores(compileBehaviors(registry, [base, summed]), 'one')[2]).toBe(0.75);
  });

  it('refuses a consideration whose params the intent does not give with the same types', () => {
    const on = (intent: string, params: Record<string, string>) => refusal({
      considerations: { it: { params, input: '1', curve: { kind: 'step', threshold: 0 } } },
      behaviors: { one: { intents: { [intent]: { terms: [{ use: 'it', weight: 1 }] } } } },
    }).issues[0];
    expect(on('wait', { mark: 'string' }).code).toBe('unknown');
    expect(on('attack', { mark: 'int' }).code).toBe('type');
  });

  it('refuses a consideration input and a helper value that are not numbers of the declared type', () => {
    expect(refusal({ considerations: { it: { input: "'x'", curve: { kind: 'step', threshold: 0 } } } }).issues[0].code).toBe('type');
    expect(refusal({ helpers: { it: { type: 'int', value: '0.5' } } }).issues[0].code).toBe('type');
    expect(refusal({ helpers: { it: { type: 'wizard', value: '1' } } }).issues[0].code).toBe('unknown');
  });

  it('refuses a helper or a consideration that reads outside evidence scope (INV-6)', () => {
    for (const read of [
      'game.trap', 'all.ledger.size()', 'all.scout.map(s, s.purse).sum()', "memory.contact.size()", 'seats.size()',
    ]) {
      expect(refusal({ helpers: { peek: { type: 'int', value: read } } }).issues[0].path, read).toBe('helpers.peek.value');
      expect(refusal({ considerations: { peek: { input: read, curve: { kind: 'step', threshold: 0 } } } }).issues[0].path, read)
        .toBe('considerations.peek.input');
    }
    expect(() => compileBehaviors(registry, set({ helpers: { peek: { params: { me: 'scout' }, type: 'int', value: 'me.purse' } } }))).toThrow(CompileError);
    expect(() => compileBehaviors(registry, set({ helpers: { peek: { params: { book: 'ledger' }, type: 'int', value: '1' } } }))).toThrow(CompileError);
    expect(() => compileBehaviors(registry, set({ considerations: { peek: { params: { actor: 'scout' }, input: 'actor.purse', curve: { kind: 'step', threshold: 0 } } } }))).toThrow(CompileError);
  });

  it('gives a helper the params it declares and no others', () => {
    expect(refusal({ helpers: { it: { type: 'string', value: 'mark' } } }).issues[0].code).toBe('unknown');
    expect(refusal({ helpers: { it: { type: 'int', value: 'actor.nerve' } } }).issues[0].code).toBe('unknown');
    expect(refusal({ helpers: { it: { params: { tables: 'int' }, type: 'int', value: '1' } } }).issues[0].code).toBe('invalid');
  });

  it('refuses helpers that call themselves, directly or through each other (INV-2)', () => {
    expect(refusal({ helpers: { a: { type: 'int', value: 'a()' } } }).issues[0].code).toBe('cycle');
    expect(refusal({ helpers: { a: { type: 'int', value: 'b()' }, b: { type: 'int', value: 'true ? 1 : c()' }, c: { type: 'int', value: '[1].map(x, a()).sum()' } } }).issues[0].code).toBe('cycle');
  });

  it('refuses a helper named for a function expressions already have', () => {
    for (const name of ['min', 'size', 'distance', 'floorDiv', 'has', 'map', 'aware', 'targets']) {
      expect(refusal({ helpers: { [name]: { params: { x: 'string' }, type: 'int', value: '1' } } }).issues[0], name)
        .toMatchObject({ code: 'duplicate', path: `helpers.${name}` });
    }
  });

  it('refuses a ruleset expression that calls a helper: helpers belong to behaviors', () => {
    compileBehaviors(registry, set({ helpers: { bold: { type: 'int', value: '1' } } }));
    const doc = ruleset();
    (doc.intents.wait as Record<string, unknown>).gates = ['bold() > 0'];
    expect(() => compile({ base: doc })).toThrow(CompileError);
  });
});

describe('profiles that extend one another', () => {
  const considerations = { a: flat(0.5), b: flat(0.25), c: flat(1) };
  const hunter = {
    intents: {
      wait: { combine: 'sum', terms: [{ use: 'a', weight: 1 }, { use: 'b', weight: 1 }] },
      attack: 3,
    },
    goals: [{ name: 'calm', when: 'true', scale: { wait: 2 } }, { name: 'keen', when: 'true', scale: { attack: 2 } }],
  };
  const compiled = (behaviors: Record<string, unknown>) => compileBehaviors(registry, set({ considerations, behaviors }));

  it('inherits what it does not override', () => {
    expect(scores(compiled({ hunter, same: { extends: 'hunter' } }), 'same')).toEqual([6, 6, 1.5]);
  });

  it('overrides terms by `use`, goals by name and intents by name', () => {
    const behaviors = compiled({
      hunter,
      reckless: {
        extends: 'hunter',
        intents: { wait: { terms: [{ use: 'b', weight: 4 }, { use: 'c', weight: 1 }] }, attack: { terms: [{ use: 'c', weight: 7 }] } },
        goals: [{ name: 'calm', when: 'true', scale: { wait: 10 } }],
      },
    });
    expect(scores(behaviors, 'reckless')).toEqual([14, 14, 25]);
    expect(scores(behaviors, 'hunter')).toEqual([6, 6, 1.5]);
  });

  it('overrides the combination alone, and a structured entry with a scalar', () => {
    const behaviors = compiled({
      hunter,
      strict: { extends: 'hunter', intents: { wait: { combine: 'product' } } },
      blunt: { extends: 'hunter', intents: { wait: 9 } },
    });
    expect(scores(behaviors, 'strict')[2]).toBeCloseTo(2 * Math.sqrt(0.125), 12);
    expect(scores(behaviors, 'blunt')[2]).toBe(18);
  });

  it('inherits through a chain, and from a behavior a later set changes', () => {
    const behaviors = compileBehaviors(registry, [
      set({ considerations, behaviors: { youngest: { extends: 'younger' }, younger: { extends: 'hunter' }, hunter } }),
      set({ behaviors: { hunter: { intents: { attack: 5 } } } }),
    ]);
    expect(scores(behaviors, 'youngest')).toEqual([10, 10, 1.5]);
  });

  it('refuses a cycle, of one or of several (INV-2)', () => {
    expect(refusal({ behaviors: { a: { extends: 'a' } } }).issues.map((issue) => issue.code)).toEqual(['cycle']);
    expect(refusal({ behaviors: { a: { extends: 'b' }, b: { extends: 'c' }, c: { extends: 'a' }, d: { extends: 'a' } } }).issues.map((issue) => issue.code)).toEqual(['cycle']);
  });

  it('refuses a parent no set defines', () => {
    expect(refusal({ behaviors: { a: { extends: 'nobody' } } }).issues[0]).toMatchObject({ code: 'unknown', path: 'behaviors.a.extends' });
  });

  it('refuses a behavior that names priors in a set with nothing to read', () => {
    expect(refusal({ behaviors: { a: { priors: { default: {} } } } }).issues[0]).toMatchObject({ code: 'invalid', path: 'behaviors.a.priors' });
  });
});
