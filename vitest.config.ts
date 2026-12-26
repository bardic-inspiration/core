import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

// Test files that run in one worker share their modules, and with them every ruleset `src/load.ts` has compiled there.
// One that replaces a module would replace it for the files after it, so it runs in a worker of its own.
const files = readdirSync('tests', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.test.ts')).map((file) => `tests/${file.replaceAll('\\', '/')}`);
const replacing = files.filter((file) => /\bvi\s*\.\s*(mock|doMock|spyOn|stub\w+|resetModules|useFakeTimers)\s*\(/.test(readFileSync(file, 'utf8')));

// These start worker threads or processes of their own, several of which compile 5e. Beside a worker on every core they
// are starved, so they run after the rest, one file at a time.
const spawning = ['batch', 'batch-stats', 'node'].map((name) => `tests/${name}.test.ts`);

/**
 * The files that take longest, in the order they start. A run is never shorter than its longest file, so none may be
 * left for the end: a fresh checkout has no times of its own to go by, and Vitest would start with the files that have
 * the most text.
 */
const LONGEST = [
  'determinism-pack-ambush', 'chess-perft', 'batch', 'determinism-junkyard', 'chess-notation', 'dnd-modules', 'node', 'reconstruction',
  'map', 'determinism-mage-duel', 'batch-stats', 'browser', 'international-draughts', 'suspension', 'modules', 'bench', 'port-5e',
];

class LongestFirst extends BaseSequencer {
  override async sort(specs: TestSpecification[]) {
    const place = ({ moduleId }: TestSpecification) => {
      const at = LONGEST.findIndex((name) => moduleId.endsWith(`/tests/${name}.test.ts`));
      return at < 0 ? LONGEST.length : at;
    };
    return (await super.sort(specs)).sort((a, b) => place(a) - place(b));
  }
}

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
