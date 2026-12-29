// Maps: the playing environment. A ruleset's `space` declares what a map is
// (the grid, what each cell holds, what blocks, what a map must be); a map is
// one such place, with a size, a value for every cell, and named places. It
// is written as a document of its own or inline in a scenario, and either way
// it is checked against the ruleset and worked out into the plain data a host
// is given. A map is never changed: what play writes is laid over it.

import { versionSatisfies } from '../compile/layers.ts';
import { CompileError, type CompileErrorCode, type Registry } from '../compile/program.ts';
import type { MapDoc, MapPlaces } from '../format.ts';
import { cellKey as key, rowOrder, type CellValues, type Point, type SpaceMap } from '../lib/functions.ts';
import { refuse, type Issue } from '../validate.ts';
import { invalid, type World } from './session.ts';
import { emptyState, rowKey, type State } from './state.ts';

/** One cell's given layer values, and where in its document they were written. */
export interface GivenCell {
  x: number;
  y: number;
  /** The level, in a vertical space. */
  z?: number;
  values: Record<string, unknown>;
  path: string;
}

type Report = (code: CompileErrorCode, path: string, message: string) => void;

// Layer values are checked as literals: no state, no host, no seats.
const nowhere: World = { host: undefined as never, space: { width: 0, height: 0, unit: 1 }, seats: [] };

/** Whether the ruleset's space has a third dimension. */
export const isVertical = (registry: Registry): boolean => registry.space.vertical === true && registry.space.grid === 'square';

/** Whether one of the ruleset's two space rules holds for a cell with these values. */
const blocks = (registry: Registry, rule: 'blocksMove' | 'blocksSight', values: CellValues): boolean =>
  registry[rule]?.run({ cell: registry.cellData(values) }) === true;

/** What a map is given, beyond its size: the cells' values and the named places. */
export interface MapContent {
  cells?: GivenCell[];
  places?: MapPlaces;
  /** Where `places` was written, for a refusal. */
  placesPath?: string;
}

/**
 * Checks a map against the ruleset's `space` and works it out as the plain
 * data a host is given: the size against the ruleset's bounds, each cell
 * against its layers and checks, the places, and where the ruleset's two
 * rules say movement and sight are blocked.
 */
export function buildMap(registry: Registry, width: number, height: number, content: MapContent, issue: Report, id?: string, levels?: number): SpaceMap {
  const gridded = registry.space.grid === 'square';
  const defaults = layerDefaults(registry);
  const vertical = levels !== undefined;
  const cells = new Map<string, Point & { values: CellValues }>();
  for (const { x, y, z, values, path } of content.cells ?? []) {
    const shown = z === undefined ? `(${x}, ${y})` : `(${x}, ${y}, ${z})`;
    // A cell has the coordinates of its space, and is never filled in with a level.
    if ((z !== undefined) !== vertical) {
      issue('invalid', `${path}.at`, vertical ? `a cell in a vertical space is [x, y, z], not ${shown}` : `a cell in a flat space is [x, y], not ${shown}`);
      continue;
    }
    if (x < 0 || y < 0 || x >= width || y >= height || (vertical && (z! < 0 || z! >= levels))) {
      issue('invalid', `${path}.at`, `${shown} is off the map`);
      continue;
    }
    const at: Point = vertical ? { x, y, z } : { x, y };
    if (cells.has(key(at))) {
      issue('duplicate', `${path}.at`, `${shown} is given twice`);
      continue;
    }
    cells.set(key(at), { ...at, values: checkCell(registry, defaults, values, path, issue) });
  }

  const places: SpaceMap['places'] = {};
  const at = content.placesPath ?? 'places';
  for (const [name, place] of Object.entries(content.places ?? {})) {
    // On a grid a place is a cell, or a block of cells; on a plane it is a point, or a rectangle.
    const count = vertical ? 3 : 2;
    if (place.at.length !== count || (place.size && place.size.length !== count)) {
      issue('invalid', `${at}.${name}`, vertical ? 'a place in a vertical space is at [x, y, z], and its size is [width, height, levels]' : 'a place in a flat space is at [x, y], and its size is [width, height]');
      continue;
    }
    const [x, y, z = 0] = place.at;
    const [w, h, d = 0] = place.size ?? [0, 0, 0];
    if (gridded && ![x, y, z, w, h, d].every(Number.isInteger)) issue('invalid', `${at}.${name}`, 'a place on a grid is given in whole cells');
    else if (x < 0 || y < 0 || z < 0 || x + w > width || y + h > height || (vertical && z + d > levels) || (gridded && !place.size && (x >= width || y >= height || (vertical && z >= levels)))) {
      issue('invalid', `${at}.${name}`, 'is off the map');
    } else {
      const corner = vertical ? { x, y, z } : { x, y };
      places[name] = place.size ? { ...corner, width: w, height: h, ...(vertical ? { levels: d } : {}) } : corner;
    }
  }
  for (const name of registry.space.places ?? []) {
    if (!(name in (content.places ?? {}))) issue('invalid', at, `the ruleset needs every map to have a place called "${name}"`);
  }

  const where = (rule: 'blocksMove' | 'blocksSight'): Point[] => {
    if (!registry[rule]) return [];
    const found: Point[] = [];
    try {
      const everywhere = blocks(registry, rule, defaults);
      for (let z = 0; z < (levels ?? 1); z++) {
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const point: Point = vertical ? { x, y, z } : { x, y };
            const cell = cells.get(key(point));
            if (cell ? blocks(registry, rule, cell.values) : everywhere) found.push(point);
          }
        }
      }
    } catch (error) {
      issue('invalid', 'space', `${registry[rule]!.path}: ${(error as Error).message.split('\n')[0]}`);
    }
    return found;
  };
  return {
    ...(id === undefined ? {} : { id }),
    grid: registry.space.grid, adjacency: registry.space.adjacency ?? 8, corners: registry.space.corners ?? 'open', unit: registry.space.unit ?? 1,
    width, height, ...(vertical ? { levels } : {}), defaults, cells: vertical ? [...cells.values()].sort(rowOrder) : [...cells.values()], blocksMove: where('blocksMove'), blocksSight: where('blocksSight'), places,
  };
}

/**
 * Live ground for one map: O(1) cell lookups and blocking checks over
 * `state.ground`, recomputing `blocksMove` and `blocksSight` only for cells
 * whose overlay entry changed, plus lazy memoized `mapAt(overlay)`.
 */
export interface Ground {
  readonly corners: 'open' | 'closed';
  cellAt(overlay: State['ground'] | undefined, cell: Point): CellValues;
  blocksMove(overlay: State['ground'] | undefined, cell: Point): boolean;
  blocksSight(overlay: State['ground'] | undefined, cell: Point): boolean;
  mapAt(overlay: State['ground'] | undefined): SpaceMap;
}

export function createGround(registry: Registry, map: SpaceMap): Ground {
  const baseCells = new Map(map.cells.map((cell) => [key(cell), cell.values]));
  const baseMove = new Set(map.blocksMove.map(key));
  const baseSight = new Set(map.blocksSight.map(key));
  const cellCache = new WeakMap<object, { values: CellValues; blocksMove: boolean; blocksSight: boolean }>();
  const mapCache = new WeakMap<object, SpaceMap>();

  const writtenAt = (overlay: State['ground'] | undefined, cell: Point) => overlay?.[rowKey(cell)]?.[cell.x];
  const entry = (name: string, written: Record<string, unknown>) => {
    let cached = cellCache.get(written);
    if (!cached) {
      const values = { ...(baseCells.get(name) ?? map.defaults), ...written } as CellValues;
      cached = {
        values,
        blocksMove: blocks(registry, 'blocksMove', values),
        blocksSight: blocks(registry, 'blocksSight', values),
      };
      cellCache.set(written, cached);
    }
    return cached;
  };

  return {
    corners: map.corners,
    cellAt(overlay, cell) {
      const name = key(cell);
      const written = writtenAt(overlay, cell);
      return written ? entry(name, written).values : (baseCells.get(name) ?? map.defaults);
    },
    blocksMove(overlay, cell) {
      const name = key(cell);
      const written = writtenAt(overlay, cell);
      return written ? entry(name, written).blocksMove : baseMove.has(name);
    },
    blocksSight(overlay, cell) {
      const name = key(cell);
      const written = writtenAt(overlay, cell);
      return written ? entry(name, written).blocksSight : baseSight.has(name);
    },
    mapAt(overlay) {
      if (!overlay || Object.keys(overlay).length === 0) return map;
      let built = mapCache.get(overlay);
      if (!built) {
        const cells = new Map(map.cells.map((cell) => [key(cell), cell]));
        const moves = new Map(map.blocksMove.map((cell) => [key(cell), cell]));
        const sights = new Map(map.blocksSight.map((cell) => [key(cell), cell]));
        for (const [row, columns] of Object.entries(overlay)) {
          const [y, z] = row.split(',').map(Number);
          for (const [column, written] of Object.entries(columns)) {
            const x = Number(column);
            const point: Point = z === undefined ? { x, y } : { x, y, z };
            const name = key(point);
            const resolved = entry(name, written);
            cells.set(name, { ...point, values: resolved.values });
            if (resolved.blocksMove) moves.set(name, point);
            else moves.delete(name);
            if (resolved.blocksSight) sights.set(name, point);
            else sights.delete(name);
          }
        }
        built = {
          ...map,
          cells: map.levels === undefined ? [...cells.values()] : [...cells.values()].sort(rowOrder),
          blocksMove: [...moves.values()].sort(rowOrder),
          blocksSight: [...sights.values()].sort(rowOrder),
        };
        mapCache.set(overlay, built);
      }
      return built;
    },
  };
}

/** A `cells` list as given cells. Each entry is `{ at: [x, y], <layer>: <value>, ... }`, with `[x, y, z]` in a vertical space. */
export const listedCells = (cells: ({ at: number[] } & Record<string, unknown>)[] | undefined, path: string): GivenCell[] =>
  (cells ?? []).map((cell, index) => {
    const { at: [x, y, z], ...values } = cell;
    return { x, y, ...(z === undefined ? {} : { z }), values, path: `${path}.${index}` };
  });

/**
 * Whether a map of this size is one the ruleset can be played on; reports why not.
 * `levels` is given for a vertical map.
 */
export function fitsRuleset(registry: Registry, width: number, height: number, issue: Report, path: string, levels?: number): boolean {
  const { size } = registry.space;
  const count = levels === undefined ? 2 : 3;
  const sides = levels === undefined ? [width, height] : [width, height, levels];
  const [least, most] = [size?.min ?? Array(count).fill(1), size?.max ?? Array(count).fill(Infinity)];
  const fixed = levels === undefined ? [registry.space.width, registry.space.height] : [registry.space.width, registry.space.height, registry.space.levels];
  const shown = (bound: number[]) => bound.join(' by ');
  if (!registry.hasSpace) issue('invalid', path, 'the ruleset declares no space');
  else if (fixed.some((side, i) => side !== undefined && side !== sides[i])) issue('invalid', path, 'the ruleset fixes the grid size');
  else if (sides.some((side, i) => side < least[i])) issue('invalid', path, `a map of this ruleset is at least ${shown(least)}; this one is ${shown(sides)}`);
  else if (sides.some((side, i) => side > most[i])) issue('invalid', path, `a map of this ruleset is at most ${shown(most)}; this one is ${shown(sides)}`);
  else return true;
  return false;
}

const layerDefaults = (registry: Registry): CellValues =>
  Object.fromEntries([...registry.cellLayers.values()].map((layer) => [layer.name, layer.default])) as CellValues;

/** What a cell holds, given these values over its layers' defaults; reports each the ruleset refuses. */
function checkCell(registry: Registry, defaults: CellValues, values: Record<string, unknown>, path: string, issue: Report): CellValues {
  let sound = true;
  for (const [name, value] of Object.entries(values)) {
    const layer = registry.cellLayers.get(name);
    const reason = layer ? invalid(registry, nowhere, emptyState(), layer.type, value) : 'the ruleset declares no such cell layer';
    if (reason) issue(layer ? 'type' : 'unknown', `${path}.${name}`, reason);
    sound &&= !reason;
  }
  const whole = { ...defaults, ...values } as CellValues;
  // A check reads typed values, so a cell that is already refused is not checked.
  if (sound) {
    try {
      for (const message of registry.cellFails(whole)) issue('invalid', path, message);
    } catch (error) {
      issue('invalid', path, (error as Error).message.split('\n')[0]);
    }
  }
  return whole;
}

/**
 * A legend entry's values, without its `levels` where that says how many levels its symbol fills; or `undefined` where
 * `levels` says it wrongly, which is reported.
 */
function legendEntry(
  entry: Record<string, unknown>, vertical: boolean, path: string, issue: Report,
): { levels: number; values: Record<string, unknown> } | undefined {
  if (!vertical || !Object.hasOwn(entry, 'levels')) return { levels: 1, values: entry };
  const { levels, ...values } = entry;
  const whole = Number.isInteger(levels) && (levels as number) >= 1;
  if (whole && Object.keys(values).length > 0) return { levels: levels as number, values };
  issue('invalid', `${path}.levels`, whole ? 'names no layer, so there is nothing for its levels to hold' : `${JSON.stringify(levels)} is not a whole number of 1 or more`);
  return undefined;
}

/**
 * The cells a picture's symbols fill, from the lowest level up. In a vertical space an entry's `levels` says how many
 * levels its symbol fills, so a cell holds what the highest symbol that reaches it says.
 */
function fillColumns(
  drawn: readonly (Point & { symbol: string; entry: Record<string, unknown>; row: string })[], top: number | undefined, issue: Report,
): GivenCell[] {
  const cells = new Map<string, GivenCell>();
  const refused = new Set<string>();
  for (const { x, y, z, symbol, entry, row } of drawn) {
    const path = `legend.${symbol}`;
    if (refused.has(symbol)) continue;
    const said = legendEntry(entry, z !== undefined, path, issue);
    if (!said) {
      refused.add(symbol);
    } else if (said.values === entry) {
      cells.set(key({ x, y, z }), { x, y, ...(z === undefined ? {} : { z }), values: entry, path });
    } else if (z! + said.levels > top!) {
      issue('invalid', row, `"${symbol}" at column ${x} fills ${said.levels} levels from level ${z}, above the top of the map, which has ${top}`);
    } else {
      for (let at = z!; at < z! + said.levels; at++) cells.set(key({ x, y, z: at }), { x, y, z: at, values: said.values, path });
    }
  }
  return [...cells.values()];
}

/**
 * Loads a map document against a compiled ruleset: the map as the plain data
 * a host is given, or a `CompileError` with every reason it was refused.
 */
export function loadMap(registry: Registry, raw: unknown): SpaceMap {
  const refused = refuse('map', 'map', raw);
  if (refused.length > 0) throw new CompileError(refused);
  const doc = raw as MapDoc;
  const issues: Issue[] = [];
  const issue: Report = (code, path, message) => issues.push({ code, path: `map.${path}`, message });
  if (doc.ruleset.id !== registry.id || !versionSatisfies(registry.version, doc.ruleset.version)) {
    issue('version', 'ruleset', `written for ${doc.ruleset.id}@${doc.ruleset.version}, but the ruleset is ${registry.id}@${registry.version}`);
  }

  // The picture: one string per row, top row first, one symbol per cell. A vertical map's is a list of levels, lowest first, each such a picture.
  const vertical = isVertical(registry);
  const drawn: (Point & { symbol: string; entry: Record<string, unknown>; row: string })[] = [];
  if (registry.hasSpace && registry.space.grid === 'none') {
    for (const part of ['rows', 'legend', 'cells'] as const) {
      if (doc[part]) issue('invalid', part, 'the ruleset has no grid, so its maps have no cells: give a width, a height, and places');
    }
  }
  if (doc.levels !== undefined && !vertical) issue('invalid', 'levels', 'the ruleset is flat, so its maps have no levels');
  if (doc.rows && !doc.legend) issue('invalid', 'legend', 'rows need a legend that says what each symbol holds');
  if (doc.legend && !doc.rows) issue('invalid', 'rows', 'a legend is for rows, and there are none');
  let levelRows: string[][] = [];
  if (doc.rows) {
    const shaped = doc.rows.every((row) => (vertical ? Array.isArray(row) : typeof row === 'string'));
    if (!shaped) issue('invalid', 'rows', vertical ? 'the rows of a vertical map are a list of levels, each a list of rows' : 'the rows of a flat map are a list of strings');
    else levelRows = vertical ? (doc.rows as string[][]) : [doc.rows as string[]];
  }
  const first = levelRows[0] ?? [];
  levelRows.forEach((rows, z) => {
    const at = (y?: number) => (vertical ? (y === undefined ? `rows.${z}` : `rows.${z}.${y}`) : `rows.${y}`);
    if (rows.length !== first.length) issue('invalid', at(), `is ${rows.length} rows, but the first level is ${first.length}`);
    rows.forEach((row, y) => {
      const symbols = [...row];
      if (symbols.length !== [...first[0] ?? ''].length) issue('invalid', at(y), `is ${symbols.length} cells wide, but the first row is ${[...first[0] ?? ''].length}`);
      symbols.forEach((symbol, x) => {
        const entry = doc.legend?.[symbol];
        if (!entry) {
          if (doc.legend) issue('unknown', at(y), `"${symbol}" at column ${x} is not in the legend`);
        } else if (Object.keys(entry).length > 0) drawn.push({ x, y, ...(vertical ? { z } : {}), symbol, entry, row: at(y) });
      });
    });
  });

  const pictured = doc.rows !== undefined && issues.length === 0;
  // An entry that no picture draws is held to what a drawn one is.
  if (registry.hasSpace && registry.space.grid !== 'none') {
    const used = new Set(levelRows.flat().flatMap((row) => [...row]));
    for (const [symbol, entry] of Object.entries(doc.legend ?? {})) {
      if (used.has(symbol)) continue;
      const said = legendEntry(entry, vertical, `legend.${symbol}`, issue);
      if (said && Object.keys(entry).length > 0) checkCell(registry, layerDefaults(registry), said.values, `legend.${symbol}`, issue);
    }
  }
  const width = doc.width ?? (pictured ? [...first[0]].length : undefined);
  const height = doc.height ?? (pictured ? first.length : undefined);
  const levels = vertical ? (doc.levels ?? (pictured ? levelRows.length : undefined)) : undefined;
  const given = pictured && !(vertical && levels! < levelRows.length) ? fillColumns(drawn, levels, issue) : [];
  if (width === undefined || height === undefined || (vertical && levels === undefined)) {
    if (issues.length === 0) issue('invalid', 'rows', vertical ? 'a map gives rows, or a width, a height, and levels' : 'a map gives rows, or a width and a height');
  } else if (pictured && (width !== [...first[0]].length || height !== first.length || (vertical && levels! < levelRows.length))) {
    issue('invalid', 'rows', `the rows are ${[...first[0]].length} by ${first.length}${vertical ? ` by ${levelRows.length}` : ''}, but width and height${vertical ? ', and levels,' : ''} say ${width} by ${height}${vertical ? ` by ${levels}` : ''}`);
  } else if (fitsRuleset(registry, width, height, issue, 'ruleset', levels) && issues.length === 0) {
    // A symbol used many times is one mistake, not many: report each legend entry once.
    const seen = new Set<string>();
    const once: Report = (code, path, message) => {
      if (!seen.has(`${path}: ${message}`)) issue(code, path.replace(/^(legend\.[^.]+)\.at$/, '$1'), message);
      seen.add(`${path}: ${message}`);
    };
    // A listed cell overrides the picture, so the picture's value for that cell is dropped first.
    const listed = listedCells(doc.cells, 'cells');
    const over = new Set(listed.map(key));
    const cells = [...given.filter((cell) => !over.has(key(cell))), ...listed];
    const map = buildMap(registry, width, height, { cells, places: doc.places }, once, doc.map.id, levels);
    if (issues.length === 0) return map;
  }
  throw new CompileError(issues);
}
