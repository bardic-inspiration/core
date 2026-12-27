// Telekinesis, the teleports, Tiny Hut and Unseen Servant (SRD 5.2), with the dice given. Each test names the rule units
// it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { read, rollSaves } from './helpers.ts';
import { act, duel, fields, has, lost, passTurn, spellEntities, value } from './dnd-spells-5.ts';
import { rule, table } from './dnd-table.ts';

const state = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, path);
const wide = { width: 24, height: 9, levels: 4 };
const gem = { entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'teleportation-circle' } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }] };
const mage = (more: Record<string, unknown> = {}) => ({ at: [1, 4] as [number, number], fields: { castsAs: 17, ...more } });
const heaving = (match: Match, dx: number, dy: number, dz = 0) => act(match, 'a', 'heave', { dx, dy, dz });

describe('Telekinesis', () => {
  const lifted = (rolls: number[] = [1], dz = 0) => {
    const match = duel(['telekinesis'], rolls, { at: [6, 4] }, mage(), { space: wide });
    act(match, 'a', 'cast', { spell: 'telekinesis', target: 'b' });
    heaving(match, 3, 0, dz);
    return match;
  };
  it('moves a Huge or smaller creature that fails a Strength save 30 feet and leaves it Restrained', () => {
    const match = lifted();
    expect([fields(match, 'b').pos.x, has(match, 'b', 'restrained')]).toEqual([9, true]);
  });

  it("moves it no farther than the spell's range", () => {
    const match = duel(['telekinesis'], [1], { at: [12, 4] }, mage(), { space: wide });
    act(match, 'a', 'cast', { spell: 'telekinesis', target: 'b' });
    heaving(match, 6, 0);
    expect(fields(match, 'b').pos.x).toBe(12);
  });

  it('holds a lifted creature aloft until its caster\'s next turn ends, when it falls', () => {
    const match = lifted([1, 1], 2);
    expect(fields(match, 'b').pos.z).toBe(2);
    passTurn(match, 'a');
    passTurn(match, 'b');
    passTurn(match, 'a');
    expect([fields(match, 'b').pos.z, has(match, 'b', 'restrained')]).toEqual([0, false]);
  });

  it('releases the old target when a new one is chosen', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 4], knows: ['telekinesis'], fields: { castsAs: 17, noMaterial: true } },
      { id: 'b', side: 'blue', at: [6, 4] },
      { id: 'c', side: 'blue', at: [6, 6] },
    ], { initiative: [20, 1, 1], entities: spellEntities(['telekinesis']), rolls: [1, 1], space: wide });
    act(match, 'a', 'cast', { spell: 'telekinesis', target: 'b' });
    heaving(match, 1, 0);
    passTurn(match, 'a');
    passTurn(match, 'b');
    passTurn(match, 'c');
    act(match, 'a', 'useAgain', { target: 'c' });
    heaving(match, 1, 0);
    expect([has(match, 'b', 'restrained'), has(match, 'c', 'restrained')]).toEqual([false, true]);
  });

  it('releases the old target though the new one saves', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 4], knows: ['telekinesis'], fields: { castsAs: 17, noMaterial: true } },
      { id: 'b', side: 'blue', at: [6, 4] },
      { id: 'c', side: 'blue', at: [6, 6] },
    ], { initiative: [20, 1, 1], entities: spellEntities(['telekinesis']), rolls: [1, 20], space: wide });
    act(match, 'a', 'cast', { spell: 'telekinesis', target: 'b' });
    heaving(match, 1, 0);
    ['a', 'b', 'c'].forEach((seat) => passTurn(match, seat));
    act(match, 'a', 'useAgain', { target: 'c' });
    expect([has(match, 'b', 'restrained'), has(match, 'c', 'restrained')]).toEqual([false, false]);
  });

  it('moves an unattended object, and pulls a weapon from one who fails to hold it', () => {
    const match = duel(['telekinesis'], [20, 1], { at: [6, 4], wields: ['club'] }, mage(), { space: wide, entities: [{ id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', lies: [[3, 4, 0]] } }] });
    act(match, 'a', 'cast', { spell: 'telekinesis', target: 'b' });
    passTurn(match, 'a');
    passTurn(match, 'b');
    rule(match, 'a', 'heaveThing', { thing: 'crate', holder: '', dx: 6, dy: 0 });
    expect(match.state.entities.crate.fields.lies).toEqual([{ x: 9, y: 4, z: 0 }]);
    passTurn(match, 'a');
    passTurn(match, 'b');
    rule(match, 'a', 'heaveThing', { thing: 'club', holder: 'b', dx: 2, dy: 0 });
    rollSaves(match);
    expect(value(match, 'b', 'wields.size()')).toBe(0);
  });
});

describe('Teleport', () => {
  const gone = (known: string, rolls: number[]) => {
    // `c` stays, or nobody would be left to have a turn.
    const match = table([
      { id: 'a', side: 'red', knows: ['teleport'], ...mage({ noMaterial: true }) }, { id: 'b', side: 'red', at: [2, 4] }, { id: 'c', side: 'red', at: [20, 4] }, { id: 'd', side: 'blue', at: [22, 4] },
    ], { initiative: [20, 15, 10, 5], rolls, entities: spellEntities(['teleport']), space: wide });
    rule(match, 'a', 'teleport', { via: '', spell: 'teleport', slot: 7, pool: 'slot', known });
    act(match, 'a', 'takeAlong', { target: 'b' });
    return match;
  };
  it('takes its caster and willing creatures off the map', () => {
    const match = gone('veryFamiliar', [80]);
    expect([fields(match, 'a').plane, fields(match, 'b').plane]).toEqual(['away', 'away']);
  });

  it('gives those who are gone no more turns', () => {
    const match = gone('veryFamiliar', [80]);
    const turns: string[] = [];
    for (let i = 0; i < 4; i++) { const seat = match.advance()!.seat; turns.push(seat); passTurn(match, seat); }
    expect(turns).toEqual(['c', 'd', 'c', 'd']);
  });

  const arrivals = (match: Match) => match.log.filter((event: any) => event.t === 'observe' && event.report === 'arrival').map((event: any) => event.fields);

  it("rolls how familiar ground brings the party out", () => {
    expect(arrivals(gone('seenCasually', [40]))[0].outcome).toBe('similarArea');
  });

  it('deals 3d10 Force damage on a mishap and rolls again', () => {
    const match = gone('veryFamiliar', [3, 2, 2, 2, 2, 2, 2, 90]);
    expect([lost(match, 'a'), arrivals(match)[0].outcome]).toEqual([6, 'onTarget']);
  });

  it('lands 2d12 miles off in a random direction when off target', () => {
    expect(arrivals(gone('veryFamiliar', [20, 5, 6, 3]))[0]).toMatchObject({ outcome: 'offTarget', miles: 11, direction: 'south' });
  });
});

describe('Teleportation Circle', () => {
  it("sends whoever enters its portal away, until the end of its caster's next turn", () => {
    const match = duel(['teleportation-circle'], [], { at: [4, 4] }, mage({ castsAs: 9 }), { space: wide, ...gem });
    act(match, 'a', 'beginCast', { spell: 'teleportation-circle' });
    for (let i = 0; i < 9; i++) {
      passTurn(match, 'a');
      passTurn(match, 'b');
      act(match, 'a', 'keepCasting', {});
    }
    passTurn(match, 'a');
    passTurn(match, 'b');
    act(match, 'a', 'castAt', { spell: 'teleportation-circle', mark: 'b' });
    expect(state(match, 'all.ongoing.exists(w, w.spell.portal)')).toBe(true);
  });
});

describe('Transport via Plants', () => {
  it('lets any creature step through for 5 feet of movement', () => {
    const match = duel(['transport-via-plants'], [], { at: [4, 4] }, { at: [1, 4], fields: { castsAs: 11 } }, { space: wide });
    act(match, 'a', 'castAt', { spell: 'transport-via-plants', mark: 'a' });
    const id = state(match, 'all.ongoing[0].id');
    rule(match, 'a', 'linkPlant', { which: id, there: true, x: 15, y: 4 });
    act(match, 'a', 'stepThrough', { which: id });
    expect([fields(match, 'a').pos.x, fields(match, 'a').movement]).toEqual([15, 25]);
  });
});

describe('Tree Stride', () => {
  const striding = () => {
    const match = duel(['tree-stride'], [], { at: [20, 4] }, { at: [1, 4], fields: { castsAs: 9 } }, { space: wide });
    act(match, 'a', 'cast', { spell: 'tree-stride', target: 'a' });
    return match;
  };
  it('takes its caster from one tree to another for movement, once a turn', () => {
    const match = striding();
    rule(match, 'a', 'stride', { to: { x: 12, y: 4, z: 0 } });
    rule(match, 'a', 'stride', { to: { x: 2, y: 4, z: 0 } });
    expect([fields(match, 'a').pos.x, fields(match, 'a').movement]).toEqual([12, 20]);
  });

  it('leaves its caster outside a tree at the end of each turn', () => {
    // It steps from beside one tree to beside another: a tree's own space, which is solid, is never where it ends.
    const match = table([{ id: 'a', side: 'red', at: [0, 0], knows: ['tree-stride'], fields: { castsAs: 9, noMaterial: true } }],
      { initiative: [20], entities: spellEntities(['tree-stride']), space: { legend: { '.': {}, T: { terrain: 'rock' } }, rows: [['...T.']] } });
    act(match, 'a', 'cast', { spell: 'tree-stride', target: 'a' });
    rule(match, 'a', 'stride', { to: { x: 3, y: 0, z: 0 } });
    expect(fields(match, 'a').pos.x).toBe(0);
    rule(match, 'a', 'stride', { to: { x: 4, y: 0, z: 0 } });
    expect(fields(match, 'a').pos.x).toBe(4);
  });
});

describe('Word of Recall', () => {
  const caster = () => duel(['word-of-recall'], [], { side: 'red', at: [6, 4] }, { at: [5, 4], fields: { slots: { '6': 2 } } }, { space: wide });
  it('goes to the sanctuary an earlier casting designated, with those within 5 feet', () => {
    const match = caster();
    act(match, 'a', 'wordOfRecall', { designate: true });
    passTurn(match, 'a');
    passTurn(match, 'b');
    act(match, 'a', 'move', { to: { x: 4, y: 4, z: 0 }, mode: 'walk' });
    act(match, 'a', 'move', { to: { x: 3, y: 4, z: 0 }, mode: 'walk' });
    act(match, 'a', 'wordOfRecall', { designate: false });
    expect(fields(match, 'a').pos.x).toBe(5);
  });

  it('does nothing without a sanctuary', () => {
    const match = caster();
    act(match, 'a', 'wordOfRecall', { designate: false });
    expect(fields(match, 'a').pos.x).toBe(5);
  });
});

describe('Tiny Hut', () => {
  const hut = (friend: [number, number] = [2, 4]) => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 4], knows: ['tiny-hut'], fields: { castsAs: 5, noMaterial: true } },
      { id: 'b', side: 'blue', at: [8, 4], wields: ['bow'] },
      { id: 'c', side: 'red', at: friend },
    ], { initiative: [20, 1, 1], entities: spellEntities(['tiny-hut']), space: wide });
    const round = () => ['a', 'b', 'c'].forEach((seat) => passTurn(match, seat));
    act(match, 'a', 'beginCast', { spell: 'tiny-hut', rite: false });
    for (let i = 0; i < 9; i++) {
      round();
      act(match, 'a', 'keepCasting', {});
    }
    round();
    act(match, 'a', 'raiseHut', { spell: 'tiny-hut' });
    return match;
  };
  it('fails where its Emanation cannot enclose one inside it', () => {
    // A Large creature with only part of its space within 10 feet.
    const match = table([
      { id: 'a', side: 'red', at: [1, 4], knows: ['tiny-hut'], fields: { castsAs: 5, noMaterial: true } },
      { id: 'b', side: 'blue', at: [3, 4], fields: { size: 'large' } },
    ], { initiative: [20, 1], entities: spellEntities(['tiny-hut']), space: wide });
    act(match, 'a', 'beginCast', { spell: 'tiny-hut', rite: false });
    for (let i = 0; i < 9; i++) {
      passTurn(match, 'a');
      passTurn(match, 'b');
      act(match, 'a', 'keepCasting', {});
    }
    passTurn(match, 'a');
    passTurn(match, 'b');
    act(match, 'a', 'raiseHut', { spell: 'tiny-hut' });
    expect(state(match, 'all.ongoing.size()')).toBe(0);
  });

  it('may be raised around its caster alone', () => {
    expect(state(hut([9, 1]), "all.ongoing.filter(w, w.spell.id == 'tiny-hut' && w.placed).size()")).toBe(1);
  });

  it('leaves nothing where its casting is given up before it stands', () => {
    const match = table([{ id: 'a', side: 'red', at: [1, 4], knows: ['tiny-hut'], fields: { castsAs: 5, noMaterial: true } }, { id: 'b', side: 'blue', at: [9, 1] }],
      { initiative: [20, 1], entities: spellEntities(['tiny-hut']), space: wide });
    act(match, 'a', 'beginCast', { spell: 'tiny-hut', rite: false });
    act(match, 'a', 'dismiss');
    expect(state(match, 'all.ongoing.size()')).toBe(0);
  });

  it('lets those inside pass and bars all others', () => {
    const match = hut();
    passTurn(match, 'a');
    for (const x of [7, 6, 5, 4, 3]) {
      try {
        act(match, 'b', 'move', { to: { x, y: 4, z: 0 }, mode: 'walk' });
      } catch {
        break;
      }
    }
    expect(fields(match, 'b').pos.x).toBeGreaterThanOrEqual(4);
  });

  it('stops attacks and spells of level 3 or lower from crossing it', () => {
    const match = hut();
    passTurn(match, 'a');
    act(match, 'b', 'attack', { target: 'a' });
    expect(lost(match, 'a')).toBe(0);
  });

  it('sets the light inside to what its caster says', () => {
    const match = hut();
    act(match, 'a', 'hutLight', { light: 'dim' });
    expect(state(match, 'cellAt(cell(2, 4, 0)).light')).toBe('dim');
  });

  it('ends if its caster leaves it', () => {
    const match = hut();
    passTurn(match, 'a');
    passTurn(match, 'b');
    passTurn(match, 'c');
    for (const y of [3, 2, 1]) act(match, 'a', 'move', { to: { x: 1, y, z: 0 }, mode: 'walk' });
    expect(state(match, 'all.ongoing.size()')).toBe(0);
  });
});

describe('Unseen Servant', () => {
  const servant = () => {
    const match = duel(['unseen-servant'], [], { at: [12, 4] }, { at: [1, 4], fields: { castsAs: 1 } }, { space: wide, entities: spellEntities(['unseen-servant-stats']), links: [{ rel: 'calls', from: 'unseen-servant', to: 'unseen-servant-stats' }] });
    act(match, 'a', 'castSummon', { spell: 'unseen-servant', to: { x: 2, y: 4, z: 0 } });
    return { match, id: Object.keys(match.state.entities).find((key) => key.startsWith('creature'))! };
  };
  it('is an invisible force with AC 10 and 1 Hit Point that cannot attack', () => {
    const { match, id } = servant();
    expect([value(match, id, 'armorClass'), fields(match, id).hp, value(match, id, 'invisible'), value(match, id, 'curSpeed')]).toEqual([10, 1, true, 15]);
  });

  it('moves and works when its caster takes a Bonus Action to command it', () => {
    const commanded = servant();
    act(commanded.match, 'a', 'command', { which: state(commanded.match, 'all.ongoing[0].id') });
    passTurn(commanded.match, 'a');
    expect([fields(commanded.match, 'a').bonus, fields(commanded.match, commanded.id).movement]).toEqual([0, 15]);
    const left = servant();
    passTurn(left.match, 'a');
    expect(fields(left.match, left.id).movement).toBe(0);
  });
});
