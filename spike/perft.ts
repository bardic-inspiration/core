// SPIKE (#183): perft for the spike chess ruleset, against published counts.
//   node spike/perft.ts [maxNodes]
// Prior art is test data here, never code: a FEN becomes a scenario, and a
// node is a decision of a match branched from a snapshot.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { Match, loadScenario, type Registry, type Scenario } from '../src/index.ts';
import { loadProject } from '../src/node.ts';

const project = loadProject(fileURLToPath(new URL('./chess', import.meta.url)));
export const registry: Registry = project.registry;
const standard = project.scenarios.standard;
const board = parse(readFileSync(new URL('./chess/maps/board.yaml', import.meta.url), 'utf8'));

const TYPES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** A FEN position as a scenario of the spike ruleset. */
export function fromFen(fen: string): Scenario {
  const [rows, turn, castling, ep, half = '0'] = fen.split(' ');
  const entities: unknown[] = [];
  rows.split('/').forEach((row, i) => {
    const y = 7 - i;
    let x = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { x += Number(ch); continue; }
      const owner = ch === ch.toUpperCase() ? 'white' : 'black';
      const type = TYPES[ch.toLowerCase()];
      // Castling rights: a king or rook that may no longer castle has moved.
      let moved = false;
      const home = owner === 'white' ? 0 : 7;
      const rights = owner === 'white' ? castling.replace(/[a-z-]/g, '') : castling.replace(/[A-Z-]/g, '').toUpperCase();
      if (type === 'king') moved = !(y === home && x === 4 && rights.length > 0);
      if (type === 'rook') moved = !(y === home && ((x === 7 && rights.includes('K')) || (x === 0 && rights.includes('Q'))));
      // The en passant square names the square behind the pawn that just advanced two.
      const passed = type === 'pawn' && ep !== '-' && x === ep.charCodeAt(0) - 97 && y === (ep[1] === '3' ? 3 : 4);
      entities.push({ id: `${ch === ch.toUpperCase() ? 'w' : 'b'}${ch.toLowerCase()}${x}${y}`, kind: 'piece', fields: { owner, type, pos: [x, y], moved, passed } });
      x += 1;
    }
  });
  return loadScenario(registry, {
    format: 4,
    scenario: { id: 'fen' },
    ruleset: { id: 'chess', version: '0.0.1' },
    seats: { white: {}, black: {} },
    game: { turn: turn === 'w' ? 'white' : 'black', quiet: Number(half) },
    entities,
    end: (standard.doc as { end: unknown }).end,
    limits: { maxDecisions: 100000 },
  }, { maps: { board } });
}

/** Leaf nodes `depth` plies below the match's pending decision. */
function perft(match: Match, scenario: Scenario, depth: number): number {
  const decision = match.advance();
  if (!decision) return 0;
  if (depth === 1) return decision.options.length;
  const snapshot = match.snapshot();
  let nodes = 0;
  for (let i = 0; i < decision.options.length; i++) {
    const branch = Match.restore(registry, scenario, snapshot);
    branch.advance();
    branch.submit(i);
    nodes += perft(branch, scenario, depth - 1);
  }
  return nodes;
}

// https://www.chessprogramming.org/Perft_Results
const POSITIONS: [string, string, number[]][] = [
  ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['position 3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['position 4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['position 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ['position 6', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
];

export const run = (maxNodes: number) => {
let failed = false;
for (const [name, fen, counts] of POSITIONS) {
  const scenario = fromFen(fen);
  counts.forEach((want, i) => {
    if (want > maxNodes) return;
    const started = Date.now();
    const got = perft(new Match(registry, scenario, 1), scenario, i + 1);
    const ok = got === want;
    failed ||= !ok;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(11)} depth ${i + 1}: ${got}${ok ? '' : ` (want ${want})`}  ${Date.now() - started} ms`);
  });
}
  process.exit(failed ? 1 : 0);
};
if (process.argv[1] === fileURLToPath(import.meta.url)) run(Number(process.argv[2] ?? 10000));
