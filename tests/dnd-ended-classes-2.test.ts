// What a character of each class has at level 20: uses it, ends it in every way that something ends, and takes what is still
// on offer (`tests/dnd-ended.ts`).

import { describe, expect, it } from 'vitest';
import { CLASSES, type Cls } from './dnd-party.ts';
import { classFaults } from './dnd-ended-subjects.ts';

/** How many cases one with more to use is cut into. The three with the most are in `dnd-ended-classes-1`. */
const PARTS: Partial<Record<Cls, number>> = { barbarian: 1, fighter: 1, rogue: 1 };
const cases = CLASSES.filter((cls) => !['druid', 'ranger', 'sorcerer'].includes(cls)).flatMap((cls) => Array.from({ length: PARTS[cls] ?? 2 }, (_, part) => [cls, part + 1, PARTS[cls] ?? 2] as const));

describe('nothing stays on offer that is over, or stops a match, with', () => {
  it.each(cases)('a %s, part %i of %i', (cls, part, parts) => {
    expect(classFaults(cls, 20, part - 1, parts)).toEqual([]);
  });
});
