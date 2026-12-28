// Keys of a map-typed value that the rules work out while playing. Any string
// is a key, the names of an object's own machinery included.

import { describe, expect, it } from 'vitest';
import { apply, fold, Match, replay, type State, type Value } from '../src/index.ts';
import { compileWith, loadScenario, read, refusal, tiny, tinyScenario } from './helpers.ts';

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

describe('a literal key of a map-typed value', () => {
  const doc = (change: (doc: any) => void): any => {
    const made = tiny();
    made.globals.score = { type: 'map<seat,int>', default: {} };
    made.globals.price = { type: 'map<color,int>', default: { red: 1, blue: 2 } };
    made.kinds.token.fields.ab = { type: 'map<color,int>', default: { red: 1, blue: 2 } };
    made.kinds.token.derived.twice = { type: 'map<color,int>', each: 'c', value: 'self.ab[c] * 2' };
    made.kinds.token.fields.deep = { type: 'map<string,map<color,int>>', default: {} };
    change(made);
    return made;
  };
  const bump = (effect: any, seats?: string[]) => doc((d) => { d.intents.bump.effects.push(effect); if (seats) d.seats = seats; });
  const reading = (source: string) => doc((d) => { d.intents.bump.effects.push({ let: { x: source } }); });

  it('is refused when a write names no seat of the ones the ruleset fixes', () => {
    expect(refusal(() => compileWith(bump({ set: { 'game.score.nobody': '1' } }, ['a', 'b'])))).toMatch(/effects\.2\.set\.game\.score\.nobody: "nobody" is not a seat/);
    expect(refusal(() => compileWith(bump({ set: { 'game.score.a': '1' } }, ['a', 'b'])))).toBe('');
  });

  it('is checked when it is written where the scenario names the seats', () => {
    const run = (seat: string) => {
      const registry = compileWith(bump({ set: { [`game.score.${seat}`]: '1' } }));
      const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
      match.advance();
      match.submit(0);
      match.advance();
      return match.state.game.score;
    };
    expect(run('a')).toEqual({ a: 1 });
    expect(() => run('nobody')).toThrow(/game\.score\.nobody.*"nobody" is not a seat in this match/);
  });

  it('is refused when a read names what the enum does not hold', () => {
    for (const map of ['actor.ab', '(actor).ab', 'all.token[0].ab', "actor['ab']", 'actor.twice', 'game.price', "actor.deep['x']"]) {
      for (const read of ['.purple', "['purple']"]) expect(refusal(() => compileWith(reading(`${map}${read}`))), map).toMatch(/"purple" is not a color/);
      expect(refusal(() => compileWith(reading(`${map}.red + ${map}['blue']`))), map).toBe('');
    }
    expect(refusal(() => compileWith(reading('cel.bind(t, actor, t.ab.purple)')))).toMatch(/"purple" is not a color/);
    // What is computed is checked when it is read, and `has` asks and reads nothing.
    for (const source of ["actor.ab['pur' + 'ple']", 'actor.ab[actor.color]', 'has(actor.ab.purple)', 'actor.note.purple']) {
      expect(refusal(() => compileWith(doc((d) => { d.kinds.token.fields.note = { type: 'map<string,int>', default: {} }; d.intents.bump.effects.push({ let: { x: source } }); }))), source).toBe('');
    }
  });

  it('is refused when a read names no seat of the ones the ruleset fixes', () => {
    const fixed = (source: string) => doc((d) => { d.seats = ['a', 'b']; d.intents.bump.effects.push({ let: { x: source } }); });
    expect(refusal(() => compileWith(fixed('game.score.nobody')))).toMatch(/"nobody" is not a seat/);
    expect(refusal(() => compileWith(fixed('game.score.a')))).toBe('');
    expect(refusal(() => compileWith(reading('game.score.nobody')))).toBe('');
  });
});

describe('a map keyed by an enum', () => {
  /** The tiny ruleset with `name` as a color, and a global and a field that hold a number for each color. */
  const doc = (name: string, price: Record<string, number>): any => {
    const made = tiny();
    made.enums.color = ['red', name];
    made.globals.price = { type: 'map<color,int>', default: price };
    made.kinds.token.fields.cost = { type: 'map<color,int>' };
    return made;
  };
  const scenario = (cost: Record<string, number>): any => {
    const made = tinyScenario();
    for (const entity of made.entities) entity.fields = { ...entity.fields, color: 'red', cost };
    return made;
  };

  it.each(['constructor', 'toString'])('is refused when it is missing a key named %s, which every object inherits', (name) => {
    expect(refusal(() => compileWith(doc(name, { red: 1 })))).toMatch(new RegExp(`globals\\.price.*map is missing ${name}$`));
    const registry = compileWith(doc(name, { red: 1, [name]: 2 }));
    expect(() => loadScenario(registry, scenario({ red: 1 }))).toThrow(new RegExp(`map is missing ${name}`));
    const whole = loadScenario(registry, scenario({ red: 1, [name]: 2 }));
    expect(read(registry, whole, new Match(registry, whole, 1).state, `game.price['${name}'] + all.token[0].cost['${name}']`)).toBe(4);
  });
});
