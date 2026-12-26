// The checkers rules, checked position by position. Every rule asserted here
// is written in rulesets/checkers/ruleset.yaml; the runtime knows none of them.

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { choose, loadScenario, refusal } from './helpers.ts';

const registry = loadRuleset('checkers');
const standard = loadScenarioFile(registry, 'checkers', 'standard');

/** A scenario with just these pieces: `[id, owner, x, y, king?]`. */
const position = (pieces: [string, string, number, number, boolean?][]) =>
  loadScenario(registry, {
    format: 4,
    scenario: { id: 'position' },
    ruleset: { id: 'checkers', version: '0.5.0' },
    seats: { red: {}, black: {} },
    entities: pieces.map(([id, owner, x, y, king = false]) => ({ id, kind: 'piece', fields: { owner, pos: [x, y], king } })),
    end: standard.doc.end,
  });

const at = (x: number, y: number) => ({ x, y });

describe('checkers', () => {
  it('gives red seven opening moves, all steps', () => {
    const decision = new Match(registry, standard, 1).advance()!;
    expect(decision.seat).toBe('red');
    expect(decision.options).toHaveLength(7);
    expect(decision.options.every((option) => option.intent === 'step')).toBe(true);
  });

  it('moves men forward only', () => {
    const match = new Match(registry, position([['r', 'red', 2, 2], ['b', 'black', 5, 5]]), 1);
    expect(match.advance()!.options.map((option) => option.params.to)).toEqual([at(3, 3), at(1, 3)]);
    choose(match, 'red', 'step', { to: at(3, 3) });
    expect(match.advance()!.options.map((option) => option.params.to)).toEqual([at(6, 4), at(4, 4)]);
  });

  it('makes a capture mandatory and removes the captured piece', () => {
    const match = new Match(registry, position([['r', 'red', 2, 2], ['r2', 'red', 6, 0], ['b', 'black', 3, 3], ['b2', 'black', 7, 7]]), 1);
    const decision = match.advance()!;
    expect(decision.options).toEqual([{ intent: 'jump', params: { piece: 'r', to: at(4, 4) } }]);
    match.submit(0);
    expect(match.advance()!.seat).toBe('black');
    expect(match.state.entities.b).toBeUndefined();
    expect(match.state.entities.r.fields.pos).toEqual(at(4, 4));
  });

  it('keeps the same piece jumping while it can', () => {
    const match = new Match(registry, position([['r', 'red', 0, 0], ['r2', 'red', 6, 0], ['b1', 'black', 1, 1], ['b2', 'black', 3, 3], ['b3', 'black', 7, 7]]), 1);
    choose(match, 'red', 'jump', { piece: 'r', to: at(2, 2) });
    // Still red's decision, and only the jumping piece may move.
    const next = match.advance()!;
    expect(next.seat).toBe('red');
    expect(next.options).toEqual([{ intent: 'jump', params: { piece: 'r', to: at(4, 4) } }]);
    match.submit(0);
    expect(match.advance()!.seat).toBe('black');
    expect(Object.entries(match.state.entities).filter(([, e]) => e.kind === 'piece').map(([id]) => id).sort()).toEqual(['b3', 'r', 'r2']);
  });

  it('crowns a man on the far row, and a king moves both ways', () => {
    const match = new Match(registry, position([['r', 'red', 0, 6], ['b', 'black', 7, 1]]), 1);
    choose(match, 'red', 'step', { to: at(1, 7) });
    match.advance();
    expect(match.state.entities.r.fields.king).toBe(true);
    choose(match, 'black', 'step', { to: at(6, 0) });
    expect(match.advance()!.options.map((option) => option.params.to)).toEqual([at(2, 6), at(0, 6)]);
  });

  it('ends when a seat cannot move, and the other seat wins', () => {
    // Black's only man is pinned against the edge behind two red men.
    const match = new Match(registry, position([['b', 'black', 0, 2], ['r1', 'red', 1, 1], ['r2', 'red', 2, 0], ['r3', 'red', 6, 0]]), 1);
    choose(match, 'red', 'step', { piece: 'r3', to: at(7, 1) });
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'win', winner: 'red' });
  });

  /** Walks a king each way round its own circuit of `red` and `black` squares until the match ends, and counts the moves. */
  const circle = (red: [number, number][], black: [number, number][]) => {
    const match = new Match(registry, position([['r', 'red', ...red[0], true], ['b', 'black', ...black[0], true]]), 1);
    let moves = 0;
    for (; match.advance() && moves < 200; moves++) {
      const [seat, path] = moves % 2 ? ['black', black] as const : ['red', red] as const;
      choose(match, seat, 'step', { to: at(...path[(Math.floor(moves / 2) + 1) % path.length]) });
    }
    return { moves, outcome: match.outcome };
  };

  it('draws a position that stands a third time with the same player to move', () => {
    // Each king goes back and forth: the start stands again after four moves, and again after eight.
    expect(circle([[0, 0], [1, 1]], [[7, 7], [6, 6]])).toEqual({ moves: 8, outcome: { result: 'draw', why: 'repetition' } });
  });

  it('draws after forty moves each by kings alone, with no capture', () => {
    // Circuits of 14 and 4 squares, so no position stands a third time in forty moves each.
    const top: [number, number][] = [[1, 5], [2, 4], [3, 5], [4, 4], [5, 5], [6, 4], [7, 5], [6, 6], [5, 7], [4, 6], [3, 7], [2, 6], [1, 7], [0, 6]];
    const bottom: [number, number][] = [[1, 1], [2, 2], [3, 1], [2, 0]];
    expect(circle(bottom, top)).toEqual({ moves: 80, outcome: { result: 'draw', why: 'forty moves' } });
  });

  it('refuses a position the kind checks rule out', () => {
    expect(refusal(() => position([['r', 'red', 1, 0]]))).toMatch(/dark square/);
    expect(refusal(() => position([['r', 'red', 2, 2], ['b', 'black', 2, 2]]))).toMatch(/cannot share a square/);
    expect(refusal(() => position([['r', 'red', 8, 8]]))).toMatch(/dark square/);
  });
});
