// A sample of the search `scripts/builds.ts` makes by hand over every class and pair of classes: random seats build a
// character, which every settlement holds to the kind checks, and it exports, imports into a fight, plays, and is
// refused when forged.

import { describe, expect, it } from 'vitest';
import { CLASSES, libraryFor, play, type Cls } from './dnd-party.ts';
import { buildAtRandom, classLevels, exportHero, refusal } from './dnd-random.ts';

function tried(classes: Cls[], level: number, seed: number) {
  const library = libraryFor(classes, level);
  const match = buildAtRandom(library, classes, level, seed);
  const built = classLevels(match);
  expect([built.map(([cls]) => cls), built.reduce((sum, [, levels]) => sum + levels, 0)]).toEqual([classes, level]);
  const exported = exportHero(match);
  expect(play(library, [exported], level, 25, seed)).toBe(25);
  expect(refusal(library, exported)).toMatch(/was built with/);
}

// One case a party, so that each is timed by itself.
describe('random seats', () => {
  it.each(CLASSES)('build a %s, which fights, and whose forged copy is refused', (cls) => {
    tried([cls], 5, 2);
  });

  it.each([
    ['barbarian', 'druid'], ['bard', 'paladin'], ['cleric', 'ranger'], ['fighter', 'wizard'], ['monk', 'warlock'], ['rogue', 'sorcerer'],
  ] as const)('build a %s and %s to level 20', (first, second) => {
    tried([first, second], 20, 1);
  });
});
