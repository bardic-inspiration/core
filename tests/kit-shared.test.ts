// The patterns the shipped games share (kit/patterns.yaml: `seats`, `chairs`, `onePerSquare`, `advance`,
// `quietCount`, `blocked`, `repetition`, `showdown`), each in a tiny game, and the rulesets that use them.

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { loadScenario, Match } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { compileWith, refusal } from './helpers.ts';

/** A tiny game of two seats: `extra` is merged over a player who can only stop. */
const game = (uses: unknown[], extra: Record<string, any> = {}): any => ({
  format: 4,
  ruleset: { id: 'table', version: '1.0.0' },
  seats: ['north', 'south'],
  uses,
  ...extra,
});

/** A board of four by four, for the games that stand pieces on one. */
const space = { grid: 'square', adjacency: 8 };
const board4 = { format: 4, map: { id: 'board' }, ruleset: { id: 'table', version: '1.0.0' }, width: 4, height: 4 };

const started = (ruleset: any, entities: Record<string, unknown>[] = [], end: unknown[] = []): Match => {
  const registry = compileWith(ruleset);
  const scenario = loadScenario(registry, {
    format: 4, scenario: { id: 'table' }, ruleset: { id: 'table', version: '1.0.0' },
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
};

describe('the shipped rulesets', () => {
  it.each(Object.entries(SHARED))('use %s wherever they have its mechanic', (pattern, users) => {
    expect(Object.keys(standardKit.patterns!)).toContain(pattern);
    const using = readdirSync(rulesets).sort().filter((name) => {
      const doc = parse(readFileSync(new URL(`${name}/ruleset.yaml`, rulesets), 'utf8'));
      return (doc.uses ?? []).some((use: { pattern: string }) => use.pattern === pattern);
    });
    expect(using).toEqual(users);
  });
});
