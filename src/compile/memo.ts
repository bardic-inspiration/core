// What a ruleset's functions gave before. A function that reads only its arguments, the tables, and the map gives one
// answer for one list of arguments, for as long as the ground stands as it is. Its answers are kept with that ground,
// so nothing has to be dropped when anything else changes, and every match on the same map starts with them. What a
// function that reads more of the state gave stands for that state alone (`Session.readCall`).

import type { Cell } from '../lib/functions.ts';
import type { Session, World } from '../runtime/session.ts';
import type { ValueType } from '../types.ts';

/** The most answers kept for one function on one ground. Past it they are dropped, and gathered again. */
const MAX_ANSWERS = 1 << 14;
/** How far off the map a cell may be, on each side, and still have a number of its own. */
const MARGIN = 8;
/** The ints from `-INTS / 2` have numbers of their own. */
const INTS = 256;
/** How many different strings one param numbers. */
const STRINGS = 32;

/** Whether a param of this type can be part of what an answer is kept under. */
export function keepable(type: ValueType): boolean {
  return type.k === 'list' ? keepable(type.of) : type.k !== 'map';
}

/** A list of arguments as text, different for every different list. */
export const textKey = (params: Iterable<ValueType>, args: readonly unknown[]): string => {
  let key = '';
  let i = 0;
  for (const type of params) key += `${textOf(type, args[i++])};`;
  return key;
};

/** One argument as text. Where text could run into what follows it, its length comes first. */
function textOf(type: ValueType, value: unknown): string {
  switch (type.k) {
    case 'cell': {
      const { x, y, z } = value as Cell;
      return `${x},${y},${z}`;
    }
    case 'list': {
      const items = value as unknown[];
      return `${items.length}:${items.map((item) => textOf(type.of, item)).join(';')}`;
    }
    case 'ref': return textOf({ k: 'string' }, (value as { id: string }).id);
    case 'string': case 'seat': case 'enum': return `${(value as string).length}:${value as string}`;
    default: return Object.is(value, -0) ? '-0' : String(value);
  }
}

/** One function's answers on one ground. */
export class Answers {
  private readonly kept = new Map<number | string, unknown>();
  private readonly params: readonly ValueType[];
  private readonly width: number;
  private readonly height: number;
  private readonly levels: number;
  /** The numbers each string param has given its strings. */
  private readonly strings: Map<string, number>[];
  /** Whether every list of numbered arguments has a safe integer of its own. */
  private readonly numbered: boolean;

  constructor(params: readonly ValueType[], space: World['space']) {
    this.params = params;
    this.width = space.width + 2 * MARGIN;
    this.height = space.height + 2 * MARGIN;
    this.levels = space.levels === undefined ? 1 : space.levels + 2 * MARGIN;
    this.strings = params.map(() => new Map());
    this.numbered = params.reduce((size, type) => size * this.sizeOf(type), 1) <= Number.MAX_SAFE_INTEGER;
  }

  private sizeOf(type: ValueType): number {
    switch (type.k) {
      case 'bool': return 2;
      case 'int': return INTS;
      case 'string': case 'seat': case 'enum': return STRINGS;
      case 'cell': return this.width * this.height * this.levels;
      default: return Infinity;
    }
  }

  /** The number of one argument among those of its type, or -1 when it has none. */
  private numberOf(index: number, value: unknown): number {
    switch (this.params[index].k) {
      case 'bool': return value === true ? 1 : 0;
      case 'int': {
        const n = Number(value) + INTS / 2;
        return n >= 0 && n < INTS ? n : -1;
      }
      case 'cell': {
        const cell = value as Cell;
        const x = Number(cell.x) + MARGIN;
        const y = Number(cell.y) + MARGIN;
        const z = cell.z === undefined ? 0 : Number(cell.z) + MARGIN;
        return x >= 0 && y >= 0 && z >= 0 && x < this.width && y < this.height && z < this.levels ? (z * this.height + y) * this.width + x : -1;
      }
      default: {
        const known = this.strings[index];
        let n = known.get(value as string);
        if (n === undefined) {
          if (known.size === STRINGS) return -1;
          known.set(value as string, n = known.size);
        }
        return n;
      }
    }
  }

  /** What an answer to these arguments is kept under: a number where they all have one, and text otherwise. */
  keyOf(args: readonly unknown[]): number | string {
    if (this.numbered) {
      let key = 0;
      let i = 0;
      for (; i < args.length; i++) {
        const n = this.numberOf(i, args[i]);
        if (n < 0) break;
        key = key * this.sizeOf(this.params[i]) + n;
      }
      if (i === args.length) return key;
    }
    return textKey(this.params, args);
  }

  get(key: number | string): unknown {
    return this.kept.get(key);
  }

  keep(key: number | string, answer: unknown): void {
    if (this.kept.size === MAX_ANSWERS) this.kept.clear();
    this.kept.set(key, answer);
  }
}

/** Every function's answers on one ground, by function. */
export type GroundAnswers = Map<object, Answers>;

/**
 * The answers kept for one registry. State never changes, so the ground of a state is one object until something writes
 * to it: what was written is the key, and ground nothing was written to shares the answers of its map.
 */
export function answersByGround(): (session: Session) => GroundAnswers {
  const worlds = new WeakMap<World, { bare: GroundAnswers; written: WeakMap<object, GroundAnswers> }>();
  return ({ world, state }) => {
    let known = worlds.get(world);
    if (!known) worlds.set(world, known = { bare: new Map(), written: new WeakMap() });
    if (!state.ground || Object.keys(state.ground).length === 0) return known.bare;
    let answers = known.written.get(state.ground);
    if (!answers) known.written.set(state.ground, answers = new Map());
    return answers;
  };
}
