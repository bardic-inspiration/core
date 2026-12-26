// Heroic Inspiration rerolls a damage or healing die (SRD 5.2: Heroic Inspiration).

import { describe, expect, it } from 'vitest';
import { choose, rollSaves } from './helpers.ts';
import { table, value } from './dnd-table.ts';

const lost = (match: ReturnType<typeof table>) => (match.advance(), (value(match, 'b', 'hpMax') as number) - (value(match, 'b', 'hp') as number));

describe('Heroic Inspiration on a die that is summed', () => {
  it('rerolls one die of a weapon’s damage', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['club'], fields: { inspiration: true } }, { id: 'b', at: [2, 2] }], { initiative: [20, 1], rolls: [15, 1, 6] });
    choose(match, 'a', 'keepDice');
    choose(match, 'a', 'attack', { target: 'b' });
    choose(match, 'a', 'keepDice');
    choose(match, 'a', 'rerollSummed', { die: 0 });
    rollSaves(match);
    // The 6 in place of the 1, and Strength +3.
    expect([lost(match), value(match, 'a', 'inspiration')]).toEqual([9, false]);
  });

  it('rerolls one die of a healing spell', () => {
    const cure = { id: 'cure', kind: 'spell', fields: { name: 'cure', level: 1, form: 'heal', range: 30, dice: 2, die: 8 } };
    const match = table([
      { id: 'a', at: [1, 2], knows: ['cure'], fields: { inspiration: true, castsAs: 5, noMaterial: true } },
      { id: 'b', side: 'a', at: [2, 2], fields: { hp: 1 } },
    ], { initiative: [20, 1], rolls: [1, 2, 8], entities: [cure] });
    choose(match, 'a', 'keepDice');
    choose(match, 'a', 'cast', { spell: 'cure', target: 'b' });
    choose(match, 'a', 'rerollSummed', { die: 0 });
    rollSaves(match);
    match.advance();
    // 8 and 2, and the caster's modifier.
    expect(value(match, 'b', 'hp') as number).toBeGreaterThanOrEqual(11);
  });
});
