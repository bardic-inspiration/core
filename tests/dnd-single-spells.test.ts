// What single spells do where a simple rule and the SRD's own differ: whom a caster has to see, how far a hold
// reaches, where a conjured thing stands, and what a spell dispels. The spells are read from content.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { choose, placeAt, read as readState, rollSaves } from './helpers.ts';
import { fields, inflict, offers, registry, rule, table, targets, value, type Table, type Who } from './dnd-table.ts';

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
}

/** `a`, a caster of level 17 who knows `spells` from content and goes first, and `b`, an enemy four squares off. */
function cast(spells: string | string[], { a = {}, b = {}, others = [], also = [], rolls = [], entities = [], links = [], ...more }: Cast = {}): Match {
  const ids = [spells].flat();
  const loaded = from(...ids, ...also);
  const parts = ids.map((id) => ({ id: `${id}-part`, kind: 'item', fields: { name: 'part', componentFor: id } }));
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
