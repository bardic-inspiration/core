// The spells from Mending to Shillelagh that change ground, planes and senses (SRD 5.2). Each test names the rule units
// it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { read, rollSaves } from './helpers.ts';
import { act, at, duel, has, costly, used } from './dnd-spells-4.ts';
import { fields, offers, rule, table, value, type Who, type Table } from './dnd-table.ts';

const cell = (x: number, y = 2, z = 0) => ({ x, y, z });
const ask = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, path);
const terrain = (match: Match, x: number, y = 2, z = 0) => ask(match, `cellAt(cell(${x}, ${y}, ${z})).terrain`);
const creature = (id: string) => `all.creature.filter(c, c.id == '${id}')[0]`;
const thing = (id: string, x: number) => ({ id, kind: 'thing', fields: { name: id, material: 'wood', lies: [[x, 2, 0]] } });
const ongoing = (match: Match) => Object.entries(match.state.entities).filter(([id]) => id.startsWith('ongoing')).map(([, e]: any) => e.fields);

/** `a` casts and `b` is six squares off, on a space of `rows`, or open ground. */
function scene(spells: string[], rolls: number[] = [], more: Table = {}, b: Partial<Who> = {}): Match {
  return table(
    [{ id: 'a', side: 'red', at: [1, 2], knows: spells, fields: { castsAs: 20, noMaterial: true } }, { id: 'b', side: 'blue', at: at(6), ...b }],
    { initiative: [20, 1], rolls, ...more, entities: [...used(spells), ...costly(spells).items, ...(more.entities ?? [])], links: [...costly(spells).links, ...(more.links ?? [])] },
  );
}
/** Open ground with a wall of rock along `x` = 3 and rows `y` 0 to 4. */
const walled = { legend: { '.': {}, '#': { terrain: 'rock', levels: 4 }, e: { terrain: 'earth' }, d: { terrain: 'difficult' } }, levels: 4, rows: [Array(5).fill('...####........')] };

describe('Mirage Arcane', () => {
  it('has terrain that can be Difficult where there was clear ground', () => {
    const match = scene(['mirage-arcane-hinder']);
    act(match, 'a', 'castAt', { spell: 'mirage-arcane-hinder', mark: 'b' });
    expect(terrain(match, 6)).toBe('difficult');
  });

  it('takes away Difficult Terrain until it ends', () => {
    const match = scene(['mirage-arcane-smooth'], [], { space: { legend: { '.': {}, d: { terrain: 'difficult' } }, levels: 1, rows: [Array(5).fill('......ddd......')] } });
    act(match, 'a', 'castAt', { spell: 'mirage-arcane-smooth', mark: 'b' });
    expect(terrain(match, 6)).toBe('open');
    rule(match, 'a', 'advanceTime', { seconds: 864000 });
    expect(terrain(match, 6)).toBe('difficult');
  });

  it('still acts on a creature with Truesight', () => {
    const match = scene(['mirage-arcane-hinder'], [], {}, { fields: { truesight: 120 } });
    act(match, 'a', 'castAt', { spell: 'mirage-arcane-hinder', mark: 'b' });
    expect(terrain(match, 7)).toBe('difficult');
    expect(value(match, 'b', 'curTruesight')).toBe(120);
  });
});

describe('Move Earth', () => {
  const cast = () => {
    const match = scene(['move-earth'], [], { space: { legend: { '.': {}, e: { terrain: 'earth' } }, levels: 1, rows: [Array(5).fill('..........eee..')] } }, { at: [8, 2] });
    act(match, 'a', 'castMoveEarth', { spell: 'move-earth' });
    return match;
  };

  it('reshapes dirt in an area 40 feet across', () => {
    const match = cast();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'shapeEarth', { at: 'b', way: 'lower' });
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    expect(terrain(match, 10)).toBe('open');
  });

  it('takes 10 minutes to change, and another area may follow', () => {
    const match = cast();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'shapeEarth', { at: 'b', way: 'raise' });
    rule(match, 'a', 'advanceTime', { seconds: 300 });
    expect(terrain(match, 4)).toBe('open');
    rule(match, 'a', 'advanceTime', { seconds: 300 });
    expect(terrain(match, 4)).toBe('earth');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(offers(match)).toContain('shapeEarth');
  });
});

describe('Passwall', () => {
  const cast = () => {
    const match = scene(['passwall'], [], { space: walled }, { at: [12, 2] });
    act(match, 'a', 'castPasswall', { spell: 'passwall', way: 'east' });
    return match;
  };

  it('opens a passage through stone', () => {
    const match = cast();
    expect([3, 4, 5, 6].map((x) => terrain(match, x))).toEqual(['open', 'open', 'open', 'open']);
  });

  it('ejects whoever is in it when it closes', () => {
    const match = cast();
    act(match, 'a', 'move', { mode: 'walk', to: cell(2) });
    act(match, 'a', 'move', { mode: 'walk', to: cell(3) });
    rule(match, 'a', 'advanceTime', { seconds: 3600 });
    expect(terrain(match, 3)).toBe('rock');
    expect(value(match, 'a', 'pos').x).toBe(1);
  });
});

describe('Plant Growth', () => {
  it('is instantaneous, so nothing dispels it', () => {
    const match = scene(['plant-growth', 'dispel-magic']);
    act(match, 'a', 'castAt', { spell: 'plant-growth', mark: 'a' });
    act(match, 'a', 'finishGrowth');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'castDispelArea', { spell: 'dispel-magic', at: cell(4) });
    expect(ask(match, 'cellAt(cell(4, 2, 0)).drag')).toBe(3);
  });

  it('slows no one that flies over it', () => {
    const match = scene(['plant-growth']);
    act(match, 'a', 'castAt', { spell: 'plant-growth', mark: 'a' });
    act(match, 'a', 'finishGrowth');
    expect([ask(match, 'cellAt(cell(4, 2, 0)).drag'), ask(match, 'cellAt(cell(4, 2, 1)).drag')]).toEqual([3, 0]);
  });

  it('makes each foot cost 4, with patches left out', () => {
    const match = scene(['plant-growth']);
    act(match, 'a', 'castAt', { spell: 'plant-growth', mark: 'a' });
    act(match, 'a', 'excludePlants', { at: 'b' });
    act(match, 'a', 'finishGrowth');
    expect(ask(match, 'cellAt(cell(2, 2, 0)).drag')).toBe(3);
    expect(ask(match, 'cellAt(cell(6, 2, 0)).drag')).toBe(0);
  });
});

describe('Private Sanctum', () => {
  const raise = () => {
    const match = scene(['private-sanctum', 'arcane-eye'], [], { space: { width: 60, height: 5, levels: 1 } });
    rule(match, 'a', 'beginCast', { spell: 'private-sanctum', rite: false, slot: 4, pool: 'slot', via: '' });
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    act(match, 'a', 'castAt', { spell: 'private-sanctum', mark: 'b' });
    return match;
  };

  it('surrounds its Cube with dark fog that blocks vision', () => {
    const match = raise();
    expect(ask(match, "range(60).exists(x, cellAt(cell(x, 2, 0)).obscure == 'heavy')")).toBe(true);
  });

  it('lets no Divination sensor appear inside it', () => {
    const match = raise();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    rule(match, 'a', 'advanceTime', { seconds: 0 });
    expect(match.log.some((e: any) => e.t === 'signal' && e.name === 'spell.placed')).toBe(true);
    act(match, 'a', 'castAt', { spell: 'arcane-eye', mark: 'b' });
    expect(ongoing(match).map((w) => w.spell)).toEqual(['private-sanctum']);
  });

  it('grows its Cube by 100 feet a slot level above 4', () => {
    expect(ask(raise(), `all.spell.filter(s, s.id == 'private-sanctum')[0].sizePerLevel`)).toBe(100);
  });
});

describe('Moonbeam', () => {
  it('reverts a shape-shifted creature that fails, which cannot shift again while in it', () => {
    const match = scene(['moonbeam'], [1, 1, 1], { entities: used(['polymorph']) }, { knows: [] });
    rule(match, 'b', 'assumeShape', { form: 'wolf-stats', keeps: 'polymorph', temporary: 11, lasts: 0 });
    expect(value(match, 'b', 'shaped')).toBe(true);
    act(match, 'a', 'castAt', { spell: 'moonbeam', mark: 'b' });
    expect(value(match, 'b', 'shaped')).toBe(false);
    rule(match, 'b', 'assumeShape', { form: 'wolf-stats', keeps: 'polymorph', temporary: 11, lasts: 0 });
    expect(value(match, 'b', 'shaped')).toBe(false);
  });
});

describe('Mislead', () => {
  const cast = () => {
    const match = scene(['mislead']);
    act(match, 'a', 'cast', { spell: 'mislead', target: 'a' });
    return match;
  };

  it('turns the caster Invisible as a double appears, which outlasts the invisibility', () => {
    const match = cast();
    expect(has(match, 'a')).toContain('invisible');
    expect(ask(match, 'cellAt(cell(1, 2, 0)).image')).toBe(1);
    rule(match, 'a', 'advanceTime', { seconds: 6 });
    expect(value(match, 'a', 'concentrating')).toBe(true);
  });

  it('moves the double up to twice the caster’s Speed with a Magic action', () => {
    const match = cast();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'moveDouble', { to: cell(13) });
    expect(ask(match, 'cellAt(cell(13, 2, 0)).image')).toBe(1);
    expect(ask(match, 'cellAt(cell(1, 2, 0)).image')).toBe(0);
  });
});

describe('Minor Illusion', () => {
  it('makes a still image within a 5-foot Cube', () => {
    const match = scene(['minor-illusion']);
    act(match, 'a', 'castAt', { spell: 'minor-illusion', mark: 'b' });
    expect(ask(match, 'cellAt(cell(6, 2, 0)).image')).toBe(1);
    expect(ask(match, 'cellAt(cell(7, 2, 0)).image')).toBe(0);
  });
});

describe('Programmed Illusion', () => {
  it('performs for 5 minutes when set off, and rearms after 10', () => {
    const match = scene(['programmed-illusion']);
    act(match, 'a', 'castAt', { spell: 'programmed-illusion', mark: 'b' });
    expect(ask(match, 'cellAt(cell(6, 2, 0)).image')).toBe(0);
    rule(match, 'a', 'setOffIllusion');
    expect(ask(match, 'cellAt(cell(6, 2, 0)).image')).toBe(1);
    rule(match, 'a', 'advanceTime', { seconds: 300 });
    expect(ask(match, 'cellAt(cell(6, 2, 0)).image')).toBe(0);
    rule(match, 'a', 'setOffIllusion');
    expect(ask(match, 'cellAt(cell(6, 2, 0)).image')).toBe(0);
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    rule(match, 'a', 'setOffIllusion');
    expect(ask(match, 'cellAt(cell(6, 2, 0)).image')).toBe(1);
  });
});

describe('Project Image', () => {
  const cast = () => {
    const match = scene(['project-image']);
    act(match, 'a', 'castAt', { spell: 'project-image', mark: 'b' });
    return match;
  };

  it('puts an intangible copy where the caster sees from', () => {
    const match = cast();
    expect(ask(match, 'cellAt(cell(6, 2, 0)).image')).toBe(1);
    expect(value(match, 'a', 'sensors')).toHaveLength(1);
  });

  it('ends when the copy takes damage', () => {
    const match = cast();
    rule(match, 'a', 'strikeCopy');
    expect(value(match, 'a', 'concentrating')).toBe(false);
  });
});

describe('Scrying', () => {
  const scry = (rolls: number[], known = 'firsthand', holding = 'nothing') => {
    const match = scene(['scrying'], rolls);
    rule(match, 'a', 'scry', { via: '', target: 'b', known, holding });
    rollSaves(match);
    return match;
  };

  it('puts a sensor that follows a creature that fails', () => {
    const match = scry([1]);
    expect(value(match, 'a', 'watches').map((c: any) => c)).toHaveLength(1);
  });

  it('watches a place with a fixed sensor', () => {
    const match = scene(['scrying']);
    rule(match, 'a', 'scryPlace', { via: '', at: cell(8) });
    expect(value(match, 'a', 'sensors')).toHaveLength(1);
  });

  it('has the save changed by how well the caster knows the target and what it holds of it', () => {
    const dc = value(scry([1]), 'a', 'spellDc');
    const match = scry([1], 'familiar', 'body');
    expect(match.log.some((e: any) => e.t === 'signal' && e.name === 'save.rolled' && e.args.dc === dc + 15)).toBe(true);
  });

  it('blocks another try for 24 hours after a save', () => {
    const match = scry([20]);
    expect(fields(match, 'a').scryBlocked).toEqual({ b: 86400 });
  });
});

describe('Secret Chest', () => {
  const hide = (rolls: number[] = []) => {
    const match = scene(['secret-chest'], rolls, { entities: [thing('box', 2)] });
    rule(match, 'a', 'hideChest', { via: '', thing: 'box' });
    return match;
  };
  const lies = (match: Match) => fields(match, 'box').lies;

  it('sends the chest to the Ethereal Plane', () => {
    expect(lies(hide())).toEqual([]);
  });

  it('is recalled or sent back with a Magic action', () => {
    const match = hide();
    act(match, 'a', 'chest', { way: 'recall' });
    expect(lies(match)).toHaveLength(1);
  });

  it('may end after 60 days, by a chance that grows each day', () => {
    const match = hide([5]);
    rule(match, 'a', 'advanceTime', { seconds: 61 * 86400 });
    expect(ongoing(match)).toEqual([]);
  });
});

describe('See Invisibility', () => {
  it('sees the Invisible and into the Ethereal Plane', () => {
    const match = scene(['see-invisibility'], [], {}, { has: 'invisible' });
    act(match, 'a', 'cast', { spell: 'see-invisibility', target: 'a' });
    expect(ask(match, `sees(${creature('a')}, ${creature('b')})`)).toBe(true);
    expect(value(match, 'a', 'seesEthereal')).toBe(true);
  });
});

describe('Plane Shift', () => {
  it('takes the caster and willing creatures beside it to another plane', () => {
    const match = table(
      [{ id: 'a', side: 'red', at: [1, 2], knows: ['plane-shift'], fields: { castsAs: 20, noMaterial: true } }, { id: 'c', side: 'red', at: [2, 2] }, { id: 'b', side: 'blue', at: at(8) }],
      { initiative: [20, 1, 1], entities: [...used(['plane-shift']), ...costly(['plane-shift']).items], links: costly(['plane-shift']).links },
    );
    act(match, 'a', 'shiftPlanes', { spell: 'plane-shift' });
    expect([value(match, 'a', 'plane'), value(match, 'c', 'plane'), value(match, 'b', 'plane')]).toEqual(['away', 'away', 'material']);
  });
});

describe('Reverse Gravity', () => {
  const cast = (rolls: number[]) => {
    const match = scene(['reverse-gravity'], rolls, { space: { width: 20, height: 5, levels: 8 } });
    act(match, 'a', 'castAt', { spell: 'reverse-gravity', mark: 'b' });
    return match;
  };

  it('has a creature that nothing anchors fall upward and hover at the top', () => {
    const match = cast([1, 1, 1, 1]);
    expect(value(match, 'b', 'pos').z).toBeGreaterThan(0);
  });

  it('takes up one that comes into it later, and lets down one that leaves', () => {
    const match = scene(['reverse-gravity'], [1], { space: { width: 30, height: 5, levels: 8 } }, { at: [14, 2], fields: { flySpeed: 30 } });
    act(match, 'a', 'castAtPoint', { spell: 'reverse-gravity', at: cell(1) });
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'pos').z).toBe(0);
    for (const x of [13, 12, 11]) act(match, 'b', 'move', { mode: 'walk', to: cell(x) });
    expect(value(match, 'b', 'pos')).toEqual(cell(11, 2, 7));
    act(match, 'b', 'move', { mode: 'fly', to: cell(12, 2, 7) });
    expect(value(match, 'b', 'effects.size()')).toBe(0);
  });

  it('hurts no one against the open sky', () => {
    const match = cast([1, 1, 1, 1]);
    expect(value(match, 'b', 'hp')).toBe(value(match, 'b', 'hpMax'));
  });

  it('drops everything when it ends', () => {
    const match = cast(Array(10).fill(1));
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(value(match, 'b', 'pos').z).toBe(0);
  });

  it('lets one that can grab something fixed hold on with a Dexterity save', () => {
    const match = scene(['reverse-gravity'], [1, 20], { space: { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 4, rows: [['.......#...', '...........', '...........']] } }, { at: [6, 0] });

    act(match, 'a', 'castAt', { spell: 'reverse-gravity', mark: 'a' });
    expect(value(match, 'b', 'pos').z).toBe(0);
  });

  it('takes up one that held on, once it goes where nothing fixed is in reach', () => {
    const match = scene(['reverse-gravity'], [1, 20], { space: { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 4, rows: [['.......#...', '...........', '...........', '...........']] } }, { at: [6, 0] });
    act(match, 'a', 'castAt', { spell: 'reverse-gravity', mark: 'a' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: cell(6, 1) });
    expect(value(match, 'b', 'pos').z).toBe(0);
    act(match, 'b', 'move', { mode: 'walk', to: cell(5, 2) });
    expect(value(match, 'b', 'pos')).toEqual(cell(5, 2, 3));
  });

  it('is stopped by force above', () => {
    const rows = Array(5).fill('..........');
    const match = scene(['reverse-gravity'], [20, 1, 20, 1, 3], { space: { legend: { '.': {}, '=': { barrier: true } }, levels: 5, rows: [rows, rows, rows, Array(5).fill('=========='), rows] } });
    act(match, 'a', 'castAt', { spell: 'reverse-gravity', mark: 'a' });
    expect([value(match, 'b', 'pos').z, value(match, 'b', 'hpMax') - value(match, 'b', 'hp') > 0]).toEqual([2, true]);
  });

  it('has one that strikes a ceiling take damage as from a fall', () => {
    const rows = Array(5).fill('..........');
    const match = scene(['reverse-gravity'], [20, 1, 20, 1, 3], { space: { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 4, rows: [rows, rows, rows, Array(5).fill('##########')] } });
    act(match, 'a', 'castAt', { spell: 'reverse-gravity', mark: 'a' });
    expect(value(match, 'b', 'hp')).toBe(19);
  });
});

describe('Prismatic Wall', () => {
  const raise = (rolls: number[] = [], b: Partial<Who> = {}) => {
    const match = scene(['prismatic-wall'], rolls, { space: { width: 30, height: 12, levels: 8 } }, b);
    act(match, 'a', 'castWall', { spell: 'prismatic-wall', at: cell(8, 2), up: 0 });
    return match;
  };

  it('ends at once if placed in a creature’s space', () => {
    const match = scene(['prismatic-wall'], [], {}, { at: [8, 2] });
    act(match, 'a', 'castWall', { spell: 'prismatic-wall', at: cell(8, 2), up: 0 });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    expect(ongoing(match)).toEqual([]);
  });

  it('has layers destroyed in order, red first, each by its own means', () => {
    const match = raise();
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    rule(match, 'a', 'breakLayer', { means: 'wind' });
    expect(ongoing(match)[0].layers).toHaveLength(7);
    rule(match, 'a', 'breakLayer', { means: 'cold' });
    rule(match, 'a', 'breakLayer', { means: 'wind' });
    expect(ongoing(match)[0].layers[0]).toBe('yellow');
  });

  it('is untouched by Antimagic Field and Dispel Magic but for its violet layer', () => {
    const match = raise();
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    expect(ask(match, `all.spell.filter(s, s.id == 'prismatic-wall')[0].undispellable`)).toBe(true);
  });

  it('blocks ranged attacks through its intact layers', () => {
    const match = raise([], { at: [12, 2], wields: ['bow'] });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { weapon: 'bow', target: 'a' });
    expect(value(match, 'a', 'hp')).toBe(22);
  });

  it('forces a save against each layer in turn on a creature passing through', () => {
    const match = raise([], { at: [9, 2], fields: { speed: 30 } });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: cell(8) });
    expect(value(match, 'b', 'hp')).toBeLessThan(22);
  });

  it('Blinds one that sees it and moves within 20 feet or starts its turn there', () => {
    const match = raise([1], { at: [10, 2] });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    act(match, 'a', 'endTurn');
    expect(has(match)).toContain('blinded');
  });

  it('sheds Bright Light 100 feet and Dim Light 100 more', () => {
    const match = scene(['prismatic-wall'], [], { space: { legend: { '.': { light: 'dark' } }, levels: 1, rows: [Array(5).fill('.'.repeat(60))] } });
    act(match, 'a', 'castWall', { spell: 'prismatic-wall', at: cell(8), up: 0 });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    expect(ask(match, 'cellAt(cell(27, 2, 0)).light')).toBe('bright');
    expect(ask(match, 'cellAt(cell(45, 2, 0)).light')).toBe('dim');
  });
});

describe('Rope Trick', () => {
  const up = () => {
    const match = scene(['rope-trick']);
    act(match, 'a', 'cast', { spell: 'rope-trick', target: 'a' });
    act(match, 'a', 'climbRope', {});
    return match;
  };

  it('leads by climbing to a hidden space', () => {
    expect(value(up(), 'a', 'plane')).toBe('ethereal');
  });

  it('lets nothing pass in or out, though those inside see out', () => {
    const match = up();
    expect(ask(match, `sees(${creature('a')}, ${creature('b')})`)).toBe(true);
    expect(ask(match, `sees(${creature('b')}, ${creature('a')})`)).toBe(false);
  });

  it('drops out what is inside when it ends', () => {
    const match = up();
    rule(match, 'a', 'advanceTime', { seconds: 3600 });
    expect(value(match, 'a', 'plane')).toBe('material');
  });
});
