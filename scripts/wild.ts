// Plays random matches of 5e, side by side on the cores, and prints each choice on offer that stopped one or did nothing:
// characters of every class at levels 1, 5, 11 and 20, every stat block, and random spells, feats and magic items. It takes
// over an hour on four cores, so it is run by hand; tests/dnd-ended.ts holds each way that something ends to the same in `check`.
// It exits 1 when a match threw.
//   npm run wild
//   npm run wild -- --from 301 --matches 300 --decisions 600
//   npm run wild -- --from 17 --matches 1 --watch

import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { playWild, type WildResult } from '../tests/dnd-wild.ts';

const { values } = parseArgs({
  options: {
    from: { type: 'string', default: '1' }, matches: { type: 'string', default: '300' }, decisions: { type: 'string', default: '600' },
    watch: { type: 'boolean', default: false }, worker: { type: 'boolean', default: false },
  },
});
const number = (name: 'from' | 'matches' | 'decisions') => {
  const value = Number(values[name]);
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} takes a whole number of 1 or more, not "${values[name]}"`);
  return value;
};
const from = number('from'), matches = number('matches'), decisions = number('decisions');

async function main(): Promise<number> {
  const left = Array.from({ length: matches }, (_, index) => from + index);
  const results: WildResult[] = [];
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), matches) }, () => new Promise<void>((done, fail) => {
    const start = () => {
      const child = fork(fileURLToPath(import.meta.url), ['--worker', '--decisions', String(decisions)]);
      let playing = 0;
      let played = 0;
      const next = () => {
        // A worker is let go now and then, with all that it kept.
        const seed = played++ < 40 ? left.shift() : undefined;
        playing = seed ?? 0;
        child.send(seed ?? 0);
      };
      child.on('message', (result: WildResult) => {
        results.push(result);
        for (const { message, last } of result.threw) console.log(`${result.seed}: THREW: ${message}\n    ${last.join('\n    ')}`);
        next();
      });
      child.on('error', fail);
      child.on('exit', (code) => {
        if (playing) fail(new Error(`match ${playing} ended its worker (${code})`));
        else if (left.length > 0) start();
        else done();
      });
      next();
    };
    start();
  })));
  const threw = results.filter((result) => result.threw.length > 0);
  const idle = new Map<string, { times: number; example: string }>();
  const taken: Record<string, number> = {};
  for (const result of results) {
    for (const [intent, { times, example }] of Object.entries(result.idle)) idle.set(intent, { times: (idle.get(intent)?.times ?? 0) + times, example: idle.get(intent)?.example ?? example });
    for (const [intent, times] of Object.entries(result.taken)) taken[intent] = (taken[intent] ?? 0) + times;
  }
  console.log(`\n${results.length} matches, ${results.reduce((sum, result) => sum + result.decisions, 0)} decisions, ${Object.keys(taken).length} intents taken, some on copies; ${threw.length} threw: ${threw.map(({ seed }) => seed).sort((a, b) => a - b).join(', ') || 'none'}`);
  console.log('\nTaken, and nothing came of it but its cost:');
  for (const [intent, { times, example }] of [...idle].sort(([, a], [, b]) => b.times - a.times)) console.log(`  ${intent}: ${times} of ${taken[intent]} (${example})`);
  return threw.length > 0 ? 1 : 0;
}

if (values.worker) {
  process.on('message', (seed: number) => {
    if (seed) process.send!(playWild(seed, decisions));
    else process.exit(0);
  });
} else if (values.watch) {
  for (let seed = from; seed < from + matches; seed++) {
    const { threw } = playWild(seed, decisions, (_, decision, taken) => console.log(`${decision.options.length} on offer; ${taken}`));
    console.log(threw.map(({ stack }) => stack).join('\n') || 'played out');
  }
} else process.exitCode = await main();
