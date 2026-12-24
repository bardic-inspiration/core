// The JSON Schema of the `behaviorSet` document type.

import { format, closed, named, $expr, $exprMap, version, finish, type Schema } from './shared.ts';

const behavior = closed({
  doc: { type: 'string' },
  scores: $exprMap,
  chooseParam: named($exprMap),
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
  behaviors: named(behavior),
}, ['format', 'behaviorSet', 'ruleset', 'behaviors']);

export const behaviorSetSchema: Schema = finish(document);
