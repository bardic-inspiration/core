// The comparison helper itself (tests/experience.ts): what it captures at a
// decision, what it leaves alone, and that it names the first difference.

import { describe, expect, it } from 'vitest';
import { compileBehaviors, Match, RuleError, type BehaviorSpec } from '../src/index.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';
import { compileWith, loadScenario, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';

type Change = (doc: any, scenario: any) => void;

/** The tiny ruleset with a wager to size, played by one behavior that scores and sizes it. */
const start = (change: Change = () => {}, seed = 1): { match: Match; behavior: BehaviorSpec } => {
  const doc = tiny();
  doc.intents.wager = {
    params: { token: 'token', amount: { type: 'int', range: { min: 1, max: 10 } } },
    effects: [{ set: { 'token.value': 'token.value + 1' } }],
  };
  doc.flow[0].do[0].do[0].prompt = { agent: 't', with: { token: 't' }, offer: ['bump', 'wager'] };
  const scenario = tinyScenario();
  change(doc, scenario);
  const registry = compileWith(doc);
  const behaviors = compileBehaviors(registry, tinyBehaviors({
    sizer: { scores: { bump: 'token.value', wager: 2 }, chooseParam: { wager: { amount: 4 } } },
  }));
  return { match: new Match(registry, loadScenario(registry, scenario), seed), behavior: behaviors.byName.get('sizer')! };
};

/** The first `count` decisions, each captured before its first option is taken. */
const capture = (change?: Change, count = 3): CapturedDecision[] => {
  const { match, behavior } = start(change);
  const captured: CapturedDecision[] = [];
  while (captured.length < count && match.advance()) {
    captured.push(captureDecision(match, behavior));
    match.choose({ intent: 'bump' });
  }
  return captured;
};

describe('capturing a decision', () => {
  it('holds every data field of the request, with the behavior\'s scores and suggestions', () => {
    const { match, behavior } = start();
    match.advance();
    const { scores: _scores, chooseParams: _chooseParams, pick: _pick, ...data } = match.request();
    expect(captureDecision(match)).toEqual({ request: data });
    expect(captureDecision(match, behavior)).toEqual({
      request: data, scores: [1, 2], suggestions: [{ index: 1, values: { amount: 4 } }],
    });
  });

  it('is a copy that later play does not change', () => {
    const { match } = start();
    match.advance();
    const captured = captureDecision(match);
    const before = structuredClone(captured);
    match.submit(0);
    match.advance();
    expect(captured).toEqual(before);
  });

  it('changes nothing: the offer, the snapshot, the log, and the next draw stay as they were', () => {
    const { match, behavior } = start();
    const decision = match.advance();
    match.pick(10_000);
    const snapshot = match.snapshot();
    const untouched = Match.restore(match.registry, match.scenario, snapshot);
    untouched.advance();

    expect(captureDecision(match, behavior)).toEqual(captureDecision(match, behavior));

    expect(match.advance()).toBe(decision);
    expect(match.snapshot()).toEqual(snapshot);
    expect(match.log).toEqual(untouched.log);
    expect(match.pick(10_000)).toBe(untouched.pick(10_000));
  });

  it('needs a pending decision', () => {
    expect(() => captureDecision(start().match)).toThrow(RuleError);
  });
});

describe('the first difference', () => {
  it('is null for two independent equal runs', () => {
    const left = capture();
    expect(left).toHaveLength(3);
    expect(firstDifference(left, capture())).toBeNull();
  });

  it('names a missing prompt by its decision alone', () => {
    const all = capture();
    const fewer = capture(undefined, 2);
    expect(firstDifference(all, fewer)).toEqual({ index: 2, path: [], left: all[2], right: undefined });
    expect(firstDifference(fewer, all)).toEqual({ index: 2, path: [], left: undefined, right: all[2] });
  });

  it('names swapped options', () => {
    const swapped = capture((doc) => { doc.flow[0].do[0].do[0].prompt.offer = ['wager', 'bump']; });
    expect(firstDifference(capture(), swapped))
      .toEqual({ index: 0, path: ['request', 'options', 0, 'intent'], left: 'bump', right: 'wager' });
  });

  it('names a changed range at the decision where it first applies', () => {
    const tighter = capture((doc) => {
      doc.intents.wager.params.amount.range.max = "token.id == 't2' ? 9 : 10";
    });
    expect(firstDifference(capture(), tighter))
      .toEqual({ index: 1, path: ['request', 'options', 1, 'ranges', 'amount', 'max'], left: 10, right: 9 });
  });

  it('names a changed id nested in an option', () => {
    const renamed = capture((_doc, scenario) => { scenario.entities[1].id = 't9'; }, 2).slice(1);
    const difference = firstDifference(capture(undefined, 2).slice(1), renamed);
    expect(difference).toEqual({ index: 0, path: ['request', 'agent'], left: 't2', right: 't9' });
    // Below the agent, the option's own parameter differs too.
    const left = capture(undefined, 2)[1];
    const right = structuredClone(left);
    (right.request.options as any)[0].params.token = 't9';
    expect(firstDifference([left], [right]))
      .toEqual({ index: 0, path: ['request', 'options', 0, 'params', 'token'], left: 't2', right: 't9' });
  });

  it('names a changed stream position, once the decision that drew has been made', () => {
    const run = (draws: number): CapturedDecision[] => {
      const { match } = start();
      match.advance();
      for (let i = 0; i < draws; i++) match.pick(2);
      const first = captureDecision(match);
      match.submit(0);
      match.advance();
      return [first, captureDecision(match)];
    };
    expect(firstDifference(run(1), run(1))).toBeNull();
    expect(firstDifference(run(1), run(2))).toMatchObject({ index: 1, path: ['request', 'state', 'streams', 'a'] });
  });

  it('names changed scores and suggestions', () => {
    const [left] = capture();
    expect(firstDifference([left], [{ ...left, scores: [1, 3] }])).toEqual({ index: 0, path: ['scores', 1], left: 2, right: 3 });
    expect(firstDifference([left], [{ ...left, suggestions: [{ index: 1, values: { amount: 5 } }] }]))
      .toEqual({ index: 0, path: ['suggestions', 0, 'values', 'amount'], left: 4, right: 5 });
  });

  it('tells a missing field from one that is present, and reads keys in UTF-16 order', () => {
    const of = (request: Record<string, unknown>): CapturedDecision[] => [{ request }];
    expect(firstDifference(of({ a: undefined }), of({}))).toEqual({ index: 0, path: ['request', 'a'], left: undefined, right: undefined });
    expect(firstDifference(of({ b: 1, a: 1, Z: 1 }), of({ a: 2, Z: 2, b: 2 }))).toMatchObject({ path: ['request', 'Z'] });
    expect(firstDifference(of({ b: 1, a: 1 }), of({ a: 1, b: 1 }))).toBeNull();
    expect(firstDifference(of({ list: [1] }), of({ list: [1, 2] }))).toEqual({ index: 0, path: ['request', 'list', 1], left: undefined, right: 2 });
    expect(firstDifference(of({ list: [] }), of({ list: {} }))).toMatchObject({ path: ['request', 'list'] });
  });

  it('refuses a value it cannot look inside', () => {
    expect(() => firstDifference([{ request: { a: new Map([[1, 1]]) } }], [{ request: { a: new Map() } }])).toThrow(/plain data/);
  });
});

describe('scripted calls on separate branches', () => {
  it('gives equal draws and equal refusals to equal runs, and leaves the captured match alone', () => {
    const script = () => {
      const { match } = start();
      match.advance();
      const snapshot = match.snapshot();
      const branch = () => {
        const restored = Match.restore(match.registry, match.scenario, snapshot);
        restored.advance();
        return restored;
      };
      const attempt = (index: number, values?: Record<string, number>) => {
        try {
          branch().submit(index, values);
          return null;
        } catch (error) {
          const { code, message } = error as RuleError;
          return { code, message };
        }
      };
      const drawing = branch();
      const results = {
        draws: [drawing.pick(100), drawing.pick(100)],
        refusals: [attempt(9), attempt(0, { amount: 1 }), attempt(1), attempt(1, { amount: 11 })],
      };
      expect(match.snapshot()).toEqual(snapshot);
      return results;
    };
    const results = script();
    expect(results.refusals.map((refused) => refused?.code)).toEqual(['no-option', 'invalid-value', 'invalid-value', 'invalid-value']);
    expect(script()).toEqual(results);
  });
});
