// Chess's own notations, read into core's terms: a FEN position as a scenario and back, a PGN game as decisions,
// and a perft count as forks of a match. Test-only: core knows no chess (INV-1).

import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { fork, loadScenario, Match, type Decision, type Registry, type Scenario, type State } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readMaps } from '../src/load.ts';

export const registry: Registry = loadRuleset('chess');
const standard = loadScenarioFile(registry, 'chess', 'standard');

const FILES = 'abcdefgh';
const TYPES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const LETTERS = Object.fromEntries(Object.entries(TYPES).map(([letter, type]) => [type, letter]));

type Cell = { x: number; y: number };
type Piece = { owner: string; type: string; pos: Cell; moved: boolean; passed: boolean };

const square = ({ x, y }: Cell) => `${FILES[x]}${y + 1}`;

/** The four castling rights: the letter, the side, and the file its rook stands on. */
const RIGHTS = [['K', 'white', 7], ['Q', 'white', 0], ['k', 'black', 7], ['q', 'black', 0]] as const;
const homeRank = (owner: string) => (owner === 'white' ? 0 : 7);

export interface PositionOptions {
  /** End only at checkmate and stalemate, as a perft count does: no draw rule cuts the tree short. */
  blockedOnly?: boolean;
}

/** A FEN position as a scenario of the shipped ruleset. */
export function fromFen(fen: string, { blockedOnly = false }: PositionOptions = {}): Scenario {
  const [rows, turn, castling, passant, quiet, fullmove] = fen.split(' ');
  const entities: unknown[] = [];
  rows.split('/').forEach((row, i) => {
    const y = 7 - i;
    let x = 0;
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') { x += Number(ch); continue; }
      const owner = ch === ch.toUpperCase() ? 'white' : 'black';
      const type = TYPES[ch.toLowerCase()];
      // A king or rook that may no longer castle has moved.
      const holds = RIGHTS.some(([letter, side, file]) => side === owner && castling.includes(letter)
        && y === homeRank(owner) && x === (type === 'king' ? 4 : file));
      const moved = (type === 'king' || type === 'rook') && !holds;
      // FEN names the square behind the pawn that has just advanced two.
      const passed = type === 'pawn' && passant !== '-' && x === FILES.indexOf(passant[0]) && y === (passant[1] === '3' ? 3 : 4);
      entities.push({ id: `${ch}${square({ x, y })}`, kind: 'piece', fields: { owner, type, pos: [x, y], moved, passed } });
      x += 1;
    }
  });
  const end = standard.doc.end!;
  return loadScenario(registry, {
    format: 4,
    scenario: { id: 'fen' },
    ruleset: { id: 'chess', version: registry.version },
    seats: { white: {}, black: {} },
    game: { turn: turn === 'w' ? 'white' : 'black', quiet: Number(quiet), fullmove: Number(fullmove) },
    entities,
    end: blockedOnly ? end.filter((entry) => entry.at === 'blocked') : end,
  }, { maps: readMaps('chess') });
}

/** The position a match stands at, as FEN. */
export function toFen(state: State): string {
  const pieces = Object.values(state.entities).filter((e) => e.kind === 'piece').map((e) => e.fields as unknown as Piece);
  const on = (x: number, y: number) => pieces.find((p) => p.pos.x === x && p.pos.y === y);
  const rows = [7, 6, 5, 4, 3, 2, 1, 0].map((y) => {
    let row = '';
    let empty = 0;
    for (let x = 0; x < 8; x++) {
      const piece = on(x, y);
      if (!piece) { empty += 1; continue; }
      const letter = LETTERS[piece.type];
      row += (empty || '') + (piece.owner === 'white' ? letter.toUpperCase() : letter);
      empty = 0;
    }
    return row + (empty || '');
  });
  const unmoved = (type: string, owner: string, x: number) => {
    const piece = on(x, homeRank(owner));
    return piece?.type === type && piece.owner === owner && !piece.moved;
  };
  const castling = RIGHTS.filter(([, owner, file]) => unmoved('king', owner, 4) && unmoved('rook', owner, file)).map(([letter]) => letter).join('');
  const passed = pieces.find((p) => p.passed);
  const passant = passed ? square({ x: passed.pos.x, y: passed.pos.y + (passed.owner === 'white' ? -1 : 1) }) : '-';
  const { turn, quiet, fullmove } = state.game;
  return [rows.join('/'), turn === 'white' ? 'w' : 'b', castling || '-', passant, quiet, fullmove].join(' ');
}

const moves = (decision: Decision) => decision.options.flatMap((option, i) => (option.intent === 'move' ? [i] : []));

/** The positions `depth` half-moves below the match's pending decision, each branch a fork of the match. */
export function perft(match: Match, scenario: Scenario, depth: number): number {
  const decision = match.advance();
  if (!decision) return 0;
  const options = moves(decision);
  if (depth === 1) return options.length;
  const snapshot = match.snapshot();
  const seq = match.log.length; // where this decision will be logged
  match.submit(options[0]);
  const log = match.log.slice();
  let nodes = perft(match, scenario, depth - 1);
  for (const option of options.slice(1)) {
    const branch = fork(registry, scenario, log, seq, { from: snapshot });
    branch.advance();
    branch.submit(option);
    nodes += perft(branch, scenario, depth - 1);
  }
  return nodes;
}

export const perftFrom = (fen: string, depth: number): number => {
  const scenario = fromFen(fen, { blockedOnly: true });
  return perft(new Match(registry, scenario, 1), scenario, depth);
};

export interface PerftPosition { name: string; source: string; fen: string; check: number; counts: (number | null)[] }

export const perftPositions = (): PerftPosition[] => parse(readFileSync(new URL('./fixtures/chess/perft.yaml', import.meta.url), 'utf8'));

export type Result = '1-0' | '0-1' | '1/2-1/2';
export interface Game { tags: Record<string, string>; moves: string[]; result: Result }

/** The games of a PGN file: tags, the main line's moves, and the result. Comments, variations and glyphs are dropped. */
export function parsePgn(text: string): Game[] {
  return text.replace(/^[%;].*$/gm, '').split(/^(?=\[Event )/m).filter((chunk) => chunk.startsWith('[Event ')).map((chunk) => {
    const tags = Object.fromEntries([...chunk.matchAll(/^\[(\w+) "(.*)"\]\s*$/gm)].map(([, key, value]) => [key, value]));
    let body = chunk.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, '');
    for (let last = ''; last !== body;) { last = body; body = body.replace(/\([^()]*\)/g, ''); }
    const tokens = body.split(/\s+/).map((t) => t.replace(/^\d+\.+/, '').replace(/[!?]+$/, '')).filter((t) => t && !/^\$\d+$/.test(t));
    const result = tokens.pop() as Result;
    if (result !== tags.Result) throw new Error(`${tags.White} v. ${tags.Black}: the moves end in ${result}, the tag says ${tags.Result}`);
    return { tags, moves: tokens, result };
  });
}

/** The option a SAN move names, found from the offer and the public board. */
function sanOption(match: Match, decision: Decision, san: string): number {
  const move = san.replace(/[+#x]/g, '');
  const castle = move === 'O-O' ? 2 : move === 'O-O-O' ? -2 : 0;
  const parts = /^([NBRQK]?)([a-h]?)([1-8]?)([a-h][1-8])(?:=([NBRQ]))?$/.exec(move);
  if (!castle && !parts) throw new Error(`not a SAN move: ${san}`);
  const hits = moves(decision).filter((i) => {
    const { params } = decision.options[i];
    const piece = match.state.entities[params.piece as string].fields as unknown as Piece;
    const to = params.to as Cell;
    if (castle) return piece.type === 'king' && to.x - piece.pos.x === castle;
    const [, letter, file, rank, target, becomes] = parts!;
    return piece.type === TYPES[(letter || 'p').toLowerCase()] && square(to) === target
      && (!file || FILES[piece.pos.x] === file) && (!rank || String(piece.pos.y + 1) === rank)
      && !(piece.type === 'king' && Math.abs(to.x - piece.pos.x) === 2)
      && params.becomes === (becomes ? TYPES[becomes.toLowerCase()] : piece.type);
  });
  if (hits.length !== 1) throw new Error(`${san} names ${hits.length} of the moves on offer`);
  return hits[0];
}

const choose = (match: Match, intent: string) => {
  const decision = match.advance();
  const index = decision?.options.findIndex((option) => option.intent === intent) ?? -1;
  if (index < 0) throw new Error(`no ${intent} on offer`);
  match.submit(index);
};

/**
 * A game as recorded decisions. PGN states a result and not how it was reached, so a game the rules have not ended
 * by its last move is finished by the decision its result implies: the loser to move resigns, or a draw is agreed.
 */
export function playPgn({ tags, moves: line, result }: Game): { match: Match; scenario: Scenario } {
  const scenario = tags.FEN ? fromFen(tags.FEN) : standard;
  const match = new Match(registry, scenario, 1);
  line.forEach((san, i) => {
    const decision = match.advance();
    if (!decision) throw new Error(`the match ended before move ${i + 1}, ${san}`);
    match.submit(sanOption(match, decision, san));
  });
  const decision = match.advance();
  if (!decision) return { match, scenario };
  if (result === '1/2-1/2') {
    choose(match, 'offerDraw');
    choose(match, 'acceptDraw');
  } else {
    const loser = result === '1-0' ? 'black' : 'white';
    if (decision.seat !== loser) throw new Error(`${loser} loses, but it is ${decision.seat}'s move, and only the side to move resigns`);
    choose(match, 'resign');
  }
  match.advance();
  return { match, scenario };
}

/** The PGN result an outcome stands for. */
export const resultOf = (outcome: Match['outcome']): Result | '*' =>
  !outcome ? '*' : outcome.result === 'draw' ? '1/2-1/2' : outcome.winner === 'white' ? '1-0' : '0-1';
