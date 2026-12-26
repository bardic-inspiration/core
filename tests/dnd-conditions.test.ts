// The fifteen conditions and Exhaustion, an effect at a time, with the dice given
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, offers, rule, signals, table, targets, value, type Who } from './dnd-table.ts';

/**
 * `a` attacks `b`, with 15 and then 5 on the d20s: how the roll was made. Strength +3 and Proficiency +2, so
 * the total is 20 with Advantage and 10 with Disadvantage.
 */
function swing(a: Partial<Who> = {}, b: Partial<Who> = {}, more: Who[] = [], setup: (match: Match) => void = () => {}): string {
  const match = table([{ id: 'a', at: [1, 2], wields: ['club'], ...a }, { id: 'b', at: [2, 2], ...b }, ...more], { rolls: [15, 5, 1, 1] });
  setup(match);
  const before = d20s(match);
  choose(match, 'a', 'attack', { weapon: 'club', target: 'b' });
  rollSaves(match);
  if (d20s(match) - before === 1) return 'flat';
  return signals(match, 'd20.rolled').at(-1)!.total === 20 ? 'advantage' : 'disadvantage';
}

/** Two creatures, `b` with what `condition` names on it from `a`. */
const pair = (condition: string, b: Partial<Who> = {}, rolls: number[] = []) =>
  table([{ id: 'a' }, { id: 'b', at: [2, 2], has: condition, by: 'a', ...b }], { rolls });

/** How `b` comes out of a save it rolls. */
function save(match: Match, ability: string): { rolled: number; saved: boolean } {
  const before = d20s(match);
  rule(match, 'b', 'askSave', { ability, dc: 5 });
  rollSaves(match);
  return { rolled: d20s(match) - before, saved: signals(match, 'save.rolled').at(-1)!.saved };
}

describe('conditions', () => {
  it('are there or not, however many effects give one', () => {
    const match = pair('poisoned');
    inflict(match, 'b', 'poisoned');
    expect(value(match, 'b', 'conditions')).toEqual(['poisoned']);
    rule(match, 'b', 'cure', { condition: 'poisoned' });
    expect(value(match, 'b', 'conditions')).toEqual([]);
  });

  it('end when their time is up', () => {
    const match = pair('poisoned');
    inflict(match, 'b', 'blinded', '', 60);
    rule(match, 'b', 'advanceTime', { seconds: 59 });
    expect(value(match, 'b', 'blinded')).toBe(true);
    rule(match, 'b', 'advanceTime', { seconds: 1 });
    expect(value(match, 'b', 'conditions')).toEqual(['poisoned']);
  });
});

describe('Blinded', () => {
  it('fails checks that need sight', () => {
    for (const [sense, success] of [['none', true], ['sight', false]] as const) {
      const match = pair('blinded', {}, [19]);
      rule(match, 'b', 'requireSense', { sense });
      rule(match, 'b', 'callFor', { dc: 10, other: '', near: true });
      choose(match, 'b', 'abilityCheck', { ability: 'str' });
      match.advance();
      expect(signals(match, 'check.rolled').at(-1)!.success).toBe(success);
    }
  });

  it('cannot aim what needs sight, and makes no Opportunity Attack', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['hold', 'bolt'], fields: { slots: { 2: 1 } }, has: 'blinded' }, { id: 'b', at: [4, 2] }]);
    expect(match.request().options.filter((option) => option.intent === 'cast').map((option) => option.params.spell)).toEqual(['bolt']);
    const away = table([{ id: 'a', at: [2, 2] }, { id: 'b', at: [3, 2], wields: ['club'], has: 'blinded' }], { rolls: [] });
    choose(away, 'a', 'move', { to: { x: 1, y: 2, z: 0 } });
    expect(away.advance()!.seat).toBe('a');
  });

  it('gives attacks against it Advantage, and its own Disadvantage', () => {
    expect(swing({}, { has: 'blinded' })).toBe('advantage');
    expect(swing({ has: 'blinded' })).toBe('disadvantage');
  });
});

describe('Charmed', () => {
  const charmed = () => table([{ id: 'a', at: [1, 2], wields: ['club'], knows: ['bolt'], has: 'charmed', by: 'b' }, { id: 'b', at: [2, 2] }, { id: 'c', at: [1, 3] }]);

  it('cannot attack the charmer or target it with damage', () => {
    const match = charmed();
    expect(targets(match, 'attack')).toEqual(['c']);
    expect(targets(match, 'cast')).toEqual(['c']);
  });

  it('gives the charmer Advantage on social checks with it', () => {
    const match = table([{ id: 'a' }, { id: 'b', at: [2, 2], has: 'charmed', by: 'a' }], { rolls: [3, 19] });
    rule(match, 'a', 'callFor', { dc: 10, other: 'b', near: true });
    choose(match, 'a', 'influence', { skill: 'persuasion' });
    match.advance();
    expect(signals(match, 'check.rolled').at(-1)!.total).toBe(19 - 1);
  });
});

describe('Deafened', () => {
  it('cannot hear, and fails checks that need hearing', () => {
    const match = pair('deafened', {}, [19]);
    rule(match, 'b', 'requireSense', { sense: 'hearing' });
    rule(match, 'b', 'callFor', { dc: 10, other: '', near: true });
    choose(match, 'b', 'abilityCheck', { ability: 'str' });
    match.advance();
    expect(signals(match, 'check.rolled').at(-1)!.success).toBe(false);
  });
});

describe('Exhaustion', () => {
  it('adds a level each time, and kills at level 6', () => {
    const match = pair('poisoned');
    rule(match, 'b', 'tire', { levels: 2 });
    rule(match, 'b', 'tire', { levels: 3 });
    expect([fields(match, 'b').exhaustion, fields(match, 'b').dead]).toEqual([5, false]);
    rule(match, 'b', 'tire', { levels: 1 });
    expect([fields(match, 'b').exhaustion, fields(match, 'b').dead, fields(match, 'b').hp]).toEqual([6, true, 0]);
  });

  it('takes twice its level from every D20 Test', () => {
    const match = table([{ id: 'a', fields: { exhaustion: 2 } }, { id: 'b' }], { rolls: [10] });
    rule(match, 'a', 'callFor', { dc: 10, other: '', near: true });
    choose(match, 'a', 'abilityCheck', { ability: 'str' });
    match.advance();
    expect(signals(match, 'check.rolled').at(-1)!.total).toBe(10 + 3 - 4);
  });

  it('takes 5 feet of Speed for each level', () => {
    const match = table([{ id: 'a', fields: { exhaustion: 2 } }, { id: 'b' }]);
    expect([value(match, 'a', 'speedNow'), fields(match, 'a').movement]).toEqual([20, 20]);
  });

  it('loses one level when a Long Rest finishes', () => {
    const match = pair('poisoned', { fields: { exhaustion: 2 } });
    rule(match, 'b', 'longRest');
    expect(fields(match, 'b').exhaustion).toBe(1);
  });
});

describe('Frightened', () => {
  it('has Disadvantage on checks and attacks while it can see what it fears', () => {
    expect(swing({ has: 'frightened', by: 'b' })).toBe('disadvantage');
    const match = pair('frightened', {}, [15, 5]);
    rule(match, 'b', 'callFor', { dc: 10, other: '', near: true });
    choose(match, 'b', 'abilityCheck', { ability: 'str' });
    match.advance();
    expect(signals(match, 'check.rolled').at(-1)!.total).toBe(5 + 3);
  });

  it('cannot willingly move closer to what it fears', () => {
    const match = table([{ id: 'a', at: [2, 2], has: 'frightened', by: 'b' }, { id: 'b', at: [6, 2] }]);
    const to = match.request().options.filter((option) => option.intent === 'move').map((option) => (option.params.to as { x: number }).x);
    expect([...new Set(to)].sort()).toEqual([1, 2]);
  });
});

describe('Grappled', () => {
  it('has Speed 0, which nothing raises', () => {
    const match = table([{ id: 'a', has: 'grappled', by: 'b' }, { id: 'b', at: [4, 2] }]);
    expect([value(match, 'a', 'halted'), fields(match, 'a').movement, offers(match).includes('move')]).toEqual([true, 0, false]);
    choose(match, 'a', 'dash');
    match.advance();
    expect([fields(match, 'a').movement, offers(match).includes('move')]).toEqual([0, false]);
  });

  it('gives back the turn\'s movement to one that gets free', () => {
    const match = table([{ id: 'a', has: 'grappled', by: 'b' }, { id: 'b', at: [2, 2] }], { rolls: [20] });
    choose(match, 'a', 'breakGrapple');
    match.advance();
    expect([value(match, 'a', 'halted'), fields(match, 'a').movement, offers(match).includes('move')]).toEqual([false, 30, true]);
  });

  it('gives it back once, to one held and freed again', () => {
    const match = table([{ id: 'a', has: 'grappled', by: 'b' }, { id: 'b', at: [2, 2] }], { rolls: [20] });
    choose(match, 'a', 'breakGrapple');
    match.advance();
    choose(match, 'a', 'move', { to: { x: 1, y: 1, z: 0 } });
    match.advance();
    inflict(match, 'a', 'restrained');
    rule(match, 'a', 'cure', { condition: 'restrained' });
    expect(fields(match, 'a').movement).toBe(25);
  });

  it('gives that movement once to one whose Speed was 0 besides', () => {
    const match = table([{ id: 'a' }, { id: 'b', at: [2, 2] }], {
      rolls: [20], entities: [{ id: 'grip', kind: 'effect', fields: { condition: 'grappled', source: 'b', dc: 12, stops: true } }],
      links: [{ rel: 'affects', from: 'grip', to: 'a' }],
    });
    choose(match, 'a', 'breakGrapple');
    match.advance();
    expect(fields(match, 'a').movement).toBe(30);
  });

  it('has Disadvantage attacking anyone but the grappler', () => {
    expect(swing({ has: 'grappled', by: 'b' })).toBe('flat');
    expect(swing({ has: 'grappled', by: 'c' }, {}, [{ id: 'c', at: [1, 3] }])).toBe('disadvantage');
  });
});

describe('Incapacitated', () => {
  it('takes no actions, and can still move', () => {
    const match = table([{ id: 'a', wields: ['club'], has: 'incapacitated' }, { id: 'b', at: [2, 2] }]);
    // Going Prone and jumping are movement, which takes no action.
    expect([...new Set(offers(match))].filter((intent) => !['move', 'jump', 'dropProne'].includes(intent))).toEqual(['endTurn']);
    expect(offers(match)).toContain('move');
  });

  it('breaks Concentration', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['hold'], fields: { slots: { 2: 1 } } }, { id: 'b', at: [4, 2] }], { rolls: [1] });
    choose(match, 'a', 'cast', { spell: 'hold', slot: 2, target: 'b' });
    rollSaves(match);
    expect(value(match, 'b', 'paralyzed')).toBe(true);
    inflict(match, 'a', 'incapacitated');
    expect(value(match, 'b', 'paralyzed')).toBe(false);
  });

  it('cannot speak', () => {
    const match = pair('incapacitated', {}, [19]);
    rule(match, 'b', 'callFor', { dc: 10, other: 'a', near: true });
    choose(match, 'b', 'influence', { skill: 'persuasion' });
    match.advance();
    expect([value(match, 'b', 'canSpeak'), signals(match, 'check.rolled').at(-1)!.success]).toEqual([false, false]);
  });

  it('has Disadvantage on Initiative', () => {
    // Of b's two dice, 15 and 5, the lower counts, with Dexterity +2.
    const match = table([{ id: 'a' }, { id: 'b', has: 'incapacitated' }], { initiative: [20, 15, 5] });
    expect(fields(match, 'b').initiative).toBe(5 + 2);
  });
});

describe('Invisible', () => {
  it('has Advantage on Initiative', () => {
    const match = table([{ id: 'a' }, { id: 'b', has: 'invisible' }], { initiative: [20, 15, 5] });
    expect(fields(match, 'b').initiative).toBe(15 + 2);
  });

  it('is missed by effects that need sight', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['hold', 'bolt'], fields: { slots: { 2: 1 } } }, { id: 'b', at: [4, 2], has: 'invisible' }]);
    expect(match.request().options.filter((option) => option.intent === 'cast').map((option) => option.params.spell)).toEqual(['bolt']);
    const away = table([{ id: 'a', at: [2, 2], has: 'invisible' }, { id: 'b', at: [3, 2], wields: ['club'] }]);
    choose(away, 'a', 'move', { to: { x: 1, y: 2, z: 0 } });
    expect(away.advance()!.seat).toBe('a');
  });

  it('gives attacks against it Disadvantage, and its own Advantage', () => {
    expect(swing({}, { has: 'invisible' })).toBe('disadvantage');
    expect(swing({ has: 'invisible' })).toBe('advantage');
  });
});

describe('Paralyzed', () => {
  it('has Speed 0', () => {
    expect(value(pair('paralyzed'), 'b', 'halted')).toBe(true);
  });
});

describe('Petrified', () => {
  it('is Incapacitated, with Speed 0', () => {
    const match = pair('petrified');
    expect([value(match, 'b', 'incapacitated'), value(match, 'b', 'halted')]).toEqual([true, true]);
  });

  it('gives attacks against it Advantage', () => {
    expect(swing({}, { has: 'petrified' })).toBe('advantage');
  });

  it('fails Strength and Dexterity saves', () => {
    const match = pair('petrified');
    expect([save(match, 'str'), save(match, 'dex')]).toEqual([{ rolled: 0, saved: false }, { rolled: 0, saved: false }]);
    expect(save(match, 'wis').rolled).toBe(1);
  });

  it('has Resistance to all damage', () => {
    const match = pair('petrified');
    rule(match, 'b', 'hurt', { amount: 9, damageType: 'psychic' });
    expect(fields(match, 'b').hp).toBe(18);
  });

  it('is Immune to Poisoned', () => {
    const match = pair('petrified');
    inflict(match, 'b', 'poisoned');
    expect(value(match, 'b', 'poisoned')).toBe(false);
  });
});

describe('Poisoned', () => {
  it('has Disadvantage on attack rolls and ability checks', () => {
    expect(swing({ has: 'poisoned' })).toBe('disadvantage');
    const match = pair('poisoned', {}, [15, 5]);
    rule(match, 'b', 'callFor', { dc: 10, other: '', near: true });
    choose(match, 'b', 'abilityCheck', { ability: 'str' });
    match.advance();
    expect(signals(match, 'check.rolled').at(-1)!.total).toBe(5 + 3);
  });
});

describe('Prone', () => {
  const down = () => table([{ id: 'a', at: [2, 2], has: 'prone' }, { id: 'b', at: [8, 2] }]);

  it('can crawl at double the cost, or stand up for half its Speed', () => {
    const match = down();
    choose(match, 'a', 'move', { to: { x: 3, y: 2, z: 0 } });
    match.advance();
    expect(fields(match, 'a').movement).toBe(20);
    choose(match, 'a', 'standUp');
    match.advance();
    expect([fields(match, 'a').movement, value(match, 'a', 'prone')]).toEqual([5, false]);
  });

  it('cannot stand up at Speed 0', () => {
    const match = table([{ id: 'a', has: 'prone' }, { id: 'b', at: [8, 2] }], {
      entities: [{ id: 'held', kind: 'effect', fields: { condition: 'grappled', source: 'b' } }],
      links: [{ rel: 'affects', from: 'held', to: 'a' }],
    });
    expect(offers(match)).not.toContain('standUp');
  });
});

describe('Restrained', () => {
  it('has Speed 0', () => {
    expect(value(pair('restrained'), 'b', 'halted')).toBe(true);
  });

  it('gives attacks against it Advantage, and its own Disadvantage', () => {
    expect(swing({}, { has: 'restrained' })).toBe('advantage');
    expect(swing({ has: 'restrained' })).toBe('disadvantage');
  });

  it('has Disadvantage on Dexterity saves', () => {
    const match = pair('restrained');
    expect([save(match, 'dex').rolled, save(match, 'str').rolled]).toEqual([2, 1]);
  });
});

describe('Stunned', () => {
  it('is Incapacitated', () => {
    expect(value(pair('stunned'), 'b', 'incapacitated')).toBe(true);
  });

  it('fails Strength and Dexterity saves', () => {
    const match = pair('stunned');
    expect([save(match, 'str'), save(match, 'dex')]).toEqual([{ rolled: 0, saved: false }, { rolled: 0, saved: false }]);
  });

  it('gives attacks against it Advantage', () => {
    expect(swing({}, { has: 'stunned' })).toBe('advantage');
  });
});

const offeredItems = (match: ReturnType<typeof table>) =>
  match.request().options.filter((o) => o.intent === 'pickUp').map((o) => o.params.item);

describe('Unconscious', () => {
  it('is Incapacitated and Prone, and drops what it holds', () => {
    const match = table([{ id: 'a' }, { id: 'b', at: [2, 2], wields: ['club'] }]);
    inflict(match, 'b', 'unconscious');
    expect([value(match, 'b', 'incapacitated'), value(match, 'b', 'prone'), value(match, 'b', 'wields.map(w, w.id)'), value(match, 'b', 'reach')])
      .toEqual([true, true, [], 0]);
    rule(match, 'b', 'cure', { condition: 'unconscious' });
    choose(match, 'a', 'endTurn');
    match.advance();
    choose(match, 'b', 'pickUp', { item: offeredItems(match)[0] });
    match.advance();
    expect(value(match, 'b', 'wields.map(w, w.id)')).toEqual(['club']);
  });

  it('stays Prone when it ends', () => {
    const match = pair('poisoned');
    inflict(match, 'b', 'unconscious');
    rule(match, 'b', 'cure', { condition: 'unconscious' });
    expect([value(match, 'b', 'unconscious'), value(match, 'b', 'prone')]).toEqual([false, true]);
  });

  it('has Speed 0', () => {
    expect(value(pair('unconscious'), 'b', 'halted')).toBe(true);
  });

  it('gives attacks against it Advantage', () => {
    expect(swing({}, { has: 'unconscious' })).toBe('advantage');
  });

  it('fails Strength and Dexterity saves', () => {
    const match = pair('unconscious');
    expect([save(match, 'str'), save(match, 'dex')]).toEqual([{ rolled: 0, saved: false }, { rolled: 0, saved: false }]);
  });

  it('takes a Critical Hit from within 5 feet', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['club'] }, { id: 'b', at: [2, 2], has: 'unconscious', fields: { hitDice: 20 } }], { rolls: [15, 5, 6, 6] });
    choose(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    rollSaves(match);
    expect(signals(match, 'attack.hit').at(-1)!.critical).toBe(true);
  });

  it('is unaware of its surroundings', () => {
    const told = (match: Match) =>
      match.log.flatMap((event) => (event.t === 'observe' && event.agent === 'b' && event.report === 'contact' ? [event.key] : []));
    for (const [condition, sees] of [['poisoned', ['a', 'b']], ['unconscious', ['b']]] as const) {
      const match = pair(condition);
      // Dashing tells the creature what it can know.
      rule(match, 'b', 'dash');
      expect(told(match).sort()).toEqual(sees);
    }
  });
});
