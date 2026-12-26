// Magic weapons of SRD 5.2 "Magic Items A-Z", clause by clause (rulesets/dnd-5e-2024/modules/wonders.yaml and gear.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, registry, rule, signals, table, value, type Table, type Who } from './dnd-table.ts';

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

describe('a Vorpal Sword', () => {
  const block = (more: Record<string, unknown>) => ({
    id: 'beast', kind: 'statBlock',
    fields: { name: 'Beast', creatureType: 'dragon', size: 'large', cr: '1', hitDice: 20, ac: 10, speed: 30, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, ...more },
  });
  /** `a` swings the sword at `b`, of a stat block with these numbers. */
  const swung = (more: Record<string, unknown>, rolls: number[] = [20, 1, 1], b: Record<string, unknown> = {}) => {
    const match = table([{ id: 'a', wields: ['vorpal-sword'], fields: { attuned: ['vorpal-sword'], attacksPerAction: 2 } }, { id: 'b', fields: { statBlock: ['beast'], ...b } }],
      { entities: [{ from: 'vorpal-sword' }], blocks: [block(more)], rolls });
    rollSaves(match);
    choose(match, 'a', 'attack', { target: 'b', weapon: 'vorpal-sword' });
    match.advance();
    return match;
  };
  const EDGE = 2 + 3 + 3;

  it('cuts off the head on a 20, and one with no other dies', () => {
    expect(fields(swung({}), 'b').dead).toBe(true);
    const two = swung({ heads: 2 }, [20, 1, 1, 20, 1, 1]);
    expect([fields(two, 'b').dead, lost(two)]).toEqual([false, EDGE]);
    strike(two, 'vorpal-sword');
    expect(fields(two, 'b').dead).toBe(true);
    expect(fields(swung({}, [19, 1]), 'b').dead).toBe(false);
  });

  it('deals 30 Slashing more instead to what has or needs no head, and nothing to what is Immune to Slashing', () => {
    const none = swung({ heads: 0 });
    expect([fields(none, 'b').dead, lost(none)]).toEqual([false, EDGE + 30]);
    const ruled = swung({}, [20, 1, 1], { headless: true });
    expect([fields(ruled, 'b').dead, lost(ruled)]).toEqual([false, EDGE + 30]);
    const immune = swung({ immune: ['slashing'] });
    expect([fields(immune, 'b').dead, lost(immune)]).toEqual([false, 0]);
  });

  it('lets a creature spend a use of Legendary Resistance to keep its head, for the 30', () => {
    const kept = swung({ legendaryResistance: 1 }, [20, 1, 1, 20, 1, 1]);
    act(kept, 'b', 'keepSave');
    expect([fields(kept, 'b').dead, lost(kept), fields(kept, 'b').usesSpent]).toEqual([false, EDGE + 30, { legendaryResistance: 1 }]);
    strike(kept, 'vorpal-sword');
    expect(fields(kept, 'b').dead).toBe(true);
    const lostIt = swung({ legendaryResistance: 1 });
    act(lostIt, 'b', 'holdReaction');
    expect(fields(lostIt, 'b').dead).toBe(true);
  });

  it('ignores Resistance to Slashing, a creature’s and an object’s', () => {
    expect(lost(swung({ resists: ['slashing'] }, [15, 1]))).toBe(1 + 3 + 3);
    const match = table([{ id: 'a', wields: ['vorpal-sword'], fields: { attuned: ['vorpal-sword'] } }, { id: 'b' }],
      { entities: [{ from: 'vorpal-sword' }, { id: 'post', kind: 'thing', fields: { name: 'post', material: 'wood', resists: ['slashing'] } }], rolls: [19, 2] });
    rule(match, 'a', 'strikeThing', { weapon: 'vorpal-sword', thing: 'post' });
    expect(match.state.entities.post!.fields.hp).toBe(18 - 8);
  });

  it('finds no head on an ooze, an elemental, a swarm or an animated object, and two on an Ettin', () => {
    const { entries } = readContent(registry, 'dnd-5e-2024');
    const heads = (id: string) => entries.get(id)!.fields.heads;
    expect(['gray-ooze-stats', 'fire-elemental-stats', 'earth-elemental-stats', 'water-elemental-stats', 'invisible-stalker-stats', 'swarm-of-rats-stats', 'animated-object-medium', 'ettin-stats'].map(heads))
      .toEqual([0, 0, 0, 0, 0, 0, 0, 2]);
  });
});

describe('a Berserker Axe', () => {
  const AXE = 'berserker-axe';
  const raging = { id: 'rage', kind: 'effect', fields: { source: 'a', berserk: true } };
  /** `a` attuned to the axe, which it carries, among `others`. */
  const cursed = (rolls: number[], others: Who[], a: Record<string, unknown> = {}, mad = false) =>
    table([{ id: 'a', at: [1, 2], wields: [AXE], fields: { attuned: [AXE], hitDice: 20, ...a } }, ...others], {
      entities: [{ from: AXE }, ...(mad ? [raging] : [])], links: mad ? [{ rel: 'affects', from: 'rage', to: 'a' }] : [], rolls,
    });
  const mad = (match: Match) => value(match, 'a', 'effects.exists(e, e.berserk)') as boolean;
  const at = (match: Match, id = 'a') => fields(match, id).pos.x;
  const big = { hitDice: 20 };

  it('adds a Hit Point a level and gives Disadvantage with other weapons to one attuned to it, in hand or not', () => {
    const two = (attuned: string[], stowed: string[]) => {
      const match = armed([AXE], { wields: [AXE, 'longsword'], fields: { attuned, stowed } }, {}, { entities: [{ from: 'longsword' }], rolls: [5, 5] });
      const hp = value(match, 'a', 'hpMax') as number;
      strike(match, 'longsword');
      return [hp, signals(match, 'attack.rolled').at(-1)!.edge];
    };
    const [plain] = two([], [AXE]);
    expect([two([], [AXE])[1], two([AXE], ['longsword']), two([AXE], [AXE])]).toEqual([0, [plain! + 1, -1], [plain! + 1, -1]]);
    const own = armed([AXE], {}, {}, { rolls: [5] });
    strike(own, AXE);
    expect(signals(own, 'attack.rolled').at(-1)!.edge).toBe(0);
  });

  it('drives its bearer berserk on a failed DC 15 Wisdom save when another creature damages it', () => {
    const hit = (save: number, a: Record<string, unknown> = {}, by = 'b') => {
      const match = cursed([15, 1, save], [{ id: 'b', at: [2, 2], wields: ['club'], fields: big }], a);
      act(match, 'a', 'endTurn');
      if (by === 'b') act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
      else rule(match, 'a', 'hurt', { amount: 3, damageType: 'fire' });
      return [mad(match), signals(match, 'save.rolled').map((s) => [s.ability, s.dc])];
    };
    expect(hit(2)).toEqual([true, [['wis', 15]]]);
    expect(hit(18)).toEqual([false, [['wis', 15]]]);
    expect(hit(2, {}, 'itself')).toEqual([false, []]);
    expect(hit(2, { attuned: [] })).toEqual([false, []]);
  });

  it('then takes it to the nearest creature, a friend or not, and spends its Attack action there', () => {
    const match = cursed([10, 1, 10, 1], [{ id: 'far', at: [9, 2], fields: big }, { id: 'near', at: [5, 2], side: 'a', fields: big }], { attacksPerAction: 2 }, true);
    expect([at(match), lost(match, 'near'), lost(match, 'far')]).toEqual([4, 2 * (1 + 3 + 1), 0]);
    expect([fields(match, 'a').action, fields(match, 'a').movement, mad(match)]).toEqual([0, 0, true]);
    expect(match.request().options.map((o) => o.intent)).not.toContain('move');
  });

  it('ends its turn, its movement gone, if it can’t get close enough', () => {
    const match = cursed([], [{ id: 'b', at: [12, 2], fields: big }], {}, true);
    expect([at(match), lost(match), fields(match, 'a').action, fields(match, 'a').bonus]).toEqual([7, 0, 0, 0]);
  });

  it('turns to the next nearest when its target dies', () => {
    const frail = { statBlock: ['mouse'] };
    const mouse = { id: 'mouse', kind: 'statBlock', fields: { name: 'Mouse', creatureType: 'beast', size: 'medium', cr: '0', hitDice: 1, ac: 5, speed: 20, ability: { str: 2, dex: 10, con: 1, int: 2, wis: 10, cha: 4 } } };
    const match = table([{ id: 'a', at: [1, 2], wields: [AXE], fields: { attuned: [AXE], attacksPerAction: 2 } }, { id: 'm', at: [3, 2], fields: frail }, { id: 'b', at: [6, 2], fields: big }], {
      entities: [{ from: AXE }, raging], blocks: [mouse], links: [{ rel: 'affects', from: 'rage', to: 'a' }], rolls: [10, 12, 10, 1],
    });
    rollSaves(match);
    if (match.request().options.some((o) => o.intent === 'finishOff')) act(match, 'a', 'finishOff');
    expect([fields(match, 'm').dead, at(match), lost(match, 'b')]).toEqual([true, 5, 5]);
  });

  it('picks at random between two as near', () => {
    const between = (pick: number) => {
      const match = cursed([pick, 10, 1], [{ id: 'b', at: [2, 2], fields: big }, { id: 'c', at: [0, 2], fields: big }], {}, true);
      return [lost(match, 'b'), lost(match, 'c')];
    };
    expect([between(1), between(2)]).toEqual([[5, 0], [0, 5]]);
  });

  it('is over when it starts a turn with nobody within 60 feet that it sees or hears', () => {
    const match = cursed([], [{ id: 'b', at: [15, 2], fields: big }], {}, true);
    expect([mad(match), at(match), fields(match, 'a').action]).toEqual([false, 1, 1]);
  });

  it('ends with the curse', () => {
    const match = cursed([10, 1], [{ id: 'b', at: [2, 2], fields: big }], {}, true);
    rule(match, 'a', 'removeCurse');
    expect([mad(match), fields(match, 'a').attuned]).toEqual([false, []]);
  });
});
