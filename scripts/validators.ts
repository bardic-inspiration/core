// Generates ahead-of-time standalone Ajv validators from `src/schemas.ts`, one
// self-contained module per document type under `src/validators/`, and
// `src/validators.ts` to re-export them, so core validates every document
// without calling `new Function` or `eval` at runtime (strict-CSP safe).
//   npm run validators

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv } from 'ajv';
import standaloneCode from 'ajv/dist/standalone/index.js';
import { schemas } from '../src/schemas.ts';

export const SRC_DIR = fileURLToPath(new URL('../src', import.meta.url));

const header = (from: string) => [
  '// @ts-nocheck',
  `// Generated from ${from} by scripts/validators.ts — do not edit by hand.`,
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

// Ajv writes out, at every place a document can be refused, the error object and the lines that append it. One
// function that does both is a tenth of the worker bundle smaller.
const FAIL_HELPER = `function fail(errors, instancePath, schemaPath, keyword, params, message, propertyName) {
  const error = { instancePath, schemaPath, keyword, params, message };
  if (propertyName !== undefined) error.propertyName = propertyName;
  if (errors === null) return [error];
  errors.push(error);
  return errors;
}`;
const REPORTED = /const (err\d+) = \{instancePath(?::(.*?))?,schemaPath:(".*?"),keyword:("\w+"),params:(\{.*?\}),message:(.*?)(?:,propertyName:(\w+))?\};\nif\(vErrors === null\)\{\nvErrors = \[\1\];\n\}\nelse \{\nvErrors\.push\(\1\);\n\}\n/g;

const RUNTIME_HELPERS: [pattern: RegExp, name: string, source: string][] = [
  [/require\(["']ajv\/dist\/runtime\/ucs2length["']\)\.default/g, 'ucs2length', UCS2LENGTH_HELPER],
  [/require\(["']ajv\/dist\/runtime\/equal["']\)\.default/g, 'equal', EQUAL_HELPER],
];

/** Compiles one document schema into a self-contained ESM module that exports its validator under the type's name. */
function generateValidator(type: string, schema: Record<string, unknown>): string {
  const ajv = new Ajv({
    allErrors: true,
    allowUnionTypes: true,
    strict: false,
    // A schema that is referred to is compiled once, to a function the others call, and not copied into each.
    inlineRefs: false,
    code: { source: true, esm: true, lines: true },
  });
  ajv.addSchema(schema, type);
  let code = standaloneCode(ajv, { [type]: type });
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
  code = code.replace(REPORTED, (_all, _name, path = 'instancePath', schemaPath, keyword, params, message, propertyName) =>
    `vErrors = fail(vErrors, ${[path, schemaPath, keyword, params, message, ...(propertyName ? [propertyName] : [])].join(', ')});\n`);
  // An `{}` stands for an error Ajv throws away, inside an `if`, and stays as written.
  const left = code.match(/\bconst err\d+ = \{instancePath[^]{0,400}/);
  if (left) throw new Error(`standalone Ajv validator emitted an error this script cannot shorten:\n${left[0]}`);
  helpers.push(FAIL_HELPER);
  const sections = [header('src/schemas.ts'), ...helpers, ...(constants.length > 0 ? [constants.join('\n')] : []), code.trimEnd()];
  return `${sections.join('\n\n')}\n`;
}

/** Every generated module, by its path under `src/`. */
export function generateValidators(documentSchemas: Record<string, Record<string, unknown>> = schemas): Record<string, string> {
  const types = Object.keys(documentSchemas);
  const index = `${header('src/schemas.ts')}\n\n${types.map((type) => `export { ${type} } from './validators/${type}.ts';`).join('\n')}\n`;
  return {
    'validators.ts': index,
    ...Object.fromEntries(types.map((type) => [`validators/${type}.ts`, generateValidator(type, documentSchemas[type])])),
  };
}

/** The modules under `validators/` that no document type generates. */
const orphans = (srcDir: string, expected: Record<string, string>): string[] => {
  const dir = join(srcDir, 'validators');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((file) => `validators/${file}`).filter((path) => !Object.hasOwn(expected, path)).sort();
};

/** Returns null when the modules under `srcDir` are the generated validators, or a reason naming each that is not. */
export function checkValidatorsFresh(
  srcDir: string = SRC_DIR,
  documentSchemas: Record<string, Record<string, unknown>> = schemas,
): string | null {
  const expected = generateValidators(documentSchemas);
  const problems: string[] = [];
  for (const [path, source] of Object.entries(expected)) {
    const file = join(srcDir, path);
    if (!existsSync(file)) problems.push(`src/${path} is missing`);
    else if (readFileSync(file, 'utf8') !== source) problems.push(`src/${path} is out of date with src/schemas.ts`);
  }
  for (const path of orphans(srcDir, expected)) problems.push(`src/${path} has no document type`);
  return problems.length > 0 ? `${problems.join('; ')} — run \`npm run validators\` and commit the result` : null;
}

/** Writes every generated module under `srcDir`, removes those no type generates, and returns their paths. */
export function writeValidators(srcDir: string = SRC_DIR): string[] {
  const expected = generateValidators(schemas);
  mkdirSync(join(srcDir, 'validators'), { recursive: true });
  for (const path of orphans(srcDir, expected)) rmSync(join(srcDir, path), { recursive: true });
  for (const [path, source] of Object.entries(expected)) writeFileSync(join(srcDir, path), source, 'utf8');
  return Object.keys(expected);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  console.log(`Wrote ${writeValidators().map((path) => `src/${path}`).join(', ')}.`);
}
