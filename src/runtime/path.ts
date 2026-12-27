// Path distance: bounded Dijkstra over the routes a ruleset prices under
// `space.paths`. Core holds no rule about steps, terrain, or diagonals; every
// one of them is an expression of the path. A search is kept with the state it
// read and goes on from where it stopped, so one rule, start, and arguments is
// searched once per state. That search spreads evenly, which serves every
// target near the start. A target it has not reached by the time it has grown
// large gets a search of its own that heads for it.

import { RuleError, type Compiled, type PathSpec, type Registry } from '../compile/program.ts';
import { Cell, cellKey, neighborsOf, plain, type Point, type SpaceContext } from '../lib/functions.ts';
import { dehydrate, type Session, type World } from './session.ts';
import type { State, Value } from './state.ts';

/** The most nodes one path query expands. A node is a cell, or a cell with a value of `route`. */
export const MAX_PATH_NODES = 32_768;
/** How many nodes the search that every target shares expands before one it has not reached is headed for. */
const SHARED_NODES = 1024;
/** The most values of `route` one search reaches at one cell. */
const MAX_ROUTE_VALUES = 8;

type Route = bigint | string | undefined;

interface Node {
  at: Point;
  /** The cell's place in the space's order: row order, levels included. */
  index: number;
  route: Route;
  /** The place of `route` among its values: the int itself, or the enum's position. */
  rank: number;
  cost: number;
  /** The least that a route through this node to what is searched for costs: `cost` itself where no one cell is. */
  reach: number;
  /** The node before this one on the cheapest route found. */
  from?: Node;
  settled: boolean;
}

/** Ascending cost, then the space's order, then the order of the route values. */
const before = (a: Node, b: Node): number => a.cost - b.cost || a.index - b.index || a.rank - b.rank;

interface Queued {
  node: Node;
  /** The node's cost and reach when it was queued; a later, cheaper one leaves this entry stale. */
  cost: number;
  reach: number;
}

// Of nodes that reach as far, the cheaper is first, so that every way into a node is known before the node is settled.
const queuedBefore = (a: Queued, b: Queued): boolean =>
  (a.reach - b.reach || a.cost - b.cost || a.node.index - b.node.index || a.node.rank - b.node.rank) < 0;

function push(heap: Queued[], item: Queued): void {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (!queuedBefore(heap[i], heap[up])) break;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function pop(heap: Queued[]): void {
  const last = heap.pop()!;
  if (heap.length === 0) return;
  heap[0] = last;
  for (let i = 0; ;) {
    let least = i;
    for (const child of [2 * i + 1, 2 * i + 2]) if (child < heap.length && queuedBefore(heap[child], heap[least])) least = child;
    if (least === i) return;
    [heap[i], heap[least]] = [heap[least], heap[i]];
    i = least;
  }
}

/** What one evaluation brings to a search: its session, the live ground, and the path's arguments. */
interface Query {
  registry: Registry;
  path: PathSpec;
  session: Session;
  ground: SpaceContext;
  params: Record<string, unknown>;
}

const onMap = (ground: SpaceContext, at: Point): boolean =>
  at.x >= 0 && at.y >= 0 && at.x < ground.width && at.y < ground.height
  && (ground.levels === undefined ? at.z === undefined : at.z !== undefined && at.z >= 0 && at.z < ground.levels);

const indexOf = (ground: SpaceContext, at: Point): number => ((at.z ?? 0) * ground.height + at.y) * ground.width + at.x;

/** How many cells apart two are, as `distance` counts them: a step to a neighbor covers one. */
const apart = (registry: Registry, a: Point, b: Point): number => {
  const [x, y, z] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs((a.z ?? 0) - (b.z ?? 0))];
  return registry.space.adjacency === 4 ? x + y + z : Math.max(x, y, z);
};

/** The least a route costs for each cell between its ends: what the path says, or 1 when it steps to neighbors, since a step costs more than 0. */
const leastOf = (path: PathSpec): number => path.least ?? (path.step ? 0 : 1);

const lift = (at: Point) => new Cell(BigInt(at.x), BigInt(at.y), at.z === undefined ? undefined : BigInt(at.z));

class Search {
  private readonly nodes = new Map<string, Node>();
  private readonly routes = new Map<number, number>();
  private readonly heap: Queued[] = [];
  /** Settled nodes, cheapest first. The first `expanded` of them have had their steps taken. */
  private readonly settled: Node[] = [];
  private expanded = 0;
  /** The first settled node of each cell: its cheapest. */
  readonly cheapest = new Map<number, Node>();
  /** Every state read the search made. */
  readonly deps = new Set<string>();
  busy = false;
  /** The least that a route from a cell to the one searched for costs. Absent when the search spreads evenly. */
  private readonly ahead?: (at: Point) => number;

  constructor(start: Point, index: number, route: Route, rank: number, ahead?: (at: Point) => number) {
    this.ahead = ahead;
    const reach = ahead?.(start) ?? 0;
    const node: Node = { at: start, index, route, rank, cost: 0, reach, settled: false };
    this.nodes.set(`${index}:${rank}`, node);
    this.routes.set(index, 1);
    push(this.heap, { node, cost: 0, reach });
  }

  /**
   * Settles nodes in order until `done`, or until none is left that reaches no
   * farther than `limit`. A node is expanded only when the next one cannot be
   * settled without it. False when it stopped because it would expand more
   * than `most`.
   */
  run(query: Query, limit: number, most: number, done: () => boolean): boolean {
    while (!done()) {
      while (this.heap.length > 0 && (this.heap[0].node.settled || this.heap[0].cost !== this.heap[0].node.cost)) pop(this.heap);
      const next = this.heap[0];
      const waiting = this.settled[this.expanded];
      if (next && (!waiting || (this.ahead ? next.reach < waiting.reach || (next.reach === waiting.reach && next.cost <= waiting.cost) : next.cost <= waiting.cost))) {
        if (next.reach > limit) return true;
        pop(this.heap);
        next.node.settled = true;
        this.settled.push(next.node);
        if (!this.cheapest.has(next.node.index)) this.cheapest.set(next.node.index, next.node);
      } else if (waiting && waiting.cost < limit) {
        if (this.expanded >= most) {
          if (most < MAX_PATH_NODES) return false;
          throw new RuleError('limit', `space.paths.${query.path.name}: a search expands at most ${MAX_PATH_NODES} nodes`);
        }
        this.expand(query, waiting);
        this.expanded += 1;
      } else return true;
    }
    return true;
  }

  private expand(query: Query, node: Node): void {
    const { registry, path, session, ground, params } = query;
    const from = lift(node.at);
    const steps = path.step
      ? (session.eval(path.step, { ...params, from }) as Cell[]).map(plain)
        .filter((to) => onMap(ground, to) && !ground.blocksMove(to))
      : neighborsOf(ground, node.at);
    for (const to of steps) {
      const index = indexOf(ground, to);
      // With no route state, a cell settled no dearer than this one cannot be bettered from here.
      if (!path.state) {
        const known = this.nodes.get(`${index}:0`);
        if (known?.settled && known.cost <= node.cost) continue;
      }
      const vars: Record<string, unknown> = { ...params, from, to: lift(to), ...(path.state ? { route: node.route } : {}) };
      const run = (compiled: Compiled) => session.eval(compiled, vars);
      if (path.passable && run(path.passable) !== true) continue;
      const step = run(path.cost) as bigint;
      if (step <= 0n) throw new RuleError('invalid-value', `${path.cost.path}: a step costs more than 0, not ${step}, from ${cellKey(node.at)} to ${cellKey(to)}`);
      const cost = node.cost + Number(step);
      if (path.least !== undefined && Number(step) < path.least * apart(registry, node.at, to)) {
        throw new RuleError('invalid-value', `${path.cost.path}: a step costs at least ${path.least} for each cell it covers, not ${step}, from ${cellKey(node.at)} to ${cellKey(to)}`);
      }
      if (!Number.isSafeInteger(cost)) throw new RuleError('invalid-value', `${path.cost.path}: a route's cost is past the largest safe integer`);
      let route: Route;
      let rank = 0;
      if (path.state) {
        route = run(path.nextState!) as bigint | string;
        rank = routeRank(registry, path, route);
      }
      const key = `${index}:${rank}`;
      const known = this.nodes.get(key);
      if (!known) {
        const values = (this.routes.get(index) ?? 0) + 1;
        if (values > MAX_ROUTE_VALUES) {
          throw new RuleError('limit', `space.paths.${path.name}: a search reaches at most ${MAX_ROUTE_VALUES} values of route at one cell, and ${cellKey(to)} has more`);
        }
        this.routes.set(index, values);
        const reach = cost + (this.ahead?.(to) ?? 0);
        const added: Node = { at: to, index, route, rank, cost, reach, from: node, settled: false };
        this.nodes.set(key, added);
        push(this.heap, { node: added, cost, reach });
      } else if (!known.settled) {
        if (cost < known.cost) {
          known.reach += cost - known.cost;
          known.cost = cost;
          known.from = node;
          push(this.heap, { node: known, cost, reach: known.reach });
        } else if (cost === known.cost && known.from && (node.index - known.from.index || node.rank - known.from.rank) < 0) {
          // Of two cheapest ways into a node, the one from the earlier cell stands.
          known.from = node;
        }
      }
    }
  }

  /** The settled nodes' cells, each once, cheapest first, up to `limit`. */
  within(limit: number): Point[] {
    return [...this.cheapest.values()].filter((node) => node.cost <= limit).sort(before).map((node) => node.at);
  }
}

function routeRank(registry: Registry, path: PathSpec, route: bigint | string): number {
  const { type } = path.state!;
  if (type.k !== 'enum') return Number(route);
  const rank = registry.enums.get(type.name)!.indexOf(route as string);
  if (rank < 0) throw new RuleError('invalid-value', `space.paths.${path.name}: "${route}" is not a ${type.name}`);
  return rank;
}

export interface PathQueries {
  cost(name: string, from: Cell, to: Cell, args: unknown[]): bigint;
  cells(name: string, from: Cell, to: Cell, args: unknown[]): Cell[];
  reachable(name: string, from: Cell, budget: bigint, args: unknown[]): Cell[];
}

/**
 * The three path functions of one registry. `space` returns the live ground of
 * the evaluation in progress, and refuses one that has none.
 */
export function pathQueries(registry: Registry, space: () => SpaceContext): PathQueries {
  // A state never changes, so what was searched on it stands for as long as it lives.
  const searches = new WeakMap<World, WeakMap<State, Map<string, Search>>>();

  /** Goes on with a search until `done`: every node up to `limit` when `aim` is absent, or toward the one cell `aim`. */
  type Solve = (limit: number, done: (search: Search) => boolean, aim?: { index: number; at: Point }) => Search;

  const answer = <T>(name: string, start: Cell, args: unknown[], read: (ground: SpaceContext, solve: Solve) => T): T => {
    const ground = space();
    const session = registry.active!;
    const path = registry.paths.get(name)!;
    const from = plain(start);
    if (!onMap(ground, from)) throw new RuleError('no-space', `space.paths.${name}: a route starts on the map, and (${cellKey(from)}) is off it`);
    const params = Object.fromEntries(path.params.map((param, i) => [param.name, args[i]]));
    const query: Query = { registry, path, session, ground, params };
    const least = leastOf(path);
    /** The search under `key`, gone on with, and whether it could finish within `most` expansions. */
    const search = (byKey: Map<string, Search>, key: string, limit: number, most: number, done: (search: Search) => boolean, aim?: Point): { found: Search; whole: boolean } => {
      let found = byKey.get(key);
      if (!found) {
        const initial: Route = path.state
          ? (path.state.type.k === 'int' ? BigInt(path.state.init as number) : path.state.init as string)
          : undefined;
        found = new Search(from, indexOf(ground, from), initial, path.state ? routeRank(registry, path, initial!) : 0, aim && ((at) => least * apart(registry, at, aim)));
        byKey.set(key, found);
      }
      if (found.busy) throw new RuleError('cycle', `space.paths.${name}: a search asks for itself`);
      found.busy = true;
      try {
        const going = found;
        return { found, whole: session.tracking(found.deps, () => going.run(query, limit, most, () => done(going))) };
      } catch (error) {
        // Half a search is no answer: the next to ask searches again, and is refused again.
        byKey.delete(key);
        throw error;
      } finally {
        found.busy = false;
      }
    };
    const solve: Solve = (limit, done, aim) => {
      let byState = searches.get(session.world);
      if (!byState) searches.set(session.world, byState = new WeakMap());
      let byKey = byState.get(session.state);
      if (!byKey) byState.set(session.state, byKey = new Map());
      const key = JSON.stringify([name, session.viewer ?? null, from, args.map((arg) => dehydrate(arg) as Value)]);
      const aimed = aim !== undefined && least > 0;
      const shared = search(byKey, key, limit, aimed ? SHARED_NODES : MAX_PATH_NODES, done);
      return shared.whole ? shared.found : search(byKey, `${key} ${aim!.index}`, limit, MAX_PATH_NODES, done, aim!.at).found;
    };
    return read(ground, solve);
  };

  /** The cheapest node at `to`, or undefined when no route reaches it. */
  const towards = (ground: SpaceContext, to: Point, farthest: number, solve: Solve): Node | undefined => {
    // No step ends off the map or in a blocked cell, so nothing is searched for one.
    if (!onMap(ground, to) || ground.blocksMove(to)) return undefined;
    const index = indexOf(ground, to);
    const found = solve(farthest, (search) => search.cheapest.has(index), { index, at: to }).cheapest.get(index);
    // An earlier call on the same search may have reached farther than this one looks.
    return found && found.cost <= farthest ? found : undefined;
  };

  /**
   * The farthest cost a call gave after its path's params, taken off `args` so
   * that calls which differ only in it share a search. No limit when absent.
   */
  const farthestOf = (name: string, args: unknown[]): number => {
    if (args.length === registry.paths.get(name)!.params.length) return Infinity;
    const given = args.pop() as bigint;
    if (given < 0n) throw new RuleError('invalid-value', `space.paths.${name}: a farthest cost is 0 or more, not ${given}`);
    return Number(given);
  };

  return {
    cost: (name, start, end, args) => {
      const farthest = farthestOf(name, args);
      return answer(name, start, args, (ground, solve) => {
        const [from, to] = [plain(start), plain(end)];
        if (cellKey(from) === cellKey(to)) return 0n;
        return BigInt(towards(ground, to, farthest, solve)?.cost ?? -1);
      });
    },
    cells: (name, start, end, args) => {
      const farthest = farthestOf(name, args);
      return answer(name, start, args, (ground, solve) => {
        const [from, to] = [plain(start), plain(end)];
        const cells: Cell[] = [];
        if (cellKey(from) === cellKey(to)) return cells;
        for (let node = towards(ground, to, farthest, solve); node?.from; node = node.from) cells.push(lift(node.at));
        return cells.reverse();
      });
    },
    reachable: (name, start, budget, args) => answer(name, start, args, (_ground, solve) => {
      if (budget < 0n) return [];
      const limit = Number(budget);
      return solve(limit, () => false).within(limit).map(lift);
    }),
  };
}
