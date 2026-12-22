// Replay and forking. A log holds everything that came from outside the
// rules: each seat's decisions, and a referee's changes. Replaying puts
// those back through the rules and checks that the rules answer as the log
// says they did, entry for entry. A fork is a replay that stops at a
// decision and hands the match back there, so a different choice can be
// made.

import { versionSatisfies } from '../compile/layers.ts';
import { RuleError, type Registry } from '../compile/program.ts';
import { canonicalJson, hashMap, hashScenario } from '../hash.ts';
import { dialectOf, publicDialect } from '../validate.ts';
import { CORE_VERSION } from '../version.ts';
import type { CoverageTracker } from './coverage.ts';
import { Match, type Authored, type Option, type Snapshot } from './match.ts';
import type { Scenario } from './scenario.ts';
import type { GameEvent } from './state.ts';

export interface ReplayOptions {
  /** Stop once the match's log holds this many entries: the `seq` of the entry that would come next. Absent: replay the whole log. */
  until?: number;
  /** A snapshot taken earlier in this same log, to start from instead of the beginning. */
  from?: Snapshot;
  /** Passive rule coverage tracker; accumulates across replays without altering play. */
  coverage?: CoverageTracker;
  /** Ignore `t: 'perceive'` entries when comparing against the log, so a stripped log replays entry for entry. */
  ignorePerception?: boolean;
}

/** Returns a copy of `log` with all `t: 'perceive'` entries removed. */
export function stripPerception(log: readonly GameEvent[]): GameEvent[] {
  return log.filter((entry) => entry.t !== 'perceive');
}

const same = (a: unknown, b: unknown) => canonicalJson(a) === canonicalJson(b);
const sameIgnoringSeq = (a: GameEvent, b: GameEvent) => {
  const { seq: _sa, cause: ca, ...restA } = a;
  const { seq: _sb, cause: cb, ...restB } = b;
  return (ca !== undefined) === (cb !== undefined) && same(restA, restB);
};
const sameOption = (option: Option, event: { intent: string; params: Record<string, unknown>; ranged?: true }) => {
  if (option.intent !== event.intent) return false;
  if (!option.ranges) return !event.ranged && same(option.params, event.params);
  const discreteKeys = Object.keys(option.params);
  const rangeKeys = Object.keys(option.ranges);
  if (Object.keys(event.params).length !== discreteKeys.length + rangeKeys.length) return false;
  if (!discreteKeys.every((k) => Object.hasOwn(event.params, k) && same(option.params[k], event.params[k]))) return false;
  return rangeKeys.every((k) => Object.hasOwn(event.params, k) && typeof event.params[k] === 'number');
};

/** The change a referee authored, read back from the entry it left in the log. */
function authored(event: GameEvent): Authored {
  switch (event.t) {
    case 'create': return { create: { kind: event.kind, id: event.id, fields: event.fields } };
    case 'set': return { set: { id: event.id, field: event.field, key: event.key, value: event.value } };
    case 'destroy': return { destroy: event.id };
    case 'ground': return { ground: { at: event.at, layer: event.layer, value: event.value } };
    case 'link': return { link: { rel: event.rel, from: event.from, to: event.to } };
    case 'unlink': return { unlink: { rel: event.rel, from: event.from, to: event.to } };
    default: throw new RuleError('diverged', `entry ${event.seq} (${event.t}) is not a change a referee can author`);
  }
}

/**
 * Compares `log[0]` against the running environment. Throws `RuleError('diverged')`
 * naming every incompatible field; returns any compatible version differences so a
 * later divergence can name them too.
 */
function checkMetadata(
  registry: Registry,
  scenario: Scenario,
  first: Extract<GameEvent, { t: 'seed' }>,
): string[] {
  const incompatible: string[] = [];
  const versionDiffs: string[] = [];

  if (typeof first.seed !== 'string') {
    incompatible.push(`seed (log has ${JSON.stringify(first.seed)})`);
  }
  const format = dialectOf(registry).format;
  if (first.format !== format) {
    incompatible.push(`format (log has ${first.format}, running ${format})`);
  }
  if (typeof first.core !== 'string' || !versionSatisfies(CORE_VERSION, first.core)) {
    incompatible.push(`core (log has ${first.core}, running ${CORE_VERSION})`);
  } else if (first.core !== CORE_VERSION) {
    versionDiffs.push(`core (log has ${first.core}, running ${CORE_VERSION})`);
  }

  if (first.ruleset?.id !== registry.id) {
    incompatible.push(`ruleset.id (log has ${first.ruleset?.id}, running ${registry.id})`);
  }
  if (typeof first.ruleset?.version !== 'string' || !versionSatisfies(registry.version, first.ruleset.version)) {
    incompatible.push(`ruleset.version (log has ${first.ruleset?.version}, running ${registry.version})`);
  } else if (first.ruleset.version !== registry.version) {
    versionDiffs.push(`ruleset.version (log has ${first.ruleset.version}, running ${registry.version})`);
  }

  const runningExts = registry.layers.slice(1);
  if (!Array.isArray(first.extensions)) {
    incompatible.push(`extensions (log has ${JSON.stringify(first.extensions)}, running [${runningExts.map((ext) => ext.id).join(', ')}])`);
  } else {
    const loggedExts = first.extensions;
    const validShapes = loggedExts.every((ext) => typeof ext === 'object' && ext !== null && typeof ext.id === 'string');
    if (!validShapes) {
      incompatible.push('extensions (log has malformed extension entry)');
    } else {
      const loggedIds = loggedExts.map((ext) => ext.id);
      const runningIds = runningExts.map((ext) => ext.id);
      if (loggedIds.length !== runningIds.length || loggedIds.some((id, i) => id !== runningIds[i])) {
        incompatible.push(`extensions (log has [${loggedIds.join(', ')}], running [${runningIds.join(', ')}])`);
      } else {
        for (let i = 0; i < runningExts.length; i++) {
          const logged = loggedExts[i];
          const running = runningExts[i];
          if (typeof logged.version !== 'string' || !versionSatisfies(running.version, logged.version)) {
            incompatible.push(`extensions.${running.id}.version (log has ${logged.version}, running ${running.version})`);
          } else if (logged.version !== running.version) {
            versionDiffs.push(`extensions.${running.id}.version (log has ${logged.version}, running ${running.version})`);
          }
        }
      }
    }
  }

  const runningMapHash = scenario.map ? hashMap(scenario.map) : null;
  if (first.mapHash !== runningMapHash) {
    incompatible.push(`mapHash (log has ${first.mapHash}, running ${runningMapHash})`);
  }

  const runningScenarioHash = hashScenario(scenario);
  if (first.scenarioHash !== runningScenarioHash) {
    incompatible.push(`scenarioHash (log has ${first.scenarioHash}, running ${runningScenarioHash})`);
  }

  if (incompatible.length > 0) {
    throw new RuleError('diverged', `the log differs at entry 0: incompatible log metadata: ${incompatible.join('; ')}`);
  }
  return versionDiffs;
}

/**
 * Replays a log through the rules: every decision is chosen again, and every
 * referee change and ruling is made again, each where the log has it. The
 * match that comes back has that log. If the rules would now write anything
 * else, or a recorded decision is no longer legal, it is an error naming the
 * entry: the rules or the log changed.
 */
export interface ForkOptions {
  /** A snapshot taken earlier in this same log, to start from instead of the beginning. */
  from?: Snapshot;
  /** FIFO queue of individual die outcomes for the new branch after `seq`. */
  rolls?: number[];
}

export function replay(registry: Registry, scenario: Scenario, log: readonly GameEvent[], options: ReplayOptions = {}): Match {
  const until = options.until ?? log.length;
  const staged = dialectOf(registry) !== publicDialect;
  if (staged && options.ignorePerception === true) throw new RuleError('invalid-value', 'ignorePerception is a format 3 option: a format 4 log holds no perception to ignore');
  const ignorePerception = options.ignorePerception === true;
  if (until < 0 || until > log.length) throw new RuleError('diverged', `the log has no entry ${until}`);
  const first = log[0];
  if (first?.t !== 'seed') throw new RuleError('diverged', 'the log differs at entry 0: a log starts with its seed');
  const versionDiffs = checkMetadata(registry, scenario, first);
  const diverged = (message: string): RuleError => {
    const note = versionDiffs.length > 0 ? ` (version differences: ${versionDiffs.join('; ')})` : '';
    return new RuleError('diverged', `${message}${note}`);
  };

  const matchOptions = options.coverage ? { coverage: options.coverage } : undefined;
  const match = options.from
    ? Match.restore(registry, scenario, options.from, matchOptions)
    : new Match(registry, scenario, first.seed, matchOptions);
  const matchLen = ignorePerception ? match.log.filter((e) => e.t !== 'perceive').length : match.log.length;
  if (matchLen > until) throw diverged(`the snapshot is already past entry ${until}`);
  if (match.log[0]?.t !== 'seed' || match.log[0].seed !== first.seed || match.log[0].rng !== first.rng) {
    throw diverged(`the replay parts from the log at entry 0: the rules wrote ${JSON.stringify(match.log[0])}, the log has ${JSON.stringify(first)}`);
  }

  if (staged && !options.from) {
    // Every field of the seed entry is compared; only a compatible version may differ.
    const unversioned = (entry: Extract<GameEvent, { t: 'seed' }>) => {
      const { core: _core, ruleset, extensions, ...rest } = entry;
      return { ...rest, ruleset: { id: ruleset.id }, extensions: extensions.map(({ id }) => ({ id })) };
    };
    if (!same(unversioned(match.log[0] as Extract<GameEvent, { t: 'seed' }>), unversioned(first))) {
      throw diverged(`the replay parts from the log at entry 0: the rules wrote ${JSON.stringify(match.log[0])}, the log has ${JSON.stringify(first)}`);
    }
  }

  let checked = 1;
  let logIndex = 1;
  /** Everything the match has logged so far must be what the log holds. */
  const check = () => {
    for (; checked < match.log.length; checked++) {
      const produced = match.log[checked];
      if (ignorePerception && produced.t === 'perceive') continue;
      if (ignorePerception) {
        while (logIndex < until && log[logIndex].t === 'perceive') logIndex++;
      }
      if (logIndex >= until || !(ignorePerception ? sameIgnoringSeq(produced, log[logIndex]) : same(produced, log[logIndex]))) {
        throw diverged(`the replay parts from the log at entry ${logIndex}: the rules wrote ${JSON.stringify(produced)}, the log has ${JSON.stringify(log[logIndex] ?? null)}`);
      }
      logIndex++;
    }
  };
  check();

  match.setReplayRoll((_at, n, d) => {
    check();
    let idx = logIndex;
    if (ignorePerception) {
      while (idx < until && log[idx].t === 'perceive') idx++;
    }
    const entry = log[idx];
    if (entry?.t !== 'roll' || !entry.override) return null;
    if (entry.n !== n || entry.d !== d || !Array.isArray(entry.values) || entry.values.length !== n) {
      throw diverged(`override roll at entry ${idx} expects ${n}d${d}, log has ${JSON.stringify(entry)}`);
    }
    for (const value of entry.values) {
      if (!Number.isInteger(value) || value < 1 || value > d) {
        throw diverged(`override roll at entry ${idx} has invalid value ${value} for d${d}`);
      }
    }
    return [...entry.values];
  });

  try {
    let decision = null as ReturnType<Match['advance']>;
    while (logIndex < until) {
      if (ignorePerception && log[logIndex].t === 'perceive') {
        logIndex++;
        continue;
      }
      const at = logIndex;
      try {
        const before = match.log.length;
        const next = log[at];
        if (typeof next.by === 'string' && next.pending && !decision) {
          decision = match.advance();
          if (!decision && match.log.length === before) throw diverged(`the match ended, but the log goes on at entry ${at}`);
        } else if (typeof next.by === 'string' && next.t === 'intent') {
          match.adjudicate(next.by, next.agent, next.intent, next.params);
          decision = null;
        } else if (typeof next.by === 'string') {
          // One call to `author` is one run of entries by the same referee with the same pending state.
          let end = at;
          while (
            end < until
            && log[end].by === next.by
            && log[end].t !== 'intent'
            && Boolean(log[end].pending) === Boolean(next.pending)
          ) end++;
          match.author(next.by, log.slice(at, end).map(authored));
          decision = null;
        } else if (decision) {
          if (next.t !== 'intent') throw diverged(`the replay parts from the log at entry ${at}: seat "${decision.seat}" is to decide, the log has ${JSON.stringify(next)}`);
          const index = next.seat === decision.seat && next.agent === decision.agent
            ? decision.options.findIndex((option) => sameOption(option, next))
            : -1;
          if (index < 0) throw diverged(`the log differs at entry ${at}: the decision ${next.intent} is not legal here`);
          const option = decision.options[index];
          const values = option.ranges
            ? Object.fromEntries(Object.keys(option.ranges).map((k) => [k, next.params[k] as number]))
            : undefined;
          match.submit(index, values, next.rng);
          decision = null;
        } else {
          decision = match.advance();
          if (!decision && match.log.length === before) throw diverged(`the match ended, but the log goes on at entry ${at}`);
        }
        check();
      } catch (error) {
        // In format 4 an entry the rules refuse, or that is malformed, is an entry that differs.
        if (!staged || (error instanceof RuleError && error.code === 'diverged')) throw error;
        throw diverged(`the log differs at entry ${at}: the rules refuse it (${error instanceof Error ? error.message : String(error)})`);
      }
    }
  } finally {
    match.setReplayRoll(null);
  }
  return match;
}

/**
 * The match as it stood when the decision at `seq` was about to be made:
 * call `advance` for the decision, and choose differently. Every seat's
 * stream stands where it stood then, so choosing the same again plays out
 * the same match. `options.from` starts from a snapshot of the same log.
 */
export function fork(registry: Registry, scenario: Scenario, log: readonly GameEvent[], seq: number, options: ForkOptions = {}): Match {
  if (log[seq]?.t !== 'intent') throw new RuleError('diverged', `entry ${seq} is not a decision; a match forks only where a seat or a referee chose`);
  const match = replay(registry, scenario, log, { until: seq, from: options.from });
  if (options.rolls) match.setRollOverrides(options.rolls);
  return match;
}
