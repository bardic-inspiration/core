// `analyzeMatch` and `analyzeMatches`: whether a behavior's settings matter, worked out after play from the log
// (docs/decisions.md "Measuring"). Every number below is worked out by hand.

import { describe, expect, it } from 'vitest';
import {
  analyzeMatch, analyzeMatches, CompileError, compile, compileBehaviors, loadScenario, Match,
  type Registry, type Scenario,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';

/** Scout `s1` marks `orc` or `rat`, or waits. Scout `s2` then moves, and `s1` and `s2` do both once more. */
const ruleset = () => ({
  format: 4,
  ruleset: { id: 'duel', version: '1.0.0' },
  seats: ['a', 'b'],
  uses: [{ pattern: 'witness', with: { kind: 'scout', report: 'acted', intent: 'deed' } }],
  enums: { deed: ['attack', 'wait', 'flee'] },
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
    { prompt: { agent: 'all.scout[0]', offer: ['attack', 'wait'] } },
    { prompt: { agent: 'all.scout[1]', offer: ['wait', 'flee'] } },
    { prompt: { agent: 'all.scout[0]', offer: ['attack', 'wait'] } },
    { prompt: { agent: 'all.scout[1]', offer: ['wait', 'flee'] } },
  ],
});

const linear = { kind: 'linear', slope: 1, offset: 0 };
const considerations = {
  hurt: { params: { mark: 'string' }, input: 'reports.contact.filter(r, r.key == mark)[0].fields.health', curve: { kind: 'linear', slope: -1, offset: 1 } },
  none: { input: '0.0', curve: linear },
  full: { input: '1.0', curve: linear },
};

const set = (behaviors: Record<string, unknown>) => ({
  format: 4, behaviorSet: { id: 'default' }, ruleset: { id: 'duel', version: '1.0.0' },
  precedents: { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: 'r.fields.did' },
  actors: [{ each: 's', in: 'all.scout', key: 's.id' }, { each: 'c', in: 'reports.contact', key: 'c.key' }],
  considerations,
  behaviors,
});

const registry: Registry = compile({ kit: standardKit, base: ruleset() });

const scenarioDoc = (behavior?: string) => ({
  format: 4, scenario: { id: 's' }, ruleset: { id: 'duel', version: '1.0.0' },
  seats: { a: behavior ? { behavior } : {}, b: {} },
  entities: [{ id: 's1', kind: 'scout', fields: { owner: 'a' } }, { id: 's2', kind: 'scout', fields: { owner: 'b' } }],
});

const behaviors = compileBehaviors(registry, set({
  // `attack` scores: `masked` 0.75 * 2 = 1.5, `rat` 0. `wait` 1.
  decisive: { intents: { attack: { terms: [{ use: 'hurt', weight: 2 }, { use: 'none', weight: 1 }] } }, scores: { wait: '1.0' } },
  guesser: { priors: { default: { wait: 3, flee: 1 } }, scores: { attack: "predict('s2', 'flee')", wait: "predict('masked', 'wait')" } },
  drawn: { scores: { attack: "mark == 'rat' ? 0.0 : 0.0", wait: '0.0' }, select: { mode: 'weighted', temperature: 1 } },
}));

const scenario: Scenario = loadScenario(registry, scenarioDoc());

/** `s1` waits twice; `s2` takes `moves`. */
const played = (moves: readonly string[], on: Scenario = scenario) => {
  const match = new Match(registry, on, 1);
  for (const move of moves) {
    match.advance();
    match.choose({ intent: 'wait' });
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
    // Scores are [1.5, 0, 1]: variance 7/18. The term's contributions are [1.5, 0, 0]: variance 1/2.
    // Without it they are [0, 0, 1], so the top choice moves from `masked` to `wait` each time.
    const hurt = found.dominance.find((d) => d.term === 'hurt')!;
    expect(hurt).toMatchObject({ behavior: 'decisive', intent: 'attack', decisions: 2, flipRate: 1 });
    expect(hurt.varianceShare).toBeCloseTo(9 / 7, 12);
  });

  it('shows a constant term as ignored', () => {
    expect(found.dominance.find((d) => d.term === 'none')).toEqual(
      { behavior: 'decisive', intent: 'attack', term: 'none', decisions: 2, flipRate: 0, varianceShare: 0 });
    expect(found.ignored).toEqual([{ behavior: 'decisive', intent: 'attack', term: 'none' }]);
  });

  it('reports only terms: a score written as one expression is not one', () => {
    expect(found.dominance.map((d) => d.term)).toEqual(['hurt', 'none']);
  });

  it('counts a tie that removing a term makes or breaks as a flip', () => {
    // `masked` is 0.75 * 1 + 1 * 0.25 = 1, tying `wait`. Without `full`, it is 0.75.
    const tied = compileBehaviors(registry, set({
      tie: { intents: { attack: { terms: [{ use: 'hurt', weight: 1 }, { use: 'full', weight: 0.25 }] } }, scores: { wait: '1.0' } },
    }));
    const { dominance } = analyzeMatch(registry, scenario, log, tied, { bind: { a: 'tie' } });
    expect(dominance.map((d) => d.flipRate)).toEqual([1, 1]);
  });

  it('takes a `product` contribution as the logarithm of the weighted value', () => {
    // `masked`: sqrt(0.75 * 1); `rat`: 0 (vetoed). Contributions of `hurt`: ln(0.75)/2, ln(1e-6)/2, and 0 for `wait`.
    const geometric = compileBehaviors(registry, set({
      g: { intents: { attack: { combine: 'product', terms: [{ use: 'hurt', weight: 1 }, { use: 'full', weight: 1 }] } }, scores: {} },
    }));
    const variance = (values: number[]) => {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      return values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
    };
    const { dominance } = analyzeMatch(registry, scenario, log, geometric, { bind: { a: 'g' } });
    expect(dominance[0].varianceShare).toBeCloseTo(
      variance([Math.log(0.75) / 2, Math.log(1e-6) / 2, 0]) / variance([Math.sqrt(0.75), 0, 0]), 9);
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
