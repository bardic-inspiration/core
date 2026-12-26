// What a character of each class has at level 20: uses it, ends it in every way that something ends, and takes what is still
// on offer (`tests/dnd-ended.ts`).

import { describe, expect, it } from 'vitest';
import type { Cls } from './dnd-party.ts';
import { classFaults } from './dnd-ended-subjects.ts';

/** How many cases one with much to use is cut into, so that none takes long. The rest are in `dnd-ended-classes-2`. */
const PARTS: Partial<Record<Cls, number>> = { druid: 4, ranger: 3, sorcerer: 8 };
const cases = (Object.keys(PARTS) as Cls[]).flatMap((cls) => Array.from({ length: PARTS[cls]! }, (_, part) => [cls, part + 1, PARTS[cls]!] as const));

describe('nothing stays on offer that is over, or stops a match, with', () => {
  it.each(cases)('a %s, part %i of %i', (cls, part, parts) => {
    expect(classFaults(cls, 20, part - 1, parts)).toEqual([]);
  });
});
