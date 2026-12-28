// A session evaluates expressions against one state. It turns stored values
// into what CEL expects (and back), reads fields, computes derived values on
// demand, and follows relations. State never changes under a session: every
// write produces a new state and a new session.

import { Cell, type HostCall, type SpaceHost } from '../lib/functions.ts';
import { RuleError, type Compiled, type FieldSpec, type KindSpec, type Registry, type VisibleSpec } from '../compile/program.ts';
import type { ValueType } from '../types.ts';
import { showType } from '../types.ts';
import { produce } from 'immer';
import type { Ground } from './map.ts';
import { textKey, type GroundAnswers } from '../compile/memo.ts';
import { idsOf, type State, type Value } from './state.ts';

/** What stays fixed for a whole match: the space, its host, and the seats. */
export interface World {
  /** The geometry host of the map, built once per map. */
  host: SpaceHost;
  /** Live ground lookups, blocking predicates, and lazy mapAt. Absent when the ruleset has no grid. */
  ground?: Ground;
  space: { width: number; height: number; unit: number; /** Present in a vertical space. */ levels?: number };
  seats: string[];
}

interface Handle {
  id: string;
}

/**
 * The lists of cells that state holds, as expressions see them. An area's cells are read again after every write to the
 * ground, and a frozen list never changes, so each is made once, for as long as something holds it.
 */
const storedCells = new WeakMap<Value[], Cell[]>();

/** Converts a CEL result into a stored value. Needs no type: the shapes are distinct. */
export function dehydrate(value: unknown): Value {
  if (typeof value === 'bigint') return Number(value);
  if (value instanceof Cell) return value.z === undefined ? { x: Number(value.x), y: Number(value.y) } : { x: Number(value.x), y: Number(value.y), z: Number(value.z) };
  if (Array.isArray(value)) return value.map(dehydrate);
  if (value instanceof Map) return Object.fromEntries([...value].map(([key, item]) => [String(key), dehydrate(item)]));
  if (typeof value === 'object' && value !== null) return (value as Handle).id;
  return value as Value;
}

/** Scenario files write a cell as `[x, y]`, or `[x, y, z]` in a vertical space; state holds `{ x, y }` or `{ x, y, z }`. */
export function normalize(type: ValueType, value: unknown): unknown {
  if (type.k === 'cell' && Array.isArray(value) && (value.length === 2 || value.length === 3)) return value.length === 2 ? { x: value[0], y: value[1] } : { x: value[0], y: value[1], z: value[2] };
  if (type.k === 'list' && Array.isArray(value)) return value.map((item) => normalize(type.of, item));
  if (type.k === 'map' && typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(type.val, item)]));
  }
  return value;
}

/** Why `value` is not a valid `type`, or null when it is. Strict: nothing is coerced. */
export function invalid(registry: Registry, world: World, state: State, type: ValueType, value: unknown): string | null {
  const wrong = () => `${JSON.stringify(value)} is not a valid ${showType(type)}`;
  switch (type.k) {
    case 'int': return Number.isSafeInteger(value) ? null : wrong();
    case 'number': return typeof value === 'number' && Number.isFinite(value) ? null : wrong();
    case 'bool': return typeof value === 'boolean' ? null : wrong();
    case 'string': return typeof value === 'string' ? null : wrong();
    case 'seat': return typeof value === 'string' && world.seats.includes(value) ? null : `${JSON.stringify(value)} is not a seat in this match`;
    case 'enum': return typeof value === 'string' && registry.enums.get(type.name)!.includes(value) ? null : wrong();
    case 'cell': {
      const cell = value as { x?: unknown; y?: unknown; z?: unknown } | null;
      // A cell has the coordinates of its space: two in a flat one, three in a vertical one.
      const vertical = world.space.levels !== undefined;
      const ok = typeof cell === 'object' && cell !== null && Number.isSafeInteger(cell.x) && Number.isSafeInteger(cell.y)
        && (vertical ? Number.isSafeInteger(cell.z) : cell.z === undefined) && Object.keys(cell).length === (vertical ? 3 : 2);
      return ok ? null : vertical ? `${JSON.stringify(value)} is not a cell: a cell in a vertical space is [x, y, z]` : wrong();
    }
    case 'ref': {
      const entity = typeof value === 'string' ? state.entities[value] : undefined;
      return entity && entity.kind === type.kind ? null : `${JSON.stringify(value)} is not an existing ${type.kind}`;
    }
    case 'list':
      if (!Array.isArray(value)) return wrong();
      for (const item of value) {
        const reason = invalid(registry, world, state, type.of, item);
        if (reason) return reason;
      }
      return null;
    case 'map': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) return wrong();
      for (const [key, item] of Object.entries(value)) {
        const reason = invalid(registry, world, state, type.key, key) ?? invalid(registry, world, state, type.val, item);
        if (reason) return reason;
      }
      if (type.key.k === 'enum') {
        const missing = registry.enums.get(type.key.name)!.filter((key) => !Object.hasOwn(value, key));
        if (missing.length > 0) return `map is missing ${missing.join(', ')}`;
      }
      return null;
    }
  }
}

export interface DerivedEntry {
  value: unknown;
  deps: Set<string>;
  calls?: HostCall[];
  rebind: boolean;
}

export interface DerivedCache {
  entries: Map<string, DerivedEntry>;
  byDep: Map<string, Set<string>>;
}

/** Whether a value of this type can hold an entity. */
export function containsRef(type: ValueType): boolean {
  if (type.k === 'ref') return true;
  if (type.k === 'list') return containsRef(type.of);
  if (type.k === 'map') return containsRef(type.val);
  return false;
}

/** What was read of the state: one dependency, or the finished list of them for something worked out. */
export type Reads = string | Set<string>;

export const globalDep = (name: string): string => `g:${name}`;
export const kindDep = (kind: string): string => `k:${kind}`;
export const fieldDep = (id: string, name: string): string => `f:${id}\u0000${name}`;
export const relationDep = (rel: string, side: 'from' | 'to', id: string): string => `r:${rel}\u0000${side}\u0000${id}`;

/** The dependency a read of what `agent` holds or recalls of `report` records. */
export const experienceDep = (agent: string, report: string): string => `x:${agent}\u0000${report}`;

/** The dependency a function that reads the ground records, whichever cells it read. */
export const GROUND_DEP = 'm:';

/** What an evaluation being tracked has read, and the finished lists of reads already added to it. */
interface Tracker {
  deps: Set<string>;
  added: Set<Set<string>>;
}

/** A read of a field of an entity being made, whose `init` has not been worked out yet. `instantiate` works it out first and asks again. */
export class NotYet extends RuleError {
  readonly entity: string;
  readonly field: string;
  constructor(entity: string, kind: string, field: string) {
    super('missing', `${kind}.${field} of "${entity}" has no value yet`);
    this.entity = entity;
    this.field = field;
  }
}

export class Session {
  private readonly derived: Map<string, DerivedEntry>;
  private readonly derivedByDep: Map<string, Set<string>> | null;
  private readonly computing = new Set<string>();
  private readonly handles = new Map<string, Handle>();
  private readonly globals: Record<string, unknown>;
  private tracker: Tracker | null = null;
  readonly registry: Registry;
  readonly state: State;
  readonly world: World;
  /** The agent entity id whose view this is. Absent: the session sees everything, as the rules do. */
  readonly viewer?: string;
  private unfiltered: Session | null = null;
  /** What each function that reads the state gave here, by its arguments, and what it read to give it. */
  private readonly calls = new Map<object, Map<string, { value: unknown; deps: Set<string> }>>();
  /** What the functions that read only the map gave on this state's ground, once one is asked. */
  groundAnswers?: GroundAnswers;

  constructor(registry: Registry, state: State, world: World, viewer?: string, derivedCache?: DerivedCache) {
    this.registry = registry;
    this.state = state;
    this.world = world;
    this.viewer = viewer;
    this.derived = derivedCache ? derivedCache.entries : new Map();
    this.derivedByDep = derivedCache ? derivedCache.byDep : null;
    this.globals = registry.globalsFor(this);
  }

  /** Records a state read dependency when an evaluation is being tracked. */
  noteDep(dep: string): void {
    this.tracker?.deps.add(dep);
  }

  /** Records every read of something worked out before. Its list no longer grows, so one evaluation adds it once however often it asks. */
  private noteAll(deps: Set<string>): void {
    if (!this.tracker || this.tracker.added.has(deps)) return;
    this.tracker.added.add(deps);
    for (const dep of deps) this.tracker.deps.add(dep);
  }

  /** Records what something read before had read. */
  note(reads: Reads): void {
    if (typeof reads === 'string') this.noteDep(reads);
    else this.noteAll(reads);
  }

  /** Evaluates an expression while recording all state read dependencies into `deps`. */
  evalTracked(compiled: Compiled, vars: Record<string, unknown>, deps: Set<string>): unknown {
    return this.tracking(deps, () => this.eval(compiled, vars));
  }

  /** Runs `run`, adding every state read it makes to `deps`, and all of `deps` to whatever tracks this one. */
  tracking<T>(deps: Set<string>, run: () => T): T {
    const outer = this.tracker;
    this.tracker = { deps, added: new Set() };
    try {
      return run();
    } finally {
      this.tracker = outer;
      if (outer) for (const dep of deps) outer.deps.add(dep);
    }
  }

  /** Runs `run` with no state read recorded: the caller records what stands for all of them. */
  untracked<T>(run: () => T): T {
    const outer = this.tracker;
    this.tracker = null;
    try {
      return run();
    } finally {
      this.tracker = outer;
    }
  }

  /** The geometry host of the map, built once per map. */
  get host(): SpaceHost {
    return this.world.host;
  }

  /**
   * Evaluates a `VisibleSpec` against the unfiltered state.
   * When `viewerId` is absent, only viewer-independent specs can return `true`.
   */
  evalVisible(spec: VisibleSpec | undefined, viewerId?: string, selfId?: string, selfKind?: string, deps?: Set<string>): boolean {
    if (!spec) return true;
    if (spec.constant !== undefined) return spec.constant;
    if (this.viewer !== undefined) {
      return (this.unfiltered ??= new Session(this.registry, this.state, this.world)).evalVisible(spec, viewerId, selfId, selfKind, deps);
    }
    const vars: Record<string, unknown> = {};
    if (selfId !== undefined) vars.self = this.handle(selfId, selfKind!);
    const run = (compiled: Compiled) => (deps ? this.evalTracked(compiled, vars, deps) : this.eval(compiled, vars)) === true;
    if (spec.expr) {
      if (spec.usesViewer) {
        if (viewerId === undefined) return false;
        const viewerEntity = this.state.entities[viewerId];
        if (!viewerEntity) return false;
        vars.viewer = this.handle(viewerId, viewerEntity.kind);
      }
      return run(spec.expr);
    }
    if (spec.byKind) {
      if (viewerId === undefined) return spec.default ?? false;
      const viewerEntity = this.state.entities[viewerId];
      if (!viewerEntity) return false;
      const compiled = spec.byKind.get(viewerEntity.kind);
      if (!compiled) return spec.default ?? false;
      vars.viewer = this.handle(viewerId, viewerEntity.kind);
      return run(compiled);
    }
    return true;
  }

  /**
   * Whether `viewerId` is aware of entity `targetId`'s existence.
   * An agent is always aware of its own existence (`kind.visible` is skipped for `viewer == self`).
   */
  entityVisible(viewerId: string, targetId: string): boolean {
    if (viewerId === targetId) return true;
    const entity = this.state.entities[targetId];
    if (!entity) return false;
    return this.evalVisible(this.kind(entity.kind).visible, viewerId, targetId, entity.kind);
  }

  /**
   * Whether `viewerId` may see a field (of entity `id`) or a global (no id).
   * The visibility expression itself is evaluated with everything in sight.
   */
  visibleTo(viewerId: string, spec: FieldSpec, id?: string, kind?: string): boolean {
    return this.evalVisible(spec.visible, viewerId, id, kind);
  }

  /** `aware(e)` in CEL: true outside a view, or when the viewing agent is aware of `id`. */
  isAware(id: string): boolean {
    if (this.viewer === undefined) return true;
    return this.entityVisible(this.viewer, id);
  }

  /** `aware(e, 'f')` in CEL: true outside a view, or when the viewing agent is aware of `id` and its field/derived `name`. */
  isAwareField(id: string, kind: KindSpec, name: string): boolean {
    if (this.viewer === undefined) return true;
    if (!this.entityVisible(this.viewer, id)) return false;
    const fieldSpec = kind.fields.get(name);
    if (fieldSpec) return this.visibleTo(this.viewer, fieldSpec, id, kind.name);
    if (kind.derived.has(name)) {
      try {
        this.readDerived(id, kind, name);
        return true;
      } catch (error) {
        if (error instanceof RuleError && error.code === 'hidden') return false;
        throw error;
      }
    }
    return false;
  }

  /** The variables every expression has, as a new scope to add others to. */
  scope(): Record<string, unknown> {
    return { ...this.globals };
  }

  /** Evaluates an expression with the given (already hydrated) variables. */
  eval(compiled: Compiled, vars: Record<string, unknown> = {}): unknown {
    return this.evalIn(compiled, { ...this.globals, ...vars });
  }

  /** Evaluates an expression in a scope made with `scope`, which several can share. */
  evalIn(compiled: Compiled, scope: Record<string, unknown>): unknown {
    const previous = this.registry.active;
    this.registry.active = this;
    try {
      return compiled.run(scope);
    } catch (error) {
      if (error instanceof RuleError) throw error;
      const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
      throw new RuleError('expression', `${compiled.path}: ${reason} (in \`${compiled.source}\`)`);
    } finally {
      this.registry.active = previous;
    }
  }

  /** Converts a stored value into what CEL expects for its type. */
  hydrate(value: Value, type: ValueType): unknown {
    switch (type.k) {
      case 'int': return BigInt(value as number);
      case 'cell': {
        const cell = value as { x: number; y: number; z?: number };
        return new Cell(BigInt(cell.x), BigInt(cell.y), cell.z === undefined ? undefined : BigInt(cell.z));
      }
      case 'ref': return this.handle(value as string, type.kind);
      case 'list': {
        const items = value as Value[];
        if (type.of.k !== 'cell' || !Object.isFrozen(items)) return items.map((item) => this.hydrate(item, type.of));
        let cells = storedCells.get(items);
        if (!cells) storedCells.set(items, cells = items.map((item) => this.hydrate(item, type.of) as Cell));
        return cells;
      }
      case 'map':
        return new Map(Object.entries(value as Record<string, Value>).map(([key, item]) => [key, this.hydrate(item, type.val)]));
      default: return value;
    }
  }

  handle(id: string, kind: string): Handle {
    let handle = this.handles.get(id);
    if (!handle) {
      handle = new (this.kind(kind).handle)(this, id);
      this.handles.set(id, handle);
    }
    return handle;
  }

  entitiesOf(kind: string): Handle[] {
    this.noteDep(kindDep(kind));
    const ids = idsOf(this.state, kind);
    return (this.viewer === undefined ? ids : ids.filter((id) => this.entityVisible(this.viewer!, id))).map((id) => this.handle(id, kind));
  }

  readGlobal(name: string): unknown {
    this.noteDep(globalDep(name));
    const spec = this.registry.globals.get(name)!;
    if (this.viewer !== undefined && !this.visibleTo(this.viewer, spec)) {
      throw new RuleError('hidden', `game.${name} is hidden from agent "${this.viewer}"`);
    }
    return this.hydrate(this.state.game[name], spec.type);
  }

  readField(id: string, kind: KindSpec, name: string): unknown {
    this.noteDep(fieldDep(id, name));
    const entity = this.state.entities[id];
    if (!entity) throw new RuleError('missing', `${kind.name} "${id}" no longer exists`);
    if (this.viewer !== undefined && !this.entityVisible(this.viewer, id)) {
      throw new RuleError('hidden', `${kind.name} "${id}" is hidden from agent "${this.viewer}"`);
    }
    const spec = kind.fields.get(name)!;
    if (this.viewer !== undefined && !this.visibleTo(this.viewer, spec, id, kind.name)) {
      throw new RuleError('hidden', `${kind.name}.${name} of "${id}" is hidden from agent "${this.viewer}"`);
    }
    const value = entity.fields[name];
    if (value === undefined && spec.init) throw new NotYet(id, kind.name, name);
    return this.hydrate(value, spec.type);
  }

  readDerived(id: string, kind: KindSpec, name: string): unknown {
    const key = `${id}\u0000${name}`;
    const outer = this.registry.trace;
    const spec = kind.derived.get(name)!;
    const cached = this.derived.get(key);
    if (cached) {
      this.noteAll(cached.deps);
      // A traced reader is shown the host calls the value was computed from, cached or not.
      if (outer && cached.calls) outer.push(...cached.calls);
      return cached.rebind ? this.hydrate(cached.value as Value, spec.type) : cached.value;
    }
    if (this.computing.has(key)) throw new RuleError('cycle', `derived value ${kind.name}.${name} depends on itself`);
    if (!this.state.entities[id]) throw new RuleError('missing', `${kind.name} "${id}" no longer exists`);
    if (this.viewer !== undefined && !this.entityVisible(this.viewer, id)) {
      throw new RuleError('hidden', `${kind.name} "${id}" is hidden from agent "${this.viewer}"`);
    }
    this.computing.add(key);
    const calls: HostCall[] = [];
    if (outer) this.registry.trace = calls;
    const deps = new Set<string>([`e:${id}`]);
    const outerTracker = this.tracker;
    this.tracker = { deps, added: new Set() };
    try {
      const self = this.handle(id, kind.name);
      const value = spec.each
        ? new Map(spec.each.keys.map((item) => [item, this.eval(spec.value, { self, [spec.each!.variable]: item })]))
        : this.eval(spec.value, { self });
      const rebind = containsRef(spec.type);
      const entry: DerivedEntry = {
        value: rebind ? dehydrate(value) : value,
        deps,
        ...(outer ? { calls } : {}),
        rebind,
      };
      this.derived.set(key, entry);
      if (this.derivedByDep) {
        for (const dep of deps) {
          let set = this.derivedByDep.get(dep);
          if (!set) {
            set = new Set();
            this.derivedByDep.set(dep, set);
          }
          set.add(key);
        }
      }
      return value;
    } finally {
      this.tracker = outerTracker;
      this.noteAll(deps);
      this.computing.delete(key);
      if (outer) {
        this.registry.trace = outer;
        outer.push(...calls);
      }
    }
  }

  /** What a derived value that has been read here read in turn. Undefined once a write has dropped it from what the match keeps. */
  derivedDeps(id: string, name: string): Set<string> | undefined {
    return this.derived.get(`${id}\u0000${name}`)?.deps;
  }

  /**
   * What a function that reads the state gives for `args`: what it gave before in this session, whose facts never
   * change. One that reads evidence gives it for the `agent` whose evidence that is. `run` works it out.
   */
  readCall(fn: object, params: Iterable<ValueType>, args: readonly unknown[], run: () => unknown, agent?: string): unknown {
    let calls = this.calls.get(fn);
    if (!calls) this.calls.set(fn, calls = new Map());
    // An agent's evidence is one more argument. Every call of one function has it, or none does.
    const key = agent === undefined ? textKey(params, args) : `${agent.length}:${agent};${textKey(params, args)}`;
    let call = calls.get(key);
    if (!call) {
      const deps = new Set<string>();
      calls.set(key, call = { value: this.tracking(deps, run), deps });
    } else this.noteAll(call.deps);
    return call.value;
  }

  readRelation(id: string, kind: KindSpec, name: string): Handle[] {
    if (this.viewer !== undefined && !this.entityVisible(this.viewer, id)) {
      throw new RuleError('hidden', `${kind.name} "${id}" is hidden from agent "${this.viewer}"`);
    }
    const { rel, side, other } = kind.traversals.get(name)!;
    this.noteDep(relationDep(rel, side, id));
    const links = this.state.links[rel] ?? [];
    const ids = side === 'from'
      ? links.filter(([from]) => from === id).map(([, to]) => to)
      : links.filter(([, to]) => to === id).map(([from]) => from);
    return (this.viewer === undefined ? ids : ids.filter((otherId) => this.entityVisible(this.viewer!, otherId)))
      .map((otherId) => this.handle(otherId, other));
  }

  /** The messages of every kind check the entity fails. */
  failedChecks(id: string): string[] {
    const entity = this.state.entities[id];
    const kind = this.kind(entity.kind);
    const self = this.handle(id, kind.name);
    return kind.checks.filter((check) => this.eval(check.that, { self }) !== true).map((check) => check.message);
  }

  private kind(name: string): KindSpec {
    return this.registry.kinds.get(name)!;
  }
}

/** The state as `agentId` may know it: every entity, link, field, and global hidden from that agent is left out. */
export function agentViewOf(registry: Registry, state: State, world: World, agentId: string): State {
  if (!registry.secrets) return state;
  const session = new Session(registry, state, world);
  return (produce as (base: State, recipe: (draft: State) => void) => State)(state, (draft) => {
    for (const spec of registry.globals.values()) {
      if (!session.visibleTo(agentId, spec)) delete draft.game[spec.name];
    }
    const hidden = new Set<string>();
    for (const [id, entity] of Object.entries(state.entities)) {
      if (!session.entityVisible(agentId, id)) {
        hidden.add(id);
        delete draft.entities[id];
        continue;
      }
      for (const spec of registry.kinds.get(entity.kind)!.fields.values()) {
        if (!session.visibleTo(agentId, spec, id, entity.kind)) delete draft.entities[id].fields[spec.name];
      }
    }
    if (hidden.size > 0) {
      for (const [rel, pairs] of Object.entries(state.links)) {
        draft.links[rel] = pairs.filter(([from, to]) => !hidden.has(from) && !hidden.has(to));
      }
    }
    for (const id of Object.keys(draft.experience)) {
      if (id !== agentId) delete draft.experience[id];
    }
  });
}

/**
 * The state as `seat` may know it: viewer-independent items are always present;
 * viewer-dependent items are present when any live agent of `seat` is aware of them.
 */
export function viewOf(registry: Registry, state: State, world: World, seat: string): State {
  if (!registry.secrets) return state;
  const session = new Session(registry, state, world);
  const agents = Object.entries(state.entities)
    .filter(([, entity]) => {
      const agent = registry.kinds.get(entity.kind)?.agent;
      return agent !== undefined && entity.fields[agent.seat] === seat;
    })
    .map(([id]) => id);
  const agentSet = new Set(agents);
  return (produce as (base: State, recipe: (draft: State) => void) => State)(state, (draft) => {
    for (const spec of registry.globals.values()) {
      const ok = !spec.visible
        ? true
        : !spec.visible.usesViewer
          ? session.evalVisible(spec.visible)
          : agents.some((a) => session.visibleTo(a, spec));
      if (!ok) delete draft.game[spec.name];
    }
    const hidden = new Set<string>();
    for (const [id, entity] of Object.entries(state.entities)) {
      const kind = registry.kinds.get(entity.kind)!;
      const entityOk = agents.includes(id) || (!kind.visible
        ? true
        : !kind.visible.usesViewer
          ? session.evalVisible(kind.visible, undefined, id, entity.kind)
          : agents.some((a) => session.entityVisible(a, id)));
      if (!entityOk) {
        hidden.add(id);
        delete draft.entities[id];
        continue;
      }
      for (const spec of kind.fields.values()) {
        const fieldOk = !spec.visible
          ? true
          : !spec.visible.usesViewer
            ? session.evalVisible(spec.visible, undefined, id, entity.kind)
            : agents.some((a) => session.entityVisible(a, id) && session.visibleTo(a, spec, id, entity.kind));
        if (!fieldOk) delete draft.entities[id].fields[spec.name];
      }
    }
    if (hidden.size > 0) {
      for (const [rel, pairs] of Object.entries(state.links)) {
        draft.links[rel] = pairs.filter(([from, to]) => !hidden.has(from) && !hidden.has(to));
      }
    }
    for (const id of Object.keys(draft.experience)) {
      if (!agentSet.has(id)) delete draft.experience[id];
    }
  });
}
