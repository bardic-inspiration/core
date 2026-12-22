// The one generic machinery. A match is a state, a log, and a stack of
// frames; the ruleset's `flow` is the bottom frame. `advance` executes
// effects until a prompt needs a seat's decision or the match ends, so a
// seat's turn and a mid-resolution reaction are the same thing: a prompt
// frame on the stack. The stack is plain data, so a match can be saved at any
// decision and resumed.

import { freeze } from 'immer';
import { RuleError, TARGETS, type BehaviorSpec, type Compiled, type Fx, type IntentSpec, type Registry, type SetTarget } from '../compile/program.ts';
import { canonicalJson, hashMap, hashScenario } from '../hash.ts';
import { cellKey, type HostCall } from '../lib/functions.ts';
import type { ValueType } from '../types.ts';
import { CORE_VERSION } from '../version.ts';
import { instantiate, newEntityId } from './instantiate.ts';
import { resolveCoverageSink, type CoverageSink, type CoverageTracker } from './coverage.ts';
import { isStepAligned } from './range.ts';
import { chooseValues, evidenceOf, publicEntities, publicMapOf, scoreOptions, type Evidence, type EvidenceRequest, type EvidenceSeat } from './request.ts';
import { hashSeed, nextRandom, rollDice } from './rng.ts';
import type { Scenario } from './scenario.ts';
import { Session, agentViewOf, dehydrate, experienceDep, invalid, viewOf, type DerivedCache } from './session.ts';
import { captureBinding, contactKeys, resolveBinding, type Binding } from './recognition.ts';
import { dialectOf, publicDialect } from '../validate.ts';
import { checkMetadata } from './metadata.ts';
import { apply, emptyState, fold, heldOf, own, recalled, type GameEvent, type Marker, type State, type Value, type Write } from './state.ts';

/**
 * Refuses a format 4 snapshot that is not the match it claims to be, before anything runs: its format, its seed
 * metadata, and that its state and the bindings in its frames are what its own log folds to.
 */
function checkSnapshot(registry: Registry, scenario: Scenario, snapshot: Snapshot): void {
  const diverged = (message: string) => new RuleError('diverged', message);
  const input = snapshot as Partial<Snapshot> | null;
  if (input === null || typeof input !== 'object') throw diverged('the snapshot is not a format 4 snapshot: expected an object holding format 4');
  if (input.format !== 4) {
    throw diverged(`the snapshot is not a format 4 snapshot: it has ${input.format === undefined ? 'no format' : `format ${JSON.stringify(input.format)}`}, expected format 4`);
  }
  const log = input.log;
  const first = Array.isArray(log) ? log[0] : undefined;
  if (first?.t !== 'seed') throw diverged('the snapshot is not a format 4 snapshot: its log does not start with its seed');
  checkMetadata(registry, scenario, first, 'the snapshot');
  if (input.seed !== first.seed) throw diverged(`the snapshot's seed (${JSON.stringify(input.seed)}) is not its log's (${JSON.stringify(first.seed)})`);
  if (canonicalJson(fold(log!)) !== canonicalJson(input.state)) throw diverged('the snapshot\'s state is not what its log folds to');
  const made = new Map<string, number>();
  for (const e of log!) if (e.t === 'create') made.set(e.id, e.seq);
  for (const frame of input.stack ?? []) {
    if (frame.f !== 'block') continue;
    for (const target of frame.targets ?? []) {
      const at = target.binding && made.get(target.binding.id);
      if (target.binding && at !== target.binding.created) {
        throw diverged(`the snapshot's binding of "${target.param}" names ${target.binding.id} as created at entry ${target.binding.created}, which its log does not hold`);
      }
    }
  }
}

function affectedDeps(prevState: State, event: Write | Marker): string[] {
  switch (event.t) {
    case 'global':
      return [`g:${event.field}`];
    case 'set':
      return [`f:${event.id}\u0000${event.field}`];
    case 'create':
      return [`k:${event.kind}`, `e:${event.id}`];
    case 'destroy': {
      const dead = prevState.entities[event.id];
      const keys = [`e:${event.id}`, ...Object.keys(own(prevState.experience, event.id) ?? {}).map((report) => experienceDep(event.id, report))];
      if (dead) {
        keys.push(`k:${dead.kind}`);
        for (const f of Object.keys(dead.fields)) keys.push(`f:${event.id}\u0000${f}`);
      }
      for (const [rel, pairs] of Object.entries(prevState.links)) {
        for (const [from, to] of pairs) {
          if (from === event.id || to === event.id) {
            keys.push(`r:${rel}\u0000from\u0000${from}`, `r:${rel}\u0000to\u0000${to}`);
          }
        }
      }
      return keys;
    }
    case 'link':
    case 'unlink':
      return [`r:${event.rel}\u0000from\u0000${event.from}`, `r:${event.rel}\u0000to\u0000${event.to}`];
    case 'ground':
      return [`m:${cellKey(event.at)}`];
    // What an agent holds or recalls of one report type, which `reports`, `recall` and `recallOf` read.
    case 'observe':
    case 'withdraw':
    case 'memory':
      return [experienceDep(event.agent, event.report)];
    default:
      return [];
  }
}

function indexDeps<K>(byDep: Map<string, Set<K>>, key: K, deps: Iterable<string>): void {
  for (const dep of deps) {
    let set = byDep.get(dep);
    if (!set) {
      set = new Set();
      byDep.set(dep, set);
    }
    set.add(key);
  }
}

function unindexDeps<K>(byDep: Map<string, Set<K>>, key: K, deps: Iterable<string>): void {
  for (const dep of deps) {
    const set = byDep.get(dep);
    if (set) {
      set.delete(key);
      if (set.size === 0) byDep.delete(dep);
    }
  }
}

interface Var {
  t: ValueType;
  v: Value;
}
type Vars = Record<string, Var>;
/** Where an effect sits: its block and index. */
type At = [block: string, index: number];

/**
 * A block frame carries `cause`: the `seq` of the intent or signal its
 * effects run under, which every entry they log records. The flow has none.
 * In format 4, `root` marks the block of an outer action: the intent a choice
 * or ruling enters outside any unresolved action. Leaving it settles the action.
 * `toPrompt` names the intent a prompt's `as` takes returns from, and
 * `fromReaction` marks a reaction, whose returns pass to the next one.
 */
type Frame =
  | { f: 'block'; block: string; pc: number; vars: Vars; boundary: boolean; cause?: number; root?: true; targets?: Target[]; returns?: { local: string; returned: string }[]; toPrompt?: string; fromReaction?: true }
  | { f: 'each'; at: At; items: Value[]; i: number; entered?: true }
  | { f: 'while'; at: At; entered?: true }
  | { f: 'emit'; signal: string; args: Vars; i: number; seq: number; as?: { local: string; returned: string }[] }
  | { f: 'prompt'; at: At; agent: string; given: Vars; asked: boolean; finished: boolean; defaults?: Vars; none?: true };

/** What `targets(param)` reads in an intent's effects: the entity a contact pointed at when its option was offered. Never shown to a driver. */
interface Target {
  param: string;
  kind: string;
  binding?: Binding;
}

/** Bounds for a ranged scalar parameter, evaluated in the deciding agent's view. */
export interface RangeSpec {
  type: 'int' | 'number';
  min: number;
  max: number;
  step?: number;
}

/** One legal intent a seat may choose: every discrete param bound, every gate passed. */
export interface Option {
  readonly intent: string;
  readonly params: Readonly<Record<string, Value>>;
  readonly ranges?: Readonly<Record<string, Readonly<RangeSpec>>>;
}

export interface Decision {
  readonly seat: string;
  readonly agent: string;
  readonly options: readonly Option[];
}

/** A filter over a decision's options: an intent name and any params that must match. */
export interface OptionQuery {
  intent: string;
  params?: Record<string, Value>;
}

function valueEquals(a: Value, b: Value): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => valueEquals(item, b[i]));
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => Object.hasOwn(b, key) && valueEquals(a[key], b[key]));
}

/**
 * Returns the indexes (in option order) of every option whose `intent` equals
 * `query.intent` and whose `params` deeply equal every key supplied in
 * `query.params` (ignoring keys `query.params` omits).
 */
export function findOptions(decision: Decision, query: OptionQuery): number[] {
  const wanted = query.params ? Object.entries(query.params) : [];
  const matches: number[] = [];
  for (let i = 0; i < decision.options.length; i++) {
    const option = decision.options[i];
    if (option.intent !== query.intent) continue;
    if (wanted.every(([key, value]) => Object.hasOwn(option.params, key) && valueEquals(option.params[key], value))) {
      matches.push(i);
    }
  }
  return matches;
}

/** One gate of one candidate: whether it held, and what it asked the host. */
export interface GateResult {
  source: string;
  /** `error` only after a gate that failed: a later gate may rely on an earlier one holding. */
  result: 'pass' | 'fail' | 'hidden' | 'error';
  error?: string;
  calls: HostCall[];
}

/** One way to bind an offered intent's params, legal or not. */
export interface Candidate {
  params: Record<string, Value>;
  ranges?: Record<string, RangeSpec>;
  legal: boolean;
  /** Its index among the decision's options, when legal. */
  option?: number;
  /** Every gate, in order. All are evaluated, also past the first that fails. */
  gates: GateResult[];
}

/** One evaluation of a param's domain, under the params bound before it. */
export interface DomainTrace {
  param: string;
  given: Record<string, Value>;
  /** How many values the domain held. */
  size: number;
  /** True when evaluating the domain read something hidden from the deciding agent. */
  hidden?: boolean;
  calls: HostCall[];
}

export interface IntentExplanation {
  intent: string;
  domains: DomainTrace[];
  candidates: Candidate[];
}

/** Why the pending decision offers what it does: see `Match.explain`. */
export interface Explanation {
  seat: string;
  agent: string;
  intents: IntentExplanation[];
}

export interface Snapshot {
  seed: string;
  state: State;
  stack: Frame[];
  log: GameEvent[];
  decisions: number;
  awareness?: Record<string, Record<string, Record<string, Value>>>;
  /** Uncommitted seat stream position after pick() at this prompt. */
  drawn?: number;
  rolls?: number[];
  /** Format 4 only. The snapshot's format. */
  format?: 4;
  /** Format 4 only. The failed check that stopped play: a restored match stays stopped. */
  stopped?: { message: string };
  /** Format 4 only. The entity behind each contact of each option of the pending decision, by option; null where an option has none. */
  offered?: (Record<string, Binding> | null)[];
}

/** A change a referee seat authors directly. Each must still be an instance of what the ruleset declares. */
export type Authored =
  | { create: { kind: string; id?: string; fields?: Record<string, unknown> } }
  | { set: { id: string; field: string; key?: string; value: unknown } }
  | { destroy: string }
  | { ground: { at: number[] | { x: number; y: number; z?: number }; layer: string; value: unknown } }
  | { link: { rel: string; from: string; to: string } }
  | { unlink: { rel: string; from: string; to: string } };

const SEAT: ValueType = { k: 'seat' };
const MAX_STEPS = 1_000_000;

export interface MatchOptions {
  /** FIFO queue of individual die outcomes for debug and rule-testing use. */
  rolls?: number[];
  /** Passive rule coverage tracker; accumulates across matches without altering play. */
  coverage?: CoverageTracker;
}

export class Match {
  private static restoring: Snapshot | null = null;
  state: State = emptyState();
  readonly log: GameEvent[] = [];
  private stack: Frame[] = [];
  private session: Session | null = null;
  private readonly views = new Map<string, Session>();
  private pending: Decision | null = null;
  /** The entity behind each contact of each option of a pending decision. Only the engine holds it: a driver sees the options alone. */
  private readonly offerBindings = new WeakMap<Decision, (Record<string, Binding> | undefined)[]>();
  /** True when restored from a snapshot taken at a pending prompt before `advance` has re-enumerated it. */
  private restoredAtPending = false;
  /** Format 4: the bindings a snapshot held for the pending offer, until `advance` has re-enumerated it and found them the same. */
  private restoredOffer: (Record<string, Binding> | null)[] | null = null;
  /** Where the deciding seat's stream stands after its draws for the pending decision; null when it has not drawn. */
  private drawn: number | null = null;
  /** Format 4: the failed check that stopped play. Every later step raises it again. */
  private stopped: RuleError | null = null;
  private decisions = 0;
  private intents = 0;
  private awareness: Record<string, Record<string, Record<string, Value>>> = {};
  private readonly entityKinds = new Map<string, string>();
  private rolls: number[] = [];
  private replayRoll: ((at: number, n: number, d: number) => number[] | null) | null = null;
  private readonly coverage: CoverageSink | null = null;
  private readonly derivedCache: DerivedCache = { entries: new Map(), byDep: new Map() };
  private readonly endCache = new Map<number, { result: boolean; deps: Set<string>; dirty: boolean }>();
  private readonly endByDep = new Map<string, Set<number>>();
  private readonly checkDeps = new Map<string, Set<string>>();
  private readonly checkByDep = new Map<string, Set<string>>();
  private readonly dirtyChecks = new Set<string>();
  private readonly visCache = new Map<string, { result: boolean; deps: Set<string>; dirty: boolean }>();
  /** The log entry that created each entity, by id. */
  private readonly createdAt = new Map<string, number>();
  private readonly visByDep = new Map<string, Set<string>>();
  /** Format 4: state is checked and victory evaluated at settlement, not after each write. */
  private readonly staged: boolean;
  readonly seed: string;
  readonly registry: Registry;
  readonly scenario: Scenario;

  constructor(registry: Registry, scenario: Scenario, seed: string | number, options?: MatchOptions) {
    this.registry = registry;
    this.scenario = scenario;
    this.seed = String(seed);
    this.staged = dialectOf(registry) !== publicDialect;
    this.state = emptyState(this.staged ? 4 : 3);
    if (options?.coverage) this.coverage = resolveCoverageSink(registry, options.coverage);
    const snapshot = Match.restoring;
    if (snapshot) {
      this.state = snapshot.state;
      this.log.push(...snapshot.log);
      this.stack = structuredClone(snapshot.stack);
      this.restoredAtPending = this.stack[this.stack.length - 1]?.f === 'prompt';
      this.decisions = snapshot.decisions;
      this.drawn = snapshot.drawn ?? null;
      if (this.staged) {
        if (snapshot.stopped) this.stopped = new RuleError('invalid-value', snapshot.stopped.message);
        this.restoredOffer = snapshot.offered ?? null;
      }
      this.intents = snapshot.log.filter((e) => e.t === 'intent').length;
      this.awareness = snapshot.awareness ? structuredClone(snapshot.awareness) : {};
      if (snapshot.rolls) this.rolls = [...snapshot.rolls];
      for (const e of snapshot.log) {
        if (e.t === 'create') {
          this.entityKinds.set(e.id, e.kind);
          this.createdAt.set(e.id, e.seq);
        }
      }
      for (const [id, entity] of Object.entries(this.state.entities)) {
        const checks = registry.kinds.get(entity.kind)?.checks;
        if (checks) for (let i = 0; i < checks.length; i++) this.dirtyChecks.add(`${id}\u0000${i}`);
      }
      return;
    }
    if (options?.rolls) this.rolls = [...options.rolls];
    this.record({
      t: 'seed',
      seed: this.seed,
      rng: hashSeed(this.seed),
      core: CORE_VERSION,
      format: dialectOf(registry).format,
      ruleset: { id: registry.id, version: registry.version },
      extensions: registry.layers.slice(1).map(({ id, version }) => ({ id, version })),
      mapHash: scenario.map ? hashMap(scenario.map) : null,
      scenarioHash: hashScenario(scenario),
    });
    for (const event of scenario.setup) this.record(event);
    this.settlePerception();
    this.stack.push({ f: 'block', block: 'flow', pc: 0, vars: {}, boundary: true });
    if (this.staged) this.settle();
    else this.checkEnd();
  }

  /** @internal */
  setRollOverrides(rolls: number[]): void {
    this.rolls = [...rolls];
  }

  /** @internal */
  setReplayRoll(fn: ((at: number, n: number, d: number) => number[] | null) | null): void {
    this.replayRoll = fn;
  }

  /**
   * The match as plain data. Take it while a decision is pending, restore it
   * with `Match.restore`. Each seat's random stream is part of the state, so
   * a restored match plays on exactly as the original would have.
   */
  snapshot(): Snapshot {
    const offer = this.pending ? this.offerBindings.get(this.pending) : this.restoredOffer;
    return structuredClone({
      seed: this.seed, state: this.state, stack: this.stack, log: this.log, decisions: this.decisions, awareness: this.awareness,
      ...(this.drawn === null ? {} : { drawn: this.drawn }),
      ...(this.rolls.length > 0 ? { rolls: this.rolls } : {}),
      ...(this.staged ? {
        format: 4 as const,
        ...(this.stopped ? { stopped: { message: this.stopped.message } } : {}),
        ...(offer ? { offered: offer.map((bindings) => bindings ?? null) } : {}),
      } : {}),
    });
  }

  static restore(registry: Registry, scenario: Scenario, snapshot: Snapshot, options?: { coverage?: CoverageTracker }): Match {
    if (dialectOf(registry) !== publicDialect) checkSnapshot(registry, scenario, snapshot);
    Match.restoring = structuredClone(snapshot);
    try {
      return new Match(registry, scenario, snapshot.seed, options);
    } finally {
      Match.restoring = null;
    }
  }

  get outcome(): Record<string, Value> | null {
    return this.state.ended;
  }

  /** Every kind check that fails in the current state, as `id: message`. Empty in a sound match. */
  violations(): string[] {
    const session = this.sessionNow();
    return Object.keys(this.state.entities).flatMap((id) => session.failedChecks(id).map((message) => `${id}: ${message}`));
  }

  /** What `seat` may know: the union of its live agents' awareness plus viewer-independent items. A referee sees everything. */
  view(seat: string): State {
    if (!Object.hasOwn(this.scenario.doc.seats, seat)) {
      throw new RuleError('missing', `seat "${seat}" does not exist in this match`);
    }
    if (this.scenario.doc.seats[seat]?.referee) return this.state;
    return viewOf(this.registry, this.state, this.scenario.world, seat);
  }

  /** What `agentId` may know: the state without entities, links, fields, and globals hidden from that agent. */
  agentView(agentId: string): State {
    const entity = this.state.entities[agentId];
    if (!entity) throw new RuleError('missing', `"${agentId}" is not a live entity`);
    if (!this.registry.kinds.get(entity.kind)?.agent) {
      throw new RuleError('invalid-value', `"${agentId}" (${entity.kind}) is not an agent`);
    }
    return agentViewOf(this.registry, this.state, this.scenario.world, agentId);
  }

  /**
   * The session an agent's choices are worked out in. When the ruleset hides
   * anything, legal intents and behavior scores are evaluated through the
   * deciding agent's own view.
   */
  private sessionFor(agentId: string): Session {
    if (!this.registry.secrets) return this.sessionNow();
    let session = this.views.get(agentId);
    if (!session) {
      session = new Session(this.registry, this.state, this.scenario.world, agentId);
      this.views.set(agentId, session);
    }
    return session;
  }

  // ── Running ─────────────────────────────────────────────────────────────

  /** Runs until a seat must decide, and returns that decision; returns null once the match has ended. */
  advance(): Decision | null {
    if (this.stopped) throw this.stopped;
    if (this.pending) return this.pending;
    this.restoredAtPending = false;
    for (let steps = 0; !this.state.ended; steps++) {
      if (steps > MAX_STEPS) throw new RuleError('limit', 'the flow ran a million steps without reaching a decision');
      const top = this.stack[this.stack.length - 1];
      if (!top) {
        // Generic completion is recorded only after settlement finds no winner.
        if (this.staged) this.settle();
        if (!this.state.ended) this.record({ t: 'end', outcome: { result: 'complete' } });
        break;
      }
      switch (top.f) {
        case 'block': {
          const effects = this.registry.blocks.get(top.block)!;
          if (top.pc < effects.length) this.execute(effects[top.pc++], top);
          else this.leave(top);
          break;
        }
        case 'each': {
          const fx = this.effect(top.at) as Extract<Fx, { op: 'each' }>;
          if (top.i >= top.items.length) {
            if (!top.entered) {
              this.coverage?.eachBranch(`${top.at[0]}.${top.at[1]}`, false);
            }
            this.stack.pop();
            break;
          }
          const item = top.items[top.i++];
          // An entity destroyed since the list was taken is skipped.
          if (fx.type.k === 'ref' && !this.state.entities[item as string]) break;
          if (!top.entered) {
            top.entered = true;
            this.coverage?.eachBranch(`${top.at[0]}.${top.at[1]}`, true);
          }
          this.push(fx.do, { [fx.as]: { t: fx.type, v: item } });
          break;
        }
        case 'while': {
          const fx = this.effect(top.at) as Extract<Fx, { op: 'while' }>;
          if (this.evaluate(fx.when) === true) {
            if (!top.entered) {
              top.entered = true;
              this.coverage?.whileBranch(`${top.at[0]}.${top.at[1]}`, true);
            }
            this.push(fx.do);
          } else {
            if (!top.entered) {
              this.coverage?.whileBranch(`${top.at[0]}.${top.at[1]}`, false);
            }
            this.stack.pop();
          }
          break;
        }
        case 'emit': {
          const reactions = this.registry.signals.get(top.signal)!.reactions;
          if (top.i >= reactions.length) {
            this.stack.pop();
            const caller = this.stack.findLast((frame) => frame.f === 'block') as Extract<Frame, { f: 'block' }>;
            for (const { local, returned } of top.as ?? []) this.bind(caller, local, top.args[returned]);
            break;
          }
          const index = top.i++;
          const reaction = reactions[index];
          this.coverage?.reactionTriggered(top.signal, index);
          if (reaction.when && this.sessionNow().eval(reaction.when, this.hydrated(top.args)) !== true) break;
          this.coverage?.reactionMatched(top.signal, index);
          this.stack.push({ f: 'block', block: reaction.do, pc: 0, vars: structuredClone(top.args), boundary: true, cause: top.seq, fromReaction: true });
          break;
        }
        case 'prompt': {
          const fx = this.effect(top.at) as Extract<Fx, { op: 'prompt' }>;
          if (top.finished || top.none || (top.asked && !fx.repeat)) {
            this.stack.pop();
            // No option was legal: the defaults come after `ifNone`.
            if (top.none) this.giveDefaults(top, fx);
            break;
          }
          const { agent, seat } = this.resolveAgent(top.agent, fx.agent.path);
          this.settlePerception(this.cause());
          const caught: Record<string, Binding>[] = [];
          const options = this.enumerate(top, fx, seat, agent, undefined, caught);
          if (this.restoredOffer) {
            const held = this.restoredOffer;
            this.restoredOffer = null;
            const now = options.map((_, i) => caught[i] ?? null);
            if (canonicalJson(held) !== canonicalJson(now)) {
              throw new RuleError('diverged', 'the snapshot\'s pending offer disagrees with the evidence its log holds: the bindings it carries are not the ones the actor holds');
            }
          }
          if (options.length === 0) {
            if (top.asked) {
              this.stack.pop();
              break;
            }
            this.coverage?.promptBranch(`${top.at[0]}.${top.at[1]}`, false);
            if (fx.as.length > 0) top.none = true;
            else this.stack.pop();
            if (fx.ifNone) this.push(fx.ifNone);
            break;
          }
          if (this.decisions >= this.scenario.maxDecisions) {
            this.record({ t: 'end', outcome: { result: 'limit' } });
            break;
          }
          if (this.coverage) {
            this.coverage.promptBranch(`${top.at[0]}.${top.at[1]}`, true);
            const offered = new Set<string>();
            for (const option of options) offered.add(option.intent);
            for (const name of offered) this.coverage.intentOffered(name);
          }
          // Drivers share this offer with submit and the recorded intent. A restored
          // prompt also retains any draws made before it was saved.
          this.pending = freeze({ seat, agent, options }, true);
          this.offerBindings.set(this.pending, caught);
          return this.pending;
        }
      }
    }
    this.stack = [];
    return null;
  }

  /**
   * Takes the pending decision: option `index` of the ones `advance` returned.
   * `values` supplies the chosen scalar for every ranged param when the option
   * has `ranges`. `rng` is for a replay, which restores the seat's stream to
   * where the log says the original decision left it.
   */
  submit(index: number, values?: Record<string, number>, rng?: number): void {
    const decision = this.pending;
    if (!decision) throw new RuleError('no-decision', 'there is no pending decision');
    const option = decision.options[index];
    if (!option) throw new RuleError('no-option', `there is no option ${index} to choose`);
    if (!option.ranges) {
      if (values !== undefined) throw new RuleError('invalid-value', `option "${option.intent}" has no ranged parameters`);
    } else {
      if (values === undefined || values === null || typeof values !== 'object' || Array.isArray(values)) {
        throw new RuleError('invalid-value', `option "${option.intent}" requires ranged parameter values`);
      }
      for (const key of Object.keys(values)) {
        if (!Object.hasOwn(option.ranges, key)) {
          throw new RuleError('invalid-value', `unknown ranged parameter "${key}" for intent "${option.intent}"`);
        }
      }
      for (const [key, spec] of Object.entries(option.ranges)) {
        if (!Object.hasOwn(values, key)) {
          throw new RuleError('invalid-value', `missing ranged parameter "${key}" for intent "${option.intent}"`);
        }
        const v = values[key];
        if (typeof v !== 'number' || !Number.isFinite(v)) {
          throw new RuleError('invalid-value', `ranged parameter "${key}" must be a finite number`);
        }
        if (v < spec.min || v > spec.max) {
          throw new RuleError('invalid-value', `ranged parameter "${key}" (${v}) is outside [${spec.min}, ${spec.max}]`);
        }
        if (spec.type === 'int' && !Number.isInteger(v)) {
          throw new RuleError('invalid-value', `ranged parameter "${key}" (${v}) must be a whole number`);
        }
        if (!isStepAligned(v, spec)) {
          throw new RuleError('invalid-value', `ranged parameter "${key}" (${v}) is not aligned to step ${spec.step} from ${spec.min}`);
        }
      }
    }
    const frame = this.stack[this.stack.length - 1] as Extract<Frame, { f: 'prompt' }>;
    const position = rng ?? this.drawn;
    this.pending = null;
    this.drawn = null;
    this.decisions += 1;
    frame.asked = true;
    const params = option.ranges ? { ...option.params, ...values } : option.params;
    // The decision is logged under whatever asked for it: an intent or a signal, or nothing when the flow did.
    const seq = this.record({
      t: 'intent', seat: decision.seat, agent: decision.agent, intent: option.intent, params, of: decision.options.length,
      ...(option.ranges ? { ranged: true as const } : {}),
      ...(position === null ? {} : { rng: position }),
    }, undefined, this.cause());
    this.recordPerceivedAction(decision.agent, option.intent, seq);
    this.coverage?.intentChosen(option.intent);
    this.enter(this.registry.intents.get(option.intent)!, decision.seat, params, seq, decision.agent, frame, this.offerBindings.get(decision)?.[index]);
  }

  /**
   * Submits the unique option of the pending decision matching `query`.
   * Throws `RuleError` with `no-decision` when no decision is pending,
   * `no-option` when none matches, and `ambiguous-option` when more than one
   * does, recording nothing on failure.
   */
  choose(query: OptionQuery, values?: Record<string, number>): void {
    const decision = this.pending;
    if (!decision) throw new RuleError('no-decision', 'there is no pending decision');
    const matches = findOptions(decision, query);
    if (matches.length === 0) throw new RuleError('no-option', `no offered option matches intent "${query.intent}"`);
    if (matches.length > 1) throw new RuleError('ambiguous-option', `${matches.length} offered options match intent "${query.intent}"`);
    this.submit(matches[0], values);
  }

  /**
   * A draw from the deciding seat's own random stream: an integer in
   * [0, count). The stream is keyed by the match seed and the seat, so how a
   * seat decides never disturbs the game's dice, and its position is logged
   * with the decision.
   */
  pick(count: number): number {
    const decision = this.pending;
    if (!decision) throw new RuleError('no-decision', 'a seat draws only while it has a decision to make');
    const step = nextRandom(this.drawn ?? this.state.streams[decision.seat] ?? hashSeed(`${this.seed}|seat|${decision.seat}`));
    this.drawn = step.position;
    return Math.floor(step.value * count);
  }

  /** What a seat driver is shown for the pending decision. */
  request(): SeatRequest {
    const decision = this.pending;
    if (!decision) throw new RuleError('no-decision', 'there is no pending decision');
    return {
      seat: decision.seat, agent: decision.agent, options: decision.options, state: this.agentView(decision.agent),
      scores: (behavior) => this.scores(behavior, decision.seat, decision.options, decision.agent),
      chooseParams: (behavior, index) => this.chooseParams(behavior, decision.seat, decision.options[index], decision.agent),
      pick: (count) => this.pick(count),
    };
  }

  /**
   * What `agentId` holds and recalls now, for a live agent, with or without a prompt. Format 4, internal until the cutover.
   */
  experience(agentId: string): { reports: Evidence; recall: Evidence } {
    if (!this.staged) throw new RuleError('invalid-value', 'experience is a format 4 interface');
    const entity = this.state.entities[agentId];
    if (!entity) throw new RuleError('missing', `"${agentId}" is not a live entity`);
    if (!this.registry.kinds.get(entity.kind)?.agent) throw new RuleError('invalid-value', `"${agentId}" (${entity.kind}) is not an agent`);
    return evidenceOf(this.registry, this.state, agentId);
  }

  /**
   * What a driver is given for the pending decision, built from the deciding agent's evidence alone: its reports
   * and recall, the public entities and map, and the options. Format 4, internal until the cutover, when it is
   * `request()`. It goes stale when the decision is taken or discarded.
   */
  evidenceRequest(): EvidenceRequest {
    const decision = this.pending;
    if (!decision) throw new RuleError('no-decision', 'there is no pending decision');
    if (!this.staged) throw new RuleError('invalid-value', 'an evidence request is a format 4 interface');
    const kind = this.registry.kinds.get(this.state.entities[decision.agent].kind)!;
    const ground = this.scenario.world.ground;
    const map = ground ? publicMapOf(this.registry, ground.mapAt(this.state.ground)) : undefined;
    return freeze({
      ...evidenceOf(this.registry, this.state, decision.agent),
      entities: publicEntities(this.registry, this.state),
      ...(kind.public ? { actor: decision.agent } : {}),
      ...(map ? { map } : {}),
      options: structuredClone(decision.options),
      pick: (count: number) => {
        if (this.pending !== decision) throw new RuleError('no-decision', 'this request is stale: its decision has been taken');
        return this.pick(count);
      },
    }, true);
  }

  /** Runs to the next decision and has that seat's driver take it, from an evidence request. */
  stepEvidence(seats: Record<string, EvidenceSeat>): Decision | null {
    const decision = this.advance();
    if (!decision) return null;
    const seat = seats[decision.seat];
    if (!seat) throw new RuleError('missing', `no driver for seat "${decision.seat}"`);
    const choice = seat.choose(this.evidenceRequest());
    if (typeof choice === 'number') this.submit(choice);
    else this.submit(choice.index, choice.values);
    return decision;
  }

  /** Runs to the next decision and has that seat's driver take it. Returns the decision, or null once the match has ended. */
  step(seats: Record<string, Seat>): Decision | null {
    const decision = this.advance();
    if (!decision) return null;
    const seat = seats[decision.seat];
    if (!seat) throw new RuleError('missing', `no driver for seat "${decision.seat}"`);
    const choice = seat.choose(this.request());
    if (typeof choice === 'number') this.submit(choice);
    else this.submit(choice.index, choice.values);
    return decision;
  }

  /** Plays to the end with a driver for every seat. */
  run(seats: Record<string, Seat>): { outcome: Record<string, Value>; state: State; log: GameEvent[] } {
    while (this.step(seats));
    return { outcome: this.state.ended!, state: this.state, log: this.log };
  }

  private behaviorContext(seat: string, agent: string | undefined, where: string): { session: Session; memory: unknown; evidence: Record<string, unknown>; agentId?: string } {
    let agentId = agent;
    if (agentId !== undefined) {
      const resolved = this.resolveAgent(agentId, where);
      if (resolved.seat !== seat) {
        throw new RuleError('not-allowed', `${where}: agent "${agentId}" belongs to seat "${resolved.seat}", not "${seat}"`);
      }
    } else if (this.pending?.seat === seat) {
      agentId = this.pending.agent;
    } else if (this.registry.secrets && !this.scenario.doc.seats[seat]?.referee) {
      throw new RuleError('no-decision', `${where}: seat "${seat}" has no pending decision and no agent was given`);
    }
    const session = agentId !== undefined ? this.sessionFor(agentId) : this.sessionNow();
    const memory = this.staged ? undefined : this.registry.memoryFor(session, agentId ?? '', this.memoryClock(), this.entityKinds);
    return { session, memory, evidence: (agentId !== undefined && this.registry.evidenceFor?.(session, agentId)) || {}, agentId };
  }

  /** A behavior's utility for each option: its score expression, scaled by every goal that holds. */
  scores(behavior: BehaviorSpec, seat: string, options: readonly Option[], agent?: string): number[] {
    if (behavior.registry !== this.registry) throw new RuleError('wrong-registry', `behavior "${behavior.name}" was compiled against another ruleset`);
    const { session, memory, evidence, agentId } = this.behaviorContext(seat, agent, 'scores');
    return scoreOptions(behavior, session, options, (option) => ({
      ...this.hydrated(this.intentVars(this.registry.intents.get(option.intent)!, seat, option.params, agentId), session),
      memory,
      ...evidence,
    }));
  }

  /** A behavior's chosen ranged parameter values for one option, clamped and snapped to step (ties toward min, never above max). */
  chooseParams(behavior: BehaviorSpec, seat: string, option: Option, agent?: string): Record<string, number> {
    if (behavior.registry !== this.registry) throw new RuleError('wrong-registry', `behavior "${behavior.name}" was compiled against another ruleset`);
    if (!option?.ranges) return {};
    const { session, memory, evidence, agentId } = this.behaviorContext(seat, agent, 'chooseParams');
    return chooseValues(behavior, session, option, () => ({
      ...this.hydrated(this.intentVars(this.registry.intents.get(option.intent)!, seat, option.params, agentId), session), memory, ...evidence,
    }));
  }

  /**
   * Why the pending decision offers what it does: every candidate binding of
   * every offered intent, legal or not, with each gate's result and every
   * question put to the space host along the way. It changes nothing, and
   * its legal candidates are the decision's options, in order.
   */
  explain(): Explanation {
    const decision = this.pending;
    if (!decision) throw new RuleError('no-decision', 'there is no pending decision to explain');
    const frame = this.stack[this.stack.length - 1] as Extract<Frame, { f: 'prompt' }>;
    const intents: IntentExplanation[] = [];
    this.enumerate(frame, this.effect(frame.at) as Extract<Fx, { op: 'prompt' }>, decision.seat, decision.agent, intents);
    return { seat: decision.seat, agent: decision.agent, intents };
  }

  // ── Referee authoring ───────────────────────────────────────────────────

  /** A referee seat writes state directly. Refused unless every change is an instance of what the ruleset declares. */
  author(seat: string, changes: Authored[]): void {
    this.requireReferee(seat);
    const { registry } = this;
    const world = this.scenario.world;
    // Validate against a scratch copy first, so a refused batch changes nothing.
    let scratch = this.state;
    const events: Write[] = [];
    const stage = (event: Write) => {
      events.push(event);
      scratch = apply(scratch, event);
    };
    for (const change of changes) {
      if ('create' in change) {
        const id = change.create.id ?? newEntityId(registry, scratch, change.create.kind);
        stage({ t: 'create', id, kind: change.create.kind, fields: instantiate(registry, world, scratch, change.create.kind, id, change.create.fields ?? {}) });
      } else if ('set' in change) {
        const { id, field, key, value } = change.set;
        const entity = scratch.entities[id];
        const spec = entity && registry.kinds.get(entity.kind)!.fields.get(field);
        if (!spec) throw new RuleError('missing', `no such address "${id}.${field}"`);
        const type = key === undefined ? spec.type : spec.type.k === 'map' ? spec.type.val : undefined;
        if (!type || (key !== undefined && invalid(registry, world, scratch, (spec.type as { key: ValueType }).key, key))) {
          throw new RuleError('missing', `no such address "${id}.${field}.${key}"`);
        }
        const reason = invalid(registry, world, scratch, type, value);
        if (reason) throw new RuleError('invalid-value', `${id}.${field}: ${reason}`);
        stage({ t: 'set', id, field, ...(key === undefined ? {} : { key }), value: value as Value });
      } else if ('ground' in change) {
        const { at, layer, value } = change.ground;
        const spec = registry.cellLayers.get(layer);
        if (!spec) throw new RuleError('missing', `the ruleset declares no cell layer "${layer}"`);
        if (!spec.mutable) throw new RuleError('not-allowed', `the layer "${layer}" is not mutable, so nothing can write it`);
        const reason = invalid(registry, world, scratch, spec.type, value);
        if (reason) throw new RuleError('invalid-value', `${layer}: ${reason}`);
        const event = this.groundWrite(scratch, Array.isArray(at) ? (at.length === 3 ? { x: at[0], y: at[1], z: at[2] } : { x: at[0], y: at[1] }) : at, layer, value as Value);
        if (event) stage(event);
      } else if ('destroy' in change) {
        if (!scratch.entities[change.destroy]) throw new RuleError('missing', `no entity "${change.destroy}"`);
        stage({ t: 'destroy', id: change.destroy });
      } else {
        const op = 'link' in change ? 'link' : 'unlink';
        const link = 'link' in change ? change.link : change.unlink;
        const relation = registry.relations.get(link.rel);
        if (!relation) throw new RuleError('missing', `the ruleset declares no relation "${link.rel}"`);
        if (scratch.entities[link.from]?.kind !== relation.from || scratch.entities[link.to]?.kind !== relation.to) {
          throw new RuleError('invalid-value', `${link.rel} joins a ${relation.from} to a ${relation.to}`);
        }
        stage({ t: op, ...link });
      }
    }
    if (events.length === 0) return;
    // A check can depend on another entity, a relation, or the ground.
    // Validate the final batch so a later edit can repair an earlier one.
    const session = new Session(registry, scratch, world);
    for (const id of Object.keys(scratch.entities)) {
      const failed = session.failedChecks(id);
      if (failed.length > 0) throw new RuleError('invalid-value', `${id}: ${failed.join('; ')}`);
    }
    const wasPending = this.pending !== null || this.restoredAtPending;
    this.pending = null;
    this.restoredAtPending = false;
    this.restoredOffer = null;
    this.drawn = null;
    for (const event of events) this.record(event, seat, undefined, wasPending);
    // A batch outside an outer action settles on commit. While one is suspended, victory waits for it.
    if (!this.staged) this.checkEnd(undefined, 'write');
    else if (!this.inRoot()) this.settle();
  }

  /**
   * A referee seat rules that an intent happens now, for `actor`, whatever
   * the prompt on offer: how an unplanned action is mapped onto the ruleset.
   * Params are type-checked; gates are the referee's to waive.
   */
  adjudicate(seat: string, agentId: string, intentName: string, params: Record<string, unknown>): void {
    this.requireReferee(seat);
    const intent = this.registry.intents.get(intentName);
    if (!intent) throw new RuleError('missing', `the ruleset declares no intent "${intentName}"`);
    const { agent, seat: actorSeat } = this.resolveAgent(agentId, `adjudicate.${intentName}`);
    const actorKind = this.state.entities[agent].kind;
    if (intent.actor !== undefined && actorKind !== intent.actor) {
      throw new RuleError('invalid-value', `adjudicate.${intentName}: the intent is acted by a ${intent.actor}, not a ${actorKind}`);
    }
    if (params === null || typeof params !== 'object' || Array.isArray(params)) {
      throw new RuleError('invalid-value', `${intentName}: params must be an object`);
    }
    const declared = new Set(intent.params.map((p) => p.name));
    for (const key of Object.keys(params)) {
      if (!declared.has(key)) {
        throw new RuleError('invalid-value', `${intentName}: unknown parameter "${key}"`);
      }
    }
    for (const param of intent.params) {
      const reason = invalid(this.registry, this.scenario.world, this.state, param.type, params[param.name]);
      if (reason) throw new RuleError('invalid-value', `${intentName}.${param.name}: ${reason}`);
    }
    const clonedParams = structuredClone(params) as Record<string, Value>;
    const wasPending = this.pending !== null || this.restoredAtPending;
    this.pending = null;
    this.restoredAtPending = false;
    this.restoredOffer = null;
    this.drawn = null;
    const seq = this.record({ t: 'intent', seat: actorSeat, agent, intent: intentName, params: clonedParams }, seat, undefined, wasPending);
    this.recordPerceivedAction(agent, intentName, seq);
    this.coverage?.intentChosen(intentName);
    // A ruling at a pending prompt returns to it as a choice does.
    const top = this.stack[this.stack.length - 1];
    // A ruling names a contact by its key too, and the binding is the one the actor holds for it now.
    const bindings: Record<string, Binding> = {};
    for (const param of intent.params) {
      const held = param.contact && typeof clonedParams[param.name] === 'string' ? captureBinding(this.state, agent, param.contact.report, clonedParams[param.name] as string) : undefined;
      if (held) bindings[param.name] = held;
    }
    this.enter(intent, actorSeat, clonedParams, seq, agent, wasPending && top?.f === 'prompt' ? top : undefined, bindings);
  }

  private resolveAgent(agentId: string, where: string): { agent: string; seat: string } {
    const entity = this.state.entities[agentId];
    if (!entity) throw new RuleError('missing', `${where}: agent "${agentId}" does not exist`);
    const kind = this.registry.kinds.get(entity.kind);
    if (!kind?.agent) throw new RuleError('not-allowed', `${where}: entity "${agentId}" of kind "${entity.kind}" is not an agent`);
    const seat = entity.fields[kind.agent.seat];
    if (typeof seat !== 'string' || !this.scenario.world.seats.includes(seat)) {
      throw new RuleError('invalid-value', `${where}: agent "${agentId}" seat field "${kind.agent.seat}" is not a seat in this match`);
    }
    return { agent: agentId, seat };
  }

  private requireReferee(seat: string): void {
    if (!this.scenario.doc.seats[seat]?.referee) throw new RuleError('not-allowed', `seat "${seat}" is not a referee`);
    if (this.stopped) throw this.stopped;
    if (this.state.ended) throw new RuleError('no-decision', 'the match has ended');
  }

  // ── The machine ─────────────────────────────────────────────────────────

  /** Invalidates only cached derived values, end conditions, kind checks, and visibility entries affected by `event`. */
  private invalidate(prevState: State, event: Write | Marker): void {
    if (event.t === 'create') {
      const checks = this.registry.kinds.get(event.kind)?.checks;
      if (checks) for (let i = 0; i < checks.length; i++) this.dirtyChecks.add(`${event.id}\u0000${i}`);
    } else if (event.t === 'destroy') {
      const dead = prevState.entities[event.id];
      const checks = dead ? this.registry.kinds.get(dead.kind)?.checks : undefined;
      if (checks) {
        for (let i = 0; i < checks.length; i++) {
          const checkKey = `${event.id}\u0000${i}`;
          this.dirtyChecks.delete(checkKey);
          const prevDeps = this.checkDeps.get(checkKey);
          if (prevDeps) {
            unindexDeps(this.checkByDep, checkKey, prevDeps);
            this.checkDeps.delete(checkKey);
          }
        }
      }
    }
    const changed = affectedDeps(prevState, event);
    if (changed.length === 0) return;
    for (const dep of changed) {
      const derivedKeys = this.derivedCache.byDep.get(dep);
      if (derivedKeys) {
        for (const key of [...derivedKeys]) {
          const entry = this.derivedCache.entries.get(key);
          if (entry) {
            unindexDeps(this.derivedCache.byDep, key, entry.deps);
            this.derivedCache.entries.delete(key);
          }
        }
      }
      const endIdxs = this.endByDep.get(dep);
      if (endIdxs) {
        for (const idx of endIdxs) {
          const entry = this.endCache.get(idx);
          if (entry) entry.dirty = true;
        }
      }
      const checkKeys = this.checkByDep.get(dep);
      if (checkKeys) {
        for (const key of checkKeys) this.dirtyChecks.add(key);
      }
      const visKeys = this.visByDep.get(dep);
      if (visKeys) {
        for (const key of visKeys) {
          const entry = this.visCache.get(key);
          if (entry) entry.dirty = true;
        }
      }
    }
  }

  /** Appends one entry to the log and applies it. Returns its `seq`. */
  private record(event: Write | Marker, by?: string, cause?: number, pending?: boolean): number {
    const entry = {
      ...event,
      seq: this.log.length,
      ...(cause === undefined ? {} : { cause }),
      ...(by ? { by } : {}),
      ...(pending ? { pending: true as const } : {}),
    } as GameEvent;
    if (event.t === 'create') {
      this.entityKinds.set(event.id, event.kind);
      this.createdAt.set(event.id, entry.seq);
    }
    if (event.t === 'intent') this.intents += 1;
    const prevState = this.state;
    this.state = apply(this.state, entry);
    this.log.push(entry);
    this.invalidate(prevState, event);
    this.session = null;
    this.views.clear();
    return entry.seq;
  }

  /** A rule's write: recorded under its cause. Format 3 then checks the scenario's end conditions; format 4 waits for settlement. */
  private write(event: Write): void {
    const cause = this.cause();
    this.record(event, undefined, cause);
    if (!this.staged) this.checkEnd(cause, 'write');
  }

  /** The `seq` of the intent or signal the effects on top of the stack run under. */
  private cause(): number | undefined {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const frame = this.stack[i];
      if (frame.f === 'block') return frame.cause;
    }
    return undefined;
  }

  /** Enters a nested block. It runs under the same cause as the effect that entered it. */
  private push(block: string, vars: Vars = {}): void {
    this.stack.push({ f: 'block', block, pc: 0, vars, boundary: false, cause: this.cause() });
  }

  private checkEnd(cause?: number, mode: 'setup' | 'write' | 'checkpoint' | 'label' = 'setup', label?: string): void {
    if (this.state.ended) return;
    const hasCheckpoints = this.registry.checkpoints.size > 0;
    const session = this.sessionNow();
    for (let i = 0; i < this.scenario.end.length; i++) {
      const condition = this.scenario.end[i];
      if (mode === 'setup') {
        if (condition.at !== undefined) continue;
      } else if (mode === 'write') {
        if (hasCheckpoints && condition.immediate !== true) continue;
      } else if (mode === 'checkpoint') {
        if (condition.at !== undefined && condition.at !== label) continue;
      } else if (condition.at !== label) continue;
      const cached = this.endCache.get(i);
      let ok: boolean;
      if (cached && !cached.dirty) {
        ok = cached.result;
      } else {
        const deps = new Set<string>();
        ok = session.evalTracked(condition.when, {}, deps) === true;
        if (cached) unindexDeps(this.endByDep, i, cached.deps);
        this.endCache.set(i, { result: ok, deps, dirty: false });
        indexDeps(this.endByDep, i, deps);
      }
      if (!ok) continue;
      const outcome = Object.fromEntries(condition.outcome.map(({ name, value }) => [name, dehydrate(session.eval(value))]));
      this.record({ t: 'end', outcome }, undefined, cause);
      return;
    }
  }

  /** True while an outer action is unresolved: some block on the stack is the root of one. */
  private inRoot(): boolean {
    return this.stack.some((frame) => frame.f === 'block' && frame.root === true);
  }

  /**
   * Format 4 settlement, once per boundary and never after a terminal result:
   * the affected entities are checked, then the scenario's unlabelled ends are
   * evaluated in declaration order. A failed check raises before any end is.
   */
  private settle(cause?: number): void {
    if (this.state.ended) return;
    this.checkDirty('settlement', true);
    this.checkEnd(cause, 'setup');
  }

  /**
   * Checks every entity with a check that may have changed since the last
   * check, and raises `invalid-value` naming each failed entity and check.
   * `ordered` runs them by entity id, then check declaration.
   */
  private checkDirty(where: string, ordered: boolean): void {
    const session = this.sessionNow();
    const keys = [...this.dirtyChecks];
    if (ordered) {
      const parts = (key: string) => [key.slice(0, key.lastIndexOf('\u0000')), Number(key.slice(key.lastIndexOf('\u0000') + 1))] as const;
      keys.sort((a, b) => {
        const [idA, indexA] = parts(a);
        const [idB, indexB] = parts(b);
        return idA < idB ? -1 : idA > idB ? 1 : indexA - indexB;
      });
    }
    const failed: string[] = [];
    for (const checkKey of keys) {
      const sep = checkKey.lastIndexOf('\u0000');
      const id = checkKey.slice(0, sep);
      const idx = Number(checkKey.slice(sep + 1));
      const entity = this.state.entities[id];
      if (!entity) continue;
      const kind = this.registry.kinds.get(entity.kind)!;
      const check = kind.checks[idx];
      const deps = new Set<string>([`e:${id}`]);
      const ok = session.evalTracked(check.that, { self: session.handle(id, kind.name) }, deps) === true;
      const prevDeps = this.checkDeps.get(checkKey);
      if (prevDeps) unindexDeps(this.checkByDep, checkKey, prevDeps);
      this.checkDeps.set(checkKey, deps);
      indexDeps(this.checkByDep, checkKey, deps);
      if (!ok) failed.push(`${id}: ${check.message}`);
    }
    if (failed.length > 0) {
      const error = new RuleError('invalid-value', `${where} failed kind checks: ${failed.join('; ')}`);
      // A failed check stops play: nothing runs after it, and no later step finds the state valid again.
      if (this.staged) this.stopped = error;
      throw error;
    }
    this.dirtyChecks.clear();
  }

  /** Memory clock: `state.checkpoints` when the ruleset declares any checkpoint, else the count of `intent` entries so far. */
  private memoryClock(): number {
    return this.registry.checkpoints.size > 0 ? this.state.checkpoints ?? 0 : this.intents;
  }

  /** Evaluates a visibility check with dependency caching across perception settles. */
  private cachedVisible(
    session: Session,
    cacheKey: string,
    spec: import('../compile/program.ts').VisibleSpec | undefined,
    agentId: string,
    targetId: string,
    targetKind: string,
  ): boolean {
    if (!spec) return true;
    if (spec.constant !== undefined) return spec.constant;
    const cached = this.visCache.get(cacheKey);
    if (cached && !cached.dirty) return cached.result;
    const deps = new Set<string>([`e:${agentId}`, `e:${targetId}`]);
    const result = session.evalVisible(spec, agentId, targetId, targetKind, deps);
    if (cached) unindexDeps(this.visByDep, cacheKey, cached.deps);
    this.visCache.set(cacheKey, { result, deps, dirty: false });
    indexDeps(this.visByDep, cacheKey, deps);
    return result;
  }

  /** Settles every live agent's awareness against what it was last aware of, emitting `perceive` entries ordered by agent id then target id. */
  private settlePerception(cause?: number): void {
    if (this.staged || !this.registry.secrets) return;
    const session = this.sessionNow();
    const clock = this.memoryClock();
    const liveEntities = Object.entries(this.state.entities);
    const liveAgents = liveEntities
      .filter(([, entity]) => this.registry.kinds.get(entity.kind)?.agent)
      .map(([id]) => id)
      .sort();
    const nextAwareness: Record<string, Record<string, Record<string, Value>>> = {};
    const events: Write[] = [];
    for (const agentId of liveAgents) {
      const current: Record<string, Record<string, Value>> = {};
      for (const [targetId, entity] of liveEntities) {
        const kind = this.registry.kinds.get(entity.kind)!;
        const entityVis = agentId === targetId
          ? true
          : this.cachedVisible(session, `e:${agentId}\u0000${targetId}`, kind.visible, agentId, targetId, entity.kind);
        if (!entityVis) continue;
        const fields: Record<string, Value> = {};
        for (const fspec of kind.fields.values()) {
          if (this.cachedVisible(session, `f:${agentId}\u0000${targetId}\u0000${fspec.name}`, fspec.visible, agentId, targetId, entity.kind)) {
            fields[fspec.name] = entity.fields[fspec.name];
          }
        }
        current[targetId] = fields;
      }
      const prev = this.awareness[agentId] ?? {};
      const memLast = this.state.memory?.[agentId]?.last ?? {};
      const targetIds = [...new Set([...Object.keys(prev), ...Object.keys(memLast)])].sort();
      for (const targetId of targetIds) {
        if (targetId in prev) {
          if (!(targetId in this.state.entities)) {
            // Destroyed entity: aware agent keeps no record of it.
          } else if (!(targetId in current)) {
            events.push({
              t: 'perceive', kind: 'lost', agent: agentId, target: targetId,
              whole: true, fields: structuredClone(prev[targetId]), at: clock,
            });
          } else {
            const lostFields: Record<string, Value> = {};
            for (const [f, v] of Object.entries(prev[targetId])) {
              if (!(f in current[targetId])) lostFields[f] = structuredClone(v);
            }
            if (Object.keys(lostFields).length > 0) {
              events.push({
                t: 'perceive', kind: 'lost', agent: agentId, target: targetId,
                whole: false, fields: lostFields, at: clock,
              });
            }
          }
        }
        if (targetId in memLast && targetId in current) {
          const rec = memLast[targetId];
          const seenWhole = rec.whole === true;
          const seenFields = Object.keys(rec.fields).filter((f) => f in current[targetId]).sort();
          if (seenWhole || seenFields.length > 0) {
            events.push({
              t: 'perceive', kind: 'seen', agent: agentId, target: targetId,
              whole: seenWhole, fields: seenFields, at: clock,
            });
          }
        }
      }
      nextAwareness[agentId] = current;
    }
    this.awareness = nextAwareness;
    for (const event of events) this.record(event, undefined, cause);
  }

  /** Records one `perceive` (`kind: 'action'`) entry straight after an `intent`, for every other live agent aware of the actor. */
  private recordPerceivedAction(actorId: string, intentName: string, intentSeq: number): void {
    if (this.staged) return;
    const session = this.sessionNow();
    const by: string[] = [];
    for (const [id, entity] of Object.entries(this.state.entities)) {
      if (id === actorId) continue;
      if (!this.registry.kinds.get(entity.kind)?.agent) continue;
      if (!this.registry.secrets || session.entityVisible(id, actorId)) by.push(id);
    }
    if (by.length === 0) return;
    by.sort();
    const actorEntity = this.state.entities[actorId];
    const actorKind = this.registry.kinds.get(actorEntity.kind)!;
    const archetype = actorKind.agent?.archetype
      ? String(session.eval(actorKind.agent.archetype, { self: session.handle(actorId, actorEntity.kind) }))
      : '';
    this.record(
      { t: 'perceive', kind: 'action', by, actor: actorId, archetype, intent: intentName, at: this.memoryClock() },
      undefined,
      intentSeq,
    );
  }

  private sessionNow(): Session {
    this.session ??= new Session(this.registry, this.state, this.scenario.world, undefined, this.derivedCache);
    return this.session;
  }

  private effect([block, index]: At): Fx {
    return this.registry.blocks.get(block)![index];
  }

  /** The variables visible from the top of the stack, out to the nearest scope boundary. */
  private scope(): Vars {
    const vars: Vars = {};
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const frame = this.stack[i];
      if (frame.f !== 'block') continue;
      for (const [name, value] of Object.entries(frame.vars)) vars[name] ??= value;
      // What a contact pointed at when it was offered, if that entity is still the one and still live.
      for (const target of frame.targets ?? []) {
        const id = target.binding ? resolveBinding(this.state, this.log, target.binding) : null;
        vars[`${TARGETS}${target.param}`] ??= { t: { k: 'list', of: { k: 'ref', kind: target.kind } }, v: id === null ? [] : [id] };
      }
      if (frame.boundary) break;
    }
    return vars;
  }

  private hydrated(vars: Vars, session = this.sessionNow()): Record<string, unknown> {
    return Object.fromEntries(Object.entries(vars).map(([name, { t, v }]) => [name, session.hydrate(v, t)]));
  }

  private evaluate(compiled: Compiled): unknown {
    return this.sessionNow().eval(compiled, this.hydrated(this.scope()));
  }

  /** Assigns to the nearest frame that already binds `name`, else declares it in `home`. */
  private bind(home: Extract<Frame, { f: 'block' }>, name: string, value: Var): void {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const frame = this.stack[i];
      if (frame.f !== 'block') continue;
      if (name in frame.vars) {
        frame.vars[name] = value;
        return;
      }
      if (frame.boundary) break;
    }
    home.vars[name] = value;
  }

  /** A finished block leaves the stack; a procedure's block hands its returns to the caller. */
  private leave(frame: Extract<Frame, { f: 'block' }>): void {
    this.stack.pop();
    if (frame.root) this.settle(frame.cause);
    if (frame.toPrompt !== undefined) this.returnToPrompt(frame);
    if (frame.fromReaction) {
      // What a reaction left in the returns is what the next one starts from. Params stay as they were emitted.
      const emit = this.stack[this.stack.length - 1] as Extract<Frame, { f: 'emit' }>;
      for (const name of this.registry.signals.get(emit.signal)!.returns.keys()) emit.args[name] = frame.vars[name];
    }
    if (!frame.returns) return;
    const caller = this.stack[this.stack.length - 1] as Extract<Frame, { f: 'block' }>;
    for (const { local, returned } of frame.returns) this.bind(caller, local, frame.vars[returned]);
  }

  /** A chosen or ruled intent has finished: what it returns, or else the default, goes to the caller of the prompt. */
  private returnToPrompt(frame: Extract<Frame, { f: 'block' }>): void {
    const prompt = this.stack[this.stack.length - 1] as Extract<Frame, { f: 'prompt' }>;
    const fx = this.effect(prompt.at) as Extract<Fx, { op: 'prompt' }>;
    const declared = this.registry.intents.get(frame.toPrompt!)!.returns;
    const caller = this.stack.findLast((candidate) => candidate.f === 'block') as Extract<Frame, { f: 'block' }>;
    for (const { local, returned } of fx.as) this.bind(caller, local, declared.has(returned) ? frame.vars[returned] : prompt.defaults![returned]);
  }

  private intentVars(intent: IntentSpec, seat: string, params: Record<string, Value>, agent?: string): Vars {
    const vars: Vars = { seat: { t: SEAT, v: seat } };
    if (intent.actor !== undefined && agent !== undefined) vars.actor = { t: { k: 'ref', kind: intent.actor }, v: agent };
    for (const param of intent.params) {
      if (param.name in params) vars[param.name] = { t: param.type, v: params[param.name] };
    }
    return vars;
  }

  private enter(intent: IntentSpec, seat: string, params: Record<string, Value>, cause: number, agent: string, prompt?: Extract<Frame, { f: 'prompt' }>, bindings?: Record<string, Binding>): void {
    // An intent chosen while an action is unresolved is part of that action.
    const root = this.staged && !this.inRoot();
    const returning = prompt !== undefined && (this.effect(prompt.at) as Extract<Fx, { op: 'prompt' }>).as.length > 0;
    const targets: Target[] = intent.params.flatMap((param) => param.contact ? [{ param: param.name, kind: param.contact.subject, ...(bindings?.[param.name] ? { binding: bindings[param.name] } : {}) }] : []);
    this.stack.push({
      f: 'block', block: intent.effects, pc: 0, vars: this.intentVars(intent, seat, params, agent), boundary: true, cause,
      ...(targets.length > 0 ? { targets } : {}),
      ...(root ? { root: true as const } : {}), ...(returning ? { toPrompt: intent.name } : {}),
    });
  }

  /** Gives the caller of a prompt the defaults for what no intent returned. Its frame is already off the stack. */
  private giveDefaults(prompt: Extract<Frame, { f: 'prompt' }>, fx: Extract<Fx, { op: 'prompt' }>, only?: Set<string>): void {
    const caller = this.stack.findLast((frame) => frame.f === 'block') as Extract<Frame, { f: 'block' }>;
    for (const { local, returned } of fx.as) {
      if (only && !only.has(returned)) continue;
      this.bind(caller, local, prompt.defaults![returned]);
    }
  }

  /**
   * Every way to bind an offered intent's params so that all its gates pass.
   * With `explain`, every binding is reported there, legal or not, in a
   * session of its own with the host's answers traced.
   */
  private enumerate(frame: Extract<Frame, { f: 'prompt' }>, fx: Extract<Fx, { op: 'prompt' }>, seat: string, agent: string, explain?: IntentExplanation[], offered?: Record<string, Binding>[]): Option[] {
    const session = explain
      ? new Session(this.registry, this.state, this.scenario.world, this.registry.secrets ? agent : undefined)
      : this.sessionFor(agent);
    const traced = <T>(run: () => T): { value: T; calls: HostCall[] } => {
      const calls: HostCall[] = [];
      const outer = this.registry.trace;
      this.registry.trace = calls;
      try {
        return { value: run(), calls };
      } finally {
        this.registry.trace = outer;
      }
    };
    const options: Option[] = [];
    for (const name of fx.offer) {
      const intent = this.registry.intents.get(name)!;
      const report: IntentExplanation | undefined = explain && { intent: name, domains: [], candidates: [] };
      if (report) explain!.push(report);
      const context: Record<string, unknown> = { seat, ...this.registry.evidenceFor?.(session, agent) };
      // The acting agent is in evidence when every agent knows its kind.
      if (intent.actor !== undefined && this.registry.kinds.get(intent.actor)?.public) context.actor = session.handle(agent, intent.actor);
      for (const param of intent.params) {
        if (!param.in && !param.range && !param.contact) context[param.name] = session.hydrate(frame.given[param.name].v, param.type);
      }
      const bound = () => Object.fromEntries(intent.params.filter((param) => param.name in context).map((param) => [param.name, dehydrate(context[param.name])]));
      const open = intent.params.filter((param) => param.in || param.contact);
      // The entity each chosen contact pointed at, as it stands now. It travels with the option, never in it.
      const caught: Record<string, Binding> = {};
      const ranged = intent.params.filter((param) => param.range);
      const evalRanges = (): Record<string, RangeSpec> | null => {
        if (ranged.length === 0) return {};
        const out: Record<string, RangeSpec> = {};
        for (const param of ranged) {
          const r = param.range!;
          try {
            const min = Number(session.eval(r.min, context));
            const max = Number(session.eval(r.max, context));
            if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) return null;
            if (param.type.k === 'int') {
              if (!Number.isInteger(min) || !Number.isInteger(max)) return null;
              const step = r.step !== undefined ? Number(session.eval(r.step, context)) : 1;
              if (!Number.isFinite(step) || step <= 0 || !Number.isInteger(step)) return null;
              out[param.name] = { type: 'int', min, max, step };
            } else {
              if (r.step !== undefined) {
                const step = Number(session.eval(r.step, context));
                if (!Number.isFinite(step) || step <= 0) return null;
                out[param.name] = { type: 'number', min, max, step };
              } else {
                out[param.name] = { type: 'number', min, max };
              }
            }
          } catch (error) {
            if (error instanceof RuleError && error.code === 'hidden') return null;
            throw error;
          }
        }
        return out;
      };
      const fill = (index: number) => {
        if (index === open.length) {
          if (!report) {
            const gatesPass = intent.gates.every((gate) => {
              try {
                return session.eval(gate, context) === true;
              } catch (error) {
                if (error instanceof RuleError && error.code === 'hidden') return false;
                throw error;
              }
            });
            if (!gatesPass) return;
            const ranges = evalRanges();
            if (ranges === null) return;
            options.push({ intent: name, params: bound(), ...(ranged.length > 0 ? { ranges } : {}) });
            offered?.push({ ...caught });
            return;
          }
          const gates = intent.gates.map((gate): GateResult => {
            try {
              const { value, calls } = traced(() => session.eval(gate, context));
              return { source: gate.source, result: value === true ? 'pass' : 'fail', calls };
            } catch (error) {
              if (error instanceof RuleError && error.code === 'hidden') {
                return { source: gate.source, result: 'hidden', calls: [] };
              }
              return { source: gate.source, result: 'error', error: (error as Error).message, calls: [] };
            }
          });
          const gatesPass = gates.every((gate) => gate.result === 'pass');
          const ranges = gatesPass ? traced(evalRanges).value : null;
          const legal = gatesPass && ranges !== null;
          if (legal) {
            options.push({ intent: name, params: bound(), ...(ranged.length > 0 ? { ranges: ranges! } : {}) });
            offered?.push({ ...caught });
          }
          report.candidates.push({
            params: bound(),
            ...(legal && ranged.length > 0 ? { ranges: ranges! } : {}),
            legal,
            ...(legal ? { option: options.length - 1 } : {}),
            gates,
          });
          return;
        }
        const param = open[index];
        let domain: { value: unknown[]; calls: HostCall[] };
        try {
          // A contact's domain is the keys the agent holds, in list order, which `in` can only narrow.
          domain = traced(() => {
            if (!param.contact) return session.eval(param.in!, context) as unknown[];
            const keys = contactKeys(this.state, agent, param.contact.report);
            if (!param.in) return keys;
            const named = new Set(session.eval(param.in, context) as unknown[]);
            return keys.filter((key) => named.has(key));
          });
        } catch (error) {
          if (error instanceof RuleError && error.code === 'hidden') {
            report?.domains.push({ param: param.name, given: bound(), size: 0, hidden: true, calls: [] });
            return;
          }
          throw error;
        }
        report?.domains.push({ param: param.name, given: bound(), size: domain.value.length, calls: domain.calls });
        for (const candidate of domain.value) {
          context[param.name] = candidate;
          if (param.contact) {
            const held = captureBinding(this.state, agent, param.contact.report, candidate as string);
            if (held) caught[param.name] = held;
          }
          fill(index + 1);
        }
        delete context[param.name];
        delete caught[param.name];
      };
      fill(0);
    }
    return options;
  }

  private entityId(compiled: Compiled): string {
    return dehydrate(this.evaluate(compiled)) as string;
  }

  /**
   * The write that gives a cell's layer a value, or null when it holds it
   * already. Refused off the map, and when the cell would fail a check.
   */
  private groundWrite(state: State, at: { x: number; y: number; z?: number }, layer: string, value: Value): Write | null {
    const { ground, space } = this.scenario.world;
    if (!ground) throw new RuleError('no-space', 'this match has no grid to write to');
    const shown = at.z === undefined ? `(${at.x}, ${at.y})` : `(${at.x}, ${at.y}, ${at.z})`;
    const level = space.levels === undefined ? at.z === undefined : Number.isInteger(at.z) && at.z! >= 0 && at.z! < space.levels;
    if (!Number.isInteger(at.x) || !Number.isInteger(at.y) || at.x < 0 || at.y < 0 || at.x >= space.width || at.y >= space.height || !level) {
      throw new RuleError('no-space', `${shown} is off the map`);
    }
    const held = ground.cellAt(state.ground, at);
    if (JSON.stringify(held[layer]) === JSON.stringify(value)) return null;
    const failed = this.registry.cellFails({ ...held, [layer]: value });
    if (failed.length > 0) throw new RuleError('invalid-value', `${shown}: ${failed.join('; ')}`);
    return { t: 'ground', at: at.z === undefined ? { x: at.x, y: at.y } : { x: at.x, y: at.y, z: at.z }, layer, value };
  }

  private checked(type: ValueType, value: Value, where: string): Value {
    const reason = invalid(this.registry, this.scenario.world, this.state, type, value);
    if (reason) throw new RuleError('invalid-value', `${where}: ${reason}`);
    return value;
  }

  /** The key of an indexed write, checked against the map's key type. */
  private mapKey(target: SetTarget, where: string): string {
    const key = dehydrate(this.evaluate(target.index!));
    const spec = target.owner === 'game'
      ? this.registry.globals.get(target.field)!
      : this.registry.kinds.get(this.state.entities[this.scope()[target.owner].v as string]?.kind ?? '')?.fields.get(target.field);
    if (spec?.type.k === 'map') this.checked(spec.type.key, key, where);
    return key as string;
  }

  /** Evaluates bindings. A prompt's read the deciding agent's evidence alone: `agent` supplies it. */
  private bound(bindings: { name: string; type: ValueType; value: Compiled }[], agent?: string): Vars {
    const session = this.sessionNow();
    const evidence = agent === undefined ? undefined : this.registry.evidenceFor?.(session, agent);
    return Object.fromEntries(bindings.map(({ name, type, value }) => [
      name, { t: type, v: dehydrate(evidence ? session.eval(value, evidence) : this.evaluate(value)) },
    ]));
  }

  /** Runs `observe` or `withdraw`: every value is checked before anything is written. */
  private report(fx: Extract<Fx, { op: 'observe' | 'withdraw' }>): void {
    if (this.state.ended) return;
    const spec = this.registry.reports.get(fx.report)!;
    const agent = dehydrate(this.evaluate(fx.to));
    const entity = typeof agent === 'string' ? this.state.entities[agent] : undefined;
    if (typeof agent !== 'string' || !entity || !this.registry.kinds.get(entity.kind)?.agent) {
      throw new RuleError('invalid-value', `${fx.to.path}: ${fx.op} needs a live agent`);
    }
    const key = fx.key === undefined ? undefined : dehydrate(this.evaluate(fx.key));
    if (fx.key !== undefined && (typeof key !== 'string' || key === '')) {
      throw new RuleError('invalid-value', `${fx.key.path}: a report key is a nonempty string`);
    }
    if (fx.op === 'withdraw') {
      const held = heldOf(this.state, agent, fx.report) ?? {};
      const keys = key === undefined ? Object.keys(held) : [key as string];
      // Withdrawing nothing writes nothing.
      if (!keys.some((each) => own(held, each)?.current)) return;
      this.write({ t: 'withdraw', agent, report: fx.report, ...(key === undefined ? {} : { key: key as string }) });
      return;
    }
    const given = new Map(fx.fields.map(({ name, value }) => [name, value]));
    const fields: Record<string, Value> = {};
    for (const [name, type] of spec.fields) {
      const value = given.get(name)!;
      fields[name] = this.checked(type, dehydrate(this.evaluate(value)), value.path);
    }
    let subject: { id: string; created: number } | undefined;
    if (fx.subject) {
      const id = dehydrate(this.evaluate(fx.subject));
      const created = typeof id === 'string' ? this.createdAt.get(id) : undefined;
      if (typeof id !== 'string' || !this.state.entities[id] || created === undefined || this.state.entities[id].kind !== spec.subject) {
        throw new RuleError('invalid-value', `${fx.subject.path}: a ${spec.subject} report needs a live ${spec.subject} as its subject`);
      }
      subject = { id, created };
    }
    this.write({
      t: 'observe', agent, report: fx.report, key: key as string, fields,
      ...(subject ? { subject } : {}), ...(spec.recall ? {} : { recall: false as const }),
    });
  }

  /** Runs `forget`, `replaceMemory`, `fabricate` or `restoreMemory`: what is observed stays, and an invalid edit writes nothing. */
  private edit(fx: Extract<Fx, { op: 'forget' | 'replaceMemory' | 'fabricate' | 'restoreMemory' }>): void {
    if (this.state.ended) return;
    const spec = this.registry.reports.get(fx.report)!;
    const agent = dehydrate(this.evaluate(fx.to));
    const entity = typeof agent === 'string' ? this.state.entities[agent] : undefined;
    if (typeof agent !== 'string' || !entity || !this.registry.kinds.get(entity.kind)?.agent) {
      throw new RuleError('invalid-value', `${fx.to.path}: ${fx.op} needs a live agent`);
    }
    const key = fx.key === undefined ? undefined : dehydrate(this.evaluate(fx.key));
    if (fx.key !== undefined && (typeof key !== 'string' || key === '')) {
      throw new RuleError('invalid-value', `${fx.key.path}: a report key is a nonempty string`);
    }
    const held = heldOf(this.state, agent, fx.report) ?? {};
    const entry = key === undefined ? undefined : own(held, key as string);
    const fail = (why: string): never => { throw new RuleError('invalid-value', `${fx.to.path}: ${fx.op} of "${fx.report}"${key === undefined ? '' : ` at "${key}"`} needs ${why}`); };
    if (fx.op === 'forget') {
      if (key === undefined) {
        // Hiding nothing writes nothing.
        if (!Object.values(held).some((each) => recalled(each) !== undefined)) return;
      } else if (recalled(entry) === undefined) fail('a recalled value');
      this.write({ t: 'memory', op: 'forget', agent, report: fx.report, ...(key === undefined ? {} : { key: key as string }) });
      return;
    }
    if (fx.op === 'restoreMemory') {
      if (!entry?.edit) fail('an edit to clear');
      this.write({ t: 'memory', op: 'restoreMemory', agent, report: fx.report, key: key as string });
      return;
    }
    if (fx.op === 'replaceMemory' && entry?.base === undefined) fail('an observed value to replace');
    const given = new Map(fx.fields.map(({ name, value }) => [name, value]));
    const fields: Record<string, Value> = {};
    for (const [name, type] of spec.fields) {
      const value = given.get(name)!;
      fields[name] = this.checked(type, dehydrate(this.evaluate(value)), value.path);
    }
    this.write({ t: 'memory', op: fx.op, agent, report: fx.report, key: key as string, fields });
  }

  private execute(fx: Fx, frame: Extract<Frame, { f: 'block' }>): void {
    const at: At = [frame.block, frame.pc - 1];
    switch (fx.op) {
      case 'let':
        for (const { name, type, value } of fx.vars) this.bind(frame, name, { t: type, v: dehydrate(this.evaluate(value)) });
        break;
      case 'roll': {
        const n = fx.n ? Number(this.evaluate(fx.n)) : 1;
        const d = Number(this.evaluate(fx.d));
        if (n < 0 || d < 1) throw new RuleError('invalid-value', `${fx.d.path}: cannot roll ${n}d${d}`);
        const replayed = this.replayRoll?.(this.log.length, n, d) ?? null;
        // A snapshot may already supply these dice. Consume its queue normally
        // and let replay compare the resulting entry, including the override flag.
        if (replayed !== null && this.rolls.length === 0) {
          frame.vars[fx.as] = { t: { k: 'int' }, v: replayed.reduce((sum, value) => sum + value, 0) };
          this.write({ t: 'roll', n, d, values: replayed, rng: this.state.rng, override: true });
          break;
        }
        if (n > 0 && this.rolls.length > 0) {
          if (this.rolls.length < n) {
            throw new RuleError('invalid-value', `${fx.d.path}: roll override has ${this.rolls.length} value(s) remaining, need ${n}`);
          }
          const values = this.rolls.slice(0, n);
          for (const value of values) {
            if (!Number.isInteger(value) || value < 1 || value > d) {
              throw new RuleError('invalid-value', `${fx.d.path}: roll override value ${value} is not an integer in [1, ${d}]`);
            }
          }
          this.rolls.splice(0, n);
          frame.vars[fx.as] = { t: { k: 'int' }, v: values.reduce((sum, value) => sum + value, 0) };
          this.write({ t: 'roll', n, d, values, rng: this.state.rng, override: true });
          break;
        }
        const { position, values } = rollDice(this.state.rng, n, d);
        frame.vars[fx.as] = { t: { k: 'int' }, v: values.reduce((sum, value) => sum + value, 0) };
        this.write({ t: 'roll', n, d, values, rng: position });
        break;
      }
      case 'set':
        for (const { target, value } of fx.writes) {
          if (this.state.ended) break;
          const next = this.checked(target.type, dehydrate(this.evaluate(value)), value.path);
          const key = target.index ? this.mapKey(target, value.path) : target.key;
          // A write that changes nothing is not an event.
          const same = (held: Value | undefined) =>
            JSON.stringify(key === undefined ? held : (held as Record<string, Value>)[key]) === JSON.stringify(next);
          if (target.owner === 'game') {
            if (same(this.state.game[target.field])) continue;
            this.write({ t: 'global', field: target.field, ...(key === undefined ? {} : { key }), value: next });
          } else {
            const id = this.scope()[target.owner].v as string;
            const entity = this.state.entities[id];
            if (!entity) throw new RuleError('missing', `${value.path}: "${id}" no longer exists`);
            if (same(entity.fields[target.field])) continue;
            this.write({ t: 'set', id, field: target.field, ...(key === undefined ? {} : { key }), value: next });
          }
        }
        break;
      case 'ground': {
        const at = dehydrate(this.evaluate(fx.at)) as { x: number; y: number; z?: number };
        for (const { layer, type, value } of fx.writes) {
          if (this.state.ended) break;
          const event = this.groundWrite(this.state, at, layer, this.checked(type, dehydrate(this.evaluate(value)), value.path));
          // A write that changes nothing is not an event.
          if (event) this.write(event);
        }
        break;
      }
      case 'create': {
        const given = Object.fromEntries(fx.fields.map(({ name, value }) => [name, dehydrate(this.evaluate(value))]));
        const id = newEntityId(this.registry, this.state, fx.kind);
        const event: Write = { t: 'create', id, kind: fx.kind, fields: instantiate(this.registry, this.scenario.world, this.state, fx.kind, id, given) };
        const failed = new Session(this.registry, apply(this.state, event), this.scenario.world).failedChecks(id);
        if (failed.length > 0) throw new RuleError('invalid-value', `cannot create ${fx.kind}: ${failed.join('; ')}`);
        if (fx.as) frame.vars[fx.as] = { t: { k: 'ref', kind: fx.kind }, v: id };
        this.write(event);
        break;
      }
      case 'destroy': {
        const id = this.entityId(fx.target);
        if (this.state.entities[id]) this.write({ t: 'destroy', id });
        break;
      }
      case 'link':
      case 'unlink': {
        const from = this.entityId(fx.from);
        const to = this.entityId(fx.to);
        const exists = (this.state.links[fx.rel] ?? []).some(([a, b]) => a === from && b === to);
        if (exists !== (fx.op === 'link')) this.write({ t: fx.op, rel: fx.rel, from, to });
        break;
      }
      case 'if': {
        const tookThen = this.evaluate(fx.when) === true;
        this.coverage?.ifBranch(`${at[0]}.${at[1]}`, tookThen);
        const next = tookThen ? fx.then : fx.else;
        if (next) this.push(next);
        break;
      }
      case 'each':
        this.stack.push({ f: 'each', at, items: dehydrate(this.evaluate(fx.in)) as Value[], i: 0 });
        break;
      case 'while':
        this.stack.push({ f: 'while', at });
        break;
      case 'prompt': {
        const raw = dehydrate(this.evaluate(fx.agent));
        if (typeof raw !== 'string') throw new RuleError('invalid-value', `${fx.agent.path}: expected an agent entity`);
        this.resolveAgent(raw, fx.agent.path);
        // A default is worked out here, in the caller's scope, before anything is asked.
        const defaults = this.bound(fx.defaults);
        this.stack.push({ f: 'prompt', at, agent: raw, given: this.bound(fx.with, raw), asked: false, finished: false, ...(fx.as.length > 0 ? { defaults } : {}) });
        break;
      }
      case 'done': {
        const prompt = this.stack.findLast((candidate) => candidate.f === 'prompt') as Extract<Frame, { f: 'prompt' }> | undefined;
        if (!prompt) throw new RuleError('not-allowed', `${frame.block}: done outside any prompt`);
        prompt.finished = true;
        break;
      }
      case 'emit': {
        const args = this.bound(fx.args);
        const returns = this.registry.signals.get(fx.signal)!.returns;
        // The log says what was emitted. What the reactions return is not an entry of its own.
        const seq = this.record(
          { t: 'signal', name: fx.signal, args: Object.fromEntries(Object.entries(args).filter(([name]) => !returns.has(name)).map(([name, { v }]) => [name, v])) },
          undefined, this.cause(),
        );
        this.stack.push({ f: 'emit', signal: fx.signal, args, i: 0, seq, ...(fx.as.length > 0 ? { as: fx.as.map(({ local, returned }) => ({ local, returned })) } : {}) });
        break;
      }
      case 'call': {
        this.coverage?.procedureCalled(fx.procedure);
        const procedure = this.registry.procedures.get(fx.procedure)!;
        this.stack.push({
          f: 'block', block: procedure.do, pc: 0, vars: this.bound(fx.args), boundary: true, cause: this.cause(),
          returns: fx.as.map(({ local, returned }) => ({ local, returned })),
        });
        break;
      }
      case 'observe':
      case 'withdraw':
        this.report(fx);
        break;
      case 'forget':
      case 'replaceMemory':
      case 'fabricate':
      case 'restoreMemory':
        this.edit(fx);
        break;
      case 'validate':
        // Checks alone: no end is evaluated, no time passes, nothing is delivered.
        this.checkDirty('validate', true);
        break;
      case 'evaluateEnd':
        this.checkEnd(this.cause(), 'label', fx.label);
        break;
      case 'checkpoint': {
        const cause = this.cause();
        // 1. Log entry and increment state.checkpoints / state.checkpointsByLabel
        this.record({ t: 'checkpoint', label: fx.label, count: (this.state.checkpoints ?? 0) + 1 }, undefined, cause);
        // 2. Kind checks on created or affected live entities since the last checkpoint
        this.checkDirty(`checkpoint "${fx.label}"`, false);
        // 3. Perception settle hook
        this.settlePerception(cause);
        // 4. Scenario end conditions matching this checkpoint
        this.checkEnd(cause, 'checkpoint', fx.label);
        // 5. Checkpoint limit
        if (!this.state.ended && this.scenario.maxCheckpoints !== undefined) {
          const limit = this.scenario.maxCheckpoints;
          const reached = typeof limit === 'number'
            ? (this.state.checkpoints ?? 0) >= limit
            : (limit[fx.label] !== undefined && (this.state.checkpointsByLabel?.[fx.label] ?? 0) >= limit[fx.label]);
          if (reached) {
            this.record({ t: 'end', outcome: { result: 'limit', limit: 'checkpoints', label: fx.label } }, undefined, cause);
          }
        }
        break;
      }
    }
  }
}

/** What a seat is shown when it must decide. */
export interface SeatRequest {
  seat: string;
  agent: string;
  readonly options: readonly Option[];
  state: State;
  /** The utility a behavior gives each option. */
  scores(behavior: BehaviorSpec): number[];
  /** The ranged parameter values a behavior chooses for option `index`. */
  chooseParams(behavior: BehaviorSpec, index: number): Record<string, number>;
  /** A draw from the seat's own random stream: an integer in [0, count). */
  pick(count: number): number;
}

export type SeatChoice = number | { index: number; values?: Record<string, number> };

/** Anything that can fill a seat: a player, a scripted AI, an agent. It takes the legal intents and returns one. */
export interface Seat {
  /** What drives the seat, for a match record: a behavior's name, `random`, a player. */
  readonly name?: string;
  choose(request: SeatRequest): SeatChoice;
}
