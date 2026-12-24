// SPIKE: thrown away. An independent move generator for international draughts
// on a board of any size, written as a depth-first search over a mutable board.
// It shares no code and no method with the ruleset: that one searches breadth
// first and reads pieces, this one recurses and reads squares.

export type Side = 'white' | 'black';
export type Square = { side: Side; king: boolean } | null;
export type Board = { size: number; squares: Square[] };
export type Move = { from: number; path: number[]; taken: number[] };

const DIRS = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

export const at = (board: Board, x: number, y: number): number => y * board.size + x;
const inside = (board: Board, x: number, y: number): boolean => x >= 0 && y >= 0 && x < board.size && y < board.size;

function quiet(board: Board, from: number, out: Move[]): void {
  const piece = board.squares[from]!;
  const x = from % board.size, y = Math.floor(from / board.size);
  for (const [dx, dy] of DIRS) {
    if (!piece.king && dy !== (piece.side === 'white' ? 1 : -1)) continue;
    for (let k = 1; ; k++) {
      const tx = x + dx * k, ty = y + dy * k;
      if (!inside(board, tx, ty) || board.squares[at(board, tx, ty)]) break;
      out.push({ from, path: [at(board, tx, ty)], taken: [] });
      if (!piece.king) break;
    }
  }
}

/** Every capture route from `here`, the piece having already taken `taken`. Only routes that cannot go on are kept. */
function captures(board: Board, piece: NonNullable<Square>, origin: number, here: number, path: number[], taken: number[], out: Move[]): void {
  const x = here % board.size, y = Math.floor(here / board.size);
  let extended = false;
  for (const [dx, dy] of DIRS) {
    // Walk to the first piece on this diagonal.
    let k = 1;
    while (inside(board, x + dx * k, y + dy * k) && !board.squares[at(board, x + dx * k, y + dy * k)] && piece.king) k++;
    const vx = x + dx * k, vy = y + dy * k;
    if (!inside(board, vx, vy)) continue;
    const victim = board.squares[at(board, vx, vy)];
    if (!victim || victim.side === piece.side || taken.includes(at(board, vx, vy))) continue;
    // Land on any empty square beyond it: one for a man, any number for a king.
    for (let m = k + 1; ; m++) {
      const tx = x + dx * m, ty = y + dy * m;
      if (!inside(board, tx, ty) || board.squares[at(board, tx, ty)]) break;
      extended = true;
      captures(board, piece, origin, at(board, tx, ty), [...path, at(board, tx, ty)], [...taken, at(board, vx, vy)], out);
      if (!piece.king) break;
    }
  }
  if (!extended && taken.length > 0) out.push({ from: origin, path, taken });
}

/** The legal moves of `side`: the captures that take the most, or else the quiet moves. */
export function moves(board: Board, side: Side): Move[] {
  const all: Move[] = [];
  for (let from = 0; from < board.squares.length; from++) {
    const piece = board.squares[from];
    if (!piece || piece.side !== side) continue;
    board.squares[from] = null;           // the square it leaves is empty while it captures
    captures(board, piece, from, from, [], [], all);
    board.squares[from] = piece;
  }
  if (all.length > 0) {
    const most = Math.max(...all.map((m) => m.taken.length));
    return all.filter((m) => m.taken.length === most);
  }
  for (let from = 0; from < board.squares.length; from++) {
    const piece = board.squares[from];
    if (piece && piece.side === side) quiet(board, from, all);
  }
  return all;
}

export function play(board: Board, move: Move): Board {
  const squares = board.squares.slice();
  const piece = squares[move.from]!;
  squares[move.from] = null;
  for (const t of move.taken) squares[t] = null;
  const to = move.path[move.path.length - 1];
  const farRow = piece.side === 'white' ? board.size - 1 : 0;
  squares[to] = { side: piece.side, king: piece.king || Math.floor(to / board.size) === farRow };
  return { size: board.size, squares };
}

/** One of each set of routes that start and end on the same squares and take the same pieces. */
export function distinct(list: Move[]): Move[] {
  const seen = new Set<string>();
  return list.filter((m) => {
    const key = `${m.from}>${m.path[m.path.length - 1]}x${[...m.taken].sort((a, b) => a - b).join(',')}`;
    return seen.has(key) ? false : (seen.add(key), true);
  });
}

export const other = (side: Side): Side => (side === 'white' ? 'black' : 'white');

export function perft(board: Board, side: Side, depth: number, dedupe = true): number {
  const list = dedupe ? distinct(moves(board, side)) : moves(board, side);
  if (depth === 1) return list.length;
  let n = 0;
  for (const m of list) n += perft(play(board, m), other(side), depth - 1, dedupe);
  return n;
}

export function start(size: number): Board {
  const rows = size === 10 ? 4 : 3;
  const squares: Square[] = Array(size * size).fill(null);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if ((x + y) % 2 !== 0) continue;
    if (y < rows) squares[y * size + x] = { side: 'white', king: false };
    if (y >= size - rows) squares[y * size + x] = { side: 'black', king: false };
  }
  return { size, squares };
}
