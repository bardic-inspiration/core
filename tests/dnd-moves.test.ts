// Moving by one's own will and against it, where one rule meets another: which way "straight away" is, what a Speed that
// changes in the middle of a turn leaves, what a grapple takes with it when it ends or its grappler flies, and a mount's
// one turn a round (SRD 5.2, "Playing the Game" and "Rules Glossary").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { fields, inflict, offers, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';
import { choose, read, rollSaves } from './helpers.ts';

type Entity = Record<string, any>;
const cell = (x: number, y: number, z = 0) => ({ x, y, z });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const move = (match: Match, x: number, y: number, z = 0, mode = 'walk', seat = 'a') => act(match, seat, 'move', { mode, to: cell(x, y, z) });
const offered = (match: Match, intent: string) => (rollSaves(match), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const may = (match: Match, intent: string, x: number, y: number, z = 0, mode?: string) =>
  offered(match, intent).some((o) => (!mode || o.mode === mode) && JSON.stringify(o.to) === JSON.stringify(cell(x, y, z)));
const has = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const pos = (match: Match, id = 'a') => fields(match, id).pos;
const left = (match: Match, id = 'a') => fields(match, id).movement as number;
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const big = { size: 'large', hitDice: 20 };
const OPEN = { width: 24, height: 12, levels: 8 };
const effect = (id: string, on: string, more: Record<string, unknown>): Pick<Required<Table>, 'entities' | 'links'> =>
  ({ entities: [{ id, kind: 'effect', fields: { source: on, ...more } }], links: [{ rel: 'affects', from: id, to: on }] });
/** What no intent of the ruleset does alone. */
const reg = withModule({
  requires: ['core', 'combat', 'magic', 'spell-move', 'monsters'],
  intents: {
    testPush: { actor: 'creature', params: { target: { type: 'string', in: "['b', 'h']" }, feet: { type: 'int', in: '[5, 10, 15, 30]' } }, effects: [{ each: 'who', in: 'all.creature.filter(c, c.id == target)', do: [{ call: 'thrust', with: { by: 'actor', target: 'who', feet: 'feet' } }] }] },
    testPull: { actor: 'creature', params: { target: { type: 'string', in: "['b', 'h']" }, feet: { type: 'int', in: '[5, 10, 15, 30]' } }, effects: [{ each: 'who', in: 'all.creature.filter(c, c.id == target)', do: [{ call: 'thrust', with: { by: 'actor', target: 'who', feet: '-feet' } }] }] },
    // As the features that change a form do, it tells the creature what it can do now.
    testForm: { actor: 'creature', params: { form: { type: 'string', in: "['horse', 'owl', '']" } }, effects: [
      { if: "form == ''", then: [{ call: 'endShape', with: { creature: 'actor' } }], else: [{ each: 'one', in: 'all.statBlock.filter(s, s.id == form)', do: [{ call: 'takeShape', with: { creature: 'actor', form: 'one', keeps: "'wildShape'", temporary: 0, lasts: 0 } }] }] },
      { call: 'refresh', with: { who: 'actor' } },
    ] },
  },
});

describe('a push', () => {
  const push = (by: Who, target: Who, feet: number, space: Record<string, unknown> = OPEN, intent = 'testPush') => {
    const match = table([by, target], { reg, space });
    rule(match, 'a', intent, { target: 'b', feet });
    return pos(match, 'b');
  };

  it('goes straight between two of different sizes that stand side by side', () => {
    expect(push({ id: 'a', at: [3, 4] }, { id: 'b', at: [4, 4], fields: big }, 10)).toEqual(cell(6, 4));
    expect(push({ id: 'a', at: [3, 5] }, { id: 'b', at: [4, 4], fields: big }, 10)).toEqual(cell(6, 4));
    expect(push({ id: 'a', at: [3, 4], fields: big }, { id: 'b', at: [5, 5] }, 10)).toEqual(cell(7, 5));
    expect(push({ id: 'a', at: [3, 4] }, { id: 'b', at: [4, 2], fields: { size: 'huge', hitDice: 20 } }, 5)).toEqual(cell(5, 2));
  });

  it('goes along a diagonal between two that stand corner to corner', () => {
    expect(push({ id: 'a', at: [3, 3] }, { id: 'b', at: [4, 4], fields: big }, 10)).toEqual(cell(6, 6));
  });

  it('follows the line between two that are apart', () => {
    expect(push({ id: 'a', at: [1, 4] }, { id: 'b', at: [11, 5] }, 10)).toEqual(cell(13, 5));
    expect(push({ id: 'a', at: [1, 1] }, { id: 'b', at: [5, 3] }, 10)).toEqual(cell(7, 4));
  });

  it('moves a Large creature down a corridor as wide as it is', () => {
    const match = table([{ id: 'a', at: [1, 0] }, { id: 'b', at: [2, 0], fields: big }], { space: { width: 12, height: 2, levels: 4 }, rolls: [2] });
    act(match, 'a', 'shove', { target: 'b', outcome: 'push' });
    act(match, 'b', 'braceStr');
    expect(pos(match, 'b')).toEqual(cell(3, 0));
  });

  it('is a pull the other way', () => {
    expect(push({ id: 'a', at: [3, 4] }, { id: 'b', at: [8, 3], fields: big }, 10, OPEN, 'testPull')).toEqual(cell(6, 3));
    expect(push({ id: 'a', at: [1, 4] }, { id: 'b', at: [11, 5] }, 10, OPEN, 'testPull')).toEqual(cell(9, 5));
  });
});

describe('standing up', () => {
  const down = (more: Record<string, unknown> = {}, extra: Table = { entities: [], links: [] }) =>
    table([{ id: 'a', at: [1, 2], has: 'prone', fields: more }, { id: 'b', at: [9, 2] }], extra);

  it('costs half the Speed it has now, rounded down', () => {
    const tired = down({ exhaustion: 4 });
    act(tired, 'a', 'standUp');
    expect([has(tired, 'a'), left(tired)]).toEqual([[], 5]);
    const slow = down({ exhaustion: 1 });
    act(slow, 'a', 'standUp');
    expect(left(slow)).toBe(13);
    const fast = down({}, effect('quick', 'a', { doublesSpeed: true }));
    act(fast, 'a', 'standUp');
    expect(left(fast)).toBe(30);
  });

  it('is done by a Stunned creature, whose Speed is its own', () => {
    const match = down({}, { ...effect('blow', 'a', { condition: 'stunned' }), initiative: [20, 20, 1] });
    act(match, 'a', 'standUp');
    expect([has(match, 'a'), left(match)]).toEqual([['stunned'], 15]);
  });

  it('is not done with no Speed, nor is going Prone', () => {
    const match = down({}, effect('root', 'a', { stops: true }));
    expect(offers(match)).not.toContain('standUp');
    const stopped = table([{ id: 'a' }, { id: 'b', at: [9, 2] }], effect('root', 'a', { stops: true }));
    expect(offers(stopped)).not.toContain('dropProne');
  });
});

describe('a Speed that changes on its own turn', () => {
  const ability = { str: 14, dex: 12, con: 12, int: 2, wis: 10, cha: 6 };
  const form = (id: string, more: Record<string, unknown>) => ({ id, kind: 'statBlock', fields: { name: id, ac: 11, cr: '0', hitDice: 2, ability, size: 'medium', speed: 30, ...more } });
  const forms = {
    entities: [form('horse', { speed: 60 }), form('owl', { speed: 5, fly: 60 }), { id: 'beasts', kind: 'catalogue', fields: { name: 'Beasts' } }],
    links: [{ rel: 'offers', from: 'beasts', to: 'horse' }, { rel: 'offers', from: 'beasts', to: 'owl' }],
  };
  const druid = () => table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [20, 10] }], { ...forms, reg, space: OPEN });
  const become = (match: Match, form: string) => rule(match, 'a', 'testForm', { form });
  const feet = (match: Match, mode: string) =>
    read(match.registry, match.scenario, match.state, `feetLeft(all.creature.filter(c, c.id == 'a')[0], tables.modeRank['${mode}'])`) as number;

  it('leaves what the new Speed has beyond what it moved', () => {
    const match = druid();
    move(match, 2, 2);
    become(match, 'horse');
    move(match, 3, 2);
    expect(feet(match, 'walk')).toBe(50);
  });

  it('gives a new form its Fly Speed and no more', () => {
    const match = druid();
    become(match, 'owl');
    move(match, 2, 2, 1, 'fly');
    expect([feet(match, 'fly'), feet(match, 'walk')]).toEqual([55, 0]);
  });

  it('gives one that leaves a slow form its own', () => {
    const match = druid();
    become(match, 'owl');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(feet(match, 'walk')).toBe(5);
    become(match, '');
    move(match, 2, 2);
    expect(feet(match, 'walk')).toBe(25);
  });

  const spell = (id: string, more: Record<string, unknown>) => ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'bestow', reach: 'self', lasts: 600, ...more } });
  it('goes farther at once by a spell cast on itself, and less by one that slows it', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['quick'], fields: { castsAs: 5 } }, { id: 'b', at: [9, 2] }], { entities: [spell('quick', { doublesSpeed: true })] });
    move(match, 2, 2);
    act(match, 'a', 'cast', { spell: 'quick', target: 'a' });
    expect(feet(match, 'walk')).toBe(55);
    rule(match, 'a', 'tire', { levels: 2 });
    move(match, 3, 2);
    expect(feet(match, 'walk')).toBe(40);
  });

  it('keeps a Dash it has taken', () => {
    const match = druid();
    act(match, 'a', 'dash');
    become(match, 'horse');
    move(match, 2, 2);
    expect(feet(match, 'walk')).toBe(85);
  });
});

describe('the Frightened', () => {
  const scared = (a: Partial<Who>, others: Who[], space: Table['space'] = OPEN) =>
    table([{ id: 'a', side: 's', at: [5, 2], ...a }, { id: 'b', at: [10, 2] }, ...others], {
      space, entities: [{ id: 'dread', kind: 'effect', fields: { condition: 'frightened', source: 'b' } }], links: [{ rel: 'affects', from: 'dread', to: 'a' }], initiative: [20, 20, 1, ...others.map(() => 1)],
    });

  it('do not jump closer to what they fear', () => {
    const legend = { '.': {}, w: { low: 3 } };
    const match = scared({ fields: { ability: { str: 20, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } } }, [], { legend, rows: [['............', '............', '....w.w.....', '............']], levels: 4 });
    expect([may(match, 'jump', 7, 2), may(match, 'jump', 3, 2)]).toEqual([false, true]);
  });

  it('do not mount or dismount closer to it', () => {
    const horse = (x: number): Who => ({ id: 'h', side: 's', at: [x, 2], fields: { ...big, speed: 60, mountable: true, trained: true } });
    expect([offered(scared({}, [horse(6)]), 'mount').length > 0, offered(scared({}, [horse(3)]), 'mount').length > 0]).toEqual([false, true]);
    const match = scared({}, [horse(3)]);
    act(match, 'a', 'mount', { steed: 'h', control: 'independent' });
    expect([may(match, 'dismount', 5, 2), may(match, 'dismount', 2, 2)]).toEqual([false, true]);
  });
});

describe('a flight that ends', () => {
  it('drops its bearer at once', () => {
    const fly = { id: 'soar', kind: 'spell', fields: { name: 'soar', level: 3, form: 'bestow', reach: 'touch', lasts: 600, grantsFly: 60, concentration: true } };
    const match = table([{ id: 'a', at: [1, 2], knows: ['soar'], fields: { castsAs: 9 } }, { id: 'b', at: [12, 2] }], { space: OPEN, entities: [fly], rolls: [3, 3] });
    act(match, 'a', 'cast', { spell: 'soar', target: 'a' });
    for (const z of [1, 2, 3, 4]) move(match, 1, 2, z, 'fly');
    rule(match, 'a', 'dismiss', { which: offered(match, 'dismiss')[0].which });
    rollSaves(match);
    expect([pos(match).z, lost(match, 'a'), has(match, 'a')]).toEqual([0, 6, ['prone']]);
  });

  it('drops it when time ends it', () => {
    const match = table([{ id: 'a', at: [1, 2, 4], fields: { hold: 'flying' } }, { id: 'b', at: [12, 2] }], { space: OPEN, ...effect('wing', 'a', { grantsFly: 30, timeLeft: 6 }), rolls: [3, 3] });
    expect(pos(match).z).toBe(4);
    rule(match, 'a', 'advanceTime', { seconds: 6 });
    rollSaves(match);
    expect(pos(match).z).toBe(0);
  });
});

/** `a` holds `b`, with what came of it, and `c` is far off. */
const holding = (a: Partial<Who> = {}, b: Partial<Who> = {}, { rolls = [], more = {}, others = [] }: { rolls?: number[]; more?: Table; others?: Who[] } = {}) =>
  table([{ id: 'a', at: [5, 4], ...a }, { id: 'b', at: [6, 4], ...b }, { id: 'c', at: [20, 10] }, ...others], {
    reg, space: OPEN, rolls, ...more,
    entities: [{ id: 'grip', kind: 'effect', fields: { condition: 'grappled', source: 'a', dc: 5 } }, ...(more.entities ?? [])],
    links: [{ rel: 'affects', from: 'grip', to: 'b' }, ...(more.links ?? [])],
  });
/** What a monster's grapple gives besides, for as long as it lasts. */
const bound = { entities: [{ id: 'bound', kind: 'effect', fields: { condition: 'restrained', source: 'a', holdOf: 'grip' } }], links: [{ rel: 'affects', from: 'bound', to: 'b' }] };

describe('a grapple that ends', () => {
  it('takes with it at once what lasted while it did', () => {
    const slipped = holding({}, {}, { rolls: [20], more: bound });
    expect(has(slipped, 'b')).toEqual(['grappled', 'restrained']);
    act(slipped, 'a', 'endTurn');
    act(slipped, 'b', 'breakGrapple', { grappler: 'a', skill: 'athletics' });
    expect([has(slipped, 'b'), offers(slipped).includes('move')]).toEqual([[], true]);
    const freed = holding({}, {}, { more: bound });
    act(freed, 'a', 'release', { target: 'b' });
    expect(has(freed, 'b')).toEqual([]);
    const pushed = holding({}, {}, { more: bound });
    rule(pushed, 'a', 'testPush', { target: 'b', feet: 10 });
    expect(has(pushed, 'b')).toEqual([]);
  });

  it('ends at once when the grappler dies', () => {
    const block = { id: 'croc', kind: 'statBlock', fields: { name: 'croc', ac: 10, hitDice: 4, speed: 30, cr: '1', size: 'medium', ability: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } } };
    const match = holding({ fields: { statBlock: ['croc'] } }, {}, { more: { ...bound, blocks: [block] } });
    rule(match, 'a', 'hurt', { amount: 200, damageType: 'fire' });
    expect([fields(match, 'a').dead, has(match, 'b')]).toEqual([true, []]);
  });
});

describe('a jumper with one it has Grappled', () => {
  // A run-up of 10 feet, with the held one at its side, and then a jump over a strip of Difficult Terrain.
  const strip = { space: { legend: { '.': {}, '~': { terrain: 'difficult' } }, levels: 4, rows: [0, 1, 2, 3].map((z) => Array(12).fill(`....${z === 0 ? '~' : '.'}${'.'.repeat(19)}`)) } };
  const jumped = (a: Partial<Who>, b: Partial<Who>, to: number) => {
    const match = holding({ at: [1, 4], ...a, fields: { speed: 60, ability: { str: 14, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, ...a.fields } }, { at: [1, 5], ...b }, { more: strip });
    move(match, 2, 4);
    move(match, 3, 4);
    const before = left(match);
    act(match, 'a', 'jump', { to: cell(to, 4) });
    return { match, spent: before - left(match) };
  };

  it('carries it, for 1 foot more a foot', () => {
    const { match, spent } = jumped({}, {}, 5);
    expect([pos(match), has(match, 'b'), spent]).toEqual([cell(5, 4), ['grappled'], 20]);
    expect(Math.abs(pos(match, 'b').x - 5)).toBeLessThanOrEqual(1);
  });

  it('carries one two sizes smaller for nothing more', () => {
    const { match, spent } = jumped({ fields: { size: 'large', hitDice: 20 } }, { fields: { size: 'small' }, at: [1, 6] }, 5);
    expect([has(match, 'b'), spent]).toEqual([['grappled'], 10]);
  });

  it('leaves it behind where it has too few feet to carry it', () => {
    const { match } = jumped({ fields: { speed: 30 } }, {}, 5);
    // 40 feet with the held one, of 30: it walked 20 of them.
    expect([pos(match), has(match, 'b')]).toEqual([cell(5, 4), []]);
  });
});

describe('a flyer with one it has Grappled', () => {
  const flyer = { at: [5, 4] as [number, number], fields: { ...big, flySpeed: 80 } };

  it('carries it, at 1 extra foot a foot', () => {
    const match = holding(flyer, { at: [7, 4] });
    for (const z of [1, 2, 3]) move(match, 5, 4, z, 'fly');
    expect([has(match, 'b'), pos(match, 'b').z >= 1, lost(match, 'b')]).toEqual([['grappled'], true, 0]);
    expect(signals(match, 'creature.falling')).toEqual([]);
    act(match, 'a', 'endTurn');
    expect([pos(match).z, pos(match, 'b').z >= 1]).toEqual([3, true]);
  });

  it('drops it by letting go, and falls with it', () => {
    const up = (rolls: number[]) => {
      const match = holding(flyer, { at: [7, 4], fields: { hitDice: 20 } }, { rolls });
      for (const z of [1, 2, 3, 4, 5]) move(match, 5, 4, z, 'fly');
      return match;
    };
    const dropped = up([3, 3]);
    act(dropped, 'a', 'release', { target: 'b' });
    expect([pos(dropped, 'b').z, pos(dropped).z, lost(dropped, 'b') > 0]).toEqual([0, 5, true]);
    const both = up([1, 1, 1, 1, 1]);
    inflict(both, 'a', 'incapacitated');
    rollSaves(both);
    expect([pos(both).z, pos(both, 'b').z]).toEqual([0, 0]);
  });
});

describe('dragging', () => {
  it('is not offered with fewer feet left than it costs, and never leaves less than none', () => {
    const match = holding({ fields: { speed: 25 } });
    for (const x of [4, 3]) move(match, x, 4);
    expect([left(match), may(match, 'move', 2, 4), may(match, 'move', 4, 3) || may(match, 'move', 3, 3)]).toEqual([5, false, true]);
    act(match, 'a', 'release', { target: 'b' });
    expect(may(match, 'move', 2, 4)).toBe(true);
  });
});

describe('a mount', () => {
  const horse = (more: Record<string, unknown> = {}, at: [number, number] = [2, 1]): Who => ({ id: 'h', side: 's', at, fields: { ...big, speed: 60, mountable: true, trained: true, ...more } });
  const party = (more: Partial<Table> = {}, h: Who = horse(), a: Partial<Who> = {}, others: Who[] = []) =>
    table([{ id: 'a', side: 's', at: [1, 1], ...a, fields: { hitDice: 20, speed: 60, ...a.fields } }, h, { id: 'b', at: [20, 8] }, ...others], { reg, space: OPEN, ...more });
  const mount = (match: Match, control = 'controlled') => act(match, 'a', 'mount', { steed: 'h', control });

  it('has one turn a round, however often it is mounted in it', () => {
    const match = party({}, horse(), { fields: { hitDice: 20, speed: 60 } });
    mount(match);
    act(match, 'a', 'rideDash', { mode: 'walk' });
    act(match, 'a', 'ride', { mode: 'walk', to: cell(3, 1) });
    act(match, 'a', 'dismount', { to: cell(2, 1) });
    act(match, 'a', 'dash');
    mount(match);
    expect([fields(match, 'h').movement, fields(match, 'h').action]).toEqual([115, 0]);
  });

  it('has no turn of its own in the round it had one with its rider', () => {
    const match = party({}, horse(), { fields: { hitDice: 20, speed: 60 } });
    mount(match);
    act(match, 'a', 'dismount', { to: cell(1, 1) });
    act(match, 'a', 'endTurn');
    expect([match.advance()!.seat, fields(match, 'h').acting]).toEqual(['b', false]);
    expect(signals(match, 'turn.end').map((e) => e.actor)).toEqual(['a', 'h']);
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect(match.advance()!.seat).toBe('h');
  });

  it('moves and acts when it is mounted in a round it has had its own turn in', () => {
    const match = party({ initiative: [10, 20, 1] });
    act(match, 'h', 'dash');
    act(match, 'h', 'endTurn');
    mount(match);
    expect([fields(match, 'h').movement, fields(match, 'h').action]).toEqual([60, 1]);
  });

  it('loses a rider pushed to another square', () => {
    const pushed = table([{ id: 'b', side: 's', at: [3, 4], fields: { speed: 60 } }, { ...horse(), at: [4, 4] }, { id: 'a', at: [2, 4] }], { reg, space: OPEN });
    act(pushed, 'b', 'mount', { steed: 'h', control: 'controlled' });
    rule(pushed, 'a', 'testPush', { target: 'b', feet: 5 });
    expect([value(pushed, 'b', 'riding'), fields(pushed, 'b').mounted, fields(pushed, 'b').steering, pos(pushed, 'b'), pos(pushed, 'h')]).toEqual([false, false, false, cell(6, 4), cell(4, 4)]);
    act(pushed, 'b', 'dodge');
    expect(offers(pushed)).not.toContain('rideDash');
  });

  it('may throw its rider when either falls asleep', () => {
    const asleep = (who: string, rolls: number[]) => {
      const match = party({ rolls });
      mount(match);
      inflict(match, who, 'unconscious');
      rollSaves(match);
      return [value(match, 'a', 'riding'), value(match, 'a', 'prone')];
    };
    expect(asleep('h', [2])).toEqual([false, true]);
    expect(asleep('h', [18])).toEqual([true, false]);
    // The Unconscious fail Dexterity saves.
    expect(asleep('a', [])).toEqual([false, true]);
  });
});
