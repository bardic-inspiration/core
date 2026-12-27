// Spells cast from items and Spell Scrolls (SRD 5.2 "Spells Cast from Items", "Spell Scroll").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, rule, table, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', classes: ['wizard'], ...more } });
const item = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'item', fields: { name: id, ...more } });
const scroll = (id: string, of: string, more: Record<string, unknown> = {}) => item(id, { category: 'scroll', consumable: true, scrollSpell: of, ...more });

/** `a`, who holds `things`, and `b` four squares off. `a` has no spells or slots of its own unless said. */
function armed(things: ReturnType<typeof item>[], spells: Record<string, unknown>[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}): Match {
  return table([{ id: 'a', at: [1, 2], ...a }, { id: 'b', at: [5, 2], ...b }], {
    ...more,
    entities: [...spells, ...things, ...(more.entities ?? [])],
    links: [...things.map((thing) => ({ rel: 'holds', from: 'a', to: thing.id })), ...(more.links ?? [])],
  });
}
const options = (match: Match, intent = 'cast') => (rollSaves(match), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const charges = (match: Match, id: string) => (match.state.entities[id].fields as any).charges;
const spellRolls = (match: Match) => match.log.filter((e: any) => e.t === 'signal' && e.name === 'spell.cast').map((e: any) => e.args);

const wand = (more: Record<string, unknown> = {}) => item('wand', { category: 'wand', spells: ['s'], chargesMax: 7, charges: 7, ...more });

describe('a spell cast from an item', () => {
  it('spends charges and no slot, and needs no components', () => {
    const match = armed([wand()], [spell('s', { material: true })], { has: 'silenced', wields: ['club', 'bow'] }, {}, { rolls: [3, 3, 1] });
    act(match, 'a', 'cast', { spell: 's', via: 'wand' });
    expect([lost(match, 'b'), charges(match, 'wand'), fields(match, 'a').slotsSpent]).toEqual([6, 6, {}]);
    // Nothing about it is seen or heard, so it cannot be countered.
    expect(spellRolls(match)[0]).toMatchObject({ heard: false, shown: false });
  });

  it('is cast at its own level, or higher by extra charges where the item says', () => {
    const levels = (more: Record<string, unknown>) => options(armed([wand(more)], [spell('s')])).map((o) => o.slot);
    expect(levels({})).toEqual([1]);
    expect(levels({ spellUpcast: { s: 2 } })).toEqual([1, 2, 3]);
    expect(levels({ spellUpcast: { s: 2 }, charges: 2 })).toEqual([1, 2]);
    expect(levels({ spellLevel: { s: 3 } })).toEqual([3]);
    const match = armed([wand({ spellUpcast: { s: 2 }, spellCost: { s: 2 } })], [spell('s')], {}, {}, { rolls: [1, 1, 1] });
    act(match, 'a', 'cast', { spell: 's', slot: 3 });
    expect(charges(match, 'wand')).toBe(3);
  });

  it('is not offered without the charges', () => {
    expect(options(armed([wand({ charges: 0 })], [spell('s')]))).toEqual([]);
  });

  it('uses the item DC and attack bonus, or its user’s own, with a modifier of +0 for one with no spellcasting', () => {
    const dc = (more: Record<string, unknown>, a: Partial<Who> = {}) => {
      const match = armed([wand(more)], [spell('s')], a, {}, { rolls: [3, 3, 10] });
      act(match, 'a', 'cast', { spell: 's' });
      return match.log.filter((e: any) => e.t === 'signal' && e.name === 'd20.prepare').map((e: any) => e.args.dc).at(-1);
    };
    expect(dc({ itemDc: 17 })).toBe(17);
    // 8 + Proficiency 2 + nothing.
    expect(dc({})).toBe(10);
    expect(dc({}, { knows: ['s'], fields: { castsAs: 3, castingAbility: 'str' } })).toBe(13);
    // It picks the best of its abilities.
    expect(dc({}, { fields: { castsAs: 3, castingAbility: 'int', moreCasting: ['str'] } })).toBe(13);
  });

  it('casts a damage cantrip at the lowest caster level', () => {
    const match = armed([wand()], [spell('s', { level: 0, dice: 1 })], { fields: { castsAs: 17 } }, {}, { rolls: [4, 1] });
    act(match, 'a', 'cast', { spell: 's', via: 'wand' });
    expect(lost(match, 'b')).toBe(4);
  });

  it('takes the casting time the item gives it, and may spare its user alone', () => {
    const match = armed([wand({ spellTime: { s: 'bonus' }, spellsAlone: ['s'] })], [spell('s', { form: 'temporary' })], {}, {}, { rolls: [3, 3] });
    expect(options(match).map((o) => o.target)).toEqual(['a']);
    act(match, 'a', 'cast', { spell: 's' });
    expect([fields(match, 'a').action, fields(match, 'a').bonus, fields(match, 'a').tempHp]).toEqual([1, 0, 6]);
  });

  it('is cast through a wand that serves as an Arcane Focus', () => {
    const casts = (lists: string[]) => options(armed([wand({ spells: [] })], [spell('m', { material: true, somatic: false })],
      { knows: ['m'], fields: { castsAs: 3, tags: lists } }, {}, { reg: undefined })).length > 0;
    expect(casts([])).toBe(false);
  });
});

describe('a Spell Scroll', () => {
  const reader = { fields: { castsAs: 5, spellLists: ['wizard'] } };

  it('casts its spell with the DC of its level, and crumbles, without a Material component', () => {
    const match = armed([scroll('page', 's')], [spell('s', { material: true })], reader, {}, { rolls: [3, 3, 10] });
    act(match, 'a', 'cast', { spell: 's', via: 'page' });
    expect(match.log.filter((e: any) => e.t === 'signal' && e.name === 'd20.prepare').map((e: any) => e.args.dc).at(-1)).toBe(13);
    // The target's 10 + 2 does not meet DC 13.
    expect(['page' in match.state.entities, lost(match, 'b')]).toEqual([false, 6]);
  });

  it('takes its DC and attack bonus from the table by level, or from its scribe', () => {
    const dc = (level: number, more: Record<string, unknown> = {}) => {
      const match = armed([scroll('page', 's', more)], [spell('s', { level })], { fields: { castsAs: 17, spellLists: ['wizard'] } }, {}, { rolls: [3, 3, 10] });
      act(match, 'a', 'cast', { spell: 's' });
      return match.log.filter((e: any) => e.t === 'signal' && e.name === 'd20.prepare').map((e: any) => e.args.dc).at(-1);
    };
    expect([dc(1), dc(3), dc(5), dc(7), dc(9)]).toEqual([13, 15, 17, 18, 19]);
    expect(dc(1, { scrollDc: 16 })).toBe(16);
  });

  it('is read only by one whose spell list has the spell, and who can read', () => {
    const offered = (a: Partial<Who>, more: Record<string, unknown> = {}) => options(armed([scroll('page', 's')], [spell('s', more)], a)).length > 0;
    expect(offered(reader)).toBe(true);
    expect(offered({ fields: { spellLists: ['bard'] } })).toBe(false);
    // A feature can add a spell to its list.
    expect(offered({ fields: { listed: ['s'] } })).toBe(true);
    expect(offered({ fields: { spellLists: ['wizard'], illiterate: true } })).toBe(false);
  });

  it('takes a check for a spell of a level its reader cannot cast, and is lost on a failure', () => {
    const run = (roll: number) => {
      const match = armed([scroll('page', 's')], [spell('s', { level: 3 })], { fields: { castsAs: 1, spellLists: ['wizard'], castingAbility: 'int' } }, {}, { rolls: [roll, 1, 1, 1] });
      act(match, 'a', 'cast', { spell: 's' });
      return ['page' in match.state.entities, lost(match, 'b') > 0];
    };
    // Intelligence +0 against DC 13.
    expect(run(12)).toEqual([false, false]);
    expect(run(13)).toEqual([false, true]);
  });

  it('is kept when its casting is interrupted', () => {
    const counter = spell('c', { level: 3, form: 'counter', time: 'reaction', range: 60, save: 'con' });
    const match = table([{ id: 'a', at: [1, 2], fields: { spellLists: ['wizard'] } }, { id: 'b', at: [5, 2], knows: ['c'], fields: { castsAs: 5 } }], {
      entities: [spell('s'), counter, scroll('page', 's')], links: [{ rel: 'holds', from: 'a', to: 'page' }], rolls: [1],
    });
    act(match, 'a', 'cast', { spell: 's' });
    act(match, 'b', 'counterspell', { spell: 'c' });
    expect(['page' in match.state.entities, lost(match, 'b'), fields(match, 'a').action]).toEqual([true, 0, 0]);
  });

  it('is copied into a Wizard’s spellbook, and destroyed whether the check succeeds or not', () => {
    const run = (roll: number) => {
      const match = armed([scroll('page', 's')], [spell('s')], reader, {}, { rolls: [roll] });
      rule(match, 'a', 'copyScroll', { item: 'page' });
      return [value(match, 'a', 'learned.map(s, s.id)'), 'page' in match.state.entities];
    };
    expect(run(11)).toEqual([['s'], false]);
    expect(run(10)).toEqual([[], false]);
  });
});

describe('a casting of a minute or more from a Spell Scroll', () => {
  const long = spell('s', { castSeconds: 60 });
  const started = () => {
    const match = armed([scroll('page', 's')], [long], { fields: { castsAs: 5, spellLists: ['wizard'] } }, {}, { initiative: [20, 1], rolls: [3, 3, 10] });
    act(match, 'a', 'beginCast', { spell: 's', via: 'page', rite: false });
    return match;
  };

  it('takes the Magic action of each turn, and keeps the scroll until it is cast', () => {
    const match = started();
    expect(options(match, 'cast')).toEqual([]);
    for (let i = 0; i < 9; i++) {
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
      act(match, 'a', 'keepCasting');
    }
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect('page' in match.state.entities).toBe(true);
    act(match, 'a', 'cast', { spell: 's', via: 'page', target: 'b' });
    expect(['page' in match.state.entities, lost(match, 'b')]).toEqual([false, 6]);
  });

  it('keeps the scroll when it is broken off', () => {
    const match = started();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect('page' in match.state.entities).toBe(true);
  });
});
