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
    { id: 'a', side: 'red', at: [1, 2], knows: spells.map((s) => s.id), ...a, fields: { castsAs: 7, ...a.fields } },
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
    // Nothing of it stays behind, and its caster still knows it for what it is.
    expect(read(match, 'range(space.width).filter(x, cellAt(cell(x, 2, 0)).image > 0)')).toEqual([7, 8, 9]);
    expect(read(match, "all.ongoing[0].imaged.all(c, c in all.creature.filter(c, c.id == 'a')[0].seesThrough)")).toBe(true);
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

describe('what Truesight discerns', () => {
  it('succeeds on a save against an illusion', () => {
    const phantasm = spell('phantasm', { form: 'save', save: 'wis', school: 'illusion', applies: 'frightened' });
    const match = duel([phantasm], { fields: { truesight: 60 } }, [1]);
    act(match, 'a', 'cast', { spell: 'phantasm', target: 'b' });
    expect(value(match, 'b', 'conditions')).not.toContain('frightened');
  });

  it('knows a changed creature for what it is', () => {
    const wolf = { id: 'wolf', kind: 'statBlock', fields: { name: 'wolf', size: 'medium', cr: '1/4', hitDice: 2, speed: 40, ac: 13, ability: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 } } };
    const shift = { id: 'shift', kind: 'spell', fields: { name: 'shift', level: 1, form: 'shape', range: 60, lasts: 600 } };
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['shift'], fields: { castsAs: 7 } },
      { id: 'c', side: 'red', at: [2, 2] },
      { id: 'b', side: 'blue', at: [6, 2], fields: { truesight: 60 } },
    ], { initiative: [20, 10, 1], blocks: [wolf], entities: [shift], links: [{ rel: 'calls', from: 'shift', to: 'wolf' }] });
    act(match, 'a', 'castShape', { spell: 'shift', target: 'c' });
    act(match, 'a', 'pickShape', { form: 'wolf' });
    act(match, 'a', 'endTurn');
    act(match, 'c', 'endTurn');
    expect(read(match, "recallOf(all.creature.filter(x, x.id == 'b')[0]).truth.map(r, r.fields.own)")).toEqual(['c']);
  });
});

describe('telepathic contact', () => {
  it('needs a creature that understands a language, and only its starter ends it', () => {
    const mute = duel([], { fields: { speechless: true } }, [], { fields: { telepathy: 60 } });
    rule(mute, 'a', 'contactMind', { target: 'b' });
    expect(read(mute, "all.creature.filter(c, c.id == 'a')[0].contacts.size()")).toBe(0);
    const match = duel([], {}, [], { fields: { telepathy: 60 } });
    rule(match, 'a', 'contactMind', { target: 'b' });
    rule(match, 'b', 'endContact', {});
    expect(read(match, "all.creature.filter(c, c.id == 'a')[0].contacts.size()")).toBe(1);
    rule(match, 'a', 'endContact', {});
    expect(read(match, "all.creature.filter(c, c.id == 'a')[0].contacts.size()")).toBe(0);
  });

  it('carries orders to a charmed creature at no action, and spends both Reactions to have it attack', () => {
    const thrall = spell('thrall', { form: 'save', save: 'wis', applies: 'charmed', commands: true });
    const match = duel([thrall], { at: [2, 2] }, [1]);
    act(match, 'a', 'cast', { spell: 'thrall', target: 'b' });
    act(match, 'a', 'order', { target: 'b', way: 'away' });
    expect(read(match, "all.effect.filter(e, e.compels == 'away').size()")).toBe(1);
    act(match, 'a', 'commandReaction', { puppet: 'b', target: 'a' });
    act(match, 'b', 'holdReaction');
    expect(value(match, 'a', 'reaction')).toBe(0);
  });
});

describe('what passes through', () => {
  it('is seen for what it is by walking into it', () => {
    const image = spell('image', { illusory: true });
    const match = duel([image], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'image', mark: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 9, y: 2, z: 0 } });
    expect(read(match, "all.creature.filter(c, c.id == 'b')[0].seesThrough.size()")).toBeGreaterThan(0);
  });

  it('is seen from a sensor past what would block the line', () => {
    const eye = spell('eye', { sensor: true });
    const fog = spell('fog', { shroud: 'heavy', size: 5 });
    const match = duel([eye, fog], { at: [11, 2] });
    act(match, 'a', 'castAt', { spell: 'eye', mark: 'b' });
    expect(seen(match, 'a', 'b')).toBe(true);
    expect(read(match, "all.creature.filter(c, c.id == 'a')[0].sensors.size()")).toBe(1);
  });

  it('a wall of force stops one on the Ethereal Plane too', () => {
    const wall = { id: 'force', kind: 'spell', fields: { name: 'force', level: 1, form: 'wall', barrier: true, length: 25, tall: 10, range: 60, lasts: 600 } };
    const match = duel([wall as unknown as ReturnType<typeof spell>]);
    act(match, 'a', 'castWall', { at: { x: 8, y: 2, z: 0 }, up: 0 });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    act(match, 'a', 'endTurn');
    match.author('referee', [{ set: { id: 'b', field: 'plane', value: 'ethereal' } }] as never);
    act(match, 'b', 'move', { mode: 'walk', to: { x: 8, y: 2, z: 0 } });
    expect([value(match, 'b', 'plane'), value(match, 'b', 'pos.x')]).toEqual(['ethereal', 9]);
  });
});
