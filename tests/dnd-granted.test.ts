// What items grant (SRD 5.2 "Magic Items"): an item's `grants` name spells whose lasting fields reach its bearer.
// Each test names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import { table, value, type Who } from './dnd-table.ts';

const power = (id: string, fields: Record<string, unknown>) =>
  ({ id, kind: 'spell', fields: { name: id, level: 0, form: 'special', ...fields } });
const item = (id: string, fields: Record<string, unknown>) => ({ id, kind: 'item', fields: { name: id, ...fields } });

function bearer(items: ReturnType<typeof item>[], powers: ReturnType<typeof power>[], who: Partial<Who> = {}) {
  return table([{ id: 'a', side: 'red', at: [1, 2], ...who }, { id: 'b', side: 'blue' }], {
    entities: [...powers, ...items],
    links: items.map((one) => ({ rel: 'holds', from: 'a', to: one.id })),
  });
}

describe('what an item grants', () => {
  it('gives a Fly Speed, Swim Speed, Climb Speed and hovering', () => {
    const match = bearer(
      [item('wings-item', { grants: ['wings'] })],
      [power('wings', { grantsFly: 60, grantsSwim: 30, grantsClimb: 30, grantsHover: true, grantsSpiderClimb: true })],
    );
    match.advance();
    expect(['curFly', 'curSwim', 'curClimb', 'canHover', 'spider'].map((path) => value(match, 'a', path))).toEqual([60, 30, 30, true, true]);
  });

  it('gives a sense, added to Darkvision where it says, and ignores Difficult Terrain', () => {
    const match = bearer(
      [item('goggles-item', { grants: ['goggles', 'boots'] })],
      [power('goggles', { grantsDarkvision: 60, grantsTruesight: 30 }), power('boots', { ignoresDifficult: true })],
    );
    match.advance();
    expect(['curDarkvision', 'curTruesight', 'surefooted'].map((path) => value(match, 'a', path))).toEqual([60, 30, true]);
  });

  it('halves the flight of one carrying more than the item bears', () => {
    const flight = [power('broom', { grantsFly: 50 })];
    const broom = item('broom-item', { grants: ['broom'], liftSlows: 200 });
    for (const [weight, fly] of [[150, 50], [250, 25]]) {
      const match = bearer([broom], flight, { fields: { weight } });
      match.advance();
      expect(value(match, 'a', 'curFly')).toBe(fly);
    }
  });

  it('adds to the spell attack rolls of its bearer', () => {
    const base = bearer([], [], { fields: { fullCasterLevels: 3 } });
    const wand = bearer([item('wand-item', { spellBonus: 1 })], [], { fields: { fullCasterLevels: 3 } });
    base.advance();
    wand.advance();
    expect(value(wand, 'a', 'spellAttack')).toBe((value(base, 'a', 'spellAttack') as number) + 1);
  });
});
