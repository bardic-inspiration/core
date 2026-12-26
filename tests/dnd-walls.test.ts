// Walls and barriers (SRD 5.2): a wall fills the cells its caster chooses, what it is made of decides what it stops, and
// one with Hit Points can be broken. Each test names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import { read as readState } from './helpers.ts';
import { rule, table, value, type Who } from './dnd-table.ts';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'wall', range: 60, lasts: 600, length: 25, tall: 10, ...more } });

const stone = spell('stone', { leaves: 'rock', wallHp: 30, wallAc: 15 });
const force = spell('force', { barrier: true });
const fire = spell('fire', { shroud: 'heavy', onAppear: true, dice: 2, die: 8, save: 'dex', half: true, damageType: 'fire' });

/** `a` casts from the west, `b` stands six squares east of it. */
function duel(one: ReturnType<typeof spell>, more: Partial<Who> = {}, rolls: number[] = []): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: [one.id], fields: { castsAs: 9 } },
    { id: 'b', side: 'blue', at: [7, 2], ...more },
  ], { initiative: [20, 1], entities: [one], rolls });
}
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const cast = (match: Match, params: Record<string, unknown>) => {
  match.advance();
  rollSaves(match);
  const { run, side, ...aim } = params;
  choose(match, 'a', 'castWall', { ...aim, up: 0 });
  match.advance();
  choose(match, 'a', 'runWall', { run, side });
  match.advance();
  rollSaves(match);
};

describe('walls', () => {
  it('fills the cells its caster chooses, up to its length and height, and takes them up again', () => {
    const match = duel(stone);
    cast(match, { spell: 'stone', at: { x: 6, y: 2, z: 0 }, run: 'south', side: 1 });
    expect(read(match, 'all.ongoing[0].cells.size()')).toBe(10);
    for (const y of [0, 1, 2, 3, 4]) expect(read(match, `cellAt(cell(6, ${y}, 1)).terrain`)).toBe('rock');
    rule(match, 'a', 'dismiss', { which: read(match, 'all.ongoing[0].id') });
    expect(read(match, 'cellAt(cell(6, 2, 0)).terrain')).toBe('open');
  });

  it('pushes a creature it cuts through to the side its caster chooses', () => {
    for (const [side, x] of [[1, 8], [-1, 6]] as const) {
      const match = duel(stone);
      cast(match, { spell: 'stone', at: { x: 7, y: 2, z: 0 }, run: 'south', side });
      expect(value(match, 'b', 'pos.x')).toBe(x);
    }
  });

  it('is an object for every 10 feet, with an Armor Class and Hit Points, and breaks to leave a gap', () => {
    const match = duel(stone, {}, [20]);
    cast(match, { spell: 'stone', at: { x: 6, y: 2, z: 0 }, run: 'south', side: 1 });
    expect(read(match, 'all.thing.map(t, t.hp)')).toEqual([30, 30, 30]);
    const part = read(match, 'all.thing.filter(t, cell(6, 0, 0) in t.span)[0].id');
    expect(read(match, `all.thing.filter(t, t.id == '${part}')[0].armorClass`)).toBe(15);
    rule(match, 'a', 'attackThing', { thing: part, amount: 30, damageType: 'bludgeoning' });
    expect(read(match, 'cellAt(cell(6, 0, 0)).terrain')).toBe('open');
    expect(read(match, 'cellAt(cell(6, 2, 0)).terrain')).toBe('rock');
  });

  it('is over once its last section is broken', () => {
    const match = duel({ ...stone, fields: { ...stone.fields, length: 10 } }, {}, [20]);
    cast(match, { spell: 'stone', at: { x: 6, y: 2, z: 0 }, run: 'south', side: 1 });
    expect(read(match, 'all.thing.size()')).toBe(1);
    rule(match, 'a', 'attackThing', { thing: read(match, 'all.thing[0].id'), amount: 30, damageType: 'bludgeoning' });
    expect(read(match, '[all.thing.size(), all.ongoing.size()]')).toEqual([0, 0]);
    expect(read(match, 'cellAt(cell(6, 2, 0)).terrain')).toBe('open');
  });

  it('a wall of force is seen through, but stops movement, attacks and areas', () => {
    const match = duel(force);
    cast(match, { spell: 'force', at: { x: 6, y: 2, z: 0 }, run: 'south', side: 1 });
    expect(read(match, 'cellAt(cell(6, 2, 0)).barrier')).toBe(true);
    expect(read(match, 'walledStep(cell(7, 2, 0), cell(6, 2, 0), 1)')).toBe(true);
    expect(read(match, 'lineOfSight(cell(1, 2, 0), cell(7, 2, 0))')).toBe(true);
    expect(read(match, 'cutOff(cell(1, 2, 0), 1, cell(7, 2, 0), 1)')).toBe(true);
  });

  it('affects a creature in it as it appears', () => {
    const match = duel(fire, {}, [4, 4, 5]);
    cast(match, { spell: 'fire', at: { x: 7, y: 2, z: 0 }, run: 'south', side: 1 });
    expect(value(match, 'b', 'hp')).toBe(14);
    expect(read(match, 'cellAt(cell(7, 2, 0)).obscure')).toBe('heavy');
  });
});

describe('barriers', () => {
  const globe = { id: 'globe', kind: 'spell', fields: { name: 'globe', level: 1, form: 'area', shape: 'sphere', size: 5, range: 60, lasts: 60, screens: 5 } };
  const dart = { id: 'dart', kind: 'spell', fields: { name: 'dart', level: 0, form: 'save', range: 120, die: 6, dice: 1, save: 'con' } };

  it('screens a spell cast from outside an area at what is inside it', () => {
    const match = table([
      { id: 'b', side: 'blue', at: [7, 2], knows: ['globe'], fields: { castsAs: 9 } },
      { id: 'a', side: 'red', at: [1, 2], knows: ['dart'], fields: { castsAs: 9 } },
    ], { initiative: [20, 1], entities: [globe, dart], rolls: [1, 4] });
    match.advance();
    choose(match, 'b', 'castAt', { spell: 'globe', mark: 'b' });
    choose(match, 'b', 'endTurn');
    choose(match, 'a', 'cast', { spell: 'dart', target: 'b' });
    match.advance();
    rollSaves(match);
    expect(value(match, 'b', 'hp')).toBe(22);
  });

  it('keeps teleports from crossing into or out of a sealed area', () => {
    const ward = spell('ward', { form: 'wall', ring: 20, seals: true });
    const hop = { id: 'hop', kind: 'spell', fields: { name: 'hop', level: 0, form: 'step', range: 60, time: 'bonus' } };
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['ward', 'hop'], fields: { castsAs: 9 } },
      { id: 'b', side: 'blue', at: [7, 2] },
    ], { initiative: [20, 1], entities: [ward, hop] });
    cast(match, { spell: 'ward', at: { x: 7, y: 2, z: 0 }, run: 'ring', side: 1 });
    expect(read(match, 'cellAt(cell(5, 0, 0)).sealed')).toBe(true);
    choose(match, 'a', 'castStep', { spell: 'hop', to: { x: 5, y: 0, z: 0 } });
    match.advance();
    expect(read(match, `cellAt(cell(${value(match, 'a', 'pos.x')}, ${value(match, 'a', 'pos.y')}, 0)).sealed`)).toBe(false);
  });
});
