// `space.paths`: the routes a ruleset prices. The names and params are read
// first, so `pathCost`, `reachable`, and `pathCells` exist before any
// expression is checked; each path's own expressions are compiled after.

import type { Environment } from '@marcbachmann/cel-js';
import type { Cell, SpaceContext } from '../lib/functions.ts';
import { pathQueries } from '../runtime/path.ts';
import { celType } from '../types.ts';
import type { Registry } from './program.ts';

export const PATH_FUNCTIONS = ['pathCost', 'reachable', 'pathCells'] as const;
/** What a path's expressions bind, which no param may be named. */
export const PATH_LOCALS = ['from', 'to', 'route'];

/** Registers the three functions on `env`, one overload for each list of param types a path has. */
export function registerPathFunctions(env: Environment, registry: Registry, space: () => SpaceContext): void {
  const queries = pathQueries(registry, space);
  const fn = (signature: string, handler: (...args: any[]) => unknown) => env.registerFunction(signature, handler as never);
  const seen = new Set<string>();
  for (const path of registry.paths.values()) {
    const types = path.params.map((param) => celType(param.type));
    const key = types.join(', ');
    if (seen.has(key)) continue;
    seen.add(key);
    const more = types.map((type) => `, ${type}`).join('');
    fn(`pathCost(string, Cell, Cell${more}): int`, (name: string, from: Cell, to: Cell, ...args: unknown[]) => queries.cost(name, from, to, args));
    fn(`pathCells(string, Cell, Cell${more}): list<Cell>`, (name: string, from: Cell, to: Cell, ...args: unknown[]) => queries.cells(name, from, to, args));
    fn(`reachable(string, Cell, int${more}): list<Cell>`, (name: string, from: Cell, budget: bigint, ...args: unknown[]) => queries.reachable(name, from, budget, args));
  }
}

/**
 * Why a call of a path function is refused, or undefined when it is not one or
 * is sound. The path is named by a literal, so the call is checked against that
 * path's own params and not another's of the same types. `typeOf` is the CEL
 * type the checker gave a node.
 */
export function pathCallProblem<N extends { op: string; args: unknown }>(registry: Registry, node: N, typeOf: (node: N) => string | undefined): string | undefined {
  if (node.op !== 'call') return undefined;
  const [called, given] = node.args as [string, N[]];
  if (!(PATH_FUNCTIONS as readonly string[]).includes(called)) return undefined;
  const [first] = given;
  if (first?.op !== 'value' || typeof first.args !== 'string') return `${called} names its path as a string literal`;
  const path = registry.paths.get(first.args);
  if (!path) return `unknown path "${first.args}": space.paths declares no such path`;
  const wanted = path.params.map((param) => celType(param.type));
  const got = given.slice(3).map((arg) => typeOf(arg));
  if (got.length !== wanted.length || got.some((type, i) => type !== wanted[i] && !(type === 'list<T>' && wanted[i].startsWith('list<')))) {
    return `the path "${first.args}" takes (${path.params.map((param) => param.name).join(', ')}) after its cells, of types (${wanted.join(', ')})`;
  }
  return undefined;
}
