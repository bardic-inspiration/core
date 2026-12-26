// The authored document shapes: ruleset layers, the pattern kit, behavior sets,
// and scenarios.
// These are what a YAML file parses into; `schemas.ts` holds the JSON Schemas
// that refuse anything else, and `docs/format.md` describes them in prose.

import type { GameEvent, Value } from './runtime/state.ts';

/** The format version this build of core reads. Rulesets are versioned separately. */
export const FORMAT_VERSION = 4;

/** A CEL expression. YAML may give a bare number or boolean; the compiler stringifies it. */
export type Expr = string | number | boolean;

/**
 * Who may see a kind, field, or global: a bool expression over `viewer` (the
 * deciding agent, when the ruleset declares one agent kind) and `self` (on a
 * kind or field), or a map keyed by agent kind (with optional `default: true | false`).
 * It guides what the rules report and what an engine's inspection shows; it gives a driver no access to state.
 */
export type VisibleDoc = Expr | Record<string, Expr>;

export interface FieldDoc {
  type: string;
  /** Literal starting value. */
  default?: unknown;
  /** Expression over `self`, evaluated once when an instance is created. */
  init?: Expr;
  /** Who may see the value. Absent: every agent sees it. */
  visible?: VisibleDoc;
  doc?: string;
}

/** A field of a kind. */
export interface KindFieldDoc extends FieldDoc {
  /** Whether every agent knows its value. Absent: private. */
  public?: boolean;
  /** Whether play may change it between builds, so that an import takes an export's value as it is. Absent: the build must give it. */
  carry?: boolean;
}

/** A fact about the match itself. */
export interface GlobalDoc extends FieldDoc {
  /** Whether every agent knows its value at every moment. Absent: private. */
  public?: boolean;
}

export interface DerivedDoc {
  /** Absent only where a document adds `sources` to a composed value that another declares. */
  type?: string;
  /** The one expression the value is worked out from. A composed value has `combine` and `sources` instead. */
  value?: Expr;
  /** How a composed value's sources make one: `sum`, `max` or `min` of numbers, `any` or `all` of bools. */
  combine?: 'sum' | 'max' | 'min' | 'any' | 'all';
  /** A composed value's named expressions, which other modules and extensions add to. */
  sources?: Record<string, Expr>;
  /** For an enum-keyed map: the variable name bound to each key while `value` is evaluated. */
  each?: string;
  doc?: string;
}

export interface CheckDoc {
  that: Expr;
  message: string;
}

export interface AgentDoc {
  /** A declared field of type `seat` on this kind. */
  seat: string;
}

export interface KindDoc {
  doc?: string;
  agent?: AgentDoc;
  /** Who may see instances of this kind. Absent: every agent sees them. */
  visible?: VisibleDoc;
  /** Whether every agent knows, at every moment, which of its entities are live. Absent: private. */
  public?: boolean;
  /** `shared`: one instance per match, which nothing writes or destroys. Absent: `template`. */
  content?: 'template' | 'shared';
  fields?: Record<string, string | KindFieldDoc>;
  derived?: Record<string, DerivedDoc>;
  checks?: CheckDoc[];
}

export interface RelationDoc {
  from: string;
  to: string;
  /** Name under which the `to` side reads its `from` entities. */
  inverse?: string;
  doc?: string;
  /** Whether play may make and break its links between builds, so that an import takes an export's as they are. Absent: the build must give them. */
  carry?: boolean;
}

export interface RangeDoc {
  min: Expr;
  max: Expr;
  step?: Expr;
}

export interface ParamDoc {
  type: string;
  /** Domain to enumerate, an expression yielding a list. Absent: the prompt must give the value. */
  in?: Expr;
  /** Numeric bounds for a ranged scalar param (`int` or `number`). */
  range?: RangeDoc;
  /** A string whose domain is the keys of this report that the actor holds. */
  contact?: string;
}

export interface IntentDoc {
  doc?: string;
  params?: Record<string, string | ParamDoc>;
  gate?: Expr | Expr[];
  effects: EffectDoc[];
  /** The kind of agent that acts it. Its effects bind that agent as `actor`. */
  actor: string;
  /** Values its effects return to the prompt that offered it, by name and type. */
  returns?: Record<string, string>;
}

export interface SignalDoc {
  params?: Record<string, string>;
  /** Values its reactions return to what emitted it, by name and type. */
  returns?: Record<string, string>;
  doc?: string;
}

/** One thing the rules can tell one observer. */
export interface ReportDoc {
  /** Types by name: bool, int, number, string, an enum, cell, or a list of one of these. */
  fields: Record<string, string>;
  /** The kind of the entity a report of this type is about. The observer never sees which entity it is. */
  subject?: string;
  /** `false`: current evidence only, leaving nothing to recall. */
  recall?: false;
}

export interface ReactionDoc {
  on: string;
  when?: Expr;
  do: EffectDoc[];
  doc?: string;
}

export interface ProcedureDoc {
  params?: Record<string, string>;
  returns?: Record<string, string>;
  do: EffectDoc[];
  doc?: string;
}

/** A named expression that others call: `name(args)`, in the order `params` declares. */
export interface FunctionDoc {
  doc?: string;
  params?: Record<string, string>;
  type: string;
  value: Expr;
}

export interface PromptDoc {
  agent: Expr;
  with?: Record<string, Expr>;
  /** Intent names, menu names, or both. */
  offer: string[];
  repeat?: boolean;
  ifNone?: EffectDoc[];
  /** Takes the values the offered intent returns, as local name to return name. */
  as?: Record<string, string>;
  /** What each of those is when no option was legal. */
  default?: Record<string, string | number | boolean>;
}

/** The closed set of effects. Each is an object with exactly one head key. */
export type EffectDoc =
  | { let: Record<string, Expr> }
  | { roll: { as: string; n?: Expr; d: Expr } }
  | { set: Record<string, Expr> }
  | { at: Expr; set: Record<string, Expr> }
  | { create: { kind: string; as?: string; fields?: Record<string, Expr> } }
  | { destroy: Expr }
  | { link: { rel: string; from: Expr; to: Expr } }
  | { unlink: { rel: string; from: Expr; to: Expr } }
  | { if: Expr; then: EffectDoc[]; else?: EffectDoc[] }
  | { each: string; in: Expr; do: EffectDoc[] }
  | { while: Expr; do: EffectDoc[] }
  | { prompt: PromptDoc }
  | { done: true }
  | { emit: string; with?: Record<string, Expr>; as?: Record<string, string> }
  | { call: string; with?: Record<string, Expr>; as?: Record<string, string> }
  | { observe: { to: string; report: string; key: string; with: Record<string, Expr>; subject?: string } }
  | { withdraw: { to: string; report: string; key?: string } }
  | { forget: { to: string; report: string; key?: string } }
  | { replaceMemory: { to: string; report: string; key: string; with: Record<string, Expr> } }
  | { fabricate: { to: string; report: string; key: string; with: Record<string, Expr> } }
  | { restoreMemory: { to: string; report: string; key: string } }
  | { validate: true }
  | { evaluateEnd: string };

export interface GoalDoc {
  name: string;
  /** Scale factors per intent, applied while `when` holds. */
  when: Expr;
  scale: Record<string, number>;
}

/** A named evidence expression a behavior set's other expressions call: `name(args)`, in the order `params` declares. */
export interface HelperDoc {
  doc?: string;
  params?: Record<string, string>;
  type: string;
  value: Expr;
}

/** Turns a consideration's input into `[0, 1]`. */
export type CurveDoc =
  | { kind: 'linear'; slope: number; offset: number }
  | { kind: 'polynomial'; exponent: number; slope?: number; offset?: number; invert?: boolean }
  | { kind: 'logistic'; k: number; mid: number }
  | { kind: 'step'; threshold: number; low?: number; high?: number };

/** One input mapped into `[0, 1]`. Each param is filled from the scored intent's param of the same name, or `actor`. */
export interface ConsiderationDoc {
  doc?: string;
  params?: Record<string, string>;
  input: Expr;
  curve: CurveDoc;
}

export interface TermDoc {
  /** The consideration's name. */
  use: string;
  weight: Expr;
}

export interface TermsDoc {
  /** `sum` when no profile in the chain says. */
  combine?: 'sum' | 'product';
  terms?: TermDoc[];
}

/** How a behavior's scores become a choice. */
export type SelectDoc = { mode: 'best' } | { mode: 'weighted'; top?: number; temperature?: number };

/** Pseudo-counts by intent name, each 0 or more. */
export type CountsDoc = Record<string, number>;

/** What a behavior expects of others (docs/format.md "Prediction"). */
export interface PriorsDoc {
  default?: CountsDoc;
  byArchetype?: Record<string, CountsDoc>;
  byKind?: Record<string, CountsDoc>;
  precedentWeight?: number;
  archetypeShare?: number;
}

export interface BehaviorDoc {
  priors?: PriorsDoc;
  doc?: string;
  /** The behavior this one inherits from. */
  extends?: string;
  select?: SelectDoc;
  intents?: Record<string, Expr | TermsDoc>;
  scores?: Record<string, Expr>;
  chooseParam?: Record<string, Record<string, Expr>>;
  goals?: GoalDoc[];
  memory?: ProfileMemoryDoc;
}

export type DecayDoc = Expr | { kind: 'none' } | { kind: 'linear' | 'exponential'; halfLife: Expr };

/** How many precedents a behavior reads, and how much each counts. */
export interface ProfileMemoryDoc {
  length?: Expr;
  decay?: DecayDoc;
}

/** Turns each item of one list into a precedent: an action the deciding agent has evidence of. */
export interface PrecedentsDoc {
  each: string;
  in: Expr;
  actor: Expr;
  intent: Expr;
  age?: Expr;
}

/** Lists agents the deciding agent can tell apart, and what it knows each to be. */
export interface ActorsDoc {
  each: string;
  in: Expr;
  key: Expr;
  archetype?: Expr;
  kind?: Expr;
}

/** One kind of route under `space.paths`: what a step is, what it costs, and what bars it. */
export interface PathDoc {
  /** What a call gives after its cells, by name and type, in the order written. */
  params?: Record<string, string>;
  /** `list<cell>` over `from` and the params; `neighbors(from)` when absent. */
  step?: Expr;
  /** `int` over `from`, `to`, `route`, and the params; more than 0 when it runs. */
  cost: Expr;
  /** The least a step costs for each cell it covers, which lets a search head for its target. */
  least?: number;
  /** `bool` over the same. */
  passable?: Expr;
  /** A small state carried along a route and read as `route`: an int or an enum. */
  state?: { type: string; init: number | string };
  /** The state after a step; given with `state`. */
  nextState?: Expr;
  doc?: string;
}

/** A typed attribute every cell of the map carries. */
export interface CellLayerDoc {
  /** `int`, `number`, `bool`, `string`, or an enum name. */
  type: string;
  /** The value of a cell the scenario says nothing about. */
  default: unknown;
  /** Whether play may write it. Absent or false: the map's value stands for the whole match. */
  mutable?: boolean;
  /** Whether every agent knows the layer's value in every cell. Absent: private. */
  public?: boolean;
  doc?: string;
}

export interface SpaceDoc {
  grid: 'square' | 'none';
  /** Which neighbours count as adjacent on a square grid. */
  adjacency?: 4 | 8;
  /**
   * Whether a diagonal step may pass the corner of a cell that blocks
   * movement. `open` (the default): it may. `closed`: it may not, as 5e
   * rules for a wall or other feature that fills its square.
   */
  corners?: 'open' | 'closed';
  /** Game units per cell (5 for 5e feet). */
  unit?: number;
  /** Movement increment, in units. Declared for the engine; the rules spend it. */
  increment?: number;
  /** Every map has a third dimension, `levels`. */
  vertical?: boolean;
  width?: number;
  height?: number;
  /** Vertical only: the fixed number of levels. */
  levels?: number;
  /** What each cell holds. A map gives the values. */
  layers?: Record<string, CellLayerDoc>;
  /** A bool expression over `cell` (its layer values): nothing can be in such a cell. The host respects it. */
  blocksMove?: Expr;
  /** The routes the ruleset prices, by name. */
  paths?: Record<string, PathDoc>;
  /** A bool expression over `cell`: such a cell breaks a line of sight that crosses it. The host respects it. */
  blocksSight?: Expr;
  /** The smallest and largest a map may be, each as `[width, height]`, or `[width, height, levels]` with `vertical`. */
  size?: { min?: number[]; max?: number[] };
  /** What every cell must pass: bool expressions over `cell`, as a kind's checks are over `self`. */
  checks?: CheckDoc[];
  /** Places every map must have, by name. */
  places?: string[];
  /** The ruleset's standard map: the one a scenario gets when it names none, and with `only`, the one every scenario is played on. */
  map?: { standard: string; only?: boolean };
}

export interface PatternUse {
  pattern: string;
  with?: Record<string, unknown>;
}

/** The sections a layer may contribute. */
export interface RulesBody {
  uses?: PatternUse[];
  seats?: string[];
  enums?: Record<string, string[]>;
  tables?: Record<string, unknown>;
  functions?: Record<string, FunctionDoc>;
  space?: SpaceDoc;
  globals?: Record<string, string | GlobalDoc>;
  kinds?: Record<string, KindDoc>;
  relations?: Record<string, RelationDoc>;
  signals?: Record<string, SignalDoc>;
  reactions?: ReactionDoc[];
  procedures?: Record<string, ProcedureDoc>;
  intents?: Record<string, IntentDoc>;
  /** Named lists of intents a prompt can offer, so a layer can add an intent to a prompt it does not own. */
  menus?: Record<string, string[]>;
  flow?: EffectDoc[];
  /** What the rules can tell one observer, by type. */
  reports?: Record<string, ReportDoc>;
}

export interface RulesetDoc extends RulesBody {
  format: number;
  ruleset: { id: string; version: string; title?: string };
  /** The ids of the module documents that are part of this ruleset, beside what it declares itself. */
  modules?: string[];
  /** What extensions may change. `x` opens everything at or under x; `x.+` allows only additions directly under x; `*` is any one key. */
  open?: string[];
}

/** Part of a base ruleset, in its own document. */
export interface ModuleDoc extends RulesBody {
  format: number;
  module: { id: string; title?: string };
  ruleset: { id: string; version: string };
  /** The modules whose declarations this one may name. */
  requires?: string[];
}

export interface ExtensionDoc extends RulesBody {
  format: number;
  extension: { id: string; version: string; title?: string };
  extends: { id: string; version: string };
}

/**
 * A set of behaviors, kept apart from the rules they play. It is compiled
 * against a ruleset's registry; sets given together merge in order, so a
 * later one may add behaviors, scores, and goals, or replace them.
 */
export interface BehaviorSetDoc {
  format: number;
  behaviorSet: { id: string; title?: string };
  ruleset: { id: string; version: string };
  /** Extensions whose intents this set scores; each must be among the registry's layers. */
  extensions?: string[];
  helpers?: Record<string, HelperDoc>;
  considerations?: Record<string, ConsiderationDoc>;
  precedents?: PrecedentsDoc;
  actors?: ActorsDoc[];
  behaviors: Record<string, BehaviorDoc>;
}

export interface PatternDoc {
  doc?: string;
  params: Record<string, { doc?: string; default?: unknown }>;
  emits: RulesBody;
}

export interface KitDoc {
  format: number;
  kit: { id: string; version: string };
  patterns: Record<string, PatternDoc>;
}

/** Cells listed one by one: where each is, and any of the ruleset's layers. A cell is `[x, y]`, or `[x, y, z]` in a vertical space. */
export type MapCells = ({ at: number[] } & Record<string, unknown>)[];

/** Named places on a map: `{ gate: { at: [x, y] }, yard: { at: [x, y], size: [w, h] } }`. */
export type MapPlaces = Record<string, { at: number[]; size?: number[] }>;

/**
 * A map: one playing environment for a ruleset. The ruleset's `space` says
 * what a map is made of; this gives a size and the cells' values, as a
 * picture (`legend` and `rows`), a list (`cells`), or a picture with a list
 * laid over it.
 */
export interface MapDoc {
  format: number;
  map: { id: string; title?: string };
  ruleset: { id: string; version: string };
  /** The size in cells. Needed without `rows`; with them, it must agree. */
  width?: number;
  height?: number;
  /** Vertical only: the size in levels, which may be more than `rows` draws. */
  levels?: number;
  /** What each symbol in `rows` holds: any of the ruleset's layers, the rest keeping their defaults. In a vertical space, `levels` is how many levels it fills. */
  legend?: Record<string, Record<string, unknown>>;
  /** One string per row, the row at `y = 0` first, one symbol per cell from `x = 0`. In a vertical space, a list of levels, lowest first, each a list of rows. */
  rows?: string[] | string[][];
  /** Single cells, which override the picture. */
  cells?: MapCells;
  /** Named places: a point, or with `size` an area from that corner. */
  places?: MapPlaces;
}

export interface ContentDoc {
  format: number;
  content: { id: string; version: string; title?: string };
  ruleset: { id: string; version: string };
  /** Extensions whose declarations the entries use; each must be among the registry's layers. */
  extensions?: string[];
  entries: Record<string, { kind: string; fields?: Record<string, unknown>; links?: { rel: string; to: string }[] }>;
}

/** An entity that has left its match, whole. */
export interface ExportedEntity {
  id: string;
  kind: string;
  fields: Record<string, Value>;
  /** The entity it is of those a build step left: the step by index, and the id it had there. Absent: no step built it. */
  built?: { step: number; id: string };
}

/** What fills a slot: an entrant, then the entities that came with it. */
export interface Entrant {
  entities: ExportedEntity[];
  /** Between the entities, or from one to a shared entity. */
  links: { rel: string; from: string; to: string }[];
}

/** One match that built what an export holds: its scenario, what filled each of its slots, and its whole log. */
export interface BuildStep {
  scenario: ScenarioDoc;
  /** By slot name. What is in them was built by earlier steps of the same list. Absent when the scenario has no slots. */
  entrants?: Record<string, Entrant>;
  log: GameEvent[];
}

/** Entities that have left their match, with how they were built. Plain data, written by `exportEntities`. */
export interface ExportDoc extends Entrant {
  format: number;
  /** What the match was played with: the ruleset, and the ids of the extensions. */
  export: { ruleset: { id: string; version: string }; extensions: string[] };
  build: { steps: BuildStep[] };
}

export interface ScenarioDoc {
  format: number;
  scenario: { id: string; title?: string };
  ruleset: { id: string; version: string };
  seats: Record<string, { behavior?: string; referee?: boolean }>;
  /** The id of the map document the scenario is played on. Give this or `space`, not both. */
  map?: string;
  /** A map written inline. Each entry of `cells` gives one cell's layer values: `{ at: [x, y], terrain: wall }`. */
  space?: { width: number; height: number; levels?: number; cells?: MapCells; places?: MapPlaces };
  game?: Record<string, unknown>;
  /** Each gives its own `kind`, or is placed `from` a content entry, whose fields its own are laid over. */
  entities?: { id?: string; kind?: string; from?: string; fields?: Record<string, unknown> }[];
  /** The places that entrants fill, by name. */
  slots?: Record<string, { kind: string; fields?: Record<string, unknown> }>;
  links?: { rel: string; from: string; to: string }[];
  /** End conditions belong to the scenario. The first that holds ends the match. */
  end?: { at?: string; when: Expr; outcome: Record<string, Expr> }[];
  /** Whether a match on it builds what it exports, so that an import replays it. */
  build?: boolean;
  limits?: { maxDecisions?: number };
}
