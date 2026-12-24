// The JSON Schema of the `map` document type.

import { NAME, format, closed, cells, places, version, id, finish, type Schema } from './shared.ts';

const document = closed({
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

export const mapSchema: Schema = finish(document, { alternatives: ['rows'] });
