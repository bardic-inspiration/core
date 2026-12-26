// Measures ruleset compile time, how long a scripted match and each of its
// decisions take (enumerate + score), and the heap a match holds, in Node for
// every shipped scenario, printing each against its performance target where it
// has one (reported, never gated).
//   npm run bench -- [--seeds 5]

import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { bindSeats, compile, compileBehaviors, loadContent, loadScenario, Match, type BehaviorSetDoc, type Behaviors, type Scenario } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { listedModules } from '../src/compile/modules.ts';
import { readProject } from '../src/node.ts';
import { RULESETS_DIR } from './measure.ts';

export const BENCH_TARGETS = {
  compileSmallMs: 50,
  compileLargeMs: 500,
  decisionMeanMs: 10,
  decisionP95Ms: 50,
  peakHeapMB: 50,
} as const;

/** The most intents that a ruleset held to the target of a small one has. */
export const SMALL_INTENTS = 100;
/** How many times the heap of a match is measured while it is played, each after a full collection. */
const HEAP_SAMPLES = 20;

export interface BenchRow {
  scenario: string;
  compileMs: number;
  /** What `compileMs` is held to: the target of a small ruleset or of a large one. */
  compileTargetMs: number;
  decisions: number;
  /** The mean time of a match, from its first decision to its end. */
  matchMs: number;
  decisionMeanMs: number;
  decisionP95Ms: number;
  /** The most that a match held at one time, beyond what was held before it was made: its state, its log and what is kept of them. Garbage doesn't count. */
  peakHeapMB: number;
}

/** What is in use once collecting frees nothing more, in bytes: what an earlier match kept by weak keys takes several collections to go. */
function heapInUse(settled = true): number {
  setFlagsFromString('--expose-gc');
  const collect = runInNewContext('gc') as () => void;
  for (let last = Infinity; ;) {
    collect();
    const { heapUsed } = process.memoryUsage();
    if (!settled || heapUsed > last - 100_000) return Math.min(heapUsed, last);
    last = heapUsed;
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

/** The most a match holds at one time, in bytes, asked once every `every` decisions. In a function of its own, so that nothing of the match before it is still held. */
function matchHeap(scenario: Scenario, behaviors: Behaviors, seed: number, every: number): number {
  const seats = bindSeats(scenario, behaviors);
  const before = heapInUse();
  let match: Match | undefined = new Match(behaviors.registry, scenario, seed);
  let most = 0;
  for (let made = 1; match.step(seats); made++) if (made % every === 0) most = Math.max(most, heapInUse(false) - before);
  if (match.outcome === null) throw new Error('the match did not end');
  const held = heapInUse();
  most = Math.max(most, held - before);
  // And what letting go of it frees: what was freed meanwhile of an earlier match's can hide a small one in the difference from before.
  match = undefined;
  return Math.max(most, held - heapInUse());
}

/** A row for each shipped scenario, or for the one named `<ruleset>/<scenario>`. */
export function benchmarkShipped(options: { seeds?: number[]; heapSamples?: number; only?: string } = {}): BenchRow[] {
  const seeds = options.seeds ?? [1, 2, 3, 4, 5];
  const rows: BenchRow[] = [];

  for (const ruleset of readdirSync(RULESETS_DIR).sort()) {
    if (options.only && !options.only.startsWith(`${ruleset}/`)) continue;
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
      if (options.only && options.only !== `${ruleset}/${scenarioName}`) continue;
      const scenario = loadScenario(registry, scenarioDoc, { maps, content });
      const decisionMs: number[] = [];
      let playedMs = 0;

      for (const seed of seeds) {
        const seats = bindSeats(scenario, behaviors);
        const match = new Match(registry, scenario, seed);
        while (true) {
          const t0 = performance.now();
          const decision = match.step(seats);
          const dt = performance.now() - t0;
          playedMs += dt;
          if (!decision) break;
          decisionMs.push(dt);
        }
      }

      // Played once more, apart from the clock, since a collection takes far longer than a decision. The scenario is
      // read anew, so what it keeps for its matches is counted with this one.
      const most = matchHeap(loadScenario(registry, scenarioDoc, { maps, content }), behaviors, seeds[0], Math.ceil(decisionMs.length / seeds.length / (options.heapSamples ?? HEAP_SAMPLES)));

      const sorted = [...decisionMs].sort((a, b) => a - b);
      const mean = sorted.length > 0 ? sorted.reduce((sum, v) => sum + v, 0) / sorted.length : 0;
      const p95 = percentile(sorted, 95);

      rows.push({
        scenario: `${ruleset}/${scenarioName}`,
        compileMs: Number(compileMs.toFixed(2)),
        compileTargetMs: registry.intents.size > SMALL_INTENTS ? BENCH_TARGETS.compileLargeMs : BENCH_TARGETS.compileSmallMs,
        decisions: sorted.length,
        matchMs: Number((playedMs / seeds.length).toFixed(1)),
        decisionMeanMs: Number(mean.toFixed(2)),
        decisionP95Ms: Number(p95.toFixed(2)),
        peakHeapMB: Number((most / (1024 * 1024)).toFixed(1)),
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
    `Node ${process.version}, seeds 1 to ${count} | Targets: compile <= ${BENCH_TARGETS.compileSmallMs} ms, or ${BENCH_TARGETS.compileLargeMs} with more than ${SMALL_INTENTS} intents, decision mean <= ${BENCH_TARGETS.decisionMeanMs} ms / p95 <= ${BENCH_TARGETS.decisionP95Ms} ms, heap a match holds <= ${BENCH_TARGETS.peakHeapMB} MB (reported, never gated)`,
  );
  console.table(
    rows.map((r) => ({
      scenario: r.scenario,
      'compile ms': `${r.compileMs} (<= ${r.compileTargetMs})`,
      decisions: r.decisions,
      'match ms': r.matchMs,
      'decision mean ms': `${r.decisionMeanMs} (<= ${BENCH_TARGETS.decisionMeanMs})`,
      'decision p95 ms': `${r.decisionP95Ms} (<= ${BENCH_TARGETS.decisionP95Ms})`,
      'match heap MB': `${r.peakHeapMB} (<= ${BENCH_TARGETS.peakHeapMB})`,
    })),
  );
}
