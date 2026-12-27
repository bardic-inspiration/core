// What may change what a creature does on its turn: kinds of action, attacks that may be only some things, a second turn, how
// long an effect lasts, moves apart from the turn's and jumps (docs/rulesets/dnd-5e-2024.md "Writing a class").
// tests/fixtures/dnd-turn-hooks.yaml uses each as the class feature or monster its test is named for would.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, fixture, rollSaves } from './helpers.ts';
import { fields, offers, rule, signals, table, targets, value, withModule, type Table, type Who } from './dnd-table.ts';

const reg = withModule(fixture('dnd-turn-hooks'));
const gifts = (...names: string[]) => ({ gifts: names });
const cell = (x: number, y = 2, z = 0) => ({ x, y, z });

const act = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => {
  rollSaves(match);
  choose(match, seat, intent, params);
  rollSaves(match);
};
const step = (match: Match, x: number, y = 2, z = 0, mode = 'walk') => act(match, 'move', { mode, to: cell(x, y, z) });
const me = (match: Match, ...names: string[]) => names.map((name) => fields(match, 'a')[name]);
const may = (match: Match, intent: string) => offers(match).includes(intent);
const seat = (match: Match) => (rollSaves(match), match.advance()!.seat);
/** Where an intent may go: the squares of `to` along the row the creature is in. */
const reach = (match: Match, intent: string) => (rollSaves(match),
  match.request().options.filter((o) => o.intent === intent).map((o) => o.params.to as { x: number; y: number; z: number }));

/** `a` beside `b`, who can take a beating. Every attack here misses, unless the dice say otherwise. */
const pair = (a: Partial<Who>, b: Partial<Who> = {}, more: Table = {}, others: Who[] = []) =>
  table([{ id: 'a', wields: ['club'], ...a }, { id: 'b', ...b, fields: { hitDice: 40, ...b.fields } }, ...others],
    { reg, rolls: Array(12).fill(2), ...more });
const swing = (match: Match, weapon = 'club') => act(match, 'attack', { weapon, target: 'b' });
const two = { attacksPerAction: 2 };

/** A spell that, on a failed save, lets its target take no action or Bonus Action. */
const STENCH = { id: 'stench', kind: 'spell', fields: { name: 'stench', level: 1, form: 'save', range: 60, save: 'con', noActions: true, noBonus: true, lasts: 60 } };

describe('an additional action that allows some kinds', () => {
  it('is spent before the action that may be anything, so Action Surge leaves the spell to the other', () => {
    const match = pair({ knows: ['bolt'], fields: { castsAs: 5, ...gifts() } }, { at: [2, 2] });
    act(match, 'surge');
    swing(match);
    expect([me(match, 'action', 'extras'), may(match, 'cast'), may(match, 'dodge')]).toEqual([[1, []], true, true]);
  });

  it('never pays for a Magic action, so Action Surge gives no second spell', () => {
    const match = pair({ knows: ['bolt'], fields: { castsAs: 5 } }, { at: [6, 2] });
    act(match, 'surge');
    act(match, 'cast', { spell: 'bolt', target: 'b' });
    expect([me(match, 'action', 'extras'), may(match, 'cast'), may(match, 'dash')]).toEqual([[0, ['surge']], false, true]);
    act(match, 'dash');
    expect([me(match, 'action', 'extras', 'movement'), may(match, 'dash')]).toEqual([[0, [], 60], false]);
  });

  it('gives a whole Attack action where nothing says fewer, as Action Surge does', () => {
    const match = pair({ fields: two });
    act(match, 'surge');
    for (let i = 0; i < 4; i++) swing(match);
    expect([signals(match, 'attack.rolled').length, may(match, 'attack')]).toEqual([4, false]);
  });

  it('allows only its kinds, and one attack, as Haste does', () => {
    const match = pair({ fields: gifts('hasted') });
    act(match, 'dodge');
    expect(['attack', 'dash', 'disengage', 'useAttack', 'ready', 'helpAttack'].filter((intent) => may(match, intent))).toEqual(['attack', 'dash', 'disengage']);
    swing(match);
    expect([may(match, 'attack'), may(match, 'dash')]).toEqual([false, false]);
  });

  it('asks which of two pays for an attack where they give different numbers, and only then', () => {
    for (const [way, left, after] of [['haste', [1, 0, []], 2], ['action', [0, 1, ['haste']], 2]] as const) {
      const match = pair({ fields: { ...two, ...gifts('hasted') } });
      swing(match);
      expect(match.request().options.map((o) => o.params.way)).toEqual(['action', 'haste']);
      act(match, 'payWith', { way });
      expect(me(match, 'action', 'attacksLeft', 'extras')).toEqual(left);
      for (let i = 0; i < after; i++) swing(match);
      expect([signals(match, 'attack.rolled').length, may(match, 'attack')]).toEqual([3, false]);
    }
    const one = pair({ fields: gifts('hasted') });
    swing(one);
    expect([offers(one).includes('payWith'), me(one, 'action', 'extras')]).toEqual([false, [1, []]]);
  });

  it('is gone with the turn, and Haste’s is back with the next', () => {
    const match = pair({ fields: gifts('hasted') });
    act(match, 'surge');
    act(match, 'endTurn');
    expect(me(match, 'extras')).toEqual([[]]);
    act(match, 'endTurn', {}, 'b');
    expect(me(match, 'extras')).toEqual([['haste']]);
  });

  it('ends what lasts until its creature acts, once spent and not when it goes unused', () => {
    const dark = { legend: { d: { light: 'dark' } }, rows: [['dddddddd']], levels: 1 };
    for (const spent of [true, false]) {
      const match = pair({ at: [1, 0], fields: { ownFeats: ['boonNightSpirit'] } }, { at: [6, 0] }, { space: dark });
      act(match, 'surge');
      act(match, 'mergeShadows');
      if (spent) act(match, 'dash');
      act(match, 'endTurn');
      act(match, 'endTurn', {}, 'b');
      expect([spent, value(match, 'a', 'invisible')]).toEqual([spent, !spent]);
    }
  });

  it('is not had by one that can take no action, as in a Stinking Cloud', () => {
    const match = pair({ fields: { ...gifts('hasted'), hitDice: 9 } }, { knows: ['stench'], fields: { castsAs: 5 } }, { entities: [STENCH] });
    act(match, 'endTurn');
    act(match, 'cast', { spell: 'stench', target: 'a' }, 'b');
    act(match, 'endTurn', {}, 'b');
    expect([me(match, 'action', 'extras'), may(match, 'attack'), may(match, 'dash'), may(match, 'move')]).toEqual([[0, []], false, false, true]);
    act(match, 'surge');
    expect(may(match, 'attack')).toBe(false);
  });

  it('leaves what an earlier action has left of its attacks', () => {
    const match = pair({ fields: two });
    swing(match);
    act(match, 'surge');
    act(match, 'roar');
    expect(me(match, 'action', 'attacksLeft', 'extras')).toEqual([0, 1, []]);
    swing(match);
    expect(may(match, 'attack')).toBe(false);
  });

  it('is told apart from the action that may be anything', () => {
    const match = pair({ fields: gifts('hasted') });
    const report = () => (rollSaves(match), match.request().reports.me[0].fields as Record<string, unknown>);
    expect([report().action, report().may]).toEqual([1, ['attack', 'dash', 'disengage', 'hide', 'utilize']]);
    act(match, 'dash');
    expect([report().action, report().may]).toEqual([1, []]);
  });
});

describe('a kind of action taken as a Bonus Action', () => {
  const shield = { entities: [{ id: 'buckler', kind: 'armor', fields: { name: 'Shield', category: 'shield', ac: 2 } }], links: [{ rel: 'dons', from: 'a', to: 'buckler' }] };

  it('is offered once the action is spent, as Fast Hands does for Utilize', () => {
    for (const [names, offered] of [[['fastHands'], true], [[], false]] as const) {
      const match = pair({ wields: [], fields: gifts(...names) }, {}, shield);
      act(match, 'dodge');
      expect([names, may(match, 'doffShield')]).toEqual([names, offered]);
      if (!offered) continue;
      act(match, 'doffShield');
      expect([me(match, 'action', 'bonus'), may(match, 'donShield')]).toEqual([[0, 0], false]);
    }
  });

  it('asks which pays while there are both', () => {
    for (const [way, left] of [['action', [0, 1]], ['bonus', [1, 0]]] as const) {
      const match = pair({ fields: gifts('cunning') });
      act(match, 'dash');
      act(match, 'payWith', { way });
      expect([me(match, 'action', 'bonus'), me(match, 'movement'), may(match, 'dash')]).toEqual([[...left], [60], true]);
    }
  });

  it('lets Fast Hands use a magic item that takes a Magic action, and cast nothing', () => {
    const match = pair({ knows: ['bolt'], fields: { castsAs: 5, ...gifts('fastHands') } }, { at: [6, 2] },
      { entities: [{ id: 'horn', kind: 'item', fields: { name: 'Horn of Three', category: 'wondrous', useCost: 'magic', chargesMax: 3, charges: 3, tempDice: 1, tempDie: 10 } }], links: [{ rel: 'holds', from: 'a', to: 'horn' }] });
    act(match, 'dodge');
    expect([may(match, 'use'), may(match, 'cast')]).toEqual([true, false]);
    act(match, 'use', { item: 'horn', target: 'a' });
    expect([me(match, 'bonus', 'tempHp'), may(match, 'use')]).toEqual([[0, 2], false]);
  });

  it('lets Fast Hands cast from a wand, and nothing of its own', () => {
    const wand = { id: 'wand', kind: 'item', fields: { name: 'wand', category: 'wand', spells: ['blast'], chargesMax: 7, charges: 7 } };
    const match = pair({ knows: ['bolt'], fields: { castsAs: 5, ...gifts('fastHands') } }, { at: [6, 2] },
      { entities: [wand], links: [{ rel: 'holds', from: 'a', to: 'wand' }] });
    act(match, 'dodge');
    expect([...new Set(match.request().options.filter((o) => o.intent.startsWith('cast')).map((o) => o.params.via))]).toEqual(['wand']);
    const at = match.request().options.find((o) => o.intent.startsWith('cast'))!;
    act(match, at.intent, at.params);
    expect([me(match, 'action', 'bonus'), offers(match).some((intent) => intent.startsWith('cast'))]).toEqual([[0, 0], false]);
  });
});

describe('a spell that is lent for an action', () => {
  it('is an item’s for Fast Hands, and a stat block’s or a feature’s for the action that may be anything', () => {
    const lender = withModule({ ...fixture('dnd-turn-hooks'), reactions: [{ on: 'spell.lending', do: [{ each: 'spell', in: "all.spell.filter(s, s.id == 'bolt')", do: [
      { call: 'offerSpell', with: { who: 'who', via: "'innate'", from: "''", spell: 'spell', levels: '[0]', time: "'action'", alone: false, needs: "'none'", told: 'told' }, as: { told: 'keys' } },
    ] }] }] });
    const wand = { id: 'wand', kind: 'item', fields: { name: 'wand', category: 'wand', spells: ['bolt'] } };
    const match = pair({ fields: { castsAs: 5, ...gifts('fastHands') } }, { at: [6, 2] }, { reg: lender, entities: [wand], links: [{ rel: 'holds', from: 'a', to: 'wand' }] });
    const vias = () => (rollSaves(match), match.request().options.filter((o) => o.intent === 'cast').map((o) => o.params.via as string).sort());
    expect(vias()).toEqual(['innate', 'wand']);
    act(match, 'dodge');
    expect(vias()).toEqual(['wand']);
  });
});

describe('a turn with only one of some things', () => {
  const laid = (limit: string, a: Partial<Who> = {}) => {
    const match = pair(a, { at: [2, 2] });
    rule(match, 'a', 'lay', { source: 'b', ends: 'never', limit });
    return match;
  };

  it('is an action or a Bonus Action under Slow, with its movement', () => {
    const acted = laid('either', { fields: two });
    swing(acted);
    // It may finish the action it began.
    expect([me(acted, 'action', 'bonus', 'attacksLeft'), may(acted, 'flurry'), may(acted, 'attack'), may(acted, 'move')]).toEqual([[0, 0, 1], false, true, true]);
    const quick = laid('either');
    act(quick, 'flurry');
    expect([me(quick, 'action', 'bonus'), may(quick, 'dodge'), may(quick, 'punch'), may(quick, 'move')]).toEqual([[0, 0], false, true, true]);
  });

  it('is one of a move, an action and a Bonus Action under Abjure Foes and Daze', () => {
    const moved = laid('one');
    step(moved, 1, 1);
    step(moved, 1, 0);
    expect([me(moved, 'action', 'bonus'), may(moved, 'move'), may(moved, 'attack'), may(moved, 'flurry')]).toEqual([[0, 0], true, false, false]);
    const acted = laid('one', { fields: { ...two, flySpeed: 60 } });
    swing(acted);
    expect([may(acted, 'attack'), may(acted, 'move'), may(acted, 'jump'), may(acted, 'flurry')]).toEqual([true, false, false, false]);
    const quick = laid('one');
    act(quick, 'tacticalShift');
    expect([me(quick, 'action', 'pos'), offers(quick)]).toEqual([[0, cell(1)], expect.not.arrayContaining(['move', 'dodge', 'endReadied'])]);
  });

  it('is still a move for one that can take no action, which took none', () => {
    const match = pair({}, { knows: ['stench'], fields: { castsAs: 5 } }, { entities: [STENCH] });
    rule(match, 'a', 'lay', { source: 'b', ends: 'never', limit: 'one' });
    act(match, 'endTurn');
    act(match, 'cast', { spell: 'stench', target: 'a' }, 'b');
    act(match, 'endTurn', {}, 'b');
    expect([me(match, 'action', 'movement', 'still'), may(match, 'move')]).toEqual([[0, 30, false], true]);
  });

  it('counts an additional action as the one thing done, but lets Slow keep it for a second action', () => {
    const one = laid('one', { fields: gifts('hasted') });
    act(one, 'dash');
    expect([me(one, 'action', 'extras', 'still'), may(one, 'dodge')]).toEqual([[0, [], true], false]);
    const either = laid('either', { fields: gifts('hasted') });
    act(either, 'dash');
    expect([me(either, 'action', 'bonus'), may(either, 'dodge')]).toEqual([[1, 0], true]);
  });

  it('is whole again on the next turn once the effect is over', () => {
    const match = pair({});
    rule(match, 'a', 'lay', { source: 'b', ends: 'turnEnd', limit: 'one' });
    act(match, 'dodge');
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    expect([me(match, 'action', 'bonus', 'movement', 'still'), may(match, 'move')]).toEqual([[1, 1, 30, false], true]);
  });
});

describe('what each attack may be', () => {
  const stats = (multiattack: string[][][]) => ({ id: 'beast', kind: 'statBlock', fields: { name: 'beast', size: 'medium', cr: '5', hitDice: 4, speed: 30, ability: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 8 }, ac: 10, multiattack } });
  const own = ['bite', 'claw', 'flame', 'tail'];
  const attack = (id: string) => ({ id, kind: 'attack', fields: { name: id, dice: 1, die: 6, damageType: 'piercing', ability: 'str' } });
  const beast = (multiattack: string[][][], more: Partial<Who> = {}) => pair({ wields: [], ...more, fields: { statBlock: ['beast'], ...more.fields } }, {},
    { blocks: [stats(multiattack), ...own.map(attack)], links: own.map((to) => ({ rel: 'strikes', from: 'beast', to })) });
  const use = (match: Match, id: string) => act(match, 'useAttack', { attack: id, target: 'b' });
  const open = (match: Match) => (rollSaves(match), [...new Set(match.request().options.filter((o) => o.intent === 'useAttack').map((o) => o.params.attack as string))].sort());

  it('is what a Multiattack names, so one Bite and two Claws are never two Bites', () => {
    const match = beast([[['bite'], ['claw'], ['claw']]]);
    expect(open(match)).toEqual(own);
    use(match, 'claw');
    expect([open(match), may(match, 'punch'), may(match, 'grapple')]).toEqual([['bite', 'claw'], false, false]);
    use(match, 'bite');
    expect(open(match)).toEqual(['claw']);
    use(match, 'claw');
    expect([open(match), signals(match, 'attack.rolled').length]).toEqual([[], 3]);
  });

  it('may be of several in any combination, beside one that is fixed', () => {
    const match = beast([[['bite'], ['claw', 'tail'], ['claw', 'tail']]]);
    use(match, 'tail');
    expect(open(match)).toEqual(['bite', 'claw', 'tail']);
    use(match, 'tail');
    expect(open(match)).toEqual(['bite']);
  });

  it('keeps to one way of several', () => {
    const match = beast([[['claw'], ['tail']], [['flame'], ['flame']]]);
    use(match, 'flame');
    expect(open(match)).toEqual(['flame']);
    const other = beast([[['claw'], ['tail']], [['flame'], ['flame']]]);
    use(other, 'tail');
    expect(open(other)).toEqual(['claw']);
  });

  it('is the only one where the Multiattack doesn’t name it, as an action of its own', () => {
    const match = beast([[['claw'], ['claw']]]);
    use(match, 'tail');
    expect([open(match), me(match, 'action')]).toEqual([[], [0]]);
    const fist = beast([[['claw'], ['claw']]]);
    act(fist, 'punch', { target: 'b' });
    expect(open(fist)).toEqual([]);
  });

  it('may be replaced by an ability, once', () => {
    const match = beast([[['claw', 'roar'], ['claw'], ['claw']]]);
    use(match, 'claw');
    act(match, 'roar');
    expect([open(match), may(match, 'roar'), me(match, 'action', 'roared')]).toEqual([['claw'], false, [0, 1]]);
    use(match, 'claw');
    expect(open(match)).toEqual([]);
    // The ability first, and on its own where it is no part of the Multiattack.
    const first = beast([[['claw'], ['roar']]]);
    act(first, 'roar');
    expect(open(first)).toEqual(['claw']);
    const alone = beast([[['claw'], ['claw']]]);
    act(alone, 'roar');
    expect(open(alone)).toEqual([]);
  });

  it('may give up two for one ability, as a way of its own', () => {
    const match = beast([[['claw'], ['claw'], ['claw']], [['claw'], ['roar']]]);
    use(match, 'claw');
    expect(may(match, 'roar')).toBe(true);
    use(match, 'claw');
    expect([may(match, 'roar'), open(match)]).toEqual([false, ['claw']]);
  });

  it('is counted by a rule where the stat block can’t, as for a Hydra’s heads', () => {
    const match = beast([], { fields: { heads: 3 } });
    for (let i = 0; i < 3; i++) use(match, 'bite');
    expect([open(match), signals(match, 'attack.rolled').length]).toEqual([[], 3]);
  });

  it('may be replaced by a spell, once, cast at no other cost', () => {
    const casts = (match: Match) => (rollSaves(match), match.request().options.filter((o) => o.intent === 'cast').map((o) => o.params.via));
    const match = beast([[['claw', 'bolt'], ['claw'], ['claw']]], { fields: { castsAs: 5 } });
    use(match, 'claw');
    expect(casts(match)).toEqual(['replacing']);
    act(match, 'cast', { spell: 'bolt', target: 'b' });
    expect([open(match), casts(match), me(match, 'action', 'bonus')]).toEqual([['claw'], [], [0, 1]]);
    use(match, 'claw');
    expect(open(match)).toEqual([]);
    // The spell first takes the action, and leaves the attacks.
    const first = beast([[['claw', 'bolt'], ['claw']]], { fields: { castsAs: 5 } });
    act(first, 'cast', { spell: 'bolt', target: 'b' });
    expect([open(first), casts(first), me(first, 'action')]).toEqual([['claw'], [], [0]]);
  });

  it('stays what is left of a Multiattack when another action comes between', () => {
    const match = beast([[['bite'], ['claw']]], { fields: gifts('hasted') });
    use(match, 'bite');
    act(match, 'payWith', { way: 'action' });
    act(match, 'punch', { target: 'b' });
    expect([open(match), me(match, 'action', 'extras')]).toEqual([['claw'], [0, []]]);
    // And two of them are each still what they name.
    const twice = beast([[['bite'], ['claw', 'roar']]]);
    use(twice, 'bite');
    act(twice, 'surge');
    act(twice, 'punch', { target: 'b' });
    use(twice, 'claw');
    expect(open(twice)).toEqual([]);
  });

  it('is an Attack action where an ability is a part of it, and no more than an action where it isn’t', () => {
    for (const [ways, told] of [[[['claw'], ['roar']], 1], [[['claw'], ['claw']], 0]] as const) {
      const match = beast([ways as unknown as string[][]], { fields: gifts('told') });
      act(match, 'roar');
      expect([ways, signals(match, 'action.taken').length]).toEqual([ways, told]);
    }
  });

  it('is with a Loading weapon each time a Multiattack names it, and otherwise once for each thing that gives attacks', () => {
    const crossbow = { id: 'crossbow', kind: 'weapon', fields: { name: 'crossbow', dice: 1, die: 8, damageType: 'piercing', ranged: true, range: 80, longRange: 320, properties: ['loading'] } };
    const armed = (fields: Record<string, unknown>, more: Table = {}) => pair({ wields: ['crossbow'], fields }, { at: [5, 2] }, { entities: [crossbow], ...more });
    const assassin = armed({ statBlock: ['beast'] }, { blocks: [stats([[['crossbow'], ['crossbow']]])] });
    swing(assassin, 'crossbow');
    swing(assassin, 'crossbow');
    expect(may(assassin, 'attack')).toBe(false);
    const any = armed({ statBlock: ['beast'] }, { blocks: [stats([[['weapon'], ['weapon']]])] });
    swing(any, 'crossbow');
    expect([may(any, 'attack'), me(any, 'routine')]).toEqual([false, [[[['weapon']]]]]);
    const fighter = armed(two);
    swing(fighter, 'crossbow');
    expect([may(fighter, 'attack'), me(fighter, 'attacksLeft')]).toEqual([false, [1]]);
    const cleric = armed({});
    swing(cleric, 'crossbow');
    act(cleric, 'warPriest');
    swing(cleric, 'crossbow');
    expect([may(cleric, 'attack'), signals(cleric, 'attack.rolled').length]).toEqual([false, 2]);
  });

  it('is one attack alone for Haste, whatever the Multiattack is', () => {
    const match = beast([[['bite'], ['claw']]], { fields: gifts('hasted') });
    use(match, 'claw');
    act(match, 'payWith', { way: 'haste' });
    expect([me(match, 'action', 'routine'), open(match)]).toEqual([[1, []], own]);
    use(match, 'claw');
    expect(open(match)).toEqual(['bite']);
  });

  it('is an Unarmed Strike for a Flurry of Blows, beside what is left of the Attack action, and says so', () => {
    const match = pair({ fields: two }, {}, { rolls: [2, 15, 15, 2] });
    swing(match);
    act(match, 'flurry');
    act(match, 'punch', { target: 'b' });
    expect([me(match, 'attacksLeft', 'flurried', 'bonus', 'attackFrom'), may(match, 'grapple')]).toEqual([[1, 1, 0, ''], true]);
    act(match, 'punch', { target: 'b' });
    expect(me(match, 'attacksLeft', 'flurried', 'granted')).toEqual([1, 2, []]);
    act(match, 'punch', { target: 'b' });
    expect([me(match, 'attacksLeft', 'flurried', 'attackFrom'), may(match, 'punch')]).toEqual([[0, 2, ''], false]);
  });

  it('says which of two features gave it', () => {
    const match = beast([[['claw']]], {});
    act(match, 'flurry');
    rule(match, 'a', 'pounce', {});
    act(match, 'holdReaction');
    const before = me(match, 'grantedBy')[0];
    act(match, 'punch', { target: 'b' });
    expect([before, me(match, 'granted', 'grantedBy')]).toEqual([['flurry', 'flurry', 'pounce'], [[['unarmed'], ['claw']], ['flurry', 'pounce']]]);
  });

  it('is no weapon for a Flurry of Blows once the action is spent', () => {
    const match = pair({});
    act(match, 'dodge');
    act(match, 'flurry');
    expect(['attack', 'punch', 'grapple', 'shove'].filter((intent) => may(match, intent))).toEqual(['punch', 'grapple', 'shove']);
  });

  it('is twice with the pact weapon or once with another, for Thirsting Blade', () => {
    const blade = { entities: [{ id: 'blade', kind: 'weapon', fields: { name: 'blade', dice: 1, die: 8, damageType: 'slashing' } }] };
    const pact = () => pair({ wields: ['club', 'blade'], fields: { pact: 'blade' } }, {}, blade);
    const weapons = (match: Match) => (rollSaves(match), [...new Set(match.request().options.filter((o) => o.intent === 'attack').map((o) => o.params.weapon))]);
    const match = pact();
    swing(match, 'blade');
    expect([weapons(match), may(match, 'punch')]).toEqual([['blade'], false]);
    swing(match, 'blade');
    expect(weapons(match)).toEqual([]);
    const club = pact();
    swing(club);
    expect([weapons(club), may(club, 'punch')]).toEqual([[], false]);
  });

  it('is gone where Slow comes after the first of the turn', () => {
    const match = pair({ fields: two });
    swing(match);
    rule(match, 'a', 'lay', { source: 'b', ends: 'never', limit: 'slow' });
    expect([may(match, 'attack'), me(match, 'attacksLeft')]).toEqual([false, [0]]);
  });

  it('is one in all under Slow, and leaves a Multiattack only what is no attack', () => {
    const match = pair({ fields: { ...two, ...gifts('slowed') } });
    swing(match);
    expect(may(match, 'attack')).toBe(false);
    const claws = beast([[['claw', 'roar'], ['claw'], ['roar']]], { fields: gifts('slowed') });
    use(claws, 'claw');
    expect([open(claws), may(claws, 'roar')]).toEqual([[], true]);
    act(claws, 'roar');
    act(claws, 'roar');
    expect(may(claws, 'roar')).toBe(false);
    const roars = beast([[['claw'], ['claw'], ['roar']]], { fields: gifts('slowed') });
    act(roars, 'roar');
    use(roars, 'claw');
    expect(open(roars)).toEqual([]);
  });

  it('may be given off the creature’s turn, as a Legendary Action gives one Rend', () => {
    const match = beast([[['claw'], ['claw']]]);
    act(match, 'endTurn');
    rule(match, 'a', 'pounce');
    expect([seat(match), open(match)]).toEqual(['a', ['claw']]);
    use(match, 'claw');
    expect([signals(match, 'attack.rolled').length, me(match, 'granted'), seat(match)]).toEqual([1, [[]], 'b']);
  });

  it('is refused in a stat block that leaves a part empty', () => {
    expect(() => beast([[['claw'], []]])).toThrow(/each part something it may be/);
  });
});

describe('a second turn in the round', () => {
  it('comes 10 below the first in Initiative, in the first round alone, as Thief’s Reflexes gives', () => {
    const match = table([{ id: 'a', fields: gifts('reflexes') }, { id: 'b' }, { id: 'c' }], { reg, initiative: [20, 14, 3] });
    const turns: string[] = [];
    for (let i = 0; i < 8; i++) {
      const now = seat(match);
      turns.push(now);
      act(match, 'dodge', {}, now);
      act(match, 'endTurn', {}, now);
    }
    expect(turns.join('')).toBe('abacabca');
  });
});

const held = (match: Match, ends: string, on = 'a', source = 'b', limit = '') => (rule(match, on, 'lay', { source, ends, limit }), match);
describe('how long an effect lasts', () => {
  /** After whose turn's start or end the effect is gone, of the turns that follow. */
  const lasts = (match: Match, ends: string, on = 'a') => {
    const seen: string[] = [];
    const there = () => value(match, on, `effects.exists(e, e.ends == '${ends}')`) as boolean;
    for (let i = 0; i < 6 && there(); i++) {
      const now = seat(match);
      seen.push(now);
      act(match, 'endTurn', {}, now);
    }
    return seen.join('');
  };

  it('is to the end of the next turn of its target or its source, not of the one it is given in', () => {
    // Given on `a`'s turn: `a` ends this turn and the next with it.
    expect(lasts(held(pair({}), 'targetTurnEnd'), 'targetTurnEnd')).toBe('aba');
    expect(lasts(held(pair({}), 'sourceTurnEnd'), 'sourceTurnEnd')).toBe('ab');
    expect(lasts(held(pair({}), 'sourceTurnEnd', 'b', 'a'), 'sourceTurnEnd', 'b')).toBe('aba');
  });

  it('is to the start of its target’s next turn, or to the end of this one', () => {
    expect(lasts(held(pair({}), 'targetTurnStart'), 'targetTurnStart')).toBe('ab');
    expect(lasts(held(pair({}), 'targetTurnStart', 'b', 'a'), 'targetTurnStart', 'b')).toBe('a');
    expect(lasts(held(pair({}), 'turnEnd'), 'turnEnd')).toBe('a');
  });
});

describe('an effect on Speed that ends as its target’s turn starts', () => {
  it('leaves that turn its movement', () => {
    const match = held(pair({}), 'targetTurnStart', 'a', 'b', 'stop');
    expect(may(match, 'move')).toBe(false);
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    expect([me(match, 'movement'), may(match, 'move')]).toEqual([[30], true]);
  });
});

describe('a move apart from the turn’s movement', () => {
  it('is of half its Speed, gives no Opportunity Attack and costs none of its movement, as Tactical Shift', () => {
    const match = pair({ at: [4, 2] }, { at: [5, 2], wields: ['club'] });
    act(match, 'tacticalShift');
    for (const x of [3, 2, 1]) step(match, x);
    expect([me(match, 'pos', 'movement'), may(match, 'move'), signals(match, 'attack.rolled').length]).toEqual([[cell(1), 0], false, 0]);
    act(match, 'endReadied');
    expect([me(match, 'movement', 'disengaged', 'leg'), may(match, 'move')]).toEqual([[30, false, -1], true]);
  });

  it('goes no farther some other way than its Speed says, and no farther than that way allows', () => {
    const far = (more: Record<string, unknown>, mode: string) => {
      const match = pair({ at: [0, 0], fields: more }, { at: [15, 4] });
      act(match, 'tacticalShift');
      let feet = 0;
      for (let x = 1; x < 10; x++) {
        if (!reach(match, 'move').some((to) => to.x === x) || !match.request().options.some((o) => o.intent === 'move' && o.params.mode === mode)) break;
        step(match, x, 0, 0, mode);
        feet += 5;
      }
      return feet;
    };
    expect([far({ flySpeed: 60 }, 'fly'), far({ flySpeed: 10 }, 'fly'), far({}, 'walk')]).toEqual([15, 10, 15]);
  });

  it('may be off its turn, by one way alone, and toward someone, as a Legendary Action or a Charge', () => {
    const match = pair({ at: [6, 2], fields: { flySpeed: 60 } }, { at: [1, 2] });
    act(match, 'endTurn');
    rule(match, 'a', 'sweep', { feet: 30, mode: 'fly', toward: 'b' });
    expect([seat(match), [...new Set(match.request().options.filter((o) => o.intent === 'move').map((o) => o.params.mode))]]).toEqual(['a', ['fly']]);
    expect(reach(match, 'move').every((to) => to.x === 5)).toBe(true);
    for (const x of [5, 4, 3, 2]) step(match, x, 2, 0, 'fly');
    expect(may(match, 'move')).toBe(false);
    act(match, 'endReadied');
    expect([seat(match), me(match, 'leg', 'legModes', 'legToward')]).toEqual(['b', [-1, [], '']]);
  });

  it('is what a readied move is, so a flier faster than it walks gets its Speed', () => {
    const match = pair({ at: [5, 2], fields: { flySpeed: 60 } }, { at: [7, 2] });
    act(match, 'ready', { trigger: 'approach', response: 'move' });
    act(match, 'endTurn');
    act(match, 'move', { mode: 'walk', to: cell(6) }, 'b');
    act(match, 'readyMove');
    expect((match.request().reports.gait.find((g) => g.key === 'self')!.fields as { left: number[] }).left).toEqual([30, 30, 30, 30, 30, 0]);
  });
});

describe('a jump', () => {
  // A gap from x 3 on, over which only a jump goes, with a creature on the ground beside it.
  const chasm = (width: number) => ({ legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 5, rows: [[`###${'.'.repeat(width)}${'#'.repeat(13 - width)}`], ['.'.repeat(16)]] });
  const leaper = (who: Record<string, unknown>, width = 1) => pair({ at: [2, 0, 1], fields: who }, { at: [15, 0, 1] }, { space: chasm(width) });
  const along = (match: Match) => Math.max(0, ...reach(match, 'jump').filter((to) => to.z === 1).map((to) => (to.x - 2) * 5));
  const strong = (str: number, more: Record<string, unknown> = {}) => ({ ability: { str, dex: 14, con: 12, int: 10, wis: 13, cha: 8 }, ...more });

  it('of 10 feet lands 10 feet away', () => {
    expect([along(leaper(strong(20))), along(leaper(strong(18)))]).toEqual([10, 0]);
  });

  it('has a run only of 10 feet with nothing done between', () => {
    for (const [between, feet] of [[false, 15], [true, 0]] as const) {
      const match = pair({ at: [0, 0, 1], fields: strong(16) }, { at: [15, 0, 1] }, { space: chasm(1) });
      step(match, 1, 0, 1);
      if (between) act(match, 'dodge');
      step(match, 2, 0, 1);
      expect([between, along(match)]).toEqual([between, feet]);
    }
  });

  it('has no run from the turn before when it is made off its turn', () => {
    const match = pair({ at: [0, 0, 1], fields: strong(16) }, { at: [15, 0, 1] }, { space: chasm(1) });
    step(match, 1, 0, 1);
    step(match, 2, 0, 1);
    expect(along(match)).toBe(15);
    act(match, 'endTurn');
    rule(match, 'a', 'sweep', { feet: 30, mode: '', toward: '' });
    expect([seat(match), along(match)]).toEqual(['a', 0]);
  });

  it('goes only the way a move does that is by one way alone or toward someone', () => {
    const to = (mode: string, toward: string) => {
      const match = pair({ at: [4, 0, 1], fields: { ...strong(20), flySpeed: 30 } }, { at: [15, 0, 1] }, { space: chasm(1) });
      rule(match, 'a', 'sweep', { feet: 30, mode, toward });
      return reach(match, 'jump').map((cell) => cell.x);
    };
    expect([to('', ''), to('', 'b'), to('fly', '')].map((xs) => xs.includes(2))).toEqual([true, false, false]);
  });

  it('goes by Dexterity where that is farther, as Second-Story Work', () => {
    const nimble = { ability: { str: 8, dex: 20, con: 12, int: 10, wis: 13, cha: 8 } };
    expect([along(leaper(nimble)), along(leaper({ ...nimble, ...gifts('jumper') }))]).toEqual([0, 10]);
  });

  it('is doubled for the turn by Step of the Wind', () => {
    const match = leaper(strong(16));
    expect(along(match)).toBe(0);
    act(match, 'windStep');
    expect(along(match)).toBe(15);
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    expect(along(match)).toBe(0);
  });

  it('is a fixed distance for a lion with a run, and for a frog without one', () => {
    const lion = pair({ at: [0, 0, 1], fields: strong(10, gifts('lion')) }, { at: [15, 0, 1] }, { space: chasm(1) });
    expect(along(lion)).toBe(0);
    step(lion, 1, 0, 1);
    step(lion, 2, 0, 1);
    expect(along(lion)).toBe(20);
    const frog = leaper(strong(3, gifts('frog')));
    expect([along(frog), Math.max(...reach(frog, 'jump').map((to) => to.z - 1))]).toEqual([20, 2]);
  });

  it('has a fixed price where a Leap gives one, over open ground too, whatever its Strength', () => {
    const match = pair({ at: [0, 2], fields: strong(3) }, { at: [15, 4] });
    act(match, 'bound');
    expect(Math.max(...reach(match, 'jump').map((to) => to.x)) * 5).toBe(30);
    act(match, 'jump', { to: cell(6) });
    expect([me(match, 'pos', 'movement', 'leapFeet'), may(match, 'bound')]).toEqual([[cell(6), 20, 0], false]);
    const passed = pair({ at: [0, 2] }, { at: [15, 4] });
    act(passed, 'bound');
    act(passed, 'holdJump');
    expect([me(passed, 'pos', 'movement'), may(passed, 'endTurn')]).toEqual([[cell(0), 30], true]);
  });
});

describe('what comes right after a Bonus Action', () => {
  const monk = (...more: string[]) => pair({ at: [1, 2], fields: gifts('fleet', ...more) }, { at: [2, 2] });
  const fleet = (match: Match) => may(match, 'fleetStep');

  it('is offered once one is taken, and tells which creature took it', () => {
    const match = monk();
    expect(fleet(match)).toBe(false);
    act(match, 'warPriest');
    expect([fleet(match), signals(match, 'bonus.taken').map((s) => s.who)]).toEqual([true, ['a']]);
    act(match, 'fleetStep');
    expect([fleet(match), me(match, 'movement')]).toEqual([false, [60]]);
  });

  it('passes with a step, an action or an attack', () => {
    for (const does of ['move', 'dodge', 'attack']) {
      const match = monk();
      act(match, 'surge');
      if (does === 'attack') act(match, 'attack', { weapon: 'club', target: 'b' });
      act(match, 'windBonus');
      expect([does, fleet(match)]).toEqual([does, true]);
      if (does === 'move') step(match, 0);
      else act(match, does, does === 'attack' ? { weapon: 'club', target: 'b' } : {});
      expect([does, fleet(match)]).toEqual([does, false]);
    }
  });

  it('waits for the attacks and the movement that the Bonus Action gives', () => {
    const match = monk();
    act(match, 'flurry');
    act(match, 'punch', { target: 'b' });
    expect(fleet(match)).toBe(true);
    step(match, 1, 1);
    expect(fleet(match)).toBe(false);
    act(match, 'punch', { target: 'b' });
    expect(fleet(match)).toBe(true);
    const shifted = monk();
    act(shifted, 'tacticalShift');
    step(shifted, 0);
    act(shifted, 'endReadied');
    expect(fleet(shifted)).toBe(true);
  });

  it('comes after an action taken as a Bonus Action, and ends with the turn', () => {
    const match = monk('cunning');
    act(match, 'dash');
    act(match, 'payWith', { way: 'bonus' });
    expect(fleet(match)).toBe(true);
    act(match, 'endTurn');
    expect(me(match, 'bonusAt')).toEqual([-1]);
  });

  it('keeps nothing for a creature it means nothing to', () => {
    const match = pair({}, { at: [2, 2] });
    act(match, 'warPriest');
    expect([me(match, 'bonusAt'), signals(match, 'bonus.taken')]).toEqual([[-1], []]);
  });
});
