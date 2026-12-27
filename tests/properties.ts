// What a behavior set is held to (docs/decisions.md "What scoring is held to"): the thresholds, and what is worked out
// from matches to hold it to them. The tests of both sets read these, and so does scripts/properties.ts.

import { analyzeMatches, bindSeats, Match, UtilitySeat, type AnalyzedMatch, type Behaviors, type Registry, type Scenario, type TermDominance } from '../src/index.ts';

export const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);

export const LIMITS = {
  /** How much more often the higher-scored of two options is chosen, under `weighted`. */
  gap: 0.1,
  /** How far apart two profiles' intent frequencies are, summed over the intents. */
  apart: 0.25,
  /** How much lower the Brier score is of an agent that is told more. */
  brier: 0.05,
  /** The most of an intent's variance that one of its terms may hold. */
  share: 0.9,
} as const;

// ---- Probability response ---------------------------------------------------------------------------------------

/** How often the options of a drawn decision were chosen. Those that tie share a rank, from 0 for the highest score. */
export interface Draws {
  /** Every two options of one decision with different scores: how many there were, and how often each of the two was chosen. */
  pairs: number;
  higher: number;
  lower: number;
  /** For each rank, over the decisions that had an option of the next too: how often one of its options was chosen, and one of the next. */
  ranks: { decisions: number; higher: number; lower: number }[];
}

export const noDraws = (): Draws => ({ pairs: 0, higher: 0, lower: 0, ranks: [] });

/** Adds one decision under `weighted` to `draws`: the scores of its options, and which was chosen. Only the first `top` can be. */
export function countDraw(draws: Draws, scores: readonly number[], chosen: number, top: number): void {
  // The draw keeps the options that come first when they are sorted by score, then by index.
  const kept = scores.map((score, index) => ({ score, index })).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, top);
  kept.forEach((one, at) => {
    for (const other of kept.slice(at + 1)) {
      if (!(other.score < one.score)) continue;
      draws.pairs += 1;
      if (one.index === chosen) draws.higher += 1;
      if (other.index === chosen) draws.lower += 1;
    }
  });
  const levels = [...new Set(kept.map(({ score }) => score))];
  const share = (level: number) => (scores[chosen] === level ? 1 / kept.filter(({ score }) => score === level).length : 0);
  for (let rank = 0; rank + 1 < levels.length; rank++) {
    const found = (draws.ranks[rank] ??= { decisions: 0, higher: 0, lower: 0 });
    found.decisions += 1;
    found.higher += share(levels[rank]);
    found.lower += share(levels[rank + 1]);
  }
}

/** How much more often the higher-scored of two options was chosen than the lower. */
export const gapOf = ({ pairs, higher, lower }: Pick<Draws, 'pairs' | 'higher' | 'lower'>): number => (higher - lower) / pairs;

/** Plays a match, counting what each seat with a `weighted` behavior draws. */
export function playCounting(registry: Registry, scenario: Scenario, behaviors: Behaviors, seed: number, draws: Draws): AnalyzedMatch {
  const match = new Match(registry, scenario, seed);
  const seats = bindSeats(scenario, behaviors);
  for (let decision = match.advance(); decision; decision = match.advance()) {
    const seat = seats[decision.seat];
    const select = seat instanceof UtilitySeat ? seat.behavior.select : undefined;
    const scores = select?.mode === 'weighted' ? match.explainChoice((seat as UtilitySeat).behavior).options.map(({ score }) => score) : null;
    const choice = seat.choose(match.request());
    const { index, values } = typeof choice === 'number' ? { index: choice, values: undefined } : choice;
    if (scores && select?.mode === 'weighted') countDraw(draws, scores, index, select.top ?? scores.length);
    match.submit(index, values);
  }
  return { scenario, log: match.log };
}

// ---- Profile differentiation ------------------------------------------------------------------------------------

export type Counts = Record<string, number>;

export const addCounts = (into: Counts, from: Counts): Counts => {
  for (const [intent, times] of Object.entries(from)) into[intent] = (into[intent] ?? 0) + times;
  return into;
};

/** How often each intent was chosen from the seats of a match that `holds` picks. */
export function countIntents({ log }: AnalyzedMatch, holds: (seat: string) => boolean): Counts {
  const counts: Counts = {};
  for (const event of log) if (event.t === 'intent' && holds(event.seat)) counts[event.intent] = (counts[event.intent] ?? 0) + 1;
  return counts;
}

/** What fraction of a profile's decisions chose one of the intents. */
export function frequency(counts: Counts, ...intents: string[]): number {
  return intents.reduce((sum, intent) => sum + (counts[intent] ?? 0), 0) / Object.values(counts).reduce((sum, times) => sum + times, 0);
}

/** The L1 distance between two profiles' intent frequencies, from 0 to 2. */
export function distance(a: Counts, b: Counts): number {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((sum, intent) => sum + Math.abs(frequency(a, intent) - frequency(b, intent)), 0);
}

/** Each two of the profiles, by name, and how far apart they are, the nearest first. */
export function distances(profiles: ReadonlyMap<string, Counts>): { pair: string; apart: number }[] {
  const all = [...profiles];
  return all.flatMap(([one, a], index) => all.slice(index + 1).map(([other, b]) => ({ pair: `${one}, ${other}`, apart: distance(a, b) })))
    .sort((a, b) => a.apart - b.apart);
}

// ---- Evidence improves prediction -------------------------------------------------------------------------------

/** The Brier score of the agents `group` puts under one name, over all of their predictions. */
export function briers(
  registry: Registry, matches: Iterable<AnalyzedMatch>, behaviors: Behaviors, group: (agent: string, scenario: Scenario) => string | null,
): Record<string, { predictions: number; brier: number }> {
  const groups: Record<string, { predictions: number; brier: number }> = {};
  for (const match of matches) {
    for (const { agent, predictions, brier } of analyzeMatches(registry, [match], behaviors).prediction) {
      const name = group(agent, match.scenario);
      if (name === null) continue;
      const found = (groups[name] ??= { predictions: 0, brier: 0 });
      found.brier = (found.brier * found.predictions + brier * predictions) / (found.predictions + predictions);
      found.predictions += predictions;
    }
  }
  return groups;
}

// ---- No dominance or ignored-info failure -----------------------------------------------------------------------

const nameOf = ({ behavior, intent, term }: TermDominance) => `${behavior}.${intent}.${term}`;

/** The terms that decide an intent of several terms alone, and those that never move the score of one that was offered. */
export function faults(dominance: readonly TermDominance[]): { dominant: string[]; idle: string[] } {
  const several = (one: TermDominance) => dominance.some((other) => other !== one && other.behavior === one.behavior && other.intent === one.intent);
  return {
    dominant: dominance.filter((term) => several(term) && term.varianceShare > LIMITS.share).map(nameOf),
    idle: dominance.filter((term) => term.varianceShare === 0).map(nameOf),
  };
}
