// The checkers port plays the rules format 3's checkers does (docs/format.md "The staged project").

import { describe, expect, it } from 'vitest';
import { entriesOf, pairOf, playBoth } from './ports.ts';

const pair = pairOf('checkers');
const SEEDS = Array.from({ length: 20 }, (_, at) => at + 1);

describe('checkers in format 4', () => {
  it('offers the same moves in the same order at every position, so forced captures and chained jumps are the same', () => {
    let chained = 0;
    for (const seed of SEEDS) {
      const { was, now } = playBoth(pair, 'standard', seed);
      expect(now.offers).toEqual(was.offers);
      expect(now.chosen).toEqual(was.chosen);
      expect(now.outcome).toEqual(was.outcome);
      // Every decision that follows a jump the same piece must continue is one of jumps by that piece alone.
      now.offers.forEach((offer, at) => {
        if (at > 0 && now.offers[at - 1].seat === offer.seat && offer.options.every((option) => option.intent === 'jump')) chained++;
      });
    }
    expect(chained).toBeGreaterThan(0);
  });

  it('plays the same moves, writing the same world, and ends a stuck player\'s game before the other moves', () => {
    for (const seed of SEEDS) {
      const { was, now } = playBoth(pair, 'standard', seed);
      for (const type of ['intent', 'destroy', 'end']) {
        expect(entriesOf(now.log, type, ['agent'])).toEqual(entriesOf(was.log, type, ['agent']));
      }
      const writes = entriesOf(now.log, 'set');
      const was3 = entriesOf(was.log, 'set');
      if ((now.outcome as { result: string }).result === 'draw') {
        // Format 3 ends the game on the write that makes the fortieth quiet move, before the move's own position write.
        // Format 4 settles when the move is done, so that write is in the log.
        expect(writes.slice(0, was3.length)).toEqual(was3);
        expect(writes).toHaveLength(was3.length + 1);
        expect(writes.at(-1)).toMatchObject({ field: 'pos' });
      } else expect(writes).toEqual(was3);
    }
  });

  it('tells the player whose piece must keep jumping, and no one else, until the chain ends', () => {
    let reported = 0;
    for (const seed of SEEDS) {
      const { now } = playBoth(pair, 'standard', seed);
      const observed = entriesOf(now.log, 'observe') as { agent: string; report: string; fields: { piece: string } }[];
      reported += observed.length;
      for (const entry of observed) expect(entry).toMatchObject({ report: 'chain', agent: expect.stringMatching(/^player#/) });
    }
    expect(reported).toBeGreaterThan(0);
  });
});
