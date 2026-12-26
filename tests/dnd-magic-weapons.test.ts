// Magic weapons of SRD 5.2 "Magic Items A-Z", clause by clause (rulesets/dnd-5e-2024/modules/wonders.yaml and gear.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, table, value, type Table, type Who } from './dnd-table.ts';

const ARROWS = { ammo: { none: 0, arrow: 20, bolt: 0, bullet: 0, needle: 0 } };
const blade = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'weapon', fields: { name: id, die: 8, damageType: 'slashing', ...more } });
/** `a` wields the content's `weapons` and is attuned to them, beside `b`. */
const armed = (weapons: string[], a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}): Match =>
  table([{ id: 'a', wields: weapons, ...a, fields: { attuned: weapons, ...a.fields } }, { id: 'b', ...b, fields: { hitDice: 20, ...b.fields } }], {
    ...options, entities: [...weapons.map((id) => ({ from: id })), ...(options.entities ?? [])],
  });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const strike = (match: Match, weapon: string, target = 'b') => act(match, 'a', 'attack', { target, weapon });
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);

describe('what a magic weapon adds of its own damage type', () => {
  it('is of the one roll that Resistance halves, for magic ammunition', () => {
    const match = table([{ id: 'a', wields: ['shortbow'], fields: { ...ARROWS, nocked: 'arrows' } }, { id: 'b', at: [8, 2], fields: { hitDice: 20, resists: ['piercing'] } }], {
      entities: [{ from: 'shortbow' }, { id: 'arrows', kind: 'item', fields: { name: 'Arrows +1', ammunitionKind: 'arrow', ammunitionBonus: 1, pieces: 2 } }],
      links: [{ rel: 'holds', from: 'a', to: 'arrows' }], rolls: [15, 1],
    });
    strike(match, 'shortbow');
    expect([lost(match), match.state.entities.arrows!.fields.pieces]).toEqual([2, 1]);
  });

  it('is of the one roll that Resistance halves, for a 20 on the d20, whose dice double with the rest', () => {
    const flat = table([{ id: 'a', wields: ['w'] }, { id: 'b', fields: { hitDice: 20, resists: ['slashing'] } }], { entities: [blade('w', { naturalFlat: 13 })], rolls: [20, 4, 4] });
    strike(flat, 'w');
    expect(lost(flat)).toBe(12);
    const dice = table([{ id: 'a', wields: ['w'] }, { id: 'b', fields: { hitDice: 20 } }], { entities: [blade('w', { naturalDice: 1 })], rolls: [20, 4, 4, 5, 6] });
    strike(dice, 'w');
    expect(lost(dice)).toBe(8 + 3 + 11);
  });

  it('is of the one roll that Resistance halves, for a Dragon Slayer', () => {
    const match = armed(['dragon-slayer'], {}, { fields: { creatureType: 'dragon', resists: ['slashing'] } }, { rolls: [15, 1, 1, 1, 1] });
    strike(match, 'dragon-slayer');
    expect(lost(match)).toBe(4);
  });
});

describe('a Flame Tongue', () => {
  it('goes out when another attack puts it away', () => {
    const match = armed(['flame-tongue'], { wields: ['flame-tongue', 'maul'], fields: { attuned: ['flame-tongue'], stowed: ['maul'], attacksPerAction: 2 } }, {}, { entities: [{ from: 'maul' }], rolls: [15, 1, 1] });
    act(match, 'a', 'commandWeapon', { weapon: 'flame-tongue' });
    expect(fields(match, 'a').ablaze).toEqual(['flame-tongue']);
    strike(match, 'maul');
    expect([fields(match, 'a').stowed, fields(match, 'a').ablaze]).toEqual([['flame-tongue'], []]);
  });
});
