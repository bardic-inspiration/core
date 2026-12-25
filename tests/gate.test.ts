// `npm run check` runs its stages side by side (scripts/gate.ts), and must fail when any of them does.

import { describe, expect, it } from 'vitest';
import { sideBySide } from '../scripts/gate.ts';

const stage = (name: string, code: string) => ({ name, args: ['-e', code] });
/** Says it has started, waits, and ends. */
const slow = (name: string, exit = 0) => stage(name, `console.log('${name} starts'); setTimeout(() => { console.log('${name} ends'); process.exitCode = ${exit}; }, 300)`);
const runAll = async (...stages: ReturnType<typeof stage>[]) => {
  let output = '';
  const failed = await sideBySide(stages, (chunk) => { output += chunk; });
  return { failed, output: output.trim().split('\n') };
};

describe('stages run side by side', () => {
  it('print one after another, in the order given, whichever ends first', async () => {
    expect(await runAll(slow('one'), stage('two', "console.log('two')"), slow('three'))).toEqual({
      failed: [], output: ['one starts', 'one ends', 'two', 'three starts', 'three ends'],
    });
  });

  it('are named when they fail, and stop no other', async () => {
    const { failed, output } = await runAll(stage('one', "console.error('broken'); process.exitCode = 2"), slow('two'), slow('three', 1));
    expect(failed).toEqual(['one', 'three']);
    expect(output).toEqual(['broken', 'two starts', 'two ends', 'three starts', 'three ends']);
  });

  it('fail when a signal stops them', async () => {
    expect((await runAll(stage('one', "process.kill(process.pid, 'SIGKILL')"))).failed).toEqual(['one']);
  });
});
