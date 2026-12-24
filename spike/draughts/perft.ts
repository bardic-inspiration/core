import { perft, start } from './gen.ts';
const size = Number(process.argv[2] ?? 10), depth = Number(process.argv[3] ?? 7);
for (let d = 1; d <= depth; d++) {
  const t = Date.now();
  console.log(size, d, perft(start(size), 'white', d), perft(start(size), 'white', d, false), `${Date.now() - t}ms`);
}
