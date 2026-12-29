// The driver request: what a person or a program choosing for an agent is
// given, built from that agent's evidence alone.
//
// A request is plain, deeply frozen data and one draw (`pick`). It holds no
// state, log, seat or agent id of a private entity, and no query. A driver
// that wants a behavior's scores works them out from the request itself
// (`scoreRequest`), with a session built over what the request shows and
// thrown away after.

import { freeze } from 'immer';
import { RuleError, type BehaviorSpec, type Registry, type ScoredTerms } from '../compile/program.ts';
import { createGridHost, noSpace } from '../host/grid.ts';
import { applyCurve, combineTerms, contributionsOf } from '../lib/score.ts';
import { rowOrder, type CellValues, type Point, type SpaceHost, type SpaceMap } from '../lib/functions.ts';
import { createGround } from './map.ts';
import { precedentsOf, type Precedent } from './precedents.ts';
import { PREDICTOR, predictorOf, type PredictionAsked, type Predictions, type Predictor } from './predict.ts';
import type { Option, SeatChoice } from './match.ts';
import { snapToStep } from './range.ts';
import { Session, type World } from './session.ts';
import { emptyState, heldOf, idsOf, recalled, type Entity, type Experience, type Held, type State, type Value } from './state.ts';
import { catalogueKinds } from './told.ts';

export type Report = { readonly key: string; readonly fields: Readonly<Record<string, Value>> };
export type Evidence = Readonly<Record<string, readonly Report[]>>;
/** A map as every agent knows it. A plane with no grid has a size and nothing else. */
export type PublicMap = PublicGrid | PublicPlane;
export type PublicPlane = { readonly grid: 'none'; readonly unit: number; readonly width: number; readonly height: number };
export type PublicGrid = {
  readonly grid: 'square';
  readonly adjacency: 4 | 8;
  readonly corners: 'open' | 'closed';
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly levels?: number;
  readonly defaults: CellValues;
  readonly cells: readonly (Point & { readonly values: CellValues })[];
  readonly blocksMove?: readonly Point[];
  readonly blocksSight?: readonly Point[];
};
export type PublicEntity = { readonly id: string; readonly fields: Readonly<Record<string, Value>> };

export interface SeatRequest {
  readonly reports: Evidence;
  readonly recall: Evidence;
  /** One list for each public kind, in the order `all.<kind>` gives: of a catalogue's, the entries this agent has been told of or is offered. */
  readonly entities: Readonly<Record<string, readonly PublicEntity[]>>;
  /** The deciding agent's id, when its kind is public; so it names an entry of `entities`. */
  readonly actor?: string;
  /** Every public global as it stands, in the order declared. Absent when the ruleset declares none. */
  readonly game?: Readonly<Record<string, Value>>;
  readonly map?: PublicMap;
  readonly options: readonly Option[];
  /** A draw from the deciding seat's own stream: an integer in [0, count). */
  pick(count: number): number;
}

/** Anything that can fill a seat from a request: a person, a bundled strategy, external software. */
export interface Seat {
  /** What drives the seat, for a match record: a behavior's name, `random`, a player. */
  readonly name?: string;
  choose(request: SeatRequest): SeatChoice;
}

const deep = <T>(value: T): T => freeze(structuredClone(value), true);

/** What an agent is given of one report type, by what it holds of it. State never changes, so a list stands until what is held is replaced. */
const evidenceLists = new WeakMap<Held, { reports: readonly Report[]; recall: readonly Report[] }>();

function evidenceListsOf(held: Held): { reports: readonly Report[]; recall: readonly Report[] } {
  let known = evidenceLists.get(held);
  if (!known) {
    const names = Object.keys(held).sort();
    evidenceLists.set(held, known = {
      reports: deep(names.flatMap((key) => (held[key].current ? [{ key, fields: held[key].current!.fields }] : []))),
      recall: deep(names.flatMap((key) => { const fields = recalled(held[key]); return fields ? [{ key, fields }] : []; })),
    });
  }
  return known;
}

/** What `agent` holds now, and what it recalls, by report type and then key in UTF-16 order. Every declared type is listed; a type that leaves nothing to recall is not in `recall`. */
export function evidenceOf(registry: Registry, state: State, agent: string): { reports: Evidence; recall: Evidence } {
  const reports: Record<string, readonly Report[]> = {};
  const recall: Record<string, readonly Report[]> = {};
  for (const spec of registry.reports.values()) {
    const lists = evidenceListsOf(heldOf(state, agent, spec.name) ?? NOTHING);
    reports[spec.name] = lists.reports;
    if (spec.recall) recall[spec.name] = lists.recall;
  }
  return freeze({ reports, recall }, true);
}
const NOTHING: Held = Object.freeze({});

/** What every agent is given of each entity of a public kind, by the registry and the entity as it stands. */
const shownEntities = new WeakMap<Registry, WeakMap<Entity, PublicEntity>>();

/** The live entities of each public kind, in creation order, with their public fields alone: of a catalogue's, those in `told`. */
export function publicEntities(registry: Registry, state: State, told: ReadonlySet<string>): Record<string, readonly PublicEntity[]> {
  let known = shownEntities.get(registry);
  if (!known) shownEntities.set(registry, known = new WeakMap());
  const catalogue = catalogueKinds(registry);
  const out: Record<string, readonly PublicEntity[]> = {};
  for (const kind of registry.kinds.values()) {
    if (!kind.public) continue;
    const ids = idsOf(state, kind.name);
    out[kind.name] = (catalogue.has(kind.name) ? ids.filter((id) => told.has(id)) : ids).map((id) => {
      const entity = state.entities[id];
      let shown = known.get(entity);
      if (shown?.id !== id) {
        const fields: Record<string, Value> = {};
        for (const spec of kind.fields.values()) if (spec.public) fields[spec.name] = entity.fields[spec.name];
        known.set(entity, shown = deep({ id, fields }));
      }
      return shown!;
    });
  }
  return freeze(out, true);
}

/** Every public global, in the order declared, or undefined when the ruleset declares none. */
export function publicGlobals(registry: Registry, state: State): Readonly<Record<string, Value>> | undefined {
  const shown = [...registry.globals.values()].filter((spec) => spec.public);
  return shown.length === 0 ? undefined : deep(Object.fromEntries(shown.map(({ name }) => [name, state.game[name]])));
}

/** The public map of each map, by the ruleset it is read with. A map never changes, and what an agent is given of it is frozen. */
const publicMaps = new WeakMap<Registry, WeakMap<SpaceMap, PublicMap>>();

/** The map as every agent knows it: public layers alone, where the ground differs from its defaults, in the space's order. */
export function publicMapOf(registry: Registry, map: SpaceMap): PublicMap {
  let known = publicMaps.get(registry);
  if (!known) publicMaps.set(registry, known = new WeakMap());
  let shown = known.get(map);
  if (!shown) {
    known.set(map, shown = showMap(registry, map));
    worlds.set(shown, new WeakMap());
  }
  return shown;
}

function showMap(registry: Registry, map: SpaceMap): PublicMap {
  if (map.grid === 'none') return deep({ grid: 'none' as const, unit: map.unit, width: map.width, height: map.height });
  const layers = (registry.space.layers ?? {}) as Record<string, { public?: boolean }>;
  const shown = [...registry.cellLayers.keys()].filter((name) => layers[name]?.public === true);
  const project = (values: CellValues): CellValues => Object.fromEntries(shown.map((name) => [name, values[name]])) as CellValues;
  const defaults = project(map.defaults);
  const point = ({ x, y, z }: Point): Point => (z === undefined ? { x, y } : { x, y, z });
  const cells = map.cells
    .map((cell) => ({ ...point(cell), values: project(cell.values) }))
    .filter((cell) => shown.some((name) => cell.values[name] !== defaults[name]))
    .sort(rowOrder);
  const rules = registry.publicRules ?? { blocksMove: false, blocksSight: false };
  return deep({
    grid: 'square' as const, adjacency: map.adjacency, corners: map.corners, unit: map.unit, width: map.width, height: map.height,
    ...(map.levels === undefined ? {} : { levels: map.levels }), defaults, cells,
    ...(rules.blocksMove ? { blocksMove: map.blocksMove.map(point).sort(rowOrder) } : {}),
    ...(rules.blocksSight ? { blocksSight: map.blocksSight.map(point).sort(rowOrder) } : {}),
  });
}

// ── Scoring ────────────────────────────────────────────────────────────────

/** One term of an option's score. `curved` is the input after its curve. */
export interface TermScore {
  name: string;
  input: number;
  curved: number;
  weight: number;
  /** Under `sum`, what it adds to the score; under `product`, to the score's natural logarithm. */
  contribution: number;
}

/** A goal that scales the option's intent; `factor` multiplies the score while it is `active`. */
export interface GoalScore {
  name: string;
  active: boolean;
  factor: number;
}

/** How one option's score comes about. */
export interface ScoreParts {
  score: number;
  combine: 'sum' | 'product' | 'scalar';
  /** A `scalar` score has one term, `score`, holding its value; an unscored intent has none. */
  terms: TermScore[];
  goals: GoalScore[];
}

function scoreTerms({ path, combine, terms }: ScoredTerms, session: Session, vars: Record<string, unknown>): { value: number; terms: TermScore[] } {
  const worked = terms.map(({ use, input, curve, weight }) => {
    const x = Number(session.eval(input, vars));
    return { name: use, input: x, curved: applyCurve(curve, x, input.path), weight: typeof weight === 'number' ? weight : Number(session.eval(weight, vars)) };
  });
  const value = combineTerms(combine, worked, path);
  const contributions = contributionsOf(combine, worked);
  return { value, terms: worked.map((term, at) => ({ ...term, contribution: contributions[at] })) };
}

function checkScore(value: number, path: string): void {
  if (!Number.isFinite(value)) throw new RuleError('invalid-value', `${path}: the score must be finite, got ${value}`);
}

/** One option's score under `behavior`, with its parts. `vars` carries the predictor its expressions ask. */
function scoreOption(behavior: BehaviorSpec, session: Session, intent: string, vars: () => Record<string, unknown>, predictor: Predictor): ScoreParts {
  const score = behavior.scores.get(intent);
  const scored = behavior.terms.get(intent);
  if (!score && !scored) return { score: 0, combine: 'sum', terms: [], goals: [] };
  const given = { ...vars(), [PREDICTOR]: predictor };
  let value: number;
  let terms: TermScore[];
  if (score) {
    value = Number(session.eval(score, given));
    terms = [{ name: 'score', input: value, curved: value, weight: 1, contribution: value }];
  } else ({ value, terms } = scoreTerms(scored!, session, given));
  const path = score?.path ?? scored!.path;
  checkScore(value, path);
  const goals: GoalScore[] = [];
  for (const goal of behavior.goals) {
    const scale = goal.scale.get(intent);
    if (!scale) continue;
    const active = session.eval(scale.when, given) === true;
    if (active) {
      value *= scale.factor;
      checkScore(value, path);
    }
    goals.push({ name: goal.name, active, factor: scale.factor });
  }
  return { score: value, combine: score ? 'scalar' : scored!.combine, terms, goals };
}

/** A behavior's score for each option with its parts, with `varsOf` giving the variables an option's expressions read. */
export function explainScores(
  behavior: BehaviorSpec, session: Session, options: readonly Option[], varsOf: (option: Option) => Record<string, unknown>,
  predictions: Predictions = new Map(), asked?: (prediction: PredictionAsked) => void,
): ScoreParts[] {
  const predictor = predictorOf(behavior, session, predictions, asked);
  return options.map((option) => scoreOption(behavior, session, option.intent, () => varsOf(option), predictor));
}

/** A behavior's utility for each option. */
export function scoreOptions(
  behavior: BehaviorSpec, session: Session, options: readonly Option[], varsOf: (option: Option) => Record<string, unknown>,
  predictions: Predictions = new Map(),
): number[] {
  return explainScores(behavior, session, options, varsOf, predictions).map((parts) => parts.score);
}

/** A behavior's chosen value for each ranged parameter of one option, clamped and snapped to step. */
export function chooseValues(
  behavior: BehaviorSpec, session: Session, option: Option, vars: () => Record<string, unknown>, predictions: Predictions = new Map(),
): Record<string, number> {
  if (!option.ranges) return {};
  const exprs = behavior.chooseParam.get(option.intent);
  const given = exprs ? { ...vars(), [PREDICTOR]: predictorOf(behavior, session, predictions) } : undefined;
  const out: Record<string, number> = {};
  for (const [key, spec] of Object.entries(option.ranges)) {
    const expr = exprs?.get(key);
    if (!expr) {
      out[key] = spec.min;
      continue;
    }
    out[key] = snapToStep(Number(session.eval(expr, given!)), spec);
  }
  return out;
}

/** Builds the geometry a map is measured with, as `loadScenario` takes it. */
export type HostFactory = (map: SpaceMap) => SpaceHost;

/**
 * The world of each public map core made, by the host that measures it. It holds what every agent knows, and nothing of
 * any request. A map core did not make could still change, so none is kept for it.
 */
const worlds = new WeakMap<PublicMap, WeakMap<HostFactory, World>>();

function worldOf(registry: Registry, shown: PublicMap | undefined, host: HostFactory): World {
  if (!shown) return { host: noSpace, space: { width: 0, height: 0, unit: 1 }, seats: [] };
  if (shown.grid === 'none') return { host: noSpace, space: { width: shown.width, height: shown.height, unit: shown.unit }, seats: [] };
  const known = worlds.get(shown)?.get(host);
  if (known) return known;
  const map: SpaceMap = {
    grid: 'square', adjacency: shown.adjacency, corners: shown.corners, unit: shown.unit, width: shown.width, height: shown.height,
    ...(shown.levels === undefined ? {} : { levels: shown.levels }), defaults: { ...shown.defaults },
    cells: shown.cells.map((cell) => ({ ...cell, values: { ...cell.values } })),
    blocksMove: [...(shown.blocksMove ?? [])], blocksSight: [...(shown.blocksSight ?? [])], places: {},
  };
  const world: World = {
    host: host(map), ground: createGround(registry, map), seats: [],
    space: { width: map.width, height: map.height, unit: map.unit, ...(map.levels === undefined ? {} : { levels: map.levels }) },
  };
  worlds.get(shown)?.set(host, world);
  return world;
}

/** What a request shows, as a session of its own: the public entities and globals, the evidence, the public ground. Nothing of it is kept for another request. */
function sessionOf(registry: Registry, request: SeatRequest, host: HostFactory): { session: Session; agent: string } {
  const agent = request.actor ?? '\u0000agent';
  const state = emptyState();
  Object.assign(state.game, request.game);
  for (const [kind, list] of Object.entries(request.entities)) {
    for (const entity of list) state.entities[entity.id] = { kind, fields: entity.fields };
  }
  Object.freeze(state.entities);
  // Report types and keys are authored strings, so `toString` or `__proto__` is an own key like any other.
  const held: Record<string, Record<string, Experience>> = {};
  const entry = <T extends object>(map: Record<string, T>, key: string): T => {
    if (!Object.hasOwn(map, key)) Object.defineProperty(map, key, { value: {}, enumerable: true, writable: true, configurable: true });
    return map[key];
  };
  for (const [report, list] of Object.entries(request.reports)) {
    for (const { key, fields } of list) entry(entry(held, report), key).current = { fields: { ...fields } };
  }
  for (const [report, list] of Object.entries(request.recall)) {
    for (const { key, fields } of list) entry(entry(held, report), key).base = { ...fields };
  }
  state.experience[agent] = held;
  return { session: new Session(registry, state, worldOf(registry, request.map, host)), agent };
}

function varsFor(registry: Registry, request: SeatRequest, session: Session, agent: string, evidence: Record<string, unknown>, option: Option): Record<string, unknown> {
  const intent = registry.intents.get(option.intent)!;
  const vars: Record<string, unknown> = { ...evidence };
  if (intent.actor !== undefined && request.actor !== undefined) vars.actor = session.hydrate(request.actor, { k: 'ref', kind: intent.actor });
  for (const param of intent.params) {
    if (param.name in option.params) vars[param.name] = session.hydrate(option.params[param.name], param.type);
  }
  return vars;
}

/** A behavior's utility for each option of a request, worked out from the request alone. */
export function scoreRequest(
  behavior: BehaviorSpec, request: SeatRequest, host: HostFactory = createGridHost, predictions?: Predictions,
): number[] {
  const { registry } = behavior;
  const { session, agent } = sessionOf(registry, request, host);
  const evidence = registry.evidenceFor?.(session, agent) ?? {};
  return scoreOptions(behavior, session, request.options, (option) => varsFor(registry, request, session, agent, evidence, option), predictions);
}

/** The precedents a behavior reads in a request, each with its weight, worked out from the request alone. */
export function requestPrecedents(behavior: BehaviorSpec, request: SeatRequest, host: HostFactory = createGridHost): Precedent[] {
  const { registry } = behavior;
  const { session, agent } = sessionOf(registry, request, host);
  return precedentsOf(behavior, session, registry.evidenceFor?.(session, agent) ?? {});
}

/** The ranged parameter values a behavior chooses for option `index` of a request, worked out from the request alone. */
export function chooseRequestValues(
  behavior: BehaviorSpec, request: SeatRequest, index: number, host: HostFactory = createGridHost, predictions?: Predictions,
): Record<string, number> {
  const { registry } = behavior;
  const { session, agent } = sessionOf(registry, request, host);
  const evidence = registry.evidenceFor?.(session, agent) ?? {};
  const option = request.options[index];
  return chooseValues(behavior, session, option, () => varsFor(registry, request, session, agent, evidence, option), predictions);
}
