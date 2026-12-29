// Names an author gives. Core keeps some of them as the keys of plain objects,
// so a name every object already has is refused where it is written.

import { describe, expect, it } from 'vitest';
import { compile, compileBehaviors, loadMap, loadScenario, Match } from '../src/index.ts';
import { compileWith, refusal, tiny, tinyBehaviors, tinyMap, tinyRuleset, tinyScenario } from './helpers.ts';

// Assigning to `__proto__` here would set a prototype and not a key: tests/layers.test.ts reads it from YAML.
const inherited = Object.getOwnPropertyNames(Object.prototype).filter((name) => name !== '__proto__');
const why = (name: string) => new RegExp(`"${name}" is not a valid name|must match pattern`);

/** One document per place a ruleset names something, naming it `name`. */
const places: Record<string, (name: string) => any> = {
  seat: (n) => ({ ...tiny(), seats: [n, 'b'] }),
  enum: (n) => { const d = tiny(); d.enums[n] = ['x']; return d; },
  table: (n) => ({ ...tiny(), tables: { [n]: { a: 1 } } }),
  'cell layer': (n) => { const d = tinyRuleset(); d.space.layers[n] = { type: 'int', default: 0 }; return d; },
  place: (n) => { const d = tinyRuleset(); d.space.places = [n]; return d; },
  global: (n) => { const d = tiny(); d.globals[n] = { type: 'int', default: 0 }; return d; },
  kind: (n) => { const d = tiny(); d.kinds[n] = { fields: {} }; return d; },
  field: (n) => { const d = tiny(); d.kinds.token.fields[n] = { type: 'int', default: 0 }; return d; },
  'derived value': (n) => { const d = tiny(); d.kinds.token.derived[n] = { type: 'int', value: '1' }; return d; },
  'derived key': (n) => { const d = tiny(); d.kinds.token.derived.of = { type: 'map<color,int>', each: n, value: '1' }; return d; },
  relation: (n) => ({ ...tiny(), relations: { [n]: { from: 'token', to: 'token' } } }),
  inverse: (n) => ({ ...tiny(), relations: { likes: { from: 'token', to: 'token', inverse: n } } }),
  signal: (n) => { const d = tiny(); d.signals[n] = {}; return d; },
  'signal param': (n) => { const d = tiny(); d.signals.other = { params: { [n]: 'int' } }; return d; },
  procedure: (n) => ({ ...tiny(), procedures: { [n]: { do: [] } } }),
  intent: (n) => { const d = tiny(); d.intents[n] = { actor: 'token', effects: [] }; return d; },
  param: (n) => { const d = tiny(); d.intents.other = { actor: 'token', params: { [n]: { type: 'int', in: '[1]' } }, effects: [] }; return d; },
  return: (n) => { const d = tiny(); d.intents.bump.returns = { [n]: 'int' }; d.intents.bump.effects.push({ let: { [n]: '1' } }); return d; },
  menu: (n) => ({ ...tiny(), menus: { [n]: ['bump'] } }),
  report: (n) => ({ ...tiny(), reports: { [n]: { fields: {} } } }),
  'report field': (n) => ({ ...tiny(), reports: { seen: { fields: { [n]: 'int' } } } }),
  let: (n) => { const d = tiny(); d.intents.bump.effects.push({ let: { [n]: '1' } }); return d; },
  roll: (n) => { const d = tiny(); d.intents.bump.effects.push({ roll: { as: n, d: 6 } }); return d; },
  each: (n) => { const d = tiny(); d.intents.bump.effects.push({ each: n, in: 'all.token', do: [] }); return d; },
};

describe('a name every object already has', () => {
  it.each(Object.entries(places))('is refused as the name of a %s', (_place, named) => {
    expect(refusal(() => compileWith(named('plain')))).toBe('');
    for (const name of inherited) expect(refusal(() => compileWith(named(name))), name).toMatch(why(name));
  });

  it('is refused as a seat, an entity id, an outcome, a behavior, a place on a map, and a pattern', () => {
    const registry = compileWith(tiny());
    const scenario = (change: (doc: any, name: string) => void) => (name: string) => { const doc = tinyScenario(); change(doc, name); loadScenario(registry, doc); };
    const all: ((name: string) => unknown)[] = [
      scenario((doc, name) => { doc.seats[name] = {}; }),
      scenario((doc, name) => { doc.entities[0].id = name; }),
      scenario((doc, name) => { doc.end[0].outcome = { [name]: '1' }; }),
      (name) => compileBehaviors(registry, tinyBehaviors({ [name]: { intents: { bump: 1 } } })),
      (name) => loadMap(compileWith(tinyRuleset()), { ...tinyMap(), places: { [name]: { at: [0, 0] } } }),
      (name) => compile({ kit: { format: 5, kit: { id: 'k', version: '1.0.0' }, patterns: { [name]: { params: {}, emits: {} } } }, base: tiny() }),
    ];
    for (const run of all) {
      expect(refusal(() => run('plain'))).toBe('');
      for (const name of inherited) expect(refusal(() => run(name)), name).toMatch(why(name));
    }
  });

  it('is told why, and a name that only looks like one is accepted', () => {
    expect(refusal(() => compileWith(places.kind('constructor')))).toContain('ruleset.kinds.constructor: "constructor" is not a valid name: every object already has a member of that name');
    expect(refusal(() => compileWith(places.roll('toString')))).toContain('must match pattern "^[a-z][A-Za-z0-9_]*$", and not be a name every object already has, such as "constructor"');
    expect(refusal(() => compileWith(places.kind('Big')))).toContain('"Big" is not a valid name: must match pattern "^[a-z][A-Za-z0-9_]*$"');
    for (const name of ['constructors', 'tostring', 'toStrings', 'value', 'valueOf2']) expect(refusal(() => compileWith(places.kind(name))), name).toBe('');
    for (const name of ['turn.constructor', 'constructor.made']) expect(refusal(() => compileWith(places.signal(name))), name).toBe('');
  });

  it('is an ordinary string in data: an enum value, a map key, a table key and a report key', () => {
    const doc = tiny();
    doc.enums.color.push('constructor');
    doc.tables = { cost: { constructor: 2, toString: 3 } };
    doc.globals.bag = { type: 'map<string,int>', default: { valueOf: 4 } };
    doc.reports = { seen: { fields: { n: 'int' } } };
    doc.intents.bump.effects.push(
      { set: { "game.bag['hasOwnProperty']": "tables.cost['constructor'] + game.bag['valueOf']" } },
      { observe: { to: 'actor', report: 'seen', key: "'toString'", with: { n: '1' } } },
    );
    const registry = compileWith(doc);
    const scenario = tinyScenario();
    scenario.entities[0].fields.color = 'constructor';
    const match = new Match(registry, loadScenario(registry, scenario), 1);
    match.advance();
    match.submit(0);
    match.advance();
    expect(match.state.game.bag).toEqual({ valueOf: 4, hasOwnProperty: 6 });
    expect(Object.keys(match.state.experience.t1.seen)).toEqual(['toString']);
  });
});
