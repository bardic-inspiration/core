// Composed derived values: one value that several documents add named sources to.

import { describe, expect, it } from 'vitest';
import { compile, compileExpression, Match, type Registry } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { loadScenario, refusal, tiny, tinyScenario } from './helpers.ts';

type Body = Record<string, any>;

/** `tiny` with a composed `token.total`, as its combine and type say. */
const composed = (type: string, combine: string, sources: Body, more: Body = {}): any => {
  const doc = tiny();
  doc.kinds.token.derived.total = { type, combine, sources };
  return Object.assign(doc, more);
};

const module = (id: string, requires: string[], body: Body): any => ({
  format: 4, module: { id }, ruleset: { id: 'tiny', version: '1.0.0' }, requires, ...body,
});
const adds = (sources: Body, rest: Body = {}): Body => ({ kinds: { token: { derived: { total: { ...rest, sources } } } } });

/** A manifest, the module `core` that owns `token.total`, and what else is given. */
const modular = (type: string, combine: string, sources: Body, others: any[] = [], base: Body = {}) => {
  const { format: _format, ruleset: _ruleset, ...body } = composed(type, combine, sources);
  return {
    base: { format: 4, ruleset: { id: 'tiny', version: '1.0.0' }, modules: ['core', ...others.map((other) => other.module.id)], ...base },
    modules: [module('core', [], body), ...others],
  };
};

const extension = (id: string, body: Body): any => ({
  format: 4, extension: { id, version: '1.0.0' }, extends: { id: 'tiny', version: '1.0.0' }, ...body,
});

const build = (input: { base: unknown; modules?: unknown[] }, extensions: unknown[] = []): Registry =>
  compile({ kit: standardKit, ...input, extensions });

/** The value of `total` on the first token, whose `value` is 1. */
const total = (registry: Registry, viewer?: string): unknown => {
  const scenario = loadScenario(registry, tinyScenario());
  const match = new Match(registry, scenario, 1);
  return compileExpression(registry, "all.token.filter(t, t.owner == 'a')[0].total").evaluate(match.state, scenario, { viewer });
};

describe('a composed derived value', () => {
  it.each<[string, string, Body, unknown]>([
    ['int', 'sum', { a: 'self.value', b: '4', c: '-2' }, 3],
    ['int', 'max', { a: 'self.value', b: '4', c: '-2' }, 4],
    ['int', 'min', { a: 'self.value', b: '4', c: '-2' }, -2],
    ['number', 'sum', { a: '0.5', b: '4.0' }, 4.5],
    ['number', 'max', { a: '0.5', b: '4.0' }, 4],
    ['number', 'min', { a: '0.5', b: '4.0' }, 0.5],
    ['bool', 'any', { a: 'false', b: 'self.value == 1' }, true],
    ['bool', 'any', { a: 'false', b: 'false' }, false],
    ['bool', 'all', { a: 'true', b: 'self.value == 1' }, true],
    ['bool', 'all', { a: 'true', b: 'false' }, false],
  ])('combines %s sources by %s', (type, combine, sources, want) => {
    expect(total(build({ base: composed(type, combine, sources) }))).toBe(want);
  });

  const TYPES = { int: '1', number: '1.0', bool: 'true', string: "'a'", color: "'red'" };
  const ALLOWED: Record<string, string[]> = { sum: ['int', 'number'], max: ['int', 'number'], min: ['int', 'number'], any: ['bool'], all: ['bool'] };
  const wrong = Object.entries(ALLOWED).flatMap(([combine, types]) =>
    Object.entries(TYPES).filter(([type]) => !types.includes(type)).map(([type, source]) => [combine, type, source]));

  it.each(wrong)('refuses %s of %s (INV-2)', (combine, type, source) => {
    expect(refusal(() => build({ base: composed(type, combine, { a: source }) }))).toMatch(new RegExp(`derived\\.total\\.combine: "${combine}" does not combine ${type}`));
  });

  it('type-checks each source as the derived value\'s type (INV-2)', () => {
    expect(refusal(() => build({ base: composed('int', 'sum', { a: '1', b: '1.5' }) }))).toMatch(/derived\.total\.sources\.b: is double, but int is needed/);
  });

  it('refuses an int sum past what an int holds, as + does', () => {
    const registry = build({ base: composed('int', 'sum', { a: '9223372036854775807', b: 'self.value' }) });
    expect(() => total(registry)).toThrow(/overflow/);
  });

  // In floating point (big + -big) + 1 is 1, and (big + 1) + -big is 0, so the sum shows the order taken.
  const BIG = '10000000000000000.0';

  it('takes a document\'s sources in declaration order', () => {
    expect(total(build({ base: composed('number', 'sum', { a: BIG, b: `-${BIG}`, c: '1.0' }) }))).toBe(1);
    expect(total(build({ base: composed('number', 'sum', { a: BIG, c: '1.0', b: `-${BIG}` }) }))).toBe(0);
  });

  it('takes the owning module\'s sources, then each other module\'s in module order, then each extension\'s as given', () => {
    const order = (input: ReturnType<typeof modular>, extensions: unknown[] = []) =>
      Object.keys(build(input, extensions).doc.kinds!.token.derived!.total.sources!);
    const parts = modular('number', 'sum', { own: '1.0' }, [
      module('z', ['core'], adds({ z: '1.0' })),
      module('a', ['core'], adds({ a: '1.0' })),
    ], { open: ['kinds.token.derived.total.sources'], kinds: { token: { derived: { total: { sources: { house: '1.0' } } } } } });
    parts.modules.reverse();
    const first = extension('first', adds({ y: '1.0' }));
    const second = extension('second', adds({ b: '1.0' }));
    expect(order(parts, [first, second])).toEqual(['own', 'house', 'z', 'a', 'y', 'b']);
    expect(order(parts, [second, first])).toEqual(['own', 'house', 'z', 'a', 'b', 'y']);
  });

  it('adds across modules and extensions in that order', () => {
    const open = { open: ['kinds.token.derived.total.sources.+'] };
    const rest = [module('b', ['core'], adds({ two: `-${BIG}` }))];
    const parts = modular('number', 'sum', { one: BIG }, rest, open);
    expect(total(build(parts, [extension('x', adds({ three: '1.0' }))]))).toBe(1);
    const swapped = modular('number', 'sum', { one: BIG }, [module('b', ['core'], adds({ three: '1.0' }))], open);
    expect(total(build(swapped, [extension('x', adds({ two: `-${BIG}` }))]))).toBe(0);
  });

  it('combines key by key with each, every source seeing the key (#190)', () => {
    const parts = modular('int', 'max', {}, [module('b', ['core'], adds({ blue: "c == 'blue' ? 9 : 0" }))]);
    Object.assign(parts.modules[0].kinds.token.derived.total, { type: 'map<color,int>', each: 'c', sources: { base: "c == 'red' ? 5 : self.value" } });
    expect(total(build(parts))).toEqual({ red: 5, blue: 9 });
    const again = modular('int', 'max', { a: '1' }, [module('b', ['core'], adds({ b: '2' }, { each: 'c' }))]);
    expect(refusal(() => build(again))).toMatch(/"each"/);
    const doc = composed('int', 'max', { a: '1' }, { open: ['kinds'] });
    expect(refusal(() => build({ base: doc }, [extension('x', adds({ b: '2' }, { each: 'c' }))]))).toMatch(/"each"/);
  });

  it('lets a module restate the type and combine it adds to', () => {
    const parts = modular('int', 'max', { a: '1' }, [module('b', ['core'], adds({ b: '7' }, { type: 'int', combine: 'max' }))]);
    expect(total(build(parts))).toBe(7);
  });

  it('may be read by an agent in evidence when every source may', () => {
    const doc = composed('int', 'sum', { a: 'self.value', b: '1' });
    doc.kinds.token.public = true;
    doc.kinds.token.fields.value.public = true;
    doc.intents.bump.gate = 'all.token.exists(t, t.total > 0)';
    expect(refusal(() => build({ base: doc }))).toBe('');
    doc.kinds.token.derived.total.sources.c = 'game.turns';
    expect(refusal(() => build({ base: doc }))).toMatch(/derived value token\.total cannot be read/);
  });

  it('is hidden from a viewer when any one source reads something hidden', () => {
    const doc = composed('bool', 'any', { open: 'true', secret: 'game.turns > 0' });
    expect(total(build({ base: doc }), 't1')).toBe(true);
    doc.globals.turns.visible = false;
    expect(() => total(build({ base: doc }), 't1')).toThrow(expect.objectContaining({ code: 'hidden' }));
    expect(total(build({ base: doc }))).toBe(true);
  });

  it('refuses a cycle through a source as any derived cycle (INV-2)', () => {
    const doc = composed('int', 'sum', { a: '1', b: 'self.back' });
    doc.kinds.token.derived.back = { type: 'int', value: 'self.total' };
    expect(refusal(() => build({ base: doc }))).toMatch(/derived value cycle: total -> back -> total/);
  });

  it('is recomputed when a source\'s read changes, and only then', () => {
    const doc = composed('int', 'sum', { a: 'self.value', b: '1' });
    doc.kinds.token.derived.other = { type: 'int', value: 'game.turns' };
    doc.kinds.token.checks.push({ that: 'self.total > 0 && self.other >= 0', message: 'm' });
    const registry = build({ base: doc });
    const count = (name: string): (() => number) => {
      const compiled = registry.kinds.get('token')!.derived.get(name)!.value;
      const run = compiled.run;
      let runs = 0;
      compiled.run = (context) => { runs++; return run(context); };
      return () => runs;
    };
    const [totals, others] = [count('total'), count('other')];
    const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
    match.advance();
    const before = [totals(), others()];
    match.submit(0); // t1's value and the turn count change
    match.advance();
    expect(totals()).toBe(before[0] + 1);
    expect(others()).toBe(before[1] + 2);
  });
});

describe('refused composed derived values (INV-2)', () => {
  const with_ = (declaration: Body) => {
    const doc = tiny();
    doc.kinds.token.derived.total = declaration;
    return refusal(() => build({ base: doc }));
  };

  it.each<[string, Body, RegExp]>([
    ['both value and sources', { type: 'int', value: '1', combine: 'sum', sources: { a: '1' } }, /sources in place of value/],
    ['sources and no combine', { type: 'int', sources: { a: '1' } }, /needs combine/],
    ['no type', { combine: 'sum', sources: { a: '1' } }, /needs type/],
    ['neither value nor sources', { type: 'int' }, /needs value/],
    ['a value and no type', { value: '1' }, /needs type/],
    ['an unknown combine', { type: 'int', combine: 'mean', sources: { a: '1' } }, /combine/],
  ])('refuses %s (INV-2)', (_name, declaration, message) => {
    expect(with_(declaration)).toMatch(message);
  });

  const NO_SOURCE = /no source in the document that declares it/;

  it('refuses no source in the owning document (INV-2)', () => {
    expect(with_({ type: 'int', combine: 'sum' })).toMatch(NO_SOURCE);
    expect(with_({ type: 'int', combine: 'sum', sources: {} })).toMatch(NO_SOURCE);
    // Another document's sources do not stand in for the owner's.
    const parts = modular('int', 'sum', {}, [module('b', ['core'], adds({ b: '1' }))]);
    expect(refusal(() => build(parts))).toMatch(NO_SOURCE);
    const open = composed('int', 'sum', {}, { open: ['kinds'] });
    expect(refusal(() => build({ base: open }, [extension('x', adds({ b: '1' }))]))).toMatch(NO_SOURCE);
    const newer = extension('x', { kinds: { token: { derived: { extra: { type: 'int', combine: 'sum' } } } } });
    expect(refusal(() => build({ base: composed('int', 'sum', { a: '1' }, { open: ['kinds'] }) }, [newer]))).toMatch(NO_SOURCE);
  });

  const changes: [string, Body, RegExp][] = [
    ['changes its type', adds({ b: '1.0' }, { type: 'number' }), /type/],
    ['changes its combine', adds({ b: '1' }, { combine: 'min' }), /combine/],
    ['gives it a value', { kinds: { token: { derived: { total: { type: 'int', value: '2' } } } } }, /value|declare it again/],
    ['redeclares a source name', adds({ a: '1' }), /source "a"/],
  ];

  it.each(changes)('refuses a module that %s (INV-2)', (_name, body, message) => {
    const parts = modular('int', 'max', { a: '1' }, [module('b', ['core'], body)]);
    expect(refusal(() => build(parts))).toMatch(message);
  });

  it.each(changes)('refuses an extension that %s, however open the base (INV-2)', (_name, body, message) => {
    const doc = composed('int', 'max', { a: '1' }, { open: ['kinds'] });
    expect(refusal(() => build({ base: doc }, [extension('x', body)]))).toMatch(message);
  });

  it('refuses a source name that an earlier extension declared (INV-2)', () => {
    const doc = composed('int', 'max', { a: '1' }, { open: ['kinds'] });
    const added = adds({ b: '1' });
    expect(refusal(() => build({ base: doc }, [extension('x', added), extension('y', added)]))).toMatch(/source "b"/);
  });

  it('refuses an extension\'s source on a value the base does not list in open (INV-2)', () => {
    for (const open of [[], ['kinds.token.derived.+', 'kinds.token.fields.+']]) {
      const doc = composed('int', 'max', { a: '1' }, { open });
      expect(refusal(() => build({ base: doc }, [extension('x', adds({ b: '2' }))]))).toMatch(/does not mark "kinds\.token\.derived\.total\.sources\.b" open/);
    }
  });

  it('refuses a source for a value that is not composed (INV-2)', () => {
    const parts = modular('int', 'sum', { a: '1' }, [module('b', ['core'], { kinds: { token: { derived: { double: { sources: { b: '1' } } } } } })]);
    expect(refusal(() => build(parts))).toMatch(/derived value "token\.double".*not composed/);
  });

  it('refuses a source for a value no document declares (INV-2)', () => {
    const parts = modular('int', 'sum', { a: '1' }, [module('b', ['core'], { kinds: { token: { derived: { ghost: { sources: { b: '1' } } } } } })]);
    expect(refusal(() => build(parts))).toMatch(/derived\.ghost.*needs type/);
  });

  it('refuses a module that adds to a value it does not require the owner of (INV-2)', () => {
    for (const listed of [['core', 'b'], ['b', 'core']]) {
      const parts = modular('int', 'sum', { a: '1' }, [module('b', [], adds({ b: '1' }))]);
      (parts.base as Body).modules = listed;
      (parts.base as Body).kinds = { token: { agent: { seat: 'owner' } } };
      delete parts.modules[0].kinds.token.agent;
      expect(refusal(() => build(parts))).toMatch(/does not require/);
    }
  });

  it('holds a source to what its own module reaches (INV-2)', () => {
    const owner = module('a', ['core'], { globals: { score: { type: 'int', default: 0 } } });
    const parts = (requires: string[]) => modular('int', 'sum', { a: '1' }, [owner, module('b', requires, adds({ b: 'game.score' }))]);
    expect(refusal(() => build(parts(['core'])))).toMatch(/module "b" reaches global "score"/);
    expect(refusal(() => build(parts(['core', 'a'])))).toBe('');
  });
});
