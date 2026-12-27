// Generates `src/kit.ts` from `kit/patterns.yaml`, so `@bardic-inspiration/core/kit`
// exports `standardKit` as plain data without importing Node or parsing YAML at runtime.
//   npm run kit

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const KIT_SOURCE = fileURLToPath(new URL('../kit/patterns.yaml', import.meta.url));
export const KIT_FILE = fileURLToPath(new URL('../src/kit.ts', import.meta.url));

const HEADER = [
  '// Generated from kit/patterns.yaml by scripts/kit.ts — do not edit by hand.',
  '// Run `npm run kit` to regenerate after changing kit/patterns.yaml.',
].join('\n');

/**
 * A pattern may take a whole map as an argument, so its body has a placeholder where a `KitDoc` has a map. The map is
 * checked once it is there, as all a pattern emits is; here only the placeholder is let past the type.
 */
const wholeMaps = (json: string): string => json.replace(/^( *"(?:let|with)": "\$\{\w+\}")/gm, '$1 as never');

/** Renders `src/kit.ts` from the YAML kit document at `source`. */
export function generateKit(source: string = KIT_SOURCE): string {
  const doc = parse(readFileSync(source, 'utf8'));
  return [
    HEADER,
    '',
    "import type { KitDoc } from './format.ts';",
    '',
    '/** The standard pattern kit from `kit/patterns.yaml`, as parsed data. */',
    `export const standardKit: KitDoc = ${wholeMaps(JSON.stringify(doc, null, 2))};`,
    '',
  ].join('\n');
}

/** Returns null when `file` matches `source`, or a reason when missing or stale. */
export function checkKitFresh(file: string = KIT_FILE, source: string = KIT_SOURCE): string | null {
  if (!existsSync(file)) return 'src/kit.ts is missing — run `npm run kit`';
  const actual = readFileSync(file, 'utf8');
  const expected = generateKit(source);
  if (actual !== expected) {
    return 'src/kit.ts is out of date with kit/patterns.yaml — run `npm run kit` and commit it';
  }
  return null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const content = generateKit();
  writeFileSync(KIT_FILE, content, 'utf8');
  console.log(`Wrote ${KIT_FILE} (${content.length} bytes).`);
}
