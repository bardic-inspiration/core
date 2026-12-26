// Every spell, share 4 of 6: uses it, ends it in every way that something ends, and takes what is still on offer (`tests/dnd-ended.ts`).

import { describe, expect, it } from 'vitest';
import { share, spellFaults, SPELLS } from './dnd-ended-subjects.ts';

describe('nothing stays on offer that is over, or stops a match, with', () => {
  it.each(share(SPELLS, 3, 6))('%s', (id) => {
    expect(spellFaults(id)).toEqual([]);
  });
});
