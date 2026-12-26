// Movement, position, falling, cover, grappling and mounts, one unit of the coverage ledger at a time
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import { compileExpression, type Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s as dice, fields, inflict, offers, rule, signals as emitted, table, value as read, withModule, type Table, type Who } from './dnd-table.ts';

type At = [number, number, number];
const at = (x: number, y = 0, z = 0) => ({ x, y, z });

const LEGEND = {
  '.': {},
  '#': { terrain: 'rock' },
  '~': { terrain: 'water' },
  '/': { terrain: 'stairs' },
  H: { terrain: 'ladder' },
  '"': { terrain: 'difficult' },
  w: { low: 3 },
  W: { low: 4 },
  e: { terrain: 'earth' },
  p: { terrain: 'rock', grip: 'poor' },
  n: { terrain: 'rock', grip: 'none' },
  b: { terrain: 'bars', cover: 3 },
  t: { cover: 3 },
};
/** A map from its levels, lowest first, each a list of rows. Four levels of air stand above what is drawn. */
const map = (...rows: string[][]) => ({ legend: LEGEND, rows, levels: rows.length + 4 });
/** One row of squares, seen from the side: the last string is the bottom level. */
const side = (...levels: string[]) => map(...[...levels].reverse().map((row) => [row]));

const play = (who: Who[], options: Table = {}) => table(who, options);
/** A creature alone at its turn, with a foe far off so that the match goes on. */
const alone = (space: Record<string, unknown>, a: Omit<Who, 'id'> = {}, far: At = [15, 0, 0], options: Table = {}) =>
  play([{ id: 'a', at: [0, 0, 0], ...a }, { id: 'z', at: far }], { space, ...options });
const FLAT = map([' '.repeat(16).replaceAll(' ', '.')]);

// What a choice does is done once the match has advanced to the next decision.
const after = (match: Match, id: string) => (match.advance(), fields(match, id));
const value = (match: Match, id: string, path: string) => (match.advance(), read(match, id, path));
const signals = (match: Match, name: string) => (match.advance(), emitted(match, name));
const d20s = (match: Match) => (match.advance(), dice(match));
const pos = (match: Match, id = 'a') => after(match, id).pos as { x: number; y: number; z: number };
const left = (match: Match, id = 'a') => after(match, id).movement as number;
const step = (match: Match, x: number, y = 0, z = 0, mode = 'walk', seat = 'a') => choose(match, seat, 'move', { mode, to: at(x, y, z) });
const jump = (match: Match, x: number, y = 0, z = 0, seat = 'a') => choose(match, seat, 'jump', { to: at(x, y, z) });
const may = (match: Match, x: number, y = 0, z = 0, mode = 'walk', intent = 'move') => {
  rollSaves(match);
  return match.request().options.some((o) => o.intent === intent && o.params.mode === mode && JSON.stringify(o.params.to) === JSON.stringify(at(x, y, z)));
};
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - (after(match, id).hp as number);

describe('a creature’s space', () => {
  const big = { fields: { size: 'large', hitDice: 8 } };

  it('is as many squares on a side as its size says, and as tall', () => {
    for (const [size, squares] of [['small', 1], ['medium', 1], ['large', 2], ['huge', 3], ['gargantuan', 4]] as const) {
      const match = alone(map(Array(6).fill('................')), { fields: { size, hitDice: 30 } }, [15, 5, 0]);
      expect([size, value(match, 'a', 'takes')]).toEqual([size, squares]);
    }
  });

  it('counts range from the nearest square of one to the nearest of the other', () => {
    const match = play([{ id: 'a', at: [3, 0, 0], wields: ['club'] }, { id: 'b', at: [0, 0, 0], ...big }], { space: map(['......', '......']) });
    // The Large creature covers x 0 and 1, so it is 10 feet from x 3, and 5 from x 2.
    expect(offers(match)).not.toContain('attack');
    step(match, 2, 0, 0);
    expect(offers(match)).toContain('attack');
  });

  it('is squeezed where only a space one size smaller fits, at 5 feet more a step, and may stay there', () => {
    // A door one square wide in a wall one square thick.
    const house = map(['..#...', '......', '..#...'], ['..#...', '..#...', '..#...']);
    const match = play([{ id: 'a', at: [0, 1, 0], ...big }, { id: 'z', at: [5, 2, 0] }], { space: house });
    const speed = left(match);
    step(match, 1, 1);
    expect([value(match, 'a', 'takes'), speed - left(match)]).toEqual([1, 10]);
    step(match, 2, 1);
    step(match, 3, 1);
    expect([value(match, 'a', 'takes'), pos(match)]).toEqual([2, at(3, 1)]);
  });

  it('pays nothing for squeezing through if it is amorphous', () => {
    const house = map(['..#...', '......', '..#...'], ['..#...', '..#...', '..#...']);
    const match = play([{ id: 'a', at: [0, 1, 0], fields: { ...big.fields, amorphous: true } }, { id: 'z', at: [5, 2, 0] }], { space: house });
    const speed = left(match);
    step(match, 1, 1);
    expect([value(match, 'a', 'takes'), speed - left(match)]).toEqual([1, 5]);
  });

  it('goes through no opening two sizes too small, and no wall', () => {
    // A Huge creature needs 2 by 2, and the door is 1 square.
    const house = map(['...#..', '......', '...#..'], ['...#..', '...#..', '...#..'], ['...#..', '...#..', '...#..']);
    const match = play([{ id: 'a', at: [0, 0, 0], fields: { size: 'huge', hitDice: 20 } }, { id: 'z', at: [5, 2, 0] }], { space: house });
    // It squeezes up to the door, and can go no farther.
    step(match, 1, 0);
    expect([0, 1, 2].some((y) => may(match, 2, y))).toBe(false);
  });

  it('squeezes down through a hole in a floor, both ways', () => {
    const floor = map(['......', '......'], ['##.###', '######']);
    const match = play([{ id: 'a', at: [2, 0, 2], fields: { size: 'large', hitDice: 8, flySpeed: 60, hold: 'flying' } }, { id: 'z', at: [5, 1, 3] }], { space: floor });
    step(match, 2, 0, 1, 'fly');
    expect([value(match, 'a', 'takes'), pos(match)]).toEqual([1, at(2, 0, 1)]);
    step(match, 2, 0, 0, 'fly');
    step(match, 2, 0, 1, 'fly');
    step(match, 2, 0, 2, 'fly');
    expect([value(match, 'a', 'takes'), pos(match)]).toEqual([2, at(2, 0, 2)]);
  });

  it('is not pushed where only a squeeze would fit it', () => {
    const match = play([{ id: 'a', at: [3, 0, 0] }, { id: 'b', at: [1, 0, 0], fields: { size: 'large', hitDice: 8 } }], { space: map(['#.....', '#.....']), rolls: [2] });
    choose(match, 'a', 'shove', { target: 'b', outcome: 'push' });
    choose(match, 'b', 'braceStr');
    rollSaves(match);
    expect([signals(match, 'save.rolled')[0].saved, pos(match, 'b')]).toEqual([false, at(1)]);
  });

  it('keeps a space when occupied or filled cells are around it: occupied means a creature or an object is in it', () => {
    const match = alone(map(['.#..............']));
    expect(may(match, 1)).toBe(false);
  });
});

describe('moving', () => {
  it('takes 5 feet a square up to its Speed, diagonals among them, and no farther', () => {
    const match = alone(map(['................', '................']));
    for (let x = 1; x <= 6; x++) step(match, x, x % 2);
    expect([left(match), offers(match).includes('move')]).toEqual([0, false]);
  });

  it('may move between the attacks of an Attack action', () => {
    const match = play([{ id: 'a', wields: ['club'], fields: { attacksPerAction: 2 } }, { id: 'b', at: [2, 2], fields: { hitDice: 20 } }], { rolls: [15, 1, 15, 1] });
    choose(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    choose(match, 'a', 'move', { to: at(1, 1) });
    expect(offers(match)).toContain('attack');
  });

  it('costs 10 feet a square in Difficult Terrain, however many things make it so', () => {
    const match = alone(map(['."w.............']));
    step(match, 1);
    expect(left(match)).toBe(20);
    step(match, 2);
    expect(left(match)).toBe(10);
  });

  it('crawls while Prone, at 1 extra foot a foot, 2 in Difficult Terrain, and in no other mode', () => {
    const match = alone(map(['.."........']), {}, [10, 0, 0]);
    choose(match, 'a', 'dropProne');
    expect(may(match, 1, 0, 0, 'walk')).toBe(false);
    step(match, 1, 0, 0, 'crawl');
    expect(left(match)).toBe(20);
    step(match, 2, 0, 0, 'crawl');
    expect(left(match)).toBe(5);
  });

  it('goes Prone without action or movement, unless its Speed is 0', () => {
    const match = alone(FLAT);
    choose(match, 'a', 'dropProne');
    expect([value(match, 'a', 'prone'), left(match), after(match, 'a').action]).toEqual([true, 30, 1]);
    const held = play([{ id: 'a', has: 'grappled', by: 'b' }, { id: 'b', at: [2, 2] }]);
    expect(offers(held)).not.toContain('dropProne');
  });

  it('walks up and down stairs, and no other step of walking changes level', () => {
    const match = alone(side('....', './##'), { at: [0, 0, 0] });
    step(match, 1);
    expect(may(match, 2, 0, 1)).toBe(true);
    step(match, 2, 0, 1);
    expect([pos(match), may(match, 1, 0, 0)]).toEqual([at(2, 0, 1), true]);
    const flat = alone(side('...', '...'));
    expect(may(flat, 1, 0, 1)).toBe(false);
  });
});

describe('climbing', () => {
  // A ledge 10 feet high.
  const cliff = side('...##..', '...##..');
  const up = (space: Record<string, unknown>, who: Omit<Who, 'id'> = {}, rolls: number[] = []) =>
    play([{ id: 'a', at: [2, 0, 0], ...who }, { id: 'z', at: [6, 0, 0] }], { space, rolls });

  it('costs 1 extra foot a foot, up a wall and over its edge', () => {
    const match = up(cliff);
    step(match, 2, 0, 1, 'climb');
    expect([left(match), after(match, 'a').hold]).toEqual([20, 'climbing']);
    step(match, 2, 0, 2, 'climb');
    step(match, 3, 0, 2, 'climb');
    expect([pos(match), after(match, 'a').hold, left(match)]).toEqual([at(3, 0, 2), 'ground', 0]);
  });

  it('pays no extra with a Climb Speed, and uses it', () => {
    const match = up(cliff, { fields: { climbSpeed: 20 } });
    step(match, 2, 0, 1, 'climb');
    step(match, 2, 0, 2, 'climb');
    step(match, 3, 0, 2, 'climb');
    expect(left(match)).toBe(15);
    step(match, 4, 0, 2);
    // What it has walked and climbed comes off each speed: 30 walking, less 20.
    expect(left(match)).toBe(10);
  });

  it('takes a DC 15 Athletics check on a surface hard to hold, and fails where it was', () => {
    const slick = side('...pp..', '...pp..');
    const fail = up(slick, {}, [2]);
    step(fail, 2, 0, 1, 'climb');
    expect([pos(fail), left(fail), d20s(fail)]).toEqual([at(2), 20, 3]);
    const hold = up(slick, {}, [15]);
    step(hold, 2, 0, 1, 'climb');
    expect(pos(hold)).toEqual(at(2, 0, 1));
    // One check a turn.
    step(hold, 2, 0, 2, 'climb');
    // Initiative takes two d20s, and the climb one.
    expect(d20s(hold)).toBe(3);
  });

  it('cannot climb a surface with nothing to hold, but with a Climb Speed', () => {
    const smooth = side('...nn..', '...nn..');
    expect(may(up(smooth), 2, 0, 1, 'climb')).toBe(false);
    expect(may(up(smooth, { fields: { climbSpeed: 30 } }), 2, 0, 1, 'climb')).toBe(true);
  });
});

describe('swimming and burrowing', () => {
  const pool = map(['#~~~~~#'], ['.......']);
  const swimmer = (who: Omit<Who, 'id'> = {}) => play([{ id: 'a', at: [1, 0, 0], ...who }, { id: 'z', at: [6, 0, 1] }], { space: pool });

  it('swims at 1 extra foot a foot without a Swim Speed, and walks into no water', () => {
    const match = swimmer();
    step(match, 2, 0, 0, 'swim');
    expect([left(match), may(match, 3, 0, 0, 'walk')]).toEqual([20, false]);
  });

  it('swims with a Swim Speed at no extra cost', () => {
    const match = swimmer({ fields: { swimSpeed: 30 } });
    step(match, 2, 0, 0, 'swim');
    expect(left(match)).toBe(25);
  });

  it('burrows through earth with a Burrow Speed, and no rock', () => {
    const ground = map(['.eee#'], ['.....']);
    const match = play([{ id: 'a', at: [0, 0, 0], fields: { burrowSpeed: 20 } }, { id: 'z', at: [4, 0, 1] }], { space: ground });
    step(match, 1, 0, 0, 'burrow');
    // Of its 20 feet, 5 are spent: the movement it has walking is 25.
    expect([pos(match), left(match), may(match, 2, 0, 0, 'walk'), may(match, 4, 0, 0, 'burrow')]).toEqual([at(1), 25, false, false]);
    const none = play([{ id: 'a', at: [0, 0, 0] }, { id: 'z', at: [4, 0, 1] }], { space: ground });
    expect(may(none, 1, 0, 0, 'burrow')).toBe(false);
  });
});

describe('speeds', () => {
  const flyer = { fields: { flySpeed: 60 } };

  it('takes what has been moved from the new speed when it changes to another', () => {
    const match = alone(FLAT, flyer);
    for (let x = 1; x <= 4; x++) step(match, x);
    // 20 feet walked: 40 of 60 left to fly.
    for (let x = 5; x <= 12; x++) step(match, x, 0, 0, 'fly');
    expect(offers(match)).not.toContain('move');
  });

  it('takes a penalty to Speed from each special speed too', () => {
    const match = alone(FLAT, { fields: { flySpeed: 60, exhaustion: 2 } });
    for (let x = 1; x <= 4; x++) step(match, x);
    // Speed 20, all walked, and Fly Speed 50, 30 of it left.
    expect([may(match, 5, 0, 0, 'walk'), may(match, 5, 0, 0, 'fly')]).toEqual([false, true]);
  });

  it('halves special speeds when Speed is halved', () => {
    const reg = withModule({ requires: ['core', 'combat'], kinds: { creature: { derived: { speedHalved: { sources: { torpor: 'true' } } } } } });
    const match = alone(FLAT, flyer, [15, 0, 0], { reg });
    expect([value(match, 'a', 'pace'), value(match, 'a', 'speeds')[4]]).toEqual([15, 30]);
  });

  it('may Dash with a special speed in place of Speed', () => {
    const match = alone(FLAT, flyer);
    choose(match, 'a', 'specialDash', { mode: 'fly' });
    expect([left(match), after(match, 'a').action]).toEqual([90, 0]);
  });
});

describe('flying and falling', () => {
  const air = map(['........'], ['........'], ['........'], ['........'], ['........']);
  const aloft = (z: number, fieldsOf: Record<string, unknown> = {}, rolls: number[] = [], options: Table = {}) =>
    play([{ id: 'a', at: [0, 0, z], fields: { flySpeed: 30, hold: 'flying', hitDice: 40, ...fieldsOf } }, { id: 'z', at: [7, 0, 0] }], { space: air, rolls, ...options });

  it('falls 10 feet for 1d6 Bludgeoning damage, and lands Prone', () => {
    const match = aloft(4);
    const high = play([{ id: 'a', at: [0, 0, 4], fields: { hitDice: 40 } }, { id: 'z', at: [7, 0, 0] }], { space: air, rolls: [3, 4] });
    expect([pos(high), lost(high, 'a'), value(high, 'a', 'prone')]).toEqual([at(0), 7, true]);
    expect(pos(match)).toEqual(at(0, 0, 4));
  });

  it('takes 20d6 at most', () => {
    const match = play([{ id: 'a', at: [0, 0, 49], fields: { hitDice: 60 } }, { id: 'z', at: [7, 0, 0] }], { space: { width: 8, height: 1, levels: 50 }, rolls: Array(20).fill(3) });
    const fall = match.log.find((event) => event.t === 'roll' && (event as { d: number }).d === 6) as { n: number };
    expect(fall.n).toBe(20);
  });

  it('takes no damage and stays up from a drop of 5 feet', () => {
    const match = play([{ id: 'a', at: [0, 0, 1] }, { id: 'z', at: [7, 0, 0] }], { space: air });
    expect([pos(match), lost(match, 'a'), value(match, 'a', 'prone')]).toEqual([at(0), 0, false]);
  });

  it('falls when a flyer is Incapacitated, Prone, or at Speed 0, unless it can hover', () => {
    for (const condition of ['incapacitated', 'prone', 'restrained']) {
      const match = aloft(4, {}, [2, 3]);
      inflict(match, 'a', condition);
      expect([condition, pos(match).z]).toEqual([condition, 0]);
      const hovering = aloft(4, { hovers: true });
      inflict(hovering, 'a', condition);
      expect([condition, pos(hovering).z]).toEqual([condition, 4]);
    }
  });

  it('halves the damage of a fall into water with its Reaction and a DC 15 check', () => {
    const lake = map(['~~~~~~~~'], ['........'], ['........'], ['........'], ['........']);
    const match = play([{ id: 'a', at: [0, 0, 4], fields: { hitDice: 40 } }, { id: 'z', at: [7, 0, 0] }], { space: lake });
    choose(match, 'a', 'breakFall', { skill: 'athletics' });
    expect([pos(match).z, d20s(match)]).toEqual([0, 3]);
  });

  it('lets a reaction to the fall take from the damage, or slow it', () => {
    const slowed = withModule({ requires: ['combat'], reactions: [{ on: 'creature.falling', do: [{ let: { slowed: true } }] }] });
    const match = play([{ id: 'a', at: [0, 0, 20], fields: { hitDice: 40 } }, { id: 'z', at: [7, 0, 0] }], { space: { width: 8, height: 1, levels: 22 }, reg: slowed });
    // 60 feet at once, and the rest on its turn, unhurt.
    expect([pos(match).z, lost(match, 'a')]).toEqual([0, 0]);
    const lessened = withModule({ requires: ['combat'], reactions: [{ on: 'creature.falling', do: [{ let: { less: 4 } }] }] });
    const softer = play([{ id: 'a', at: [0, 0, 4], fields: { hitDice: 40 } }, { id: 'z', at: [7, 0, 0] }], { space: air, reg: lessened, rolls: [3, 4] });
    expect(lost(softer, 'a')).toBe(3);
  });

  it('walks off an edge and falls, giving no Opportunity Attack on the way down', () => {
    const match = play([{ id: 'a', at: [1, 0, 4], fields: { hitDice: 40 } }, { id: 'z', at: [7, 0, 0] }], { space: side('........', '##......', '##......', '##......', '##......'), rolls: [2, 4] });
    step(match, 2, 0, 4);
    expect([pos(match), lost(match, 'a')]).toEqual([at(2), 6]);
    expect(signals(match, 'creature.falling')[0].feet).toBe(20);
  });
});

describe('jumping', () => {
  // Str 16: a running Long Jump of 16 feet, a standing one of 8. A pit two squares wide.
  const pit = side('..........', '...  ....', '##..######').valueOf() as Record<string, unknown>;
  const gap = side('..........', '###..#####', '###..#####');
  const runner = (rolls: number[] = [], space: Record<string, unknown> = gap, from = 0) =>
    play([{ id: 'a', at: [from, 0, 2] }, { id: 'z', at: [9, 0, 2] }], { space, rolls });

  it('clears a pit two squares wide from a run of 10 feet, a foot of movement for each jumped', () => {
    void pit;
    const match = runner();
    step(match, 1, 0, 2);
    step(match, 2, 0, 2);
    jump(match, 5, 0, 2);
    expect([pos(match), left(match)]).toEqual([at(5, 0, 2), 5]);
  });

  it('covers half from where it stands', () => {
    const match = runner([], gap, 2);
    rollSaves(match);
    expect(match.request().options.filter((o) => o.intent === 'jump').map((o) => (o.params.to as { x: number }).x)).not.toContain(5);
  });

  it('takes a DC 10 Athletics check to clear a low obstacle, and stops before it on a failure', () => {
    const wall = side('..w.......', '##########');
    const over = play([{ id: 'a', at: [0, 0, 1] }, { id: 'z', at: [9, 0, 1] }], { space: side('...w......', '##########'), rolls: [15] });
    step(over, 1, 0, 1);
    step(over, 2, 0, 1);
    jump(over, 5, 0, 1);
    expect(pos(over)).toEqual(at(5, 0, 1));
    const trip = play([{ id: 'a', at: [0, 0, 1] }, { id: 'z', at: [9, 0, 1] }], { space: side('...w......', '##########'), rolls: [2] });
    step(trip, 1, 0, 1);
    step(trip, 2, 0, 1);
    jump(trip, 5, 0, 1);
    expect(pos(trip)).toEqual(at(2, 0, 1));
    void wall;
  });

  it('takes a DC 10 Acrobatics check to land in Difficult Terrain, or is Prone', () => {
    const scrub = side('....."....', '##########');
    const run = (roll: number) => {
      const match = play([{ id: 'a', at: [0, 0, 1] }, { id: 'z', at: [9, 0, 1] }], { space: scrub, rolls: [roll] });
      step(match, 1, 0, 1);
      step(match, 2, 0, 1);
      jump(match, 5, 0, 1);
      return value(match, 'a', 'prone');
    };
    expect([run(15), run(2)]).toEqual([false, true]);
  });

  it('jumps up 3 plus its Strength modifier feet from a run, and half as much standing', () => {
    const match = alone(map(['........'], ['........'], ['........']), {}, [7, 0, 0]);
    const upTo = () => {
      rollSaves(match);
      return Math.max(0, ...match.request().options.filter((o) => o.intent === 'jump' && (o.params.to as { x: number }).x === pos(match).x)
        .map((o) => (o.params.to as { z: number }).z));
    };
    // 3 feet standing is under a square.
    expect(upTo()).toBe(0);
    step(match, 1);
    step(match, 2);
    // 6 feet from a run is one square.
    expect(upTo()).toBe(1);
  });

  it('reaches from the top of a High Jump, and comes down with its turn', () => {
    const match = play([{ id: 'a', at: [0, 0, 0], wields: ['club'] }, { id: 'z', at: [3, 0, 2], fields: { flySpeed: 30, hold: 'flying' } }], { space: map(['....'], ['....'], ['....']) });
    step(match, 1);
    step(match, 2);
    expect(offers(match)).not.toContain('attack');
    jump(match, 2, 0, 1);
    expect([after(match, 'a').hold, offers(match).includes('attack')]).toEqual(['jumping', true]);
    choose(match, 'a', 'endTurn');
    match.advance();
    expect(pos(match)).toEqual(at(2));
  });

  it('steps off a High Jump onto a ledge', () => {
    const match = play([{ id: 'a', at: [0, 0, 0] }, { id: 'z', at: [7, 0, 0] }], { space: side('......', '...##.') });
    step(match, 1);
    step(match, 2);
    jump(match, 3, 0, 1);
    expect([pos(match), after(match, 'a').hold]).toEqual([at(3, 0, 1), 'ground']);
  });
});

describe('other creatures', () => {
  const row = map(['........']);
  const two = (b: Omit<Who, 'id'>, a: Omit<Who, 'id'> = {}, options: Table = {}) =>
    play([{ id: 'a', at: [0, 0, 0], ...a }, { id: 'b', at: [1, 0, 0], ...b }], { space: row, ...options });

  it('is passed through when an ally, Incapacitated or Tiny, or two sizes different, and not otherwise', () => {
    expect(may(two({}), 1)).toBe(false);
    expect(may(two({}, { side: 's' }), 1)).toBe(false);
    expect(may(two({ side: 's' }, { side: 's' }), 1)).toBe(true);
    expect(may(two({ has: 'incapacitated' }), 1)).toBe(true);
    expect(may(two({ fields: { size: 'tiny' } }), 1)).toBe(true);
    expect(may(two({ fields: { size: 'large', hitDice: 8 } }, { fields: { size: 'tiny' } }), 1)).toBe(true);
    expect(may(two({ fields: { size: 'large', hitDice: 8 } }), 1)).toBe(false);
  });

  it('is Difficult Terrain to pass through unless it is Tiny or an ally', () => {
    const cost = (b: Omit<Who, 'id'>, a: Omit<Who, 'id'> = {}) => {
      const match = two(b, a);
      step(match, 1);
      return 30 - left(match);
    };
    expect([cost({ side: 's' }, { side: 's' }), cost({ fields: { size: 'tiny' } }), cost({ has: 'incapacitated' })]).toEqual([5, 5, 10]);
  });

  it('is left again before anything else, so no move ends in its space', () => {
    const match = two({ side: 's' }, { side: 's', wields: ['club'] });
    step(match, 1);
    expect([...new Set(offers(match))]).toEqual(['move']);
    step(match, 2);
    expect(offers(match)).toContain('endTurn');
    // With too little left to get out again, counting each step as Difficult Terrain, it is not entered.
    const slow = two({ side: 's' }, { side: 's', fields: { speed: 15 } });
    expect(may(slow, 1)).toBe(false);
    expect(may(two({ side: 's' }, { side: 's', fields: { speed: 20 } }), 1)).toBe(true);
  });

  it('leaves one Prone that ends its turn there, unless it is Tiny or the larger', () => {
    const shared = (mine: Record<string, unknown>, theirs: Record<string, unknown> = {}) => {
      // Grappled, it has Speed 0 and can only end its turn where it is.
      const match = play([{ id: 'a', at: [1, 0, 0], side: 's', has: 'grappled', fields: mine }, { id: 'b', at: [1, 0, 0], side: 's', fields: theirs }], { space: row });
      choose(match, 'a', 'endTurn');
      return value(match, 'a', 'prone');
    };
    expect([shared({}), shared({ size: 'tiny' }), shared({ size: 'large', hitDice: 8 })]).toEqual([true, false, false]);
  });
});

describe('cover', () => {
  // A bow at 40 feet, +4 to hit against Armor Class 10. `seen` puts what is between.
  const shot = (space: Record<string, unknown>, roll: number, target: Omit<Who, 'id'> = {}, other: Who[] = []) => {
    const match = play([{ id: 'a', at: [0, 0, 0], wields: ['bow'] }, { id: 'b', at: [8, 0, 0], ...target }, ...other], { space, rolls: [roll, 1] });
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    return lost(match, 'b') > 0;
  };
  const open = map(['..........']);

  it('gives +2 to Armor Class for half the target covered, by an obstacle', () => {
    const wall = map(['....w.....']);
    expect([shot(open, 6), shot(wall, 7), shot(wall, 8)]).toEqual([true, false, true]);
  });

  it('gives +5 for three quarters covered, by an object', () => {
    const tall = map(['....W.....']);
    const trunk = map(['....t.....']);
    for (const space of [tall, trunk]) expect([shot(space, 10), shot(space, 11)]).toEqual([false, true]);
  });

  it('takes half from a creature, and never more', () => {
    const crowd = [{ id: 'c', at: [4, 0, 0] as At }];
    expect([shot(open, 7, {}, crowd), shot(open, 8, {}, crowd)]).toEqual([false, true]);
  });

  it('counts the most protective cover alone', () => {
    const both = map(['...wt.....']);
    expect([shot(both, 10), shot(both, 11)]).toEqual([false, true]);
  });

  it('counts only what is between the two', () => {
    expect(shot(map(['.........W']), 6)).toBe(true);
  });

  it('cannot aim at a target wholly covered', () => {
    const match = play([{ id: 'a', at: [0, 0, 0], wields: ['bow'] }, { id: 'b', at: [8, 0, 0] }], { space: map(['....#.....'], ['....#.....'], ['....#.....'], ['....#.....'], ['....#.....'], ['....#.....'], ['....#.....'], ['....#.....']) });
    expect(offers(match)).not.toContain('attack');
  });

  it('gives a Large creature none from a wall a Medium one has it from, and none to a line from above', () => {
    expect(shot(map(['....w.....', '....w.....']), 7, { fields: { size: 'large', hitDice: 8 } })).toBe(true);
    const match = play([{ id: 'a', at: [0, 0, 3], wields: ['bow'], fields: { flySpeed: 30, hold: 'flying' } }, { id: 'b', at: [8, 0, 0] }], { space: map(['....w.....']), rolls: [7, 1] });
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    expect(lost(match, 'b')).toBeGreaterThan(0);
  });

  it('adds to a Dexterity saving throw', () => {
    const saved = (space: Record<string, unknown>) => {
      // A burst with a range of 30 feet, so that the point that catches `b` alone is short of it.
      const short = { id: 'short', kind: 'spell', fields: { name: 'short', level: 3, form: 'area', shape: 'sphere', size: 20, range: 30, dice: 8, damageType: 'fire' } };
      const match = play([{ id: 'a', at: [0, 0, 0], knows: ['short'], fields: { slots: { 3: 1 } } }, { id: 'b', at: [8, 0, 0] }], { space, entities: [short], rolls: [1, 1, 1, 1, 1, 1, 1, 1, 6] });
      choose(match, 'a', 'castAt', { spell: 'short', mark: 'b', at: at(6) });
      rollSaves(match);
      return signals(match, 'save.rolled')[0].saved;
    };
    // The same die, 6, saves only with the +5 of Three-Quarters Cover from the point of origin.
    expect([saved(open), saved(map(['.......W..']))]).toEqual([false, true]);
  });
});

describe('Opportunity Attacks', () => {
  it('are a Reaction with a melee weapon or an Unarmed Strike, just before the target leaves reach', () => {
    const match = play([{ id: 'a', at: [1, 2] }, { id: 'b', at: [2, 2], wields: ['club'] }]);
    choose(match, 'a', 'move', { to: at(0, 2) });
    expect([offers(match), pos(match)]).toEqual([['opportunityAttack', 'opportunityPunch', 'holdReaction'], at(1, 2)]);
    choose(match, 'b', 'opportunityPunch', { target: 'a' });
    expect(after(match, 'b').reaction).toBe(0);
  });

  it('come of no movement that is not the creature’s own', () => {
    const match = play([{ id: 'a', at: [1, 2], wields: ['club'] }, { id: 'b', at: [2, 2] }, { id: 'c', at: [3, 2], side: 'a' }], { rolls: [1] });
    choose(match, 'a', 'shove', { target: 'b', outcome: 'push' });
    choose(match, 'b', 'braceStr');
    expect(offers(match)).not.toContain('opportunityAttack');
  });
});

describe('unarmed strikes', () => {
  const pair = (b: Omit<Who, 'id'> = {}, rolls: number[] = [], a: Omit<Who, 'id'> = {}) =>
    play([{ id: 'a', ...a }, { id: 'b', at: [2, 2], ...b }], { rolls });

  it('is one attack of the Attack action', () => {
    const match = pair({}, [15], { fields: { attacksPerAction: 2 } });
    choose(match, 'a', 'punch', { target: 'b' });
    expect([after(match, 'a').action, after(match, 'a').attacksLeft]).toEqual([0, 1]);
  });

  it('attacks with Strength and Proficiency Bonus for 1 plus the Strength modifier', () => {
    // +5 to hit: a 5 meets Armor Class 10.
    const match = pair({}, [5]);
    choose(match, 'a', 'punch', { target: 'b' });
    expect(lost(match, 'b')).toBe(4);
  });

  it('grapples on a failed save, Strength or Dexterity as the target chooses, against 8 plus modifier and bonus', () => {
    const match = pair({}, [2]);
    choose(match, 'a', 'grapple', { target: 'b' });
    expect(offers(match)).toEqual(['braceStr', 'braceDex']);
    choose(match, 'b', 'braceDex');
    rollSaves(match);
    match.advance();
    expect([signals(match, 'save.rolled')[0].dc, signals(match, 'save.rolled')[0].ability, value(match, 'b', 'halted')]).toEqual([13, 'dex', true]);
  });

  const grabbed = (who: Who[] = [], rolls: number[] = [], options: Table = {}) => {
    const match = play([{ id: 'a', at: [1, 2] }, { id: 'b', at: [2, 2] }, ...who], { rolls: [2, ...rolls], ...options });
    choose(match, 'a', 'grapple', { target: 'b' });
    choose(match, 'b', 'braceStr');
    rollSaves(match);
    match.advance();
    return match;
  };

  it('needs a free hand, and a target at most one size larger', () => {
    const full = pair({}, [], { wields: ['club'], fields: {} });
    expect(offers(full)).toContain('grapple');
    const shield = play([{ id: 'a', wields: ['club', 'bow'] }, { id: 'b', at: [2, 2] }]);
    expect(offers(shield)).not.toContain('grapple');
    expect(offers(pair({ fields: { size: 'huge', hitDice: 20 } }))).not.toContain('grapple');
    expect(offers(pair({ fields: { size: 'huge', hitDice: 20 } }))).not.toContain('shove');
  });

  it('holds one creature to a hand', () => {
    const match = grabbed([{ id: 'c', at: [1, 1] }], [], {});
    expect([value(match, 'a', 'handsBusy'), value(match, 'a', 'grapplees')]).toEqual([1, ['b']]);
  });

  it('is escaped with an action and an Athletics or Acrobatics check against the same DC', () => {
    const match = grabbed([], [15]);
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'breakGrapple', { grappler: 'a', skill: 'athletics' });
    // A 15 on Athletics meets the DC of 13.
    expect([value(match, 'b', 'halted'), after(match, 'b').action]).toEqual([false, 0]);
  });

  it('ends when the grappler is Incapacitated', () => {
    const match = grabbed();
    inflict(match, 'a', 'incapacitated');
    expect(value(match, 'b', 'halted')).toBe(false);
  });

  it('ends when the two are farther apart than its range', () => {
    const match = grabbed([{ id: 'c', at: [1, 1], side: 'a' }], [2]);
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    choose(match, 'c', 'shove', { target: 'b', outcome: 'push' });
    choose(match, 'b', 'braceStr');
    rollSaves(match);
    expect([pos(match, 'b'), value(match, 'b', 'halted')]).toEqual([at(3, 3), false]);
  });

  it('is released at any time without an action', () => {
    const match = grabbed();
    choose(match, 'a', 'release', { target: 'b' });
    expect([value(match, 'b', 'halted'), after(match, 'a').action]).toEqual([false, 0]);
  });

  it('drags what it holds, at 1 extra foot a foot unless that is Tiny or two sizes smaller', () => {
    const match = grabbed();
    step(match, 0, 2);
    expect([pos(match, 'b'), left(match)]).toEqual([at(1, 2), 20]);
    const tiny = play([{ id: 'a', at: [1, 2] }, { id: 'b', at: [2, 2], fields: { size: 'tiny' } }], { rolls: [2] });
    choose(tiny, 'a', 'grapple', { target: 'b' });
    choose(tiny, 'b', 'braceStr');
    step(tiny, 0, 2);
    expect(left(tiny)).toBe(25);
  });

  it('shoves 5 feet away or Prone on a failed save', () => {
    const push = pair({}, [2]);
    choose(push, 'a', 'shove', { target: 'b', outcome: 'push' });
    choose(push, 'b', 'braceStr');
    rollSaves(push);
    push.advance();
    expect(pos(push, 'b')).toEqual(at(3, 2));
    const down = pair({}, [2]);
    choose(down, 'a', 'shove', { target: 'b', outcome: 'prone' });
    choose(down, 'b', 'braceStr');
    rollSaves(down);
    down.advance();
    expect(value(down, 'b', 'prone')).toBe(true);
  });
});

describe('Help with an attack', () => {
  const three = (rolls: number[] = []) => play([{ id: 'a', at: [1, 2], side: 's' }, { id: 'b', at: [2, 2] }, { id: 'c', at: [3, 2], side: 's', wields: ['club'] }], { rolls });

  it('gives an ally’s next attack against an enemy within 5 feet Advantage', () => {
    const match = three([2, 15, 1]);
    choose(match, 'a', 'helpAttack', { target: 'b' });
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    const before = d20s(match);
    choose(match, 'c', 'attack', { weapon: 'club', target: 'b' });
    expect(d20s(match) - before).toBe(2);
  });

  it('lapses unused at the start of the helper’s next turn', () => {
    const match = three();
    choose(match, 'a', 'helpAttack', { target: 'b' });
    for (const seat of ['a', 'b', 'c']) choose(match, seat, 'endTurn');
    match.advance();
    expect(value(match, 'b', 'effects.size()')).toBe(0);
  });
});

describe('underwater', () => {
  const deep = map(['~~~~~~~~~~~~']);
  const fight = (a: Omit<Who, 'id'>, rolls: number[], b: At = [1, 0, 0]) => play([{ id: 'a', at: [0, 0, 0], ...a }, { id: 'b', at: b }], { space: deep, rolls });

  it('gives a melee attack Disadvantage without a Swim Speed, unless it pierces', () => {
    const dice = (a: Omit<Who, 'id'>) => {
      const match = fight(a, [1, 1]);
      const before = d20s(match);
      choose(match, 'a', 'attack', { weapon: 'club', target: 'b' });
      return d20s(match) - before;
    };
    expect([dice({ wields: ['club'] }), dice({ wields: ['club'], fields: { swimSpeed: 30 } })]).toEqual([2, 1]);
  });

  it('misses with a ranged weapon past its normal range, and has Disadvantage within it', () => {
    const match = fight({ wields: ['bow'] }, [], [8, 0, 0]);
    const before = d20s(match);
    choose(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    expect(d20s(match) - before).toBe(2);
    const far = play([{ id: 'a', at: [0, 0, 0], wields: ['dart'] }, { id: 'b', at: [8, 0, 0] }], {
      space: deep,
      entities: [{ id: 'dart', kind: 'weapon', fields: { name: 'dart', dice: 1, die: 4, damageType: 'piercing', ranged: true, range: 20, longRange: 60 } }],
    });
    const then = d20s(far);
    choose(far, 'a', 'attack', { weapon: 'dart', target: 'b' });
    expect([d20s(far) - then, lost(far, 'b')]).toEqual([0, 0]);
  });

  it('gives Resistance to Fire', () => {
    const match = fight({}, []);
    rule(match, 'b', 'hurt', { amount: 10, damageType: 'fire' });
    expect(lost(match, 'b')).toBe(5);
  });
});

describe('mounts', () => {
  const horse = (more: Record<string, unknown> = {}): Who => ({ id: 'h', at: [2, 0, 0], side: 's', fields: { size: 'large', hitDice: 8, speed: 60, mountable: true, trained: true, ...more } });
  const rider = (more: Omit<Who, 'id'> = {}): Who => ({ id: 'a', at: [1, 0, 0], side: 's', ...more });
  const field = map(Array(4).fill('................'));
  const ride = (who: Who[], control = 'controlled', options: Table = {}) => {
    const match = play(who, { space: field, ...options });
    choose(match, 'a', 'mount', { steed: 'h', control });
    match.advance();
    return match;
  };
  const foe: Who = { id: 'z', at: [14, 0, 0] };

  it('is willing, at least a size larger, of suitable anatomy, and within 5 feet', () => {
    const offered = (who: Who[]) => offers(play(who, { space: field })).includes('mount');
    expect(offered([rider(), horse(), foe])).toBe(true);
    expect(offered([rider(), horse({ mountable: false }), foe])).toBe(false);
    expect(offered([rider(), horse({ size: 'medium' }), foe])).toBe(false);
    expect(offered([rider({ side: 'x' }), horse(), foe])).toBe(false);
    expect(offered([rider({ at: [0, 3, 0] }), horse({}), foe])).toBe(false);
  });

  it('costs half of Speed to mount, and to dismount within 5 feet', () => {
    const match = ride([rider(), horse(), foe]);
    expect([left(match), pos(match), value(match, 'a', 'takes')]).toEqual([15, at(2), 2]);
    choose(match, 'a', 'dismount', { to: at(1) });
    expect([left(match), pos(match), value(match, 'a', 'mounted')]).toEqual([0, at(1), false]);
  });

  it('is controlled only if trained to take a rider', () => {
    const match = play([rider(), horse({ trained: false }), foe], { space: field });
    rollSaves(match);
    expect(match.request().options.filter((o) => o.intent === 'mount').map((o) => o.params.control)).toEqual(['independent']);
  });

  it('takes the rider’s Initiative when controlled, and moves on the rider’s turn', () => {
    const match = ride([rider(), horse(), foe]);
    expect(after(match, 'h').initiative).toBe(after(match, 'a').initiative);
    choose(match, 'a', 'ride', { mode: 'walk', to: at(3) });
    expect([pos(match, 'h'), pos(match), after(match, 'h').movement]).toEqual([at(3), at(3), 55]);
    expect(offers(match)).not.toContain('move');
    choose(match, 'a', 'endTurn');
    // The horse has no turn of its own: the foe is next.
    expect(match.advance()!.seat).toBe('z');
  });

  it('can only Dash, Disengage or Dodge when controlled', () => {
    const match = ride([rider(), horse(), foe]);
    expect(offers(match)).toEqual(expect.arrayContaining(['rideDash', 'rideDisengage']));
    choose(match, 'a', 'rideDash', { mode: 'walk' });
    expect([after(match, 'h').movement, after(match, 'h').action]).toEqual([120, 0]);
  });

  it('moves and acts on the turn it is mounted', () => {
    const match = ride([rider(), horse(), foe]);
    expect([after(match, 'h').movement, after(match, 'h').action]).toEqual([60, 1]);
  });

  it('keeps its Initiative and acts as it likes when independent', () => {
    const match = ride([rider(), horse(), foe], 'independent');
    expect(offers(match)).not.toContain('ride');
    choose(match, 'a', 'endTurn');
    choose(match, 'h', 'move', { to: at(3) });
    expect(pos(match)).toEqual(at(3));
  });

  const thrown = (saddle: string, rolls: number[]) => {
    const match = ride([rider({}), horse({ saddle }), { id: 'z', at: [4, 0, 0] }], 'independent', { rolls });
    choose(match, 'a', 'endTurn');
    choose(match, 'h', 'endTurn');
    return match;
  };

  it('has the rider save or fall off when the mount is moved against its will', () => {
    const match = thrown('riding', [2, 2]);
    choose(match, 'z', 'shove', { target: 'h', outcome: 'push' });
    choose(match, 'h', 'braceStr');
    rollSaves(match);
    match.advance();
    expect([value(match, 'a', 'riding'), value(match, 'a', 'prone')]).toEqual([false, true]);
  });

  it('has the rider save or fall off when rider or mount is knocked Prone', () => {
    const match = ride([rider(), horse(), foe], 'independent', { rolls: [2] });
    inflict(match, 'h', 'prone');
    rollSaves(match);
    match.advance();
    expect(value(match, 'a', 'riding')).toBe(false);
  });

  it('lands a fallen rider Prone in a free space within 5 feet of the mount', () => {
    const match = ride([rider(), horse(), foe], 'independent', { rolls: [2] });
    inflict(match, 'a', 'prone');
    rollSaves(match);
    match.advance();
    const landed = pos(match);
    expect([value(match, 'a', 'riding'), value(match, 'a', 'prone'), value(match, 'a', 'takes'), landed.x >= 1 && landed.x <= 4]).toEqual([false, true, 1, true]);
  });

  it('gives Advantage on the save to stay on with a Military Saddle', () => {
    const match = ride([rider(), horse({ saddle: 'military' }), foe], 'independent', { rolls: [2, 15] });
    inflict(match, 'h', 'prone');
    rollSaves(match);
    match.advance();
    expect(value(match, 'a', 'riding')).toBe(true);
  });

  it('needs an Exotic Saddle to ride a swimming or flying mount', () => {
    const offered = (saddle: string) => offers(play([rider(), horse({ flySpeed: 60, saddle }), foe], { space: field })).includes('mount');
    expect([offered('riding'), offered('exotic')]).toEqual([false, true]);
  });
});

describe('a path', () => {
  it('prices a way as its steps cost', () => {
    const match = alone(map(['."w.............']));
    const cost = compileExpression(match.registry, "pathCost('way', cell(0, 0, 0), cell(3, 0, 0), all.creature.first(), 'walk')");
    expect(cost.evaluate(match.state, match.scenario)).toBe(25);
    for (let x = 1; x <= 3; x++) step(match, x);
    expect(30 - left(match)).toBe(25);
  });
});

describe('a changed form', () => {
  const bear = { id: 'bear', kind: 'statBlock', fields: { name: 'Bear', ac: 11, size: 'large', cr: '1', hitDice: 4, ability: { str: 16, dex: 10, con: 14, int: 2, wis: 12, cha: 7 }, speed: 30 } };
  const grow = (space: Record<string, unknown>, where: At) => {
    const match = play([{ id: 'a', at: where }, { id: 'z', at: [7, 0, 0] }], {
      space, entities: [bear, { id: 'beasts', kind: 'catalogue', fields: { name: 'Beasts' } }], links: [{ rel: 'offers', from: 'beasts', to: 'bear' }],
    });
    rule(match, 'a', 'assumeShape', { form: 'bear', keeps: 'polymorph', temporary: 3, lasts: 0 });
    return [value(match, 'a', 'curSize'), pos(match)];
  };

  it('grows where it stands, or moves to where it fits and covers what it covered, and else does not change', () => {
    expect(grow(map(['........', '........']), [0, 0, 0])).toEqual(['large', at(0)]);
    // Against the far wall of a room two squares wide, it takes the square behind it too.
    expect(grow(map(['##......', '##......'], ['##......', '##......']), [3, 0, 0])).toEqual(['large', at(3)]);
    expect(grow(map(['...#....', '...#....'], ['...#....', '...#....']), [2, 0, 0])).toEqual(['large', at(1)]);
    // A corridor one square wide holds no Large space whole.
    expect(grow(map(['........', '########'], ['........', '########']), [2, 0, 0])).toEqual(['medium', at(2)]);
  });

  const cub = { id: 'cub', kind: 'statBlock', fields: { ...bear.fields, name: 'Cub', size: 'medium' } };
  /** A Large `a` takes a Medium form, steps to `x`, and its form ends. */
  const shrunk = (space: Record<string, unknown>, x: number) => {
    const match = play([{ id: 'a', at: [0, 0, 0], fields: { size: 'large', hitDice: 8 } }, { id: 'z', at: [7, 0, 0] }], {
      space, entities: [cub, { id: 'beasts', kind: 'catalogue', fields: { name: 'Beasts' } }], links: [{ rel: 'offers', from: 'beasts', to: 'cub' }],
    });
    rule(match, 'a', 'assumeShape', { form: 'cub', keeps: 'polymorph', temporary: 3, lasts: 0 });
    for (let to = 1; to <= x; to++) step(match, to);
    match.advance();
    rule(match, 'a', 'revertShape', {});
    return [value(match, 'a', 'curSize'), pos(match)];
  };

  it('keeps its form where it would have no room to grow back, and else moves as taking a form does', () => {
    // A corridor one square wide holds no Large space whole.
    expect(shrunk(map(['........', '....####'], ['........', '....####']), 5)).toEqual(['medium', at(5)]);
    // Against the end of a room two squares wide, it takes the square behind it too.
    expect(shrunk(map(['....#...', '....#...'], ['....#...', '....#...']), 3)).toEqual(['large', at(2)]);
  });
});

describe('falling with a mount', () => {
  it('takes the rider down with it', () => {
    const ledge = map(...Array(4).fill(['##..............', '##..............']), Array(2).fill('................'));
    const match = play([
      { id: 'a', at: [1, 0, 4], side: 's', fields: { hitDice: 40 } },
      { id: 'h', at: [2, 0, 4], side: 's', fields: { size: 'large', hitDice: 40, flySpeed: 30, hold: 'flying', mountable: true, saddle: 'exotic' } },
      { id: 'z', at: [14, 0, 0] },
    ], { space: ledge, rolls: [3, 3, 15, 3, 3] });
    choose(match, 'a', 'mount', { steed: 'h', control: 'independent' });
    match.advance();
    inflict(match, 'h', 'incapacitated');
    rollSaves(match);
    expect([pos(match, 'h').z, pos(match).z]).toEqual([0, 0]);
    expect(lost(match, 'a')).toBeGreaterThan(0);
  });
});
