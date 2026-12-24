// Keys of a map-typed value that the rules work out while playing. Any string
// is a key, the names of an object's own machinery included.

import { describe, expect, it } from 'vitest';
import { apply, fold, Match, replay, type State, type Value } from '../src/index.ts';
import { compileWith, loadScenario, read, tiny, tinyScenario } from './helpers.ts';

const names = ['__proto__', 'constructor', 'toString'];

/** The tiny ruleset with a map-typed global and field, and `flow` as its flow. */
const play = (flow: any[], change: (doc: any) => void = () => {}) => {
  const doc = tiny();
  doc.globals.note = { type: 'map<string,int>', default: {} };
  doc.kinds.token.fields.note = { type: 'map<string,int>', default: {} };
  doc.flow = flow;
  change(doc);
  const registry = compileWith(doc);
  const scenario = loadScenario(registry, tinyScenario());
  const match = new Match(registry, scenario, 'seed');
  expect(match.advance()).toBeNull();
  return { registry, scenario, match };
};

const notesOf = (state: State): Record<string, Value>[] =>
  [state.game.note, state.entities.t1.fields.note] as Record<string, Value>[];

describe('a computed key of a map-typed value', () => {
  it.each(names)('is stored, read and folded as an ordinary entry when it is %s', (name) => {
    const { registry, scenario, match } = play([
      { set: { 'game.note["before"]': '1' } },
      { set: { [`game.note['${name}']`]: '6' } },
      { set: { [`game.note['${name}']`]: `game.note['${name}'] + 1` } },
      { set: { 'game.note["after"]': '2' } },
      { each: 't', in: 'all.token', do: [
        { set: { 't.note["before"]': '1' } },
        { set: { [`t.note['${name}']`]: '7' } },
        { set: { 't.note["after"]': '2' } },
      ] },
    ]);
    for (const state of [match.state, fold(match.log), fold(JSON.parse(JSON.stringify(match.log)))]) {
      for (const note of notesOf(state)) {
        expect(Object.entries(note)).toEqual([['before', 1], [name, 7], ['after', 2]]);
        expect(Object.getPrototypeOf(note)).toBe(Object.prototype);
      }
      expect(read(registry, scenario, state, `game.note['${name}']`)).toBe(7);
      expect(read(registry, scenario, state, `all.token[0].note['${name}']`)).toBe(7);
    }
    expect(replay(registry, scenario, match.log).state).toEqual(match.state);
  });

  it.each(names)('is written when it is %s and its value looks like what an object inherits there', (name) => {
    const { match } = play([{ set: { [`game.nested['${name}']`]: 'game.note' } }],
      (doc) => { doc.globals.nested = { type: 'map<string,map<string,int>>', default: {} }; });
    expect(Object.entries(match.state.game.nested as Record<string, Value>)).toEqual([[name, {}]]);
  });

  it('changes no prototype, and shares what it does not change', () => {
    const { match } = play([]);
    const before = match.state;
    const next = apply(before, { t: 'global', field: 'note', key: '__proto__', value: { polluted: 1 } });
    expect(({} as any).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(next.game.note)).toBe(Object.prototype);
    expect(before.game.note).toEqual({});
    expect(next.entities).toBe(before.entities);
  });
});
