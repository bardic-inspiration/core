// Level one of the kit: the standard function library every expression can
// call. Pure math and list helpers, cell arithmetic, and the named host
// functions through which expressions reach spatial facts.
//
// CEL integers are BigInt, and `/` truncates toward zero. Rulesets that round
// down, as 5e does, say so with `floorDiv` (archive/DECISIONS.md D7).

import type { Environment } from '@marcbachmann/cel-js';

/** A grid cell as expressions see it. State stores the same thing as `{ x, y }` numbers, with `z` in a vertical space. */
export class Cell {
  readonly x: bigint;
  readonly y: bigint;
  /** The level. Present in a vertical space, absent in a flat one. */
  readonly z?: bigint;
  constructor(x: bigint, y: bigint, z?: bigint) {
    this.x = x;
    this.y = y;
    if (z !== undefined) this.z = z;
  }
}

/** A cell in plain data: `{ x, y }` on a flat map, `{ x, y, z }` on a vertical one. */
export type Point = { x: number; y: number; z?: number };

/** A cell's name as a key: `x,y` on a flat map, `x,y,z` on a vertical one. */
export const cellKey = (cell: Point): string => (cell.z === undefined ? `${cell.x},${cell.y}` : `${cell.x},${cell.y},${cell.z}`);

/** How long a list of cells is before it is worth an index. */
const INDEXED = 8;
/** The keys of the cells in each list asked about more than once, or null for one asked about once. */
const cellIndexes = new WeakMap<readonly Cell[], Set<string> | null>();
const nameOf = (cell: Cell): string => `${cell.x},${cell.y},${cell.z}`;

/**
 * Whether `cells` holds `cell`. A rule asks this of one long list for cell after cell, as of an area's, so a list asked
 * about again is indexed. No list an expression is given or makes ever changes.
 */
export function holdsCell(cells: readonly Cell[], cell: Cell): boolean {
  if (cells.length > INDEXED) {
    let index = cellIndexes.get(cells);
    if (index === null) cellIndexes.set(cells, index = new Set(cells.map(nameOf)));
    if (index) return index.has(nameOf(cell));
    cellIndexes.set(cells, null);
  }
  return cells.some((other) => other.x === cell.x && other.y === cell.y && other.z === cell.z);
}

/** Cells in row order: ascending `z`, then `y`, then `x`. */
export const rowOrder = (a: Point, b: Point): number => (a.z ?? 0) - (b.z ?? 0) || a.y - b.y || a.x - b.x;

/** One cell's layer values: plain numbers, booleans, and strings, one per declared layer. */
export type CellValues = Record<string, number | boolean | string>;

/**
 * The map a host answers about. Core works it out from the ruleset's `space`
 * and the scenario's, and hands it to the host as plain data: the host never
 * evaluates a rule.
 */
export interface SpaceMap {
  /** The map document's id; absent when the map was written inline in a scenario. */
  id?: string;
  /** `none`: a plane with no grid. It has a size and places, and no cells; the host is asked nothing about it. */
  grid: 'square' | 'none';
  /** Whether diagonal neighbours are adjacent (8) or not (4). */
  adjacency: 4 | 8;
  /** `closed`: a diagonal step past the corner of a cell that blocks movement is not a step to a neighbour. */
  corners: 'open' | 'closed';
  /** Game units per cell. Distances and ranges are in these units. */
  unit: number;
  width: number;
  height: number;
  /** The map's size in levels. Present on a vertical map, and absent on a flat one. */
  levels?: number;
  /** The layer values of every cell not listed in `cells`. */
  defaults: CellValues;
  /** The cells the scenario gives values to, each with every layer filled in. */
  cells: (Point & { values: CellValues })[];
  /** The cells the ruleset's `space.blocksMove` holds for. */
  blocksMove: Point[];
  /** The cells the ruleset's `space.blocksSight` holds for. */
  blocksSight: Point[];
  /** Named places: a point, or with a width and height an area from that corner. In cells on a grid, in game units without one. */
  places: Record<string, Place>;
}

export type Place = { x: number; y: number; z?: number; width?: number; height?: number; levels?: number };

/**
 * What the engine must answer about grid geometry. Core specifies these; the
 * engine (or `host/grid.ts`, for headless play) implements them. The contract,
 * with units, ordering, and edge cases, is `docs/host.md`. Every function is
 * pure, row-ordered, and total: the same map and arguments always give the
 * same answer, in the same order, and never throw for off-map coordinates.
 */
export interface SpaceHost {
  /** Pure grid distance in game units between any two cells (ignores blocking). */
  distance(a: Point, b: Point): number;
  /** Cells on the map geometrically adjacent to `cell` (ignoring blocking), in row order. */
  adjacent(cell: Point): Point[];
  /** Cells on the map with `distance(cell, other) <= range` (ignoring blocking), in row order. */
  cellsInRange(cell: Point, range: number): Point[];
  /**
   * Whether `a` has line of sight to `b`, consulting `isBlocked(cell)` for
   * sight-blocking cells. Endpoints never break the line.
   */
  lineOfSight(a: Point, b: Point, isBlocked: (cell: Point) => boolean): boolean;
}

/** One question an expression put to the host, and its answer. */
export interface HostCall {
  fn: keyof SpaceHost;
  args: (Point | number)[];
  result: boolean | number | Point[];
}

/** A host that answers as `host` does and notes every call in `into`. */
export function tracedHost(host: SpaceHost, into: HostCall[]): SpaceHost {
  return {
    distance: (a, b) => {
      const result = host.distance(a, b);
      into.push({ fn: 'distance', args: [a, b], result });
      return result;
    },
    adjacent: (cell) => {
      const result = host.adjacent(cell);
      into.push({ fn: 'adjacent', args: [cell], result });
      return result;
    },
    cellsInRange: (cell, range) => {
      const result = host.cellsInRange(cell, range);
      into.push({ fn: 'cellsInRange', args: [cell, range], result });
      return result;
    },
    lineOfSight: (a, b, isBlocked) => {
      const result = host.lineOfSight(a, b, isBlocked);
      into.push({ fn: 'lineOfSight', args: [a, b], result });
      return result;
    },
  };
}

/** What spatial expression functions need from the live evaluation: geometry host + live ground. */
export interface SpaceContext {
  host: SpaceHost;
  width: number;
  height: number;
  /** Present in a vertical space. */
  levels?: number;
  corners: 'open' | 'closed';
  blocksMove(cell: Point): boolean;
  blocksSight(cell: Point): boolean;
}

export const plain = (cell: Cell): Point =>
  (cell.z === undefined ? { x: Number(cell.x), y: Number(cell.y) } : { x: Number(cell.x), y: Number(cell.y), z: Number(cell.z) });
const lift = (cell: Point) => new Cell(BigInt(cell.x), BigInt(cell.y), cell.z === undefined ? undefined : BigInt(cell.z));
const abs = (n: bigint) => (n < 0n ? -n : n);

/**
 * Whether a step that changes more than one coordinate passes a blocked
 * corner: a cell reached by making only some of its changes blocks movement.
 */
function cornered(ctx: SpaceContext, from: Point, to: Point): boolean {
  const axes = (['x', 'y', 'z'] as const).filter((axis) => from[axis] !== undefined && to[axis] !== from[axis]);
  if (axes.length < 2) return false;
  for (let mask = 1; mask < (1 << axes.length) - 1; mask++) {
    const partial: Point = { ...from };
    axes.forEach((axis, i) => { if (mask & (1 << i)) partial[axis] = to[axis]!; });
    if (ctx.blocksMove(partial)) return true;
  }
  return false;
}

/** The cells a step from `at` may end in: adjacent, not blocked, and not past a closed corner. */
export function neighborsOf(ctx: SpaceContext, at: Point): Point[] {
  const closed = ctx.corners === 'closed';
  return ctx.host.adjacent(at).filter((other) => !ctx.blocksMove(other) && !(closed && cornered(ctx, at, other)));
}

export function floorDiv(a: bigint, b: bigint): bigint {
  const quotient = a / b;
  return a % b !== 0n && (a < 0n) !== (b < 0n) ? quotient - 1n : quotient;
}

function extreme<T extends bigint | number>(list: T[], pick: (a: T, b: T) => boolean, name: string): T {
  if (list.length === 0) throw new Error(`${name}() of an empty list`);
  return list.reduce((best, item) => (pick(item, best) ? item : best));
}

/** Stable sort of `items` by the parallel list of integer keys, ascending. */
function sortBy<T>(items: T[], keys: bigint[]): T[] {
  if (items.length !== keys.length) throw new Error('sortBy() needs one key per item');
  return items
    .map((item, index) => ({ item, key: keys[index], index }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.index - b.index))
    .map((entry) => entry.item);
}

/** Said of every function and operator core registers. Unsaid, the library checks each operand of each call for a promise. */
export const SYNC = { async: false };

/** Registers `==` for two values of one type. */
export function registerEquality<T>(env: Environment, type: string, same: (a: T, b: T) => boolean): void {
  // The library takes the same options here as for a function, and its types leave them out.
  (env.registerOperator as (signature: string, handler: unknown, options: typeof SYNC) => unknown).call(env, `${type} == ${type}`, same, SYNC);
}

/**
 * Registers the library. `space` returns the geometry host and live ground of
 * the evaluation in progress. `cellAt` is registered by the compiler, which
 * generates its return type from the ruleset's cell layers.
 */
export function registerFunctions(env: Environment, space: () => SpaceContext, vertical = false): void {
  const fn = (signature: string, handler: (...args: any[]) => unknown) => env.registerFunction(signature, handler as never, SYNC);
  env.registerType('Cell', { ctor: Cell, fields: vertical ? { x: 'int', y: 'int', z: 'int' } : { x: 'int', y: 'int' } } as never);

  // Integer and decimal math.
  fn('floorDiv(int, int): int', floorDiv);
  fn('ceilDiv(int, int): int', (a: bigint, b: bigint) => -floorDiv(-a, b));
  fn('abs(int): int', abs);
  fn('abs(double): double', Math.abs);
  fn('sign(int): int', (a: bigint) => (a > 0n ? 1n : a < 0n ? -1n : 0n));
  fn('min(int, int): int', (a: bigint, b: bigint) => (a < b ? a : b));
  fn('max(int, int): int', (a: bigint, b: bigint) => (a > b ? a : b));
  fn('min(double, double): double', Math.min);
  fn('max(double, double): double', Math.max);
  fn('clamp(int, int, int): int', (n: bigint, low: bigint, high: bigint) => (n < low ? low : n > high ? high : n));
  fn('floor(double): int', (a: number) => BigInt(Math.floor(a)));
  fn('ceil(double): int', (a: number) => BigInt(Math.ceil(a)));
  fn('round(double): int', (a: number) => BigInt(Math.floor(a + 0.5)));

  // Lists.
  fn('list<int>.sum(): int', (list: bigint[]) => list.reduce((a, b) => a + b, 0n));
  fn('list<double>.sum(): double', (list: number[]) => list.reduce((a, b) => a + b, 0));
  fn('list<int>.min(): int', (list: bigint[]) => extreme(list, (a, b) => a < b, 'min'));
  fn('list<int>.max(): int', (list: bigint[]) => extreme(list, (a, b) => a > b, 'max'));
  fn('list<double>.min(): double', (list: number[]) => extreme(list, (a, b) => a < b, 'min'));
  fn('list<double>.max(): double', (list: number[]) => extreme(list, (a, b) => a > b, 'max'));
  fn('list<A>.first(): A', (list: unknown[]) => {
    if (list.length === 0) throw new Error('first() of an empty list');
    return list[0];
  });
  fn('sortBy(list<A>, list<int>): list<A>', sortBy);
  fn('list<int>.distinct(): list<int>', (list: bigint[]) => [...new Set(list)]);
  fn('list<string>.distinct(): list<string>', (list: string[]) => [...new Set(list)]);
  fn('range(int): list<int>', (n: bigint) => Array.from({ length: Number(n) }, (_, i) => BigInt(i)));

  // Cell arithmetic: core's own, no host needed.
  registerEquality<Cell>(env, 'Cell', (a, b) => a.x === b.x && a.y === b.y && a.z === b.z);
  fn('Cell.offset(int, int): Cell', (c: Cell, dx: bigint, dy: bigint) => new Cell(c.x + dx, c.y + dy, c.z));
  if (vertical) {
    fn('cell(int, int, int): Cell', (x: bigint, y: bigint, z: bigint) => new Cell(x, y, z));
    fn('Cell.offset(int, int, int): Cell', (c: Cell, dx: bigint, dy: bigint, dz: bigint) => new Cell(c.x + dx, c.y + dy, c.z! + dz));
    fn('Cell.mid(Cell): Cell', (a: Cell, b: Cell) => new Cell((a.x + b.x) / 2n, (a.y + b.y) / 2n, (a.z! + b.z!) / 2n));
  } else {
    fn('cell(int, int): Cell', (x: bigint, y: bigint) => new Cell(x, y));
    fn('Cell.mid(Cell): Cell', (a: Cell, b: Cell) => new Cell((a.x + b.x) / 2n, (a.y + b.y) / 2n));
  }

  // Spatial functions: geometry from the host, blocking and corners from core's live ground.
  fn('inBounds(Cell): bool', (c: Cell) => {
    const ctx = space();
    const at = plain(c);
    return at.x >= 0 && at.y >= 0 && at.x < ctx.width && at.y < ctx.height
      && (ctx.levels === undefined || (at.z! >= 0 && at.z! < ctx.levels)) && !ctx.blocksMove(at);
  });
  fn('distance(Cell, Cell): int', (a: Cell, b: Cell) => BigInt(space().host.distance(plain(a), plain(b))));
  fn('neighbors(Cell): list<Cell>', (c: Cell) => neighborsOf(space(), plain(c)).map(lift));
  fn('cellsWithin(Cell, int): list<Cell>', (c: Cell, range: bigint) => {
    const ctx = space();
    return ctx.host.cellsInRange(plain(c), Number(range))
      .filter((other) => !ctx.blocksMove(other))
      .map(lift);
  });
  fn('lineOfSight(Cell, Cell): bool', (a: Cell, b: Cell) => {
    const ctx = space();
    return ctx.host.lineOfSight(plain(a), plain(b), ctx.blocksSight);
  });
}
