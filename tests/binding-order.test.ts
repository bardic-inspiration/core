// A name is in scope once it has a value, and not before (INV-2): an expression that reads one too early is refused
// at compile time, at its path.

import { describe, expect, it } from 'vitest';
import { compileBehaviors, loadScenario, Match } from '../src/index.ts';
import { compileWith, refusal, tiny, tinyBehaviors } from './helpers.ts';

/** A token that knows of others by a report about them. */
const watcher = (params: Record<string, unknown>, change: (doc: any) => void = () => {}): any => {
  const doc = tiny();
  doc.reports = { sight: { subject: 'token', fields: { color: 'color' } } };
  doc.intents.bump.params = params;
  change(doc);
  return doc;
};
/** The tiny ruleset with `effects` for its one intent. */
const effects = (list: unknown[], change: (doc: any) => void = () => {}): any => {
  const doc = tiny();
  doc.intents.bump.effects = list;
  change(doc);
  return doc;
};
const refused = (doc: unknown): string => refusal(() => compileWith(doc));

describe('a parameter', () => {
  const mark = { type: 'string', contact: 'sight' };
  const echo = { type: 'string', in: '[mark]' };

  it('may not read a contact written after it', () => {
    const message = refused(watcher({ echo, mark }));
    expect(message).toContain('ruleset.intents.bump.params.echo.in');
    expect(message).toContain('"mark" is outside the agent\'s evidence');
    expect(refused(watcher({ mark, echo }))).toBe('');
  });

  it('that is a contact may not narrow itself by its own value, or by a contact written after it', () => {
    expect(refused(watcher({ mark: { ...mark, in: '[mark]' } }))).toContain('ruleset.intents.bump.params.mark.in');
    const both = (first: string, second: string) => watcher({ [first]: { ...mark, in: "[other]" }, [second]: mark });
    expect(refused(both('mark', 'other'))).toContain('ruleset.intents.bump.params.mark.in');
    expect(refused(watcher({ other: mark, mark: { ...mark, in: '[other]' } }))).toBe('');
  });

  it('may not read a listed one written after it', () => {
    const list = { type: 'string', in: "['a']" };
    expect(refused(watcher({ echo, mark: list }))).toContain('ruleset.intents.bump.params.echo.in');
    expect(refused(watcher({ mark: list, echo }))).toBe('');
  });

  it('may read one the prompt gives wherever it is written, since that has its value first', () => {
    expect(refused(watcher({ echo, mark: 'string' }, (doc) => { doc.flow[0].do[0].do[0].prompt.with = { mark: "'a'" }; }))).toBe('');
  });

  it('may not read a ranged one, which is given its value last, in a domain, a bound or a gate', () => {
    const amount = { type: 'int', range: { min: 1, max: 3 } };
    expect(refused(watcher({ amount, pick: { type: 'int', in: '[amount]' } }))).toContain('ruleset.intents.bump.params.pick.in');
    for (const bound of ['min', 'max', 'step']) {
      const other = { type: 'int', range: { min: 1, max: 3, [bound]: 'amount' } };
      expect(refused(watcher({ amount, other }))).toContain(`ruleset.intents.bump.params.other.range.${bound}`);
    }
    expect(refused(watcher({ amount }, (doc) => { doc.intents.bump.gate = 'amount > 1'; }))).toContain('ruleset.intents.bump.gate.0');
  });

  it('may read an earlier contact in play, and a range and a gate any of them', () => {
    const registry = compileWith(watcher({ mark, echo, amount: { type: 'int', range: { min: 1, max: 'echo.size()' } } }, (doc) => {
      doc.intents.bump.gate = 'mark == echo';
      doc.flow.unshift({ observe: { to: 'all.token[0]', report: 'sight', key: "'you'", subject: 'all.token[1]', with: { color: 'all.token[1].color' } } });
    }));
    const match = new Match(registry, loadScenario(registry, {
      format: 5, scenario: { id: 's' }, ruleset: { id: 'tiny', version: '1.0.0' }, seats: { a: {} },
      entities: [1, 2].map((n) => ({ id: `t${n}`, kind: 'token', fields: { owner: 'a', color: 'red' } })),
      end: [{ when: 'false', outcome: { result: "'never'" } }],
    }), 'seed');
    expect(match.advance()!.options).toEqual([{ intent: 'bump', params: { mark: 'you', echo: 'you' }, ranges: { amount: { type: 'int', min: 1, max: 3, step: 1 } } }]);
  });

  it('of a type no option can show is refused with the types that are allowed', () => {
    const message = refused(watcher({ who: { type: 'seat', in: '[]' } }));
    expect(message).toContain('a parameter holds a bool, int, number, string, enum, cell, a list of one of these, or an entity of a public kind, not a seat');
  });
});

describe('a binding', () => {
  const PATH = 'ruleset.intents.bump.effects.0';
  const returning = (doc: any) => {
    doc.intents.pick = { actor: 'token', returns: { n: 'int' }, effects: [{ let: { n: '1' } }] };
    doc.procedures = { work: { params: { given: 'int', other: 'int' }, returns: { n: 'int' }, do: [{ let: { n: 'given' } }] } };
    doc.signals.asked = { params: { given: 'int' }, returns: { n: 'int' } };
  };

  it.each<[string, unknown, string]>([
    ['let, by itself', { let: { x: 'x + 1' } }, 'let.x'],
    ['let, by one before it', { let: { x: 'y', y: '1' } }, 'let.x'],
    ['roll, by its own dice', { roll: { as: 'x', n: 'x', d: 6 } }, 'roll.n'],
    ['roll, by its own sides', { roll: { as: 'x', d: 'x' } }, 'roll.d'],
    ['create, by its own fields', { create: { kind: 'token', as: 'x', fields: { owner: 'x.owner', color: "'red'" } } }, 'create.fields.owner'],
    ['each, by its own list', { each: 'x', in: '[x]', do: [] }, 'in'],
    ['call, by its own with', { call: 'work', with: { given: 'x', other: '1' }, as: { x: 'n' } }, 'with.given'],
    ['a param of the procedure called, by another', { call: 'work', with: { given: '1', other: 'given' } }, 'with.other'],
    ['emit, by its own with', { emit: 'asked', with: { given: 'x', n: '1' }, as: { x: 'n' } }, 'with.given'],
    ['a param of the signal emitted, by a return', { emit: 'asked', with: { given: '1', n: 'given' } }, 'with.n'],
    ['prompt, by its own default', { prompt: { agent: 'actor', offer: ['pick'], as: { x: 'n' }, default: { n: 'x' } } }, 'prompt.default.n'],
    ['prompt, by its own ifNone', { prompt: { agent: 'actor', offer: ['pick'], as: { x: 'n' }, default: { n: '1' }, ifNone: [{ set: { 'game.turns': 'x' } }] } }, 'ifNone.0.set.game.turns'],
    ['prompt, by its own agent', { prompt: { agent: 'x', offer: ['pick'], as: { x: 'n' }, default: { n: '1' } } }, 'prompt.agent'],
  ])('is not read before it is made: %s', (_what, effect, at) => {
    const message = refused(effects([effect], returning));
    expect(message).toContain(`${PATH}.${at}`);
    expect(message).toContain('Unknown variable');
  });

  it('of one given param of a prompt is not read by another', () => {
    const message = refused(effects([{ prompt: { agent: 'actor', offer: ['pick'], with: { one: '1', two: 'one' } } }], (doc) => {
      doc.intents.pick = { actor: 'token', params: { one: 'int', two: 'int' }, effects: [] };
    }));
    expect(message).toContain(`${PATH}.prompt.with.two`);
  });

  it.each<[string, unknown[], string]>([
    ['the branch of an if', [{ if: 'true', then: [{ let: { x: '1' } }], else: [{ set: { 'game.turns': 'x' } }] }], '0.else.0.set.game.turns'],
    ['an if', [{ if: 'true', then: [{ let: { x: '1' } }] }, { set: { 'game.turns': 'x' } }], '1.set.game.turns'],
    ['a while', [{ while: 'x < 2', do: [{ let: { x: '1' } }] }], '0.while'],
    ['a pass of a while', [{ while: 'true', do: [{ set: { 'game.turns': 'x' } }, { let: { x: '1' } }] }], '0.do.0.set.game.turns'],
    ['an each', [{ each: 'i', in: '[1]', do: [] }, { set: { 'game.turns': 'i' } }], '1.set.game.turns'],
  ])('made in %s is not read outside it', (_where, list, at) => {
    expect(refused(effects(list))).toContain(`ruleset.intents.bump.effects.${at}`);
  });

  it('is needed before a declared return is read, in an intent and in a procedure', () => {
    const read = { set: { 'game.turns': 'n' } };
    expect(refused(effects([read, { let: { n: '1' } }], (doc) => { doc.intents.bump.returns = { n: 'int' }; }))).toContain(`${PATH}.set.game.turns`);
    const message = refused(effects([{ call: 'late' }], (doc) => { doc.procedures = { late: { returns: { n: 'int' }, do: [read, { let: { n: '1' } }] } }; }));
    expect(message).toContain('ruleset.procedures.late.do.0.set.game.turns');
  });
});

describe('a function, a helper and a consideration', () => {
  it('see their own params and no one else\'s', () => {
    const doc = tiny();
    doc.functions = { twice: { params: { n: 'int' }, type: 'int', value: 'n * m' } };
    expect(refused(doc)).toContain('ruleset.functions.twice.value');
    const registry = compileWith(tiny());
    const behaviors = (more: object) => refusal(() => compileBehaviors(registry, { ...tinyBehaviors(), ...more }));
    expect(behaviors({ helpers: { twice: { params: { n: 'int' }, type: 'int', value: 'n * m' }, other: { params: { m: 'int' }, type: 'int', value: 'm' } } })).toContain('helpers.twice.value');
    expect(behaviors({ considerations: { near: { params: { n: 'int' }, input: 'm', curve: { kind: 'linear', slope: 1, offset: 0 } } } })).toContain('considerations.near.input');
  });

  it('may not have a ranged param of the intent scored', () => {
    const registry = compileWith(watcher({ amount: { type: 'int', range: { min: 1, max: 3 } } }));
    const scored = (behavior: object) => refusal(() => compileBehaviors(registry, tinyBehaviors({ eager: behavior })));
    expect(scored({ intents: { bump: 'amount' } })).toContain('behaviors.eager.intents.bump');
    expect(scored({ chooseParam: { bump: { amount: 'amount' } } })).toContain('behaviors.eager.chooseParam.bump.amount');
  });
});
