// SPIKE (#183): checkmate, stalemate, and a PGN game replayed as decisions.
import { Match, replay, fold, type Decision } from '../src/index.ts';
import { fromFen, registry } from './perft.ts';

const FILES = 'abcdefgh';
const sq = (c: { x: number; y: number }) => `${FILES[c.x]}${c.y + 1}`;
const LETTER: Record<string, string> = { knight: 'N', bishop: 'B', rook: 'R', queen: 'Q', king: 'K', pawn: '' };

/** The index of the option a SAN move names, found from the offer and the public board alone. */
function san(match: Match, decision: Decision, move: string): number {
  const clean = move.replace(/[+#!?x]/g, '');
  const pieces = match.state.entities;
  const hits = decision.options.flatMap((option, i) => {
    const piece = pieces[option.params.piece as string].fields as { type: string; pos: { x: number; y: number } };
    const to = option.params.to as { x: number; y: number };
    if (clean === 'O-O' || clean === 'O-O-O') {
      return piece.type === 'king' && to.x - piece.pos.x === (clean === 'O-O' ? 2 : -2) ? [i] : [];
    }
    const m = /^([NBRQK]?)([a-h]?)([1-8]?)([a-h][1-8])(?:=([NBRQ]))?$/.exec(clean)!;
    if (LETTER[piece.type] !== m[1] || sq(to) !== m[4]) return [];
    if (m[2] && FILES[piece.pos.x] !== m[2]) return [];
    if (m[3] && String(piece.pos.y + 1) !== m[3]) return [];
    if (piece.type === 'pawn' && Math.abs(to.x - piece.pos.x) === 2) return [];
    if (m[5] ? LETTER[option.params.becomes as string] !== m[5] : option.params.becomes !== piece.type) return [];
    return [i];
  });
  if (hits.length !== 1) throw new Error(`${move}: ${hits.length} options match`);
  return hits[0];
}

function playPgn(fen: string, moves: string) {
  const scenario = fromFen(fen);
  const match = new Match(registry, scenario, 1);
  for (const move of moves.split(/\s+/).filter((m) => m && !/^\d+\.+$/.test(m))) {
    const decision = match.advance();
    if (!decision) throw new Error(`the match ended before ${move}`);
    match.submit(san(match, decision, move));
  }
  const next = match.advance();
  const again = replay(registry, scenario, match.log);
  const same = JSON.stringify(fold(match.log)) === JSON.stringify(again.state);
  return { outcome: match.outcome, options: next?.options.length ?? 0, entries: match.log.length, decisions: match.log.filter((e) => e.t === 'intent').length, bytes: JSON.stringify(match.log).length, replays: same };
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
console.log('fool\'s mate      ', playPgn(START, '1. f3 e5 2. g4 Qh4#'));
console.log('scholar\'s mate   ', playPgn(START, '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#'));
console.log('stalemate        ', playPgn('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', ''));
console.log('stalemate by move', playPgn('7k/8/5QK1/8/8/8/8/8 w - - 0 1', 'Qf7'));
// Morphy v. the Duke of Brunswick and Count Isouard, Paris 1858: castling long, and mate.
console.log('opera game       ', playPgn(START, '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#'));
// En passant and an underpromotion that mates... a made-up line that uses each special move.
console.log('special moves    ', playPgn(START, '1. e4 a6 2. e5 d5 3. exd6 Nf6 4. dxc7 Nc6 5. cxd8=N Kxd8 6. Nf3 e6 7. Be2 Bd6 8. O-O Ke7'));
console.log('threefold        ', playPgn(START, '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8'));
// The same squares, but white has given up castling in between: not the same position until it recurs three times more.
console.log('castling right   ', playPgn('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', '1. Rb1 Rb8 2. Ra1 Ra8 3. Rb1 Rb8 4. Ra1 Ra8'));
console.log('castling right 2 ', playPgn('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', '1. Rb1 Rb8 2. Ra1 Ra8 3. Rb1 Rb8 4. Ra1 Ra8 5. Rb1 Rb8'));
