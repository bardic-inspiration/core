// Published npm package (`@bardic-inspiration/core`): package.json layout,
// build output (`dist/` + `schemas/`), tarball verification in plain `node`
// outside the repository, CSP-safe browser bundle check (INV-5), and release
// workflow version-agreement checks.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { schemas, type DocumentType } from '../src/schemas.ts';
import { buildPackage } from '../scripts/build.ts';
import { verifyPackage } from '../scripts/package-check.ts';
import { verifyReleaseVersion } from '../scripts/release-check.ts';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DOCUMENT_TYPES: DocumentType[] = ['ruleset', 'extension', 'kit', 'behaviorSet', 'map', 'scenario'];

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

  it('ships only dist, schemas, docs, README.md, CHANGELOG.md, and LICENSE', () => {
    expect(pkg.files).toEqual(['dist', 'schemas', 'docs', 'README.md', 'CHANGELOG.md', 'LICENSE']);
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

describe('package verification (tarball, plain node, browser CSP, TypeScript consumer)', () => {
  it('packs, installs outside the repo, plays through every entry point, checks CSP, and writes nothing in the repo (INV-5)', async () => {
    const distBefore = existsSync(join(REPO_ROOT, 'dist'));
    const schemasBefore = existsSync(join(REPO_ROOT, 'schemas'));
    const tgzBefore = readdirSync(REPO_ROOT).filter((f) => f.endsWith('.tgz'));

    const report = await verifyPackage();

    // Writes nothing inside the repository.
    expect(existsSync(join(REPO_ROOT, 'dist'))).toBe(distBefore);
    expect(existsSync(join(REPO_ROOT, 'schemas'))).toBe(schemasBefore);
    expect(readdirSync(REPO_ROOT).filter((f) => f.endsWith('.tgz'))).toEqual(tgzBefore);

    // Tarball contains required surfaces and excludes source/tests/scripts/rulesets/data.
    expect(report.tarballFiles).toContain('dist/index.js');
    expect(report.tarballFiles).toContain('dist/index.d.ts');
    expect(report.tarballFiles).toContain('dist/kit.js');
    expect(report.tarballFiles).toContain('dist/node.js');
    expect(report.tarballFiles).toContain('dist/worker.js');
    for (const type of DOCUMENT_TYPES) {
      expect(report.tarballFiles).toContain(`schemas/${type}.json`);
    }
    expect(report.tarballFiles.some((f) => f.startsWith('docs/'))).toBe(true);
    expect(report.tarballFiles).toContain('README.md');
    expect(report.tarballFiles).toContain('CHANGELOG.md');
    expect(report.tarballFiles).toContain('LICENSE');
    expect(report.tarballFiles).toContain('package.json');

    for (const forbidden of ['src/', 'tests/', 'scripts/', 'rulesets/', 'data/', 'kit/', 'spec/', 'archive/']) {
      expect(report.tarballFiles.some((f) => f.startsWith(forbidden)), `tarball must not include ${forbidden}`).toBe(false);
    }
    expect(report.tarballFiles.filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))).toEqual([]);

    expect(report.scenarioPlayed).toBe('dnd-5e-2024-slice/worg-vs-scout');
    expect(report.logHash).toMatch(/^[0-9a-f]{8}$/);
    expect(report.workerMatches).toBeGreaterThan(0);
    expect(report.typecheckPassed).toBe(true);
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

  it('passes when tag, package.json version, and newest CHANGELOG.md section agree', () => {
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: validPkg,
      changelog: sampleChangelog,
    })).toEqual([]);
  });

  it('refuses mismatched tag, package.json version, changelog section, or private/wrong package', () => {
    expect(verifyReleaseVersion({ tag: '1.1.0', pkg: validPkg, changelog: sampleChangelog }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({ tag: 'v1.2.0', pkg: validPkg, changelog: sampleChangelog }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({ tag: 'v1.1.0', pkg: { ...validPkg, version: '1.0.0' }, changelog: sampleChangelog }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: validPkg,
      changelog: '# Changelog\n\n## [1.0.0] - 2026-11-22\n',
    }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: validPkg,
      changelog: '# Changelog\n\n## [1.1.0]\n',
    }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: { ...validPkg, private: true },
      changelog: sampleChangelog,
    }).length).toBeGreaterThan(0);
    expect(verifyReleaseVersion({
      tag: 'v1.1.0',
      pkg: { name: 'core', version: '1.1.0' },
      changelog: sampleChangelog,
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
