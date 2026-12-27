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
const seat = (match: Match) => (rollSaves(match), match.advance()!.seat);
const speed = (match: Match) => value(match, 'a', 'speedNow') as number;

describe('speed', () => {
  it('doubles with Boots of Speed while they are active', () => {
    const match = bearing(['boots-of-speed']);
    expect(speed(match)).toBe(30);
    act(match, 'a', 'use', { item: 'boots-of-speed', target: 'a' });
    expect(speed(match)).toBe(60);
  });

  it('gives Disadvantage on Opportunity Attacks against the wearer of active Boots of Speed, and on no others', () => {
    const fled = (active: boolean) => {
      const match = bearing(['boots-of-speed'], {}, { wields: ['club'] }, { rolls: [...(active ? [15] : []), 15, 2, 15, 2] });
      if (active) act(match, 'a', 'use', { item: 'boots-of-speed', target: 'a' });
      act(match, 'a', 'move', { mode: 'walk', to: { x: 0, y: 2, z: 0 } });
      act(match, 'b', 'opportunityAttack', { target: 'a', weapon: 'club' });
      const first = signals(match, 'attack.rolled').at(-1)!.edge;
      act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 2, z: 0 } });
      act(match, 'a', 'endTurn');
      act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
      return [first, signals(match, 'attack.rolled').at(-1)!.edge];
    };
    expect([fled(false), fled(true)]).toEqual([[0, 0], [-1, 0]]);
  });

  it('runs Boots of Speed for 10 minutes in all, until a Long Rest', () => {
    const match = bearing(['boots-of-speed']);
    const boots = () => match.state.entities['boots-of-speed']!.fields as Record<string, unknown>;
    act(match, 'a', 'use', { item: 'boots-of-speed', target: 'a' });
    const round = () => ['a', 'b'].forEach((who) => act(match, who, 'endTurn'));
    round();
    rule(match, 'a', 'advanceTime', { seconds: 234 });
    act(match, 'a', 'endEffect', { item: 'boots-of-speed' });
    expect([boots().active, boots().durationLeft, value(match, 'a', 'holds[0].ready')]).toEqual([false, 360, true]);
    round();
    act(match, 'a', 'use', { item: 'boots-of-speed', target: 'a' });
    rule(match, 'a', 'advanceTime', { seconds: 360 });
    expect([boots().active, value(match, 'a', 'holds[0].ready'), speed(match)]).toEqual([false, false, 30]);
    rule(match, 'a', 'shortRest');
    expect(value(match, 'a', 'holds[0].ready')).toBe(false);
    rule(match, 'a', 'longRest');
    expect([boots().durationLeft, value(match, 'a', 'holds[0].ready')]).toEqual([600, true]);
  });

  it('is doubled no more once Boots of Speed come off', () => {
    const match = bearing(['boots-of-speed']);
    act(match, 'a', 'use', { item: 'boots-of-speed', target: 'a' });
    rule(match, 'a', 'removeItem', { item: 'boots-of-speed' });
    rule(match, 'a', 'wearItem', { item: 'boots-of-speed' });
    expect([speed(match), match.state.entities['boots-of-speed']!.fields.active]).toEqual([30, false]);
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

  it('gives the Robe of the Archmagi 2 more on spell attacks', () => {
    const attack = (items: string[]) => value(bearing(items, { fields: { castsAs: 5 } }), 'a', 'spellAttack') as number;
    expect(attack(['robe-of-the-archmagi']) - attack([])).toBe(2);
  });

  it('gives Advantage against the Poisoned condition with a Necklace of Adaptation', () => {
    const fang = { id: 'fang', kind: 'weapon', fields: { name: 'fang', die: 4, damageType: 'piercing', onHitDc: 15, onHitCondition: 'poisoned' } };
    const bitten = (items: string[]) => {
      const match = table([{ id: 'a', wields: ['fang'] }, { id: 'b', fields: { hitDice: 20, attuned: items } }],
        { entities: [fang, ...from(...items)], links: items.map((to) => ({ rel: 'holds', from: 'b', to })), rolls: [15, 1, 2, 18] });
      act(match, 'a', 'attack', { target: 'b', weapon: 'fang' });
      return value(match, 'b', 'conditions');
    };
    expect([bitten([]), bitten(['necklace-of-adaptation'])]).toEqual([['poisoned'], []]);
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
  it('stops healing after a failed save against a Sword of Wounding', () => {
    const match = bearing([], {}, {}, { rolls: [15, 1, 1, 1, 1] }, ['sword-of-wounding']);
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
    const match = bearing(['ring-of-elemental-command-air'], { wields: ['club'] }, { fields: { creatureType: 'elemental' } }, { rolls: [1, 15, 3] });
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
    expect([toHit({}), toHit({ weaponTraining: ['martial'] }), toHit({ ownMonkLevel: 1, classOrder: ['monk'] })]).toEqual([5, 7, 7]);
  });

  it('gives allies near a Holy Avenger Advantage on saves against magic', () => {
    const match = table([{ id: 'a', knows: ['s'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2], side: 'x' }, { id: 'c', at: [6, 2], side: 'x', fields: { attuned: ['holy-avenger'] } }], {
      entities: [{ id: 's', kind: 'spell', fields: { name: 's', level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', classes: ['wizard'] } }, { from: 'holy-avenger' }],
      links: [{ rel: 'wields', from: 'c', to: 'holy-avenger' }], rolls: [3, 3, 1, 20],
    });
    act(match, 'a', 'cast', { spell: 's' });
    expect(fields(match, 'b').hp).toBe(value(match, 'b', 'hpMax'));
  });
});

describe('spells and bonds', () => {
  it('gives the wearer of a Ring of Spell Turning Advantage against spells, and no other magic', () => {
    const mode = (what: 'spell' | 'trait') => {
      const match = table([{ id: 'a', ...(what === 'trait' ? { fields: { ownPaladinLevel: 9, classOrder: ['paladin'], castingAs: { paladin: 'cha' }, sourceClass: { paladin: 'paladin' } } } : { knows: ['s'], fields: { castsAs: 5 } }) }, { id: 'b', at: [5, 2], fields: { attuned: ['ring-of-spell-turning'] } }], {
        entities: [{ id: 's', kind: 'spell', fields: { name: 's', level: 1, form: 'save', range: 60, save: 'wis', dice: 2, die: 6, damageType: 'fire', classes: ['wizard'] } }, ...from('ring-of-spell-turning')],
        links: [{ rel: 'holds', from: 'b', to: 'ring-of-spell-turning' }],
      });
      if (what === 'spell') act(match, 'a', 'cast', { spell: 's' });
      else act(match, 'a', 'abjureFoes', {});
      if (what === 'trait') act(match, 'a', 'abjure');
      match.advance();
      rollSaves(match);
      return signals(match, 'd20.rolled').filter((s) => s.test === 'save').map((s) => s.mode)[0];
    };
    expect([mode('spell'), mode('trait')]).toEqual([1, 0]);
  });

  it('leaves the wearer of a Ring of Spell Turning unharmed on a save it makes', () => {
    const match = table([{ id: 'a', knows: ['s'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2], fields: { attuned: ['ring-of-spell-turning'] } }], {
      entities: [{ id: 's', kind: 'spell', fields: { name: 's', level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', classes: ['wizard'] } }, ...from('ring-of-spell-turning')],
      links: [{ rel: 'holds', from: 'b', to: 'ring-of-spell-turning' }], rolls: [20, 20],
    });
    act(match, 'a', 'cast', { spell: 's' });
    expect(fields(match, 'b').hp).toBe(value(match, 'b', 'hpMax'));
  });

});

describe('blades and brooches', () => {
  const lost = (match: Match, id = 'b') => value(match, id, 'hpMax') - fields(match, id).hp;

  it('gives one attack with a Scimitar of Speed as a Bonus Action', () => {
    const match = bearing([], {}, {}, { rolls: [15, 3, 15, 4], entities: [{ from: 'longsword' }] }, ['scimitar-of-speed']);
    act(match, 'a', 'swiftStrike', { weapon: 'scimitar-of-speed' });
    const attacks = () => [...new Set(match.request().options.filter((o) => o.intent === 'attack').map((o) => o.params.weapon))];
    act(match, 'a', 'attack', { target: 'b', weapon: 'scimitar-of-speed' });
    expect([lost(match), fields(match, 'a').bonus, fields(match, 'a').action, offers(match).includes('swiftStrike')]).toEqual([3 + 3 + 2, 0, 1, false]);
    act(match, 'a', 'attack', { target: 'b', weapon: 'scimitar-of-speed' });
    match.advance();
    expect([lost(match), attacks()]).toEqual([8 + 9, []]);
    const strange = bearing([], { fields: { attuned: [] } }, {}, {}, []);
    expect(offers(strange)).not.toContain('swiftStrike');
  });

  it('takes no damage from Magic Missile, and half from other Force, with a Brooch of Shielding', () => {
    const hurt = (spell: string, items: string[]) => {
      const match = bearing(items, {}, { at: [5, 2], knows: [spell], fields: { castsAs: 5 } }, { rolls: [2, 2, 2], entities: [{ from: 'magic-missile' }, { id: 'jab', kind: 'spell', fields: { name: 'jab', level: 1, form: 'save', range: 60, save: 'dex', flat: 9, damageType: 'force' } }] });
      act(match, 'a', 'endTurn');
      act(match, 'b', 'cast', { spell, target: 'a' });
      for (let i = 0; i < 4 && match.request().options.some((o) => o.intent === 'aim'); i++) act(match, 'b', 'aim', { target: 'a' });
      match.advance();
      return lost(match, 'a');
    };
    expect([hurt('magic-missile', []) > 0, hurt('magic-missile', ['brooch-of-shielding'])]).toEqual([true, 0]);
    expect(value(bearing(['brooch-of-shielding']), 'a', "resisting['force']")).toBe(true);
  });

  it('coats a Dagger of Venom for a minute or until it hits, once between two dawns', () => {
    const coated = (rolls: number[]) => {
      const match = bearing([], {}, {}, { rolls }, ['dagger-of-venom']);
      act(match, 'a', 'coatVenom', { weapon: 'dagger-of-venom' });
      return match;
    };
    const venom = (match: Match) => value(match, 'a', "effects.exists(e, e.venomBlade != '')");
    const hit = coated([15, 2, 1, 6, 7]);
    act(hit, 'a', 'attack', { target: 'b', weapon: 'dagger-of-venom' });
    expect([lost(hit), value(hit, 'b', 'conditions'), venom(hit), fields(hit, 'a').bonus]).toEqual([2 + 3 + 1 + 13, ['poisoned'], false, 0]);
    const saved = coated([15, 2, 20]);
    act(saved, 'a', 'attack', { target: 'b', weapon: 'dagger-of-venom' });
    expect([lost(saved), value(saved, 'b', 'conditions')]).toEqual([6, []]);
    const missed = coated([1]);
    act(missed, 'a', 'attack', { target: 'b', weapon: 'dagger-of-venom' });
    expect(venom(missed)).toBe(true);
    act(missed, 'a', 'endTurn');
    act(missed, 'b', 'endTurn');
    expect(offers(missed)).not.toContain('coatVenom');
    rule(missed, 'a', 'advanceTime', { seconds: 60 });
    expect(venom(missed)).toBe(false);
    rule(missed, 'a', 'dawn');
    act(missed, 'a', 'dash');
    expect(offers(missed)).toContain('coatVenom');
  });

  it('gives its bearer and allies within 30 feet Advantage on Initiative with a Weapon of Warning', () => {
    const match = table([{ id: 'a', side: 'x', fields: { attuned: ['longsword-of-warning'] } }, { id: 'c', side: 'x', at: [7, 2] }, { id: 'd', side: 'x', at: [14, 2] }, { id: 'b', at: [3, 2] }],
      { entities: [{ from: 'longsword-of-warning' }], links: [{ rel: 'wields', from: 'a', to: 'longsword-of-warning' }], initiative: [20, 19, 10, 9, 5, 4] });
    expect(signals(match, 'd20.rolled').map((s) => [s.roller, s.mode])).toEqual([['a', 1], ['c', 1], ['d', 0], ['b', 0]]);
  });
});

describe('a Mace of Terror', () => {
  const ROW = { space: { width: 40, height: 3, levels: 2 } };
  /** `a` looses a wave of terror. `b` is an enemy beside it and `c` a friend. */
  function wave(rolls: number[], b: Partial<Who> = {}, options: Table = {}) {
    const match = table([{ id: 'a', at: [1, 1], side: 'x', fields: { attuned: ['mace-of-terror'] } }, { id: 'b', at: [3, 1], side: 'y', wields: ['club'], ...b, fields: { hitDice: 20, ...b.fields } }, { id: 'c', at: [1, 2], side: 'x' }], {
      ...ROW, ...options, rolls, entities: [{ from: 'mace-of-terror-blow' }, ...from('mace-of-terror'), { from: 'wave-of-terror' }, ...(options.entities ?? [])],
      links: [{ rel: 'holds', from: 'a', to: 'mace-of-terror' }, { rel: 'wields', from: 'a', to: 'mace-of-terror-blow' }, ...(options.links ?? [])],
    });
    act(match, 'a', 'castAt', { spell: 'wave-of-terror', via: 'mace-of-terror' });
    // Asked of each it catches: the enemy, and not the friend.
    while (match.request().options.some((o) => o.intent === 'include')) {
      const of = (match.request().reports.aiming[0].fields as { chosen: string[] }).chosen[0];
      act(match, 'a', 'include', { take: of !== 'c' });
      match.advance();
    }
    return match;
  }
  const x = (match: Match, id: string) => (fields(match, id).pos as { x: number }).x;

  it('Frightens enemies within 30 feet who fail a DC 15 Wisdom save, for a charge', () => {
    const match = wave([1]);
    expect([value(match, 'b', 'conditions'), value(match, 'c', 'conditions'), match.state.entities['mace-of-terror'].fields.charges, signals(match, 'save.rolled')[0].dc]).toEqual([['frightened'], [], 2, 15]);
    expect(value(wave([20]), 'b', 'conditions')).toEqual([]);
  });

  it('has them run and Dash away and do nothing else, with no Opportunity Attacks, until a save at a turn’s end', () => {
    const match = wave([1, 1, 20]);
    expect(value(match, 'b', 'noOpportunity')).toBe(true);
    act(match, 'a', 'endTurn');
    match.advance();
    expect([x(match, 'b'), fields(match, 'b').action, fields(match, 'b').movement]).toEqual([15, 0, 0]);
    act(match, 'b', 'endTurn');
    expect(value(match, 'b', 'conditions')).toEqual(['frightened']);
    act(match, 'c', 'endTurn');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    match.advance();
    expect([x(match, 'b'), value(match, 'b', 'conditions')]).toEqual([27, []]);
  });

  it('lets one that can move nowhere Dodge, and one held try only to break free', () => {
    const shut = wave([1], {}, { space: { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 1, rows: [['#####', '#..b#'.replace('b', '.'), '#..##']] } });
    act(shut, 'a', 'endTurn');
    shut.advance();
    expect([x(shut, 'b'), fields(shut, 'b').dodging]).toEqual([3, true]);
    const held = wave([1], { at: [2, 1] }, { entities: [{ id: 'grip', kind: 'effect', fields: { condition: 'grappled', source: 'a', dc: 12 } }], links: [{ rel: 'affects', from: 'grip', to: 'b' }] });
    act(held, 'a', 'endTurn');
    held.advance();
    expect(offers(held).filter((intent) => !['endTurn', 'dropItem', 'giveItem', 'dropProne', 'stow'].includes(intent)).filter((v, i, all) => all.indexOf(v) === i)).toEqual(['breakGrapple']);
  });
});

describe('a Ring of Elemental Command', () => {
  const ring = (plane: string) => `ring-of-elemental-command-${plane}`;
  const stats = (match: Match) => ['curFly', 'canHover', 'curSwim', 'breathesWater'].map((name) => value(match, 'a', name));

  it('gives Elementals Disadvantage on attacks against its wearer', () => {
    const mode = (creatureType: string) => {
      const match = bearing([ring('fire')], {}, { wields: ['club'], fields: { hitDice: 20, creatureType } }, { rolls: [5, 5] });
      act(match, 'a', 'endTurn');
      act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
      return signals(match, 'd20.rolled').find((s) => s.test === 'attack')!.mode;
    };
    expect([mode('elemental'), mode('humanoid')]).toEqual([-1, 0]);
  });

  it('compels an Elemental that fails its save, and plays its move and action on its next turn', () => {
    const play = (roll: number, more: Record<string, unknown> = {}) => {
      const match = table([{ id: 'a', side: 'x', fields: { attuned: [ring('fire')] } }, { id: 'b', at: [6, 2], side: 'y', wields: ['club'], fields: { hitDice: 20, creatureType: 'elemental', ...more } }, { id: 'c', at: [7, 2], side: 'y' }],
        { entities: from(ring('fire')), links: [{ rel: 'holds', from: 'a', to: ring('fire') }], rolls: [roll, 15, 3] });
      act(match, 'a', 'compelElemental', { target: 'b' });
      act(match, 'a', 'endTurn');
      match.advance();
      return match;
    };
    const match = play(1);
    expect([seat(match), value(match, 'b', 'conditions')]).toEqual(['a', ['charmed']]);
    act(match, 'a', 'attack', { target: 'c', weapon: 'club' });
    expect(fields(match, 'c').hp).toBeLessThan(value(match, 'c', 'hpMax'));
    act(match, 'a', 'endTurn');
    match.advance();
    expect([seat(match), fields(match, 'b').seat, fields(match, 'b').side]).toEqual(['c', 'b', 'y']);
    act(match, 'c', 'endTurn');
    match.advance();
    expect(value(match, 'b', 'conditions')).toEqual([]);
    expect(seat(play(20))).toBe('b');
    expect(seat(play(1, { conditionImmunities: ['charmed'] }))).toBe('b');
  });

  it('compels nothing else, and nothing farther than 60 feet away', () => {
    const near = (at: [number, number], creatureType: string) => offers(bearing([ring('air')], {}, { at, fields: { creatureType } })).includes('compelElemental');
    expect([near([13, 2], 'elemental'), near([14, 2], 'elemental'), near([3, 2], 'fiend')]).toEqual([true, false, false]);
  });

  it('compels for nobody once it is dropped', () => {
    const match = bearing([ring('air')], {}, { at: [3, 2], fields: { creatureType: 'elemental' } });
    expect(offers(match)).toContain('compelElemental');
    act(match, 'a', 'dropItem', { item: ring('air') });
    expect(offers(match)).not.toContain('compelElemental');
  });

  it('gives what the plane it is linked to does', () => {
    const with_ = (plane: string) => bearing([ring(plane)]);
    expect(['air', 'earth', 'fire', 'water'].map((plane) => [value(with_(plane), 'a', 'languagesFromItems')[0], ...stats(with_(plane))])).toEqual([
      ['auran', 30, true, 0, false], ['terran', 0, false, 0, false], ['ignan', 0, false, 0, false], ['aquan', 0, false, 60, true],
    ]);
    expect([value(with_('air'), 'a', "resisting['lightning']"), value(with_('earth'), 'a', "resisting['acid']"), value(with_('fire'), 'a', "immuneTo['fire']")]).toEqual([true, true, true]);
  });

  const HOLE = { legend: { '.': {}, '#': { terrain: 'rock' }, d: { terrain: 'difficult', made: 'earth' }, s: { terrain: 'difficult', made: 'ice' }, i: { ice: true }, x: { terrain: 'difficult' } }, levels: 2 };
  const across = (row: string, items: string[], more: Partial<Who> = {}) => bearing(items, { at: [1, 0, 1], ...more }, { at: [row.length - 1, 0, 1] }, { space: { ...HOLE, rows: [['#'.repeat(row.length)], [row]] } });
  const paid = (row: string, items: string[]) => {
    const match = across(row, items);
    act(match, 'a', 'move', { mode: 'walk', to: { x: 2, y: 0, z: 1 } });
    return 30 - fields(match, 'a').movement;
  };

  it('makes ground of rubble, rocks or dirt no Difficult Terrain, and boots of winter ground of ice or snow', () => {
    const costs = (items: string[]) => ['..d...', '..s...', '..i...', '..x...'].map((row) => paid(row, items));
    expect([costs([]), costs([ring('earth')]), costs(['boots-of-the-winterlands'])]).toEqual([[10, 10, 10, 10], [5, 10, 10, 10], [10, 5, 5, 10]]);
  });

  it('goes through solid rock as Difficult Terrain, and is shunted out where it stops in it', () => {
    const row = '..##....';
    const go = (match: Match, x: number, mode = 'burrow') => act(match, 'a', 'move', { mode, to: { x, y: 0, z: 1 } });
    const where = (match: Match) => [(fields(match, 'a').pos as { x: number }).x, fields(match, 'a').movement];
    const through = across(row, [ring('earth')]);
    for (const x of [2, 3, 4]) go(through, x);
    expect(where(through)).toEqual([4, 5]);
    const stopped = across(row, [ring('earth')]);
    go(stopped, 2);
    act(stopped, 'a', 'endTurn');
    stopped.advance();
    expect(where(stopped)[0]).toBe(1);
    expect(() => go(across(row, []), 2)).toThrow();
  });

  it('casts the spells of its plane for their charges, with a save DC of 18, and regains 1d4 + 1 at dawn', () => {
    const SPELLS: Record<string, Record<string, number>> = {
      air: { 'chain-lightning': 3, 'feather-fall': 0, 'gust-of-wind': 2, 'wind-wall': 1 },
      earth: { earthquake: 5, 'stone-shape': 2, stoneskin: 3, 'wall-of-stone': 3 },
      fire: { 'burning-hands': 1, fireball: 2, 'fire-storm': 4, 'wall-of-fire': 3 },
      water: { 'create-or-destroy-water': 1, 'ice-storm': 2, tsunami: 5, 'wall-of-ice': 3, 'water-walk': 2 },
    };
    for (const [plane, costs] of Object.entries(SPELLS)) {
      const lent = (charges: number) => {
        const id = ring(plane);
        const match = table([{ id: 'a', fields: { attuned: [id] } }, { id: 'b' }], { entities: [{ id, from: id, fields: { charges } }, ...Object.keys(costs).map((spell) => ({ from: spell }))], links: [{ rel: 'holds', from: 'a', to: id }] });
        return match.request().reports.itemSpell.map((r) => r.key.split('/')[1]).sort();
      };
      expect(lent(5)).toEqual(Object.keys(costs).sort());
      expect(lent(2)).toEqual(Object.keys(costs).filter((spell) => costs[spell] <= 2).sort());
    }
    const id = ring('fire');
    const match = bearing([id], {}, { at: [10, 2] }, { entities: [{ from: 'fireball' }], rolls: [1, 1, 1, 1, 1, 1, 1, 1, 15] });
    act(match, 'a', 'castAt', { spell: 'fireball', via: id, mark: 'b' });
    expect([match.state.entities[id].fields.charges, signals(match, 'save.rolled').map((s) => [s.dc, s.saved])]).toEqual([3, [[18, false]]]);
    rule(match, 'a', 'dawn');
    expect(match.state.entities[id].fields.charges).toBe(5);
  });
});

describe('Dimensional Shackles', () => {
  const HELD = 'dimensional-shackles';
  const STEP = { id: 's', kind: 'spell', fields: { name: 's', level: 1, form: 'step', range: 30, time: 'bonus', classes: ['wizard'] } };
  const bonds = (match: Match) => value(match, 'b', 'effects.filter(e, e.bond).size()');
  /** `a` binds `b`, and names `named` among those who may take the shackles off. */
  function bound(b: Partial<Who> = {}, named: string[] = [], options: Table = {}, more: Who[] = []) {
    const match = table([{ id: 'a' }, { id: 'b', ...b, fields: { hitDice: 20, ...b.fields } }, ...more], {
      ...options, entities: [...from(HELD), ...(options.entities ?? [])], links: [{ rel: 'holds', from: 'a', to: HELD }, ...(options.links ?? [])],
    });
    rule(match, 'b', 'inflict', { condition: 'incapacitated', by: '', lasts: 6 });
    act(match, 'a', 'bind', { item: HELD, target: 'b', legs: false });
    for (const one of named) act(match, 'a', 'nameKeeper', { target: one });
    if (match.request().options.some((o) => o.intent === 'nameNoMore')) act(match, 'a', 'nameNoMore');
    match.advance();
    return match;
  }

  it('go with no check on an Incapacitated creature from Small to Large, and on no Grappled one', () => {
    const on = ['tiny', 'small', 'large', 'huge'].map((size) => {
      const match = bound({ fields: { size } });
      return [size, bonds(match), fields(match, 'a').action];
    });
    expect(on).toEqual([['tiny', 0, 1], ['small', 1, 0], ['large', 1, 0], ['huge', 0, 1]]);
    const grappled = bearing([HELD]);
    rule(grappled, 'b', 'inflict', { condition: 'grappled', by: 'a', lasts: 0 });
    act(grappled, 'a', 'bind', { item: HELD, target: 'b', legs: false });
    expect(bonds(grappled)).toBe(0);
  });

  it('hamper neither attacks nor steps, whatever they are put on', () => {
    const match = bound({ wields: ['club'] });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
    expect([signals(match, 'd20.rolled').find((s) => s.test === 'attack')!.mode, value(match, 'b', 'speedNow')]).toEqual([0, 30]);
  });

  it('stop a teleport', () => {
    const at = (shackled: boolean) => {
      const match = table([{ id: 'b', knows: ['s'], at: [2, 2], fields: { castsAs: 5 } }, { id: 'a', at: [3, 2] }], { entities: [STEP, ...from(HELD)], links: [{ rel: 'holds', from: 'a', to: HELD }] });
      if (shackled) {
        rule(match, 'b', 'inflict', { condition: 'incapacitated', by: '', lasts: 6 });
        act(match, 'b', 'endTurn');
        act(match, 'a', 'bind', { item: HELD, target: 'b', legs: false });
        act(match, 'a', 'endTurn');
      }
      act(match, 'b', 'castStep', { spell: 's', to: { x: 6, y: 2, z: 0 } });
      match.advance();
      return (fields(match, 'b').pos as { x: number }).x;
    };
    expect([at(false), at(true)]).toEqual([6, 2]);
  });

  it('stop Etherealness, Blink and Plane Shift, and not a step through an open portal', () => {
    const TIE = { entities: [{ id: 'tie', kind: 'effect', fields: { source: 'b', bond: true, bindsPlanes: true } }], links: [{ rel: 'affects', from: 'tie', to: 'a' }] };
    const cast = (spell: string, tied: boolean) => {
      const match = table([{ id: 'a', at: [1, 2], knows: [spell], fields: { castsAs: 20, noMaterial: true } }, { id: 'b', at: [8, 2] }], {
        rolls: [6], entities: [{ from: spell }, { id: 'fork', kind: 'item', fields: { name: 'fork', componentFor: spell } }, ...(tied ? TIE.entities : [])], links: [{ rel: 'holds', from: 'a', to: 'fork' }, ...(tied ? TIE.links : [])],
      });
      act(match, 'a', spell === 'plane-shift' ? 'shiftPlanes' : 'cast', { spell });
      if (spell === 'blink') act(match, 'a', 'endTurn');
      return fields(match, 'a').plane;
    };
    expect(['etherealness', 'blink', 'plane-shift'].map((spell) => [cast(spell, false), cast(spell, true)])).toEqual([['ethereal', 'material'], ['ethereal', 'material'], ['away', 'material']]);
    const circle = (portal: boolean) => {
      const match = table([{ id: 'a', at: [3, 2] }, { id: 'b', at: [8, 2] }], {
        entities: [...TIE.entities, { id: 'ring', kind: 'spell', fields: { name: 'ring', level: 5, form: 'area', shape: 'sphere', size: 5, triggers: ['enter'], portal } },
          { id: 'work', kind: 'ongoing', fields: { spell: 'ring', caster: 'b', level: 5, placed: true, aim: [5, 2, 0], origin: [5, 2, 0], leadsTo: [[12, 2, 0]] } }],
        links: TIE.links,
      });
      act(match, 'a', 'move', { mode: 'walk', to: { x: 4, y: 2, z: 0 } });
      match.advance();
      return (fields(match, 'a').pos as { x: number }).x;
    };
    expect([circle(false), circle(true)]).toEqual([4, 12]);
  });

  it('come off by a Utilize action of whoever put them on or was named, and of nobody else', () => {
    const C: Who = { id: 'c', at: [2, 3] };
    for (const [named, may] of [[['c'], true], [[], false]] as const) {
      const match = bound({}, [...named], {}, [C]);
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
      expect([named, offers(match).includes('unshackle')]).toEqual([named, may]);
      act(match, 'c', 'endTurn');
      act(match, 'a', 'unshackle', { who: 'b' });
      expect([bonds(match), value(match, 'a', 'holds.size()'), fields(match, 'a').action]).toEqual([0, 1, 0]);
    }
  });

  it('break by a DC 30 Strength (Athletics) check, tried once in 30 days, and are destroyed', () => {
    const strong = { fields: { ability: { ...BASE.ability, str: 30 } } };
    const match = bound(strong, [], { rolls: [19, 20] });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect(offers(match)).not.toContain('escape');
    act(match, 'b', 'burst');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect([bonds(match), offers(match).includes('burst')]).toEqual([1, false]);
    rule(match, 'b', 'advanceTime', { seconds: 30 * 86400 });
    act(match, 'b', 'dash');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'burst');
    expect([bonds(match), match.state.entities[HELD]]).toEqual([0, undefined]);
  });
});
