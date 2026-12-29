// The patterns the shipped games share (kit/patterns.yaml: `seats`, `chairs`, `onePerSquare`, `advance`,
// `quietCount`, `blocked`, `repetition`, `showdown`, `contacts`), each in a tiny game, and the rulesets that use them.

import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadScenario, Match } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { readProject } from '../src/node.ts';
import { compileWith, refusal } from './helpers.ts';

/** A tiny game of two seats: `extra` is merged over a player who can only stop. */
const game = (uses: unknown[], extra: Record<string, any> = {}): any => ({
  format: 5,
  ruleset: { id: 'table', version: '1.0.0' },
  seats: ['north', 'south'],
  uses,
  ...extra,
});

/** A board of four by four, for the games that stand pieces on one. */
const space = { grid: 'square', adjacency: 8 };
const board4 = { format: 5, map: { id: 'board' }, ruleset: { id: 'table', version: '1.0.0' }, width: 4, height: 4 };

const started = (ruleset: any, entities: Record<string, unknown>[] = [], end: unknown[] = []): Match => {
  const registry = compileWith(ruleset);
  const scenario = loadScenario(registry, {
    format: 5, scenario: { id: 'table' }, ruleset: { id: 'table', version: '1.0.0' },
    seats: { north: {}, south: {} }, ...(ruleset.space ? { map: 'board' } : {}), entities, end,
  }, ruleset.space ? { maps: { board: board4 } } : {});
  const match = new Match(registry, scenario, 'seed');
  match.advance();
  return match;
};

const stopper = { kinds: { player: { agent: { seat: 'seat' }, public: true, fields: { seat: { type: 'seat', public: true } } } } };
const stop = { stop: { actor: 'player', effects: [] } };
const ask = { prompt: { agent: 'all.player[0]', offer: ['stop'] } };

const north = { id: 'p0', kind: 'player', fields: { seat: 'north' } };

const ofKind = (match: Match, kind: string) =>
  Object.values(match.state.entities).filter((entity: any) => entity.kind === kind) as any[];

describe('seats', () => {
  it('seats one player for each seat, in the order of the seats', () => {
    const match = started(game([{ pattern: 'seats' }], { intents: stop, flow: [{ call: 'seatPlayers' }, ask] }));
    expect(ofKind(match, 'player').map((player) => player.fields.seat)).toEqual(['north', 'south']);
  });
});

describe('chairs', () => {
  const seated = game([{ pattern: 'chairs', with: { kind: 'player' } }], { ...stopper, intents: stop, flow: [ask] });
  const sit = (...chairs: number[]) => chairs.map((chair, at) => ({ id: `p${at}`, kind: 'player', fields: { seat: ['north', 'south'][at], chair } }));

  it('takes chairs numbered from 0, one to a player', () => {
    expect(ofKind(started(seated, sit(1, 0)), 'player')).toHaveLength(2);
    expect(refusal(() => started(seated, sit(0, 0)))).toContain('two players cannot share a chair');
    expect(refusal(() => started(seated, sit(0, 2)))).toContain('chairs are numbered from 0');
  });
});

describe('onePerSquare', () => {
  const board = game([{ pattern: 'onePerSquare', with: { kind: 'stone', off: 'a stone is on the board', shared: 'one stone to a square' } }], {
    space, kinds: { ...stopper.kinds, stone: { public: true } }, intents: stop, flow: [ask],
  });
  const stones = (...cells: number[][]) => cells.map(([x, y], at) => ({ id: `s${at}`, kind: 'stone', fields: { pos: [x, y] } }));

  it('refuses a stone off the board or on another', () => {
    expect(ofKind(started(board, [north, ...stones([0, 0], [1, 0])]), 'stone')).toHaveLength(2);
    expect(refusal(() => started(board, [north, ...stones([0, 0], [0, 0])]))).toContain('one stone to a square');
    expect(refusal(() => started(board, [north, ...stones([9, 9])]))).toContain('a stone is on the board');
  });
});

describe('advance', () => {
  it('gives each side the other\'s end of the board as its far row', () => {
    const ruleset = game([{ pattern: 'advance', with: { kind: 'stone', up: 'north' } }], {
      space, globals: { seen: { type: 'list<int>', default: [] } },
      kinds: { ...stopper.kinds, stone: { public: true } }, intents: stop,
      flow: [{ each: 's', in: 'all.stone', do: [{ set: { 'game.seen': 'game.seen + [s.forward, s.farRow]' } }] }, ask],
    });
    const match = started(ruleset, [north, ...['north', 'south'].map((owner) => ({ id: owner, kind: 'stone', fields: { owner } }))]);
    expect(match.state.game.seen).toEqual([1, 3, -1, 0]);
  });
});

describe('quietCount', () => {
  it('adds one for a quiet move and starts again after any other', () => {
    const counted = (...quiet: boolean[]) => started(game([{ pattern: 'quietCount' }], {
      ...stopper, intents: stop, flow: [...quiet.map((value) => ({ call: 'countQuiet', with: { quiet: String(value) } })), ask],
    }), [north]).state.game.quiet;
    expect(counted(true, true)).toBe(2);
    expect(counted(true, true, false)).toBe(0);
    expect(counted(true, false, true)).toBe(1);
  });
});

describe('blocked', () => {
  it('ends the match before anything else happens, naming the seat', () => {
    const ruleset = game([{ pattern: 'blocked' }], {
      ...stopper, intents: stop, flow: [{ call: 'block', with: { who: "'south'" } }, ask],
    });
    const match = started(ruleset, [], [{ at: 'blocked', when: "game.blocked == 'south'", outcome: { winner: "'north'" } }]);
    expect(match.outcome).toMatchObject({ winner: 'north' });
  });
});

describe('repetition', () => {
  it('counts a position by whose move it is and where the pieces stand, in board order', () => {
    const count = (next: string) => ({ call: 'countPosition', with: { next: `'${next}'` }, as: { count: 'count' } });
    const keep = { set: { 'game.counts': 'game.counts + [count]' } };
    const ruleset = game([{ pattern: 'repetition', with: { kind: 'stone', head: 'string(next)', text: "' ' + string(q.pos.x)" } }], {
      space, globals: { counts: { type: 'list<int>', default: [] } },
      kinds: { ...stopper.kinds, stone: { fields: { pos: 'cell' } } }, intents: stop,
      flow: [count('north'), keep, count('south'), keep, count('north'), keep, ask],
    });
    const match = started(ruleset, [north, ...[[2, 1], [3, 0]].map((pos, at) => ({ id: `s${at}`, kind: 'stone', fields: { pos } }))]);
    expect(match.state.game.counts).toEqual([1, 1, 2]);
    expect(match.state.game.seen).toEqual({ 'north 3 2': 2, 'south 3 2': 1 });
  });
});

describe('showdown', () => {
  const ruleset = game([{ pattern: 'showdown', with: { kind: 'player', cards: 'down' } }], {
    enums: { street: ['play', 'showdown'] },
    globals: { street: { type: 'street', default: 'play' } },
    kinds: { player: { ...stopper.kinds.player, fields: { ...stopper.kinds.player.fields, folded: { type: 'bool', public: true } } } },
    intents: stop, flow: [{ call: 'showHands' }, ask],
  });
  const hands = (folded: boolean) => [
    { id: 'p0', kind: 'player', fields: { seat: 'north', folded: false, down: [1] } },
    { id: 'p1', kind: 'player', fields: { seat: 'south', folded, down: [2] } },
  ];

  it('tells every player each live hand when more than one is in', () => {
    const match = started(ruleset, hands(false));
    expect(match.state.game.street).toBe('showdown');
    expect(JSON.stringify(match.log)).toContain('"report":"hands"');
  });

  it('shows nothing when one hand is left (INV-6)', () => {
    const match = started(ruleset, hands(true));
    expect(match.state.game.street).toBe('play');
    expect(JSON.stringify(match.log)).not.toContain('"report":"hands"');
  });

  it('refuses a ruleset without the street global', () => {
    expect(refusal(() => compileWith({ ...ruleset, globals: {} }))).toContain('street');
  });
});

describe('contacts', () => {
  // Scouts on a line. One knows of another by sight at 2 or nearer, and by sound at 3, when it is told only the place.
  const contacts = {
    pattern: 'contacts',
    with: {
      kind: 'player', report: 'contact', relation: 'knowsOf',
      facts: { apart: 'abs(who.at - c.at)', seen: 'apart <= 2', flag: "seen ? c.flag : ''" },
      knows: 'seen || apart == 3',
      shows: { at: 'c.at', flag: 'flag' },
      gone: 'abs(who.at - r.fields.at) <= 2',
    },
  };
  const withoutGone = { ...contacts, with: Object.fromEntries(Object.entries(contacts.with).filter(([name]) => name !== 'gone')) };
  const line = (steps: unknown[], use: unknown = contacts) => game([use], {
    kinds: { player: { ...stopper.kinds.player, fields: { ...stopper.kinds.player.fields, at: { type: 'int', default: 0 }, flag: { type: 'string', default: '' } } } },
    relations: { knowsOf: { from: 'player', to: 'player', inverse: 'knownBy' } },
    reports: { contact: { subject: 'player', fields: { at: 'int', flag: 'string' } } },
    intents: stop,
    flow: [{ let: { me: 'all.player[0]', other: 'all.player[1]' } }, ...steps, ask],
  });
  const tell = { call: 'contactTo', with: { who: 'me' } };
  const move = (at: number) => ({ set: { 'other.at': String(at) } });
  const run = (steps: unknown[], use?: unknown) => started(line(steps, use), [
    { ...north, fields: { seat: 'north', at: 0 } },
    { id: 'p1', kind: 'player', fields: { seat: 'south', at: 1, flag: 'red' } },
  ]);
  /** What `p0` was told of `p1`, in order: the fields of each report, or what was taken from it. */
  const told = (match: Match) => match.log.filter((entry: any) => entry.agent === 'p0' && entry.key === 'p1')
    .map((entry: any) => (entry.t === 'observe' ? { ...entry.fields } : entry.t === 'memory' ? entry.op : entry.t));
  const links = (match: Match) => match.state.links.knowsOf;

  it('refuses a caller-supplied comparison of the fields', () => {
    const use = { ...contacts, with: { ...contacts.with, same: 'r.fields.at == c.at' } };
    expect(refusal(() => compileWith(line([], use)))).toContain('pattern "contacts" has no param "same"');
  });

  it('tells an agent of each it knows of, itself included, and no one else', () => {
    const match = run([tell]);
    expect(told(match)).toEqual([{ at: 1, flag: 'red' }]);
    expect(links(match)).toEqual([['p0', 'p0'], ['p0', 'p1']]);
    expect(match.log.filter((entry: any) => entry.t === 'observe').map((entry: any) => entry.agent)).toEqual(['p0', 'p0']);
  });

  it('restores a withdrawn report even while the relation and recall still stand', () => {
    const take = { withdraw: { to: 'me', report: 'contact', key: 'other.id' } };
    expect(told(run([tell, take, tell]))).toEqual([{ at: 1, flag: 'red' }, 'withdraw', { at: 1, flag: 'red' }]);
  });

  it('tells nothing twice, and a change once', () => {
    expect(told(run([tell, tell, move(2), tell, tell]))).toEqual([{ at: 1, flag: 'red' }, { at: 2, flag: 'red' }]);
  });

  it('tells only what the facts allow of one it knows less of (INV-6)', () => {
    expect(told(run([move(3), tell, { set: { 'other.flag': "'blue'" } }, tell]))).toEqual([{ at: 3, flag: '' }]);
  });

  it('says nothing of one it has never known of (INV-6)', () => {
    const match = run([move(9), tell, move(8), tell]);
    expect(told(match)).toEqual([]);
    expect(links(match)).toEqual([['p0', 'p0']]);
  });

  it('takes back one it no longer knows of, and forgets it only where `gone` says so', () => {
    const near = run([tell, move(9), tell]);
    expect(told(near)).toEqual([{ at: 1, flag: 'red' }, 'withdraw', 'forget']);
    expect(links(near)).toEqual([['p0', 'p0']]);
    expect(told(run([move(3), tell, move(9), tell, tell]))).toEqual([{ at: 3, flag: '' }, 'withdraw']);
  });

  it('forgets everyone it no longer knows of by default', () => {
    expect(told(run([move(3), tell, move(9), tell, tell], withoutGone))).toEqual([{ at: 3, flag: '' }, 'withdraw', 'forget']);
  });

  it('tells it again of one that comes back just as it recalls it', () => {
    expect(told(run([move(3), tell, move(9), tell, move(3), tell]))).toEqual([{ at: 3, flag: '' }, 'withdraw', { at: 3, flag: '' }]);
  });
});

// ---- The shipped rulesets ------------------------------------------------------------------------------------

const rulesets = new URL('../rulesets/', import.meta.url);

/** Every shared pattern and the shipped rulesets that have its mechanic. */
const SHARED: Record<string, string[]> = {
  seats: ['checkers', 'chess', 'international-draughts'],
  advance: ['checkers', 'chess', 'international-draughts'],
  onePerSquare: ['checkers', 'chess', 'international-draughts', 'junkyard'],
  quietCount: ['checkers', 'chess', 'international-draughts'],
  blocked: ['checkers', 'chess', 'international-draughts'],
  repetition: ['checkers', 'chess', 'international-draughts'],
  chairs: ['gin-rummy', 'holdem', 'seven-card-stud', 'spades'],
  showdown: ['holdem', 'seven-card-stud'],
  contacts: ['dnd-5e-2024', 'pathfinder-2e-slice'],
};

describe('the shipped rulesets', () => {
  it.each(Object.entries(SHARED))('use %s wherever they have its mechanic', (pattern, users) => {
    expect(Object.keys(standardKit.patterns!)).toContain(pattern);
    const using = readdirSync(rulesets).sort().filter((name) => {
      const { ruleset, modules } = readProject(new URL(name, rulesets).pathname) as any;
      return [ruleset, ...Object.values(modules)].some((doc: any) => (doc.uses ?? []).some((use: { pattern: string }) => use.pattern === pattern));
    });
    expect(using).toEqual(users);
  });
});
