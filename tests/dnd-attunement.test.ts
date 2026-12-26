// Attunement to weapons, which follows the rules it does for every other item (rulesets/dnd-5e-2024/modules/equipment.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, rule, table, value, type Table, type Who } from './dnd-table.ts';

const blade = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'weapon', fields: { name: id, die: 8, damageType: 'slashing', attunement: true, magical: true, ...more } });
const pair = (a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}) => table([{ id: 'a', ...a }, { id: 'b', ...b, fields: { hitDice: 20, ...b.fields } }], options);
const rest = (match: Match, who: string, item: string, intent = 'attune') => {
  rule(match, who, intent, { item });
  rule(match, who, 'advanceTime', { seconds: 3600 });
};
const attuned = (match: Match, who = 'a') => fields(match, who).attuned;
const strike = (match: Match, weapon: string) => {
  match.advance();
  choose(match, 'a', 'attack', { target: 'b', weapon });
  rollSaves(match);
  match.advance();
  return (value(match, 'b', 'hpMax') as number) - fields(match, 'b').hp;
};

describe('Attunement to a weapon', () => {
  it('asks for the class the weapon does', () => {
    const with_ = (id: string, a: Record<string, unknown>) => {
      const match = pair({ wields: [id], fields: a }, {}, { entities: [{ from: id }] });
      rest(match, 'a', id);
      return attuned(match);
    };
    expect([with_('holy-avenger', {}), with_('holy-avenger', { ownPaladinLevel: 1, classOrder: ['paladin'] })]).toEqual([[], ['holy-avenger']]);
  });

  it('cannot be ended by one it curses, and a creature may be attuned to as many as a feature says', () => {
    const match = pair({ wields: ['axe'] }, {}, { entities: [blade('axe', { cursed: true })] });
    rest(match, 'a', 'axe');
    rest(match, 'a', 'axe');
    expect(attuned(match)).toEqual(['axe']);
  });

  it('passes to another who attunes to the same weapon, and stays with one who has its own', () => {
    const match = pair({ wields: ['sword'], fields: { attuned: ['sword'] } }, {}, { entities: [blade('sword')] });
    choose(match, 'a', 'giveItem', { item: 'sword', target: 'b' });
    match.advance();
    choose(match, 'b', 'acceptItem');
    match.advance();
    expect(attuned(match)).toEqual(['sword']);
    rest(match, 'b', 'sword');
    expect([attuned(match), attuned(match, 'b')]).toEqual([[], ['sword']]);
    const two = pair({ wields: ['sword'], fields: { attuned: ['sword'] } }, { wields: ['sword'] }, { entities: [blade('sword')] });
    rest(two, 'b', 'sword');
    expect([attuned(two), attuned(two, 'b')]).toEqual([['sword'], ['sword']]);
  });

  it('ends once the weapon has been more than 100 feet away for 24 hours', () => {
    const match = pair({ wields: ['sword'], fields: { attuned: ['sword'] } }, {}, { entities: [blade('sword')] });
    choose(match, 'a', 'dropItem', { item: 'sword' });
    match.advance();
    rule(match, 'a', 'advanceTime', { seconds: 86400 });
    expect(attuned(match)).toEqual(['sword']);
    rule(match, 'a', 'farOff', { item: 'sword', away: true });
    rule(match, 'a', 'advanceTime', { seconds: 86400 });
    expect(attuned(match)).toEqual([]);
  });

  it('is what its bonus and its extra dice wait for', () => {
    const keen = blade('keen', { bonus: 3, extraDice: 1, extraDie: 6, extraType: 'fire' });
    const hit = (ids: string[]) => strike(pair({ wields: ['keen'], fields: { attuned: ids } }, {}, { entities: [keen], rolls: [15, 1, 6] }), 'keen');
    expect([hit([]), hit(['keen'])]).toEqual([1 + 3, 1 + 3 + 3 + 6]);
  });
});

describe('Attunement to a Shield', () => {
  const shield = { id: 'aegis', kind: 'armor', fields: { name: 'Aegis', category: 'shield', attunement: true, bonus: 2 } };
  it('follows the same rules, and its bonus waits for it', () => {
    const match = pair({ fields: { statedAc: 0, armorTraining: ['shield'] } }, {}, { entities: [shield], links: [{ rel: 'dons', from: 'a', to: 'aegis' }] });
    const before = value(match, 'a', 'armorClass');
    rest(match, 'a', 'aegis');
    expect([attuned(match), before, value(match, 'a', 'armorClass')]).toEqual([['aegis'], 14, 16]);
  });
});

describe('a magic weapon', () => {
  it('is identified by a Short Rest in contact with it', () => {
    const match = pair({ wields: ['sword'] }, {}, { entities: [blade('sword')] });
    rest(match, 'a', 'sword', 'identify');
    expect([fields(match, 'a').identified, attuned(match)]).toEqual([['sword'], []]);
  });
});

describe('an Ioun Stone', () => {
  it('falls when the Attunement to it ends', () => {
    const match = pair({ fields: { attuned: ['stone'] } }, {}, {
      entities: [{ id: 'stone', kind: 'item', fields: { name: 'stone', attunement: true, orbits: true, orbiting: true } }], links: [{ rel: 'holds', from: 'a', to: 'stone' }],
    });
    rest(match, 'a', 'stone');
    expect([attuned(match), value(match, 'a', 'holds.size()'), Object.values(match.state.entities).filter((e) => e.kind === 'loose').length]).toEqual([[], 0, 1]);
  });
});
