// Published npm package (`@bardic-inspiration/core`): package.json layout,
// build output (`dist/` + `schemas/`), package-check invariants (tarball
// validation, CSP bundle scan, runtime dependency resolution, recorded hash
// lookup), dev Node version guard, and release workflow version checks.
// End-to-end tarball pack/install/play/typecheck runs once in `scripts/check.ts`.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { schemas, type DocumentType } from '../src/schemas.ts';
import { buildPackage } from '../scripts/build.ts';
import { checkDevNodeVersion } from '../scripts/check.ts';
import {
  assertBrowserBundleClean,
  collectRuntimeDeps,
  expectedRecordedHash,
  orcNotice,
  SRD_ATTRIBUTION,
  unwrapped,
  validateNotices,
  validateTarballContents,
} from '../scripts/package-check.ts';
import { verifyReleaseVersion } from '../scripts/release-check.ts';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DOCUMENT_TYPES: DocumentType[] = ['ruleset', 'module', 'extension', 'kit', 'behaviorSet', 'map', 'scenario', 'content', 'entityExport'];

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out.sort();
}

describe('package.json metadata and layout', () => {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    name: string;
    private?: boolean;
    engines: Record<string, string>;
    publishConfig?: Record<string, unknown>;
    repository?: { type?: string; url?: string };
    exports?: Record<string, unknown>;
    files?: string[];
    scripts: Record<string, string>;
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };

  it('configures @bardic-inspiration/core as a public Node >=22 package', () => {
    expect(pkg.name).toBe('@bardic-inspiration/core');
    expect(pkg.private).not.toBe(true);
    expect(pkg.engines.node).toBe('>=22');
    expect(pkg.publishConfig?.access).toBe('public');
    expect(pkg.repository?.url).toMatch(/github\.com\/bardic-inspiration\/core(\.git)?$/);
    expect(pkg.scripts.build).toBeDefined();
  });

  it('declares closed exports for ., ./kit, ./node, and ./schemas/*.json', () => {
    expect(pkg.exports).toEqual({
      '.': { types: './dist/index.d.ts', import: './dist/index.js' },
      './kit': { types: './dist/kit.d.ts', import: './dist/kit.js' },
      './node': { types: './dist/node.d.ts', import: './dist/node.js' },
      './schemas/*.json': './schemas/*.json',
    });
  });

  it('ships only dist, schemas, docs, README.md, CHANGELOG.md, LICENSE, and NOTICE.md', () => {
    expect(pkg.files).toEqual(['dist', 'schemas', 'docs', 'README.md', 'CHANGELOG.md', 'LICENSE', 'NOTICE.md']);
  });

  it('keeps ajv in devDependencies and only runtime dependencies in dependencies', () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@marcbachmann/cel-js', 'immer', 'yaml']);
    expect(pkg.devDependencies.ajv).toBeDefined();
  });
});

describe('package build (dist/ and schemas/)', () => {
  it('emits unbundled ES2022 .js + .d.ts modules with .js relative imports and JSON Schemas', () => {
    const outRoot = mkdtempSync(join(tmpdir(), 'core-build-test-'));
    try {
      buildPackage(outRoot);

      const distDir = join(outRoot, 'dist');
      const schemasDir = join(outRoot, 'schemas');
      expect(existsSync(distDir)).toBe(true);
      expect(existsSync(schemasDir)).toBe(true);

      const distFiles = walkFiles(distDir).map((f) => relative(distDir, f));
      const jsFiles = distFiles.filter((f) => f.endsWith('.js'));
      const dtsFiles = distFiles.filter((f) => f.endsWith('.d.ts'));

      expect(jsFiles).toContain('index.js');
      expect(jsFiles).toContain('kit.js');
      expect(jsFiles).toContain('node.js');
      expect(jsFiles).toContain('worker.js');
      // Repo-local loader is not part of the published package.
      expect(jsFiles).not.toContain('load.js');
      // Every .js has a sibling .d.ts, and nothing else is emitted.
      expect(dtsFiles).toEqual(jsFiles.map((f) => f.replace(/\.js$/, '.d.ts')));
      expect(distFiles.length).toBe(jsFiles.length + dtsFiles.length);

      // Every relative import/export in both .js and .d.ts ends in .js, never .ts.
      const tsRelativeImport = /(?:from|import)\s*\(?['"]\.\.?\/[^'"]+\.ts['"]/;
      for (const file of distFiles) {
        const content = readFileSync(join(distDir, file), 'utf8');
        expect(content, `relative .ts import found in dist/${file}`).not.toMatch(tsRelativeImport);
      }

      // Every document type has a valid JSON Schema file matching src/schemas.ts.
      const schemaFiles = walkFiles(schemasDir).map((f) => relative(schemasDir, f));
      expect(schemaFiles).toEqual(DOCUMENT_TYPES.map((t) => `${t}.json`).sort());
      const ajv = new Ajv({ allErrors: true, allowUnionTypes: true, strict: false });
      for (const type of DOCUMENT_TYPES) {
        const parsed = JSON.parse(readFileSync(join(schemasDir, `${type}.json`), 'utf8')) as Record<string, unknown>;
        expect(parsed.$schema).toBe('http://json-schema.org/draft-07/schema#');
        const { $schema: _s, ...body } = parsed;
        expect(body).toEqual(schemas[type]);
        expect(ajv.validateSchema(parsed), `${type}.json valid meta-schema`).toBe(true);
      }
    } finally {
      rmSync(outRoot, { recursive: true, force: true });
    }
  });
});

describe('package-check guards', () => {
  const validTarball = [
    'package.json',
    'README.md',
    'CHANGELOG.md',
    'LICENSE',
    'NOTICE.md',
    'docs/api.md',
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

  it('validates tarball contents and refuses missing, forbidden, or undeclared files', () => {
    expect(() => validateTarballContents(validTarball)).not.toThrow();
    expect(() => validateTarballContents(validTarball.filter((f) => f !== 'schemas/ruleset.json'))).toThrow(/missing required file/);
    expect(() => validateTarballContents(validTarball.filter((f) => f !== 'docs/api.md'))).toThrow(/missing docs/);
    expect(() => validateTarballContents([...validTarball, 'src/index.ts'])).toThrow(/must not contain/);
    expect(() => validateTarballContents([...validTarball, 'rulesets/checkers/ruleset.yaml'])).toThrow(/must not contain/);
    expect(() => validateTarballContents([...validTarball, 'data/matches/checkers.jsonl'])).toThrow(/must not contain/);
    expect(() => validateTarballContents([...validTarball, 'dist/extra.js'])).toThrow(/missing declaration/);
    expect(() => validateTarballContents([...validTarball, 'dist/extra.ts'])).toThrow(/TypeScript source/);
  });

  it('refuses a package whose licensed text lacks its notice', () => {
    const read = (file: string) => readFileSync(join(REPO_ROOT, file), 'utf8');
    const files = [...validTarball, 'docs/rulesets/dnd-5e-2024.md', 'docs/rulesets/pathfinder-2e-slice.md'];
    const without = (file: string, words: string) => (f: string) => (f === file ? read(f).replace(words, '') : read(f));
    expect(() => validateTarballContents(validTarball.filter((f) => f !== 'NOTICE.md'))).toThrow(/NOTICE\.md/);
    expect(() => validateNotices(files, read)).not.toThrow();
    for (const file of ['README.md', 'NOTICE.md', 'docs/rulesets/dnd-5e-2024.md']) {
      expect(() => validateNotices(files, without(file, 'https://www.dndbeyond.com/srd')), file).toThrow(/attribution of the SRD/);
    }
    expect(() => validateNotices(files, without('docs/rulesets/pathfinder-2e-slice.md', 'Logan Bonner'))).toThrow(/ORC Notice/);
    expect(() => validateNotices(files, without('NOTICE.md', '**Attribution:**'))).toThrow(/Attribution/);
  });

  it('has the same notices in the rulesets, which are not in the package', () => {
    const read = (file: string) => unwrapped(readFileSync(join(REPO_ROOT, 'rulesets', file), 'utf8'));
    for (const file of ['ruleset.yaml', 'ledger.yaml', 'content/heroes.yaml']) {
      expect(read(`dnd-5e-2024/${file}`), file).toContain(SRD_ATTRIBUTION);
    }
    expect(read('pathfinder-2e-slice/ORC-NOTICE.md')).toContain(orcNotice(readFileSync(join(REPO_ROOT, 'NOTICE.md'), 'utf8')));
  });

  it('checks browser bundles for new Function, eval, require, and node: built-ins (INV-5)', () => {
    const pad = '/* padding */'.repeat(30);
    expect(() => assertBrowserBundleClean(`${pad}\nclass Env { eval(x) { return x; } }\nenv.eval(1);\n`, 'clean')).not.toThrow();
    expect(() => assertBrowserBundleClean(`${pad}\nnew Function('return 1');`, 'bad')).toThrow(/new Function/);
    expect(() => assertBrowserBundleClean(`${pad}\nFunction('return 1');`, 'bad')).toThrow(/Function/);
    expect(() => assertBrowserBundleClean(`${pad}\nglobalThis.eval('1');`, 'bad')).toThrow(/global eval/);
    expect(() => assertBrowserBundleClean(`${pad}\nconst x = eval('1');`, 'bad')).toThrow(/unexpected eval/);
    expect(() => assertBrowserBundleClean(`${pad}\nrequire('fs');`, 'bad')).toThrow(/require/);
    expect(() => assertBrowserBundleClean(`${pad}\nimport 'node:fs';`, 'bad')).toThrow(/node:/);
  });

  it('resolves flat, nested, optional, and peer runtime dependencies from node_modules', () => {
    const repoDeps = collectRuntimeDeps(join(REPO_ROOT, 'package.json'));
    expect(repoDeps.map((d) => d.name)).toEqual(['@marcbachmann/cel-js', 'immer', 'yaml']);

    const dir = mkdtempSync(join(tmpdir(), 'core-deps-test-'));
    try {
      const writePkg = (pkgDir: string, manifest: Record<string, unknown>) => {
        mkdirSync(pkgDir, { recursive: true });
        writeFileSync(join(pkgDir, 'package.json'), JSON.stringify(manifest), 'utf8');
      };

      writePkg(dir, {
        name: 'app',
        dependencies: { alpha: '1.0.0' },
        optionalDependencies: { 'opt-present': '1.0.0', 'opt-absent': '1.0.0' },
      });
      writePkg(join(dir, 'node_modules', 'alpha'), {
        name: 'alpha',
        dependencies: { shared: '2.0.0' },
        peerDependencies: { 'peer-req': '1.0.0', 'peer-opt': '1.0.0' },
        peerDependenciesMeta: { 'peer-opt': { optional: true } },
      });
      // Nested copy of `shared` inside `alpha/node_modules/shared` plus a top-level copy.
      writePkg(join(dir, 'node_modules', 'shared'), { name: 'shared', version: '1.0.0' });
      writePkg(join(dir, 'node_modules', 'alpha', 'node_modules', 'shared'), { name: 'shared', version: '2.0.0' });
      writePkg(join(dir, 'node_modules', 'opt-present'), { name: 'opt-present', dependencies: { shared: '1.0.0' } });
      writePkg(join(dir, 'node_modules', 'peer-req'), { name: 'peer-req' });

      const resolved = collectRuntimeDeps(join(dir, 'package.json'));
      const byKey = Object.fromEntries(resolved.map((d) => [d.overrideKey, relative(dir, d.dir)]));
      expect(byKey).toEqual({
        alpha: 'node_modules/alpha',
        'opt-present': 'node_modules/opt-present',
        'opt-present>shared': 'node_modules/shared',
        'peer-req': 'node_modules/peer-req',
        shared: 'node_modules/alpha/node_modules/shared',
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('throws when expectedRecordedHash cannot find the matches file or scenario record', () => {
    expect(expectedRecordedHash('dnd-5e-2024', 'worg-vs-scout', 1)).toMatch(/^[0-9a-f]{8}$/);
    expect(() => expectedRecordedHash('dnd-5e-2024', 'no-such-scenario', 1)).toThrow(/no recorded match/);
    expect(() => expectedRecordedHash('dnd-5e-2024', 'worg-vs-scout', 1, '/nonexistent/matches')).toThrow(/missing/);
  });

  it('enforces Node >=22.6 for repository scripts while allowing >=22 for consumers', () => {
    expect(checkDevNodeVersion('22.6.0')).toBeNull();
    expect(checkDevNodeVersion('v22.23.5')).toBeNull();
    expect(checkDevNodeVersion('24.0.0')).toBeNull();
    expect(checkDevNodeVersion('22.5.9')).toMatch(/Node >=22\.6/);
    expect(checkDevNodeVersion('22.0.0')).toMatch(/Node >=22\.6/);
    expect(checkDevNodeVersion('20.18.1')).toMatch(/Node >=22\.6/);
  });
});

describe('release version agreement check and workflow', () => {
  const sampleChangelog = [
    '# Changelog',
    '',
    '## [1.1.0] - 2026-12-03',
    '',
    '### Added',
    '- Packaged for npm.',
    '',
    '## [1.0.0] - 2026-11-22',
    '',
    'Initial release.',
    '',
  ].join('\n');

  const validPkg = { name: '@bardic-inspiration/core', version: '1.1.0' };

  it('passes when tag, package.json version, CORE_VERSION, and newest CHANGELOG.md section agree', () => {
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: validPkg,
      changelog: sampleChangelog,
      coreVersion: '1.1.0',
    })).toEqual([]);
  });

  it('refuses mismatched tag, package.json version, CORE_VERSION, changelog section, or private/wrong package', () => {
    expect(verifyReleaseVersion({ tag: '1.1.0', pkg: validPkg, changelog: sampleChangelog, coreVersion: '1.1.0' }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({ tag: 'v1.2.0', pkg: validPkg, changelog: sampleChangelog, coreVersion: '1.1.0' }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({ tag: 'v1.1.0', pkg: { ...validPkg, version: '1.0.0' }, changelog: sampleChangelog, coreVersion: '1.1.0' }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({ tag: 'v1.1.0', pkg: validPkg, changelog: sampleChangelog, coreVersion: '1.0.0' }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({ tag: 'v1.1.0', pkg: validPkg, changelog: sampleChangelog, coreVersion: 'invalid' }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: validPkg,
      changelog: '# Changelog\n\n## [1.0.0] - 2026-11-22\n',
      coreVersion: '1.1.0',
    }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: validPkg,
      changelog: '# Changelog\n\n## [1.1.0]\n',
      coreVersion: '1.1.0',
    }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: { ...validPkg, private: true },
      changelog: sampleChangelog,
      coreVersion: '1.1.0',
    }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: { name: 'core', version: '1.1.0' },
      changelog: sampleChangelog,
      coreVersion: '1.1.0',
    }).length).toBeGreaterThan(0);
  });

  it('defines .github/workflows/release.yml for trusted publishing on GitHub release', () => {
    const workflowPath = join(REPO_ROOT, '.github/workflows/release.yml');
    expect(existsSync(workflowPath)).toBe(true);
    const raw = readFileSync(workflowPath, 'utf8');
    const doc = parseYaml(raw) as {
      on?: { release?: { types?: string[] } };
      permissions?: Record<string, string>;
      jobs?: Record<string, { permissions?: Record<string, string>; steps?: Array<{ run?: string }> }>;
    };

    expect(doc.on?.release?.types).toContain('published');
    const perms = doc.permissions ?? Object.values(doc.jobs ?? {})[0]?.permissions ?? {};
    expect(perms['id-token']).toBe('write');
    expect(perms.contents).toBe('read');

    const runs = Object.values(doc.jobs ?? {})
      .flatMap((job) => job.steps ?? [])
      .map((step) => step.run ?? '')
      .join('\n');
    expect(runs).toMatch(/release-check\.ts/);
    expect(runs).toMatch(/npm run check/);
    expect(runs).toMatch(/npm run build/);
    expect(runs).toMatch(/npm publish[^\n]*--provenance/);
    expect(raw).not.toMatch(/NPM_TOKEN|NODE_AUTH_TOKEN/);
  });

  it('exits 0 on matching RELEASE_TAG and non-zero on mismatched RELEASE_TAG via CLI', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as { version: string };
    const script = join(REPO_ROOT, 'scripts', 'release-check.ts');

    const okRun = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', script],
      { cwd: REPO_ROOT, env: { ...process.env, RELEASE_TAG: `v${pkg.version}` }, encoding: 'utf8' },
    );
    expect(okRun.status, okRun.stderr).toBe(0);

    const badRun = spawnSync(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', script],
      { cwd: REPO_ROOT, env: { ...process.env, RELEASE_TAG: 'v99.99.99' }, encoding: 'utf8' },
    );
    expect(badRun.status).not.toBe(0);
    expect(badRun.stderr).toMatch(/does not match/);
  });
});
