// Measures ruleset compile time, how long a scripted match and each of its
// decisions take (enumerate + score), and peak match heap in Node for every
// shipped scenario, printing each against its performance target where it has
// one (reported, never gated).
//   npm run bench -- [--seeds 5]

import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bindSeats, compile, compileBehaviors, loadContent, loadScenario, Match, type BehaviorSetDoc } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { listedModules } from '../src/compile/modules.ts';
import { readProject } from '../src/node.ts';
import { RULESETS_DIR } from './measure.ts';

export const BENCH_TARGETS = {
  compileSmallMs: 50,
  decisionMeanMs: 10,
  decisionP95Ms: 50,
  peakHeapMB: 50,
} as const;

export interface BenchRow {
  scenario: string;
  compileMs: number;
  decisions: number;
  /** The mean time of a match, from its first decision to its end. */
  matchMs: number;
  decisionMeanMs: number;
  decisionP95Ms: number;
  peakHeapMB: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

export function benchmarkShipped(options: { seeds?: number[] } = {}): BenchRow[] {
  const seeds = options.seeds ?? [1, 2, 3, 4, 5];
  const rows: BenchRow[] = [];

  for (const ruleset of readdirSync(RULESETS_DIR).sort()) {
    const docs = readProject(join(RULESETS_DIR, ruleset));
    const compileStart = performance.now();
    const registry = compile({ kit: standardKit, base: docs.ruleset, modules: listedModules(docs.ruleset, docs.modules) });
    const compileMs = performance.now() - compileStart;

    const behaviors = compileBehaviors(registry, ['default', ...Object.keys(docs.behaviors).filter((id) => id !== 'default' && !(docs.behaviors[id] as BehaviorSetDoc).extensions).sort()].map((id) => docs.behaviors[id]));
    const maps = Object.fromEntries(
      Object.values(docs.maps).map((doc) => [(doc as { map?: { id?: string } })?.map?.id ?? '', doc]),
    );

    const content = loadContent(registry, Object.values(docs.content));

    for (const [scenarioName, scenarioDoc] of Object.entries(docs.scenarios).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      const scenario = loadScenario(registry, scenarioDoc, { maps, content });
      const decisionMs: number[] = [];
      let playedMs = 0;
      let peakHeapBytes = 0;

      for (const seed of seeds) {
        const seats = bindSeats(scenario, behaviors);
        const match = new Match(registry, scenario, seed);
        let maxHeap = process.memoryUsage().heapUsed;

        while (true) {
          const t0 = performance.now();
          const decision = match.step(seats);
          const dt = performance.now() - t0;
          playedMs += dt;
          const heap = process.memoryUsage().heapUsed;
          if (heap > maxHeap) maxHeap = heap;
          if (!decision) break;
          decisionMs.push(dt);
        }
        if (maxHeap > peakHeapBytes) peakHeapBytes = maxHeap;
      }

      const sorted = [...decisionMs].sort((a, b) => a - b);
      const mean = sorted.length > 0 ? sorted.reduce((sum, v) => sum + v, 0) / sorted.length : 0;
      const p95 = percentile(sorted, 95);

      rows.push({
        scenario: `${ruleset}/${scenarioName}`,
        compileMs: Number(compileMs.toFixed(2)),
        decisions: sorted.length,
        matchMs: Number((playedMs / seeds.length).toFixed(1)),
        decisionMeanMs: Number(mean.toFixed(2)),
        decisionP95Ms: Number(p95.toFixed(2)),
        peakHeapMB: Number((peakHeapBytes / (1024 * 1024)).toFixed(1)),
      });
    }
  }

  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const seedsIdx = args.indexOf('--seeds');
  const count = seedsIdx >= 0 && args[seedsIdx + 1] ? Number(args[seedsIdx + 1]) : 5;
  const seeds = Array.from({ length: count }, (_, i) => i + 1);

  const rows = benchmarkShipped({ seeds });
  console.log(
    `Node ${process.version}, seeds 1 to ${count} | Targets: compile <= ${BENCH_TARGETS.compileSmallMs} ms (small), decision mean <= ${BENCH_TARGETS.decisionMeanMs} ms / p95 <= ${BENCH_TARGETS.decisionP95Ms} ms, peak heap <= ${BENCH_TARGETS.peakHeapMB} MB (reported, never gated)`,
  );
  console.table(
    rows.map((r) => ({
      scenario: r.scenario,
      'compile ms': `${r.compileMs} (<= ${BENCH_TARGETS.compileSmallMs})`,
      decisions: r.decisions,
      'match ms': r.matchMs,
      'decision mean ms': `${r.decisionMeanMs} (<= ${BENCH_TARGETS.decisionMeanMs})`,
      'decision p95 ms': `${r.decisionP95Ms} (<= ${BENCH_TARGETS.decisionP95Ms})`,
      'peak heap MB': `${r.peakHeapMB} (<= ${BENCH_TARGETS.peakHeapMB})`,
    })),
  );
}
