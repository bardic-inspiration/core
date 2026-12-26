// The 5e behaviors held to docs/decisions.md "What scoring is held to", on one body under each of three profiles, over
// seeds 1 to 40. What each is told, and the shipped scenarios, are in dnd-properties-told.test.ts.

import { describe, expect, it } from 'vitest';
import { analyzeMatches, bindSeats, Match, type AnalyzedMatch } from '../src/index.ts';
import { behaviorsFor } from './helpers.ts';
import { registry } from './dnd-table.ts';
import { skirmish, squaresOf } from './dnd-skirmish.ts';
import { addCounts, countIntents, distances, faults, frequency, LIMITS, SEEDS, type Counts } from './properties.ts';

const PROFILES = ['reckless', 'cautious', 'mindless'];
const behaviors = behaviorsFor(registry);

describe('the 5e behaviors, in a skirmish', () => {
  const suites = new Map<string, AnalyzedMatch[]>();
  const profiles = new Map<string, Counts>();

  // Each profile's seeds are played in two cases, since one of them all runs near a case's time limit.
  const HALVES = [0, 1].map((half) => SEEDS.filter((_, i) => (i < SEEDS.length / 2 ? 0 : 1) === half));
  it.each(PROFILES.flatMap((profile) => HALVES.map((seeds) => ({ profile, seeds, from: seeds[0], to: seeds.at(-1) }))))(
    'play each seed to its end: $profile, $from to $to', ({ profile, seeds }) => {
      const counts = profiles.get(profile) ?? {};
      const suite = suites.get(profile) ?? [];
      for (const seed of seeds) {
        const scenario = skirmish(profile, squaresOf(seed));
        const match = { scenario, log: new Match(registry, scenario, seed).run(bindSeats(scenario, behaviors)).log };
        expect(['win', 'draw']).toContain((match.log.at(-1) as { outcome?: { result: string } }).outcome?.result);
        addCounts(counts, countIntents(match, (seat) => seat === 'raiders'));
        suite.push(match);
      }
      profiles.set(profile, counts);
      suites.set(profile, suite);
    });

  it('do different things', () => {
    expect(distances(profiles).filter(({ apart }) => apart < LIMITS.apart)).toEqual([]);
  });

  it('do what their descriptions say', () => {
    const [reckless, cautious, mindless] = PROFILES.map((name) => profiles.get(name)!);
    /** How often in a turn, as the descriptions put it. */
    const inTurn = (counts: Counts, ...intents: string[]) => frequency(counts, ...intents) / frequency(counts, 'endTurn');
    expect(inTurn(reckless, 'attack')).toBeGreaterThan(inTurn(cautious, 'attack') * 1.1);
    expect(inTurn(reckless, 'move')).toBeGreaterThan(inTurn(cautious, 'move') * 1.1);
    expect(inTurn(mindless, 'attack')).toBeGreaterThan(inTurn(cautious, 'attack') * 1.1);
    // Only a reckless creature Dashes at its enemy.
    expect(frequency(reckless, 'dash')).toBeGreaterThan(frequency(mindless, 'dash'));
    expect(frequency(cautious, 'dash')).toBe(0);
    // Only a cautious one looks after itself.
    expect(frequency(reckless, 'dodge', 'disengage')).toBe(0);
    expect(frequency(mindless, 'ready', 'dodge', 'disengage')).toBe(0);
    expect(frequency(cautious, 'dodge')).toBeGreaterThan(0);
    expect(frequency(cautious, 'disengage')).toBeGreaterThan(0);
  });

  // Nothing is a term to `mindless`, so its matches would say nothing more.
  it.each(PROFILES.slice(0, 2))('weigh every term, and none decides an intent alone: %s', (profile) => {
    const { dominance } = analyzeMatches(registry, suites.get(profile)!, behaviors);
    expect(dominance.some(({ behavior }) => behavior === profile)).toBe(true);
    expect(faults(dominance)).toEqual({ dominant: [], idle: [] });
  });
});
