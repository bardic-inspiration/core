// The first part of what a character of each class can do at level 20: uses it, ends it in every way that something ends, and
// takes what is still on offer (`tests/dnd-ended.ts`). `npm run ended` does the same with all of it.

import { describe, expect, it } from 'vitest';
import { CLASS_PARTS, classPartFaults } from './dnd-ended-subjects.ts';

describe('nothing stays on offer that is over, or stops a match, with', () => {
  it.each(CLASS_PARTS.filter(({ part }) => part === 0))('a $name', (one) => {
    expect(classPartFaults(one)).toEqual([]);
  });
});
