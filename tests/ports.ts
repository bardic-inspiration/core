// Compares a staged port with the format 3 ruleset it came from, over a range of seeds, in lockstep: both
// matches are offered the same position and choose the same option by index, so a difference is a difference in
// the rules and not in the drivers. Test-only (docs/format.md "The staged project").

import { join } from 'node:path';
import { Match, type GameEvent, type Option } from '../src/index.ts';
import { loadProject } from '../src/node.ts';
import { RULESETS_DIR } from '../scripts/measure.ts';
import { loadProject4, STAGED_DIR } from '../scripts/staged.ts';

export interface Played {
  /** The options offered at each decision, with the seat that decided. */
  offers: { seat: string; options: readonly Option[] }[];
  /** The index chosen at each decision. */
  chosen: number[];
  log: GameEvent[];
  outcome: unknown;
}

/** Which option a decision takes, from nothing but its place in the match, so both formats take the same. */
export const pickAt = (seed: number, decision: number, count: number): number => {
  let h = (Math.imul(seed + 1, 2654435761) ^ Math.imul(decision + 1, 40503)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) % count;
};

/** Takes option `index`, and for a ranged option a value in each range drawn by `pickAt` from the same place, so both formats take the same. */
export function submitAt(match: Match, option: Option, index: number, seed: number, decision: number): void {
  if (!option.ranges) return match.submit(index);
  const values: Record<string, number> = {};
  Object.entries(option.ranges).forEach(([name, range], at) => {
    const steps = Math.floor((range.max - range.min) / (range.step ?? 1));
    values[name] = range.min + pickAt(seed + 11 + at, decision, steps + 1) * (range.step ?? 1);
  });
  match.submit(index, values);
}

/** Plays a match to its end by `pickAt`, in either format. */
export function playByIndex(match: Match, seed: number, staged: boolean): Played {
  const offers: Played['offers'] = [];
  const chosen: number[] = [];
  for (let decision = match.advance(); decision; decision = match.advance()) {
    const options = staged ? match.evidenceRequest().options : match.request().options;
    offers.push({ seat: decision.seat, options: structuredClone(options) });
    const index = pickAt(seed, chosen.length, options.length);
    chosen.push(index);
    submitAt(match, options[index], index, seed, chosen.length - 1);
  }
  return { offers, chosen, log: match.log, outcome: match.state.ended };
}

export interface Pair {
  shipped: ReturnType<typeof loadProject>;
  port: ReturnType<typeof loadProject4>;
}

/** A ruleset as it ships and as it is staged. */
export function pairOf(ruleset: string): Pair {
  return {
    shipped: loadProject(join(RULESETS_DIR, ruleset), { behaviorSets: ['default'] }),
    port: loadProject4(join(STAGED_DIR, 'rulesets', ruleset)),
  };
}

const played = new Map<string, { was: Played; now: Played }>();

/** Plays one scenario of a pair from one seed in both formats, once. */
export function playBoth(pair: Pair, scenario: string, seed: number): { was: Played; now: Played } {
  const key = `${pair.port.registry.id}/${scenario}/${seed}`;
  if (!played.has(key)) played.set(key, playOnce(pair, scenario, seed));
  return played.get(key)!;
}

function playOnce(pair: Pair, scenario: string, seed: number): { was: Played; now: Played } {
  return {
    was: playByIndex(new Match(pair.shipped.registry, pair.shipped.scenarios[scenario], seed), seed, false),
    now: playByIndex(new Match(pair.port.registry, pair.port.scenarios[scenario], seed), seed, true),
  };
}

/** The log entries of one type, without where they fell (`seq`, and the `cause` that points at one) or whatever else is dropped. */
export const entriesOf = (log: GameEvent[], type: string, drop: string[] = []): unknown[] =>
  log.filter((event) => event.t === type).map((event) => {
    const { seq: _seq, cause: _cause, ...rest } = event as GameEvent & { seq?: number; cause?: number };
    for (const key of drop) delete (rest as Record<string, unknown>)[key];
    return rest;
  });

export interface Lockstep {
  /** How many decisions both matches took before they ended or differed. */
  decisions: number;
  /** The first decision whose seat or offered options differ, with both. Null when none does. */
  difference: { at: number; was: unknown; now: unknown } | null;
  /** Which intents were taken, by name. */
  taken: Record<string, number>;
  /** The two logs at the end. */
  logs: { was: GameEvent[]; now: GameEvent[] };
}

/**
 * Plays a pair of matches in lockstep, both taking the option at the same index, and stops at the first decision
 * where the seat or the options offered differ. Ids that each format gives an entity it creates (format 3 counts every
 * creation, format 4 each kind's own) are compared by creation order, and `ignore` names the params one side lacks.
 * Prefers an intent other than `avoid` seven times in eight, so a game that would idle away does not. With `unordered`,
 * the two offers are compared as sets and the option taken is the same one of the offer sorted by its own text, for a
 * port that lists the same moves in another order (contacts, which come in key order).
 */
export function lockstep(pair: Pair, scenario: string, seed: number, options: { ignore?: string[]; avoid?: string; limit?: number; unordered?: boolean; each?: (at: { was: Match; now: Match; decision: number; seat: string; agent: string; leftOrder: number[]; rightOrder: number[] }) => void } = {}): Lockstep {
  const was = new Match(pair.shipped.registry, pair.shipped.scenarios[scenario], seed);
  const now = new Match(pair.port.registry, pair.port.scenarios[scenario], seed);
  const idsWas: string[] = [];
  const idsNow: string[] = [];
  const created = (log: GameEvent[], ids: string[]) => { for (const event of log) if (event.t === 'create' && !ids.includes(event.id)) ids.push(event.id); };
  const taken: Record<string, number> = {};
  let decisions = 0;
  for (;;) {
    const a = was.advance();
    const b = now.advance();
    if (!a || !b) {
      return { decisions, difference: !a && !b ? null : { at: decisions, was: a?.options, now: b?.options }, taken, logs: { was: was.log, now: now.log } };
    }
    created(was.log, idsWas);
    created(now.log, idsNow);
    const names = new Map(idsNow.map((id, at) => [id, idsWas[at]]));
    const offered = (list: readonly Option[], rename: Map<string, string>) => list.map((option) => JSON.parse(JSON.stringify(
      { intent: option.intent, params: Object.fromEntries(Object.entries(option.params).filter(([key]) => !(options.ignore ?? []).includes(key))), ranges: option.ranges },
      (_key, value) => (typeof value === 'string' && rename.has(value) ? rename.get(value) : value),
    )));
    const left = offered(was.request().options, new Map());
    const right = offered(now.evidenceRequest().options, names);
    // The order each side takes its options in: as offered, or by their own text.
    const order = (list: unknown[]): number[] => {
      const at = list.map((_option, index) => index);
      return options.unordered ? at.sort((x, y) => (JSON.stringify(list[x]) < JSON.stringify(list[y]) ? -1 : JSON.stringify(list[x]) > JSON.stringify(list[y]) ? 1 : x - y)) : at;
    };
    const [leftOrder, rightOrder] = [order(left), order(right)];
    if (a.seat !== b.seat || JSON.stringify(leftOrder.map((at) => left[at])) !== JSON.stringify(rightOrder.map((at) => right[at]))) {
      return { decisions, difference: { at: decisions, was: { seat: a.seat, options: leftOrder.map((at) => left[at]) }, now: { seat: b.seat, options: rightOrder.map((at) => right[at]) } }, taken, logs: { was: was.log, now: now.log } };
    }
    options.each?.({ was, now, decision: decisions, seat: a.seat, agent: b.agent, leftOrder, rightOrder });
    let place = pickAt(seed, decisions, left.length);
    if (options.avoid && pickAt(seed + 7, decisions, 8) !== 0) {
      const others = leftOrder.flatMap((at, rank) => (left[at].intent === options.avoid ? [] : [rank]));
      if (others.length > 0) place = others[pickAt(seed, decisions, others.length)];
    }
    const [indexWas, indexNow] = [leftOrder[place], rightOrder[place]];
    taken[left[indexWas].intent] = (taken[left[indexWas].intent] ?? 0) + 1;
    submitAt(was, was.request().options[indexWas], indexWas, seed, decisions);
    submitAt(now, now.evidenceRequest().options[indexNow], indexNow, seed, decisions);
    decisions++;
    if (options.limit !== undefined && decisions >= options.limit) {
      return { decisions, difference: null, taken, logs: { was: was.log, now: now.log } };
    }
  }
}
