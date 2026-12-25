// Spells that move creatures (SRD 5.2): pushed and pulled, compelled, sped, slowed, and taken along.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, table, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 0, ...more } });

function duel(one: Record<string, unknown>, a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table & { extra?: Who[] } = {}): Match {
  return table([
    { id: 'a', at: [1, 2], knows: [(one as any).id], fields: { fullCasterLevels: 5 }, ...a },
    { id: 'b', at: [5, 2], ...b },
    ...(more.extra ?? []),
  ], { ...more, entities: [one, ...(more.entities ?? [])] });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
/** b fails its save. */
const cast = (more: Record<string, unknown>, a: Partial<Who> = {}, b: Partial<Who> = {}, t: Table = {}) => {
  const match = duel(spell('s', more), a, b, { rolls: [1], ...t });
  act(match, 'a', 'cast', { spell: 's', target: 'b' });
  return match;
};
const speeds = (match: Match, id: string) => value(match, id, 'speeds') as number[];

describe('forced movement', () => {
  it('pushes a creature that fails its save straight away, or pulls it closer', () => {
    expect(fields(cast({ push: 10 }), 'b').pos).toEqual({ x: 7, y: 2, z: 0 });
    expect(fields(cast({ push: -15 }), 'b').pos).toEqual({ x: 2, y: 2, z: 0 });
    const saved = duel(spell('s', { push: 10 }), {}, {}, { rolls: [20] });
    act(saved, 'a', 'cast', { spell: 's', target: 'b' });
    expect(fields(saved, 'b').pos).toEqual({ x: 5, y: 2, z: 0 });
  });

  it('makes a compelled creature use its Reaction to get away, or close in', () => {
    const away = cast({ compels: 'away', compelsAt: 'now' });
    expect([fields(away, 'b').pos.x > 5, fields(away, 'b').reaction]).toEqual([true, 0]);
    const toward = cast({ compels: 'toward', compelsAt: 'now' });
    expect([fields(toward, 'b').pos.x, fields(toward, 'b').reaction]).toEqual([2, 0]);
  });

  it('makes a creature compelled for a time spend its movement on it, on its own turns', () => {
    const match = cast({ compels: 'away', ends: 'saveAtTurnEnd' });
    expect(fields(match, 'b').pos.x).toBe(5);
    act(match, 'a', 'endTurn');
    expect(fields(match, 'b').pos.x).toBeGreaterThan(5);
  });
});

describe('changed Speed', () => {
  it('doubles, halves or stops it', () => {
    expect(speeds(cast({ doublesSpeed: true }), 'b')[0]).toBe(60);
    expect(speeds(cast({ halvesSpeed: true }), 'b')[0]).toBe(15);
    expect(speeds(cast({ stops: true }), 'b')[0]).toBe(0);
  });

  it('grants a Fly, Swim or Climb Speed, and a hover keeps a Prone one aloft', () => {
    const match = cast({ grantsFly: 60, grantsSwim: 20, grantsClimb: 10, grantsHover: true });
    expect([speeds(match, 'b')[4], speeds(match, 'b')[3], speeds(match, 'b')[2], value(match, 'b', 'canHover')]).toEqual([60, 20, 10, true]);
  });

  it('drops a creature whose flight ends, unless it hovers', () => {
    const height = (hovers: boolean) => {
      // It is aloft by a flight that has just ended.
      const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [5, 2, 3], fields: { hold: 'flying', hovers } }]);
      act(match, 'a', 'endTurn');
      return fields(match, 'b').pos.z;
    };
    expect([height(false), height(true)]).toEqual([0, 3]);
  });
});

describe('a teleport with companions', () => {
  it('takes willing creatures near the caster along', () => {
    const match = duel(spell('s', { form: 'step', range: 30, companions: 1 }), {}, {}, { extra: [{ id: 'c', at: [1, 3], side: 'a' }] });
    act(match, 'a', 'castStep', { spell: 's', to: { x: 7, y: 2, z: 0 } });
    act(match, 'a', 'takeAlong', { target: 'c' });
    expect(Math.abs(fields(match, 'c').pos.x - 7)).toBeLessThanOrEqual(1);
  });
});
