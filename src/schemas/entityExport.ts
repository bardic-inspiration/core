// The JSON Schema of the `entityExport` document type.

import { format, closed, $name, version, id, finish, type Schema } from './shared.ts';

const string = { type: 'string' };

const document = closed({
  format,
  export: closed({
    ruleset: closed({ id: string, version }, ['id', 'version']),
    extensions: { type: 'array', items: id, uniqueItems: true },
  }, ['ruleset', 'extensions']),
  // An id is one a match gave, so it need not be one a document could.
  entities: { type: 'array', minItems: 1, items: closed({ id: string, kind: $name, fields: { type: 'object' } }, ['id', 'kind', 'fields']) },
  links: { type: 'array', items: closed({ rel: $name, from: string, to: string }, ['rel', 'from', 'to']) },
  // Replaying a step checks its scenario and its log.
  build: closed({
    steps: { type: 'array', items: closed({ scenario: { type: 'object' }, log: { type: 'array', items: { type: 'object' } } }, ['scenario', 'log']) },
  }, ['steps']),
}, ['format', 'export', 'entities', 'links', 'build']);

export const entityExportSchema: Schema = finish(document);
