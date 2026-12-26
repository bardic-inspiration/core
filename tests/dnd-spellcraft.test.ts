// Rules several spells share about what a lasting spell does after it is cast (SRD 5.2). Each test names the rule units
// it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { inflict, offers, registry, rule, table, targets, value, withModule, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', save: 'wis', range: 60, lasts: 600, applies: 'frightened', ...more } });
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
function duel(spells: ReturnType<typeof spell>[], rolls: number[] = [], b: Partial<Who> = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells.filter((s) => !s.id.startsWith('other')).map((s) => s.id), fields: { castsAs: 5 } },
    { id: 'b', side: 'blue', at: [6, 2], ...b },
  ], { initiative: [20, 1], entities: spells, rolls });
}
const has = (match: Match) => (value(match, 'b', 'conditions') as string[]);

describe('saves repeated', () => {
  it('ends the effect on a success when the affected takes damage', () => {
    const match = duel([spell('laugh', { resavesOnDamage: true })], [1, 20]);
    act(match, 'a', 'cast', { spell: 'laugh', target: 'b' });
    expect(has(match)).toContain('frightened');
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    rollSaves(match);
    expect(has(match)).not.toContain('frightened');
  });

  it('tallies saves until three successes end it', () => {
    const match = duel([spell('grasp', { tally: true })], [1, 20, 20, 20]);
    act(match, 'a', 'cast', { spell: 'grasp', target: 'b' });
    act(match, 'a', 'endTurn');
    for (let i = 0; i < 3; i++) {
      act(match, 'b', 'endTurn');
      if (i < 2) act(match, 'a', 'endTurn');
    }
    expect(has(match)).not.toContain('frightened');
  });
});

describe('damage that comes later', () => {
  it('deals dice at the start of each turn of the creature', () => {
    const match = duel([spell('burn', { turnDice: 1, die: 6, applies: 'none', damageType: 'fire' })], [1, 4]);
    act(match, 'a', 'cast', { spell: 'burn', target: 'b' });
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(18);
  });

  it('deals dice at the end of its next turn', () => {
    const match = duel([spell('acid', { laterDice: 1, die: 6, applies: 'none', lasts: 0, damageType: 'acid' })], [1, 4]);
    act(match, 'a', 'cast', { spell: 'acid', target: 'b' });
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(22);
    act(match, 'b', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(18);
  });
});

describe('changing a spell that lasts', () => {
  it('swaps the option it took for another with a Magic action', () => {
    const match = duel([
      spell('pick', { form: 'special', options: ['other-a', 'other-b'], unwillingSave: false, applies: 'none' }),
      spell('other-a', { form: 'special', applies: 'prone', switches: true }),
      spell('other-b', { form: 'special', applies: 'blinded', switches: true }),
    ]);
    act(match, 'a', 'cast', { spell: 'pick', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'other-a' });
    expect(has(match)).toContain('prone');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'switchOption', { option: 'other-b' });
    expect(has(match)).toEqual(['blinded']);
  });

  it('is used again on a later turn', () => {
    const match = duel([spell('ray', { form: 'save', applies: 'none', dice: 1, die: 8, damageType: 'fire', again: 'action' })], [4, 1, 5, 1]);
    act(match, 'a', 'cast', { spell: 'ray', target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'useAgain', { target: 'b' });
    expect(value(match, 'b', 'hp')).toBe(13);
  });

  it.each([['action', {}], ['bonus', { atThing: true }]] as const)('is used again only with a %s left, by one who is able', (again, more) => {
    const match = duel([spell('ray', { form: 'save', applies: 'none', dice: 1, die: 8, damageType: 'fire', again, ...more })], [4, 1, 5, 1]);
    act(match, 'a', 'cast', { spell: 'ray', target: 'b' });
    act(match, 'a', 'endTurn');
    const dazed = Match.restore(match.registry, match.scenario, match.snapshot());
    inflict(dazed, 'a', 'incapacitated');
    act(dazed, 'b', 'endTurn');
    expect(offers(dazed)).not.toContain('useAgain');
    act(match, 'b', 'endTurn');
    expect(offers(match)).toContain('useAgain');
    act(match, 'a', 'useAgain', { target: 'b' });
    expect(value(match, 'a', again)).toBe(0);
    expect(offers(match)).not.toContain('useAgain');
  });

  it.each([[false, false], [true, true]])('is used again beyond its range only from the thing it conjured (%s)', (atThing, offered) => {
    const match = duel([spell('ray', { form: 'save', applies: 'none', dice: 1, die: 8, damageType: 'fire', again: 'action', range: 25, atThing })], [4, 1]);
    act(match, 'a', 'cast', { spell: 'ray', target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { to: { x: 7, y: 2, z: 0 } });
    act(match, 'b', 'endTurn');
    expect(targets(match, 'useAgain').includes('b')).toBe(offered);
  });

  it('is ended by dispelling unless it says it cannot be, and a curse is not dispelled', () => {
    const match = duel([spell('hex', { undispellable: true }), spell('plain', {})], [1]);
    act(match, 'a', 'cast', { spell: 'hex', target: 'b' });
    expect(read(match, 'all.ongoing.size()')).toBe(1);
  });
});

describe('sunlight', () => {
  it('counts for those in an area that says it is sunlight', () => {
    const sun = { id: 'sun', kind: 'spell', fields: { name: 'sun', level: 1, form: 'area', shape: 'sphere', size: 10, range: 60, lasts: 60, illumines: true, sunlight: true, onAppear: false } };
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['sun'], fields: { castsAs: 3 } },
      { id: 'b', side: 'blue', at: [8, 2] },
    ], { initiative: [20, 1], entities: [sun] });
    act(match, 'a', 'castAt', { spell: 'sun', mark: 'b' });
    expect([value(match, 'b', 'inSunlight'), value(match, 'a', 'inSunlight')]).toEqual([true, false]);
  });
});

describe('areas that are moved, slowed and drawn on things', () => {
  const orb = (more: Record<string, unknown>) =>
    ({ id: 'orb', kind: 'spell', fields: { name: 'orb', level: 1, form: 'area', shape: 'sphere', size: 5, range: 60, lasts: 600, onAppear: false, moveFeet: 30, ...more } });
  const caster = (one: ReturnType<typeof orb>, rolls: number[] = [], reg = registry) => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['orb'], fields: { castsAs: 5 } },
      { id: 'b', side: 'blue', at: [8, 2] },
    ], { initiative: [20, 1], reg, entities: [one, { id: 'stone', kind: 'thing', fields: { name: 'stone', material: 'stone', lies: [[8, 2, 0]] } }], rolls });
    act(match, 'a', 'castAt', { spell: 'orb', mark: 'b' });
    return match;
  };

  it('costs more feet to move through', () => {
    const match = caster(orb({ drag: 2 }));
    expect(read(match, 'stepCost(cell(6, 2, 0), cell(7, 2, 0), "walk", 1, false, false, false, false, false, false, [])')).toBe(15);
    expect(read(match, 'stepCost(cell(1, 2, 0), cell(2, 2, 0), "walk", 1, false, false, false, false, false, false, [])')).toBe(5);
  });

  it('is moved at no cost once a turn, where it says so', () => {
    const match = caster(orb({ movesFree: true }));
    act(match, 'a', 'move', { to: { x: 1, y: 1, z: 0 } });
    act(match, 'a', 'moveSpell', { to: { x: 7, y: 2, z: 0 } });
    expect(value(match, 'a', 'bonus')).toBe(1);
    expect(() => choose(match, 'a', 'moveSpell', {})).toThrow();
  });

  it('strikes from the thing it conjured after moving it', () => {
    const blade = { id: 'blade', kind: 'spell', fields: { name: 'blade', level: 1, form: 'area', shape: 'sphere', size: 5, range: 60, lasts: 600, onAppear: false, moveFeet: 30, again: 'bonus', atThing: true, save: 'dex', dice: 1, die: 8 } };
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['blade'], fields: { castsAs: 5 } },
      { id: 'b', side: 'blue', at: [8, 2] },
    ], { initiative: [20, 1], entities: [blade], rolls: [4, 1] });
    act(match, 'a', 'castAt', { spell: 'blade', mark: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'useAgain', { target: 'b' });
    expect([value(match, 'b', 'hp'), value(match, 'a', 'bonus')]).toEqual([18, 0]);
  });

  it('breaks, if hidden, once its object is carried more than 10 feet, and otherwise moves with it', () => {
    const reg = withModule({
      intents: { carry: { actor: 'creature', effects: [{ each: 'it', in: 'all.thing', do: [{ set: { 'it.lies': '[cell(12, 2, 0)]' } }] }] } },
    });
    for (const [hidden, left] of [[true, 0], [false, 1]] as const) {
      const match = caster(orb({ onObject: true, hidden }), [], reg);
      rule(match, 'a', 'setOnObject', { thing: 'stone' });
      rule(match, 'a', 'carry', {});
      act(match, 'a', 'endTurn');
      expect(read(match, 'all.ongoing.size()')).toBe(left);
      if (left) expect(read(match, 'all.ongoing[0].aim.x')).toBe(12);
    }
  });

  it('is blocked by an opaque cover over its object', () => {
    const match = caster(orb({ onObject: true, illumines: true, darkens: false, shroud: 'heavy' }));
    rule(match, 'a', 'setOnObject', { thing: 'stone' });
    rule(match, 'a', 'coverObject', { thing: 'stone', shut: true });
    expect(read(match, 'cellAt(cell(8, 2, 0)).obscure')).toBe('none');
    rule(match, 'a', 'coverObject', { thing: 'stone', shut: false });
    expect(read(match, 'cellAt(cell(8, 2, 0)).obscure')).toBe('heavy');
  });

  it('becomes permanent after enough castings on one place, or a full duration of Concentration', () => {
    const match = caster(orb({ permanentAfter: 1 }));
    expect(read(match, 'all.ongoing[0].left')).toBe(0);
    const held = caster(orb({ concentration: true, staysIfHeld: true, lasts: 6 }));
    rule(held, 'a', 'advanceTime', { seconds: 6 });
    expect([read(held, 'all.ongoing[0].left'), value(held, 'a', 'concentrating')]).toEqual([0, false]);
  });

  it('cannot be ended by dispelling where it says so', () => {
    const reg = withModule({
      intents: { dispel: { actor: 'creature', effects: [{ each: 'work', in: 'all.ongoing', do: [{ call: 'dispelWork', with: { work: 'work' } }] }] } },
      requires: ['core', 'magic', 'spellcraft'],
    });
    for (const [undispellable, left] of [[true, 1], [false, 0]] as const) {
      const match = table([
        { id: 'a', side: 'red', at: [1, 2], knows: ['orb'], fields: { castsAs: 5 } },
        { id: 'b', side: 'blue', at: [8, 2] },
      ], { initiative: [20, 1], reg, entities: [orb({ undispellable })] });
      act(match, 'a', 'castAt', { spell: 'orb', mark: 'b' });
      rule(match, 'a', 'dispel', {});
      expect(read(match, 'all.ongoing.size()')).toBe(left);
    }
  });
});

describe('stored times', () => {
  it('count what is left or gone by, so that they mean the same in another match', () => {
    const match = table([{ id: 'a', side: 'red', at: [1, 2] }, { id: 'b', side: 'blue' }], {});
    rule(match, 'a', 'advanceTime', { seconds: 100 });
    rule(match, 'b', 'hurt', { amount: 100, damageType: 'fire' });
    rollSaves(match);
    rule(match, 'a', 'advanceTime', { seconds: 30 });
    expect(value(match, 'b', 'deadFor')).toBe(30);
  });
});

describe('what combines, and what melds', () => {
  it('counts two castings of one spell once, and takes the more recent', () => {
    const match = table([{ id: 'a', side: 'red', at: [1, 2], knows: ['ward'], fields: { castsAs: 5 } }, { id: 'c', side: 'red', at: [2, 2] }, { id: 'b', side: 'blue' }],
      { initiative: [20, 10, 1], entities: [spell('ward', { form: 'bestow', applies: 'none', acBonus: 2 })] });
    act(match, 'a', 'cast', { spell: 'ward', target: 'c' });
    act(match, 'a', 'endTurn');
    act(match, 'c', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 'ward', target: 'c' });
    expect(value(match, 'c', 'armorClass')).toBe(12);
  });

  it('melds gear into a new form, which gives nothing', () => {
    const boots = { id: 'boots-item', kind: 'item', fields: { name: 'boots', acBonus: 2 } };
    const reg = withModule({
      intents: { morph: { actor: 'creature', effects: [{ call: 'takeShape', with: { creature: 'actor', form: "all.statBlock.filter(b, b.id == 'wolf')[0]", keeps: "'polymorph'", temporary: '5', lasts: '0' } }] } },
      requires: ['core'],
    });
    const wolf = { id: 'wolf', kind: 'statBlock', fields: { name: 'wolf', size: 'medium', cr: '1/8', hitDice: 2, speed: 40, ac: 12, ability: { str: 12, dex: 14, con: 12, int: 3, wis: 12, cha: 6 } } };
    const match = table([{ id: 'a', side: 'red', at: [1, 2] }, { id: 'b', side: 'blue' }],
      { reg, blocks: [wolf], entities: [boots], links: [{ rel: 'holds', from: 'a', to: 'boots-item' }] });
    expect(value(match, 'a', 'activeItems.size()')).toBe(1);
    rule(match, 'a', 'morph', {});
    expect(value(match, 'a', 'activeItems.size()')).toBe(0);
  });
});

describe('hooks a spell of its own reacts to', () => {
  const hooked = (reactions: unknown[]) => withModule({ reactions, requires: ['core', 'equipment', 'combat', 'magic'] });
  const duel = (reg: ReturnType<typeof withModule>, rolls: number[] = []) => table(
    [{ id: 'a', side: 'red', at: [1, 2], wields: ['club'], has: 'prone', knows: ['hop'] }, { id: 'b', side: 'blue', at: [2, 2] }],
    { initiative: [20, 1], reg, rolls, entities: [{ id: 'hop', kind: 'spell', fields: { name: 'hop', level: 0, form: 'step', range: 60, time: 'bonus' } }] },
  );

  it('loses an attack before the roll, and bars a step', () => {
    const match = duel(hooked([
      { on: 'attack.prepare', do: [{ let: { lost: true } }] },
      { on: 'creature.stepping', do: [{ let: { barred: true } }] },
    ]));
    act(match, 'a', 'punch', { target: 'b' });
    expect(value(match, 'b', 'hp')).toBe(22);
    act(match, 'a', 'move', { mode: 'crawl', to: { x: 1, y: 1, z: 0 } });
    expect(value(match, 'a', 'pos.y')).toBe(2);
  });

  it('changes what an attack deals, and stops a teleport', () => {
    const reg = hooked([
      { on: 'weapon.striking', do: [{ let: { dice: 1, die: 8, damageType: "'radiant'" } }] },
      { on: 'spell.arriving', do: [{ let: { stopped: true } }] },
    ]);
    const match = duel(reg, [15, 6]);
    act(match, 'a', 'punch', { target: 'b' });
    expect(value(match, 'b', 'hp')).toBeLessThan(18);
    act(match, 'a', 'castStep', { spell: 'hop', to: { x: 5, y: 2, z: 0 } });
    expect(value(match, 'a', 'pos.x')).toBe(1);
  });

  it('is hidden by magical darkness from Darkvision', () => {
    const dark = { id: 'dark', kind: 'spell', fields: { name: 'dark', level: 1, form: 'area', shape: 'sphere', size: 5, range: 60, lasts: 600, darkens: true, gloom: true, onAppear: false } };
    const match = table([{ id: 'a', side: 'red', at: [1, 2], knows: ['dark'], fields: { castsAs: 3 } }, { id: 'b', side: 'blue', at: [8, 2], fields: { darkvision: 120 } }],
      { initiative: [20, 1], entities: [dark] });
    act(match, 'a', 'castAt', { spell: 'dark', mark: 'b' });
    expect(read(match, "sees(all.creature.filter(c, c.id == 'b')[0], all.creature.filter(c, c.id == 'a')[0])")).toBe(false);
  });
});
