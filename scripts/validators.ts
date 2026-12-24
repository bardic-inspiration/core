// Generates ahead-of-time standalone Ajv validators from `src/schemas.ts`
// into `src/validators.ts`, so core validates every document without calling
// `new Function` or `eval` at runtime (strict-CSP safe).
//   npm run validators

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv } from 'ajv';
import standaloneCode from 'ajv/dist/standalone/index.js';
import { schemas } from '../src/schemas.ts';

export const VALIDATORS_FILE = fileURLToPath(new URL('../src/validators.ts', import.meta.url));

const HEADER = [
  '// @ts-nocheck',
  '// Generated from src/schemas.ts by scripts/validators.ts — do not edit by hand.',
  '// Run `npm run validators` to regenerate after changing a schema.',
].join('\n');

const UCS2LENGTH_HELPER = `function ucs2length(str) {
  const len = str.length;
  let length = 0;
  let pos = 0;
  let value;
  while (pos < len) {
    length++;
    value = str.charCodeAt(pos++);
    if (value >= 0xd800 && value <= 0xdbff && pos < len) {
      value = str.charCodeAt(pos);
      if ((value & 0xfc00) === 0xdc00) pos++;
    }
  }
  return length;
}`;

const EQUAL_HELPER = `function equal(a, b) {
  if (a === b) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if (a.constructor !== b.constructor) return false;
    if (Array.isArray(a)) {
      const length = a.length;
      if (length !== b.length) return false;
      for (let i = length; i-- !== 0;) if (!equal(a[i], b[i])) return false;
      return true;
    }
    if (a.constructor === RegExp) return a.source === b.source && a.flags === b.flags;
    if (a.valueOf !== Object.prototype.valueOf) return a.valueOf() === b.valueOf();
    if (a.toString !== Object.prototype.toString) return a.toString() === b.toString();
    const keys = Object.keys(a);
    const length = keys.length;
    if (length !== Object.keys(b).length) return false;
    for (let i = length; i-- !== 0;) if (!Object.prototype.hasOwnProperty.call(b, keys[i])) return false;
    for (let i = length; i-- !== 0;) if (!equal(a[keys[i]], b[keys[i]])) return false;
    return true;
  }
  return a !== a && b !== b;
}`;

const RUNTIME_HELPERS: [pattern: RegExp, name: string, source: string][] = [
  [/require\(["']ajv\/dist\/runtime\/ucs2length["']\)\.default/g, 'ucs2length', UCS2LENGTH_HELPER],
  [/require\(["']ajv\/dist\/runtime\/equal["']\)\.default/g, 'equal', EQUAL_HELPER],
];

/** Compiles every document schema into one self-contained ESM validators module. */
export function generateValidators(documentSchemas: Record<string, Record<string, unknown>> = schemas): string {
  const ajv = new Ajv({
    allErrors: true,
    allowUnionTypes: true,
    strict: false,
    // A schema that is referred to is compiled once, to a function the others call, and not copied into each.
    inlineRefs: false,
    code: { source: true, esm: true, lines: true },
  });
  const mapping: Record<string, string> = {};
  for (const [key, schema] of Object.entries(documentSchemas)) {
    ajv.addSchema(schema, key);
    mapping[key] = key;
  }
  let code = standaloneCode(ajv, mapping);
  // Ajv v8 emits CommonJS `require("ajv/dist/runtime/...")` even in `esm: true`
  // mode. Inline those small pure helpers so the generated module is pure ESM
  // with no CJS interop and no runtime dependency on `ajv`.
  const helpers: string[] = [];
  for (const [pattern, name, source] of RUNTIME_HELPERS) {
    const replaced = code.replace(pattern, name);
    if (replaced !== code) {
      code = replaced;
      helpers.push(source);
    }
  }
  const leftover = code.match(/\brequire\s*\([^)]*\)/);
  if (leftover) {
    throw new Error(`standalone Ajv validator emitted unsupported require(): ${leftover[0]}`);
  }
  // The patterns of names are long and written at every place that has a name, twice, so each is written once.
  const patterns = [...new Set(code.match(/"\^\(\?!(?:[^"\\]|\\.)*"/g) ?? [])];
  patterns.forEach((pattern, index) => { code = code.replaceAll(pattern, `namePattern${index}`); });
  const constants = patterns.map((pattern, index) => `const namePattern${index} = ${pattern};`);
  const sections = [HEADER, ...helpers, ...(constants.length > 0 ? [constants.join('\n')] : []), code.trimEnd()];
  return `${sections.join('\n\n')}\n`;
}

/** Returns null when `file` matches the generated validators, or a reason when missing or stale. */
export function checkValidatorsFresh(
  file: string = VALIDATORS_FILE,
  documentSchemas: Record<string, Record<string, unknown>> = schemas,
): string | null {
  if (!existsSync(file)) return `src/${basename(file)} is missing — run \`npm run validators\``;
  const actual = readFileSync(file, 'utf8');
  const expected = generateValidators(documentSchemas);
  if (actual !== expected) {
    return `src/${basename(file)} is out of date with src/schemas.ts — run \`npm run validators\` and commit it`;
  }
  return null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const source = generateValidators(schemas);
  writeFileSync(VALIDATORS_FILE, source, 'utf8');
  console.log(`Wrote ${VALIDATORS_FILE} (${source.length} bytes).`);
}
