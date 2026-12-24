// JSON Schemas for every authored document. Structure is refused here, before
// any name is resolved or expression parsed: unknown keys fail, so a typo can
// never be silently ignored (fail closed).

import { FORMAT_VERSION } from './format.ts';

/**
 * Refuses the members of `Object.prototype` that a name could be, whole. Core keys plain objects by the names an
 * author gives, and every object already has these. The others start with `_`, which no name does.
 */
const NOT_INHERITED = '^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)';
const NAME = `${NOT_INHERITED}[a-z][A-Za-z0-9_]*$`;
const DOTTED = `${NOT_INHERITED}[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$`;
const format = { const: FORMAT_VERSION };

type Schema = Record<string, unknown>;

const expr = { type: ['string', 'number', 'boolean'] };
const name = { type: 'string', pattern: NAME };
const exprMap = { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: expr };
const typeMap = { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: { type: 'string' } };
const closed = <P extends Record<string, unknown>>(properties: P, required: string[] = []) => ({
  type: 'object', additionalProperties: false, properties, required,
});
const named = <V>(value: V, pattern = NAME) => ({
  type: 'object', propertyNames: { pattern }, additionalProperties: value,
});

/**
 * Rewrites every `anyOf` over disjoint types as one schema that allows them
 * all. Its keywords each apply to one type, so it accepts the same documents,
 * and a refusal is about the type the author wrote instead of every branch.
 */
const united = (node: unknown): unknown => {
  if (Array.isArray(node)) return node.map(united);
  if (typeof node !== 'object' || node === null) return node;
  const { anyOf, ...own } = node as { anyOf?: Schema[] };
  if (anyOf) return united({ ...own, ...Object.assign({}, ...anyOf), type: anyOf.flatMap((branch) => branch.type) });
  return Object.fromEntries(Object.entries(own).map(([key, value]) => [key, united(value)]));
};

const visible = { anyOf: [expr, exprMap] };

const field = {
  anyOf: [
    { type: 'string' },
    closed({ type: { type: 'string' }, default: {}, init: expr, visible, doc: { type: 'string' } }, ['type']),
  ],
};

// A field of a kind may also say whether every agent knows its value.
const kindField = united({
  anyOf: [
    { type: 'string' },
    closed({ type: { type: 'string' }, default: {}, init: expr, visible, doc: { type: 'string' }, public: { type: 'boolean' } }, ['type']),
  ],
});

const effects = { type: 'array', items: { $ref: '#/$defs/effect' } };

// What the effect branches share is defined once, and each branch refers to it, so the generated validator holds one
// copy of each and not one for every branch.
const shared = { expr, name, exprMap, typeMap };
const use = (key: keyof typeof shared) => ({ $ref: `#/$defs/${key}` });
const link = closed({ rel: use('name'), from: use('expr'), to: use('expr') }, ['rel', 'from', 'to']);

// A prompt takes the values an offered intent returns, and an emit the values its signal's reactions return.
const asMap = { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: use('name') };

const effectBranches = [
  closed({ let: use('exprMap') }, ['let']),
  closed({ roll: closed({ as: use('name'), n: use('expr'), d: use('expr') }, ['as', 'd']) }, ['roll']),
  closed({ set: { type: 'object', minProperties: 1, additionalProperties: use('expr') } }, ['set']),
  closed({ at: use('expr'), set: { type: 'object', minProperties: 1, propertyNames: { pattern: NAME }, additionalProperties: use('expr') } }, ['at', 'set']),
  closed({ create: closed({ kind: use('name'), as: use('name'), fields: use('exprMap') }, ['kind']) }, ['create']),
  closed({ destroy: use('expr') }, ['destroy']),
  closed({ link }, ['link']),
  closed({ unlink: link }, ['unlink']),
  closed({ if: use('expr'), then: effects, else: effects }, ['if', 'then']),
  closed({ each: use('name'), in: use('expr'), do: effects }, ['each', 'in', 'do']),
  closed({ while: use('expr'), do: effects }, ['while', 'do']),
  closed({
    prompt: closed({
      agent: use('expr'), with: use('exprMap'), offer: { type: 'array', items: use('name'), minItems: 1 },
      repeat: { type: 'boolean' }, ifNone: effects, as: asMap, default: use('exprMap'),
    }, ['agent', 'offer']),
  }, ['prompt']),
  closed({ done: { const: true } }, ['done']),
  closed({ emit: { type: 'string', pattern: DOTTED }, with: use('exprMap'), as: asMap }, ['emit']),
  closed({ call: use('name'), with: use('exprMap'), as: { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: use('name') } }, ['call']),
  // The effects that deliver and withdraw a report.
  closed({ observe: closed({ to: use('expr'), report: use('name'), key: use('expr'), with: use('exprMap'), subject: use('expr') }, ['to', 'report', 'key', 'with']) }, ['observe']),
  closed({ withdraw: closed({ to: use('expr'), report: use('name'), key: use('expr') }, ['to', 'report']) }, ['withdraw']),
  // The effects that edit what an agent recalls.
  closed({ forget: closed({ to: use('expr'), report: use('name'), key: use('expr') }, ['to', 'report']) }, ['forget']),
  closed({ replaceMemory: closed({ to: use('expr'), report: use('name'), key: use('expr'), with: use('exprMap') }, ['to', 'report', 'key', 'with']) }, ['replaceMemory']),
  closed({ fabricate: closed({ to: use('expr'), report: use('name'), key: use('expr'), with: use('exprMap') }, ['to', 'report', 'key', 'with']) }, ['fabricate']),
  closed({ restoreMemory: closed({ to: use('expr'), report: use('name'), key: use('expr') }, ['to', 'report', 'key']) }, ['restoreMemory']),
  // The effects that check or end the match before the outer action settles.
  closed({ validate: { const: true } }, ['validate']),
  closed({ evaluateEnd: { type: 'string', minLength: 1 } }, ['evaluateEnd']),
];

// An effect is checked as the one its head key names, so a refusal is about the effect the author meant. The head is
// each branch's first required key.
const effect = {
  ...closed(Object.fromEntries(effectBranches.flatMap((branch) => Object.keys(branch.properties)).map((key) => [key, {}]))),
  anyOf: effectBranches.map((branch) => ({ required: [branch.required[0]] })),
  allOf: effectBranches.map((branch) => ({
    // `at` with `set` writes the ground; `set` alone writes facts.
    if: { required: [branch.required[0]], ...(branch.required[0] === 'set' ? { not: { required: ['at'] } } : {}) },
    then: branch,
  })),
};

const $expr = use('expr');
const $name = use('name');
const $exprMap = use('exprMap');
const $typeMap = use('typeMap');

// Vertical space: a cell, a place, and a size have the coordinates of their space, two or three. Whether the count fits is checked against the ruleset.
const upTo3 = (items: Schema, minItems = 2): Schema => ({ type: 'array', items, minItems, maxItems: 3 });
const cells = { type: 'array', items: { type: 'object', required: ['at'], propertyNames: { pattern: NAME }, properties: { at: upTo3({ type: 'integer' }) } } };
const places = named(closed({ at: upTo3({ type: 'number' }), size: upTo3({ type: 'number', exclusiveMinimum: 0 }) }, ['at']));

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
}, ['grid']);

// A kind may also say whether every agent knows, at every moment, which of its entities are live.
const kinds = united(named(closed({
  doc: { type: 'string' },
  agent: closed({ seat: $name }, ['seat']),
  visible,
  fields: named(kindField),
  derived: named(closed({ type: { type: 'string' }, value: $expr, each: $name, doc: { type: 'string' } }, ['type', 'value'])),
  checks: { type: 'array', items: closed({ that: $expr, message: { type: 'string' } }, ['that', 'message']) },
  public: { type: 'boolean' },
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

const body = {
  uses: {
    type: 'array',
    items: closed({ pattern: $name, with: { type: 'object' } }, ['pattern']),
  },
  seats: { type: 'array', items: $name, minItems: 1, uniqueItems: true },
  enums: named({ type: 'array', items: { type: 'string', pattern: '^[A-Za-z0-9_./-]+$' }, minItems: 1, uniqueItems: true }),
  tables: named({}),
  space,
  globals: named(field),
  kinds,
  relations: named(closed({ from: $name, to: $name, inverse: $name, doc: { type: 'string' } }, ['from', 'to'])),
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

const behavior = closed({
  doc: { type: 'string' },
  scores: $exprMap,
  chooseParam: named($exprMap),
  goals: {
    type: 'array',
    items: closed({ name: { type: 'string' }, when: $expr, scale: named({ type: 'number' }) }, ['name', 'when', 'scale']),
  },
});

const version = { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$' };
const header = (extra: Record<string, unknown> = {}) =>
  closed({ id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, version, title: { type: 'string' }, ...extra }, ['id', 'version']);

const rulesetSchema = closed({
  format, ruleset: header(),
  open: { type: 'array', items: { type: 'string' } }, ...body,
}, ['format', 'ruleset']);

// An extension is partial by nature: it may give one key of something the base
// declares. Only its header and section names are checked here; its content
// is checked as part of the merged ruleset.
const extensionSchema = closed({
  format, extension: header(),
  extends: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  ...Object.fromEntries(Object.keys(body).map((section) => [section, { type: ['object', 'array'] }])),
}, ['format', 'extension', 'extends']);

const kitSchema = closed({
  format, kit: header(),
  patterns: named(closed({
    doc: { type: 'string' },
    params: named(closed({ doc: { type: 'string' }, default: {} })),
    // A pattern body is checked after substitution, as part of the layer it expands into.
    emits: { type: 'object' },
  }, ['params', 'emits'])),
}, ['format', 'kit', 'patterns']);

const behaviorSetSchema = closed({
  format,
  behaviorSet: closed({ id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  extensions: { type: 'array', items: { type: 'string' }, uniqueItems: true },
  behaviors: named(behavior),
}, ['format', 'behaviorSet', 'ruleset', 'behaviors']);

const id = { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' };

const mapSchema = closed({
  format,
  map: closed({ id, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  width: { type: 'integer', minimum: 1 }, height: { type: 'integer', minimum: 1 },
  // A symbol is one character; what it holds is checked against the ruleset's layers.
  legend: { type: 'object', minProperties: 1, propertyNames: { pattern: '^.$' }, additionalProperties: { type: 'object', propertyNames: { pattern: NAME } } },
  // In a vertical space, a list of levels, lowest first, each a list of rows.
  rows: { type: 'array', minItems: 1, items: { anyOf: [{ type: 'string', minLength: 1 }, { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } }] } },
  cells, places,
  levels: { type: 'integer', minimum: 1 },
}, ['format', 'map', 'ruleset']);

const scenarioSchema = closed({
  format,
  scenario: closed({ id: { type: 'string' }, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  seats: {
    type: 'object', minProperties: 1, propertyNames: { pattern: NAME },
    additionalProperties: closed({ behavior: $name, referee: { type: 'boolean' } }),
  },
  map: id,
  space: closed({ width: { type: 'integer', minimum: 1 }, height: { type: 'integer', minimum: 1 }, levels: { type: 'integer', minimum: 1 }, cells, places }, ['width', 'height']),
  game: { type: 'object' },
  entities: {
    type: 'array',
    items: closed({ id: { type: 'string', pattern: `${NOT_INHERITED}[A-Za-z][A-Za-z0-9_-]*$` }, kind: $name, fields: { type: 'object' } }, ['kind']),
  },
  links: { type: 'array', items: closed({ rel: $name, from: { type: 'string' }, to: { type: 'string' } }, ['rel', 'from', 'to']) },
  end: { type: 'array', items: closed({ at: { type: 'string', minLength: 1 }, when: $expr, outcome: $exprMap }, ['when', 'outcome']) },
  limits: closed({ maxDecisions: { type: 'integer', minimum: 1 } }),
}, ['format', 'scenario', 'ruleset', 'seats']);

export type DocumentType = 'ruleset' | 'extension' | 'kit' | 'behaviorSet' | 'map' | 'scenario';

/**
 * A document's schema, with each `anyOf` over disjoint types united except at the top-level keys `alternatives`
 * names, and with the effects defined once for a document that nests them.
 */
const finish = (schema: ReturnType<typeof closed>, options: { effects?: true; alternatives?: string[] } = {}): Schema => {
  const { properties, ...rest } = united(schema) as ReturnType<typeof closed>;
  const given = schema.properties as Record<string, unknown>;
  const kept = Object.fromEntries((options.alternatives ?? []).map((key) => [key, given[key]]));
  return { $defs: { ...(options.effects ? { effect } : {}), ...shared }, ...rest, properties: { ...properties, ...kept } };
};

export const schemas: Record<DocumentType, Schema> = {
  ruleset: finish(rulesetSchema, { effects: true, alternatives: ['space', 'intents', 'signals'] }),
  extension: finish(extensionSchema),
  kit: finish(kitSchema, { effects: true }),
  behaviorSet: finish(behaviorSetSchema),
  map: finish(mapSchema, { alternatives: ['rows'] }),
  scenario: finish(scenarioSchema),
};
