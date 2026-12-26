// The wide search of 5e characters, run by hand: random seats build every class and every ordered pair of classes to
// level 20, and each character is exported, imported into a fight and played, and refused when forged. It takes many
// minutes, so `check` runs a sample (tests/dnd-random.test.ts). Each party plays in a process of its own, which needs up
// to 4 GB.
//   node --experimental-strip-types scripts/builds.ts [--seeds <n>] [--level <n>] [--decisions <n>] [--jobs <n>] [--only <a,b>]

import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { CLASSES, libraryFor, play, type Cls } from '../tests/dnd-party.ts';
import { buildAtRandom, classLevels, exportHero, refusal } from '../tests/dnd-random.ts';

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '1' }, level: { type: 'string', default: '20' }, decisions: { type: 'string', default: '200' },
    jobs: { type: 'string', default: '2' }, only: { type: 'string' },
  },
});

/** Every seed of one class or pair, one line each; whether all passed. */
function search(classes: Cls[]): boolean {
  const level = Number(values.level);
  let passed = true;
  for (let seed = 1; seed <= Number(values.seeds); seed++) {
    const name = `${classes.join('/')} ${seed}`;
    try {
      const library = libraryFor(classes, level);
      const match = buildAtRandom(library, classes, level, seed);
      const exported = exportHero(match);
      const made = play(library, [exported], level, Number(values.decisions), seed);
      if (!/was built with/.test(refusal(library, exported))) throw new Error('a forged copy was not refused');
      console.log(`${name}: ${classLevels(match).map((entry) => entry.join(' ')).join(', ')}; ${made} decisions fought`);
    } catch (error) {
      passed = false;
      console.log(`${name}: FAILED: ${(error as Error).message}`);
    }
  }
  return passed;
}

/** Each party in a child of its own, `--jobs` at a time, so that none keeps what an earlier one held. */
async function searchAll(parties: Cls[][]): Promise<void> {
  const left = [...parties];
  let failed = 0;
  const run = promisify(execFile);
  await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
    for (let classes = left.shift(); classes; classes = left.shift()) {
      const args = [...process.execArgv, fileURLToPath(import.meta.url), '--only', classes.join(), '--seeds', values.seeds,
        '--level', values.level, '--decisions', values.decisions];
      try {
        process.stdout.write((await run(process.execPath, args, { maxBuffer: 1 << 24 })).stdout);
      } catch (error) {
        failed++;
        const { stdout, signal } = error as { stdout: string; signal?: string };
        process.stdout.write(stdout + (signal ? `${classes.join('/')}: FAILED: stopped by ${signal}\n` : ''));
      }
    }
  }));
  console.log(`${parties.length - failed} of ${parties.length} classes and pairs passed`);
  process.exitCode = failed > 0 ? 1 : 0;
}

if (values.only) process.exitCode = search(values.only.split(',') as Cls[]) ? 0 : 1;
else await searchAll([...CLASSES.map((cls) => [cls]), ...CLASSES.flatMap((a) => CLASSES.filter((b) => b !== a).map((b) => [a, b]))]);
