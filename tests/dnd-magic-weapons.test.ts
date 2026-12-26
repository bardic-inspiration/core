// Magic weapons of SRD 5.2 "Magic Items A-Z", clause by clause (rulesets/dnd-5e-2024/modules/wonders.yaml and gear.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, rule, signals, table, value, type Table, type Who } from './dnd-table.ts';

const ARROWS = { ammo: { none: 0, arrow: 20, bolt: 0, bullet: 0, needle: 0 } };
const blade = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'weapon', fields: { name: id, die: 8, damageType: 'slashing', ...more } });
/** `a` wields the content's `weapons` and is attuned to them, beside `b`. */
const armed = (weapons: string[], a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}): Match =>
  table([{ id: 'a', wields: weapons, ...a, fields: { attuned: weapons, ...a.fields } }, { id: 'b', ...b, fields: { hitDice: 20, ...b.fields } }], {
    ...options, entities: [...weapons.map((id) => ({ from: id })), ...(options.entities ?? [])],
  });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const strike = (match: Match, weapon: string, target = 'b') => act(match, 'a', 'attack', { target, weapon });
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);

describe('what a magic weapon adds of its own damage type', () => {
  it('is of the one roll that Resistance halves, for magic ammunition', () => {
    const match = table([{ id: 'a', wields: ['shortbow'], fields: { ...ARROWS, nocked: 'arrows' } }, { id: 'b', at: [8, 2], fields: { hitDice: 20, resists: ['piercing'] } }], {
      entities: [{ from: 'shortbow' }, { id: 'arrows', kind: 'item', fields: { name: 'Arrows +1', ammunitionKind: 'arrow', ammunitionBonus: 1, pieces: 2 } }],
      links: [{ rel: 'holds', from: 'a', to: 'arrows' }], rolls: [15, 1],
    });
    strike(match, 'shortbow');
    expect([lost(match), match.state.entities.arrows!.fields.pieces]).toEqual([2, 1]);
  });

  it('is of the one roll that Resistance halves, for a 20 on the d20, whose dice double with the rest', () => {
    const flat = table([{ id: 'a', wields: ['w'] }, { id: 'b', fields: { hitDice: 20, resists: ['slashing'] } }], { entities: [blade('w', { naturalFlat: 13 })], rolls: [20, 4, 4] });
    strike(flat, 'w');
    expect(lost(flat)).toBe(12);
    const dice = table([{ id: 'a', wields: ['w'] }, { id: 'b', fields: { hitDice: 20 } }], { entities: [blade('w', { naturalDice: 1 })], rolls: [20, 4, 4, 5, 6] });
    strike(dice, 'w');
    expect(lost(dice)).toBe(8 + 3 + 11);
  });

  it('is of the one roll that Resistance halves, for a Dragon Slayer', () => {
    const match = armed(['dragon-slayer'], {}, { fields: { creatureType: 'dragon', resists: ['slashing'] } }, { rolls: [15, 1, 1, 1, 1] });
    strike(match, 'dragon-slayer');
    expect(lost(match)).toBe(4);
  });
});

describe('a Flame Tongue', () => {
  it('goes out when another attack puts it away', () => {
    const match = armed(['flame-tongue'], { wields: ['flame-tongue', 'maul'], fields: { attuned: ['flame-tongue'], stowed: ['maul'], attacksPerAction: 2 } }, {}, { entities: [{ from: 'maul' }], rolls: [15, 1, 1] });
    act(match, 'a', 'commandWeapon', { weapon: 'flame-tongue' });
    expect(fields(match, 'a').ablaze).toEqual(['flame-tongue']);
    strike(match, 'maul');
    expect([fields(match, 'a').stowed, fields(match, 'a').ablaze]).toEqual([['flame-tongue'], []]);
  });
});

describe('a Sword of Wounding', () => {
  const mend = (match: Match) => {
    const before = fields(match, 'b').hp as number;
    rule(match, 'b', 'mend', { amount: 5 });
    return (fields(match, 'b').hp as number) - before;
  };

  it('deals 2d6 Necrotic more on a hit, and twice that on a Critical Hit', () => {
    const hit = armed(['sword-of-wounding'], {}, {}, { rolls: [15, 1, 2, 3, 20] });
    strike(hit, 'sword-of-wounding');
    expect([lost(hit), signals(hit, 'wound.incoming').map((s) => s.damageType)]).toEqual([4 + 5, ['slashing', 'necrotic']]);
    const critical = armed(['sword-of-wounding'], {}, {}, { rolls: [20, 1, 1, 2, 3, 4, 5, 20] });
    strike(critical, 'sword-of-wounding');
    expect(lost(critical)).toBe(5 + 14);
  });

  it('keeps the wounded from healing until it saves at the end of one of its turns', () => {
    const match = armed(['sword-of-wounding'], {}, {}, { rolls: [15, 1, 1, 1, 2, 3, 19] });
    strike(match, 'sword-of-wounding');
    expect(mend(match)).toBe(0);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(mend(match)).toBe(0);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(mend(match)).toBe(5);
  });

  it('leaves one wound to save against, however often it hits, for an hour from the last', () => {
    const match = armed(['sword-of-wounding'], { fields: { attacksPerAction: 2 } }, {}, { rolls: [15, 1, 1, 1, 2, 15, 1, 1, 1, 2] });
    strike(match, 'sword-of-wounding');
    strike(match, 'sword-of-wounding');
    expect(value(match, 'b', 'effects.filter(e, e.wounding).map(e, e.timeLeft)')).toEqual([3600]);
    expect(value(match, 'b', 'effects.filter(e, e.wounding).map(e, e.magical)')).toEqual([true]);
  });
});

describe('a Staff of Withering', () => {
  const STAFF = 'staff-of-withering-as-weapon';
  /** `a` with the staff in hand, which it is attuned to unless said otherwise, and what it does with its hits. */
  const staffed = (rolls: number[], a: Record<string, unknown> = {}, item: Record<string, unknown> = {}) =>
    table([{ id: 'a', wields: [STAFF], fields: { attuned: ['staff-of-withering'], attacksPerAction: 2, ...a } }, { id: 'b', fields: { hitDice: 20 } }], {
      entities: [{ from: STAFF }, { id: 'staff-of-withering', from: 'staff-of-withering', fields: item }], links: [{ rel: 'holds', from: 'a', to: 'staff-of-withering' }], rolls,
    });
  const hit = (match: Match, answer?: string) => {
    choose(match, 'a', 'attack', { target: 'b', weapon: STAFF });
    match.advance();
    if (answer) act(match, 'a', answer);
  };
  const charges = (match: Match) => match.state.entities['staff-of-withering']!.fields.charges;
  const withered = (match: Match) => value(match, 'b', 'effects.filter(e, e.withered).map(e, e.timeLeft)');

  it('spends a charge on a hit, if its wielder says so, for 2d10 Necrotic and a DC 15 Constitution save', () => {
    const match = staffed([15, 1, 4, 5, 2, 15, 1]);
    hit(match, 'wither');
    expect([lost(match), charges(match), withered(match)]).toEqual([1 + 3 + 9, 2, [3600]]);
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ ability: 'con', dc: 15 });
    hit(match, 'holdCharge');
    expect([lost(match), charges(match)]).toEqual([13 + 4, 2]);
  });

  it('gives Disadvantage on Strength and Constitution checks and saves alone', () => {
    const match = staffed([15, 1, 4, 5, 2]);
    hit(match, 'wither');
    const dice = (intent: string, params: Record<string, unknown>) => {
      const before = d20s(match);
      rule(match, 'b', intent, params);
      rollSaves(match);
      return d20s(match) - before;
    };
    expect(['str', 'dex', 'con'].map((ability) => dice('abilityCheck', { ability }))).toEqual([2, 1, 2]);
    expect(dice('endureCold', { dc: 10 })).toBe(2);
  });

  it('is a magic Quarterstaff to anyone, and does no more for one not attuned, or with no charge', () => {
    for (const match of [staffed([15, 1], { attuned: [] }), staffed([15, 1], {}, { charges: 0 })]) {
      hit(match);
      expect([lost(match), match.request().options.some((o) => o.intent === 'wither')]).toEqual([4, false]);
    }
  });

  it('regains 1d3 charges at dawn', () => {
    const match = staffed([2], {}, { charges: 0 });
    rule(match, 'a', 'dawn');
    expect(charges(match)).toBe(2);
  });
});

describe('an Oathbow', () => {
  /** `a` with the bow, whose normal range is 150 feet, and `b` 160 feet off unless said otherwise. */
  const bowman = (rolls: number[], a: Record<string, unknown> = {}, b: Partial<Who> = {}, others: Who[] = []) =>
    table([{ id: 'a', wields: ['oathbow', 'longsword'], fields: { ...ARROWS, attuned: ['oathbow'], stowed: ['longsword'], attacksPerAction: 2, ...a } }, { id: 'b', at: [33, 2], ...b, fields: { hitDice: 20, ...b.fields } }, ...others],
      { entities: [{ from: 'oathbow' }, { from: 'longsword' }], rolls, space: { width: 40, height: 5, levels: 4 } });
  const shoot = (match: Match, answer = '', target = 'b') => {
    rollSaves(match);
    choose(match, 'a', 'attack', { target, weapon: 'oathbow' });
    match.advance();
    if (answer) act(match, 'a', answer);
  };
  const edge = (match: Match) => signals(match, 'attack.rolled').at(-1)!.edge;
  const dawns = (match: Match, n: number) => { for (let i = 0; i < n; i++) rule(match, 'a', 'dawn'); };
  const asks = (match: Match) => match.request().options.some((o) => o.intent === 'swearEnemy');

  it('names the target of a ranged attack as sworn enemy, if its wielder says so, and only one at a time', () => {
    const match = bowman([5, 5, 1, 1, 1, 1, 5, 5, 2, 2], {}, {}, [{ id: 'c', at: [33, 4], fields: { hitDice: 20 } }]);
    shoot(match, 'swearEnemy');
    expect(fields(match, 'a').sworn).toEqual(['b']);
    shoot(match, '', 'c');
    expect([asks(match), fields(match, 'a').sworn]).toEqual([false, ['b']]);
    const kept = bowman([5, 5, 5, 5]);
    shoot(kept, 'withholdOath');
    expect([fields(kept, 'a').sworn, edge(kept)]).toEqual([[], -1]);
    shoot(kept);
    expect(asks(kept)).toBe(true);
  });

  it('has Advantage against the sworn enemy, even past its normal range', () => {
    const match = bowman([1, 15, 1, 1, 1, 1]);
    shoot(match, 'swearEnemy');
    expect(edge(match)).toBe(1);
  });

  it('is not hindered by Half or Three-Quarters Cover of the sworn enemy', () => {
    const screen: Who = { id: 'c', at: [5, 2], fields: { hitDice: 20 } };
    // A 7 and the bow's +4 meet an Armor Class of 11, and not the 13 of Half Cover.
    const match = bowman([7, 7, 1, 1, 1, 1], {}, { fields: { statedAc: 11 } }, [screen]);
    shoot(match, 'swearEnemy');
    expect(lost(match)).toBeGreaterThan(0);
    const other = bowman([7, 7], {}, { fields: { statedAc: 11 } }, [screen]);
    shoot(other, 'withholdOath');
    expect(lost(other)).toBe(0);
  });

  it('deals the sworn enemy 3d6 Piercing more in the one damage roll, and twice that on a Critical Hit', () => {
    const match = bowman([15, 15, 2, 1, 2, 4], {}, { fields: { resists: ['piercing'] } });
    shoot(match, 'swearEnemy');
    expect(lost(match)).toBe(Math.floor((2 + 2 + 7) / 2));
    const critical = bowman([20, 20, 1, 1, 1, 1, 1, 1, 1, 1]);
    shoot(critical, 'swearEnemy');
    expect(lost(critical)).toBe(2 + 2 + 6);
  });

  it('gives Disadvantage with other weapons while the sworn enemy lives, the bow in hand or not', () => {
    const swing = (answer: string, unattune = false) => {
      const match = bowman([5, 5, 5, 5, 5], {}, { at: [2, 2], fields: { statedAc: 20 } });
      shoot(match, answer);
      if (unattune) {
        rule(match, 'a', 'attune', { item: 'oathbow' });
        rule(match, 'a', 'advanceTime', { seconds: 3600 });
      }
      strike(match, 'longsword');
      return edge(match);
    };
    expect([swing('swearEnemy'), swing('withholdOath'), swing('swearEnemy', true)]).toEqual([-1, 0, 0]);
  });

  it('keeps its oath until the seventh dawn, and may then swear another at once', () => {
    const match = bowman([5, 5, 1, 1, 1, 1]);
    shoot(match, 'swearEnemy');
    dawns(match, 6);
    expect(fields(match, 'a').sworn).toEqual(['b']);
    dawns(match, 1);
    expect(fields(match, 'a').sworn).toEqual([]);
    shoot(match);
    expect(asks(match)).toBe(true);
  });

  it('may swear another only after the dawn that follows its sworn enemy’s death', () => {
    const match = bowman([15, 15, 8, 6, 6, 6, 5, 5], {}, { fields: { hp: 1 } }, [{ id: 'c', at: [33, 4], fields: { hitDice: 20 } }]);
    shoot(match, 'swearEnemy');
    // Unconscious at 0 Hit Points, it lives.
    expect(fields(match, 'a').sworn).toEqual(['b']);
    rule(match, 'b', 'hurt', { amount: 200, damageType: 'fire' });
    expect([fields(match, 'b').dead, fields(match, 'a').sworn]).toEqual([true, []]);
    shoot(match, '', 'c');
    expect(asks(match)).toBe(false);
    dawns(match, 1);
    act(match, 'a', 'endTurn');
    act(match, 'c', 'endTurn');
    shoot(match, '', 'c');
    expect(asks(match)).toBe(true);
  });
});
