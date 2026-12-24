// Whether a behavior's settings matter (docs/decisions.md "Measuring"). Each log is replayed, and at every
// decision of a seat bound to a behavior, that behavior is asked how it scores the offer. It works after play:
// nothing here reaches a driver, and the only drawing is the replay's own, from the log.

import type { BehaviorSpec, Registry } from '../compile/program.ts';
import type { Behaviors } from '../compile/behaviors.ts';
import { ln } from '../lib/math.ts';
import { combineTerms } from '../lib/score.ts';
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
  /** The variance of its contribution across the options over that of their scores, averaged over decisions. */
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

interface TermTally extends IgnoredTerm {
  decisions: number;
  flips: number;
  shares: number;
  /** Decisions whose scores vary, so that a share of their variance is defined. */
  varying: number;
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

function variance(values: readonly number[]): number {
  if (values.every((value) => value === values[0])) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.reduce((sum, value) => sum + (value - mean) * (value - mean), 0) / values.length;
}

/** An option's score with the term left out, its weight with it. */
function without({ combine, terms, goals }: OptionScore, term: string): number {
  const value = combineTerms(combine === 'product' ? 'product' : 'sum', terms.filter((t) => t.name !== term), term);
  return goals.reduce((score, goal) => (goal.active ? score * goal.factor : score), value);
}

const topOf = (scores: readonly number[]) => selectionWeights({ mode: 'best' }, scores).map(({ index }) => index).join();

function tallyTerms(tally: Tally, behavior: string, { options }: ChoiceExplanation): void {
  const scores = options.map((option) => option.score);
  const spread = scores.every(Number.isFinite) ? variance(scores) : 0;
  const top = topOf(scores);
  const seen = new Set<string>();
  for (const { intent, combine, terms } of options) {
    if (combine === 'scalar') continue;
    for (const { name: term } of terms) {
      const key = JSON.stringify([behavior, intent, term]);
      if (seen.has(key)) continue;
      seen.add(key);
      let found = tally.terms.get(key);
      if (!found) tally.terms.set(key, (found = { behavior, intent, term, decisions: 0, flips: 0, shares: 0, varying: 0 }));
      found.decisions += 1;
      const changed = options.map((option) => (option.intent === intent ? without(option, term) : option.score));
      if (topOf(changed) !== top) found.flips += 1;
      if (spread > 0) {
        // An option of another intent has no such term, so it contributes nothing.
        const contributions = options.map((option) => (option.intent === intent
          ? option.terms.reduce((sum, t) => (t.name === term ? sum + t.contribution : sum), 0)
          : 0));
        found.shares += variance(contributions) / spread;
        found.varying += 1;
      }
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

/** `analyzeMatch` over a suite of matches, pooled: every decision of every match counts once. */
export function analyzeMatches(
  registry: Registry, matches: Iterable<AnalyzedMatch>, behaviors: Behaviors, options: AnalyzeOptions = {},
): MatchAnalysis {
  const tally: Tally = { decisions: 0, entropy: 0, terms: new Map(), predictions: new Map() };
  for (const { scenario, log } of matches) {
    const seats = bindSeats(scenario, behaviors, options.bind);
    replayVisiting(registry, scenario, log, {}, (match, decision) => {
      const seat = seats[decision.seat];
      if (!(seat instanceof UtilitySeat)) return;
      const { behavior } = seat;
      const asked: Predictions = new Map();
      const explained = match.explainChoice(behavior, asked);
      tally.decisions += 1;
      tally.entropy += entropyOf(behavior, explained.options.map((option) => option.score));
      tallyTerms(tally, behavior.name, explained);
      tallyPredictions(tally, behavior.name, match, decision, asked, log);
    });
  }
  const dominance = [...tally.terms.values()].map(({ behavior, intent, term, decisions, flips, shares, varying }): TermDominance => ({
    behavior, intent, term, decisions, flipRate: flips / decisions, varianceShare: varying === 0 ? 0 : shares / varying,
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
