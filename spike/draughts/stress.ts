// SPIKE: thrown away. Positions made to give kings long captures with many
// routes: a few white kings, and black men scattered off the edges. One
// decision each, compared with the generator.
import { playGame, report, totals } from './measure.ts';
import type { Piece } from './harness.ts';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function sparse(size: number, seed: number): Piece[] {
  const random = rng(seed * 104729 + 7);
  const dark: [number, number][] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if ((x + y) % 2 === 0) dark.push([x, y]);
  for (let i = dark.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [dark[i], dark[j]] = [dark[j], dark[i]]; }
  const pieces: Piece[] = [];
  const kings = 1 + Math.floor(random() * 3), men = 6 + Math.floor(random() * (size === 10 ? 14 : 6));
  for (let i = 0; i < kings; i++) { const [x, y] = dark.pop()!; pieces.push({ owner: 'white', x, y, king: true }); }
  for (let placed = 0; placed < men && dark.length; ) {
    const [x, y] = dark.pop()!;
    if (x === 0 || y === 0 || x === size - 1 || y === size - 1) continue;   // an edge piece cannot be taken
    pieces.push({ owner: 'black', x, y, king: false });
    placed++;
  }
  return pieces;
}

const count = Number(process.argv[2] ?? 200);
for (const size of [10, 8]) {
  const t = totals();
  for (let seed = 1; seed <= count; seed++) playGame(size, sparse(size, seed), 'white', seed, t, 1);
  report(`${size}x${size}, ${count} positions of white kings among black men, one decision each`, t);
}
