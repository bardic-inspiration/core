// Runs one match four ways and compares them: live, restored at each decision through JSON, forked at each decision
// with the original choices, and replayed from its log. Each must give the same log, state, evidence, outcome and
// ends, in the same order, or the same stop (docs/api.md "Replay and forks", "Snapshots").
// Test-only: core exports none of this. It imports only what the package exports.

import { fork, Match, replay, RuleError, type Decision, type Registry, type Scenario } from '../src/index.ts';
import { captureDecision } from './experience.ts';

export interface Choice {
  index: number;
  values?: Record<string, number>;
}

export interface Reconstruction {
  /** The choices the live run made, in order. */
  choices: Choice[];
  /** How many decisions were restored and forked, each both ways. */
  points: number;
  /** The live run, to assert about. */
  live: Signature;
}

export interface Options {
  /** What the live run chooses at its `n`th decision. Default: a fixed spread over the options, and a range's minimum. */
  pick?: (decision: Decision, n: number) => Choice;
  /** Stop the live run after this many decisions, for a match too long to run whole. Default 40. */
  limit?: number;
  /** Restore and fork at no more than this many decisions, spread over the run, always the first and last. Default 8. */
  points?: number;
  /** Dice for the live run. */
  rolls?: number[];
}

/** Everything one run gives, as plain data, from the decision it started at. */
export interface Signature {
  log: unknown;
  state: unknown;
  evidence: unknown;
  outcome: unknown;
  ends: unknown;
  /** What each decision after the start was offered, in full. */
  requests: unknown[];
  /** The rule error that stopped the run, if one did. */
  stopped: string | null;
}

const evidenceOf = (match: Match, registry: Registry) =>
  Object.entries(match.state.entities)
    .filter(([, entity]) => registry.kinds.get(entity.kind)?.agent)
    .map(([id]) => [id, match.experience(id)]);

const signature = (match: Match, registry: Registry, requests: unknown[], stopped: string | null): Signature =>
  structuredClone({
    log: match.log, state: match.state, evidence: evidenceOf(match, registry), outcome: match.outcome,
    ends: match.log.filter((entry) => entry.t === 'end'), requests, stopped,
  });

/** Plays `match` from its next decision using the recorded choices, recording what it was offered. */
function finish(match: Match, registry: Registry, choices: readonly Choice[], from: number): Signature {
  const requests: unknown[] = [];
  let stopped: string | null = null;
  try {
    for (let n = from; n < choices.length; n++) {
      if (!match.advance()) break;
      requests.push(captureDecision(match).request);
      match.submit(choices[n].index, choices[n].values);
    }
    match.advance();
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    stopped = `${error.code}: ${error.message}`;
  }
  return signature(match, registry, requests, stopped);
}

const minimums = (ranges: Readonly<Record<string, { min: number }>>): Record<string, number> =>
  Object.fromEntries(Object.entries(ranges).map(([name, range]) => [name, range.min]));

const spread = (decision: Decision, n: number): Choice => {
  const index = (n * 5 + 2) % decision.options.length;
  const ranges = decision.options[index].ranges;
  return ranges ? { index, values: minimums(ranges) } : { index };
};

/**
 * Plays the live run, then rebuilds it from every sampled decision and from the log, and throws at the first
 * difference, naming the way and the decision. Returns what the live run was, for the test to assert about.
 */
export function reconstruct(registry: Registry, scenario: Scenario, seed: string | number, options: Options = {}): Reconstruction {
  const pick = options.pick ?? spread;
  const limit = options.limit ?? 40;
  const match = new Match(registry, scenario, seed, options.rolls ? { rolls: options.rolls } : undefined);
  const choices: Choice[] = [];
  const at: { snapshot: string; seq: number }[] = [];
  const requests: unknown[] = [];
  let stopped: string | null = null;
  try {
    for (let n = 0; n < limit; n++) {
      const decision = match.advance();
      if (!decision) break;
      const choice = pick(decision, n);
      const before = match.log.length;
      const snapshot = JSON.stringify(match.snapshot());
      requests.push(captureDecision(match).request);
      match.submit(choice.index, choice.values);
      choices.push(choice);
      at.push({ snapshot, seq: match.log.findIndex((entry, seq) => seq >= before && entry.t === 'intent') });
    }
    match.advance();
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    stopped = `${error.code}: ${error.message}`;
  }
  const live = signature(match, registry, requests, stopped);

  const want = Math.min(options.points ?? 8, at.length);
  const sampled = Array.from(new Set(Array.from({ length: want }, (_, i) => Math.round((i * (at.length - 1)) / Math.max(1, want - 1)))));
  const same = (way: string, n: number | null, got: Signature, wanted: Signature) => {
    for (const key of Object.keys(wanted) as (keyof Signature)[]) {
      if (JSON.stringify(got[key]) !== JSON.stringify(wanted[key])) {
        throw new Error(`${way}${n === null ? '' : ` at decision ${n}`} differs from the live run in its ${key}`);
      }
    }
  };
  for (const n of sampled) {
    const restored = Match.restore(registry, scenario, JSON.parse(at[n].snapshot));
    same('restoring', n, finish(restored, registry, choices, n), { ...live, requests: requests.slice(n) });
    // Every decision taken writes its intent entry, so a decision with none is a fork that could not be made.
    if (at[n].seq < 0) throw new Error(`forking at decision ${n} is not possible: the log has no intent entry after it`);
    const forked = fork(registry, scenario, live.log as never, at[n].seq);
    same('forking', n, finish(forked, registry, choices, n), { ...live, requests: requests.slice(n) });
  }
  if (stopped === null || match.snapshot().stopped) {
    // A match a failed check stopped replays to the same stop, which every later step raises.
    const replayed = replay(registry, scenario, match.log);
    let raised: string | null = null;
    if (stopped !== null) {
      try { replayed.advance(); } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        raised = `${error.code}: ${error.message}`;
      }
    }
    same('replaying', null, signature(replayed, registry, requests, raised), live);
  } else {
    // Any other rule error ends the log where the rules refused to go on, so its replay is refused there for the same reason.
    let refused: unknown = null;
    try { replay(registry, scenario, match.log); } catch (error) { refused = error; }
    const reason = stopped.slice(stopped.indexOf(': ') + 2);
    if (!(refused instanceof RuleError) || refused.code !== 'diverged' || !refused.message.includes(reason)) {
      throw new Error(`replaying differs from the live run in its stop: ${refused instanceof Error ? refused.message : 'it was not refused'}`);
    }
  }
  return { choices, points: sampled.length, live };
}
