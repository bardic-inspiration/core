// The JSON Schema of the `content` document type.

import { ENTITY_ID, format, closed, named, $name, header, version, id, finish, type Schema } from './shared.ts';

const entry = closed({
  kind: $name,
  fields: { type: 'object' },
  links: { type: 'array', items: closed({ rel: $name, to: { type: 'string' } }, ['rel', 'to']) },
}, ['kind']);

const document = closed({
  format,
  content: header(),
  ruleset: closed({ id: { type: 'string' }, version }, ['id', 'version']),
  extensions: { type: 'array', items: id, uniqueItems: true },
  entries: named(entry, ENTITY_ID),
}, ['format', 'content', 'ruleset', 'entries']);

export const contentSchema: Schema = finish(document);
