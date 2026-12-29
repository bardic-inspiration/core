// `match.explainChoice`: how a behavior scores the pending decision's options,
// term by term (docs/decisions.md "Explaining").

import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  compile, compileBehaviors, loadScenario, Match, RuleError, UtilitySeat,
  type BehaviorSpec, type OptionScore,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { exp } from '../src/lib/math.ts';
import { chooseRequestValues, scoreRequest } from '../src/runtime/request.ts';

/** A scout strikes a mark it has been told of, or waits some seconds. `plan` is hidden from it. */
const ruleset = () => ({
  format: 5,
  ruleset: { id: 'hunt', version: '1.0.0' },
  seats: ['a'],
  uses: [{ pattern: 'witness', with: { kind: 'scout', report: 'acted', intent: 'deed' } }],
  enums: { deed: ['attack', 'wait', 'flee'] },
  kinds: {
    scout: { public: true, agent: { seat: 'owner' }, fields: { owner: 'seat', nerve: { type: 'int', default: 2, public: true } } },
    beast: { fields: { plan: 'string' } },
  },
  reports: { contact: { fields: { health: 'number' } }, seen: { fields: { looks: 'string' } } },
  intents: {
    attack: { actor: 'scout', params: { mark: { type: 'string', in: 'reports.contact.map(r, r.key)' } }, effects: [] },
    wait: { actor: 'scout', params: { seconds: { type: 'int', range: { min: 0, max: 10 } } }, effects: [] },
    flee: { actor: 'scout', effects: [] },
  },
  flow: [
    { call: 'actedTo', with: { to: 'all.scout[0]', who: "'orc'", did: "'attack'", at: '0' } },
    { observe: { to: 'all.scout[0]', report: 'seen', key: "'orc'", with: { looks: "'brute'" } } },
    { observe: { to: 'all.scout[0]', report: 'contact', key: "'orc'", with: { health: '0.25' } } },
    { observe: { to: 'all.scout[0]', report: 'contact', key: "'rat'", with: { health: '1.0' } } },
    { prompt: { agent: 'all.scout[0]', offer: ['attack', 'wait', 'flee'] } },
  ],
});

const registry = compile({ kit: standardKit, base: ruleset() });

const linear = { kind: 'linear', slope: 1, offset: 0 };
const considerations = {
  hurt: { params: { mark: 'string' }, input: 'reports.contact.filter(r, r.key == mark)[0].fields.health', curve: { kind: 'linear', slope: -1, offset: 1 } },
  half: { input: '0.5', curve: linear },
  zero: { input: '0.0', curve: linear },
};

const behaviors = compileBehaviors(registry, {
  format: 5, behaviorSet: { id: 'default' }, ruleset: { id: 'hunt', version: '1.0.0' },
  precedents: { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: 'r.fields.did' },
  actors: [{ each: 'c', in: 'recall.seen', key: 'c.key', archetype: 'c.fields.looks', kind: "'creature'" }],
  considerations,
  behaviors: {
    summed: {
      intents: {
        attack: { terms: [{ use: 'hurt', weight: 3 }, { use: 'half', weight: 'actor.nerve' }] },
        wait: '1.5',
      },
      chooseParam: { wait: { seconds: 'actor.nerve * 3' } },
      goals: [
        { name: 'finish', when: "mark == 'orc'", scale: { attack: 2 } },
        { name: 'calm', when: 'actor.nerve > 100', scale: { attack: 5, wait: 5 } },
      ],
      select: { mode: 'weighted', temperature: 1 },
    },
    product: {
      intents: {
        attack: { combine: 'product', terms: [{ use: 'hurt', weight: 3 }, { use: 'half', weight: 1 }] },
        flee: { combine: 'product', terms: [{ use: 'zero', weight: 1 }, { use: 'half', weight: 1 }] },
      },
    },
    reader: {
      priors: { default: { attack: 1, wait: 3 } },
      intents: {
        attack: "predict('orc', 'wait') + predict('orc', 'wait') + predict('orc', 'flee')",
        flee: "predictTop('orc') == 'wait' ? 1 : 0",
      },
    },
  },
});

const behavior = (name: string): BehaviorSpec => behaviors.byName.get(name)!;

const playing = (plan = 'sleep'): Match => {
  const match = new Match(registry, loadScenario(registry, {
    format: 5, scenario: { id: 's' }, ruleset: { id: 'hunt', version: '1.0.0' }, seats: { a: {} },
    entities: [{ id: 's1', kind: 'scout', fields: { owner: 'a' } }, { id: 'orc', kind: 'beast', fields: { plan } }],
  }), 7);
  match.advance();
  return match;
};

/** The score an option's parts work out to. */
const workedOut = ({ combine, terms, goals }: OptionScore): number => {
  const sum = terms.reduce((total, term) => total + term.contribution, 0);
  const vetoed = terms.some((term) => term.curved === 0 && term.weight > 0);
  const base = combine !== 'product' ? sum : vetoed || terms.length === 0 ? 0 : exp(sum);
  return goals.reduce((score, goal) => (goal.active ? score * goal.factor : score), base);
};

describe('explaining a choice', () => {
  it('exposes no separate scoring or parameter methods on Match', () => {
    const match = playing();
    expect(match).not.toHaveProperty('scores');
    expect(match).not.toHaveProperty('chooseParams');
    expectTypeOf<Match>().not.toHaveProperty('scores');
    expectTypeOf<Match>().not.toHaveProperty('chooseParams');
  });

  it.each(['summed', 'product', 'reader'])('works each option of %s out to the score the request gives', (name) => {
    const match = playing();
    const decision = match.advance()!;
    const explained = match.explainChoice(behavior(name));
    expect(explained).toMatchObject({ seat: 'a', agent: 's1', selectionMode: behavior(name).select.mode });
    expect(explained.options.map(({ index, intent, params, ranges }) => ({ index, intent, params, ranges })))
      .toEqual(decision.options.map((option, index) => ({ index, ...option })));
    const scores = scoreRequest(behavior(name), match.request());
    expect(explained.options.map((option) => option.score)).toEqual(scores);
    for (const option of explained.options) expect(workedOut(option)).toBeCloseTo(option.score, 12);
  });

  it('gives each term and each goal that scales the intent', () => {
    const [orc, rat, wait, flee] = playing().explainChoice(behavior('summed')).options;
    expect(orc).toMatchObject({ combine: 'sum', score: 6.5, goals: [{ name: 'finish', active: true, factor: 2 }, { name: 'calm', active: false, factor: 5 }] });
    expect(orc.terms).toEqual([
      { name: 'hurt', input: 0.25, curved: 0.75, weight: 3, contribution: 2.25 },
      { name: 'half', input: 0.5, curved: 0.5, weight: 2, contribution: 1 },
    ]);
    expect(rat.goals[0]).toEqual({ name: 'finish', active: false, factor: 2 });
    expect(wait).toMatchObject({ combine: 'scalar', score: 1.5, goals: [{ name: 'calm', active: false, factor: 5 }] });
    expect(wait.terms).toEqual([{ name: 'score', input: 1.5, curved: 1.5, weight: 1, contribution: 1.5 }]);
    expect(flee).toMatchObject({ combine: 'sum', score: 0, terms: [], goals: [] });
  });

  it('gives the ranged values the behavior chooses', () => {
    const match = playing();
    const { options } = match.explainChoice(behavior('summed'));
    expect(options[2].chosenValues).toEqual(chooseRequestValues(behavior('summed'), match.request(), 2));
    expect(options[2].chosenValues).toEqual({ seconds: 6 });
    expect(options[0]).not.toHaveProperty('chosenValues');
  });

  it('lists every prediction that scoring asked for, once each', () => {
    // Prior 1 and one sighting for `attack`, prior 3 for `wait`.
    expect(playing().explainChoice(behavior('reader')).predictions).toEqual([
      { target: 'orc', intent: 'wait', p: 0.6 },
      { target: 'orc', intent: 'flee', p: 0 },
    ]);
    expect(playing().explainChoice(behavior('summed')).predictions).toEqual([]);
  });

  it('changes nothing: state, log, streams and the next choice', () => {
    const [asked, left] = [playing(), playing()];
    const before = structuredClone({ state: asked.state, log: asked.log });
    for (const name of ['summed', 'product', 'reader']) asked.explainChoice(behavior(name));
    expect({ state: asked.state, log: asked.log }).toEqual(before);
    for (const match of [asked, left]) match.step({ a: new UtilitySeat(behavior('summed')) });
    expect(asked.log).toEqual(left.log);
    expect(asked.state).toEqual(left.state);
  });

  it('is equal for two runs that differ only in what is hidden from the agent', () => {
    for (const name of ['summed', 'product', 'reader']) {
      expect(playing('ambush').explainChoice(behavior(name))).toEqual(playing('sleep').explainChoice(behavior(name)));
    }
  });

  it('refuses with no decision pending, and a behavior of another registry', () => {
    const match = playing();
    const other = compile({ kit: standardKit, base: ruleset() });
    const foreign = compileBehaviors(other, { format: 5, behaviorSet: { id: 'd' }, ruleset: { id: 'hunt', version: '1.0.0' }, behaviors: { x: {} } });
    expect(() => match.explainChoice(foreign.byName.get('x')!)).toThrow(RuleError);
    match.submit(3);
    match.advance();
    expect(() => match.explainChoice(behavior('summed'))).toThrow(RuleError);
  });
});
