// Storm of Vengeance, Symbol, Time Stop, True Polymorph, Tsunami and Wind Walk (SRD 5.2), with the dice given. Each test
// names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read, rollSaves } from './helpers.ts';
import { act, duel, fields, has, lost, passTurn, spellEntities, value } from './dnd-spells-5.ts';
import { rule, signals, table, withModule, type Table } from './dnd-table.ts';

const state = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, path);
const wide = { width: 40, height: 9, levels: 4 };
const round = (match: Match, seats = ['a', 'b']) => seats.forEach((seat) => passTurn(match, seat));
const high = (more: Record<string, unknown> = {}) => ({ at: [1, 4] as [number, number], fields: { castsAs: 17, ...more } });
const ones = (n: number) => Array(n).fill(1);
const types = (match: Match) =>
  match.log.filter((event) => event.t === 'signal' && event.name === 'wound.taken').map((event: any) => event.args.damageType);

describe('Storm of Vengeance', () => {
  const storm = () => {
    const match = duel(['storm-of-vengeance'], ones(100), { at: [8, 4], wields: ['bow'], fields: { hp: 22 } }, high({ immune: ['thunder', 'acid', 'lightning', 'bludgeoning', 'cold'] }), { space: wide });
    act(match, 'a', 'castAt', { spell: 'storm-of-vengeance', mark: 'a' });
    return match;
  };
  /** Passes on to the caster's turn of the number given, striking with the storm's bolts. */
  const until = (match: Match, turn: number) => {
    for (let i = 1; i < turn; i++) {
      passTurn(match, 'a');
      choose(match, 'b', 'endTurn');
      rollSaves(match);
      if (i + 1 === 3) {
        choose(match, 'a', 'aim', { target: 'b' });
        if (match.advance()?.options.some((option) => option.intent === 'stopAiming')) choose(match, 'a', 'stopAiming');
        rollSaves(match);
      }
    }
  };
  it('rains 4d6 Acid on all under the cloud on its second turn', () => {
    const match = storm();
    until(match, 2);
    expect(types(match)).toContain('acid');
  });

  it('rains on all under it when the acid breaks its caster’s Concentration', () => {
    const match = duel(['storm-of-vengeance'], ones(100), { at: [8, 4], fields: { hp: 22 } }, high({ immune: ['thunder'] }), {
      space: wide, entities: [{ id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', size: 'small', lies: [[8, 5, 0]] } }],
    });
    act(match, 'a', 'castAt', { spell: 'storm-of-vengeance', mark: 'a' });
    until(match, 2);
    expect([types(match).filter((type) => type === 'acid').length, state(match, 'all.ongoing.size()'), match.state.game.storms]).toEqual([2, 0, 0]);
  });

  it('strikes six different targets with lightning on the third', () => {
    const match = storm();
    until(match, 3);
    expect(types(match)).toContain('lightning');
  });

  it('hails for 2d6 Bludgeoning on the fourth', () => {
    const match = storm();
    until(match, 4);
    expect(types(match)).toContain('bludgeoning');
  });

  it('makes the ground under it Difficult Terrain and Heavily Obscured from the fifth, until it ends', () => {
    const match = storm();
    const ground = () => [state(match, 'cellAt(cell(8, 4, 0)).terrain'), state(match, 'cellAt(cell(8, 4, 0)).obscure')];
    until(match, 4);
    expect(ground()).toEqual(['open', 'none']);
    passTurn(match, 'a');
    choose(match, 'b', 'endTurn');
    rollSaves(match);
    expect(ground()).toEqual(['difficult', 'heavy']);
    act(match, 'a', 'dismiss');
    expect(ground()).toEqual(['open', 'none']);
  });

  it('deals Cold each turn from the fifth and stops weapons being shot under it', () => {
    const match = storm();
    until(match, 5);
    expect(types(match)).toContain('cold');
    const before = fields(match, 'a').hp;
    passTurn(match, 'a');
    // It can't see its mark through the rain, and can only shoot at the spot.
    act(match, 'b', 'attackSpot', { weapon: 'bow', at: { x: 1, y: 4, z: 0 } });
    expect(fields(match, 'a').hp).toBe(before);
  });
});

describe('Symbol', () => {
  const drawn = (option: string, rolls: number[] = []) => {
    const match = duel(['symbol', option, `${option}-open`], rolls, { at: [6, 4] }, high(), { space: wide, entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'symbol' } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }] });
    act(match, 'a', 'beginCast', { spell: 'symbol' });
    for (let i = 0; i < 9; i++) {
      round(match);
      act(match, 'a', 'keepCasting', {});
    }
    round(match);
    act(match, 'a', 'castAt', { spell: 'symbol', mark: 'a' });
    act(match, 'a', 'pickOption', { choice: option });
    act(match, 'a', 'move', { to: { x: 0, y: 4, z: 0 }, mode: 'walk' });
    passTurn(match, 'a');
    for (const x of [5, 4, 3, 2]) {
      try {
        act(match, 'b', 'move', { to: { x, y: 4, z: 0 }, mode: 'walk' });
      } catch {
        break;
      }
    }
    return match;
  };
  it('fills a 60-foot Sphere with dim light for 10 minutes once triggered', () => {
    const match = drawn('symbol-pain', [1, 1]);
    expect([state(match, 'all.glow.size()'), state(match, 'all.ongoing[0].left')]).toEqual([1, 600]);
  });

  it('deals 10d10 Necrotic damage, half on a save, for Death', () => {
    expect(types(drawn('symbol-death', [...ones(10), 1]))).toContain('necrotic');
  });

  it('gives Disadvantage on attacks and checks for Discord', () => {
    const match = drawn('symbol-discord', [1, 1]);
    expect(value(match, 'b', 'boons.exists(x, x.disadvantageOn.size() == 2)')).toBe(true);
  });

  it('frightens and drives away for Fear', () => {
    const match = drawn('symbol-fear', [1, 1]);
    expect(has(match, 'b', 'frightened')).toBe(true);
    const from = fields(match, 'b').pos.x;
    // To the start of its next turn, when it flees the Symbol, which was drawn at the west side.
    act(match, 'b', 'endTurn');
    passTurn(match, 'a');
    expect(fields(match, 'b').pos.x).toBeGreaterThan(from);
  });

  it('Incapacitates for a minute for Pain', () => {
    expect(has(drawn('symbol-pain', [1, 1]), 'b', 'incapacitated')).toBe(true);
  });

  it('puts to sleep until hurt or shaken for Sleep', () => {
    const match = drawn('symbol-sleep', [1, 1]);
    expect(has(match, 'b', 'unconscious')).toBe(true);
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    rollSaves(match);
    expect(has(match, 'b', 'unconscious')).toBe(false);
  });

  it('Stuns for a minute for Stunning', () => {
    expect(has(drawn('symbol-stun', [1, 1]), 'b', 'stunned')).toBe(true);
  });
});

describe('Time Stop', () => {
  const stopped = (rolls: number[]) => {
    const match = duel(['time-stop', 'fire-bolt'].slice(0, 1), rolls, { at: [6, 2] }, { fields: { castsAs: 17 } });
    act(match, 'a', 'cast', { spell: 'time-stop', target: 'a' });
    passTurn(match, 'a');
    return match;
  };
  it('gives its caster 1d4 + 1 turns in a row while no one else acts', () => {
    const match = stopped([2]);
    let turns = 0;
    while (match.advance()?.seat === 'a' && turns < 10) {
      turns += 1;
      passTurn(match, 'a');
    }
    expect([turns, fields(match, 'b').reaction]).toEqual([3, 1]);
  });

  it('gives the others back their Reactions when it ends on the turn it was cast', () => {
    const match = duel(['time-stop', 'fire-bolt'], [3, 15, 4, 4, 4, 4], { at: [6, 2] }, { fields: { castsAs: 17, action: 2 } });
    act(match, 'a', 'cast', { spell: 'time-stop', target: 'a' });
    expect(fields(match, 'b').reaction).toBe(0);
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    match.adjudicate('referee', 'a', 'punch', { target: 'b' });
    match.advance();
    expect([fields(match, 'a').stoppedTurns, fields(match, 'b').reaction]).toEqual([0, 1]);
  });

  it('ends when its caster grapples somebody, whether or not it holds', () => {
    for (const roll of [1, 20]) {
      const match = duel(['time-stop'], [3, roll], { at: [2, 2] }, { fields: { castsAs: 17 } });
      act(match, 'a', 'cast', { spell: 'time-stop', target: 'a' });
      passTurn(match, 'a');
      act(match, 'a', 'grapple', { target: 'b' });
      act(match, 'b', 'braceStr');
      expect(fields(match, 'a').stoppedTurns).toBe(0);
    }
  });

  it('ends when its caster affects another creature', () => {
    const match = duel(['time-stop', 'fire-bolt'], [3, 15, 4, 4, 4, 4], { at: [6, 2] }, { fields: { castsAs: 17 } });
    act(match, 'a', 'cast', { spell: 'time-stop', target: 'a' });
    passTurn(match, 'a');
    act(match, 'a', 'cast', { spell: 'fire-bolt', target: 'b' });
    expect(fields(match, 'a').stoppedTurns).toBe(0);
  });
});

describe('True Polymorph', () => {
  const changed = (more: Record<string, unknown> = {}) => {
    const match = duel(['true-polymorph'], [1], { at: [4, 2], fields: more }, { fields: { castsAs: 17 } }, { entities: spellEntities(['wolf-stats']), links: [{ rel: 'calls', from: 'true-polymorph', to: 'wolf-stats' }] });
    act(match, 'a', 'castShape', { spell: 'true-polymorph', target: 'b' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    return match;
  };
  it('gives a creature a new form that keeps its Hit Points under Temporary ones', () => {
    const match = changed();
    expect([value(match, 'b', 'shaped'), fields(match, 'b').hp, fields(match, 'b').tempHp > 0]).toEqual([true, 22, true]);
  });

  it('takes the form of any creature its caster has seen', () => {
    const match = duel(['true-polymorph'], [1], { at: [4, 2], fields: { statBlock: ['guard-stats'] } }, { fields: { castsAs: 17 } }, { blocks: [{ from: 'guard-stats' }] });
    act(match, 'a', 'castShape', { spell: 'true-polymorph', target: 'b' });
    act(match, 'a', 'pickShape', { form: 'guard-stats' });
    expect(value(match, 'b', 'shaped')).toBe(true);
  });

  it('holds after its Temporary Hit Points are gone, and ends if the creature dies', () => {
    const match = changed();
    rule(match, 'b', 'hurt', { amount: fields(match, 'b').tempHp + 1, damageType: 'fire' });
    rollSaves(match);
    expect(value(match, 'b', 'shaped')).toBe(true);
    rule(match, 'b', 'hurt', { amount: 100, damageType: 'fire' });
    rollSaves(match);
    expect(value(match, 'b', 'shaped')).toBe(false);
  });

  /** `a` has the spell as the content has it, with what comes with it. */
  const ready = (rolls: number[], b: Record<string, unknown>, more: { entities?: Record<string, unknown>[] } = {}) => table([
    { id: 'a', side: 'red', at: [1, 2], knows: ['true-polymorph'], fields: { castsAs: 17, noMaterial: true } }, { id: 'b', side: 'blue', ...b },
  ], { initiative: [20, 1], rolls, entities: [{ from: 'true-polymorph' }, ...(more.entities ?? [])] });

  it('turns an unattended object into a creature that obeys', () => {
    const match = ready([], { at: [8, 2] }, { entities: [{ id: 'rock', kind: 'thing', fields: { name: 'rock', material: 'stone', size: 'large', lies: [[3, 2, 0]] } }] });
    rule(match, 'a', 'animateObject', { via: '', spell: 'true-polymorph', slot: 9, pool: 'slot', thing: 'rock', variant: 'wolf-stats' });
    const made = Object.keys(match.state.entities).find((key) => key.startsWith('creature'))!;
    expect([match.state.entities.rock, value(match, made, 'side')]).toEqual([undefined, 'red']);
  });

  it('leaves the made creature uncontrolled once it has lasted an hour', () => {
    const match = ready([], { at: [8, 2] }, { entities: [{ id: 'rock', kind: 'thing', fields: { name: 'rock', material: 'stone', size: 'large', lies: [[3, 2, 0]] } }] });
    rule(match, 'a', 'animateObject', { via: '', spell: 'true-polymorph', slot: 9, pool: 'slot', thing: 'rock', variant: 'wolf-stats' });
    rule(match, 'a', 'advanceTime', { seconds: 3600 });
    const made = Object.keys(match.state.entities).find((key) => key.startsWith('creature'))!;
    expect(value(match, made, 'side')).toBe('uncontrolled');
  });

  it('turns a creature into an object until the spell ends', () => {
    const match = ready([1], { at: [4, 2] });
    act(match, 'a', 'castShape', { spell: 'true-polymorph', target: 'b' });
    act(match, 'a', 'pickShape', { form: 'true-polymorph-statue' });
    expect(fields(match, 'b').plane).toBe('away');
    act(match, 'a', 'dismiss');
    expect(fields(match, 'b').plane).toBe('material');
  });
});

describe('Tsunami', () => {
  const wave = (more: Table = {}) => {
    const match = duel(['tsunami'], ones(60), { at: [6, 4] }, high(), { space: { width: 60, height: 9, levels: 4 }, ...more });
    act(match, 'a', 'beginCast', { spell: 'tsunami' });
    for (let i = 0; i < 9; i++) {
      round(match);
      act(match, 'a', 'keepCasting', {});
    }
    round(match);
    act(match, 'a', 'raiseTsunami', { spell: 'tsunami', way: 'east', cells: 2 });
    return match;
  };
  it('deals 6d10 Bludgeoning damage to those in the wall as it appears, half on a save', () => {
    expect(types(wave())).toContain('bludgeoning');
  });

  it('moves 50 feet away each turn, carrying whom it holds and striking those it meets', () => {
    const match = wave();
    const x = fields(match, 'b').pos.x;
    round(match);
    expect(fields(match, 'b').pos.x).toBe(x + 10);
  });

  it('drops 50 feet and loses a die of damage each turn until it ends', () => {
    const match = wave();
    round(match);
    expect([state(match, 'all.ongoing[0].surge'), state(match, 'all.ongoing[0].washes')]).toEqual([250, 4]);
    // Every die is a 1, so each wave's damage is the number of its dice.
    const waves = () => signals(match, 'hp.lose').filter((lose) => lose.target === 'b').map((lose) => lose.amount);
    for (let i = 0; i < 4; i++) round(match);
    expect(waves().slice(-3)).toEqual([3, 2, 1]);
  });

  it('ends once, though its caster falls as the water goes and loses Concentration', () => {
    const reg = withModule({
      requires: ['core', 'combat', 'spells-5-great'],
      intents: { rideWave: { actor: 'creature', effects: [{ set: { 'actor.pos': 'cell(6, 5, 3)', 'actor.inWave': 'true' } }] } },
    });
    const match = wave({ reg });
    rule(match, 'a', 'rideWave');
    const before = fields(match, 'a').hp;
    expect(fields(match, 'a').pos.z).toBe(3);
    act(match, 'a', 'dismiss');
    expect([fields(match, 'a').pos.z, before - fields(match, 'a').hp, signals(match, 'spell.ended').length]).toEqual([0, 1, 1]);
    expect([state(match, 'all.ongoing.size()'), match.state.game.ongoings]).toEqual([0, 0]);
  });

  it('lets one caught in it move only by swimming with an Athletics check', () => {
    const match = wave();
    passTurn(match, 'a');
    const x = fields(match, 'b').pos.x;
    act(match, 'b', 'move', { to: { x: x + 1, y: 4, z: 0 }, mode: 'walk' });
    // One that fails has no movement left, so it cannot try again until it is given more.
    expect(fields(match, 'b').movement).toBe(0);
    expect(fields(match, 'b').pos.x).toBe(x);
  });
});

describe('Wind Walk', () => {
  const clouded = () => {
    const match = duel(['wind-walk'], [], { side: 'red', at: [3, 4] }, high(), { space: wide });
    act(match, 'a', 'beginCast', { spell: 'wind-walk' });
    for (let i = 0; i < 9; i++) {
      round(match);
      act(match, 'a', 'keepCasting', {});
    }
    round(match);
    act(match, 'a', 'cast', { spell: 'wind-walk', target: 'b' });
    return match;
  };
  it('takes a Magic action and a minute of Stunned to change back from cloud', () => {
    const match = clouded();
    passTurn(match, 'a');
    act(match, 'b', 'revertCloud');
    expect([has(match, 'b', 'stunned'), value(match, 'b', 'curFly')]).toEqual([true, 300]);
    rule(match, 'b', 'advanceTime', { seconds: 60 });
    expect([has(match, 'b', 'stunned'), value(match, 'b', 'curFly')]).toEqual([false, 0]);
  });

  it('sinks a flying cloud gently when the spell ends', () => {
    const flying = clouded();
    passTurn(flying, 'a');
    act(flying, 'b', 'move', { to: { x: 3, y: 4, z: 1 }, mode: 'fly' });
    passTurn(flying, 'b');
    act(flying, 'a', 'dismiss');
    expect(fields(flying, 'b').drifting).toBe(true);
  });
});

describe('one roll of damage for all an area takes in', () => {
  const three = (spell: string, rolls: number[], options: Table = {}) =>
    table([{ id: 'a', side: 'red', at: [1, 4], knows: [spell], fields: { castsAs: 17, noMaterial: true } }, { id: 'b', side: 'blue', at: [6, 4] }, { id: 'c', side: 'blue', at: [6, 5] }],
      { initiative: [20, 1, 1], rolls, space: { width: 60, height: 9, levels: 4 }, ...options, entities: [...spellEntities([spell]), ...(options.entities ?? [])] });
  const rolled = (match: Match, n: number, d: number) => match.log.filter((event: any) => event.t === 'roll' && event.n === n && event.d === d).length;

  it('rolls the thunder of a Storm of Vengeance once', () => {
    const match = three('storm-of-vengeance', ones(60));
    act(match, 'a', 'castAt', { spell: 'storm-of-vengeance', mark: 'a' });
    expect([rolled(match, 2, 6), ['b', 'c'].every((id) => lost(match, id) > 0)]).toEqual([1, true]);
  });

  it('rolls a Tsunami once as the wall appears', () => {
    const match = three('tsunami', ones(80));
    act(match, 'a', 'beginCast', { spell: 'tsunami' });
    for (let i = 0; i < 9; i++) {
      round(match, ['a', 'b', 'c']);
      act(match, 'a', 'keepCasting', {});
    }
    round(match, ['a', 'b', 'c']);
    act(match, 'a', 'raiseTsunami', { spell: 'tsunami', way: 'east', cells: 4 });
    expect([rolled(match, 6, 10), ['b', 'c'].every((id) => lost(match, id) > 0)]).toEqual([1, true]);
  });

  it('rolls a Symbol of Death once', () => {
    const match = three('symbol', ones(80), { entities: [...spellEntities(['symbol-death', 'symbol-death-open']), { id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'symbol' } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }, { rel: 'knows', from: 'a', to: 'symbol-death' }, { rel: 'knows', from: 'a', to: 'symbol-death-open' }] });
    act(match, 'a', 'beginCast', { spell: 'symbol' });
    for (let i = 0; i < 9; i++) {
      round(match, ['a', 'b', 'c']);
      act(match, 'a', 'keepCasting', {});
    }
    round(match, ['a', 'b', 'c']);
    act(match, 'a', 'castAt', { spell: 'symbol', mark: 'a' });
    act(match, 'a', 'pickOption', { choice: 'symbol-death' });
    act(match, 'a', 'move', { to: { x: 0, y: 4, z: 0 }, mode: 'walk' });
    passTurn(match, 'a');
    act(match, 'b', 'move', { to: { x: 5, y: 4, z: 0 }, mode: 'walk' });
    for (const x of [4, 3, 2]) if (rolled(match, 10, 10) === 0) act(match, 'b', 'move', { to: { x, y: 4, z: 0 }, mode: 'walk' });
    const log = match.log.filter((e: any) => (e.t === 'roll' && e.d === 10 && e.n === 10) || e.name === 'save.rolled') as any[];
    const first = log.findIndex((e) => e.t === 'roll');
    // All three in the Sphere as it lights save against the one roll.
    expect(log.slice(first, first + 4).map((e) => e.args?.creature ?? 'roll')).toEqual(['roll', 'a', 'b', 'c']);
  });
});
