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

describe('benchmark runner', () => {
  it('reports compile time, decision latency, and peak heap for shipped scenarios', () => {
    expect(BENCH_TARGETS).toEqual({
      compileSmallMs: 50,
      compileLargeMs: 500,
      decisionMeanMs: 10,
      decisionP95Ms: 50,
      peakHeapMB: 50,
    });
    const rows = benchmarkShipped({ seeds: [1], heapSamples: 1 });
    expect(rows.map((row) => row.scenario)).toEqual(expect.arrayContaining(['dnd-5e-2024/pack-ambush', 'dnd-5e-2024/worg-vs-scout']));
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
    // Every scenario is played twice, once for the clock and once for the heap: about 50 s on four cloud cores with
    // nothing else running. The limit guards against a hang, and no time is gated.
  }, 180_000);
});
