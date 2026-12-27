// What a behavior predicts another agent will do next, from its priors and the
// precedents it reads (docs/format.md "Prediction"). It reads the deciding
// agent's evidence and its own profile, and nothing of the target's.

import { RuleError, type BehaviorSpec } from '../compile/program.ts';
import { readOthers } from './precedents.ts';
import type { Session } from './session.ts';

/** The most agents one profile predicts in one decision. */
export const MAX_PREDICTION_TARGETS = 16;
/** The most intents a predicted agent is given any chance of. */
export const MAX_PREDICTED_INTENTS = 16;

/** The variable a behavior's expressions carry their predictor in; no expression can name it. */
export const PREDICTOR = '__predictor';

/** The functions that predict another agent, which only a behavior set's expressions have. */
export const PREDICTIONS = ['predict', 'predictTop'] as const;

/** What one profile has predicted for one decision, by target: each candidate's probability, the likeliest first. */
export type Predictions = Map<string, ReadonlyMap<string, number>>;

/** One prediction an expression asked for: the chance `target` takes `intent`. */
export interface PredictionAsked {
  target: string;
  intent: string;
  p: number;
}

/** Answers `predict` (with an intent) and `predictTop` (without one: the likeliest, or `''` when none has any chance). */
export type Predictor = (evidence: Record<string, unknown>, target: string, intent?: string) => { intent: string; p: number };

export function predictorOf(
  behavior: BehaviorSpec, session: Session, predictions: Predictions, asked?: (prediction: PredictionAsked) => void,
): Predictor {
  let read: ReturnType<typeof readOthers> | undefined;
  const distribution = (evidence: Record<string, unknown>, target: string): ReadonlyMap<string, number> => {
    const cached = predictions.get(target);
    if (cached) return cached;
    read ??= readOthers(behavior, session, evidence);
    const { known, precedents } = read;
    const who = known.get(target);
    if (!who) throw new RuleError('missing', `behavior "${behavior.name}": \`actors\` lists no "${target}" to predict`);
    if (predictions.size >= MAX_PREDICTION_TARGETS) {
      throw new RuleError('limit', `behavior "${behavior.name}" predicts more than ${MAX_PREDICTION_TARGETS} agents in one decision`);
    }

    const { priors } = behavior;
    const share = priors?.archetypeShare ?? 0;
    const counts = new Map<string, number>();
    for (const { actor, intent, archetype, weight } of precedents) {
      const of = actor === target ? 1 : who.archetype !== undefined && archetype === who.archetype ? share : 0;
      if (of > 0) counts.set(intent, (counts.get(intent) ?? 0) + of * weight);
    }
    const byArchetype = who.archetype === undefined ? undefined : priors?.byArchetype.get(who.archetype);
    const byKind = who.kind === undefined ? undefined : priors?.byKind.get(who.kind);

    const candidates: [string, number][] = [];
    for (const intent of behavior.registry.intents.keys()) {
      const prior = byArchetype?.get(intent) ?? byKind?.get(intent) ?? priors?.default.get(intent) ?? 0;
      const value = prior + (priors?.precedentWeight ?? 1) * (counts.get(intent) ?? 0);
      if (value > 0) candidates.push([intent, value]);
    }
    // The sort is stable, so equal values keep the order the intents are declared in.
    candidates.sort((a, b) => b[1] - a[1]).splice(MAX_PREDICTED_INTENTS);
    const total = candidates.reduce((sum, [, value]) => sum + value, 0);
    if (!Number.isFinite(total)) throw new RuleError('invalid-value', `behavior "${behavior.name}": the counts for "${target}" add to more than a number holds`);
    const found = new Map(candidates.map(([intent, value]) => [intent, value / total]));
    predictions.set(target, found);
    return found;
  };
  return (evidence, target, intent) => {
    const found = distribution(evidence, target);
    const of = intent ?? found.keys().next().value ?? '';
    const p = found.get(of) ?? 0;
    asked?.({ target, intent: of, p });
    return { intent: of, p };
  };
}
