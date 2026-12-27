// What an agent has seen others do, read from its evidence as a behavior says
// (docs/format.md "Precedents"). Reading changes nothing: what is held and
// recalled is the rules' alone.

import { RuleError, type BehaviorSpec, type Compiled, type DecaySpec } from '../compile/program.ts';
import { pow } from '../lib/math.ts';
import type { Session } from './session.ts';

/** The most precedents one behavior reads. */
export const MAX_MEMORY_LENGTH = 256;

export interface Precedent {
  /** The key the rules told the agent. */
  actor: string;
  intent: string;
  age: number;
  archetype?: string;
  kind?: string;
  /** How much it counts, in [0, 1]. */
  weight: number;
}

function weigher(decay: DecaySpec, session: Session, vars: Record<string, unknown>): (age: number) => number {
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  switch (decay.kind) {
    case 'none':
      return () => 1;
    case 'expression':
      return (age) => {
        const value = Number(session.eval(decay.weight, { ...vars, age }));
        if (Number.isNaN(value)) throw new RuleError('invalid-value', `${decay.weight.path}: the weight at age ${age} is not a number`);
        return clamp(value);
      };
    default: {
      const halfLife = typeof decay.halfLife === 'number' ? decay.halfLife : Number(session.eval(decay.halfLife, vars));
      if (!(halfLife > 0 && Number.isFinite(halfLife))) throw new RuleError('invalid-value', `${decay.path}: ${halfLife} is not a number above 0`);
      return decay.kind === 'linear' ? (age) => clamp(1 - age / (2 * halfLife)) : (age) => clamp(pow(2, -age / halfLife));
    }
  }
}

/**
 * The precedents a behavior reads in `evidence`, the deciding agent's, from the oldest to the most recent: the most
 * recent `memory.length` of them, each with its weight.
 */
export function precedentsOf(behavior: BehaviorSpec, session: Session, evidence: Record<string, unknown>): Precedent[] {
  return readOthers(behavior, session, evidence).precedents;
}

/** The precedents, and every agent `actors` lists, by key, with what it says of each. */
export function readOthers(
  behavior: BehaviorSpec, session: Session, evidence: Record<string, unknown>,
): { known: ReadonlyMap<string, { archetype?: string; kind?: string }>; precedents: Precedent[] } {
  const { precedents: spec, actors, memory } = behavior;
  if (!spec) return { known: new Map(), precedents: [] };

  // Keys are authored strings, so a Map: `toString` is a key like any other.
  const known = new Map<string, { archetype?: string; kind?: string }>();
  for (const entry of actors) {
    for (const item of session.eval(entry.in, evidence) as unknown[]) {
      const vars = { ...evidence, [entry.each]: item };
      const key = String(session.eval(entry.key, vars));
      const text = (compiled: Compiled | undefined) => (compiled ? String(session.eval(compiled, vars)) : '');
      const archetype = text(entry.archetype);
      const kind = text(entry.kind);
      if (!known.has(key)) known.set(key, { ...(archetype ? { archetype } : {}), ...(kind ? { kind } : {}) });
    }
  }

  const read = (session.eval(spec.in, evidence) as unknown[]).map((item) => {
    const vars = { ...evidence, [spec.each]: item };
    const actor = String(session.eval(spec.actor, vars));
    const intent = String(session.eval(spec.intent, vars));
    const age = spec.age ? Number(session.eval(spec.age, vars)) : 0;
    if (!Number.isFinite(age)) throw new RuleError('invalid-value', `${spec.age!.path}: the age is ${age}, not a finite number`);
    return { actor, intent, age: Math.max(0, age), ...known.get(actor) };
  });
  // The sort is stable, so precedents of one age keep the order `in` gives them.
  read.sort((a, b) => b.age - a.age);

  const wanted = memory.length ? Number(session.eval(memory.length, evidence)) : MAX_MEMORY_LENGTH;
  const length = Math.min(MAX_MEMORY_LENGTH, Math.max(0, wanted));
  const weight = weigher(memory.decay, session, evidence);
  return { known, precedents: read.slice(Math.max(0, read.length - length)).map((precedent) => ({ ...precedent, weight: weight(precedent.age) })) };
}
