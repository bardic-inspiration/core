// The JSON Schema of the `ruleset` document type.

import { DOTTED, format, expr, exprMap, closed, id, named, united, effects, $expr, $name, $typeMap, upTo3, header, finish, use, type Schema } from './shared.ts';

const visible = { anyOf: [expr, exprMap] };

// A global may also say whether every agent knows its value.
const global = {
  anyOf: [
    { type: 'string' },
    closed({ type: { type: 'string' }, default: {}, init: expr, visible, doc: { type: 'string' }, public: { type: 'boolean' } }, ['type']),
  ],
};

// A field of a kind may also say whether every agent knows its value, and whether an export carries it.
const kindField = united({
  anyOf: [
    { type: 'string' },
    closed({ type: { type: 'string' }, default: {}, init: expr, visible, doc: { type: 'string' }, public: { type: 'boolean' }, carry: { type: 'boolean' } }, ['type']),
  ],
});

const report = closed({ fields: $typeMap, subject: $name, recall: { const: false } }, ['fields']);

const space = closed({
  grid: { enum: ['square', 'none'] }, adjacency: { enum: [4, 8] }, corners: { enum: ['open', 'closed'] },
  unit: { type: 'integer', minimum: 1 }, increment: { type: 'integer', minimum: 1 },
  vertical: { type: 'boolean' }, width: { type: 'integer', minimum: 1 }, height: { type: 'integer', minimum: 1 },
  // A layer may also say whether every agent knows its value in every cell.
  layers: named(closed({
    type: { type: 'string' }, default: {}, mutable: { type: 'boolean' }, doc: { type: 'string' }, public: { type: 'boolean' },
  }, ['type', 'default'])),
  blocksMove: $expr, blocksSight: $expr,
  size: closed({ min: upTo3({ type: 'integer', minimum: 1 }), max: upTo3({ type: 'integer', minimum: 1 }) }),
  checks: { type: 'array', items: closed({ that: $expr, message: { type: 'string' } }, ['that', 'message']) },
  places: { type: 'array', items: $name, uniqueItems: true },
  map: closed({ standard: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, only: { type: 'boolean' } }, ['standard']),
  levels: { type: 'integer', minimum: 1 },
  // A route the ruleset prices, which `pathCost`, `reachable`, and `pathCells` search.
  paths: named(closed({
    params: $typeMap, step: $expr, cost: $expr, least: { type: 'integer', minimum: 1 }, passable: $expr, nextState: $expr,
    state: closed({ type: { type: 'string' }, init: {} }, ['type', 'init']),
    doc: { type: 'string' },
  }, ['cost'])),
}, ['grid']);

// A kind may also say whether every agent knows, at every moment, which of its entities are live.
const kinds = united(named(closed({
  doc: { type: 'string' },
  agent: closed({ seat: $name }, ['seat']),
  visible,
  fields: named(kindField),
  // What a derived value must say depends on what other documents say of it, so the compiler checks that.
  derived: named(closed({
    type: { type: 'string' }, value: $expr, each: $name, doc: { type: 'string' },
    combine: { enum: ['sum', 'max', 'min', 'any', 'all'] }, sources: use('exprMap'),
  })),
  checks: { type: 'array', items: closed({ that: $expr, message: { type: 'string' } }, ['that', 'message']) },
  public: { type: 'boolean' },
  content: { enum: ['template', 'shared'] },
})));

// An intent names the kind of agent that acts it. A parameter may offer the keys of a contact: a report about a subject.
const intents = named(closed({
  doc: { type: 'string' },
  params: named({
    anyOf: [
      { type: 'string' },
      closed({
        type: { type: 'string' },
        in: $expr,
        range: closed({ min: $expr, max: $expr, step: $expr }, ['min', 'max']),
        contact: $name,
      }, ['type']),
    ],
  }),
  gate: { anyOf: [$expr, { type: 'array', items: $expr }] },
  effects,
  actor: $name,
  returns: $typeMap,
}, ['effects', 'actor']));

// A signal's reactions return values to what emitted it.
const signals = named(closed({ params: $typeMap, doc: { type: 'string' }, returns: $typeMap }), DOTTED);

export const body = {
  uses: {
    type: 'array',
    items: closed({ pattern: $name, with: { type: 'object' } }, ['pattern']),
  },
  seats: { type: 'array', items: $name, minItems: 1, uniqueItems: true },
  enums: named({ type: 'array', items: { type: 'string', pattern: '^[A-Za-z0-9_./-]+$' }, minItems: 1, uniqueItems: true }),
  tables: named({}),
  functions: named(closed({ params: $typeMap, type: { type: 'string' }, value: $expr, doc: { type: 'string' } }, ['type', 'value'])),
  space,
  globals: named(global),
  kinds,
  relations: named(closed({ from: $name, to: $name, inverse: $name, doc: { type: 'string' }, carry: { type: 'boolean' } }, ['from', 'to'])),
  signals,
  reactions: {
    type: 'array',
    items: closed({ on: { type: 'string', pattern: DOTTED }, when: $expr, do: effects, doc: { type: 'string' } }, ['on', 'do']),
  },
  procedures: named(closed({ params: $typeMap, returns: $typeMap, do: effects, doc: { type: 'string' } }, ['do'])),
  intents,
  menus: named({ type: 'array', items: $name, uniqueItems: true }),
  flow: effects,
  reports: named(report),
};

const document = closed({
  format, ruleset: header(),
  open: { type: 'array', items: { type: 'string' } },
  modules: { type: 'array', items: id, uniqueItems: true }, ...body,
}, ['format', 'ruleset']);

export const rulesetSchema: Schema = finish(document, { effects: true, alternatives: ['space', 'intents', 'signals'] });
