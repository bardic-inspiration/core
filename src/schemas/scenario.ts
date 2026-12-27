// The JSON Schema of the `scenario` document type.

import { ENTITY_ID, NAME, format, closed, named, $expr, $name, $exprMap, cells, places, version, id, finish, type Schema } from './shared.ts';

const document = closed({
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
    items: {
      ...closed({ id: { type: 'string', pattern: ENTITY_ID }, kind: $name, from: { type: 'string' }, fields: { type: 'object' } }),
      // An entity placed from content takes its kind from the entry.
      if: { not: { required: ['from'] } }, then: { required: ['kind'] },
    },
  },
  slots: named(closed({ kind: $name, fields: { type: 'object' } }, ['kind']), ENTITY_ID),
  links: { type: 'array', items: closed({ rel: $name, from: { type: 'string' }, to: { type: 'string' } }, ['rel', 'from', 'to']) },
  end: { type: 'array', items: closed({ at: { type: 'string', minLength: 1 }, when: $expr, outcome: $exprMap }, ['when', 'outcome']) },
  build: { type: 'boolean' },
  limits: closed({ maxDecisions: { type: 'integer', minimum: 1 } }),
}, ['format', 'scenario', 'ruleset', 'seats']);

export const scenarioSchema: Schema = finish(document);
