// Whether a behavior's settings matter (docs/decisions.md "Measuring"). Each log is replayed, and at every
// decision of a seat bound to a behavior, that behavior is asked how it scores the offer. It works after play:
// nothing here reaches a driver, and the only drawing is the replay's own, from the log.

import type { BehaviorSpec, Registry } from '../compile/program.ts';
import type { Behaviors } from '../compile/behaviors.ts';
import { ln, pow } from '../lib/math.ts';
import { combineTerms, finiteScore } from '../lib/score.ts';
import type { ChoiceExplanation, Decision, Match, OptionScore } from './match.ts';
import type { Predictions } from './predict.ts';
import { replayVisiting } from './replay.ts';
import type { Scenario } from './scenario.ts';
import { bindSeats, selectionWeights, UtilitySeat } from './seats.ts';
import type { GameEvent } from './state.ts';

/** One match to analyze: the scenario it was played on, and its log. */
export interface AnalyzedMatch {
  scenario: Scenario;
  log: readonly GameEvent[];
}

export interface AnalyzeOptions {
  /** The behavior each seat is analyzed under, by name. A seat not named takes the one its scenario names. */
  bind?: Record<string, string>;
}

export interface IgnoredTerm {
  behavior: string;
  intent: string;
  term: string;
}

/** How much one term of one intent mattered. */
export interface TermDominance extends IgnoredTerm {
  /** The decisions that offered the intent. */
  decisions: number;
  /** The fraction of them whose top options change without the term. */
  flipRate: number;
  /** How far the intent's scores move when the term is held at its mean, as a fraction of 1 over the intent's terms. */
  varianceShare: number;
}

/** How well one agent, deciding by one behavior, predicted what others did next. */
export interface PredictionScore {
  behavior: string;
  agent: string;
  /** How many predictions were followed by an action of their target. */
  predictions: number;
  /** The mean Brier score, in [0, 2]; lower is better. */
  brier: number;
  /** The fraction whose likeliest intent was the one taken. */
  accuracy: number;
}

export interface MatchAnalysis {
  /** The decisions analyzed: those of a seat bound to a behavior. */
  decisions: number;
  dominance: TermDominance[];
  /** Terms with a `flipRate` of 0 and a `varianceShare` under 0.01. */
  ignored: IgnoredTerm[];
  /** The mean entropy, in nats, of the draw each behavior's `select` makes among the options. */
  optionEntropy: number;
  prediction: PredictionScore[];
}

const IGNORED_SHARE = 0.01;

/**
 * Sums over an intent's options, from which `spreadOf` works out how far a term moves their scores. An option's score
 * is `rest + part` under `sum` and `rest * part` under `product`, `part` being the term's; `slope` is how much of a
 * change in `part` reaches the score. Each decision weighs 1, shared by its options.
 */
interface Spread {
  weight: number;
  part: number;
  slope2: number;
  slope2Part: number;
  slope2Part2: number;
  min: number;
  max: number;
}

interface TermTally extends IgnoredTerm {
  decisions: number;
  flips: number;
  /** Over the decisions that offered another intent too, where the level of this one's scores matters. */
  across: Spread;
  /** The mean squares of the decisions that offered no other, each about its own mean. */
  within: number;
}

interface PredictionTally {
  behavior: string;
  agent: string;
  predictions: number;
  brier: number;
  hits: number;
}

interface Tally {
  decisions: number;
  entropy: number;
  terms: Map<string, TermTally>;
  predictions: Map<string, PredictionTally>;
}

const noSpread = (): Spread => ({ weight: 0, part: 0, slope2: 0, slope2Part: 0, slope2Part2: 0, min: Infinity, max: -Infinity });

/** The sum of the squared changes to the scores when `part` is put at its mean. Exactly 0 when it never varies. */
function spreadOf({ weight, part, slope2, slope2Part, slope2Part2, min, max }: Spread): number {
  if (!(min < max)) return 0;
  const mean = part / weight;
  return Math.max(0, slope2Part2 - 2 * mean * slope2Part + mean * mean * slope2);
}

/** Adds one option to a term's sums. */
function addOption(spread: Spread, { combine, terms, goals }: OptionScore, term: string, weight: number): void {
  const total = terms.reduce((sum, t) => sum + t.weight, 0);
  const partOf = (t: OptionScore['terms'][number]) => (combine === 'sum' ? t.weight * t.curved : total === 0 ? 0 : pow(t.curved, t.weight / total));
  const part = partOf(terms.find((t) => t.name === term)!);
  const others = combine === 'sum' ? 1 : terms.reduce((rest, t) => (t.name === term ? rest : rest * partOf(t)), 1);
  const slope = goals.reduce((scaled, goal) => (goal.active ? scaled * goal.factor : scaled), others);
  spread.weight += weight;
  spread.part += weight * part;
  spread.slope2 += weight * slope * slope;
  spread.slope2Part += weight * slope * slope * part;
  spread.slope2Part2 += weight * slope * slope * part * part;
  spread.min = Math.min(spread.min, part);
  spread.max = Math.max(spread.max, part);
}

/** An option's score with the term left out, its weight with it. */
function without({ combine, terms, goals }: OptionScore, term: string, path: string): number {
  const value = combineTerms(combine === 'product' ? 'product' : 'sum', terms.filter((t) => t.name !== term), path);
  let score = finiteScore(value, path);
  for (const goal of goals) if (goal.active) score = finiteScore(score * goal.factor, path);
  return score;
}

const topOf = (scores: readonly number[]) => selectionWeights({ mode: 'best' }, scores).map(({ index }) => index).join();

function tallyTerms(tally: Tally, profile: BehaviorSpec, { options }: ChoiceExplanation): void {
  const behavior = profile.name;
  const scores = options.map((option) => option.score);
  const top = topOf(scores);
  const seen = new Set<string>();
  for (const { intent, combine, terms } of options) {
    if (combine === 'scalar') continue;
    for (const { name: term } of terms) {
      const key = JSON.stringify([behavior, intent, term]);
      if (seen.has(key)) continue;
      seen.add(key);
      let found = tally.terms.get(key);
      if (!found) tally.terms.set(key, (found = { behavior, intent, term, decisions: 0, flips: 0, across: noSpread(), within: 0 }));
      found.decisions += 1;
      const path = profile.terms.get(intent)!.path;
      const changed = options.map((option) => (option.intent === intent ? without(option, term, path) : option.score));
      if (topOf(changed) !== top) found.flips += 1;
      const own = options.filter((option) => option.intent === intent);
      const rivals = own.length < options.length;
      const spread = rivals ? found.across : noSpread();
      for (const option of own) addOption(spread, option, term, 1 / own.length);
      if (!rivals) found.within += spreadOf(spread);
    }
  }
}

function entropyOf(behavior: BehaviorSpec, scores: readonly number[]): number {
  const weights = selectionWeights(behavior.select, scores);
  const total = weights.reduce((sum, { weight }) => sum + weight, 0);
  return weights.reduce((sum, { weight }) => (weight === 0 ? sum : sum - (weight / total) * ln(weight / total)), 0);
}

/**
 * The entity a target's key stood for to `agent`: the subject of the last report it was given under that key,
 * else the entity of that id. This reads the log, which the agent never does.
 */
function subjectOf(match: Match, agent: string, key: string): string | undefined {
  for (let i = match.log.length - 1; i >= 0; i--) {
    const event = match.log[i];
    if (event.t === 'observe' && event.agent === agent && event.key === key && event.subject) return event.subject.id;
  }
  return Object.hasOwn(match.state.entities, key) ? key : undefined;
}

/** The intent each agent took next, after the entry at `seq`. */
function nextIntent(log: readonly GameEvent[], agent: string, seq: number): string | undefined {
  for (let i = seq; i < log.length; i++) {
    const event = log[i];
    if (event.t === 'intent' && event.agent === agent) return event.intent;
  }
  return undefined;
}

function tallyPredictions(tally: Tally, behavior: string, match: Match, decision: Decision, asked: Predictions, log: readonly GameEvent[]): void {
  for (const [target, distribution] of asked) {
    const subject = subjectOf(match, decision.agent, target);
    if (subject === undefined || subject === decision.agent) continue;
    // The decision itself is the next entry to be written, so what the target does next comes after it.
    const actual = nextIntent(log, subject, match.log.length + 1);
    if (actual === undefined) continue;
    const key = JSON.stringify([behavior, decision.agent]);
    let found = tally.predictions.get(key);
    if (!found) tally.predictions.set(key, (found = { behavior, agent: decision.agent, predictions: 0, brier: 0, hits: 0 }));
    let brier = distribution.has(actual) ? 0 : 1;
    for (const [intent, p] of distribution) brier += (p - (intent === actual ? 1 : 0)) ** 2;
    found.predictions += 1;
    found.brier += brier;
    // The likeliest is first, as `predictTop` names it.
    if (distribution.keys().next().value === actual) found.hits += 1;
  }
}

/**
 * `analyzeMatches` taken a match at a time, for a caller that has a suite to tally in parts: `add` each match in the
 * order of the suite, then ask for the `result`.
 */
export function analysisOf(registry: Registry, behaviors: Behaviors, options: AnalyzeOptions = {}) {
  const tally: Tally = { decisions: 0, entropy: 0, terms: new Map(), predictions: new Map() };
  const add = ({ scenario, log }: AnalyzedMatch): void => {
    const seats = bindSeats(scenario, behaviors, options.bind);
    replayVisiting(registry, scenario, log, {}, (match, decision) => {
      const seat = seats[decision.seat];
      if (!(seat instanceof UtilitySeat)) return;
      const { behavior } = seat;
      const asked: Predictions = new Map();
      const explained = match.explainChoice(behavior, asked);
      tally.decisions += 1;
      tally.entropy += entropyOf(behavior, explained.options.map((option) => option.score));
      tallyTerms(tally, behavior, explained);
      tallyPredictions(tally, behavior.name, match, decision, asked, log);
    });
  };
  return { add, result: (): MatchAnalysis => summarize(tally) };
}

/** `analyzeMatch` over a suite of matches, pooled: every decision of every match counts once. */
export function analyzeMatches(
  registry: Registry, matches: Iterable<AnalyzedMatch>, behaviors: Behaviors, options: AnalyzeOptions = {},
): MatchAnalysis {
  const analysis = analysisOf(registry, behaviors, options);
  for (const match of matches) analysis.add(match);
  return analysis.result();
}

function summarize(tally: Tally): MatchAnalysis {
  const moved = [...tally.terms.values()].map((term) => ({ ...term, spread: spreadOf(term.across) + term.within }));
  const totals = new Map<string, number>();
  const intentOf = ({ behavior, intent }: IgnoredTerm) => JSON.stringify([behavior, intent]);
  for (const term of moved) totals.set(intentOf(term), (totals.get(intentOf(term)) ?? 0) + term.spread);
  const dominance = moved.map(({ behavior, intent, term, decisions, flips, spread }): TermDominance => ({
    behavior, intent, term, decisions, flipRate: flips / decisions,
    varianceShare: spread === 0 ? 0 : spread / totals.get(intentOf({ behavior, intent, term }))!,
  }));
  return {
    decisions: tally.decisions,
    dominance,
    ignored: dominance.filter((d) => d.flipRate === 0 && d.varianceShare < IGNORED_SHARE)
      .map(({ behavior, intent, term }) => ({ behavior, intent, term })),
    optionEntropy: tally.decisions === 0 ? 0 : tally.entropy / tally.decisions,
    prediction: [...tally.predictions.values()].map(({ behavior, agent, predictions, brier, hits }) => ({
      behavior, agent, predictions, brier: brier / predictions, accuracy: hits / predictions,
    })),
  };
}

/**
 * Whether the settings of the behaviors that play `log` matter: how much each term decides, how open each choice
 * was, and how well each agent predicted the others. `scenario` is the one the log was played on.
 */
export function analyzeMatch(
  registry: Registry, scenario: Scenario, log: readonly GameEvent[], behaviors: Behaviors, options: AnalyzeOptions = {},
): MatchAnalysis {
  return analyzeMatches(registry, [{ scenario, log }], behaviors, options);
}
