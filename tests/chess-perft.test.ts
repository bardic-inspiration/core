// Legal-move enumeration held to published perft counts. Every branch is a fork of a match.
// The counts past each position's `check` depth are `npm run perft`'s.

import { describe, expect, it } from 'vitest';
import { perftFrom, perftPositions } from './chess-notation.ts';

describe('chess: perft', () => {
  it.each(perftPositions())('counts the published moves from $name', ({ fen, check, counts }) => {
    const want = counts.slice(0, check).map((count, i) => [i + 1, count] as const).filter(([, count]) => count !== null);
    expect(want.map(([depth]) => [depth, perftFrom(fen, depth)])).toEqual(want);
  });
});
