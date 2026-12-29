// Vertical space: a third coordinate for a ruleset that asks for it, in maps,
// expressions, the log, and the host; and flat spaces exactly as they were.

import { describe, expect, it } from 'vitest';
import { compareHosts, compileExpression, createGridHost, fold, hashMap, loadMap, Match, replay, type Registry, type Scenario, type SpaceMap, compile } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { loadScenario as loadScenarioWith } from '../src/index.ts';
import { fixture, refusal } from './helpers.ts';

const compileTower = (change: (doc: any) => void = () => {}) => {
  const doc = fixture('tower');
  change(doc);
  return compile({ kit: standardKit, base: doc, extensions: [] });
};
const tower = compileTower();
const mapDoc = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5, map: { id: 'keep' }, ruleset: { id: 'tower', version: '0.1.0' },
    legend: { '.': {}, '#': { solid: true } },
    rows: [['###', '#.#', '###'], ['...', '...', '...'], ['.#.', '...', '...']],
    places: { roof: { at: [0, 0, 2], size: [3, 3, 1] }, gate: { at: [1, 1, 1] } },
  };
  change(doc);
  return doc;
};
const scenarioDoc = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5, scenario: { id: 'climb' }, ruleset: { id: 'tower', version: '0.1.0' }, seats: { a: {}, b: {} }, map: 'keep',
    entities: [
      { id: 'ka', kind: 'climber', fields: { owner: 'a', pos: [1, 1, 1] } },
      { id: 'kb', kind: 'climber', fields: { owner: 'b', pos: 'roof' } },
    ],
    end: [{ when: 'game.steps >= 6', outcome: { steps: 'game.steps' } }],
  };
  change(doc);
  return doc;
};
const load = (doc = scenarioDoc(), registry = tower) => loadScenarioWith(registry, doc, { maps: { keep: mapDoc() } });
const issues = (run: () => unknown): string => refusal(run);
/** The state a match starts in. */
const start = (registry: Registry, scenario: Scenario) => new Match(registry, scenario, 'seed').state;

describe('a vertical map', () => {
  it('reads levels lowest first, each a picture, and orders cells by z, then y, then x', () => {
    const map = loadMap(tower, mapDoc());
    expect(map).toMatchObject({ width: 3, height: 3, levels: 3, id: 'keep' });
    expect(map.cells[0]).toEqual({ x: 0, y: 0, z: 0, values: { solid: true, worn: 0 } });
    expect(map.blocksMove.slice(0, 4)).toEqual([{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }]);
    expect(map.blocksMove.at(-1)).toEqual({ x: 1, y: 0, z: 2 });
    expect(map.places).toEqual({ roof: { x: 0, y: 0, z: 2, width: 3, height: 3, levels: 1 }, gate: { x: 1, y: 1, z: 1 } });
  });

  it('gives the same map from a size and a list of cells', () => {
    const listed = loadMap(tower, mapDoc((d) => {
      delete d.legend;
      delete d.rows;
      Object.assign(d, { width: 3, height: 3, levels: 3, cells: [{ at: [1, 2, 2], solid: true }] });
    }));
    expect(listed.cells).toEqual([{ x: 1, y: 2, z: 2, values: { solid: true, worn: 0 } }]);
  });

  it.each([
    ['rows of unequal levels', (d: any) => { d.rows[1] = ['...', '...']; }, /map\.rows\.1: is 2 rows/],
    ['a picture with levels as plain strings', (d: any) => { d.rows = ['...', '...']; }, /map\.rows/],
    ['a cell with two numbers', (d: any) => { delete d.rows; delete d.legend; Object.assign(d, { width: 3, height: 3, levels: 3 }); d.cells = [{ at: [1, 1], solid: true }]; }, /map\.cells\.0\.at/],
    ['a cell above the map', (d: any) => { delete d.rows; delete d.legend; Object.assign(d, { width: 3, height: 3, levels: 3 }); d.cells = [{ at: [1, 1, 3], solid: true }]; }, /map\.cells\.0\.at: \(1, 1, 3\) is off the map/],
    ['a place with two numbers', (d: any) => { d.places.gate = { at: [1, 1] }; }, /map\.places\.gate/],
    ['a place with a flat size', (d: any) => { d.places.roof = { at: [0, 0, 2], size: [3, 3] }; }, /map\.places\.roof/],
    ['a place above the map', (d: any) => { d.places.roof = { at: [0, 0, 2], size: [3, 3, 2] }; }, /map\.places\.roof: is off the map/],
    ['a map too tall', (d: any) => { d.rows = Array(7).fill(['...', '...', '...']); }, /at most 8 by 8 by 6; this one is 3 by 3 by 7/],
    ['levels that disagree with the picture', (d: any) => { d.levels = 2; }, /map\.rows/],
  ])('refuses %s', (_name, change, message) => {
    expect(issues(() => loadMap(tower, mapDoc(change)))).toMatch(message);
  });

  // ── Heights in a legend: `levels` says how many levels a symbol fills ──
  /** The map that draws every level of `mapDoc`'s towers, for comparison with one that says heights. */
  const drawn = (rows: string[][], more: Record<string, unknown> = {}): any => ({
    format: 5, map: { id: 'heights' }, ruleset: { id: 'tower', version: '0.1.0' },
    legend: { '.': {}, '#': { solid: true }, '=': { solid: true }, 'o': { solid: false }, 'w': { worn: 2 } }, rows, ...more,
  });
  const heights = (rows: string[][], levels: Record<string, unknown>, more: Record<string, unknown> = {}): any => {
    const doc = drawn(rows, more);
    for (const [symbol, count] of Object.entries(levels)) doc.legend[symbol].levels = count;
    return doc;
  };
  /** The solid cells by level, as pictures. */
  const picture = (map: SpaceMap): string[][] => Array.from({ length: map.levels! }, (_, z) => Array.from({ length: map.height }, (_, y) =>
    Array.from({ length: map.width }, (_, x) => (map.cells.some((c) => c.x === x && c.y === y && c.z === z && c.values.solid) ? '#' : '.')).join('')));

  it('fills as many levels as a legend entry says, under what is drawn above it', () => {
    const short = heights([['####', '#..#', '####'], ['....', 'o...', '....'], ['....', '.==.', '....']], { '#': 4 }, { levels: 6 });
    const map = loadMap(tower, short);
    const wall = ['####', '#..#', '####'];
    expect(picture(map)).toEqual([wall, ['####', '...#', '####'], ['####', '####', '####'], wall, ['....', '....', '....'], ['....', '....', '....']]);
    expect(map.levels).toBe(6);
  });

  it('loads as the same data as the map that draws every level', () => {
    const short = loadMap(tower, heights([['####', '#ww#', '####'], ['....', 'o...', '....'], ['....', '.==.', '....']], { '#': 4 }, { levels: 6 }));
    const whole = loadMap(tower, drawn([
      ['####', '#ww#', '####'], ['####', 'o..#', '####'], ['####', '#==#', '####'], ['####', '#..#', '####'], ['....', '....', '....'], ['....', '....', '....'],
    ]));
    expect(JSON.stringify(short)).toBe(JSON.stringify(whole));
    expect(hashMap(short)).toBe(hashMap(whole));
  });

  it('plays the same match, log and requests alike, on either', () => {
    const levels = [['###', '#.#', '###'], ['...', '...', '...'], ['...', '...', '...']];
    const short = heights(levels, { '#': 2 });
    const whole = drawn([levels[0], levels[0], levels[2]]);
    const run = (doc: any) => {
      const scenario = loadScenarioWith(tower, scenarioDoc((d) => {
        d.map = 'heights';
        Object.assign(d.entities[0].fields, { pos: [1, 1, 1] });
        Object.assign(d.entities[1].fields, { pos: [0, 0, 2] });
      }), { maps: { heights: doc } });
      const match = new Match(tower, scenario, 'seed');
      const requests: unknown[] = [];
      while (match.advance()) {
        const { pick: _pick, ...request } = match.request();
        requests.push(request);
        match.submit(0);
      }
      return { log: match.log, requests };
    };
    expect(run(short)).toEqual(run(whole));
  });

  it('gives all its layers, those the entry does not name at their defaults, from the symbol drawn highest', () => {
    const map = loadMap(tower, heights([['#'], ['w'], ['.'], ['.']], { '#': 4, 'w': 2 }));
    expect(map.cells.map((c) => [c.z, c.values])).toEqual([
      [0, { solid: true, worn: 0 }], [1, { solid: false, worn: 2 }], [2, { solid: false, worn: 2 }], [3, { solid: true, worn: 0 }],
    ]);
  });

  it('takes a height of 1 as none, and an empty entry as saying nothing', () => {
    const rows = [['#.'], ['..'], ['=.']];
    expect(loadMap(tower, heights(rows, { '#': 1, '=': 1 }))).toEqual(loadMap(tower, drawn(rows)));
    expect(picture(loadMap(tower, heights([['#'], ['.'], ['o']], { '#': 3 })))).toEqual([['#'], ['#'], ['.']]);
  });

  it('lets a listed cell win over the pictures and over what reaches it from below, in that one cell', () => {
    const map = loadMap(tower, heights([['#'], ['.'], ['.'], ['=']], { '#': 3 }, { cells: [{ at: [0, 0, 1], solid: false }, { at: [0, 0, 3], worn: 1 }] }));
    expect(map.cells.map((c) => [c.z, c.values])).toEqual([
      [0, { solid: true, worn: 0 }], [1, { solid: false, worn: 0 }], [2, { solid: true, worn: 0 }], [3, { solid: false, worn: 1 }],
    ]);
  });

  it('takes its height from its pictures when it says none, and more levels than it draws', () => {
    expect(loadMap(tower, drawn([['#'], ['.']])).levels).toBe(2);
    const tall = loadMap(tower, drawn([['#'], ['.']], { levels: 5 }));
    expect([tall.levels, tall.cells.length, tall.blocksMove]).toEqual([5, 1, [{ x: 0, y: 0, z: 0 }]]);
  });

  it.each<[string, () => any, RegExp]>([
    ['a symbol that reaches above the top of the map', () => heights([['.#.'], ['...'], ['...']], { '#': 4 }), /map\.rows\.0\.0: "#" at column 1 fills 4 levels from level 0, above the top of the map, which has 3/],
    ['one a higher symbol covers', () => heights([['#'], ['=']], { '#': 3 }), /map\.rows\.0\.0: "#" at column 0 fills 3 levels/],
    ['one a listed cell covers', () => heights([['.'], ['#']], { '#': 2 }, { cells: [{ at: [0, 0, 1], solid: false }] }), /map\.rows\.1\.0: "#" at column 0 fills 2 levels from level 1/],
    ['a height of 0', () => heights([['#']], { '#': 0 }), /map\.legend\.#\.levels: 0 is not a whole number of 1 or more/],
    ['a height that is not whole', () => heights([['#'], ['.']], { '#': 1.5 }), /map\.legend\.#\.levels: 1\.5 is not a whole number/],
    ['a height that is not a number', () => heights([['#'], ['.']], { '#': '2' }), /map\.legend\.#\.levels: "2" is not a whole number/],
    ['a height in an entry that names no layer', () => heights([['.'], ['.']], { '.': 2 }), /map\.legend\.\.\.levels: names no layer/],
    ['fewer levels than its pictures', () => drawn([['#'], ['.']], { levels: 1 }), /map\.rows: the rows are 1 by 1 by 2, but/],
  ])('refuses %s (INV-2)', (_name, doc, message) => {
    expect(issues(() => loadMap(tower, doc()))).toMatch(message);
  });

  it.each<[string, () => any, RegExp]>([
    ['a height of 0', () => heights([['.']], { '#': 0 }), /map\.legend\.#\.levels: 0 is not a whole number of 1 or more/],
    ['a height that is not a number', () => heights([['.']], { '#': 'tall' }), /map\.legend\.#\.levels: "tall" is not a whole number/],
    ['a height in an entry that names no layer', () => heights([['#']], { '.': 2 }), /map\.legend\.\.\.levels: names no layer/],
    ['a layer the ruleset does not declare', () => { const d = drawn([['#']]); d.legend.x = { soild: true }; return d; }, /map\.legend\.x\.soild: the ruleset declares no such cell layer/],
    ['a value of the wrong type', () => { const d = drawn([['#']]); d.legend.x = { solid: 3 }; return d; }, /map\.legend\.x\.solid: /],
  ])('refuses %s in an entry that no picture draws (INV-2)', (_name, doc, message) => {
    expect(issues(() => loadMap(tower, doc()))).toMatch(message);
  });

  it('takes an entry that no picture draws and is sound, however many levels it fills', () => {
    expect(issues(() => loadMap(tower, heights([['.']], { '#': 99 })))).toBe('');
  });

  it('reports a wrong height once, however often its symbol is drawn', () => {
    expect(issues(() => loadMap(tower, heights([['###']], { '#': 0 }))).match(/whole number/g)).toHaveLength(1);
  });

  it('reserves the layer name `levels` for height in a vertical space (INV-2)', () => {
    expect(() => compileTower((d) => { d.space.layers.levels = { type: 'int', default: 0 }; })).toThrow(expect.objectContaining({
      issues: [expect.objectContaining({ code: 'invalid', path: 'ruleset.space.layers.levels' })],
    }));
  });

  it('reads `levels` as a layer only where declared in a flat space (INV-2)', () => {
    const layered = compileTower((d) => {
      delete d.space.vertical;
      delete d.space.size;
      d.space.layers.levels = { type: 'int', default: 0 };
    });
    const map = loadMap(layered, { ...heights([], { '#': 7 }), rows: ['#'] });
    expect(map.cells).toEqual([{ x: 0, y: 0, values: { solid: true, worn: 0, levels: 7 } }]);
    const flat = compileTower((d: any) => { delete d.space.vertical; delete d.space.size; });
    expect(issues(() => loadMap(flat, { ...heights([], { '#': 2 }), rows: ['#'] }))).toMatch(/map\.legend\.#\.levels: the ruleset declares no such cell layer/);
  });

  it('refuses levels in a flat ruleset, and a picture of levels', () => {
    const flat = compileTower((d: any) => { delete d.space.vertical; delete d.space.size; });
    expect(issues(() => loadMap(flat, mapDoc((d) => { delete d.places; })))).toMatch(/map\.rows/);
    expect(issues(() => loadMap(flat, { ...mapDoc(), rows: ['...'], legend: { '.': {} }, levels: 2, places: {} }))).toMatch(/map\.levels/);
  });
});

describe('the ruleset', () => {
  it('refuses vertical on a grid that is not square, and a fixed level count out of bounds', () => {
    expect(issues(() => compileTower((d) => { d.space.grid = 'none'; }))).toMatch(/space\.vertical/);
    expect(issues(() => compileTower((d) => { d.space.levels = 9; }))).toMatch(/space\.size/);
  });
  it('refuses three-number size in a flat ruleset, and a level count', () => {
    expect(issues(() => compileTower((d) => { delete d.space.vertical; }))).toMatch(/space\.size/);
    expect(issues(() => compileTower((d) => { delete d.space.vertical; delete d.space.size; d.space.levels = 2; }))).toMatch(/space\.levels/);
  });
  it('is refused in another format, which the refusal names', () => {
    const doc = fixture('tower');
    doc.format = 3;
    expect(issues(() => compile({ kit: standardKit, base: doc, extensions: [] }))).toMatch(/expected format 5, received format 3/);
  });
  it('fixes the level count with levels', () => {
    const fixed = compileTower((d) => { d.space.levels = 3; });
    expect(loadMap(fixed, mapDoc()).levels).toBe(3);
    expect(issues(() => loadMap(fixed, mapDoc((d) => { d.rows.pop(); d.places = { roof: { at: [0, 0, 1], size: [3, 3, 1] }, gate: { at: [1, 1, 1] } }; })))).toMatch(/fixes the grid size/);
  });
});

describe('expressions', () => {
  const scenario = load();
  const run = (source: string, registry: Registry = tower) => compileExpression(registry, source, { vars: { c: 'cell' } });
  const value = (source: string) => run(source).evaluate(start(tower, scenario), scenario, { vars: { c: [1, 1, 1] } });

  it('builds, reads, moves, and compares cells in three coordinates', () => {
    expect(value('cell(1, 2, 0)')).toEqual({ x: 1, y: 2, z: 0 });
    expect(value('c.z')).toBe(1);
    expect(value('c.offset(1, 0, 1)')).toEqual({ x: 2, y: 1, z: 2 });
    expect(value('c.offset(1, 0)')).toEqual({ x: 2, y: 1, z: 1 });
    expect(value('c.mid(cell(1, 1, 3))')).toEqual({ x: 1, y: 1, z: 2 });
    expect(value('c == cell(1, 1, 1)')).toBe(true);
    expect(value('c == cell(1, 1, 0)')).toBe(false);
    expect(value('space.levels')).toBe(3);
  });

  it('refuses the wrong dimension at compile time', () => {
    expect(issues(() => run('cell(1, 2)'))).toMatch(/expression/);
    const flat = compileTower((d: any) => { delete d.space.vertical; delete d.space.size; });
    for (const source of ['cell(1, 2, 3)', 'c.z', 'c.offset(1, 0, 1)', 'space.levels']) {
      expect(issues(() => run(source, flat)), source).toMatch(/expression/);
    }
    expect(compileExpression(flat, 'cell(1, 2)').evaluate(start(tower, scenario), scenario)).toEqual({ x: 1, y: 2 });
  });

  it('answers the four geometry questions in three dimensions', () => {
    expect(value('distance(c, cell(3, 0, 2))')).toBe(10);
    expect(value('neighbors(c).size()')).toBe(17); // the open cell below, and eight on each of the two levels except one wall
  });
});

describe('the reference host', () => {
  const map = (change: Partial<SpaceMap> = {}): SpaceMap => ({
    grid: 'square', adjacency: 8, corners: 'open', unit: 5, width: 3, height: 3, levels: 3,
    defaults: {}, cells: [], blocksMove: [], blocksSight: [], places: {}, ...change,
  });

  it('measures in steps of the larger axis with adjacency 8, and the sum with adjacency 4', () => {
    expect(createGridHost(map()).distance({ x: 0, y: 0, z: 0 }, { x: 2, y: 1, z: 2 })).toBe(10);
    expect(createGridHost(map({ adjacency: 4 })).distance({ x: 0, y: 0, z: 0 }, { x: 2, y: 1, z: 2 })).toBe(25);
  });

  it('lists adjacent cells and cells in range in z, y, x order, to 26 and 6 neighbors', () => {
    const host = createGridHost(map());
    const around = host.adjacent({ x: 1, y: 1, z: 1 });
    expect(around).toHaveLength(26);
    expect(around[0]).toEqual({ x: 0, y: 0, z: 0 });
    const order = (c: { x: number; y: number; z?: number }) => c.z! * 100 + c.y * 10 + c.x;
    expect(around.map(order)).toEqual(around.map(order).sort((a, b) => a - b));
    expect(createGridHost(map({ adjacency: 4 })).adjacent({ x: 1, y: 1, z: 1 })).toHaveLength(6);
    expect(host.cellsInRange({ x: 0, y: 0, z: 0 }, 5)).toHaveLength(8);
  });

  it('walks a line in three coordinates and stops at a blocking cell between', () => {
    const host = createGridHost(map());
    const blocked = (c: { x: number; y: number; z?: number }) => c.x === 1 && c.y === 1 && c.z === 1;
    expect(host.lineOfSight({ x: 0, y: 0, z: 0 }, { x: 2, y: 2, z: 2 }, blocked)).toBe(false);
    expect(host.lineOfSight({ x: 0, y: 0, z: 0 }, { x: 2, y: 2, z: 0 }, blocked)).toBe(true);
  });

  it('answers a vertical map of one level as the flat map of the same rows, apart from z: 0', () => {
    const flat = map({ levels: undefined, blocksSight: [{ x: 1, y: 1 }] });
    const one = map({ levels: 1, blocksSight: [{ x: 1, y: 1, z: 0 }] });
    const [f, v] = [createGridHost(flat), createGridHost(one)];
    const lift = (c: { x: number; y: number }) => ({ ...c, z: 0 });
    for (let ay = 0; ay < 3; ay++) for (let ax = 0; ax < 3; ax++) for (let by = 0; by < 3; by++) for (let bx = 0; bx < 3; bx++) {
      const [a, b] = [{ x: ax, y: ay }, { x: bx, y: by }];
      expect(v.distance(lift(a), lift(b))).toBe(f.distance(a, b));
      expect(v.lineOfSight(lift(a), lift(b), (c) => c.x === 1 && c.y === 1)).toBe(f.lineOfSight(a, b, (c) => c.x === 1 && c.y === 1));
    }
    for (const range of [0, 5, 10]) expect(v.cellsInRange({ x: 1, y: 0, z: 0 }, range)).toEqual(f.cellsInRange({ x: 1, y: 0 }, range).map(lift));
    expect(v.adjacent({ x: 1, y: 1, z: 0 })).toEqual(f.adjacent({ x: 1, y: 1 }).map(lift));
  });

  it('is compared over every level and one beyond each side', () => {
    const reference = createGridHost(map({ width: 2, height: 1, levels: 2 }));
    const seen = new Set<number>();
    const spy = { ...reference, distance: (a: any, b: any) => { seen.add(a.z).add(b.z); return reference.distance(a, b); } };
    expect(compareHosts(spy as never, reference, map({ width: 2, height: 1, levels: 2 }))).toEqual([]);
    expect([...seen].sort((a, b) => a - b)).toEqual([-1, 0, 1, 2]);
    const wrong = { ...reference, adjacent: (c: any) => reference.adjacent(c).slice(1) };
    expect(compareHosts(wrong as never, reference, map({ width: 2, height: 1, levels: 2 })).length).toBeGreaterThan(0);
  });
});

describe('corners: closed', () => {
  it('leaves out a step past a blocking cell reached by making only some of its changes', () => {
    const closed = compileTower((d) => { d.space.corners = 'closed'; });
    const doc = mapDoc((d) => { d.rows = [['...', '...', '...'], ['...', '...', '...'], ['...', '...', '...']]; d.cells = [{ at: [2, 1, 1], solid: true }]; });
    const scenario = loadScenarioWith(closed, scenarioDoc((s) => { s.entities[1].fields.pos = [0, 0, 0]; }), { maps: { keep: doc } });
    const state = start(closed, scenario);
    const near = (at: string) => compileExpression(closed, `neighbors(${at}).map(n, [n.x, n.y, n.z])`).evaluate(state, scenario) as number[][];
    // From (1,1,0), the step to (2,1,1) is the blocked cell; steps to (2,0,1), (2,2,1) pass only past (2,1,0) and (1,0,1) / (1,2,1), which are open.
    expect(near('cell(1, 1, 0)')).not.toContainEqual([2, 1, 1]);
    // From (1,0,1) to (2,1,1)'s neighbor (2,0,... ) is still reachable; from (1,0,0) the step to (2,1,1) goes past the blocked cell's face only when some partial step is blocked.
    const open = compileTower();
    const openScenario = loadScenarioWith(open, scenarioDoc((s) => { s.entities[1].fields.pos = [0, 0, 0]; }), { maps: { keep: doc } });
    const openNear = compileExpression(open, 'neighbors(cell(1, 0, 0)).map(n, [n.x, n.y, n.z])').evaluate(start(open, openScenario), openScenario) as number[][];
    const closedNear = near('cell(1, 0, 0)');
    expect(openNear).toContainEqual([2, 1, 0]);
    expect(closedNear).toContainEqual([2, 1, 0]);
    // (1,0,0) -> (2,1,1): partial steps (2,0,0), (1,1,0), (1,0,1), (2,1,0), (2,0,1), (1,1,1) are open, and the target is blocked itself.
    expect(closedNear).not.toContainEqual([2, 1, 1]);
    // (1,0,0) -> (2,0,1): partial steps (2,0,0) and (1,0,1) are open, so it stays.
    expect(closedNear).toContainEqual([2, 0, 1]);
    // (2,0,0) -> (1,1,1) passes (1,0,0), (2,1,0), (2,0,1), (1,1,0), (1,0,1), (2,1,1): the last blocks.
    expect(near('cell(2, 0, 0)')).not.toContainEqual([1, 1, 1]);
    expect(compileExpression(open, 'neighbors(cell(2, 0, 0)).map(n, [n.x, n.y, n.z])').evaluate(start(open, openScenario), openScenario)).toContainEqual([1, 1, 1]);
  });
});

describe('a match', () => {
  const scenario = load();

  it('plays, folds, replays, and restores with cells of three numbers', () => {
    const match = new Match(tower, scenario, 'seed');
    const result = match.run({ a: { choose: (r) => r.options.length - 1 }, b: { choose: () => 0 } });
    expect(result).toBeDefined();
    expect(JSON.stringify(match.log)).toMatch(/"z":/);
    expect(fold(match.log)).toEqual(match.state);
    expect(replay(tower, scenario, match.log).state).toEqual(match.state);
    // Cut between two intents, where a match can be picked up.
    const intents = match.log.flatMap((event, i) => (event.t === 'intent' ? [i] : []));
    const half = match.log.slice(0, intents[2]);
    const again = replay(tower, scenario, half);
    const restored = Match.restore(tower, scenario, again.snapshot());
    expect(restored.state).toEqual(again.state);
  });

  it('writes a cell by three coordinates, and recomputes that cell alone', () => {
    const match = new Match(tower, scenario, 'seed');
    const decision = match.advance()!;
    match.submit(0);
    match.advance();
    const { x, y, z } = match.log.find((event) => event.t === 'ground')!.at;
    expect(match.state.ground).toEqual({ [`${y},${z}`]: { [x]: { worn: 1 } } });
    expect(decision.seat).toBe('a');
    const map = scenario.mapAt(match.state)!;
    expect(map.cells.filter((cell) => cell.values.worn === 1)).toEqual([{ x, y, z, values: { solid: false, worn: 1 } }]);
    expect(map.blocksMove).toEqual(scenario.map!.blocksMove);
  });

  it('hands the host cells of three coordinates, and writes none of two into the log', () => {
    const asked: unknown[] = [];
    const spy = (map: SpaceMap) => {
      const grid = createGridHost(map);
      const note = <T extends unknown[]>(...cells: T) => { asked.push(...cells.filter((cell) => typeof cell === 'object')); };
      return {
        distance: (x: any, y: any) => { note(x, y); return grid.distance(x, y); },
        adjacent: (x: any) => { note(x); return grid.adjacent(x); },
        cellsInRange: (x: any, range: number) => { note(x); return grid.cellsInRange(x, range); },
        lineOfSight: (x: any, y: any, blocked: any) => { note(x, y); return grid.lineOfSight(x, y, blocked); },
      };
    };
    const spied = loadScenarioWith(tower, scenarioDoc(), { maps: { keep: mapDoc() }, host: spy });
    const match = new Match(tower, spied, 'seed');
    match.run({ a: { choose: (r) => r.options.length - 1 }, b: { choose: () => 0 } });
    expect(asked.length).toBeGreaterThan(0);
    for (const cell of asked) expect(cell).toMatchObject({ x: expect.any(Number), y: expect.any(Number), z: expect.any(Number) });
    // Every cell the log holds past the seed entry has all three numbers, whether it is a value or a write.
    const cells: Record<string, unknown>[] = [];
    const walk = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      const record = value as Record<string, unknown>;
      if ('x' in record && 'y' in record) cells.push(record);
      for (const inner of Object.values(record)) walk(inner);
    };
    match.log.slice(1).forEach(walk);
    expect(cells.length).toBeGreaterThan(0);
    for (const cell of cells) expect(cell).toMatchObject({ z: expect.any(Number) });
    expect(JSON.stringify(match.log.slice(1))).not.toMatch(/\[\d+,\d+\]/);
  });

  it('refuses an entity cell of the wrong count', () => {
    expect(issues(() => load(scenarioDoc((d) => { d.entities[0].fields.pos = [1, 1]; })))).toMatch(/entities\.0/);
    expect(issues(() => loadScenarioWith(tower, scenarioDoc((d) => { delete d.map; d.space = { width: 2, height: 2, cells: [] }; })))).toMatch(/scenario\.space/);
  });

  it('takes an inline space with levels', () => {
    const inline = loadScenarioWith(tower, scenarioDoc((d) => {
      delete d.map;
      d.space = { width: 3, height: 3, levels: 3, cells: [{ at: [0, 0, 2], solid: true }], places: { roof: { at: [0, 0, 1], size: [3, 3, 1] } } };
      d.entities[0].fields.pos = [1, 1, 1];
    }));
    expect(inline.map).toMatchObject({ levels: 3 });
    expect(inline.world.space).toMatchObject({ levels: 3 });
  });
});
