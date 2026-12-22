// Game state and the event log. Events are the closed set of writes: every
// change to state is one of them, appended to the log, and `fold` rebuilds
// the state from the log alone (state is the log replayed).

import { produce } from 'immer';
import { RuleError } from '../compile/program.ts';
import { cellKey } from '../lib/functions.ts';

/** A stored value: plain JSON. Entity references are ids, cells are `{ x, y }`. */
export type Value = null | boolean | number | string | Value[] | { [key: string]: Value };

export interface Entity {
  kind: string;
  fields: Record<string, Value>;
}

/** Maximum number of perceived actions retained per agent. */
export const MAX_MEMORY_LENGTH = 256;

export interface MemorySnapshot {
  whole: boolean;
  at: number;
  fields: Record<string, Value>;
}

export interface PerceivedAction {
  actor: string;
  archetype: string;
  intent: string;
  at: number;
}

export interface AgentMemory {
  last: Record<string, MemorySnapshot>;
  actions: PerceivedAction[];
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
  /** Counter for generated entity ids. */
  nextId: number;
  /** How many entities of each kind were ever created, which a public kind's generated ids count. */
  kindIds: Record<string, number>;
  /** Each seat's own random stream, by seat, once that seat has drawn from it. */
  streams: Record<string, number>;
  /**
   * What play has changed on the map: for each place written, by `"x,y"` (`"x,y,z"` in a vertical space),
   * the layer values it now holds. The map itself is never changed; the
   * ground at any moment is the map with this laid over it.
   */
  ground: Record<string, Record<string, Value>>;
  /** Set once, when a scenario end condition holds or the flow runs out. */
  ended: Record<string, Value> | null;
  /** Total number of checkpoints reached in this match. Format 3 only: a format 4 state has none. */
  checkpoints?: number;
  /** Number of checkpoints reached per label. Format 3 only. */
  checkpointsByLabel?: Record<string, number>;
  /** Per-agent memory, keyed by live agent entity id. Format 3 only: a format 4 agent's memory is `experience`. */
  memory?: Record<string, AgentMemory>;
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
  | { t: 'checkpoint'; label: string; count: number }
  | { t: 'perceive'; kind: 'lost'; agent: string; target: string; whole: boolean; fields: Record<string, Value>; at: number }
  | { t: 'perceive'; kind: 'seen'; agent: string; target: string; whole: boolean; fields: string[]; at: number }
  | { t: 'perceive'; kind: 'action'; by: string[]; actor: string; archetype: string; intent: string; at: number }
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
 * marks an entry a referee seat authored rather than a rule (except on
 * `perceive` `action` entries, where `by` lists perceiving agents). `pending`
 * is true on a referee's entry when it was made while a decision was pending,
 * so replay advances to that prompt before re-applying it.
 */
export type GameEvent = (Write | Marker) & { seq: number; cause?: number; by?: string | string[]; pending?: true };

/** The state before any entry: the format 3 shape, or with `4` the format 4 shape, which has no action memory and no checkpoint counters. */
export const emptyState = (format: 3 | 4 = 3): State => ({
  entities: {}, links: {}, game: {}, rng: 0, nextId: 1, kindIds: {}, streams: {}, ground: {}, ended: null,
  ...(format === 3 ? { checkpoints: 0, checkpointsByLabel: {}, memory: {} } : {}),
  experience: {},
});

/** Applies one event. */
export function apply(state: State, event: Write | Marker): State {
  // Immer's Draft type cannot follow the recursive Value type, so the recipe is typed by hand.
  const recipe = (draft: State): void => {
    switch (event.t) {
      case 'seed':
        draft.rng = event.rng;
        break;
      case 'global':
        if (event.key === undefined) draft.game[event.field] = event.value;
        else (draft.game[event.field] as Record<string, Value>)[event.key] = event.value;
        break;
      case 'create':
        draft.entities[event.id] = { kind: event.kind, fields: event.fields };
        draft.nextId += 1;
        draft.kindIds[event.kind] = (draft.kindIds[event.kind] ?? 0) + 1;
        break;
      case 'set': {
        const entity = draft.entities[event.id];
        if (!entity) throw new Error(`set on missing entity "${event.id}"`);
        if (event.key === undefined) entity.fields[event.field] = event.value;
        else (entity.fields[event.field] as Record<string, Value>)[event.key] = event.value;
        break;
      }
      case 'destroy':
        delete draft.entities[event.id];
        if (draft.memory) delete draft.memory[event.id];
        if (Object.hasOwn(state.experience, event.id)) draft.experience = put(state.experience, event.id, undefined);
        for (const mem of Object.values(draft.memory ?? {})) {
          if (mem.last[event.id] && !mem.last[event.id].whole) {
            delete mem.last[event.id];
          }
        }
        for (const rel of Object.keys(draft.links)) {
          draft.links[rel] = draft.links[rel].filter(([from, to]) => from !== event.id && to !== event.id);
        }
        break;
      case 'ground':
        ((draft.ground ??= {})[cellKey(event.at)] ??= {})[event.layer] = event.value;
        break;
      case 'link':
        (draft.links[event.rel] ??= []).push([event.from, event.to]);
        break;
      case 'unlink':
        draft.links[event.rel] = (draft.links[event.rel] ?? []).filter(([from, to]) => from !== event.from || to !== event.to);
        break;
      case 'roll':
        draft.rng = event.rng;
        break;
      case 'checkpoint':
        draft.checkpoints = (draft.checkpoints ?? 0) + 1;
        draft.checkpointsByLabel ??= {};
        draft.checkpointsByLabel[event.label] = (draft.checkpointsByLabel[event.label] ?? 0) + 1;
        break;
      case 'perceive': {
        const ensure = (agentId: string): AgentMemory => ((draft.memory ??= {})[agentId] ??= { last: {}, actions: [] });
        if (event.kind === 'lost') {
          const mem = ensure(event.agent);
          const rec = mem.last[event.target];
          if (rec) {
            rec.whole = rec.whole || event.whole;
            rec.at = event.at;
            for (const [k, v] of Object.entries(event.fields)) rec.fields[k] = v;
          } else {
            mem.last[event.target] = { whole: event.whole, at: event.at, fields: { ...event.fields } };
          }
        } else if (event.kind === 'seen') {
          const mem = ensure(event.agent);
          const rec = mem.last[event.target];
          if (rec) {
            if (event.whole) rec.whole = false;
            for (const f of event.fields) delete rec.fields[f];
            if (!rec.whole && Object.keys(rec.fields).length === 0) {
              delete mem.last[event.target];
            }
          }
        } else if (event.kind === 'action') {
          const entry: PerceivedAction = {
            actor: event.actor,
            archetype: event.archetype,
            intent: event.intent,
            at: event.at,
          };
          for (const agentId of event.by) {
            const mem = ensure(agentId);
            mem.actions.push({ ...entry });
            if (mem.actions.length > MAX_MEMORY_LENGTH) {
              mem.actions.splice(0, mem.actions.length - MAX_MEMORY_LENGTH);
            }
          }
        }
        break;
      }
      // Report keys are authored strings, so these rebuild what they change rather than write through the draft.
      case 'observe': {
        const held = heldOf(state, event.agent, event.report);
        const entry: Experience = { ...own(held, event.key) };
        entry.current = { fields: event.fields, ...(event.subject ? { subject: event.subject } : {}) };
        if (event.recall !== false) {
          entry.base = event.fields;
          delete entry.edit;
        }
        draft.experience = withHeld(state, event.agent, event.report, put(held, event.key, entry));
        break;
      }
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
          else entry.edit = event.op === 'forget' ? {} : { fields: event.fields };
          held = put(held, key, kept(entry));
        }
        draft.experience = withHeld(state, event.agent, event.report, held);
        break;
      }
      case 'end':
        draft.ended = event.outcome;
        break;
      case 'intent':
        if (event.rng !== undefined) draft.streams[event.seat] = event.rng;
        break;
      case 'signal':
        break;
    }
  };
  return (produce as (base: State, recipe: (draft: State) => void) => State)(state, recipe);
}

/**
 * Rebuilds state from a log: no rules run, only the recorded writes. The seed
 * entry says which shape the state has; the empty log is the format 4 start.
 * A format 4 log holds no `perceive` or `checkpoint` entry.
 */
export function fold(log: readonly GameEvent[]): State {
  const first = log[0];
  const format = first?.t === 'seed' && first.format === 3 ? 3 : 4;
  return log.reduce<State>((state, event) => {
    if (format === 4 && (event.t === 'perceive' || event.t === 'checkpoint')) {
      throw new RuleError('diverged', `entry ${event.seq} (${event.t}) is not part of a format 4 log`);
    }
    return apply(state, event);
  }, emptyState(format));
}
