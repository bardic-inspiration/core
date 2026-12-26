// An expression that reaches itself on another entity while one of its comprehensions runs. The run inside must leave
// the one around it as it was, so what is read never depends on what was read before (INV-3).

import { Environment } from '@marcbachmann/cel-js';
import { describe, expect, it, vi } from 'vitest';
import { compile, type Registry } from '../src/index.ts';
import { Session } from '../src/runtime/session.ts';
import { apply, emptyState, type State } from '../src/runtime/state.ts';
import { loadScenario, tiny, tinyScenario } from './helpers.ts';

interface Token { id: string; value: number; up: string[] }

/** The tiny ruleset with tokens that name others, and these derived values and functions. */
const ruleset = (derived: Record<string, unknown>, functions: Record<string, unknown> = {}): Registry => {
  const doc = tiny();
  doc.kinds.token.fields.up = { type: 'list<string>', default: [] };
  Object.assign(doc.kinds.token.derived, derived);
  doc.functions = functions;
  return compile({ base: doc });
};

/** Reads derived values of `tokens` in a session nothing was read in yet. */
const reader = (registry: Registry, tokens: Token[], viewer?: string) => {
  const doc = tinyScenario();
  doc.entities = tokens.map(({ id, ...fields }) => ({ id, kind: 'token', fields: { owner: 'a', color: 'red', ...fields } }));
  const { world, setup } = loadScenario(registry, doc);
  const session = new Session(registry, setup.reduce<State>(apply, emptyState()), world, viewer);
  return (id: string, name: string): unknown => session.readDerived(id, registry.kinds.get('token')!, name);
};

const TOKENS: Token[] = [{ id: 'a', value: 1, up: [] }, { id: 'b', value: 2, up: ['a'] }, { id: 'c', value: 3, up: ['b', 'a'] }];
const DEPTH = 'all.token.filter(t, t.id in self.up).map(p, p.depth * 10 + self.value).sum() + 1';

describe('an expression that reaches itself in a comprehension', () => {
  it('gives the same in either order', () => {
    const registry = ruleset({ depth: { type: 'int', value: DEPTH } });
    const cold = reader(registry, TOKENS);
    expect(cold('c', 'depth')).toBe(147n);
    const warm = reader(registry, TOKENS);
    expect(['a', 'b', 'c'].map((id) => warm(id, 'depth'))).toEqual([1n, 13n, 147n]);
  });

  it('gives the same through a function', () => {
    // The function's own comprehension is the one entered again: what it holds of `who` and `by` is what is lost.
    const registry = ruleset(
      { depth: { type: 'int', value: 'above(self, self.value) + 1' } },
      { above: { params: { who: 'token', by: 'int' }, type: 'int', value: 'all.token.filter(t, t.id in who.up).map(p, p.depth * 10 + by).sum()' } },
    );
    const cold = reader(registry, TOKENS);
    expect(cold('c', 'depth')).toBe(147n);
    const warm = reader(registry, TOKENS);
    expect(['a', 'b', 'c'].map((id) => warm(id, 'depth'))).toEqual([1n, 13n, 147n]);
  });

  it('gives the same through functions that call one another in a circle, by way of a derived value', () => {
    const registry = ruleset(
      { depth: { type: 'int', value: 'depthOf(self)' } },
      {
        depthOf: { params: { who: 'token' }, type: 'int', value: 'who.up.map(id, namedBy(who, id) * 10 + who.value).sum() + 1' },
        namedBy: { params: { who: 'token', id: 'string' }, type: 'int', value: 'all.token.filter(t, t.id == id && t.depth > 0 && who.value > 0)[0].depth' },
      },
    );
    expect(reader(registry, TOKENS)('c', 'depth')).toBe(147n);
  });

  it('gives the same from a source of a composed value', () => {
    const registry = ruleset({ depth: { type: 'int', combine: 'sum', sources: { base: 1, above: DEPTH.replace(' + 1', '') } } });
    expect(reader(registry, TOKENS)('c', 'depth')).toBe(147n);
  });

  it('gives the same in a view, where what an agent may see is worked out in the middle', () => {
    const doc = tiny();
    doc.kinds.token.fields.up = { type: 'list<string>', default: [] };
    doc.kinds.token.derived.depth = { type: 'int', value: DEPTH };
    doc.kinds.token.visible = 'viewer.depth >= self.depth';
    expect(reader(compile({ base: doc }), TOKENS, 'c')('c', 'depth')).toBe(147n);
  });

  it('is as it was after a run inside it fails', () => {
    // Reading a token with no name above it fails, which `exists` passes over once another holds.
    const registry = ruleset({
      depth: { type: 'int', value: 'self.up.size() == 0 && self.value == 0 ? 1 / self.value : all.token.filter(t, t.id in self.up).map(p, p.depth * 10 + self.value).sum() + 1' },
      sound: { type: 'bool', value: 'all.token.exists(t, t.id in self.up && t.depth * 10 + self.value > 0)' },
    });
    const tokens = [{ id: 'z', value: 0, up: [] }, ...TOKENS, { id: 'd', value: 4, up: ['z', 'c'] }];
    const read = reader(registry, tokens);
    expect(read('d', 'sound')).toBe(true);
    expect(() => read('d', 'depth')).toThrow('division by zero');
    expect(read('c', 'depth')).toBe(147n);
    expect(reader(registry, tokens)('c', 'depth')).toBe(147n);
  });

  it('gives what plain code gives, whichever macro it is in and whatever is read first', () => {
    const above = 'all.token.filter(t, t.id in self.up)';
    const registry = ruleset({
      map: { type: 'int', value: `${above}.map(p, p.map * 3 + self.value).sum() + 1` },
      mapIf: { type: 'int', value: 'all.token.map(p, p.id in self.up && p.mapIf % 2 == self.value % 2, p.mapIf + self.value).sum() + 1' },
      filter: { type: 'int', value: 'all.token.filter(p, p.id in self.up && p.filter % 2 == self.value % 2).map(p, p.value).sum() + self.value' },
      exists: { type: 'bool', value: `!${above}.exists(p, p.exists && p.value != self.value)` },
      all: { type: 'bool', value: `!${above}.all(p, p.all || p.value == self.value)` },
      one: { type: 'bool', value: `!${above}.exists_one(p, p.one && p.value != self.value)` },
      bind: { type: 'int', value: `cel.bind(mine, self.value, ${above}.map(p, cel.bind(theirs, p.bind, theirs * 2 + mine)).sum() + mine)` },
      nested: { type: 'int', value: 'self.up.map(id, all.token.filter(t, t.id == id).map(p, p.nested * 2 + self.value + id.size()).sum()).sum() + self.value' },
    });
    const names = ['map', 'mapIf', 'filter', 'exists', 'all', 'one', 'bind', 'nested'] as const;
    // A small generator of its own, so that every run draws the same tokens.
    let state = 7;
    const draw = (n: number): number => (state = (state * 48271) % 2147483647) % n;
    for (let round = 0; round < 40; round++) {
      const tokens: Token[] = [];
      for (let i = 0; i < 7; i++) tokens.push({ id: `t${i}`, value: draw(4), up: tokens.filter(() => draw(2) === 0).map(({ id }) => id) });
      const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
      const plain = (name: typeof names[number], self: Token): number | boolean => {
        const up = tokens.filter(({ id }) => self.up.includes(id));
        const int = (p: Token) => plain(name, p) as number;
        switch (name) {
          case 'map': return sum(up.map((p) => int(p) * 3 + self.value)) + 1;
          case 'mapIf': return sum(up.filter((p) => int(p) % 2 === self.value % 2).map((p) => int(p) + self.value)) + 1;
          case 'filter': return sum(up.filter((p) => int(p) % 2 === self.value % 2).map((p) => p.value)) + self.value;
          case 'exists': return !up.some((p) => plain(name, p) && p.value !== self.value);
          case 'all': return !up.every((p) => plain(name, p) || p.value === self.value);
          case 'one': return up.filter((p) => plain(name, p) && p.value !== self.value).length !== 1;
          case 'bind': return sum(up.map((p) => int(p) * 2 + self.value)) + self.value;
          case 'nested': return sum(up.map((p) => int(p) * 2 + self.value + p.id.length)) + self.value;
        }
      };
      const read = reader(registry, tokens);
      const order = tokens.map((token) => ({ token, at: draw(1000) })).sort((a, b) => a.at - b.at).map(({ token }) => token);
      for (const token of order) {
        for (const name of names) {
          const value = read(token.id, name);
          expect(typeof value === 'bigint' ? Number(value) : value, `${name} of ${token.id} in round ${round}`).toBe(plain(name, token));
        }
      }
    }
  });

  it('is prepared once for each depth it reaches, and not at all where it never does', () => {
    const registry = ruleset({ depth: { type: 'int', value: DEPTH } });
    // In this order `c` asks for `b` before `a` is known, and `b` then asks for `a`.
    const [first, ...later] = Array.from({ length: 4 }, () => reader(registry, [...TOKENS].reverse()));
    const parse = vi.spyOn(Environment.prototype, 'parse');
    try {
      first('a', 'depth');
      expect(parse).toHaveBeenCalledTimes(0);
      for (const read of later) read('c', 'depth');
      expect(parse).toHaveBeenCalledTimes(2);
    } finally {
      parse.mockRestore();
    }
  });
});
