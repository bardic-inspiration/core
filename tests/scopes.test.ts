// The scopes a ruleset's expressions are checked in. Each has a copy of every name and type of the ruleset, which must
// not outlast the check: a big ruleset has thousands of scopes, and every process that compiles it would hold them all.

import { queryObjects } from 'node:v8';
import { Environment } from '@marcbachmann/cel-js';
import { describe, expect, it } from 'vitest';
import { compile } from '../src/index.ts';
import { Session } from '../src/runtime/session.ts';
import { apply, emptyState, type State } from '../src/runtime/state.ts';
import type { ValueType } from '../src/types.ts';
import { loadScenario, tiny, tinyScenario } from './helpers.ts';

/** How many of the library's environments are live, after a full collection. */
const environments = (): number => queryObjects(Environment, { format: 'count' }) as unknown as number;

const SCOPES = 500;
const INT: ValueType = { k: 'int' };

describe('the scopes of expressions', () => {
  it('are let go once the expressions are checked', () => {
    const doc = tiny();
    for (let i = 0; i < SCOPES; i++) {
      doc.signals = { ...doc.signals, [`s${i}`]: { params: { [`p${i}`]: 'int' } } };
      doc.reactions = [...(doc.reactions ?? []), { on: `s${i}`, when: `p${i} > ${i}`, do: [{ set: { 'game.turns': `p${i}` } }] }];
    }
    const before = environments();
    const registry = compile({ base: doc });
    expect(environments() - before).toBeLessThan(SCOPES / 2);
    expect(registry.signals.size).toBeGreaterThanOrEqual(SCOPES);
  });

  it('are not needed to evaluate them, one inside another included', () => {
    const registry = compile({ base: tiny() });
    const { world, setup } = loadScenario(registry, tinyScenario());
    const session = new Session(registry, setup.reduce<State>(apply, emptyState()), world);
    const compiled = Array.from({ length: SCOPES }, (_, i) => registry.compileExpr(
      `all.token.filter(t, t.double + v${i} > 0).map(t, t.double * v${i} + all.token.map(u, u.double).sum())`,
      new Map([[`v${i}`, INT]]), 'test', [],
    ));
    // Each reads a derived value of every token, which is itself an expression, in the middle of its own.
    const values = compiled.map((expression, i) => session.eval(expression, { [`v${i}`]: BigInt(i) }));
    expect(values).toEqual(compiled.map((_, i) => [2n * BigInt(i) + 4n, 2n * BigInt(i) + 4n]));
    // An evaluation that fails says so as before, and leaves the next one as it was.
    const broken = registry.compileExpr('v / 0', new Map([['v', INT]]), 'test', []);
    expect(() => session.eval(broken, { v: 1n })).toThrow('division by zero');
    expect(session.eval(compiled[3], { v3: 3n })).toEqual(values[3]);
  });
});
