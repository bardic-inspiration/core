// Hit points, damage, healing, Temporary Hit Points, knocking out, death and objects, one unit of the coverage ledger
// at a time (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import { choose, read as readState, refusal, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, offers, rule, signals, table, value, withModule } from './dnd-table.ts';

const two = (a: Record<string, unknown> = {}, b: Record<string, unknown> = {}, rolls: number[] = []) =>
  table([{ id: 'a', fields: a }, { id: 'b', fields: b }], { rolls });
const hurt = (match: ReturnType<typeof two>, amount: number, damageType = 'slashing', id = 'b') =>
  rule(match, id, 'hurt', { amount, damageType });

describe('Hit Points', () => {
  it('keeps Hit Points between 0 and the maximum, and is Bloodied at half', () => {
    const match = two();
    expect(value(match, 'b', 'hpMax')).toBe(22);
    hurt(match, 10);
    expect(value(match, 'b', 'bloodied')).toBe(false);
    expect(value(match, 'b', 'able')).toBe(true);
    hurt(match, 1);
    expect([fields(match, 'b').hp, value(match, 'b', 'bloodied')]).toEqual([11, true]);
    hurt(match, 100);
    expect(fields(match, 'b').hp).toBe(0);
    expect(refusal(() => two({ hp: 23 }))).toMatch(/between 0 and its maximum/);
  });

  it('heals up to the maximum and loses the rest', () => {
    const match = two({}, { hp: 14 });
    rule(match, 'b', 'mend', { amount: 100 });
    expect(fields(match, 'b').hp).toBe(22);
  });

  it('gives the dead no Hit Points until they are revived, with one Exhaustion level fewer', () => {
    const match = two({}, { exhaustion: 3 });
    // What is left over after it drops equals its Hit Point maximum, which kills a character outright.
    hurt(match, 44);
    expect([fields(match, 'b').dead, fields(match, 'b').hp]).toEqual([true, 0]);
    rule(match, 'b', 'mend', { amount: 5 });
    expect(fields(match, 'b').hp).toBe(0);
    rule(match, 'b', 'revive', { hitPoints: 1 });
    expect(fields(match, 'b')).toMatchObject({ dead: false, defeated: false, hp: 1, exhaustion: 2 });
  });
});

describe('damage', () => {
  it('has thirteen damage types, which alone do nothing', () => {
    for (const type of ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder']) {
      const match = two();
      hurt(match, 4, type);
      expect(fields(match, 'b').hp).toBe(18);
    }
  });

  it('never deals less than 0 damage', () => {
    const less = withModule({ reactions: [{ on: 'wound.incoming', do: [{ let: { amount: 'amount - 50' } }] }] });
    const match = table([{ id: 'a' }, { id: 'b' }], { reg: less });
    hurt(match, 4);
    expect(fields(match, 'b').hp).toBe(22);
    expect(signals(match, 'wound.taken').at(-1)!.amount).toBe(0);
  });

  it('rolls the damage once for every target of a burst', () => {
    const match = table([
      { id: 'a', at: [0, 2], knows: ['blast'], fields: { slots: { 3: 1 } } },
      { id: 'b', at: [10, 2], fields: { hitDice: 20 } },
      { id: 'c', at: [11, 2], side: 'b', fields: { hitDice: 20 } },
    ], { rolls: [3, 3, 3, 3, 3, 3, 3, 3, 1, 1] });
    choose(match, 'a', 'castAt', { spell: 'blast', slot: 3, at: { x: 10, y: 1, z: 0 } });
    rollSaves(match);
    expect([110 - fields(match, 'b').hp, 110 - fields(match, 'c').hp]).toEqual([24, 24]);
  });

  it('doubles damage for Vulnerability, and takes none with Immunity', () => {
    const match = two({}, { vulnerable: ['fire'], immune: ['cold'] });
    hurt(match, 4, 'fire');
    expect(fields(match, 'b').hp).toBe(14);
    hurt(match, 9, 'cold');
    expect(fields(match, 'b').hp).toBe(14);
  });

  it('counts several Resistances or Vulnerabilities to one type once', () => {
    const match = two({}, { resists: ['fire', 'fire'], vulnerable: ['cold', 'cold'] });
    hurt(match, 8, 'fire');
    expect(fields(match, 'b').hp).toBe(18);
    hurt(match, 4, 'cold');
    expect(fields(match, 'b').hp).toBe(10);
  });

  it('applies adjustments, then Resistance, then Vulnerability', () => {
    // The SRD's own example: 28 Fire damage, less 5, halved to 11, doubled to 22.
    const aura = withModule({ reactions: [{ on: 'wound.incoming', do: [{ let: { amount: 'amount - 5' } }] }] });
    const match = table([{ id: 'a' }, { id: 'b', fields: { hitDice: 20, resists: ['fire'], vulnerable: ['fire'] } }], { reg: aura });
    hurt(match, 28, 'fire');
    expect(110 - fields(match, 'b').hp).toBe(22);
  });

  it('is not affected by a condition it is immune to', () => {
    const match = two({}, { conditionImmunities: ['poisoned', 'exhaustion'] });
    inflict(match, 'b', 'poisoned');
    rule(match, 'b', 'tire', { levels: 2 });
    expect([value(match, 'b', 'conditions'), fields(match, 'b').exhaustion]).toEqual([[], 0]);
  });
});

describe('Temporary Hit Points', () => {
  it('are lost first, and the rest of the damage carries over', () => {
    const match = two();
    rule(match, 'b', 'grantTempHp', { amount: 5 });
    hurt(match, 7);
    expect([fields(match, 'b').tempHp, fields(match, 'b').hp]).toEqual([0, 20]);
  });

  it('do not add: the creature keeps what it has or takes the new', () => {
    for (const [choice, held] of [['keepTemporary', 8], ['takeTemporary', 3]] as const) {
      const match = two();
      rule(match, 'b', 'grantTempHp', { amount: 8 });
      rule(match, 'b', 'grantTempHp', { amount: 3 });
      choose(match, 'b', choice);
      match.advance();
      expect(fields(match, 'b').tempHp).toBe(held);
    }
  });

  it('are not healing, nor Hit Points, and may be had at full Hit Points', () => {
    const match = two();
    rule(match, 'b', 'grantTempHp', { amount: 5 });
    expect([fields(match, 'b').tempHp, fields(match, 'b').hp]).toEqual([5, 22]);
    rule(match, 'b', 'mend', { amount: 5 });
    expect(fields(match, 'b').tempHp).toBe(5);
  });

  it('do not wake the Unconscious', () => {
    const match = two();
    inflict(match, 'b', 'unconscious');
    rule(match, 'b', 'grantTempHp', { amount: 5 });
    expect(value(match, 'b', 'unconscious')).toBe(true);
  });

  it('last until used up or a Long Rest ends', () => {
    const match = two();
    rule(match, 'b', 'grantTempHp', { amount: 5 });
    rule(match, 'b', 'shortRest');
    expect(fields(match, 'b').tempHp).toBe(5);
    rule(match, 'b', 'longRest');
    expect(fields(match, 'b').tempHp).toBe(0);
  });
});

describe('knocking out', () => {
  /** `a` drops `b`, who has 1 Hit Point, with a club, and spares it. */
  function spared() {
    const match = table([{ id: 'a', wields: ['club'] }, { id: 'b', fields: { hp: 1 } }, { id: 'c', at: [3, 2], side: 'b', fields: { skills: ['medicine'] } }], { rolls: [15, 3] });
    choose(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(offers(match)).toEqual(['finishOff', 'knockOutBlow']);
    choose(match, 'a', 'knockOutBlow');
    match.advance();
    return match;
  }

  it('may leave a creature a melee attack would drop at 1 Hit Point and Unconscious', () => {
    const match = spared();
    expect([fields(match, 'b').hp, value(match, 'b', 'unconscious'), fields(match, 'b').defeated]).toEqual([1, true, false]);
  });

  it('asks nothing of a ranged attack', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['bow'] }, { id: 'b', at: [6, 2], fields: { hp: 1 } }], { rolls: [15, 3] });
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    match.advance();
    expect([fields(match, 'b').hp, value(match, 'b', 'dying')]).toEqual([0, true]);
  });

  it('starts a Short Rest, at whose end the creature wakes', () => {
    const match = spared();
    expect(fields(match, 'b').resting).toBe('short');
    rule(match, 'b', 'advanceTime', { seconds: 3599 });
    expect(value(match, 'b', 'unconscious')).toBe(true);
    rule(match, 'b', 'advanceTime', { seconds: 1 });
    choose(match, 'b', 'keepHitDice');
    match.advance();
    expect([value(match, 'b', 'unconscious'), value(match, 'b', 'prone')]).toEqual([false, true]);
  });

  it('ends a knock-out as soon as the creature regains a Hit Point', () => {
    const match = spared();
    rule(match, 'b', 'mend', { amount: 1 });
    expect(value(match, 'b', 'unconscious')).toBe(false);
  });

  it('ends a knock-out with an action and a DC 10 Medicine check', () => {
    for (const [die, out] of [[7, false], [6, true]] as const) {
      // Wisdom +1 and proficiency +2.
      // The knock-out as the rules leave it.
      const match = table([{ id: 'a', fields: { skills: ['medicine'] } }, { id: 'b', at: [2, 2], side: 'a', fields: { hp: 1 } }], {
        // b's Initiative takes a second die, being Incapacitated.
        rolls: [1, die],
        entities: [{ id: 'out', kind: 'effect', fields: { condition: 'unconscious', source: 'b', knockedOut: true } }],
        links: [{ rel: 'affects', from: 'out', to: 'b' }],
      });
      choose(match, 'a', 'endTurn');
      choose(match, 'a', 'firstAid', { target: 'b' });
      match.advance();
      expect(value(match, 'b', 'unconscious')).toBe(out);
    }
  });
});

describe('allies, enemies and kinds of creature', () => {
  it('counts its side and whom it names as allies, and the rest as enemies', () => {
    const match = table([{ id: 'a', fields: { allies: ['c'] } }, { id: 'b', side: 'a' }, { id: 'c' }, { id: 'd' }]);
    const is = (fn: string, other: string) => readState(match.registry, match.scenario, match.state,
      `${fn}(all.creature.filter(c, c.id == 'a').first(), all.creature.filter(c, c.id == '${other}').first())`);
    expect(['b', 'c', 'd'].map((other) => is('allied', other))).toEqual([true, true, false]);
    expect(['a', 'b', 'd'].map((other) => is('enemies', other))).toEqual([false, false, true]);
  });

  it('gives every creature one of fourteen types, and tags that do nothing by themselves', () => {
    const match = two({}, { creatureType: 'undead', tags: ['goblinoid'] });
    expect([value(match, 'a', 'ownCreatureType'), value(match, 'b', 'ownCreatureType'), value(match, 'b', 'ownTags')]).toEqual(['humanoid', 'undead', ['goblinoid']]);
    expect(match.registry.enums.get('creatureType')).toHaveLength(14);
    expect(refusal(() => two({ creatureType: 'robot' }))).not.toBe('');
  });
});

describe('objects', () => {
  const crate = (fields: Record<string, unknown> = {}) => table([{ id: 'a' }, { id: 'b' }], {
    entities: [{ id: 'crate', kind: 'thing', fields: { name: 'Crate', material: 'wood', size: 'medium', ...fields } }],
    rolls: [15, 15],
  });
  const thing = (match: ReturnType<typeof crate>) => match.state.entities.crate?.fields as Record<string, any> | undefined;
  const strike = (match: ReturnType<typeof crate>, amount: number, damageType = 'bludgeoning') =>
    rule(match, 'a', 'attackThing', { thing: 'crate', amount, damageType });
  const seen = (match: ReturnType<typeof crate>, path: string) => readState(match.registry, match.scenario, match.state, `all.thing.first().${path}`);

  it('takes its Armor Class from its substance', () => {
    expect(['cloth', 'glass', 'wood', 'stone', 'steel', 'mithral', 'adamantine'].map((material) => seen(crate({ material }), 'armorClass')))
      .toEqual([11, 13, 15, 17, 19, 21, 23]);
  });

  it('lets a feature add to the damage of an attack on it, as Rage Damage does with Strength', () => {
    const reg = withModule({ reactions: [{ on: 'thing.dealing', when: "attacker.id == 'a' && ability == 'str'", do: [{ let: { amount: 'amount + 2' } }] }] });
    const match = table([{ id: 'a', wields: ['club'] }, { id: 'b' }], {
      reg, rolls: [15, 15, 3, 2],
      entities: [{ id: 'crate', kind: 'thing', fields: { name: 'Crate', material: 'wood', size: 'medium' } }],
    });
    strike(match, 5);
    expect(thing(match)!.hp).toBe(11);
    // 1d6 + 3, and 2 more.
    rule(match, 'a', 'strikeThing', { weapon: 'club', thing: 'crate' });
    expect(thing(match)!.hp).toBe(3);
    rule(match, 'a', 'strikeThing', { weapon: 'club', thing: 'crate' });
    expect(thing(match)!.hp).toBe(3);
  });

  it('takes its Hit Points from size and fragility, and is destroyed at 0', () => {
    expect(['tiny', 'small', 'medium', 'large'].map((size) => [seen(crate({ size, fragile: true }), 'hpMax'), seen(crate({ size }), 'hpMax')]))
      .toEqual([[2, 5], [3, 10], [4, 18], [5, 27]]);
    const match = crate();
    strike(match, 8);
    expect(thing(match)!.hp).toBe(10);
    strike(match, 10);
    expect(thing(match)).toBeUndefined();
  });

  it('is a discrete thing, and a Huge one is an entry for each smaller section', () => {
    expect(refusal(() => crate({ size: 'huge' }))).toMatch(/section/);
  });

  it('is Immune to Poison and Psychic damage', () => {
    const match = crate();
    strike(match, 10, 'poison');
    strike(match, 10, 'psychic');
    expect(thing(match)!.hp).toBe(18);
  });

  it('ignores damage under its damage threshold, and takes the whole of any other', () => {
    const match = crate({ threshold: 10 });
    strike(match, 9);
    expect(thing(match)!.hp).toBe(18);
    strike(match, 10);
    expect(thing(match)!.hp).toBe(8);
  });

  it('fails every saving throw, having no ability scores', () => {
    const match = crate();
    const before = d20s(match);
    rule(match, 'a', 'askThingSave', { thing: 'crate', ability: 'dex' });
    expect(signals(match, 'thing.saved')).toMatchObject([{ ability: 'dex', saved: false }]);
    expect(d20s(match)).toBe(before);
  });

  it('breaks at once when fragile and not magical', () => {
    for (const [fields, broken] of [[{ fragile: true }, true], [{ fragile: true, magical: true }, false], [{}, false]] as const) {
      const match = crate(fields);
      rule(match, 'a', 'breakFragile', { thing: 'crate' });
      expect(thing(match) === undefined).toBe(broken);
    }
  });
});
