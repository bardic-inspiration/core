// Gate verification of the published `@bardic-inspiration/core` package:
//   1. stages packaged files and forbidden-directory sentinels outside the repo,
//      then builds `dist/` and `schemas/` into that staging directory;
//   2. runs `npm pack --ignore-scripts` and verifies tarball contents match `package.json`,
//      and that each page of licensed text has the notice its license asks for;
//   3. installs the tarball offline into a separate temp directory;
//   4. imports every entry point in plain `node` (no type stripping, no bundler)
//      to compile and play a shipped scenario, drive it with the `consume` example
//      (`scripts/consume.ts`), and run `simulateInWorkers`;
//   5. bundles the installed main entry and `./kit` for the browser and asserts
//      neither `new Function` nor `eval` nor Node built-ins appear (INV-5);
//   6. typechecks a consumer TypeScript file against the installed declarations.
// Writes nothing inside the repository.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild, transform } from 'esbuild';
import { buildPackage } from './build.ts';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const TSC_BIN = join(REPO_ROOT, 'node_modules', '.bin', 'tsc');
const DOCUMENT_TYPES = ['ruleset', 'module', 'extension', 'kit', 'behaviorSet', 'map', 'scenario', 'content', 'entityExport'] as const;
const PACKAGED_ENTRIES = ['package.json', 'README.md', 'CHANGELOG.md', 'LICENSE', 'NOTICE.md', 'docs'] as const;
// Representative tracked files from every excluded top-level area, so `npm pack`
// genuinely tests `package.json`'s `files` allowlist without copying untracked
// or gitignored files (such as `.env` or `data/logs/`).
const EXCLUDED_SENTINELS = [
  'src/index.ts',
  'tests/core.test.ts',
  'scripts/check.ts',
  'rulesets/checkers/ruleset.yaml',
  'data/matches/checkers.jsonl',
  'kit/patterns.yaml',
  'SPEC.md',
  'spec/decisions.md',
  'archive/brief.md',
] as const;
const FORBIDDEN_TARBALL_PREFIXES = ['src/', 'tests/', 'scripts/', 'rulesets/', 'data/', 'kit/', 'spec/', 'archive/'];

export interface PackageCheckReport {
  tarballFiles: string[];
  scenarioPlayed: string;
  logHash: string;
  workerMatches: number;
  typecheckPassed: boolean;
}

export interface ResolvedRuntimeDep {
  /** Override key in `package.json` (`dep` for top-level, `parent>dep` for nested distinct copies). */
  overrideKey: string;
  name: string;
  dir: string;
}

interface PackEntry {
  filename: string;
  files: Array<{ path: string }>;
}

interface PackageManifest {
  name?: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

/**
 * Resolves a package's directory by walking `node_modules` upward from `fromDir`
 * (the exact Node resolution order, without tripping closed `exports` maps).
 */
function resolvePackageDir(dep: string, fromDir: string): string | null {
  let current = resolve(fromDir);
  const parts = dep.split('/');
  while (true) {
    const candidate = join(current, 'node_modules', ...parts);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

/**
 * Walks runtime dependencies (`dependencies`, installed `optionalDependencies`,
 * and `peerDependencies`) starting from `rootPkgPath`, resolving nested
 * `node_modules` relative to each parent package.
 */
export function collectRuntimeDeps(rootPkgPath: string): ResolvedRuntimeDep[] {
  const rootDir = dirname(resolve(rootPkgPath));
  const visitedDirs = new Set<string>();
  const primaryDirByName = new Map<string, string>();
  const resolved: ResolvedRuntimeDep[] = [];

  const visit = (pkgPath: string, parentName: string | null) => {
    const pkgDir = dirname(resolve(pkgPath));
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as PackageManifest;
    const myName = pkg.name ?? parentName;

    const edges: Array<{ dep: string; optional: boolean }> = [];
    for (const dep of Object.keys(pkg.dependencies ?? {})) {
      edges.push({ dep, optional: false });
    }
    for (const dep of Object.keys(pkg.optionalDependencies ?? {})) {
      edges.push({ dep, optional: true });
    }
    for (const dep of Object.keys(pkg.peerDependencies ?? {})) {
      const isOptional = pkg.peerDependenciesMeta?.[dep]?.optional === true;
      edges.push({ dep, optional: isOptional });
    }

    for (const { dep, optional } of edges) {
      const depDir = resolvePackageDir(dep, pkgDir);
      if (!depDir) {
        if (optional) continue;
        throw new Error(`declared runtime dependency "${dep}" (from ${pkgPath}) is not installed in node_modules`);
      }
      if (visitedDirs.has(depDir)) continue;
      visitedDirs.add(depDir);

      const existingDir = primaryDirByName.get(dep);
      let overrideKey = dep;
      if (!existingDir) {
        primaryDirByName.set(dep, depDir);
      } else if (existingDir !== depDir && myName) {
        overrideKey = `${myName}>${dep}`;
      }
      resolved.push({ overrideKey, name: dep, dir: depDir });
      visit(join(depDir, 'package.json'), dep);
    }
  };

  visit(join(rootDir, 'package.json'), null);
  return resolved.sort((a, b) => (a.overrideKey < b.overrideKey ? -1 : a.overrideKey > b.overrideKey ? 1 : 0));
}

function packTarball(cwd: string, packDir: string): PackEntry {
  const stdout = execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', packDir], {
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

export function assertBrowserBundleClean(code: string, label: string): void {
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

export function validateTarballContents(files: string[]): void {
  const fileSet = new Set(files);
  const required = [
    'package.json',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
    'NOTICE.md',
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

/** The statement the SRD 5.2.1 asks for, word for word (page 1 of its PDF). */
export const SRD_ATTRIBUTION =
  'This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, ' +
  'available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 ' +
  'International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.';

/** Text without its comment marks, quote marks and line breaks, so that a notice reads the same wherever it is wrapped. */
export const unwrapped = (text: string): string => text.replace(/^\s*[#>] ?/gm, '').replace(/\s+/g, ' ').trim();

/** The ORC notice of `NOTICE.md`, from its first words to its last. */
export function orcNotice(notices: string): string {
  const from = notices.indexOf('**ORC Notice:**');
  if (from < 0) throw new Error('NOTICE.md has no ORC Notice');
  const notice = unwrapped(notices.slice(from));
  for (const part of ['ORC License located at', 'All warranties are disclaimed', '**Attribution:**', '**Reserved Material:**']) {
    if (!notice.includes(part)) throw new Error(`the ORC Notice in NOTICE.md lacks "${part}"`);
  }
  return notice;
}

/** Holds a package's licensed text to its notices. `read` gives a packaged file's text. */
export function validateNotices(files: string[], read: (file: string) => string): void {
  const orc = orcNotice(read('NOTICE.md'));
  const needs = [
    { notice: 'attribution of the SRD', text: SRD_ATTRIBUTION, in: ['NOTICE.md', 'README.md', 'docs/rulesets/dnd-5e-2024.md'] },
    { notice: 'ORC Notice', text: orc, in: files.filter((f) => /^docs\/rulesets\/pathfinder-/.test(f)) },
  ];
  for (const need of needs) {
    for (const file of need.in) {
      if (files.includes(file) && !unwrapped(read(file)).includes(need.text)) throw new Error(`"${file}" lacks the ${need.notice}`);
    }
  }
}

export function expectedRecordedHash(
  ruleset: string,
  scenario: string,
  seed: string | number,
  matchesDir: string = join(REPO_ROOT, 'data', 'matches'),
): string {
  const matchesFile = join(matchesDir, `${ruleset}.jsonl`);
  if (!existsSync(matchesFile)) {
    throw new Error(`recorded matches file is missing: ${matchesFile}`);
  }
  const seedKey = String(seed);
  for (const line of readFileSync(matchesFile, 'utf8').split('\n')) {
    if (!line) continue;
    const rec = JSON.parse(line) as { ruleset: string; scenario: string; seed: string | number; logHash: string };
    if (rec.ruleset === ruleset && rec.scenario === scenario && String(rec.seed) === seedKey) return rec.logHash;
  }
  throw new Error(`no recorded match found for ${ruleset}/${scenario} seed ${seedKey} in ${matchesFile}`);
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

    // Copy only the packaged files plus representative sentinels from excluded
    // areas so `npm pack` genuinely verifies `package.json`'s `files` allowlist
    // without touching untracked or gitignored files (`.env`, `data/logs/`).
    for (const entry of PACKAGED_ENTRIES) {
      cpSync(join(REPO_ROOT, entry), join(stageDir, entry), { recursive: true });
    }
    for (const sentinel of EXCLUDED_SENTINELS) {
      const srcPath = join(REPO_ROOT, sentinel);
      if (!existsSync(srcPath)) continue;
      const dstPath = join(stageDir, sentinel);
      mkdirSync(dirname(dstPath), { recursive: true });
      cpSync(srcPath, dstPath);
    }

    buildPackage(stageDir);

    const packed = packTarball(stageDir, packDir);
    const tarballFiles = packed.files.map((f) => f.path).sort();
    validateTarballContents(tarballFiles);
    validateNotices(tarballFiles, (file) => readFileSync(join(stageDir, file), 'utf8'));

    const tarballPath = join(packDir, packed.filename);

    // Pack only declared runtime dependencies from installed node_modules into
    // overrides so `npm install --offline` needs zero network and still fails
    // if `dist/` imports any undeclared dependency or devDependency.
    const runtimeDeps = collectRuntimeDeps(join(REPO_ROOT, 'package.json'));
    const overrides: Record<string, string> = {};
    for (const dep of runtimeDeps) {
      const depPack = packTarball(dep.dir, packDir);
      overrides[dep.overrideKey] = `file:${join(packDir, depPack.filename)}`;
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
    const rulesetPath = join(REPO_ROOT, 'rulesets', 'dnd-5e-2024');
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

    // The consumer example, transpiled alone: it imports only types from the sources, so it runs in plain `node`.
    const consumer = await transform(readFileSync(join(REPO_ROOT, 'scripts', 'consume.ts'), 'utf8'), { loader: 'ts', format: 'esm' });
    writeFileSync(join(installDir, 'consume.mjs'), consumer.code, 'utf8');

    const verifyScript = join(installDir, 'verify.mjs');
    writeFileSync(
      verifyScript,
      [
        "import assert from 'node:assert/strict';",
        "import { Match, bindSeats, compile, compileBehaviors, fold, hashLog, loadContent, loadScenario, playMatch, replay } from '@bardic-inspiration/core';",
        "import { consume } from './consume.mjs';",
        "import { standardKit } from '@bardic-inspiration/core/kit';",
        "import { loadProject, readProject, simulateInWorkers } from '@bardic-inspiration/core/node';",
        "import rulesetSchema from '@bardic-inspiration/core/schemas/ruleset.json' with { type: 'json' };",
        "import moduleSchema from '@bardic-inspiration/core/schemas/module.json' with { type: 'json' };",
        "import extensionSchema from '@bardic-inspiration/core/schemas/extension.json' with { type: 'json' };",
        "import kitSchema from '@bardic-inspiration/core/schemas/kit.json' with { type: 'json' };",
        "import behaviorSetSchema from '@bardic-inspiration/core/schemas/behaviorSet.json' with { type: 'json' };",
        "import mapSchema from '@bardic-inspiration/core/schemas/map.json' with { type: 'json' };",
        "import scenarioSchema from '@bardic-inspiration/core/schemas/scenario.json' with { type: 'json' };",
        '',
        'for (const [name, schema] of Object.entries({ rulesetSchema, moduleSchema, extensionSchema, kitSchema, behaviorSetSchema, mapSchema, scenarioSchema })) {',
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
        'const registry = compile({ kit: standardKit, base: docs.ruleset, modules: Object.values(docs.modules) });',
        "const others = Object.keys(docs.behaviors).filter((id) => id !== 'default' && !docs.behaviors[id].extensions).sort();",
        "const behaviors = compileBehaviors(registry, ['default', ...others].map((id) => docs.behaviors[id]));",
        "const maps = Object.fromEntries(Object.values(docs.maps).map((doc) => [doc.map.id, doc]));",
        "const content = loadContent(registry, Object.values(docs.content));",
        "const scenario = loadScenario(registry, docs.scenarios['worg-vs-scout'], { maps, content });",
        'const { record, log, match } = playMatch(registry, scenario, 1, bindSeats(scenario, behaviors));',
        'assert.deepEqual(fold(log), match.state);',
        '',
        '// The consumer example, through the installed package alone: save midway, restore, play on, replay.',
        `const consumed = consume({ loadProject, Match, bindSeats, replay, fold, hashLog }, ${JSON.stringify(rulesetPath)}, 'worg-vs-scout', 1);`,
        'assert.equal(consumed.restored, true);',
        'assert.equal(consumed.replayed, true);',
        'assert.equal(consumed.logHash, record.logHash);',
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

    const expectedHash = expectedRecordedHash('dnd-5e-2024', 'worg-vs-scout', 1);
    if (runResult.logHash !== expectedHash) {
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
      scenarioPlayed: 'dnd-5e-2024/worg-vs-scout',
      logHash: runResult.logHash,
      workerMatches: runResult.workerMatches,
      typecheckPassed: true,
    };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const report = await verifyPackage();
  console.log(`Package verified: ${report.tarballFiles.length} files, ${report.scenarioPlayed} ${report.logHash}.`);
}
