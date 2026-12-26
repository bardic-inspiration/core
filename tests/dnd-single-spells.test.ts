// What single spells do where a simple rule and the SRD's own differ: whom a caster has to see, how far a hold
// reaches, where a conjured thing stands, and what a spell dispels. The spells are read from content.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { choose, placeAt, read as readState, rollSaves } from './helpers.ts';
import { fields, inflict, offers, registry, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const content = readContent(registry, 'dnd-5e-2024');
type Entity = Record<string, unknown>;
type Link = { rel: string; from: string; to: string };

/** The entries named, and whatever their links and options name, as entities and links. */
function from(...ids: string[]): { entities: Entity[]; links: Link[] } {
  const entities: Entity[] = [];
  const links: Link[] = [];
  const seen = new Set<string>();
  const add = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const entry = content.entries.get(id)!;
    entities.push({ id, kind: entry.kind, fields: structuredClone(entry.fields) });
    for (const link of entry.links ?? []) {
      links.push({ rel: link.rel, from: id, to: link.to as string });
      add(link.to as string);
    }
    for (const other of (entry.fields.options as string[] | undefined) ?? []) add(other);
  };
  ids.forEach(add);
  return { entities, links };
}

const cell = (x: number, y: number, z = 0) => ({ x, y, z });
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const end = (match: Match, ...seats: string[]) => seats.forEach((seat) => act(match, seat, 'endTurn'));
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const has = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const offered = (match: Match, intent: string) => (rollSaves(match), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const works = (match: Match): any[] => Object.values(match.state.entities).filter((e: any) => e.kind === 'ongoing').map((e: any) => e.fields);

interface Cast extends Table {
  a?: Partial<Who>;
  b?: Partial<Who>;
  others?: Who[];
  /** Content entries besides the spells. */
  also?: string[];
  /** Cast in one action, however long the spell takes. */
  quick?: boolean;
  /** Without the item each spell's Material component is. */
  bare?: boolean;
}

/** `a`, a caster of level 17 who knows `spells` from content and goes first, and `b`, an enemy four squares off. */
function cast(spells: string | string[], { a = {}, b = {}, others = [], also = [], rolls = [], entities = [], links = [], quick, bare, ...more }: Cast = {}): Match {
  const ids = [spells].flat();
  const loaded = from(...ids, ...also);
  if (quick) for (const one of loaded.entities) delete (one.fields as Record<string, unknown>).castSeconds;
  const parts = (bare ? [] : ids).map((id) => ({ id: `${id}-part`, kind: 'item', fields: { name: 'part', componentFor: id } }));
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: ids, ...a, fields: { castsAs: 17, noMaterial: true, ...a.fields } },
    { id: 'b', side: 'blue', at: [5, 2], ...b },
    ...others,
  ], {
    rolls,
    ...more,
    entities: [...loaded.entities, ...parts, ...entities],
    links: [...loaded.links, ...parts.map((part) => ({ rel: 'holds', from: 'a', to: part.id })), ...links],
  });
}

/** Unseen by others, for as long as the test runs. */
const hide = (match: Match, id: string) => inflict(match, id, 'invisible');

describe('a level 8 or 9 area', () => {
  it('halves for the bearer of a Ring of Spell Turning that saves, and one of level 7 does nothing', () => {
    const struck = (level: number) => {
      const match = table([{ id: 'a', knows: ['burst'], fields: { castsAs: 17 } }, { id: 'b', at: [6, 2], fields: { attuned: ['ring-of-spell-turning'] } }], {
        entities: [
          { id: 'burst', kind: 'spell', fields: { name: 'burst', level, form: 'area', shape: 'sphere', size: 10, range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', half: true } },
          { id: 'ring-of-spell-turning', from: 'ring-of-spell-turning' },
        ],
        links: [{ rel: 'holds', from: 'b', to: 'ring-of-spell-turning' }], rolls: [4, 4, 20, 20],
      });
      act(match, 'a', 'castAt', { spell: 'burst', slot: level, mark: 'b' });
      return lost(match, 'b');
    };
    expect([struck(7), struck(8), struck(9)]).toEqual([0, 4, 4]);
  });
});

describe('Conjure Elemental', () => {
  const spirit = (more: Cast = {}) => {
    const match = cast('conjure-elemental', more);
    act(match, 'a', 'castAt', { spell: 'conjure-elemental', slot: 5, mark: 'b' });
    act(match, 'a', 'pickType', { kind: 'fire' });
    return match;
  };
  const stands = (match: Match) => works(match)[0].aim as { x: number; y: number; z: number };

  it('appears in an unoccupied space, seizing no one', () => {
    const match = spirit();
    expect(read(match, "all.ongoing[0].aim.x <= 5 && all.ongoing[0].aim.x + 1 >= 5 && all.ongoing[0].aim.y <= 2 && all.ongoing[0].aim.y + 1 >= 2")).toBe(false);
    expect([offers(match).includes('include'), lost(match, 'b')]).toEqual([false, 0]);
  });

  it('may seize one that starts its turn within 5 feet of it, or comes into its space', () => {
    const match = spirit({ rolls: [1, ...Array(8).fill(1)] });
    end(match, 'a');
    act(match, 'a', 'include', { take: true });
    expect([lost(match, 'b'), has(match, 'b')]).toEqual([8, ['restrained']]);
    const walker = spirit({ others: [{ id: 'c', side: 'blue', at: [12, 2] }] });
    end(walker, 'a');
    act(walker, 'a', 'include', { take: false });
    const at = stands(walker);
    const inside = ({ to }: Record<string, any>) => to.x >= at.x && to.x <= at.x + 1 && to.y >= at.y && to.y <= at.y + 1;
    // Beside it is not in it.
    act(walker, 'b', 'move', { to: offered(walker, 'move').find((move) => !inside(move) && Math.abs(move.to.x - at.x) <= 1)!.to });
    expect(offers(walker)).not.toContain('include');
    act(walker, 'b', 'move', { to: offered(walker, 'move').find(inside)!.to });
    expect(offers(walker)).toContain('include');
  });

  it('lets one walk past at 5 feet, and does nothing to one its caster can’t see', () => {
    const match = spirit();
    hide(match, 'b');
    end(match, 'a');
    expect(match.advance()!.seat).toBe('b');
    expect(offers(match)).not.toContain('include');
  });
});

describe('Conjure Elemental and a ward', () => {
  it('seizes no one beside it who stands where no magic works', () => {
    const seizes = (warded: boolean) => {
      const match = cast('conjure-elemental', { also: ['antimagic-field'], others: [{ id: 'c', side: 'blue', at: [6, 3], knows: ['antimagic-field'], fields: { castsAs: 17, noMaterial: true } }] });
      act(match, 'a', 'castAt', { spell: 'conjure-elemental', slot: 5, mark: 'b' });
      act(match, 'a', 'pickType', { kind: 'fire' });
      end(match, 'a');
      if (offers(match).includes('include')) act(match, 'a', 'include', { take: false });
      end(match, 'b');
      if (offers(match).includes('include')) act(match, 'a', 'include', { take: false });
      if (warded) act(match, 'c', 'cast', { spell: 'antimagic-field', slot: 8, target: 'c' });
      end(match, 'c', 'a');
      return offers(match).includes('include');
    };
    expect([seizes(false), seizes(true)]).toEqual([true, false]);
  });
});

describe('the packs and lights of conjured spirits', () => {
  it('strike no creature their caster can’t see', () => {
    for (const [spell, slot] of [['conjure-animals', 3], ['conjure-celestial', 7]] as const) {
      const match = cast(spell, { also: spell === 'conjure-celestial' ? ['conjure-celestial-light'] : [], rolls: [1, 1, 5, 5, 5, 5, 5, 5, 5, 5] });
      hide(match, 'b');
      act(match, 'a', 'castAt', { spell, slot, mark: 'b' });
      expect(offers(match)).not.toContain('nameKind');
      end(match, 'a', 'b');
      expect([spell, lost(match, 'b')]).toEqual([spell, 0]);
    }
    const beings = cast('conjure-woodland-beings', { b: { at: [3, 2] }, rolls: [1, 1, 5, 5, 5, 5, 5, 5] });
    act(beings, 'a', 'cast', { spell: 'conjure-woodland-beings', slot: 4, target: 'a' });
    hide(beings, 'b');
    end(beings, 'a', 'b');
    expect(lost(beings, 'b')).toBe(0);
  });

  it('a pack appears in an unoccupied space, and moves to one', () => {
    const match = cast('conjure-animals', { a: { at: [0, 0] } });
    act(match, 'a', 'castAt', { spell: 'conjure-animals', slot: 3, mark: 'b' });
    expect(read(match, 'all.creature.exists(c, feetBetween(c.pos, c.takes, all.ongoing[0].aim, 2) == 0)')).toBe(false);
    act(match, 'a', 'move', { to: cell(1, 0) });
    expect(offered(match, 'moveSpell').some(({ to }) => to.x >= 4 && to.x <= 5 && to.y >= 1 && to.y <= 2)).toBe(false);
    expect(offered(match, 'moveSpell').length).toBeGreaterThan(0);
  });

  it('move only once their caster has moved on its turn', () => {
    for (const [spell, slot] of [['conjure-animals', 3], ['conjure-celestial', 7]] as const) {
      const match = cast(spell);
      hide(match, 'b');
      act(match, 'a', 'castAt', { spell, slot, mark: 'b' });
      expect(offers(match)).not.toContain('moveSpell');
      act(match, 'a', 'move', { to: cell(1, 1) });
      expect(offers(match)).toContain('moveSpell');
    }
  });
});

describe('commanding what a spell raised', () => {
  const summon = (id: string, more: Record<string, unknown> = {}) => ({
    id, kind: 'spell', fields: { name: id, level: 0, form: 'summon', range: 60, lasts: 3600, commandCosts: true, orderHolds: true, commandFeet: 60, variants: ['skeleton-stats'], ...more },
  });
  const raised = (more: Record<string, unknown> = {}, count = 2) => {
    const stats = from('skeleton-stats');
    const match = cast([], { a: { knows: ['bones'] }, b: { at: [15, 0] }, entities: [summon('bones', more), ...stats.entities], links: [...stats.links, { rel: 'calls', from: 'bones', to: 'skeleton-stats' }] });
    for (let i = 0; i < count; i++) {
      if (i > 0) { end(match, 'a'); for (; !(match.advance()!.seat === 'a' && offers(match).includes('castSummon'));) act(match, match.advance()!.seat, 'endTurn'); }
      act(match, 'a', 'castSummon', { spell: 'bones', to: cell(2 - i, 1 + 2 * i) });
    }
    return match;
  };
  const beasts = (match: Match) => Object.entries(match.state.entities).filter(([, e]: any) => e.kind === 'creature' && e.fields.statBlock?.length).map(([id]) => id);

  it('takes one Bonus Action for all that one spell raised, over its castings', () => {
    const match = raised();
    expect(offered(match, 'command')).toHaveLength(1);
    act(match, 'a', 'command');
    expect(beasts(match).map((id) => fields(match, id).ordered)).toEqual([true, true]);
  });

  it('is kept from turn to turn while there is a foe, for the undead alone', () => {
    const after = (more: Record<string, unknown>) => {
      const match = raised(more, 1);
      act(match, 'a', 'command');
      end(match, 'a');
      for (; !(match.advance()!.seat === 'a' && offers(match).includes('castSummon'));) act(match, match.advance()!.seat, 'endTurn');
      return fields(match, beasts(match)[0]).ordered;
    };
    expect([after({}), after({ orderHolds: false })]).toEqual([true, false]);
  });

  it('reaches no farther than the spell says', () => {
    const near = raised({ commandFeet: 5 }, 1);
    expect(offers(near)).toContain('command');
    act(near, 'a', 'move', { to: cell(0, 2) });
    act(near, 'a', 'move', { to: cell(0, 3) });
    act(near, 'a', 'move', { to: cell(0, 4) });
    expect(offers(near)).not.toContain('command');
  });
});

/** An object of wood at a cell. */
const thing = (id: string, x: number, y = 2, more: Record<string, unknown> = {}) => ({ id, kind: 'thing', fields: { name: id, material: 'wood', size: 'small', lies: [[x, y, 0]], ...more } });
const spells = (match: Match) => works(match).filter((w) => !w.casting).map((w) => w.spell).sort();
const there = (match: Match, id: string): any => match.state.entities[id].fields;

describe('light and magical darkness', () => {
  const dark = (match: Match, mark = 'b') => act(match, 'a', 'castAt', { spell: 'darkness', slot: 2, mark });

  it('Darkness ends a Continual Flame and Dancing Lights whose light it meets, not only those inside it', () => {
    // Darkness is 15 feet about b at x 14; the lights are 25 feet from b.
    const match = cast(['dancing-lights', 'darkness'], { b: { at: [12, 2] } });
    act(match, 'a', 'cast', { spell: 'dancing-lights' });
    placeAt(match, 'a', cell(7, 2));
    act(match, 'a', 'stopLights');
    end(match, 'a', 'b');
    dark(match);
    expect(spells(match)).toEqual(['darkness']);
    const flame = cast(['continual-flame', 'darkness'], { b: { at: [8, 2] }, entities: [thing('torch', 2)] });
    act(flame, 'a', 'cast', { spell: 'continual-flame', slot: 2, target: 'a' });
    act(flame, 'a', 'pickThing', { thing: 'torch' });
    end(flame, 'a', 'b');
    dark(flame);
    // The torch lies loose, so it is asked whether the Darkness goes on it.
    act(flame, 'a', 'choosePart', { choice: 'point' });
    expect([spells(flame), there(flame, 'torch').flame, read(flame, 'all.glow.size()')]).toEqual([['darkness'], false, 0]);
  });

  it('Darkness ends what sheds light that comes to it later', () => {
    const match = cast(['light', 'darkness'], { a: { at: [0, 0] }, b: { at: [12, 2] } });
    dark(match);
    end(match, 'a', 'b');
    act(match, 'a', 'cast', { spell: 'light', target: 'a' });
    // 20 feet of Bright Light and 20 of Dim from x 0 stop short of the darkness, whose edge is at x 9.
    expect(spells(match)).toEqual(['darkness', 'light']);
    act(match, 'a', 'move', { to: cell(1, 0) });
    act(match, 'a', 'move', { to: cell(2, 0) });
    expect(spells(match)).toEqual(['darkness']);
  });

  it('Daylight ends a Darkness cast into it', () => {
    const match = cast(['daylight', 'darkness'], { b: { at: [9, 2] } });
    act(match, 'a', 'castAt', { spell: 'daylight', slot: 3, mark: 'a' });
    end(match, 'a', 'b');
    dark(match);
    expect(spells(match)).toEqual(['daylight']);
  });

  it('Moonbeam fills its Cylinder with Dim Light, and a Flaming Sphere sheds Bright and Dim Light where it rolls', () => {
    const night = { legend: { '.': { light: 'dark' } }, rows: [Array(5).fill('.'.repeat(16))] };
    const beam = cast('moonbeam', { space: night, b: { at: [8, 2] }, rolls: [1, 1, 1] });
    act(beam, 'a', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
    const light = (match: Match, x: number) => read(match, `cellAt(cell(${x}, 2, 0)).light`);
    expect([light(beam, works(beam)[0].aim.x), light(beam, 1)]).toEqual(['dim', 'dark']);
    const ball = cast('flaming-sphere', { space: night, b: { at: [8, 2] } });
    act(ball, 'a', 'castAt', { spell: 'flaming-sphere', slot: 2, mark: 'b' });
    const glow = () => read(ball, 'all.glow.map(g, [g.bright, g.reach])');
    const at = () => read(ball, 'all.glow[0].pos == all.ongoing[0].aim');
    expect([glow(), at()]).toEqual([[[20, 40]], true]);
    end(ball, 'a', 'b');
    act(ball, 'a', 'rollFlames', { to: cell(3, 2) });
    expect([at(), works(ball)[0].aim]).toEqual([true, cell(3, 2)]);
    act(ball, 'a', 'dismiss');
    expect(glow()).toEqual([]);
  });
});

describe('Flaming Sphere', () => {
  it('appears in a free space on the ground, burns what it touches, and rolls for a caster at another height', () => {
    const legend = { '.': {}, '#': { terrain: 'rock' } };
    const low = ['##..............', '##..............', '##..............'], none = Array(3).fill('.'.repeat(16));
    const match = cast('flaming-sphere', { a: { at: [1, 1, 2] }, b: { at: [8, 1, 0] }, space: { legend, rows: [low, low, none], levels: 3 }, entities: [thing('hay', 4, 1, { flammable: true })] });
    act(match, 'a', 'castAt', { spell: 'flaming-sphere', slot: 2, mark: 'b' });
    const aim = works(match)[0].aim;
    expect([aim.z, aim.x === 8 && aim.y === 1]).toEqual([0, false]);
    end(match, 'a', 'b');
    act(match, 'a', 'rollFlames', { to: cell(3, 1) });
    expect([works(match)[0].aim, there(match, 'hay').burning]).toEqual([cell(3, 1), true]);
  });
});

describe('Dispel Magic at an object', () => {
  const dispel = (spell: string, slot: number, entities: Entity[], at: { x: number; y: number; z: number }, then: (match: Match) => void) => {
    const match = cast([spell, 'dispel-magic'], { b: { at: [14, 4] }, entities, rolls: [20, 20, 20, 20] });
    act(match, 'a', 'cast', { spell, slot, target: 'a' });
    then(match);
    end(match, 'a', 'b');
    act(match, 'a', 'castDispelArea', { spell: 'dispel-magic', slot: 3, at });
    return match;
  };

  it('ends a Continual Flame and an Arcane Lock, which their caster can’t dismiss', () => {
    const flame = dispel('continual-flame', 2, [thing('torch', 2)], cell(2, 2), (match) => {
      act(match, 'a', 'pickThing', { thing: 'torch' });
      expect(offers(match)).not.toContain('dismiss');
    });
    expect([spells(flame), there(flame, 'torch').flame, read(flame, 'all.glow.size()')]).toEqual([[], false, 0]);
    const lock = dispel('arcane-lock', 2, [thing('door', 2)], cell(2, 2), (match) => act(match, 'a', 'pickThing', { thing: 'door' }));
    expect([spells(lock), there(lock, 'door').arcaneLocked, there(lock, 'door').opensFor]).toEqual([[], false, []]);
  });

  it('ends the Arcane Hand', () => {
    const match = dispel('arcane-hand', 5, [], cell(2, 2), (hand) => act(hand, 'a', 'handBegin', { to: cell(2, 2), deed: 'interposing', target: 'a' }));
    expect([spells(match), read(match, "all.thing.filter(t, t.handOf != '').size()")]).toEqual([[], 0]);
  });
});

describe('Dispel Magic on one of several under a spell', () => {
  /** `c`, on `b`'s side, casts `spell` on the creatures named, and then `a` dispels at each of `at` in turn. */
  const party = (spell: string, slot: number, on: string[], more: Cast = {}) => {
    const match = cast([spell, 'dispel-magic'], {
      ...more, a: { at: [1, 4], ...more.a }, b: { at: [4, 2], ...more.b },
      others: [
        { id: 'c', side: 'blue', at: [6, 2], knows: [spell], fields: { castsAs: 17, noMaterial: true } },
        { id: 'd', side: 'blue', at: [5, 3] }, ...(more.others ?? []),
      ],
      links: [{ rel: 'holds', from: 'c', to: 'relic' }, ...(more.links ?? [])],
      entities: [{ id: 'relic', kind: 'item', fields: { name: 'relic', holySymbol: true, price: 5000, componentFor: spell } }, ...(more.entities ?? [])],
    });
    end(match, 'a', 'b');
    act(match, 'c', 'cast', { spell, slot, target: on[0] });
    for (const target of on.slice(1)) act(match, 'c', 'aim', { target });
    took(match, 'stopAiming');
    end(match, 'c', 'd', ...(more.others ?? []).map((one) => one.id));
    return match;
  };
  const dispels = (match: Match, target: string, slot = 3) => act(match, 'a', 'castDispel', { spell: 'dispel-magic', slot, target });
  const blessed = (match: Match) => ['b', 'c', 'd'].filter((id) => read(match, `all.effect.exists(e, e.affects.exists(c, c.id == '${id}') && e.gives.exists(s, s.id == 'bless'))`));

  it('frees that creature alone, and the casting ends once it is on nobody', () => {
    const match = party('bless', 1, ['b', 'c', 'd']);
    expect(blessed(match)).toEqual(['b', 'c', 'd']);
    dispels(match, 'b');
    expect([blessed(match), spells(match), value(match, 'c', 'concentrating')]).toEqual([['c', 'd'], ['bless'], true]);
    for (const target of ['c', 'd']) {
      end(match, 'a', 'b', 'c', 'd');
      dispels(match, target);
    }
    expect([blessed(match), spells(match), value(match, 'c', 'concentrating'), read(match, 'game.ongoings')]).toEqual([[], [], false, 0]);
  });

  it('does to that creature all that the spell does as it ends', () => {
    // Aid's Hit Points go, and one that flew by Fly falls.
    const aid = party('aid', 2, ['b', 'c', 'd']);
    const most = value(aid, 'b', 'hpMax');
    dispels(aid, 'b');
    expect([value(aid, 'b', 'hpMax'), fields(aid, 'b').hp <= most - 5, value(aid, 'c', 'hpMax')]).toEqual([most - 5, true, most]);
    const charm = party('charm-monster', 5, ['a', 'e'], { others: [{ id: 'e', side: 'red', at: [2, 4] }], rolls: [1, 1] });
    dispels(charm, 'e', 5);
    expect([has(charm, 'a'), has(charm, 'e'), fields(charm, 'e').charmedFrom, fields(charm, 'a').charmedFrom === '']).toEqual([['charmed'], [], '', false]);
  });

  it('ends a spell on its caster from the caster, and not from one it affects', () => {
    const gaze = (target: string) => {
      const match = cast(['eyebite', 'dispel-magic'], {
        a: { knows: ['dispel-magic'] }, rolls: [1, 20, 20], others: [{ id: 'c', side: 'blue', at: [6, 2], knows: ['eyebite'], fields: { castsAs: 17, noMaterial: true } }, { id: 'd', side: 'red', at: [6, 4] }],
      });
      end(match, 'a', 'b');
      act(match, 'c', 'cast', { spell: 'eyebite', slot: 6, target: 'd' });
      act(match, 'c', 'pickOption', { choice: 'eyebite-sickened' });
      expect(has(match, 'd')).toEqual(['poisoned']);
      end(match, 'c', 'd');
      dispels(match, target, 6);
      return [has(match, 'd'), spells(match)];
    };
    expect([gaze('d'), gaze('c')]).toEqual([[[], ['eyebite-sickened']], [[], []]]);
    const aura = cast(['spirit-guardians', 'dispel-magic'], {});
    act(aura, 'a', 'castAtPoint', { spell: 'spirit-guardians' });
    while (took(aura, 'singleNoMore') || took(aura, 'include', { take: true }));
    end(aura, 'a', 'b');
    dispels(aura, 'a');
    expect(spells(aura)).toEqual([]);
  });

  it('at a cell, ends the one effect its caster chooses, and every spell on one object', () => {
    const clouds = cast(['fog-cloud', 'daylight', 'dispel-magic'], { b: { at: [8, 2] } });
    for (const [spell, mark] of [['daylight', 'a'], ['fog-cloud', 'b']]) {
      act(clouds, 'a', 'castAt', { spell, slot: 3, mark });
      end(clouds, 'a', 'b');
    }
    act(clouds, 'a', 'castDispelArea', { spell: 'dispel-magic', slot: 3 });
    placeAt(clouds, 'a', cell(8, 2));
    clouds.advance();
    const choices = offered(clouds, 'choosePart').map((p) => p.choice);
    expect(choices).toHaveLength(2);
    const daylight = (clouds.experience('a').reports.dispellable as any[]).find((r) => r.fields.spell === 'daylight').key;
    act(clouds, 'a', 'choosePart', { choice: daylight });
    expect(spells(clouds)).toEqual(['fog-cloud']);

    const chest = cast(['continual-flame', 'arcane-lock', 'dispel-magic'], { b: { at: [14, 4] }, entities: [thing('chest', 2)] });
    for (const spell of ['continual-flame', 'arcane-lock']) {
      act(chest, 'a', 'cast', { spell, slot: 2, target: 'a' });
      act(chest, 'a', 'pickThing', { thing: 'chest' });
      end(chest, 'a', 'b');
    }
    act(chest, 'a', 'castDispelArea', { spell: 'dispel-magic', slot: 3 });
    placeAt(chest, 'a', cell(2, 2));
    chest.advance();
    expect([offers(chest).includes('choosePart'), spells(chest)]).toEqual([false, []]);
  });
});

/** A referee that carries a creature off to a cell. */
const referee = withModule({
  requires: ['core', 'combat'],
  intents: {
    testCarry: {
      actor: 'creature', params: { to: { type: 'cell', in: 'cellsWithin(reports.me[0].fields.pos, 200)' } },
      effects: [{ let: { from: 'actor.pos' } }, { set: { 'actor.pos': 'to' } }, { emit: 'creature.entered', with: { creature: 'actor', from: 'from' } }],
    },
  },
});
/** `b` is under a spell as the match starts, with this save DC. */
const under = (spell: string, dc = 30, to = 'b') => ({
  entities: [{ id: `${spell}-on`, kind: 'effect', fields: { source: to, dc } }] as Entity[],
  links: [{ rel: 'gives', from: `${spell}-on`, to: spell }, { rel: 'affects', from: `${spell}-on`, to }] as Link[],
});
/** A creature between the caster and a target, which gives the target Half Cover from the caster. */
const between = { id: 'c', side: 'blue', at: [3, 2] as [number, number] };

describe('the Arcane Hand’s grapple', () => {
  const grasp = (more: Cast = {}) => {
    const match = cast('arcane-hand', { reg: referee, ...more, rolls: [1, ...(more.rolls ?? [])] });
    act(match, 'a', 'cast', { spell: 'arcane-hand', slot: 5, target: 'a' });
    act(match, 'a', 'handBegin', { to: cell(4, 2), deed: 'grasping', target: 'b' });
    expect(has(match, 'b')).toEqual(['grappled']);
    return match;
  };

  it('ends when the two are more than 5 feet apart, whichever goes', () => {
    const carried = grasp();
    rule(carried, 'b', 'testCarry', { to: cell(6, 2) });
    expect(has(carried, 'b')).toEqual([]);
    const left = grasp({ others: [{ id: 'c', side: 'blue', at: [12, 2] }], rolls: [1] });
    end(left, 'a', 'b', 'c');
    act(left, 'a', 'handAct', { to: cell(11, 2), deed: 'fist', target: 'c' });
    expect(has(left, 'b')).toEqual([]);
  });

  it('is escaped with Acrobatics as well as Athletics', () => {
    const ability = { str: 1, dex: 20, con: 10, int: 10, wis: 10, cha: 10 };
    const match = grasp({ b: { fields: { ability } }, rolls: [10] });
    // 10 + 5 for Dexterity meets the DC, and 10 - 5 for Strength doesn't.
    expect([value(match, 'a', 'spellDc') <= 15, value(match, 'a', 'spellDc') > 5]).toEqual([true, true]);
    end(match, 'a');
    act(match, 'b', 'escape', { who: 'b' });
    expect(has(match, 'b')).toEqual([]);
  });
});

describe('what a spell strikes from', () => {
  it('is where Arcane Sword hovers, not its caster', () => {
    const match = cast('arcane-sword', { b: { at: [8, 2] }, others: [between], rolls: [9, 1, 1, 1, 1] });
    // 9 + 2 hits Armor Class 10, and not the 12 of Half Cover.
    expect(value(match, 'a', 'spellAttack')).toBe(2);
    act(match, 'a', 'cast', { spell: 'arcane-sword', slot: 7, target: 'b' });
    expect(lost(match, 'b')).toBeGreaterThan(0);
  });

  it('moves the sword no more than 30 feet to strike', () => {
    const match = cast('arcane-sword', { b: { at: [2, 2] }, others: [{ id: 'c', side: 'blue', at: [8, 2] }], rolls: [1, 15, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'arcane-sword', slot: 7, target: 'b' });
    end(match, 'a', 'b', 'c');
    act(match, 'a', 'swordStrike', { target: 'c' });
    expect([lost(match, 'c') > 0, works(match)[0].aim.x]).toEqual([true, 7]);
  });
});

describe('Bestow Curse', () => {
  it('adds its 1d8 to a spell the cursed one saves against for half, and not to one that does nothing', () => {
    const dealt = (half: boolean) => {
      const burst = { id: 'burst', kind: 'spell', fields: { name: 'burst', level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', half } };
      const match = cast('bestow-curse', { a: { knows: ['bestow-curse', 'burst'] }, b: { at: [2, 2] }, entities: [burst], rolls: [1, 4, 4, 20, 5] });
      act(match, 'a', 'cast', { spell: 'bestow-curse', slot: 3, target: 'b' });
      act(match, 'a', 'pickOption', { choice: 'bestow-curse-damage' });
      end(match, 'a', 'b');
      act(match, 'a', 'cast', { spell: 'burst', slot: 1, target: 'b' });
      return lost(match, 'b');
    };
    expect([dealt(true), dealt(false)]).toEqual([4 + 5, 0]);
  });
});

describe('the damage curse', () => {
  it('adds to what a spell’s conjured thing deals', () => {
    const cursed: Cast = {
      entities: [{ id: 'curse', kind: 'effect', fields: { source: 'a', dc: 30 } }],
      links: [{ rel: 'gives', from: 'curse', to: 'bestow-curse-damage' }, { rel: 'affects', from: 'curse', to: 'b' }],
      also: ['bestow-curse-damage'], b: { fields: { hitDice: 20 } },
    };
    // Only the 1d8 of the curse is Necrotic.
    const extra = (match: Match) => signals(match, 'wound.taken').filter((dealt) => dealt.damageType === 'necrotic').map((dealt) => dealt.amount);
    const weapon = cast('spiritual-weapon', { ...cursed, rolls: [15, 3, 7] });
    act(weapon, 'a', 'castAt', { spell: 'spiritual-weapon', slot: 2, mark: 'b' });
    took(weapon, 'weaponStrike', { target: 'b' });
    const hand = cast('arcane-hand', { ...cursed, rolls: [15, 1, 1, 1, 1, 1, 7] });
    act(hand, 'a', 'cast', { spell: 'arcane-hand', slot: 5, target: 'a' });
    act(hand, 'a', 'handBegin', { to: cell(4, 2), deed: 'fist', target: 'b' });
    const fey = cast('conjure-fey', { ...cursed, rolls: [15, 1, 1, 1, 7] });
    act(fey, 'a', 'castAt', { spell: 'conjure-fey', slot: 6, mark: 'b' });
    act(fey, 'a', 'feyStrike', { target: 'b' });
    expect([extra(weapon), extra(hand), extra(fey)]).toEqual([[7], [7], [7]]);
  });
});

describe('a deed of a lasting spell', () => {
  it('is offered only at one near enough, and seen where the spell says so', () => {
    const reach = (spell: string, intent: string, hidden: boolean, at: [number, number], kind = 'fiend') => {
      const match = cast(spell, { b: { at, fields: { creatureType: kind } } });
      if (hidden) hide(match, 'b');
      act(match, 'a', 'cast', { spell, target: 'a' });
      end(match, 'a', 'b');
      return offered(match, intent).some((p) => p.target === 'b');
    };
    // Dismissal is of one it sees within 5 feet, and breaking an enchantment a touch.
    expect([reach('dispel-evil-and-good', 'dismissOutsider', false, [2, 2]), reach('dispel-evil-and-good', 'dismissOutsider', true, [2, 2]),
      reach('dispel-evil-and-good', 'dismissOutsider', false, [4, 2])]).toEqual([true, false, false]);
    expect([reach('dispel-evil-and-good', 'breakEnchantment', true, [2, 2]), reach('dispel-evil-and-good', 'breakEnchantment', false, [4, 2])]).toEqual([true, false]);
    // A mind it can't see is one it senses.
    expect([reach('detect-thoughts', 'probeThoughts', true, [5, 2]), reach('detect-thoughts', 'probeThoughts', false, [9, 2])]).toEqual([true, false]);
  });
});

describe('Sleet Storm', () => {
  it('puts out open flames, whether they were there first or come into it, and not an enclosed one', () => {
    const lamp = (id: string, enclosed: boolean) => ({ id, kind: 'item', fields: { name: id, burns: true, lit: true, enclosed, burnSeconds: 600, brightRadius: 10, dimRadius: 10 } });
    const match = cast('sleet-storm', {
      b: { at: [8, 2] }, others: [{ id: 'c', side: 'blue', at: [14, 2] }], rolls: [20, 20, 20], space: { width: 30, height: 5, levels: 1 },
      entities: [lamp('torch', false), lamp('lantern', true), lamp('brand', false)],
      links: [{ rel: 'holds', from: 'b', to: 'torch' }, { rel: 'holds', from: 'b', to: 'lantern' }, { rel: 'holds', from: 'c', to: 'brand' }],
    });
    const lit = () => ['torch', 'lantern', 'brand'].map((id) => fields(match, id).lit);
    act(match, 'a', 'castAt', { spell: 'sleet-storm', mark: 'b' });
    expect(lit()).toEqual([false, true, true]);
    end(match, 'a', 'b');
    for (const x of [13, 12, 11]) if (fields(match, 'brand').lit) act(match, 'c', 'move', { to: cell(x, 2) });
    expect(lit()).toEqual([false, true, false]);
  });
});

describe('a spell glyph', () => {
  it('asks its caster for the choice its stored spell leaves, as it is set off', () => {
    const match = cast(['glyph-of-warding', 'blindness-deafness'], { quick: true, b: { at: [6, 2] }, rolls: [1] });
    act(match, 'a', 'cast', { spell: 'glyph-of-warding', target: 'a', slot: 3 });
    act(match, 'a', 'pickOption', { choice: 'glyph-spell' });
    act(match, 'a', 'choosePart', { choice: 'here' });
    while (took(match, 'include', { take: true }));
    act(match, 'a', 'choosePart', { choice: 'blindness-deafness' });
    end(match, 'a');
    for (const x of [5, 4, 3, 2]) {
      const to = offers(match).includes('pickOption') ? undefined : offered(match, 'move').find((p) => p.to.x === x && p.to.y === 2);
      if (to) act(match, 'b', 'move', to);
    }
    act(match, 'a', 'pickOption', { choice: 'blindness-deafness-blinded' });
    expect(has(match, 'b')).toEqual(['blinded']);
  });
});

describe('force between a caster and what its conjured thing strikes', () => {
  it('stops nothing where there is none between the thing and its target', () => {
    const rows = [Array(5).fill('...=............')];
    const match = cast('arcane-sword', { reg: referee, a: { at: [5, 2] }, b: { at: [8, 2] }, space: { legend: { '.': {}, '=': { barrier: true } }, levels: 1, rows }, rolls: [1, 15, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'arcane-sword', slot: 7, target: 'b' });
    end(match, 'a', 'b');
    rule(match, 'a', 'testCarry', { to: cell(1, 2) });
    act(match, 'a', 'swordStrike', { target: 'b' });
    expect(lost(match, 'b')).toBeGreaterThan(0);
  });
});

describe('Acid Arrow', () => {
  it('does not splash one whose Sanctuary turned it away', () => {
    const sanctuary = from('sanctuary');
    const match = cast('acid-arrow', { ...under('sanctuary'), entities: [...sanctuary.entities, ...under('sanctuary').entities], rolls: [1, 4, 4, 4, 4] });
    act(match, 'a', 'cast', { spell: 'acid-arrow', slot: 2, target: 'b' });
    expect(lost(match, 'b')).toBe(0);
  });
});

describe('Confusion', () => {
  it('has its victim lash out as far as what it holds reaches', () => {
    const lash = (properties: string[]) => {
      const match = cast('confusion', {
        a: { at: [1, 2] }, b: { at: [3, 2], wields: ['pike'] }, rolls: [1, 8, 1, 15, 3],
        entities: [{ id: 'pike', kind: 'weapon', fields: { name: 'pike', dice: 1, die: 6, damageType: 'piercing', properties } }],
      });
      act(match, 'a', 'castAt', { spell: 'confusion', slot: 4, mark: 'b' });
      end(match, 'a');
      return lost(match, 'a');
    };
    expect([lash(['reach']) > 0, lash([])]).toEqual([true, 0]);
  });
});

describe('Antilife Shell', () => {
  it('lets a Reach weapon through, and no other melee attack however long the arm', () => {
    const struck = (weapon: string) => {
      const match = cast('antilife-shell', {
        b: { at: [4, 2], wields: [weapon] }, others: [{ id: 'c', side: 'red', at: [3, 2] }], rolls: [15, 3],
        entities: [
          { id: 'pike', kind: 'weapon', fields: { name: 'pike', dice: 1, die: 6, damageType: 'piercing', properties: ['reach'] } },
          { id: 'arm', kind: 'weapon', fields: { name: 'arm', dice: 1, die: 6, damageType: 'piercing', reach: 10 } },
        ],
      });
      act(match, 'a', 'cast', { spell: 'antilife-shell', slot: 5, target: 'a' });
      end(match, 'a');
      if (match.advance()!.seat === 'c') end(match, 'c');
      act(match, 'b', 'attack', { target: 'c', weapon });
      return lost(match, 'c') > 0;
    };
    expect([struck('pike'), struck('arm'), struck('club')]).toEqual([true, false, false]);
  });
});

describe('Gust of Wind', () => {
  const gust = (more: Cast = {}) => {
    const match = cast('gust-of-wind', { rolls: [20], ...more });
    act(match, 'a', 'castAt', { spell: 'gust-of-wind', slot: 2, mark: 'b' });
    return match;
  };

  it('blows from its caster wherever the caster goes, the same way', () => {
    const match = gust();
    const before = works(match)[0];
    act(match, 'a', 'move', { to: cell(1, 1) });
    const after = works(match)[0];
    expect([after.origin, after.aim.x - before.aim.x, after.aim.y - before.aim.y]).toEqual([cell(1, 1), 0, -1]);
  });

  it('disperses a fog cast into it', () => {
    const match = gust({ also: ['fog-cloud'], b: { knows: ['fog-cloud'], fields: { castsAs: 5 } } });
    end(match, 'a');
    act(match, 'b', 'castAt', { spell: 'fog-cloud', slot: 1, mark: 'b' });
    expect(spells(match)).toEqual(['gust-of-wind']);
  });
});

describe('Fire Storm', () => {
  it('is laid out from its first Cube, at any height', () => {
    const legend = { '.': {}, '#': { terrain: 'rock' } };
    const low = Array(5).fill('##..............'), none = Array(5).fill('.'.repeat(16));
    const match = cast('fire-storm', { a: { at: [1, 2, 2] }, b: { at: [8, 2, 0] }, space: { legend, rows: [low, low, none, none], levels: 4 }, rolls: [...Array(7).fill(1), 1] });
    act(match, 'a', 'castStorm', { spell: 'fire-storm', at: cell(5, 2) });
    const heights = [...new Set(offered(match, 'addCube').map(({ at }) => at.z))].sort();
    expect(heights).toEqual([0, 2]);
    act(match, 'a', 'addCube', { at: cell(7, 2) });
    act(match, 'a', 'stopStorm');
    expect(lost(match, 'b')).toBe(7);
  });
});

describe('Freedom of Movement', () => {
  it('keeps its bearer’s Speed in an aura that halves it', () => {
    const aura = { id: 'mire', kind: 'spell', fields: { name: 'mire', level: 3, form: 'area', shape: 'emanation', reach: 'self', size: 30, follows: true, halves: true, onAppear: false, triggers: ['enter'], lasts: 600 } };
    const speed = (free: boolean) => {
      const ward = free ? under('freedom-of-movement') : { entities: [], links: [] };
      const match = cast([], { also: ['freedom-of-movement'], a: { knows: ['mire'] }, entities: [aura, ...ward.entities], links: ward.links });
      act(match, 'a', 'castAt', { spell: 'mire', slot: 3, mark: 'b' });
      return value(match, 'b', 'speeds[0]');
    };
    expect([speed(false), speed(true)]).toEqual([15, 30]);
  });

  it('frees one that magic already holds', () => {
    const match = cast([], {
      also: ['freedom-of-movement'], a: { knows: ['hold'] },
      others: [{ id: 'c', side: 'blue', at: [6, 2], knows: ['freedom-of-movement'], fields: { castsAs: 17, noMaterial: true } }], rolls: [1, 1],
    });
    act(match, 'a', 'cast', { spell: 'hold', target: 'b' });
    expect(has(match, 'b')).toEqual(['paralyzed']);
    end(match, 'a');
    while (match.advance()!.seat !== 'c') end(match, match.advance()!.seat);
    act(match, 'c', 'cast', { spell: 'freedom-of-movement', slot: 4, target: 'b' });
    expect([has(match, 'b'), spells(match)]).toEqual([[], ['freedom-of-movement']]);
  });
});

describe('one its caster’s side is fighting', () => {
  it('is one that blows have passed with, at any distance, and not one that only stands near', () => {
    const charmed = (blows: boolean) => {
      // b saves with a 1 and a 20 where it has Advantage.
      const match = cast('charm-person', { b: { at: [6, 2] }, a: { wields: ['bow'] }, others: [{ id: 'c', side: 'red', at: [5, 2] }], rolls: [...(blows ? [2] : []), 1, 20] });
      if (blows) act(match, 'a', 'attack', { target: 'b', weapon: 'bow' });
      end(match, 'a', ...(blows ? [] : []));
      while (match.advance()!.seat !== 'a') end(match, match.advance()!.seat);
      act(match, 'a', 'cast', { spell: 'charm-person', slot: 1, target: 'b' });
      return has(match, 'b').includes('charmed');
    };
    expect([charmed(false), charmed(true)]).toEqual([true, false]);
  });
});

describe('Heat Metal', () => {
  it('makes no one that takes no damage let go', () => {
    const holds = (immune: string[]) => {
      const blade = { id: 'blade', kind: 'weapon', fields: { name: 'blade', metal: true, dice: 1, die: 6, damageType: 'slashing' } };
      const match = cast('heat-metal', { b: { wields: ['blade'], fields: { immune } }, entities: [blade], rolls: [1, 1, 1] });
      act(match, 'a', 'cast', { spell: 'heat-metal', slot: 2, target: 'b' });
      if (offers(match).length === 1 || offers(match).includes('pickKind')) match.submit(0);
      match.advance();
      rollSaves(match);
      return read(match, "all.creature.filter(c, c.id == 'b').first().wields.map(w, w.id)");
    };
    expect([holds([]), holds(['fire'])]).toEqual([[], ['blade']]);
  });
});

/** The ruleset with a rule for the referee that takes away what holds several creatures up, at once. */
let dropping: ReturnType<typeof withModule> | undefined;
const drops = () => (dropping ??= withModule({
  requires: ['core', 'combat'],
  intents: {
    plunge: {
      actor: 'creature', params: { first: { type: 'string', in: "['']" }, then: { type: 'string', in: "['']" } },
      effects: [
        { each: 'one', in: 'all.creature.filter(c, c.id in [first, then])', do: [{ set: { 'one.hold': "'ground'" } }] },
        { call: 'settle' },
      ],
    },
  },
}));
const plunge = (match: Match, first: string, then = '') => rule(match, 'a', 'plunge', { first, then });
const aloft = { flySpeed: 30, hold: 'flying' };
const took = (match: Match, intent: string, params: Record<string, unknown> = {}) => {
  const does = offers(match).includes(intent);
  if (does) act(match, match.advance()!.seat, intent, params);
  return does;
};

describe('Feather Fall', () => {
  const feather = { spell: 'feather-fall', via: '', slot: 1, pool: 'slot' };
  it('slows those its caster chooses of the ones falling as it is cast, and no one that falls later', () => {
    const drop = (take: boolean) => {
      const match = cast('feather-fall', {
        reg: drops(),
        b: { side: 'red', at: [5, 2, 3], fields: aloft }, rolls: Array(12).fill(6),
        others: [{ id: 'c', side: 'blue', at: [7, 2, 3], fields: aloft }, { id: 'd', side: 'blue', at: [9, 2, 3], fields: { ...aloft, hp: 40, hitDice: 9 } }],
      });
      plunge(match, 'b', 'c');
      act(match, 'a', 'castFeather', feather);
      expect(offers(match)).toContain('include');
      act(match, 'a', 'include', { take });
      expect(lost(match, 'b')).toBe(0);
      plunge(match, 'd');
      expect(offers(match)).not.toContain('include');
      return [lost(match, 'c') > 0, lost(match, 'd') > 0];
    };
    expect([drop(true), drop(false)]).toEqual([[false, true], [true, true]]);
  });

  it('is offered for one its caster sees within 60 feet, and for the caster itself', () => {
    const offer = (b: Partial<Who>, hidden = false) => {
      const match = cast('feather-fall', { reg: drops(), b: { at: [5, 2, 3], ...b, fields: aloft }, rolls: Array(6).fill(1), space: { width: 30, height: 5, levels: 4 } });
      if (hidden) hide(match, 'b');
      plunge(match, 'b');
      return offers(match).includes('castFeather');
    };
    expect([offer({}), offer({}, true), offer({ at: [20, 2, 3] })]).toEqual([true, false, false]);
    const own = cast('feather-fall', { reg: drops(), a: { at: [1, 2, 3], fields: aloft }, rolls: Array(6).fill(1) });
    inflict(own, 'a', 'blinded');
    plunge(own, 'a');
    expect(offers(own)).toContain('castFeather');
  });
});

describe('moving the mark of Hex', () => {
  const marked = (spell: string, others: Who[], ends: string[]) => {
    const match = cast(spell, {
      a: { wields: ['club'], at: [1, 2] }, b: { at: [2, 2], fields: { hp: 1 } }, others,
      rolls: [15, 3, ...Array(6).fill(5)], space: { width: 40, height: 5, levels: 2 },
    });
    act(match, 'a', 'cast', { spell, target: 'b' });
    took(match, 'pickOption', { choice: 'hex-str' });
    act(match, 'a', 'attack', { target: 'b' });
    took(match, 'finishOff');
    end(match, ...ends);
    return match;
  };
  const c: Who = { id: 'c', side: 'blue', at: [6, 2] };

  it('takes a creature its caster sees within 90 feet', () => {
    const match = marked('hex', [c, { id: 'd', side: 'blue', at: [30, 2] }, { id: 'e', side: 'blue', at: [6, 4] }], []);
    hide(match, 'e');
    end(match, 'a', 'c', 'd', 'e');
    expect(offered(match, 'moveMark').map((p) => p.target)).toEqual(['c']);
  });

  it('waits for a turn later than the one its creature dropped on', () => {
    const loose = (match: Match) => (match.experience('a').reports.looseMark ?? []).length;
    expect([loose(marked('hex', [c], [])), loose(marked('hex', [c], ['a', 'c']))]).toEqual([0, 1]);
  });
});

describe('Eyebite and Enlarge/Reduce', () => {
  it('take only a creature their caster sees', () => {
    const match = cast(['eyebite', 'enlarge-reduce'], { rolls: [20], others: [{ id: 'c', side: 'blue', at: [5, 4] }] });
    hide(match, 'c');
    end(match, 'a', 'b', 'c');
    expect(new Set(offered(match, 'castResize').map((p) => p.target))).toEqual(new Set(['a', 'b']));
    act(match, 'a', 'cast', { spell: 'eyebite', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'eyebite-sickened' });
    end(match, 'a', 'b', 'c');
    expect(new Set(offered(match, 'gaze').map((p) => p.target))).toEqual(new Set(['b']));
  });
});

describe('what fills more than one square', () => {
  it('has Guardian of Faith reach 10 feet from every side of its space', () => {
    const near = (dx: number) => {
      const match = cast('guardian-of-faith', { a: { at: [1, 3] }, b: { at: [11, 3] }, rolls: [1], space: { width: 30, height: 9, levels: 3 }, others: [{ id: 'c', side: 'blue', at: [6 + dx, 3] }] });
      act(match, 'a', 'castAtPoint', { spell: 'guardian-of-faith', at: cell(6, 3) });
      expect(works(match)[0].aim).toEqual(cell(6, 3));
      end(match, 'a', 'b');
      return lost(match, 'c');
    };
    // It stands on x 6 and 7, so 10 feet is as far as x 4 and x 9.
    expect([near(-3), near(-2), near(3), near(4)]).toEqual([0, 20, 20, 0]);
  });

  it('has Ice Knife burst on all within 5 feet of the whole of its target', () => {
    const match = cast('ice-knife', {
      b: { at: [5, 1], fields: { size: 'large', hitDice: 10 } }, rolls: [2, 3, 3, 1, 1, 1],
      others: [{ id: 'c', side: 'blue', at: [7, 2] }, { id: 'd', side: 'blue', at: [8, 2] }],
    });
    act(match, 'a', 'cast', { spell: 'ice-knife', target: 'b' });
    expect([lost(match, 'b'), lost(match, 'c'), lost(match, 'd')]).toEqual([6, 6, 0]);
  });
});

describe('Hallow’s Extradimensional Interference', () => {
  it('keeps only the creature types its caster chooses from teleporting in or out', () => {
    const leaps = (kind: string, then: number) => {
      const match = cast('hallow', { quick: true, b: { at: [15, 2], knows: ['misty-step'], fields: { castsAs: 5, noMaterial: true, creatureType: kind } }, also: ['misty-step'], space: { width: 40, height: 5, levels: 1 } });
      act(match, 'a', 'cast', { spell: 'hallow', target: 'a' });
      act(match, 'a', 'pickOption', { choice: 'hallow-interference' });
      // No ward against anyone, and then the further effect on Fiends.
      for (const choice of ['', 'fiend', '']) act(match, 'a', 'choosePart', { choice });
      end(match, 'a');
      act(match, 'b', 'castStep', { spell: 'misty-step' });
      placeAt(match, 'b', cell(10, 2));
      match.advance();
      const out = fields(match, 'b').pos.x;
      // A step that crosses no edge is free to anyone.
      end(match, 'b', 'a');
      act(match, 'b', 'castStep', { spell: 'misty-step' });
      placeAt(match, 'b', cell(then, 2));
      match.advance();
      return [out, fields(match, 'b').pos.x];
    };
    // The ward reaches as far as x 13.
    expect([leaps('fiend', 18), leaps('humanoid', 7)]).toEqual([[15, 18], [10, 7]]);
  });
});

describe('what a spell takes and is cast on', () => {
  it('has Find the Path need its divination tools', () => {
    const may = (bare: boolean) => {
      const match = cast('find-the-path', { bare, quick: true, a: { fields: { noMaterial: false } }, entities: [{ id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } }], links: [{ rel: 'holds', from: 'a', to: 'pouch' }] });
      return offered(match, 'cast').some((p) => p.spell === 'find-the-path');
    };
    expect([may(true), may(false)]).toEqual([false, true]);
  });

  it('has Light go on something its caster holds, and on no other creature', () => {
    const match = cast('light', { b: { side: 'red', at: [2, 2] } });
    expect(new Set(offered(match, 'cast').filter((p) => p.spell === 'light').map((p) => p.target))).toEqual(new Set(['a']));
  });
});

/** A referee's push of a crate, since a thing moves only by a spell. */
const porter = withModule({
  requires: ['core', 'combat', 'equipment', 'magic', 'spells-3-objects'],
  intents: {
    testMove: { actor: 'creature', params: { to: { type: 'cell', in: 'cellsWithin(reports.me[0].fields.pos, 200)' } }, effects: [{ each: 'thing', in: 'all.thing', do: [{ set: { 'thing.lies': '[to]' } }] }, { call: 'refresh', with: { who: 'actor' } }] },
  },
});

describe('a spell on an object', () => {
  // `a` stands at x 1 and the crate lies at x 9, on a row long enough that 15 feet of it is plain to see.
  const crate = { id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', size: 'small', lies: [cell(9, 2)] } };
  const laid = (spell: string, choice = 'crate') => {
    const match = cast(spell, { reg: porter, entities: [crate], space: { width: 40, height: 5, levels: 4 } });
    act(match, 'a', 'castAt', offered(match, 'castAt').find((p) => p.spell === spell)!);
    act(match, 'a', 'choosePart', { choice });
    return match;
  };
  const dark = (match: Match, x: number) => read(match, `cellAt(cell(${x}, 2, 0)).gloom`);

  it('fills an Emanation from a loose thing with Darkness, wherever its caster pointed', () => {
    const match = laid('darkness');
    expect([dark(match, 9), dark(match, 12), dark(match, 13), dark(match, 1)]).toEqual([true, true, false, false]);
  });

  it('stays at its point where its caster keeps to it', () => {
    const match = laid('darkness', 'point');
    expect(works(match).map((w) => w.thing)).toEqual(['']);
  });

  it('has the Darkness go with the thing as it is moved', () => {
    const match = laid('darkness');
    rule(match, 'a', 'testMove', { to: cell(20, 2) });
    expect([dark(match, 20), dark(match, 9)]).toEqual([true, false]);
  });

  it('has an opaque cover block the Darkness until it is taken off', () => {
    const match = laid('darkness');
    rule(match, 'a', 'coverArea', { shut: true });
    expect(dark(match, 9)).toBe(false);
    rule(match, 'a', 'coverArea', { shut: false });
    expect(dark(match, 9)).toBe(true);
  });

  it('fills an Emanation from a loose thing with Daylight, which goes with it and is blocked alike', () => {
    const match = laid('daylight');
    const shine = () => read(match, 'all.glow.map(g, [g.pos.x, g.bright])');
    expect([works(match)[0].aim.x, shine()]).toEqual([9, [[9, 60]]]);
    rule(match, 'a', 'coverArea', { shut: true });
    expect(shine()).toEqual([]);
    rule(match, 'a', 'coverArea', { shut: false });
    rule(match, 'a', 'testMove', { to: cell(20, 2) });
    expect(shine()).toEqual([[20, 60]]);
  });
});
