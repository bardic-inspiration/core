// The JSON Schema of the `behaviorSet` document type.

import { format, closed, named, expr, $expr, $exprMap, $name, $typeMap, version, finish, type Schema } from './shared.ts';

const number = { type: 'number' };

/** The four response curves, each with its parameters and those it requires. */
const curves: [string, Record<string, unknown>, string[]][] = [
  ['linear', { slope: number, offset: number }, ['slope', 'offset']],
  ['polynomial', { exponent: { type: 'number', minimum: 0 }, slope: number, offset: number, invert: { type: 'boolean' } }, ['exponent']],
  ['logistic', { k: number, mid: number }, ['k', 'mid']],
  ['step', { threshold: number, low: number, high: number }, ['threshold']],
];

// A curve is checked as the one its `kind` names, so a refusal is about the curve the author meant.
const curve = {
  type: 'object',
  required: ['kind'],
  properties: { kind: { enum: curves.map(([kind]) => kind) } },
  allOf: curves.map(([kind, params, required]) => ({
    if: { properties: { kind: { const: kind } }, required: ['kind'] },
    then: closed({ kind: {}, ...params }, ['kind', ...required]),
  })),
};

const helper = closed({ doc: { type: 'string' }, params: $typeMap, type: { type: 'string' }, value: $expr }, ['type', 'value']);

const consideration = closed({ doc: { type: 'string' }, params: $typeMap, input: $expr, curve }, ['input', 'curve']);

const term = closed({ use: $name, weight: $expr }, ['use', 'weight']);

// What scores an intent: an expression, or terms that each use a consideration.
const scored = {
  anyOf: [expr, closed({ combine: { enum: ['sum', 'product'] }, terms: { type: 'array', items: term, minItems: 1 } })],
};

// A selection is checked as the mode it names, as a curve is.
const modes: [string, Record<string, unknown>][] = [
  ['best', {}],
  ['weighted', { top: { type: 'integer', minimum: 1 }, temperature: { type: 'number', exclusiveMinimum: 0 } }],
];
const select = {
  type: 'object',
  required: ['mode'],
  properties: { mode: { enum: modes.map(([mode]) => mode) } },
  allOf: modes.map(([mode, params]) => ({
    if: { properties: { mode: { const: mode } }, required: ['mode'] },
    then: closed({ mode: {}, ...params }, ['mode']),
  })),
};

const precedents = closed({ each: $name, in: $expr, actor: $expr, intent: $expr, age: $expr }, ['each', 'in', 'actor', 'intent']);

const actors = closed({ each: $name, in: $expr, key: $expr, archetype: $expr, kind: $expr }, ['each', 'in', 'key']);

// How a precedent's weight falls with its age: an expression over `age`, or a named shape. Which kinds take a `halfLife`
// is checked when the set compiles: a branch for each kind would cost the worker bundle far more.
const decay = {
  anyOf: [expr, closed({ kind: { enum: ['none', 'linear', 'exponential'] }, halfLife: expr }, ['kind'])],
};

const memory = closed({ length: $expr, decay });

const behavior = closed({
  doc: { type: 'string' },
  extends: $name,
  select,
  intents: named(scored),
  scores: $exprMap,
  chooseParam: named($exprMap),
  memory,
  goals: {
    type: 'array',
    items: closed({ name: { type: 'string' }, when: $expr, scale: named({ type: 'number' }) }, ['name', 'when', 'scale']),
  },
});

const document = closed({
  format,
  behaviorSet: closed({ id: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' }, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  extensions: { type: 'array', items: { type: 'string' }, uniqueItems: true },
  helpers: named(helper),
  considerations: named(consideration),
  precedents,
  actors: { type: 'array', items: actors },
  behaviors: named(behavior),
}, ['format', 'behaviorSet', 'ruleset', 'behaviors']);

export const behaviorSetSchema: Schema = finish(document);
