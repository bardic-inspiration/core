// `analyzeMatch` and `analyzeMatches`: whether a behavior's settings matter, worked out after play from the log
// (docs/decisions.md "Measuring"). Every number below is worked out by hand.

import { describe, expect, it } from 'vitest';
import {
  analyzeMatch, analyzeMatches, CompileError, compile, compileBehaviors, loadScenario, Match,
  type OptionQuery, type Registry, type Scenario,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';

/**
 * Scout `s1` marks `masked` or `rat`, or waits. Scout `s2` then moves, and `s1` and `s2` do both once more.
 * `offer` is what `s1` is offered, and `then` what happens before it is offered it again.
 */
const ruleset = (offer = ['attack', 'wait'], then: unknown[] = []) => ({
  format: 5,
  ruleset: { id: 'duel', version: '1.0.0' },
  seats: ['a', 'b'],
  uses: [{ pattern: 'witness', with: { kind: 'scout', report: 'acted', intent: 'deed' } }],
  enums: { deed: ['attack', 'wait', 'flee'] },
  globals: { round: { type: 'int', default: 0, public: true } },
  kinds: {
    scout: { public: true, agent: { seat: 'owner' }, fields: { owner: 'seat' } },
    beast: { fields: {} },
  },
  reports: { contact: { subject: 'scout', fields: { health: 'number' } } },
  intents: {
    attack: { actor: 'scout', params: { mark: { type: 'string', in: 'reports.contact.map(r, r.key)' } }, effects: [] },
    wait: { actor: 'scout', effects: [] },
    flee: { actor: 'scout', effects: [] },
  },
  flow: [
    { observe: { to: 'all.scout[0]', report: 'contact', key: "'masked'", with: { health: '0.25' }, subject: 'all.scout[1]' } },
    { observe: { to: 'all.scout[0]', report: 'contact', key: "'rat'", with: { health: '1.0' }, subject: 'all.scout[0]' } },
    { prompt: { agent: 'all.scout[0]', offer } },
    { prompt: { agent: 'all.scout[1]', offer: ['wait', 'flee'] } },
    { set: { 'game.round': '1' } },
    ...then,
    { prompt: { agent: 'all.scout[0]', offer } },
    { prompt: { agent: 'all.scout[1]', offer: ['wait', 'flee'] } },
  ],
});

const linear = { kind: 'linear', slope: 1, offset: 0 };
const considerations = {
  hurt: { params: { mark: 'string' }, input: 'reports.contact.filter(r, r.key == mark)[0].fields.health', curve: { kind: 'linear', slope: -1, offset: 1 } },
  healthy: { params: { mark: 'string' }, input: 'reports.contact.filter(r, r.key == mark)[0].fields.health', curve: linear },
  late: { input: 'game.round', curve: linear },
  none: { input: '0.0', curve: linear },
  full: { input: '1.0', curve: linear },
};

const set = (behaviors: Record<string, unknown>) => ({
  format: 5, behaviorSet: { id: 'default' }, ruleset: { id: 'duel', version: '1.0.0' },
  precedents: { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: 'r.fields.did' },
  actors: [{ each: 's', in: 'all.scout', key: 's.id' }, { each: 'c', in: 'reports.contact', key: 'c.key' }],
  considerations,
  behaviors,
});

const registry: Registry = compile({ kit: standardKit, base: ruleset() });

const scenarioDoc = (behavior?: string) => ({
  format: 5, scenario: { id: 's' }, ruleset: { id: 'duel', version: '1.0.0' },
  seats: { a: behavior ? { behavior } : {}, b: {} },
  entities: [{ id: 's1', kind: 'scout', fields: { owner: 'a' } }, { id: 's2', kind: 'scout', fields: { owner: 'b' } }],
});

const behaviors = compileBehaviors(registry, set({
  // `attack` scores: `masked` 0.75 * 2 = 1.5, `rat` 0. `wait` 1.
  decisive: { intents: { attack: { terms: [{ use: 'hurt', weight: 2 }, { use: 'none', weight: 1 }] }, wait: '1.0' } },
  guesser: { priors: { default: { wait: 3, flee: 1 } }, intents: { attack: "predict('s2', 'flee')", wait: "predict('masked', 'wait')" } },
  drawn: { intents: { attack: "mark == 'rat' ? 0.0 : 0.0", wait: '0.0' }, select: { mode: 'weighted', temperature: 1 } },
}));

const scenario: Scenario = loadScenario(registry, scenarioDoc());

/** `s1` makes the choice `take` each time, and `s2` takes `moves`. */
const played = (moves: readonly string[], on: Scenario = scenario, take: OptionQuery = { intent: 'wait' }, by: Registry = registry) => {
  const match = new Match(by, on, 1);
  for (const move of moves) {
    match.advance();
    match.choose(take);
    match.advance();
    match.choose({ intent: move });
  }
  match.advance();
  return match.log;
};

const log = played(['flee', 'wait']);

describe('dominance and ignored terms', () => {
  const found = analyzeMatch(registry, scenario, log, behaviors, { bind: { a: 'decisive' } });

  it('shows a term that decides everything as dominant', () => {
    // Without it the scores are [0, 0, 1], so the top choice moves from `masked` to `wait` each time.
    const hurt = found.dominance.find((d) => d.term === 'hurt')!;
    expect(hurt).toEqual({ behavior: 'decisive', intent: 'attack', term: 'hurt', decisions: 2, flipRate: 1, varianceShare: 1 });
  });

  it('shows a constant term as ignored', () => {
    expect(found.dominance.find((d) => d.term === 'none')).toEqual(
      { behavior: 'decisive', intent: 'attack', term: 'none', decisions: 2, flipRate: 0, varianceShare: 0 });
    expect(found.ignored).toEqual([{ behavior: 'decisive', intent: 'attack', term: 'none' }]);
  });

  it('reports only terms: a score written as one expression is not one', () => {
    expect(found.dominance.map((d) => d.term)).toEqual(['hurt', 'none']);
  });

  it.each([
    { where: 'adding terms', weights: [-1e308, 1e308, 1e308], factors: [], overflow: 'Infinity' },
    { where: 'scaling the score', weights: [2, -2], factors: [1e308, 0], overflow: '-Infinity' },
  ])('refuses overflow while $where after leaving a term out', ({ weights, factors, overflow }) => {
    const terms = weights.map((weight, i) => ({ use: 'one' + i, weight }));
    const goals = factors.map((attack, i) => ({ name: 'goal' + i, when: 'true', scale: { attack } }));
    const scored = compileBehaviors(registry, {
      ...set({ risk: { intents: { attack: { terms }, wait: '1.0' }, goals } }),
      considerations: Object.fromEntries(terms.map(({ use }) => [use, considerations.full])),
    });
    const bind = { a: 'risk' };
    // The full score is finite. Removing the first term overflows, before a later zero factor can turn infinity into NaN.
    const error = expect.objectContaining({
      code: 'invalid-value', message: expect.stringContaining(`behaviors.risk.intents.attack: the score must be finite, got ${overflow}`),
    });
    expect(() => analyzeMatch(registry, scenario, log, scored, { bind })).toThrow(error);
    expect(() => analyzeMatches(registry, [{ scenario, log }], scored, { bind })).toThrow(error);
  });

  it('counts a tie that removing a term makes or breaks as a flip', () => {
    // `masked` is 0.75 * 1 + 1 * 0.25 = 1, tying `wait`. Without `full`, it is 0.75.
    const tied = compileBehaviors(registry, set({
      tie: { intents: { attack: { terms: [{ use: 'hurt', weight: 1 }, { use: 'full', weight: 0.25 }] }, wait: '1.0' } },
    }));
    const { dominance } = analyzeMatch(registry, scenario, log, tied, { bind: { a: 'tie' } });
    expect(dominance.map((d) => d.flipRate)).toEqual([1, 1]);
  });

});

describe('a term\'s share of its intent\'s variance', () => {
  type Terms = [use: string, weight: number][];
  /** The share of each term of `attack`, in the order written, over two decisions of `s1`. */
  const shares = (terms: Terms, { combine = 'sum', wait = '1.0', on = registry, take, goals = [] }: {
    combine?: string; wait?: string; on?: Registry; take?: OptionQuery; goals?: unknown[];
  } = {}) => {
    const compiled = compileBehaviors(on, set({
      b: { intents: { attack: { combine, terms: terms.map(([use, weight]) => ({ use, weight })) }, wait }, goals },
    }));
    const board = loadScenario(on, scenarioDoc());
    const found = analyzeMatch(on, board, played(['flee', 'wait'], board, take, on), compiled, { bind: { a: 'b' } });
    return found.dominance.map((d) => d.varianceShare);
  };
  const close = (found: number[], expected: number[]) => {
    expect(found).toHaveLength(expected.length);
    found.forEach((share, at) => expect(share).toBeCloseTo(expected[at], 12));
  };

  it('is over the dominance limit where one term alone decides', () => {
    // `hurt` adds [1.5, 0] and `healthy` [0.125, 0.5]: variances 9/16 and 9/256.
    const [hurt, healthy] = shares([['hurt', 2], ['healthy', 0.5]]);
    expect(hurt).toBeGreaterThan(0.9);
    close([hurt, healthy], [16 / 17, 1 / 17]);
  });

  it('is not inflated by options that score almost alike', () => {
    // `hurt` adds [0.75, 0] and `healthy` [0.24975, 0.999], so the scores are [0.99975, 0.999, 0.9995]: variance
    // under 1e-7, against 1/8 for what `hurt` adds.
    const even = shares([['hurt', 1], ['healthy', 0.999]], { wait: '0.9995' });
    close(even, [1 / (1 + 0.999 ** 2), 0.999 ** 2 / (1 + 0.999 ** 2)]);
  });

  it('is that of the score itself under `product`, so a veto counts for the score it takes away', () => {
    // Of `sqrt(hurt * healthy)`, `hurt` gives the factors [sqrt(3)/2, 0] and `healthy` [1/2, 1].
    // At its mean, `hurt` moves the scores by [sqrt(3)/8, -sqrt(3)/4], and `healthy` by [-sqrt(3)/8, 0].
    close(shares([['hurt', 1], ['healthy', 1]], { combine: 'product' }), [5 / 6, 1 / 6]);
  });

  it('is exactly 0 for a term that never varies, whatever its weight', () => {
    expect(shares([['hurt', 0.1], ['full', 7]])).toEqual([1, 0]);
    expect(shares([['hurt', 0.1], ['full', 7]], { combine: 'product' })).toEqual([1, 0]);
    expect(shares([['full', 1], ['none', 1]])).toEqual([0, 0]);
  });

  it('counts what differs between decisions only where another intent is offered', () => {
    // `late` is 0 for both targets at the first decision and 1 at the second: variance 1/4, against 9/64 for `hurt`.
    const terms: Terms = [['hurt', 1], ['late', 1]];
    close(shares(terms), [9 / 25, 16 / 25]);
    // With nothing but targets to choose between, `late` tells none of them apart.
    const alone = compile({ kit: standardKit, base: ruleset(['attack']) });
    expect(shares(terms, { on: alone, take: { intent: 'attack', params: { mark: 'rat' } } })).toEqual([1, 0]);
  });

  describe('where one decision has more options than another', () => {
    const cat = { observe: { to: 'all.scout[0]', report: 'contact', key: "'cat'", with: { health: '1.0' }, subject: 'all.scout[0]' } };
    const third = compile({ kit: standardKit, base: ruleset(undefined, [cat]) });
    // `hurt` is [3/4, 0], then [3/4, 0, 0]: means 3/8 and 1/4, so 5/16 over the two decisions.
    // Mean squares from it: 37/256, then 33/256. For `late`: 1/4 at each.
    const terms: Terms = [['hurt', 1], ['late', 1]];

    it('counts each decision once', () => close(shares(terms, { on: third }), [70 / 198, 128 / 198]));

    it('counts a difference as much as the active goals leave of it', () => {
      const goals = [{ name: 'calm', when: 'game.round > 0', scale: { attack: 0 } }];
      close(shares(terms, { on: third, goals }), [37 / 101, 64 / 101]);
    });
  });
});

describe('option entropy', () => {
  const entropy = (name: string) => analyzeMatch(registry, scenario, log, behaviors, { bind: { a: name } }).optionEntropy;

  it('is 0 where `best` has one top option', () => expect(entropy('decisive')).toBe(0));

  it('is that of the draw `select` makes', () => expect(entropy('drawn')).toBeCloseTo(Math.log(3), 9));

  it('is the mean over the decisions of the behaviors bound', () => {
    const match = analyzeMatch(registry, scenario, log, behaviors, { bind: { a: 'drawn', b: 'drawn' } });
    expect(match.decisions).toBe(4);
    // Two decisions among three options, two among two.
    expect(match.optionEntropy).toBeCloseTo((Math.log(3) + Math.log(2)) / 2, 9);
  });
});

describe('prediction', () => {
  it('scores what was predicted against what the target did next, by contact key and by public id', () => {
    // Both targets are `s2`: {wait: 3/4, flee: 1/4}. It flees, then waits.
    // Brier on flee: (3/4)^2 + (3/4)^2 = 9/8. On wait: (1/4)^2 + (1/4)^2 = 1/8. Each counts for two targets.
    const { prediction } = analyzeMatch(registry, scenario, log, behaviors, { bind: { a: 'guesser' } });
    expect(prediction).toEqual([{ behavior: 'guesser', agent: 's1', predictions: 4, brier: 5 / 8, accuracy: 1 / 2 }]);
  });

  it('leaves out a prediction of a target that never acts again', () => {
    const { prediction } = analyzeMatch(registry, scenario, played(['flee']), behaviors, { bind: { a: 'guesser' } });
    expect(prediction).toEqual([{ behavior: 'guesser', agent: 's1', predictions: 2, brier: 9 / 8, accuracy: 0 }]);
  });
});

describe('analyzing', () => {
  it('takes the behavior the scenario names, and skips a seat with none', () => {
    const named = loadScenario(registry, scenarioDoc('decisive'));
    const found = analyzeMatch(registry, named, played(['flee', 'wait'], named), behaviors);
    expect(found.decisions).toBe(2);
    expect(analyzeMatch(registry, scenario, log, behaviors))
      .toEqual({ decisions: 0, dominance: [], ignored: [], optionEntropy: 0, prediction: [] });
  });

  it('pools a suite of matches', () => {
    const bind = { a: 'guesser' };
    const both = analyzeMatches(registry, [{ scenario, log }, { scenario, log: played(['flee']) }], behaviors, { bind });
    expect(both.decisions).toBe(3);
    expect(both.prediction).toEqual([{ behavior: 'guesser', agent: 's1', predictions: 6, brier: 19 / 24, accuracy: 1 / 3 }]);
  });

  it('is the same every time and changes nothing', () => {
    const before = structuredClone(log);
    const once = analyzeMatch(registry, scenario, log, behaviors, { bind: { a: 'guesser' } });
    expect(analyzeMatch(registry, scenario, log, behaviors, { bind: { a: 'guesser' } })).toEqual(once);
    expect(log).toEqual(before);
  });

  it('refuses a binding to a seat or a behavior there is none of', () => {
    const bound = (bind: Record<string, string>) => () => analyzeMatch(registry, scenario, log, behaviors, { bind });
    expect(bound({ z: 'decisive' })).toThrow(CompileError);
    expect(bound({ a: 'nobody' })).toThrow(CompileError);
  });
});
