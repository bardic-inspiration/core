// The walls from Wall of Fire to Wind Wall (SRD 5.2), with the dice given. Each test names the rule units it covers in
// the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { read, rollSaves } from './helpers.ts';
import { act, duel, fields, lost, passTurn, spellEntities } from './dnd-spells-5.ts';
import { rule, signals, table } from './dnd-table.ts';

const state = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, path);
/** Casts a wall whose middle is at `at`, running the way and to the side given. */
function raise(match: Match, spell: string, at: [number, number], run: string, side?: number): void {
  act(match, 'a', 'castWall', { spell, at: { x: at[0], y: at[1], z: 0 }, up: 0 });
  act(match, 'a', 'runWall', side === undefined ? { run } : { run, side });
}
const wide = { width: 16, height: 9, levels: 4 };

describe('Wall of Fire', () => {
  const fire = (side: number, rolls: number[] = [], hitDice = 4) => {
    const match = duel(['wall-of-fire'], rolls, { at: [10, 4], fields: { hitDice } }, { at: [1, 4], fields: { castsAs: 9 } }, { space: wide });
    raise(match, 'wall-of-fire', [8, 4], 'south', side);
    passTurn(match, 'a');
    return match;
  };
  it('burns those who end a turn within 10 feet of the side chosen, and none on the other', () => {
    // The wall runs south at x 8, and b stands 10 feet to its east.
    const east = fire(1, [3, 3, 3, 3, 3, 1]);
    passTurn(east, 'b');
    const west = fire(-1, [3, 3, 3, 3, 3, 1]);
    passTurn(west, 'b');
    expect([lost(east, 'b'), lost(west, 'b')]).toEqual([15, 0]);
  });

  it('gives a save as it appears, and none after', () => {
    // A save would halve the damage. None is asked for, though a 20 waits.
    const match = fire(1, [3, 3, 3, 3, 3, 20]);
    passTurn(match, 'b');
    expect([lost(match, 'b'), signals(match, 'save.rolled').filter((s) => s.creature === 'b').length]).toEqual([15, 0]);
  });

  // It runs with its side to the west, so nothing but the wall itself burns b, who starts two squares east of it.
  const walk = (match: Match, ...xs: number[]) => xs.forEach((x) => act(match, 'b', 'move', { to: { x, y: 4, z: 0 } }));
  it('burns one that comes into it and again as that one ends its turn there', () => {
    const match = fire(-1, Array(10).fill(3), 20);
    walk(match, 9, 8);
    expect(lost(match, 'b')).toBe(15);
    passTurn(match, 'b');
    expect(lost(match, 'b')).toBe(30);
  });

  it('burns one that comes into it twice on a turn only the first time', () => {
    const match = fire(-1, Array(10).fill(3), 20);
    walk(match, 9, 8, 9, 8);
    expect(lost(match, 'b')).toBe(15);
  });

  it('is opaque', () => {
    const match = fire(1);
    expect(state(match, 'cellAt(cell(8, 4, 0)).obscure')).toBe('heavy');
  });
});

describe('Wall of Force', () => {
  it('takes no damage, is not dispelled, and Disintegrate destroys it', () => {
    const disintegrate = { id: 'disintegrate', kind: 'spell', fields: { name: 'disintegrate', level: 6, form: 'save', save: 'dex' } };
    const match = duel(['wall-of-force'], [], { at: [10, 4], knows: ['disintegrate'] }, { at: [1, 4], fields: { castsAs: 9 } }, { space: wide, entities: [...[disintegrate]] });
    raise(match, 'wall-of-force', [8, 4], 'south', 1);
    expect([state(match, 'all.thing.size()'), state(match, "all.spell.filter(s, s.id == 'wall-of-force')[0].undispellable")]).toEqual([0, true]);
    rule(match, 'b', 'disintegrateWall', { which: state(match, 'all.ongoing[0].id') });
    expect(state(match, 'all.ongoing.size()')).toBe(0);
  });
});

describe('Wall of Ice', () => {
  it('leaves frigid air where a section is destroyed, which hurts who moves through it', () => {
    const match = duel(['wall-of-ice'], [20, 1, 3, 3, 3, 3, 3], { at: [10, 4] }, { at: [1, 4], fields: { castsAs: 11 } }, { space: wide });
    raise(match, 'wall-of-ice', [8, 4], 'south', 1);
    const panel = state(match, 'all.thing.filter(t, t.span.exists(p, p == cell(8, 4, 0)))[0].id');
    rule(match, 'a', 'attackThing', { thing: panel, amount: 30, damageType: 'fire' });
    passTurn(match, 'a');
    act(match, 'b', 'move', { to: { x: 9, y: 4, z: 0 }, mode: 'walk' });
    act(match, 'b', 'move', { to: { x: 8, y: 4, z: 0 }, mode: 'walk' });
    expect(lost(match, 'b')).toBe(15);
  });
});

describe('Wall of Stone', () => {
  it('has 30 Hit Points for each of the 6 inches of a panel', () => {
    const match = duel(['wall-of-stone'], [], { at: [14, 4] }, { at: [1, 4], fields: { castsAs: 9 } }, { space: wide });
    raise(match, 'wall-of-stone', [8, 4], 'south', 1);
    expect(state(match, 'all.thing.map(t, t.hp)[0]')).toBe(180);
  });

  it('lets one it surrounds save to use its Reaction and step out', () => {
    const match = duel(['wall-of-stone'], [20], { at: [8, 4] }, { at: [1, 4], fields: { castsAs: 9 } }, { space: wide });
    raise(match, 'wall-of-stone', [8, 4], 'ring', 1);
    expect([fields(match, 'b').reaction, Math.max(Math.abs(fields(match, 'b').pos.x - 8), Math.abs(fields(match, 'b').pos.y - 4)) > 2]).toEqual([0, true]);
  });
});

describe('Wall of Thorns', () => {
  it('blocks sight, and takes four times the movement to cross', () => {
    const match = duel(['wall-of-thorns'], [], { at: [10, 4] }, { at: [1, 4], fields: { castsAs: 11 } }, { space: wide });
    raise(match, 'wall-of-thorns', [8, 4], 'south');
    expect([state(match, 'cellAt(cell(8, 4, 0)).obscure'), state(match, 'cellAt(cell(8, 4, 0)).drag'), state(match, 'cellAt(cell(8, 4, 0)).terrain')]).toEqual(['heavy', 2, 'difficult']);
  });
});

describe('how high a Wall of Thorns stands', () => {
  it('is 10 feet along a line and 20 feet around a ring', () => {
    const height = (run: string) => {
      const match = duel(['wall-of-thorns'], [], { at: [14, 4] }, { at: [1, 4], fields: { castsAs: 11 } }, { space: { ...wide, levels: 6 } });
      raise(match, 'wall-of-thorns', [8, 4], run);
      return Math.max(...state(match, 'all.ongoing[0].cells').map((c: { z: number }) => c.z)) + 1;
    };
    expect([height('south'), height('ring')]).toEqual([2, 4]);
  });
});

describe('Dispel Magic aimed at a wall', () => {
  it('ends one of solid ice or stone, with a check or a slot of its level', () => {
    for (const [wall, level] of [['wall-of-ice', 7], ['wall-of-stone', 6]] as const) {
      const match = duel([wall, 'dispel-magic'], [], { at: [14, 4] }, { at: [1, 4], fields: { castsAs: 17 } }, { space: wide });
      raise(match, wall, [8, 4], 'south', 1);
      passTurn(match, 'a');
      passTurn(match, 'b');
      act(match, 'a', 'castDispelArea', { spell: 'dispel-magic', slot: level, at: { x: 8, y: 4, z: 0 } });
      expect(state(match, 'all.ongoing.size()')).toBe(0);
    }
  });
});

describe('Wind Wall', () => {
  const windy = () => {
    return duel(['wind-wall'], [], { at: [10, 4], wields: ['bow'] }, { at: [1, 4], fields: { castsAs: 5 } }, { space: wide });
  };
  it('deflects ordinary projectiles at targets behind it', () => {
    const match = windy();
    raise(match, 'wind-wall', [6, 4], 'south');
    passTurn(match, 'a');
    act(match, 'b', 'attack', { target: 'a' });
    expect(lost(match, 'a')).toBe(0);
  });

  it('holds back fog and other gases, and ends what reaches it', () => {
    const fog = { id: 'fog', kind: 'spell', fields: { name: 'fog', level: 1, form: 'area', shape: 'sphere', size: 10, range: 120, shroud: 'heavy', disperses: true, onAppear: false, lasts: 60 } };
    const match = table([
      { id: 'a', side: 'red', at: [1, 4], knows: ['wind-wall'], fields: { castsAs: 5, noMaterial: true } },
      { id: 'b', side: 'blue', at: [10, 4], knows: ['fog'], fields: { castsAs: 3 } },
    ], { initiative: [1, 20], entities: [fog, ...spellEntities(['wind-wall'])], space: wide });
    act(match, 'b', 'castAt', { spell: 'fog', mark: 'b' });
    passTurn(match, 'b');
    raise(match, 'wind-wall', [8, 4], 'south');
    rollSaves(match);
    expect(state(match, "all.ongoing.exists(w, w.spell.id == 'fog')")).toBe(false);
  });

  it('bars small flyers and gaseous creatures from passing', () => {
    const match = duel(['wind-wall'], [], { at: [7, 4, 1], fields: { side: 'blue', size: 'small', flySpeed: 30, hold: 'flying' } }, { at: [1, 4], fields: { castsAs: 5 } }, { space: wide });
    raise(match, 'wind-wall', [6, 4], 'south');
    passTurn(match, 'a');
    act(match, 'b', 'move', { to: { x: 6, y: 4, z: 1 }, mode: 'fly' });
    expect(fields(match, 'b').pos.x).toBe(7);
  });
});
