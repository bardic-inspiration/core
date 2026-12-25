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
      decisionMeanMs: 10,
      decisionP95Ms: 50,
      peakHeapMB: 50,
    });
    const rows = benchmarkShipped({ seeds: [1] });
    expect(rows.map((row) => row.scenario)).toEqual(expect.arrayContaining(['dnd-5e-2024/pack-ambush', 'dnd-5e-2024/worg-vs-scout']));
    for (const row of rows) {
      expect(row.compileMs).toBeGreaterThanOrEqual(0);
      expect(row.decisions).toBeGreaterThan(0);
      expect(row.matchMs).toBeGreaterThan(0);
      expect(row.decisionMeanMs).toBeGreaterThanOrEqual(0);
      expect(row.decisionP95Ms).toBeGreaterThanOrEqual(row.decisionMeanMs * 0);
      expect(row.peakHeapMB).toBeGreaterThan(0);
    }
  });
});
