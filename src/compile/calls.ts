// Calls of named expressions: a ruleset's functions, and a behavior set's helpers. The body of each is compiled
// apart from its callers. It reads its params, and the variables always in scope where it is called.

import { Environment } from '@marcbachmann/cel-js';
import { RuleError, type Compiled } from './program.ts';

/** Names a param may not take: what an expression already calls something. */
export const RESERVED_PARAMS = new Set(['reports', 'recall', 'space', 'tables', 'all', 'cel', 'game', 'seats', 'self', 'seat', 'viewer']);

/** Whether CEL keeps `name` for itself, as it does `if`, `in`, `true` and `list`. */
export function celReserves(name: string): boolean {
  try {
    const checked = new Environment().registerVariable(name, 'int').check(name);
    return !checked.valid || String(checked.type) !== 'int';
  } catch {
    return true;
  }
}

export interface Frames {
  /** `compiled`, whose calls read the variables it is run with. */
  framed(compiled: Compiled): Compiled;
  /** What `body` gives, over the variables of the expression that calls it and one of `args` for each of `params`. */
  call(body: Compiled, params: Iterable<string>, args: readonly unknown[]): unknown;
  /** The variables of the expression being evaluated. */
  current(): Record<string, unknown>;
}

/** `carried` gives the variables of a caller that a body, and all it calls, can read. Unsaid, it is given every one. */
export function callFrames(carried: (caller: Record<string, unknown>) => Record<string, unknown> = (caller) => ({ ...caller })): Frames {
  let frame: Record<string, unknown> = {};
  return {
    framed: (compiled) => ({
      ...compiled,
      run: (context) => {
        const caller = frame;
        frame = context;
        try {
          return compiled.run(context);
        } finally {
          frame = caller;
        }
      },
    }),
    call: (body, params, args) => {
      const vars = carried(frame);
      let index = 0;
      for (const param of params) vars[param] = args[index++];
      try {
        return body.run(vars);
      } catch (error) {
        if (error instanceof RuleError) throw error;
        const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
        throw new RuleError('expression', `${body.path}: ${reason} (in \`${body.source}\`)`);
      }
    },
    current: () => frame,
  };
}
