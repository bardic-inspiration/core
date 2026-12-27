// Counts every position of tests/fixtures/chess/perft.yaml to each depth it lists, past what `check` runs.
// The deepest take minutes each.
//   npm run perft [-- <most nodes>]

import { perftFrom, perftPositions } from '../tests/chess-notation.ts';

const most = Number(process.argv[2] ?? Infinity);
for (const { name, fen, counts } of perftPositions()) {
  counts.forEach((want, i) => {
    if (want === null || want > most) return;
    const started = Date.now();
    const got = perftFrom(fen, i + 1);
    if (got !== want) process.exitCode = 1;
    console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name.padEnd(11)} depth ${i + 1}: ${got}${got === want ? '' : ` (want ${want})`}  ${Date.now() - started} ms`);
  });
}
