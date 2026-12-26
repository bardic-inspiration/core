// What lasting areas and walls leave behind (SRD 5.2): the ground a cell has is the map's, what play has made of it, and
// what lies on it now, whatever order areas end, move or break in. Also an area or wall that ends its own casting.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { fields, rule, table, value, withModule, type Table, type Who } from './dnd-table.ts';
import { act as step, duel as castingDuel, passTurn } from './dnd-spells-5.ts';

const painted = withModule({
  requires: ['core', 'combat'],
  intents: {
    paint: {
      actor: 'creature',
      params: {
        at: { type: 'cell', in: 'cellsWithin(reports.me[0].fields.pos, 200)' },
        terrain: { type: 'terrain', in: "['open', 'ladder']" },
      },
      effects: [{ at: 'at', set: { terrain: 'terrain' } }],
    },
    perch: {
      actor: 'creature',
      params: { at: { type: 'cell', in: 'cellsWithin(reports.me[0].fields.pos, 200)' } },
      effects: [{ set: { 'actor.pos': 'at' } }],
    },
    cling: { actor: 'creature', effects: [{ set: { 'actor.hold': "'climbing'" } }] },
  },
});

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, range: 60, lasts: 600, form: 'area', shape: 'sphere', size: 5, ...more } });
const wall = (id: string, more: Record<string, unknown> = {}) =>
  spell(id, { form: 'wall', length: 25, tall: 10, ...more });

const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const cell = (x: number, y: number, z = 0) => ({ x, y, z });
const ground = (match: Match, x: number, y: number, layer: string, z = 0) => read(match, `cellAt(cell(${x}, ${y}, ${z})).${layer}`);
const works = (match: Match): string[] => read(match, 'all.ongoing.map(w, w.spell.id)');

/** `a` knows `spells` and goes first; `b` stands far to the east. */
function duel(spells: ReturnType<typeof spell>[], more: Table = {}, who: Partial<Who> = {}, a: Partial<Who> = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells.map((one) => one.id), ...a, fields: { castsAs: 9, hp: 22, ...a.fields } },
    { id: 'b', side: 'blue', at: [12, 2], ...who },
  ], { initiative: [20, 1], reg: painted, entities: spells, space: { width: 16, height: 5, levels: 8 }, ...more });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
/** `a` casts an area at `b`, or at itself, and takes its turns until the next one. */
const place = (match: Match, id: string, mark = 'b') => act(match, 'a', 'castAt', { spell: id, mark });
const next = (match: Match) => {
  act(match, 'a', 'endTurn');
  act(match, 'b', 'endTurn');
};
const dismiss = (match: Match, id: string) =>
  rule(match, 'a', 'dismiss', { which: read(match, `all.ongoing.filter(w, w.spell.id == '${id}')[0].id`) });
const raise = (match: Match, id: string, x: number, run = 'south', up = 0) => {
  act(match, 'a', 'castWall', { spell: id, at: cell(x, 2), up });
  act(match, 'a', 'runWall', { run, side: 1 });
};

describe('the ground under lasting areas', () => {
  const fog = (id: string, more: Record<string, unknown> = {}) => spell(id, { shroud: 'heavy', ...more });

  it('clears when the areas on it have ended, in either order', () => {
    for (const order of [['one', 'two'], ['two', 'one']]) {
      const match = duel([fog('one'), fog('two')]);
      place(match, 'one');
      next(match);
      place(match, 'two');
      dismiss(match, order[0]);
      expect(ground(match, 12, 2, 'obscure')).toBe('heavy');
      dismiss(match, order[1]);
      expect(ground(match, 12, 2, 'obscure')).toBe('none');
    }
  });

  it('keeps what was built inside meanwhile', () => {
    const match = duel([fog('one', { leaves: 'difficult' })]);
    place(match, 'one');
    rule(match, 'a', 'paint', { at: cell(12, 2), terrain: 'ladder' });
    dismiss(match, 'one');
    expect([ground(match, 12, 2, 'terrain'), ground(match, 12, 2, 'obscure')]).toEqual(['ladder', 'none']);
  });

  it('keeps every layer the map had', () => {
    const had = { sunlit: true, drag: 1, sealed: true, gloom: true, barrier: false, light: 'dim', obscure: 'light' };
    const match = duel([spell('one', { sunlight: true, drag: 3, seals: true, gloom: true, illumines: true, shroud: 'heavy' })], {
      space: { width: 16, height: 5, levels: 4, cells: [{ at: [12, 2, 0], ...had }] },
    });
    place(match, 'one');
    expect([ground(match, 12, 2, 'obscure'), ground(match, 12, 2, 'light')]).toEqual(['heavy', 'bright']);
    dismiss(match, 'one');
    for (const [layer, was] of Object.entries(had)) expect([layer, ground(match, 12, 2, layer)]).toEqual([layer, was]);
  });

  it('keeps a barrier the map had', () => {
    const match = duel([spell('one', { barrier: true })], { space: { width: 16, height: 5, levels: 4, cells: [{ at: [12, 2, 0], barrier: true }] } });
    place(match, 'one');
    dismiss(match, 'one');
    expect(ground(match, 12, 2, 'barrier')).toBe(true);
  });

  it('ends what lasts only inside an area once the area leaves', () => {
    const match = duel([spell('one', { save: 'dex', applies: 'blinded', whileInside: true, moveFeet: 30, moveTime: 'bonus' })], { rolls: [1] });
    place(match, 'one');
    expect(value(match, 'b', 'conditions')).toContain('blinded');
    next(match);
    act(match, 'a', 'moveSpell', { to: cell(7, 2) });
    expect(value(match, 'b', 'conditions')).not.toContain('blinded');
  });

  it('fills the whole height of a Cylinder', () => {
    const match = duel([spell('one', { shape: 'cylinder', size: 5, height: 30, shroud: 'heavy' })]);
    place(match, 'one');
    expect([5, 6].map((z) => ground(match, 12, 2, 'obscure', z))).toEqual(['heavy', 'none']);
  });
});

describe('walls', () => {
  const stone = wall('stone', { leaves: 'rock', wallHp: 30, wallAc: 15 });

  it('offers no height above the map', () => {
    const match = duel([stone], { space: { width: 16, height: 5, levels: 4 } });
    choose(match, 'a', 'castWall');
    match.advance();
    const ups = match.request().options.filter((o) => o.intent === 'placeAt').map((o) => o.ranges!.up.max);
    expect(new Set(ups)).toEqual(new Set([15]));
  });

  const breakPart = (match: Match, at: string) => {
    const part = read(match, `all.thing.filter(t, ${at} in t.span)[0].id`);
    rule(match, 'a', 'attackThing', { thing: part, amount: 30, damageType: 'bludgeoning' });
  };

  it('breaks one section alone, and drops no one who stands on the others', () => {
    const match = duel([stone], { rolls: [20] }, { at: [9, 4] });
    raise(match, 'stone', 6);
    // Up it gets, on top of the wall's far end.
    rule(match, 'b', 'perch', { at: cell(6, 4, 2) });
    breakPart(match, 'cell(6, 0, 0)');
    expect([ground(match, 6, 0, 'terrain'), ground(match, 6, 4, 'terrain')]).toEqual(['open', 'rock']);
    expect(fields(match, 'b').pos.z).toBe(2);
  });

  it('leaves one gap where one section of a ring breaks', () => {
    const ring = wall('ring', { leaves: 'rock', wallHp: 30, wallAc: 15, ring: 20 });
    const match = duel([ring], {}, {}, { at: [2, 2] });
    raise(match, 'ring', 6, 'ring');
    const around = read(match, 'all.thing.map(t, t.span.filter(p, p.z == 0))') as { x: number; y: number }[][];
    for (const [one, two] of around) expect(Math.max(Math.abs(one.x - two.x), Math.abs(one.y - two.y))).toBeLessThanOrEqual(1);
  });
});

describe('an area that ends its own casting', () => {
  /** Damage breaks Concentration on a failed save: `rolls` are the damage, then a 1 for each save. */
  const hurtful = { concentration: true, save: 'dex', dice: 1, die: 8, damageType: 'fire' };

  it('as its caster starts a turn in it', () => {
    const match = duel([spell('one', { ...hurtful, onAppear: false, triggers: ['startTurn'] })], { rolls: [8, 1, 1] }, {}, { at: [1, 2] });
    place(match, 'one', 'a');
    next(match);
    expect(works(match)).toEqual([]);
  });

  it('as its caster moves it onto itself', () => {
    const match = duel([spell('one', { ...hurtful, onAppear: false, triggers: ['moved'], moveFeet: 60, moveTime: 'bonus' })], { rolls: [8, 1, 1] });
    place(match, 'one');
    next(match);
    act(match, 'a', 'moveSpell', { to: cell(1, 2) });
    expect(works(match)).toEqual([]);
  });

  it('as a wall appears on its caster', () => {
    const match = duel([wall('one', { ...hurtful, onAppear: true, lingerTypes: ['cold'] })], { rolls: [8, 1, 1] });
    act(match, 'a', 'castWall', { spell: 'one', at: cell(1, 2), up: 0 });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    expect(works(match)).toEqual([]);
  });

  it('once, when its caster stood on it and falls', () => {
    const match = duel([wall('one', { concentration: true, leaves: 'rock' })], { rolls: Array(20).fill(1) });
    raise(match, 'one', 6);
    rule(match, 'a', 'perch', { at: cell(6, 2, 2) });
    dismiss(match, 'one');
    rollSaves(match);
    const ended = match.log.filter((event) => event.t === 'signal' && event.name === 'spell.ended');
    expect([works(match), ended.length, match.state.game.ongoings, value(match, 'a', 'pos.z'), fields(match, 'a').hp]).toEqual([[], 1, 0, 0, 21]);
  });

  it('once, when its caster climbed it and falls', () => {
    const match = duel([wall('one', { concentration: true, leaves: 'rock' })], { rolls: Array(20).fill(1) });
    raise(match, 'one', 6);
    rule(match, 'a', 'cling');
    rule(match, 'a', 'perch', { at: cell(5, 2, 3) });
    dismiss(match, 'one');
    rollSaves(match);
    const ended = match.log.filter((event) => event.t === 'signal' && event.name === 'spell.ended');
    expect([works(match), ended.length, match.state.game.ongoings, value(match, 'a', 'pos.z'), fields(match, 'a').hp]).toEqual([[], 1, 0, 0, 21]);
  });

  it('as its caster starts a turn in its own burning web', () => {
    const web = spell('one', { concentration: true, burns: true, leaves: 'difficult', shape: 'cube', size: 10 });
    const match = duel([web], { rolls: [20, 20, 4, 4, 1] });
    place(match, 'one', 'a');
    rule(match, 'a', 'hurt', { amount: 1, damageType: 'fire' });
    rollSaves(match);
    next(match);
    expect(works(match)).toEqual([]);
  });

  it('as its own Tsunami strikes its caster', () => {
    const match = castingDuel(['tsunami'], Array(60).fill(1), { at: [6, 4] }, { at: [1, 4], fields: { castsAs: 17 } }, { reg: painted, space: { width: 60, height: 9, levels: 4 } });
    const round = () => ['a', 'b'].forEach((seat) => passTurn(match, seat));
    step(match, 'a', 'beginCast', { spell: 'tsunami' });
    for (let i = 0; i < 9; i++) {
      round();
      step(match, 'a', 'keepCasting', {});
    }
    round();
    step(match, 'a', 'raiseTsunami', { spell: 'tsunami', way: 'east', cells: 2 });
    // Into the path of its own wave.
    rule(match, 'a', 'perch', { at: cell(16, 4) });
    round();
    expect(works(match)).toEqual([]);
  });
});
