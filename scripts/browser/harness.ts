// Bundles core for the browser and runs jobs in it, two ways: in a bare
// JavaScript realm inside Node (no `process`, no `require`, nothing but the
// language and the few web globals core uses), and in a real Web Worker in
// headless Chromium.

import { existsSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { build } from 'esbuild';
import { standardKit } from '../../src/kit.ts';
import { readProject } from '../../src/node.ts';
import type { Job, JobResult } from './job.ts';

/** The page's side of a Web Worker, as far as this file uses it. Core is typed without the DOM. */
declare const Worker: new (url: string) => {
  onmessage: ((event: { data: JobResult | { error: string } }) => void) | null;
  onerror: ((event: { message: string }) => void) | null;
  postMessage(message: unknown): void;
  terminate(): void;
};

/**
 * The worker as one browser script. Bundling for the browser fails on any
 * import of a Node built-in, so a bundle is itself the check that core
 * reaches for none.
 */
export async function bundleWorker(): Promise<string> {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('./worker.ts', import.meta.url))],
    bundle: true, format: 'iife', platform: 'browser', target: 'es2022', write: false, logLevel: 'silent',
  });
  return result.outputFiles[0].text;
}

/** A shipped scenario as a job: the plain data a page would hand its worker. */
export const shippedJob = (ruleset: string, scenario: string, seeds: number[]): Job => {
  const docs = readProject(fileURLToPath(new URL(`../../rulesets/${ruleset}`, import.meta.url)));
  const maps = Object.fromEntries(
    Object.values(docs.maps).map((doc) => [(doc as { map?: { id?: string } })?.map?.id ?? '', doc]),
  );
  return {
    kit: standardKit,
    ruleset: docs.ruleset,
    behaviors: [docs.behaviors.default],
    scenario: docs.scenarios[scenario],
    maps,
    seeds,
  };
};

const settle = (reply: JobResult | { error: string }): JobResult => {
  if ('error' in reply) throw new Error(reply.error);
  return reply;
};

/** Runs a job in a realm that has the web's globals core uses and none of Node's. */
export function runInBareRealm(bundle: string, job: Job): JobResult {
  let reply: JobResult | { error: string } | undefined;
  const realm = vm.createContext({
    TextEncoder, TextDecoder, performance: { now: () => performance.now() }, console,
    postMessage: (message: JobResult | { error: string }) => { reply = message; },
  }, { codeGeneration: { strings: false } });
  // Node's own structuredClone would hand back objects of Node's realm. Core clones only plain data, so this stands in.
  vm.runInContext(`globalThis.structuredClone = function clone(value) {
    if (Array.isArray(value)) return value.map(clone);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
    return value;
  };`, realm);
  vm.runInContext(bundle, realm);
  // The job crosses as JSON, so no object of Node's realm leaks in.
  vm.runInContext(`onmessage({ data: JSON.parse(${JSON.stringify(JSON.stringify(job))}) })`, realm);
  return settle(reply!);
}

const HEADLESS_SHELL_BINS: readonly (readonly string[])[] = [
  ['chrome-headless-shell-linux64', 'chrome-headless-shell'],
  ['chrome-headless-shell-linux-arm64', 'chrome-headless-shell'],
  ['chrome-linux', 'headless_shell'],
  ['chrome-headless-shell-mac-arm64', 'chrome-headless-shell'],
  ['chrome-headless-shell-mac-x64', 'chrome-headless-shell'],
  ['chrome-mac', 'headless_shell'],
  ['chrome-headless-shell-win64', 'chrome-headless-shell.exe'],
  ['chrome-win', 'headless_shell.exe'],
];

const CHROMIUM_BINS: readonly (readonly string[])[] = [
  ['chrome-linux64', 'chrome'],
  ['chrome-linux-arm64', 'chrome'],
  ['chrome-linux', 'chrome'],
  ['chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'],
  ['chrome-mac-x64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'],
  ['chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'],
  ['chrome-win64', 'chrome.exe'],
  ['chrome-win', 'chrome.exe'],
];

const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

/** Default directories where Playwright or cloud containers store Chromium builds. */
export function defaultBrowserDirs(env: NodeJS.ProcessEnv = process.env): string[] {
  const dirs: string[] = [];
  if (env.PLAYWRIGHT_BROWSERS_PATH && env.PLAYWRIGHT_BROWSERS_PATH !== '0') {
    dirs.push(env.PLAYWRIGHT_BROWSERS_PATH);
  }
  dirs.push(
    '/opt/pw-browsers',
    '/opt/ms-playwright',
    join(homedir(), '.cache', 'ms-playwright'),
    join(homedir(), 'Library', 'Caches', 'ms-playwright'),
  );
  return [...new Set(dirs)];
}

/**
 * Finds preinstalled Playwright Chromium binaries across `dirs`, preferring
 * `chromium_headless_shell-*` over `chromium-*` and newer revisions first within
 * each directory.
 */
export function findFallbackChromium(dirs: readonly string[] = defaultBrowserDirs()): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (candidate: string) => {
    if (!seen.has(candidate) && isFile(candidate)) {
      seen.add(candidate);
      found.push(candidate);
    }
  };
  const groups: [RegExp, readonly (readonly string[])[]][] = [
    [/^chromium_headless_shell-(\d+)$/, HEADLESS_SHELL_BINS],
    [/^chromium-(\d+)$/, CHROMIUM_BINS],
  ];
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      continue;
    }
    for (const [pattern, binaries] of groups) {
      const matched = entries
        .map((name) => {
          const match = pattern.exec(name);
          return match ? { name, rev: Number(match[1]) } : null;
        })
        .filter((entry): entry is { name: string; rev: number } => entry !== null)
        .sort((a, b) => b.rev - a.rev);
      for (const { name } of matched) {
        for (const parts of binaries) {
          add(join(dir, name, ...parts));
        }
      }
    }
  }
  return found;
}

export interface Browser {
  version: string;
  run(job: Job): Promise<JobResult>;
  close(): Promise<void>;
}

export interface OpenBrowserOptions {
  /** Override the directories searched when Playwright's pinned Chromium build is missing. */
  fallbackDirs?: readonly string[];
}

async function launchChromium(options?: OpenBrowserOptions): Promise<import('playwright').Browser> {
  // Playwright is resolved as CommonJS so that an install outside this package is found too.
  const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
  const explicit = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (explicit) {
    try {
      return await chromium.launch({ executablePath: explicit });
    } catch (error) {
      throw new Error(`Chromium at PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH (${explicit}) did not start.\n${(error as Error).message}`);
    }
  }
  let primaryError: Error;
  try {
    return await chromium.launch();
  } catch (error) {
    primaryError = error as Error;
  }
  // Cloud containers often ship a preinstalled Chromium build from an earlier
  // Playwright release without network access to download the bumped revision.
  for (const executablePath of findFallbackChromium(options?.fallbackDirs)) {
    try {
      return await chromium.launch({ executablePath });
    } catch {
      // Try the next preinstalled Chromium build.
    }
  }
  throw new Error(
    `Chromium did not start; install it with \`npx playwright install chromium\` or set \`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH\`.\n${primaryError.message}`,
  );
}

/** Headless Chromium with the bundle loaded as a Web Worker. Each job gets a fresh worker. */
export async function openBrowser(bundle: string, options?: OpenBrowserOptions): Promise<Browser> {
  const browser = await launchChromium(options);
  const page = await browser.newPage();
  const csp = { 'content-security-policy': "default-src 'none'; script-src 'self'" };
  await page.route('http://core.test/**', (route) => (route.request().url().endsWith('/worker.js')
    ? route.fulfill({ contentType: 'text/javascript', headers: csp, body: bundle })
    : route.fulfill({ contentType: 'text/html', headers: csp, body: '<!doctype html><title>core</title>' })));
  await page.goto('http://core.test/');
  return {
    version: browser.version(),
    run: async (job) => settle(await page.evaluate((given) => new Promise<JobResult | { error: string }>((resolve) => {
      const worker = new Worker('/worker.js');
      worker.onmessage = (event) => {
        worker.terminate();
        resolve(event.data);
      };
      worker.onerror = (event) => resolve({ error: event.message });
      worker.postMessage(given);
    }), job)),
    close: () => browser.close(),
  };
}
