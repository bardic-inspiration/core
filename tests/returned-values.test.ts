// Returned values: a chosen intent and a chain of reactions change a value in
// flight, with no entity made for it and nothing added to the log.

import { describe, expect, it } from 'vitest';
import { compile as compileRuleset, loadScenario as loadScenarioWith, Match, replay, type Registry } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { choose, refusal, tiny } from './helpers.ts';


/** One unit, one global each for what the rules hand back. */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'flight', version: '1.0.0' },
    globals: {
      base: { type: 'int', default: 3 },
      got: { type: 'int', default: -1 },
      flag: { type: 'bool', default: false },
      note: { type: 'int', default: 0 },
      out: { type: 'int', default: 0 },
    },
    kinds: { unit: { agent: { seat: 'owner' }, fields: { owner: 'seat' } } },
    signals: {
      hit: { params: { target: 'unit', bonus: 'int' }, returns: { amount: 'int' } },
    },
    reactions: [
      { on: 'hit', do: [{ let: { amount: 'amount / 2', bonus: 'bonus + 100' } }] },
      { on: 'hit', when: 'amount > 1000', do: [{ let: { amount: '0' } }] },
      { on: 'hit', do: [{ let: { amount: 'amount + bonus' } }] },
    ],
    intents: {
      counter: { actor: 'unit', returns: { countered: 'bool' }, effects: [{ let: { countered: 'true' } }] },
      hold: { actor: 'unit', effects: [{ set: { 'game.base': '99' } }] },
      pick: { actor: 'unit', returns: { n: 'int' }, effects: [{ let: { n: '7' } }] },
      never: { actor: 'unit', gate: 'false', returns: { n: 'int' }, effects: [{ let: { n: '1' } }] },
      bless: { actor: 'unit', returns: { n: 'int' }, effects: [{ let: { n: '20' } }] },
      strike: {
        actor: 'unit',
        effects: [
          { emit: 'hit', with: { target: 'actor', bonus: '1', amount: '10' }, as: { dealt: 'amount' } },
          { set: { 'game.out': 'dealt' } },
        ],
      },
    },
    flow: [
      { prompt: { agent: 'all.unit[0]', offer: ['counter', 'hold'], as: { was: 'countered' }, default: { countered: 'false' } } },
      { set: { 'game.flag': 'was' } },
    ],
  };
  change(doc);
  return doc;
};
const scenarioDoc = (): any => ({
  format: 4, scenario: { id: 'one' }, ruleset: { id: 'flight', version: '1.0.0' }, seats: { a: {}, ref: { referee: true } },
  entities: [{ id: 'u1', kind: 'unit', fields: { owner: 'a' } }],
  end: [{ when: 'false', outcome: { result: "'never'" } }],
});
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });
const start = (change?: (doc: any) => void): { match: Match; registry: Registry } => {
  const registry = compile(change);
  return { registry, match: new Match(registry, loadScenarioWith(registry, scenarioDoc()), 'seed') };
};
/** A flow that prompts for `offer` and keeps what comes back in `game.got`. */
const asking = (offer: string[], extra: Record<string, unknown> = {}) => (doc: any) => {
  doc.flow = [
    { prompt: { agent: 'all.unit[0]', offer, as: { n: 'n' }, default: { n: 'game.base' }, ...extra } },
    { set: { 'game.got': 'n' } },
  ];
};
/** A flow that offers `strike`, on top of the change. */
const striking = (change: (doc: any) => void = () => {}) => (doc: any) => {
  doc.flow = [{ prompt: { agent: 'all.unit[0]', offer: ['strike'] } }];
  change(doc);
};
const finish = (match: Match) => {
  expect(match.advance()).toBeNull();
  return match.state.game;
};

describe('a prompt takes what the chosen intent returns', () => {
  it('assigns the final value the intent bound', () => {
    const { match } = start();
    choose(match, 'a', 'counter');
    expect(finish(match).flag).toBe(true);
  });

  it('assigns the default when the chosen intent does not declare the return', () => {
    const { match } = start();
    choose(match, 'a', 'hold');
    expect(finish(match).flag).toBe(false);
  });

  it('works out the default in the caller before the prompt, whatever the intent then does', () => {
    const { match } = start(asking(['pick', 'hold']));
    choose(match, 'a', 'hold');
    const game = finish(match);
    expect(game.base).toBe(99);
    expect(game.got).toBe(3);
  });

  it('assigns the default when no option is legal, after ifNone', () => {
    const { match } = start((doc) => {
      doc.flow = [
        { let: { n: '0' } },
        { prompt: { agent: 'all.unit[0]', offer: ['never'], as: { n: 'n' }, default: { n: '9' }, ifNone: [{ let: { n: '5' } }, { set: { 'game.note': '1' } }] } },
        { set: { 'game.got': 'n' } },
      ];
    });
    const game = finish(match);
    expect(game.note).toBe(1);
    expect(game.got).toBe(9);
  });

  it('gives a ruling at a pending prompt back to it the same way', () => {
    const { match } = start(asking(['pick', 'hold']));
    match.advance();
    match.adjudicate('ref', 'u1', 'pick', {});
    // The prompt still asks. The choice returns nothing, so what the ruling returned stands.
    expect(match.advance()!.options.map((option) => option.intent)).toEqual(['pick', 'hold']);
    choose(match, 'a', 'hold');
    finish(match);
    expect(match.state.game.got).toBe(7);
  });

  it('lets a ruling stand when it leaves no option legal, after ifNone', () => {
    const { match } = start((doc) => {
      asking(['once'], { ifNone: [{ set: { 'game.note': '5' } }] })(doc);
      doc.kinds.unit.public = true;
      doc.kinds.unit.fields.ready = { type: 'bool', default: true, public: true };
      doc.intents.once = { actor: 'unit', gate: 'actor.ready', returns: { n: 'int' }, effects: [{ set: { 'actor.ready': 'false' } }, { let: { n: '7' } }] };
    });
    match.advance();
    match.adjudicate('ref', 'u1', 'once', {});
    finish(match);
    expect(match.state.game).toMatchObject({ note: 5, got: 7 });
  });

  it('gives way to a later ruling, and to a choice that returns a value', () => {
    for (const [last, got] of [['hold', 20], ['pick', 7]] as const) {
      const { match } = start(asking(['pick', 'bless', 'hold']));
      match.advance();
      match.adjudicate('ref', 'u1', 'pick', {});
      match.advance();
      match.adjudicate('ref', 'u1', 'bless', {});
      choose(match, 'a', last);
      finish(match);
      expect(match.state.game.got).toBe(got);
    }
  });

  it('counts a ruling made after a referee has changed the match at the same prompt', () => {
    const { match } = start(asking(['pick', 'hold']));
    match.advance();
    match.author('ref', [{ create: { kind: 'unit', id: 'u9', fields: { owner: 'a' } } }]);
    match.adjudicate('ref', 'u1', 'pick', {});
    choose(match, 'a', 'hold');
    finish(match);
    expect(match.state.game.got).toBe(7);
  });

  it('keeps the default when the ruling returns nothing, is not on offer, or is for another agent', () => {
    for (const [agent, intent] of [['u1', 'hold'], ['u1', 'bless'], ['u2', 'pick']] as const) {
      const registry = compile(asking(['pick', 'hold']));
      const doc = scenarioDoc();
      doc.entities.push({ id: 'u2', kind: 'unit', fields: { owner: 'a' } });
      const match = new Match(registry, loadScenarioWith(registry, doc), 'seed');
      match.advance();
      match.adjudicate('ref', agent, intent, {});
      choose(match, 'a', 'hold');
      finish(match);
      expect(match.state.game.got, `${agent} ${intent}`).toBe(3);
    }
  });

  it('carries a ruling through a restore and a replay', () => {
    const { match, registry } = start(asking(['pick', 'hold']));
    match.advance();
    match.adjudicate('ref', 'u1', 'pick', {});
    match.advance();
    const restored = Match.restore(registry, match.scenario, JSON.parse(JSON.stringify(match.snapshot())));
    for (const each of [match, restored]) {
      choose(each, 'a', 'hold');
      finish(each);
      expect(each.state.game.got).toBe(7);
    }
    expect(replay(registry, match.scenario, match.log).state).toEqual(match.state);
  });

  it('adds no entry to the log', () => {
    const { match } = start();
    choose(match, 'a', 'counter');
    finish(match);
    // After the choice: the one write the flow makes, and the end.
    const types = match.log.map((entry) => entry.t);
    expect(types.slice(types.indexOf('intent'))).toEqual(['intent', 'global', 'end']);
  });

  it('gives the same result on replay, and after a restore at the prompt', () => {
    const { match, registry } = start(asking(['pick']));
    match.advance();
    const restored = Match.restore(registry, match.scenario, match.snapshot());
    choose(match, 'a', 'pick');
    finish(match);
    choose(restored, 'a', 'pick');
    finish(restored);
    expect(restored.state).toEqual(match.state);
    expect(match.state.game.got).toBe(7);
    expect(replay(registry, match.scenario, match.log).state).toEqual(match.state);
  });
});

describe('an intent must bind what it returns', () => {
  it('refuses a return that only some paths bind', () => {
    const bound = refusal(() => compile((doc) => {
      doc.intents.pick.effects = [{ if: 'true', then: [{ let: { n: '7' } }] }];
    }));
    expect(bound).toMatch(/intents\.pick\.returns\.n.*every path/);
  });

  it('refuses a return bound as another type', () => {
    expect(refusal(() => compile((doc) => { doc.intents.pick.effects = [{ let: { n: 'true' } }]; }))).toMatch(/intents\.pick\.returns\.n.*bool/);
  });

  it('refuses a return named like a param', () => {
    const named = refusal(() => compile((doc) => {
      doc.intents.pick.params = { n: { type: 'int', in: '[1, 2]' } };
    }));
    expect(named).toMatch(/intents\.pick\.returns\.n/);
  });
});

describe('prompt as and default', () => {
  it('refuses as on a repeating prompt', () => {
    expect(refusal(() => compile(asking(['pick'], { repeat: true })))).toMatch(/prompt\.as.*repeats/);
  });

  it('refuses a return no offered intent declares', () => {
    expect(refusal(() => compile((doc) => {
      doc.flow = [{ prompt: { agent: 'all.unit[0]', offer: ['hold'], as: { n: 'n' }, default: { n: '1' } } }];
    }))).toMatch(/no offered intent returns "n"/);
  });

  it('refuses offered intents that disagree on a return type', () => {
    expect(refusal(() => compile((doc) => {
      doc.intents.other = { actor: 'unit', returns: { n: 'bool' }, effects: [{ let: { n: 'true' } }] };
      asking(['pick', 'other'])(doc);
    }))).toMatch(/disagree on the type of "n"/);
  });

  it('refuses a missing default', () => {
    expect(refusal(() => compile(asking(['pick'], { default: {} })))).toMatch(/"n" needs a default/);
  });

  it('refuses a default no as takes, and a default of the wrong type', () => {
    expect(refusal(() => compile(asking(['pick'], { default: { n: '1', m: '1' } })))).toMatch(/default\.m/);
    expect(refusal(() => compile(asking(['pick'], { default: { n: 'true' } })))).toMatch(/default\.n/);
  });

  it('refuses a reserved local', () => {
    expect(refusal(() => compile(asking(['pick'], { as: { game: 'n' } })))).toMatch(/"game" is a reserved name/);
  });

});

describe('signal returns', () => {
  it('runs the reactions in order, each seeing the params as emitted and the returns so far', () => {
    // 10 / 2 = 5, then 5 + 1: the first reaction's change to `bonus` is its own.
    const { match } = start(striking());
    choose(match, 'a', 'strike');
    expect(finish(match).out).toBe(6);
  });

  it('runs an extension\'s reactions after the base\'s', () => {
    const extension = { format: 4, extension: { id: 'double', version: '1.0.0' }, extends: { id: 'flight', version: '1.0.0' }, reactions: [{ on: 'hit', do: [{ let: { amount: 'amount * 2' } }] }] };
    const base = ruleset(striking((doc) => { doc.open = ['reactions']; }));
    const registry = compileRuleset({ kit: standardKit, base, extensions: [extension] });
    const match = new Match(registry, loadScenarioWith(registry, scenarioDoc()), 'seed');
    choose(match, 'a', 'strike');
    // (10 / 2 + 1) * 2: doubling first would have made it 11.
    expect(finish(match).out).toBe(12);
  });

  it('adds nothing to the log but the signal, which names its params alone', () => {
    const { match } = start(striking());
    choose(match, 'a', 'strike');
    finish(match);
    const types = match.log.map((entry) => entry.t);
    expect(types.slice(types.indexOf('intent'))).toEqual(['intent', 'signal', 'global', 'end']);
    expect(match.log.find((entry) => entry.t === 'signal')).toMatchObject({ args: { target: 'u1', bonus: 1 } });
  });

  it('carries the returns across a reaction that prompts, and across a restore there', () => {
    const change = striking((doc: any) => {
      doc.reactions[0].do.push({
        prompt: { agent: 'target', offer: ['bless'], as: { extra: 'n' }, default: { n: '0' } },
      }, { let: { amount: 'amount + extra' } });
    });
    const { match, registry } = start(change);
    choose(match, 'a', 'strike');
    match.advance();
    const restored = Match.restore(registry, match.scenario, match.snapshot());
    choose(match, 'a', 'bless');
    choose(restored, 'a', 'bless');
    // 10 / 2 + 20 = 25, then + 1.
    expect(finish(match).out).toBe(26);
    expect(finish(restored).out).toBe(26);
    expect(replay(registry, match.scenario, match.log).state).toEqual(match.state);
  });

  it('lets an emit leave as out, and ignores returns it does not take', () => {
    const { match } = start(striking((doc) => {
      doc.intents.strike.effects = [{ emit: 'hit', with: { target: 'actor', bonus: '1', amount: '10' } }];
    }));
    choose(match, 'a', 'strike');
    expect(finish(match).out).toBe(0);
  });

  it('refuses a return that shares a name with a param or a reserved variable', () => {
    expect(refusal(() => compile((doc) => { doc.signals.hit.returns = { bonus: 'int' }; }))).toMatch(/signals\.hit\.returns\.bonus/);
    expect(refusal(() => compile((doc) => { doc.signals.hit.returns = { self: 'int' }; }))).toMatch(/"self" is a reserved name/);
  });

  it('refuses an emit that leaves out a param or a return, or takes one the signal lacks', () => {
    const emit = (change: (fx: any) => void) => compile((doc) => { change(doc.intents.strike.effects[0]); });
    expect(refusal(() => emit((fx) => { delete fx.with.amount; }))).toMatch(/needs "amount"/);
    expect(refusal(() => emit((fx) => { delete fx.with.bonus; }))).toMatch(/needs "bonus"/);
    expect(refusal(() => emit((fx) => { fx.as = { dealt: 'missing' }; }))).toMatch(/returns no "missing"/);
    expect(refusal(() => emit((fx) => { fx.as = { game: 'amount' }; }))).toMatch(/"game" is a reserved name/);
  });

  it('refuses a reaction that sets a return to another type', () => {
    expect(refusal(() => compile((doc) => { doc.reactions[0].do = [{ let: { amount: 'true' } }]; }))).toMatch(/"amount" is int/);
  });
});
