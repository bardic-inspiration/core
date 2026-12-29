// How a behavior's scores become a choice: the best option, or a weighted draw
// (docs/format.md "Selection").

import { describe, expect, it } from 'vitest';
import {
  CompileError, Match, UtilitySeat, compile, compileBehaviors, fork, loadScenario, replay,
  type BehaviorSpec, type Behaviors, type Registry, type Scenario,
} from '../src/index.ts';
import { exp } from '../src/lib/math.ts';

/** One seat names one of four marks, and is asked again each time. */
const ruleset = () => ({
  format: 5,
  ruleset: { id: 'pick', version: '1.0.0' },
  seats: ['a'],
  kinds: { scout: { public: true, agent: { seat: 'owner' }, fields: { owner: 'seat' } } },
  intents: {
    mark: { actor: 'scout', params: { at: { type: 'int', in: '[0, 1, 2, 3]' } }, effects: [] },
  },
  flow: Array.from({ length: 40 }, () => ({ prompt: { agent: 'all.scout.first()', offer: ['mark'] } })),
});

const registry: Registry = compile({ base: ruleset() });

const set = (behaviors: Record<string, unknown>, id = 'default') => ({
  format: 5, behaviorSet: { id }, ruleset: { id: 'pick', version: '1.0.0' }, behaviors,
});

/** Scores 1, 2, 0 and 1 for marks 0 to 3. */
const uneven = { mark: '[1, 2, 0, 1][at]' };

const scenario: Scenario = loadScenario(registry, {
  format: 5, scenario: { id: 's' }, ruleset: { id: 'pick', version: '1.0.0' }, seats: { a: {} },
  entities: [{ id: 's1', kind: 'scout', fields: { owner: 'a' } }],
});

const behaviorOf = (behavior: Record<string, unknown>): BehaviorSpec =>
  compileBehaviors(registry, set({ it: behavior })).byName.get('it')!;

/** The marks a behavior names, asked `count` times over at one decision, drawing on from the seat's stream. */
const draws = (behavior: Record<string, unknown>, count: number, seed = 1): number[] => {
  const match = new Match(registry, scenario, seed);
  match.advance();
  const seat = new UtilitySeat(behaviorOf(behavior));
  const request = match.request();
  return Array.from({ length: count }, () => seat.choose(request) as number);
};

const frequencies = (chosen: number[]): number[] => [0, 1, 2, 3].map((mark) => chosen.filter((c) => c === mark).length / chosen.length);

/** The choices the spec's three steps make for `scores`, drawing from the same stream. */
const expected = (scores: number[], count: number, { top = scores.length, temperature = 1 } = {}, seed = 1): number[] => {
  const match = new Match(registry, scenario, seed);
  match.advance();
  const kept = scores.map((score, index) => ({ score, index })).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, top);
  const q = Math.min(1_000_000, Math.floor((2 ** 31 - 1) / kept.length));
  const weights = kept.map(({ score }) => Math.round(exp((score - kept[0].score) / temperature) * q));
  const total = weights.reduce((sum, w) => sum + w, 0);
  return Array.from({ length: count }, () => {
    const r = match.pick(total);
    let running = 0;
    return kept[weights.findIndex((w) => (running += w) > r)].index;
  });
};

describe('select: best', () => {
  it('is the default, and draws from the seat only to break a tie', () => {
    const tied = { intents: { mark: '[1, 2, 2, 1][at]' } };
    const chosen = draws(tied, 24);
    expect(draws({ ...tied, select: { mode: 'best' } }, 24)).toEqual(chosen);

    const match = new Match(registry, scenario, 1);
    match.advance();
    expect(chosen).toEqual(Array.from({ length: 24 }, () => [1, 2][match.pick(2)]));
  });

  it('draws nothing when one option is best', () => {
    const match = new Match(registry, scenario, 1);
    match.run({ a: new UtilitySeat(behaviorOf({ intents: uneven })) });
    expect(match.log.filter((e) => e.t === 'intent').some((e) => 'rng' in e)).toBe(false);
  });
});

describe('select: weighted', () => {
  const weighted = { intents: uneven, select: { mode: 'weighted' } };

  it('pins its choices for fixed scores and seeds', () => {
    expect(draws(weighted, 16, 1)).toEqual([1, 0, 1, 3, 3, 1, 1, 0, 3, 0, 2, 0, 3, 1, 1, 1]);
    expect(draws(weighted, 16, 2)).toEqual([1, 0, 1, 1, 2, 1, 1, 1, 1, 1, 0, 3, 3, 2, 1, 3]);
  });

  it('weighs, keeps and draws as the three steps say', () => {
    expect(draws(weighted, 200)).toEqual(expected([1, 2, 0, 1], 200));
    expect(draws({ intents: uneven, select: { mode: 'weighted', temperature: 3 } }, 200))
      .toEqual(expected([1, 2, 0, 1], 200, { temperature: 3 }));
  });

  it('keeps the first `top` options by score and then index', () => {
    const chosen = draws({ intents: uneven, select: { mode: 'weighted', top: 2 } }, 400);
    expect(new Set(chosen)).toEqual(new Set([1, 0]));
    expect(chosen).toEqual(expected([1, 2, 0, 1], 400, { top: 2 }));
    expect(new Set(draws({ intents: uneven, select: { mode: 'weighted', top: 1 } }, 20))).toEqual(new Set([1]));
    expect(new Set(draws({ intents: uneven, select: { mode: 'weighted', top: 9 } }, 400))).toEqual(new Set([0, 1, 2, 3]));
  });

  it.each([1, 0.5])('chooses each option as often as its weight, at temperature %s', (temperature) => {
    const weights = [1, 2, 0, 1].map((score) => Math.exp((score - 2) / temperature));
    const total = weights.reduce((sum, w) => sum + w, 0);
    frequencies(draws({ intents: uneven, select: { mode: 'weighted', temperature } }, 20_000))
      .forEach((share, mark) => expect(Math.abs(share - weights[mark] / total)).toBeLessThan(0.015));
  });

  it.each([
    ['at == 1 ? 0.0 / 0.0 : 0.0', 'NaN'],
    ['0.0 / 0.0', 'NaN'],
    ['at >= 2 ? 1.0 / 0.0 : 5.0', 'Infinity'],
    ['-1.0 / 0.0', '-Infinity'],
  ])('stops before drawing when %s gives %s', (mark, value) => {
    const match = new Match(registry, scenario, 1);
    const seat = new UtilitySeat(behaviorOf({ intents: { mark }, select: { mode: 'weighted' } }));
    expect(() => match.step({ a: seat })).toThrow(expect.objectContaining({
      name: 'RuleError', code: 'invalid-value', message: expect.stringMatching(new RegExp(`behaviors\\.it\\.intents\\.mark.*${value}`)),
    }));
    expect(match.log.some((e) => e.t === 'intent')).toBe(false);
  });

  it('goes on with the same choices from a snapshot, a replay and a fork (INV-3)', () => {
    const seats = { a: new UtilitySeat(behaviorOf(weighted)) };
    const whole = new Match(registry, scenario, 7);
    whole.run(seats);

    const half = new Match(registry, scenario, 7);
    for (let i = 0; i < 20; i++) half.step(seats);
    const resumed = Match.restore(registry, scenario, JSON.parse(JSON.stringify(half.snapshot())));
    resumed.run(seats);
    expect(resumed.log).toEqual(whole.log);
    expect(replay(registry, scenario, whole.log).log).toEqual(whole.log);

    const at = whole.log.filter((e) => e.t === 'intent')[10].seq;
    const branch = fork(registry, scenario, whole.log, at);
    branch.run(seats);
    expect(branch.log).toEqual(whole.log);
  });
});

describe('select: inheritance', () => {
  const written = (behaviors: Behaviors, name: string) => behaviors.byName.get(name)!.select;

  it('is inherited, and a child or a later set overrides it whole', () => {
    const base = set({
      parent: { intents: uneven, select: { mode: 'weighted', top: 2, temperature: 3 } },
      heir: { extends: 'parent' },
      child: { extends: 'parent', select: { mode: 'weighted' } },
      plain: { extends: 'parent', select: { mode: 'best' } },
      bare: { intents: uneven },
    });
    const behaviors = compileBehaviors(registry, base);
    expect(written(behaviors, 'heir')).toEqual({ mode: 'weighted', top: 2, temperature: 3 });
    expect(written(behaviors, 'child')).toEqual({ mode: 'weighted', temperature: 1 });
    expect(written(behaviors, 'plain')).toEqual({ mode: 'best' });
    expect(written(behaviors, 'bare')).toEqual({ mode: 'best' });
    const later = compileBehaviors(registry, [base, set({ parent: { select: { mode: 'best' } } }, 'later')]);
    expect(written(later, 'heir')).toEqual({ mode: 'best' });
  });
});

describe('select: refusals', () => {
  it.each([
    ['a temperature of 0', { mode: 'weighted', temperature: 0 }],
    ['a temperature below 0', { mode: 'weighted', temperature: -1 }],
    ['an infinite temperature', { mode: 'weighted', temperature: Infinity }],
    ['a top of 0', { mode: 'weighted', top: 0 }],
    ['a top that is not whole', { mode: 'weighted', top: 1.5 }],
    ['an unknown mode', { mode: 'worst' }],
    ['no mode', { top: 1 }],
    ['a top under best', { mode: 'best', top: 1 }],
  ])('refuses %s', (_, select) => {
    expect(() => behaviorOf({ intents: uneven, select })).toThrow(CompileError);
  });
});
