// Every magic item: uses it, ends it in every way that something ends, and takes what is still on offer (`tests/dnd-ended.ts`).

import { describe, expect, it } from 'vitest';
import { ITEMS, itemFaults } from './dnd-ended-subjects.ts';

describe('nothing stays on offer that is over, or stops a match, with', () => {
  it.each(ITEMS)('%s', (id) => {
    expect(itemFaults(id)).toEqual([]);
  });
});
