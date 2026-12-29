// Standalone document validators: generated ahead of time from src/schemas.ts,
// with identical refusal behavior to runtime Ajv and zero `new Function` / `eval`
// in anything reachable from src/index.ts.

import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Ajv } from 'ajv';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { schemas, type DocumentType } from '../src/schemas.ts';
import { schemaIssues, validators } from '../src/validate.ts';
import { checkValidatorsFresh, generateValidators, SRC_DIR, writeValidators } from '../scripts/validators.ts';
import { tiny, tinyBehaviors, tinyScenario } from './helpers.ts';

const DOCUMENT_TYPES: DocumentType[] = ['ruleset', 'module', 'extension', 'kit', 'behaviorSet', 'map', 'scenario', 'content', 'entityExport'];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

describe('standalone document validators', () => {
  it('bundles src/index.ts for the browser with neither new Function nor eval (INV-5)', async () => {
    const entry = fileURLToPath(new URL('../src/index.ts', import.meta.url));
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      write: false,
      logLevel: 'silent',
    });
    const code = result.outputFiles[0].text;
    expect(code.length).toBeGreaterThan(10_000);
    expect(code).not.toMatch(/\bnew\s+Function\b/);
    expect(code).not.toMatch(/(?<![.\w$])Function\s*\(/);
    expect(code).not.toMatch(/\b(?:globalThis|window|self)\s*\.\s*eval\b/);
    // Any `\beval\b` in the bundle must be a non-global property access (like `session.eval`)
    // or a class method definition (`eval(...) {`), never a global or indirect JS `eval`.
    for (const match of code.matchAll(/\beval\b/g)) {
      const i = match.index!;
      const before = code.slice(Math.max(0, i - 30), i);
      const after = code.slice(i + 4, i + 60);
      const isMethodCall = /\.\s*$/.test(before);
      const isMethodDecl = /^\s*\([^)]*\)\s*\{/.test(after);
      expect(isMethodCall || isMethodDecl, `unexpected eval in bundle: ${before}eval${after}`).toBe(true);
    }
    expect(code).not.toMatch(/\brequire\s*\(/);
  });

  it('never imports Ajv at runtime or calls ajv.compile in src/', () => {
    const srcRoot = fileURLToPath(new URL('../src', import.meta.url));
    for (const file of sourceFiles(srcRoot)) {
      const content = readFileSync(file, 'utf8');
      expect(content, `unexpected runtime Ajv import in ${file}`).not.toMatch(/import\s+(?!type\b)[^;\n]*from\s+['"]ajv/);
      expect(content, `unexpected new Ajv in ${file}`).not.toMatch(/\bnew\s+Ajv\b/);
    }
  });

  it('commits fresh standalone validators matching src/schemas.ts, one self-contained module per type', () => {
    expect(checkValidatorsFresh()).toBeNull();
    const generated = generateValidators();
    expect(Object.keys(generated).sort()).toEqual(['validators.ts', ...DOCUMENT_TYPES.map((type) => `validators/${type}.ts`)].sort());
    for (const [path, source] of Object.entries(generated)) {
      expect(readFileSync(join(SRC_DIR, path), 'utf8')).toBe(source);
      if (path !== 'validators.ts') expect(source).not.toMatch(/\bfrom\s+['"]|\bimport\b/);
    }
  });

  it('fails the freshness check naming each module that is stale, missing, or of no type', () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-validators-'));
    try {
      writeValidators(dir);
      expect(checkValidatorsFresh(dir)).toBeNull();
      for (const path of Object.keys(generateValidators())) {
        const source = readFileSync(join(dir, path), 'utf8');
        writeFileSync(join(dir, path), '// stale\n', 'utf8');
        expect(checkValidatorsFresh(dir)).toContain(`src/${path} is out of date`);
        rmSync(join(dir, path));
        expect(checkValidatorsFresh(dir)).toContain(`src/${path} is missing`);
        writeFileSync(join(dir, path), source, 'utf8');
      }
      writeFileSync(join(dir, 'validators/gone.ts'), '', 'utf8');
      expect(checkValidatorsFresh(dir)).toContain('src/validators/gone.ts has no document type');
      writeValidators(dir);
      expect(checkValidatorsFresh(dir)).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    const modified = {
      ...schemas,
      map: {
        ...schemas.map,
        properties: {
          ...(schemas.map.properties as Record<string, unknown>),
          extraFlag: { type: 'boolean' },
        },
      },
    };
    expect(checkValidatorsFresh(SRC_DIR, modified)).toMatch(/^src\/validators\/map\.ts is out of date [^;]*$/);
  });

  it('rewrites ajv runtime helpers (ucs2length and equal) without emitting require()', () => {
    const generated = generateValidators({
      ...schemas,
      map: {
        type: 'object',
        properties: {
          label: { type: 'string', minLength: 2 },
          items: { type: 'array', items: { type: 'object' }, uniqueItems: true },
        },
      },
    });
    for (const source of Object.values(generated)) {
      expect(source).not.toMatch(/\brequire\s*\(/);
      expect(source).not.toMatch(/\bnew\s+Function\b/);
      expect(source).not.toMatch(/\beval\s*\(/);
    }
  });

  it('matches runtime Ajv validation and schemaIssues for every document type', () => {
    const tinyModule = { format: 5, module: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, requires: [] };
    const tinyExport = {
      format: 5, export: { ruleset: { id: 'tiny', version: '1.0.0' }, extensions: ['extra'] },
      entities: [{ id: 'token#1', kind: 'token', fields: { value: 1 } }], links: [{ rel: 'near', from: 'token#1', to: 'x' }],
      build: { steps: [{ scenario: tinyScenario(), log: [{ t: 'seed' }] }] },
    };
    const ajv = new Ajv({ allErrors: true, allowUnionTypes: true, strict: false });
    const runtime = Object.fromEntries(
      DOCUMENT_TYPES.map((type) => [type, ajv.compile(schemas[type])]),
    );

    const validDocs: Record<DocumentType, unknown> = {
      ruleset: tiny(),
      module: tinyModule,
      extension: {
        format: 5,
        extension: { id: 'extra', version: '0.1.0' },
        extends: { id: 'tiny', version: '1.0.0' },
        enums: { mood: ['calm', 'bold'] },
      },
      kit: {
        format: 5,
        kit: { id: 'sample-kit', version: '0.1.0' },
        patterns: {
          counter: {
            params: { name: { doc: 'counter name' } },
            emits: { globals: {} },
          },
        },
      },
      behaviorSet: tinyBehaviors({ greedy: { intents: { bump: '1' } } }),
      map: {
        format: 5,
        map: { id: 'arena', title: 'Arena' },
        ruleset: { id: 'tiny', version: '1.0.0' },
        legend: { '.': {} },
        rows: ['..', '..'],
      },
      scenario: tinyScenario(),
      content: {
        format: 5,
        content: { id: 'c', version: '1.0.0' },
        ruleset: { id: 'tiny', version: '1.0.0' },
        entries: { Grunt_1: { kind: 'token', fields: {}, links: [{ rel: 'near', to: 'x' }] } },
      },
      entityExport: tinyExport,
    };

    const invalidDocs: Record<DocumentType, unknown[]> = {
      ruleset: [
        { ...tiny(), format: 2 },
        { ...tiny(), unknownTopLevel: 1 },
        { ...tiny(), seats: ['a', 'a'] },
        { ...tiny(), flow: [{ teleport: 'token' }] },
        { format: 5 },
        { ...tiny(), format: 3 },
      ],
      module: [
        { ...tinyModule, format: 2 },
        { ...tinyModule, open: [] },
        { ...tinyModule, requires: ['a', 'a'] },
        { format: 5, module: { id: 'm' } },
      ],
      extension: [
        { format: 2, extension: { id: 'extra', version: '0.1.0' }, extends: { id: 'tiny', version: '1.0.0' } },
        { format: 5, extension: { id: 'BAD_ID', version: '0.1.0' }, extends: { id: 'tiny', version: '1.0.0' } },
        { format: 5, extension: { id: 'extra', version: '0.1.0' }, extends: { id: 'tiny', version: '1.0.0' }, mystery: {} },
      ],
      kit: [
        { format: 2, kit: { id: 'k', version: '0.1.0' }, patterns: {} },
        { format: 5, kit: { id: 'k', version: '0.1.0' }, patterns: { bad: { params: {} } } },
        { format: 5, kit: { id: 'k', version: '0.1.0' }, patterns: {}, extra: true },
      ],
      behaviorSet: [
        { ...tinyBehaviors(), format: 2 },
        { format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'tiny', version: '1.0.0' }, extensions: ['a', 'a'], behaviors: {} },
        { format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'tiny', version: '1.0.0' }, behaviors: { bad: { nope: 1 } } },
      ],
      map: [
        { format: 2, map: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, width: 2, height: 2 },
        { format: 5, map: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, rows: [''] },
        { format: 5, map: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, rows: ['😀'], legend: { '😀': {} } },
        { format: 5, map: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, extraKey: true },
      ],
      scenario: [
        { ...tinyScenario(), format: 2 },
        { ...tinyScenario(), board: {} },
        { ...tinyScenario(), limits: { maxDecisions: 0 } },
        { format: 5, scenario: { id: 's' }, ruleset: { id: 'tiny', version: '1.0.0' }, seats: {} },
      ],
      content: [
        { format: 2, content: { id: 'c', version: '1.0.0' }, ruleset: { id: 'tiny', version: '1.0.0' }, entries: {} },
        { format: 5, content: { id: 'c' }, ruleset: { id: 'tiny', version: '1.0.0' }, entries: {} },
        { format: 5, content: { id: 'c', version: '1.0.0' }, ruleset: { id: 'tiny', version: '1.0.0' }, entries: { 'a#1': { kind: 'token' } } },
        { format: 5, content: { id: 'c', version: '1.0.0' }, ruleset: { id: 'tiny', version: '1.0.0' }, entries: { a: { kind: 'token', checks: [] } } },
      ],
      entityExport: [
        { ...tinyExport, format: 2 },
        { ...tinyExport, entities: [] },
        { ...tinyExport, build: { steps: [{ scenario: tinyScenario() }] } },
        { ...tinyExport, build: { steps: [{ scenario: 1, log: [2] }] } },
        { ...tinyExport, export: { ruleset: { id: 'tiny' } } },
      ],
    };

    for (const type of DOCUMENT_TYPES) {
      const standalone = validators[type];
      const expected = runtime[type];

      expect(standalone(validDocs[type]), `${type} valid doc`).toBe(true);
      expect(expected(validDocs[type]), `${type} runtime valid doc`).toBe(true);
      expect(schemaIssues(type, standalone.errors)).toEqual(schemaIssues(type, expected.errors));

      for (const doc of invalidDocs[type]) {
        const sOk = standalone(doc);
        const rOk = expected(doc);
        expect(sOk, `${type} invalid doc match`).toBe(rOk);
        const sIssues = schemaIssues(type, standalone.errors);
        const rIssues = schemaIssues(type, expected.errors);
        expect(sIssues).toEqual(rIssues);
        if (!sOk) {
          expect(sIssues.length).toBeGreaterThan(0);
          for (const issue of sIssues) expect(issue.code).toBe('schema');
        }
      }
    }
  });

  it('regenerates src/validators.ts when the file is missing or incomplete', () => {
    const repoRoot = fileURLToPath(new URL('..', import.meta.url));
    const dir = mkdtempSync(join(tmpdir(), 'core-validators-regen-'));
    try {
      mkdirSync(join(dir, 'src'));
      mkdirSync(join(dir, 'scripts'));
      copyFileSync(join(repoRoot, 'package.json'), join(dir, 'package.json'));
      copyFileSync(join(repoRoot, 'src/format.ts'), join(dir, 'src/format.ts'));
      copyFileSync(join(repoRoot, 'src/schemas.ts'), join(dir, 'src/schemas.ts'));
      cpSync(join(repoRoot, 'src/schemas'), join(dir, 'src/schemas'), { recursive: true });
      copyFileSync(join(repoRoot, 'scripts/validators.ts'), join(dir, 'scripts/validators.ts'));
      symlinkSync(join(repoRoot, 'node_modules'), join(dir, 'node_modules'));

      const run = () => execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', join(dir, 'scripts/validators.ts')], {
        cwd: dir,
        stdio: 'pipe',
      });

      // Case 1: the generated modules are missing.
      run();
      expect(checkValidatorsFresh(join(dir, 'src'))).toBeNull();

      // Case 2: they exist but lack exports.
      for (const path of Object.keys(generateValidators())) writeFileSync(join(dir, 'src', path), '// empty\n', 'utf8');
      run();
      expect(checkValidatorsFresh(join(dir, 'src'))).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('generates a working validator in one step when a new document type is added', async () => {
    const extraSchemas: Record<string, Record<string, unknown>> = {
      ...schemas,
      content: {
        type: 'object',
        additionalProperties: false,
        required: ['format', 'id'],
        properties: {
          format: { type: 'integer' },
          id: { type: 'string', minLength: 1 },
        },
      },
    };
    const generated = generateValidators(extraSchemas)['validators/content.ts'];
    const dir = mkdtempSync(join(tmpdir(), 'core-validators-extra-'));
    try {
      const modFile = join(dir, 'validators.mjs');
      writeFileSync(modFile, generated, 'utf8');
      const mod = await import(pathToFileURL(modFile).href) as Record<string, (data: unknown) => boolean>;
      expect(typeof mod.content).toBe('function');
      expect(mod.content({ format: 5, id: 'goblin' })).toBe(true);
      expect(mod.content({ format: 5, id: '', unknown: true })).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
