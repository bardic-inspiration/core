// JSON Schemas for every authored document. Structure is refused here, before
// any name is resolved or expression parsed: unknown keys fail, so a typo can
// never be silently ignored (fail closed).

import { FORMAT_VERSION } from './format.ts';

const NAME = '^[a-z][A-Za-z0-9_]*$';
const DOTTED = '^[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$';
const format = { const: FORMAT_VERSION };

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

const visible = { anyOf: [expr, exprMap] };

const field = {
  anyOf: [
    { type: 'string' },
    closed({ type: { type: 'string' }, default: {}, init: expr, visible, doc: { type: 'string' } }, ['type']),
  ],
};

const effects = { type: 'array', items: { $ref: '#/$defs/effect' } };
const link = closed({ rel: name, from: expr, to: expr }, ['rel', 'from', 'to']);

const effect = {
  oneOf: [
    closed({ let: exprMap }, ['let']),
    closed({ roll: closed({ as: name, n: expr, d: expr }, ['as', 'd']) }, ['roll']),
    closed({ set: { type: 'object', minProperties: 1, additionalProperties: expr } }, ['set']),
    closed({ at: expr, set: { type: 'object', minProperties: 1, propertyNames: { pattern: NAME }, additionalProperties: expr } }, ['at', 'set']),
    closed({ create: closed({ kind: name, as: name, fields: exprMap }, ['kind']) }, ['create']),
    closed({ destroy: expr }, ['destroy']),
    closed({ link }, ['link']),
    closed({ unlink: link }, ['unlink']),
    closed({ if: expr, then: effects, else: effects }, ['if', 'then']),
    closed({ each: name, in: expr, do: effects }, ['each', 'in', 'do']),
    closed({ while: expr, do: effects }, ['while', 'do']),
    closed({
      prompt: closed({
        agent: expr, with: exprMap, offer: { type: 'array', items: name, minItems: 1 },
        repeat: { type: 'boolean' }, ifNone: effects,
      }, ['agent', 'offer']),
    }, ['prompt']),
    closed({ done: { const: true } }, ['done']),
    closed({ emit: { type: 'string', pattern: DOTTED }, with: exprMap }, ['emit']),
    closed({ call: name, with: exprMap, as: { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: name } }, ['call']),
    closed({ checkpoint: { anyOf: [{ type: 'string', minLength: 1 }, { const: true }] } }, ['checkpoint']),
  ],
};

const pair = { type: 'array', items: { type: 'integer', minimum: 1 }, minItems: 2, maxItems: 2 };

const body = {
  uses: {
    type: 'array',
    items: closed({ pattern: name, with: { type: 'object' } }, ['pattern']),
  },
  seats: { type: 'array', items: name, minItems: 1, uniqueItems: true },
  enums: named({ type: 'array', items: { type: 'string', pattern: '^[A-Za-z0-9_./-]+$' }, minItems: 1, uniqueItems: true }),
  tables: named({}),
  space: closed({
    grid: { enum: ['square', 'none'] }, adjacency: { enum: [4, 8] }, corners: { enum: ['open', 'closed'] },
    unit: { type: 'integer', minimum: 1 }, increment: { type: 'integer', minimum: 1 },
    vertical: { type: 'boolean' }, width: { type: 'integer', minimum: 1 }, height: { type: 'integer', minimum: 1 },
    layers: named(closed({ type: { type: 'string' }, default: {}, mutable: { type: 'boolean' }, doc: { type: 'string' } }, ['type', 'default'])),
    blocksMove: expr, blocksSight: expr,
    size: closed({ min: pair, max: pair }),
    checks: { type: 'array', items: closed({ that: expr, message: { type: 'string' } }, ['that', 'message']) },
    places: { type: 'array', items: name, uniqueItems: true },
    map: closed({ standard: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, only: { type: 'boolean' } }, ['standard']),
  }, ['grid']),
  globals: named(field),
  kinds: named(closed({
    doc: { type: 'string' },
    agent: closed({ seat: name, archetype: expr }, ['seat']),
    visible,
    fields: named(field),
    derived: named(closed({ type: { type: 'string' }, value: expr, each: name, doc: { type: 'string' } }, ['type', 'value'])),
    checks: { type: 'array', items: closed({ that: expr, message: { type: 'string' } }, ['that', 'message']) },
  })),
  relations: named(closed({ from: name, to: name, inverse: name, doc: { type: 'string' } }, ['from', 'to'])),
  signals: named(closed({ params: typeMap, doc: { type: 'string' } }), DOTTED),
  reactions: {
    type: 'array',
    items: closed({ on: { type: 'string', pattern: DOTTED }, when: expr, do: effects, doc: { type: 'string' } }, ['on', 'do']),
  },
  procedures: named(closed({ params: typeMap, returns: typeMap, do: effects, doc: { type: 'string' } }, ['do'])),
  intents: named(closed({
    doc: { type: 'string' },
    params: named({
      anyOf: [
        { type: 'string' },
        closed({
          type: { type: 'string' },
          in: expr,
          range: closed({ min: expr, max: expr, step: expr }, ['min', 'max']),
        }, ['type']),
      ],
    }),
    gate: { anyOf: [expr, { type: 'array', items: expr }] },
    effects,
  }, ['effects'])),
  menus: named({ type: 'array', items: name, uniqueItems: true }),
  flow: effects,
};

const behavior = closed({
  doc: { type: 'string' },
  scores: exprMap,
  chooseParam: named(exprMap),
  goals: {
    type: 'array',
    items: closed({ name: { type: 'string' }, when: expr, scale: named({ type: 'number' }) }, ['name', 'when', 'scale']),
  },
});

const version = { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$' };
const header = (extra: Record<string, unknown> = {}) =>
  closed({ id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, version, title: { type: 'string' }, ...extra }, ['id', 'version']);
const $defs = { effect };

const rulesetSchema = {
  $defs,
  ...closed({
    format, ruleset: header(),
    open: { type: 'array', items: { type: 'string' } }, ...body,
  }, ['format', 'ruleset']),
};

// An extension is partial by nature: it may give one key of something the base
// declares. Only its header and section names are checked here; its content
// is checked as part of the merged ruleset.
const extensionSchema = closed({
  format, extension: header(),
  extends: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  ...Object.fromEntries(Object.keys(body).map((section) => [section, { type: ['object', 'array'] }])),
}, ['format', 'extension', 'extends']);

const kitSchema = {
  $defs,
  ...closed({
    format, kit: header(),
    patterns: named(closed({
      doc: { type: 'string' },
      params: named(closed({ doc: { type: 'string' }, default: {} })),
      // A pattern body is checked after substitution, as part of the layer it expands into.
      emits: { type: 'object' },
    }, ['params', 'emits'])),
  }, ['format', 'kit', 'patterns']),
};

const behaviorSetSchema = closed({
  format,
  behaviorSet: closed({ id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  extensions: { type: 'array', items: { type: 'string' }, uniqueItems: true },
  behaviors: named(behavior),
}, ['format', 'behaviorSet', 'ruleset', 'behaviors']);

const cells = {
  type: 'array',
  items: {
    type: 'object', required: ['at'], propertyNames: { pattern: NAME },
    properties: { at: { type: 'array', items: { type: 'integer' }, minItems: 2, maxItems: 2 } },
  },
};
const id = { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' };
const places = named(closed({
  at: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
  size: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 2, maxItems: 2 },
}, ['at']));

const mapSchema = closed({
  format,
  map: closed({ id, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  width: { type: 'integer', minimum: 1 }, height: { type: 'integer', minimum: 1 },
  // A symbol is one character; what it holds is checked against the ruleset's layers.
  legend: { type: 'object', minProperties: 1, propertyNames: { pattern: '^.$' }, additionalProperties: { type: 'object', propertyNames: { pattern: NAME } } },
  rows: { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } },
  cells, places,
}, ['format', 'map', 'ruleset']);

const scenarioSchema = closed({
  format,
  scenario: closed({ id: { type: 'string' }, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  seats: {
    type: 'object', minProperties: 1, propertyNames: { pattern: NAME },
    additionalProperties: closed({ behavior: name, referee: { type: 'boolean' } }),
  },
  map: id,
  space: closed({ width: { type: 'integer', minimum: 1 }, height: { type: 'integer', minimum: 1 }, cells, places }, ['width', 'height']),
  game: { type: 'object' },
  entities: {
    type: 'array',
    items: closed({ id: { type: 'string', pattern: '^[A-Za-z][A-Za-z0-9_-]*$' }, kind: name, fields: { type: 'object' } }, ['kind']),
  },
  links: { type: 'array', items: closed({ rel: name, from: { type: 'string' }, to: { type: 'string' } }, ['rel', 'from', 'to']) },
  end: {
    type: 'array',
    items: closed({ at: { type: 'string', minLength: 1 }, immediate: { type: 'boolean' }, when: expr, outcome: exprMap }, ['when', 'outcome']),
  },
  limits: closed({
    maxDecisions: { type: 'integer', minimum: 1 },
    maxCheckpoints: {
      anyOf: [
        { type: 'integer', minimum: 1 },
        { type: 'object', minProperties: 1, propertyNames: { minLength: 1 }, additionalProperties: { type: 'integer', minimum: 1 } },
      ],
    },
  }),
}, ['format', 'scenario', 'ruleset', 'seats']);

export type DocumentType = 'ruleset' | 'extension' | 'kit' | 'behaviorSet' | 'map' | 'scenario';

export const schemas: Record<DocumentType, Record<string, unknown>> = {
  ruleset: rulesetSchema,
  extension: extensionSchema,
  kit: kitSchema,
  behaviorSet: behaviorSetSchema,
  map: mapSchema,
  scenario: scenarioSchema,
};

// ── Format 4 ───────────────────────────────────────────────────────────────
// Staged: only `src/format4.ts` reads documents in it. It is derived from the
// schemas above, so what the two formats share is written once.

export const STAGED_FORMAT = 4;

type Schema = Record<string, unknown>;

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

// An effect is checked as the one its head key names, for the same reason. The head is each branch's first required key.
// A prompt takes the values an offered intent returns, and an emit the values its signal's reactions return.
const asMap = { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: name };
const stagedBranch = (branch: (typeof effect.oneOf)[number]): (typeof effect.oneOf)[number] => {
  if ('prompt' in branch.properties) {
    const { properties } = branch.properties.prompt as unknown as { properties: Schema };
    return closed({ prompt: closed({ ...properties, as: asMap, default: exprMap }, ['agent', 'offer']) }, ['prompt']) as never;
  }
  if ('emit' in branch.properties) return closed({ emit: branch.properties.emit, with: exprMap, as: asMap }, ['emit']) as never;
  return branch;
};
const effectBranches = [
  ...effect.oneOf.filter((branch) => !('checkpoint' in branch.properties)).map(stagedBranch),
  // The effects that deliver and withdraw a report.
  closed({ observe: closed({ to: expr, report: name, key: expr, with: exprMap, subject: expr }, ['to', 'report', 'key', 'with']) }, ['observe']),
  closed({ withdraw: closed({ to: expr, report: name, key: expr }, ['to', 'report']) }, ['withdraw']),
  // The effects that edit what an agent recalls.
  closed({ forget: closed({ to: expr, report: name, key: expr }, ['to', 'report']) }, ['forget']),
  closed({ replaceMemory: closed({ to: expr, report: name, key: expr, with: exprMap }, ['to', 'report', 'key', 'with']) }, ['replaceMemory']),
  closed({ fabricate: closed({ to: expr, report: name, key: expr, with: exprMap }, ['to', 'report', 'key', 'with']) }, ['fabricate']),
  closed({ restoreMemory: closed({ to: expr, report: name, key: expr }, ['to', 'report', 'key']) }, ['restoreMemory']),
  // The effects that check or end the match before the outer action settles.
  closed({ validate: { const: true } }, ['validate']),
  closed({ evaluateEnd: { type: 'string', minLength: 1 } }, ['evaluateEnd']),
];
const stagedEffect = {
  ...closed(Object.fromEntries(effectBranches.flatMap((branch) => Object.keys(branch.properties)).map((key) => [key, {}]))),
  anyOf: effectBranches.map((branch) => ({ required: [branch.required[0]] })),
  allOf: effectBranches.map((branch) => ({
    // `at` with `set` writes the ground; `set` alone writes facts.
    if: { required: [branch.required[0]], ...(branch.required[0] === 'set' ? { not: { required: ['at'] } } : {}) },
    then: branch,
  })),
};

// Vertical space: a cell, a place, and a size have the coordinates of their space, two or three. Whether the count fits is checked against the ruleset.
const upTo3 = (items: Schema, minItems = 2): Schema => ({ type: 'array', items, minItems, maxItems: 3 });
const stagedCells = { type: 'array', items: { ...cells.items, properties: { at: upTo3({ type: 'integer' }) } } };
const stagedPlaces = named(closed({ at: upTo3({ type: 'number' }), size: upTo3({ type: 'number', exclusiveMinimum: 0 }) }, ['at']));
const report = closed({ fields: typeMap, subject: name, recall: { const: false } }, ['fields']);
// A kind and a field may say whether every agent knows them.
const stagedField = united({ anyOf: [{ type: 'string' }, closed({ type: { type: 'string' }, default: {}, init: expr, visible, doc: { type: 'string' }, public: { type: 'boolean' } }, ['type'])] });
const stagedKinds = united(named(closed({ ...body.kinds.additionalProperties.properties, public: { type: 'boolean' }, fields: named(stagedField) })));
const stagedLayers = named(closed({ ...body.space.properties.layers.additionalProperties.properties, public: { type: 'boolean' } }, ['type', 'default']));

// An intent names the kind of agent that acts it.
// A parameter may offer the keys of a contact: a report about a subject.
const stagedParams = named({
  anyOf: [
    { type: 'string' },
    closed({
      ...(body.intents.additionalProperties.properties.params.additionalProperties.anyOf[1] as { properties: object }).properties,
      contact: name,
    }, ['type']),
  ],
});
const stagedIntents = named(closed({ ...body.intents.additionalProperties.properties, params: stagedParams, actor: name, returns: typeMap }, ['effects', 'actor']));

// A signal's reactions return values to what emitted it.
const stagedSignals = named(closed({ ...body.signals.additionalProperties.properties, returns: typeMap }), DOTTED);

const stagedSpace = closed({
  ...body.space.properties, layers: stagedLayers, levels: { type: 'integer', minimum: 1 },
  size: closed({ min: upTo3({ type: 'integer', minimum: 1 }), max: upTo3({ type: 'integer', minimum: 1 }) }),
}, ['grid']);

const staged = (schema: Schema, changes: Schema = {}): Schema => {
  const { $defs: defs, properties, ...rest } = united(schema) as { $defs?: Schema; properties: Schema };
  return { ...(defs ? { $defs: { effect: stagedEffect } } : {}), ...rest, properties: { ...properties, format: { const: STAGED_FORMAT }, ...changes } };
};

export const stagedSchemas: Record<DocumentType, Schema> = {
  ruleset: staged(rulesetSchema, {
    space: stagedSpace,
    kinds: stagedKinds,
    intents: stagedIntents,
    signals: stagedSignals,
    reports: named(report),
  }),
  extension: staged(extensionSchema, { reports: { type: ['object', 'array'] } }),
  kit: staged(kitSchema),
  behaviorSet: staged(behaviorSetSchema),
  map: staged(mapSchema, {
    levels: { type: 'integer', minimum: 1 },
    rows: { type: 'array', minItems: 1, items: { anyOf: [{ type: 'string', minLength: 1 }, { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } }] } },
    cells: stagedCells, places: stagedPlaces,
  }),
  scenario: staged(scenarioSchema, {
    space: closed({ width: { type: 'integer', minimum: 1 }, height: { type: 'integer', minimum: 1 }, levels: { type: 'integer', minimum: 1 }, cells: stagedCells, places: stagedPlaces }, ['width', 'height']),
    end: { type: 'array', items: closed({ at: { type: 'string', minLength: 1 }, when: expr, outcome: exprMap }, ['when', 'outcome']) },
    limits: closed({ maxDecisions: { type: 'integer', minimum: 1 } }),
  }),
};
