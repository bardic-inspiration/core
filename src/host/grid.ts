// The reference space host: a bounded square grid. The engine brings its own
// host with real geometry; this one exists so core can play headless, and as
// the worked example of the contract in docs/host.md.

import type { Point, SpaceHost, SpaceMap } from '../lib/functions.ts';

const key = (cell: Point) => `${cell.x},${cell.y}`;

export function createGridHost(map: SpaceMap): SpaceHost {
  const { unit, width, height } = map;
  const diagonal = map.adjacency === 8;
  const steps = (a: Point, b: Point) => {
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    return diagonal ? Math.max(dx, dy) : dx + dy;
  };
  const cellsInRange = (cell: Point, range: number): Point[] => {
    const reach = Math.floor(range / unit);
    if (reach < 0) return [];
    const y0 = Math.max(0, cell.y - reach);
    const y1 = Math.min(height - 1, cell.y + reach);
    const x0 = Math.max(0, cell.x - reach);
    const x1 = Math.min(width - 1, cell.x + reach);
    const cells: Point[] = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const candidate = { x, y };
        if (steps(cell, candidate) <= reach) cells.push(candidate);
      }
    }
    return cells;
  };

  return {
    distance: (a, b) => steps(a, b) * unit,
    adjacent: (cell) => cellsInRange(cell, unit).filter((other) => other.x !== cell.x || other.y !== cell.y),
    cellsInRange,
    // Walks the line between the two cells; a sight-blocking cell strictly between them breaks it.
    lineOfSight: (a, b, isBlocked) => {
      const count = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
      for (let i = 1; i < count; i++) {
        const x = Math.round(a.x + ((b.x - a.x) * i) / count) || 0;
        const y = Math.round(a.y + ((b.y - a.y) * i) / count) || 0;
        if (isBlocked({ x, y })) return false;
      }
      return true;
    },
  };
}

/** The host of a ruleset with no space: every question is an error upstream, so this is never asked. */
export const noSpace: SpaceHost = {
  distance: () => 0, adjacent: () => [], cellsInRange: () => [], lineOfSight: () => false,
};

/**
 * Every answer on which `host` differs from `reference`, asked over the whole
 * map and a margin around it. Empty when the host implements the contract as
 * the reference does. An engine runs its own host through this.
 */
export function compareHosts(host: SpaceHost, reference: SpaceHost, map: SpaceMap, ranges: number[] = [0, map.unit, map.unit * 3]): string[] {
  const differences: string[] = [];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const ask = <K extends keyof SpaceHost>(fn: K, ...args: Parameters<SpaceHost[K]>) => {
    const call = (from: SpaceHost) => (from[fn] as (...given: unknown[]) => unknown)(...args);
    const [got, want] = [call(host), call(reference)];
    const shown = args.filter((arg) => typeof arg !== 'function').map((arg) => JSON.stringify(arg)).join(', ');
    if (!same(got, want)) differences.push(`${fn}(${shown}): ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
  };
  const blocksSight = new Set(map.blocksSight.map(key));
  const isBlocked = (cell: Point) => blocksSight.has(key(cell));
  const cells: Point[] = [];
  for (let y = -1; y <= map.height; y++) for (let x = -1; x <= map.width; x++) cells.push({ x, y });
  for (const a of cells) {
    ask('adjacent', a);
    for (const range of ranges) ask('cellsInRange', a, range);
    for (const b of cells) {
      ask('distance', a, b);
      ask('lineOfSight', a, b, isBlocked);
    }
  }
  return differences;
}
