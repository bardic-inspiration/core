// Gate verification of the published `@bardic-inspiration/core` package:
//   1. builds `dist/` and `schemas/` into a temp copy outside the repository;
//   2. runs `npm pack` and verifies tarball contents match `package.json`;
//   3. installs the tarball offline into a separate temp directory;
//   4. imports every entry point in plain `node` (no type stripping, no bundler)
//      to compile and play a shipped scenario and run `simulateInWorkers`;
//   5. bundles the installed main entry and `./kit` for the browser and asserts
//      neither `new Function` nor `eval` nor Node built-ins appear (INV-5);
//   6. typechecks a consumer TypeScript file against the installed declarations.
// Writes nothing inside the repository.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import { buildPackage } from './build.ts';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const TSC_BIN = join(REPO_ROOT, 'node_modules', '.bin', 'tsc');
const DOCUMENT_TYPES = ['ruleset', 'extension', 'kit', 'behaviorSet', 'map', 'scenario'] as const;
const EXCLUDED_STAGE_ENTRIES = new Set(['node_modules', '.git', 'dist', 'schemas']);
const FORBIDDEN_TARBALL_PREFIXES = ['src/', 'tests/', 'scripts/', 'rulesets/', 'data/', 'kit/', 'spec/', 'archive/'];

export interface PackageCheckReport {
  tarballFiles: string[];
  scenarioPlayed: string;
  logHash: string;
  workerMatches: number;
  typecheckPassed: boolean;
}

interface PackEntry {
  filename: string;
  files: Array<{ path: string }>;
}

function collectRuntimeDeps(rootDeps: Record<string, string>, nodeModulesDir: string): string[] {
  const seen = new Set<string>();
  const queue = Object.keys(rootDeps);
  while (queue.length > 0) {
    const dep = queue.shift()!;
    if (seen.has(dep)) continue;
    seen.add(dep);
    const depPkgPath = join(nodeModulesDir, ...dep.split('/'), 'package.json');
    if (!existsSync(depPkgPath)) {
      throw new Error(`declared runtime dependency "${dep}" is not installed in node_modules`);
    }
    const depPkg = JSON.parse(readFileSync(depPkgPath, 'utf8')) as { dependencies?: Record<string, string> };
    for (const transitive of Object.keys(depPkg.dependencies ?? {})) {
      if (!seen.has(transitive)) queue.push(transitive);
    }
  }
  return [...seen].sort();
}

function packTarball(cwd: string, packDir: string): PackEntry {
  const stdout = execFileSync('npm', ['pack', '--json', '--pack-destination', packDir], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  // npm <= 11 returns an array `[PackEntry]`; npm >= 12 returns `{ [name]: PackEntry }`.
  const parsed = JSON.parse(stdout) as PackEntry[] | Record<string, PackEntry>;
  const entries = Array.isArray(parsed) ? parsed : Object.values(parsed);
  if (entries.length !== 1 || !entries[0]?.filename || !Array.isArray(entries[0].files)) {
    throw new Error(`unexpected npm pack --json output from ${cwd}`);
  }
  return entries[0];
}

function assertBrowserBundleClean(code: string, label: string): void {
  if (code.length < 200) throw new Error(`${label} bundle is unexpectedly small (${code.length} bytes)`);
  if (/\bnew\s+Function\b/.test(code)) throw new Error(`${label} bundle contains new Function`);
  if (/(?<![.\w$])Function\s*\(/.test(code)) throw new Error(`${label} bundle contains Function(...)`);
  if (/\b(?:globalThis|window|self)\s*\.\s*eval\b/.test(code)) throw new Error(`${label} bundle contains global eval`);
  if (/\brequire\s*\(/.test(code)) throw new Error(`${label} bundle contains require(...)`);
  if (/['"]node:/.test(code)) throw new Error(`${label} bundle references a node: built-in`);
  for (const match of code.matchAll(/\beval\b/g)) {
    const i = match.index!;
    const before = code.slice(Math.max(0, i - 30), i);
    const after = code.slice(i + 4, i + 60);
    const isMethodCall = /\.\s*$/.test(before);
    const isMethodDecl = /^\s*\([^)]*\)\s*\{/.test(after);
    if (!isMethodCall && !isMethodDecl) {
      throw new Error(`${label} bundle contains unexpected eval: ${before}eval${after}`);
    }
  }
}

function validateTarballContents(files: string[]): void {
  const fileSet = new Set(files);
  const required = [
    'package.json',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
    'dist/index.js',
    'dist/index.d.ts',
    'dist/kit.js',
    'dist/kit.d.ts',
    'dist/node.js',
    'dist/node.d.ts',
    'dist/worker.js',
    'dist/worker.d.ts',
    ...DOCUMENT_TYPES.map((t) => `schemas/${t}.json`),
  ];
  for (const req of required) {
    if (!fileSet.has(req)) throw new Error(`tarball is missing required file "${req}"`);
  }
  if (!files.some((f) => f.startsWith('docs/'))) {
    throw new Error('tarball is missing docs/');
  }
  for (const prefix of FORBIDDEN_TARBALL_PREFIXES) {
    const bad = files.find((f) => f.startsWith(prefix));
    if (bad) throw new Error(`tarball must not contain "${bad}"`);
  }
  const tsSource = files.find((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));
  if (tsSource) throw new Error(`tarball must not contain TypeScript source "${tsSource}"`);

  const distJs = files.filter((f) => f.startsWith('dist/') && f.endsWith('.js'));
  for (const js of distJs) {
    const dts = js.replace(/\.js$/, '.d.ts');
    if (!fileSet.has(dts)) throw new Error(`tarball is missing declaration "${dts}" for "${js}"`);
  }
}

function expectedRecordedHash(ruleset: string, scenario: string, seed: number): string | null {
  const matchesFile = join(REPO_ROOT, 'data', 'matches.jsonl');
  if (!existsSync(matchesFile)) return null;
  for (const line of readFileSync(matchesFile, 'utf8').split('\n')) {
    if (!line) continue;
    const rec = JSON.parse(line) as { ruleset: string; scenario: string; seed: number; logHash: string };
    if (rec.ruleset === ruleset && rec.scenario === scenario && rec.seed === seed) return rec.logHash;
  }
  return null;
}

/**
 * Builds, packs, installs, and verifies `@bardic-inspiration/core` in a
 * temporary directory outside the repository. Writes nothing inside the repo.
 */
export async function verifyPackage(): Promise<PackageCheckReport> {
  const workDir = mkdtempSync(join(tmpdir(), 'core-pkg-check-'));
  const stageDir = join(workDir, 'stage');
  const packDir = join(workDir, 'pack');
  const installDir = join(workDir, 'install');
  const cacheDir = join(workDir, 'npm-cache');

  try {
    mkdirSync(stageDir, { recursive: true });
    mkdirSync(packDir, { recursive: true });
    mkdirSync(installDir, { recursive: true });
    mkdirSync(cacheDir, { recursive: true });

    // Copy the working tree (excluding node_modules, .git, dist, schemas) so
    // `npm pack` genuinely validates `package.json`'s `files` allowlist without
    // touching the repository.
    for (const entry of readdirSync(REPO_ROOT)) {
      if (EXCLUDED_STAGE_ENTRIES.has(entry)) continue;
      cpSync(join(REPO_ROOT, entry), join(stageDir, entry), { recursive: true });
    }

    buildPackage(stageDir);

    const packed = packTarball(stageDir, packDir);
    const tarballFiles = packed.files.map((f) => f.path).sort();
    validateTarballContents(tarballFiles);

    const tarballPath = join(packDir, packed.filename);
    const pkgJson = JSON.parse(readFileSync(join(stageDir, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };

    // Pack only declared runtime dependencies from repo node_modules into
    // overrides so `npm install --offline` needs zero network and still fails
    // if `dist/` imports any undeclared dependency or devDependency.
    const nodeModulesDir = join(REPO_ROOT, 'node_modules');
    const runtimeDeps = collectRuntimeDeps(pkgJson.dependencies ?? {}, nodeModulesDir);
    const overrides: Record<string, string> = {};
    for (const dep of runtimeDeps) {
      const depPack = packTarball(join(nodeModulesDir, ...dep.split('/')), packDir);
      overrides[dep] = `file:${join(packDir, depPack.filename)}`;
    }

    writeFileSync(
      join(installDir, 'package.json'),
      JSON.stringify({ name: 'core-consumer-check', private: true, type: 'module', overrides }, null, 2),
      'utf8',
    );

    execFileSync(
      'npm',
      ['install', '--offline', '--no-audit', '--no-fund', '--ignore-scripts', '--cache', cacheDir, tarballPath],
      { cwd: installDir, stdio: 'pipe' },
    );

    // Run plain `node` (no --experimental-strip-types, no bundler) against all
    // exported entry points.
    const rulesetPath = join(REPO_ROOT, 'rulesets', 'dnd-5e-2024-slice');
    const setupFile = join(installDir, 'worker-setup.mjs');
    writeFileSync(
      setupFile,
      [
        "import { loadProject } from '@bardic-inspiration/core/node';",
        'export default function setup() {',
        `  const project = loadProject(${JSON.stringify(rulesetPath)});`,
        '  return {',
        '    registry: project.registry,',
        '    behaviors: project.behaviors,',
        "    scenarios: [project.scenarios['worg-vs-scout']],",
        '    drivers: { default: {} },',
        '  };',
        '}',
        '',
      ].join('\n'),
      'utf8',
    );

    const verifyScript = join(installDir, 'verify.mjs');
    writeFileSync(
      verifyScript,
      [
        "import assert from 'node:assert/strict';",
        "import { bindSeats, compile, compileBehaviors, fold, loadScenario, playMatch } from '@bardic-inspiration/core';",
        "import { standardKit } from '@bardic-inspiration/core/kit';",
        "import { readProject, simulateInWorkers } from '@bardic-inspiration/core/node';",
        "import rulesetSchema from '@bardic-inspiration/core/schemas/ruleset.json' with { type: 'json' };",
        "import extensionSchema from '@bardic-inspiration/core/schemas/extension.json' with { type: 'json' };",
        "import kitSchema from '@bardic-inspiration/core/schemas/kit.json' with { type: 'json' };",
        "import behaviorSetSchema from '@bardic-inspiration/core/schemas/behaviorSet.json' with { type: 'json' };",
        "import mapSchema from '@bardic-inspiration/core/schemas/map.json' with { type: 'json' };",
        "import scenarioSchema from '@bardic-inspiration/core/schemas/scenario.json' with { type: 'json' };",
        '',
        'for (const [name, schema] of Object.entries({ rulesetSchema, extensionSchema, kitSchema, behaviorSetSchema, mapSchema, scenarioSchema })) {',
        "  assert.equal(schema.type, 'object', `${name} must be an object schema`);",
        "  assert.equal(typeof schema.$schema, 'string', `${name} must declare $schema`);",
        '}',
        '',
        "for (const blocked of ['@bardic-inspiration/core/dist/index.js', '@bardic-inspiration/core/package.json']) {",
        '  let code;',
        '  try { await import(blocked); } catch (err) { code = err?.code; }',
        "  assert.equal(code, 'ERR_PACKAGE_PATH_NOT_EXPORTED', `expected ${blocked} to be blocked by exports`);",
        '}',
        '',
        `const docs = readProject(${JSON.stringify(rulesetPath)});`,
        'const registry = compile({ kit: standardKit, base: docs.ruleset });',
        'const behaviors = compileBehaviors(registry, [docs.behaviors.default]);',
        "const maps = Object.fromEntries(Object.values(docs.maps).map((doc) => [doc.map.id, doc]));",
        "const scenario = loadScenario(registry, docs.scenarios['worg-vs-scout'], { maps });",
        'const { record, log, match } = playMatch(registry, scenario, 1, bindSeats(scenario, behaviors));',
        'assert.deepEqual(fold(log), match.state);',
        '',
        'const workerResults = [];',
        `for await (const res of simulateInWorkers({ setup: ${JSON.stringify(setupFile)}, seeds: [1], workers: 1 })) {`,
        '  workerResults.push(res);',
        '}',
        'assert.equal(workerResults.length, 1);',
        'assert.equal(workerResults[0].failures.length, 0);',
        'assert.equal(workerResults[0].record.logHash, record.logHash);',
        '',
        'console.log(JSON.stringify({ logHash: record.logHash, workerMatches: workerResults.length }));',
        '',
      ].join('\n'),
      'utf8',
    );

    const runOut = execFileSync(process.execPath, [verifyScript], {
      cwd: installDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    const runResult = JSON.parse(runOut) as { logHash: string; workerMatches: number };

    const expectedHash = expectedRecordedHash('dnd-5e-2024-slice', 'worg-vs-scout', 1);
    if (expectedHash && runResult.logHash !== expectedHash) {
      throw new Error(`installed package logHash (${runResult.logHash}) differs from recorded (${expectedHash})`);
    }

    // Confirm installed main entry and ./kit bundle cleanly for the browser
    // with neither new Function nor eval nor Node built-ins (INV-5).
    for (const specifier of ['@bardic-inspiration/core', '@bardic-inspiration/core/kit']) {
      const bundleResult = await esbuild({
        stdin: {
          contents: `export * from ${JSON.stringify(specifier)};`,
          resolveDir: installDir,
          loader: 'js',
        },
        bundle: true,
        format: 'esm',
        platform: 'browser',
        target: 'es2022',
        write: false,
        logLevel: 'silent',
      });
      assertBrowserBundleClean(bundleResult.outputFiles[0].text, specifier);
    }

    // Verify a downstream TypeScript consumer using NodeNext resolution
    // typechecks cleanly against the installed `.d.ts` files.
    writeFileSync(
      join(installDir, 'consumer.ts'),
      [
        "import { compile, Match, type Registry, type SimResult } from '@bardic-inspiration/core';",
        "import { standardKit } from '@bardic-inspiration/core/kit';",
        "import { loadProject, simulateInWorkers, type Project } from '@bardic-inspiration/core/node';",
        '',
        'export const checkTypes = (dir: string): { project: Project; registry: Registry } => {',
        '  const project = loadProject(dir, { kit: standardKit });',
        '  const registry = compile({ kit: standardKit, base: {} });',
        '  void Match;',
        '  void simulateInWorkers;',
        '  const sample: SimResult | null = null;',
        '  void sample;',
        '  return { project, registry };',
        '};',
        '',
      ].join('\n'),
      'utf8',
    );
    writeFileSync(
      join(installDir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ['consumer.ts'],
      }, null, 2),
      'utf8',
    );
    execFileSync(TSC_BIN, ['-p', join(installDir, 'tsconfig.json')], {
      cwd: installDir,
      stdio: 'pipe',
    });

    return {
      tarballFiles,
      scenarioPlayed: 'dnd-5e-2024-slice/worg-vs-scout',
      logHash: runResult.logHash,
      workerMatches: runResult.workerMatches,
      typecheckPassed: true,
    };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
