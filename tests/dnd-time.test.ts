// Time, rests, hazards, travel and forms, one unit of the coverage ledger at a time
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, refusal, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, offers, rule, signals, table, time, value, withModule , type Who } from './dnd-table.ts';

type Given = Record<string, unknown>;
const two = (a: Given = {}, b: Given = {}, rolls: number[] = []) =>
  table([{ id: 'a', fields: a }, { id: 'b', fields: b }], { rolls });
const pass = (match: Match, seconds: number) => rule(match, 'b', 'advanceTime', { seconds });
const hurt = (match: Match, amount: number) => rule(match, 'b', 'hurt', { amount, damageType: 'slashing' });
const day = (match: Match, water = 4, food = 16) => {
  rule(match, 'b', 'endDay', { water, food });
  rollSaves(match);
};

describe('time', () => {
  it('moves `game.time` by the seconds that pass, an hour of Short Rest and eight of Long Rest', () => {
    const match = two();
    pass(match, 90);
    expect(time(match)).toBe(90);
    rule(match, 'b', 'shortRest');
    expect(time(match)).toBe(3690);
    rule(match, 'b', 'longRest');
    expect(time(match)).toBe(3690 + 28800);
  });

  it('moves 6 seconds with each round', () => {
    const match = two();
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    match.advance();
    expect(time(match)).toBe(6);
  });
});

describe('Burning', () => {
  it('deals 1d4 Fire damage at the start of each turn', () => {
    const match = two({}, {}, [3]);
    rule(match, 'b', 'ignite');
    choose(match, 'a', 'endTurn');
    match.advance();
    expect(fields(match, 'b').hp).toBe(19);
  });

  it('can be put out with an action, which leaves the creature Prone', () => {
    const match = two({}, {}, [3]);
    rule(match, 'b', 'ignite');
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'extinguish');
    match.advance();
    expect([value(match, 'b', 'burning'), value(match, 'b', 'prone'), fields(match, 'b').action]).toEqual([false, true, 0]);
  });

  it('goes out when doused, or when the creature suffocates', () => {
    for (const how of ['quench', 'choke']) {
      const match = two();
      rule(match, 'b', 'ignite');
      rule(match, 'b', how);
      expect(value(match, 'b', 'burning')).toBe(false);
    }
  });
});

describe('Dehydration and Malnutrition', () => {
  it('gives an Exhaustion level for a day on under half the water, by size', () => {
    const match = two();
    day(match, 2);
    expect(fields(match, 'b').exhaustion).toBe(0);
    day(match, 1);
    expect(fields(match, 'b').exhaustion).toBe(1);
    const huge = two({}, { size: 'huge', hitDice: 20 });
    day(huge, 31, 256);
    expect(fields(huge, 'b').exhaustion).toBe(1);
  });

  it('keeps thirst’s Exhaustion until a full day’s water is drunk', () => {
    const match = two();
    day(match, 0);
    rule(match, 'b', 'longRest');
    expect(fields(match, 'b').exhaustion).toBe(1);
    day(match, 4);
    rule(match, 'b', 'advanceTime', { seconds: 57600 });
    rule(match, 'b', 'longRest');
    expect(fields(match, 'b').exhaustion).toBe(0);
  });

  it('calls for a DC 10 Constitution save after a day on under half the food', () => {
    for (const [die, levels] of [[9, 0], [8, 1]]) {
      // Constitution +1.
      const match = two({}, {}, [die]);
      day(match, 4, 7);
      expect(fields(match, 'b').exhaustion).toBe(levels);
    }
  });

  it('gives a level at the end of the fifth day with no food, and each day after', () => {
    const match = two();
    const levels = Array.from({ length: 6 }, () => {
      day(match, 4, 0);
      return fields(match, 'b').exhaustion;
    });
    expect(levels).toEqual([0, 0, 0, 0, 1, 2]);
  });

  it('keeps hunger’s Exhaustion until a full day’s food is eaten', () => {
    const match = two({}, {}, [1]);
    day(match, 4, 7);
    rule(match, 'b', 'longRest');
    expect(fields(match, 'b').exhaustion).toBe(1);
    day(match);
    rule(match, 'b', 'advanceTime', { seconds: 57600 });
    rule(match, 'b', 'longRest');
    expect(fields(match, 'b').exhaustion).toBe(0);
  });
});

describe('Suffocation', () => {
  it('lets a breath be held 1 + Constitution modifier minutes, 30 seconds at least', () => {
    const match = two();
    expect(value(match, 'b', 'breathSeconds')).toBe(120);
    expect(value(two({}, { ability: { str: 10, dex: 10, con: 1, int: 10, wis: 10, cha: 10 } }), 'b', 'breathSeconds')).toBe(30);
    rule(match, 'b', 'holdBreath');
    pass(match, 119);
    expect(fields(match, 'b').choking).toBe(false);
    pass(match, 1);
    expect(fields(match, 'b').choking).toBe(true);
  });

  it('gives an Exhaustion level at the end of each turn out of breath', () => {
    const match = two();
    rule(match, 'b', 'choke');
    for (let i = 0; i < 2; i++) {
      choose(match, 'a', 'endTurn');
      choose(match, 'b', 'endTurn');
    }
    match.advance();
    expect(fields(match, 'b').exhaustion).toBe(2);
  });

  it('takes back all its Exhaustion when the creature breathes again', () => {
    const match = two({}, { exhaustion: 1 });
    rule(match, 'b', 'choke');
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    match.advance();
    rule(match, 'b', 'breathe');
    expect([fields(match, 'b').exhaustion, fields(match, 'b').choking]).toEqual([1, false]);
  });
});

/** `b` rests for a while and then has something happen. */
function resting(kind: 'short' | 'long', hp = 5, rolls: number[] = [], after = 0) {
  const match = two({}, { hp }, rolls);
  rule(match, 'b', 'startRest', { kind });
  if (after) pass(match, after);
  return match;
}

describe('a Short Rest', () => {
  it('takes an hour, and at least 1 Hit Point to start', () => {
    expect(fields(resting('short', 0), 'b').resting).toBe('none');
    const match = resting('short', 22);
    pass(match, 3599);
    expect(fields(match, 'b').resting).toBe('short');
    pass(match, 1);
    expect(fields(match, 'b').resting).toBe('none');
  });

  it('spends Hit Point Dice one at a time, each healing its roll plus Constitution, 1 at least', () => {
    const match = resting('short', 1, [6, 1]);
    pass(match, 3600);
    choose(match, 'b', 'spendHitDie');
    choose(match, 'b', 'spendHitDie');
    choose(match, 'b', 'keepHitDice');
    match.advance();
    expect([fields(match, 'b').hp, fields(match, 'b').hitDiceSpent]).toEqual([1 + 7 + 2, 2]);
    const frail = two({}, { hp: 1, ability: { str: 10, dex: 10, con: 6, int: 10, wis: 10, cha: 10 } }, [1]);
    rule(frail, 'b', 'shortRest');
    choose(frail, 'b', 'spendHitDie');
    frail.advance();
    expect(fields(frail, 'b').hp).toBe(2);
  });

  it('recharges what says it recharges on one', () => {
    const match = two();
    rule(match, 'b', 'shortRest');
    expect(signals(match, 'rest.finished')).toMatchObject([{ long: false }]);
  });

  it('gives nothing when Initiative, a spell with a slot, or damage stops it', () => {
    const damaged = resting('short');
    hurt(damaged, 1);
    expect(fields(damaged, 'b').resting).toBe('none');
    const stopped = resting('short', 5, [], 1800);
    rule(stopped, 'b', 'interruptRest');
    pass(stopped, 1800);
    expect(signals(stopped, 'rest.finished')).toEqual([]);
    const cast = table([{ id: 'a', knows: ['hold'], fields: { slots: { 2: 1 } } }, { id: 'b', at: [3, 2] }], { rolls: [19] });
    rule(cast, 'a', 'startRest', { kind: 'short' });
    choose(cast, 'a', 'cast', { spell: 'hold', slot: 2, target: 'b' });
    rollSaves(cast);
    expect(fields(cast, 'a').resting).toBe('none');
    // Initiative is rolled as the match starts.
    expect(fields(two({}, { resting: 'short', restLeft: 10 }), 'b').resting).toBe('none');
  });
});

describe('a Long Rest', () => {
  it('takes eight hours, asleep and Unconscious', () => {
    const match = resting('long');
    expect([value(match, 'b', 'unconscious'), fields(match, 'b').restLeft]).toEqual([true, 28800]);
    pass(match, 28800);
    expect([value(match, 'b', 'unconscious'), fields(match, 'b').resting]).toEqual([false, 'none']);
  });

  it('needs 16 hours’ wait before another', () => {
    const match = two();
    rule(match, 'b', 'longRest');
    pass(match, 57599);
    rule(match, 'b', 'startRest', { kind: 'long' });
    expect(fields(match, 'b').resting).toBe('none');
    pass(match, 1);
    rule(match, 'b', 'startRest', { kind: 'long' });
    expect(fields(match, 'b').resting).toBe('long');
  });

  it('needs at least 1 Hit Point to start', () => {
    expect(fields(resting('long', 0), 'b').resting).toBe('none');
  });

  it('restores all Hit Points and Hit Point Dice', () => {
    const match = two({}, { hp: 3, hitDiceSpent: 4 });
    rule(match, 'b', 'longRest');
    expect([fields(match, 'b').hp, fields(match, 'b').hitDiceSpent]).toEqual([22, 0]);
  });

  it('returns a reduced Hit Point maximum and reduced ability scores to normal', () => {
    const match = two();
    rule(match, 'b', 'reduce', { hitPoints: 5, ability: 'str', points: 4 });
    expect([value(match, 'b', 'hpMax'), fields(match, 'b').hp, value(match, 'b', 'mod').str]).toEqual([17, 17, 1]);
    rule(match, 'b', 'longRest');
    expect([value(match, 'b', 'hpMax'), fields(match, 'b').hp, value(match, 'b', 'mod').str]).toEqual([22, 22, 3]);
  });

  it('recharges what says it recharges on one', () => {
    const match = two();
    rule(match, 'b', 'longRest');
    expect(signals(match, 'rest.finished')).toMatchObject([{ long: true }]);
  });

  it('is stopped by Initiative, a spell with a slot, damage, or an hour of exertion', () => {
    const match = resting('long');
    hurt(match, 1);
    expect([fields(match, 'b').resting, value(match, 'b', 'unconscious')]).toEqual(['none', false]);
    const exerted = resting('long');
    rule(exerted, 'b', 'interruptRest');
    expect(fields(exerted, 'b').resting).toBe('none');
    expect(fields(two({}, { resting: 'long', restLeft: 10 }), 'b').resting).toBe('none');
  });

  it('gives a Short Rest’s benefits when stopped after an hour', () => {
    for (const [after, rests] of [[3599, 0], [3600, 1]]) {
      const match = resting('long', 22, [], after);
      rule(match, 'b', 'interruptRest');
      expect(signals(match, 'rest.finished')).toHaveLength(rests);
    }
  });

  it('can be resumed, with an hour more to run for each interruption', () => {
    const match = resting('long', 22, [], 1000);
    rule(match, 'b', 'interruptRest');
    rule(match, 'b', 'resumeRest');
    expect([fields(match, 'b').resting, fields(match, 'b').restLeft]).toEqual(['long', 27800 + 3600]);
    rule(match, 'b', 'interruptRest');
    rule(match, 'b', 'resumeRest');
    expect(fields(match, 'b').restLeft).toBe(27800 + 7200);
  });
});

describe('per-day uses', () => {
  it('come back on a Long Rest', () => {
    const match = two({}, { perDay: { breath: 1 } });
    const spent = () => (fields(match, 'b').usesSpent as Record<string, number>).breath;
    rule(match, 'b', 'useDaily', { feature: 'breath' });
    rule(match, 'b', 'useDaily', { feature: 'breath' });
    expect(spent()).toBe(1);
    rule(match, 'b', 'shortRest');
    expect(spent()).toBe(1);
    rule(match, 'b', 'longRest');
    expect(spent()).toBe(0);
  });
});

describe('Influence', () => {
  it('can’t be tried the same way again for 24 hours after it fails', () => {
    const match = two({}, {}, [2, 19, 19]);
    const urge = (skill: string) => {
      rule(match, 'a', 'callFor', { dc: 10, other: 'b', near: true });
      choose(match, 'a', 'influence', { skill });
      match.advance();
      return signals(match, 'check.rolled').at(-1)!.success as boolean;
    };
    expect(urge('persuasion')).toBe(false);
    const before = d20s(match);
    expect(urge('persuasion')).toBe(false);
    expect(d20s(match)).toBe(before);
    expect(urge('deception')).toBe(true);
    rule(match, 'a', 'advanceTime', { seconds: 86400 });
    expect(urge('persuasion')).toBe(true);
  });
});

describe('travel', () => {
  const setOut = (match: Match, pace: string, terrain = 'grassland', road = false, id = 'a') => {
    rule(match, id, 'setOut', { pace, terrain, road });
    return fields(match, id).travelling as string;
  };
  const together = (a: Given = {}, b: Given = {}) => table([{ id: 'a', fields: a }, { id: 'b', side: 'a', fields: b }]);

  it('moves at a Slow pace when anyone’s Speed is halved or worse', () => {
    expect(setOut(together(), 'fast')).toBe('fast');
    expect(setOut(together({}, { exhaustion: 3 }), 'fast')).toBe('slow');
  });

  it('calls for a Constitution save for each hour past 8, or a level of Exhaustion', () => {
    const match = two({ travelHours: 8 }, {}, [9, 9]);
    const hour = () => {
      rule(match, 'a', 'travelHour');
      rollSaves(match);
      return fields(match, 'a').exhaustion;
    };
    // Constitution +1: 10 meets the DC of neither the ninth hour (11) nor, with a level, the tenth (12).
    expect([hour(), hour()]).toEqual([1, 2]);
    const fresh = two();
    rule(fresh, 'a', 'travelHour');
    expect(d20s(fresh)).toBe(2);
  });

  it('covers a tenth of a high Speed in miles each hour', () => {
    expect(value(two({ speed: 60 }), 'a', 'specialMilesPerHour')).toBe(6);
  });

  it('covers four thirds of the Normal day at a Fast pace and two thirds at a Slow one', () => {
    const match = two({ speed: 50 });
    expect(['specialMilesPerDay', 'specialFastPerDay', 'specialSlowPerDay'].map((path) => value(match, 'a', path))).toEqual([40, 53, 26]);
  });

  it('lets a flyer go Fast in any terrain', () => {
    expect(setOut(two(), 'fast', 'mountain')).toBe('slow');
    expect(setOut(two({ ignoresTerrain: true }), 'fast', 'mountain')).toBe('fast');
  });

  it('chooses no pace in a vehicle, which has its own speed', () => {
    const match = two({ aboard: 10 });
    expect(setOut(match, 'fast')).toBe('none');
    expect([value(match, 'a', 'travelMilesPerHour'), value(match, 'a', 'travelMilesPerDay')]).toEqual([5, 40]);
  });

  it('needs skis or the like for a Fast pace in the Arctic', () => {
    expect(setOut(two(), 'fast', 'arctic')).toBe('normal');
    expect(setOut(two({ snowGear: true }), 'fast', 'arctic')).toBe('fast');
  });

  it('rolls how far off an encounter starts, by terrain', () => {
    const match = two({}, {}, [3, 4]);
    rule(match, 'a', 'encounterAt', { terrain: 'coastal' });
    expect(signals(match, 'encounter.distance')).toMatchObject([{ feet: 70 }]);
  });

  it('lets a mount gallop for twice the distance, once between rests', () => {
    const match = two({ travelling: 'normal' });
    rule(match, 'a', 'gallop');
    rule(match, 'a', 'gallop');
    expect(signals(match, 'gallop.ridden').map((args) => args.miles)).toEqual([6]);
    rule(match, 'a', 'shortRest');
    rule(match, 'a', 'gallop');
    expect(signals(match, 'gallop.ridden')).toHaveLength(2);
  });
});

describe('a changed form', () => {
  // Nothing of it matches the creature's own, so a value read from the wrong one shows.
  const bear = {
    id: 'bear', kind: 'statBlock',
    fields: {
      name: 'Bear', size: 'large', cr: '5', hitDice: 8, ac: 17, speed: 40, multiattack: [[['claw'], ['claw']]], packTactics: true, nimbleEscape: true,
      ability: { str: 20, dex: 8, con: 18, int: 2, wis: 6, cha: 4 }, saves: ['wis'], skills: ['stealth'], resists: ['cold'],
      vulnerable: ['fire'], immune: ['poison'], conditionImmunities: ['charmed'],
    },
  };
  const claw = { id: 'claw', kind: 'attack', fields: { name: 'Claw', die: 6, damageType: 'slashing' } };
  const druid = (who: Partial<Who> = {}, extra: Record<string, unknown>[] = [], links: Record<string, unknown>[] = []) =>
    table([{ id: 'a', ...who, fields: { skills: ['perception'], saves: ['int'], resists: ['fire'], ...who.fields } }, { id: 'b', at: [2, 2] }],
      { entities: [bear, claw, ...extra], links: [{ rel: 'strikes', from: 'bear', to: 'claw' }, ...links] });
  const assume = (match: Match, keeps: string, temporary = 3, lasts = 0) => rule(match, 'a', 'assumeShape', { form: 'bear', keeps, temporary, lasts });
  const read = (match: Match) => ({
    size: value(match, 'a', 'curSize'), mod: value(match, 'a', 'mod'), speed: value(match, 'a', 'curSpeed'), ac: value(match, 'a', 'armorClass'),
    attacks: value(match, 'a', 'curMultiattack'), traits: [value(match, 'a', 'curPackTactics'), value(match, 'a', 'curNimbleEscape')],
    damage: ['curResists', 'curVulnerable', 'curImmune', 'curConditionImmunities'].map((path) => value(match, 'a', path)),
    wis: value(match, 'a', 'save').wis, int: value(match, 'a', 'save').int, stealth: value(match, 'a', 'skillBonus').stealth,
    perception: value(match, 'a', 'skillBonus').perception, hpMax: value(match, 'a', 'hpMax'),
  });

  it('reads through to the form’s stat block, keeping in Wild Shape its mind and the higher of its skills and saves', () => {
    const match = druid();
    const own = read(match);
    assume(match, 'wildShape');
    expect(read(match)).toEqual({
      size: 'large', mod: { str: 5, dex: -1, con: 4, int: 0, wis: 1, cha: -1 }, speed: 40, ac: 17, attacks: [[['claw'], ['claw']]], traits: [true, true],
      damage: [['cold'], ['fire'], ['poison'], ['charmed']],
      // The form is proficient in Wisdom saves and Stealth, which the creature then adds its own Proficiency Bonus to.
      wis: 3, int: 2, stealth: 2, perception: 3, hpMax: own.hpMax,
    });
    rule(match, 'a', 'revertShape');
    expect(read(match)).toEqual(own);
  });

  it('takes the mind and every proficiency of the form too under Polymorph', () => {
    const match = druid();
    assume(match, 'polymorph');
    expect(read(match)).toMatchObject({
      mod: { str: 5, dex: -1, con: 4, int: -4, wis: -2, cha: -3 }, wis: 1, int: -4, stealth: 2, perception: -2, hpMax: 22,
    });
    expect(value(match, 'a', 'canSpeak')).toBe(false);
  });

  it('carries conditions, spells and curses over from one form to the other', () => {
    const match = druid();
    inflict(match, 'a', 'poisoned');
    assume(match, 'wildShape');
    expect(value(match, 'a', 'conditions')).toEqual(['poisoned']);
    rule(match, 'a', 'revertShape');
    expect(value(match, 'a', 'conditions')).toEqual(['poisoned']);
  });

  it('reverts on death', () => {
    const match = druid();
    assume(match, 'wildShape', 0);
    rule(match, 'a', 'hurt', { amount: 100, damageType: 'slashing' });
    expect([fields(match, 'a').dead, value(match, 'a', 'shaped')]).toEqual([true, false]);
  });

  it('ends a Polymorph at no Temporary Hit Points, and either form when its time is up or another is taken', () => {
    const match = druid();
    assume(match, 'polymorph', 5);
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'slashing' });
    expect(value(match, 'a', 'shaped')).toBe(false);
    assume(match, 'wildShape', 4, 60);
    assume(match, 'wildShape', 4, 60);
    expect(Object.values(match.state.entities).filter((entity) => entity.kind === 'shape')).toHaveLength(1);
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect([value(match, 'a', 'shaped'), fields(match, 'a').tempHp]).toEqual([false, 4]);
  });

  it('ends Wild Shape when the creature is Incapacitated, keeping its Temporary Hit Points', () => {
    const match = druid();
    assume(match, 'wildShape', 4);
    inflict(match, 'a', 'stunned');
    expect([value(match, 'a', 'shaped'), fields(match, 'a').tempHp]).toEqual([false, 4]);
  });

  it('attacks with its stat block, and nothing it wears or wields does anything', () => {
    const gear = [{ id: 'mail', kind: 'armor', fields: { name: 'Mail', category: 'heavy', ac: 16, strength: 30, stealthDisadvantage: true } }];
    const match = druid({ wields: ['club'], fields: { statedAc: 0 } }, gear, [{ rel: 'dons', from: 'a', to: 'mail' }]);
    const gearValues = () => ['untrainedArmor', 'armorSlow', "checkDisadvantage['stealth']"].map((path) => value(match, 'a', path));
    expect(gearValues()).toEqual([true, 10, true]);
    assume(match, 'wildShape');
    expect([...gearValues(), value(match, 'a', 'armorClass'), value(match, 'a', 'reach')]).toEqual([false, 0, false, 17, 5]);
    rule(match, 'a', 'revertShape');
    expect(gearValues()).toEqual([true, 10, true]);
  });

  it('brings a form’s stat block into a match by a catalogue', () => {
    const match = table([{ id: 'a' }, { id: 'b' }], {
      entities: [bear, { id: 'beasts', kind: 'catalogue', fields: { name: 'Beasts' } }],
      links: [{ rel: 'offers', from: 'beasts', to: 'bear' }],
    });
    expect(readState(match.registry, match.scenario, match.state, 'all.catalogue.first().offers.map(b, b.name)')).toEqual(['Bear']);
  });
});
