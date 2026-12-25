// Illusions, sensors, truesight, planes and telepathy (SRD 5.2). Each test names the rule units it covers in the
// ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { rule, table, value, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'area', shape: 'sphere', size: 5, range: 60, lasts: 600, onAppear: false, ...more } });
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
function duel(spells: ReturnType<typeof spell>[], b: Partial<Who> = {}, rolls: number[] = [], a: Partial<Who> = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells.map((s) => s.id), ...a, fields: { fullCasterLevels: 7, ...a.fields } },
    { id: 'b', side: 'blue', at: [9, 2], ...b },
  ], { initiative: [20, 1], entities: spells, rolls });
}
const seen = (match: Match, watcher: string, target: string) => read(match, `sees(all.creature.filter(c, c.id == '${watcher}')[0], all.creature.filter(c, c.id == '${target}')[0])`);

describe('illusions', () => {
  const image = spell('image', { illusory: true, moveFeet: 30, moveTime: 'action' });
  it('hides what lies behind it from one that has not seen through it, not from its caster', () => {
    const match = duel([image], { at: [13, 2] });
    expect(seen(match, 'b', 'a')).toBe(true);
    act(match, 'a', 'castAt', { spell: 'image', mark: 'b' });
    expect([seen(match, 'b', 'a'), seen(match, 'a', 'b')]).toEqual([false, true]);
  });

  it('is seen for what it is by a Study, or by walking into it', () => {
    const match = duel([image], {}, [20]);
    act(match, 'a', 'castAt', { spell: 'image', mark: 'b' });
    rule(match, 'b', 'studyIllusion', { at: { x: 9, y: 2, z: 0 } });
    rollSaves(match);
    expect(read(match, "all.creature.filter(c, c.id == 'b')[0].seesThrough.size()")).toBeGreaterThan(0);
  });

  it('is moved by its caster', () => {
    const match = duel([image]);
    act(match, 'a', 'castAt', { spell: 'image', mark: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'moveSpell', { to: { x: 8, y: 2, z: 0 } });
    expect(read(match, 'cellAt(cell(8, 2, 0)).image')).toBe(1);
  });
});

describe('planes', () => {
  const banish = spell('banish', { form: 'save', save: 'cha', toPlane: 'away', applies: 'none', concentration: true });
  const fade = spell('fade', { form: 'bestow', reach: 'self', toPlane: 'ethereal' });

  it('sends a creature away until the spell ends, and it returns where it left', () => {
    const match = duel([banish], {}, [1]);
    act(match, 'a', 'cast', { spell: 'banish', target: 'b' });
    expect([value(match, 'b', 'plane'), value(match, 'b', 'able')]).toEqual(['away', false]);
    rule(match, 'a', 'dismiss', { which: read(match, 'all.ongoing[0].id') });
    expect([value(match, 'b', 'plane'), value(match, 'b', 'pos.x')]).toEqual(['material', 9]);
  });

  it('cannot be affected from another plane, and sees the one it left within 60 feet', () => {
    const match = duel([fade]);
    act(match, 'a', 'cast', { spell: 'fade', target: 'a' });
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    expect([value(match, 'a', 'plane'), seen(match, 'a', 'b'), seen(match, 'b', 'a')]).toEqual(['ethereal', true, false]);
  });

  it('is seen on the Ethereal Plane by Truesight', () => {
    const match = duel([fade], { fields: { truesight: 60 } });
    act(match, 'a', 'cast', { spell: 'fade', target: 'a' });
    expect(seen(match, 'b', 'a')).toBe(true);
  });
});

describe('telepathy', () => {
  it('links two minds in range until the starter ends it or either is Incapacitated', () => {
    const match = duel([], {}, [], { fields: { telepathy: 60 } });
    rule(match, 'a', 'contactMind', { target: 'b' });
    expect(read(match, "all.creature.filter(c, c.id == 'a')[0].contacts.size()")).toBe(1);
    rule(match, 'b', 'inflict', { condition: 'incapacitated', by: '', lasts: 6 });
    act(match, 'a', 'endTurn');
    expect(read(match, "all.creature.filter(c, c.id == 'a')[0].contacts.size()")).toBe(0);
  });
});

describe('sensors', () => {
  it('lets its caster see from where the sensor is', () => {
    const eye = spell('eye', { sensor: true });
    const match = duel([eye], { at: [13, 2] });
    act(match, 'a', 'castAt', { spell: 'eye', mark: 'a' });
    expect(read(match, "all.creature.filter(c, c.id == 'a')[0].sensors.size()")).toBe(1);
  });
});
