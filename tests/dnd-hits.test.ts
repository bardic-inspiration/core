// A hit is one blow whatever parts it comes in, and what comes of hurting, dying and casting
// (docs/rulesets/dnd-5e-2024.md "Damage and healing", "Spellcasting").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { rollSaves } from './helpers.ts';
import { act, cast, duel, effects, has, lost, passTurn, spellEntities } from './dnd-spells-5.ts';
import { fields, inflict, offers, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown>) => ({ id, kind: 'spell', fields: { name: id, level: 0, form: 'attack', range: 120, dice: 1, die: 4, damageType: 'force', ...more } });
const weapon = (id: string, more: Record<string, unknown>) => ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 6, damageType: 'slashing', ...more } });
const saves = (match: Match, id: string, ability?: string) =>
  signals(match, 'save.rolled').filter((one) => one.creature === id && (!ability || one.ability === ability));
/** With what each saving throw of a creature was rolled: 1 with Advantage. */
const modes = (match: Match, id: string) => signals(match, 'd20.rolled').filter((one) => one.test === 'save' && one.roller === id).map((one) => one.mode);
const CASTER = { castsAs: 9, noMaterial: true };
const TOUGH = { hitDice: 40 };

describe('a creature held still', () => {
  it('has no movement to use, and has it back that turn if it gets free', () => {
    const match = table([{ id: 'a', side: 'red', at: [3, 2], has: 'grappled', by: 'b' }, { id: 'b', side: 'blue', at: [2, 2] }], { rolls: [20] });
    expect([fields(match, 'a').movement, value(match, 'a', 'halted')]).toEqual([30, true]);
    act(match, 'a', 'breakGrapple');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 4, y: 2, z: 0 } });
    expect(fields(match, 'a').movement).toBe(25);
  });
  it('can’t spend its movement on what isn’t a step, such as the leap of a Jump spell', () => {
    const offered = (a: Partial<Who>) => {
      const match = duel(['jump'], [], { at: [2, 2] }, a);
      act(match, 'a', 'cast', { spell: 'jump', target: 'a' });
      return offers(match).includes('leap');
    };
    expect([offered({}), offered({ has: 'grappled', by: 'b' })]).toEqual([true, false]);
  });
  it('is not marched by a Compulsion', () => {
    const match = duel(['compulsion'], [1], { fields: TOUGH }, { fields: CASTER });
    cast(match, 'compulsion');
    inflict(match, 'b', 'grappled', 'a');
    act(match, 'a', 'compelDirection', { way: 'east' });
    passTurn(match, 'a');
    expect(fields(match, 'b').pos.x).toBe(6);
  });
});
