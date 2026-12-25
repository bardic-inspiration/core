// Path distance: bounded Dijkstra over the routes a ruleset prices under
// `space.paths`. Core holds no rule about steps, terrain, or diagonals; every
// one of them is an expression of the path. A search is kept with the state it
// read and goes on from where it stopped, so one rule, start, and arguments is
// searched once per state.

import { RuleError, type Compiled, type PathSpec, type Registry } from '../compile/program.ts';
import { Cell, cellKey, neighborsOf, plain, type Point, type SpaceContext } from '../lib/functions.ts';
import { dehydrate, type Session, type World } from './session.ts';
import type { State, Value } from './state.ts';

/** The most nodes one path query expands. A node is a cell, or a cell with a value of `route`. */
export const MAX_PATH_NODES = 4096;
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
  /** The node before this one on the cheapest route found. */
  from?: Node;
  settled: boolean;
}

/** Ascending cost, then the space's order, then the order of the route values. */
const before = (a: Node, b: Node): number => a.cost - b.cost || a.index - b.index || a.rank - b.rank;

interface Queued {
  node: Node;
  /** The node's cost when it was queued; a later, cheaper one leaves this entry stale. */
  cost: number;
}

const queuedBefore = (a: Queued, b: Queued): boolean => (a.cost - b.cost || a.node.index - b.node.index || a.node.rank - b.node.rank) < 0;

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

  constructor(start: Point, index: number, route: Route, rank: number) {
    const node: Node = { at: start, index, route, rank, cost: 0, settled: false };
    this.nodes.set(`${index}:${rank}`, node);
    this.routes.set(index, 1);
    push(this.heap, { node, cost: 0 });
  }

  /**
   * Settles nodes in order until `done`, or until none is left at a cost up to
   * `limit`. A node is expanded only when the next one cannot be settled
   * without it.
   */
  run(query: Query, limit: number, done: () => boolean): void {
    while (!done()) {
      while (this.heap.length > 0 && (this.heap[0].node.settled || this.heap[0].cost !== this.heap[0].node.cost)) pop(this.heap);
      const next = this.heap[0];
      const waiting = this.settled[this.expanded];
      if (next && (!waiting || next.cost <= waiting.cost)) {
        if (next.cost > limit) return;
        pop(this.heap);
        next.node.settled = true;
        this.settled.push(next.node);
        if (!this.cheapest.has(next.node.index)) this.cheapest.set(next.node.index, next.node);
      } else if (waiting && waiting.cost < limit) {
        if (this.expanded === MAX_PATH_NODES) {
          throw new RuleError('limit', `space.paths.${query.path.name}: a search expands at most ${MAX_PATH_NODES} nodes`);
        }
        this.expand(query, waiting);
        this.expanded += 1;
      } else return;
    }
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
        const added: Node = { at: to, index, route, rank, cost, from: node, settled: false };
        this.nodes.set(key, added);
        push(this.heap, { node: added, cost });
      } else if (!known.settled) {
        if (cost < known.cost) {
          known.cost = cost;
          known.from = node;
          push(this.heap, { node: known, cost });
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

  const answer = <T>(name: string, start: Cell, args: unknown[], read: (ground: SpaceContext, from: Point, solve: (limit: number, done: (search: Search) => boolean) => Search) => T): T => {
    const ground = space();
    const session = registry.active!;
    const path = registry.paths.get(name)!;
    const from = plain(start);
    if (!onMap(ground, from)) throw new RuleError('no-space', `space.paths.${name}: a route starts on the map, and (${cellKey(from)}) is off it`);
    const params = Object.fromEntries(path.params.map((param, i) => [param.name, args[i]]));
    const solve = (limit: number, done: (search: Search) => boolean): Search => {
      let byState = searches.get(session.world);
      if (!byState) searches.set(session.world, byState = new WeakMap());
      let byKey = byState.get(session.state);
      if (!byKey) byState.set(session.state, byKey = new Map());
      const key = JSON.stringify([name, session.viewer ?? null, from, args.map((arg) => dehydrate(arg) as Value)]);
      let search = byKey.get(key);
      if (!search) {
        const initial: Route = path.state
          ? (path.state.type.k === 'int' ? BigInt(path.state.init as number) : path.state.init as string)
          : undefined;
        search = new Search(from, indexOf(ground, from), initial, path.state ? routeRank(registry, path, initial!) : 0);
        byKey.set(key, search);
      }
      if (search.busy) throw new RuleError('cycle', `space.paths.${name}: a search asks for itself`);
      const found = search;
      found.busy = true;
      try {
        session.tracking(found.deps, () => found.run({ registry, path, session, ground, params }, limit, () => done(found)));
      } catch (error) {
        // Half a search is no answer: the next to ask searches again, and is refused again.
        byKey.delete(key);
        throw error;
      } finally {
        found.busy = false;
      }
      return found;
    };
    return read(ground, from, solve);
  };

  /** The cheapest node at `to`, or undefined when no route reaches it. */
  const towards = (ground: SpaceContext, to: Point, farthest: number, solve: (limit: number, done: (search: Search) => boolean) => Search): Node | undefined => {
    // No step ends off the map or in a blocked cell, so nothing is searched for one.
    if (!onMap(ground, to) || ground.blocksMove(to)) return undefined;
    const index = indexOf(ground, to);
    const found = solve(farthest, (search) => search.cheapest.has(index)).cheapest.get(index);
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
      return answer(name, start, args, (ground, from, solve) => {
        const to = plain(end);
        if (cellKey(from) === cellKey(to)) return 0n;
        return BigInt(towards(ground, to, farthest, solve)?.cost ?? -1);
      });
    },
    cells: (name, start, end, args) => {
      const farthest = farthestOf(name, args);
      return answer(name, start, args, (ground, from, solve) => {
        const to = plain(end);
        const cells: Cell[] = [];
        if (cellKey(from) === cellKey(to)) return cells;
        for (let node = towards(ground, to, farthest, solve); node?.from; node = node.from) cells.push(lift(node.at));
        return cells.reverse();
      });
    },
    reachable: (name, start, budget, args) => answer(name, start, args, (_ground, _from, solve) => {
      if (budget < 0n) return [];
      const limit = Number(budget);
      return solve(limit, () => false).within(limit).map(lift);
    }),
  };
}
