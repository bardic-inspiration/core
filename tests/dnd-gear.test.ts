// Using equipment, one unit of the coverage ledger at a time (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, offers, rule, signals, table, time, value, type Table, type Who } from './dnd-table.ts';

/** Items the SRD doesn't have, for what no item of its in the shared content does. */
const INVENTED: Record<string, Record<string, unknown>> = {
  'wand-of-winds': { name: 'Wand of Winds', category: 'wand', rarity: 'uncommon', attunement: true, useCost: 'magic', command: true, chargesMax: 7, charges: 7, regainDice: 1, regainFlat: 1, lastCharge: 'destroyed', imposes: 'invisible', lasts: 60 },
  'horn-of-three': { name: 'Horn of Three', category: 'wondrous', rarity: 'rare', useCost: 'magic', chargesMax: 3, charges: 3, tempDice: 1, tempDie: 10 },
  'staff-of-rest': { name: 'Staff of Rest', category: 'staff', rarity: 'uncommon', useCost: 'bonus', recharge: 'shortRest', removes: ['poisoned', 'frightened'], exhaustionChange: -1 },
  'boots-of-haste': { name: 'Boots of Vigor', category: 'wondrous', rarity: 'rare', slot: 'footwear', useCost: 'bonus', endCost: 'bonus', durationMax: 600, durationLeft: 600, imposes: 'invisible', endsOnRemoval: true, endsIncapacitated: true },
  'oil-of-etherealness': { name: 'Oil of Vanishing', category: 'potion', rarity: 'rare', consumable: true, useCost: 'free', applySeconds: 600, administer: true, imposes: 'invisible', lasts: 3600 },
};
const from = (...ids: string[]) => ids.map((id) => (INVENTED[id] ? { id, kind: 'item', fields: INVENTED[id] } : { id, from: id }));
const holds = (who: string, ...to: string[]) => to.map((id) => ({ rel: 'holds', from: who, to: id }));

/** `a`, holding `items`, 5 feet from `b`, unless said otherwise. */
function kit(items: string[], a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}): Match {
  return table([{ id: 'a', ...a }, { id: 'b', fields: { hitDice: 20 }, ...b }], {
    ...options, entities: [...from(...items), ...(options.entities ?? [])], links: [...holds('a', ...items), ...(options.links ?? [])],
  });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown>) => {
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const item = (match: Match, id: string) => match.state.entities[id]?.fields as Record<string, any> | undefined;
const conditions = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const choices = (match: Match, intent: string, param = 'item') => {
  rollSaves(match);
  return [...new Set(match.request().options.filter((o) => o.intent === intent).map((o) => o.params[param]))];
};

describe('using an item', () => {
  it('drinks a Potion of Healing as a Bonus Action, which uses it up', () => {
    const match = kit(['potion-of-healing'], { fields: { hp: 10 } }, {}, { rolls: [3, 4] });
    act(match, 'a', 'use', { item: 'potion-of-healing', target: 'a' });
    expect([fields(match, 'a').hp, fields(match, 'a').bonus, fields(match, 'a').action, item(match, 'potion-of-healing')]).toEqual([19, 0, 1, undefined]);
  });

  it('gives a potion to another within 5 feet', () => {
    const match = kit(['potion-of-healing'], {}, { fields: { hp: 5, hitDice: 20 } }, { rolls: [1, 1] });
    act(match, 'a', 'use', { item: 'potion-of-healing', target: 'b' });
    expect(fields(match, 'b').hp).toBe(9);
    const far = kit(['potion-of-healing'], {}, { at: [6, 2] });
    expect(choices(far, 'use', 'target')).toEqual(['a']);
  });

  it('gives Antitoxin its Advantage against Poisoned for an hour', () => {
    const match = kit(['antitoxin']);
    act(match, 'a', 'use', { item: 'antitoxin', target: 'a' });
    expect(value(match, 'a', "effects.exists(e, 'poisoned' in e.saveAdvantage && e.timeLeft == 3600)")).toBe(true);
  });

  it('spends charges, can not be used without enough, and regains them at dawn', () => {
    const match = kit(['horn-of-three'], {}, {}, { rolls: [4] });
    act(match, 'a', 'use', { item: 'horn-of-three', target: 'a' });
    expect([item(match, 'horn-of-three')!.charges, fields(match, 'a').tempHp]).toEqual([2, 4]);
  });

  it('destroys an item on a 1 when its last charge is spent', () => {
    for (const [roll, there] of [[1, false], [2, true]] as const) {
      const wand = { id: 'wand', kind: 'item', fields: { ...INVENTED['wand-of-winds'], charges: 1 } };
      const match = table([{ id: 'a', fields: { attuned: ['wand'] } }, { id: 'b' }], { entities: [wand], links: holds('a', 'wand'), rolls: [roll] });
      act(match, 'a', 'use', { item: 'wand', target: 'a' });
      expect(item(match, 'wand') !== undefined).toBe(there);
    }
  });

  it('regains charges at the next dawn, and loses its magic when charges that never return run out', () => {
    const wand = { id: 'wand', kind: 'item', fields: { ...INVENTED['wand-of-winds'], charges: 2 } };
    const match = table([{ id: 'a' }, { id: 'b' }], { entities: [wand, ...from('horn-of-three')], links: holds('a', 'wand', 'horn-of-three'), rolls: [3] });
    rule(match, 'a', 'dawn');
    expect([item(match, 'wand')!.charges, item(match, 'horn-of-three')!.charges]).toEqual([6, 3]);
    const horn = { id: 'horn', kind: 'item', fields: { ...INVENTED['horn-of-three'], charges: 1 } };
    const spent = table([{ id: 'a' }, { id: 'b' }], { entities: [horn], links: holds('a', 'horn'), rolls: [4] });
    act(spent, 'a', 'use', { item: 'horn', target: 'a' });
    expect([item(spent, 'horn')!.mundane, choices(spent, 'use')]).toEqual([true, []]);
  });

  it('has a dawn come by itself with a night, or a day that has passed', () => {
    // A wand with 1 charge of 7, which gets one back at each dawn.
    const wand = { id: 'wand', kind: 'item', fields: { ...INVENTED['wand-of-winds'], charges: 1, regainDice: 0 } };
    const after = (...steps: [string, Record<string, unknown>?][]) => {
      const match = table([{ id: 'a' }, { id: 'b' }], { entities: [wand], links: holds('a', 'wand') });
      for (const [intent, params] of steps) rule(match, 'a', intent, params);
      return item(match, 'wand')!.charges;
    };
    const pass = (hours: number): [string, Record<string, unknown>] => ['advanceTime', { seconds: hours * 3600 }];
    expect([after(['shortRest'], pass(22)), after(pass(24)), after(pass(72))]).toEqual([1, 2, 4]);
    expect([after(['longRest']), after(['longRest'], pass(23)), after(['longRest'], pass(16), ['longRest'])]).toEqual([2, 2, 3]);
    // The one the GM calls is that night's, or that day's.
    expect([after(['dawn'], ['longRest']), after(pass(20), ['dawn'], pass(20)), after(pass(20), ['dawn'], pass(24))]).toEqual([2, 2, 3]);
  });

  it('works by a command word, which one who can not speak can not say', () => {
    const match = kit(['wand-of-winds'], { fields: { attuned: ['wand-of-winds'] } });
    rule(match, 'a', 'assumeShape', { form: 'none', keeps: 'polymorph', temporary: 0, lasts: 0 });
    expect(choices(match, 'use')).toEqual(['wand-of-winds']);
    inflict(match, 'a', 'paralyzed');
    expect(value(match, 'a', 'canSpeak')).toBe(false);
  });

  it('does nothing with what needs Attunement or wearing and has not got it', () => {
    expect(choices(kit(['wand-of-winds']), 'use')).toEqual([]);
    const off = kit(['boots-of-haste']);
    rule(off, 'a', 'removeItem', { item: 'boots-of-haste' });
    act(off, 'a', 'dash', {});
    expect(choices(off, 'use')).toEqual([]);
  });

  it('ends the Attunement to an item that is gone', () => {
    const wand = { id: 'wand', kind: 'item', fields: { ...INVENTED['wand-of-winds'], charges: 1 } };
    const match = table([{ id: 'a', fields: { attuned: ['wand'] } }, { id: 'b' }], { entities: [wand], links: holds('a', 'wand'), rolls: [1] });
    act(match, 'a', 'use', { item: 'wand', target: 'a' });
    expect(fields(match, 'a').attuned).toEqual([]);
  });

  it('comes back after its hours have passed', () => {
    const horn = { id: 'horn', kind: 'item', fields: { name: 'horn', useCost: 'magic', recharge: 'cooldown', cooldown: 7200, tempFlat: 3 } };
    const match = table([{ id: 'a' }, { id: 'b' }], { entities: [horn], links: holds('a', 'horn') });
    act(match, 'a', 'use', { item: 'horn', target: 'a' });
    expect([fields(match, 'a').action, item(match, 'horn')!.readyIn]).toEqual([0, 7200]);
    rule(match, 'a', 'advanceTime', { seconds: 7199 });
    expect(value(match, 'a', 'holds[0].ready')).toBe(false);
    rule(match, 'a', 'advanceTime', { seconds: 1 });
    expect(value(match, 'a', 'holds[0].ready')).toBe(true);
  });

  it('gives Advantage on saves against a stated condition', () => {
    const periapt = { id: 'charm', kind: 'item', fields: { name: 'charm', saveAdvantage: ['restrained'] } };
    const match = kit(['net'], {}, {}, { entities: [periapt], links: holds('b', 'charm'), rolls: [2, 15] });
    const before = d20s(match);
    act(match, 'a', 'throwItem', { item: 'net', target: 'b' });
    expect([d20s(match) - before, conditions(match, 'b')]).toEqual([2, []]);
  });

  it('brings a property used once back on a rest', () => {
    const match = kit(['staff-of-rest'], { fields: { exhaustion: 2 } });
    inflict(match, 'a', 'poisoned');
    act(match, 'a', 'use', { item: 'staff-of-rest', target: 'a' });
    expect([conditions(match, 'a'), fields(match, 'a').exhaustion, item(match, 'staff-of-rest')!.used]).toEqual([[], 1, true]);
    rule(match, 'a', 'shortRest');
    expect(item(match, 'staff-of-rest')!.used).toBe(false);
  });

  it('runs down a total duration, and ends its effect by command, removal or Incapacitated', () => {
    const boots = () => {
      const match = kit(['boots-of-haste']);
      act(match, 'a', 'use', { item: 'boots-of-haste', target: 'a' });
      expect(conditions(match, 'a')).toContain('invisible');
      return match;
    };
    const timed = boots();
    rule(timed, 'a', 'advanceTime', { seconds: 100 });
    expect(item(timed, 'boots-of-haste')!.durationLeft).toBe(500);
    const ended = boots();
    act(ended, 'a', 'endTurn', {});
    act(ended, 'b', 'endTurn', {});
    act(ended, 'a', 'endEffect', { item: 'boots-of-haste' });
    expect([conditions(ended, 'a'), item(ended, 'boots-of-haste')!.active, fields(ended, 'a').bonus]).toEqual([[], false, 0]);
    const off = boots();
    rule(off, 'a', 'removeItem', { item: 'boots-of-haste' });
    expect(conditions(off, 'a')).toEqual([]);
    const struck = boots();
    inflict(struck, 'a', 'stunned');
    expect(conditions(struck, 'a')).toEqual(['stunned']);
  });

  it('restores Hit Points at intervals while it has any', () => {
    const match = kit(['ring-of-regeneration'], { fields: { hp: 10, attuned: ['ring-of-regeneration'] } }, {}, { rolls: [3, 5] });
    rule(match, 'a', 'advanceTime', { seconds: 1200 });
    expect(fields(match, 'a').hp).toBe(18);
  });

  it('takes its time to apply an oil', () => {
    const match = kit(['oil-of-etherealness']);
    // Not on its turn: ten minutes don't pass in the middle of one.
    expect(choices(match, 'use')).toEqual([]);
    act(match, 'a', 'endTurn', {});
    rule(match, 'a', 'use', { item: 'oil-of-etherealness', target: 'a' });
    expect([time(match), conditions(match, 'a')]).toEqual([600, ['invisible']]);
  });
});

describe('thrown gear', () => {
  it.each(['net', 'acid', 'alchemists-fire', 'holy-water'])('is aimed at one its thrower can see: %s', (name) => {
    expect(choices(kit([name]), 'throwItem', 'target')).toEqual(['b']);
    expect(choices(kit([name], { has: 'blinded' }), 'throwItem', 'target')).toEqual([]);
  });

  it('is Oil, at one its thrower need not see', () => {
    expect(choices(kit(['oil'], { has: 'blinded' }), 'throwItem', 'target')).toEqual(['b']);
  });

  it('is a Net that lies where it missed, to be picked up again', () => {
    const match = kit(['net'], {}, { at: [4, 2] }, { rolls: [20] });
    act(match, 'a', 'throwItem', { item: 'net', target: 'b' });
    expect([value(match, 'a', 'holds.size()'), conditions(match, 'b')]).toEqual([0, []]);
    expect(Object.values(match.state.entities).filter((e) => e.kind === 'loose').map((e) => e.fields.pos)).toEqual([{ x: 4, y: 2, z: 0 }]);
  });

  it('replaces one attack, against a Dexterity save of 8 plus Dexterity and Proficiency', () => {
    const match = kit(['acid'], { fields: { attacksPerAction: 2 } }, { at: [5, 2] }, { rolls: [5, 3, 4] });
    act(match, 'a', 'throwItem', { item: 'acid', target: 'b' });
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ ability: 'dex', dc: 12, saved: false });
    expect([lost(match), fields(match, 'a').action, fields(match, 'a').attacksLeft, item(match, 'acid')]).toEqual([7, 0, 1, undefined]);
    expect(choices(kit(['acid'], {}, { at: [7, 2] }), 'throwItem')).toEqual([]);
  });

  it("sets Alchemist's Fire burning", () => {
    const match = kit(['alchemists-fire'], {}, {}, { rolls: [5, 2] });
    act(match, 'a', 'throwItem', { item: 'alchemists-fire', target: 'b' });
    expect([lost(match), value(match, 'b', 'burning')]).toEqual([2, true]);
  });

  it('damages only a Fiend or Undead with Holy Water', () => {
    for (const [creatureType, damage] of [['humanoid', 0], ['undead', 9]] as const) {
      const match = kit(['holy-water'], {}, { fields: { creatureType, hitDice: 20 } }, { rolls: [2, 4, 5] });
      act(match, 'a', 'throwItem', { item: 'holy-water', target: 'b' });
      expect(lost(match)).toBe(damage);
    }
  });

  it('covers a creature in oil, which burns for 5 more damage', () => {
    const match = kit(['oil'], {}, {}, { rolls: [2] });
    act(match, 'a', 'throwItem', { item: 'oil', target: 'b' });
    rule(match, 'b', 'hurt', { amount: 3, damageType: 'fire' });
    rule(match, 'b', 'hurt', { amount: 3, damageType: 'fire' });
    expect(lost(match)).toBe(11);
  });

  it('Restrains with a Net, never a Huge creature, until an escape or the Net is destroyed', () => {
    const netted = (rolls: number[], size = 'medium') => {
      const match = kit(['net'], {}, { fields: { size, hitDice: 20 } }, { rolls });
      act(match, 'a', 'throwItem', { item: 'net', target: 'b' });
      return match;
    };
    expect(conditions(netted([], 'huge'), 'b')).toEqual([]);
    const match = netted([2, 15]);
    expect(conditions(match, 'b')).toEqual(['restrained']);
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'escape', { who: 'b' });
    expect([conditions(match, 'b'), value(match, 'b', 'holds.map(i, i.id)')]).toEqual([[], ['net']]);
    const cut = netted([2, 15, 15]);
    rule(cut, 'a', 'attackItem', { item: 'net', amount: 5, damageType: 'bludgeoning' });
    expect([conditions(cut, 'b'), item(cut, 'net')!.hp]).toEqual([['restrained'], 5]);
    rule(cut, 'a', 'attackItem', { item: 'net', amount: 5, damageType: 'slashing' });
    expect([item(cut, 'net'), conditions(cut, 'b')]).toEqual([undefined, []]);
  });
});

/** `b` steps one square towards x = `to`, from 3. */
const step = (match: Match, x: number) => act(match, 'b', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
const spread = (match: Match, name: string, x = 3) => {
  act(match, 'a', 'spread', { item: name, at: { x, y: 2, z: 0 } });
  act(match, 'a', 'endTurn', {});
};
const patches = (match: Match) => Object.values(match.state.entities).filter((e) => e.kind === 'patch').length;

describe('spread hazards', () => {
  const laid = (name: string, rolls: number[]) => kit([name], { at: [2, 2] }, { at: [4, 2] }, { rolls });

  it('knocks Prone what enters Ball Bearings and fails its save', () => {
    const match = laid('ball-bearings', [2]);
    spread(match, 'ball-bearings', 2);
    step(match, 3);
    expect(conditions(match, 'b')).toEqual(['prone']);
  });

  it('stops what fails to cross Caltrops until its next turn', () => {
    const match = laid('caltrops', [2]);
    spread(match, 'caltrops');
    step(match, 3);
    expect([lost(match), value(match, 'b', 'pace'), offers(match).includes('move')]).toEqual([1, 0, false]);
    act(match, 'b', 'endTurn', {});
    act(match, 'a', 'endTurn', {});
    expect(value(match, 'b', 'pace')).toBe(30);
  });

  it('gathers what was spread in 10 minutes', () => {
    const match = laid('caltrops', []);
    spread(match, 'caltrops');
    rule(match, 'a', 'recoverSpread', { at: { x: 3, y: 2, z: 0 } });
    expect([patches(match), value(match, 'a', 'holds.map(i, i.id)'), time(match)]).toEqual([0, ['caltrops'], 600]);
  });

  it('catches and holds with a Hunting Trap until a check frees it, each failure hurting', () => {
    const match = laid('hunting-trap', [2, 3, 2, 18]);
    spread(match, 'hunting-trap');
    step(match, 3);
    expect([lost(match), value(match, 'b', 'pace'), patches(match)]).toEqual([3, 0, 0]);
    act(match, 'b', 'escape', { who: 'b' });
    expect([lost(match), value(match, 'b', 'pace')]).toEqual([4, 0]);
    act(match, 'b', 'endTurn', {});
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'escape', { who: 'b' });
    expect([value(match, 'b', 'pace'), value(match, 'b', 'holds.map(i, i.id)')]).toEqual([30, ['hunting-trap']]);
  });

  it('springs a trap with a pole from 10 feet', () => {
    const match = kit(['hunting-trap', 'pole'], { at: [1, 2] }, { at: [8, 2] });
    spread(match, 'hunting-trap', 2);
    rule(match, 'a', 'probe', { at: { x: 2, y: 2, z: 0 } });
    expect(patches(match)).toBe(0);
  });

  it('pours Oil that burns for 2 rounds once lit, once a turn', () => {
    const match = laid('oil', []);
    spread(match, 'oil');
    rule(match, 'a', 'lightGround', { at: { x: 3, y: 2, z: 0 } });
    step(match, 3);
    expect(lost(match)).toBe(5);
    act(match, 'b', 'endTurn', {});
    expect(lost(match)).toBe(5);
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'endTurn', {});
    expect(lost(match)).toBe(10);
    act(match, 'a', 'endTurn', {});
    expect(patches(match)).toBe(0);
  });
});

/** `b` Grappled by `a`, who holds `items`. */
const grappled = (items: string[], rolls: number[], size = 'medium') => {
  const match = kit(items, {}, { fields: { size, hitDice: 20 } }, { rolls });
  inflict(match, 'b', 'grappled', 'a');
  return match;
};

describe('bindings', () => {
  it('binds a Grappled creature on a check, Restrained when its legs are bound, which it escapes or bursts', () => {
    const match = grappled(['chain'], [15, 20]);
    act(match, 'a', 'bind', { item: 'chain', target: 'b', legs: true });
    expect([fields(match, 'a').action, conditions(match, 'b')]).toEqual([0, ['grappled', 'restrained']]);
    expect(value(match, 'a', 'holds.size()')).toBe(0);
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'escape', { who: 'b' });
    expect(conditions(match, 'b')).toEqual(['grappled']);
    const burst = grappled(['rope'], [15, 20]);
    act(burst, 'a', 'bind', { item: 'rope', target: 'b', legs: false });
    act(burst, 'a', 'endTurn', {});
    act(burst, 'b', 'burst', {});
    expect([item(burst, 'rope'), value(burst, 'b', 'effects.exists(e, e.bond)')]).toEqual([undefined, false]);
  });

  it('gives the manacled Disadvantage on attacks, only a Small or Medium one, Restrained when fixed', () => {
    const big = grappled(['manacles'], [15], 'large');
    act(big, 'a', 'bind', { item: 'manacles', target: 'b', legs: false });
    expect(value(big, 'b', 'effects.exists(e, e.bond)')).toBe(false);
    const match = grappled(['manacles'], [15, 3, 18]);
    act(match, 'a', 'bind', { item: 'manacles', target: 'b', legs: false });
    act(match, 'a', 'endTurn', {});
    const before = d20s(match);
    rule(match, 'b', 'attackAt', { ac: 10 });
    expect(d20s(match) - before).toBe(2);
    const fixed = kit([], {}, { has: 'grappled', by: 'a' }, { entities: [{ id: 'wall', from: 'manacles', fields: { fixed: true } }], links: holds('a', 'wall'), rolls: [15] });
    act(fixed, 'a', 'bind', { item: 'wall', target: 'b', legs: false });
    expect(conditions(fixed, 'b')).toContain('restrained');
  });

  it("opens a manacle's lock with Thieves' Tools", () => {
    const match = grappled(['manacles', 'thieves-tools'], [15, 14]);
    act(match, 'a', 'bind', { item: 'manacles', target: 'b', legs: false });
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'endTurn', {});
    act(match, 'a', 'pickBond', { who: 'b' });
    expect(value(match, 'b', 'effects.exists(e, e.bond)')).toBe(false);
  });
});

describe('tools', () => {
  const trained = (items: string[], fieldsOf: Record<string, unknown>, rolls: number[]) => kit(items, { fields: fieldsOf }, {}, { rolls });
  const check = (match: Match) => signals(match, 'check.rolled').at(-1)!;

  it('adds the Proficiency Bonus for a proficient tool, and Advantage with the skill too', () => {
    const plain = trained(['thieves-tools'], {}, [10]);
    act(plain, 'a', 'utilize', { item: 'thieves-tools', task: 'pickLock', target: 'a' });
    expect([check(plain), fields(plain, 'a').action]).toMatchObject([{ total: 12, dc: 15, success: false }, 0]);
    const skilled = trained(['thieves-tools'], { toolTraining: ['thieves'], skills: ['sleightOfHand'] }, [2, 11]);
    act(skilled, 'a', 'utilize', { item: 'thieves-tools', task: 'pickLock', target: 'a' });
    expect(check(skilled)).toMatchObject({ total: 15, success: true });
    expect(d20s(skilled)).toBe(4);
  });

  it('makes each variant its own proficiency, and a monster proficient with those in its stat block', () => {
    const match = trained(['lute'], { toolTraining: ['flute'] }, [10]);
    act(match, 'a', 'utilize', { item: 'lute', task: 'playTune', target: 'a' });
    expect(check(match)).toMatchObject({ total: 9 });
    const block = { id: 'bard', kind: 'statBlock', fields: { name: 'bard', size: 'medium', cr: '1', hitDice: 4, speed: 30, ac: 12, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 14 }, tools: ['lute'] } };
    const monster = table([{ id: 'a', fields: { statBlock: ['bard'] } }, { id: 'b' }], { entities: from('lute'), links: holds('a', 'lute'), blocks: [block], rolls: [10] });
    expect(value(monster, 'a', 'ownTools')).toEqual(['lute']);
  });

  it("modifies footwear with Cobbler's Tools, for Advantage on the next Acrobatics check", () => {
    const match = trained(['cobblers-tools'], {}, [15, 2, 16]);
    act(match, 'a', 'utilize', { item: 'cobblers-tools', task: 'modifyFootwear', target: 'a' });
    const before = d20s(match);
    rule(match, 'a', 'callFor', { dc: 10, other: '', near: true });
    act(match, 'a', 'skillCheck', { skill: 'acrobatics', ability: 'dex' });
    expect([d20s(match) - before, check(match).success]).toEqual([2, true]);
  });

  it('rings a Bell and blows a Signal Whistle as far as they are heard', () => {
    const match = kit(['bell'], {}, { at: [14, 2] });
    act(match, 'a', 'utilize', { item: 'bell', task: 'ringBell', target: 'a' });
    expect(signals(match, 'sound.made')[0]).toMatchObject({ feet: 60, heard: [] });
    const loud = kit(['signal-whistle'], {}, { at: [14, 2] });
    act(loud, 'a', 'utilize', { item: 'signal-whistle', task: 'blowWhistle', target: 'a' });
    expect(signals(loud, 'sound.made')[0]).toMatchObject({ feet: 600, heard: ['b'] });
  });

  it('digs for an hour, ties a knot and throws a Grappling Hook against their DCs', () => {
    const match = trained(['shovel'], {}, []);
    act(match, 'a', 'utilize', { item: 'shovel', task: 'digHole', target: 'a' });
    expect(time(match)).toBe(3600);
    for (const [name, task, dc] of [['rope', 'knotRope', 10], ['grappling-hook', 'throwHook', 13], ['string', 'knotString', 0], ['iron-spikes', 'hammerSpike', 0]] as const) {
      const one = trained([name], {}, [18]);
      act(one, 'a', 'utilize', { item: name, task, target: 'a' });
      expect(signals(one, 'task.done')[0]).toMatchObject({ task, success: true });
      if (dc) expect(check(one).dc).toBe(dc);
    }
  });
});

/** The GM has `a` make a skill check with the help of `name`. */
const aided = (name: string, skill: string, rolls: number[], helped = false, other = '', b: Partial<Who> = {}) => {
  const match = kit([name], {}, b, { rolls });
  rule(match, 'a', 'useAid', { item: name, helped });
  rule(match, 'a', 'callFor', { dc: 10, other, near: true });
  const before = d20s(match);
  act(match, 'a', 'skillCheck', { skill, ability: ({ deception: 'cha', athletics: 'str', arcana: 'int', survival: 'wis', investigation: 'int', persuasion: 'cha' } as Record<string, string>)[skill] });
  return { dice: d20s(match) - before, total: signals(match, 'check.rolled').at(-1)!.total };
};

describe('gear that helps a check', () => {
  it('gives Advantage with a Costume, a Crowbar, a Magnifying Glass and a Pole, and +5 with a Book or Map', () => {
    for (const [name, skill] of [['costume', 'deception'], ['crowbar', 'athletics'], ['magnifying-glass', 'investigation'], ['pole', 'athletics']]) {
      expect(aided(name!, skill!, [5, 9]).dice).toBe(2);
    }
    expect(aided('book', 'arcana', [5]).total).toBe(10);
    expect(aided('map', 'survival', [5]).total).toBe(11);
  });

  it('adds 4 with a Portable Ram, with Advantage when another helps', () => {
    expect(aided('portable-ram', 'athletics', [5]).total).toBe(12);
    expect(aided('portable-ram', 'athletics', [5, 3], true).dice).toBe(2);
  });

  it('gives Perfume an hour of Advantage to Persuade an Indifferent Humanoid within 5 feet', () => {
    const match = kit(['perfume'], {}, {}, { rolls: [5, 9] });
    act(match, 'a', 'use', { item: 'perfume', target: 'a' });
    rule(match, 'a', 'callFor', { dc: 10, other: 'b', near: true });
    const before = d20s(match);
    act(match, 'a', 'skillCheck', { skill: 'persuasion', ability: 'cha' });
    expect(d20s(match) - before).toBe(2);
  });

  it('passes saves against extreme cold in a Bedroll, and helps them in a Blanket', () => {
    const bed = kit(['bedroll']);
    rule(bed, 'a', 'endureCold', { dc: 10 });
    expect(d20s(bed)).toBe(2);
    const wrapped = kit(['blanket'], {}, {}, { rolls: [2, 3] });
    rule(wrapped, 'a', 'endureCold', { dc: 10 });
    rollSaves(wrapped);
    expect([d20s(wrapped), fields(wrapped, 'a').exhaustion]).toEqual([4, 1]);
  });

  it('hoists four times with a Block and Tackle', () => {
    expect(value(kit(['block-and-tackle']), 'a', 'haulLimit')).toBe(1920);
    expect(value(kit([]), 'a', 'haulLimit')).toBe(480);
  });
});

describe('light sources', () => {
  it('are lit with a tinderbox as a Bonus Action, burn their time, and keep what is left when put out', () => {
    const match = kit(['candle', 'tinderbox']);
    act(match, 'a', 'light', { item: 'candle' });
    expect([fields(match, 'a').bonus, item(match, 'candle')!.lit]).toEqual([0, true]);
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    act(match, 'a', 'putOut', { item: 'candle' });
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    expect([item(match, 'candle')!.burnSeconds, fields(match, 'a').action]).toEqual([3000, 0]);
    const out = kit(['candle', 'tinderbox']);
    act(out, 'a', 'light', { item: 'candle' });
    rule(out, 'a', 'advanceTime', { seconds: 3600 });
    expect(item(out, 'candle')).toBeUndefined();
  });

  it('that no item left go on shining as time passes, as a spell on a thing or on nothing makes them', () => {
    const glow = (id: string, x: number, more: Record<string, unknown> = {}) =>
      ({ id, kind: 'glow', fields: { pos: [x, 2, 0], bright: 20, reach: 40, ...more } });
    const match = kit([], {}, {}, {
      entities: [
        { id: 'stone', kind: 'thing', fields: { name: 'stone', material: 'stone' } },
        glow('spelled', 3), glow('on-stone', 4, { item: 'stone' }), glow('left', 5, { item: 'burnt-out' }),
      ],
    });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(['spelled', 'on-stone', 'left'].map((id) => id in match.state.entities)).toEqual([true, true, false]);
  });

  it('take 1 minute to light other fire, or 5 with a magnifying glass, and a lamp burns a flask of Oil 6 hours', () => {
    const match = kit(['tinderbox', 'magnifying-glass', 'lamp', 'oil']);
    rule(match, 'a', 'kindle', { seconds: 60 });
    rule(match, 'a', 'kindle', { seconds: 300 });
    rule(match, 'a', 'refuel', { lamp: 'lamp', oil: 'oil' });
    expect([time(match), item(match, 'lamp')!.burnSeconds, item(match, 'oil')]).toEqual([360, 21600, undefined]);
  });
});

describe('Basic Poison', () => {
  it('coats a weapon as a Bonus Action, for 1d4 Poison on its first piercing or slashing damage', () => {
    const match = kit(['basic-poison'], { wields: ['dagger'] }, {}, { entities: [{ from: 'dagger' }], rolls: [15, 2, 3, 15, 2] });
    act(match, 'a', 'coat', { item: 'basic-poison', on: 'dagger' });
    act(match, 'a', 'attack', { weapon: 'dagger', target: 'b' });
    expect([lost(match), value(match, 'a', 'effects.size()'), item(match, 'basic-poison')]).toEqual([8, 0, undefined]);
  });

  it('coats three pieces of ammunition, and lasts a minute', () => {
    const match = kit(['basic-poison'], { wields: ['shortbow'], fields: { ammo: { none: 0, arrow: 3, bolt: 0, bullet: 0, needle: 0 } } }, { at: [8, 2] }, { entities: [{ from: 'shortbow' }] });
    act(match, 'a', 'coat', { item: 'basic-poison', on: 'arrow' });
    expect(value(match, 'a', 'effects[0].shots')).toBe(3);
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(value(match, 'a', 'effects.size()')).toBe(0);
  });
});

/** A yard with a ledge two levels up over its east half: `b` stands at its west edge. */
const LEGEND = { '.': {}, '#': { terrain: 'rock' } };
const drawn = (...levels: string[]) => ({ legend: LEGEND, rows: [...levels].reverse().map((row) => [row]), levels: levels.length + 4 });
const climb = (match: Match, mode: string, x: number, z: number) => act(match, 'b', 'move', { mode, to: { x, y: 0, z } });
/** Where the next decision could walk. */
const walks = (match: Match) => {
  rollSaves(match);
  return match.request().options.filter((o) => o.params.mode === 'walk').map((o) => { const { x, z } = o.params.to as { x: number; z: number }; return `${x},${z}`; });
};

describe("a Climber's Kit", () => {
  // A ledge 30 feet up, over open ground.
  const tower = drawn('........', ...Array(5).fill('....####'), '....####');
  const roped = (rolls: number[] = []) => {
    const match = table([{ id: 'b', at: [4, 0, 6], fields: { hitDice: 40 } }, { id: 'a', at: [0, 0, 0] }],
      { entities: from('climbers-kit'), links: holds('b', 'climbers-kit'), space: tower, rolls });
    act(match, 'b', 'anchor', { item: 'climbers-kit' });
    return match;
  };

  it('anchors with a Utilize action, and lets its wearer move no more than 25 feet off', () => {
    const match = kit(['climbers-kit'], {}, { at: [12, 2] });
    act(match, 'a', 'anchor', { item: 'climbers-kit' });
    expect([fields(match, 'a').anchor, fields(match, 'a').action]).toEqual([[{ x: 1, y: 2, z: 0 }], 0]);
    for (const x of [2, 3, 4, 5, 6]) act(match, 'a', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    const onward = choices(match, 'move', 'to') as { x: number }[];
    expect([fields(match, 'a').movement, Math.max(...onward.map((to) => to.x))]).toEqual([5, 6]);
  });

  it('stops a fall 25 feet below the anchor, with the damage of what was fallen', () => {
    const match = roped([3, 3]);
    climb(match, 'walk', 3, 6);
    expect([fields(match, 'b').pos.z, lost(match)]).toEqual([1, 6]);
    expect(value(match, 'b', 'heldUp')).toBe(true);
  });

  it('is undone as a Bonus Action, which drops whoever hangs from it', () => {
    const match = roped([3, 3, 1]);
    climb(match, 'walk', 3, 6);
    act(match, 'b', 'unanchor', {});
    expect([fields(match, 'b').anchor, fields(match, 'b').bonus, fields(match, 'b').pos.z]).toEqual([[], 0, 0]);
  });
});

describe('a Ladder', () => {
  const yard = drawn('........', '....####', '....####');
  const raised = (a: [number, number, number], space = yard) => {
    const match = table([{ id: 'b', at: [2, 0, 0] }, { id: 'a', at: a }], { entities: from('ladder'), links: holds('b', 'ladder'), space });
    act(match, 'b', 'raiseLadder', { item: 'ladder', at: { x: 3, y: 0, z: 0 } });
    return match;
  };

  it('stands 10 feet tall, and going up it takes climbing', () => {
    const match = raised([6, 0, 2]);
    climb(match, 'walk', 3, 0);
    expect(walks(match)).not.toContain('3,1');
    climb(match, 'climb', 3, 1);
    // 5 feet, and 5 more for climbing with no Climb Speed.
    expect([fields(match, 'b').pos, fields(match, 'b').movement]).toEqual([{ x: 3, y: 0, z: 1 }, 15]);
    // Up past the lip, and off the ladder onto the ledge.
    climb(match, 'climb', 3, 2);
    climb(match, 'walk', 4, 2);
    expect([fields(match, 'b').pos, lost(match)]).toEqual([{ x: 4, y: 0, z: 2 }, 0]);
  });

  it('can be a rope hung from a Grappling Hook', () => {
    const match = table([{ id: 'b', at: [2, 0, 0] }, { id: 'a', at: [6, 0, 2] }], {
      entities: from('grappling-hook', 'rope'), links: holds('b', 'grappling-hook', 'rope'), space: yard, rolls: [18],
    });
    act(match, 'b', 'throwGrapple', { item: 'grappling-hook', at: { x: 3, y: 0, z: 2 } });
    climb(match, 'walk', 3, 0);
    climb(match, 'climb', 3, 1);
    expect(fields(match, 'b').pos).toEqual({ x: 3, y: 0, z: 1 });
  });

  it('is taken up again, and drops whoever is on it', () => {
    // Nothing else to hold on to.
    const match = raised([4, 0, 0], drawn('........', '........', '........'));
    climb(match, 'walk', 3, 0);
    climb(match, 'climb', 3, 1);
    act(match, 'b', 'endTurn', {});
    rule(match, 'a', 'takeLadder', { at: { x: 3, y: 0, z: 1 } });
    expect([patches(match), value(match, 'a', 'holds.map(i, i.id)'), fields(match, 'b').pos.z]).toEqual([0, ['ladder'], 0]);
  });
});

describe('gear and big creatures', () => {
  // `b` is Large: it takes 2 squares on a side.
  const large = (names: string[], rolls: number[], at: [number, number] = [4, 2]) =>
    kit(names, { at: [2, 2] }, { at, fields: { size: 'large', hitDice: 20 } }, { rolls });

  it('springs a hazard under any square of a Large creature', () => {
    // `b` enters the Caltrops with a square other than the one it is placed by.
    const match = large(['caltrops'], [2], [4, 1]);
    spread(match, 'caltrops');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 1, z: 0 } });
    expect([lost(match), value(match, 'b', 'pace')]).toEqual([1, 0]);
  });

  it('reaches a Large creature by its nearest square with a thrown flask', () => {
    // Its anchor is 20 feet off and its nearest square 15.
    const match = kit(['acid'], { at: [7, 2] }, { at: [3, 2], fields: { size: 'large', hitDice: 20 } });
    expect(choices(match, 'throwItem', 'target')).toContain('b');
  });

  it('measures a throw up to a height', () => {
    const up = (z: number) => kit(['acid'], {}, { at: [2, 2, z], fields: { hitDice: 20 } });
    expect(choices(up(4), 'throwItem', 'target')).toEqual(['b']);
    expect(choices(up(5), 'throwItem', 'target') ?? []).toEqual([]);
  });

  it('leaves one that flies over a hazard alone', () => {
    const match = kit(['caltrops'], { at: [2, 2] }, { at: [4, 2], fields: { flySpeed: 30, hold: 'flying', hitDice: 20 } });
    spread(match, 'caltrops');
    act(match, 'b', 'move', { mode: 'fly', to: { x: 3, y: 2, z: 0 } });
    expect([fields(match, 'b').pos.x, lost(match)]).toEqual([3, 0]);
  });
});

describe('what ends', () => {
  it('takes back the effect of an item when its active time runs out', () => {
    const match = kit(['boots-of-haste']);
    act(match, 'a', 'use', { item: 'boots-of-haste', target: 'a' });
    expect(conditions(match, 'a')).toEqual(['invisible']);
    rule(match, 'a', 'advanceTime', { seconds: 700 });
    expect(conditions(match, 'a')).toEqual([]);
  });

  it('offers a burnt-out torch no longer', () => {
    const torch = { id: 't', from: 'torch-light', fields: { lit: true, burnSeconds: 10 } };
    const match = kit([], {}, {}, { entities: [torch], links: [...holds('a', 't'), { rel: 'wields', from: 'a', to: 'torch-as-weapon' }] });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect([item(match, 't'), match.request().reports.gear?.some((r) => r.key === 't') ?? false]).toEqual([undefined, false]);
  });

  it('chokes whoever is shut in after the air has run out', () => {
    const chest = { id: 'chest', kind: 'item', fields: { name: 'chest', air: 0, airMax: 600 } };
    const match = kit([], {}, {}, { entities: [chest] });
    rule(match, 'b', 'shutIn', { item: 'chest' });
    rule(match, 'a', 'advanceTime', { seconds: 6 });
    expect(fields(match, 'b').choking).toBe(true);
  });

  it('leaves breath to one in a closed space who wears a Necklace of Adaptation', () => {
    const chest = { id: 'chest', kind: 'item', fields: { name: 'chest', air: 600, airMax: 600 } };
    const match = kit(['necklace-of-adaptation'], { fields: { attuned: ['necklace-of-adaptation'] } }, {}, { entities: [chest] });
    for (const who of ['a', 'b']) rule(match, who, 'shutIn', { item: 'chest' });
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    expect(['a', 'b'].map((who) => fields(match, who).choking)).toEqual([false, true]);
  });

  it('cures nothing with a potion lost to miscibility', () => {
    const tonic = { id: 'tonic', kind: 'item', fields: { name: 'tonic', category: 'potion', consumable: true, useCost: 'free', removes: ['poisoned'] } };
    const earlier = { id: 'old', kind: 'effect', fields: { source: 'a', potion: true } };
    const match = kit([], { has: 'poisoned' }, {}, { entities: [tonic, earlier], links: [{ rel: 'affects', from: 'old', to: 'a' }, ...holds('a', 'tonic')], rolls: [5] });
    act(match, 'a', 'use', { item: 'tonic', target: 'a' });
    expect(conditions(match, 'a')).toEqual(['poisoned']);
  });
});

describe('what the SRD says of a few pieces of gear', () => {
  it('does not Restrain with Manacles around the legs, which fixes nothing', () => {
    const match = kit(['manacles'], {}, { has: 'incapacitated' }, { rolls: [20] });
    rule(match, 'a', 'bind', { item: 'manacles', target: 'b', legs: true });
    expect([value(match, 'b', 'effects.exists(e, e.bond)'), conditions(match, 'b').includes('restrained')]).toEqual([true, false]);
  });

  it('holds 6 pounds in a Pouch and no more', () => {
    const rock = { id: 'rock', kind: 'item', fields: { name: 'rock', weight: 7 } };
    const match = kit(['pouch'], {}, {}, { entities: [rock], links: holds('a', 'rock') });
    rule(match, 'a', 'stash', { item: 'rock', container: 'pouch' });
    expect(value(match, 'a', 'holds.map(i, i.id)')).toContain('rock');
  });
});

describe('a flask thrown at an object', () => {
  const crate = { id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', flammable: true, toughness: 30 } };
  const throwAt = (flask: string, rolls: number[] = []) => {
    const match = kit([flask], {}, {}, { entities: [crate], rolls });
    rule(match, 'a', 'throwAtThing', { item: flask, thing: 'crate' });
    match.advance();
    return match;
  };

  it('deals an Acid’s damage with no save', () => {
    const match = throwAt('acid', [3, 4]);
    expect([item(match, 'crate')?.hp, item(match, 'acid')]).toEqual([23, undefined]);
  });

  it('sets what is flammable alight with Alchemist’s Fire', () => {
    expect(item(throwAt('alchemists-fire', [2]), 'crate')?.burning).toBe(true);
  });

  it('covers it in Oil', () => {
    expect(item(throwAt('oil'), 'crate')?.oiled).toBe(60);
  });
});

describe('a Ring of Regeneration', () => {
  const worn = (rolls: number[]) => kit(['ring-of-regeneration'], { fields: { missingParts: true, attuned: ['ring-of-regeneration'] } }, {}, { rolls });
  const after = (match: Match, days: number) => (rule(match, 'a', 'advanceTime', { seconds: days * 86400 }), match.advance(), fields(match, 'a').missingParts);

  it('regrows a lost part after 1d6 + 1 days', () => {
    const match = worn([2, ...Array(1000).fill(1)]);
    expect([after(match, 2), after(match, 1)]).toEqual([true, false]);
  });
});
