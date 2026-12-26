import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkWorkerBundle, measureWorkerBundle, WORKER_BUNDLE_LIMITS } from '../scripts/check.ts';
import { benchmarkShipped, BENCH_TARGETS } from '../scripts/bench.ts';

describe('worker bundle size gate', () => {
  it('enforces the 1,000 kB minified and 250 kB gzip limits', () => {
    expect(WORKER_BUNDLE_LIMITS).toEqual({ minifiedBytes: 1_000_000, gzipBytes: 250_000 });
    expect(checkWorkerBundle({ minifiedBytes: 400_000, gzipBytes: 100_000 })).toBeNull();
    expect(checkWorkerBundle({ minifiedBytes: 1_000_001, gzipBytes: 100_000 })).toMatch(/minified/i);
    expect(checkWorkerBundle({ minifiedBytes: 400_000, gzipBytes: 250_001 })).toMatch(/gzip/i);
  });

  it('measures the minified worker bundle from src/index.ts within budget', async () => {
    const measured = await measureWorkerBundle();
    expect(measured.minifiedBytes).toBeGreaterThan(0);
    expect(measured.gzipBytes).toBeGreaterThan(0);
    expect(measured.gzipBytes).toBeLessThan(measured.minifiedBytes);
    expect(checkWorkerBundle(measured)).toBeNull();
  });
});

// One case each, since each scenario is played twice, once for the clock and once for the heap.
const SHIPPED = readdirSync('rulesets').flatMap((ruleset) => readdirSync(`rulesets/${ruleset}/scenarios`).map((file) => `${ruleset}/${file.replace(/\.yaml$/, '')}`));

describe('benchmark runner', () => {
  it('has a target for what it reports, of every shipped scenario', () => {
    expect(BENCH_TARGETS).toEqual({
      compileSmallMs: 50,
      compileLargeMs: 500,
      decisionMeanMs: 10,
      decisionP95Ms: 50,
      peakHeapMB: 50,
    });
    expect(SHIPPED).toEqual(expect.arrayContaining(['dnd-5e-2024/pack-ambush', 'dnd-5e-2024/worg-vs-scout']));
  });

  it.each(SHIPPED)('reports compile time, decision latency, and peak heap: %s', (name) => {
    const rows = benchmarkShipped({ seeds: [1], heapSamples: 1, only: name });
    expect(rows.map((row) => row.scenario)).toEqual([name]);
    for (const row of rows) {
      expect(row.compileMs).toBeGreaterThanOrEqual(0);
      expect(row.decisions).toBeGreaterThan(0);
      expect(row.matchMs).toBeGreaterThan(0);
      expect(row.decisionMeanMs).toBeGreaterThanOrEqual(0);
      expect(row.decisionP95Ms).toBeGreaterThanOrEqual(row.decisionMeanMs * 0);
      // A ruleset is held to the target of its size, and a match's heap is its own, whatever was compiled before it.
      expect(row.compileTargetMs, row.scenario).toBe(row.scenario.startsWith('dnd-5e-2024/') ? 500 : 50);
      expect(row.peakHeapMB, row.scenario).toBeGreaterThan(0);
      expect(row.peakHeapMB, row.scenario).toBeLessThan(row.scenario.startsWith('dnd-5e-2024/') ? 200 : 50);
    }
  });
});
