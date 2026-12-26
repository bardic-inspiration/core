// What a creature may sense by a feature: a creature whose place it knows with no eyes or ears on it, and sunlight that
// is around a creature (docs/rulesets/dnd-5e-2024.md "Writing a class"). tests/fixtures/dnd-sense-hooks.yaml uses each as
// the feature its test is named for would.

import { describe, expect, it } from 'vitest';
import { choose, fixture, rollSaves } from './helpers.ts';
import { table, targets, value, withModule, type Table, type Who } from './dnd-table.ts';

const reg = withModule(fixture('dnd-sense-hooks'));
const pair = (a: Partial<Who>, b: Partial<Who>, more: Table = {}) => table([{ id: 'a', ...a }, { id: 'b', ...b }], { reg, ...more });

describe('a creature whose type it senses', () => {
  // Rock across the whole width at x = 3.
  const walled = { legend: { '#': { terrain: 'rock' }, '.': {} }, rows: [['...#...', '...#...', '...#...']] };
  const behind = (type: string) => pair({ at: [1, 1] }, { at: [5, 1], fields: { creatureType: type } }, { space: walled });

  it('is a contact Divine Sense may be aimed at, through a wall', () => {
    const match = behind('undead');
    expect(targets(match, 'point')).not.toContain('b');
    choose(match, 'a', 'divineSense', {});
    match.advance();
    rollSaves(match);
    expect(targets(match, 'point')).toContain('b');
  });

  it('is of the sensed types alone', () => {
    const match = behind('humanoid');
    choose(match, 'a', 'divineSense', {});
    match.advance();
    expect(targets(match, 'point')).not.toContain('b');
  });

  it('is within the distance the feature reaches', () => {
    const row = '.#..............';
    const long = { legend: walled.legend, rows: [[row, row, row]] };
    const felt = (x: number) => {
      const match = pair({ at: [0, 1], fields: { gifts: ['divineSense'] } }, { at: [x, 1], fields: { creatureType: 'fiend' } }, { space: long });
      return targets(match, 'point').includes('b');
    };
    expect([felt(12), felt(13)]).toEqual([true, false]);
  });
});

describe('sunlight around a creature', () => {
  it('is on whoever is within Holy Nimbus', () => {
    const lit = (x: number, gifts: string[]) => value(pair({ at: [1, 2], fields: { gifts } }, { at: [x, 2] }), 'b', 'inSunlight');
    expect([lit(3, ['nimbus']), lit(9, ['nimbus']), lit(3, [])]).toEqual([true, false, false]);
  });
});
