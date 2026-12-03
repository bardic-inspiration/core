// Builds the published `@bardic-inspiration/core` package:
//   - `dist/`: unbundled ES2022 `.js` modules with sibling `.d.ts` declarations
//     and `.js` relative import specifiers;
//   - `schemas/`: one JSON Schema file per document type.
// Both directories are generated and not committed.
//   npm run build

import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { schemas } from '../src/schemas.ts';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const TSC_BIN = join(REPO_ROOT, 'node_modules', '.bin', 'tsc');
const BUILD_TSCONFIG = join(REPO_ROOT, 'tsconfig.build.json');
const JSON_SCHEMA_DRAFT = 'http://json-schema.org/draft-07/schema#';

// Rewrites relative `.ts` specifiers in emitted `.d.ts` files (`from './x.ts'`,
// `import('./x.ts')`) to `.js` so consumers resolve declarations under NodeNext
// or Bundler without `allowImportingTsExtensions`.
function rewriteDeclarationImports(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      rewriteDeclarationImports(full);
    } else if (entry.name.endsWith('.d.ts')) {
      const original = readFileSync(full, 'utf8');
      const updated = original.replace(
        /(\b(?:from|import)\s*\(?['"])(\.\.?\/[^'"]+)\.ts(['"])/g,
        '$1$2.js$3',
      );
      if (updated !== original) writeFileSync(full, updated, 'utf8');
    }
  }
}

/**
 * Emits `dist/` and `schemas/` under `outRoot` (defaulting to the repository
 * root). Passing a temporary directory lets `check` verify the build without
 * writing anything inside the repository.
 */
export function buildPackage(outRoot: string = REPO_ROOT): { distDir: string; schemasDir: string } {
  const distDir = join(outRoot, 'dist');
  const schemasDir = join(outRoot, 'schemas');

  rmSync(distDir, { recursive: true, force: true });
  rmSync(schemasDir, { recursive: true, force: true });

  execFileSync(TSC_BIN, ['-p', BUILD_TSCONFIG, '--outDir', distDir], {
    cwd: REPO_ROOT,
    stdio: 'pipe',
  });
  rewriteDeclarationImports(distDir);

  mkdirSync(schemasDir, { recursive: true });
  for (const [type, schema] of Object.entries(schemas)) {
    const doc = { $schema: JSON_SCHEMA_DRAFT, ...schema };
    writeFileSync(join(schemasDir, `${type}.json`), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
  }

  return { distDir, schemasDir };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const { distDir, schemasDir } = buildPackage();
  console.log(`Built ${distDir} and ${schemasDir}.`);
}
