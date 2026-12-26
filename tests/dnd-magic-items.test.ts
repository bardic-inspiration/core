// The rules of magic items, one unit of the coverage ledger at a time (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, refusal, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, rule, signals, table, time, value, withModule, type Table, type Who } from './dnd-table.ts';

const holds = (who: string, ...to: string[]) => to.map((id) => ({ rel: 'holds', from: who, to: id }));
const thing = (id: string, fieldsOf: Record<string, unknown> = {}) => ({ id, kind: 'item', fields: { name: id, ...fieldsOf } });
const blade = (id: string, fieldsOf: Record<string, unknown> = {}) => ({ id, kind: 'weapon', fields: { name: id, die: 8, damageType: 'slashing', ...fieldsOf } });

/** `a` holding `items`, beside `b`. */
function bearer(items: ReturnType<typeof thing>[], a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}): Match {
  return table([{ id: 'a', ...a }, { id: 'b', fields: { hitDice: 20 }, ...b }], {
    ...options, entities: [...items, ...(options.entities ?? [])], links: [...holds('a', ...items.map((i) => i.id)), ...(options.links ?? [])],
  });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown>) => {
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const item = (match: Match, id: string) => match.state.entities[id]?.fields as Record<string, any> | undefined;
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const attune = (match: Match, id: string) => {
  rule(match, 'a', 'attune', { item: id });
  rule(match, 'a', 'advanceTime', { seconds: 3600 });
};

describe('identifying', () => {
  it('takes a Short Rest in contact with the item, which does not show its curse and is not the rest that attunes', () => {
    const match = bearer([thing('idol', { cursed: true, attunement: true })]);
    rule(match, 'a', 'identify', { item: 'idol' });
    rule(match, 'a', 'attune', { item: 'idol' });
    rule(match, 'a', 'advanceTime', { seconds: 3600 });
    expect([fields(match, 'a').identified, fields(match, 'a').attuned]).toEqual([['idol'], []]);
  });

  it('is a little taste for a Potion', () => {
    const match = bearer([thing('brew', { category: 'potion' }), thing('ring', { category: 'ring' })]);
    rule(match, 'a', 'taste', { item: 'brew' });
    rule(match, 'a', 'taste', { item: 'ring' });
    expect(fields(match, 'a').identified).toEqual(['brew']);
  });

  it('or Attunement shows the charges left and how many come back', () => {
    const wand = thing('wand', { useCost: 'magic', chargesMax: 7, charges: 5, regainDice: 1, regainDie: 6 });
    const told = (match: Match) => (match.state.experience.a!.gear!.wand!.current!.fields as Record<string, unknown>);
    const blind = bearer([wand]);
    expect(told(blind).charges).toBe(-1);
    const seen = bearer([wand], { fields: { identified: ['wand'] } });
    expect([told(seen).charges, told(seen).regains]).toEqual([5, 6]);
  });
});

describe('how many items a creature is attuned to', () => {
  const rings = ['one', 'two', 'three'];
  it.each([['three', {}, 3], ['four for a Thief of level 13', { ownRogueLevel: 13, rogueSubclass: 'thief' }, 4]])('is at most %s, a weapon among them', (_, more, most) => {
    const match = bearer(rings.map((id) => thing(id, { attunement: true })), { wields: ['fang'], fields: { attuned: rings, ...more } }, {}, { entities: [blade('fang', { attunement: true })] });
    attune(match, 'fang');
    expect(fields(match, 'a').attuned).toHaveLength(most);
  });
});

describe('Attunement prerequisites', () => {
  const wizards = withModule({ requires: ['core', 'equipment'], kinds: { creature: { derived: { classed: { sources: { wizard: "c == 'wizard' && 'wizard' in self.tags" } } } } } });

  it('of a class or of spellcasting are required to attune, and end it when no longer met', () => {
    const match = bearer([thing('orb', { classes: ['wizard'] })], {}, {}, { reg: wizards });
    attune(match, 'orb');
    expect(fields(match, 'a').attuned).toEqual([]);
    const mage = bearer([thing('orb', { classes: ['wizard'] })], { fields: { tags: ['wizard'] } }, {}, { reg: wizards });
    attune(mage, 'orb');
    expect(fields(mage, 'a').attuned).toEqual(['orb']);
    mage.author('referee', [{ set: { id: 'a', field: 'tags', value: [] } }] as never);
    rule(mage, 'a', 'advanceTime', { seconds: 6 });
    expect(fields(mage, 'a').attuned).toEqual([]);
    const caster = bearer([thing('staff', { spellcasters: true })], { knows: ['bolt'] });
    attune(caster, 'staff');
    expect(fields(caster, 'a').attuned).toEqual(['staff']);
    const not = bearer([thing('staff', { spellcasters: true })]);
    attune(not, 'staff');
    expect(fields(not, 'a').attuned).toEqual([]);
  });

  it('ends once the item has been more than 100 feet away for 24 hours', () => {
    const match = bearer([thing('ring', { attunement: true })], { fields: { attuned: ['ring'] } });
    match.author('referee', [{ unlink: { rel: 'holds', from: 'a', to: 'ring' } }] as never);
    rule(match, 'a', 'farOff', { item: 'ring', away: true });
    rule(match, 'a', 'advanceTime', { seconds: 86399 });
    expect(fields(match, 'a').attuned).toEqual(['ring']);
    rule(match, 'a', 'advanceTime', { seconds: 1 });
    expect(fields(match, 'a').attuned).toEqual([]);
  });
});

describe('wearing', () => {
  it('works only worn as intended, whatever the size of its wearer', () => {
    const ring = thing('ring', { category: 'ring', slot: 'ring', acBonus: 1 });
    for (const size of ['tiny', 'huge']) {
      const match = bearer([ring], { fields: { size, statedAc: 0 } });
      expect(value(match, 'a', 'armorClass')).toBe(13);
      rule(match, 'a', 'removeItem', { item: 'ring' });
      expect(value(match, 'a', 'armorClass')).toBe(12);
      rule(match, 'a', 'wearItem', { item: 'ring' });
      expect(value(match, 'a', 'armorClass')).toBe(13);
    }
  });

  it('is one of each of footwear, gloves, bracers, armor, headwear and cloak', () => {
    for (const slot of ['footwear', 'gloves', 'bracers', 'armor', 'headwear', 'cloak']) {
      expect(refusal(() => bearer([thing('one', { slot }), thing('two', { slot })]))).toMatch(/one each/);
    }
    expect(() => bearer([thing('one', { slot: 'ring' }), thing('two', { slot: 'ring' })])).not.toThrow();
    const match = bearer([thing('one', { slot: 'cloak' }), thing('two', { slot: 'cloak' })], { fields: { doffed: ['two'] } });
    rule(match, 'a', 'wearItem', { item: 'two' });
    expect(fields(match, 'a').doffed).toEqual(['two']);
  });

  it('gives nothing until both of a pair are worn', () => {
    const boot = (id: string, pair: string) => thing(id, { slot: 'none', pair, acBonus: 1 });
    const ac = (match: Match) => value(match, 'a', 'armorClass');
    expect(ac(bearer([boot('left', 'striding'), boot('right', 'elvenkind')]))).toBe(10);
    expect(ac(bearer([boot('left', 'striding'), boot('right', 'striding')]))).toBe(12);
  });

  it('holds a staff that is also a Quarterstaff, and carries it', () => {
    const staff = thing('staff', { category: 'staff' });
    const doubles = { rel: 'doubles', from: 'staff', to: 'quarterstaff' };
    const entities = [{ from: 'quarterstaff' }] as never;
    expect(refusal(() => bearer([staff], {}, {}, { entities, links: [doubles] }))).toMatch(/also a weapon/);
    expect(() => bearer([staff], { wields: ['quarterstaff'] }, {}, { entities, links: [doubles] })).not.toThrow();
  });
});

describe('curses', () => {
  it('stay on their attuned bearer when the item is taken off or left behind', () => {
    const match = bearer([thing('helm', { cursed: true, attunement: true, slot: 'headwear', curseDisadvantage: ['check'] })], { fields: { attuned: ['helm'] } }, {}, { rolls: [5, 6] });
    rule(match, 'a', 'removeItem', { item: 'helm' });
    const before = d20s(match);
    rule(match, 'a', 'callFor', { dc: 10, other: '', near: true });
    act(match, 'a', 'abilityCheck', { ability: 'str' });
    expect(d20s(match) - before).toBe(2);
  });
});

describe('resilience', () => {
  const dealt = (fieldsOf: Record<string, unknown>, damageType = 'slashing') => {
    const match = bearer([thing('it', { hp: 20, hpMax: 20, ...fieldsOf })], {}, {}, { rolls: [19] });
    rule(match, 'a', 'attackItem', { item: 'it', amount: 8, damageType });
    return 20 - item(match, 'it')!.hp;
  };

  it('gives a magic item other than a potion or scroll Resistance to all damage, and an Artifact immunity', () => {
    expect([dealt({}), dealt({ rarity: 'rare' }), dealt({ rarity: 'rare', category: 'potion' }), dealt({ rarity: 'artifact' })]).toEqual([8, 4, 8, 0]);
  });

  it('gives an item as an object its own Armor Class, Hit Points and damage Immunities', () => {
    expect([dealt({ immuneDamage: ['slashing'] }), dealt({}, 'poison'), dealt({ ac: 40 })]).toEqual([0, 0, 0]);
    // A magic item is at least as durable as a mundane one of its kind: the same scores, and Resistance besides.
    const match = bearer([thing('it')]);
    expect([item(match, 'it')!.hp, item(match, 'it')!.ac ?? 15]).toEqual([10, 15]);
  });

  it('mends 1 Hit Point every 5 minutes while the item has at least 1', () => {
    const match = bearer([thing('it', { hp: 5, hpMax: 10, selfRepairs: true })]);
    rule(match, 'a', 'advanceTime', { seconds: 299 });
    expect(item(match, 'it')!.hp).toBe(5);
    rule(match, 'a', 'advanceTime', { seconds: 301 });
    expect(item(match, 'it')!.hp).toBe(7);
  });
});

describe('sentient items', () => {
  const sword = thing('sword', { sentient: true, category: 'weapon', mind: { str: 0, dex: 0, con: 0, int: 10, wis: 10, cha: 16 } });

  it('are never single-use', () => {
    expect(refusal(() => bearer([thing('brew', { sentient: true, consumable: true })]))).toMatch(/never sentient/);
  });

  it('have Intelligence, Wisdom and Charisma of 4d6 dropping the lowest, and their senses', () => {
    const match = bearer([thing('sword', { sentient: true })], {}, {}, { rolls: [6, 5, 1, 4, 3, 3, 3, 3, 2, 6, 6, 6, 4] });
    rule(match, 'a', 'awaken', { item: 'sword' });
    expect(item(match, 'sword')!.mind).toMatchObject({ int: 15, wis: 9, cha: 18 });
    expect([item(match, 'sword')!.senses, item(match, 'sword')!.darkvision]).toEqual([120, true]);
  });

  it('make demands of a bearer who fails a Charisma save against 12 plus their Charisma modifier', () => {
    const match = bearer([sword], {}, {}, { rolls: [2] });
    rule(match, 'a', 'conflict', { item: 'sword' });
    rollSaves(match);
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ ability: 'cha', dc: 15, saved: false });
    expect(signals(match, 'item.demands')).toHaveLength(1);
  });

  it('take control, Charmed 1d12 hours, saved against again on damage, and not again before dawn', () => {
    const match = bearer([sword], {}, {}, { rolls: [2, 7, 2, 18] });
    rule(match, 'a', 'seize', { item: 'sword' });
    rollSaves(match);
    expect([value(match, 'a', 'conditions'), value(match, 'a', 'effects[0].timeLeft')]).toEqual([['charmed'], 7 * 3600]);
    rule(match, 'a', 'hurt', { amount: 1, damageType: 'slashing' });
    rollSaves(match);
    expect(value(match, 'a', 'conditions')).toEqual(['charmed']);
    rule(match, 'a', 'hurt', { amount: 1, damageType: 'slashing' });
    rollSaves(match);
    expect(value(match, 'a', 'conditions')).toEqual([]);
    const saves = signals(match, 'save.rolled').length;
    rule(match, 'a', 'seize', { item: 'sword' });
    expect(signals(match, 'save.rolled')).toHaveLength(saves);
    rule(match, 'a', 'dawn');
    expect(item(match, 'sword')!.seizedSince).toBe(false);
  });
});

/** `a` attacks `b` with a weapon of these numbers. */
const struck = (weapon: Record<string, unknown>, rolls: number[], b: Partial<Who> = {}) => {
  const match = table([{ id: 'a', wields: ['w'] }, { id: 'b', fields: { hitDice: 20 }, ...b }], { entities: [blade('w', weapon)], rolls });
  act(match, 'a', 'attack', { weapon: 'w', target: 'b' });
  return match;
};

describe('magic weapons', () => {
  it('force a save on a hit, or a condition or further damage follows', () => {
    const match = struck({ onHitDc: 15, onHitSave: 'con', onHitCondition: 'poisoned', onHitDice: 2 }, [10, 1, 2, 3, 4]);
    expect([lost(match), value(match, 'b', 'conditions')]).toEqual([11, ['poisoned']]);
  });

  it('leave one who saves immune for 24 hours', () => {
    const match = struck({ onHitDc: 5, onHitCondition: 'poisoned', immuneAfterSave: true }, [10, 1, 18]);
    expect(value(match, 'b', 'effects.exists(e, e.immuneFrom == "w" && e.timeLeft == 86400)')).toBe(true);
  });

  it('do more on a 20 on the d20', () => {
    const match = struck({ naturalFlat: 14, naturalExhaustion: 1 }, [20, 4, 4]);
    expect([lost(match), fields(match, 'b').exhaustion]).toEqual([8 + 3 + 14, 1]);
  });

  it('can slay a target left at or below a Hit Point threshold', () => {
    const match = struck({ destroysAtHp: 15 }, [10, 4], { fields: { hitDice: 4, hp: 20 } });
    expect([fields(match, 'b').hp, fields(match, 'b').dead]).toEqual([0, true]);
  });

  it('fly back to the hand that threw them', () => {
    const match = struck({ properties: ['thrown'], range: 20, longRange: 60, returns: true }, [10, 1], { at: [5, 2] });
    expect(value(match, 'a', 'wields.size()')).toBe(1);
    expect(Object.values(match.state.entities).some((e) => e.kind === 'loose')).toBe(false);
  });

  it('maximize their dice against an object', () => {
    const match = table([{ id: 'a', wields: ['w'] }, { id: 'b' }], {
      entities: [blade('w', { maximizesVsObjects: true }), { id: 'post', kind: 'thing', fields: { name: 'post', material: 'wood' } }], rolls: [19],
    });
    rule(match, 'a', 'strikeThing', { weapon: 'w', thing: 'post' });
    expect(match.state.entities.post!.fields.hp).toBe(18 - 11);
  });

  it('fire magic ammunition, which is spent once it hits and takes effect', () => {
    const quiver = thing('arrows', { ammunitionKind: 'arrow', ammunitionBonus: 1, pieces: 1 });
    const match = table([{ id: 'a', wields: ['shortbow'], fields: { ammo: { none: 0, arrow: 2, bolt: 0, bullet: 0, needle: 0 } } }, { id: 'b', at: [8, 2], fields: { statedAc: 13, hitDice: 20 } }], {
      entities: [{ from: 'shortbow' }, quiver] as never, links: holds('a', 'arrows'), rolls: [8, 1],
    });
    rule(match, 'a', 'nock', { item: 'arrows' });
    act(match, 'a', 'attack', { weapon: 'shortbow', target: 'b' });
    // 8 + 4 meets an Armor Class of 13 only with the arrow's +1; 1 + 2 + 1 damage.
    expect([lost(match), item(match, 'arrows')]).toEqual([4, undefined]);
  });
});

describe('a shield that catches shots', () => {
  const shot = (answer: 'takeShot' | 'letShot') => {
    const shield = thing('aegis', { catches: true });
    const match = table([{ id: 'a', wields: ['bow'] }, { id: 'b', at: [8, 2] }, { id: 'c', at: [8, 3], side: 'b' }], {
      entities: [shield], links: holds('c', 'aegis'), rolls: [15, 1],
    });
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    match.advance();
    act(match, 'c', answer, {});
    return match;
  };

  it('lets its bearer, within 5 feet, use a Reaction to become the target', () => {
    const taken = shot('takeShot');
    expect([lost(taken, 'b'), lost(taken, 'c'), fields(taken, 'c').reaction]).toEqual([0, 3, 0]);
    const left = shot('letShot');
    expect([lost(left, 'b'), fields(left, 'c').reaction]).toEqual([3, 1]);
  });
});

describe('books and languages', () => {
  it("raises a score after 48 hours of study within 6 days, and the book sleeps for a century", () => {
    const match = bearer([thing('tome', { studyAbility: 'str', studyGain: 2 })]);
    for (let day = 0; day < 3; day++) rule(match, 'a', 'studyBook', { item: 'tome', hours: 16 });
    expect([value(match, 'a', "curAbility['str']"), item(match, 'tome')!.dormantFor]).toEqual([18, 3153600000]);
    rule(match, 'a', 'studyBook', { item: 'tome', hours: 16 });
    expect(item(match, 'tome')!.studyHours).toBe(0);
    const slow = bearer([thing('tome', { studyAbility: 'str', studyGain: 2 })]);
    rule(slow, 'a', 'studyBook', { item: 'tome', hours: 16 });
    rule(slow, 'a', 'advanceTime', { seconds: 518401 });
    rule(slow, 'a', 'studyBook', { item: 'tome', hours: 16 });
    expect(item(slow, 'tome')!.studyHours).toBe(16);
  });

  it('gives its bearer a language', () => {
    expect(value(bearer([thing('charm', { language: 'Draconic' })]), 'a', 'languagesFromItems')).toEqual(['Draconic']);
  });
});

describe('a weapon used against its design', () => {
  it('deals 1d4 plus the modifier, with no Proficiency Bonus, swung or thrown', () => {
    const swung = table([{ id: 'a', wields: ['bow'] }, { id: 'b', fields: { statedAc: 12, hitDice: 20 } }], { rolls: [9, 2] });
    rule(swung, 'a', 'improvise', { weapon: 'bow', target: 'b' });
    expect(lost(swung)).toBe(2 + 3);
    const thrown = table([{ id: 'a', wields: ['club'] }, { id: 'b', at: [5, 2], fields: { hitDice: 20 } }], { rolls: [9, 2] });
    rule(thrown, 'a', 'improvise', { weapon: 'club', target: 'b' });
    expect([lost(thrown), value(thrown, 'a', 'wields.size()')]).toEqual([2 + 2, 0]);
  });
});
