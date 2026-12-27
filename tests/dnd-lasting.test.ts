// Spells that last (SRD 5.2): their time and Concentration, long and Ritual casting, what they do to a creature and
// what ends them early. Each test names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { readContent } from '../src/load.ts';
import { fields, offers, registry, rule, table, time, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'bestow', range: 60, lasts: 60, ...more } });

/** `a`, who knows `spells`, its ally `c` beside it, and the enemy `b`. `a` goes first, then `c`, then `b`. */
function party(spells: ReturnType<typeof spell>[], who: Record<'a' | 'b' | 'c', Partial<Who>> | Partial<Record<'a' | 'b' | 'c', Partial<Who>>> = {}, more: Table = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells.map((one) => one.id), ...who.a, fields: { castsAs: 9, ...who.a?.fields } },
    { id: 'c', side: 'red', at: [2, 2], ...who.c },
    { id: 'b', side: 'blue', at: [6, 2], ...who.b },
  ], { initiative: [20, 10, 1], ...more, entities: [...spells, ...(more.entities ?? [])] });
}

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
/** Ends turns until the seat is asked for its turn. */
const until = (match: Match, seat: string) => {
  for (let i = 0; i < 40; i++) {
    const decision = rollSaves(match)!;
    if (decision.seat === seat && decision.options.some((o) => o.intent === 'endTurn')) return;
    const pass = decision.options.findIndex((o) => ['endTurn', 'holdReaction'].includes(o.intent));
    match.submit(Math.max(0, pass));
  }
  throw new Error(`no turn for ${seat}`);
};
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const works = (match: Match) => read(match, 'all.ongoing.map(w, w.spell.id)') as string[];
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
const hurt = (match: Match, id: string, amount: number, damageType = 'fire') => {
  rule(match, id, 'hurt', { amount, damageType });
  rollSaves(match);
};

describe('how long a spell lasts', () => {
  it('ends a timed spell when its time has passed, in and out of combat', () => {
    const match = party([spell('veil', { applies: 'invisible', lasts: 12 })]);
    act(match, 'a', 'cast', { spell: 'veil', target: 'c' });
    expect(has(match, 'c', 'invisible')).toBe(true);
    until(match, 'c');
    until(match, 'a');
    expect([has(match, 'c', 'invisible'), time(match)]).toEqual([true, 6]);
    until(match, 'c');
    until(match, 'a');
    expect([has(match, 'c', 'invisible'), works(match), time(match)]).toEqual([false, [], 12]);
    const out = party([spell('veil', { applies: 'invisible', lasts: 600 })]);
    act(out, 'a', 'cast', { spell: 'veil', target: 'c' });
    rule(out, 'a', 'advanceTime', { seconds: 599 });
    expect(has(out, 'c', 'invisible')).toBe(true);
    rule(out, 'a', 'advanceTime', { seconds: 1 });
    expect(has(out, 'c', 'invisible')).toBe(false);
  });

  it('lasts longer from a higher slot, and a high enough one takes no Concentration', () => {
    const run = (slot: number) => {
      const match = party([spell('hex', { concentration: true, lasts: 60, lastsBySlot: { 3: 600, 5: 3600 }, freeAt: 5 })]);
      act(match, 'a', 'cast', { spell: 'hex', target: 'c', slot });
      return [read(match, 'all.ongoing.map(w, w.left)')[0], value(match, 'a', 'concentrating')];
    };
    expect([run(1), run(4), run(5)]).toEqual([[60, true], [600, true], [3600, false]]);
  });

  it('counts down what is left of a timed effect, so that a creature carries only that into another match', () => {
    const match = party([]);
    rule(match, 'c', 'inflict', { condition: 'poisoned', by: '', lasts: 60 });
    rule(match, 'a', 'advanceTime', { seconds: 42 });
    expect(value(match, 'c', 'effects[0].timeLeft')).toBe(18);
  });

  it('lets its caster end it at any time with no action, unless Incapacitated', () => {
    const match = party([spell('veil', { applies: 'invisible', concentration: true })]);
    act(match, 'a', 'cast', { spell: 'veil', target: 'c' });
    expect(offers(match)).toContain('dismiss');
    act(match, 'a', 'dismiss');
    expect([has(match, 'c', 'invisible'), works(match), value(match, 'a', 'concentrating')]).toEqual([false, [], false]);
    expect(offers(match)).not.toContain('dismiss');
  });
});

describe('Concentration', () => {
  const veil = spell('veil', { applies: 'deafened', concentration: true });
  const casting = (rolls: number[] = [], more: Table = {}) => {
    const match = party([veil, spell('other', { level: 0, concentration: true, applies: 'slowed' })], {}, { rolls, ...more });
    act(match, 'a', 'cast', { spell: 'veil', target: 'c' });
    return match;
  };

  it('is kept by a Constitution save against half the damage, 10 at least and 30 at most', () => {
    const run = (amount: number, roll: number) => {
      const match = party([veil], { a: { fields: { hitDice: 40 } } }, { rolls: [roll] });
      act(match, 'a', 'cast', { spell: 'veil', target: 'c' });
      hurt(match, 'a', amount);
      return value(match, 'a', 'concentrating');
    };
    // Constitution +1.
    expect([run(4, 9), run(4, 8), run(40, 19), run(40, 18), run(100, 20), run(100, 18)]).toEqual([true, false, true, false, false, false]);
  });

  it('takes one save for one blow of two damage types, against their total', () => {
    const match = party([veil, spell('twin', { form: 'attack', lasts: 0, dice: 1, die: 12, moreDice: 1, moreDie: 12, moreType: 'cold', damageType: 'fire' })],
      { b: { knows: ['twin'], at: [6, 3], fields: { castsAs: 9 } }, a: { fields: { hitDice: 40 } } }, { rolls: [15, 12, 12, 10] });
    act(match, 'a', 'cast', { spell: 'veil', target: 'c' });
    until(match, 'b');
    act(match, 'b', 'cast', { spell: 'twin', slot: 1, target: 'a' });
    const saves = match.log.filter((event) => event.t === 'signal' && event.name === 'save.rolled') as unknown as { args: { dc: number } }[];
    expect(saves.map((event) => event.args.dc)).toEqual([12]);
  });

  it('ends when another Concentration spell is cast', () => {
    const match = casting();
    until(match, 'c');
    until(match, 'a');
    act(match, 'a', 'cast', { spell: 'other', target: 'c' });
    expect([works(match), has(match, 'c', 'deafened')]).toEqual([['other'], false]);
  });

  it('ends on an Incapacitated caster, and on one that drops to 0 Hit Points', () => {
    const stunned = casting();
    rule(stunned, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect(works(stunned)).toEqual([]);
    const dropped = casting();
    hurt(dropped, 'a', 30);
    expect(works(dropped)).toEqual([]);
  });

  it('lasts no longer than the spell says', () => {
    const match = casting();
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect([value(match, 'a', 'concentrating'), has(match, 'c', 'deafened')]).toEqual([false, false]);
  });
});

describe('long casting and Rituals', () => {
  const long = spell('call', { applies: 'invisible', castSeconds: 60, time: 'action' });
  const rite = spell('find', { applies: 'invisible', ritual: true, lasts: 600 });

  it('takes the Magic action on each turn and Concentration, and spends the slot only when it is cast', () => {
    const match = party([long]);
    expect(offers(match)).not.toContain('cast');
    act(match, 'a', 'beginCast', { spell: 'call', slot: 1 });
    expect([value(match, 'a', 'concentrating'), value(match, 'a', 'action'), value(match, 'a', 'slotsLeft')[1]]).toEqual([true, 0, 4]);
    for (let turn = 0; turn < 9; turn++) {
      until(match, 'c');
      until(match, 'a');
      if (read(match, 'all.ongoing.map(w, w.pending)')[0] > 0) act(match, 'a', 'keepCasting');
    }
    until(match, 'c');
    until(match, 'a');
    act(match, 'a', 'cast', { spell: 'call', target: 'c' });
    expect([has(match, 'c', 'invisible'), value(match, 'a', 'slotsLeft')[1], value(match, 'a', 'action')]).toEqual([true, 3, 1]);
  });

  it('fails, with no slot spent, when a turn goes by without the action or Concentration breaks', () => {
    const idle = party([long]);
    act(idle, 'a', 'beginCast', { spell: 'call', slot: 1 });
    until(idle, 'c');
    until(idle, 'a');
    until(idle, 'c');
    expect([works(idle), value(idle, 'a', 'slotsLeft')[1]]).toEqual([[], 4]);
    const struck = party([long]);
    act(struck, 'a', 'beginCast', { spell: 'call', slot: 1 });
    rule(struck, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect([works(struck), value(struck, 'a', 'slotsLeft')[1]]).toEqual([[], 4]);
  });

  it('casts a prepared Ritual spell with no slot in 10 minutes more', () => {
    const match = party([rite]);
    act(match, 'a', 'beginCast', { spell: 'find', rite: true });
    rule(match, 'a', 'advanceTime', { seconds: 599 });
    expect(offers(match).includes('beginCast')).toBe(false);
    expect(read(match, 'all.ongoing.map(w, w.pending)')).toEqual([1]);
    rule(match, 'a', 'advanceTime', { seconds: 1 });
    act(match, 'a', 'cast', { spell: 'find', target: 'c' });
    expect([has(match, 'c', 'invisible'), value(match, 'a', 'slotsLeft')[1], fields(match, 'a').slotSpent]).toEqual([true, 4, false]);
    const unprepared = party([], { a: { fields: { castsAs: 9 } } }, { entities: [rite] });
    expect(offers(unprepared)).not.toContain('beginCast');
  });
});

describe('what a lasting spell does to a creature', () => {
  const on = (more: Record<string, unknown>, who: Parameters<typeof party>[1] = {}, rolls: number[] = [], target = 'c') => {
    const match = party([spell('s', more)], who, { rolls });
    act(match, 'a', 'cast', { spell: 's', target });
    return match;
  };

  it('gives a willing creature a condition with no save', () => {
    expect(has(on({ applies: 'invisible' }), 'c', 'invisible')).toBe(true);
  });

  it('adds to Armor Class and Speed while it lasts, one casting of a spell at a time', () => {
    const match = on({ acBonus: 2, speed: 10 });
    expect([value(match, 'c', 'armorClass'), value(match, 'c', 'speedNow')]).toEqual([12, 40]);
    const twice = party([spell('s', { acBonus: 2, level: 0 })], { b: { side: 'red', knows: ['s'], at: [3, 2], fields: { castsAs: 9 } } });
    act(twice, 'a', 'cast', { spell: 's', target: 'c' });
    until(twice, 'b');
    act(twice, 'b', 'cast', { spell: 's', target: 'c' });
    expect(value(twice, 'c', 'armorClass')).toBe(12);
    rule(twice, 'a', 'hurt', { amount: 0, damageType: 'fire' });
    until(twice, 'a');
    act(twice, 'a', 'dismiss');
    expect(value(twice, 'c', 'armorClass')).toBe(12);
  });

  it('adds the effects of different spells together', () => {
    const match = party([spell('s', { acBonus: 2, level: 0 }), spell('t', { acBonus: 1, level: 0 })]);
    act(match, 'a', 'cast', { spell: 's', target: 'c' });
    until(match, 'c');
    until(match, 'a');
    act(match, 'a', 'cast', { spell: 't', target: 'c' });
    expect(value(match, 'c', 'armorClass')).toBe(13);
  });

  it('adds or takes a die from the tests it names', () => {
    const roll = (die: number) => {
      const match = on({ bonusDie: die, bonusOn: ['save'] }, {}, [3, 10]);
      rule(match, 'c', 'askSave', { ability: 'dex', dc: 30 });
      rollSaves(match);
      return (match.log.findLast((event) => event.t === 'signal' && event.name === 'save.rolled') as any).args;
    };
    expect([roll(4).saved, roll(-4).saved]).toEqual([false, false]);
  });

  it('gives Advantage or Disadvantage on the tests of the abilities it names', () => {
    const match = on({ advantageOn: ['save'], abilities: ['str'] }, {}, [2, 18]);
    rule(match, 'c', 'askSave', { ability: 'str', dc: 15 });
    rollSaves(match);
    expect((match.log.findLast((event) => event.t === 'signal' && event.name === 'save.rolled') as any).args.saved).toBe(true);
    const worse = on({ disadvantageOn: ['save'] }, {}, [18, 2]);
    rule(worse, 'c', 'askSave', { ability: 'dex', dc: 15 });
    rollSaves(worse);
    expect((worse.log.findLast((event) => event.t === 'signal' && event.name === 'save.rolled') as any).args.saved).toBe(false);
  });

  it('changes attack rolls against the creature, once where it says so', () => {
    const shielded = on({ attackers: 'disadvantage' });
    expect(value(shielded, 'c', 'attackedWithDisadvantage')).toBe(true);
    const lit = party([spell('s', { form: 'save', attackers: 'advantage', once: true, level: 0 }), spell('zap', { form: 'attack', lasts: 0, level: 0, dice: 1, die: 6 })], {}, { rolls: [1, 2, 3] });
    act(lit, 'a', 'cast', { spell: 's', target: 'b' });
    expect(value(lit, 'b', 'attackedWithAdvantage')).toBe(true);
    until(lit, 'c');
    until(lit, 'a');
    act(lit, 'a', 'cast', { spell: 'zap', target: 'b' });
    expect(value(lit, 'b', 'attackedWithAdvantage')).toBe(false);
  });

  it('gives Resistance, Immunity to damage and Immunity to conditions', () => {
    const match = on({ resist: ['fire'], immune: ['cold'], proof: ['poisoned'] });
    const before = fields(match, 'c').hp;
    hurt(match, 'c', 9);
    hurt(match, 'c', 9, 'cold');
    rule(match, 'c', 'inflict', { condition: 'poisoned', by: '', lasts: 0 });
    expect([before - fields(match, 'c').hp, has(match, 'c', 'poisoned')]).toEqual([4, false]);
  });

  it('takes the benefit of being Invisible from a creature', () => {
    const match = party([spell('s', { form: 'save', save: 'dex', unveils: true })], { b: { has: 'invisible' } }, { rolls: [1] });
    expect(value(match, 'b', 'invisible')).toBe(true);
  });

  it('adds a flat bonus to the checks of the skills it names, passive ones among them', () => {
    const match = on({ checkBonus: 10, skills: ['stealth'] });
    expect([value(match, 'c', "skillBonus['stealth']"), value(match, 'c', "skillBonus['arcana']")]).toEqual([12, 0]);
  });

  it('grants senses and ways of moving', () => {
    const match = on({ grantsDarkvision: 60, grantsFly: 60, grantsHover: true, grantsTruesight: 30, grantsSeeInvisible: true });
    expect(['curDarkvision', 'curFly', 'canHover', 'curTruesight', 'seesInvisible'].map((path) => value(match, 'c', path))).toEqual([60, 60, true, 30, true]);
  });

  it('raises the Hit Point maximum and Hit Points together, and lowers both again', () => {
    const match = party([spell('s', { hpBoost: 5, hpBoostPerLevel: 5 })]);
    act(match, 'a', 'cast', { spell: 's', target: 'c', slot: 2 });
    expect([value(match, 'c', 'hpMax'), fields(match, 'c').hp]).toEqual([32, 32]);
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect([value(match, 'c', 'hpMax'), fields(match, 'c').hp]).toEqual([22, 22]);
  });

  it('takes away Reactions, actions, Bonus Actions and casting', () => {
    const match = party([spell('s', { form: 'save', save: 'wis', noReactions: true, noActions: true, noBonus: true, mutes: true })], { b: { knows: ['s'], fields: { castsAs: 9 } } }, { rolls: [1] });
    act(match, 'a', 'cast', { spell: 's', target: 'b' });
    expect([value(match, 'b', 'reaction'), value(match, 'b', 'castable')]).toEqual([0, []]);
    until(match, 'b');
    expect([value(match, 'b', 'action'), value(match, 'b', 'reaction'), value(match, 'b', 'bonus')]).toEqual([0, 0, 0]);
  });
});

describe('what ends a lasting spell early', () => {
  const on = (endsOn: string[], more: Record<string, unknown> = {}) => {
    const match = party([spell('s', { applies: 'invisible', endsOn, ...more })], { b: { at: [3, 2] } }, { rolls: [15, 3] });
    act(match, 'a', 'cast', { spell: 's', target: 'c' });
    return match;
  };

  it('ends on damage from anyone, or only from the caster’s side', () => {
    const any = on(['anyDamage']);
    hurt(any, 'c', 1);
    expect(has(any, 'c', 'invisible')).toBe(false);
    const struck = (endsOn: string[]) => {
      const match = party([spell('s', { applies: 'deafened', endsOn }), spell('zap', { form: 'attack', lasts: 0, level: 0, dice: 1, die: 6 })],
        { b: { knows: ['zap'], fields: { castsAs: 1 } } }, { rolls: [15, 3] });
      act(match, 'a', 'cast', { spell: 's', target: 'c' });
      until(match, 'b');
      act(match, 'b', 'cast', { spell: 'zap', target: 'c' });
      return has(match, 'c', 'deafened');
    };
    expect([struck(['allyDamage']), struck(['anyDamage'])]).toEqual([true, false]);
    const ally = on(['allyDamage']);
    hurt(ally, 'c', 1);
    expect(has(ally, 'c', 'invisible')).toBe(false);
  });

  it('ends once the creature attacks, deals damage or casts a spell', () => {
    const match = party([spell('s', { applies: 'invisible', endsOn: ['offensiveAct'] }), spell('zap', { form: 'attack', lasts: 0, level: 0, dice: 1, die: 6 })],
      { c: { knows: ['zap'], fields: { castsAs: 1 } }, b: { at: [3, 2] } }, { rolls: [15, 3] });
    act(match, 'a', 'cast', { spell: 's', target: 'c' });
    until(match, 'c');
    expect(has(match, 'c', 'invisible')).toBe(true);
    act(match, 'c', 'cast', { spell: 'zap', target: 'b' });
    expect(has(match, 'c', 'invisible')).toBe(false);
  });

  it('ends on a creature another shakes free with an action, or that throws it off', () => {
    const shaken = party([spell('s', { form: 'save', save: 'wis', applies: 'unconscious', endsOn: ['shaken'] })], { b: { side: 'blue', at: [6, 2] }, c: { at: [2, 2] } }, { rolls: [1] });
    rule(shaken, 'c', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    act(shaken, 'a', 'cast', { spell: 's', target: 'b' });
    expect(has(shaken, 'b', 'unconscious')).toBe(true);
    const freed = party([spell('s', { applies: 'incapacitated', endsOn: ['shaken'] })]);
    act(freed, 'a', 'cast', { spell: 's', target: 'c' });
    until(freed, 'c');
    until(freed, 'a');
    act(freed, 'a', 'shake', { target: 'c' });
    expect([has(freed, 'c', 'incapacitated'), works(freed)]).toEqual([false, []]);
    const own = on(['thrownOff'], { throwOffTime: 'bonus' });
    until(own, 'c');
    act(own, 'c', 'throwOff', { spell: 's' });
    expect([has(own, 'c', 'invisible'), value(own, 'c', 'bonus')]).toEqual([false, 0]);
  });

  it('ends an earlier casting of the same spell when it says so', () => {
    const match = party([spell('s', { level: 0, applies: 'invisible', endsOnRecast: true })]);
    act(match, 'a', 'cast', { spell: 's', target: 'c' });
    until(match, 'c');
    until(match, 'a');
    act(match, 'a', 'cast', { spell: 's', target: 'a' });
    expect([has(match, 'c', 'invisible'), has(match, 'a', 'invisible'), works(match)]).toEqual([false, true, ['s']]);
  });

  it('ends when the caster and the creature get farther apart than it allows', () => {
    const match = on([], { tether: 10, range: 30 });
    until(match, 'c');
    act(match, 'c', 'move', { mode: 'walk', to: { x: 3, y: 1, z: 0 } });
    expect(has(match, 'c', 'invisible')).toBe(true);
    act(match, 'c', 'move', { mode: 'walk', to: { x: 4, y: 1, z: 0 } });
    expect(has(match, 'c', 'invisible')).toBe(false);
  });

  it('ends the effects of the spells that a named spell cures', () => {
    const match = party([spell('s', { level: 0, applies: 'paralyzed' }), spell('cure', { level: 0, lasts: 0, cures: ['s'] })]);
    act(match, 'a', 'cast', { spell: 's', target: 'c' });
    until(match, 'c');
    until(match, 'a');
    act(match, 'a', 'cast', { spell: 'cure', target: 'c' });
    expect(has(match, 'c', 'paralyzed')).toBe(false);
  });
});

const cell = (x: number, y: number, z = 0) => ({ x, y, z });
const ground = (match: Match, x: number, y: number, layer: string) => read(match, `cellAt(cell(${x}, ${y}, 0)).${layer}`);

describe('areas that last', () => {
  const cloud = (more: Record<string, unknown> = {}) =>
    spell('s', { form: 'area', shape: 'sphere', size: 5, range: 60, save: 'dex', dice: 1, die: 6, damageType: 'poison', lasts: 60, concentration: true, ...more });
  /** `a` puts the area on `b`, at (6, 2); `rolls` are the damage and saves that follow. */
  const cast = (more: Record<string, unknown>, rolls: number[], who: Parameters<typeof party>[1] = {}, table: Table = {}) => {
    const match = party([cloud(more)], who, { rolls, ...table });
    act(match, 'a', 'castAt', { spell: 's', mark: 'b' });
    return match;
  };
  const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);

  it('affects those in it when it appears, where it says so', () => {
    expect(lost(cast({}, [4, 1]))).toBe(4);
    expect(lost(cast({ onAppear: false }, [4, 1]))).toBe(0);
  });

  it('affects a creature that comes into it, or starts or ends its turn there', () => {
    const enter = cast({ onAppear: false, triggers: ['enter'] }, [4, 1]);
    until(enter, 'b');
    act(enter, 'b', 'move', { mode: 'walk', to: cell(7, 2) });
    act(enter, 'b', 'move', { mode: 'walk', to: cell(8, 2) });
    expect(lost(enter)).toBe(0);
    act(enter, 'b', 'move', { mode: 'walk', to: cell(7, 2) });
    expect(lost(enter)).toBe(4);
    const start = cast({ onAppear: false, triggers: ['startTurn'] }, [4, 1]);
    until(start, 'b');
    expect(lost(start)).toBe(4);
    const end = cast({ onAppear: false, triggers: ['endTurn'] }, [4, 1]);
    until(end, 'b');
    expect(lost(end)).toBe(0);
    act(end, 'b', 'endTurn');
    expect(lost(end)).toBe(4);
  });

  it('affects a creature once a turn at most', () => {
    const match = cast({ triggers: ['enter', 'endTurn'] }, [2, 1, 3, 1]);
    expect(lost(match)).toBe(2);
    until(match, 'b');
    act(match, 'b', 'move', { mode: 'walk', to: cell(7, 2) });
    act(match, 'b', 'move', { mode: 'walk', to: cell(8, 2) });
    act(match, 'b', 'move', { mode: 'walk', to: cell(7, 2) });
    expect(lost(match)).toBe(5);
    act(match, 'b', 'endTurn');
    expect(lost(match)).toBe(5);
  });

  it('obscures, lights, darkens or hinders its ground, and gives the ground back when it ends', () => {
    const match = cast({ dice: 0, shroud: 'heavy', leaves: 'difficult', darkens: true }, []);
    expect([ground(match, 6, 2, 'obscure'), ground(match, 6, 2, 'terrain'), ground(match, 6, 2, 'light'), ground(match, 9, 2, 'obscure')]).toEqual(['heavy', 'difficult', 'dark', 'none']);
    act(match, 'a', 'dismiss');
    expect([ground(match, 6, 2, 'obscure'), ground(match, 6, 2, 'terrain'), ground(match, 6, 2, 'light')]).toEqual(['none', 'open', 'bright']);
  });

  it('is moved by its caster, past the range of the spell', () => {
    const match = cast({ onAppear: false, triggers: ['moved'], moveFeet: 30, moveTime: 'bonus', range: 25 }, [4, 1], { b: { at: [6, 2] } }, { space: { width: 20, height: 5, levels: 4 } });
    expect(lost(match)).toBe(0);
    until(match, 'c');
    until(match, 'a');
    act(match, 'a', 'moveSpell', { to: cell(12, 2) });
    expect([lost(match), read(match, 'all.ongoing.map(w, w.aim.x)')]).toEqual([0, [12]]);
  });

  it('drifts away from its caster as the caster’s turn starts, and affects whom it reaches', () => {
    const match = cast({ onAppear: false, triggers: ['moved'], drift: 10, shroud: 'heavy' }, [], { b: { at: [9, 2] } }, { space: { width: 20, height: 5, levels: 4 } });
    until(match, 'c');
    until(match, 'a');
    expect([read(match, 'all.ongoing.map(w, w.aim.x)'), ground(match, 11, 2, 'obscure'), ground(match, 9, 2, 'obscure')]).toEqual([[11], 'heavy', 'none']);
  });

  it('that comes from its caster moves with them and leaves the map as it was', () => {
    const aura = spell('s', { form: 'area', shape: 'emanation', reach: 'self', size: 10, range: 0, chooses: true, save: 'wis', dice: 1, die: 8, follows: true, triggers: ['enter', 'endTurn', 'moved'], shroud: 'light', lasts: 60, onAppear: false, concentration: true });
    const match = party([aura], { b: { at: [5, 2] }, c: { at: [2, 2] } }, { rolls: [4, 1] });
    act(match, 'a', 'castAt', { spell: 's', mark: 'c' });
    expect(ground(match, 2, 2, 'obscure')).toBe('none');
    act(match, 'a', 'move', { mode: 'walk', to: cell(2, 3) });
    act(match, 'a', 'move', { mode: 'walk', to: cell(3, 3) });
    expect((value(match, 'b', 'hpMax') as number) - fields(match, 'b').hp).toBe(4);
    until(match, 'c');
    act(match, 'c', 'endTurn');
    expect(fields(match, 'c').hp).toBe(value(match, 'c', 'hpMax'));
  });

  it('ends its effect on a creature that leaves it, where it says so', () => {
    const match = cast({ dice: 0, applies: 'deafened', whileInside: true }, [1]);
    expect(has(match, 'b', 'deafened')).toBe(true);
    until(match, 'b');
    act(match, 'b', 'move', { mode: 'walk', to: cell(7, 2) });
    expect(has(match, 'b', 'deafened')).toBe(true);
    act(match, 'b', 'move', { mode: 'walk', to: cell(8, 2) });
    expect(has(match, 'b', 'deafened')).toBe(false);
  });

  it('puts out the flames on what it takes in, where it says so', () => {
    const match = party([cloud({ douses: true, dice: 0 })]);
    rule(match, 'b', 'ignite');
    expect(value(match, 'b', 'burning')).toBe(true);
    act(match, 'a', 'castAt', { spell: 's', mark: 'b' });
    expect(value(match, 'b', 'burning')).toBe(false);
  });

  it('is ended by a strong wind, where it says so', () => {
    const match = cast({ disperses: true, dice: 0, shroud: 'heavy' }, []);
    rule(match, 'a', 'blowAway', { at: cell(6, 2) });
    expect(works(match)).toEqual([]);
  });
});

const HOUND = {
  id: 'hound-stats', kind: 'statBlock',
  fields: { name: 'Hound', size: 'medium', cr: '1/4', hitDice: 2, ac: 12, speed: 40, creatureType: 'beast', ability: { str: 14, dex: 14, con: 12, int: 3, wis: 12, cha: 6 } },
};
const BITE = { id: 'hound-bite', kind: 'attack', fields: { name: 'Bite', ability: 'str', die: 6, damageType: 'piercing' } };
const called = (from: string) => ({ entities: [HOUND, BITE], links: [{ rel: 'calls', from, to: 'hound-stats' }, { rel: 'strikes', from: 'hound-stats', to: 'hound-bite' }] });
const summoned = (match: Match) => Object.entries(match.state.entities).find(([, e]) => e.kind === 'creature' && (e.fields as any).name === 'Hound')?.[0]!;

describe('summoning', () => {
  const pack = (more: Record<string, unknown> = {}, who: Parameters<typeof party>[1] = {}) => {
    const match = party([spell('s', { form: 'summon', range: 60, variants: ['hound-stats'], concentration: true, ...more })], { b: { at: [8, 2] }, ...who }, called('s'));
    act(match, 'a', 'castSummon', { spell: 's', variant: 'hound-stats', to: cell(2, 1) });
    return match;
  };

  it('brings a creature of a stat block, on the caster’s side and seat', () => {
    const match = pack();
    const hound = summoned(match);
    expect([fields(match, hound).side, fields(match, hound).seat, fields(match, hound).pos, fields(match, hound).hp]).toEqual(['red', 'a', cell(2, 1), 11]);
  });

  it('brings it above the ground too, where it stays if it flies', () => {
    const hawk = { ...HOUND, fields: { ...HOUND.fields, fly: 60 } };
    const more = called('s');
    const match = party([spell('s', { form: 'summon', range: 60, variants: ['hound-stats'] })], { b: { at: [8, 2] } },
      { ...more, entities: [hawk, BITE] });
    act(match, 'a', 'castSummon', { spell: 's', variant: 'hound-stats', to: cell(2, 1, 1) });
    expect([fields(match, summoned(match)).pos, fields(match, summoned(match)).hold]).toEqual([cell(2, 1, 1), 'flying']);
  });

  it('gives it its turn right after its caster’s', () => {
    const match = pack();
    act(match, 'a', 'endTurn');
    const next = rollSaves(match)!;
    expect([next.seat, next.options.some((o) => o.intent === 'move')]).toEqual(['a', true]);
    expect(value(match, summoned(match), 'movement')).toBe(40);
  });

  it('lets its caster choose which of the spell’s creatures comes', () => {
    const rat = { id: 'rat-stats', kind: 'statBlock', fields: { ...HOUND.fields, name: 'Rat', size: 'tiny' } };
    const more = called('s');
    const match = party([spell('s', { form: 'summon', variants: ['hound-stats', 'rat-stats'] })], { b: { at: [8, 2] } },
      { entities: [...more.entities, rat], links: [...more.links, { rel: 'calls', from: 's', to: 'rat-stats' }] });
    act(match, 'a', 'castSummon', { spell: 's', variant: 'rat-stats', to: cell(2, 1) });
    expect(Object.values(match.state.entities).filter((e) => e.kind === 'creature').map((e) => (e.fields as any).name)).toContain('Rat');
  });

  it('has it Dodge when its summoner can give it no command', () => {
    const match = pack({ concentration: false });
    rule(match, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    until(match, 'c');
    expect(value(match, summoned(match), 'dodging')).toBe(true);
  });

  it('has it Dodge when a command costs a Bonus Action and none is given', () => {
    const idle = pack({ commandCosts: true });
    act(idle, 'a', 'endTurn');
    expect([value(idle, summoned(idle), 'dodging'), value(idle, summoned(idle), 'action')]).toEqual([true, 0]);
    const told = pack({ commandCosts: true });
    act(told, 'a', 'command');
    act(told, 'a', 'endTurn');
    expect(value(told, summoned(told), 'action')).toBe(1);
  });

  it('vanishes when the spell ends, and drops out at 0 Hit Points', () => {
    const match = pack();
    const hound = summoned(match);
    act(match, 'a', 'dismiss');
    expect(fields(match, hound).defeated).toBe(true);
    const hit = pack();
    hurt(hit, summoned(hit), 20);
    expect(fields(hit, summoned(hit)).defeated).toBe(true);
  });

  it('takes its Hit Points, Armor Class and attack from the slot and the caster where the spell says so', () => {
    const match = party([spell('s', { form: 'summon', variants: ['hound-stats'], hpPerLevel: 10, acPerSlot: 1, casterAttack: true })], { b: { at: [8, 2] } }, called('s'));
    act(match, 'a', 'castSummon', { spell: 's', slot: 3, variant: 'hound-stats', to: cell(2, 1) });
    const hound = summoned(match);
    expect([fields(match, hound).hp, value(match, hound, 'armorClass'), value(match, hound, 'toHit')]).toEqual([31, 15, value(match, 'a', 'spellAttack')]);
  });
});

describe('changing shape', () => {
  const shift = (more: Record<string, unknown>, target: string, rolls: number[] = [], who: Parameters<typeof party>[1] = {}) => {
    const match = party([spell('s', { form: 'shape', concentration: true, save: 'wis', ...more })], who, { rolls, ...called('s') });
    act(match, 'a', 'castShape', { spell: 's', target });
    act(match, 'a', 'pickShape', { form: 'hound-stats' });
    return match;
  };

  it('takes the shape’s statistics, with its Hit Points as Temporary Hit Points', () => {
    const match = shift({}, 'c');
    expect([value(match, 'c', 'curSpeed'), fields(match, 'c').tempHp, value(match, 'c', "curAbility['int']"), value(match, 'c', 'canSpeak'), fields(match, 'c').hp]).toEqual([40, 11, 3, false, 22]);
  });

  it('is saved against by a creature that is not willing', () => {
    expect(value(shift({}, 'b', [20]), 'b', 'shaped')).toBe(false);
    expect(value(shift({}, 'b', [1]), 'b', 'shaped')).toBe(true);
  });

  it('is no higher in Challenge Rating than the creature, where the spell limits it', () => {
    const low = party([spell('s', { form: 'shape', concentration: true, save: 'wis', crLimit: true })], { c: { at: [2, 2], fields: { cr: '1/8' } } }, called('s'));
    act(low, 'a', 'castShape', { spell: 's', target: 'c' });
    expect([value(low, 'c', 'shaped'), works(low), low.request().options.some((option) => option.intent === 'pickShape')]).toEqual([false, [], false]);
  });

  it('ends with the spell, when the creature gets back its own shape and loses the Temporary Hit Points', () => {
    const match = shift({}, 'c');
    act(match, 'a', 'dismiss');
    expect([value(match, 'c', 'shaped'), value(match, 'c', 'curSpeed'), fields(match, 'c').tempHp]).toEqual([false, 30, 0]);
  });

  const numbers = (match: Match) => ['curSize', "curAbility['str']", "curAbility['int']", 'armorClass', 'curSpeed', 'canSpeak']
    .map((path) => value(match, 'c', path));
  const swings = (match: Match) => (until(match, 'c'), match.request().options.filter((o) => o.intent === 'attack').map((o) => (o.params as any).weapon));
  const armed = () => shift({ lasts: 3600 }, 'c', [], { c: { at: [2, 2], wields: ['club'] }, b: { at: [3, 2] } });

  it('gets back every number, its gear and its own Hit Points when the form ends, however it ends', () => {
    const before = party([], { c: { at: [2, 2], wields: ['club'] } });
    const match = armed();
    expect(numbers(match)).not.toEqual(numbers(before));
    // Its gear is merged into the form, so it attacks with none of it.
    expect(swings(match)).not.toContain('club');
    until(match, 'a');
    act(match, 'a', 'dismiss');
    expect([numbers(match), fields(match, 'c').hp, fields(match, 'c').tempHp]).toEqual([numbers(before), 22, 0]);
    expect(swings(match)).toContain('club');
    const hour = armed();
    rule(hour, 'a', 'advanceTime', { seconds: 3600 });
    const broken = armed();
    hurt(broken, 'a', 80);
    for (const ended of [hour, broken]) expect([numbers(ended), fields(ended, 'c').tempHp]).toEqual([numbers(before), 0]);
  });

  it('ends when its Temporary Hit Points run out, and the spell with it', () => {
    const match = shift({}, 'c');
    hurt(match, 'c', 12);
    expect([value(match, 'c', 'shaped'), fields(match, 'c').hp]).toEqual([false, 21]);
    until(match, 'c');
    until(match, 'a');
    expect(works(match)).toEqual([]);
  });
});

describe('light', () => {
  const dark = { rows: ['................', '................', '................'], legend: { '.': { terrain: 'open', light: 'dark' } } };
  const lightAt = (match: Match, x: number, y: number) => read(match, `lightOn(cell(${x}, ${y}, 0))`);

  it('is shed by a lit lamp that nobody holds, until it burns out', () => {
    const lamp = { id: 'lamp', kind: 'item', fields: { name: 'lamp', burns: true, lit: true, burnSeconds: 60, brightRadius: 10, dimRadius: 10 } };
    const match = party([], {}, { entities: [lamp], links: [{ rel: 'holds', from: 'a', to: 'lamp' }], space: { width: 16, height: 5, levels: 4 } });
    act(match, 'a', 'dropItem', { item: 'lamp' });
    expect(read(match, 'all.glow.map(g, g.reach)')).toEqual([20]);
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(read(match, 'all.glow.map(g, g.reach)')).toEqual([]);
  });

  it('is shed by a creature a spell makes a light, and by what is set down, and taken up again', () => {
    const match = party([spell('s', { sheds: 10, shedsDim: 10, lasts: 60, level: 0 })]);
    act(match, 'a', 'cast', { spell: 's', target: 'c' });
    expect([value(match, 'c', 'shineBright'), value(match, 'c', 'shineReach')]).toEqual([10, 20]);
    const lamp = { id: 'lamp', kind: 'item', fields: { name: 'lamp', burns: true, lit: true, burnSeconds: 600, brightRadius: 10, dimRadius: 10 } };
    const held = party([], {}, { entities: [lamp], links: [{ rel: 'holds', from: 'a', to: 'lamp' }] });
    act(held, 'a', 'dropItem', { item: 'lamp' });
    act(held, 'a', 'pickUp', { item: Object.keys(held.state.entities).find((id) => held.state.entities[id].kind === 'loose')! });
    expect([read(held, 'all.glow.map(g, g.reach)'), value(held, 'a', 'shineReach')]).toEqual([[], 20]);
  });
});

describe('the spells in content', () => {
  const content = readContent(registry, 'dnd-5e-2024');
  const from = (...ids: string[]) => ids.map((id) => { const { kind, fields } = content.entries.get(id)!; return { id, kind, fields: { ...fields } }; });
  const linked = (...ids: string[]) => ids.flatMap((id) => (content.entries.get(id)!.links ?? []).map((link) => ({ rel: link.rel, from: id, to: link.to })));
  /** A caster of level 9 who knows one spell from content, with what its stat blocks link to. */
  const knowing = (id: string, more: string[] = [], who: Parameters<typeof party>[1] = {}, rolls: number[] = []) => {
    // With the other effects a spell links to, which placing it would bring.
    const forms = (content.entries.get(id)!.links ?? []).filter((link) => link.rel === 'forms').map((link) => link.to as string);
    const ids = [id, ...more, ...forms];
    const symbol = { id: 'symbol', kind: 'item', fields: { name: 'symbol', holySymbol: true, price: 500 } };
    return party([], { ...who, a: { knows: [id], fields: { castsAs: 9, noMaterial: true } } },
      { rolls, entities: [...from(...ids), symbol], links: [...linked(...ids), { rel: 'holds', from: 'a', to: 'symbol' }] });
  };

  it('Bless takes a Holy Symbol worth 5 GP', () => {
    const offered = (price: number) => {
      const symbol = { id: 'symbol', kind: 'item', fields: { name: 'symbol', holySymbol: true, price } };
      const match = party([], { a: { knows: ['bless'], fields: { castsAs: 9, noMaterial: true } } },
        { entities: [...from('bless'), symbol], links: [...linked('bless'), { rel: 'holds', from: 'a', to: 'symbol' }] });
      match.advance();
      return match.request().options.some((o) => o.intent === 'cast' && o.params.spell === 'bless');
    };
    expect([offered(100), offered(500)]).toEqual([false, true]);
  });

  it('Light makes what its caster holds shine', () => {
    const match = knowing('light');
    act(match, 'a', 'cast', { spell: 'light', target: 'a' });
    expect([value(match, 'a', 'shineBright'), value(match, 'a', 'shineReach')]).toEqual([20, 40]);
  });

  it('Bless takes up to three, and Invisibility hides until its target attacks', () => {
    const blessed = knowing('bless');
    act(blessed, 'a', 'cast', { spell: 'bless', slot: 1, target: 'c' });
    act(blessed, 'a', 'aim', { target: 'a' });
    act(blessed, 'a', 'stopAiming');
    expect(['a', 'c'].map((id) => value(blessed, id, 'boons.size()'))).toEqual([1, 1]);
    const unseen = knowing('invisibility');
    act(unseen, 'a', 'cast', { spell: 'invisibility', slot: 2, target: 'c' });
    expect(has(unseen, 'c', 'invisible')).toBe(true);
  });

  it('Detect Magic is cast as a Ritual, and Fog Cloud fills a place with fog', () => {
    const rite = knowing('detect-magic');
    act(rite, 'a', 'beginCast', { spell: 'detect-magic', rite: true });
    expect(read(rite, 'all.ongoing.map(w, w.pending)')).toEqual([600]);
    const fog = knowing('fog-cloud');
    act(fog, 'a', 'castAt', { spell: 'fog-cloud', slot: 1, mark: 'b' });
    expect(read(fog, 'cellsWithin(cell(6, 2, 0), 5).exists(p, onMap(p) && cellAt(p).obscure == \'heavy\')')).toBe(true);
  });

  it('Animate Dead raises a Skeleton after a minute, which stays when the spell ends', () => {
    const match = knowing('animate-dead', ['skeleton-stats', 'skeleton-shortsword', 'skeleton-shortbow', 'zombie-stats', 'zombie-slam']);
    act(match, 'a', 'beginCast', { spell: 'animate-dead', slot: 3 });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    act(match, 'a', 'castSummon', { spell: 'animate-dead', variant: 'skeleton-stats', to: cell(2, 1) });
    const skeleton = Object.entries(match.state.entities).find(([, e]) => (e.fields as any).name === 'Skeleton' && e.kind === 'creature')![0];
    expect([fields(match, skeleton).hp, value(match, skeleton, 'armorClass')]).toEqual([13, 14]);
    rule(match, 'a', 'advanceTime', { seconds: 86400 });
    expect([fields(match, skeleton).defeated, fields(match, skeleton).side]).toEqual([false, 'uncontrolled']);
  });

  const raised = ['skeleton-stats', 'skeleton-shortsword', 'skeleton-shortbow', 'zombie-stats', 'zombie-slam'];
  const skeletons = (match: Match) => Object.entries(match.state.entities).filter(([, e]) => (e.fields as any).name === 'Skeleton' && e.kind === 'creature');
  const raise = (slot: number) => {
    const match = knowing('animate-dead', raised);
    act(match, 'a', 'beginCast', { spell: 'animate-dead', slot });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    act(match, 'a', 'castSummon', { spell: 'animate-dead', variant: 'skeleton-stats', to: cell(2, 1) });
    return match;
  };

  it('Animate Dead raises two more with each slot level above 3', () => {
    expect([skeletons(raise(3)).length, skeletons(raise(4)).length]).toEqual([1, 3]);
  });

  it('Animate Dead cast again keeps control for another day', () => {
    const match = raise(3);
    rule(match, 'a', 'advanceTime', { seconds: 80000 });
    // Its own turn, then the Skeleton's, which its seat plays too, and the others'.
    for (const seat of ['a', 'a', 'c', 'b']) act(match, seat, 'endTurn');
    act(match, 'a', 'beginCast', { spell: 'animate-dead', slot: 3 });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    act(match, 'a', 'reassertSummon', { spell: 'animate-dead' });
    rule(match, 'a', 'advanceTime', { seconds: 10000 });
    expect(fields(match, skeletons(match)[0]![0]).side).toBe('red');
  });

  it('Spirit Guardians surrounds its caster, and Polymorph turns a creature into a Wolf', () => {
    const aura = knowing('spirit-guardians', [], { b: { at: [4, 2] } }, [2, 2, 2, 1]);
    act(aura, 'a', 'castAt', { spell: 'spirit-guardians', mark: 'b' });
    for (let left = offers(aura); left.includes('include'); left = offers(aura)) {
      act(aura, 'a', 'include', { take: (aura.request().reports.aiming[0].fields.chosen as string[])[0] === 'b' });
    }
    const hurt = () => (value(aura, 'b', 'hpMax') as number) - fields(aura, 'b').hp;
    expect(hurt()).toBe(0);
    act(aura, 'a', 'endTurn');
    for (let seat = aura.advance()!.seat; seat !== 'b'; seat = aura.advance()!.seat) act(aura, seat, 'endTurn');
    act(aura, 'b', 'endTurn');
    expect(hurt()).toBe(6);
    const wolf = knowing('polymorph', ['deer-stats', 'deer-ram', 'wolf-stats', 'wolf-bite', 'lion-roar', 'lion-stats', 'lion-rend', 'croc-held', 'giant-crocodile-stats', 'croc-bite', 'croc-tail'], { c: { at: [2, 2], fields: { cr: '1' } } });
    act(wolf, 'a', 'castShape', { spell: 'polymorph', slot: 4, target: 'c' });
    act(wolf, 'a', 'pickShape', { form: 'wolf-stats' });
    expect([value(wolf, 'c', 'curSpeed'), fields(wolf, 'c').tempHp]).toEqual([40, 11]);
  });
});
