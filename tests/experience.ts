// Compares what an agent's driver is given in two runs. A test captures each
// decision of both, and asks where they first differ
// (docs/testing.md "Paired runs"). Test-only: core exports none of this.

import type { BehaviorSpec, Match } from '../src/index.ts';

/** One decision as its driver receives it: plain data, with nothing left to call. */
export interface CapturedDecision {
  /** Every data field of the request, whatever fields it has. */
  request: Record<string, unknown>;
  /** The behavior's score for each option, in offer order. */
  scores?: number[];
  /** The behavior's values for each ranged option, in offer order. `index` is the option's. */
  suggestions?: { index: number; values: Record<string, number> }[];
}

export interface Difference {
  /** The zero-based decision. */
  index: number;
  /** Object keys and list indexes below that decision. Empty when one run has no such decision. */
  path: (string | number)[];
  left: unknown;
  right: unknown;
}

/**
 * Copies the pending decision's request, with `behavior`'s view of it when one is given. Changes nothing in the
 * match. A format 4 match gives its evidence request, whole; a format 3 one its request and what that holds.
 */
export function captureDecision(match: Match, behavior?: BehaviorSpec): CapturedDecision {
  if (match.registry.evidenceFor) {
    const request = match.evidenceRequest();
    const decision = match.advance()!;
    return structuredClone({
      request: Object.fromEntries(Object.entries(request).filter(([, value]) => typeof value !== 'function')),
      ...(behavior && {
        scores: match.scores(behavior, decision.seat, decision.options, decision.agent),
        suggestions: decision.options.flatMap((option, index) =>
          (option.ranges ? [{ index, values: match.chooseParams(behavior, decision.seat, option, decision.agent) }] : [])),
      }),
    });
  }
  const request = match.request();
  const data = Object.fromEntries(Object.entries(request).filter(([, value]) => typeof value !== 'function'));
  return structuredClone({
    request: data,
    ...(behavior && {
      scores: request.scores(behavior),
      suggestions: request.options.flatMap((option, index) =>
        (option.ranges ? [{ index, values: request.chooseParams(behavior, index) }] : [])),
    }),
  });
}

type Found = Omit<Difference, 'index'>;

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;

function compare(left: unknown, right: unknown, path: Difference['path']): Found | null {
  if (!isObject(left) || !isObject(right)) return Object.is(left, right) ? null : { path, left, right };
  for (const value of [left, right]) {
    // A Map or a Date has no keys to compare, so two different ones would pass as equal.
    if (!Array.isArray(value) && Object.prototype.toString.call(value) !== '[object Object]') {
      throw new TypeError(`${path.join('.')} is not plain data`);
    }
  }
  if (Array.isArray(left) !== Array.isArray(right)) return { path, left, right };
  const keys = Array.isArray(left)
    ? Array.from({ length: Math.max(left.length, (right as unknown[]).length) }, (_, index) => index)
    : [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
  for (const key of keys) {
    const [a, b] = [left, right].map((side) => (side as Record<string | number, unknown>)[key]);
    const found = Object.hasOwn(left, key) === Object.hasOwn(right, key)
      ? compare(a, b, [...path, key])
      : { path: [...path, key], left: a, right: b };
    if (found) return found;
  }
  return null;
}

/** The first place two runs' decisions differ, or null when they are equal. */
export function firstDifference(left: readonly CapturedDecision[], right: readonly CapturedDecision[]): Difference | null {
  for (let index = 0; index < Math.max(left.length, right.length); index++) {
    const found = compare(left[index], right[index], []);
    if (found) return { index, ...found };
  }
  return null;
}
