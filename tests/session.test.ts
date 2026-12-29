// What a session remembers of one state, and what a state's listings carry on to the next: neither may show in an
// answer or in what the answer is said to depend on.

import { describe, expect, it } from 'vitest';
import { compile, type Registry } from '../src/index.ts';
import { publicEntities } from '../src/runtime/request.ts';
import { Session } from '../src/runtime/session.ts';
import { apply, emptyState, idsOf, sameFacts, type State, type Write } from '../src/runtime/state.ts';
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
      { t: 'global', field: 'order', value: [{ x: 1, y: 2 }] }, { t: 'global', field: 'piles', key: 'k', value: [2] }, { t: 'global', field: 'turn', value: 1 },
      { t: 'create', id: 'b', kind: 'token', fields: { list: [1] } }, { t: 'link', rel: 'likes', from: 'a', to: 'a' }, { t: 'destroy', id: 'a' },
      { t: 'ground', at: { x: 0, y: 0 }, layer: 'height', value: 1 }, { t: 'observe', agent: 'a', report: 'seen', key: 'k', fields: { at: [1] } },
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

  it('gives an entity with any number of fields all of them, in their order', () => {
    for (const count of [2, 159, 160, 161, 500]) {
      const fields = Object.fromEntries(Array.from({ length: count }, (_, i) => [`f${i}`, i]));
      for (const odd of [{}, { a: 1, b: 2 }, JSON.parse('{"__proto__": 5}') as Record<string, number>]) {
        const before = apply(emptyState(), { t: 'create', id: 'x', kind: 'token', fields: { ...fields, ...odd } });
        const after = apply(before, { t: 'set', id: 'x', field: 'f1', value: 'new' }).entities.x.fields;
        expect(Object.entries(after)).toEqual(Object.entries({ ...fields, ...odd, f1: 'new' }));
        expect(Object.isFrozen(after)).toBe(true);
        expect(Object.getPrototypeOf(after)).toBe(Object.prototype);
        expect(before.entities.x.fields.f1).toBe(1);
      }
    }
  });
});

describe('the ground', () => {
  type Ground = Extract<Write, { t: 'ground' }>;
  /** Writes to `cells` cells in turn, then to each again: another layer, and the first anew. */
  const writes = (cells: number, width = 18): Ground[] => (['terrain', 'light', 'terrain'] as const).flatMap((layer, round) =>
    Array.from({ length: cells }, (_, i): Ground => ({ t: 'ground', at: { x: i % width, y: Math.floor(i / width) % 10, z: Math.floor(i / (width * 10)) }, layer, value: `${layer}-${round}` })));

  it('of a state never changes under its holder, however much of it is written to after', () => {
    // Both sides of the size from which a map is copied as a table.
    for (const [cells, width] of [[3, 18], [200, 18], [200, 1], [200, 200]]) {
      const model: State['ground'] = {};
      const held: { state: ReturnType<typeof emptyState>; as: unknown; order: string[] }[] = [];
      let state = apply(emptyState(), { t: 'create', id: 'a', kind: 'token', fields: {} });
      for (const event of writes(cells, width)) {
        const { x, y, z } = event.at;
        const row = model[`${y},${z}`] ??= {};
        (row[x] ??= {})[event.layer] = event.value;
        state = apply(state, event);
        held.push({ state, as: structuredClone(model), order: Object.keys(model) });
      }
      for (const { state: then, as, order } of held) {
        expect(then.ground).toEqual(as);
        expect(Object.keys(then.ground)).toEqual(order);
        const rows = Object.values(then.ground);
        expect([then, then.ground, ...rows, ...rows.flatMap(Object.values)].every(Object.isFrozen)).toBe(true);
      }
      // Only what is written to is new.
      const [before, after] = held.slice(-2).map((one) => one.state);
      const changed = Object.keys(after.ground).filter((row) => after.ground[row] !== before.ground[row]);
      expect(changed).toHaveLength(1);
      const [row] = changed;
      expect(Object.keys(after.ground[row]).filter((x) => after.ground[row][x] !== before.ground[row][x])).toHaveLength(1);
      expect(after.entities).toBe(before.entities);
    }
  });

  it('is the same ground when a write changes nothing', () => {
    const [first] = writes(1);
    const state = apply(emptyState(), first);
    expect(apply(state, first)).toBe(state);
  });

  it('is copied at a cost in proportion to the cells written to, and no more', () => {
    /** The garbage that a write leaves as the ground comes to have `cells` written cells: the middle of the 100 before. A collection between two readings hides one. */
    const garbage = (cells: number): number => {
      let state = emptyState();
      const costs = writes(cells).slice(0, cells).map((event) => {
        const before = process.memoryUsage().heapUsed;
        state = apply(state, event);
        return process.memoryUsage().heapUsed - before;
      });
      const last = costs.slice(-100).filter((cost) => cost > 0).sort((a, b) => a - b);
      return last[Math.floor(last.length / 2)];
    };
    garbage(840);
    // Twice as many cells here means twice as many rows, each the same width.
    expect(garbage(840)).toBeLessThan(300_000);
    expect(garbage(840) / garbage(420)).toBeLessThan(3);
  });
});

describe('entities and links', () => {
  it('come and go in order, however many there are', () => {
    const kinds = ['token', 'other'];
    const model = { entities: [] as string[], links: [] as string[] };
    let state = emptyState();
    const write = (event: Write) => { state = apply(state, event); };
    const check = () => {
      expect(Object.keys(state.entities)).toEqual(model.entities);
      expect((state.links.likes ?? []).map(([from, to]) => `${from} ${to}`)).toEqual(model.links);
      expect(kinds.flatMap((kind) => idsOf(state, kind)).sort()).toEqual([...model.entities].sort());
      expect([state, state.entities, state.links, state.kindIds].every(Object.isFrozen)).toBe(true);
    };
    for (let i = 0; i < 200; i++) {
      write({ t: 'create', id: `e${i}`, kind: kinds[i % 2], fields: { i } });
      model.entities.push(`e${i}`);
      write({ t: 'link', rel: 'likes', from: `e${i}`, to: `e${i >> 1}` });
      model.links.push(`e${i} e${i >> 1}`);
      if (i % 40 === 0) check();
    }
    expect([state.givenIds, state.kindIds]).toEqual([{}, { token: 100, other: 100 }]);
    for (let i = 0; i < 200; i += 3) {
      const before = state;
      write({ t: 'destroy', id: `e${i}` });
      expect(before.entities[`e${i}`]).toEqual({ kind: kinds[i % 2], fields: { i } });
      model.entities = model.entities.filter((id) => id !== `e${i}`);
      model.links = model.links.filter((link) => !link.split(' ').includes(`e${i}`));
      if (i % 30 === 0) check();
    }
    check();
    // An id that was used can be again, and it comes last.
    write({ t: 'create', id: 'e0', kind: 'token', fields: {} });
    expect(Object.keys(state.entities).at(-1)).toBe('e0');
    for (const id of ['token#2', 'token#1', 'token#x', 'other#7']) write({ t: 'create', id, kind: 'token', fields: {} });
    expect(state.givenIds).toEqual({ token: 2 });
  });

  it('take what an entity that is destroyed held of evidence with it', () => {
    const state = [
      ...['x', 'y'].map((id) => ({ t: 'create', id, kind: 'token', fields: {} })), ...['x', 'y'].map((agent) => ({ t: 'observe', agent, report: 'seen', key: 'k', fields: { n: 1 } })),
      { t: 'destroy', id: 'x' },
    ].reduce<State>((at, event) => apply(at, event as Write), emptyState());
    expect(Object.keys(state.experience)).toEqual(['y']);
  });
});

describe('what a rule can read of a state', () => {
  const tell = (value: Record<string, unknown>, more = {}) => ({ t: 'observe', agent: 'x', report: 'seen', key: 'k', fields: value, ...more }) as Write;
  const start = [
    { t: 'create', id: 'x', kind: 'token', fields: { n: 1 } }, tell({ at: { x: 1, y: 2 }, list: [1, 2] }, { subject: { id: 'x', created: 0 } }),
  ].reduce<State>((state, event) => apply(state, event as Write), emptyState());

  it('stays the same through a signal, a roll and a choice', () => {
    for (const event of [
      { t: 'signal', name: 'ping', args: {} }, { t: 'roll', n: 1, d: 6, values: [1], rng: 9 },
      { t: 'intent', seat: 'a', agent: 'x', intent: 'go', params: {}, rng: 4 },
    ] as Parameters<typeof apply>[1][]) expect(sameFacts(start, apply(start, event))).toBe(true);
  });

  it('changes with every kind of write that changes something', () => {
    for (const event of [
      { t: 'global', field: 'g', value: 1 }, { t: 'create', id: 'y', kind: 'token', fields: {} }, { t: 'set', id: 'x', field: 'n', value: 2 },
      { t: 'destroy', id: 'x' }, { t: 'ground', at: { x: 0, y: 0 }, layer: 'wet', value: true }, { t: 'link', rel: 'likes', from: 'x', to: 'x' },
      tell({ at: { x: 1, y: 2 }, list: [1] }), { t: 'withdraw', agent: 'x', report: 'seen' },
      { t: 'memory', op: 'forget', agent: 'x', report: 'seen' },
    ] as Write[]) expect(sameFacts(start, apply(start, event)), event.t).toBe(false);
  });

  it('stays the same when an agent is told again all that it holds, and only then', () => {
    const subject = { id: 'x', created: 0 };
    const same = { at: { x: 1, y: 2 }, list: [1, 2] };
    expect(apply(start, tell(structuredClone(same), { subject }))).toBe(start);
    // One more item, another item, no subject, another subject.
    for (const other of [
      tell({ ...same, list: [1, 2, 3] }, { subject }), tell({ ...same, at: { x: 1, y: 3 } }, { subject }), tell(same), tell(same, { subject: { id: 'x', created: 7 } }),
    ]) expect(apply(start, other)).not.toBe(start);
    // Being told clears an edit of the memory, and what was withdrawn is held again.
    for (const event of [{ t: 'memory', op: 'forget', agent: 'x', report: 'seen', key: 'k' }, { t: 'withdraw', agent: 'x', report: 'seen', key: 'k' }] as Write[]) {
      const between = apply(start, event);
      const told = apply(between, tell(same, { subject }));
      expect(told).not.toBe(between);
      expect(told.experience).toEqual(start.experience);
    }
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
    expect(publicEntities(shows('value'), state, new Set())).toEqual({ token: [{ id: 'a', fields: { value: 3 } }] });
    expect(publicEntities(shows('color', 'value'), state, new Set())).toEqual({ token: [{ id: 'a', fields: { color: 'red', value: 3 } }] });
  });
});
