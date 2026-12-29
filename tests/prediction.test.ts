// What a behavior predicts another agent will do next, from its priors and the
// precedents it reads (docs/format.md "Prediction").

import { describe, expect, it } from 'vitest';
import {
  CompileError, compile, compileBehaviors, loadScenario, Match, RuleError, UtilitySeat,
  type BehaviorSpec, type Registry,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { MAX_PREDICTED_INTENTS, MAX_PREDICTION_TARGETS } from '../src/runtime/predict.ts';
import { scoreRequest } from '../src/runtime/request.ts';

/** One action the scout was told: who, and what. */
type Told = [who: string, did: string];

/** More intents than a prediction keeps, in declaration order. */
const MANY = Array.from({ length: MAX_PREDICTED_INTENTS + 2 }, (_, i) => `act${i}`);
const DEEDS = ['fire', 'hide', 'wait', ...MANY];

/** A scout is told what `told` says, and can tell apart the agents of `seen`: their keys and what they look like. */
const ruleset = (told: readonly Told[], seen: Record<string, string>) => ({
  format: 5,
  ruleset: { id: 'watch', version: '1.0.0' },
  seats: ['a'],
  uses: [{ pattern: 'witness', with: { kind: 'scout', report: 'acted', intent: 'deed' } }],
  enums: { deed: DEEDS },
  kinds: {
    scout: { public: true, agent: { seat: 'owner' }, fields: { owner: 'seat' } },
    beast: { fields: { plan: 'string' } },
  },
  reports: { seen: { fields: { looks: 'string' } } },
  intents: Object.fromEntries(DEEDS.map((name) => [name, { actor: 'scout', effects: [] }])),
  flow: [
    ...told.map(([who, did], at) => ({ call: 'actedTo', with: { to: 'all.scout[0]', who: `'${who}'`, did: `'${did}'`, at: String(at) } })),
    ...Object.entries(seen).map(([key, looks]) => ({ observe: { to: 'all.scout[0]', report: 'seen', key: `'${key}'`, with: { looks: `'${looks}'` } } })),
    { prompt: { agent: 'all.scout[0]', offer: ['fire', 'hide', 'wait'] } },
  ],
});

const SEEN = { orc: 'brute', ogre: 'brute', rat: '', bat: '' };

const compiled = (told: readonly Told[] = [], seen: Record<string, string> = SEEN): Registry =>
  compile({ kit: standardKit, base: ruleset(told, seen) });

const playing = (registry: Registry, plan = 'sleep'): Match => {
  const match = new Match(registry, loadScenario(registry, {
    format: 5, scenario: { id: 's' }, ruleset: { id: 'watch', version: '1.0.0' }, seats: { a: {} },
    entities: [{ id: 's1', kind: 'scout', fields: { owner: 'a' } }, { id: 'orc', kind: 'beast', fields: { plan } }],
  }), 1);
  match.advance();
  return match;
};

const precedents = { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: 'r.fields.did' };
const actors = [{ each: 'c', in: 'recall.seen', key: 'c.key', archetype: 'c.fields.looks', kind: "'creature'" }];

const set = (behaviors: Record<string, unknown>, parts: Record<string, unknown> = {}, id = 'default') => ({
  format: 5, behaviorSet: { id }, ruleset: { id: 'watch', version: '1.0.0' }, precedents, actors, behaviors, ...parts,
});

/** Scores each offered intent with the probability that `target` chooses it. */
const asking = (target: string, priors?: unknown) => ({
  ...(priors ? { priors } : {}),
  intents: Object.fromEntries(['fire', 'hide', 'wait'].map((name) => [name, `predict('${target}', '${name}')`])),
});

const scoresOf = (registry: Registry, behavior: BehaviorSpec, match = playing(registry)): number[] => {
  const request = match.request();
  const scores = scoreRequest(behavior, request);
  const decision = match.advance()!;
  expect(match.scores(behavior, decision.seat, decision.options, decision.agent)).toEqual(scores);
  return scores;
};

/** `[fire, hide, wait]` for `target`, under `priors`. */
const predicted = (priors: unknown, told: readonly Told[] = [], target = 'orc'): number[] => {
  const registry = compiled(told);
  return scoresOf(registry, compileBehaviors(registry, set({ one: asking(target, priors) })).byName.get('one')!);
};

const even = { default: { fire: 1, hide: 1, wait: 2 } };

describe('predicting', () => {
  it('is the normalized prior with no precedent', () => {
    expect(predicted(even)).toEqual([0.25, 0.25, 0.5]);
  });

  it('rises toward 1 as one intent is seen again and again', () => {
    const seen = [1, 4, 16, 28].map((n) => predicted(even, Array.from({ length: n }, (): Told => ['orc', 'fire']))[0]);
    expect(seen).toEqual([2 / 5, 5 / 8, 17 / 20, 29 / 32]);
  });

  it('counts each precedent by `precedentWeight` and its memory weight', () => {
    expect(predicted({ ...even, precedentWeight: 4 }, [['orc', 'fire']])).toEqual([5 / 8, 1 / 8, 2 / 8]);
    expect(predicted({ ...even, precedentWeight: 0 }, [['orc', 'fire']])).toEqual([0.25, 0.25, 0.5]);
    const registry = compiled([['orc', 'fire'], ['orc', 'hide']]);
    const short = { ...asking('orc', even), memory: { length: 1 } };
    expect(scoresOf(registry, compileBehaviors(registry, set({ one: short })).byName.get('one')!)).toEqual([0.2, 0.4, 0.4]);
  });

  it('takes each prior from `byArchetype`, else `byKind`, else `default`, else 0', () => {
    const priors = { default: { fire: 9, hide: 9 }, byKind: { beast: { fire: 7 } }, byArchetype: { brute: { fire: 3 } } };
    expect(predicted(priors)).toEqual([3 / 12, 9 / 12, 0]);
    const registry = compiled();
    const kinds = [{ ...actors[0], kind: "'beast'" }];
    const at = (target: string) =>
      scoresOf(registry, compileBehaviors(registry, set({ one: asking(target, priors) }, { actors: kinds })).byName.get('one')!);
    expect(at('orc')).toEqual([3 / 12, 9 / 12, 0]);
    expect(at('rat')).toEqual([7 / 16, 9 / 16, 0]);
  });

  it('adds `archetypeShare` of what others of the target\'s archetype did', () => {
    const told: Told[] = [['ogre', 'fire'], ['ogre', 'fire'], ['rat', 'hide']];
    expect(predicted({ ...even, archetypeShare: 0.5 }, told)).toEqual([0.4, 0.2, 0.4]);
    expect(predicted(even, told)).toEqual([0.25, 0.25, 0.5]);
    // Two actors with no archetype are not alike.
    expect(predicted({ ...even, archetypeShare: 1 }, told, 'bat')).toEqual([0.25, 0.25, 0.5]);
  });

  it('names the likeliest intent, and ties go to declaration order', () => {
    const registry = compiled();
    const top = (priors?: unknown) => {
      const one = { ...(priors ? { priors } : {}), intents: Object.fromEntries(['fire', 'hide', 'wait'].map((name) => [name, `predictTop('orc') == '${name}' ? 1 : 0`])) };
      return scoresOf(registry, compileBehaviors(registry, set({ one })).byName.get('one')!);
    };
    expect(top(even)).toEqual([0, 0, 1]);
    expect(top({ default: { wait: 1, hide: 1 } })).toEqual([0, 1, 0]);
    // With no candidate it is '', and every probability is 0.
    expect(top()).toEqual([0, 0, 0]);
    expect(predicted(undefined)).toEqual([0, 0, 0]);
  });

  it(`keeps the ${MAX_PREDICTED_INTENTS} greatest candidates, ties by declaration order`, () => {
    const registry = compiled();
    const last = MANY.at(-1)!;
    const priors = { default: { ...Object.fromEntries(MANY.map((name) => [name, 1])), [last]: 2 } };
    const one = { priors, intents: { fire: `predict('orc', '${last}')`, hide: `predict('orc', '${MANY.at(-3)}')`, wait: `predict('orc', 'act0')` } };
    // The last declared has the most, so of the others the last two are left out.
    const total = MAX_PREDICTED_INTENTS + 1;
    expect(scoresOf(registry, compileBehaviors(registry, set({ one })).byName.get('one')!)).toEqual([2 / total, 0, 1 / total]);
  });

  it('works through helpers, considerations, weights and goals', () => {
    const registry = compiled([['orc', 'fire']]);
    const parts = {
      helpers: { risk: { type: 'number', value: "predict('orc', 'fire')" } },
      considerations: { risky: { input: 'risk()', curve: { kind: 'linear', slope: 1.0, offset: 0.0 } } },
    };
    const one = {
      priors: even,
      intents: { fire: { terms: [{ use: 'risky', weight: "predict('orc', 'wait')" }] }, hide: 'risk()', wait: 1 },
      goals: [{ name: 'brace', when: "predictTop('orc') != ''", scale: { wait: 3 } }],
    };
    expect(scoresOf(registry, compileBehaviors(registry, set({ one }, parts)).byName.get('one')!)).toEqual([0.4 * 0.4, 0.4, 3]);
  });

  it('shows the same prediction whatever the target hides (INV-6)', () => {
    const registry = compiled([['orc', 'fire']]);
    const behavior = compileBehaviors(registry, set({ one: asking('orc', even) })).byName.get('one')!;
    expect(scoresOf(registry, behavior, playing(registry, 'flee'))).toEqual(scoresOf(registry, behavior, playing(registry, 'charge')));
  });

  it('gives a second profile on one decision what scoring it first would', () => {
    const registry = compiled([['orc', 'fire']]);
    const { byName } = compileBehaviors(registry, set({
      one: asking('orc', even), two: asking('orc', { default: { hide: 1 }, precedentWeight: 2 }),
    }));
    const match = playing(registry);
    const decision = match.advance()!;
    const score = (name: string) => match.scores(byName.get(name)!, decision.seat, decision.options, decision.agent);
    const second = [score('one'), score('two')][1];
    expect(second).toEqual([2 / 3, 1 / 3, 0]);
    expect(score('two')).toEqual(second);
  });

  it('plays a seat', () => {
    const registry = compiled([['orc', 'hide']]);
    const behavior = compileBehaviors(registry, set({ one: asking('orc', { default: { fire: 0.5 } }) })).byName.get('one')!;
    expect(new UtilitySeat(behavior).choose(playing(registry).request())).toBe(1);
  });

  it('is inherited by `extends`, and a child overrides it by intent name', () => {
    const registry = compiled();
    const behaviors = {
      base: asking('orc', { default: { fire: 1, hide: 1 }, byArchetype: { brute: { wait: 1 } } }),
      child: { extends: 'base', priors: { default: { hide: 2 }, byArchetype: { brute: { fire: 5 } } } },
    };
    const behavior = compileBehaviors(registry, set(behaviors)).byName.get('child')!;
    expect(scoresOf(registry, behavior)).toEqual([5 / 8, 2 / 8, 1 / 8]);
  });
});

describe('refusing a prediction', () => {
  const failing = (run: () => unknown): RuleError => {
    try {
      run();
    } catch (error) {
      if (error instanceof RuleError) return error;
      throw error;
    }
    throw new Error('it ran');
  };

  it('is a RuleError for a target that `actors` does not list', () => {
    expect(failing(() => predicted(even, [['ghost', 'fire']], 'ghost')).code).toBe('missing');
  });

  it(`is a RuleError for more than ${MAX_PREDICTION_TARGETS} targets in one decision`, () => {
    const seen = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, '']));
    const one = { priors: even, intents: { fire: "recall.seen.map(c, predict(c.key, 'fire')).sum()" } };
    const score = (n: number) => {
      const registry = compiled([], seen(n));
      return scoreRequest(compileBehaviors(registry, set({ one })).byName.get('one')!, playing(registry).request());
    };
    expect(score(MAX_PREDICTION_TARGETS)[0]).toBe(MAX_PREDICTION_TARGETS / 4);
    expect(failing(() => score(MAX_PREDICTION_TARGETS + 1)).code).toBe('limit');
  });

  const refusedAt = (behaviors: Record<string, unknown>, parts: Record<string, unknown> = {}): string[] => {
    try {
      compileBehaviors(compiled(), set(behaviors, parts));
    } catch (error) {
      if (error instanceof CompileError) return error.issues.map((issue) => issue.path);
      throw error;
    }
    throw new Error('the set compiled');
  };
  const priors = (value: unknown, parts?: Record<string, unknown>) => refusedAt({ one: { priors: value } }, parts);

  it('refuses priors that name what the ruleset does not declare, or are no count', () => {
    expect(priors({ default: { fly: 1 } })).toEqual(['behaviors.one.priors.default.fly']);
    expect(priors({ byKind: { dragon: { fire: 1 } } })).toEqual(['behaviors.one.priors.byKind.dragon']);
    expect(priors({ byArchetype: { brute: { fly: 1 } } })).toEqual(['behaviors.one.priors.byArchetype.brute.fly']);
    expect(priors({ default: { fire: -1 } })).not.toEqual([]);
    expect(priors({ default: { fire: Infinity } })).toEqual(['behaviors.one.priors.default.fire']);
    expect(priors({ archetypeShare: 2 })).not.toEqual([]);
    expect(priors({ precedentWeight: -1 })).not.toEqual([]);
  });

  it('refuses what has nothing to read', () => {
    const none = { precedents: undefined, actors: undefined };
    expect(priors(even, none)).toEqual(['behaviors.one.priors']);
    const one = { one: { intents: { fire: "predict('orc', 'fire')" } } };
    expect(refusedAt(one, none)).toEqual(['behaviors.one.intents.fire']);
    expect(refusedAt(one, { actors: undefined })).toEqual(['behaviors.one.intents.fire']);
    const bare = [{ each: 'c', in: 'recall.seen', key: 'c.key' }];
    expect(priors({ byArchetype: {} }, { actors: bare })).toEqual(['behaviors.one.priors.byArchetype']);
    expect(priors({ archetypeShare: 0.5 }, { actors: bare })).toEqual(['behaviors.one.priors.archetypeShare']);
    expect(priors({ byKind: {} }, { actors: bare })).toEqual(['behaviors.one.priors.byKind']);
    expect(() => compileBehaviors(compiled(), set({ one: { priors: { archetypeShare: 0 } } }, { actors: bare }))).not.toThrow();
  });

  it('refuses a prediction in what predictions are worked out from, directly or through a helper', () => {
    const helpers = {
      top: { type: 'string', value: "predictTop('orc')" },
      twice: { type: 'string', value: 'top()' },
    };
    expect(refusedAt({ one: {} }, { helpers, precedents: { ...precedents, actor: 'twice()' } })).toEqual(['precedents.actor']);
    expect(refusedAt({ one: {} }, { actors: [{ ...actors[0], kind: "predictTop('orc')" }] })).toEqual(['actors.0.kind']);
    expect(refusedAt({ one: { memory: { length: "int(predict('orc', 'fire'))" } } })).toEqual(['behaviors.one.memory.length']);
  });

  it('keeps `predict` and `predictTop` to behaviors', () => {
    const helpers = { predict: { type: 'int', value: '1' } };
    expect(refusedAt({ one: {} }, { helpers })).toEqual(['helpers.predict']);
    const base = ruleset([], {});
    base.intents.fire = { actor: 'scout', gates: ["predict('orc', 'fire') > 0.0"], effects: [] } as never;
    expect(() => compile({ kit: standardKit, base })).toThrow(CompileError);
  });
});
