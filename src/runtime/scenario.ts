// Scenarios: who sits where, what exists at the start, and when the match
// ends. A scenario is checked against its ruleset as strictly as the ruleset
// is checked against the format, and refused with every reason found. What
// fills a scenario's slots is proved in `export.ts`, whose `loadScenario` is
// the way in.

import { versionSatisfies } from '../compile/layers.ts';
import { CompileError, RuleError, type CompileErrorCode, type Compiled, type Registry } from '../compile/program.ts';
import type { BuildStep, ExportDoc, ExportedEntity, Party, ScenarioDoc } from '../format.ts';
import { createGridHost, noSpace } from '../host/grid.ts';
import type { SpaceHost, SpaceMap } from '../lib/functions.ts';
import { refuse, type Issue } from '../validate.ts';
import type { ContentLibrary } from './content.ts';
import { instantiate, newEntityId } from './instantiate.ts';
import { placement, refsIn, renameRefs, sharedReached } from './placement.ts';
import { buildMap, createGround, fitsRuleset, isVertical, listedCells, loadMap } from './map.ts';
import { Session, invalid, normalize, type World } from './session.ts';
import { apply, emptyState, type State, type Value, type Write } from './state.ts';

export interface Scenario {
  doc: ScenarioDoc;
  world: World;
  /** The map as the scenario gives it; absent when the ruleset has no space. */
  map?: SpaceMap;
  /** The map as it stands in a state: with what play has changed laid over it. For drawing any point of a match. */
  mapAt(state: State): SpaceMap | undefined;
  /** The engine's host factory, when it gave one: the bundled strategy measures with it too. */
  host?: (map: SpaceMap) => SpaceHost;
  /** The writes that build the starting state, in order. */
  setup: Write[];
  end: { at?: string; when: Compiled; outcome: { name: string; value: Compiled }[] }[];
  maxDecisions: number;
  /** What built the characters in its slots. Absent when it has none. */
  history?: History;
}

/** What built the characters of a scenario, for the exports of its matches. */
export interface History {
  /** The build steps of every character, in order. A step that several share is there once. */
  steps: BuildStep[];
  /** What fills each slot, by name, as it was exported, with `built` counted in `steps`. */
  characters: Record<string, Party>;
  /** Which entity of `steps` each one that arrived is, by its id in this match. */
  built: Map<string, NonNullable<ExportedEntity['built']>>;
}

/** What fills one slot, by the ids it was exported with. Every field of its kind is given. */
export interface Brought extends Party {
  /** Each may have a reason against it, for when nothing else is wrong with it. */
  links: (Party['links'][number] & { against?: string })[];
}

/** The id in the match of each entity that came in a slot, by slot name and then by the id it was exported with. */
export type NewIds = Map<string, Map<string, string>>;

/** The slots in the order they are filled. The scenario hash ignores the order they are written in, so the log does too. */
export const slotNames = (doc: ScenarioDoc): string[] => Object.keys(doc.slots ?? {}).sort();

export const NO_CHARACTER = 'no character was given for the slot';

/** Whether an issue is only that a slot waits for its character. */
export const waitsForCharacter = ({ path, message }: Issue): boolean => path.startsWith('scenario.slots.') && message === NO_CHARACTER;

export interface ScenarioOptions {
  /** The engine's space host, built from the map core works out. Absent: the reference grid host. */
  host?: (map: SpaceMap) => SpaceHost;
  /** The map documents a scenario may name with `map`, by id. Plain data, as parsed. */
  maps?: Record<string, unknown>;
  /** The content an entity's `from` names, loaded by `loadContent` against the same registry. */
  content?: ContentLibrary;
  /** The export that fills each of the scenario's slots, by slot name. */
  characters?: Record<string, ExportDoc>;
}

/** `fill` gives what fills each slot, by name, and leaves out a slot with a reason against it. */
export function buildScenario(
  registry: Registry, raw: unknown, options: Omit<ScenarioOptions, 'characters'>, fill: (doc: ScenarioDoc, issues: Issue[]) => Map<string, Brought>,
): { scenario: Scenario; ids: NewIds } {
  const refused = refuse('scenario', 'scenario', raw);
  if (refused.length > 0) throw new CompileError(refused);
  const issues: Issue[] = [];
  const issue = (code: CompileErrorCode, path: string, message: string) => issues.push({ code, path: `scenario.${path}`, message });
  const doc = raw as ScenarioDoc;
  if (doc.ruleset.id !== registry.id || !versionSatisfies(registry.version, doc.ruleset.version)) {
    issue('version', 'ruleset', `written for ${doc.ruleset.id}@${doc.ruleset.version}, but the ruleset is ${registry.id}@${registry.version}`);
  }

  const supplied = Object.keys(doc.seats);
  if (registry.seats && (supplied.length !== registry.seats.length || registry.seats.some((seat) => !supplied.includes(seat)))) {
    issue('invalid', 'seats', `the ruleset fixes the seats as ${registry.seats.join(', ')}`);
  }

  // The scenario hash ignores mapping order. The list visible to CEL must too.
  const seats = registry.seats ? [...registry.seats] : supplied.sort();
  let map: SpaceMap | undefined;
  let world: World = { host: noSpace, space: { width: 0, height: 0, unit: 1 }, seats };
  const play = (on: SpaceMap) => {
    map = on;
    world = { host: noSpace, space: { width: on.width, height: on.height, unit: on.unit, ...(on.levels === undefined ? {} : { levels: on.levels }) }, seats };
    if (on.grid !== 'square') return;
    // The geometry host is built once per map; live ground overlays cell values and blocking in O(1).
    world.host = (options.host ?? createGridHost)(on);
    world.ground = createGround(registry, on);
  };
  const standard = registry.space.map;
  const named = doc.map ?? (doc.space ? undefined : standard?.standard);
  if (standard?.only && (doc.space || named !== standard.standard)) {
    issue('invalid', doc.space ? 'space' : 'map', `the ruleset is played on its standard map, "${standard.standard}", and no other`);
  } else if (named !== undefined) {
    const raw = options.maps?.[named];
    const path = doc.map === undefined ? 'space' : 'map';
    if (doc.space) issue('invalid', 'space', 'the scenario names a map, so it gives no space of its own');
    else if (raw === undefined) issue('unknown', path, doc.map === undefined ? `the ruleset's standard map, "${named}", was not given` : `no map "${named}" was given`);
    else {
      try {
        const loaded = loadMap(registry, raw);
        if (loaded.id !== named) issue('invalid', path, `the map given as "${named}" calls itself "${loaded.id}"`);
        else play(loaded);
      } catch (error) {
        if (!(error instanceof CompileError)) throw error;
        issues.push(...error.issues);
      }
    }
  } else if (registry.hasSpace) {
    const width = doc.space?.width ?? registry.space.width;
    const height = doc.space?.height ?? registry.space.height;
    if (width === undefined || height === undefined) issue('invalid', 'space', 'the ruleset has a space, so the scenario must name a map or give a width and height');
    else if (registry.space.grid === 'none' && doc.space?.cells) issue('invalid', 'space.cells', 'the ruleset has no grid, so its maps have no cells');
    else if (doc.space?.levels !== undefined && !isVertical(registry)) issue('invalid', 'space.levels', 'the ruleset is flat, so its maps have no levels');
    else if (isVertical(registry) && (doc.space?.levels ?? registry.space.levels) === undefined) {
      issue('invalid', 'space', 'the ruleset has a vertical space, so the scenario must name a map or give a width, a height, and levels');
    } else {
      const levels = isVertical(registry) ? (doc.space?.levels ?? registry.space.levels) : undefined;
      if (fitsRuleset(registry, width, height, issue, 'space', levels)) {
        const before = issues.length;
        const content = { cells: listedCells(doc.space?.cells, 'space.cells'), places: doc.space?.places, placesPath: 'space.places' };
        const built = buildMap(registry, width, height, content, issue, undefined, levels);
        // A refused map is never handed to a host.
        if (issues.length === before) play(built);
        else world = { host: noSpace, space: { width, height, unit: built.unit, ...(levels === undefined ? {} : { levels }) }, seats };
      }
    }
  } else if (doc.space) issue('invalid', 'space', 'the ruleset declares no space');

  const setup: Write[] = [];
  let state: State = emptyState();
  const write = (event: Write) => {
    setup.push(event);
    state = apply(state, event);
  };
  const linked = (rel: string, from: string, to: string) => (state.links[rel] ?? []).some(([a, b]) => a === from && b === to);
  /** A link that exists is not made again, as with the `link` effect. */
  const join = (rel: string, from: string, to: string) => {
    if (!linked(rel, from, to)) write({ t: 'link', rel, from, to });
  };

  for (const name of Object.keys(doc.game ?? {})) {
    if (!registry.globals.has(name)) issue('unknown', `game.${name}`, 'the ruleset declares no such global');
  }
  for (const spec of registry.globals.values()) {
    const value = doc.game && spec.name in doc.game ? normalize(spec.type, doc.game[spec.name]) : spec.default;
    if (value === undefined) issue('invalid', `game.${spec.name}`, 'the ruleset gives no default, so the scenario must set it');
    else {
      const reason = invalid(registry, world, state, spec.type, value);
      if (reason) issue('type', `game.${spec.name}`, reason);
      else write({ t: 'global', field: spec.name, value: value as Value });
    }
  }

  // A cell field may be given as the name of a place on the map: the entity stands at that place.
  const placed = (kind: string, fields: Record<string, unknown>, path: string): Record<string, unknown> =>
    Object.fromEntries(Object.entries(fields).map(([name, value]) => {
      if (typeof value !== 'string' || registry.kinds.get(kind)?.fields.get(name)?.type.k !== 'cell') return [name, value];
      const place = map?.places[value];
      if (!place) issue('unknown', `${path}.fields.${name}`, `the map has no place called "${value}"`);
      return [name, place ? (place.z === undefined ? [place.x, place.y] : [place.x, place.y, place.z]) : value];
    }));

  if (options.content && options.content.registry !== registry) issue('invalid', 'content', 'the content was loaded against another registry');
  const content = options.content?.registry === registry ? options.content : undefined;

  const create = (id: string, kind: string, given: Record<string, unknown>, path: string): boolean => {
    try {
      write({ t: 'create', id, kind, fields: instantiate(registry, world, state, kind, id, given) });
      return true;
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      const code: CompileErrorCode = error.code === 'missing' ? 'unknown'
        : error.code === 'not-allowed' ? 'duplicate'
        : error.code === 'invalid-value' && !error.message.includes(' needs ') ? 'type'
        : 'invalid';
      issue(code, path, error.message);
      return false;
    }
  };

  // Shared entries are written before the scenario's own entities, in the order of the content documents.
  const filled = fill(doc, issues);
  // With a slot empty, what only a character would settle is left until there is one.
  const waiting = issues.some(waitsForCharacter);
  const shared = content ? sharedReached(registry, content, doc, [...filled.values()]) : [];
  for (const id of shared) {
    const entry = content!.entries.get(id)!;
    create(id, entry.kind, entry.fields, `content.${id}`);
  }
  for (const id of shared) {
    for (const { rel, to } of content!.entries.get(id)!.links) join(rel, id, to);
  }

  (doc.entities ?? []).forEach((entity, index) => {
    const path = `entities.${index}`;
    if (entity.from === undefined) {
      const kind = entity.kind!;
      const id = entity.id ?? newEntityId(registry, state, kind);
      create(id, kind, placed(kind, entity.fields ?? {}, path), path);
      return;
    }
    if (entity.kind !== undefined) return issue('invalid', `${path}.kind`, 'an entity placed from content takes the entry\'s kind');
    const entry = content?.entries.get(entity.from);
    if (!entry) return issue('unknown', `${path}.from`, content ? `no content entry "${entity.from}"` : 'no content was given');
    if (registry.kinds.get(entry.kind)!.shared) {
      // The one copy, created above.
      if (entity.id !== undefined) issue('invalid', `${path}.id`, `"${entity.from}" is shared, so its entity has its content id`);
      if (entity.fields !== undefined) issue('invalid', `${path}.fields`, `"${entity.from}" is shared, so a scenario gives it no fields`);
      return;
    }
    const id = entity.id ?? newEntityId(registry, state, entry.kind);
    const { clones, links } = placement(registry, content!, entity.from, id);
    if (!create(id, entry.kind, { ...entry.fields, ...placed(entry.kind, entity.fields ?? {}, path) }, path)) return;
    let built = true;
    for (const clone of clones) built = create(clone.id, clone.entry.kind, clone.entry.fields, path) && built;
    if (built) for (const { rel, from, to } of links) join(rel, from, to);
  });

  const ids: NewIds = new Map([...filled.keys()].map((name) => [name, new Map()]));
  interface Arrival { path: string; ids: Map<string, string>; entity: ExportedEntity; set: Record<string, unknown> }
  const characters: Arrival[] = [];
  const others: Arrival[] = [];
  for (const name of slotNames(doc)) {
    const slot = doc.slots![name];
    const path = `slots.${name}`;
    const kind = registry.kinds.get(slot.kind);
    if (!kind) issue('unknown', `${path}.kind`, `the ruleset declares no kind "${slot.kind}"`);
    else if (kind.shared) issue('invalid', `${path}.kind`, `${slot.kind} is shared, so no character is one`);
    const set: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(kind && !kind.shared ? placed(slot.kind, slot.fields ?? {}, path) : {})) {
      const spec = kind!.fields.get(field);
      if (!spec) issue('unknown', `${path}.fields.${field}`, `${slot.kind} has no field "${field}"`);
      // A place the map lacks is reported already, and is still the name.
      else if (!(spec.type.k === 'cell' && typeof value === 'string')) {
        set[field] = normalize(spec.type, value);
        const reason = invalid(registry, world, state, spec.type, set[field]);
        if (reason) issue('type', `${path}.fields.${field}`, reason);
      }
    }
    filled.get(name)?.entities.forEach((entity, index) => {
      if (index === 0 && entity.kind !== slot.kind) issue('type', `${path}.entities.0.kind`, `the slot takes a ${slot.kind}, and "${entity.id}" is a ${entity.kind}`);
      (index === 0 ? characters : others).push({ path: `${path}.entities.${index}`, ids: ids.get(name)!, entity, set: index === 0 ? set : {} });
    });
  }
  // The characters first, one for each slot, so that the first entities to arrive are the ones that slots are for.
  const arrivals = [...characters, ...others];
  // An id that is taken gives way to the one core would give the entity if play made it here. That passes over every id
  // still to arrive, so no entity loses its own to another's new one.
  const arriving = new Set(arrivals.map(({ entity }) => entity.id));
  let draft = state;
  for (const { ids, entity: { id: was, kind } } of arrivals) {
    const id = draft.entities[was] ? newEntityId(registry, draft, kind, arriving) : was;
    ids.set(was, id);
    draft = apply(draft, { t: 'create', id, kind, fields: {} });
  }
  // What arrives may name what arrives after it, so all of it is created before any field is checked.
  const here = ({ ids, entity: { kind, fields } }: Arrival, field: string): unknown =>
    renameRefs(registry.kinds.get(kind)!.fields.get(field)!.type, fields[field], (id) => ids.get(id) ?? id);
  for (const arrival of arrivals) {
    const { ids, entity: { id, kind, fields }, set } = arrival;
    const own = Object.fromEntries(Object.keys(fields).map((field) => [field, here(arrival, field)]));
    write({ t: 'create', id: ids.get(id)!, kind, fields: { ...own, ...set } as Record<string, Value> });
  }
  // Asked of an id as the export has it: a new id may be one that the export names and doesn't hold.
  const reachable = (ids: Map<string, string>, id: string) => ids.has(id) || registry.kinds.get(state.entities[id]?.kind)?.shared === true;
  for (const arrival of arrivals) {
    const { path, ids, entity: { kind, fields }, set } = arrival;
    for (const [field, value] of Object.entries(fields)) {
      if (Object.hasOwn(set, field)) continue;
      const { type } = registry.kinds.get(kind)!.fields.get(field)!;
      const reason = invalid(registry, world, state, type, here(arrival, field));
      const outside = reason ? undefined : refsIn(type, value).find((id) => !reachable(ids, id as string));
      if (reason) issue('type', `${path}.fields.${field}`, reason);
      else if (outside !== undefined) issue('unknown', `${path}.fields.${field}`, `"${outside}" is neither in the export nor a shared entity of this match`);
    }
  }
  for (const name of slotNames(doc)) {
    const theirs = ids.get(name);
    if (!theirs) continue;
    const given = new Set<string>();
    filled.get(name)!.links.forEach(({ rel, from: exportedFrom, to: exportedTo, against }, index) => {
      const at = `slots.${name}.links.${index}`;
      const relation = registry.relations.get(rel);
      const [from, to] = [exportedFrom, exportedTo].map((id) => theirs.get(id) ?? id);
      if (!relation) issue('unknown', `${at}.rel`, `unknown relation "${rel}"`);
      else if (!theirs.has(exportedFrom) || state.entities[from]?.kind !== relation.from) issue('unknown', `${at}.from`, `"${exportedFrom}" is not a ${relation.from} of the export`);
      else if (!reachable(theirs, exportedTo) || state.entities[to]?.kind !== relation.to) issue('unknown', `${at}.to`, `"${exportedTo}" is not a ${relation.to} of the export, nor a shared one of this match`);
      else if (against) issue('invalid', at, against);
      // Nothing makes a link that exists, so an export with one twice is not one that core wrote.
      else if (given.has(JSON.stringify([rel, from, to]))) issue('duplicate', at, `the export gives the link "${exportedFrom}" ${rel} "${exportedTo}" twice`);
      else {
        given.add(JSON.stringify([rel, from, to]));
        join(rel, from, to);
      }
    });
  }

  // v2.0.0 made each of a scenario's links as written, and its logs hold what came of that. It had no `build` or `slots`,
  // and no content, so only a document it could have written keeps a repeat.
  const asWritten = doc.build === undefined && doc.slots === undefined && !(doc.entities ?? []).some(({ from }) => from !== undefined);
  /** What reading either end of a link that waits reads. */
  const pending = new Set<string>();
  /**
   * Whether `id` may yet arrive as a `kind`: in an export, which holds no shared entity, or as a shared entry that a
   * character reaches.
   */
  const mayArrive = (id: string, kind: string) =>
    waiting && !state.entities[id] && (!registry.kinds.get(kind)!.shared || content?.entries.get(id)?.kind === kind);
  (doc.links ?? []).forEach((link, index) => {
    const relation = registry.relations.get(link.rel);
    if (!relation) return issue('unknown', `links.${index}.rel`, `unknown relation "${link.rel}"`);
    const ends = [[link.from, relation.from], [link.to, relation.to]] as const;
    if (ends.some(([id, kind]) => mayArrive(id, kind)) && ends.every(([id, kind]) => mayArrive(id, kind) || state.entities[id]?.kind === kind)) {
      pending.add(`r:${link.rel}\u0000from\u0000${link.from}`).add(`r:${link.rel}\u0000to\u0000${link.to}`);
      return;
    }
    if (state.entities[link.from]?.kind !== relation.from) {
      return issue(state.entities[link.from] ? 'type' : 'unknown', `links.${index}.from`, `"${link.from}" is not an existing ${relation.from}`);
    }
    if (state.entities[link.to]?.kind !== relation.to) {
      return issue(state.entities[link.to] ? 'type' : 'unknown', `links.${index}.to`, `"${link.to}" is not an existing ${relation.to}`);
    }
    if (asWritten) write({ t: 'link', rel: link.rel, from: link.from, to: link.to });
    else join(link.rel, link.from, link.to);
  });

  /**
   * Whether what a check read may change when the characters arrive: the entities of a kind, the end of a link that
   * waits, or who links to a shared entity, as a character may.
   */
  const mayChange = (dep: string) => {
    if (dep.startsWith('k:') || pending.has(dep)) return true;
    const [, side, id] = dep.split('\u0000');
    return dep.startsWith('r:') && side === 'to' && registry.kinds.get(state.entities[id]?.kind)?.shared === true;
  };
  if (issues.every(waitsForCharacter)) {
    const session = new Session(registry, state, world);
    for (const [id, { kind }] of Object.entries(state.entities)) {
      for (const check of registry.kinds.get(kind)!.checks) {
        const read = new Set<string>();
        let reason: string;
        try {
          if (session.evalTracked(check.that, { self: session.handle(id, kind) }, read) === true) continue;
          reason = check.message;
        } catch (error) {
          reason = (error as Error).message;
        }
        // With a slot empty, a check that reads what may yet change is left to `load`.
        if (!waiting || ![...read].some(mayChange)) issue('invalid', `entities.${id}`, reason);
      }
    }
  }

  const end = (doc.end ?? []).map((condition, index) => {
    if (condition.at !== undefined && !registry.schedules.has(condition.at)) {
      issue('unknown', `end.${index}.at`, `unknown schedule label "${condition.at}"`);
    }
    const report: Issue[] = [];
    const when = registry.compileExpr(condition.when, new Map(), `scenario.end.${index}.when`, report, ['bool']);
    const outcome = Object.entries(condition.outcome).map(([name, source]) => ({
      name, value: registry.compileExpr(source, new Map(), `scenario.end.${index}.outcome.${name}`, report),
    }));
    issues.push(...report);
    return {
      ...(condition.at === undefined ? {} : { at: condition.at }),
      when,
      outcome,
    };
  });

  if (issues.length > 0) throw new CompileError(issues);
  const ground = world.ground;
  const mapAt = (at: State) => (ground ? ground.mapAt(at.ground) : map);
  const scenario: Scenario = {
    doc, world, map, mapAt, end, setup,
    ...(options.host ? { host: options.host } : {}),
    maxDecisions: doc.limits?.maxDecisions ?? 10000,
  };
  return { scenario, ids };
}
