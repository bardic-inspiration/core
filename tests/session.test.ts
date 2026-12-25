// What a session remembers of one state, and what a state's listings carry on to the next: neither may show in an
// answer or in what the answer is said to depend on.

import { describe, expect, it } from 'vitest';
import { compile, type Registry } from '../src/index.ts';
import { publicEntities } from '../src/runtime/request.ts';
import { Session } from '../src/runtime/session.ts';
import { apply, emptyState, idsOf, type State, type Write } from '../src/runtime/state.ts';
import { loadScenario, tiny, tinyScenario } from './helpers.ts';

const linked = (): Registry => {
  const doc = tiny();
  doc.relations = { likes: { from: 'token', to: 'token', inverse: 'likedBy' } };
  return compile({ base: doc });
};

describe('a member read again in one session', () => {
  const registry = linked();
  const { world, setup } = loadScenario(registry, tinyScenario());
  const state = [...setup, { t: 'link', rel: 'likes', from: 't1', to: 't2' } as Write].reduce<State>(apply, emptyState());

  it.each([
    ['a field', 'self.value', ['f:t1\u0000value']],
    ['a derived value', 'self.double', ['e:t1', 'f:t1\u0000value']],
    ['a relation', 'self.likes', ['r:likes\u0000from\u0000t1']],
    ['a relation from its other end', 'self.likedBy', ['r:likes\u0000to\u0000t1']],
    ['a global', 'game.turns', ['g:turns']],
    ['the entities of a kind', 'all.token', ['k:token']],
  ])('gives what it gave, and depends on what it did: %s', (_what, source, deps) => {
    const read = registry.compileExpr(source, new Map([['self', { k: 'ref', kind: 'token' }]]), 'test', []);
    const session = new Session(registry, state, world);
    const once = (expression = read) => {
      const found = new Set<string>();
      return { value: session.evalTracked(expression, { self: session.handle('t1', 'token') }, found), deps: [...found].sort() };
    };
    const first = once();
    expect(first.deps).toEqual(deps);
    expect(once()).toEqual(first);
    // One evaluation that reads it twice depends on it all the same.
    const twice = registry.compileExpr(`[${source}, ${source}].size() == 2`, new Map([['self', { k: 'ref', kind: 'token' }]]), 'test', []);
    expect(once(twice)).toEqual({ value: true, deps });
  });

  it('is read anew in the next state', () => {
    const value = registry.compileExpr('self.double', new Map([['self', { k: 'ref', kind: 'token' }]]), 'test', []);
    const of = (at: State) => { const session = new Session(registry, at, world); return session.eval(value, { self: session.handle('t1', 'token') }); };
    expect(of(state)).toBe(2n);
    expect(of(apply(state, { t: 'set', id: 't1', field: 'value', value: 5 }))).toBe(10n);
  });
});

describe('the entities of a kind', () => {
  const make = (id: string, kind = 'token', value = 1): Write => ({ t: 'create', id, kind, fields: { value } });

  it('are listed in creation order after every kind of write', () => {
    let state = emptyState();
    const after = (event: Write) => { state = apply(state, event); return [...idsOf(state, 'token')]; };
    expect(idsOf(state, 'token')).toEqual([]);
    expect(after(make('b'))).toEqual(['b']);
    expect(after(make('x', 'other'))).toEqual(['b']);
    expect(after(make('a'))).toEqual(['b', 'a']);
    expect(after({ t: 'set', id: 'b', field: 'value', value: 2 })).toEqual(['b', 'a']);
    expect(after(make('c'))).toEqual(['b', 'a', 'c']);
    expect(after({ t: 'destroy', id: 'b' })).toEqual(['a', 'c']);
    expect(after(make('b'))).toEqual(['a', 'c', 'b']);
    expect(idsOf(state, 'other')).toEqual(['x']);
  });

  it('are listed as they are in a state made by hand, which may change', () => {
    const state = structuredClone(apply(emptyState(), make('a')));
    expect(idsOf(state, 'token')).toEqual(['a']);
    state.entities.b = { kind: 'token', fields: {} };
    expect(idsOf(state, 'token')).toEqual(['a', 'b']);
  });
});

describe('a write', () => {
  it('leaves the state before it as it was, and gives one nobody can change', () => {
    const before = apply(emptyState(), { t: 'create', id: 'a', kind: 'token', fields: { list: [1], map: { k: 1 } } });
    const copy = structuredClone(before);
    const writes: Write[] = [
      { t: 'set', id: 'a', field: 'list', value: [2] }, { t: 'set', id: 'a', field: 'map', key: 'k', value: 2 }, { t: 'roll', n: 1, d: 6, values: [1], rng: 9 },
    ];
    const frozen = (value: unknown): boolean => typeof value !== 'object' || value === null || (Object.isFrozen(value) && Object.values(value).every(frozen));
    for (const event of writes) {
      const next = apply(before, event);
      expect(next).not.toEqual(before);
      expect(frozen(next)).toBe(true);
    }
    expect(before).toEqual(copy);
    expect(apply(before, writes[0]).entities.a.fields).toEqual({ list: [2], map: { k: 1 } });
    expect(apply(before, writes[1]).entities.a.fields).toEqual({ list: [1], map: { k: 2 } });
    // Writing what is there changes nothing at all.
    expect(apply(before, { t: 'set', id: 'a', field: 'list', value: before.entities.a.fields.list })).toBe(before);
    expect(() => apply(before, { t: 'set', id: 'nobody', field: 'list', value: 1 })).toThrow('missing entity');
  });
});

describe('the public entities of two rulesets', () => {
  it('show each its own public fields, of the same entity', () => {
    const shows = (...names: string[]) => {
      const doc = tiny();
      doc.kinds.token.public = true;
      doc.kinds.token.fields = { owner: 'seat', color: { type: 'color' }, value: { type: 'int', default: 1 } };
      for (const name of names) doc.kinds.token.fields[name].public = true;
      return compile({ base: doc });
    };
    const state = apply(emptyState(), { t: 'create', id: 'a', kind: 'token', fields: { owner: 'p', color: 'red', value: 3 } });
    expect(publicEntities(shows('value'), state)).toEqual({ token: [{ id: 'a', fields: { value: 3 } }] });
    expect(publicEntities(shows('color', 'value'), state)).toEqual({ token: [{ id: 'a', fields: { color: 'red', value: 3 } }] });
  });
});
