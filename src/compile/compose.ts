// A composed derived value compiles to one expression that runs every source and combines what they give, so it
// is cached, traced and hidden as any derived value is.

import { RuleError, type Compiled } from './program.ts';

type Combine = 'sum' | 'max' | 'min' | 'any' | 'all';

/** The types each way of combining takes. */
export const COMBINES: Record<Combine, readonly string[]> = {
  sum: ['int', 'number'], max: ['int', 'number'], min: ['int', 'number'], any: ['bool'], all: ['bool'],
};

const INT_MAX = 2n ** 63n - 1n;

const FOLDS: Record<Combine, (values: any[]) => unknown> = {
  sum: (values) => values.reduce((total, value) => {
    const next = total + value;
    if (typeof next === 'bigint' && (next > INT_MAX || next < -INT_MAX - 1n)) throw new Error('integer overflow');
    return next;
  }),
  max: (values) => values.reduce((best, value) => (value > best ? value : best)),
  min: (values) => values.reduce((best, value) => (value < best ? value : best)),
  any: (values) => values.includes(true),
  all: (values) => !values.includes(false),
};

/** `sources`, in the order they are taken, combined into one. */
export function compose(combine: Combine, sources: Compiled[], path: string, type: string): Compiled {
  const run = (from: Compiled, work: () => unknown): unknown => {
    try {
      return work();
    } catch (error) {
      if (error instanceof RuleError) throw error;
      const reason = (error as Error).message.split('\n')[0];
      throw new RuleError('expression', `${from.path}: ${reason} (in \`${from.source}\`)`);
    }
  };
  const whole: Compiled = {
    source: `${combine} of its sources`,
    path,
    type,
    // Every source runs, whatever the earlier ones gave: one that reads something hidden hides the value.
    run: (context) => {
      const values = sources.map((source) => run(source, () => source.run(context)));
      return run(whole, () => FOLDS[combine](values));
    },
  };
  return whole;
}
