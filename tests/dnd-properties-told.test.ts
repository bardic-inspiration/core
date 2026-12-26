// The 5e behaviors held to docs/decisions.md "What scoring is held to", over seeds 1 to 40: whether a creature that is
// told more predicts better, the terms of a beast's attack, and the profiles in the recorded matches.
// `npm run properties` holds the shipped scenarios to the same, which takes minutes.

import { describe, expect, it } from 'vitest';
import { analyzeMatches, bindSeats, Match, type AnalyzedMatch } from '../src/index.ts';
import { readRecords, RECORDS_DIR } from '../scripts/measure.ts';
import { NAME, registry } from './dnd-table.ts';
import { ambush, den, skirmishBehaviors } from './dnd-skirmish.ts';
import { addCounts, briers, distances, faults, gapOf, LIMITS, noDraws, playCounting, SEEDS, type Counts } from './properties.ts';

describe('the 5e behaviors', () => {
  const behaviors = skirmishBehaviors();

  it('predict an enemy better when they are told more of what it does', () => {
    const scenario = ambush();
    const suite = SEEDS.map((seed) => ({ scenario, log: new Match(registry, scenario, seed).run(bindSeats(scenario, behaviors)).log }));
    const told = (agent: string) => suite.reduce((sum, { log }) => sum + log.filter((event) => event.t === 'observe' && event.report === 'acted' && event.agent === agent).length, 0);
    expect(told('sentry')).toBeGreaterThan(told('lurker') * 1.5);
    const { sentry, lurker } = briers(registry, suite, behaviors, (agent) => agent);
    expect(Math.min(sentry.predictions, lurker.predictions)).toBeGreaterThan(200);
    expect(sentry.brier).toBeLessThanOrEqual(lurker.brier - LIMITS.brier);
  });

  const beasts: AnalyzedMatch[] = [];
  const draws = noDraws();
  it('play each seed of the den to its end', () => {
    const scenario = den();
    for (const seed of SEEDS) beasts.push(playCounting(registry, scenario, behaviors, seed, draws));
    for (const { log } of beasts) expect(log.at(-1)).toMatchObject({ t: 'end' });
  });

  it('choose a lower-scored option less often, where they draw', () => {
    expect(draws.pairs).toBeGreaterThan(1000);
    expect(gapOf(draws)).toBeGreaterThanOrEqual(LIMITS.gap);
    // It holds of the second and the third too, not of the first alone.
    expect(draws.ranks.length).toBe(2);
    for (const { higher, lower } of draws.ranks) expect(lower).toBeLessThan(higher);
  });

  it('weigh every term of a beast\'s attack, and none decides it alone', () => {
    const { dominance } = analyzeMatches(registry, beasts, behaviors);
    expect(new Set(dominance.map(({ behavior, intent }) => `${behavior}.${intent}`))).toEqual(new Set(['packHunter.useAttack', 'wavering.useAttack']));
    expect(faults(dominance)).toEqual({ dominant: [], idle: [] });
  });

  it('do different things in the recorded matches, profile by profile', () => {
    const profiles = new Map<string, Counts>();
    let matches = 0;
    for (const record of readRecords(RECORDS_DIR).values()) {
      if (record.ruleset !== NAME) continue;
      matches += 1;
      for (const { driver, intents } of Object.values(record.seats)) profiles.set(driver, addCounts(profiles.get(driver) ?? {}, intents));
    }
    expect(matches % SEEDS.length).toBe(0);
    expect(profiles.size).toBeGreaterThanOrEqual(10);
    expect(distances(profiles).filter(({ apart }) => apart < LIMITS.apart)).toEqual([]);
  });
});
