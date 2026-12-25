// The chess rules, checked position by position. Every rule asserted here is
// written in rulesets/chess/ruleset.yaml; the runtime knows none of them.

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { choose, loadScenario, refusal } from './helpers.ts';

const registry = loadRuleset('chess');
const standard = loadScenarioFile(registry, 'chess', 'standard');

const at = (square: string) => ({ x: square.charCodeAt(0) - 97, y: Number(square[1]) - 1 });
const name = (cell: { x: number; y: number }) => String.fromCharCode(97 + cell.x) + (cell.y + 1);

const TYPES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' } as const;

/**
 * A scenario with just these pieces, each as `'Ke1'`: upper case is white,
 * lower case black, and the id is the word itself. A trailing `'` says the
 * piece has moved.
 */
const position = (pieces: string, game: Record<string, unknown> = {}) =>
  loadScenario(registry, {
    format: 4,
    scenario: { id: 'position' },
    ruleset: { id: 'chess', version: registry.version },
    seats: { white: {}, black: {} },
    game,
    entities: pieces.split(' ').map((word) => ({
      id: word.replace("'", ''),
      kind: 'piece',
      fields: {
        owner: word[0] === word[0].toUpperCase() ? 'white' : 'black',
        type: TYPES[word[0].toLowerCase() as keyof typeof TYPES],
        pos: at(word.slice(1, 3)),
        moved: word.endsWith("'"),
      },
    })),
    end: standard.doc.end,
  });

const start = (pieces: string, game?: Record<string, unknown>) => new Match(registry, position(pieces, game), 1);

/** The squares the piece `id` may move to, sorted. */
const targets = (match: Match, id: string): string[] =>
  [...new Set(match.advance()!.options
    .filter((option) => option.intent === 'move' && option.params.piece === id)
    .map((option) => name(option.params.to as { x: number; y: number })))].sort();

const squares = (list: string) => list.split(' ').filter(Boolean).sort();

const offered = (match: Match): string[] => [...new Set(match.advance()!.options.map((option) => option.intent))].sort();

/** Plays `'e2e4'`, or `'b7b8=knight'`, for whoever is to move. */
function move(match: Match, step: string): void {
  const [path, becomes] = step.split('=');
  const from = at(path.slice(0, 2));
  const id = Object.entries(match.state.entities).find(
    ([, e]) => e.kind === 'piece' && name(e.fields.pos as { x: number; y: number }) === name(from),
  )![0];
  choose(match, match.advance()!.seat, 'move', { piece: id, to: at(path.slice(2, 4)), ...(becomes ? { becomes } : {}) });
  match.advance();
}

const play = (match: Match, steps: string) => steps.split(' ').forEach((step) => move(match, step));
const pieceOn = (match: Match, square: string) =>
  Object.values(match.state.entities).find((e) => e.kind === 'piece' && name(e.fields.pos as { x: number; y: number }) === square)?.fields;

describe('chess: how the pieces move', () => {
  it('gives white twenty opening moves', () => {
    const decision = new Match(registry, standard, 1).advance()!;
    expect(decision.seat).toBe('white');
    expect(decision.options.filter((option) => option.intent === 'move')).toHaveLength(20);
  });

  it.each([
    ['a knight', 'Nd4 Pe6', 'Nd4', 'b3 b5 c2 c6 e2 f3 f5'],
    ['a bishop, stopped by its own piece and taking the other side\'s', 'Bc1 Pe3 pa3', 'Bc1', 'b2 a3 d2'],
    ['a rook', 'Rd4 Pd6 pf4', 'Rd4', 'd5 d3 d2 d1 c4 b4 a4 e4 f4'],
    ['a queen', 'Qh1 Ph3 pg2 Pg1', 'Qh1', 'g2 h2'],
    ['a king', 'Pd2', 'Ka1', 'a2 b1 b2'],
  ])('moves %s', (_, extra, id, want) => {
    expect(targets(start(`Ka1 kh8 ${extra}`), id)).toEqual(squares(want));
  });

  it('moves a pawn one or two squares from home, one after, and takes diagonally', () => {
    const match = start('Ka1 kh8 Pb2 pc3 Pa4 Pe2 pe4 Pg3');
    expect(targets(match, 'Pb2')).toEqual(squares('b3 b4 c3'));
    expect(targets(match, 'Pa4')).toEqual(['a5']);
    expect(targets(match, 'Pe2')).toEqual(['e3']);
    expect(targets(match, 'Pg3')).toEqual(['g4']);
  });
});

describe('chess: check', () => {
  it('lets only a move that ends the check be made', () => {
    const match = start('Ke1 re8 Ra4 Bg2 kh8');
    expect(targets(match, 'Ke1')).toEqual(squares('d1 d2 f1 f2'));
    expect(targets(match, 'Ra4')).toEqual(['e4']);
    expect(targets(match, 'Bg2')).toEqual(['e4']);
  });

  it('holds a pinned piece to the line of the pin', () => {
    const match = start('Ke1 Re4 Nd2 re8 bb4 kh8');
    expect(targets(match, 'Re4')).toEqual(squares('e2 e3 e5 e6 e7 e8'));
    expect(targets(match, 'Nd2')).toEqual([]);
  });

  it('keeps a king off attacked squares, the square behind it included', () => {
    expect(targets(start('Ke4 ra4 kh8'), 'Ke4')).toEqual(squares('d3 d5 e3 e5 f3 f5'));
  });
});

describe('chess: how a game ends', () => {
  it('gives checkmate to the side that mates', () => {
    const match = new Match(registry, standard, 1);
    play(match, 'f2f3 e7e5 g2g4 d8h4');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'win', winner: 'black' });
  });

  it('draws a stalemate', () => {
    const match = start('Kc1 Qb1 ka8');
    move(match, 'b1b6');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', reason: 'stalemate' });
  });

  it('lets a player resign', () => {
    const match = start('Ke1 Qd1 ke8');
    choose(match, 'white', 'resign');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'win', winner: 'black', reason: 'resignation' });
  });

  it('draws by agreement, offered once a turn and answered by the other player', () => {
    const match = start('Ke1 Qd1 ke8');
    choose(match, 'white', 'offerDraw');
    expect(match.advance()!.seat).toBe('black');
    expect(offered(match)).toEqual(['acceptDraw', 'declineDraw']);
    choose(match, 'black', 'declineDraw');
    expect(match.advance()!.seat).toBe('white');
    expect(offered(match)).toEqual(['move', 'resign']);
    move(match, 'd1d2');
    expect(offered(match)).toEqual(['move', 'offerDraw', 'resign']);
    choose(match, 'black', 'offerDraw');
    choose(match, 'white', 'acceptDraw');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', reason: 'agreement' });
  });

  it('lets a draw be claimed at fifty moves', () => {
    const match = start('Ke1 Ra1 ke8 ra8', { quiet: 99 });
    expect(offered(match)).not.toContain('claimDraw');
    move(match, 'a1a2');
    choose(match, 'black', 'claimDraw');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', reason: 'fifty moves' });
  });

  it('draws by itself at seventy-five moves, unless the last one mates', () => {
    const quiet = start('Ke1 Ra1 ke8 ra8', { quiet: 149 });
    move(quiet, 'a1a2');
    expect(quiet.advance()).toBeNull();
    expect(quiet.outcome).toEqual({ result: 'draw', reason: 'seventy-five moves' });

    const mate = start('Kg6 Ra1 kg8', { quiet: 149 });
    move(mate, 'a1a8');
    expect(mate.advance()).toBeNull();
    expect(mate.outcome).toEqual({ result: 'win', winner: 'white' });
  });

  const shuffle = 'g1f3 g8f6 f3g1 f6g8';

  it('lets a draw be claimed at the third repetition, and draws at the fifth', () => {
    const match = new Match(registry, standard, 1);
    play(match, shuffle);
    expect(offered(match)).not.toContain('claimDraw');
    play(match, shuffle);
    expect(offered(match)).toContain('claimDraw');
    play(match, `${shuffle} ${shuffle}`);
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', reason: 'fivefold repetition' });
  });

  it('names the repetition a claimed draw rests on', () => {
    const match = new Match(registry, standard, 1);
    play(match, `${shuffle} ${shuffle}`);
    choose(match, 'white', 'claimDraw');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', reason: 'threefold repetition' });
  });

  it('counts positions apart when a castling right differs, and only then', () => {
    // The rook's move gives up the right, so the first position never recurs.
    const lost = start('Ke1 Rh1 ke8');
    play(lost, 'h1h2 e8d8 h2h1 d8e8');
    expect(lost.state.game.repeats).toBe(1);
    // With the king already moved no right is left to give up.
    const none = start("Ke1' Rh1 ke8'");
    play(none, 'h1h2 e8d8 h2h1 d8e8');
    expect(none.state.game.repeats).toBe(2);
  });

  it('counts a two-square advance apart only when it can be taken en passant', () => {
    const idle = start('Ke1 Pa2 ke8');
    play(idle, 'a2a4 e8d8 e1d1 d8e8 d1e1');
    expect(idle.state.game.repeats).toBe(2);
    const takeable = start('Ke1 Pa2 ke8 pb4');
    play(takeable, 'a2a4 e8d8 e1d1 d8e8 d1e1');
    expect(takeable.state.game.repeats).toBe(1);
  });

  it.each([
    ['two bare kings', 'Ke1 ke8 rd2'],
    ['one knight', 'Ke1 Nb1 ke8 pd2'],
    ['bishops that all stand on one colour', 'Ke1 Bc1 ke8 ba3 pd2'],
  ])('draws on insufficient material: %s', (_, pieces) => {
    const match = start(pieces);
    move(match, 'e1d2');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'draw', reason: 'insufficient material' });
  });

  it('plays on with bishops of both colours', () => {
    const match = start('Ke1 Bc1 ke8 bc8');
    move(match, 'e1d2');
    expect(match.advance()).not.toBeNull();
  });
});

describe('chess: castling', () => {
  const castles = (pieces: string) => {
    const match = start(pieces);
    return targets(match, 'Ke1').filter((square) => square === 'g1' || square === 'c1');
  };

  it('castles either side, and the rook crosses the king', () => {
    expect(castles('Ke1 Ra1 Rh1 ke8')).toEqual(['c1', 'g1']);
    const short = start('Ke1 Ra1 Rh1 ke8');
    move(short, 'e1g1');
    expect(pieceOn(short, 'f1')!.type).toBe('rook');
    expect(pieceOn(short, 'g1')!.type).toBe('king');
    const long = start('Ke1 Ra1 Rh1 ke8');
    move(long, 'e1c1');
    expect(pieceOn(long, 'd1')!.type).toBe('rook');
  });

  it.each([
    ['the king has moved', "Ke1' Ra1 Rh1 ke8", []],
    ['a rook has moved', "Ke1 Ra1' Rh1 ke8", ['g1']],
    ['a piece stands between', 'Ke1 Ra1 Rh1 Nb1 ke8', ['g1']],
    ['the king is in check', 'Ke1 Ra1 Rh1 re8 kh8', []],
    ['the king would cross an attacked square', 'Ke1 Ra1 Rh1 rf8 ke8', ['c1']],
    ['the king would land on one', 'Ke1 Ra1 Rh1 rc8 ke8', ['g1']],
    ['only the rook crosses one', 'Ke1 Ra1 rb8 ke8', ['c1']],
  ])('refuses when %s', (_, pieces, want) => {
    expect(castles(pieces)).toEqual(want);
  });
});

describe('chess: en passant', () => {
  it('takes a pawn that has just advanced two squares', () => {
    const match = start('Ke1 Pe5 ke8 pd7', { turn: 'black' });
    move(match, 'd7d5');
    expect(targets(match, 'Pe5')).toEqual(['d6', 'e6']);
    move(match, 'e5d6');
    expect(pieceOn(match, 'd5')).toBeUndefined();
    expect(match.state.entities.pd7).toBeUndefined();
  });

  it('lasts one move', () => {
    const match = start('Ke1 Pe5 ke8 pd7', { turn: 'black' });
    play(match, 'd7d5 e1d1 e8f8');
    expect(targets(match, 'Pe5')).toEqual(['e6']);
  });

  it('may not uncover the king along the rank', () => {
    const match = start('Ka5 Pe5 rh5 kh8 pd7', { turn: 'black' });
    move(match, 'd7d5');
    expect(targets(match, 'Pe5')).toEqual(['e6']);
  });
});

describe('chess: promotion', () => {
  it('offers the four pieces, on a quiet move and on a capture', () => {
    const match = start('Ke1 Pb7 ra8 kh7');
    const options = match.advance()!.options.filter((option) => option.params.piece === 'Pb7');
    expect(options.map((option) => `${name(option.params.to as { x: number; y: number })}=${option.params.becomes}`).sort())
      .toEqual(squares('a8=bishop a8=knight a8=queen a8=rook b8=bishop b8=knight b8=queen b8=rook'));
    move(match, 'b7a8=knight');
    expect(pieceOn(match, 'a8')).toMatchObject({ type: 'knight', owner: 'white' });
    expect(match.state.entities.ra8).toBeUndefined();
  });
});

describe('chess: what is told', () => {
  it('counts moves as a FEN record does', () => {
    const match = new Match(registry, standard, 1);
    play(match, 'e2e4');
    expect(match.state.game).toMatchObject({ fullmove: 1, turn: 'black', quiet: 0 });
    play(match, 'g8f6');
    expect(match.state.game).toMatchObject({ fullmove: 2, turn: 'white', quiet: 1 });
  });

  it('keeps the position public, with no report', () => {
    const match = new Match(registry, standard, 1);
    play(match, 'e2e4 e7e5');
    expect(registry.kinds.get('piece')!.public).toBe(true);
    expect([...registry.kinds.get('piece')!.fields.values()].every((field) => field.public)).toBe(true);
    for (const global of ['turn', 'quiet', 'fullmove', 'repeats']) expect(registry.globals.get(global)!.public).toBe(true);
    expect(match.log.some((event) => event.t === 'observe')).toBe(false);
  });

  it('refuses two pieces on one square', () => {
    expect(refusal(() => position('Ke1 ke8 Ne1'))).toMatch(/cannot share a square/);
  });
});
