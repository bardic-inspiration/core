// The order test files start in, and the shares GitHub splits them into (vitest.config.ts, .github/workflows/ci.yml).

import { BaseSequencer, type TestSpecification } from 'vitest/node';

// These start worker threads or processes of their own, several of which compile 5e. Beside a worker on every core they
// are starved, so they run after the rest, one file at a time.
export const SPAWNING = ['batch', 'batch-stats', 'node'];

/**
 * About how many seconds each file that takes long runs for, on four cores. A run is never shorter than its longest
 * file, so none of these may be left for the end: a fresh checkout has no times of its own to go by, and Vitest would
 * start with the files that have the most text. The shares are weighed by them too. A wrong number only makes a run
 * slower: it leaves no file out.
 */
export const SECONDS: Record<string, number> = {
  'dnd-modules': 123, 'dnd-properties': 105, 'dnd-spells-5-great': 93, node: 75, batch: 73, 'determinism-pack-ambush': 61, 'dnd-random': 60,
  'dnd-paladin': 54,
  'dnd-ended-classes-1': 165, 'dnd-ended-classes-2': 92, 'dnd-ended-spells-5': 148, 'dnd-ended-spells-3': 118, 'dnd-ended-spells-6': 98, 'dnd-ended-spells-1': 97,
  'dnd-ended-blocks': 94, 'dnd-ended-spells-2': 92, 'dnd-ended-spells-4': 84, 'dnd-ended-gear': 81, 'dnd-ended-items': 57,
  'dnd-together': 53, 'dnd-properties-told': 52, reconstruction: 45, 'port-5e': 40, 'dnd-d20': 39, 'dnd-sorcerer': 36, scopes: 34, bench: 50, 'dnd-behaviors': 32,
  'dnd-warlock': 33, 'dnd-castings': 33, 'dnd-bard': 32, browser: 29, 'dnd-spells-2': 28, 'determinism-junkyard': 26,
  'determinism-mage-duel': 26, 'holdem-properties': 26, 'dnd-casting': 24, 'dnd-origins': 24, 'dnd-ground-cost': 24, 'batch-stats': 23, 'dnd-spells-3': 22,
  'chess-perft': 22, 'dnd-monsters': 20, 'dnd-combat': 18, 'dnd-wizard': 18, 'dnd-spells-1': 18, 'dnd-spellcraft': 18,
  'dnd-druid': 17, 'dnd-keeps': 17, 'dnd-places': 16, layers: 16, 'dnd-ranger': 16, 'chess-notation': 16,
  'dnd-turn-hooks': 14, 'dnd-item-powers': 14, 'dnd-spells-4-places': 14, validators: 13, 'dnd-barbarian': 13,
  'dnd-fighter': 13, modules: 12, log: 12, 'dnd-characters': 12, 'dnd-cleric': 12, 'dnd-spells-5': 12, 'dnd-magic': 12,
  'dnd-spells-4-beings': 12, 'dnd-harm': 12, 'dnd-lasting': 11, 'dnd-equipment': 11, 'dnd-told': 11, suspension: 11,
  'dnd-spell-hooks': 11, 'international-draughts': 10, 'dnd-toolbox': 10, pack: 9, 'dnd-cast-hooks': 9, map: 9,
  'determinism-worg-vs-scout': 8, 'dnd-stopped': 7, 'nobody-left': 5, 'dnd-aim': 6, 'dnd-steps': 6,
};

/** What a file not listed above weighs. */
const OTHER = 2;
/** The workers of a run on GitHub. A file that runs alone holds up as much as this many beside each other. */
const WORKERS = 4;
/** About how long scripts/check.ts takes, which holds one worker of the first share. */
const CHECKS = 90;

const nameOf = ({ moduleId }: TestSpecification) => /\/tests\/(.+)\.test\.ts$/.exec(moduleId.replaceAll('\\', '/'))?.[1] ?? moduleId;
const secondsOf = (spec: TestSpecification) => SECONDS[nameOf(spec)] ?? OTHER;
const longestFirst = (a: TestSpecification, b: TestSpecification) => secondsOf(b) - secondsOf(a) || (nameOf(a) < nameOf(b) ? -1 : 1);

export class LongestFirst extends BaseSequencer {
  override async sort(specs: TestSpecification[]) {
    return (await super.sort(specs)).sort((a, b) => secondsOf(b) - secondsOf(a));
  }

  /** `--shard`, by time and not by count: each file, longest first, goes to the share with the least to do. */
  override async shard(specs: TestSpecification[]) {
    const { index, count } = this.ctx.config.shard!;
    const shares = Array.from({ length: count }, (_, at) => ({ seconds: at === 0 ? CHECKS : 0, files: [] as TestSpecification[] }));
    for (const spec of [...specs].sort(longestFirst)) {
      const least = shares.reduce((a, b) => (b.seconds < a.seconds ? b : a));
      least.seconds += secondsOf(spec) * (SPAWNING.includes(nameOf(spec)) ? WORKERS : 1);
      least.files.push(spec);
    }
    return shares[index - 1].files;
  }
}
