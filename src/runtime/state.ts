// Game state and the event log. Events are the closed set of writes: every
// change to state is one of them, appended to the log, and `fold` rebuilds
// the state from the log alone (state is the log replayed).

import { freeze, produce } from 'immer';
import { RuleError } from '../compile/program.ts';
import { FORMAT_VERSION } from '../format.ts';
import type { Point } from '../lib/functions.ts';

/** A stored value: plain JSON. Entity references are ids, cells are `{ x, y }`. */
export type Value = null | boolean | number | string | Value[] | { [key: string]: Value };

export interface Entity {
  kind: string;
  fields: Record<string, Value>;
}

/** A report an agent holds now, with the entity it is privately about, if any. */
export interface HeldReport {
  fields: Record<string, Value>;
  /** The subject and the log entry that created it, so a destroyed subject's id grants nothing. */
  subject?: { id: string; created: number };
}

/** What one agent has for one `(report, key)`: the current report, and what it observed last, to recall. */
export interface Experience {
  current?: HeldReport;
  /** The last observed fields. Absent for a report type that is current evidence only. */
  base?: Record<string, Value>;
  /** The one active edit to what is recalled: `forget` hides it, `fields` replaces or fabricates it. */
  edit?: { fields?: Record<string, Value> };
}

/** The values recalled at one key: an edit's, or else the base. Undefined when nothing is recalled. */
export function recalled(entry: Experience | undefined): Record<string, Value> | undefined {
  if (!entry) return undefined;
  return entry.edit ? entry.edit.fields : entry.base;
}

/** What an agent holds of one report type, by key. Keys are authored strings, so a key such as "constructor" is read as an own key only. */
export type Held = Record<string, Experience>;

/** `map[key]` when `key` is its own, never an inherited property such as `constructor` or `__proto__`. */
export const own = <T>(map: Record<string, T> | undefined, key: string): T | undefined =>
  map !== undefined && Object.hasOwn(map, key) ? map[key] : undefined;

/** What `agent` holds of `report`, or undefined. */
export const heldOf = (state: State, agent: string, report: string): Held | undefined => own(own(state.experience, agent), report);

/**
 * A copy of `map` with `key` set to `value`, in its place, or left out when `value` is undefined. Every key is
 * defined as an own property, so that `__proto__` is a key like any other, and the entries are shared.
 */
function put<T>(map: Record<string, T> | undefined, key: string, value: T | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  const define = (name: string, item: T) => Object.defineProperty(out, name, { value: item, enumerable: true, writable: true, configurable: true });
  let placed = false;
  for (const name of Object.keys(map ?? {})) {
    if (name !== key) define(name, map![name]);
    else {
      placed = true;
      if (value !== undefined) define(name, value);
    }
  }
  if (!placed && value !== undefined) define(key, value);
  return out;
}

/** `state.experience` with what `agent` holds of `report` replaced, dropping what is left empty. */
function withHeld(state: State, agent: string, report: string, held: Held): State['experience'] {
  const reports = own(state.experience, agent);
  const next = put(reports, report, Object.keys(held).length > 0 ? held : undefined);
  return put(state.experience, agent, Object.keys(next).length > 0 ? next : undefined);
}

/** An entry, or undefined when it holds nothing. */
const kept = (entry: Experience): Experience | undefined =>
  entry.current === undefined && entry.base === undefined && entry.edit === undefined ? undefined : entry;

export interface State {
  /** Every live entity by id, in creation order. */
  entities: Record<string, Entity>;
  /** Each relation's links as `[from, to]` pairs, in the order they were made. */
  links: Record<string, [string, string][]>;
  /** The ruleset's globals. */
  game: Record<string, Value>;
  /** The random stream's position. */
  rng: number;
  /** The highest number that an id core gave has had, by kind, such as 3 after `wolf#3`. */
  givenIds: Record<string, number>;
  /** How many entities of each kind were ever created, which a public kind's generated ids count. */
  kindIds: Record<string, number>;
  /** Each seat's own random stream, by seat, once that seat has drawn from it. */
  streams: Record<string, number>;
  /**
   * What play has written over the map, by row (`"y"` or `"y,z"`), then column (`"x"`), then layer.
   * Unwritten rows and cells are absent.
   */
  ground: Record<string, Record<string, Record<string, Value>>>;
  /** Set once, when a scenario end condition holds or the flow runs out. */
  ended: Record<string, Value> | null;
  /** Each live agent's evidence, by agent id, then report name, then key. */
  experience: Record<string, Record<string, Record<string, Experience>>>;
}

export type Write =
  | {
      t: 'seed';
      seed: string;
      rng: number;
      core: string;
      format: number;
      ruleset: { id: string; version: string };
      extensions: { id: string; version: string }[];
      mapHash: string | null;
      scenarioHash: string;
    }
  | { t: 'global'; field: string; key?: string; value: Value }
  | { t: 'create'; id: string; kind: string; fields: Record<string, Value> }
  | { t: 'set'; id: string; field: string; key?: string; value: Value }
  | { t: 'destroy'; id: string }
  | { t: 'ground'; at: { x: number; y: number; z?: number }; layer: string; value: Value }
  | { t: 'link'; rel: string; from: string; to: string }
  | { t: 'unlink'; rel: string; from: string; to: string }
  | { t: 'roll'; n: number; d: number; values: number[]; rng: number; override?: true }
  | {
      t: 'observe'; agent: string; report: string; key: string; fields: Record<string, Value>;
      subject?: { id: string; created: number }; recall?: false;
    }
  | { t: 'withdraw'; agent: string; report: string; key?: string }
  | { t: 'memory'; op: 'forget'; agent: string; report: string; key?: string }
  | { t: 'memory'; op: 'replaceMemory' | 'fabricate'; agent: string; report: string; key: string; fields: Record<string, Value> }
  | { t: 'memory'; op: 'restoreMemory'; agent: string; report: string; key: string }
  | { t: 'end'; outcome: Record<string, Value> };

/**
 * Entries that record what happened. A signal writes nothing. An intent
 * writes one thing: the deciding seat's stream position, when the seat drew
 * from it to choose (`rng`). `of` is how many legal intents were on offer;
 * an intent a referee adjudicated has neither.
 */
export type Marker =
  | { t: 'intent'; seat: string; agent: string; intent: string; params: Record<string, Value>; of?: number; ranged?: true; rng?: number }
  | { t: 'signal'; name: string; args: Record<string, Value> };

/**
 * One log entry. `cause` is the `seq` of the intent or signal it ran under;
 * setup, the flow's own effects, and a referee's changes have none. `by`
 * marks an entry a referee seat authored rather than a rule. `pending`
 * is true on a referee's ruling, and on the first entry of the changes made in
 * one `author` call, when a decision was pending: replay advances to that
 * prompt before re-applying them.
 */
export type GameEvent = (Write | Marker) & { seq: number; cause?: number; by?: string; pending?: true };

/** The state before any entry. */
export const emptyState = (): State => ({
  entities: {}, links: {}, game: {}, rng: 0, givenIds: {}, kindIds: {}, streams: {}, ground: {}, ended: null,
  experience: {},
});

/** The ids of each kind's live entities, in creation order, by the `entities` they are listed from. */
const idsByKind = new WeakMap<State['entities'], Map<string, readonly string[]>>();
const NONE: readonly string[] = [];

/**
 * The ids of a kind's live entities, in creation order. A match holds hundreds of entities and most rules ask for a few,
 * so they are listed once. A state a caller made by hand could still change, so nothing is kept of one.
 */
export function idsOf({ entities }: State, kind: string): readonly string[] {
  let known = idsByKind.get(entities);
  if (!known) {
    const lists = new Map<string, string[]>();
    for (const id of Object.keys(entities)) {
      const list = lists.get(entities[id].kind);
      if (list) list.push(id);
      else lists.set(entities[id].kind, [id]);
    }
    known = lists;
    if (Object.isFrozen(entities)) idsByKind.set(entities, lists);
  }
  return known.get(kind) ?? NONE;
}

/**
 * The size from which a map is copied as a table. V8 lays a small object out field by field, and copies one with more
 * fields by growing that layout a few at a time, so the work and the garbage grow with the square of their number: 53 µs
 * and 220 KB for an entity with 411 fields, at every write to one of them, where a table takes 26 µs and 56 KB.
 */
const LARGE = 160;

/** A copy of `map` to change. Its entries are shared, and keep their order. */
function copyOf<T>(map: Record<string, T>, tableFrom = LARGE): Record<string, T> {
  const names = Object.keys(map);
  // Written by assignment, `__proto__` would be no key like any other.
  if (names.length < tableFrom || Object.hasOwn(map, '__proto__')) return { ...map };
  // V8 makes an object a table when a property that is not its last is deleted.
  const copy: Record<string, unknown> = { a: 0, b: 0 };
  delete copy.a;
  delete copy.b;
  for (const name of names) copy[name] = map[name];
  return copy as Record<string, T>;
}

/** `map` with one own key set, frozen. The key keeps its place, and the other entries are shared. */
function withKey<T>(map: Record<string, T>, key: string, value: T): Record<string, T> {
  if (key === '__proto__') return Object.freeze({ ...map, [key]: value });
  const next = copyOf(map);
  next[key] = value;
  return Object.freeze(next);
}

/** `map` without one key, frozen. */
function withoutKey<T>(map: Record<string, T>, key: string): Record<string, T> {
  const next = copyOf(map);
  delete next[key];
  return Object.freeze(next);
}
/** Whether `map` holds `value` at `key` already, so that writing it changes nothing. */
const holds = (map: Record<string, unknown>, key: string, value: unknown): boolean => Object.hasOwn(map, key) && Object.is(map[key], value);

/** Whether two states hold the same of all that a rule can read: everything but random streams, counters and the outcome. */
export const sameFacts = (a: State, b: State): boolean =>
  a.entities === b.entities && a.links === b.links && a.game === b.game && a.ground === b.ground && a.experience === b.experience;

/** A gate can distinguish the two zeros by division. It must see the same one whether a write was skipped or saved through JSON. */
function reportValue(value: Value): Value {
  if (value === 0) return 0;
  if (value === null || typeof value !== 'object') return value;
  return Array.isArray(value) ? value.map(reportValue) : reportFields(value);
}

function reportFields(fields: Record<string, Value>): Record<string, Value> {
  let result = fields;
  for (const name of Object.keys(fields)) {
    const value = reportValue(fields[name]);
    if (Object.is(value, fields[name])) continue;
    if (result === fields) result = { ...fields };
    result[name] = value;
  }
  return result;
}

/** Reports compare as plain JSON, where -0 and 0 are the same even inside a list. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((key) => Object.hasOwn(b, key) && sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}

/** A row of written cells belongs to one level in a vertical space. */
export const rowKey = (cell: Point): string => cell.z === undefined ? String(cell.y) : `${cell.y},${cell.z}`;

/** Applies one event. */
export function apply(state: State, event: Write | Marker): State {
  // The writes that make up most of a log copy what they change by hand: a draft of the whole state costs more than the write.
  switch (event.t) {
    case 'signal':
      return state;
    case 'intent':
      return event.rng === undefined || holds(state.streams, event.seat, event.rng) ? state
        : Object.freeze({ ...state, streams: withKey(state.streams, event.seat, event.rng) });
    case 'roll':
      return Object.freeze({ ...state, rng: event.rng });
    case 'set': {
      const entity = own(state.entities, event.id);
      if (!entity) throw new Error(`set on missing entity "${event.id}"`);
      const value = event.key === undefined ? event.value : put(entity.fields[event.field] as Record<string, Value>, event.key, event.value);
      if (holds(entity.fields, event.field, value)) return state;
      const next = Object.freeze({ ...entity, fields: withKey(entity.fields, event.field, freeze(value, true)) });
      const entities = withKey(state.entities, event.id, next);
      // No entity came or went, so what is listed by kind still stands.
      const known = idsByKind.get(state.entities);
      if (known) idsByKind.set(entities, known);
      return Object.freeze({ ...state, entities });
    }
    case 'create': {
      const entities = withKey(state.entities, event.id, freeze({ kind: event.kind, fields: event.fields }, true));
      const kindIds = withKey(state.kindIds, event.kind, (own(state.kindIds, event.kind) ?? 0) + 1);
      const number = event.id.startsWith(`${event.kind}#`) ? Number(event.id.slice(event.kind.length + 1)) : 0;
      const given = Number.isSafeInteger(number) && number > (own(state.givenIds, event.kind) ?? 0);
      return freeze({ ...state, entities, givenIds: given ? withKey(state.givenIds, event.kind, number) : state.givenIds, kindIds }, true);
    }
    case 'destroy': {
      const links = { ...state.links };
      for (const [rel, pairs] of Object.entries(links)) {
        const left = pairs.filter(([from, to]) => from !== event.id && to !== event.id);
        if (left.length < pairs.length) links[rel] = freeze(left);
      }
      return freeze({
        ...state, entities: withoutKey(state.entities, event.id), links: Object.freeze(links),
        ...(Object.hasOwn(state.experience, event.id) ? { experience: withoutKey(state.experience, event.id) } : {}),
      }, true);
    }
    case 'link': {
      const pair: [string, string] = [event.from, event.to];
      return freeze({ ...state, links: withKey(state.links, event.rel, freeze([...own(state.links, event.rel) ?? [], freeze(pair)])) }, true);
    }
    case 'global': {
      const value = event.key === undefined ? event.value : put(state.game[event.field] as Record<string, Value>, event.key, event.value);
      if (holds(state.game, event.field, value)) return state;
      return freeze({ ...state, game: withKey(state.game, event.field, freeze(value, true)) }, true);
    }
    case 'ground': {
      const name = rowKey(event.at);
      const column = String(event.at.x);
      const row = own(state.ground, name);
      const written = own(row, column);
      const value = freeze(event.value, true);
      if (written && holds(written, event.layer, value)) return state;
      const cell = written ? withKey(written, event.layer, value) : Object.freeze({ [event.layer]: value });
      // Even a few dozen vertical row names can make a field-by-field copy grow quadratically.
      const ground = copyOf(state.ground ?? {}, 0);
      ground[name] = withKey(row ?? {}, column, cell);
      return Object.freeze({ ...state, ground: Object.freeze(ground) });
    }
    case 'observe': {
      const held = heldOf(state, event.agent, event.report);
      const known = own(held, event.key);
      const current = { fields: reportFields(event.fields), ...(event.subject ? { subject: event.subject } : {}) };
      const entry: Experience = { ...known, current };
      if (event.recall !== false) {
        entry.base = current.fields;
        delete entry.edit;
      }
      // Told again what it holds, an agent holds what it held.
      if (known && sameValue(known, entry)) return state;
      return freeze({ ...state, experience: withHeld(state, event.agent, event.report, put(held, event.key, entry)) }, true);
    }
    default:
      return draft(state, event);
  }
}

/** Applies an event of any other kind, through a draft of the state. */
function draft(state: State, event: Write | Marker): State {
  // Immer's Draft type cannot follow the recursive Value type, so the recipe is typed by hand.
  // Map keys and report keys are any string, so these cases rebuild the map with `put` rather than write a key through the draft.
  const recipe = (draft: State): void => {
    switch (event.t) {
      case 'seed':
        draft.rng = event.rng;
        break;
      case 'unlink':
        draft.links[event.rel] = (draft.links[event.rel] ?? []).filter(([from, to]) => from !== event.from || to !== event.to);
        break;
      case 'withdraw': {
        let held: Held | undefined = heldOf(state, event.agent, event.report);
        if (!held) break;
        for (const key of event.key === undefined ? Object.keys(held) : [event.key]) {
          const entry: Experience | undefined = own(held, key);
          if (!entry) continue;
          const { current: _current, ...rest }: Experience = entry;
          held = put(held, key, kept(rest));
        }
        draft.experience = withHeld(state, event.agent, event.report, held);
        break;
      }
      case 'memory': {
        let held: Held = heldOf(state, event.agent, event.report) ?? {};
        const keys = event.key === undefined ? Object.keys(held).filter((key) => recalled(own(held, key)) !== undefined) : [event.key];
        for (const key of keys) {
          const entry: Experience = { ...own(held, key) };
          if (event.op === 'restoreMemory') delete entry.edit;
          else entry.edit = event.op === 'forget' ? {} : { fields: reportFields(event.fields) };
          held = put(held, key, kept(entry));
        }
        draft.experience = withHeld(state, event.agent, event.report, held);
        break;
      }
      case 'end':
        draft.ended = event.outcome;
        break;
      default:
        // An entry of a kind this format has none of: perception and checkpoints went with format 3.
        throw new RuleError('diverged', `entry ${(event as { seq?: number }).seq} (${(event as { t: string }).t}) is not part of a format ${FORMAT_VERSION} log`);
    }
  };
  return (produce as (base: State, recipe: (draft: State) => void) => State)(state, recipe);
}

/**
 * Rebuilds state from a log: no rules run, only the recorded writes. A log of another format is refused at its seed,
 * before any later entry is applied. The empty log is the start.
 */
export function fold(log: readonly GameEvent[]): State {
  const first = log[0];
  if (first?.t === 'seed' && first.format !== FORMAT_VERSION) {
    throw new RuleError('diverged', `the log differs at entry 0: it is a format ${JSON.stringify(first.format)} log, and this core reads format ${FORMAT_VERSION}`);
  }
  return log.reduce<State>(apply, emptyState());
}
