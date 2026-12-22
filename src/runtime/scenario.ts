// Scenarios: who sits where, what exists at the start, and when the match
// ends. A scenario is checked against its ruleset as strictly as the ruleset
// is checked against the format, and refused with every reason found.

import { versionSatisfies } from '../compile/layers.ts';
import { CompileError, RuleError, type CompileErrorCode, type Compiled, type Registry } from '../compile/program.ts';
import type { ScenarioDoc } from '../format.ts';
import { createGridHost, noSpace } from '../host/grid.ts';
import type { SpaceHost, SpaceMap } from '../lib/functions.ts';
import { dialectOf, publicDialect, type Issue } from '../validate.ts';
import { instantiate, newEntityId } from './instantiate.ts';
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
  /** The writes that build the starting state, in order. */
  setup: Write[];
  end: { at?: string; immediate?: boolean; when: Compiled; outcome: { name: string; value: Compiled }[] }[];
  maxDecisions: number;
  maxCheckpoints?: number | Record<string, number>;
}

export interface ScenarioOptions {
  /** The engine's space host, built from the map core works out. Absent: the reference grid host. */
  host?: (map: SpaceMap) => SpaceHost;
  /** The map documents a scenario may name with `map`, by id. Plain data, as parsed. */
  maps?: Record<string, unknown>;
}

export function loadScenario(registry: Registry, raw: unknown, options: ScenarioOptions = {}): Scenario {
  const dialect = dialectOf(registry);
  const refused = dialect.refuse('scenario', 'scenario', raw);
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

  (doc.entities ?? []).forEach((entity, index) => {
    const id = entity.id ?? newEntityId(registry, state, entity.kind);
    try {
      const fields = placed(entity.kind, entity.fields ?? {}, `entities.${index}`);
      write({ t: 'create', id, kind: entity.kind, fields: instantiate(registry, world, state, entity.kind, id, fields) });
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      const code: CompileErrorCode = error.code === 'missing' ? 'unknown'
        : error.code === 'not-allowed' ? 'duplicate'
        : error.code === 'invalid-value' && !error.message.includes(' needs ') ? 'type'
        : 'invalid';
      issue(code, `entities.${index}`, error.message);
    }
  });

  (doc.links ?? []).forEach((link, index) => {
    const relation = registry.relations.get(link.rel);
    if (!relation) return issue('unknown', `links.${index}.rel`, `unknown relation "${link.rel}"`);
    if (state.entities[link.from]?.kind !== relation.from) {
      return issue(state.entities[link.from] ? 'type' : 'unknown', `links.${index}.from`, `"${link.from}" is not an existing ${relation.from}`);
    }
    if (state.entities[link.to]?.kind !== relation.to) {
      return issue(state.entities[link.to] ? 'type' : 'unknown', `links.${index}.to`, `"${link.to}" is not an existing ${relation.to}`);
    }
    write({ t: 'link', rel: link.rel, from: link.from, to: link.to });
  });

  if (issues.length === 0) {
    const session = new Session(registry, state, world);
    for (const id of Object.keys(state.entities)) {
      try {
        for (const message of session.failedChecks(id)) issue('invalid', `entities.${id}`, message);
      } catch (error) {
        issue('invalid', `entities.${id}`, (error as Error).message);
      }
    }
  }

  const end = (doc.end ?? []).map((condition, index) => {
    if (condition.at !== undefined && !(dialect === publicDialect ? registry.checkpoints : registry.schedules).has(condition.at)) {
      issue('unknown', `end.${index}.at`, `unknown ${dialect === publicDialect ? 'checkpoint' : 'schedule'} label "${condition.at}"`);
    }
    const report: Issue[] = [];
    const when = registry.compileExpr(condition.when, new Map(), `scenario.end.${index}.when`, report, ['bool']);
    const outcome = Object.entries(condition.outcome).map(([name, source]) => ({
      name, value: registry.compileExpr(source, new Map(), `scenario.end.${index}.outcome.${name}`, report),
    }));
    issues.push(...report);
    return {
      ...(condition.at === undefined ? {} : { at: condition.at }),
      ...(condition.immediate === undefined ? {} : { immediate: condition.immediate }),
      when,
      outcome,
    };
  });

  const maxCheckpoints = doc.limits?.maxCheckpoints;
  if (maxCheckpoints !== undefined && typeof maxCheckpoints === 'object') {
    for (const label of Object.keys(maxCheckpoints)) {
      if (!registry.checkpoints.has(label)) {
        issue('unknown', `limits.maxCheckpoints.${label}`, `unknown checkpoint label "${label}"`);
      }
    }
  }

  if (issues.length > 0) throw new CompileError(issues);
  const ground = world.ground;
  const mapAt = (at: State) => (ground ? ground.mapAt(at.ground) : map);
  return {
    doc, world, map, mapAt, end, setup,
    maxDecisions: doc.limits?.maxDecisions ?? 10000,
    ...(maxCheckpoints === undefined ? {} : { maxCheckpoints }),
  };
}
