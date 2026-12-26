// Items that change hands: dropped, picked up, handed over and taken from a body (rulesets/dnd-5e-2024/modules/gear.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, offers, rule, table, value, type Table, type Who } from './dnd-table.ts';

const thing = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'item', fields: { name: `The ${id}`, ...more } });
const holds = (who: string, ...ids: string[]) => ids.map((to) => ({ rel: 'holds', from: who, to }));
/** `a` beside its friend `b`, with an enemy `z` at the far end. */
function pair(a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}): Match {
  return table([{ id: 'a', side: 's', ...a }, { id: 'b', side: 's', ...b }, { id: 'z', at: [14, 2] }], options);
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
  match.advance();
};
const has = (match: Match, who: string) => value(match, who, 'holds.map(i, i.id)') as string[];
const wields = (match: Match, who: string) => value(match, who, 'wields.map(w, w.id)') as string[];
const told = (match: Match, seat: string, report: string): any[] => (match.experience(seat).reports[report] ?? []) as any[];
const ways = (match: Match, intent: string, param = 'item') => {
  rollSaves(match);
  return [...new Set(match.request().options.filter((o) => o.intent === intent).map((o) => o.params[param]))];
};
const lyingThings = (match: Match) => Object.values(match.state.entities).filter((e) => e.kind === 'loose').map((e) => [e.fields.item, e.fields.weapon].flat());

describe('dropping', () => {
  const potion = { entities: [thing('potion'), thing('rope')], links: holds('a', 'potion', 'rope') };

  it('leaves the item on the floor, as the free interaction of the turn, and the next takes a Utilize action', () => {
    const match = pair({}, {}, potion);
    act(match, 'a', 'dropItem', { item: 'potion' });
    expect([has(match, 'a'), lyingThings(match), fields(match, 'a').action]).toEqual([['rope'], [['potion']], 1]);
    act(match, 'a', 'dropItem', { item: 'rope' });
    expect([has(match, 'a'), fields(match, 'a').action]).toEqual([[], 0]);
    expect(offers(match)).not.toContain('pickUp');
  });

  it('is not paid for by the weapon an attack lets one draw', () => {
    const match = pair({ wields: ['club'] }, { side: 'foe' }, { ...potion, rolls: [2] });
    act(match, 'a', 'attack', { target: 'b', weapon: 'club' });
    act(match, 'a', 'dropItem', { item: 'potion' });
    expect(ways(match, 'dropItem')).toEqual(['club']);
  });

  it('lets a weapon go, and a cursed one never', () => {
    const axe = { id: 'axe', kind: 'weapon', fields: { name: 'axe', die: 8, damageType: 'slashing', attunement: true, cursed: true } };
    const match = pair({ wields: ['club', 'axe'], fields: { attuned: ['axe'] } }, {}, { entities: [axe] });
    expect(ways(match, 'dropItem')).toEqual(['club']);
    expect(ways(match, 'giveItem')).toEqual(['club']);
    act(match, 'a', 'dropItem', { item: 'club' });
    expect([wields(match, 'a'), lyingThings(match)]).toEqual([['axe'], [['club']]]);
  });

  it('takes the weapon a Torch also is with it, and its light stays where it lies', () => {
    const torch = pair({}, {}, { entities: [thing('torch', { burns: true, lit: true, burnSeconds: 600, brightRadius: 20, dimRadius: 20 }), { from: 'torch-as-weapon' }] as never, links: [...holds('a', 'torch'), { rel: 'doubles', from: 'torch', to: 'torch-as-weapon' }, { rel: 'wields', from: 'a', to: 'torch-as-weapon' }] });
    const glows = () => Object.values(torch.state.entities).filter((e) => e.kind === 'glow').length;
    act(torch, 'a', 'dropItem', { item: 'torch' });
    expect([has(torch, 'a'), wields(torch, 'a'), glows()]).toEqual([[], [], 1]);
    act(torch, 'a', 'pickUp', { item: ways(torch, 'pickUp')[0] });
    expect([has(torch, 'a'), wields(torch, 'a'), glows()]).toEqual([['torch'], ['torch-as-weapon'], 0]);
  });
});

describe('picking up', () => {
  it('takes any item within 5 feet into a free hand, for an interaction', () => {
    const at = (x: number) => ({ id: 'l', kind: 'loose', fields: { item: ['idol'], pos: [x, 2, 0], owner: 'z' } });
    const lies = (x: number, a: Partial<Who> = {}, more = {}) => pair(a, {}, { entities: [thing('idol', { weight: 10, ...more }), at(x)] });
    const match = lies(1);
    act(match, 'a', 'pickUp', { item: 'l' });
    expect([has(match, 'a'), lyingThings(match), fields(match, 'a').action]).toEqual([['idol'], [], 1]);
    expect(offers(lies(4))).not.toContain('pickUp');
    expect(offers(lies(1, { fields: { load: 231 } }))).not.toContain('pickUp');
    expect(offers(lies(1, { wields: ['club', 'bow'] }))).not.toContain('pickUp');
  });

  it('tells who sees a magic item lying what kind it is, and its name to one who knows it', () => {
    const lies = { entities: [thing('idol', { rarity: 'rare', category: 'wondrous' }), { id: 'l', kind: 'loose', fields: { item: ['idol'], pos: [4, 2, 0], owner: 'b' } }] };
    const match = pair({}, {}, lies);
    expect(told(match, 'a', 'loot')[0].fields).toMatchObject({ weapon: '', name: '', category: 'wondrous' });
    expect(told(pair({ fields: { identified: ['idol'] } }, {}, lies), 'a', 'loot')[0].fields.name).toBe('The idol');
  });
});

describe('handing over', () => {
  const potion = { entities: [thing('potion', { useCost: 'bonus', healFlat: 5, consumable: true })], links: holds('a', 'potion') };

  it('gives an item to a creature within 5 feet that takes it, as an interaction', () => {
    const match = pair({}, {}, potion);
    act(match, 'a', 'giveItem', { item: 'potion', target: 'b' });
    expect(offers(match)).toEqual(['acceptItem', 'declineItem']);
    act(match, 'b', 'acceptItem');
    expect([has(match, 'a'), has(match, 'b'), fields(match, 'a').action]).toEqual([[], ['potion'], 1]);
  });

  it('leaves it with its holder when the other declines, or has no hand free', () => {
    const match = pair({}, {}, potion);
    act(match, 'a', 'giveItem', { item: 'potion', target: 'b' });
    act(match, 'b', 'declineItem');
    expect([has(match, 'a'), has(match, 'b')]).toEqual([['potion'], []]);
    const full = pair({}, { wields: ['club', 'bow'] }, potion);
    act(full, 'a', 'giveItem', { item: 'potion', target: 'b' });
    expect(offers(full)).toEqual(['declineItem']);
  });

  it('reaches no one farther off, and no one Unconscious', () => {
    expect(ways(pair({}, { at: [3, 2] }, potion), 'giveItem')).toEqual([]);
    expect(ways(pair({}, { has: 'unconscious' }, potion), 'giveItem')).toEqual([]);
  });

  it('gives a weapon, drawn or stowed, into a free hand', () => {
    const match = pair({ wields: ['club', 'bow'], fields: { stowed: ['bow'] } });
    act(match, 'a', 'giveItem', { item: 'bow', target: 'b' });
    act(match, 'b', 'acceptItem');
    expect([wields(match, 'a'), fields(match, 'a').stowed, wields(match, 'b'), value(match, 'b', 'held.map(w, w.id)')]).toEqual([['club'], [], ['bow'], ['bow']]);
  });

  it('leaves Attunement as it was until another attunes', () => {
    const match = pair({ fields: { attuned: ['ring'] } }, {}, { entities: [thing('ring', { attunement: true, acBonus: 1 })], links: holds('a', 'ring') });
    act(match, 'a', 'giveItem', { item: 'ring', target: 'b' });
    act(match, 'b', 'acceptItem');
    expect([fields(match, 'a').attuned, value(match, 'a', 'armorClass'), value(match, 'b', 'armorClass')]).toEqual([['ring'], 10, 10]);
  });
});

describe('a body', () => {
  const kit = {
    entities: [thing('potion'), thing('bag', { holdsWeight: 10 }), thing('gem'), thing('ring', { rarity: 'rare', category: 'ring' })],
    links: [...holds('b', 'potion', 'bag', 'ring'), { rel: 'contains', from: 'bag', to: 'gem' }],
  };
  const spoils = (match: Match) => told(match, 'a', 'spoils').map((r) => [r.fields.thing, r.fields.name]);

  it('shows what is on it to one within 5 feet, but not what a bag holds', () => {
    const match = pair({}, { side: 'foe', wields: ['club'], fields: { stowed: ['club'] } }, kit);
    expect(spoils(match)).toEqual([]);
    rule(match, 'b', 'hurt', { amount: 500, damageType: 'fire' });
    act(match, 'a', 'endTurn');
    act(match, 'z', 'endTurn');
    expect(spoils(match).sort()).toEqual([['bag', 'The bag'], ['club', 'club'], ['potion', 'The potion'], ['ring', '']]);
    act(match, 'a', 'move', { to: { x: 0, y: 2, z: 0 }, mode: 'walk' });
    expect(spoils(match)).toEqual([]);
  });

  it('gives one thing up for each interaction', () => {
    const match = pair({}, { side: 'foe', wields: ['club'], has: 'unconscious' }, kit);
    act(match, 'a', 'takeFrom', { item: 'b/potion' });
    expect([has(match, 'a'), has(match, 'b'), fields(match, 'a').action]).toEqual([['potion'], ['bag', 'ring'], 1]);
    act(match, 'a', 'takeFrom', { item: 'b/club' });
    expect([wields(match, 'a'), wields(match, 'b'), fields(match, 'a').action]).toEqual([['club'], [], 0]);
    expect(offers(match)).not.toContain('takeFrom');
  });

  it('is not one that is awake', () => {
    expect(spoils(pair({}, { side: 'foe', has: 'paralyzed' }, kit))).toEqual([]);
  });
});
