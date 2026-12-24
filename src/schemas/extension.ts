// The JSON Schema of the `extension` document type.

import { body } from './ruleset.ts';
import { format, closed, version, header, finish, type Schema } from './shared.ts';

// An extension is partial by nature: it may give one key of something the base
// declares. Only its header and section names are checked here; its content
// is checked as part of the merged ruleset.
const document = closed({
  format, extension: header(),
  extends: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  ...Object.fromEntries(Object.keys(body).map((section) => [section, { type: ['object', 'array'] }])),
}, ['format', 'extension', 'extends']);

export const extensionSchema: Schema = finish(document);
