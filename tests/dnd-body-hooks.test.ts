// What may change a creature's body and how it moves: movement that provokes nothing, the forms a monster's Shape-Shift
// gives, and Temporary Hit Points barred (docs/rulesets/dnd-5e-2024.md "Writing a class").
// tests/fixtures/dnd-body-hooks.yaml uses each as the trait its test is named for would.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, fixture, read, rollSaves } from './helpers.ts';
import { fields, inflict, offers, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const reg = withModule(fixture('dnd-body-hooks'));
const act = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => {
  rollSaves(match);
  choose(match, seat, intent, params);
  rollSaves(match);
};
const step = (match: Match, x: number, y = 2, z = 0, mode = 'walk') => act(match, 'move', { mode, to: { x, y, z } });
const guise = (id: string, more: Record<string, unknown>) => ({ id, kind: 'guise', fields: { name: id, ...more } });
const GUISES = [
  guise('rat', { speed: 20, fly: 0 }),
  guise('raven', { speed: 20, fly: 60 }),
  guise('spider', { speed: 20, climb: 20, fly: 0 }),
  guise('mist', { size: ['medium'], speed: 5, fly: 20, hover: true }),
  guise('folk', { size: ['small'] }),
  guise('bear', { size: ['large'] }),
  guise('grounded', { fly: 0 }),
];
/** `a` takes its turn first, and `b` is its enemy with 100 or so Hit Points. */
const pair = (a: Partial<Who>, b: Partial<Who> = {}, more: Table = {}) =>
  table([{ id: 'a', ...a }, { id: 'b', at: [8, 2], ...b }], { reg, blocks: GUISES, rolls: Array(12).fill(2), ...more });
const speeds = (match: Match) => value(match, 'a', 'speeds') as number[];

describe('a kind of movement that provokes nothing', () => {
  const beside = { at: [2, 2], wields: ['club'] } as Partial<Who>;
  const flyer = (...gifts: string[]) => pair({ at: [1, 2], fields: { flySpeed: 60, gifts } }, beside);

  it('has Flyby fly out of reach unharmed, and walk out of it at a risk', () => {
    const flown = flyer('flyby');
    step(flown, 0, 2, 1, 'fly');
    expect([flown.advance()!.seat, offers(flown).includes('move')]).toEqual(['a', true]);
    const walked = flyer('flyby');
    step(walked, 0);
    expect(walked.advance()!.seat).toBe('b');
  });

  it('leaves a flyer with no Flyby to provoke', () => {
    const match = flyer();
    step(match, 0, 2, 1, 'fly');
    expect(match.advance()!.seat).toBe('b');
  });
});

describe('a form that Shape-Shift gives', () => {
  const imp = { fields: { speed: 20, flySpeed: 40, size: 'tiny' } };

  it('has its own speeds in place of the creature’s, and lacks one the creature has', () => {
    const match = pair(imp);
    act(match, 'shapeShift', { into: 'rat' });
    expect([value(match, 'a', 'curSize'), speeds(match)]).toEqual(['tiny', [20, 20, 20, 20, 0, 0]]);
    expect(match.request().options.some((o) => o.intent === 'move' && o.params.mode === 'fly')).toBe(false);
    for (const [form, want] of [['raven', [20, 20, 20, 20, 60, 0]], ['spider', [20, 20, 20, 20, 0, 0]], ['folk', [20, 20, 20, 20, 40, 0]], ['grounded', [20, 20, 20, 20, 0, 0]]] as const) {
      const other = pair(imp);
      act(other, 'shapeShift', { into: form });
      expect([form, speeds(other)]).toEqual([form, want]);
    }
  });

  it('climbs with a Climb Speed only where the form has one', () => {
    for (const [form, climb] of [['rat', 0], ['spider', 20]] as const) {
      const match = pair(imp);
      act(match, 'shapeShift', { into: form });
      expect(value(match, 'a', 'curClimb')).toBe(climb);
    }
  });

  it('changes its size and the space it takes, and nothing else of it', () => {
    const match = pair({ at: [3, 2] });
    const keeps = () => ['hpMax', 'ac', 'curAbility', 'save', 'curAttacksPerAction', 'shaped'].map((name) => value(match, 'a', name));
    const before = keeps();
    act(match, 'shapeShift', { into: 'bear' });
    expect([value(match, 'a', 'curSize'), value(match, 'a', 'takes')]).toEqual(['large', 2]);
    expect(keeps()).toEqual(before);
    expect(value(match, 'a', 'curSpeed')).toBe(30);
  });

  it('is not taken where it has no room', () => {
    // A passage one square wide.
    const match = pair({ at: [1, 1] }, { at: [5, 1] }, { space: { legend: { '#': { terrain: 'rock' }, '.': {} }, rows: [['#######', '#.....#', '#######'], ['.......', '.......', '.......']] } });
    act(match, 'shapeShift', { into: 'bear' });
    expect(value(match, 'a', 'curSize')).toBe('medium');
  });

  it('stays while it is Stunned, and goes when it dies', () => {
    const match = pair(imp);
    act(match, 'shapeShift', { into: 'rat' });
    inflict(match, 'a', 'stunned');
    expect([value(match, 'a', 'stunned'), value(match, 'a', 'curFly')]).toEqual([true, 0]);
    rule(match, 'a', 'hurt', { amount: 200, damageType: 'force' });
    expect([value(match, 'a', 'dead'), value(match, 'a', 'curFly')]).toEqual([true, 40]);
  });

  it('gives way to another, and ends when it returns to its true form', () => {
    const match = pair({ ...imp, at: [3, 2] });
    act(match, 'shapeShift', { into: 'mist' });
    expect([value(match, 'a', 'curSize'), value(match, 'a', 'curFly'), value(match, 'a', 'canHover')]).toEqual(['medium', 20, true]);
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    act(match, 'trueForm');
    expect([value(match, 'a', 'curSize'), speeds(match), value(match, 'a', 'canHover')]).toEqual(['tiny', [20, 20, 20, 20, 40, 0], false]);
  });

  it('falls when what held it up was a Fly Speed the form lacks', () => {
    const match = pair({ ...imp, at: [3, 2, 0] });
    step(match, 3, 2, 1, 'fly');
    step(match, 3, 2, 2, 'fly');
    act(match, 'shapeShift', { into: 'rat' });
    expect([fields(match, 'a').pos.z, fields(match, 'a').hp < (value(match, 'a', 'hpMax') as number)]).toEqual([0, true]);
  });

  it('is covered by a Polymorph, whose stat block has the say', () => {
    const wolf = { id: 'wolf', kind: 'statBlock', fields: { name: 'wolf', size: 'medium', cr: '1/4', hitDice: 2, speed: 40, ability: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 }, ac: 12 } };
    const match = pair(imp, {}, { blocks: [...GUISES, wolf] });
    act(match, 'shapeShift', { into: 'rat' });
    rule(match, 'a', 'assumeShape', { form: 'wolf', keeps: 'polymorph', temporary: 5, lasts: 0 });
    expect([value(match, 'a', 'curSize'), value(match, 'a', 'curSpeed')]).toEqual(['medium', 40]);
  });
});

describe('magical Darkness', () => {
  it('stops the Darkvision of a goblin, and not that of a devil as far as it reaches', () => {
    // The area is 5 feet about (7, 2), and `b` stands in it.
    const dark = { id: 'dark', kind: 'spell', fields: { name: 'dark', level: 2, form: 'area', shape: 'sphere', size: 5, range: 60, gloom: true, darkens: true, onAppear: false, lasts: 600 } };
    const seen = (darkvision: number, gifts: string[], cast = true) => {
      const match = pair({ knows: ['dark'], at: [1, 2], fields: { castsAs: 5, darkvision, gifts } }, { at: [7, 2] }, { entities: [dark] });
      if (cast) act(match, 'castAt', { spell: 'dark', mark: 'b' });
      const sees = read(match.registry, match.scenario, match.state, "all.creature.filter(c, c.id == 'a').map(a, all.creature.filter(c, c.id == 'b').map(b, [sees(a, b), spots(a, b.pos)]))");
      return (sees as boolean[][][])[0][0];
    };
    expect(seen(120, [], false)).toEqual([true, true]);
    expect(seen(120, [])).toEqual([false, false]);
    expect(seen(120, ['devil'])).toEqual([true, true]);
    expect(seen(15, ['devil'])).toEqual([false, false]);
  });
});

describe('Temporary Hit Points barred', () => {
  it('gives a Swarm none, and anyone else what it is given', () => {
    for (const [gifts, held] of [[['swarm'], 0], [[], 5]] as const) {
      const match = pair({ fields: { gifts: [...gifts] } });
      rule(match, 'a', 'grantTempHp', { amount: 5 });
      expect(fields(match, 'a').tempHp).toBe(held);
    }
  });
});

describe('going without food and drink', () => {
  const starve = (gifts: string[]) => {
    const match = pair({ fields: { gifts } });
    for (let i = 0; i < 6; i++) rule(match, 'a', 'endDay', { water: 0, food: 0 });
    return match;
  };

  it('exhausts a creature, and not one whose Self-Restoration has it need neither', () => {
    expect(fields(starve([]), 'a').dead).toBe(true);
    const monk = starve(['fasting']);
    expect(['exhaustion', 'dead', 'hunger', 'thirst'].map((name) => fields(monk, 'a')[name])).toEqual([0, false, 0, 0]);
  });

  it('rolls no save for a day of too little food', () => {
    const match = pair({ fields: { gifts: ['fasting'] } });
    rule(match, 'a', 'endDay', { water: 4, food: 1 });
    expect([signals(match, 'save.rolled').length, fields(match, 'a').exhaustion]).toEqual([0, 0]);
  });
});

describe('the tool a check uses', () => {
  const lock = (more: Record<string, unknown>) => {
    const match = table([{ id: 'a', at: [1, 2], fields: { gifts: ['reliable'], toolTraining: ['thieves'], ...more } }, { id: 'b', at: [2, 2], has: 'grappled', by: 'a' }], {
      reg, rolls: [15, 2, 2], entities: ['manacles', 'thieves-tools'].map((id) => ({ id, from: id })), links: ['manacles', 'thieves-tools'].map((to) => ({ rel: 'holds', from: 'a', to })),
    });
    act(match, 'bind', { item: 'manacles', target: 'b', legs: false });
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    act(match, 'pickBond', { who: 'b' });
    return signals(match, 'check.rolled').at(-1)!.total;
  };

  it('is told as the die is rolled, so Reliable Talent counts one it is proficient with', () => {
    // Dexterity +2 and Proficiency +2, with a 2 that counts as 10.
    expect(lock({})).toBe(14);
    expect(lock({ toolTraining: [] })).toBe(4);
  });

  it('is none for a check that uses no tool', () => {
    const match = pair({ fields: { gifts: ['reliable'], toolTraining: ['thieves'] } });
    rule(match, 'a', 'skillCheck', { skill: 'stealth', ability: 'dex' });
    rollSaves(match);
    expect(signals(match, 'check.rolled').at(-1)!.total).toBe(4);
  });
});
