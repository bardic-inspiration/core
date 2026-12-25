// The JSON Schema of the `entityExport` document type.

import { ENTITY_ID, format, closed, named, $name, version, id, finish, type Schema } from './shared.ts';

const string = { type: 'string' };

// An id is one a match gave, so it need not be one a document could.
const entrant = {
  entities: {
    type: 'array', minItems: 1,
    items: closed({ id: string, kind: $name, fields: { type: 'object' }, built: closed({ step: { type: 'integer', minimum: 0 }, id: string }, ['step', 'id']) }, ['id', 'kind', 'fields']),
  },
  links: { type: 'array', items: closed({ rel: $name, from: string, to: string }, ['rel', 'from', 'to']) },
};

const document = closed({
  format,
  export: closed({
    ruleset: closed({ id: string, version }, ['id', 'version']),
    extensions: { type: 'array', items: id, uniqueItems: true },
  }, ['ruleset', 'extensions']),
  ...entrant,
  // Replaying a step checks its scenario and its log.
  build: closed({
    steps: {
      type: 'array',
      items: closed({
        scenario: { type: 'object' }, entrants: named(closed(entrant, ['entities', 'links']), ENTITY_ID), log: { type: 'array', items: { type: 'object' } },
      }, ['scenario', 'log']),
    },
  }, ['steps']),
}, ['format', 'export', 'entities', 'links', 'build']);

export const entityExportSchema: Schema = finish(document);
