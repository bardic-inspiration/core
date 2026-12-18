// Release version check: refuses to publish when the git tag, `package.json`
// version, and the top `CHANGELOG.md` release section don't name the same
// version, or when `package.json` isn't configured as public
// `@bardic-inspiration/core`.
//   RELEASE_TAG=v1.1.0 node --experimental-strip-types --no-warnings scripts/release-check.ts

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORE_VERSION } from '../src/version.ts';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const SEMVER = /^\d+\.\d+\.\d+$/;
const CHANGELOG_HEADING = /^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/;

export interface ReleaseCheckInput {
  tag: string;
  pkg: { name?: unknown; version?: unknown; private?: unknown };
  changelog: string;
  coreVersion: string;
}

/** Returns a list of reasons to refuse publishing, or an empty list when all checks pass. */
export function verifyReleaseVersion({ tag, pkg, changelog, coreVersion }: ReleaseCheckInput): string[] {
  const problems: string[] = [];

  if (pkg.name !== '@bardic-inspiration/core') {
    problems.push(`package.json name must be "@bardic-inspiration/core", got ${JSON.stringify(pkg.name)}`);
  }
  if (pkg.private === true) {
    problems.push('package.json must not set "private": true');
  }

  const trimmedTag = tag.trim();
  const tagVersion = trimmedTag.startsWith('v') ? trimmedTag.slice(1) : '';
  if (!tagVersion || !SEMVER.test(tagVersion)) {
    problems.push(`release tag must have form vMAJOR.MINOR.PATCH, got ${JSON.stringify(tag)}`);
  }

  const pkgVersion = typeof pkg.version === 'string' ? pkg.version : '';
  if (!SEMVER.test(pkgVersion)) {
    problems.push(`package.json version must be MAJOR.MINOR.PATCH, got ${JSON.stringify(pkg.version)}`);
  }

  if (tagVersion && pkgVersion && tagVersion !== pkgVersion) {
    problems.push(`release tag (${trimmedTag}) does not match package.json version (${pkgVersion})`);
  }

  if (!SEMVER.test(coreVersion)) {
    problems.push(`src/version.ts CORE_VERSION must be MAJOR.MINOR.PATCH, got ${JSON.stringify(coreVersion)}`);
  } else {
    if (tagVersion && coreVersion !== tagVersion) {
      problems.push(`src/version.ts CORE_VERSION (${coreVersion}) does not match release tag (${trimmedTag})`);
    }
    if (pkgVersion && coreVersion !== pkgVersion) {
      problems.push(`src/version.ts CORE_VERSION (${coreVersion}) does not match package.json version (${pkgVersion})`);
    }
  }

  const firstSection = changelog
    .split(/\r?\n/)
    .find((line) => line.startsWith('## '));
  if (!firstSection) {
    problems.push('CHANGELOG.md has no release section');
  } else {
    const match = firstSection.match(CHANGELOG_HEADING);
    if (!match) {
      problems.push(`top CHANGELOG.md heading must match "## [MAJOR.MINOR.PATCH] - YYYY-MM-DD", got ${JSON.stringify(firstSection)}`);
    } else if (tagVersion && match[1] !== tagVersion) {
      problems.push(`top CHANGELOG.md section (${match[1]}) does not match release tag (${trimmedTag})`);
    } else if (pkgVersion && match[1] !== pkgVersion) {
      problems.push(`top CHANGELOG.md section (${match[1]}) does not match package.json version (${pkgVersion})`);
    }
  }

  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const tag = process.env.RELEASE_TAG ?? process.argv[2] ?? '';
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as ReleaseCheckInput['pkg'];
  const changelog = readFileSync(join(REPO_ROOT, 'CHANGELOG.md'), 'utf8');
  const problems = verifyReleaseVersion({ tag, pkg, changelog, coreVersion: CORE_VERSION });
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL  ${problem}`);
    process.exit(1);
  }
  console.log(`Release version verified: ${tag} (${pkg.name}@${pkg.version}).`);
}
