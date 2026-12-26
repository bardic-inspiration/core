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

describe('the effects of one spell cast twice', () => {
  /** Two casters of one side, `a` then `c`, and then `b`, which the spells are aimed at. */
  const twice = (spells: string[], rolls: number[], b: Partial<Who> = {}, more: Table = {}) => table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells, fields: CASTER },
    { id: 'c', side: 'red', at: [1, 4], knows: spells, fields: CASTER },
    { id: 'b', side: 'blue', at: [6, 2], ...b, fields: { ...TOUGH, ...b.fields } },
  ], { initiative: [20, 10, 1], rolls, ...more, entities: [...spellEntities(spells), ...(more.entities ?? [])] });

  it('slow it once: two Rays of Frost take 10 feet', () => {
    const match = twice(['ray-of-frost'], [15, 1, 1, 15, 1, 1]);
    act(match, 'a', 'cast', { spell: 'ray-of-frost', target: 'b' });
    expect(value(match, 'b', 'speedNow')).toBe(20);
    passTurn(match, 'a');
    act(match, 'c', 'cast', { spell: 'ray-of-frost', target: 'b' });
    expect([effects(match).filter((one) => one.speedBonus === -10).length, value(match, 'b', 'speedNow')]).toEqual([2, 20]);
  });
  it('leave the other in force when the one that applied is over', () => {
    const match = twice(['ray-of-frost'], [15, 1, 1, 15, 1, 1]);
    act(match, 'a', 'cast', { spell: 'ray-of-frost', target: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'cast', { spell: 'ray-of-frost', target: 'b' });
    passTurn(match, 'c');
    passTurn(match, 'b');
    expect([effects(match).filter((one) => one.speedBonus === -10).length, value(match, 'b', 'speedNow')]).toEqual([1, 20]);
  });
  it('count the higher level over the later', () => {
    const gift = spell('gift', { level: 1, form: 'bestow', reach: 'feet', range: 60, lasts: 60, friendly: false, hpBoost: 5, hpBoostPerLevel: 5 });
    const mire = spell('mire', { level: 1, form: 'save', save: 'wis', lasts: 60, dice: 0, slow: 10 });
    const match = twice([], [1, 1], {}, { entities: [gift, mire], links: ['a', 'c'].map((from) => ({ rel: 'knows', from, to: 'mire' })) });
    act(match, 'a', 'cast', { spell: 'mire', slot: 2, target: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'cast', { spell: 'mire', slot: 1, target: 'b' });
    const force = value(match, 'b', 'inForce.map(e, e.source.id)');
    expect([force, value(match, 'b', 'speedNow')]).toEqual([['a'], 20]);
  });
  it('are one spell’s whichever option each took: a creature enlarged and then reduced is reduced', () => {
    const match = twice(['enlarge-reduce', 'enlarge-reduce-enlarge', 'enlarge-reduce-reduce'], [1, 1]);
    act(match, 'a', 'castResize', { spell: 'enlarge-reduce', option: 'enlarge-reduce-enlarge', target: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'castResize', { spell: 'enlarge-reduce', option: 'enlarge-reduce-reduce', target: 'b' });
    expect(value(match, 'b', 'boons.map(b, b.id)')).toEqual(['enlarge-reduce-reduce']);
  });
  it('hurt once a turn where two Moonbeams shine', () => {
    const match = twice(['moonbeam'], [5, 5, 1, 5, 5, 1]);
    act(match, 'a', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
    expect(lost(match, 'b')).toBe(10);
    passTurn(match, 'a');
    act(match, 'c', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
    // Another turn, and neither is the more potent, so the later counts.
    expect(lost(match, 'b')).toBe(20);
    passTurn(match, 'c');
    const before = signals(match, 'damage.landed').length;
    passTurn(match, 'b');
    expect(signals(match, 'damage.landed').length - before).toBe(1);
  });
  it('do nothing as a weaker Moonbeam appears in a stronger one', () => {
    const match = twice(['moonbeam'], [5, 5, 5, 1]);
    act(match, 'a', 'castAt', { spell: 'moonbeam', slot: 3, mark: 'b' });
    expect(lost(match, 'b')).toBe(15);
    passTurn(match, 'a');
    act(match, 'c', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
    expect(lost(match, 'b')).toBe(15);
  });
  it('are dealt once a step in two Spike Growths', () => {
    const match = twice(['spike-growth'], [2, 2], { at: [6, 2] });
    act(match, 'a', 'castAt', { spell: 'spike-growth', mark: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'castAt', { spell: 'spike-growth', mark: 'b' });
    passTurn(match, 'c');
    const before = signals(match, 'damage.landed').length;
    act(match, 'b', 'move', { mode: 'walk', to: { x: 7, y: 2, z: 0 } });
    expect(signals(match, 'damage.landed').length - before).toBe(1);
  });
  it('leave each Hex to its own caster', () => {
    const match = twice(['hex', 'hex-str', 'hex-dex', 'eldritch-blast'], [15, 1, 1, 1, 15, 1, 1, 1]);
    for (const [id, choice] of [['a', 'hex-str'], ['c', 'hex-dex']]) {
      act(match, id, 'cast', { spell: 'hex', target: 'b' });
      act(match, id, 'pickOption', { choice });
      const from = signals(match, 'wound.taken').length;
      act(match, id, 'cast', { spell: 'eldritch-blast', target: 'b' });
      expect(signals(match, 'wound.taken').slice(from, from + 2).map((one) => one.damageType)).toEqual(['force', 'necrotic']);
      passTurn(match, id);
    }
  });
});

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
