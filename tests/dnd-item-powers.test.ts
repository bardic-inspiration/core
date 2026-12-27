// Magic item powers (SRD 5.2 "Magic Items"): against spells, potions mixed, spells stored, absorbed and turned, a
// broken staff, a talisman, and what an item gives besides.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, offers, rule, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', classes: ['wizard'], ...more } });
const item = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'item', fields: { name: id, ...more } });
const holds = (from: string, to: string) => ({ rel: 'holds', from, to });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);

/** `a`, a caster, and `b` four squares off with `things`. */
function against(things: ReturnType<typeof item>[], rolls: number[], more: Record<string, unknown> = {}, b: Partial<Who> = {}, a: Partial<Who> = {}): Match {
  return table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 5 }, ...a }, { id: 'b', at: [5, 2], ...b }],
    { entities: [spell('s', more), ...things], links: things.map((t) => holds('b', t.id)), rolls });
}

describe('against spells', () => {
  it('gives Advantage on saves against them', () => {
    const match = against([item('shield', { magicResistance: true })], [3, 3, 1, 20]);
    act(match, 'a', 'cast', { spell: 's' });
    expect(lost(match, 'b')).toBe(0);
  });

  it('turns a failed save into a success for a charge and a Reaction', () => {
    const match = against([item('staff', { savesFailed: true, chargesMax: 3, charges: 3 })], [3, 3, 1]);
    act(match, 'a', 'cast', { spell: 's' });
    act(match, 'b', 'succeedSave');
    expect([lost(match, 'b'), fields(match, 'b').reaction, (match.state.entities.staff.fields as any).charges]).toEqual([0, 0, 2]);
  });

  it('is not asked for a save that Heroic Inspiration has turned already', () => {
    const match = against([item('staff', { savesFailed: true, chargesMax: 3, charges: 3 })], [3, 3, 1, 20], {}, { fields: { inspiration: true } });
    // Initiative is a D20 Test too.
    act(match, 'b', 'keepDice');
    act(match, 'a', 'cast', { spell: 's' });
    act(match, 'b', 'rerollDie');
    expect(offers(match)).not.toContain('succeedSave');
    expect([lost(match, 'b'), fields(match, 'b').reaction, (match.state.entities.staff.fields as any).charges]).toEqual([0, 1, 3]);
  });

  it('absorbs a spell on its bearer alone, up to the levels it can take', () => {
    const match = against([item('rod', { absorbs: 1 })], [3, 3]);
    act(match, 'a', 'cast', { spell: 's' });
    act(match, 'b', 'absorbSpell');
    expect([lost(match, 'b'), (match.state.entities.rod.fields as any).absorbed, fields(match, 'a').slotsSpent]).toEqual([0, 1, { 1: 1 }]);
    const full = against([item('rod', { absorbs: 1, absorbed: 1 })], [3, 3, 1]);
    act(full, 'a', 'cast', { spell: 's' });
    expect(lost(full, 'b')).toBe(6);
  });

  it('turns a spell saved against back on its caster', () => {
    // b saves with Advantage, then a fails its own save against the spell turned back.
    const match = against([item('ring', { turnsSpells: true })], [20, 20, 2, 2, 1], {});
    act(match, 'a', 'cast', { spell: 's' });
    act(match, 'b', 'turnSpell');
    expect([lost(match, 'b'), lost(match, 'a') > 0]).toEqual([0, true]);
  });
});

describe('potions mixed', () => {
  const potion = (id: string, temp: number) => item(id, { category: 'potion', consumable: true, useCost: 'bonus', tempFlat: temp, imposes: 'invisible', lasts: 600 });
  const second = (roll: number, temp = 6) => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [9, 2] }], { entities: [potion('one', temp), potion('two', temp)], links: [holds('a', 'one'), holds('a', 'two')], rolls: [roll, 5, 5, 5, 5, 1, 1] });
    act(match, 'a', 'use', { item: 'one', target: 'a' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'use', { item: 'two', target: 'a' });
    return match;
  };

  it('explodes on a 01, is lost from 02 to 15, halved to 35, normal to 90 and doubled to 99', () => {
    expect([lost(second(1), 'a'), has(second(1), 'a', 'invisible')]).toEqual([14, false]);
    expect(has(second(12), 'a', 'invisible')).toBe(false);
    expect(Object.values(second(30, 0).state.entities).some((e: any) => e.kind === 'effect' && e.fields.timeLeft > 0 && e.fields.timeLeft < 600)).toBe(true);
    expect(has(second(50), 'a', 'invisible')).toBe(true);
    // The second potion's ten minutes are twenty.
    expect(Object.values(second(95, 0).state.entities).some((e: any) => e.kind === 'effect' && e.fields.timeLeft >= 1200)).toBe(true);
  });
});

describe('a stored spell', () => {
  it('is cast into an item with the caster’s slot, and out of it with the caster’s numbers', () => {
    const ring = item('ring', { stores: 5 });
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2] }],
      { entities: [spell('s'), ring], links: [holds('a', 'ring')], rolls: [3, 3, 1] });
    act(match, 'a', 'storeSpell', { spell: 's', item: 'ring' });
    expect([fields(match, 'a').slotsSpent, lost(match, 'b')]).toEqual([{ 1: 1 }, 0]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 's', via: 'ring' });
    expect([lost(match, 'b'), fields(match, 'a').slotsSpent]).toEqual([6, { 1: 1 }]);
  });
});

describe('a broken staff', () => {
  it('bursts by the charges left, and its breaker may leave for another plane', () => {
    const run = (luck: number) => {
      const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2] }],
        { entities: [item('staff', { retributive: 4, chargesMax: 5, charges: 2 })], links: [holds('a', 'staff')], rolls: [luck, 1] });
      act(match, 'a', 'breakStaff', { item: 'staff' });
      return [lost(match, 'b'), fields(match, 'a').departed, lost(match, 'a'), 'staff' in match.state.entities];
    };
    expect(run(2)).toEqual([8, true, 0, false]);
    expect(run(1)).toEqual([8, false, 22, false]);
  });
});

describe('a talisman', () => {
  it('burns one of the opposed morals who holds it, again each turn', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: { morals: 'evil' } }, { id: 'b', at: [3, 2] }],
      { entities: [item('t', { opposes: 'evil' })], links: [holds('a', 't')], rolls: [1, 1, 1, 1, 1, 1, 1, 1] });
    expect(lost(match, 'a')).toBe(8);
  });

  it('reads the alignment chosen for a character', () => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2] }], { entities: [item('t', { opposes: 'evil' })], links: [holds('a', 't')] });
    rule(match, 'a', 'setAlignment', { ethics: 'lawful', morals: 'evil' });
    expect([fields(match, 'a').ethics, fields(match, 'a').morals]).toEqual(['lawful', 'evil']);
  });

  it('opens a fissure under one, which dies on a failed save or takes Psychic damage', () => {
    const run = (rolls: number[]) => {
      const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2], fields: { morals: 'evil' } }],
        { entities: [item('t', { talisman: true, opposes: 'evil', chargesMax: 7, charges: 7 })], links: [holds('a', 't')], rolls });
      act(match, 'a', 'openFissure', { item: 't', target: 'b' });
      return [fields(match, 'b').dead, lost(match, 'b')];
    };
    expect(run([1])[0]).toBe(true);
    expect(run([20, 1, 1, 1, 1])).toEqual([false, 4]);
  });
});

describe('what an item gives besides', () => {
  it('gives Advantage on Initiative, and water to breathe', () => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2] }],
      { entities: [item('helm', { initiativeAdvantage: true }), item('cloak', { waterBreathing: true })], links: [holds('a', 'helm'), holds('b', 'cloak')], initiative: [20, 2, 1] });
    expect(d20s(match)).toBe(3);
    rule(match, 'b', 'submerge');
    rule(match, 'a', 'submerge');
    expect([fields(match, 'b').breathLeft, fields(match, 'a').breathLeft >= 0]).toEqual([-1, true]);
  });

  it('lets attacks ignore Half Cover', () => {
    const hit = (ignores: number) => {
      const match = table([{ id: 'a', at: [1, 2], wields: ['bow'] }, { id: 'c', at: [3, 2], side: 'a' }, { id: 'b', at: [5, 2] }],
        { entities: [item('wand', { ignoresCover: ignores })], links: [holds('a', 'wand')], rolls: [7, 1] });
      act(match, 'a', 'attack', { target: 'b' });
      return lost(match, 'b') > 0;
    };
    expect([hit(1), hit(0)]).toEqual([true, false]);
  });

  it('counts an item as no spellcasting for Attunement', () => {
    const match = table([{ id: 'a' }, { id: 'b' }], { entities: [item('w', { spells: ['s'] }), spell('s')], links: [holds('a', 'w')] });
    expect(value(match, 'a', 'spellcaster')).toBe(false);
  });

  it('takes a vial more for each size over Medium, and needs them', () => {
    const oil = (id: string) => item(id, { name: 'oil', useCost: 'magic', consumable: true, administer: true, perSize: true, imposes: 'invisible', lasts: 60 });
    const uses = (vials: string[]) => {
      const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [2, 2], side: 'a', fields: { size: 'large' } }, { id: 'c', at: [9, 2] }],
        { entities: vials.map(oil), links: vials.map((v) => holds('a', v)) });
      act(match, 'a', 'use', { item: vials[0], target: 'b' });
      return [has(match, 'b', 'invisible'), vials.filter((v) => v in match.state.entities).length];
    };
    expect(uses(['x', 'y'])).toEqual([true, 0]);
    expect(uses(['x'])).toEqual([false, 1]);
  });

  it('cannot take a command word from one in a Silence', () => {
    const match = table([{ id: 'a', has: 'silenced' }, { id: 'b' }], { entities: [item('w', { useCost: 'magic', command: true, tempFlat: 3 })], links: [holds('a', 'w')] });
    act(match, 'a', 'use', { item: 'w', target: 'a' });
    expect(fields(match, 'a').tempHp).toBe(0);
  });

  it('gives a potion’s effect with no spell cast', () => {
    const match = table([{ id: 'a' }, { id: 'b' }], { entities: [item('p', { category: 'potion', consumable: true, useCost: 'bonus', imposes: 'invisible', lasts: 3600 })], links: [holds('a', 'p')] });
    act(match, 'a', 'use', { item: 'p', target: 'a' });
    expect([has(match, 'a', 'invisible'), match.log.some((e: any) => e.name === 'spell.cast')]).toEqual([true, false]);
    expect(offers(match)).toContain('endTurn');
  });
});

describe('what the rules of items add to other rules', () => {
  it('draws whoever is near into the Astral Plane when one extradimensional space is put in another', () => {
    const bag = (id: string) => item(id, { holdsWeight: 500, weight: 15, extradimensional: true });
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2] }, { id: 'c', at: [9, 2] }],
      { entities: [bag('one'), bag('two')], links: [holds('a', 'one'), holds('a', 'two')] });
    rule(match, 'a', 'stash', { item: 'one', container: 'two' });
    expect(['a', 'b', 'c'].map((id) => fields(match, id).departed)).toEqual([true, true, false]);
  });

  it('makes a Rod, Staff or Wand an Arcane Focus, and a talisman a Holy Symbol', () => {
    const casts = (focus: Record<string, unknown>, lists: string) => {
      const reg = withModule({ requires: ['core', 'equipment'], kinds: { creature: { derived: { classed: { sources: { tagged: 'c in self.tags' } } } } } });
      const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 3, tags: [lists] } }, { id: 'b', at: [5, 2] }],
        { reg, entities: [spell('s', { material: true, somatic: false }), item('f', focus)], links: [holds('a', 'f')] });
      return offers(match).includes('cast');
    };
    expect([casts({ category: 'wand' }, 'wizard'), casts({ category: 'staff' }, 'warlock'), casts({ category: 'rod' }, 'cleric')]).toEqual([true, true, false]);
    expect(casts({ focusFor: ['cleric', 'paladin'] }, 'cleric')).toBe(true);
  });

  it('lets one who casts from its own traits attune to an item for spellcasters', () => {
    const orb = item('orb', { attunement: true, spellcasters: true });
    const attuned = (knows: string[]) => {
      const match = table([{ id: 'a', knows }, { id: 'b' }], { entities: [spell('s'), orb], links: [holds('a', 'orb')] });
      rule(match, 'a', 'attune', { item: 'orb' });
      rule(match, 'a', 'advanceTime', { seconds: 3600 });
      return fields(match, 'a').attuned;
    };
    expect([attuned(['s']), attuned([])]).toEqual([['orb'], []]);
  });

  it('rolls its own attack with the bonus it states', () => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [5, 2] }],
      { entities: [spell('z', { form: 'attack', dice: 1, die: 4 }), item('w', { spells: ['z'], itemAttack: 9 })], links: [holds('a', 'w')], rolls: [2, 3] });
    act(match, 'a', 'cast', { spell: 'z' });
    expect(lost(match, 'b')).toBe(3);
  });

  it('keeps a spell’s casting time', () => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [5, 2] }],
      { entities: [spell('s', { time: 'bonus' }), item('w', { spells: ['s'] })], links: [holds('a', 'w')], rolls: [1, 1, 1] });
    act(match, 'a', 'cast', { spell: 's' });
    expect([fields(match, 'a').bonus, fields(match, 'a').action]).toEqual([0, 1]);
  });

  it('breaks the curse on an item with magic that removes curses', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['r'], fields: { castsAs: 1 } }, { id: 'b', at: [2, 2], side: 'a', fields: { attuned: ['idol'] } }, { id: 'c', at: [9, 2] }],
      { entities: [spell('r', { form: 'special', friendly: true, removesCurse: true }), item('idol', { cursed: true, attunement: true })], links: [holds('b', 'idol')] });
    act(match, 'a', 'cast', { spell: 'r', target: 'b' });
    expect(fields(match, 'b').attuned).toEqual([]);
  });
});

describe('crafting what casts', () => {
  const day = (match: Match, product: string) => rule(match, 'a', 'workDay', { product, helper: '', more: 0 });
  const scribe = (knows: string[], level: number, extra: Record<string, unknown> = {}) =>
    table([{ id: 'a', knows, fields: { castsAs: 17, skills: ['arcana'], purse: { cp: 0, sp: 0, ep: 0, gp: 100000, pp: 0 }, ...extra } }, { id: 'b' }],
      { entities: [spell('s', { level })] });

  it('gives a scroll the scribe’s DC, attack bonus and cantrip level', () => {
    const match = scribe(['s'], 0);
    rule(match, 'a', 'scribe', { spell: 's' });
    day(match, 's');
    const scroll = Object.values(match.state.entities).find((e: any) => e.kind === 'item') as any;
    expect([scroll.fields.scrollDc, scroll.fields.scrollAttack, scroll.fields.scrollTier]).toEqual([value(match, 'a', 'spellDc'), value(match, 'a', 'spellAttack'), 4]);
  });

  it('takes a magic item’s spells prepared on every day', () => {
    const made = (knows: string[]) => {
      const wand = item('wand', { rarity: 'common', spells: ['s'], craftTool: 'woodcarvers' });
      const match = table([{ id: 'a', knows, fields: { toolTraining: ['woodcarvers'], skills: ['arcana'], purse: { cp: 0, sp: 0, ep: 0, gp: 1000, pp: 0 } } }, { id: 'b' }],
        { entities: [spell('s'), wand, item('woodcarvers', { tool: 'woodcarvers' })], links: [holds('a', 'woodcarvers')] });
      rule(match, 'a', 'craft', { thing: 'wand', base: '' });
      day(match, 'wand');
      return Object.values(match.state.entities).find((e: any) => e.kind === 'work') as any;
    };
    expect([made(['s'])?.fields.done, made([])?.fields.done ?? 0]).toEqual([1, 0]);
  });
});
