// Plays an experiment (a scenario, its variants, and its drivers over many
// seeds) and writes one row per match, for `npm run stats` to summarize.
//   npm run batch -- <experiment.yaml> [--out <file>]
// The experiment file and the rows are described in docs/batches.md.

import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  CompileError, compileExpression, fold, loadScenario, RuleError,
  type Behaviors, type CompileErrorCode, type CompileIssue, type Expression, type MatchRecord, type Registry, type Scenario, type SimError, type SimResult,
} from '../src/index.ts';
import { loadProject, readProject, readYaml, simulateInWorkers } from '../src/node.ts';
import { normalizeSeeds, prepareSimulation } from '../src/simulate.ts';

export interface Experiment {
  registry: Registry;
  behaviors: Behaviors;
  /** The variants' names, and the scenario each plays, in the same order. */
  variants: string[];
  scenarios: Scenario[];
  drivers: Record<string, string | Record<string, string>>;
  seeds: (string | number)[];
  measures: Record<string, Expression>;
}

/** One match of a batch, as a line of the rows file. */
export interface BatchRow {
  variant: string;
  driver: string;
  seed: string | number;
  /** Absent when an error stopped the match. */
  record?: MatchRecord;
  /** The experiment's measures on the final state; a bool is 1 or 0. Absent when it has none, or there is no record. */
  measures?: Record<string, number>;
  failures: string[];
  error?: SimError;
}

type Mapping = Record<string, unknown>;
const isMapping = (value: unknown): value is Mapping => typeof value === 'object' && value !== null && !Array.isArray(value);

const KEYS = ['ruleset', 'extensions', 'scenario', 'seeds', 'variants', 'drivers', 'measures'];

/** Reads an experiment and loads all it names. Paths are read from the working directory. Refused with every reason found. */
export function loadExperiment(file: string): Experiment {
  const issues: CompileIssue[] = [];
  const issue = (code: CompileErrorCode, path: string, message: string): undefined => {
    issues.push({ code, path, message });
  };
  /** What `load` gives, or its reasons for refusing, each under `path`. */
  const attempt = <T>(path: string, load: () => T): T | undefined => {
    try {
      return load();
    } catch (error) {
      if (!(error instanceof CompileError)) return issue('invalid', path, (error as Error).message);
      for (const one of error.issues) issues.push({ ...one, path: `${path}.${one.path}` });
      return undefined;
    }
  };

  const doc = attempt('experiment', () => readYaml(file));
  if (issues.length === 0 && !isMapping(doc)) issue('invalid', 'experiment', 'must be a mapping');
  if (!isMapping(doc)) throw new CompileError(issues);

  for (const key of Object.keys(doc)) {
    if (!KEYS.includes(key)) issue('unknown', key, `unknown key; an experiment has ${KEYS.join(', ')}`);
  }
  for (const key of ['ruleset', 'scenario']) {
    if (typeof doc[key] !== 'string') issue('invalid', key, 'must be a name or a path');
  }
  const extensions = doc.extensions ?? [];
  const named = Array.isArray(extensions) && extensions.every((name) => typeof name === 'string');
  if (!named) issue('invalid', 'extensions', 'must be a list of names');
  const { seeds: given } = doc;
  const listed = Array.isArray(given) && given.every((seed) => typeof seed === 'string' || typeof seed === 'number');
  if (!listed && !(Number.isSafeInteger(given) && (given as number) >= 0)) {
    issue('invalid', 'seeds', 'must be a count or a list of seeds');
  }
  /** An optional section: a mapping with something in it. */
  const section = (key: string, absent: Mapping): Mapping => {
    if (doc[key] === undefined) return absent;
    if (isMapping(doc[key]) && Object.keys(doc[key]).length > 0) return doc[key];
    issue('invalid', key, 'must be a mapping with at least one entry');
    return {};
  };
  const variants = section('variants', { base: {} });
  const drivers = section('drivers', { asWritten: {} });
  const sources = section('measures', {});
  if (typeof doc.ruleset !== 'string' || !named) throw new CompileError(issues);

  // Everything below is checked against the ruleset with its extensions, so it cannot be checked without them.
  const directory = doc.ruleset;
  const docs = attempt('ruleset', () => readProject(directory));
  if (!docs) throw new CompileError(issues);
  const missing = extensions.flatMap((name, index) => (Object.hasOwn(docs.extensions, name) ? [] : [{ name, index }]));
  for (const { name, index } of missing) {
    issue('unknown', `extensions.${index}`, `no extension "${name}" in ${directory}; it has ${Object.keys(docs.extensions).join(', ') || 'none'}`);
  }
  if (missing.length > 0) throw new CompileError(issues);
  const loaded = attempt('ruleset', () => loadProject(directory, { extensions }));
  if (!loaded) throw new CompileError(issues);
  const { registry, behaviors, content } = loaded;

  /** A scenario's document: a path when it ends in `.yaml`, else one of the ruleset's own. */
  const scenarioDoc = (name: string, path: string): unknown => {
    if (name.endsWith('.yaml')) return attempt(path, () => readYaml(name));
    if (Object.hasOwn(docs.scenarios, name)) return docs.scenarios[name];
    return issue('unknown', path, `no scenario "${name}" in ${directory}; it has ${Object.keys(docs.scenarios).join(', ')}`);
  };
  const written = typeof doc.scenario === 'string' ? scenarioDoc(doc.scenario, 'scenario') : undefined;
  const maps = Object.fromEntries(Object.values(docs.maps).map((map) => [(map as { map: { id: string } }).map.id, map]));

  const scenarios = Object.entries(variants).flatMap(([name, change]): Scenario[] => {
    const path = `variants.${name}`;
    const before = issues.length;
    let raw: unknown;
    if (typeof change === 'string') raw = scenarioDoc(change, path);
    else if (change === null || isMapping(change)) raw = written === undefined ? undefined : changed(written, change ?? {}, path);
    else issue('invalid', path, 'must be entity fields to replace, or the name or path of a scenario');
    if (raw === undefined || issues.length > before) return [];
    const scenario = attempt(path, () => loadScenario(registry, raw, { maps, content }));
    return scenario ? [scenario] : [];
  });

  /** A copy of a scenario's document with some of its entities' fields replaced. */
  function changed(base: unknown, changes: Mapping, path: string): unknown {
    const copy = structuredClone(base) as { entities?: { id?: string; fields?: Mapping }[] };
    for (const [id, fields] of Object.entries(changes)) {
      const entity = Array.isArray(copy?.entities) ? copy.entities.find((one) => one?.id === id) : undefined;
      if (!entity) issue('unknown', `${path}.${id}`, `the scenario has no entity "${id}"`);
      else if (!isMapping(fields)) issue('invalid', `${path}.${id}`, 'must be a mapping of fields to their values');
      else entity.fields = { ...entity.fields, ...fields };
    }
    return copy;
  }

  const bound: Experiment['drivers'] = {};
  for (const [name, spec] of Object.entries(drivers)) {
    if (typeof spec === 'string' || (isMapping(spec) && Object.values(spec).every((one) => typeof one === 'string'))) {
      bound[name] = spec as string | Record<string, string>;
    } else issue('invalid', `drivers.${name}`, 'must be a behavior, `random`, or a behavior for each seat it names');
  }
  try {
    prepareSimulation({ registry, behaviors, scenarios, drivers: bound, seeds: 0 });
  } catch (error) {
    if (!(error instanceof CompileError)) throw error;
    issues.push(...error.issues);
  }

  const measures: Experiment['measures'] = {};
  for (const [name, source] of Object.entries(sources)) {
    const path = `measures.${name}`;
    if (typeof source !== 'string') {
      issue('invalid', path, 'must be an expression');
      continue;
    }
    const measure = attempt(path, () => compileExpression(registry, source));
    if (!measure) continue;
    if (['int', 'number', 'bool'].includes(measure.type)) measures[name] = measure;
    else issue('type', path, `is ${measure.type}, but a measure is a number or a bool (in \`${source}\`)`);
  }

  if (issues.length > 0) throw new CompileError(issues);
  return {
    registry, behaviors, variants: Object.keys(variants), scenarios, drivers: bound,
    seeds: normalizeSeeds(given as number | (string | number)[]), measures,
  };
}

function toRow(experiment: Experiment, at: number, result: SimResult): BatchRow {
  const { driver, seed, record, log, error } = result;
  const row: BatchRow = { variant: experiment.variants[at], driver, seed, failures: [...result.failures] };
  if (error) row.error = error;
  if (!record) return row;
  row.record = record;
  const measures = Object.entries(experiment.measures);
  if (measures.length === 0) return row;
  row.measures = {};
  const state = fold(log);
  for (const [name, measure] of measures) {
    try {
      row.measures[name] = Number(measure.evaluate(state, experiment.scenarios[at]));
    } catch (failure) {
      if (!(failure instanceof RuleError)) throw failure;
      row.failures.push(`measures.${name}: ${failure.message}`);
    }
  }
  return row;
}

/** Plays an experiment file in worker threads: every variant, with every driver, on every seed, in that order. */
export async function* runExperiment(file: string, options: { workers?: number } = {}): AsyncGenerator<BatchRow> {
  const experiment = loadExperiment(file);
  const setup = new URL('./batch-setup.ts', import.meta.url);
  setup.searchParams.set('experiment', file);
  // Results come in `simulate`'s order. Two variants may share a scenario's id, so a result is told by its place.
  const perVariant = Object.keys(experiment.drivers).length * experiment.seeds.length;
  let index = 0;
  for await (const result of simulateInWorkers({ setup, seeds: experiment.seeds, ...options })) {
    yield toRow(experiment, Math.floor(index++ / perVariant), result);
  }
}

function readArgs(): { file: string; out?: string } {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string' } } });
    if (positionals.length !== 1) throw new Error('usage: npm run batch -- <experiment.yaml> [--out <file>]');
    return { file: positionals[0], out: values.out };
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}

async function main(): Promise<void> {
  const { file, out: given } = readArgs();
  const out = given ?? fileURLToPath(new URL(`../data/batches/${basename(file, '.yaml')}.jsonl`, import.meta.url));
  const rows: BatchRow[] = [];
  for await (const row of runExperiment(file)) rows.push(row);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, rows.map((row) => JSON.stringify(row) + '\n').join(''));
  const failed = rows.filter((row) => row.error || row.failures.length > 0).length;
  const shown = relative(process.cwd(), out);
  console.log(`Wrote ${rows.length} matches to ${shown}${failed > 0 ? `; ${failed} failed` : ''}.`);
  console.log(`Summarize them with: npm run stats -- ${shown}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main().catch((error) => {
    if (!(error instanceof CompileError)) throw error;
    console.error(error.message);
    process.exit(1);
  });
}
