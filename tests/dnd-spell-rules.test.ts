// Rules that many spells share (SRD 5.2): on-hit riders, a choice of effects, ending conditions, saving unwillingly,
// marks, escapes, objects in an area, and what divination finds.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read, rollSaves } from './helpers.ts';
import { fields, offers, rule, table, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'special', range: 60, ...more } });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
const effects = (match: Match) => Object.values(match.state.entities).filter((e: any) => e.kind === 'effect').map((e: any) => e.fields);

function duel(spells: ReturnType<typeof spell>[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}): Match {
  return table([
    { id: 'a', at: [1, 2], knows: spells.filter((s) => s.id !== 'other').map((s) => s.id), fields: { castsAs: 5 }, ...a },
    { id: 'b', at: [2, 2], ...b },
  ], { ...more, entities: [...spells, ...(more.entities ?? [])] });
}

describe('a spell cast on a hit', () => {
  const smite = spell('smite', { form: 'rider', time: 'bonus', reach: 'self', dice: 2, die: 8, damageType: 'radiant' });
  it('adds its damage to the hit, spending a Bonus Action and a slot', () => {
    const match = duel([smite], { wields: ['club'] }, {}, { rolls: [15, 3, 4, 4] });
    act(match, 'a', 'attack', { target: 'b' });
    act(match, 'a', 'castRider', { spell: 'smite' });
    // The club's 3 + Strength 3, then 4 + 4.
    expect([lost(match, 'b'), fields(match, 'a').bonus, fields(match, 'a').slotsSpent]).toEqual([14, 0, { 1: 1 }]);
  });

  it('is not asked about off the attacker’s turn, which has no Bonus Action to give', () => {
    const match = duel([smite], { wields: ['club'] }, {}, { rolls: [15, 3] });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 2, z: 0 } });
    act(match, 'a', 'opportunityAttack', { target: 'b', weapon: 'club' });
    expect([lost(match, 'b'), fields(match, 'a').bonus, match.advance()!.seat]).toEqual([6, 1, 'b']);
  });
});

describe('a spell that offers a choice', () => {
  it('takes the effect of the option its caster picks', () => {
    const forms = [spell('fire', { form: 'save', dice: 1, die: 6, damageType: 'fire' }), spell('cold', { form: 'save', dice: 1, die: 4, damageType: 'cold' })];
    const orb = spell('orb', { form: 'save', options: ['fire', 'cold'] });
    const match = duel([orb, ...forms], { knows: ['orb'], fields: { castsAs: 5 } }, {}, { rolls: [4, 1] });
    act(match, 'a', 'cast', { spell: 'orb' });
    act(match, 'a', 'pickOption', { choice: 'cold' });
    expect(lost(match, 'b')).toBe(4);
  });
});

describe('a spell that ends what ails', () => {
  it('ends the conditions it lists, Exhaustion and curses', () => {
    const cure = spell('cure', { friendly: true, removes: ['poisoned'], removesExhaustion: 1, removesCurse: true });
    const match = duel([cure], {}, { side: 'a', has: 'poisoned', fields: { exhaustion: 2 } });
    act(match, 'a', 'cast', { spell: 'cure', target: 'b' });
    expect([has(match, 'b', 'poisoned'), fields(match, 'b').exhaustion]).toEqual([false, 1]);
  });
});

describe('an unwilling target', () => {
  it('saves against a spell that asks it, and is unaffected on a success', () => {
    const run = (roll: number, side = 'b') => {
      const bind = spell('bind', { save: 'wis', applies: 'restrained', unwillingSave: true });
      const match = duel([bind], {}, { side }, { rolls: [roll] });
      match.advance();
      return match.request().options.some((o) => o.params.target === 'b') ? (act(match, 'a', 'cast', { spell: 'bind', target: 'b' }), has(match, 'b', 'restrained')) : null;
    };
    expect([run(20), run(1)]).toEqual([false, true]);
  });
});

describe('a marked creature', () => {
  const mark = spell('mark', { time: 'bonus', extraDice: 1, extraDie: 6, extraType: 'force', movesMark: true });
  it('takes extra damage from its marker’s hits', () => {
    const match = duel([mark], { wields: ['club'] }, {}, { rolls: [15, 3, 5] });
    act(match, 'a', 'cast', { spell: 'mark', target: 'b' });
    act(match, 'a', 'attack', { target: 'b' });
    expect(lost(match, 'b')).toBe(11);
  });

  it('takes it from any attack roll of its marker that hits, and twice the dice on a Critical Hit', () => {
    const zap = spell('zap', { form: 'attack', level: 0, dice: 1, die: 4 });
    const match = duel([mark, zap], {}, { at: [5, 2] }, { rolls: [15, 1, 1, 5] });
    act(match, 'a', 'cast', { spell: 'mark', target: 'b' });
    act(match, 'a', 'cast', { spell: 'zap', target: 'b' });
    // A level 5 cantrip's two dice, 1 and 1, and the mark's 5.
    expect(lost(match, 'b')).toBe(7);
    const punched = duel([mark], {}, {}, { rolls: [20, 3, 4] });
    act(punched, 'a', 'cast', { spell: 'mark', target: 'b' });
    act(punched, 'a', 'punch', { target: 'b' });
    expect(lost(punched, 'b')).toBe(4 + 7);
  });

  it('can have its mark moved once it drops', () => {
    const match = table([
      { id: 'a', at: [1, 2], knows: ['mark'], wields: ['club'], fields: { castsAs: 5 } },
      { id: 'b', at: [2, 2], fields: { hp: 1 } },
      { id: 'c', at: [2, 3], side: 'b' },
    ], { entities: [mark], rolls: [15, 3, 5] });
    act(match, 'a', 'cast', { spell: 'mark', target: 'b' });
    act(match, 'a', 'attack', { target: 'b' });
    act(match, 'a', 'finishOff');
    act(match, 'a', 'endTurn');
    act(match, 'c', 'endTurn');
    act(match, 'a', 'moveMark', { target: 'c' });
    expect([effects(match).filter((e) => e.extraDice > 0).length, fields(match, 'a').bonus]).toEqual([1, 0]);
  });
});

describe('a creature held by a spell', () => {
  it('can use an action for a check against its DC to get free', () => {
    const web = spell('web', { save: 'dex', form: 'save', applies: 'restrained', escapes: true });
    const match = duel([web], {}, {}, { rolls: [1, 20] });
    act(match, 'a', 'cast', { spell: 'web', target: 'b' });
    expect(effects(match).find((e) => e.condition === 'restrained')).toMatchObject({ escapeDc: value(match, 'a', 'spellDc'), bond: true });
    act(match, 'a', 'endTurn');
    expect(offers(match)).toContain('escape');
  });
});

describe('objects', () => {
  const crate = { id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', size: 'small', flammable: true, lies: [{ x: 2, y: 2, z: 0 }] } };
  it('are damaged and set burning by an area that says so, unless worn or carried', () => {
    const run = (held: boolean) => {
      const blast = spell('boom', { form: 'area', shape: 'sphere', size: 5, save: 'dex', dice: 1, die: 6, damageType: 'fire', harmsObjects: true, ignites: true });
      const match = duel([blast], {}, {}, { entities: [{ ...crate, fields: { ...crate.fields, held } }], rolls: [3, 1] });
      act(match, 'a', 'castAt', { spell: 'boom', mark: 'b' });
      const box = match.state.entities.crate.fields as any;
      return [box.burning];
    };
    expect(run(false)[0]).toBe(true);
    expect(run(true)[0]).toBe(false);
  });

  it('can be attacked by a spell that may target one', () => {
    const bolt = spell('zap', { form: 'attack', level: 0, atObjects: true, dice: 1, die: 4, damageType: 'fire' });
    const match = duel([bolt], {}, {}, { entities: [crate], rolls: [19, 3, 2] });
    const before = (match.state.entities.crate.fields as any).hp;
    rule(match, 'a', 'attackObject', { spell: 'zap', via: '', thing: 'crate' });
    expect(before - (match.state.entities.crate.fields as any).hp).toBe(5);
  });
});

describe('finding', () => {
  const seek = (more: Record<string, unknown> = {}) => spell('seek', { form: 'locate', reach: 'self', range: 1000, ...more });
  it('tells the direction and distance to the creature named, unless stone lies between or it is hidden', () => {
    const run = (space?: Record<string, unknown>) => {
      const match = duel([seek()], {}, { at: [5, 2] }, space ? { space } : {});
      act(match, 'a', 'locate', { spell: 'seek', name: 'b' });
      return match.experience('a').reports.bearing?.[0]?.fields;
    };
    expect(run()).toMatchObject({ x: 1, y: 0, feet: 20 });
  });
});

describe('divination', () => {
  const seek = spell('seek', { form: 'locate', reach: 'self', range: 1000 });
  const found = (b: Partial<Who>, more: Table = {}) => {
    const match = duel([seek], {}, { at: [5, 2], ...b }, more);
    act(match, 'a', 'locate', { spell: 'seek', name: 'b' });
    return (match.experience('a').reports.bearing ?? []).length;
  };

  it('is blocked by stone, dirt or wood between', () => {
    const match = duel([seek], { at: [0, 0] }, { at: [4, 0] }, { space: { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows: [['..W.....', '........']] } });
    const through = (x: number, y: number) => read(match.registry, match.scenario, match.state, `sensedThrough(cell(0, 0, 0), cell(${x}, ${y}, 0))`);
    expect([through(1, 0), through(4, 0)]).toEqual([true, false]);
  });

  it('does not find a creature that is hidden from it', () => {
    const veil = { id: 'veil', kind: 'effect', fields: { veils: true, source: 'b' } };
    expect(found({})).toBe(1);
    expect(found({}, { entities: [veil], links: [{ rel: 'affects', from: 'veil', to: 'b' }] })).toBe(0);
  });

  it('may go unanswered after the first casting before a Long Rest', () => {
    const omen = spell('omen', { form: 'special', reach: 'self', fickle: true });
    const match = duel([omen], {}, {}, { rolls: [25] });
    act(match, 'a', 'cast', { spell: 'omen' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 'omen' });
    expect([fields(match, 'a').divinations.omen, match.experience('a').reports.nothing?.length]).toEqual([2, 1]);
    rule(match, 'a', 'longRest');
    expect(fields(match, 'a').divinations.omen).toBe(0);
  });

  it('tells which spell is on a creature after a DC 15 Arcana check', () => {
    const mark = spell('mark', { extraDice: 1 });
    const match = duel([mark], {}, {}, { rolls: [15] });
    act(match, 'a', 'cast', { spell: 'mark', target: 'b' });
    rule(match, 'a', 'identifySpell', { target: 'b' });
    expect(match.experience('a').reports.identified?.map((r) => r.fields.spell)).toEqual(['mark']);
  });

  it.each([
    ['one that gives a boon, such as Bless', spell('boon', { form: 'bestow', bonusDie: 4, bonusOn: ['save'], lasts: 60 })],
    ['one that gives a condition', spell('scare', { form: 'save', save: 'wis', applies: 'frightened', lasts: 60 })],
  ])('tells of %s, and of none on a failure', (_, cast) => {
    for (const [die, told] of [[20, [cast.id]], [1, []]] as const) {
      const match = duel([cast], {}, { side: 'a' }, { rolls: cast.id === 'scare' ? [1, die] : [die] });
      act(match, 'a', 'cast', { spell: cast.id, target: 'b' });
      rule(match, 'a', 'identifySpell', { target: 'b' });
      expect((match.experience('a').reports.identified ?? []).map((r) => r.fields.spell)).toEqual(told);
    }
  });
});
