// One of each kind of spell, item and stat block, and each that was once at fault: uses it, ends it in every way that
// something ends, and takes what is still on offer (`tests/dnd-ended.ts`). `npm run ended` does the same with all there are.

import { describe, expect, it } from 'vitest';
import { EVERY, SHARE } from './dnd-ended-subjects.ts';

describe('nothing stays on offer that is over, or stops a match, with', () => {
  it.each(SHARE)('%s', (name) => {
    expect(EVERY.get(name)!()).toEqual([]);
  });
});
