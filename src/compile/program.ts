// The resolved registry: what `compile` produces and the runtime plays. It is
// the merged document plus everything derived from it once, up front: parsed
// types, type-checked expressions, effect blocks, and the address table.

import type { CurveDoc, RulesetDoc, SpaceDoc } from '../format.ts';
import type { HostCall } from '../lib/functions.ts';
import type { Session } from '../runtime/session.ts';
import type { Value } from '../runtime/state.ts';
import type { ValueType } from '../types.ts';

/** A parsed, type-checked expression. */
export interface Compiled {
  source: string;
  /** Where in the ruleset it was written, for error messages. */
  path: string;
  /** The CEL type the checker gave it. */
  type: string;
  /** Every name it reads that nothing in it binds. Absent when it did not compile. */
  reads?: readonly string[];
  run: (context: Record<string, unknown>) => unknown;
}

/** Compiled visibility rule for a kind, field, or global. */
export interface VisibleSpec {
  /** Constant boolean (`visible: true | false`), when no expression needs to run. */
  constant?: boolean;
  /** Single expression when there is one agent kind or `viewer` is not read. */
  expr?: Compiled;
  /** Per-agent-kind expressions when written as a map. */
  byKind?: Map<string, Compiled>;
  /** Fallback boolean for agent kinds not listed in `byKind`. */
  default?: boolean;
  /** True when visibility depends on the viewer (reads `viewer` or is a per-kind map). */
  usesViewer: boolean;
}

export interface FieldSpec {
  name: string;
  type: ValueType;
  default?: Value;
  init?: Compiled;
  /** Who may see the value; absent when every agent may. */
  visible?: VisibleSpec;
  /** Whether every agent knows the value: a public global's, or a public field's of a public kind. */
  public: boolean;
  /** Whether an import takes an export's value as it is, where any other field must be as it was built. */
  carry: boolean;
}

export interface DerivedSpec {
  name: string;
  type: ValueType;
  each?: { variable: string; keys: string[] };
  value: Compiled;
}

export interface Traversal {
  rel: string;
  /** Which end of the link this kind is on. */
  side: 'from' | 'to';
  other: string;
}

export interface AgentSpec {
  seat: string;
}

export interface KindSpec {
  name: string;
  agent?: AgentSpec;
  /** Whether every agent knows, at every moment, which of its entities are live. */
  public: boolean;
  /** Whether a match has one instance of each of its entries, which nothing writes or destroys. */
  shared: boolean;
  /** Who may see instances of this kind; absent when every agent may. */
  visible?: VisibleSpec;
  fields: Map<string, FieldSpec>;
  derived: Map<string, DerivedSpec>;
  traversals: Map<string, Traversal>;
  checks: { that: Compiled; message: string }[];
  /** The class expressions see instances as; built once per registry. */
  handle: new (session: Session, id: string) => { id: string };
}

export interface Binding {
  name: string;
  value: Compiled;
}

export interface SetTarget {
  /** A variable holding an entity, or `game`. */
  owner: string;
  field: string;
  key?: string;
  /** A map key computed when the write runs (`owner.field[expr]`). */
  index?: Compiled;
  type: ValueType;
}

/** A compiled effect. Nested effect lists are referenced by block id, so a paused match can be saved as plain data. */
export type Fx =
  | { op: 'let'; vars: (Binding & { type: ValueType })[] }
  | { op: 'roll'; as: string; n?: Compiled; d: Compiled }
  | { op: 'set'; writes: { target: SetTarget; value: Compiled }[] }
  | { op: 'ground'; at: Compiled; writes: { layer: string; type: ValueType; value: Compiled }[] }
  | { op: 'create'; kind: string; as?: string; fields: Binding[] }
  | { op: 'destroy'; target: Compiled }
  | { op: 'link' | 'unlink'; rel: string; from: Compiled; to: Compiled }
  | { op: 'if'; when: Compiled; then: string; else?: string }
  | { op: 'each'; as: string; type: ValueType; in: Compiled; do: string }
  | { op: 'while'; when: Compiled; do: string }
  | { op: 'prompt'; agent: Compiled; with: (Binding & { type: ValueType })[]; offer: string[]; repeat: boolean; ifNone?: string; as: { local: string; returned: string; type: ValueType }[]; defaults: (Binding & { type: ValueType })[] }
  | { op: 'done' }
  | { op: 'emit'; signal: string; args: (Binding & { type: ValueType })[]; as: { local: string; returned: string; type: ValueType }[] }
  | { op: 'call'; procedure: string; args: (Binding & { type: ValueType })[]; as: { local: string; returned: string; type: ValueType }[] }
  | { op: 'validate' }
  | { op: 'evaluateEnd'; label: string }
  | { op: 'observe'; to: Compiled; report: string; key: Compiled; fields: { name: string; value: Compiled }[]; subject?: Compiled }
  | { op: 'withdraw'; to: Compiled; report: string; key?: Compiled }
  | { op: 'forget'; to: Compiled; report: string; key?: Compiled }
  | { op: 'replaceMemory' | 'fabricate'; to: Compiled; report: string; key: Compiled; fields: { name: string; value: Compiled }[] }
  | { op: 'restoreMemory'; to: Compiled; report: string; key: Compiled };

export interface ParamRangeSpec {
  min: Compiled;
  max: Compiled;
  step?: Compiled;
}

/** The hidden variable that holds what `targets(param)` reads: only the effects of the intent that offers the contact have it. */
export const TARGETS = '__targets_';

export interface ParamSpec {
  name: string;
  type: ValueType;
  /** Absent for a param the prompt gives or a ranged param. */
  in?: Compiled;
  /** Numeric range for a ranged scalar param (`int` or `number`). */
  range?: ParamRangeSpec;
  /** A string param whose domain is the keys of the actor's current reports of this type, which are about a subject of this kind. */
  contact?: { report: string; subject: string };
}

export interface IntentSpec {
  name: string;
  params: ParamSpec[];
  gates: Compiled[];
  effects: string;
  /** The kind of agent that acts it, bound as `actor` in its effects. */
  actor: string;
  /** The values its effects bind for the prompt that offered it. */
  returns: Map<string, ValueType>;
}

export interface SignalSpec {
  name: string;
  params: Map<string, ValueType>;
  /** Values reactions may change for the emitter. */
  returns: Map<string, ValueType>;
  reactions: { when?: Compiled; do: string }[];
}

export interface ProcedureSpec {
  name: string;
  params: Map<string, ValueType>;
  returns: Map<string, ValueType>;
  do: string;
}

export interface BehaviorSpec {
  name: string;
  /** The registry it was compiled against; it scores no other's matches. */
  registry: Registry;
  /** How its scores become a choice. */
  select: SelectSpec;
  /** The intents scored by one expression. */
  scores: Map<string, Compiled>;
  /** The intents scored by weighted considerations; none is also in `scores`. */
  terms: Map<string, ScoredTerms>;
  chooseParam: Map<string, Map<string, Compiled>>;
  goals: { name: string; scale: Map<string, { when: Compiled; factor: number }> }[];
  /** How the set reads precedents; absent when it reads none. */
  precedents?: PrecedentSpec;
  /** The entries of the set's `actors`, in the order written. */
  actors: ActorSpec[];
  memory: MemorySpec;
  /** What it expects of others before it has seen them act; absent when it declares none. */
  priors?: PriorsSpec;
}

/** Pseudo-counts by intent name. */
export type Counts = ReadonlyMap<string, number>;

export interface PriorsSpec {
  default: Counts;
  byArchetype: ReadonlyMap<string, Counts>;
  byKind: ReadonlyMap<string, Counts>;
  precedentWeight: number;
  archetypeShare: number;
}

export interface PrecedentSpec {
  each: string;
  in: Compiled;
  actor: Compiled;
  intent: Compiled;
  age?: Compiled;
}

export interface ActorSpec {
  each: string;
  in: Compiled;
  key: Compiled;
  archetype?: Compiled;
  kind?: Compiled;
}

export interface MemorySpec {
  /** Absent for `MAX_MEMORY_LENGTH`. */
  length?: Compiled;
  decay: DecaySpec;
}

export type DecaySpec =
  | { kind: 'none' }
  | { kind: 'linear' | 'exponential'; halfLife: number | Compiled; path: string }
  | { kind: 'expression'; weight: Compiled };

/** A behavior's `select`, with its temperature filled in. No `top` keeps every option. */
export type SelectSpec = { mode: 'best' } | { mode: 'weighted'; top?: number; temperature: number };

export interface ScoredTerms {
  /** Where the intent's terms were written, for error messages. */
  path: string;
  combine: 'sum' | 'product';
  terms: TermSpec[];
}

export interface TermSpec {
  /** The consideration's name. */
  use: string;
  input: Compiled;
  curve: CurveDoc;
  weight: number | Compiled;
}

/** A function added to evidence scope, such as a behavior set's helper. */
export interface ScopeFunction {
  name: string;
  params: ValueType[];
  type: ValueType;
  call: (args: unknown[]) => unknown;
}

/** Compiles one expression in an evidence scope, adding to `calls` the name of every function it calls. */
export type ScopedCompile = (
  // A string is a CEL type that no value type of the format names, such as an evidence entry's.
  source: string | number | boolean, vars: ReadonlyMap<string, ValueType | string>, path: string,
  issues: CompileIssue[], expected?: string[], calls?: Set<string>,
) => Compiled;

/** A typed attribute of every cell, declared under `space.layers`. */
export interface CellLayerSpec {
  name: string;
  type: ValueType;
  default: Value;
  /** Whether play may write it. */
  mutable: boolean;
  /** Whether every agent knows its value in every cell. */
  public: boolean;
}

/** One kind of route, declared under `space.paths`. */
export interface PathSpec {
  name: string;
  /** In the order declared, which is the order a call gives them in. */
  params: { name: string; type: ValueType }[];
  /** Absent for a path that steps to `neighbors(from)`. */
  step?: Compiled;
  cost: Compiled;
  /** The least a step costs for each cell it covers, when the path says so. */
  least?: number;
  passable?: Compiled;
  /** The small state a route carries, read as `route`. */
  state?: { type: ValueType; init: Value };
  /** Present with `state`. */
  nextState?: Compiled;
}

export interface AddressInfo {
  of: 'field' | 'derived' | 'relation' | 'global' | 'table' | 'key';
  type: string;
}

/** One thing the rules can tell one observer. */
export interface ReportSpec {
  name: string;
  fields: Map<string, ValueType>;
  /** The kind of its subject; absent when it has none. */
  subject?: string;
  /** Whether a delivery leaves something to recall. */
  recall: boolean;
}

export interface Registry {
  /** The merged, pattern-expanded ruleset document. Plain data. */
  doc: RulesetDoc;
  id: string;
  version: string;
  layers: { id: string; version: string }[];
  /** Fixed seat roles, when the ruleset declares them. */
  seats?: string[];
  enums: Map<string, string[]>;
  space: SpaceDoc;
  /** False when the ruleset has no `space` at all. A space may have no grid: a plane with a size and places. */
  hasSpace: boolean;
  globals: Map<string, FieldSpec>;
  kinds: Map<string, KindSpec>;
  relations: Map<string, { from: string; to: string; carry: boolean }>;
  signals: Map<string, SignalSpec>;
  procedures: Map<string, ProcedureSpec>;
  intents: Map<string, IntentSpec>;
  /** What each cell holds, and which cells the host must treat as blocking. */
  cellLayers: Map<string, CellLayerSpec>;
  blocksMove?: Compiled;
  blocksSight?: Compiled;
  /** Every kind of route `space.paths` declares. */
  paths: Map<string, PathSpec>;
  /** The messages of every `space.checks` entry a cell with these layer values fails. */
  cellFails(values: Record<string, Value>): string[];
  /** Every effect list by id; `flow` is the scheduler. */
  blocks: Map<string, Fx[]>;
  /** Every report type the ruleset declares. */
  reports: Map<string, ReportSpec>;
  /** Every `end[].at` label an `evaluateEnd` effect names. */
  schedules: Set<string>;
  /** Every fact the ruleset allows to exist, by address. */
  addresses: Map<string, AddressInfo>;
  /** The ruleset's tables after extensions, by name, as plain values. */
  tables: Record<string, Value>;
  /**
   * Compiles one more expression against this registry, reporting into
   * `issues`. It sees the global scope and `vars`. `expected` lists the CEL
   * types it may have.
   */
  compileExpr(
    source: string | number | boolean, vars: ReadonlyMap<string, ValueType>, path: string,
    issues: CompileIssue[], expected?: string[], options?: { evidence?: boolean },
  ): Compiled;
  /** Evidence scope with `functions` in it as well. */
  evidenceScope(functions: readonly ScopeFunction[]): ScopedCompile;
  /** Every function evidence scope already has, so none is added under the same name. */
  evidenceFunctions(): ReadonlySet<string>;
  /** A cell's layer values as expressions see them (`cellAt(c)`, and `cell` in the space rules). */
  cellData(values: Record<string, Value>): unknown;
  /** The variables every expression sees (`game`, `all`, `space`, `tables`, `seats`), bound to a session. */
  globalsFor(session: Session): Record<string, unknown>;
  /** An agent's `reports` and `recall`, the variables evidence expressions read. */
  evidenceFor(session: Session, agentId: string): Record<string, unknown>;
  /** For each space rule, whether every layer it reads is public, so the public map can list where it holds. True when the space has no such rule. */
  publicRules: { blocksMove: boolean; blocksSight: boolean };
  /** True when any field or global declares `visible`, so seats need filtered views. */
  secrets: boolean;
  /** The session whose expression is being evaluated; host functions read it. */
  active: Session | null;
  /** While set, every host call an expression makes is appended here (`Match.explain`). */
  trace: HostCall[] | null;
}

/** Closed set of `RuleError` codes. */
export const RULE_ERROR_CODES = [
  'hidden',
  'missing',
  'invalid-value',
  'not-allowed',
  'no-option',
  'ambiguous-option',
  'no-decision',
  'cycle',
  'limit',
  'diverged',
  'expression',
  'no-space',
  'wrong-registry',
] as const;

export type RuleErrorCode = (typeof RULE_ERROR_CODES)[number];

/** Closed set of `CompileError` issue codes. */
export const COMPILE_ERROR_CODES = [
  'schema',
  'format',
  'version',
  'unknown',
  'duplicate',
  'type',
  'closed',
  'cycle',
  'invalid',
] as const;

export type CompileErrorCode = (typeof COMPILE_ERROR_CODES)[number];

/** One refused thing: its code, where in the document, and why. */
export interface CompileIssue {
  code: CompileErrorCode;
  path: string;
  message: string;
}

/** A refusal: the ruleset or scenario is invalid, with every reason found. */
export class CompileError extends Error {
  readonly issues: CompileIssue[];
  constructor(issues: CompileIssue[]) {
    super(`refused:\n${issues.map((issue) => `  ${issue.path}: ${issue.message}`).join('\n')}`);
    this.issues = issues;
    this.name = 'CompileError';
  }
}

/** A rule failed while running: a bad write, a missing entity, an expression error. */
export class RuleError extends Error {
  readonly code: RuleErrorCode;
  constructor(code: RuleErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'RuleError';
  }
}
