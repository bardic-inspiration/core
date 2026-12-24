// SPIKE: thrown away. Positions worked out by hand, so they check the ruleset
// and the generator alike.
import assert from 'node:assert/strict';
import { Match } from '../../src/index.ts';
import { loadRules, position, type Piece } from './harness.ts';

const registry = loadRules(process.env.RULES ?? 'ruleset.yaml');
const W = (x: number, y: number, king = false): Piece => ({ owner: 'white', x, y, king });
const B = (x: number, y: number, king = false): Piece => ({ owner: 'black', x, y, king });
const at = (x: number, y: number) => ({ x, y });
const start = (pieces: Piece[], toMove: 'white' | 'black' = 'white', size = 10) => new Match(registry, position(registry, size, pieces, toMove), 1);
const pieceAt = (match: Match, x: number, y: number): any =>
  Object.values(match.state.entities).find((e: any) => e.kind === 'piece' && e.fields.pos.x === x && e.fields.pos.y === y);
let n = 0;
const check = (name: string, run: () => void) => { run(); n++; console.log('ok', name); };

check('a king flies along every open diagonal', () => {
  const d = start([W(0, 0, true), B(9, 1)]).advance()!;
  assert.deepEqual(d.options.map((o: any) => o.params.to), [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => at(k, k)));
});
check('a king stops short of a piece it cannot take', () => {
  // Two black men in a row on the diagonal: no capture, and the king moves up to them.
  const d = start([W(0, 0, true), B(3, 3), B(4, 4)]).advance()!;
  assert.deepEqual(d.options, [1, 2].map((k) => ({ intent: 'step', params: { piece: 'w0', to: at(k, k) } })));
});
check('a king takes from a distance and lands on any empty square beyond', () => {
  const d = start([W(0, 0, true), B(3, 3), B(9, 1)]).advance()!;
  assert.deepEqual(d.options.map((o: any) => [o.intent, o.params.path, o.params.taken]), [4, 5, 6, 7, 8, 9].map((k) => ['capture', [at(k, k)], [at(3, 3)]]));
});
check('a man takes backwards, and the capture is mandatory', () => {
  const d = start([W(4, 4), W(0, 0), B(3, 3), B(9, 9)]).advance()!;
  assert.deepEqual(d.options, [{ intent: 'capture', params: { piece: 'w0', path: [at(2, 2)], taken: [at(3, 3)] } }]);
});
check('the capture that takes the most is the only one offered, and a king counts as one piece', () => {
  // The man at (4,4) could take one king; the man at (0,2) takes two men.
  const d = start([W(4, 4), W(0, 2), B(5, 3, true), B(1, 3), B(3, 5), B(9, 9)]).advance()!;
  assert.deepEqual(d.options, [{ intent: 'capture', params: { piece: 'w1', path: [at(2, 4), at(4, 6)], taken: [at(1, 3), at(3, 5)] } }]);
});
check('a taken piece stays until the move ends, and blocks', () => {
  // Were (2,2) lifted at once, the king could go on to take (3,1) and land there: four, not three.
  const d = start([W(0, 0, true), B(2, 2), B(5, 3), B(5, 1), B(3, 1)]).advance()!;
  assert.deepEqual(d.options, [{ intent: 'capture', params: { piece: 'w0', path: [at(4, 4), at(6, 2), at(4, 0)], taken: [at(2, 2), at(5, 3), at(5, 1)] } }]);
});
check('a piece may come back to the square it left, and the two ways round are one move', () => {
  const match = start([W(2, 2), B(3, 3), B(5, 3), B(5, 1), B(3, 1), B(9, 9)]);
  const d = match.advance()!;
  assert.deepEqual(d.options.map((o: any) => o.params.path), [[at(4, 4), at(6, 2), at(4, 0), at(2, 2)]]);
  match.submit(0);
  match.advance();
  assert.equal(Object.values(match.state.entities).filter((e: any) => e.kind === 'piece').length, 2);
});
check('a man that passes the far row while capturing is not crowned; one that stops there is', () => {
  const through = start([W(3, 7), B(4, 8), B(6, 8), B(0, 0)]);
  assert.deepEqual(through.advance()!.options.map((o: any) => o.params.path), [[at(5, 9), at(7, 7)]]);
  through.submit(0);
  through.advance();
  assert.equal(pieceAt(through, 7, 7).fields.king, false);
  const stops = start([W(3, 7), B(4, 8), B(0, 0)]);
  stops.advance();
  stops.submit(0);
  stops.advance();
  assert.equal(pieceAt(stops, 5, 9).fields.king, true);
});
check('a player with no move loses', () => {
  const match = start([B(0, 2), W(1, 1), W(2, 0), W(6, 0)], 'white', 8);
  match.advance();
  match.choose({ intent: 'step', params: { to: at(7, 1) } });
  assert.equal(match.advance(), null);
  assert.deepEqual(match.outcome, { result: 'win', winner: 'white' });
});
check('black may move first', () => {
  assert.equal(start([W(0, 0), B(9, 9)], 'black').advance()!.seat, 'black');
});
check('a position that stands a third time is a draw', () => {
  // Two kings each, so no king is alone. One king of each side goes out and back, twice.
  const match = start([W(0, 0, true), W(2, 0, true), B(1, 9, true), B(3, 9, true)]);
  const moves: [number, number, number, number][] = [[0, 0, 1, 1], [1, 9, 0, 8], [1, 1, 0, 0], [0, 8, 1, 9]];
  let plies = 0;
  for (let i = 0; match.advance(); i++) {
    const [fx, fy, tx, ty] = moves[i % 4];
    match.choose({ intent: 'step', params: { piece: Object.keys(match.state.entities).find((id) => match.state.entities[id] === pieceAt(match, fx, fy)), to: at(tx, ty) } });
    plies++;
  }
  assert.deepEqual(match.outcome, { result: 'draw', why: 'repetition' });
  assert.equal(plies, 8);   // the opening position stands again after 4 moves and after 8
});
check('a king alone is chased for five moves each by one king, sixteen by three pieces', () => {
  const random = (seed: number) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const lengths: number[] = [];
  for (let seed = 1; seed <= 40; seed++) {
    const match = start([W(0, 0, true), B(9, 1, true)]);
    const pick = random(seed);
    let made = 0;
    for (let d = match.advance(); d; d = match.advance()) { match.submit(Math.floor(pick() * d.options.length)); made++; }
    if ((match.outcome as any).why === 'chase') lengths.push(made);
  }
  assert.ok(lengths.length > 0 && lengths.every((made) => made === 10), `${lengths}`);
  console.log(`   ${lengths.length} of 40 random games of king against king ended after 10 moves`);
  // Three kings against one: the count runs to 32. Start it at 30.
  const match = new Match(registry, position(registry, 10, [W(0, 0, true), W(2, 0, true), W(4, 0, true), B(9, 1, true)], 'white', { short: 32, chased: 30 }), 1);
  match.advance();
  match.choose({ intent: 'step', params: { piece: 'w0', to: at(1, 1) } });
  assert.equal(match.advance()!.seat, 'black');
  match.choose({ intent: 'step', params: { to: at(8, 0) } });
  assert.equal(match.advance(), null);
  assert.deepEqual(match.outcome, { result: 'draw', why: 'chase' });
});
check('twenty-five moves each of kings alone is a draw', () => {
  const match = new Match(registry, position(registry, 10, [W(0, 0, true), W(2, 0, true), B(1, 9, true), B(3, 9, true)], 'white', { quiet: 48 }), 1);
  match.advance();
  match.choose({ intent: 'step', params: { piece: 'w0', to: at(1, 1) } });
  assert.equal(match.advance()!.seat, 'black');
  match.choose({ intent: 'step', params: { piece: 'b2', to: at(0, 8) } });
  assert.equal(match.advance(), null);
  assert.deepEqual(match.outcome, { result: 'draw', why: 'quiet' });
});
console.log(`${n} checks passed`);
