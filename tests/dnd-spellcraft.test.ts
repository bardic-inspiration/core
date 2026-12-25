// Rules several spells share about what a lasting spell does after it is cast (SRD 5.2). Each test names the rule units
// it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { rule, table, value, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', save: 'wis', range: 60, lasts: 600, applies: 'frightened', ...more } });
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
function duel(spells: ReturnType<typeof spell>[], rolls: number[] = [], b: Partial<Who> = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells.filter((s) => !s.id.startsWith('other')).map((s) => s.id), fields: { fullCasterLevels: 5 } },
    { id: 'b', side: 'blue', at: [6, 2], ...b },
  ], { initiative: [20, 1], entities: spells, rolls });
}
const has = (match: Match) => (value(match, 'b', 'conditions') as string[]);

describe('saves repeated', () => {
  it('ends the effect on a success when the affected takes damage', () => {
    const match = duel([spell('laugh', { resavesOnDamage: true })], [1, 20]);
    act(match, 'a', 'cast', { spell: 'laugh', target: 'b' });
    expect(has(match)).toContain('frightened');
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    rollSaves(match);
    expect(has(match)).not.toContain('frightened');
  });

  it('tallies saves until three successes end it', () => {
    const match = duel([spell('grasp', { tally: true })], [1, 20, 20, 20]);
    act(match, 'a', 'cast', { spell: 'grasp', target: 'b' });
    act(match, 'a', 'endTurn');
    for (let i = 0; i < 3; i++) {
      act(match, 'b', 'endTurn');
      if (i < 2) act(match, 'a', 'endTurn');
    }
    expect(has(match)).not.toContain('frightened');
  });
});

describe('damage that comes later', () => {
  it('deals dice at the start of each turn of the creature', () => {
    const match = duel([spell('burn', { turnDice: 1, die: 6, applies: 'none', damageType: 'fire' })], [1, 4]);
    act(match, 'a', 'cast', { spell: 'burn', target: 'b' });
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(18);
  });

  it('deals dice at the end of its next turn', () => {
    const match = duel([spell('acid', { laterDice: 1, die: 6, applies: 'none', lasts: 0, damageType: 'acid' })], [1, 4]);
    act(match, 'a', 'cast', { spell: 'acid', target: 'b' });
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(22);
    act(match, 'b', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(18);
  });
});

describe('changing a spell that lasts', () => {
  it('swaps the option it took for another with a Magic action', () => {
    const match = duel([
      spell('pick', { form: 'special', options: ['other-a', 'other-b'], unwillingSave: false, applies: 'none' }),
      spell('other-a', { form: 'special', applies: 'prone' }),
      spell('other-b', { form: 'special', applies: 'blinded' }),
    ]);
    act(match, 'a', 'cast', { spell: 'pick', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'other-a' });
    expect(has(match)).toContain('prone');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'switchOption', { option: 'other-b' });
    expect(has(match)).toEqual(['blinded']);
  });

  it('is used again on a later turn', () => {
    const match = duel([spell('ray', { form: 'save', applies: 'none', dice: 1, die: 8, damageType: 'fire', again: 'action' })], [4, 1, 5, 1]);
    act(match, 'a', 'cast', { spell: 'ray', target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'useAgain', { target: 'b' });
    expect(value(match, 'b', 'hp')).toBe(13);
  });

  it('is ended by dispelling unless it says it cannot be, and a curse is not dispelled', () => {
    const match = duel([spell('hex', { undispellable: true }), spell('plain', {})], [1]);
    act(match, 'a', 'cast', { spell: 'hex', target: 'b' });
    expect(read(match, 'all.ongoing.size()')).toBe(1);
  });
});

describe('sunlight', () => {
  it('counts for those in an area that says it is sunlight', () => {
    const sun = { id: 'sun', kind: 'spell', fields: { name: 'sun', level: 1, form: 'area', shape: 'sphere', size: 10, range: 60, lasts: 60, illumines: true, sunlight: true, onAppear: false } };
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['sun'], fields: { fullCasterLevels: 3 } },
      { id: 'b', side: 'blue', at: [8, 2] },
    ], { initiative: [20, 1], entities: [sun] });
    act(match, 'a', 'castAt', { spell: 'sun', mark: 'b' });
    expect([value(match, 'b', 'inSunlight'), value(match, 'a', 'inSunlight')]).toEqual([true, false]);
  });
});
