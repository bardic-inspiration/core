// Magic items of SRD 5.2 "Magic Items A-Z" whose effects the `wonders` module holds, one unit at a time.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, offers, rule, signals, table, value, type Table, type Who } from './dnd-table.ts';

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

  it('rises by 30 feet with Horseshoes of Speed', () => {
    expect(speed(bearing(['horseshoes-of-speed']))).toBe(60);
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
