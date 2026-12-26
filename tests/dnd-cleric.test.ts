// The Cleric, levels 1 to 20, with the Life Domain (docs/rulesets/dnd-5e-2024/cleric.md), with known rolls.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match } from '../src/index.ts';
import { readContent, readYaml } from '../src/load.ts';
import { classRegistry, hero, random, type Pick } from './dnd-build.ts';
import { d20s, fields, offering, offers, registry, rule, signals, table, type Table, targets, value, type Who } from './dnd-table.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, classes: ['cleric'], level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'radiant', ...more } });
const shipped = readContent(registry, 'dnd-5e-2024');
/** A spell as content ships it. */
const real = (id: string) => {
  const { kind, fields } = shipped.entries.get(id)!;
  return { id, kind, fields: { ...fields } };
};
const CURE = real('cure-wounds');
const FLAME = spell('sacred-flame', { level: 0, dice: 1, die: 8 });
const blade = { id: 'mace', kind: 'weapon', fields: { name: 'mace', dice: 1, die: 6, damageType: 'bludgeoning' } };

/** A Cleric of a level with Wisdom 16, so a modifier of +3, and 8 Hit Points a level. */
const cleric = (level: number, spells: string[] = [], more: Record<string, unknown> = {}) => ({
  ownClericLevel: level, classOrder: ['cleric'], hpBase: 8 * level, hitDice: level, statedAc: 0,
  ability: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 },
  castingAs: { cleric: 'wis' }, sourceClass: { cleric: 'cleric' }, preparedBy: { cleric: spells }, learnedBy: { cleric: spells.filter((id) => id === 'sacred-flame') }, ...more,
});

interface Setup extends Table { rolls?: number[]; a?: Partial<Who>; b?: Partial<Who>; others?: Who[]; spells?: Record<string, unknown>[]; far?: number }
/** `a`, a Cleric that knows `spells`, beside `b`. `rolls` follow Initiative, which `a` wins. */
function pair(level: number, { a = {}, b = {}, others = [], spells = [], rolls = [], far = 1, ...more }: Setup = {}): Match {
  const who: Who[] = [
    { id: 'a', at: [1, 2], wields: ['mace'], knows: spells.map((one) => one.id as string), ...a, fields: cleric(level, spells.map((one) => one.id as string), a.fields) },
    { id: 'b', at: [1 + far, 2], ...b, fields: { hitDice: 40, ...b.fields } },
    ...others,
  ];
  const initiative = who.map((_, i) => (i === 0 ? 20 : 1));
  return table(who, { initiative, rolls, space: { width: 30, height: 5, levels: 4 }, ...more, entities: [blade, ...spells, ...(more.entities ?? [])] });
}

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const conditions = (match: Match, id = 'b') => value(match, id, 'conditions') as string[];
const uses = (match: Match, feature = 'channelDivinity') =>
  (value(match, 'a', `featureUses['${feature}']`) as number) - (fields(match, 'a').usesSpent[feature] ?? 0);
const faces = (match: Match, d: number) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === d).length;
const offered = (match: Match, intent: string) => {
  match.advance();
  rollSaves(match);
  return match.request().options.filter((one) => one.intent === intent).map((one) => one.params);
};
/** Ends `a`'s turn and then `b`'s. */
const round = (match: Match) => {
  act(match, 'a', 'endTurn');
  act(match, 'b', 'endTurn');
};

describe('the cleric module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('cleric');
  });
});

describe('Channel Divinity', () => {
  it('has 2 uses, 3 at level 6 and 4 at level 18, one back on a Short Rest and all on a Long Rest', () => {
    const all = (level: number) => value(pair(level), 'a', "featureUses['channelDivinity']");
    expect([1, 2, 5, 6, 17, 18, 20].map(all)).toEqual([0, 2, 2, 3, 3, 4, 4]);
    const spent = pair(6, { a: { fields: { usesSpent: { channelDivinity: 3 } } } });
    expect(offers(spent)).not.toContain('divineSpark');
    rule(spent, 'a', 'shortRest');
    rule(spent, 'a', 'advanceTime', { seconds: 3600 });
    expect(uses(spent)).toBe(1);
    rule(spent, 'a', 'longRest');
    rule(spent, 'a', 'advanceTime', { seconds: 28800 });
    expect(uses(spent)).toBe(3);
  });

  it('is a Magic action that creates one of its effects, not offered before level 2', () => {
    expect(offers(pair(1))).not.toContain('divineSpark');
    const match = pair(2, { rolls: [4] });
    expect(offers(match)).toEqual(expect.arrayContaining(['divineSpark', 'clericTurnUndead']));
    act(match, 'a', 'divineSpark', { target: 'b', way: 'radiant' });
    expect([uses(match), fields(match, 'a').action]).toEqual([1, 0]);
    expect(offers(match)).not.toContain('clericTurnUndead');
  });
});

describe('Divine Spark', () => {
  const hurt = { b: { side: 'a', fields: { hp: 1 } } };

  it('restores 1d8 and Wisdom, and 2d8, 3d8 and 4d8 at levels 7, 13 and 18', () => {
    const mended = (level: number, rolls: number[]) => {
      const match = pair(level, { ...hurt, rolls });
      act(match, 'a', 'divineSpark', { target: 'b', way: 'restore' });
      return fields(match, 'b').hp - 1;
    };
    expect([mended(2, [4]), mended(7, [4, 5]), mended(13, [4, 5, 6])]).toEqual([7, 12, 18]);
    // At 18 Supreme Healing takes the most of each die.
    expect(mended(18, [])).toBe(32 + 3);
  });

  it('harms on a failed Constitution save against the spell save DC, and half on a success', () => {
    const harmed = (way: string, save: number) => {
      // Level 7: 2d8 of 4 and 5, +3, then the save.
      const match = pair(7, { rolls: [4, 5, save] });
      act(match, 'a', 'divineSpark', { target: 'b', way });
      return [lost(match), signals(match, 'save.rolled')[0].dc, signals(match, 'wound.taken')[0].damageType];
    };
    expect(harmed('radiant', 1)).toEqual([12, 8 + 3 + 3, 'radiant']);
    expect(harmed('necrotic', 20)).toEqual([6, 14, 'necrotic']);
  });

  it('is aimed at another creature it can see within 30 feet', () => {
    const match = pair(2, { others: [{ id: 'c', at: [8, 2] }, { id: 'd', at: [20, 2] }] });
    expect(targets(match, 'divineSpark')).toEqual(['b']);
  });
});

const undead = (id: string, at: [number, number], more: Record<string, unknown> = {}) => ({ id, at, side: 'z', fields: { creatureType: 'undead', hitDice: 40, ...more } });

describe('Turn Undead', () => {
  const start = (level: number, rolls: number[], more: Setup = {}) => {
    const match = pair(level, { b: { fields: { creatureType: 'undead' }, at: [2, 2] }, rolls, ...more });
    act(match, 'a', 'clericTurnUndead');
    return match;
  };

  it('asks each enemy Undead within 30 feet for a Wisdom save, and no other creature', () => {
    const match = start(2, [1, 20], { others: [undead('c', [3, 2]), undead('far', [20, 2]), { id: 'live', at: [4, 2] }] });
    expect(signals(match, 'save.rolled').map((one) => [one.creature, one.saved, one.dc])).toEqual([['b', false, 13], ['c', true, 13]]);
    expect(uses(match)).toBe(1);
  });

  it('gives Frightened and Incapacitated for a minute to one that fails', () => {
    const match = start(2, [1]);
    expect(conditions(match).sort()).toEqual(['frightened', 'incapacitated']);
    expect(Object.values(match.state.entities).find((entity) => entity.fields.undeadTurned)!.fields.timeLeft).toBe(60);
  });

  it('has a turned creature run as far off as it can on its turns, and it still cannot act', () => {
    const match = start(2, [1]);
    const at = () => value(match, 'b', 'pos.x') as number;
    const was = at();
    act(match, 'a', 'endTurn');
    // Running out of reach, it may be struck at.
    act(match, 'a', 'holdReaction');
    match.advance();
    expect(at()).toBeGreaterThan(was);
    expect(offers(match)).not.toContain('attack');
    expect(fields(match, 'b').movement).toBeLessThanOrEqual(30);
  });

  it('ends on a creature that takes any damage', () => {
    const match = start(2, [1]);
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect(conditions(match)).toEqual([]);
  });

  it('ends if the Cleric is Incapacitated or dies', () => {
    const dazed = start(2, [1]);
    rule(dazed, 'a', 'inflict', { condition: 'incapacitated', by: '', lasts: 0 });
    expect(conditions(dazed)).toEqual([]);
    const dead = start(2, [1]);
    rule(dead, 'a', 'hurt', { amount: 500, damageType: 'fire' });
    expect(conditions(dead)).toEqual([]);
  });

  it('burns with Sear Undead from level 5, one roll of Wisdom d8s for all, without ending the turning', () => {
    // 3d8 of 2, 3 and 4, then the save.
    const match = start(5, [2, 3, 4, 1]);
    expect([lost(match), faces(match, 8)]).toEqual([9, 1]);
    expect(conditions(match).sort()).toEqual(['frightened', 'incapacitated']);
    const poor = start(5, [6, 1], { a: { fields: { ability: { str: 10, dex: 10, con: 10, int: 10, wis: 8, cha: 10 } } } });
    expect(lost(poor)).toBe(6);
    expect(lost(start(4, [1]))).toBe(0);
  });
});

describe('Divine Order', () => {
  it('adds Wisdom, at least 1, to Intelligence (Arcana or Religion) checks for a Thaumaturge', () => {
    const bonus = (order: string, wis: number, skills: string[]) => {
      const match = pair(1, { a: { fields: { divineOrder: order, ability: { str: 10, dex: 10, con: 10, int: 10, wis, cha: 10 } } }, rolls: [10] });
      rule(match, 'a', 'skillCheck', { skill: skills[0], ability: 'int' });
      rollSaves(match);
      return (signals(match, 'check.rolled').at(-1)!.total as number) - 10;
    };
    expect([bonus('thaumaturge', 16, ['religion']), bonus('thaumaturge', 8, ['arcana']), bonus('protector', 16, ['religion']), bonus('thaumaturge', 16, ['history'])])
      .toEqual([3, 1, 0, 0]);
  });
});

describe('Divine Strike', () => {
  const armed = (level: number, rolls: number[], more: Record<string, unknown> = {}) =>
    pair(level, { a: { fields: { blessedStrikes: 'strike', ...more } }, rolls });
  const swing = (match: Match) => act(match, 'a', 'attack', { weapon: 'mace', target: 'b' });

  it('adds 1d8 Necrotic or Radiant once on each of its turns, and 2d8 at level 14', () => {
    const match = armed(7, [15, 2, 5]);
    swing(match);
    act(match, 'a', 'divineStrike', { damage: 'necrotic' });
    expect(lost(match)).toBe(2 + 5);
    expect(signals(match, 'wound.taken').map((one) => one.damageType)).toEqual(['bludgeoning', 'necrotic']);
    const high = armed(14, [15, 2, 5, 6]);
    swing(high);
    act(high, 'a', 'divineStrike', { damage: 'radiant' });
    expect(lost(high)).toBe(2 + 11);
  });

  it('is offered once a turn, rolls twice on a Critical Hit, and may be held back', () => {
    const match = armed(7, [20, 2, 2, 3, 4], { attacksPerAction: 2 });
    swing(match);
    act(match, 'a', 'divineStrike', { damage: 'radiant' });
    expect(lost(match)).toBe(4 + 7);
    const held = armed(7, [15, 2]);
    swing(held);
    act(held, 'a', 'holdReaction');
    expect(lost(held)).toBe(2);
  });
});

describe('Potent Spellcasting', () => {
  const potent = (level: number, rolls: number[], more: Setup = {}) =>
    pair(level, { spells: [FLAME], far: 4, a: { fields: { blessedStrikes: 'potent', hp: 1 } }, rolls, ...more });

  it('adds Wisdom to the damage of a Cleric cantrip', () => {
    const match = potent(7, [5, 6, 1]);
    act(match, 'a', 'cast', { spell: 'sacred-flame' });
    // 2d8 at level 7 of 5 and 6, +3.
    expect(lost(match)).toBe(14);
  });

  it('gives 2 x Wisdom in Temporary Hit Points to itself or another within 60 feet from level 14', () => {
    const match = potent(14, [1, 2, 3, 1], { others: [{ id: 'c', at: [2, 2], side: 'a' }] });
    act(match, 'a', 'cast', { spell: 'sacred-flame' });
    act(match, 'a', 'vitality', { target: 'c' });
    expect(fields(match, 'c').tempHp).toBe(6);
  });

  it('gives none where nothing is damaged, or before level 14', () => {
    const saved = potent(14, [1, 2, 3, 20]);
    act(saved, 'a', 'cast', { spell: 'sacred-flame' });
    expect(offers(saved)).not.toContain('vitality');
    const early = potent(7, [1, 2, 1]);
    act(early, 'a', 'cast', { spell: 'sacred-flame' });
    expect(offers(early)).not.toContain('vitality');
  });
});

describe('the Life Domain', () => {
  const hurt = { b: { side: 'a', fields: { hp: 1 } } };
  const mend = (level: number, rolls: number[], more: Setup = {}, params: Record<string, unknown> = { slot: 1 }) => {
    const match = pair(level, { spells: [CURE], ...hurt, rolls, ...more });
    act(match, 'a', 'cast', { spell: 'cure-wounds', target: 'b', ...params });
    return match;
  };

  it('restores 2 and the slot’s level more with Disciple of Life, from level 3', () => {
    // 2d8 of 1s and 3 for Wisdom.
    expect([fields(mend(2, [1, 1]), 'b').hp - 1, fields(mend(3, [1, 1]), 'b').hp - 1]).toEqual([5, 8]);
    // 4d8 from a level 2 slot, then 2 + 2.
    expect(fields(mend(3, [1, 1, 1, 1], {}, { slot: 2 }), 'b').hp - 1).toBe(4 + 3 + 4);
  });

  it('heals the Cleric 2 and the slot’s level after it heals another, from level 6', () => {
    const self = { a: { fields: { hp: 10 } } };
    expect([fields(mend(5, [1, 1], self), 'a').hp, fields(mend(6, [1, 1], self), 'a').hp]).toEqual([10, 13]);
    // Nothing for one healed to full already, nor for itself alone.
    expect(fields(mend(6, [1, 1], { ...self, b: { side: 'a' } }), 'a').hp).toBe(10);
    const alone = pair(6, { spells: [CURE], a: { fields: { hp: 10 } }, rolls: [1, 1] });
    act(alone, 'a', 'cast', { spell: 'cure-wounds', target: 'a', slot: 1 });
    expect(fields(alone, 'a').hp).toBe(10 + 2 + 3 + 3);
  });

  it('takes the most of each healing die with Supreme Healing, from level 17', () => {
    const match = mend(17, [1, 1]);
    expect(fields(match, 'b').hp - 1).toBe(16 + 3 + 3);
  });

  it('divides 5 x level Hit Points among Bloodied creatures within 30 feet with Preserve Life, none past half', () => {
    // `c` has 5 of 140, and neither `b` nor `full` is Bloodied.
    const match = pair(3, {
      a: { fields: { hp: 24 } }, b: { side: 'a', fields: { hp: 120, hpBase: 100 } },
      others: [{ id: 'c', at: [2, 1], side: 'a', fields: { hp: 5, hpBase: 100, hitDice: 40 } }, { id: 'full', at: [3, 2], side: 'a' }, { id: 'far', at: [20, 2], side: 'a', fields: { hp: 1 } }],
    });
    const max = (id: string) => value(match, id, 'hpMax') as number;
    act(match, 'a', 'preserveLife');
    expect(uses(match)).toBe(1);
    const names = [...new Set(offered(match, 'restoreLife').map((one) => one.target))].sort();
    expect(names).toEqual(['c']);
    // The pool is 15, and the Cleric isn't told how much of it `c` could take.
    const most = Math.max(...offered(match, 'restoreLife').map((one) => one.amount as number));
    expect(most).toBe(15);
    expect(Math.floor(max('c') / 2) - 5).toBeGreaterThan(15);
    act(match, 'a', 'restoreLife', { target: 'c', amount: 10 });
    expect(fields(match, 'c').hp).toBe(15);
    act(match, 'a', 'restoreLife', { target: 'c', amount: 5 });
    expect([fields(match, 'c').hp, fields(match, 'a').preserveLeft]).toEqual([20, 0]);
  });

  it('may stop dividing, and needs level 3 and someone Bloodied', () => {
    const bloodied = { b: { side: 'a', fields: { hp: 1 } } };
    expect(offers(pair(2, bloodied))).not.toContain('preserveLife');
    expect(offers(pair(3))).not.toContain('preserveLife');
    const match = pair(3, bloodied);
    act(match, 'a', 'preserveLife');
    act(match, 'a', 'stopPreserving');
    expect([fields(match, 'b').hp, fields(match, 'a').preserveLeft]).toEqual([1, 0]);
  });
});

describe('Disciple of Life with a spell that heals by rules of its own', () => {
  it('adds to each share of Mass Heal', () => {
    const match = pair(17, { spells: [real('mass-heal')], b: { side: 'a', fields: { hp: 1 } } });
    act(match, 'a', 'cast', { spell: 'mass-heal', target: 'b' });
    for (const choice of ['b', '10', '']) act(match, 'a', 'choosePart', { choice });
    // 10 of the pool, then 2 and the slot's level.
    expect(fields(match, 'b').hp).toBe(1 + 10 + 2 + 9);
  });

  it('gives the highest number of each die of Prayer of Healing with Supreme Healing', () => {
    const match = pair(17, { spells: [real('prayer-of-healing')], b: { side: 'a', fields: { hp: 1 } }, rolls: [1, 1] });
    act(match, 'a', 'beginCast', { spell: 'prayer-of-healing' });
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    act(match, 'a', 'cast', { spell: 'prayer-of-healing', target: 'b' });
    act(match, 'a', 'stopAiming');
    if (offers(match).includes('keepHitDice')) act(match, 'b', 'keepHitDice');
    // 2d8 at their highest, then 2 and the slot's level.
    expect(fields(match, 'b').hp).toBe(1 + 16 + 2 + 2);
  });

  it('adds to the light of a Conjure Celestial pillar', () => {
    const match = pair(13, { spells: [real('conjure-celestial')], entities: [real('conjure-celestial-light')], b: { side: 'a', fields: { hp: 1 } }, far: 3, rolls: [1, 1, 1, 1] });
    act(match, 'a', 'castAt', { spell: 'conjure-celestial', mark: 'b' });
    act(match, 'a', 'nameKind', { kind: 'healing' });
    // 4d12 of 1s and Wisdom 3, then 2 and the slot's level.
    expect(fields(match, 'b').hp).toBe(1 + 4 + 3 + 2 + 7);
  });

  it('gives the light of a Conjure Celestial pillar its most with Supreme Healing', () => {
    const match = pair(17, { spells: [real('conjure-celestial')], entities: [real('conjure-celestial-light')], b: { side: 'a', fields: { hp: 1 } }, far: 3 });
    act(match, 'a', 'castAt', { spell: 'conjure-celestial', mark: 'b' });
    act(match, 'a', 'nameKind', { kind: 'healing' });
    // 4d12 at their highest and Wisdom 3, then 2 and the slot's level.
    expect(fields(match, 'b').hp).toBe(1 + 48 + 3 + 2 + 7);
  });
});

describe('Disciple of Life later on the turn of the casting', () => {
  const eaten = (turns: number) => {
    const berry = real('goodberry');
    const match = pair(3, { spells: [{ ...berry, fields: { ...berry.fields, classes: ['cleric'] } }], a: { fields: { hp: 1, noMaterial: true } } });
    act(match, 'a', 'cast', { spell: 'goodberry', target: 'a' });
    for (let i = 0; i < turns; i++) {
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
    }
    act(match, 'a', 'eatBerry', { which: Object.keys(match.state.entities).find((id) => match.state.entities[id].kind === 'ongoing')! });
    return fields(match, 'a').hp;
  };
  // The berry's 1, then 2 and the slot's level.
  it('adds to a Goodberry eaten on that turn, and to none eaten later', () => expect([eaten(0), eaten(1)]).toEqual([5, 2]));
});

describe('Divine Intervention', () => {
  const big = real('flame-strike');
  const great = spell('harm', { level: 6 });
  const swift = spell('swift-ward', { time: 'reaction' });
  const wish = spell('wish', { classes: ['wizard'], level: 9, form: 'special', reach: 'self', dice: 0 });
  const rite = (level: number, more: Setup = {}) => pair(level, { far: 4, spells: [], entities: [big, great, swift, wish], rolls: [3, 3, 1], ...more });
  const casts = (match: Match) => [...new Set([...offered(match, 'cast'), ...offered(match, 'castAt')].map((one) => one.spell))].sort();

  it('casts a Cleric spell of level 5 or lower, but no Reaction spell, with no slot or Material component', () => {
    expect(offers(rite(9))).not.toContain('clericIntervention');
    const match = rite(10);
    act(match, 'a', 'clericIntervention');
    expect(casts(match)).toEqual(['flame-strike']);
    act(match, 'a', 'castAt', { spell: 'flame-strike', mark: 'b' });
    expect([fields(match, 'a').slotsSpent, fields(match, 'a').action, uses(match, 'divineIntervention'), signals(match, 'spell.cast').length]).toEqual([{}, 0, 0, 1]);
  });

  it('spends no slot, so Disciple of Life gives nothing more', () => {
    const match = pair(10, { spells: [], entities: [CURE], b: { side: 'a', fields: { hp: 1 } }, rolls: [1, 1] });
    act(match, 'a', 'clericIntervention');
    act(match, 'a', 'cast', { spell: 'cure-wounds', target: 'b' });
    expect(fields(match, 'b').hp - 1).toBe(2 + 3);
  });

  it('returns only after a Long Rest', () => {
    const match = rite(10, { a: { fields: { usesSpent: { divineIntervention: 1 } } } });
    expect(offers(match)).not.toContain('clericIntervention');
    rule(match, 'a', 'longRest');
    rule(match, 'a', 'advanceTime', { seconds: 28800 });
    expect(uses(match, 'divineIntervention')).toBe(1);
  });

  it('asks again when what it was casting is taken back, and costs nothing if nothing is cast', () => {
    const match = rite(20, { entities: [big, great, swift, wish] });
    act(match, 'a', 'clericIntervention');
    act(match, 'a', 'castWish');
    act(match, 'a', 'takeBack');
    expect(offers(match)).toEqual(expect.arrayContaining(['castWish', 'holdCasting']));
    act(match, 'a', 'holdCasting');
    expect([uses(match, 'divineIntervention'), fields(match, 'a').action]).toEqual([1, 1]);
  });

  it('may choose Wish from level 20, and then returns only after 2d4 Long Rests', () => {
    expect(casts((() => { const m = rite(19); act(m, 'a', 'clericIntervention'); return m; })())).not.toContain('wish');
    const rays = spell('rays', { form: 'attack', count: 1, range: 120 });
    const match = rite(20, { entities: [big, great, swift, wish, rays, ...offering([rays]).entities], links: offering([rays]).links, rolls: [1, 2, 15, 3, 3] });
    act(match, 'a', 'clericIntervention');
    act(match, 'a', 'castWish');
    act(match, 'a', 'wishSpell', { spell: 'rays' });
    act(match, 'a', 'wishAt', { target: 'b' });
        expect(fields(match, 'a').interventionRests).toBe(3);
    const sleep = () => {
      rule(match, 'a', 'longRest');
      rule(match, 'a', 'advanceTime', { seconds: 28800 });
      // A rest also lets it change what it has prepared.
      act(match, 'a', 'holdPrepared');
      // The next rest can't start for 16 hours.
      rule(match, 'a', 'advanceTime', { seconds: 57600 });
    };
    sleep();
    expect([uses(match, 'divineIntervention'), fields(match, 'a').interventionRests]).toEqual([0, 2]);
    sleep();
    expect(uses(match, 'divineIntervention')).toBe(0);
    sleep();
    expect(uses(match, 'divineIntervention')).toBe(1);
  });
});

describe('the Cleric’s spellcasting', () => {
  it('has the slots of its level, all back on a Long Rest, when it may change any prepared spell', () => {
    const match = pair(5, { a: { fields: { slotsSpent: { 1: 4, 3: 2 } } } });
    expect([value(match, 'a', "longSwaps['cleric']"), value(match, 'a', 'casterLevel')]).toEqual([99, 5]);
    expect(value(match, 'a', 'slotsLeft')).toEqual([0, 0, 3, 0, 0, 0, 0, 0, 0, 0]);
    rule(match, 'a', 'longRest');
    rule(match, 'a', 'advanceTime', { seconds: 28800 });
    expect(Object.values(fields(match, 'a').slotsSpent).every((spent) => spent === 0)).toBe(true);
  });

  it('casts a spell with a Material component by its Holy Symbol, and not without', () => {
    const ward = spell('ward', { form: 'special', reach: 'self', material: true, dice: 0 });
    const symbol = { id: 'holy-symbol', kind: 'item', fields: { name: 'symbol', focusFor: ['cleric', 'paladin'] } };
    const casts = (holds: boolean) => offered(pair(1, { spells: [ward], entities: [symbol], links: holds ? [{ rel: 'holds', from: 'a', to: 'holy-symbol' }] : [] }), 'cast').length;
    expect([casts(true), casts(false)]).toEqual([1, 0]);
  });

  it('knows 3 cantrips, 4 from level 4 and 5 from level 10, and one more as a Thaumaturge', () => {
    const count = (level: number, order = 'protector') => value(pair(level, { a: { fields: { divineOrder: order } } }), 'a', "cantripMax['cleric']");
    expect([count(1), count(3), count(4), count(10), count(1, 'thaumaturge')]).toEqual([3, 3, 4, 5, 4]);
  });

  it('prepares as many spells as its table says, of the levels it has slots for', () => {
    const of = (level: number, what: string) => value(pair(level), 'a', `${what}['cleric']`);
    expect([1, 5, 9, 20].map((level) => of(level, 'prepareMax'))).toEqual([4, 9, 14, 22]);
    expect([1, 3, 5, 17].map((level) => of(level, 'prepareLevel'))).toEqual([1, 2, 3, 9]);
    expect([1, 3, 5].map((level) => value(pair(level), 'a', 'casterLevel'))).toEqual([1, 3, 5]);
  });
});

describe('creating a Cleric', () => {
  const reg = classRegistry(['cleric']);
  const content = loadContent(reg, ['characters', 'weapons', 'armor', 'gear', 'armory'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
  const scene = (id: string, more: Record<string, unknown>) => ({
    format: 4, scenario: { id }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
    space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 3000 }, ...more,
  });
  const LIFE = ['aid', 'cure-wounds', 'lesser-restoration', 'mass-healing-word', 'revivify', 'aura-of-life', 'death-ward', 'greater-restoration', 'mass-cure-wounds'];
  /** A spell to prepare of each level, and the Domain spells. */
  const stand = [
    ...LIFE.map(real),
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((level) => [0, 1, 2, 3, 4].map((n) => spell(`s${level}-${n}`, { level }))),
    ...[0, 1, 2, 3, 4, 5, 6].map((n) => spell(`c${n}`, { level: 0 })),
    real('guidance'), spell('sacred-flame', { level: 0 }), spell('thaumaturgy', { level: 0 }), spell('bless'), real('guiding-bolt'), real('shield-of-faith'),
  ];
  const PACK = ['holy-symbol-amulet', 'blanket', 'holy-water', 'lamp', 'robe'];
  const catalogue = () => [{ id: 'armory', from: 'armory' }, ...PACK.map((id) => ({ id, from: id })), ...stand, ...offering(stand).entities];
  const links = offering(stand).links;

  /** Builds a Cleric of a level: the class whenever asked, and whatever else at random. */
  const built = (level: number, seed: number, first: Pick[] = []) => {
    const match = new Match(reg, loadScenario(reg, scene('creation', {
      build: true,
      links, entities: [...catalogue(), { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
    }), { content }), seed);
    const pick = random(seed);
    const left = [...first];
    for (let decision = match.advance(); decision; decision = match.advance()) {
      const is = (option: (typeof decision.options)[number], [intent, params = {}]: Pick) =>
        option.intent === intent && Object.entries(params).every(([name, value]) => option.params[name] === value);
      const wanted = left.findIndex((one) => decision!.options.some((option) => is(option, one)));
      const classes = decision.options.map((option, i) => (option.intent === 'takeClass' && option.params.cls === 'cleric' ? i : -1)).filter((i) => i >= 0);
      let index = classes.length > 0 ? classes[0] : pick(decision.options.length);
      if (wanted >= 0) {
        index = decision.options.findIndex((option) => is(option, left[wanted]));
        left.splice(wanted, 1);
      }
      match.submit(index);
    }
    return match;
  };
  const prepared = (match: Match) => (hero(match).preparedBy.cleric ?? []) as string[];

  it('is built at every level from 1 to 20 by random seats, passing every check, and exports and imports', () => {
    for (let level = 1; level <= 20; level++) {
      const match = built(level, level * 31);
      expect([level, hero(match).ownClericLevel]).toEqual([level, level]);
      expect(() => exportEntities(match, ['hero'])).not.toThrow();
    }
    const doc = exportEntities(built(20, 7), ['hero']);
    const match = new Match(reg, loadScenario(reg, scene('playing', {
      links, entities: catalogue(), slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    }), { content, entrants: { hero: doc } }), 1);
    match.advance();
    expect(hero(match).ownClericLevel).toBe(20);
  }, 60_000);

  it('has a d8 Hit Die and Wisdom as its primary ability, and the feats of its levels', () => {
    const match = built(20, 7, [['quickCleric']]);
    const read = (path: string) => readState(reg, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
    expect([read("classHitDie['cleric']"), read("classPrimary['cleric']")]).toEqual([8, (read("ability['wis']") as number) >= 13]);
    expect(match.log.filter((event: any) => event.t === 'signal' && event.name === 'feat.due' && event.args.category === 'any')).toHaveLength(5);
  });

  it('has a preset that makes its level 1 choices', () => {
    const match = built(1, 3, [['quickCleric']]);
    const it = hero(match);
    expect([it.saves, it.weaponTraining, it.armorTraining, it.divineOrder]).toEqual([
      ['wis', 'cha'], ['simple', 'martial'], ['light', 'medium', 'shield', 'heavy'], 'protector',
    ]);
    expect(it.skills).toEqual(expect.arrayContaining(['insight', 'medicine']));
    expect(prepared(match)).toEqual(expect.arrayContaining(['sacred-flame', 'guidance', 'bless', 'cure-wounds', 'guiding-bolt', 'shield-of-faith']));
    expect([it.castingAs.cleric, it.sourceClass.cleric]).toEqual(['wis', 'cleric']);
  });

  it('asks its Divine Order, its skills and its equipment or 110 GP', () => {
    const thaum = hero(built(1, 3, [['chooseDivineOrder', { order: 'thaumaturge' }], ['clericKit', { kit: 'coins' }], ['doneShopping']]));
    expect([thaum.divineOrder, thaum.weaponTraining, thaum.armorTraining]).toEqual(['thaumaturge', ['simple'], ['light', 'medium', 'shield']]);
        const arms = built(1, 3, [['clericKit', { kit: 'arms' }], ['doneShopping']]);
    const coins = built(1, 3, [['clericKit', { kit: 'coins' }], ['doneShopping']]);
    expect(hero(coins).purse.gp - hero(arms).purse.gp).toBe(103);
    const holds = (arms.state.links.holds ?? []).filter(([from]) => from === 'hero').map(([, to]) => arms.state.entities[to].fields.name);
    expect(holds).toEqual(expect.arrayContaining(['Amulet (Holy Symbol)', 'Blanket', 'Holy Water', 'Lamp', 'Robe']));
    expect(thaum.skills.filter((skill: string) => ['history', 'insight', 'medicine', 'persuasion', 'religion'].includes(skill)).length).toBeGreaterThanOrEqual(2);
  });

  it('chooses its Blessed Strikes at level 7', () => {
    expect(hero(built(7, 3, [['quickCleric'], ['chooseBlessedStrikes', { strikes: 'potent' }]])).blessedStrikes).toBe('potent');
    expect(hero(built(6, 3, [['quickCleric']])).blessedStrikes).toBe('none');
  });

  it('always has the Life Domain’s spells prepared at levels 3, 5, 7 and 9, not counted, and prepares the rest', () => {
    const match = built(9, 3, [['quickCleric']]);
    const it = hero(match);
    expect([...(it.alwaysBy.cleric as string[])].sort()).toEqual([...LIFE, 'bless'].sort());
    expect(prepared(match)).not.toContain('bless');
    expect(prepared(match).filter((id) => /^s\d/.test(id) || ['guiding-bolt', 'shield-of-faith'].includes(id))).toHaveLength(14);
    expect(prepared(match).some((id) => LIFE.includes(id))).toBe(false);
  });

  it('may replace a cantrip with each level', () => {
    const before = prepared(built(1, 3, [['quickCleric']]));
    expect(before).toContain('guidance');
    const after = prepared(built(2, 3, [['quickCleric'], ['forgetSpell', { spell: 'guidance' }]]));
    expect(after).not.toContain('guidance');
  });

  it('gives only armor to one that multiclasses into it', () => {
    const two = classRegistry(['veteran', 'cleric']);
    const library = loadContent(two, ['characters', 'weapons', 'armor', 'gear', 'armory'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
    const match = new Match(two, loadScenario(two, scene('creation', {
      build: true,
      links, entities: [...catalogue(), { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 2 } }],
    }), { content: library }), 1);
    let taken = 0;
    // Strength and Wisdom of 13 or more, which each class asks.
    const scores = ['str', 'wis', 'dex', 'con', 'cha', 'int'];
    for (let decision = match.advance(); decision; decision = match.advance()) {
      const at = decision.options.findIndex((option) => option.intent === 'takeClass' && option.params.cls === ['veteran', 'cleric'][taken]);
      if (at >= 0) taken++;
      const score = decision.options.findIndex((option) => option.intent === 'assignScore' && option.params.to === scores[0]);
      if (score >= 0) scores.shift();
      match.submit(at >= 0 ? at : score >= 0 ? score : Math.max(0, decision.options.findIndex((option) => option.intent === 'doneShopping' || option.intent === 'fixedHitPoints')));
    }
    expect(hero(match).classOrder).toEqual(['veteran', 'cleric']);
    expect([hero(match).saves, hero(match).ownClericLevel]).toEqual([[], 1]);
    expect(hero(match).armorTraining).toEqual(expect.arrayContaining(['light', 'medium', 'shield']));
  });
});
