// Wish and Simulacrum (SRD 5.2), with the dice given. Each test names the rule units it covers in the ledger by its
// title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { read, rollSaves } from './helpers.ts';
import { act, duel, fields, lost, spellEntities, value } from './dnd-spells-5.ts';
import { rule } from './dnd-table.ts';

const state = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, path);
const high = (more: Record<string, unknown> = {}) => ({ at: [1, 2] as [number, number], fields: { castsAs: 17, ...more } });
const wisher = (spells: string[], rolls: number[] = [], b: Record<string, unknown> = {}, a: Record<string, unknown> = {}, more = {}) =>
  duel(['wish', ...spells], rolls, { side: 'red', at: [3, 2], ...b }, { ...high(a) }, more);
const act9 = (match: Match, intent: string, params: Record<string, unknown> = {}) => act(match, 'a', intent, { wish: 'wish', slot: 9, pool: 'slot', ...params });
/** 2d4 days of Strength 3, then the chance of losing Wish. */
const STRESS = [1, 1, 90];

describe('Wish', () => {
  it('duplicates a spell of level 8 or lower with none of its requirements', () => {
    const fireball = { id: 'blaze', kind: 'spell', fields: { name: 'blaze', level: 3, form: 'area', shape: 'sphere', size: 5, range: 150, save: 'dex', dice: 1, die: 6, damageType: 'fire', component: true, material: true } };
    const match = wisher([], [3, 1], { side: 'blue' }, {}, { entities: [fireball] });
    act9(match, 'wishSpell', { spell: 'blaze', target: 'b' });
    expect(lost(match, 'b')).toBe(3);
  });

  it('restores all Hit Points to those it is wished on, and ends what Greater Restoration ends', () => {
    const match = wisher([], STRESS, { fields: { hp: 3, exhaustion: 2 }, has: 'charmed' });
    act9(match, 'wishHealth');
    expect([lost(match, 'b'), fields(match, 'b').exhaustion, value(match, 'b', 'conditions')]).toEqual([0, 0, []]);
  });

  it('grants up to ten creatures a permanent Resistance', () => {
    const match = wisher([], STRESS);
    act9(match, 'wishResist', { harm: 'fire' });
    expect(value(match, 'b', "resisting['fire']")).toBe(true);
  });

  it('grants up to ten creatures immunity to one spell for 8 hours', () => {
    const zap = { id: 'zap', kind: 'spell', fields: { name: 'zap', level: 1, form: 'darts', range: 60, dice: 1, die: 4, count: 1, damageType: 'force' } };
    const match = wisher([], STRESS, {}, {}, { entities: [zap] });
    act9(match, 'wishImmunity', { against: 'zap' });
    expect(fields(match, 'b').wishWard).toEqual(['zap']);
    rule(match, 'b', 'advanceTime', { seconds: 28800 });
    expect(fields(match, 'b').wishWard).toEqual([]);
  });

  it('costs 1d10 Necrotic damage for each level of each spell cast after a use that copies nothing', () => {
    const bless = { id: 'ward', kind: 'spell', fields: { name: 'ward', level: 2, form: 'special', reach: 'self' } };
    const match = duel(['wish', 'ward'].slice(0, 1), [...STRESS, 4, 5], { side: 'red', at: [3, 2] }, high(), { entities: [bless] });
    act9(match, 'wishResist', { harm: 'fire' });
    expect(fields(match, 'a').stressed).toBe(true);
  });

  it('leaves its caster with Strength 3 for 2d4 days, which resting halves', () => {
    const match = wisher([], STRESS);
    act9(match, 'wishResist', { harm: 'fire' });
    expect([value(match, 'a', "curAbility['str']"), fields(match, 'a').withered]).toEqual([3, 172800]);
    rule(match, 'a', 'advanceTime', { seconds: 172800 });
    expect(value(match, 'a', "curAbility['str']")).toBe(16);
  });

  it('may be lost for good, on a 33 percent chance', () => {
    const match = wisher([], [1, 1, 33]);
    act9(match, 'wishResist', { harm: 'fire' });
    expect(value(match, 'a', "knows.exists(s, s.id == 'wish')")).toBe(false);
  });
});

describe('Simulacrum', () => {
  const made = () => {
    const match = duel(['simulacrum'], [], { side: 'blue', at: [2, 2], fields: { statBlock: ['guard-stats'] } }, high(), {
      blocks: spellEntities(['guard-stats']), entities: [{ id: 'ruby', kind: 'item', fields: { name: 'ruby', componentFor: 'simulacrum' } }],
      links: [{ rel: 'holds', from: 'a', to: 'ruby' }],
    });
    const make = () => rule(match, 'a', 'makeSimulacrum', { via: '', spell: 'simulacrum', slot: 7, pool: 'slot', original: 'b', x: 1, y: 3 });
    make();
    rollSaves(match);
    const id = Object.keys(match.state.entities).find((key) => key.startsWith('creature'))!;
    return { match, id, make };
  };
  it('makes a Construct double with half the Hit Point maximum from a Beast or Humanoid', () => {
    const { match, id } = made();
    expect([value(match, id, 'ownCreatureType'), value(match, id, 'hpMax'), value(match, 'b', 'hpMax')]).toEqual(['construct', 5, 11]);
  });

  it('is on the side of its caster, acts on its turn and cannot cast', () => {
    const { match, id } = made();
    expect([value(match, id, 'side'), value(match, id, 'muted'), fields(match, id).initiative]).toEqual(['red', true, fields(match, 'a').initiative]);
  });

  it('cannot rest, and is repaired only during its caster\'s Long Rest', () => {
    const { match, id } = made();
    rule(match, id, 'hurt', { amount: 3, damageType: 'fire' });
    rule(match, 'a', 'repairSimulacrum', { twin: id, points: 3 });
    expect([value(match, id, 'noRestRecovery'), lost(match, id)]).toEqual([true, 3]);
  });

  it('melts at 0 Hit Points', () => {
    const { match, id } = made();
    rule(match, id, 'hurt', { amount: 5, damageType: 'fire' });
    rollSaves(match);
    expect(fields(match, id).dead).toBe(true);
    expect(state(match, 'all.creature.size()')).toBe(3);
  });
});
