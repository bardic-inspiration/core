// `space.paths`: the routes a ruleset prices. The names and params are read
// first, so `pathCost`, `reachable`, and `pathCells` exist before any
// expression is checked; each path's own expressions are compiled after.

import type { Environment } from '@marcbachmann/cel-js';
import { SYNC, type Cell, type SpaceContext } from '../lib/functions.ts';
import { pathQueries } from '../runtime/path.ts';
import { celType } from '../types.ts';
import type { Registry } from './program.ts';

export const PATH_FUNCTIONS = ['pathCost', 'reachable', 'pathCells'] as const;
/** What a path's expressions bind, which no param may be named. */
export const PATH_LOCALS = ['from', 'to', 'route'];

/**
 * Registers the three functions on `env`, one overload for each list of param
 * types a path has. `pathCost` and `pathCells` have a second, for the farthest
 * cost a call may give after the params.
 */
export function registerPathFunctions(env: Environment, registry: Registry, space: () => SpaceContext): void {
  const queries = pathQueries(registry, space);
  const fn = (signature: string, handler: (...args: any[]) => unknown) => env.registerFunction(signature, handler as never, SYNC);
  // One path's params and a farthest cost can be the types of another's params: each signature is registered once.
  const seen = new Set<string>();
  const once = (signature: string, handler: (...args: any[]) => unknown) => {
    if (seen.has(signature)) return;
    seen.add(signature);
    fn(signature, handler);
  };
  for (const path of registry.paths.values()) {
    const types = path.params.map((param) => celType(param.type));
    const more = types.map((type) => `, ${type}`).join('');
    for (const farthest of ['', ', int']) {
      once(`pathCost(string, Cell, Cell${more}${farthest}): int`, (name: string, from: Cell, to: Cell, ...args: unknown[]) => queries.cost(name, from, to, args));
      once(`pathCells(string, Cell, Cell${more}${farthest}): list<Cell>`, (name: string, from: Cell, to: Cell, ...args: unknown[]) => queries.cells(name, from, to, args));
    }
    once(`reachable(string, Cell, int${more}): list<Cell>`, (name: string, from: Cell, budget: bigint, ...args: unknown[]) => queries.reachable(name, from, budget, args));
  }
}

/**
 * Why a call of a path function is refused, or undefined when it is not one or
 * is sound. The path is named by a literal, so the call is checked against that
 * path's own params and not another's of the same types. `typeOf` is the CEL
 * type the checker gave a node.
 */
export function pathCallProblem<N extends { op: string; args: unknown }>(registry: Registry, node: N, typeOf: (node: N) => string | undefined): string | undefined {
  // With no path there are no path functions, and a ruleset's own may have their names.
  if (node.op !== 'call' || registry.paths.size === 0) return undefined;
  const [called, given] = node.args as [string, N[]];
  if (!(PATH_FUNCTIONS as readonly string[]).includes(called)) return undefined;
  const [first] = given;
  if (first?.op !== 'value' || typeof first.args !== 'string') return `${called} names its path as a string literal`;
  const path = registry.paths.get(first.args);
  if (!path) return `unknown path "${first.args}": space.paths declares no such path`;
  const wanted = path.params.map((param) => celType(param.type));
  const got = given.slice(3).map((arg) => typeOf(arg));
  const fits = (type: string | undefined, i: number) => type === wanted[i] || (type === 'list<T>' && wanted[i].startsWith('list<'));
  const farthest = called !== 'reachable' && got.length === wanted.length + 1 && got[wanted.length] === 'int';
  if (got.length !== wanted.length + (farthest ? 1 : 0) || !wanted.every((_, i) => fits(got[i], i))) {
    const then = called === 'reachable' ? '' : ', and then may take a farthest cost, an int';
    return `the path "${first.args}" takes (${path.params.map((param) => param.name).join(', ')}) after its cells, of types (${wanted.join(', ')})${then}`;
  }
  const below = farthest ? negativeLiteral(given[given.length - 1]) : undefined;
  return below === undefined ? undefined : `a farthest cost is 0 or more, not ${below}`;
}

/** The number a node writes out as less than 0, or undefined. */
function negativeLiteral(node: { op: string; args: unknown }): bigint | undefined {
  const inner = node.op === '-_' ? node.args as { op: string; args: unknown } : undefined;
  if (inner?.op !== 'value' || typeof inner.args !== 'bigint' || inner.args <= 0n) return undefined;
  return -inner.args;
}
