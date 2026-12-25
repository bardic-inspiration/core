// Node entry (`@bardic-inspiration/core/node`): reading YAML and ruleset
// projects from disk, and running batch simulations across Node worker threads.
// Nothing in `src/index.ts` or `src/kit.ts` imports this module (INV-5).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { parse } from 'yaml';
import { compileBehaviors, type Behaviors } from './compile/behaviors.ts';
import { CompileError, type CompileIssue, type Registry } from './compile/program.ts';
import { compile } from './compile/resolve.ts';
import { listedModules } from './compile/modules.ts';
import type { ExportDoc, ScenarioDoc } from './format.ts';
import { standardKit } from './kit.ts';
import type { SpaceMap } from './lib/functions.ts';
import { extensionsLoaded, loadContent, type ContentLibrary } from './runtime/content.ts';
import { loadMap } from './runtime/map.ts';
import { loadScenario } from './runtime/export.ts';
import type { Scenario, ScenarioOptions } from './runtime/scenario.ts';
import { normalizeSeeds, type SimulateOptions, type SimResult } from './simulate.ts';
import type { MainToWorkerMessage, WorkerInitData, WorkerToMainMessage } from './worker.ts';

/** Plain parsed documents of a ruleset directory, keyed by file name without `.yaml`. */
export interface ProjectDocs {
  ruleset: unknown;
  /** Every module file there, whether or not the ruleset lists it. */
  modules: Record<string, unknown>;
  extensions: Record<string, unknown>;
  behaviors: Record<string, unknown>;
  maps: Record<string, unknown>;
  scenarios: Record<string, unknown>;
  content: Record<string, unknown>;
}

export interface LoadProjectOptions {
  /** Pattern kit document. Defaults to `standardKit`. */
  kit?: unknown;
  /** Names of extension files under `extensions/` to compile with. Default none. */
  extensions?: string[];
  /**
   * Names of behavior set files under `behaviors/` to merge in order.
   * When omitted, loads `default` first if present, then the remaining sets in
   * name order whose declared `extensions` are loaded in the registry.
   */
  behaviorSets?: string[];
  /** Custom space host factory passed to `loadScenario`. */
  host?: ScenarioOptions['host'];
}

/** A scenario with character slots, which loads once it is given what fills them. */
export interface SlottedScenario {
  doc: ScenarioDoc;
  /** Loads it with the project's maps, content and host, and an export for each slot, by name. */
  load(characters: Record<string, ExportDoc>): Scenario;
}

/** A compiled ruleset directory: registry, behaviors, content, maps by id, and scenarios by id. */
export interface Project {
  registry: Registry;
  behaviors: Behaviors;
  maps: Record<string, SpaceMap>;
  scenarios: Record<string, Scenario>;
  /** The scenarios with character slots, by id. */
  slotted: Record<string, SlottedScenario>;
  content: ContentLibrary;
}

/** Default export signature of a setup module passed to `simulateInWorkers`. */
export type WorkerSetup = () => Omit<SimulateOptions, 'seeds'> | Promise<Omit<SimulateOptions, 'seeds'>>;

export interface WorkerSimulateOptions {
  /** Module URL or file path whose default export returns (or resolves to) `SimulateOptions` without `seeds`. */
  setup: string | URL;
  /** Either a count `n` (seeds `1..n`) or an explicit list of seeds. */
  seeds: number | readonly (string | number)[];
  /** Number of worker threads. Defaults to `Math.max(1, os.availableParallelism() - 1)`. */
  workers?: number;
}

/** Parses one YAML file from disk. */
export function readYaml(path: string): unknown {
  return parse(readFileSync(path, 'utf8'));
}

function readYamlDir(dir: string): Record<string, unknown> {
  if (!existsSync(dir)) return {};
  const files = readdirSync(dir)
    .filter((file) => file.endsWith('.yaml'))
    .sort();
  return Object.fromEntries(files.map((file) => [file.slice(0, -5), readYaml(join(dir, file))]));
}

/**
 * Reads a ruleset directory laid out with `ruleset.yaml` and optional
 * `modules/`, `extensions/`, `behaviors/`, `maps/`, `scenarios/`, and `content/`
 * subdirectories.
 */
export function readProject(dir: string): ProjectDocs {
  return {
    ruleset: readYaml(join(dir, 'ruleset.yaml')),
    modules: readYamlDir(join(dir, 'modules')),
    extensions: readYamlDir(join(dir, 'extensions')),
    behaviors: readYamlDir(join(dir, 'behaviors')),
    maps: readYamlDir(join(dir, 'maps')),
    scenarios: readYamlDir(join(dir, 'scenarios')),
    content: readYamlDir(join(dir, 'content')),
  };
}

/** Compiles what `readProject` reads into a `Registry`, `Behaviors`, a `ContentLibrary`, `SpaceMap`s, and `Scenario`s. */
export function loadProject(dir: string, options: LoadProjectOptions = {}): Project {
  const docs = readProject(dir);
  const kit = 'kit' in options ? options.kit : standardKit;

  const extensionNames = options.extensions ?? [];
  const extIssues: CompileIssue[] = [];
  for (const name of extensionNames) {
    if (!(name in docs.extensions)) {
      extIssues.push({ code: 'unknown', path: `extensions.${name}`, message: `unknown extension "${name}"` });
    }
  }
  if (extIssues.length > 0) throw new CompileError(extIssues);

  const registry = compile({
    kit,
    base: docs.ruleset,
    modules: listedModules(docs.ruleset, docs.modules),
    extensions: extensionNames.map((name) => docs.extensions[name]),
  });

  let behaviorDocs: unknown[];
  if (options.behaviorSets !== undefined) {
    const behaviorIssues: CompileIssue[] = [];
    for (const name of options.behaviorSets) {
      if (!(name in docs.behaviors)) {
        behaviorIssues.push({ code: 'unknown', path: `behaviorSets.${name}`, message: `unknown behavior set "${name}"` });
      }
    }
    if (behaviorIssues.length > 0) throw new CompileError(behaviorIssues);
    behaviorDocs = options.behaviorSets.map((name) => docs.behaviors[name]);
  } else {
    const names = Object.keys(docs.behaviors);
    const ordered = names.includes('default') ? ['default', ...names.filter((name) => name !== 'default')] : names;
    behaviorDocs = ordered.map((name) => docs.behaviors[name]).filter((raw) => extensionsLoaded(registry, raw));
  }
  const behaviors = compileBehaviors(registry, behaviorDocs);
  const content = loadContent(registry, Object.values(docs.content).filter((raw) => extensionsLoaded(registry, raw)));

  const maps: Record<string, SpaceMap> = {};
  const rawMapsById: Record<string, unknown> = {};
  for (const rawMap of Object.values(docs.maps)) {
    const map = loadMap(registry, rawMap);
    const id = map.id!;
    if (id in maps) {
      throw new CompileError([{ code: 'duplicate', path: `maps.${id}`, message: `duplicate map id "${id}"` }]);
    }
    maps[id] = map;
    rawMapsById[id] = rawMap;
  }

  const scenarios: Record<string, Scenario> = {};
  const slotted: Record<string, SlottedScenario> = {};
  for (const rawScenario of Object.values(docs.scenarios)) {
    const load = (characters?: Record<string, ExportDoc>) =>
      loadScenario(registry, rawScenario, { maps: rawMapsById, content, host: options.host, ...(characters ? { characters } : {}) });
    let scenario: Scenario | undefined;
    try {
      scenario = load();
    } catch (error) {
      if (!(error instanceof CompileError)) throw error;
      // Empty slots are all that may be wrong with a scenario that waits for its characters.
      const empty = new Set(Object.keys((rawScenario as ScenarioDoc | null)?.slots ?? {}).map((name) => `scenario.slots.${name}`));
      const issues = error.issues.filter(({ path }) => !empty.has(path));
      if (issues.length > 0) throw new CompileError(issues);
    }
    const doc = rawScenario as ScenarioDoc;
    const { id } = doc.scenario;
    if (id in scenarios || id in slotted) {
      throw new CompileError([{ code: 'duplicate', path: `scenarios.${id}`, message: `duplicate scenario id "${id}"` }]);
    }
    if (scenario) scenarios[id] = scenario;
    else slotted[id] = { doc, load };
  }

  return { registry, behaviors, maps, scenarios, slotted, content };
}

function workerExecArgv(workerUrl: URL, setupUrl: string): string[] | undefined {
  if (!workerUrl.pathname.endsWith('.ts') && !setupUrl.endsWith('.ts')) return undefined;
  const argv = [...process.execArgv];
  if (!argv.includes('--experimental-strip-types')) argv.push('--experimental-strip-types');
  if (!argv.includes('--no-warnings')) argv.push('--no-warnings');
  return argv;
}

function reviveFatalError(msg: Extract<WorkerToMainMessage, { type: 'fatalError' }>): Error {
  const error = new Error(msg.message);
  error.name = msg.name;
  if (msg.stack) error.stack = msg.stack;
  return error;
}

/**
 * Plays the same simulation matrix as `simulate` across Node worker threads.
 * Results arrive in exact `simulate` order, equal to serial `simulate` without `match`.
 */
export async function* simulateInWorkers(options: WorkerSimulateOptions): AsyncGenerator<SimResult> {
  const seeds = normalizeSeeds(options.seeds);
  const workerCount = options.workers ?? Math.max(1, availableParallelism() - 1);
  if (!Number.isSafeInteger(workerCount) || workerCount < 1) {
    throw new CompileError([{ code: 'invalid', path: 'workers', message: `workers must be a positive integer, got ${workerCount}` }]);
  }

  const setupUrl = options.setup instanceof URL
    ? options.setup.href
    : options.setup.startsWith('file:')
      ? options.setup
      : pathToFileURL(resolve(options.setup)).href;

  const workerUrl = new URL(
    import.meta.url.endsWith('.ts') ? './worker.ts' : './worker.js',
    import.meta.url,
  );
  const execArgv = workerExecArgv(workerUrl, setupUrl);
  const initData: WorkerInitData = { setupUrl, seeds };

  const pool: Worker[] = [];
  const spawn = (): Worker => {
    const worker = new Worker(workerUrl, { workerData: initData, ...(execArgv ? { execArgv } : {}) });
    pool.push(worker);
    return worker;
  };

  let wake: (() => void) | null = null;
  const notify = () => {
    const fn = wake;
    wake = null;
    fn?.();
  };
  const waitForEvent = () => new Promise<void>((resolveWait) => {
    wake = resolveWait;
  });

  try {
    // Start the first worker to validate setup and learn the matrix size.
    const first = spawn();
    const matrix = await new Promise<{ scenarios: number; drivers: number }>((resolveReady, rejectReady) => {
      const onMessage = (msg: WorkerToMainMessage) => {
        cleanup();
        if (msg.type === 'ready') resolveReady({ scenarios: msg.scenarios, drivers: msg.drivers });
        else if (msg.type === 'compileError') rejectReady(new CompileError(msg.issues));
        else if (msg.type === 'fatalError') rejectReady(reviveFatalError(msg));
        else rejectReady(new Error(`unexpected worker message "${msg.type}" before ready`));
      };
      const onError = (error: Error) => {
        cleanup();
        rejectReady(error);
      };
      const onExit = (code: number) => {
        cleanup();
        rejectReady(new Error(`worker exited before ready with code ${code}`));
      };
      const cleanup = () => {
        first.off('message', onMessage);
        first.off('error', onError);
        first.off('exit', onExit);
      };
      first.on('message', onMessage);
      first.on('error', onError);
      first.on('exit', onExit);
    });

    const total = matrix.scenarios * matrix.drivers * seeds.length;
    if (total === 0) return;

    let nextToDispatch = 0;
    let nextToYield = 0;
    let fatal: Error | null = null;
    const completed = new Map<number, SimResult>();
    const stopping = new WeakSet<Worker>();

    const dispatch = (worker: Worker) => {
      if (fatal || nextToDispatch >= total) {
        stopping.add(worker);
        worker.postMessage({ type: 'stop' } satisfies MainToWorkerMessage);
        return;
      }
      const index = nextToDispatch;
      nextToDispatch += 1;
      worker.postMessage({ type: 'run', index } satisfies MainToWorkerMessage);
    };

    const fail = (error: Error) => {
      if (!fatal) fatal = error;
      notify();
    };

    const attach = (worker: Worker, alreadyReady: boolean) => {
      worker.on('message', (msg: WorkerToMainMessage) => {
        if (msg.type === 'ready') {
          dispatch(worker);
        } else if (msg.type === 'result') {
          completed.set(msg.index, msg.result);
          dispatch(worker);
          notify();
        } else if (msg.type === 'compileError') {
          fail(new CompileError(msg.issues));
        } else if (msg.type === 'fatalError') {
          fail(reviveFatalError(msg));
        }
      });
      worker.on('error', (error: unknown) => fail(error instanceof Error ? error : new Error(String(error))));
      worker.on('exit', (code) => {
        if (!stopping.has(worker) && nextToYield < total) {
          fail(new Error(`worker exited unexpectedly with code ${code}`));
        }
      });
      if (alreadyReady) dispatch(worker);
    };

    attach(first, true);

    const targetWorkers = Math.min(workerCount, total);
    for (let i = 1; i < targetWorkers; i++) {
      attach(spawn(), false);
    }

    while (nextToYield < total) {
      if (fatal) throw fatal;
      if (completed.has(nextToYield)) {
        const result = completed.get(nextToYield)!;
        completed.delete(nextToYield);
        nextToYield += 1;
        yield result;
      } else {
        await waitForEvent();
      }
    }
    if (fatal) throw fatal;
  } finally {
    await Promise.allSettled(pool.map((worker) => worker.terminate()));
  }
}
