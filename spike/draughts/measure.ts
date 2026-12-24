// SPIKE: thrown away. Plays the spike ruleset and compares every decision's
// options with the independent generator in gen.ts.
import { Match, fold, replay, hashLog } from '../../src/index.ts';
import { loadRules, opening, position, type Piece } from './harness.ts';
import { distinct, moves, type Board, type Move, type Side, type Square } from './gen.ts';

const registry = loadRules(process.env.RULES ?? 'ruleset.yaml');

// Count the effects each `advance` executes, to compare with the step guard.
let executed = 0;
const proto = Match.prototype as any;
const execute = proto.execute;
proto.execute = function (...args: unknown[]) { executed++; return execute.apply(this, args); };

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function boardOf(match: Match, size: number): { board: Board; ids: Map<string, number> } {
  const squares: Square[] = Array(size * size).fill(null);
  const ids = new Map<string, number>();
  for (const [id, e] of Object.entries(match.state.entities) as [string, any][]) {
    if (e.kind !== 'piece') continue;
    const sq = e.fields.pos.y * size + e.fields.pos.x;
    squares[sq] = { side: e.fields.owner, king: e.fields.king };
    ids.set(id, sq);
  }
  return { board: { size, squares }, ids };
}

const keyOf = (from: number, path: number[], taken: number[]): string => `${from}:${path.join('-')}x${taken.join(',')}`;

export type Totals = {
  games: number; decisions: number; captures: number; kingCaptures: number; kingMoves: number; longest: number; mostRoutes: number;
  manyRoutes: number; merged: number; mismatches: number; maxExecuted: number; maxMs: number; ms: number; bytes: number; ends: Record<string, number>;
  entries: Record<string, number>; folded: number;
};
export const totals = (): Totals => ({ games: 0, decisions: 0, captures: 0, kingCaptures: 0, kingMoves: 0, longest: 0, mostRoutes: 0, manyRoutes: 0, merged: 0,
  mismatches: 0, maxExecuted: 0, maxMs: 0, ms: 0, bytes: 0, ends: {}, entries: {}, folded: 0 });

export function playGame(size: number, pieces: Piece[], toMove: Side, seed: number, t: Totals, maxDecisions = 400): void {
  const scenario = position(registry, size, pieces, toMove);
  const match = new Match(registry, scenario, seed);
  const random = rng(seed);
  let side: Side = toMove;
  for (let n = 0; n < maxDecisions; n++) {
    executed = 0;
    const began = performance.now();
    const decision = match.advance();
    const took = performance.now() - began;
    t.ms += took; t.maxMs = Math.max(t.maxMs, took); t.maxExecuted = Math.max(t.maxExecuted, executed);
    const { board, ids } = boardOf(match, size);
    const want = moves(board, side);
    if (!decision) {
      if (match.outcome?.result === 'win' && want.length !== 0) { t.mismatches++; console.log('ended with moves left', seed); }
      break;
    }
    t.decisions++;
    if (decision.seat !== side) { t.mismatches++; console.log('wrong seat', seed, n); }
    // An option must be one of the generator's routes, and the options must be
    // exactly its distinct moves: one for each start, end and set of pieces taken.
    const routeKeys = new Set(want.map((m: Move) => keyOf(m.from, m.path, m.taken)));
    const moveKey = (from: number, path: number[], taken: number[]): string => `${from}>${path[path.length - 1]}x${[...taken].sort((a, b) => a - b).join(',')}`;
    const cells = (list: any[]): number[] => list.map((c) => c.y * size + c.x);
    const got: string[] = [];
    for (const o of decision.options as any[]) {
      const from = ids.get(o.params.piece)!;
      const path = o.intent === 'capture' ? cells(o.params.path) : [o.params.to.y * size + o.params.to.x];
      const taken = o.intent === 'capture' ? cells(o.params.taken) : [];
      if (!routeKeys.has(keyOf(from, path, taken))) { t.mismatches++; console.log('NOT A ROUTE', { size, seed, n }, o); }
      got.push(moveKey(from, path, taken));
    }
    const wanted = distinct(want).map((m: Move) => moveKey(m.from, m.path, m.taken));
    if (want.length !== wanted.length) t.merged++;
    if (got.length !== wanted.length || new Set(got).size !== got.length || [...got].sort().join('|') !== [...wanted].sort().join('|')) {
      t.mismatches++;
      if (t.mismatches < 5) console.log('MISMATCH', { size, seed, n, side }, '\n got ', [...got].sort(), '\n want', [...wanted].sort());
    }
    if (want.length && want[0].taken.length) {
      t.captures++;
      t.longest = Math.max(t.longest, want[0].taken.length);
      t.mostRoutes = Math.max(t.mostRoutes, want.length);
      if (want.length > 1) t.manyRoutes++;
      if (want.some((m) => board.squares[m.from]!.king)) t.kingCaptures++;
    } else if (want.some((m) => board.squares[m.from]!.king)) t.kingMoves++;
    match.submit(Math.floor(random() * decision.options.length));
    side = side === 'white' ? 'black' : 'white';
  }
  match.advance();
  t.games++;
  const end = match.outcome ? `${match.outcome.result}${(match.outcome as any).why ? `:${(match.outcome as any).why}` : ''}` : 'unfinished';
  t.ends[end] = (t.ends[end] ?? 0) + 1;
  t.bytes += JSON.stringify(match.log).length;
  for (const e of match.log as any[]) t.entries[e.t] = (t.entries[e.t] ?? 0) + 1;
  // INV-4: the log folds to the final state and replays entry for entry.
  if (JSON.stringify(fold(match.log)) !== JSON.stringify(match.state)) { t.mismatches++; console.log('fold differs', seed); }
  if (match.outcome) {
    const again = replay(registry, scenario, match.log);
    if (hashLog(again.log) !== hashLog(match.log)) { t.mismatches++; console.log('replay differs', seed); }
    t.folded++;
  }
}

/** A random legal-looking position: men off their far rows, a share of kings. */
export function randomPosition(size: number, seed: number, kingShare: number): Piece[] {
  const random = rng(seed * 7919 + 13);
  const dark: [number, number][] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if ((x + y) % 2 === 0) dark.push([x, y]);
  for (let i = dark.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [dark[i], dark[j]] = [dark[j], dark[i]]; }
  const each = 2 + Math.floor(random() * (size === 10 ? 12 : 8));
  const pieces: Piece[] = [];
  for (const owner of ['white', 'black'] as const) {
    for (let placed = 0; placed < each && dark.length; ) {
      const [x, y] = dark.pop()!;
      const king = random() < kingShare;
      if (!king && y === (owner === 'white' ? size - 1 : 0)) continue;
      pieces.push({ owner, x, y, king });
      placed++;
    }
  }
  return pieces;
}

export function report(label: string, t: Totals): void {
  console.log(`\n== ${label}`);
  console.log(`games ${t.games}, decisions ${t.decisions}, mismatches ${t.mismatches}, replayed ${t.folded}`);
  console.log(`captures ${t.captures} (a king could capture in ${t.kingCaptures}; more than one route in ${t.manyRoutes}; routes merged into one move in ${t.merged}; longest ${t.longest}; most routes ${t.mostRoutes}); quiet decisions with a king to move ${t.kingMoves}`);
  console.log(`ends ${JSON.stringify(t.ends)}`);
  console.log(`log ${(t.bytes / t.decisions).toFixed(0)} bytes per decision; entries ${JSON.stringify(t.entries)}`);
  console.log(`advance: mean ${(t.ms / t.decisions).toFixed(1)} ms, worst ${t.maxMs.toFixed(0)} ms; most effects executed in one advance ${t.maxExecuted} (guard 1,000,000 steps)`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const games = Number(process.argv[2] ?? 10);
  for (const size of [10, 8]) {
    const a = totals();
    for (let seed = 1; seed <= games; seed++) playGame(size, opening(size), 'white', seed, a);
    report(`${size}x${size}, from the opening, random play`, a);
    const b = totals();
    for (let seed = 1; seed <= games * 5; seed++) playGame(size, randomPosition(size, seed, 0.4), seed % 2 ? 'white' : 'black', seed, b, 60);
    report(`${size}x${size}, random positions with kings, random play`, b);
  }
}
