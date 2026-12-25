// `npm run check`, the gate: the typecheck, then scripts/check.ts and the tests side by side. The checks take one
// core and the tests take the rest, so neither waits for the other. The tests' output is held until the checks have
// printed theirs. Both always run to the end, so one run shows every failure.
//   npm run check

import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export interface Stage {
  name: string;
  /** What `node` runs: a script and its arguments. */
  args: string[];
}

/** Runs one stage, passing each piece of its output to `print`, and gives its exit code. */
function run({ args }: Stage, print: (chunk: Buffer) => void): Promise<number> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.stdout.isTTY && !process.env.NO_COLOR ? { FORCE_COLOR: '1', ...process.env } : process.env,
    });
    child.stdout.on('data', print);
    child.stderr.on('data', print);
    child.on('error', fail);
    // A stage that a signal stopped has no exit code, and has not passed.
    child.on('close', (code) => done(code ?? 1));
  });
}

/** Runs stages at once and writes the output of each in turn, live once those before it have ended. Gives the names of those that failed. */
export async function sideBySide(stages: Stage[], write: (chunk: Buffer) => unknown): Promise<string[]> {
  let shown = 0;
  const held: Buffer[][] = stages.map(() => []);
  const ended = stages.map(() => false);
  const flush = () => {
    for (; shown < stages.length; shown++) {
      for (const chunk of held[shown].splice(0)) write(chunk);
      if (!ended[shown]) return;
    }
  };
  const codes = await Promise.all(stages.map(async (stage, index) => {
    const code = await run(stage, (chunk) => {
      held[index].push(chunk);
      flush();
    });
    ended[index] = true;
    flush();
    return code;
  }));
  return stages.filter((_, index) => codes[index] !== 0).map(({ name }) => name);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const bin = (path: string) => join(root, 'node_modules', path);
  const write = (chunk: Buffer) => process.stdout.write(chunk);
  let failed = await sideBySide([{ name: 'types', args: [bin('typescript/bin/tsc'), '--noEmit'] }], write);
  // Nothing else is worth running on code that does not typecheck.
  if (failed.length === 0) {
    failed = await sideBySide([
      { name: 'checks', args: ['--experimental-strip-types', '--no-warnings', 'scripts/check.ts'] },
      { name: 'tests', args: [bin('vitest/vitest.mjs'), 'run'] },
    ], write);
  }
  if (failed.length > 0) console.log(`\nFailed: ${failed.join(', ')}.`);
  process.exitCode = failed.length > 0 ? 1 : 0;
}
