// Recognition: what an observer is given of the entity a report is about, and
// how a binding it captured is resolved later. Internal until the cutover.
// An observer sees an authored key and the report's fields, never the entity.

import { heldOf, own, type GameEvent, type State, type Value } from './state.ts';

/** A contact as its observer sees it: the report and its key, with no reference to an entity. */
export interface Contact {
  report: string;
  key: string;
  fields: Record<string, Value>;
}

/** The entity a contact pointed at when it was captured, with the log entry that created it. Never shown to a driver. */
export interface Binding {
  readonly id: string;
  readonly created: number;
}

/**
 * The current reports of `agent` that are about a subject, by report name and then key, each in UTF-16
 * order: never in the order they were delivered, which a withdrawal and a new delivery would change.
 */
export function contactsOf(state: State, agent: string): Contact[] {
  const out: Contact[] = [];
  const reports = own(state.experience, agent) ?? {};
  for (const report of Object.keys(reports).sort()) {
    const keys = heldOf(state, agent, report)!;
    for (const key of Object.keys(keys).sort()) {
      const current = keys[key].current;
      if (current?.subject) out.push({ report, key, fields: structuredClone(current.fields) });
    }
  }
  return out;
}

/** The keys of `agent`'s current reports of one type that are about a subject, in UTF-16 order: the order `reports.<name>` lists them. */
export function contactKeys(state: State, agent: string, report: string): string[] {
  const keys = heldOf(state, agent, report) ?? {};
  return Object.keys(keys).sort().filter((key) => keys[key].current?.subject);
}

/**
 * The binding `agent` holds at `(report, key)` now, copied so a later rebinding
 * or withdrawal cannot change it. Undefined when nothing current is held there,
 * so a withdrawn key cannot bind anything.
 */
export function captureBinding(state: State, agent: string, report: string, key: string): Binding | undefined {
  const subject = own(heldOf(state, agent, report), key)?.current?.subject;
  return subject ? Object.freeze({ id: subject.id, created: subject.created }) : undefined;
}

/**
 * The live entity a captured binding points at, or null. A destroyed subject
 * leaves no target, and a new entity with the same id is not the subject,
 * because only the entity the creation entry made counts.
 */
export function resolveBinding(state: State, log: readonly GameEvent[], binding: Binding): string | null {
  if (!state.entities[binding.id]) return null;
  // `seq` is the position in the log, so the creation entry is where the binding says. Only a later entry
  // that creates the id again, after a destruction, can make the live entity another one.
  const made = log[binding.created];
  if (made?.t !== 'create' || made.id !== binding.id) return null;
  for (let i = binding.created + 1; i < log.length; i++) {
    const event = log[i];
    if (event.t === 'create' && event.id === binding.id) return null;
  }
  return binding.id;
}
