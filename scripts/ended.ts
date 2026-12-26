// Ends every spell, item, stat block and class of 5e in every way that something ends, and takes what is still on offer
// (tests/dnd-ended.ts), side by side on the cores. It takes some five minutes, so `check` holds only a share of it. It
// prints each fault, and exits 1 when there was one.
//   npm run ended
//   npm run ended -- flame-blade gorgon-stats

import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { EVERY } from '../tests/dnd-ended-subjects.ts';

const asked = process.argv.slice(2);

/** Hands each worker the next name when it is done with one. Gives how many had a fault. */
async function main(names: string[]): Promise<number> {
  const left = [...names];
  let faulty = 0;
  let done = 0;
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), names.length) }, () => new Promise<void>((over, fail) => {
    const child = fork(fileURLToPath(import.meta.url), ['--worker']);
    let at = '';
    const next = () => child.send(at = left.shift() ?? '');
    child.on('message', (faults: string[]) => {
      done++;
      if (faults.length > 0) {
        faulty++;
        console.log(`${at}: ${faults.length}\n    ${faults.slice(0, 10).join('\n    ')}`);
      }
      next();
    });
    child.on('error', fail);
    child.on('exit', (code) => (at === '' ? over() : fail(new Error(`${at} ended its worker (${code})`))));
    next();
  })));
  console.log(`${done} of ${names.length} ended in every way; ${faulty} with a fault`);
  return faulty > 0 ? 1 : 0;
}

if (asked[0] === '--worker') {
  process.on('message', (name: string) => {
    if (name === '') process.exit(0);
    try {
      process.send!(EVERY.get(name)!());
    } catch (error) {
      process.send!([(error as Error).stack]);
    }
  });
} else {
  const unknown = asked.filter((name) => !EVERY.has(name));
  if (unknown.length > 0) throw new Error(`nothing to end is named ${unknown.join(', ')}`);
  process.exitCode = await main(asked.length > 0 ? asked : [...EVERY.keys()]);
}
