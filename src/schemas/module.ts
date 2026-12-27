// The JSON Schema of the `module` document type.

import { body } from './ruleset.ts';
import { format, closed, id, version, finish, type Schema } from './shared.ts';

// Only the header and the section names are checked here, as for an extension. What a section holds is checked
// with the ruleset's schema, which `compile` applies to each module: a second copy of that schema's validator
// would not fit the worker bundle. A module has no `open` list, which the ruleset alone says.
const document = closed({
  format,
  module: closed({ id, title: { type: 'string' } }, ['id']),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  requires: { type: 'array', items: id, uniqueItems: true },
  ...Object.fromEntries(Object.keys(body).map((section) => [section, { type: ['object', 'array'] }])),
}, ['format', 'module', 'ruleset']);

export const moduleSchema: Schema = finish(document);
