// Position and movement: rules that depend on where a creature is, and what a module above may add to them, each
// added here as the monster it is for would add it (SRD 5.2, "Grappled", "Incorporeal Movement", "Earth Glide",
// "Swarm", "Hold Breath").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { BASE, fields, offers, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';
import { choose, read, rollSaves } from './helpers.ts';

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const offered = (match: Match, intent: string) =>
  (match.advance(), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 1, die: 6, damageType: 'fire', ...more } });
const caster = (known: string[], more: Partial<Who> = {}): Who =>
  ({ id: 'a', knows: known, ...more, fields: { castsAs: 9, ...more.fields } });

describe('faults', () => {
  it('leaves the ability modifier out of Cleave for a creature with Two-Weapon Fighting too', () => {
    const match = table([
      { id: 'a', wields: ['greataxe'], fields: { mastered: ['greataxe'], ownFeats: ['twoWeaponFighting'] } },
      { id: 'b', at: [2, 2], fields: { hitDice: 20 } },
      { id: 'c', at: [2, 3], side: 'b', fields: { hitDice: 20 } },
    ], { entities: [{ from: 'greataxe' }], rolls: [10, 6, 10, 5] });
    act(match, 'a', 'attack', { weapon: 'greataxe', target: 'b' });
    act(match, 'a', 'cleaveAttack', { weapon: 'greataxe', target: 'c' });
    expect(lost(match, 'c')).toBe(5);
  });

  it('counts an Unarmed Strike from within 5 feet of a dying creature as a Critical Hit', () => {
    const match = table([{ id: 'a' }, { id: 'b', fields: { hp: 0 }, has: 'unconscious' }], { rolls: [10, 10] });
    act(match, 'a', 'punch', { target: 'b' });
    expect(fields(match, 'b').failures).toBe(2);
  });

  it('ends the turn of a creature that dies on it', () => {
    const boom = spell('boom', { form: 'area', shape: 'sphere', size: 5, range: 60, dice: 8 });
    const match = table([caster(['boom'], { at: [1, 2], fields: { hp: 1, hitDice: 1 } }), { id: 'b', at: [9, 2] }], { entities: [boom], rolls: [6, 6, 6, 6, 6, 6, 6, 6, 3] });
    const own = offered(match, 'castAt').find((o) => o.spell === 'boom')!;
    act(match, 'a', 'castAt', own);
    expect(value(match, 'a', 'defeated')).toBe(true);
    expect(signals(match, 'turn.end').map((args) => args.actor)).toContain('a');
    expect(fields(match, 'a').acting).toBe(false);
  });

  it('ends the turn of a creature that waited at 0 Hit Points and dies as its turn starts', () => {
    const waits = withModule({ requires: ['core', 'combat'], kinds: { creature: { derived: { waitsAtZero: { sources: { troll: "self.statBlock.exists(b, b.name == 'troll')" } } } } } });
    const block = { id: 'hill', kind: 'statBlock', fields: { name: 'troll', ac: 10, hitDice: 4, speed: 30, cr: '1', size: 'medium', ability: BASE.ability } };
    const match = table([{ id: 'a' }, { id: 'b', at: [5, 2], fields: { statBlock: ['hill'] } }], { reg: waits, blocks: [block] });
    rule(match, 'b', 'hurt', { amount: 1000, damageType: 'fire' });
    expect([value(match, 'b', 'defeated'), value(match, 'b', 'hp')]).toEqual([false, 0]);
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'defeated')).toBe(true);
    expect(signals(match, 'turn.end').map((args) => args.actor)).toContain('b');
  });

  it('no longer offers or counts a long casting once it is released', () => {
    const long = spell('call', { form: 'bestow', applies: 'invisible', castSeconds: 60, time: 'action', lasts: 0 });
    const match = table([{ id: 'a', side: 'red', knows: ['call'], fields: { castsAs: 9 } }, { id: 'b', side: 'blue', at: [6, 2] }], { entities: [long], initiative: [20, 1] });
    act(match, 'a', 'beginCast', { spell: 'call', slot: 1 });
    for (let i = 0; i < 60 && !offered(match, 'cast').length; i++) {
      const { seat } = match.advance()!;
      if (offered(match, 'keepCasting').length) act(match, seat, 'keepCasting');
      else act(match, seat, 'endTurn');
    }
    act(match, 'a', 'cast', { spell: 'call', target: 'a' });
    expect(read(match.registry, match.scenario, match.state, 'all.ongoing.filter(w, w.casting).size()')).toBe(0);
    expect(read(match.registry, match.scenario, match.state, 'game.ongoings')).toBe(0);
    expect(offers(match)).not.toContain('dismiss');
  });

  it('lets a creature sharing cells with one on another plane act and end its turn, on its feet', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: { plane: 'ethereal' } }, { id: 'b', at: [1, 2] }]);
    expect(offers(match)).toEqual(expect.arrayContaining(['endTurn', 'dodge']));
    act(match, 'a', 'endTurn');
    expect(value(match, 'a', 'prone')).toBe(false);
  });

  describe('an area that does something with nobody in it', () => {
    const fog = spell('fog', { form: 'area', shape: 'sphere', size: 20, range: 120, shroud: 'heavy', concentration: true, lasts: 3600, dice: 0 });
    const blast = spell('blast2', { form: 'area', shape: 'sphere', size: 5, range: 60 });
    const far = () => table([caster(['fog', 'blast2'], { at: [1, 2] }), { id: 'b', at: [15, 2] }], { entities: [fog, blast] });

    it('may be put on the caster or between it and an enemy, whomever it catches', () => {
      const points = offered(far(), 'castAtPoint').filter((o) => o.spell === 'fog' && o.slot === 1).map((o) => o.at);
      expect(points).toEqual([{ x: 1, y: 2, z: 0 }, { x: 8, y: 2, z: 0 }]);
    });

    it('is put there', () => {
      const match = far();
      act(match, 'a', 'castAtPoint', { spell: 'fog', slot: 1, at: { x: 1, y: 2, z: 0 } });
      expect(read(match.registry, match.scenario, match.state, 'cellAt(cell(1, 2, 0)).obscure')).toBe('heavy');
    });

    it('offers no point for one that only harms', () => {
      expect(offered(far(), 'castAtPoint').filter((o) => o.spell === 'blast2')).toEqual([]);
    });
  });
});

// --- Hooks: each added here from a module of its own, as the monster named would --------------------------------

const has = (tag: string, more: string, none: string) => `'${tag}' in self.tags ? ${more} : ${none}`;
const monsters = withModule({
  requires: ['core', 'equipment', 'combat'],
  kinds: {
    creature: {
      derived: {
        grappleReach: { sources: { aboleth: has('aboleth', '15', '5'), roper: has('roper', '60', '5') } },
        grappleHands: { sources: { tentacles: has('aboleth', '0', '1') } },
        sharesSpace: { sources: { swarm: "'swarm' in self.tags", airForm: "'airForm' in self.tags" } },
        passesCreatures: { sources: { incorporeal: "'ghost' in self.tags" } },
        passesObjects: { sources: { incorporeal: "'ghost' in self.tags" } },
        passesRock: { sources: { earthGlide: "'xorn' in self.tags" } },
        breathSeconds: { sources: { holdBreath: has('crocodile', '3600', '0') } },
      },
    },
  },
});
const tagged = (...tags: string[]) => ({ fields: { tags } });
/** The cells `a` may step to in a mode, as `x,y,z`. */
const steps = (match: Match, mode = 'walk') =>
  offered(match, 'move').filter((o) => o.mode === mode).map((o) => `${o.to.x},${o.to.y},${o.to.z}`);
const grappled = (match: Match, id = 'b') => (value(match, id, 'conditions') as string[]).includes('grappled');
/** Open ground 6 by 3 with a level of solid floor under it, open below, and a wall across x = 3. */
const house: Table['space'] = {
  legend: { '.': {}, '#': { terrain: 'rock' } },
  levels: 5,
  rows: [
    ['......', '......', '......'],
    ['######', '######', '######'],
    ['...#..', '...#..', '...#..'],
    ['......', '......', '......'],
  ],
};

describe('hooks for monsters', () => {
  it('holds a grapple at the reach of the one that grapples, dragging included, as an Aboleth does', () => {
    const match = table([{ id: 'a', ...tagged('aboleth') }, { id: 'b', at: [4, 2], has: 'grappled', by: 'a' }], { reg: monsters });
    rule(match, 'a', 'hurt', { amount: 1, damageType: 'fire' });
    expect(grappled(match)).toBe(true);
    const move = (x: number) => act(match, 'a', 'move', { to: { x, y: 2, z: 0 } });
    move(0);
    expect([fields(match, 'b').pos.x, grappled(match)]).toEqual([3, true]);
  });

  it('takes no hand for the grapples of an Aboleth', () => {
    const hands = (tags: string[]) => value(table([{ id: 'a', fields: { tags } }, { id: 'b', has: 'grappled', by: 'a' }], { reg: monsters }), 'a', 'handsBusy');
    expect([hands(['aboleth']), hands([])]).toEqual([0, 1]);
  });

  it('lets a swarm stop in a creature’s space and the creature stay on its feet, and in a swarm’s', () => {
    for (const [a, b] of [[['swarm'], []], [[], ['airForm']]]) {
      const match = table([{ id: 'a', at: [1, 2], ...tagged(...a) }, { id: 'b', at: [2, 2], ...tagged(...b) }], { reg: monsters });
      act(match, 'a', 'move', { to: { x: 2, y: 2, z: 0 } });
      expect(offers(match)).toEqual(expect.arrayContaining(['endTurn', 'dodge']));
      act(match, 'a', 'endTurn');
      expect([value(match, 'a', 'prone'), value(match, 'b', 'prone')]).toEqual([false, false]);
    }
  });

  it('lets no one else stop there', () => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [2, 2] }], { reg: monsters });
    expect(steps(match)).not.toContain('2,2,0');
  });

  it('lets a ghost pass through a creature, a wall and a floor', () => {
    const match = table([{ id: 'a', at: [2, 1, 2], ...tagged('ghost'), fields: { tags: ['ghost'], flySpeed: 30, hovers: true } }, { id: 'b', at: [0, 1, 2] }], { reg: monsters, space: house });
    expect(steps(match)).toContain('3,1,2');
    expect(steps(match, 'fly')).toContain('2,1,1');
    // What passes through a wall has no need to climb it, and can't climb open air.
    expect(steps(match, 'climb')).not.toContain('1,1,3');
    act(match, 'a', 'move', { mode: 'fly', to: { x: 2, y: 1, z: 1 } });
    act(match, 'a', 'move', { mode: 'fly', to: { x: 2, y: 1, z: 0 } });
    expect(fields(match, 'a').pos).toEqual({ x: 2, y: 1, z: 0 });
  });

  it('harms a ghost that ends its turn inside an object, which it does not fall out of', () => {
    const match = table([{ id: 'a', at: [2, 1, 2], fields: { tags: ['ghost'], speed: 30 } }, { id: 'b', at: [0, 1, 2] }], { reg: monsters, space: house, rolls: [7] });
    act(match, 'a', 'move', { mode: 'walk', to: { x: 3, y: 1, z: 2 } });
    act(match, 'a', 'endTurn');
    expect([lost(match, 'a'), fields(match, 'a').pos.x]).toEqual([7, 3]);
  });

  it('gives a ghost’s step into a wall the cost of Difficult Terrain', () => {
    const match = table([{ id: 'a', at: [2, 1, 2], fields: { tags: ['ghost'] } }, { id: 'b', at: [0, 1, 2] }], { reg: monsters, space: house });
    act(match, 'a', 'move', { mode: 'walk', to: { x: 3, y: 1, z: 2 } });
    expect(fields(match, 'a').movement).toBe(20);
  });

  it('lets a Xorn burrow through stone, at no extra cost and unharmed', () => {
    const match = table([{ id: 'a', at: [1, 1, 2], fields: { tags: ['xorn'], burrowSpeed: 20 } }, { id: 'b', at: [0, 1, 2] }], { reg: monsters, space: house });
    expect(steps(match)).not.toContain('3,1,2');
    act(match, 'a', 'move', { mode: 'burrow', to: { x: 2, y: 1, z: 1 } });
    act(match, 'a', 'move', { mode: 'burrow', to: { x: 3, y: 1, z: 2 } });
    act(match, 'a', 'endTurn');
    expect([fields(match, 'a').pos, lost(match, 'a')]).toEqual([{ x: 3, y: 1, z: 2 }, 0]);
  });

  it('lets a Crocodile hold its breath for an hour', () => {
    const match = table([{ id: 'a', ...tagged('crocodile') }, { id: 'b' }], { reg: monsters });
    expect([value(match, 'a', 'breathSeconds'), value(match, 'b', 'breathSeconds')]).toEqual([3600, 120]);
  });
});
