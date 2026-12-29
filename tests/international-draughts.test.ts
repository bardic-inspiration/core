// The international draughts rules, checked position by position. Every rule
// asserted here is written in rulesets/international-draughts/ruleset.yaml; the
// runtime knows none of them.

import { describe, expect, it } from 'vitest';
import { Match, type Decision } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readMaps } from '../src/load.ts';
import { behaviorsFor, choose, loadScenario, play } from './helpers.ts';

const registry = loadRuleset('international-draughts');
const standard = loadScenarioFile(registry, 'international-draughts', 'standard');

type Piece = [owner: 'white' | 'black', x: number, y: number, king?: boolean];
const W = (x: number, y: number, king = false): Piece => ['white', x, y, king];
const B = (x: number, y: number, king = false): Piece => ['black', x, y, king];
const at = (x: number, y: number) => ({ x, y });

/** A scenario with just these pieces, named `w0`, `b1`, ... in the order given. */
const position = (pieces: Piece[], game: Record<string, unknown> = {}) =>
  loadScenario(registry, {
    format: 5,
    scenario: { id: 'position' },
    ruleset: { id: 'international-draughts', version: '0.1.2' },
    seats: { white: {}, black: {} },
    game,
    entities: pieces.map(([owner, x, y, king = false], i) => ({ id: `${owner[0]}${i}`, kind: 'piece', fields: { owner, pos: [x, y], king } })),
    end: standard.doc.end,
  }, { maps: readMaps('international-draughts') });

const start = (pieces: Piece[], game: Record<string, unknown> = {}) => new Match(registry, position(pieces, game), 1);
const moves = (decision: Decision) => decision.options.map((option) => option.params.to ?? option.params.path);
const pieces = (match: Match) => Object.values(match.state.entities).filter((entity) => entity.kind === 'piece');
const pieceAt = (match: Match, x: number, y: number) =>
  Object.entries(match.state.entities).find(([, e]) => e.kind === 'piece' && (e.fields.pos as { x: number }).x === x && (e.fields.pos as { y: number }).y === y)!;

describe('moving', () => {
  it('opens with nine steps for white', () => {
    const decision = new Match(registry, standard, 1).advance()!;
    expect(decision.seat).toBe('white');
    expect(decision.options).toHaveLength(9);
    expect(decision.options.every((option) => option.intent === 'step')).toBe(true);
  });

  it('lets a king fly along an open diagonal', () => {
    const decision = start([W(0, 0, true), B(9, 1)]).advance()!;
    expect(moves(decision)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => at(k, k)));
  });

  it('stops a king short of a piece it cannot take', () => {
    const decision = start([W(0, 0, true), B(3, 3), B(4, 4)]).advance()!;
    expect(decision.options).toEqual([1, 2].map((k) => ({ intent: 'step', params: { piece: 'w0', to: at(k, k) } })));
  });

  it('lets black move first when the scenario says so', () => {
    expect(start([W(0, 0), B(9, 9)], { first: 'black' }).advance()!.seat).toBe('black');
  });
});

describe('capturing', () => {
  it('lets a king take from a distance and land on any empty square beyond', () => {
    const decision = start([W(0, 0, true), B(3, 3), B(9, 1)]).advance()!;
    expect(decision.options).toEqual([4, 5, 6, 7, 8, 9].map((k) => ({ intent: 'capture', params: { piece: 'w0', path: [at(k, k)], taken: [at(3, 3)] } })));
  });

  it('lets a man take backwards, and makes the capture mandatory', () => {
    const decision = start([W(4, 4), W(0, 0), B(3, 3), B(9, 9)]).advance()!;
    expect(decision.options).toEqual([{ intent: 'capture', params: { piece: 'w0', path: [at(2, 2)], taken: [at(3, 3)] } }]);
  });

  it('offers only the capture that takes the most, a king counting as one piece', () => {
    // The man at (4,4) could take one king; the man at (0,2) takes two men.
    const decision = start([W(4, 4), W(0, 2), B(5, 3, true), B(1, 3), B(3, 5), B(9, 9)]).advance()!;
    expect(decision.options).toEqual([{ intent: 'capture', params: { piece: 'w1', path: [at(2, 4), at(4, 6)], taken: [at(1, 3), at(3, 5)] } }]);
  });

  it('leaves a taken piece on the board until the move ends, where it blocks', () => {
    // Were (2,2) lifted at once, the king could go on to take (3,1): four, not three.
    const decision = start([W(0, 0, true), B(2, 2), B(5, 3), B(5, 1), B(3, 1)]).advance()!;
    expect(decision.options).toEqual([{ intent: 'capture', params: { piece: 'w0', path: [at(4, 4), at(6, 2), at(4, 0)], taken: [at(2, 2), at(5, 3), at(5, 1)] } }]);
  });

  it('lets a piece return to the square it left, counting both ways round as one move', () => {
    const match = start([W(2, 2), B(3, 3), B(5, 3), B(5, 1), B(3, 1), B(9, 9)]);
    expect(moves(match.advance()!)).toEqual([[at(4, 4), at(6, 2), at(4, 0), at(2, 2)]]);
    match.submit(0);
    match.advance();
    expect(pieces(match)).toHaveLength(2);
  });
});

describe('promotion', () => {
  it('does not crown a man that only passes the far row while capturing', () => {
    const match = start([W(3, 7), B(4, 8), B(6, 8), B(0, 0)]);
    expect(moves(match.advance()!)).toEqual([[at(5, 9), at(7, 7)]]);
    match.submit(0);
    match.advance();
    expect(pieceAt(match, 7, 7)[1].fields.king).toBe(false);
  });

  it('crowns a man that ends its capture on the far row', () => {
    const match = start([W(3, 7), B(4, 8), B(0, 0)]);
    match.advance();
    match.submit(0);
    match.advance();
    expect(pieceAt(match, 5, 9)[1].fields.king).toBe(true);
  });

  it('crowns a man that steps onto the far row', () => {
    const match = start([W(0, 8), B(9, 1)]);
    choose(match, 'white', 'step', { to: at(1, 9) });
    match.advance();
    expect(pieceAt(match, 1, 9)[1].fields.king).toBe(true);
  });
});

describe('the end of a game', () => {
  it('is lost by the player with no move', () => {
    // Black's only man is pinned against the edge behind white's.
    const match = start([B(0, 2), W(1, 1), W(2, 0), W(6, 0)]);
    choose(match, 'white', 'step', { to: at(7, 1) });
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'win', winner: 'white' });
  });

  it('is drawn when a position stands for the third time', () => {
    // Two kings each, so none is alone. One king of each side goes out and back, twice.
    const match = start([W(0, 0, true), W(2, 0, true), B(1, 9, true), B(3, 9, true)]);
    const cycle = [[0, 0, 1, 1], [1, 9, 0, 8], [1, 1, 0, 0], [0, 8, 1, 9]];
    let plies = 0;
    while (match.advance()) {
      const [fx, fy, tx, ty] = cycle[plies++ % 4];
      match.choose({ intent: 'step', params: { piece: pieceAt(match, fx, fy)[0], to: at(tx, ty) } });
    }
    expect(plies).toBe(8);
    expect(match.outcome).toEqual({ result: 'draw', why: 'repetition' });
  });

  it('is drawn after twenty-five moves each of kings alone', () => {
    const match = start([W(0, 0, true), W(2, 0, true), B(1, 9, true), B(3, 9, true)], { quiet: 48 });
    choose(match, 'white', 'step', { piece: 'w0', to: at(1, 1) });
    choose(match, 'black', 'step', { piece: 'b2', to: at(0, 8) });
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', why: 'quiet' });
  });

  it('is drawn after five moves each when one king is chased by one', () => {
    let chases = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let state = seed;
      const pick = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
      const match = start([W(0, 0, true), B(9, 1, true)]);
      let made = 0;
      for (let d = match.advance(); d; d = match.advance()) {
        match.submit(Math.floor(pick() * d.options.length));
        made++;
      }
      if ((match.outcome as { why?: string }).why !== 'chase') continue;
      chases++;
      expect(made).toBe(10);
    }
    expect(chases).toBeGreaterThan(0);
  });

  it('is drawn after sixteen moves each when one king is chased by three', () => {
    const match = start([W(0, 0, true), W(2, 0, true), W(4, 0, true), B(9, 1, true)], { short: 32, chased: 30 });
    choose(match, 'white', 'step', { piece: 'w0', to: at(1, 1) });
    choose(match, 'black', 'step', { to: at(8, 0) });
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', why: 'chase' });
  });

  it('counts the chase afresh when a capture changes the pieces', () => {
    const match = start([W(0, 0, true), B(2, 2), B(9, 1, true)], { short: 32, chased: 30 });
    choose(match, 'white', 'capture', { path: [at(3, 3)] });
    match.advance();
    expect(match.state.game).toMatchObject({ short: 10, chased: 0 });
  });
});

describe('what players know', () => {
  it('declares every global and every field public', () => {
    for (const [name, global] of registry.globals) expect([name, global.public]).toEqual([name, true]);
  });

  it('tells the captures to the mover alone, and reports nothing about the position', () => {
    const match = start([W(4, 4), B(3, 3), B(9, 9)]);
    match.advance();
    const reports = match.log.filter((entry) => entry.t === 'observe');
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ report: 'capture' });
  });
});

// Published counts of move sequences from the opening (perft), counted through
// the ruleset by restoring the match at each decision and taking each option.
describe('perft', () => {
  const count = (match: Match, depth: number): number => {
    const decision = match.advance();
    if (!decision) return 0;
    if (depth === 1) return decision.options.length;
    const snapshot = match.snapshot();
    let total = 0;
    for (let i = 0; i < decision.options.length; i++) {
      const branch = Match.restore(registry, standard, snapshot);
      branch.advance();
      branch.submit(i);
      total += count(branch, depth - 1);
    }
    return total;
  };

  it('gives the published counts to depth 4', () => {
    expect([1, 2, 3, 4].map((depth) => count(new Match(registry, standard, 1), depth))).toEqual([9, 81, 658, 4265]);
  }, 120_000);
});

describe('the shipped players', () => {
  const behaviors = behaviorsFor(registry);

  it.each(['runner', 'keeper'])('%s does not step beside a man that could take it', (name) => {
    // From (4, 4), (5, 5) is beside the man on (6, 6) with (4, 4) left empty behind it, and (3, 5) is free.
    const match = start([W(4, 4), B(6, 6), B(9, 9)]);
    const options = match.advance()!.options;
    const scores = match.explainChoice(behaviors.byName.get(name)!).options.map(({ score }) => score);
    expect(options.map((option) => option.params.to)).toEqual(expect.arrayContaining([at(5, 5), at(3, 5)]));
    expect(options[scores.indexOf(Math.max(...scores))].params.to).toEqual(at(3, 5));
  });

  it('leave neither to win every game', () => {
    const results = [1, 2, 3, 4, 5, 6].map((seed) => play(registry, standard, seed).outcome.winner);
    expect(results).toContain('white');
    expect(results).toContain('black');
  }, 60_000);
});
