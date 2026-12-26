// Coins, crafting and vehicles, one unit of the coverage ledger at a time (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { read as readState, refusal } from './helpers.ts';
import { fields, registry, rule, table, time, value, type Table, type Who } from './dnd-table.ts';

const item = (id: string, from = id, fieldsOf: Record<string, unknown> = {}) => ({ id, from, fields: fieldsOf });
const holds = (who: string, ...to: string[]) => to.map((id) => ({ rel: 'holds', from: who, to: id }));
const purse = (gp: number, extra: Record<string, number> = {}) => ({ cp: 0, sp: 0, ep: 0, gp, pp: 0, ...extra });

/** `a` and `b`, with `a` holding `held`. */
function market(held: string[], a: Partial<Who['fields'] & object> = {}, options: Table = {}, b: Record<string, unknown> = {}): Match {
  return table([{ id: 'a', fields: a }, { id: 'b', side: 'a', fields: b }], {
    ...options,
    entities: [...held.map((id) => item(id)), ...(options.entities ?? [])],
    links: [...holds('a', ...held), ...(options.links ?? [])],
  });
}
const coins = (match: Match, id = 'a') => fields(match, id).purse;
/** A value read from the match, not from one creature. */
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const has = (match: Match, id = 'a') => value(match, id, 'holds.map(i, i.id)') as string[];
const made = (match: Match, id: string) => match.state.entities[id]?.fields as Record<string, any> | undefined;

describe('coins', () => {
  it('change at the fixed rates to Gold Pieces', () => {
    const match = market([], { purse: purse(0, { pp: 1, ep: 2, sp: 10, cp: 100 }) });
    expect(value(match, 'a', 'wealth')).toBe(1000 + 100 + 100 + 100);
    rule(match, 'a', 'exchange', { amount: 1, from: 'pp', to: 'gp' });
    rule(match, 'a', 'exchange', { amount: 100, from: 'cp', to: 'gp' });
    rule(match, 'a', 'exchange', { amount: 1, from: 'sp', to: 'gp' });
    expect(coins(match)).toEqual({ cp: 0, sp: 10, ep: 2, gp: 11, pp: 0 });
  });

  it('come from selling at half price, or the whole for trade goods and valuables', () => {
    const gem = { id: 'gem', kind: 'item', fields: { name: 'Gem', price: 10000, tradeGood: true } };
    const match = market(['crowbar'], {}, { entities: [gem, { from: 'dagger' }], links: [...holds('a', 'gem'), { rel: 'wields', from: 'a', to: 'dagger' }] });
    rule(match, 'a', 'sell', { thing: 'crowbar' });
    rule(match, 'a', 'sell', { thing: 'dagger' });
    rule(match, 'a', 'sell', { thing: 'gem' });
    expect([value(match, 'a', 'wealth'), has(match), value(match, 'a', 'wields.size()')]).toEqual([10000 + 100 + 100, [], 0]);
  });

  it('buy what is for sale', () => {
    const match = market([], { purse: purse(30) }, { entities: [item('crowbar'), { from: 'dagger' }] });
    rule(match, 'a', 'buy', { thing: 'crowbar' });
    expect([has(match), value(match, 'a', 'wealth')]).toEqual([['crowbar'], 2800]);
  });

  it('sell one copy at a time, and never a container with something in it', () => {
    const bag = { id: 'bag', kind: 'item', fields: { name: 'bag', holdsWeight: 30, price: 100 } };
    const match = market(['crowbar'], { extra: ['club'] }, { entities: [bag], links: [...holds('a', 'bag'), { rel: 'wields', from: 'a', to: 'club' }] });
    rule(match, 'a', 'stash', { item: 'crowbar', container: 'bag' });
    rule(match, 'a', 'sell', { thing: 'bag' });
    rule(match, 'a', 'sell', { thing: 'club' });
    expect([has(match), value(match, 'a', 'wields.map(w, w.id)'), fields(match, 'a').extra]).toEqual([['bag'], ['club'], []]);
  });

  it('leave off a second thing of a kind already worn', () => {
    const boots = (id: string) => ({ id, kind: 'item', fields: { name: id, slot: 'footwear' } });
    const match = market([], { purse: purse(30) }, { entities: [boots('old'), boots('new')], links: holds('a', 'old') });
    rule(match, 'a', 'buy', { thing: 'new' });
    expect([has(match), fields(match, 'a').doffed]).toEqual([['old', 'new'], ['new']]);
  });

  it('pay a lifestyle by the week, and a hired casting with its expensive components', () => {
    const match = market([], { purse: purse(100) });
    rule(match, 'a', 'payLifestyle', { lifestyle: 'modest', days: 7 });
    expect(coins(match).gp).toBe(93);
    rule(match, 'a', 'hireSpell', { level: 1, components: 2500 });
    expect(coins(match).gp).toBe(18);
    rule(match, 'a', 'hireSpell', { level: 2, components: 0 });
    expect(coins(match).gp).toBe(18);
  });
});

describe('crafting', () => {
  const smith = (extra: Record<string, unknown> = {}) => ({ toolTraining: ['smiths'], purse: purse(100), ...extra });
  const day = (match: Match, product: string, helper = '', more = 0) => rule(match, 'a', 'workDay', { product, helper, more });
  const shop = (a: Record<string, unknown> = smith(), b: Record<string, unknown> = {}) =>
    market(['smiths-tools'], a, { entities: [item('manacles', 'manacles', { craftTool: 'smiths' }), item('crowbar')] }, b);

  it('takes the tool, training in it, and half the price in raw materials', () => {
    const match = shop();
    rule(match, 'a', 'craft', { thing: 'crowbar', base: '' });
    expect(coins(match).gp).toBe(99);
    const clumsy = shop({ purse: purse(100) });
    rule(clumsy, 'a', 'craft', { thing: 'crowbar', base: '' });
    day(clumsy, 'crowbar');
    expect([coins(clumsy).gp, has(clumsy)]).toEqual([100, ['smiths-tools']]);
  });

  it('takes any of the tools that make a thing', () => {
    const antitoxin = item('antitoxin', 'antitoxin');
    const match = market([], smith({ toolTraining: ['brewers'] }), {
      entities: [antitoxin, { id: 'supplies', kind: 'item', fields: { name: 'supplies', tool: 'brewers' } }],
      links: holds('a', 'supplies'),
    });
    rule(match, 'a', 'craft', { thing: 'antitoxin', base: '' });
    match.advance();
    expect(Object.values(match.state.entities).filter((e) => e.kind === 'work').map((e) => (e.fields as any).tool)).toEqual(['brewers']);
  });

  it('takes a day of 8 hours for each 10 GP of price, rounded up, not all in a row', () => {
    const lantern = item('lantern', 'hooded-lantern', { price: 2500, craftTool: 'smiths' });
    const match = market(['smiths-tools'], smith(), { entities: [lantern] });
    rule(match, 'a', 'craft', { thing: 'lantern', base: '' });
    for (let i = 0; i < 2; i++) day(match, 'lantern');
    rule(match, 'a', 'advanceTime', { seconds: 100000 });
    expect(has(match)).not.toContain('lantern');
    day(match, 'lantern');
    expect([has(match), time(match)]).toEqual([['smiths-tools', 'lantern'], 100000 + 3 * 28800]);
  });

  it('divides the days among helpers who have proficiency with the tool', () => {
    const lantern = item('lantern', 'hooded-lantern', { price: 2000, craftTool: 'smiths' });
    for (const [trained, done] of [[['smiths'], true], [[], false]] as const) {
      const match = market(['smiths-tools'], smith(), { entities: [lantern] }, { toolTraining: trained });
      rule(match, 'a', 'craft', { thing: 'lantern', base: '' });
      day(match, 'lantern', 'b');
      expect(has(match).includes('lantern')).toBe(done);
    }
  });

  it('adds a weapon or a suit of armor to what its maker has', () => {
    const match = market(['smiths-tools'], smith(), { entities: [{ id: 'mace', kind: 'weapon', fields: { name: 'Mace', die: 6, damageType: 'bludgeoning', price: 500, craftTool: 'smiths' } }, { id: 'mail', kind: 'armor', fields: { name: 'Mail', category: 'medium', ac: 13, price: 900, craftTool: 'smiths' } }] });
    for (const thing of ['mace', 'mail']) {
      rule(match, 'a', 'craft', { thing, base: '' });
      day(match, thing);
    }
    expect([value(match, 'a', 'wields.map(w, w.id)'), value(match, 'a', 'dons.map(w, w.id)')]).toEqual([['mace'], ['mail']]);
  });

  it('makes each weapon and armor of the content with the tools the SRD gives for it, a Shield apart', () => {
    const makers = (id: string) => value(market([], {}, { entities: [{ from: id }] as never, links: [{ rel: 'wields', from: 'a', to: id }] }), 'a', 'wields[0].makers');
    expect([makers('longsword'), makers('quarterstaff'), makers('whip'), makers('longbow'), makers('pistol')])
      .toEqual([['smiths'], ['carpenters', 'woodcarvers'], ['leatherworkers'], ['woodcarvers'], ['tinkers']]);
    const { entries } = readContent(registry, 'dnd-5e-2024');
    const untooled = [...entries].filter(([, e]) => (e.kind === 'weapon' || e.kind === 'armor') && (e.fields.price as number) > 0 && !e.fields.craftTool).map(([id]) => id);
    expect(untooled).toEqual(['shield-armor']);
  });

  it('makes a magic weapon with the tool of the plain one it is built on, which is paid for or used up', () => {
    const smithy = (links: Record<string, unknown>[] = []) => market(['smiths-tools'], smith({ skills: ['arcana'], purse: purse(1000) }),
      { entities: [{ from: 'longsword' }, { from: 'longsword-plus-1' }] as never, links });
    const bought = smithy();
    rule(bought, 'a', 'craft', { thing: 'longsword-plus-1', base: '' });
    expect(coins(bought).gp).toBe(1000 - 200 - 15);
    const owned = smithy([{ rel: 'wields', from: 'a', to: 'longsword' }]);
    rule(owned, 'a', 'craft', { thing: 'longsword-plus-1', base: 'longsword' });
    expect([coins(owned).gp, value(owned, 'a', 'wields.size()')]).toEqual([800, 0]);
  });

  it('brews a Potion of Healing with a Herbalism Kit for 25 GP and a day', () => {
    const match = market(['herbalism-kit'], { toolTraining: ['herbalism'], purse: purse(30) }, { entities: [item('potion-of-healing')] });
    rule(match, 'a', 'craft', { thing: 'potion-of-healing', base: '' });
    day(match, 'potion-of-healing');
    expect([coins(match).gp, has(match)]).toEqual([5, ['herbalism-kit', 'potion-of-healing']]);
  });

  const magic = (id: string, fieldsOf: Record<string, unknown>) => ({ id, kind: 'item', fields: { name: id, ...fieldsOf } });
  const artificer = (extra: Record<string, unknown> = {}) => ({ toolTraining: ['jewelers'], skills: ['arcana'], purse: purse(10000), ...extra });
  const jewelers = { id: 'loupe', kind: 'item', fields: { name: 'loupe', tool: 'jewelers' } };
  const forge = (thing: ReturnType<typeof magic>, a = artificer(), others: Record<string, unknown>[] = [], b: Record<string, unknown> = {}) =>
    market([], a, { entities: [jewelers, thing, ...others] as never, links: holds('a', 'loupe', ...others.map((o) => o.id as string)) }, b);

  it('makes a magic item over the days and for the materials its rarity sets, with Arcana and the tool of its category', () => {
    const ring = magic('ring', { category: 'ring', rarity: 'common' });
    const match = forge(ring);
    rule(match, 'a', 'craft', { thing: 'ring', base: '' });
    expect(coins(match).gp).toBe(9950);
    for (let i = 0; i < 5; i++) day(match, 'ring');
    expect(has(match)).toContain('ring');
    const unlearned = forge(ring, artificer({ skills: [] }));
    rule(unlearned, 'a', 'craft', { thing: 'ring', base: '' });
    expect(coins(unlearned).gp).toBe(10000);
  });

  it('halves both for a consumable, and asks each helper for Arcana', () => {
    const dust = magic('dust', { category: 'ring', rarity: 'uncommon', consumable: true });
    const match = forge(dust, artificer(), [], { toolTraining: ['jewelers'] });
    rule(match, 'a', 'craft', { thing: 'dust', base: '' });
    expect(coins(match).gp).toBe(9900);
    for (let i = 0; i < 4; i++) day(match, 'dust', 'b');
    expect(has(match)).not.toContain('dust');
    day(match, 'dust', 'b');
    expect(has(match)).toContain('dust');
  });

  it('pays for the base item whole, or uses one already crafted', () => {
    const ring = magic('ring', { category: 'ring', rarity: 'common', price: 100000 });
    const paid = forge(ring);
    rule(paid, 'a', 'craft', { thing: 'ring', base: '' });
    expect(coins(paid).gp).toBe(10000 - 1050);
    const supplied = forge(ring, artificer(), [magic('band', { price: 100000 })] as never);
    rule(supplied, 'a', 'craft', { thing: 'ring', base: 'band' });
    expect([coins(supplied).gp, has(supplied)]).toEqual([9950, ['loupe']]);
  });

  it('keeps the base item when the work can not start', () => {
    const ring = magic('ring', { category: 'ring', rarity: 'common', price: 100000 });
    const match = forge(ring, artificer({ skills: [] }), [magic('band', { price: 100000 })] as never);
    rule(match, 'a', 'craft', { thing: 'ring', base: 'band' });
    expect(has(match)).toEqual(['loupe', 'band']);
  });

  it('needs the spells an item casts prepared', () => {
    const wand = magic('wand', { category: 'ring', rarity: 'common' });
    const match = forge(wand);
    const known = forge(wand);
    for (const one of [match, known]) one.author('referee', [{ link: { rel: 'imbues', from: 'wand', to: 'bolt' } }] as never);
    known.author('referee', [{ link: { rel: 'knows', from: 'a', to: 'bolt' } }] as never);
    for (const one of [match, known]) rule(one, 'a', 'craft', { thing: 'wand', base: '' });
    expect([coins(match).gp, coins(known).gp]).toEqual([10000, 9950]);
  });

  it('finds materials 75 times in 100 in a city and 25 elsewhere, and waits 7 days after a failure', () => {
    const ring = magic('ring', { category: 'ring', rarity: 'common' });
    const match = market([], artificer(), { entities: [jewelers, ring] as never, links: holds('a', 'loupe'), rolls: [76, 25] });
    rule(match, 'a', 'seekMaterials', { city: true });
    rule(match, 'a', 'craft', { thing: 'ring', base: '' });
    rule(match, 'a', 'seekMaterials', { city: false });
    expect([fields(match, 'a').materialsIn, coins(match).gp]).toEqual([604800, 10000]);
    rule(match, 'a', 'advanceTime', { seconds: 604800 });
    rule(match, 'a', 'seekMaterials', { city: false });
    rule(match, 'a', 'craft', { thing: 'ring', base: '' });
    expect([fields(match, 'a').materialsIn, coins(match).gp]).toEqual([0, 9950]);
  });

  it('sets what a magic item is worth by its rarity, halved for a consumable, with its base item added', () => {
    const worth = (fieldsOf: Record<string, unknown>) => {
      const match = market([], {}, { entities: [magic('thing', fieldsOf)] as never, links: holds('a', 'thing') });
      return value(match, 'a', 'holds[0].value');
    };
    expect([worth({ rarity: 'rare' }), worth({ rarity: 'rare', consumable: true }), worth({ rarity: 'rare', price: 150000 }), worth({ rarity: 'artifact' })])
      .toEqual([400000, 200000, 550000, -1]);
    expect(worth({ rarity: 'common', consumable: true, category: 'scroll', scrollSpell: 'bolt' })).toBe(3000);
  });
});

describe('the magic items of the content', () => {
  const { entries } = readContent(registry, 'dnd-5e-2024');

  it('each have a rarity, and a category where they are items', () => {
    const bare = [...entries].filter(([, e]) => (e.fields.attunement || e.fields.magical || e.fields.wonders || e.fields.bonus) && ['item', 'weapon', 'armor'].includes(e.kind)
      && (!e.fields.rarity || (e.kind === 'item' && !e.fields.category))).map(([id]) => id);
    expect(bare).toEqual([]);
  });

  it('sell for half of what their rarity makes them worth, a weapon with the plain one it is built on', () => {
    const match = market(['ring-of-warmth'], {}, { entities: [{ from: 'longsword' }, { from: 'longsword-plus-1' }] as never, links: [{ rel: 'wields', from: 'a', to: 'longsword-plus-1' }] });
    rule(match, 'a', 'sell', { thing: 'ring-of-warmth' });
    expect(coins(match).gp).toBe(200);
    rule(match, 'a', 'sell', { thing: 'longsword-plus-1' });
    expect([value(match, 'a', 'wealth'), value(match, 'a', 'wields.size()')]).toEqual([20000 + 20000 + 750, 0]);
  });

  it('let one cloak work at a time', () => {
    expect(refusal(() => market(['cloak-of-elvenkind', 'cloak-of-displacement']))).toMatch(/one each of footwear/);
  });
});

describe('Spell Scrolls', () => {
  const quill = { id: 'quill', kind: 'item', fields: { name: 'quill', tool: 'calligraphers' } };
  const jewel = { id: 'jewel', kind: 'item', fields: { name: 'jewel', componentFor: 'ward' } };
  const ward = { id: 'ward', kind: 'spell', fields: { name: 'ward', level: 2, form: 'ward', material: true, component: true, consumesComponent: true } };
  const scribe = (a: Record<string, unknown>, held: string[], spell = 'bolt') =>
    table([{ id: 'a', fields: { purse: purse(200), castingAbility: 'int', ...a }, knows: ['bolt'] }, { id: 'b' }], { entities: [quill, jewel, ward], links: [...holds('a', ...held), { rel: 'knows', from: 'a', to: 'ward' }] });
  const scrolls = (match: Match) => value(match, 'a', "holds.filter(i, i.category == 'scroll')") as { id: string }[];
  const day = (match: Match, product: string) => rule(match, 'a', 'workDay', { product, helper: '', more: 0 });

  it('takes Arcana or Calligrapher\'s Supplies, and the days and price of the spell level', () => {
    for (const [a, held] of [[{ skills: ['arcana'] }, []], [{ toolTraining: ['calligraphers'] }, ['quill']]] as const) {
      const match = scribe(a, [...held]);
      rule(match, 'a', 'scribe', { spell: 'bolt' });
      expect(coins(match).gp).toBe(185);
      day(match, 'bolt');
      expect(scrolls(match)).toHaveLength(1);
    }
    const neither = scribe({}, []);
    rule(neither, 'a', 'scribe', { spell: 'bolt' });
    expect(coins(neither).gp).toBe(200);
  });

  it('holds the spell, with the scribe\'s save DC and attack bonus', () => {
    const match = scribe({ skills: ['arcana'] }, []);
    rule(match, 'a', 'scribe', { spell: 'bolt' });
    day(match, 'bolt');
    const scroll = Object.values(match.state.entities).find((e) => e.kind === 'item' && e.fields.category === 'scroll')!.fields;
    expect([scroll.scrollSpell, scroll.scrollDc, scroll.scrollAttack]).toEqual(['bolt', 10, 2]);
  });

  it('needs the spell prepared every day, and its Material components, consumed only on completion', () => {
    const match = scribe({ skills: ['arcana'] }, ['jewel'], 'ward');
    rule(match, 'a', 'scribe', { spell: 'ward' });
    day(match, 'ward');
    expect(has(match)).toEqual(['jewel']);
    match.author('referee', [{ unlink: { rel: 'knows', from: 'a', to: 'ward' } }] as never);
    day(match, 'ward');
    day(match, 'ward');
    expect(made(match, 'jewel')).toBeDefined();
    match.author('referee', [{ link: { rel: 'knows', from: 'a', to: 'ward' } }] as never);
    day(match, 'ward');
    day(match, 'ward');
    expect([made(match, 'jewel'), scrolls(match).length]).toEqual([undefined, 1]);
    const bare = scribe({ skills: ['arcana'] }, [], 'ward');
    rule(bare, 'a', 'scribe', { spell: 'ward' });
    expect(coins(bare).gp).toBe(200);
  });
});

describe('mounts and barding', () => {
  const block = { id: 'mule', kind: 'statBlock', fields: { name: 'mule', size: 'medium', cr: '1/8', hitDice: 2, speed: 40, ac: 10, ability: { str: 14, dex: 10, con: 13, int: 2, wis: 10, cha: 5 }, capacity: 420, price: 800 } };

  it('carry what their listed Carrying Capacity says', () => {
    const match = table([{ id: 'a', fields: { statBlock: ['mule'] } }, { id: 'b' }], { blocks: [block] });
    expect(value(match, 'a', 'carryCapacity')).toBe(420);
  });

  it('wear any armor as barding, which costs four times and weighs twice as much', () => {
    const barding = { id: 'barding', kind: 'armor', fields: { name: 'barding', category: 'medium', ac: 13, weight: 20, price: 5000, barding: true } };
    const match = table([{ id: 'a', fields: { statedAc: 0, armorTraining: ['medium'] } }, { id: 'b' }], { entities: [barding], links: [{ rel: 'dons', from: 'a', to: 'barding' }] });
    expect([value(match, 'a', 'carried'), value(match, 'a', 'dons[0].fullPrice'), value(match, 'a', 'armorClass')]).toEqual([40, 20000, 15]);
  });
});

describe('vehicles', () => {
  const ship = (id: string, extra: Record<string, unknown>) => ({ id, kind: 'vehicle', fields: { name: id, water: true, ...extra } });
  const sailing = ship('cog', { speedHalves: 4, sails: true, crewMin: 20, passengers: 20, cargoTons: 100, ac: 15, hpMax: 300, hp: 300, threshold: 15 });
  const galley = ship('galley', { speedHalves: 8, sails: true, oars: true, crewMin: 80 });
  const rowboat = ship('rowboat', { speedHalves: 3, oars: true, small: true, passengers: 3 });
  const aboard = (vehicle: Record<string, unknown>, crew = 100, extra: Record<string, unknown> = {}) => {
    const match = table([{ id: 'a', fields: extra }, { id: 'b', side: 'a' }], { entities: [vehicle] as never });
    rule(match, 'a', 'crewUp', { vehicle: vehicle.id, hands: crew, load: 0 });
    rule(match, 'a', 'board', { vehicle: vehicle.id });
    return match;
  };
  const sail = (match: Match, vehicle: string, over: Record<string, unknown> = {}) => {
    rule(match, 'a', 'sail', { vehicle, wind: 'fair', current: 'none', currentHalves: 0, hours: 8, ...over });
    return [fields(match, 'a').aboard, value(match, 'a', 'travelMilesPerDay')];
  };

  it('move at their own speed with no travel pace, up to 24 hours a day', () => {
    const match = aboard(sailing, 20);
    rule(match, 'a', 'setOut', { pace: 'fast', terrain: 'waterborne', road: false });
    expect(sail(match, 'cog')).toEqual([4, 16]);
    expect(sail(match, 'cog', { hours: 24 })).toEqual([4, 48]);
    expect(fields(match, 'a').travelling).toBe('none');
  });

  it('go half speed against a strong wind, and need oars in a dead calm', () => {
    expect(sail(aboard(sailing), 'cog', { wind: 'headwind' })[0]).toBe(2);
    expect(sail(aboard(sailing), 'cog', { wind: 'calm' })[0]).toBe(0);
    expect(sail(aboard(galley), 'galley', { wind: 'calm' })[0]).toBe(8);
  });

  it('add a current downstream, and can not row against one, though animals tow them', () => {
    expect(sail(aboard(rowboat, 0), 'rowboat', { current: 'downstream', currentHalves: 6 })[0]).toBe(9);
    const up = aboard(rowboat, 0);
    expect(sail(up, 'rowboat', { current: 'upstream', currentHalves: 6 })[0]).toBe(0);
    rule(up, 'b', 'harness', { vehicle: 'rowboat' });
    expect(sail(up, 'rowboat', { current: 'upstream', currentHalves: 6 })[0]).toBe(3);
  });

  it('need their minimum crew, a Keelboat or Rowboat none', () => {
    expect(sail(aboard(sailing, 19), 'cog')[0]).toBe(0);
    expect(sail(aboard(rowboat, 0), 'rowboat')[0]).toBe(3);
  });

  it('take a fifth as many passengers in private cabins', () => {
    const match = aboard(ship('yacht', { speedHalves: 4, crewMin: 1, passengers: 20, privateCabins: true }), 1);
    expect(read(match, 'all.vehicle[0].berths')).toBe(4);
  });

  it('are pulled by animals up to five times their carrying capacity together, the vehicle included', () => {
    const wagon = { id: 'wagon', kind: 'vehicle', fields: { name: 'wagon', weight: 400, cargo: 4000 } };
    const match = table([{ id: 'a' }, { id: 'b', side: 'a' }], { entities: [wagon] as never });
    rule(match, 'a', 'harness', { vehicle: 'wagon' });
    const limit = () => read(match, 'all.vehicle[0].pullLimit');
    expect([limit(), read(match, 'all.vehicle[0].moves')]).toEqual([1200, false]);
    rule(match, 'b', 'harness', { vehicle: 'wagon' });
    expect(limit()).toBe(2400);
  });

  it('are damaged past their threshold and repaired at 1 Hit Point a day for 20 GP, halved where help is abundant', () => {
    const match = aboard(sailing, 0, { purse: purse(1000) });
    rule(match, 'a', 'hitVehicle', { vehicle: 'cog', amount: 14, damageType: 'fire' });
    rule(match, 'a', 'hitVehicle', { vehicle: 'cog', amount: 20, damageType: 'fire' });
    const hp = () => read(match, 'all.vehicle[0].hp');
    expect(hp()).toBe(280);
    rule(match, 'a', 'repairShip', { vehicle: 'cog', days: 2, abundant: false });
    expect([hp(), coins(match).gp, time(match)]).toEqual([282, 960, 172800]);
    rule(match, 'a', 'repairShip', { vehicle: 'cog', days: 2, abundant: true });
    expect([hp(), coins(match).gp, time(match)]).toEqual([286, 920, 172800 + 172800]);
  });
});

describe('containers', () => {
  const sack = { id: 'sack', kind: 'item', fields: { name: 'Sack', holdsWeight: 30, holdsVolume: 1728, weight: 1 } };
  const rock = (id: string, weight: number) => ({ id, kind: 'item', fields: { name: id, weight } });
  const bag = { id: 'bag', kind: 'item', fields: { name: 'Bag of Holding', category: 'wondrous', rarity: 'uncommon', holdsWeight: 500, weight: 15, extradimensional: true } };
  const pack = (entities: Record<string, unknown>[], rolls: number[] = []) =>
    table([{ id: 'a' }, { id: 'b', at: [5, 2] }], { entities, rolls, links: holds('a', ...entities.map((e) => e.id as string)) });
  const stash = (match: Match, thing: string, container: string) => rule(match, 'a', 'stash', { item: thing, container });

  it('hold no more than their weight or volume, and weigh what is in them', () => {
    const match = pack([sack, rock('one', 20), rock('two', 15)]);
    stash(match, 'one', 'sack');
    stash(match, 'two', 'sack');
    expect([has(match), value(match, 'a', 'carried')]).toEqual([['sack', 'two'], 36]);
  });

  it('give back what they hold, an extradimensional one at its own weight with a Utilize action', () => {
    const match = pack([bag, rock('one', 200)]);
    stash(match, 'one', 'bag');
    expect(value(match, 'a', 'carried')).toBe(15);
    rule(match, 'a', 'retrieve', { item: 'one' });
    expect([has(match), fields(match, 'a').action]).toEqual([['bag', 'one'], 0]);
  });

  it('hold the air a closed space has, divided among those breathing it', () => {
    const closed = { ...bag, fields: { ...bag.fields, air: 600, airMax: 600 } };
    const match = pack([closed]);
    rule(match, 'a', 'shutIn', { item: 'bag' });
    rule(match, 'b', 'shutIn', { item: 'bag' });
    rule(match, 'a', 'advanceTime', { seconds: 299 });
    expect(fields(match, 'a').choking).toBe(false);
    rule(match, 'a', 'advanceTime', { seconds: 1 });
    expect([fields(match, 'a').choking, fields(match, 'b').choking]).toEqual([true, true]);
    rule(match, 'a', 'letOut');
    rule(match, 'b', 'letOut');
    expect([made(match, 'bag')!.air, fields(match, 'a').choking]).toEqual([600, false]);
  });

  it('are destroyed when an extradimensional one is overloaded or pierced, and what was in them is lost', () => {
    const over = pack([bag, rock('one', 400), rock('two', 200)]);
    stash(over, 'one', 'bag');
    stash(over, 'two', 'bag');
    expect([made(over, 'bag'), made(over, 'one'), made(over, 'two')]).toEqual([undefined, undefined, undefined]);
    const pierced = pack([bag, rock('one', 1)], [18]);
    stash(pierced, 'one', 'bag');
    rule(pierced, 'a', 'attackItem', { item: 'bag', amount: 10, damageType: 'piercing' });
    expect([made(pierced, 'bag'), made(pierced, 'one')]).toEqual([undefined, undefined]);
  });
});

describe('what a container holds, and what waits on materials', () => {
  it('weighs a full bag inside a bag with all that is in it', () => {
    const bag = (id: string) => ({ id, kind: 'item', fields: { name: id, weight: 5, holdsWeight: 30 } });
    const stone = { id: 'stone', kind: 'item', fields: { name: 'stone', weight: 10 } };
    const match = market([], {}, { entities: [bag('outer'), bag('inner'), stone], links: holds('a', 'outer', 'inner', 'stone') });
    rule(match, 'a', 'stash', { item: 'stone', container: 'inner' });
    rule(match, 'a', 'stash', { item: 'inner', container: 'outer' });
    expect(value(match, 'a', 'carried')).toBe(20);
  });

  it('ends what a worn item does when it is stashed', () => {
    const hat = { id: 'hat', kind: 'item', fields: { name: 'hat', useCost: 'free', imposes: 'invisible', endsOnRemoval: true } };
    const bag = { id: 'bag', kind: 'item', fields: { name: 'bag', holdsWeight: 30 } };
    const match = market([], {}, { entities: [hat, bag], links: holds('a', 'hat', 'bag') });
    rule(match, 'a', 'use', { item: 'hat', target: 'a' });
    expect(value(match, 'a', 'conditions')).toEqual(['invisible']);
    rule(match, 'a', 'stash', { item: 'hat', container: 'bag' });
    expect(value(match, 'a', 'conditions')).toEqual([]);
  });

  it('waits for materials to make a magic weapon', () => {
    const sword = { id: 'sword', kind: 'weapon', fields: { name: 'Sword', die: 8, damageType: 'slashing', rarity: 'common', price: 1500, craftTool: 'smiths' } };
    const match = market(['smiths-tools'], { toolTraining: ['smiths'], skills: ['arcana'], purse: purse(1000), materialsIn: 100 }, { entities: [sword] });
    rule(match, 'a', 'craft', { thing: 'sword', base: '' });
    expect(coins(match).gp).toBe(1000);
  });

  it('asks for the spells of an item that casts them before taking any coin', () => {
    const wand = { id: 'wand', kind: 'item', fields: { name: 'wand', category: 'wand', rarity: 'common', spells: ['bolt'] } };
    const match = market([], { toolTraining: ['woodcarvers'], skills: ['arcana'], purse: purse(1000) }, {
      entities: [wand, { id: 'knife', kind: 'item', fields: { name: 'knife', tool: 'woodcarvers' } }], links: holds('a', 'knife'),
    });
    rule(match, 'a', 'craft', { thing: 'wand', base: '' });
    expect(coins(match).gp).toBe(1000);
  });
});
