// Core in the browser. The bundle is built for the browser, which fails on
// any Node built-in; it then compiles and plays in a realm with none of
// Node's globals, and in a Web Worker in headless Chromium. Both must write
// the logs Node writes. `npm run browser` does the same for every scenario
// and prints timings.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runJob } from '../scripts/browser/job.ts';
import { bundleWorker, findFallbackChromium, openBrowser, runInBareRealm, shippedJob, type Browser } from '../scripts/browser/harness.ts';

const jobs = [
  shippedJob('dnd-5e-2024-slice', 'worg-vs-scout', [1, 2, 3]),
  shippedJob('holdem', 'four-handed', [1]),
];

function existingChromiumExecutable(): string {
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (explicit && existsSync(explicit)) return explicit;
  const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
  const pinned = chromium.executablePath();
  if (existsSync(pinned)) return pinned;
  const [fallback] = findFallbackChromium();
  if (fallback) return fallback;
  throw new Error('no installed Chromium binary found');
}

function existingChromiumBuild(): { prefix: 'chromium_headless_shell' | 'chromium'; dir: string } {
  const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
  const candidates = [chromium.executablePath(), ...findFallbackChromium()].filter((path) => existsSync(path));
  for (const executable of candidates) {
    let dir = dirname(executable);
    while (dir !== dirname(dir)) {
      const name = basename(dir);
      if (/^chromium_headless_shell-\d+$/.test(name)) return { prefix: 'chromium_headless_shell', dir };
      if (/^chromium-\d+$/.test(name)) return { prefix: 'chromium', dir };
      dir = dirname(dir);
    }
  }
  throw new Error('no installed Playwright Chromium revision directory found');
}

describe('core in the browser', () => {
  let bundle = '';
  let browser: Browser | undefined;
  beforeAll(async () => {
    bundle = await bundleWorker();
  });
  afterAll(() => browser?.close());

  it('bundles for the browser with no Node built-in', () => {
    expect(bundle.length).toBeGreaterThan(10_000);
    expect(bundle).not.toMatch(/require\(["']node:/);
  });

  it('compiles and plays in a realm without Node\'s globals', () => {
    for (const job of jobs) {
      // The raw logs, entry for entry: not their hashes.
      expect(runInBareRealm(bundle, job).matches.map((match) => match.log)).toEqual(runJob(job).matches.map((match) => match.log));
    }
  });

  it('compiles and plays in a Web Worker in Chromium, writing the logs Node writes', async () => {
    browser = await openBrowser(bundle);
    for (const job of jobs) {
      const worker = await browser.run(job);
      expect(worker.matches.map((match) => match.log)).toEqual(runJob(job).matches.map((match) => match.log));
      expect(worker.compileMs).toBeGreaterThan(0);
    }
  });

  it('reports a refusal from the worker as an error', async () => {
    browser ??= await openBrowser(bundle);
    await expect(browser.run({ ...jobs[0], ruleset: { format: 3 } })).rejects.toThrow(/CompileError/);
  });

  it('ranks fallback Chromium builds with headless shell first and newer revisions first', () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-pw-order-'));
    const touch = (...parts: string[]) => {
      const file = join(dir, ...parts);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, '');
      return file;
    };
    try {
      const oldShell = touch('chromium_headless_shell-1180', 'chrome-linux', 'headless_shell');
      const newShell = touch('chromium_headless_shell-1243', 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      const oldChrome = touch('chromium-1180', 'chrome-linux', 'chrome');
      const newChrome = touch('chromium-1243', 'chrome-linux64', 'chrome');
      expect(findFallbackChromium([join(dir, 'missing'), dir])).toEqual([
        newShell,
        oldShell,
        newChrome,
        oldChrome,
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('falls back to a preinstalled Chromium build when Playwright\'s expected revision is missing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-pw-fallback-'));
    try {
      const build = existingChromiumBuild();
      symlinkSync(build.dir, join(dir, `${build.prefix}-1`));
      const repoRoot = fileURLToPath(new URL('..', import.meta.url));
      const script = [
        "import { bundleWorker, openBrowser, shippedJob } from './scripts/browser/harness.ts';",
        'const bundle = await bundleWorker();',
        `const browser = await openBrowser(bundle, { fallbackDirs: [${JSON.stringify(dir)}] });`,
        'try {',
        "  const result = await browser.run(shippedJob('holdem', 'four-handed', [1]));",
        '  console.log(JSON.stringify(result.matches.map((m) => m.logHash)));',
        '} finally {',
        '  await browser.close();',
        '}',
      ].join('\n');
      const run = spawnSync(
        process.execPath,
        ['--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', script],
        {
          cwd: repoRoot,
          env: {
            ...process.env,
            PLAYWRIGHT_BROWSERS_PATH: dir,
            PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: '',
          },
          encoding: 'utf8',
        },
      );
      expect(run.status, run.stderr).toBe(0);
      expect(run.stderr).toContain(`Chromium fallback: using ${join(dir, `${build.prefix}-1`)}`);
      expect(JSON.parse(run.stdout.trim())).toEqual(runJob(jobs[1]).matches.map((match) => match.logHash));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('honors PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH when Playwright\'s browser dir is empty', () => {
    const emptyDir = mkdtempSync(join(tmpdir(), 'core-pw-empty-'));
    try {
      const repoRoot = fileURLToPath(new URL('..', import.meta.url));
      const script = [
        "import { bundleWorker, openBrowser, shippedJob } from './scripts/browser/harness.ts';",
        'const bundle = await bundleWorker();',
        'const browser = await openBrowser(bundle, { fallbackDirs: [] });',
        'try {',
        "  const result = await browser.run(shippedJob('holdem', 'four-handed', [1]));",
        '  console.log(JSON.stringify(result.matches.map((m) => m.logHash)));',
        '} finally {',
        '  await browser.close();',
        '}',
      ].join('\n');
      const run = spawnSync(
        process.execPath,
        ['--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', script],
        {
          cwd: repoRoot,
          env: {
            ...process.env,
            PLAYWRIGHT_BROWSERS_PATH: emptyDir,
            PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: existingChromiumExecutable(),
          },
          encoding: 'utf8',
        },
      );
      expect(run.status, run.stderr).toBe(0);
      expect(JSON.parse(run.stdout.trim())).toEqual(runJob(jobs[1]).matches.map((match) => match.logHash));
    } finally {
      rmSync(emptyDir, { recursive: true, force: true });
    }
  });
});
