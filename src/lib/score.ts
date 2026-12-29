// What a consideration's curve gives, and how a behavior's terms become one
// score. Both use core's own exp, ln and pow, so every engine gets the same
// bits (INV-3).

import { RuleError } from '../compile/program.ts';
import type { CurveDoc } from '../format.ts';
import { exp, ln, pow } from './math.ts';

export interface Weighted {
  /** A curve's output, in [0, 1]. */
  curved: number;
  weight: number;
}

function shape(curve: CurveDoc, x: number): number {
  switch (curve.kind) {
    case 'linear':
      return curve.slope * x + curve.offset;
    case 'polynomial': {
      const base = curve.invert ? 1 - x : x;
      return pow(Math.min(1, Math.max(0, base)), curve.exponent) * (curve.slope ?? 1) + (curve.offset ?? 0);
    }
    case 'logistic':
      return 1 / (1 + exp(-curve.k * (x - curve.mid)));
    case 'step':
      return x >= curve.threshold ? curve.high ?? 1 : curve.low ?? 0;
  }
}

/** The curve's output for `x`, clamped to [0, 1]. A `RuleError` when `x` is not finite. */
export function applyCurve(curve: CurveDoc, x: number, where: string): number {
  if (!Number.isFinite(x)) throw new RuleError('invalid-value', `${where}: the input is ${x}, not a finite number`);
  const y = shape(curve, x);
  // Only parameters near the largest number can overflow into an output that is no number.
  if (y !== y) throw new RuleError('invalid-value', `${where}: the ${curve.kind} curve gives no number for ${x}`);
  return Math.min(1, Math.max(0, y));
}

/** Check a score before scaling and after each active goal, in analysis as in play. */
export function finiteScore(value: number, path: string): number {
  if (!Number.isFinite(value)) throw new RuleError('invalid-value', `${path}: the score must be finite, got ${value}`);
  return value;
}

/** `sum` adds `weight * curved`. `product` is the weighted geometric mean, so more terms cost a score nothing. */
export function combineTerms(combine: 'sum' | 'product', terms: readonly Weighted[], where: string): number {
  for (const { weight } of terms) {
    if (!Number.isFinite(weight)) throw new RuleError('invalid-value', `${where}: a weight is ${weight}, not a finite number`);
    if (combine === 'product' && weight < 0) throw new RuleError('invalid-value', `${where}: a weight is ${weight}, and \`product\` takes none below 0`);
  }
  if (combine === 'sum') return terms.reduce((sum, { curved, weight }) => sum + weight * curved, 0);
  const total = terms.reduce((sum, { weight }) => sum + weight, 0);
  if (!Number.isFinite(total)) throw new RuleError('invalid-value', `${where}: the weights add to more than a number holds`);
  if (total === 0 || terms.some(({ curved, weight }) => curved === 0 && weight > 0)) return 0;
  // Each value is raised to its share of the weight, so large weights cannot underflow into a veto.
  return terms.reduce((product, { curved, weight }) => product * pow(curved, weight / total), 1);
}

/**
 * What each term adds to a score: under `sum`, to the score itself; under `product`, to its natural logarithm, with a
 * curved value below 1e-6 counted as 1e-6. Weights are the ones `combineTerms` took.
 */
export function contributionsOf(combine: 'sum' | 'product', terms: readonly Weighted[]): number[] {
  if (combine === 'sum') return terms.map(({ curved, weight }) => weight * curved);
  const total = terms.reduce((sum, { weight }) => sum + weight, 0);
  return terms.map(({ curved, weight }) => (total === 0 ? 0 : (weight * ln(Math.max(curved, 1e-6))) / total));
}
