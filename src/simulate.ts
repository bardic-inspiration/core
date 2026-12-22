// Batch simulation: plays a matrix of scenarios, drivers, and seeds, verifies
// each match, and summarizes batches as plain data. Reads no clock and imports
// nothing from Node, so it runs identically in Node, a browser, or a worker.

import type { Behaviors } from './compile/behaviors.ts';
import { CompileError, RuleError, type CompileIssue, type Registry, type RuleErrorCode } from './compile/program.ts';
import { summarize, type MatchRecord } from './record.ts';
import { Match } from './runtime/match.ts';
import type { Seat } from './runtime/request.ts';
import type { Scenario } from './runtime/scenario.ts';
import { bindSeats, RandomSeat, UtilitySeat } from './runtime/seats.ts';
import { fold, type GameEvent } from './runtime/state.ts';

/** Per-seat driver overrides, in the form `bindSeats` accepts. */
export type SeatBinding = Record<string, string | Seat>;

/**
 * One driver entry in a batch:
 * - `'random'`: `RandomSeat` for every non-referee seat;
 * - a behavior's name: `UtilitySeat` for every non-referee seat;
 * - a `Seat`: that driver for every non-referee seat;
 * - a seat binding object, delegated to `bindSeats`;
 * - a function producing a seat binding object from the `Scenario`.
 */
export type DriverSpec =
  | 'random'
  | string
  | Seat
  | SeatBinding
  | ((scenario: Scenario) => SeatBinding);

export interface SimulateOptions {
  registry: Registry;
  scenarios: readonly Scenario[];
  drivers: Record<string, DriverSpec>;
  behaviors?: Behaviors;
  /** Either a count `n` (seeds `1..n`) or an explicit list of seeds. */
  seeds: number | readonly (string | number)[];
  /** Check kind invariants and log folding after each ended match. Default `true`. */
  verify?: boolean;
  /** Include the `Match` instance on each yielded `SimResult`. Default `false`. */
  keepMatch?: boolean;
}

export interface SimError {
  code: RuleErrorCode;
  message: string;
}

export interface SimResult {
  scenario: string;
  driver: string;
  seed: string | number;
  record?: MatchRecord;
  log: GameEvent[];
  match?: Match;
  failures: string[];
  error?: SimError;
}

export interface BatchSummary {
  scenario: string;
  driver: string;
  matches: number;
  failed: number;
  outcomes: Record<string, number>;
  decisions: number;
  options: { mean: number; max: number };
  intents: Record<string, number>;
  outcomeMeans: Record<string, number>;
}

const isSeat = (value: unknown): value is Seat =>
  typeof value === 'object' && value !== null && typeof (value as Seat).choose === 'function';

const sorted = <T>(record: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

/** Expands a seed count or seed list into a validated array of seeds. */
export function normalizeSeeds(seeds: number | readonly (string | number)[]): (string | number)[] {
  if (typeof seeds === 'number') {
    if (!Number.isSafeInteger(seeds) || seeds < 0) {
      throw new CompileError([{ code: 'invalid', path: 'seeds', message: `seeds count must be a non-negative integer, got ${seeds}` }]);
    }
    return Array.from({ length: seeds }, (_, index) => index + 1);
  }
  return [...seeds];
}

/** Validated, pre-resolved simulation plan shared by `simulate` and worker threads. */
export interface PreparedSimulation {
  registry: Registry;
  scenarios: readonly Scenario[];
  driverNames: string[];
  /** `seats[scenarioIndex][driverIndex]` and the matching seat-driver display names. */
  seats: Record<string, Seat>[][];
  seatDriverNames: Record<string, string>[][];
  seeds: (string | number)[];
  verify: boolean;
  keepMatch: boolean;
}

/** Validates options and resolves every `(scenario, driver)` binding before any match runs. */
export function prepareSimulation(options: SimulateOptions): PreparedSimulation {
  const issues: CompileIssue[] = [];
  let seeds: (string | number)[] = [];
  try {
    seeds = normalizeSeeds(options.seeds);
  } catch (error) {
    if (error instanceof CompileError) issues.push(...error.issues);
    else throw error;
  }

  const behaviors: Behaviors = options.behaviors ?? { registry: options.registry, sets: [], byName: new Map() };
  const driverEntries = Object.entries(options.drivers);

  // Check string driver names up front even when `scenarios` is empty.
  for (const [driverKey, spec] of driverEntries) {
    if (typeof spec === 'string' && spec !== 'random' && !behaviors.byName.has(spec)) {
      issues.push({ code: 'unknown', path: `drivers.${driverKey}`, message: `unknown behavior "${spec}"` });
    }
  }

  const seats: Record<string, Seat>[][] = [];
  const seatDriverNames: Record<string, string>[][] = [];

  for (const scenario of options.scenarios) {
    const scenarioSeats: Record<string, Seat>[] = [];
    const scenarioDriverNames: Record<string, string>[] = [];
    const nonRefereeSeats = Object.entries(scenario.doc.seats)
      .filter(([, spec]) => !spec.referee)
      .map(([id]) => id);

    for (const [driverKey, spec] of driverEntries) {
      let bound: Record<string, Seat> = {};
      if (spec === 'random') {
        bound = Object.fromEntries(nonRefereeSeats.map((id) => [id, new RandomSeat()]));
      } else if (typeof spec === 'string') {
        const behavior = behaviors.byName.get(spec);
        if (behavior) bound = Object.fromEntries(nonRefereeSeats.map((id) => [id, new UtilitySeat(behavior, { host: scenario.host })]));
      } else if (isSeat(spec)) {
        bound = Object.fromEntries(nonRefereeSeats.map((id) => [id, spec]));
      } else {
        const binding = typeof spec === 'function' ? spec(scenario) : spec;
        try {
          bound = bindSeats(scenario, behaviors, binding);
        } catch (error) {
          if (error instanceof CompileError) {
            for (const issue of error.issues) {
              issues.push({ ...issue, path: `drivers.${driverKey}.${issue.path}` });
            }
          } else {
            throw error;
          }
        }
      }
      scenarioSeats.push(bound);
      scenarioDriverNames.push(Object.fromEntries(Object.entries(bound).map(([id, seat]) => [id, seat.name ?? 'unknown'])));
    }
    seats.push(scenarioSeats);
    seatDriverNames.push(scenarioDriverNames);
  }

  if (issues.length > 0) throw new CompileError(issues);

  return {
    registry: options.registry,
    scenarios: options.scenarios,
    driverNames: driverEntries.map(([key]) => key),
    seats,
    seatDriverNames,
    seeds,
    verify: options.verify ?? true,
    keepMatch: options.keepMatch ?? false,
  };
}

/** Runs one match from a prepared plan, verifying it and capturing any `RuleError`. */
export function runPreparedMatch(
  plan: PreparedSimulation,
  scenarioIndex: number,
  driverIndex: number,
  seedIndex: number,
  keepMatch: boolean = plan.keepMatch,
): SimResult {
  const scenario = plan.scenarios[scenarioIndex];
  const driver = plan.driverNames[driverIndex];
  const seed = plan.seeds[seedIndex];
  const seats = plan.seats[scenarioIndex][driverIndex];
  const driverNames = plan.seatDriverNames[scenarioIndex][driverIndex];

  let match: Match | undefined;
  try {
    match = new Match(plan.registry, scenario, seed);
    const { log } = match.run(seats);
    const record = summarize(plan.registry, scenario, log, driverNames);
    const failures: string[] = [];
    if (plan.verify) {
      failures.push(...match.violations());
      if (JSON.stringify(fold(log)) !== JSON.stringify(match.state)) failures.push('fold');
    }
    const result: SimResult = {
      scenario: scenario.doc.scenario.id,
      driver,
      seed,
      record,
      log,
      failures,
    };
    if (keepMatch) result.match = match;
    return result;
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    const result: SimResult = {
      scenario: scenario.doc.scenario.id,
      driver,
      seed,
      log: match?.log ?? [],
      failures: [],
      error: { code: error.code, message: error.message },
    };
    if (keepMatch && match) result.match = match;
    return result;
  }
}

/**
 * Plays every scenario with every driver on every seed: scenarios in order,
 * then drivers in key order, then seeds in order. Validates all drivers before
 * playing any match; a match's failure or `RuleError` never stops the batch.
 */
export function simulate(options: SimulateOptions): Generator<SimResult> {
  const plan = prepareSimulation(options);
  return (function* run(): Generator<SimResult> {
    for (let s = 0; s < plan.scenarios.length; s++) {
      for (let d = 0; d < plan.driverNames.length; d++) {
        for (let k = 0; k < plan.seeds.length; k++) {
          yield runPreparedMatch(plan, s, d, k);
        }
      }
    }
  })();
}

/** Summarizes a batch of `SimResult`s per `(scenario, driver)` in the order they were played. */
export function aggregate(results: Iterable<SimResult>): BatchSummary[] {
  interface Bucket {
    scenario: string;
    driver: string;
    matches: number;
    failed: number;
    recorded: number;
    outcomes: Record<string, number>;
    decisions: number;
    optionsMeanSum: number;
    optionsMax: number;
    intents: Record<string, number>;
    outcomeSums: Record<string, number>;
    outcomeCounts: Record<string, number>;
  }

  const buckets = new Map<string, Bucket>();
  for (const result of results) {
    const key = `${result.scenario}\u0000${result.driver}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        scenario: result.scenario,
        driver: result.driver,
        matches: 0,
        failed: 0,
        recorded: 0,
        outcomes: {},
        decisions: 0,
        optionsMeanSum: 0,
        optionsMax: 0,
        intents: {},
        outcomeSums: {},
        outcomeCounts: {},
      };
      buckets.set(key, bucket);
    }
    bucket.matches += 1;
    if (result.failures.length > 0 || result.error !== undefined) bucket.failed += 1;
    if (!result.record) continue;

    bucket.recorded += 1;
    const outcome = result.record.outcome;
    const parts: string[] = [];
    if ('result' in outcome && outcome.result !== undefined && outcome.result !== null) parts.push(String(outcome.result));
    if ('winner' in outcome && outcome.winner !== undefined && outcome.winner !== null) parts.push(String(outcome.winner));
    const label = parts.length > 0 ? parts.join(': ') : 'unknown';
    bucket.outcomes[label] = (bucket.outcomes[label] ?? 0) + 1;

    bucket.decisions += result.record.decisions;
    bucket.optionsMeanSum += result.record.options.mean;
    bucket.optionsMax = Math.max(bucket.optionsMax, result.record.options.max);

    for (const seat of Object.values(result.record.seats)) {
      for (const [intent, count] of Object.entries(seat.intents)) {
        bucket.intents[intent] = (bucket.intents[intent] ?? 0) + count;
      }
    }

    for (const [field, value] of Object.entries(outcome)) {
      if (field === 'result' || field === 'winner') continue;
      if (typeof value === 'number' && Number.isFinite(value)) {
        bucket.outcomeSums[field] = (bucket.outcomeSums[field] ?? 0) + value;
        bucket.outcomeCounts[field] = (bucket.outcomeCounts[field] ?? 0) + 1;
      }
    }
  }

  return [...buckets.values()].map((bucket) => ({
    scenario: bucket.scenario,
    driver: bucket.driver,
    matches: bucket.matches,
    failed: bucket.failed,
    outcomes: sorted(bucket.outcomes),
    decisions: bucket.recorded === 0 ? 0 : bucket.decisions / bucket.recorded,
    options: {
      mean: bucket.recorded === 0 ? 0 : bucket.optionsMeanSum / bucket.recorded,
      max: bucket.optionsMax,
    },
    intents: sorted(bucket.intents),
    outcomeMeans: sorted(
      Object.fromEntries(
        Object.keys(bucket.outcomeSums).map((field) => [field, bucket.outcomeSums[field] / bucket.outcomeCounts[field]]),
      ),
    ),
  }));
}
