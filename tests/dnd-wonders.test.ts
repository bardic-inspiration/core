// Magic items of SRD 5.2 "Magic Items A-Z" whose effects the `wonders` module holds, one unit at a time.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { BASE, fields, offers, rule, signals, table, value, type Table, type Who } from './dnd-table.ts';

const ARROWS = { ammo: { none: 0, arrow: 20, bolt: 0, bullet: 0, needle: 0 } };
const from = (...ids: string[]) => ids.map((id) => ({ id, from: id }));

/** `a` with `items` it holds and is attuned to, and `b` 5 feet away unless said otherwise. */
function bearing(items: string[], a: Partial<Who> = {}, b: Partial<Who> = {}, { entities = [], links = [], ...options }: Table = {}, weapons: string[] = []): Match {
  return table([{ id: 'a', ...a, fields: { attuned: [...items, ...weapons], ...a.fields } }, { id: 'b', fields: { hitDice: 20 }, ...b }], {
    ...options,
    entities: [...from(...items), ...weapons.map((id) => ({ from: id })), ...entities],
    links: [
      ...items.map((to) => ({ rel: 'holds', from: 'a', to })),
      ...weapons.map((to) => ({ rel: 'wields', from: 'a', to })),
      ...links,
    ],
  });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const speed = (match: Match) => value(match, 'a', 'speedNow') as number;

describe('speed', () => {
  it('doubles with Boots of Speed while they are active', () => {
    const match = bearing(['boots-of-speed']);
    expect(speed(match)).toBe(30);
    act(match, 'a', 'use', { item: 'boots-of-speed', target: 'a' });
    expect(speed(match)).toBe(60);
  });

  it('is at least 30 in Boots of Striding and Springing', () => {
    expect(speed(bearing(['boots-of-striding-and-springing'], { fields: { speed: 20 } }))).toBe(30);
    expect(speed(bearing(['boots-of-striding-and-springing'], { fields: { speed: 40 } }))).toBe(40);
  });

  it('is not cut by Heavy Armor in Boots of Striding and Springing', () => {
    const plated = (items: string[]) => speed(bearing(items, { fields: { ability: { ...BASE.ability, str: 10 } } }, {}, { entities: [{ from: 'plate-armor' }], links: [{ rel: 'dons', from: 'a', to: 'plate-armor' }] }));
    expect([plated([]), plated(['boots-of-striding-and-springing'])]).toEqual([20, 30]);
  });

  it('rises by 30 feet for a horse with all four Horseshoes of Speed on, and for nobody who holds them', () => {
    const match = bearing(['horseshoes-of-speed'], { side: 'x', fields: { hoofed: false } }, { side: 'x', fields: { hitDice: 20, hoofed: true, speed: 60 } });
    const horse = () => value(match, 'b', 'speedNow');
    const round = () => { act(match, 'a', 'endTurn'); act(match, 'b', 'endTurn'); };
    expect([speed(match), horse()]).toEqual([30, 60]);
    for (let shoe = 0; shoe < 4; shoe++) {
      expect(horse()).toBe(60);
      act(match, 'a', 'affixShoe', { target: 'b', item: 'horseshoes-of-speed' });
      expect(fields(match, 'a').action).toBe(0);
      round();
    }
    // Nothing of the set is left in hand until one comes off again.
    expect([horse(), value(match, 'a', 'holds.size()'), offers(match).includes('affixShoe')]).toEqual([90, 0, false]);
    act(match, 'a', 'removeShoe', { target: 'b' });
    expect([horse(), value(match, 'a', 'holds.size()')]).toEqual([60, 1]);
  });

  it('puts Horseshoes of Speed on no hand, foot or foe', () => {
    expect(offers(bearing(['horseshoes-of-speed'], { side: 'x' }, { side: 'x' }))).not.toContain('affixShoe');
    expect(offers(bearing(['horseshoes-of-speed'], {}, { fields: { hoofed: true } }))).not.toContain('affixShoe');
  });
});

describe('Boots of Striding and Springing', () => {
  const BOOTS = ['boots-of-striding-and-springing'];

  it('keep the Speed of one who carries, or drags, more than it can', () => {
    const laden = (items: string[], load: Record<string, unknown>) => {
      const match = bearing(items, { fields: load });
      return [speed(match), value(match, 'a', 'pace')];
    };
    // Strength 16 carries 240 pounds.
    expect([laden([], { load: 241 }), laden(BOOTS, { load: 241 }), laden(BOOTS, { hauling: 300 })]).toEqual([[30, 5], [30, 30], [30, 30]]);
  });

  it('give a jump of 30 feet for 10 feet of movement, once a turn, while they are worn', () => {
    const match = bearing(BOOTS, {}, { at: [15, 2] });
    act(match, 'a', 'leap');
    act(match, 'a', 'jump', { to: { x: 7, y: 2, z: 0 } });
    expect([fields(match, 'a').movement, offers(match).includes('leap')]).toEqual([20, false]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(offers(match)).toContain('leap');
    rule(match, 'a', 'removeItem', { item: BOOTS[0] });
    act(match, 'a', 'dash');
    expect(offers(match)).not.toContain('leap');
  });
});

describe('defense', () => {
  it('adds 2 to AC with Bracers of Defense only with no armor and no Shield', () => {
    const bare = value(bearing([]), 'a', 'armorClass') as number;
    expect(value(bearing(['bracers-of-defense']), 'a', 'armorClass')).toBe(bare + 2);
    const armored = bearing(['bracers-of-defense'], {}, {}, { entities: [{ from: 'chain-mail' }], links: [{ rel: 'dons', from: 'a', to: 'chain-mail' }] });
    expect(value(armored, 'a', 'armorClass')).toBe(16);
  });

  it('gives the Robe of the Archmagi a base AC of 15 plus Dexterity and 2 more on the spell save DC', () => {
    const match = bearing(['robe-of-the-archmagi'], { fields: { castsAs: 5 } });
    expect(value(match, 'a', 'armorClass')).toBe(17);
    expect(value(match, 'a', 'spellDcBonus')).toMatchObject({ own: 2 });
  });

  it('turns Death Saving Throws of 9 or lower into 10 with a Periapt of Wound Closure', () => {
    const match = bearing(['periapt-of-wound-closure'], {}, {}, { rolls: [2] });
    rule(match, 'a', 'hurt', { amount: fields(match, 'a').hp, damageType: 'fire' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([fields(match, 'a').successes, fields(match, 'a').failures]).toEqual([1, 0]);
  });
});

describe('a Periapt of Wound Closure', () => {
  it('doubles the Hit Points a Hit Point Die gives back', () => {
    const healed = (items: string[]) => {
      const match = bearing(items, { fields: { hp: 1 } }, {}, { rolls: [3] });
      rule(match, 'a', 'shortRest');
      choose(match, 'a', 'spendHitDie', { die: 'd8' });
      match.advance();
      return fields(match, 'a').hp - 1;
    };
    // A 3 on the die, and Constitution's 1.
    expect([healed([]), healed(['periapt-of-wound-closure'])]).toEqual([4, 8]);
  });
});

describe('weapons', () => {
  it('gives Disadvantage with other weapons to the wielder of a Berserker Axe, and a Hit Point a level', () => {
    const plain = value(bearing([]), 'a', 'hpMax') as number;
    expect(value(bearing([], {}, {}, {}, ['berserker-axe']), 'a', 'hpMax')).toBeGreaterThan(plain);
    const match = bearing([], {}, {}, { rolls: [20, 2, 4], entities: [{ from: 'longsword' }], links: [{ rel: 'wields', from: 'a', to: 'longsword' }] }, ['berserker-axe']);
    act(match, 'a', 'attack', { target: 'b', weapon: 'longsword' });
    expect(fields(match, 'b').hp).toBe(value(match, 'b', 'hpMax'));
  });

  it('beheads on a 20 with a Vorpal Sword', () => {
    const match = bearing([], {}, {}, { rolls: [20, 1, 1] }, ['vorpal-sword']);
    act(match, 'a', 'attack', { target: 'b', weapon: 'vorpal-sword' });
    expect(fields(match, 'b').dead).toBe(true);
  });

  it('stops healing after a failed save against a Sword of Wounding', () => {
    const match = bearing([], {}, {}, { rolls: [15, 1, 1] }, ['sword-of-wounding']);
    act(match, 'a', 'attack', { target: 'b', weapon: 'sword-of-wounding' });
    const hurt = fields(match, 'b').hp;
    rule(match, 'b', 'mend', { amount: 5 });
    expect(fields(match, 'b').hp).toBe(hurt);
  });
});

describe('slots', () => {
  it('draws a spent slot back from a Pearl of Power, once a day', () => {
    const match = bearing(['pearl-of-power'], { fields: { castsAs: 5, slotsSpent: { 1: 1 } } });
    act(match, 'a', 'drawPearl', { item: 'pearl-of-power', level: 1 });
    expect(fields(match, 'a').slotsSpent).toEqual({ 1: 0 });
    expect(offers(match)).not.toContain('drawPearl');
  });
});

describe('against the elements and the fall', () => {
  it('keeps off extreme cold in Boots of the Winterlands, and with a Ring of Warmth', () => {
    for (const worn of ['boots-of-the-winterlands', 'ring-of-warmth']) {
      const match = bearing([worn], {}, {}, { rolls: [1] });
      rule(match, 'a', 'endureCold', { dc: 10 });
      rollSaves(match);
      expect(fields(match, 'a').exhaustion).toBe(0);
    }
    const bare = bearing([], {}, {}, { rolls: [1] });
    rule(bare, 'a', 'endureCold', { dc: 10 });
    rollSaves(bare);
    expect(fields(bare, 'a').exhaustion).toBe(1);
  });

  it('lets the wearer of a Necklace of Adaptation breathe under water', () => {
    expect(value(bearing(['necklace-of-adaptation']), 'a', 'breathesWater')).toBe(true);
  });

  it('sinks gently with a Ring of Feather Falling', () => {
    const match = bearing(['ring-of-feather-falling'], { at: [1, 2, 3] });
    expect([(fields(match, 'a').pos as { z: number }).z, fields(match, 'a').hp]).toEqual([0, value(match, 'a', 'hpMax')]);
  });
});

describe('attacks', () => {
  it('takes 2 from a ranged attack against an Arrow-Catching Shield', () => {
    // Armor Class 10: an 8 and the bow's +4 would hit.
    const shot = table([{ id: 'a', wields: ['bow'], fields: ARROWS }, { id: 'b', at: [6, 2], fields: { hitDice: 20, attuned: ['arrow-catching-shield'] } }],
      { entities: [{ from: 'arrow-catching-shield' }], links: [{ rel: 'dons', from: 'b', to: 'arrow-catching-shield' }], rolls: [7, 3] });
    act(shot, 'a', 'attack', { target: 'b', weapon: 'bow' });
    expect(fields(shot, 'b').hp).toBe(value(shot, 'b', 'hpMax'));
  });

  it('has Advantage against Elementals with a Ring of Elemental Command', () => {
    const match = bearing(['ring-of-elemental-command'], { wields: ['club'] }, { fields: { creatureType: 'elemental' } }, { rolls: [1, 15, 3] });
    act(match, 'a', 'attack', { target: 'b', weapon: 'club' });
    expect(fields(match, 'b').hp).toBeLessThan(value(match, 'b', 'hpMax') as number);
  });

  it('adds 2 to the damage of a Longbow with Bracers of Archery', () => {
    const lost = (items: string[]) => {
      const match = bearing(items, { fields: ARROWS }, { at: [8, 2] }, { rolls: [15, 3], links: [{ rel: 'wields', from: 'a', to: 'longbow' }], entities: [{ from: 'longbow' }] });
      act(match, 'a', 'attack', { target: 'b', weapon: 'longbow' });
      return (value(match, 'b', 'hpMax') as number) - fields(match, 'b').hp;
    };
    expect(lost(['bracers-of-archery']) - lost([])).toBe(2);
  });

  it('makes the wearer of Bracers of Archery proficient with both bows, and no other weapon', () => {
    const toHit = (weapon: string, items: string[]) => {
      const match = bearing(items, { fields: { ...ARROWS, weaponTraining: [] } }, { at: [2, 2] }, { rolls: [10, 10, 3], links: [{ rel: 'wields', from: 'a', to: weapon }], entities: [{ from: weapon }] });
      act(match, 'a', 'attack', { target: 'b', weapon });
      return signals(match, 'd20.rolled').find((s) => s.test === 'attack')!.total - 10;
    };
    const more = (weapon: string) => toHit(weapon, ['bracers-of-archery']) - toHit(weapon, []);
    expect(['longbow', 'shortbow', 'longsword'].map(more)).toEqual([2, 2, 0]);
  });

  it('is proficient with a Sun Blade whoever is with Longswords or with Shortswords', () => {
    const toHit = (more: Record<string, unknown>) => {
      const match = bearing([], { fields: { weaponTraining: ['simple'], ...more } }, {}, { rolls: [10, 3] }, ['sun-blade']);
      act(match, 'a', 'commandWeapon', { weapon: 'sun-blade' });
      act(match, 'a', 'attack', { target: 'b', weapon: 'sun-blade' });
      return signals(match, 'd20.rolled').find((s) => s.test === 'attack')!.total - 10;
    };
    // Strength 3, and the blade's 2. A Monk knows the Martial weapons that are Light, the Shortsword among them.
    expect([toHit({}), toHit({ weaponTraining: ['martial'] }), toHit({ monkLevel: 1, classOrder: ['monk'] })]).toEqual([5, 7, 7]);
  });

  it('has Advantage with an Oathbow against the sworn enemy it names', () => {
    const match = bearing([], { fields: ARROWS }, { at: [8, 2] }, { rolls: [1, 15, 3] }, ['oathbow']);
    act(match, 'a', 'swearEnemy', { target: 'b' });
    act(match, 'a', 'attack', { target: 'b', weapon: 'oathbow' });
    expect(fields(match, 'b').hp).toBeLessThan(value(match, 'b', 'hpMax') as number);
  });

  it('has Disadvantage with other weapons while the sworn enemy of an Oathbow lives', () => {
    const match = bearing([], {}, {}, { rolls: [20, 2, 4], links: [{ rel: 'wields', from: 'a', to: 'longsword' }], entities: [{ from: 'longsword' }] }, ['oathbow']);
    act(match, 'a', 'swearEnemy', { target: 'b' });
    act(match, 'a', 'attack', { target: 'b', weapon: 'longsword' });
    expect(fields(match, 'b').hp).toBe(value(match, 'b', 'hpMax'));
  });

  it('gives allies near a Holy Avenger Advantage on saves against magic', () => {
    const match = table([{ id: 'a', knows: ['s'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2], side: 'x' }, { id: 'c', at: [6, 2], side: 'x', fields: { attuned: ['holy-avenger'] } }], {
      entities: [{ id: 's', kind: 'spell', fields: { name: 's', level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', classes: ['wizard'] } }, { from: 'holy-avenger' }],
      links: [{ rel: 'wields', from: 'c', to: 'holy-avenger' }], rolls: [3, 3, 1, 20],
    });
    act(match, 'a', 'cast', { spell: 's' });
    expect(fields(match, 'b').hp).toBe(value(match, 'b', 'hpMax'));
  });

  it('weakens Strength and Constitution after a failed save against a Staff of Withering', () => {
    const match = bearing([], {}, {}, { rolls: [15, 3, 1] }, ['staff-of-withering']);
    act(match, 'a', 'attack', { target: 'b', weapon: 'staff-of-withering' });
    expect(Object.values(match.state.entities).some((e: any) => e.fields.withered)).toBe(true);
  });
});

describe('spells and bonds', () => {
  it('leaves the wearer of a Ring of Spell Turning unharmed on a save it makes', () => {
    const match = table([{ id: 'a', knows: ['s'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2], fields: { attuned: ['ring-of-spell-turning'] } }], {
      entities: [{ id: 's', kind: 'spell', fields: { name: 's', level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', classes: ['wizard'] } }, ...from('ring-of-spell-turning')],
      links: [{ rel: 'holds', from: 'b', to: 'ring-of-spell-turning' }], rolls: [20, 20],
    });
    act(match, 'a', 'cast', { spell: 's' });
    expect(fields(match, 'b').hp).toBe(value(match, 'b', 'hpMax'));
  });

  it('binds a Large or smaller Incapacitated creature with Dimensional Shackles', () => {
    const match = bearing(['dimensional-shackles'], {}, { fields: { size: 'large' } }, { rolls: [] });
    rule(match, 'b', 'inflict', { condition: 'incapacitated', by: '', lasts: 0 });
    expect(offers(match)).toContain('bind');
  });
});
