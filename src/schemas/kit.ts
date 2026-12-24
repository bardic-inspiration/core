// The JSON Schema of the `kit` document type.

import { format, closed, named, header, finish, type Schema } from './shared.ts';

const document = closed({
  format, kit: header(),
  patterns: named(closed({
    doc: { type: 'string' },
    params: named(closed({ doc: { type: 'string' }, default: {} })),
    // A pattern body is checked after substitution, as part of the layer it expands into.
    emits: { type: 'object' },
  }, ['params', 'emits'])),
}, ['format', 'kit', 'patterns']);

export const kitSchema: Schema = finish(document, { effects: true });
