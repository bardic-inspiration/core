// Canonical JSON hashing for maps and scenarios. Deterministic across engines
// (`INV-5`): object keys are sorted by UTF-16 code unit, whitespace is omitted,
// `undefined` keys are dropped, and array order is preserved.

import type { SpaceMap } from './lib/functions.ts';
import { hashSeed } from './runtime/rng.ts';
import type { Scenario } from './runtime/scenario.ts';

/** Canonical JSON: keys sorted by UTF-16 code unit, no whitespace, `undefined` keys dropped. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalJson(item))).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const parts: string[] = [];
  for (const key of keys) {
    const entry = record[key];
    if (entry === undefined) continue;
    parts.push(`${JSON.stringify(key)}:${canonicalJson(entry)}`);
  }
  return `{${parts.join(',')}}`;
}

const hexHash = (value: unknown): string => hashSeed(canonicalJson(value)).toString(16).padStart(8, '0');

/** 8-hex-digit hash of a resolved map's canonical JSON (excluding its optional document `id`). */
export const hashMap = (map: SpaceMap): string => {
  const { id: _id, ...content } = map;
  return hexHash(content);
};

/**
 * 8-hex-digit hash of a resolved scenario's canonical JSON — seats, entities,
 * links, globals, setup writes, end conditions, and limits — with the map left
 * to `hashMap`.
 */
export const hashScenario = (scenario: Scenario): string => hexHash({
  seats: scenario.doc.seats,
  setup: scenario.setup,
  end: scenario.end.map((condition) => ({
    at: condition.at,
    immediate: condition.immediate,
    when: condition.when.source,
    outcome: Object.fromEntries(condition.outcome.map((entry) => [entry.name, entry.value.source])),
  })),
  limits: { maxDecisions: scenario.maxDecisions, maxCheckpoints: scenario.maxCheckpoints },
});
