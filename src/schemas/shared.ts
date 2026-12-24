// What the schemas of the document types have in common.

import { FORMAT_VERSION } from '../format.ts';

/**
 * Refuses the members of `Object.prototype` that a name could be, whole. Core keys plain objects by the names an
 * author gives, and every object already has these. The others start with `_`, which no name does.
 */
export const NOT_INHERITED = '^(?!(constructor|hasOwnProperty|isPrototypeOf|propertyIsEnumerable|to(Locale)?String|valueOf)$)';
export const NAME = `${NOT_INHERITED}[a-z][A-Za-z0-9_]*$`;
export const DOTTED = `${NOT_INHERITED}[a-z][A-Za-z0-9_]*(\\.[a-z][A-Za-z0-9_]*)*$`;
/** An entity's id as a document gives it. */
export const ENTITY_ID = `${NOT_INHERITED}[A-Za-z][A-Za-z0-9_-]*$`;
export const format = { const: FORMAT_VERSION };

export type Schema = Record<string, unknown>;

export const expr = { type: ['string', 'number', 'boolean'] };
export const name = { type: 'string', pattern: NAME };
export const exprMap = { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: expr };
const typeMap = { type: 'object', propertyNames: { pattern: NAME }, additionalProperties: { type: 'string' } };
export const closed = <P extends Record<string, unknown>>(properties: P, required: string[] = []) => ({
  type: 'object', additionalProperties: false, properties, required,
});
export const named = <V>(value: V, pattern = NAME) => ({
  type: 'object', propertyNames: { pattern }, additionalProperties: value,
});

/**
 * Rewrites every `anyOf` over disjoint types as one schema that allows them
 * all. Its keywords each apply to one type, so it accepts the same documents,
 * and a refusal is about the type the author wrote instead of every branch.
 */
export const united = (node: unknown): unknown => {
  if (Array.isArray(node)) return node.map(united);
  if (typeof node !== 'object' || node === null) return node;
  const { anyOf, ...own } = node as { anyOf?: Schema[] };
  if (anyOf) return united({ ...own, ...Object.assign({}, ...anyOf), type: anyOf.flatMap((branch) => branch.type) });
  return Object.fromEntries(Object.entries(own).map(([key, value]) => [key, united(value)]));
};

export const effects = { type: 'array', items: { $ref: '#/$defs/effect' } };

// What the effect branches share is defined once, and each branch refers to it, so the generated validator holds one
// copy of each and not one for every branch.
export const shared = { expr, name, exprMap, typeMap };
export const use = (key: keyof typeof shared) => ({ $ref: `#/$defs/${key}` });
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

export const $expr = use('expr');
export const $name = use('name');
export const $exprMap = use('exprMap');
export const $typeMap = use('typeMap');

// Vertical space: a cell, a place, and a size have the coordinates of their space, two or three. Whether the count fits is checked against the ruleset.
export const upTo3 = (items: Schema, minItems = 2): Schema => ({ type: 'array', items, minItems, maxItems: 3 });
export const cells = { type: 'array', items: { type: 'object', required: ['at'], propertyNames: { pattern: NAME }, properties: { at: upTo3({ type: 'integer' }) } } };
export const places = named(closed({ at: upTo3({ type: 'number' }), size: upTo3({ type: 'number', exclusiveMinimum: 0 }) }, ['at']));

export const version = { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$' };
export const header = (extra: Record<string, unknown> = {}) =>
  closed({ id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, version, title: { type: 'string' }, ...extra }, ['id', 'version']);

export const id = { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' };

/**
 * A document's schema, with each `anyOf` over disjoint types united except at the top-level keys `alternatives`
 * names, and with the effects defined once for a document that nests them.
 */
export const finish = (schema: ReturnType<typeof closed>, options: { effects?: true; alternatives?: string[] } = {}): Schema => {
  const { properties, ...rest } = united(schema) as ReturnType<typeof closed>;
  const given = schema.properties as Record<string, unknown>;
  const kept = Object.fromEntries((options.alternatives ?? []).map((key) => [key, given[key]]));
  return { $defs: { ...(options.effects ? { effect } : {}), ...shared }, ...rest, properties: { ...properties, ...kept } };
};
