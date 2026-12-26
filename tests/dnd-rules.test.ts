// One rule of the SRD 5.2 at a time, with the dice given, for the units the coverage ledger calls modelled
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { choose, loadScenario, read as readState, rollSaves, until } from './helpers.ts';

const registry = loadRuleset('dnd-5e-2024');

const ITEMS = [
  { id: 'sword', kind: 'weapon', fields: { name: 'Sword', dice: 1, die: 8, damageType: 'slashing' } },
  { id: 'bite', kind: 'attack', fields: { name: 'Bite', dice: 1, die: 8, damageType: 'piercing', exposes: true, knocksProne: true } },
  { id: 'biter', kind: 'statBlock', fields: { name: 'Biter', size: 'medium', cr: '1', hitDice: 4, ac: 10, speed: 30, multiattack: [[['bite'], ['bite']]], ability: { str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } },
  { id: 'bow', kind: 'weapon', fields: { name: 'Bow', dice: 1, die: 6, damageType: 'piercing', ranged: true, range: 20, longRange: 40 } },
  { id: 'fire-bolt', kind: 'spell', fields: { name: 'Fire Bolt', level: 0, form: 'attack', range: 120, dice: 1, die: 10, damageType: 'fire' } },
  { id: 'burning', kind: 'spell', fields: { name: 'Burning Hands', level: 1, form: 'save', range: 15, save: 'dex', half: true, dice: 3, die: 6, dicePerLevel: 1, damageType: 'fire' } },
  { id: 'cure', kind: 'spell', fields: { name: 'Cure Wounds', level: 1, form: 'heal', range: 5, dice: 2, die: 8, addsModifier: true } },
  { id: 'misty-step', kind: 'spell', fields: { name: 'Misty Step', level: 2, form: 'step', time: 'bonus', range: 30 } },
  { id: 'grease', kind: 'spell', fields: { name: 'Grease', level: 1, form: 'ground', range: 60, size: 5, leaves: 'difficult' } },
  { id: 'bless', kind: 'spell', fields: { name: 'Held', level: 1, form: 'save', range: 60, save: 'wis', applies: 'paralyzed', concentration: true, lasts: 60 } },
];

interface Who {
  id: string;
  at: [number, number];
  side?: string;
  fields?: Record<string, unknown>;
  wields?: string[];
  knows?: string[];
  has?: 'prone' | 'paralyzed';
}

const BASE = { size: 'medium', cr: '1', statedAc: 10, hitDice: 4, speed: 30, ability: { str: 16, dex: 10, con: 10, int: 16, wis: 10, cha: 10 } };

/** A match on 12 by 5 squares of open ground, where the first creature listed takes its turn first if the dice say so. */
function table(who: Who[], rolls: number[]): Match {
  const scenario = loadScenario(registry, {
    format: 4, scenario: { id: 'rules' }, ruleset: { id: registry.id, version: registry.version },
    seats: { ...Object.fromEntries(who.map((one) => [one.id, {}])), referee: { referee: true } },
    space: { width: 12, height: 5, levels: 1 },
    entities: [
      ...ITEMS,
      ...who.map((one) => ({ id: one.id, kind: 'creature', fields: { name: one.id, seat: one.id, side: one.side ?? one.id, ...(one.fields?.statBlock ? {} : BASE), pos: [...one.at, 0], ...one.fields } })),
      ...who.filter((one) => one.has).map((one) => ({ id: `${one.id}-${one.has}`, kind: 'effect', fields: { condition: one.has, source: one.id } })),
    ],
    links: who.flatMap((one) => [
      ...(one.fields?.statBlock ? [{ rel: 'strikes', from: 'biter', to: 'bite' }] : []),
      ...(one.wields ?? []).map((to) => ({ rel: 'wields', from: one.id, to })),
      ...(one.knows ?? []).map((to) => ({ rel: 'knows', from: one.id, to })),
      ...(one.has ? [{ rel: 'affects', from: `${one.id}-${one.has}`, to: one.id }] : []),
    ]),
    end: [{ when: '!all.creature.exists(c, !c.defeated && all.creature.exists(d, !d.defeated && d.side != c.side))', outcome: { result: "'win'" } }],
    limits: { maxDecisions: 100 },
  } as never);
  return new Match(registry, scenario, 1, { rolls });
}

const value = (match: Match, id: string, path: string) => readState(registry, match.scenario, match.state, `all.creature.filter(c, c.id == '${id}').first().${path}`);
const fields = (match: Match, id: string) => match.state.entities[id].fields as Record<string, any>;
const offers = (match: Match) => { match.advance(); return match.request().options.map((option) => option.intent); };
const square = (x: number, y: number) => ({ x, y, z: 0 });

/** `a`, with a sword, goes first and attacks `b` beside it. `dice` are what the attack rolls, in order. */
function swing(dice: number[], a: Partial<Who> = {}, b: Partial<Who> = {}): Match {
  const match = table([{ id: 'a', at: [1, 2], wields: ['sword'], ...a }, { id: 'b', at: [2, 2], ...b }], [20, 1, ...dice]);
  choose(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
  rollSaves(match);
  return match;
}
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;

describe('attack rolls', () => {
  it('hits when the total equals the Armor Class, and misses below it', () => {
    // Strength +3 and Proficiency +2.
    expect(lost(swing([5, 4], {}, { fields: { statedAc: 10 } }))).toBe(7);
    expect(lost(swing([4], {}, { fields: { statedAc: 10 } }))).toBe(0);
  });

  it('adds the ability modifier and the Proficiency Bonus of the wielder', () => {
    expect(lost(swing([10, 1], {}, { fields: { statedAc: 15 } }))).toBe(4);
    expect(lost(swing([9], {}, { fields: { statedAc: 15 } }))).toBe(0);
  });

  it('hits on a natural 20 whatever the Armor Class', () => {
    expect(lost(swing([20, 1, 1], {}, { fields: { statedAc: 40 } }))).toBe(5);
  });

  it('misses on a natural 1 whatever the Armor Class', () => {
    expect(lost(swing([1], {}, { fields: { statedAc: 1 } }))).toBe(0);
  });

  it('rolls the damage dice twice on a Critical Hit, and adds the modifier once', () => {
    expect(lost(swing([20, 6, 5]))).toBe(14);
  });

  it('takes the higher die with Advantage', () => {
    expect(lost(swing([2, 15, 4], {}, { has: 'prone' }))).toBe(7);
  });

  it('takes the lower die with Disadvantage', () => {
    expect(lost(swing([15, 2], { has: 'prone' }))).toBe(0);
  });

  it('rolls one die when Advantage and Disadvantage meet', () => {
    // The one die hits, and the next is the damage: a second d20 would have been taken as that.
    expect(lost(swing([15, 4], { has: 'prone' }, { has: 'prone' }))).toBe(7);
  });

  it('has Disadvantage on a Prone target more than 5 feet away', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['bow'] }, { id: 'b', at: [3, 2], has: 'prone' }], [20, 1, 15, 2]);
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(0);
  });

  it('has Disadvantage beyond a normal range, and reaches no further than the long range', () => {
    const match = table([{ id: 'a', at: [0, 2], wields: ['bow'] }, { id: 'b', at: [6, 2] }, { id: 'c', at: [9, 2] }], [20, 1, 1, 15, 2]);
    rollSaves(match);
    expect(match.request().options.filter((option) => option.intent === 'attack').map((option) => option.params.target)).toEqual(['b']);
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(0);
  });

  it('has Disadvantage when ranged with an able enemy within 5 feet', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['bow'] }, { id: 'b', at: [2, 2] }], [20, 1, 15, 2]);
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(0);
  });

  it('has Advantage with Pack Tactics and an able ally beside the target', () => {
    const match = table([
      { id: 'a', at: [1, 2], side: 'pack', wields: ['sword'], fields: { packTactics: true } },
      { id: 'b', at: [2, 2] },
      { id: 'c', at: [3, 2], side: 'pack' },
    ], [20, 1, 2, 2, 15, 4]);
    choose(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(7);
  });
});

describe('what a hit leaves', () => {
  it('knocks a Large or smaller target Prone, with no save', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: { statBlock: ['biter'] } }, { id: 'b', at: [2, 2], fields: { size: 'large', hitDice: 8 } }], [20, 1, 10, 1]);
    choose(match, 'a', 'useAttack', { attack: 'bite', target: 'b' });
    rollSaves(match);
    expect(value(match, 'b', 'prone')).toBe(true);
  });

  it('gives the next attack roll against the target Advantage', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: { statBlock: ['biter'] } }, { id: 'b', at: [2, 2], fields: { size: 'huge', hitDice: 8 } }], [20, 1, 10, 1, 2, 15, 1]);
    choose(match, 'a', 'useAttack', { attack: 'bite', target: 'b' });
    choose(match, 'a', 'useAttack', { attack: 'bite', target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(8);
  });
});

describe('the Paralyzed condition', () => {
  it('gives attackers Advantage, and a Critical Hit from within 5 feet', () => {
    expect(lost(swing([1, 2, 15, 4, 5], {}, { has: 'paralyzed' }))).toBe(12);
  });

  it('fails Strength and Dexterity saves without a roll', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['burning'], fields: { slots: { 1: 1 } } }, { id: 'b', at: [2, 2], has: 'paralyzed' }], [20, 1, 1, 6, 6, 6]);
    choose(match, 'a', 'cast', { spell: 'burning', slot: 1, target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(18);
  });
});

describe('spells', () => {
  const caster = (knows: string[], slots: Record<number, number> = { 1: 2, 2: 2 }): Who => ({ id: 'a', at: [1, 2], knows, fields: { slots } });

  it('attacks with the casting modifier and Proficiency Bonus, and deals the listed damage', () => {
    const match = table([caster(['fire-bolt']), { id: 'b', at: [4, 2], fields: { statedAc: 15 } }], [20, 1, 10, 9]);
    choose(match, 'a', 'cast', { spell: 'fire-bolt', slot: 0, target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(9);
  });

  it('sets the save DC at 8, the casting modifier and Proficiency Bonus', () => {
    const match = table([caster(['fire-bolt']), { id: 'b', at: [4, 2] }], [20, 1]);
    expect(value(match, 'a', 'spellDc')).toBe(13);
  });

  it('takes half on a successful save, rounded down', () => {
    const match = table([caster(['burning']), { id: 'b', at: [2, 2] }], [20, 1, 4, 4, 3, 13]);
    choose(match, 'a', 'cast', { spell: 'burning', slot: 1, target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(5);
  });

  it('adds dice for each slot level above its own', () => {
    const match = table([caster(['burning']), { id: 'b', at: [2, 2] }], [20, 1, 1, 1, 1, 1, 1]);
    choose(match, 'a', 'cast', { spell: 'burning', slot: 2, target: 'b' });
    rollSaves(match);
    expect(lost(match)).toBe(4);
  });

  it('restores Hit Points with the casting modifier added, up to the maximum', () => {
    const match = table([{ ...caster(['cure']), side: 'one' }, { id: 'b', at: [2, 2], side: 'one', fields: { hp: 2 } }, { id: 'c', at: [8, 2] }], [20, 2, 1, 4, 3]);
    choose(match, 'a', 'cast', { spell: 'cure', slot: 1, target: 'b' });
    rollSaves(match);
    expect(fields(match, 'b').hp).toBe(12);
  });

  it('teleports the caster to a square it can see, provoking no Opportunity Attack', () => {
    const match = table([caster(['misty-step']), { id: 'b', at: [2, 2], wields: ['sword'] }], [20, 1]);
    choose(match, 'a', 'castStep', { spell: 'misty-step', slot: 2, to: square(6, 2) });
    expect(match.advance()!.agent).toBe('a');
    expect(fields(match, 'a').pos).toEqual(square(6, 2));
  });

  it('turns the ground in its area into Difficult Terrain', () => {
    const match = table([caster(['grease']), { id: 'b', at: [6, 2] }], [20, 1]);
    choose(match, 'a', 'castGround', { spell: 'grease', slot: 1, at: square(6, 2) });
    rollSaves(match);
    expect(readState(registry, match.scenario, match.state, 'cellAt(cell(6, 2, 0)).terrain')).toBe('difficult');
  });

  it('ends a Concentration spell when its caster starts another', () => {
    const match = table([caster(['bless'], { 1: 2 }), { id: 'b', at: [4, 2] }, { id: 'c', at: [5, 2] }], [20, 2, 1, 1, 1]);
    choose(match, 'a', 'cast', { spell: 'bless', slot: 1, target: 'b' });
    until(match, 'a', 'endTurn');
    choose(match, 'a', 'endTurn');
    until(match, 'a', 'cast');
    expect(value(match, 'b', 'paralyzed')).toBe(true);
    choose(match, 'a', 'cast', { spell: 'bless', slot: 1, target: 'c' });
    rollSaves(match);
    expect(value(match, 'b', 'paralyzed')).toBe(false);
    expect(value(match, 'c', 'paralyzed')).toBe(true);
  });
});

describe('a turn', () => {
  const mover = (a: Partial<Who> = {}): Match => table([{ id: 'a', at: [1, 1], ...a }, { id: 'b', at: [9, 4] }], [20, 1]);

  it('takes turns from the highest Dexterity check for Initiative, in the same order each round', () => {
    // b rolls 10 and adds 3 for its Dexterity: 13 beats a's 12.
    const match = table([{ id: 'a', at: [1, 1] }, { id: 'b', at: [9, 4], fields: { ability: { ...BASE.ability, dex: 16 } } }], [12, 10]);
    const order: string[] = [];
    for (let turn = 0; turn < 4; turn++) {
      order.push(match.advance()!.agent);
      choose(match, order.at(-1)!, 'endTurn');
    }
    expect(order).toEqual(['b', 'a', 'b', 'a']);
  });

  it('spends 5 feet of Speed to enter an adjacent square, diagonals included', () => {
    const match = mover();
    choose(match, 'a', 'move', { to: square(2, 2) });
    rollSaves(match);
    expect(fields(match, 'a')).toMatchObject({ pos: square(2, 2), movement: 25 });
  });

  it('offers no step once too little movement is left', () => {
    const match = mover({ fields: { speed: 5 } });
    choose(match, 'a', 'move', { to: square(2, 1) });
    expect(offers(match)).not.toContain('move');
  });

  it('spends 10 feet to enter Difficult Terrain', () => {
    const match = mover();
    rollSaves(match);
    match.author('referee', [{ ground: { at: [2, 1, 0], layer: 'terrain', value: 'difficult' } }]);
    choose(match, 'a', 'move', { to: square(2, 1) });
    rollSaves(match);
    expect(fields(match, 'a').movement).toBe(20);
  });

  it('cuts no corner of a filled square', () => {
    const match = mover();
    rollSaves(match);
    match.author('referee', [{ ground: { at: [2, 1, 0], layer: 'terrain', value: 'rock' } }]);
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    rollSaves(match);
    const steps = match.request().options.filter((option) => option.intent === 'move').map((option) => JSON.stringify(option.params.to));
    expect(steps).toContain(JSON.stringify(square(1, 2)));
    expect(steps).not.toContain(JSON.stringify(square(2, 2)));
  });

  it('adds the Speed to the movement left when it Dashes', () => {
    const match = mover();
    choose(match, 'a', 'dash');
    rollSaves(match);
    expect(fields(match, 'a')).toMatchObject({ movement: 60, action: 0 });
  });

  it('provokes no Opportunity Attack after it Disengages', () => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [2, 2], wields: ['sword'] }], [20, 1]);
    choose(match, 'a', 'disengage');
    choose(match, 'a', 'move', { to: square(0, 2) });
    expect(match.advance()!.agent).toBe('a');
  });

  it('may Disengage as a Bonus Action with Nimble Escape', () => {
    const match = mover({ fields: { nimbleEscape: true } });
    choose(match, 'a', 'nimbleEscape');
    rollSaves(match);
    expect(fields(match, 'a')).toMatchObject({ disengaged: true, bonus: 0, action: 1 });
  });

  it('stands from Prone for half its Speed', () => {
    const match = mover({ has: 'prone' });
    choose(match, 'a', 'standUp');
    rollSaves(match);
    expect(fields(match, 'a').movement).toBe(15);
    expect(value(match, 'a', 'prone')).toBe(false);
  });

  it('may move, act, and move again', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['sword'] }, { id: 'b', at: [3, 2] }], [20, 1, 2]);
    choose(match, 'a', 'move', { to: square(2, 2) });
    choose(match, 'a', 'attack');
    choose(match, 'a', 'move', { to: square(2, 1) });
    rollSaves(match);
    expect(fields(match, 'a').movement).toBe(20);
  });

  it('gives an Incapacitated creature no action and no reaction', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['sword'], has: 'paralyzed' }, { id: 'b', at: [2, 2], wields: ['sword'] }], [20, 1]);
    expect(match.advance()!.agent).toBe('b');
    choose(match, 'b', 'move', { to: square(3, 2) });
    expect(match.advance()!.agent).toBe('b');
    expect(value(match, 'a', 'able')).toBe(false);
  });
});

describe('a stat block', () => {
  const scenario = loadScenarioFile(registry, 'dnd-5e-2024', 'pack-ambush');
  const match = new Match(registry, scenario, 1);
  const of = (name: string, path: string) =>
    readState(registry, scenario, match.state, `all.creature.filter(c, c.statBlock.exists(s, s.name == '${name}')).first().${path}`);

  it('gives the Armor Class as its number, with no Dexterity modifier added', () => {
    // The Guard has 16, and Dexterity 12.
    expect(of('Guard', 'armorClass')).toBe(16);
  });

  it('gives the spellcasting ability its attack bonus and save DC come from', () => {
    // The Priest Acolyte casts with Wisdom 14, at Challenge Rating 1/4.
    expect(of('Priest Acolyte', 'spellAttack')).toBe(4);
    expect(of('Priest Acolyte', 'spellDc')).toBe(12);
  });

  it('takes the Proficiency Bonus from the Challenge Rating', () => {
    for (const [cr, bonus] of [['1/4', 2], ['4', 2], ['5', 3], ['30', 9]] as const) {
      const one = table([{ id: 'a', at: [1, 1], fields: { cr } }, { id: 'b', at: [9, 4] }], [20, 1]);
      expect(value(one, 'a', 'pb')).toBe(bonus);
    }
  });
});
