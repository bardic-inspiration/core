// The staged format 4 project (docs/format.md "The staged project"): what the
// gate and `npm run sim -- --staged` read while core still ships format 3.
//
//   staged/rulesets/<name>/   a ruleset, laid out as under rulesets/
//   staged/matches.jsonl      its recorded matches, as data/matches.jsonl
//
// Everything here is internal to the repository: `src/` and the published
// package do not reach it. At the cutover the directories move over the
// shipped ones whole and this file goes with the format 3 path.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compileBehaviors, CompileError, loadMap, loadScenario, Match, replay, fold, hashLog, summarize,
  type BehaviorSpec, type Behaviors, type BehaviorSetDoc, type CompileIssue, type GameEvent, type Registry, type Scenario,
} from '../src/index.ts';
import { EvidenceUtilitySeat, RandomSeat } from '../src/runtime/seats.ts';
import type { EvidenceSeat } from '../src/runtime/request.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { readProject } from '../src/node.ts';
import type { MatchRecord, Shipped } from './measure.ts';

export const STAGED_DIR = fileURLToPath(new URL('../staged', import.meta.url));

/** The rulesets of a staged tree, and the file that records their matches. */
export const stagedRulesets = (root: string = STAGED_DIR): string => join(root, 'rulesets');
export const stagedRecords = (root: string = STAGED_DIR): string => join(root, 'matches.jsonl');

/** How many seeds of each staged scenario the gate replays, as for the shipped ones. */
export const STAGED_SEEDS = 3;

/** The standard pattern kit, in format 4. */
export const kit4 = (): unknown => ({ ...structuredClone(standardKit), format: 4 });

export interface Project4 {
  registry: Registry;
  behaviors: Behaviors;
  maps: Record<string, unknown>;
  scenarios: Record<string, Scenario>;
}

export interface LoadOptions4 {
  /** Extension files to compile with, by name. Default none. */
  extensions?: string[];
}

/** Compiles a ruleset directory of format 4 documents; `loadProject` of `src/node.ts` for the staged path. */
export function loadProject4(dir: string, options: LoadOptions4 = {}): Project4 {
  const docs = readProject(dir);
  const names = options.extensions ?? [];
  const unknown: CompileIssue[] = names.filter((name) => !(name in docs.extensions))
    .map((name) => ({ code: 'unknown', path: `extensions.${name}`, message: `unknown extension "${name}"` }));
  if (unknown.length > 0) throw new CompileError(unknown);
  const registry = compileFormat4({ kit: kit4(), base: docs.ruleset, extensions: names.map((name) => docs.extensions[name]) });

  // The default behavior set first, then every other whose extensions are loaded.
  const loaded = new Set(registry.layers.map((layer) => layer.id));
  const sets = Object.keys(docs.behaviors).sort((a, b) => Number(b === 'default') - Number(a === 'default'))
    .map((name) => docs.behaviors[name] as BehaviorSetDoc)
    .filter((set) => (set.extensions ?? []).every((id) => loaded.has(id)));
  const behaviors = compileBehaviors(registry, sets);

  const maps: Record<string, unknown> = {};
  for (const doc of Object.values(docs.maps)) {
    const map = loadMap(registry, doc);
    if (map.id! in maps) throw new CompileError([{ code: 'duplicate', path: `maps.${map.id}`, message: `duplicate map id "${map.id}"` }]);
    maps[map.id!] = doc;
  }
  const scenarios: Record<string, Scenario> = {};
  for (const doc of Object.values(docs.scenarios)) {
    const scenario = loadScenario(registry, doc, { maps });
    const id = scenario.doc.scenario.id;
    if (id in scenarios) throw new CompileError([{ code: 'duplicate', path: `scenarios.${id}`, message: `duplicate scenario id "${id}"` }]);
    scenarios[id] = scenario;
  }
  return { registry, behaviors, maps, scenarios };
}

/** Every scenario under a staged tree, compiled and loaded. Throws a CompileError if any is refused. */
export function staged(root: string = STAGED_DIR): Shipped[] {
  const dir = stagedRulesets(root);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort().flatMap((ruleset) => {
    const project = loadProject4(join(dir, ruleset));
    return Object.entries(project.scenarios).map(([scenario, loaded]) => ({
      ruleset, scenario, registry: project.registry, behaviors: project.behaviors, loaded,
    }));
  });
}

/** The drivers a staged scenario is played with, as `consume` gets them from `api`. */
export interface EvidenceDrivers {
  EvidenceUtilitySeat: new (behavior: BehaviorSpec) => EvidenceSeat;
  RandomSeat: new () => EvidenceSeat;
}

/**
 * A driver for every seat of a staged scenario, working from the evidence request alone: a seat scores with the
 * behavior its scenario names, and plays at random without one. An unknown behavior is refused.
 */
export function evidenceSeats(drivers: EvidenceDrivers, scenario: Scenario, behaviors: Behaviors): Record<string, EvidenceSeat> {
  const issues: CompileIssue[] = [];
  const seats = Object.fromEntries(Object.entries(scenario.doc.seats).map(([id, spec]): [string, EvidenceSeat] => {
    if (spec.behavior === undefined) return [id, new drivers.RandomSeat()];
    const behavior = behaviors.byName.get(spec.behavior);
    if (!behavior) issues.push({ code: 'unknown', path: `scenario.seats.${id}.behavior`, message: `unknown behavior "${spec.behavior}"` });
    return [id, behavior ? new drivers.EvidenceUtilitySeat(behavior) : new drivers.RandomSeat()];
  }));
  if (issues.length > 0) throw new CompileError(issues);
  return seats;
}

/** Plays a staged scenario to its end from the evidence request alone, and records it, as `measure` does for a shipped one. */
export function measure4(
  registry: Registry, scenario: Scenario, behaviors: Behaviors, seed: number,
): { record: MatchRecord; log: GameEvent[]; ms: number } {
  const started = performance.now();
  const seats = evidenceSeats({ EvidenceUtilitySeat, RandomSeat }, scenario, behaviors);
  const match = new Match(registry, scenario, seed);
  while (match.stepEvidence(seats));
  const log = match.log;
  const drivers = Object.fromEntries(Object.entries(seats).map(([id, seat]) => [id, seat.name ?? 'unknown']));
  const record = summarize(registry, scenario, log, drivers);
  const ms = performance.now() - started;
  if (JSON.stringify(fold(log)) !== JSON.stringify(match.state)) throw new Error('folding the log did not give the final state');
  return { record, log, ms };
}

/** The records of a `matches.jsonl`, by `ruleset/scenario/seed`. A missing file holds none. */
export function readRecords(file: string): Map<string, MatchRecord> {
  const records = new Map<string, MatchRecord>();
  if (!existsSync(file)) return records;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    const record = JSON.parse(line) as MatchRecord;
    records.set(`${record.ruleset}/${record.scenario}/${record.seed}`, record);
  }
  return records;
}

export interface Finding {
  ok: boolean;
  text: string;
}

/**
 * The gate's staged checks: every staged ruleset compiles alone and with each
 * extension, every scenario loads and plays to an end, folds back to its
 * final state, and matches its record. Returns a finding per check rather
 * than stopping at the first.
 */
export function checkStaged(root: string = STAGED_DIR, seeds: number = STAGED_SEEDS): Finding[] {
  const out: Finding[] = [];
  const ok = (text: string) => out.push({ ok: true, text });
  const fail = (text: string) => out.push({ ok: false, text });
  const recorded = readRecords(stagedRecords(root));
  const dir = stagedRulesets(root);
  if (!existsSync(dir)) return out;
  for (const ruleset of readdirSync(dir).sort()) {
    try {
      const docs = readProject(join(dir, ruleset));
      const project = loadProject4(join(dir, ruleset));
      const { registry } = project;
      ok(`${registry.id}@${registry.version}: ${registry.kinds.size} kinds, ${registry.intents.size} intents`);
      for (const extension of Object.keys(docs.extensions)) {
        try {
          loadProject4(join(dir, ruleset), { extensions: [extension] });
          ok(`${registry.id} + ${extension}`);
        } catch (error) {
          if (!(error instanceof CompileError)) throw error;
          fail(`${registry.id} + ${extension}: ${error.message}`);
        }
      }
      for (const [scenario, loaded] of Object.entries(project.scenarios)) {
        for (let seed = 1; seed <= seeds; seed++) {
          const name = `${ruleset}/${scenario} seed ${seed}`;
          try {
            const { record } = measure4(registry, loaded, project.behaviors, seed);
            const was = recorded.get(`${registry.id}/${record.scenario}/${seed}`);
            if (record.outcome.result === 'limit') fail(`${name}: hit the decision limit without ending`);
            else if (!was) fail(`${name}: no record in staged/matches.jsonl`);
            else if (was.logHash !== record.logHash || was.version !== record.version) fail(`${name}: plays differently from its record in staged/matches.jsonl`);
            else ok(`${name}: ${JSON.stringify(record.outcome)}`);
          } catch (error) {
            fail(`${name}: ${(error as Error).message}`);
          }
        }
      }
    } catch (error) {
      fail(`${ruleset}: ${(error as Error).message}`);
    }
  }
  return out;
}

// ── The minimal consumer ───────────────────────────────────────────────────

/**
 * What the consumer needs of core, by the names the package exports. The
 * staged path supplies `staged4Api`; at the cutover the installed package
 * does, and `consume` stays as it is.
 */
export interface CoreApi {
  loadProject(dir: string): Project4;
  Match: typeof Match;
  EvidenceUtilitySeat: EvidenceDrivers['EvidenceUtilitySeat'];
  RandomSeat: EvidenceDrivers['RandomSeat'];
  replay: typeof replay;
  fold: typeof fold;
  hashLog: typeof hashLog;
}

export const staged4Api: CoreApi = { loadProject: loadProject4, Match, EvidenceUtilitySeat, RandomSeat, replay, fold, hashLog };

export interface Consumed {
  decisions: number;
  logHash: string;
  /** The match was saved midway as JSON and restored, and played on to the same log. */
  restored: boolean;
  /** Replaying the log gave the final state. */
  replayed: boolean;
}

/** Loads a staged ruleset directory, drives one scenario to its end saving and restoring midway, and replays its log. */
export function consume(api: CoreApi, dir: string, scenarioId: string, seed: number): Consumed {
  const { registry, behaviors, scenarios } = api.loadProject(dir);
  const scenario = scenarios[scenarioId];
  if (!scenario) throw new Error(`no scenario "${scenarioId}" under ${dir}`);
  const seats = evidenceSeats(api, scenario, behaviors);

  const straight = new api.Match(registry, scenario, seed);
  while (straight.stepEvidence(seats));

  const first = new api.Match(registry, scenario, seed);
  let decisions = 0;
  for (; decisions < 3 && first.stepEvidence(seats); decisions++);
  const saved = JSON.parse(JSON.stringify(first.snapshot()));
  const second = api.Match.restore(registry, scenario, saved);
  while (second.stepEvidence(seats)) decisions++;

  const log = second.log;
  const replayed = api.replay(registry, scenario, log);
  return {
    decisions,
    logHash: api.hashLog(log),
    restored: api.hashLog(straight.log) === api.hashLog(log),
    replayed: JSON.stringify(api.fold(log)) === JSON.stringify(replayed.state),
  };
}
