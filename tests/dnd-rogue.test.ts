// The rules of `modules/rogue.yaml` (docs/rulesets/dnd-5e-2024/rogue.md), with known rolls.

import { describe, expect, it } from 'vitest';
import { loadContent, loadScenario, Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { build, classRegistry, contentFor, creation, exported, hero, levelUp, load, playing, random, type Pick } from './dnd-build.ts';
import { d20s, fields, offering, offers, rule, signals, table, type Table, value, type Who } from './dnd-table.ts';
import { choose, read, rollSaves } from './helpers.ts';

const weapon = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 6, damageType: 'slashing', ...more } });
const WEAPONS = [weapon('rapier', { properties: ['finesse'], damageType: 'piercing' }), weapon('maul')];
const kit = (id: string, tool: string) => ({ id, kind: 'item', fields: { name: id, tool } });

const cell = (x: number, y = 2, z = 0) => ({ x, y, z });
const rogue = (level: number, more: Record<string, unknown> = {}) =>
  ({ ownRogueLevel: level, rogueSubclass: level >= 3 ? 'thief' : 'none', skills: ['stealth', 'sleightOfHand'], ...more });

const act = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => {
  rollSaves(match);
  choose(match, seat, intent, params);
  rollSaves(match);
};
const may = (match: Match, intent: string) => offers(match).includes(intent);
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const conditions = (match: Match, id = 'b') => value(match, id, 'conditions') as string[];
const dice = (match: Match, d: number) => match.log.filter((e) => e.t === 'roll' && (e as { d: number }).d === d).map((e) => (e as unknown as { n: number }).n);
const effects = (match: Match) => match.request().options.filter((o) => o.intent === 'cunningStrike').map((o) => o.params.effect);
/** `a` beside `b`, who can take a beating. */
const pair = (a: Partial<Who>, b: Partial<Who>, rolls: number[], more: Table = {}, others: Who[] = []) =>
  table([{ id: 'a', wields: ['rapier'], ...a }, { id: 'b', ...b, fields: { hitDice: 40, ...b.fields } }, ...others],
    { rolls, ...more, entities: [...WEAPONS, ...(more.entities ?? [])], links: more.links });
const swing = (match: Match, weapon = 'rapier', seat = 'a', target = 'b') => act(match, 'attack', { weapon, target }, seat);
/** Every attack on the Restrained has Advantage. */
const HELD = { has: 'restrained' };

describe('Sneak Attack', () => {
  it('adds a die for each two levels to a hit with Advantage and a Finesse weapon', () => {
    const one = pair({ fields: rogue(1) }, HELD, [15, 15, 2, 4]);
    swing(one);
    expect(lost(one)).toBe(2 + 3 + 4);
    const nine = pair({ fields: rogue(4) }, HELD, [15, 15, 2, 4, 4]);
    swing(nine);
    expect([dice(nine, 6), lost(nine)]).toEqual([[1, 2], 2 + 3 + 8]);
  });

  it('doubles its dice on a Critical Hit', () => {
    const match = pair({ fields: rogue(1) }, HELD, [20, 15, 2, 3, 4, 5]);
    swing(match);
    expect(dice(match, 6)).toEqual([2, 2]);
  });

  it('needs a Finesse or Ranged weapon, and Advantage or an ally by with no Disadvantage', () => {
    const heavy = pair({ wields: ['maul'], fields: rogue(1) }, HELD, [15, 15, 2]);
    swing(heavy, 'maul');
    const alone = pair({ fields: rogue(1) }, {}, [15, 2]);
    swing(alone);
    expect([dice(heavy, 6), dice(alone, 6)]).toEqual([[1], [1]]);
    const friend = { id: 'c', side: 'a', at: [3, 2] as [number, number] };
    const flanked = pair({ fields: rogue(1) }, { at: [2, 2] }, [15, 2, 4], {}, [friend]);
    swing(flanked);
    expect(dice(flanked, 6)).toEqual([1, 1]);
    const poisoned = pair({ fields: rogue(1), has: 'poisoned' }, { at: [2, 2] }, [15, 15, 2], {}, [friend]);
    swing(poisoned);
    expect(dice(poisoned, 6)).toEqual([1]);
  });

  it('is dealt once a turn, and again on another creature’s', () => {
    const match = pair({ fields: rogue(1, { attacksPerAction: 2 }) }, HELD, [15, 15, 2, 4, 15, 15, 2]);
    swing(match);
    swing(match);
    expect(dice(match, 6)).toEqual([1, 1, 1]);
  });
});

describe('Cunning Strike through cover', () => {
  it('gives the target its bonus to a Dexterity save', () => {
    const tripped = (cover: number) => {
      const walled = { legend: { '.': {}, h: { cover } }, rows: [['........', '........', '..h.....']], levels: 1 };
      const match = table([{ id: 'a', at: [1, 2], wields: ['bow'], fields: rogue(5) }, { id: 'b', at: [4, 2], has: 'restrained', fields: { hitDice: 40 } }],
        { rolls: [19, 19, 2, 2, 2, 8, 8], space: walled });
      swing(match, 'bow');
      act(match, 'cunningStrike', { effect: 'trip' });
      return signals(match, 'save.rolled').at(-1)!.saved;
    };
    expect([tripped(0), tripped(2)]).toEqual([false, true]);
  });
});

describe('a Rogue’s weapons', () => {
  it('is proficient with Finesse and Light Martial weapons only if it began as a Rogue', () => {
    const attack = (classOrder: string[]) => {
      const martial = weapon('rapier', { category: 'martial', properties: ['finesse'], damageType: 'piercing' });
      const match = table([{ id: 'a', wields: ['rapier'], fields: rogue(1, { classOrder, weaponTraining: ['simple'] }) }, { id: 'b', fields: { statedAc: 15 } }], { rolls: [10, 1], entities: [martial] });
      swing(match);
      return signals(match, 'attack.rolled')[0].hit;
    };
    // 10 + Dexterity 3, and 2 with proficiency, against Armor Class 15.
    expect([attack(['rogue']), attack(['wizard', 'rogue'])]).toEqual([true, false]);
  });
});

describe('Cunning Strike', () => {
  const poisoner = { entities: [kit('kit', 'poisoners')], links: [{ rel: 'holds', from: 'a', to: 'kit' }] };

  it('takes a die from Sneak Attack for Poison, which a Constitution save resists', () => {
    // d20s, the weapon's die, the save, and the two dice of Sneak Attack that are left.
    const match = pair({ fields: rogue(5) }, HELD, [15, 15, 2, 3, 3, 2], poisoner);
    swing(match);
    expect(effects(match)).toEqual(['none', 'poison', 'trip', 'withdraw']);
    act(match, 'cunningStrike', { effect: 'poison' });
    expect([dice(match, 6).at(-1), conditions(match)]).toEqual([2, ['restrained', 'poisoned']]);
  });

  it('ends its Poison when the save at the end of a turn succeeds', () => {
    const match = pair({ fields: rogue(5) }, {}, [15, 2, 3, 3, 2, 18], poisoner,
      [{ id: 'c', side: 'a', at: [3, 2] }]);
    // The ally at (3, 2) is beside the target at (2, 2).
    swing(match);
    act(match, 'cunningStrike', { effect: 'poison' });
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    expect(conditions(match)).toEqual([]);
  });

  it('offers Poison only to one with a Poisoner’s Kit, and Trip only on a Large or smaller target', () => {
    const match = pair({ fields: rogue(5) }, { ...HELD, fields: { size: 'huge' } }, [15, 15, 2]);
    swing(match);
    expect(effects(match)).toEqual(['none', 'withdraw']);
  });

  it('knocks Prone on a failed Dexterity save', () => {
    const match = pair({ fields: rogue(5) }, HELD, [15, 15, 2, 3, 3, 2]);
    swing(match);
    act(match, 'cunningStrike', { effect: 'trip' });
    expect(conditions(match)).toContain('prone');
  });

  it('moves half its Speed with Withdraw, giving no Opportunity Attack', () => {
    const match = pair({ fields: rogue(5) }, HELD, [15, 15, 2, 3, 3]);
    swing(match);
    act(match, 'cunningStrike', { effect: 'withdraw' });
    expect(match.advance()!.seat).toBe('a');
    act(match, 'move', { mode: 'walk', to: cell(0) });
    expect([fields(match, 'a').pos, offers(match).includes('opportunityAttack'), fields(match, 'b').reaction]).toEqual([cell(0), false, 1]);
  });

  it('takes two effects at level 11', () => {
    const match = pair({ fields: rogue(11) }, HELD, [15, 15, 2, 3, 3, 3, 3, 2, 2], poisoner);
    swing(match);
    act(match, 'cunningStrike', { effect: 'poison' });
    expect(effects(match)).toEqual(['none', 'trip', 'withdraw']);
    act(match, 'cunningStrike', { effect: 'trip' });
    expect([conditions(match).sort(), dice(match, 6).at(-1)]).toEqual([['poisoned', 'prone', 'restrained'], 4]);
  });

  describe('Devious Strikes', () => {
    const strike = (effect: string, rolls: number[], more: Partial<Who> = {}) => {
      const match = pair({ fields: rogue(14) }, { ...HELD, ...more }, rolls);
      swing(match);
      act(match, 'cunningStrike', { effect });
      act(match, 'cunningStrike', { effect: 'none' });
      return match;
    };

    it('leaves a Dazed target only one of a move, an action and a Bonus Action', () => {
      const match = strike('daze', [15, 15, 2, 2, 1, 1, 1, 1, 1]);
      expect(dice(match, 6).at(-1)).toBe(5);
      act(match, 'endTurn');
      act(match, 'dodge', {}, 'b');
      expect(offers(match)).not.toContain('move');
    });

    it('Blinds with Obscure until the end of the target’s next turn', () => {
      const match = strike('obscure', [15, 15, 2, 2, 1, 1, 1, 1]);
      expect(conditions(match)).toContain('blinded');
      act(match, 'endTurn');
      expect(conditions(match)).toContain('blinded');
      act(match, 'endTurn', {}, 'b');
      expect(conditions(match)).not.toContain('blinded');
    });

    it('Knocks Out until the target takes damage', () => {
      // Seven dice less six for Knock Out leave one.
      const match = strike('knockOut', [15, 15, 2, 2, 1, 15, 15, 1], { fields: { immune: ['poison'] } });
      expect([conditions(match).includes('unconscious'), dice(match, 6).at(-1)]).toEqual([true, 1]);
      // None of it gets through, so it is no damage.
      rule(match, 'b', 'hurt', { amount: 5, damageType: 'poison' });
      expect(conditions(match)).toContain('unconscious');
      rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
      expect(conditions(match)).not.toContain('unconscious');
    });
  });

  it('keeps one hidden who attacks and ends the turn behind cover, with a Thief’s Stealth Attack', () => {
    const walled = { legend: { '.': {}, w: { cover: 3 } }, rows: [['....w...', '....w...', '....w...']], levels: 1 };
    for (const [spot, hidden] of [[5, true], [0, false]] as const) {
      const match = pair({ wields: ['sling'], at: [5, 1], fields: rogue(9) }, { at: [1, 1] }, [18, 15, 2, 3, 3, 3, 3, 3], {
        space: walled, entities: [weapon('sling', { ranged: true, range: 80, longRange: 320 })],
      });
      act(match, 'hide');
      act(match, 'payWith', { way: 'bonus' });
      swing(match, 'sling');
      act(match, 'cunningStrike', { effect: 'stealth' });
      expect([spot, value(match, 'a', 'hidden')]).toEqual([spot, true]);
      if (spot === 0) for (const x of [4, 3]) act(match, 'move', { mode: 'walk', to: cell(x, 1) });
      act(match, 'endTurn');
      expect([spot, value(match, 'a', 'hidden')]).toEqual([spot, hidden]);
    }
  });
});

describe('Uncanny Dodge', () => {
  it('halves an attack’s damage for a Reaction, when the attacker is seen', () => {
    const match = pair({ wields: ['maul'] }, { fields: rogue(5) }, [15, 5]);
    swing(match, 'maul');
    act(match, 'uncannyDodge', {}, 'b');
    expect([lost(match), fields(match, 'b').reaction]).toEqual([4, 0]);
    const unseen = pair({ wields: ['maul'] }, { fields: rogue(5), has: 'blinded' }, [15, 15, 5]);
    swing(unseen, 'maul');
    expect(offers(unseen)).not.toContain('uncannyDodge');
  });
});

describe('Cunning Action', () => {
  it('takes Dash, Disengage and Hide as a Bonus Action', () => {
    for (const [level, offered] of [[1, []], [2, ['dash', 'disengage']]] as const) {
      const match = pair({ fields: rogue(level) }, {}, []);
      act(match, 'dodge');
      expect(['dash', 'disengage'].filter((intent) => may(match, intent))).toEqual(offered);
    }
  });
});

describe('Steady Aim', () => {
  it('gives Advantage on the next attack roll, and leaves no Speed for the turn', () => {
    const match = pair({ fields: rogue(3) }, {}, [2, 15, 2, 4, 4]);
    act(match, 'steadyAim');
    expect([may(match, 'move'), fields(match, 'a').bonus]).toEqual([false, 0]);
    swing(match);
    expect([signals(match, 'attack.rolled')[0].edge, d20s(match) - 2]).toEqual([1, 2]);
  });

  it('is not had by one that has moved on its turn', () => {
    const match = pair({ fields: rogue(3) }, {}, []);
    act(match, 'move', { mode: 'walk', to: cell(1, 1) });
    expect(may(match, 'steadyAim')).toBe(false);
  });
});

describe('Evasion', () => {
  const BURST = { id: 'burst', kind: 'spell', fields: { name: 'burst', level: 3, form: 'area', shape: 'sphere', size: 20, range: 150, save: 'dex', dice: 8, die: 6, damageType: 'fire', half: true } };
  const blast = (rogueFields: Record<string, unknown>, die: number) => {
    const match = table([{ id: 'a', knows: ['burst'], fields: { castsAs: 5 } }, { id: 'b', at: [7, 2], fields: { hitDice: 40, ...rogueFields } }],
      { rolls: [4, 4, 4, 4, 4, 4, 4, 4, die], entities: [BURST] });
    act(match, 'castAt', { spell: 'burst', mark: 'b' });
    return lost(match);
  };

  it('takes no damage on a successful Dexterity save for half, and half on a failed one', () => {
    expect([blast(rogue(7), 19), blast(rogue(7), 2), blast(rogue(6), 2)]).toEqual([0, 16, 32]);
  });
});

describe('Reliable Talent', () => {
  const check = (level: number, skill: string, die: number) => {
    const match = table([{ id: 'a', fields: rogue(level) }, { id: 'b' }], { rolls: [die] });
    rule(match, 'a', 'callFor', { dc: 10, other: '', near: true });
    choose(match, 'a', 'skillCheck', { skill, ability: 'dex' });
    match.advance();
    return signals(match, 'check.rolled').at(-1)!.total as number;
  };

  it('treats a d20 of 9 or lower as 10 on a check with a proficiency', () => {
    expect([check(7, 'stealth', 2), check(6, 'stealth', 2), check(7, 'acrobatics', 2)]).toEqual([14, 6, 4]);
  });

  it('counts a tool it is proficient with, with no proficiency in the skill', () => {
    const pick = (level: number, toolTraining: string[]) => {
      const match = table([
        { id: 'a', at: [1, 2], fields: rogue(level, { rogueSubclass: 'none', skills: ['stealth'], toolTraining }) }, { id: 'b', at: [2, 2], has: 'grappled', by: 'a' },
      ], { rolls: [15, 2], entities: ['manacles', 'thieves-tools'].map((id) => ({ id, from: id })), links: ['manacles', 'thieves-tools'].map((to) => ({ rel: 'holds', from: 'a', to })) });
      act(match, 'bind', { item: 'manacles', target: 'b', legs: false });
      act(match, 'endTurn');
      act(match, 'endTurn', {}, 'b');
      act(match, 'pickBond', { who: 'b' });
      return signals(match, 'check.rolled').at(-1)!.total as number;
    };
    // Dexterity +2 and Proficiency +2.
    expect([pick(7, ['thieves']), pick(6, ['thieves']), pick(7, [])]).toEqual([14, 6, 4]);
  });
});

describe('Elusive', () => {
  it('denies Advantage to attackers, until the Rogue is Incapacitated', () => {
    const match = pair({ wields: ['maul'] }, { fields: rogue(18), has: 'restrained' }, [15, 2]);
    swing(match, 'maul');
    expect(signals(match, 'attack.rolled')[0].edge).toBe(0);
    const stunned = pair({ wields: ['maul'] }, { fields: rogue(18), has: 'stunned' }, [15, 15, 2]);
    swing(stunned, 'maul');
    expect(signals(stunned, 'attack.rolled')[0].edge).toBe(1);
  });
});

describe('Stroke of Luck', () => {
  it('turns a failed test into a 20, once until a rest', () => {
    const match = pair({ fields: rogue(20, { attacksPerAction: 2 }) }, { fields: { statedAc: 25 } }, [2, 4, 4, 4]);
    swing(match);
    act(match, 'strokeOfLuck');
    expect(signals(match, 'attack.rolled')[0].critical).toBe(true);
    expect(fields(match, 'a').usesSpent.strokeOfLuck).toBe(1);
  });
});

describe('what else the class gives', () => {
  it('deals Sneak Attack damage of the weapon’s type', () => {
    const match = pair({ fields: rogue(1) }, { ...HELD, fields: { resists: ['piercing'] } }, [15, 15, 2, 4]);
    swing(match);
    // (2 + 3 + 4) piercing, halved once.
    expect(lost(match)).toBe(4);
  });

  it('saves against Cunning Strike at 8 plus Dexterity and Proficiency', () => {
    const match = pair({ fields: rogue(5) }, HELD, [15, 15, 2, 3, 3, 2]);
    swing(match);
    act(match, 'cunningStrike', { effect: 'trip' });
    expect(signals(match, 'save.rolled')[0].dc).toBe(8 + 2 + (value(match, 'a', 'pb') as number));
  });

  it('keeps a Knocked Out target saving at the end of its turns', () => {
    const match = pair({ fields: rogue(14) }, HELD, [15, 15, 2, 2, 1, 19]);
    swing(match);
    act(match, 'cunningStrike', { effect: 'knockOut' });
    act(match, 'cunningStrike', { effect: 'none' });
    // The Unconscious take no action: its turn ends by itself, with the save.
    act(match, 'endTurn');
    expect(conditions(match)).not.toContain('unconscious');
  });

  it('has no Evasion while Incapacitated', () => {
    const match = table([{ id: 'a', knows: ['burst'], fields: { castsAs: 5 } }, { id: 'b', at: [7, 2], fields: { hitDice: 40, ...rogue(7) }, has: 'stunned' }],
      { rolls: Array(8).fill(4), entities: [{ id: 'burst', kind: 'spell', fields: { name: 'burst', level: 3, form: 'area', shape: 'sphere', size: 20, range: 150, save: 'dex', dice: 8, die: 6, damageType: 'fire', half: true } }] });
    act(match, 'castAt', { spell: 'burst', mark: 'b' });
    expect(lost(match)).toBe(32);
  });

  it('has Light and Finesse Martial weapons, any language for Thieves’ Cant’s second, and Mastery of two kinds, any changed on a rest', () => {
    const match = pair({ fields: rogue(1) }, {}, []);
    expect([value(match, 'a', 'martialWith["finesse"]'), value(match, 'a', 'martialWith["heavy"]'), value(match, 'a', 'masterySwaps["rogue"]')]).toEqual([true, false, 99]);
  });

  it('is offered no Mastery of a kind of which the match holds a weapon it may not master', () => {
    // A Sun Blade is a Longsword with Finesse: the kind stays closed to a Rogue while a plain one is Martial alone.
    const martial = (id: string, more: Record<string, unknown> = {}) => weapon(id, { category: 'martial', mastery: 'sap', ...more });
    const weapons = [martial('longblade'), martial('sunblade', { base: 'longblade', properties: ['finesse'] }), martial('estoc', { properties: ['finesse'] })];
    const match = pair({ fields: rogue(1, { weaponTraining: ['simple'] }) }, {}, [], {
      entities: [...weapons, ...offering(weapons).entities], links: offering(weapons).links,
    });
    const offered = read(match.registry, match.scenario, match.state, "masterKinds(all.creature.filter(c, c.id == 'a').first(), 'rogue')");
    expect(offered).toEqual(['estoc']);
  });

  it('has Stroke of Luck again after a Short Rest', () => {
    const match = pair({ fields: rogue(20, { attacksPerAction: 3, classOrder: ['rogue'] }) }, { fields: { statedAc: 25 } }, [2, 4, 4, 4, 2, 2]);
    swing(match);
    act(match, 'strokeOfLuck');
    swing(match);
    expect(offers(match)).not.toContain('strokeOfLuck');
    rule(match, 'a', 'shortRest');
    expect(fields(match, 'a').usesSpent.strokeOfLuck).toBe(0);
  });
});

describe('a Thief', () => {
  it('takes Utilize and the Magic action of an item as a Bonus Action, with Fast Hands', () => {
    for (const [level, offered] of [[3, true], [2, false]] as const) {
      const match = pair({ fields: rogue(level) }, {}, [], {
        entities: [{ id: 'buckler', kind: 'armor', fields: { name: 'Shield', category: 'shield', ac: 2 } }], links: [{ rel: 'dons', from: 'a', to: 'buckler' }],
      });
      act(match, 'dodge');
      expect(may(match, 'doffShield')).toBe(offered);
    }
  });

  it('picks a lock as a Bonus Action, with Fast Hands', () => {
    const manacles = { id: 'manacles', kind: 'effect', fields: { condition: 'restrained', source: 'b', bond: true, lockDc: 15 } };
    const match = pair({ wields: [], fields: rogue(3) }, {}, [15], {
      entities: [kit('picks', 'thieves'), manacles], links: [{ rel: 'holds', from: 'a', to: 'picks' }, { rel: 'affects', from: 'manacles', to: 'b' }],
    });
    act(match, 'dodge');
    act(match, 'pickBond', { who: 'b' });
    expect([fields(match, 'a').bonus, conditions(match)]).toEqual([0, []]);
  });

  it('casts from any Spell Scroll with Intelligence, a higher level one after an Arcana check', () => {
    const spell = (level: number) => ({ id: 's', kind: 'spell', fields: { name: 's', level, form: 'save', range: 60, save: 'dex', dice: 1, die: 6, damageType: 'fire', classes: ['wizard'] } });
    const run = (level: number, of: number, rolls: number[]) => {
      const match = pair({ wields: [], fields: rogue(level, { ability: { str: 10, dex: 14, con: 10, int: 16, wis: 10, cha: 10 } }) }, { at: [4, 2] }, rolls, {
        entities: [spell(of), { id: 'page', kind: 'item', fields: { name: 'page', category: 'scroll', consumable: true, scrollSpell: 's' } }],
        links: [{ rel: 'holds', from: 'a', to: 'page' }],
      });
      if (!match.advance()!.options.some((o) => o.intent === 'cast')) return 'unread';
      act(match, 'cast', { spell: 's' });
      // Fast Hands: a Bonus Action would do too.
      if (may(match, 'payWith')) act(match, 'payWith', { way: 'action' });
      return ['page' in match.state.entities, lost(match) > 0];
    };
    expect(run(12, 1, [1, 1])).toBe('unread');
    expect(run(13, 1, [1, 1])).toEqual([false, true]);
    expect(run(13, 3, [15, 1, 1])).toEqual([false, true]);
    expect(run(13, 3, [2])).toEqual([false, false]);
  });

  it('climbs with its Speed and jumps by Dexterity, with Second-Story Work', () => {
    const match = pair({ fields: rogue(3, { ability: { str: 8, dex: 18, con: 10, int: 10, wis: 10, cha: 10 } }) }, {}, []);
    expect([value(match, 'a', 'curClimb'), value(match, 'a', 'longJump'), value(match, 'a', 'highJump')]).toEqual([30, 18, 7]);
  });

  it('attunes to four items, with Use Magic Device', () => {
    const match = pair({ fields: rogue(13) }, {}, []);
    expect(value(match, 'a', 'attuneMax')).toBe(4);
  });

  it('keeps an item’s charges on a 6, and reads any Spell Scroll', () => {
    const wand = { id: 'wand', kind: 'item', fields: { name: 'wand', category: 'wand', spells: ['blast'], chargesMax: 7, charges: 7 } };
    for (const [die, left] of [[6, 7], [5, 6]] as const) {
      const match = pair({ wields: [], fields: rogue(13) }, { at: [6, 2] }, Array(12).fill(die), {
        entities: [wand], links: [{ rel: 'holds', from: 'a', to: 'wand' }],
      });
      expect(value(match, 'a', 'readsScrolls')).toBe(true);
      act(match, 'castAt', { spell: 'blast', via: 'wand', mark: 'b' });
      // Fast Hands: the Magic action may be a Bonus Action too.
      act(match, 'payWith', { way: 'action' });
      expect((match.state.entities.wand.fields as any).charges).toBe(left);
    }
  });

  it('takes two turns in the first round at level 17, the second at its Initiative minus 10', () => {
    const match = table([{ id: 'a', fields: rogue(17) }, { id: 'b' }, { id: 'c' }], { initiative: [20, 14, 3] });
    const turns: string[] = [];
    for (let i = 0; i < 8; i++) {
      rollSaves(match);
      const now = match.advance()!.seat;
      turns.push(now);
      act(match, 'dodge', {}, now);
      act(match, 'endTurn', {}, now);
    }
    expect(turns.join('')).toBe('abacabca');
  });
});

describe('what a Rogue starts with', () => {
  const reg = classRegistry(['rogue']);
  const library = loadContent(reg, ['characters', 'weapons', 'armor', 'armory', 'gear', 'rogue'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)));
  const scene = loadScenario(reg, {
    format: 4, scenario: { id: 'kit' }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
    space: { width: 4, height: 4, levels: 2 }, build: true, end: [], limits: { maxDecisions: 2000 },
    entities: [{ id: 'armory', from: 'armory' }, { id: 'kit', from: 'rogue-kit' },
      { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0] } }],
  } as never, { content: library });

  it('has as many languages built by the preset as built by hand', () => {
    const count = (pick: Pick) => (hero(build(new Match(reg, scene, 1), [pick])).languages as string[]).length;
    expect(count(['quickRogue'])).toBe(count(['takeClass', { cls: 'rogue' }]));
  });

  it('is Leather Armor, two Daggers, a Shortsword, a Shortbow with 20 Arrows, Thieves’ Tools, a pack and 8 GP', () => {
    const match = build(new Match(reg, scene, 1), [['quickRogue']]);
    const h = hero(match);
    const held = (match.state.links.holds ?? []).filter(([from]) => from === 'hero').map(([, to]) => to.split('/').pop()).sort();
    expect([h.ammo.arrow, h.purse.gp >= 8, held]).toEqual([20, true, ['burglars-pack', 'quiver', 'thieves-tools']]);
    // Weapon Mastery of two kinds.
    expect(h.masteredBy.rogue).toHaveLength(2);
  });
});

describe('a character built as a Rogue', () => {
  const reg = classRegistry(['rogue']);
  const rogueUp = (level: number): Pick[] => Array(level).fill(['takeClass', { cls: 'rogue' }]);
  const made = (level: number, seed = 1) => build(new Match(reg, load(creation({ startLevel: level }, reg), undefined, reg), seed), rogueUp(level), random(seed));

  it('has the core traits at level 1', () => {
    const match = made(1);
    const h = hero(match);
    expect(h.saves).toEqual(expect.arrayContaining(['dex', 'int']));
    expect([h.weaponTraining, h.armorTraining, h.toolTraining.includes('thieves'), h.languages.includes('thievesCant')])
      .toEqual([['simple'], ['light'], true, true]);
    expect([h.expertise.length, h.ownRogueLevel]).toEqual([2, 1]);
  });

  it('takes a d8 Hit Die, four skills of the class, and a feat at each feat level', () => {
    const one = made(1);
    expect(hero(one).hpBase).toBe(8);
    const list = ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'persuasion', 'sleightOfHand', 'stealth'];
    expect((hero(one).skills as string[]).filter((skill) => list.includes(skill)).length).toBeGreaterThanOrEqual(4);
    const twenty = made(20);
    expect(signals(twenty, 'feat.due').filter((due) => due.category === 'any')).toHaveLength(6);
    expect([...hero(twenty).saves].sort()).toEqual(['cha', 'dex', 'int', 'wis']);
  });

  it('gives a later class only some of its traits', () => {
    const two = classRegistry(['adept', 'rogue']);
    const match = build(new Match(two, load(creation({ startLevel: 2 }, two), undefined, two), 1),
      [['takeClass', { cls: 'adept' }], ['takeClass', { cls: 'rogue' }]]);
    const h = hero(match);
    expect([h.ownRogueLevel, h.adeptLevel, h.saves.includes('int'), h.toolTraining.includes('thieves')]).toEqual([1, 1, false, true]);
  });

  it('passes every check from level 1 to 20 with random choices, and exports and imports', () => {
    for (const seed of [1, 2, 3]) {
      const match = made(20, seed);
      expect([hero(match).ownRogueLevel, hero(match).rogueSubclass, hero(match).saves.length]).toEqual([20, 'thief', 4]);
      expect(hero(match).expertise.length).toBeGreaterThanOrEqual(4);
      const again = new Match(reg, load(playing(reg), { hero: exported(match) }, reg), 1);
      again.advance();
      expect(fields(again, 'hero').ownRogueLevel).toBe(20);
    }
  });

  it('is built quickly by its preset, a Thief with Expertise in Stealth and Sleight of Hand', () => {
    const match = build(new Match(reg, load(creation({ startLevel: 6 }, reg), undefined, reg), 1), Array(6).fill(['quickRogue']));
    const h = hero(match);
    expect([h.ownRogueLevel, h.rogueSubclass, h.expertise.includes('stealth'), h.expertise.includes('sleightOfHand')]).toEqual([6, 'thief', true, true]);
  });
});
