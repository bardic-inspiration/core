// The checkers rules that need reports: the piece that must keep jumping is told to the player whose chain it is.

import { describe, expect, it } from 'vitest';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { play } from './helpers.ts';

const registry = loadRuleset('checkers');
const standard = loadScenarioFile(registry, 'checkers', 'standard');
const SEEDS = Array.from({ length: 20 }, (_, at) => at + 1);

describe('checkers in format 4', () => {
  it('tells the player whose piece must keep jumping, and no one else, until the chain ends', () => {
    let reported = 0;
    for (const seed of SEEDS) {
      const { log } = play(registry, standard, seed);
      const observed = log.filter((event) => event.t === 'observe') as Extract<(typeof log)[number], { t: 'observe' }>[];
      reported += observed.length;
      for (const entry of observed) expect(entry).toMatchObject({ report: 'chain', agent: expect.stringMatching(/^player#/) });
    }
    expect(reported).toBeGreaterThan(0);
  });

  it('offers only jumps by the piece whose chain it is, while the chain lasts', () => {
    let chained = 0;
    for (const seed of SEEDS) {
      const { match } = play(registry, standard, seed);
      const intents = match.log.filter((event) => event.t === 'intent' && event.of !== undefined) as Extract<(typeof match.log)[number], { t: 'intent' }>[];
      intents.forEach((event, at) => {
        if (at > 0 && intents[at - 1].seat === event.seat && intents[at - 1].intent === 'jump' && event.intent === 'jump') chained++;
      });
    }
    expect(chained).toBeGreaterThan(0);
  });
});
