import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { LongestFirst, SPAWNING } from './tests/sequencer.ts';

// Test files that run in one worker share their modules, and with them every ruleset `src/load.ts` has compiled there.
// One that replaces a module would replace it for the files after it, so it runs in a worker of its own.
const files = readdirSync('tests', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.test.ts')).map((file) => `tests/${file.replaceAll('\\', '/')}`);
const replacing = files.filter((file) => /\bvi\s*\.\s*(mock|doMock|spyOn|stub\w+|resetModules|useFakeTimers)\s*\(/.test(readFileSync(file, 'utf8')));

const spawning = SPAWNING.map((name) => `tests/${name}.test.ts`);

const project = (name: string, include: string[], isolate: boolean, more: { maxWorkers?: number; sequence?: { groupOrder: number } } = {}) =>
  ({ test: { name, include, isolate, setupFiles: ['tests/heap.ts'], testTimeout: 60000, ...more } });

export default defineConfig({
  test: {
    // Every core: Vitest leaves one for itself, and it has little to do.
    maxWorkers: '100%',
    sequence: { sequencer: LongestFirst },
    projects: [
      project('shared', ['tests/**/*.test.ts', ...[...replacing, ...spawning].map((file) => `!${file}`)], false),
      project('spawning', spawning, false, { maxWorkers: 1, sequence: { groupOrder: 1 } }),
      ...(replacing.length > 0 ? [project('alone', replacing, true)] : []),
    ],
  },
});
