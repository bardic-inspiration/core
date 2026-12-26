// What a field's `init` may read of the entity it starts: any field, given or not, in whatever order they are written.

import { describe, expect, it } from 'vitest';
import { Match, type Registry } from '../src/index.ts';
import { compileWith, loadScenario, refusal, tiny, tinyScenario } from './helpers.ts';

const compile = (fields: Record<string, unknown>, more: Record<string, unknown> = {}): Registry => {
  const doc = tiny();
  doc.kinds.token.fields = { ...doc.kinds.token.fields, ...fields };
  Object.assign(doc.kinds.token, more);
  return compileWith(doc);
};
/** The fields of a token made with `given`. */
const made = (registry: Registry, given: Record<string, unknown> = {}): Record<string, unknown> => {
  const doc = tinyScenario();
  doc.entities = [{ ...doc.entities[0], id: 'made', fields: { ...doc.entities[0].fields, ...given } }];
  return new Match(registry, loadScenario(registry, doc), 1).state.entities.made.fields;
};
const int = (init: string) => ({ type: 'int', init });

describe('a field worked out when its entity is made', () => {
  it('may read one written after it, directly, through a derived value, or through a chain', () => {
    expect(made(compile({ a: int('self.b + 1'), b: int('5') }))).toMatchObject({ a: 6, b: 5 });
    expect(made(compile({ a: int('self.twice + 1'), b: int('5') }, { derived: { twice: { type: 'int', value: 'self.b * 2' } } }))).toMatchObject({ a: 11 });
    expect(made(compile({ a: int('self.b + self.c'), b: int('self.c + 1'), c: int('self.d * 2'), d: int('5') }))).toMatchObject({ a: 21, b: 11, c: 10, d: 5 });
  });

  it('may reach it by a way the compiler cannot follow', () => {
    expect(made(compile({ a: int("all.token.filter(t, t.id == 'made')[0].b + 1"), b: int('5') }))).toMatchObject({ a: 6, b: 5 });
  });

  it('reads what whoever makes it gives, in place of its init', () => {
    expect(made(compile({ a: int('self.b + 1'), b: int('5') }), { b: 7 })).toMatchObject({ a: 8, b: 7 });
  });

  it('keeps its fields in the order they were given and written, whichever is worked out first', () => {
    const later = Object.keys(made(compile({ a: int('self.b + 1'), b: int('5') })));
    expect(later.slice(-2)).toEqual(['a', 'b']);
  });
});

describe('a circle of inits', () => {
  it('is refused where it is written, naming each step', () => {
    expect(refusal(() => compile({ a: int('self.a + 1') }))).toMatch(/ruleset\.kinds\.token\.fields\.a\.init: init cycle: a -> a/);
    expect(refusal(() => compile({ a: int('self.b'), b: int('self.a') }))).toMatch(/kinds\.token\.fields\.a\.init: .*: a -> b -> a/);
    expect(refusal(() => compile({ a: int('self.twice') }, { derived: { twice: { type: 'int', value: 'self.a * 2' } } })))
      .toMatch(/kinds\.token\.fields\.a\.init: .*: a -> twice -> a/);
    expect(refusal(() => compile({ a: int('self.b'), b: int('self.c'), c: int('self.b') }))).toMatch(/kinds\.token\.fields\.b\.init: .*: b -> c -> b/);
  });

  it('is refused once for each circle, and a circle of derived values is no init', () => {
    const said = refusal(() => compile({ a: int('self.x') }, { derived: { x: { type: 'int', value: 'self.y' }, y: { type: 'int', value: 'self.x' } } }));
    expect(said.match(/init cycle/g)).toBeNull();
    expect(said).toMatch(/derived/);
  });

  it('that the compiler cannot see stops the creation, naming the fields', () => {
    const registry = compile({ a: int("all.token.filter(t, t.id == 'made')[0].b"), b: int('self.a') });
    let thrown: unknown;
    try { made(registry); } catch (error) { thrown = error; }
    expect((thrown as Error).message).toMatch(/token\.a: init cycle: a -> b -> a/);
    // One field given is enough to start from.
    expect(made(registry, { b: 3 })).toMatchObject({ a: 3, b: 3 });
  });
});
