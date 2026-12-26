// Path distance (`space.paths`): `pathCost`, `reachable`, and `pathCells`
// against a brute-force search, ties, state carried along a route, bounds,
// one search per state, and evidence scope.

import { describe, expect, it } from 'vitest';
import { compile, compileExpression, createGridHost, loadScenario, Match, type Registry, type Scenario, type SpaceHost, type State } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { MAX_PATH_NODES } from '../src/runtime/path.ts';
import { refusal } from './helpers.ts';

type Point = { x: number; y: number; z?: number };

const DIAGONAL = 'from.x != to.x && from.y != to.y';

/** A ruleset with one walker per seat. `change` edits the document. */
const doc = (vertical: boolean, change: (d: any) => void = () => {}): any => {
  const d: any = {
    format: 4,
    ruleset: { id: 'routes', version: '1.0.0' },
    enums: { phase: ['even', 'odd'] },
    globals: { toll: { type: 'int', default: 0 } },
    space: {
      grid: 'square', adjacency: 8, corners: 'closed', unit: 5, ...(vertical ? { vertical: true } : {}),
      layers: {
        solid: { type: 'bool', default: false, mutable: true, public: true },
        price: { type: 'int', default: 5, mutable: true },
      },
      blocksMove: 'cell.solid',
      paths: {
        walk: { cost: 'cellAt(to).price + game.toll' },
        clear: {
          params: { mover: 'walker' },
          cost: 'cellAt(to).price',
          passable: '!all.walker.exists(w, w.pos == to && w.id != mover.id)',
        },
        alternating: {
          state: { type: 'int', init: 0 },
          cost: `${DIAGONAL} ? (route == 1 ? 10 : 5) : 5`,
          nextState: `${DIAGONAL} ? 1 - route : route`,
        },
        phased: {
          state: { type: 'phase', init: 'even' },
          cost: "route == 'even' ? 1 : cellAt(to).price",
          nextState: "route == 'even' ? 'odd' : 'even'",
        },
        ...(vertical ? {
          // A creature two cells wide and tall: every cell of its space must be free where a step ends.
          large: { cost: '5', passable: '[0, 1].all(dx, [0, 1].all(dy, [0, 1].all(dz, inBounds(to.offset(dx, dy, dz)))))' },
        } : {}),
        slide: {
          step: '[from.offset(2, 0), from.offset(-2, 0), from.offset(0, 1), from.offset(0, -1)]',
          cost: '1',
        },
      },
    },
    kinds: {
      walker: { agent: { seat: 'owner' }, public: true, fields: { owner: 'seat', pos: { type: 'cell', public: true } } },
    },
    intents: { wait: { actor: 'walker', effects: [] } },
    flow: [{ prompt: { agent: 'all.walker[0]', offer: ['wait'] } }],
  };
  change(d);
  return d;
};

const build = (vertical: boolean, change?: (d: any) => void): Registry => compile({ kit: standardKit, base: doc(vertical, change), extensions: [] });
const flat = build(false);
const tall = build(true);

interface Cells { at: number[]; solid?: boolean; price?: number }
interface Field { width: number; height: number; levels?: number; cells?: Cells[]; walkers?: number[][] }

const open = (registry: Registry, field: Field, host?: (inner: SpaceHost) => SpaceHost): { scenario: Scenario; state: State } => {
  const { walkers = [], cells = [], ...size } = field;
  const scenario = loadScenario(registry, {
    format: 4, scenario: { id: 'field' }, ruleset: { id: 'routes', version: '1.0.0' }, seats: { a: {}, b: {} },
    space: { ...size, cells },
    entities: walkers.map((pos, i) => ({ id: `w${i}`, kind: 'walker', fields: { owner: 'a', pos } })),
  }, host ? { host: (map) => host(createGridHost(map)) } : {});
  return { scenario, state: new Match(registry, scenario, 'seed').state };
};

/** Evaluates `source` with cells `a` and `b` and the walker `w`. */
const ask = (registry: Registry, on: { scenario: Scenario; state: State }, source: string, vars: Record<string, unknown> = {}): any => {
  const types = Object.fromEntries(Object.keys(vars).map((name) => [name, name === 'w' ? 'walker' : name === 'n' ? 'int' : 'cell']));
  return compileExpression(registry, source, { vars: types }).evaluate(on.state, on.scenario, { vars });
};

// ── The brute force ────────────────────────────────────────────────────────
// Relaxes every edge until nothing changes: no queue, no order of visiting.

interface Model {
  field: Field;
  diagonalCost?: boolean;
  cost(from: Point, to: Point, route: number): number;
  next?(from: Point, to: Point, route: number): number;
  passable?(to: Point): boolean;
}

/** `farthest` cuts the search off: no route that costs more is ever written down. */
function brute(model: Model, from: Point, farthest = Infinity) {
  const { width, height, levels } = model.field;
  const listed = new Map((model.field.cells ?? []).map((c) => [c.at.join(), c]));
  const solid = (p: Point) => listed.get([p.x, p.y, ...(levels ? [p.z] : [])].join())?.solid === true;
  const all: Point[] = [];
  for (let z = 0; z < (levels ?? 1); z++) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) all.push(levels ? { x, y, z } : { x, y });
  const index = (p: Point) => ((p.z ?? 0) * height + p.y) * width + p.x;
  const steps = (a: Point): Point[] => all.filter((b) => {
    const delta = [b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0)];
    if (delta.some((d) => Math.abs(d) > 1) || delta.every((d) => d === 0) || solid(b)) return false;
    // Closed corners: no cell reached by only some of the changes may be solid.
    const changed = (['x', 'y', 'z'] as const).filter((_, i) => delta[i] !== 0);
    for (let mask = 1; mask < (1 << changed.length) - 1; mask++) {
      const partial: Point = { ...a };
      changed.forEach((axis, i) => { if (mask & (1 << i)) partial[axis] = b[axis]!; });
      if (solid(partial)) return false;
    }
    return true;
  });
  const best = new Map<string, { cost: number; at: Point; route: number; prev?: string }>();
  best.set(`${index(from)}:0`, { cost: 0, at: from, route: 0 });
  for (let changed = true; changed;) {
    changed = false;
    for (const [key, node] of [...best]) {
      for (const to of steps(node.at)) {
        if (model.passable && !model.passable(to)) continue;
        const cost = node.cost + model.cost(node.at, to, node.route);
        if (cost > farthest) continue;
        const route = model.next?.(node.at, to, node.route) ?? node.route;
        const id = `${index(to)}:${route}`;
        const known = best.get(id);
        const first = (a: string, b: string) => {
          const [ai, ar] = a.split(':').map(Number);
          const [bi, br] = b.split(':').map(Number);
          return ai - bi || ar - br;
        };
        if (!known || cost < known.cost || (cost === known.cost && first(key, known.prev!) < 0)) {
          best.set(id, { cost, at: to, route, prev: key });
          changed = true;
        }
      }
    }
  }
  const cheapest = (to: Point) => [...best.values()]
    .filter((n) => index(n.at) === index(to))
    .sort((a, b) => a.cost - b.cost || a.route - b.route)[0];
  return {
    all,
    cost: (to: Point) => cheapest(to)?.cost ?? -1,
    cells(to: Point): Point[] {
      const out: Point[] = [];
      for (let node = cheapest(to); node?.prev !== undefined; node = best.get(node.prev)!) out.unshift(node.at);
      return out;
    },
    reachable: (budget: number) => all
      .filter((p) => cheapest(p) !== undefined && cheapest(p).cost <= budget)
      .sort((a, b) => cheapest(a).cost - cheapest(b).cost || index(a) - index(b)),
  };
}

/** A small random map: the same seed gives the same one. */
const random = (seed: number, vertical: boolean): Field => {
  let state = seed;
  const draw = (n: number) => {
    state = (state * 48271) % 2147483647;
    return state % n;
  };
  const size = vertical ? { width: 3 + draw(2), height: 3 + draw(2), levels: 2 + draw(3) } : { width: 3 + draw(4), height: 3 + draw(4) };
  const cells: Cells[] = [];
  for (let z = 0; z < (size.levels ?? 1); z++) {
    for (let y = 0; y < size.height; y++) {
      for (let x = 0; x < size.width; x++) {
        const at = vertical ? [x, y, z] : [x, y];
        if ((x || y || z) && draw(4) === 0) cells.push({ at, solid: true });
        else if (draw(3) === 0) cells.push({ at, price: 1 + draw(12) });
      }
    }
  }
  return { ...size, cells };
};

describe.each([['flat', false, flat], ['vertical', true, tall]] as const)('paths against a brute force on %s maps', (_name, vertical, registry) => {
  const price = (field: Field) => {
    const listed = new Map((field.cells ?? []).map((c) => [c.at.join(), c.price ?? 5]));
    return (p: Point) => listed.get([p.x, p.y, ...(vertical ? [p.z] : [])].join()) ?? 5;
  };
  const diagonal = (a: Point, b: Point) => a.x !== b.x && a.y !== b.y;
  const origin: Point = vertical ? { x: 0, y: 0, z: 0 } : { x: 0, y: 0 };
  const rules: [string, (field: Field) => Omit<Model, 'field'>][] = [
    ['walk', (field) => ({ cost: (_a, b) => price(field)(b) })],
    ['alternating', () => ({ cost: (a, b, r) => (diagonal(a, b) && r === 1 ? 10 : 5), next: (a, b, r) => (diagonal(a, b) ? 1 - r : r) })],
    ['phased', (field) => ({ cost: (_a, b, r) => (r === 0 ? 1 : price(field)(b)), next: (_a, _b, r) => 1 - r })],
  ];

  it.each(rules)('agrees for %s', (rule, model) => {
    for (let seed = 1; seed <= 12; seed++) {
      const field = random(seed, vertical);
      const on = open(registry, field);
      const slow = brute({ field, ...model(field) }, origin);
      for (const to of slow.all) {
        const vars = { a: origin, b: to };
        expect(ask(registry, on, `pathCost('${rule}', a, b)`, vars), `seed ${seed}, ${JSON.stringify(to)}`).toBe(slow.cost(to));
        expect(ask(registry, on, `pathCells('${rule}', a, b)`, vars), `seed ${seed}, ${JSON.stringify(to)}`).toEqual(slow.cells(to));
      }
      for (const budget of [0, 7, 15, 40]) {
        expect(ask(registry, on, `reachable('${rule}', a, n)`, { a: origin, n: budget }), `seed ${seed}, budget ${budget}`).toEqual(slow.reachable(budget));
      }
    }
  });

  it.each(rules)('agrees for %s cut off at a farthest cost', (rule, model) => {
    for (let seed = 1; seed <= 12; seed++) {
      const field = random(seed, vertical);
      // One state for each cut, and one shared by all, where a search goes on from an earlier, nearer call.
      const shared = open(registry, field);
      for (const farthest of [0, 1, 7, 15, 40, 1000, 3]) {
        const slow = brute({ field, ...model(field) }, origin, farthest);
        for (const on of [open(registry, field), shared]) {
          for (const to of slow.all) {
            const vars = { a: origin, b: to, n: farthest };
            const at = `seed ${seed}, farthest ${farthest}, ${JSON.stringify(to)}`;
            expect(ask(registry, on, `pathCost('${rule}', a, b, n)`, vars), at).toBe(slow.cost(to));
            expect(ask(registry, on, `pathCells('${rule}', a, b, n)`, vars), at).toEqual(slow.cells(to));
          }
          expect(ask(registry, on, `reachable('${rule}', a, n)`, { a: origin, n: farthest })).toEqual(slow.reachable(farthest));
        }
      }
    }
  });

  it('bars the cells passable refuses, by a param', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const field = random(seed, vertical);
      const solid = new Set(field.cells!.filter((c) => c.solid).map((c) => c.at.join()));
      const free = brute({ field, cost: () => 1 }, origin).all.filter((p) => !solid.has(Object.values(p).join()));
      const [mover, other] = [free[0], free[Math.floor(free.length / 2)]];
      const on = open(registry, { ...field, walkers: [Object.values(mover), Object.values(other)] });
      const slow = brute({ field, cost: (_a, b) => price(field)(b), passable: (p) => Object.values(p).join() !== Object.values(other).join() }, origin);
      for (const to of slow.all) {
        expect(ask(registry, on, "pathCells('clear', a, b, w)", { a: origin, b: to, w: 'w0' })).toEqual(slow.cells(to));
      }
    }
  });
});

describe('a creature several cells wide and tall', () => {
  it('flies only where its whole space fits, as a brute force finds', () => {
    let moved = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let state = seed;
      const cells: Cells[] = [];
      for (let z = 0; z < 4; z++) {
        for (let y = 0; y < 5; y++) {
          for (let x = 0; x < 5; x++) {
            state = (state * 48271) % 2147483647;
            if ((x > 1 || y > 1 || z > 1) && state % 14 === 0) cells.push({ at: [x, y, z], solid: true });
          }
        }
      }
      const field = { width: 5, height: 5, levels: 4, cells };
      const solid = new Set(cells.map((c) => c.at.join()));
      const fits = (p: Point) => [0, 1].every((dx) => [0, 1].every((dy) => [0, 1].every((dz) => {
        const [x, y, z] = [p.x + dx, p.y + dy, p.z! + dz];
        return x < 5 && y < 5 && z < 4 && !solid.has([x, y, z].join());
      })));
      const origin = { x: 0, y: 0, z: 0 };
      const slow = brute({ field, cost: () => 5, passable: fits }, origin);
      const on = open(tall, field);
      for (const to of slow.all) {
        expect(ask(tall, on, "pathCost('large', a, b)", { a: origin, b: to }), `seed ${seed}, ${JSON.stringify(to)}`).toBe(slow.cost(to));
        expect(ask(tall, on, "pathCells('large', a, b)", { a: origin, b: to })).toEqual(slow.cells(to));
      }
      moved += slow.reachable(1000).length - 1;
    }
    expect(moved).toBeGreaterThan(20);
  });
});

describe('a route', () => {
  const corner = { x: 0, y: 0 };

  it('costs 5 then 10 along alternating diagonals', () => {
    const on = open(flat, { width: 5, height: 5 });
    const costs = [1, 2, 3, 4].map((n) => ask(flat, on, "pathCost('alternating', a, b)", { a: corner, b: { x: n, y: n } }));
    expect(costs).toEqual([5, 15, 20, 30]);
  });

  it('breaks ties in the space\'s order, so the same map gives the same path', () => {
    const on = open(flat, { width: 3, height: 3 });
    const to = { a: corner, b: { x: 2, y: 1 } };
    expect(ask(flat, on, "pathCells('walk', a, b)", to)).toEqual([{ x: 1, y: 0 }, { x: 2, y: 1 }]);
    const up = open(tall, { width: 3, height: 3, levels: 3 });
    expect(ask(tall, up, "pathCells('walk', a, b)", { a: { x: 0, y: 0, z: 0 }, b: { x: 1, y: 0, z: 2 } })).toEqual([{ x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 2 }]);
  });

  it('takes its steps from step, and drops those off the map or into a blocked cell', () => {
    const on = open(flat, { width: 5, height: 2, cells: [{ at: [2, 0], solid: true }] });
    expect(ask(flat, on, "reachable('slide', a, 1)", { a: corner })).toEqual([{ x: 0, y: 0 }, { x: 0, y: 1 }]);
    expect(ask(flat, on, "pathCells('slide', a, b)", { a: corner, b: { x: 4, y: 0 } })).toEqual([{ x: 0, y: 1 }, { x: 2, y: 1 }, { x: 4, y: 1 }, { x: 4, y: 0 }]);
  });

  it('answers the start, a blocked or missing end, and a budget below nothing', () => {
    const on = open(flat, { width: 3, height: 1, cells: [{ at: [2, 0], solid: true }] });
    expect(ask(flat, on, "pathCost('walk', a, a)", { a: corner })).toBe(0);
    expect(ask(flat, on, "pathCells('walk', a, a)", { a: corner })).toEqual([]);
    expect(ask(flat, on, "pathCost('walk', a, b)", { a: corner, b: { x: 2, y: 0 } })).toBe(-1);
    expect(ask(flat, on, "pathCost('walk', a, b)", { a: corner, b: { x: 9, y: 0 } })).toBe(-1);
    expect(ask(flat, on, "reachable('walk', a, -1)", { a: corner })).toEqual([]);
    expect(() => ask(flat, on, "pathCost('walk', a, b)", { a: { x: 9, y: 0 }, b: corner })).toThrow(expect.objectContaining({ code: 'no-space' }));
  });
});

describe('the ruleset', () => {
  const refused = (change: (paths: any) => void, vertical = false) => refusal(() => build(vertical, (d) => change(d.space.paths)));

  it.each([
    ['a path with no cost', (p: any) => { delete p.walk.cost; }, /space\.paths\.walk/],
    ['a cost that is not an int', (p: any) => { p.walk.cost = '1.5'; }, /space\.paths\.walk\.cost/],
    ['a step that is not a list of cells', (p: any) => { p.walk.step = 'from'; }, /space\.paths\.walk\.step/],
    ['a passable that is not a bool', (p: any) => { p.walk.passable = '1'; }, /space\.paths\.walk\.passable/],
    ['state with no nextState', (p: any) => { delete p.alternating.nextState; }, /space\.paths\.alternating/],
    ['nextState with no state', (p: any) => { p.walk.nextState = '1'; }, /space\.paths\.walk/],
    ['route with no state', (p: any) => { p.walk.cost = 'route'; }, /space\.paths\.walk\.cost/],
    ['state of another type', (p: any) => { p.alternating.state = { type: 'bool', init: true }; }, /space\.paths\.alternating\.state\.type/],
    ['an init of the wrong type', (p: any) => { p.phased.state.init = 'both'; }, /space\.paths\.phased\.state\.init/],
    ['a least that is no whole number above 0', (p: any) => { p.walk.least = 0; }, /space\.paths\.walk\.least/],
    ['a param named to', (p: any) => { p.walk.params = { to: 'int' }; }, /space\.paths\.walk\.params\.to/],
  ])('refuses %s', (_name, change, message) => {
    expect(refused(change)).toMatch(message);
  });

  it.each([
    ['an unknown path', "pathCost('fly', a, a)"],
    ['a computed name', "pathCost(a.x == 0 ? 'walk' : 'walk', a, a)"],
    ['a missing param', "pathCost('clear', a, a)"],
    ['a param too many', "pathCost('walk', a, a, 1, 2)"],
    ['a param of another type', "pathCells('clear', a, a, 1)"],
  ])('refuses a call with %s', (_name, source) => {
    expect(() => compileExpression(flat, source, { vars: { a: 'cell' } })).toThrow(/refused/);
  });

  it.each(["pathCost('walk', actor.pos, actor.pos) == 0", "reachable('walk', actor.pos, 5).size() == 0", "pathCells('walk', actor.pos, actor.pos).size() == 0"])('refuses %s in evidence scope', (gate) => {
    expect(refusal(() => build(false, (d) => { d.intents.wait.gate = gate; }))).toMatch(/intents\.wait\.gate.*a path reads the whole state/);
  });

  it('leaves the three names free in evidence scope, as for a behavior set\'s helper', () => {
    const scope = flat.evidenceScope([{ name: 'reachable', params: [{ k: 'int' }], type: { k: 'int' }, call: ([n]) => n }]);
    const issues: any[] = [];
    scope('reachable(1)', new Map(), 'helper', issues);
    expect(issues).toEqual([]);
  });

  it('refuses a derived value that asks for a path where evidence reads it', () => {
    const change = (d: any) => {
      d.kinds.walker.derived = { far: { type: 'int', value: "pathCost('walk', self.pos, cell(0, 0))" } };
      d.intents.wait.gate = 'actor.far == 0';
    };
    expect(refusal(() => build(false, change))).toMatch(/walker\.far cannot be read/);
  });
});

describe('a target far from the start', () => {
  const least = (vertical: boolean) => build(vertical, (d) => { for (const path of ['walk', 'alternating']) d.space.paths[path].least = 5; });
  /** A map with walls and dear ground, large enough that the search all targets share stops short of most of it. */
  const wild = (seed: number, size: Omit<Field, 'cells'>): Field => {
    let state = seed;
    const draw = (n: number) => { state = (state * 48271) % 2147483647; return state % n; };
    const cells: Cells[] = [];
    for (let z = 0; z < (size.levels ?? 1); z++) for (let y = 0; y < size.height; y++) for (let x = 0; x < size.width; x++) {
      const at = size.levels ? [x, y, z] : [x, y];
      if (x + y + z > 3 && draw(4) === 0) cells.push({ at, solid: true });
      else if (draw(3) === 0) cells.push({ at, price: 5 + draw(12) });
    }
    return { ...size, cells };
  };

  it.each([
    ['flat', false, { width: 70, height: 60 }], ['vertical', true, { width: 18, height: 18, levels: 8 }],
  ] as const)('is headed for on a %s map, and answered as the search of all of it answers', (_name, vertical, size) => {
    const from: Point = vertical ? { x: 0, y: 0, z: 0 } : { x: 0, y: 0 };
    for (const registry of [vertical ? tall : flat, least(vertical)]) {
      for (const [seed, path] of [[1, 'walk'], [2, 'alternating'], [3, 'phased']] as const) {
        const field = wild(seed, size);
        const [aimed, whole] = [open(registry, field), open(registry, field)];
        // Asked for all it can reach, the shared search has every cell.
        const all: Point[] = ask(registry, whole, `reachable('${path}', a, 100000)`, { a: from });
        expect(all.length).toBeGreaterThan(1500);
        for (let i = 7; i < all.length; i += Math.floor(all.length / 5)) {
          const vars = { a: from, b: all[i] };
          expect(ask(registry, aimed, `pathCells('${path}', a, b)`, vars), `${path} ${i}`).toEqual(ask(registry, whole, `pathCells('${path}', a, b)`, vars));
          const cost = ask(registry, whole, `pathCost('${path}', a, b)`, vars);
          expect(ask(registry, aimed, `pathCost('${path}', a, b, n)`, { ...vars, n: cost })).toBe(cost);
          expect(ask(registry, open(registry, field), `pathCost('${path}', a, b, n)`, { ...vars, n: cost - 1 })).toBe(-1);
        }
      }
    }
  });

  it('is found by a flyer in the middle of a large map, 60 feet off, with far fewer steps priced than it can reach', () => {
    const counted = (rules: Registry): [number, number] => {
      let asked = 0;
      const on = open(rules, { width: 60, height: 60, levels: 30 }, (inner) => ({ ...inner, adjacent: (at) => { asked += 1; return inner.adjacent(at); } }));
      return [ask(rules, on, "pathCost('walk', a, b, 60)", { a: { x: 30, y: 30, z: 15 }, b: { x: 42, y: 33, z: 18 } }), asked];
    };
    const [cost, asked] = counted(least(true));
    expect(cost).toBe(60);
    expect(asked).toBeLessThan(3000);
    expect(counted(tall)[0]).toBe(60);
    // All that it can reach is more, and is answered too.
    const on = open(tall, { width: 60, height: 60, levels: 30 });
    expect(ask(tall, on, "reachable('walk', a, 60)", { a: { x: 30, y: 30, z: 15 } })).toHaveLength(25 ** 3);
  });
});

describe('the rules that stop a match', () => {
  const corner = { x: 0, y: 0 };
  const limit = (code: string) => expect.objectContaining({ code });
  const row = (width: number) => open(flat, { width, height: 1 });
  const to = (x: number) => ({ a: corner, b: { x, y: 0 } });

  it('refuses a cost of 0 or less', () => {
    for (const price of [0, -1]) {
      const on = open(flat, { width: 3, height: 1, cells: [{ at: [1, 0], price }] });
      expect(() => ask(flat, on, "pathCost('walk', a, b)", to(2))).toThrow(limit('invalid-value'));
      // Asked again, it is refused again, not answered from half a search.
      expect(() => ask(flat, on, "pathCost('walk', a, b)", to(2))).toThrow(limit('invalid-value'));
    }
  });

  it('holds 8 route values at one cell, and refuses a ninth', () => {
    // A step back onto the same cell counts up, so the one cell is reached with every value in turn.
    const counting = (values: number) => build(false, (d) => {
      d.space.paths.count = { step: '[from]', state: { type: 'int', init: 0 }, cost: '1', nextState: `min(route + 1, ${values - 1})` };
    });
    const run = (rules: Registry) => ask(rules, open(rules, { width: 1, height: 1 }), "reachable('count', a, 40)", { a: corner });
    expect(run(counting(8))).toEqual([corner]);
    expect(() => run(counting(9))).toThrow(limit('limit'));
  });

  it('expands MAX_PATH_NODES nodes and not one more', () => {
    // The last cell is reached, never expanded: a row of one cell more takes that many expansions.
    const [on, past] = [row(MAX_PATH_NODES + 1), row(MAX_PATH_NODES + 2)];
    expect(ask(flat, on, "pathCost('walk', a, b)", to(MAX_PATH_NODES))).toBe(MAX_PATH_NODES * 5);
    expect(() => ask(flat, past, "pathCost('walk', a, b)", to(MAX_PATH_NODES + 1))).toThrow(limit('limit'));
    expect(ask(flat, past, "reachable('walk', a, n)", { a: corner, n: MAX_PATH_NODES * 5 })).toHaveLength(MAX_PATH_NODES + 1);
    expect(() => ask(flat, past, "reachable('walk', a, n)", { a: corner, n: (MAX_PATH_NODES + 1) * 5 })).toThrow(limit('limit'));
    // A nearer cell of the same search still answers.
    expect(ask(flat, past, "pathCost('walk', a, b)", to(3))).toBe(15);
  });

  it('refuses a step that costs less than the path says a cell costs at least', () => {
    const rules = build(false, (d) => { d.space.paths.walk.least = 5; d.space.paths.slide.least = 1; });
    const on = open(rules, { width: 5, height: 1, cells: [{ at: [2, 0], price: 4 }] });
    expect(ask(rules, on, "pathCost('walk', a, b)", to(1))).toBe(5);
    expect(() => ask(rules, on, "pathCost('walk', a, b)", to(4))).toThrow(/space\.paths\.walk\.cost: a step costs at least 5 for each cell it covers, not 4, from 1,0 to 2,0/);
    // A step of `slide` covers two cells and costs 1.
    expect(() => ask(rules, on, "pathCost('slide', a, b)", to(4))).toThrow(limit('invalid-value'));
  });

  it('refuses a path that asks for itself', () => {
    const loop = build(false, (d) => { d.space.paths.walk.cost = "pathCost('walk', from, to)"; });
    expect(() => ask(loop, open(loop, { width: 2, height: 1 }), "pathCost('walk', a, b)", to(1))).toThrow(limit('cycle'));
  });
});

describe('a search', () => {
  const corner = { x: 0, y: 0 };
  const counting = (registry: Registry) => {
    const count = { expanded: 0 };
    const on = open(registry, { width: 6, height: 6, walkers: [[0, 0], [3, 3]] }, (host) => ({
      ...host, adjacent: (cell) => { count.expanded += 1; return host.adjacent(cell); },
    }));
    return { on, count };
  };

  it('runs once per state, rule, and arguments', () => {
    const { on, count } = counting(flat);
    const far = { a: corner, b: { x: 5, y: 5 } };
    const run = (source: string, vars: Record<string, unknown> = far) => {
      const before = count.expanded;
      ask(flat, on, source, vars);
      return count.expanded - before;
    };
    const first = run("pathCost('walk', a, b)");
    expect(first).toBeGreaterThan(0);
    expect(run("pathCost('walk', a, b)")).toBe(0);
    expect(run("pathCells('walk', a, b)")).toBe(0);
    expect(run("pathCost('walk', a, b)", { a: corner, b: { x: 2, y: 2 } })).toBe(0);
    // One more cell is left to expand than the search so far needed.
    expect(first + run("reachable('walk', a, 1000)", { a: corner })).toBe(36);
    // Another rule, another start, or another param is another search.
    expect(run("pathCost('alternating', a, b)")).toBeGreaterThan(0);
    expect(run("pathCost('walk', a, b)", { a: { x: 1, y: 0 }, b: far.b })).toBeGreaterThan(0);
    expect(run("pathCost('clear', a, b, w)", { ...far, w: 'w0' })).toBeGreaterThan(0);
    expect(run("pathCost('clear', a, b, w)", { ...far, w: 'w0' })).toBe(0);
    expect(run("pathCost('clear', a, b, w)", { ...far, w: 'w1' })).toBeGreaterThan(0);
  });

  it('runs again on a changed state, and derived values that read it follow', () => {
    const rules = build(false, (d) => {
      d.kinds.walker.derived = { far: { type: 'int', value: "pathCost('walk', self.pos, cell(2, 0))" } };
      d.globals.seen = { type: 'list<int>', default: [] };
      const note = { set: { 'game.seen': 'game.seen + [all.walker[0].far]' } };
      d.flow = [note, { set: { 'game.toll': '1' } }, note, { at: 'cell(1, 0)', set: { solid: 'true' } }, note];
    });
    const on = open(rules, { width: 3, height: 1, walkers: [[0, 0]] });
    const match = new Match(rules, on.scenario, 'seed');
    match.advance();
    expect(match.state.game.seen).toEqual([10, 12, -1]);
  });

});

describe('a farthest cost', () => {
  const corner = { x: 0, y: 0 };
  const code = (name: string) => expect.objectContaining({ code: name });

  /** A walk on a 9 by 9 map whose last cell is walled off, noting every cell the search expands. */
  const walled = () => {
    const expanded: Point[] = [];
    const on = open(flat, { width: 9, height: 9, cells: [{ at: [7, 8], solid: true }, { at: [7, 7], solid: true }, { at: [8, 7], solid: true }] }, (host) => ({
      ...host, adjacent: (cell) => { expanded.push({ ...cell }); return host.adjacent(cell); },
    }));
    return { on, expanded };
  };
  const unreachable = { a: corner, b: { x: 8, y: 8 } };
  // A step costs 5 in every direction, so a cell's cost is 5 times the larger of its offsets.
  const cost = (at: Point) => 5 * Math.max(at.x, at.y);

  it.each([0, 4, 5, 15, 17])('stops the search: nothing past %i is expanded', (farthest) => {
    const { on, expanded } = walled();
    expect(ask(flat, on, `pathCost('walk', a, b, ${farthest})`, unreachable)).toBe(-1);
    // Every cell cheaper than the farthest cost, once each: a cell at exactly that cost leads nowhere within it.
    const side = Math.ceil(farthest / 5);
    expect(expanded).toHaveLength(side * side);
    for (const at of expanded) expect(cost(at)).toBeLessThan(farthest);
  });

  it('leaves the rest of the map unexpanded for a target no route reaches', () => {
    const whole = walled();
    expect(ask(flat, whole.on, "pathCost('walk', a, b)", unreachable)).toBe(-1);
    const near = walled();
    expect(ask(flat, near.on, "pathCells('walk', a, b, 10)", unreachable)).toEqual([]);
    expect(whole.expanded).toHaveLength(77);
    expect(near.expanded).toHaveLength(4);
  });

  it('counts a route that costs exactly that much', () => {
    const on = open(flat, { width: 5, height: 1 });
    const vars = { a: corner, b: { x: 3, y: 0 } };
    expect(ask(flat, on, "pathCost('walk', a, b, 15)", vars)).toBe(15);
    expect(ask(flat, on, "pathCells('walk', a, b, 15)", vars)).toHaveLength(3);
    expect(ask(flat, on, "pathCost('walk', a, b, 14)", vars)).toBe(-1);
    expect(ask(flat, on, "pathCells('walk', a, b, 14)", vars)).toEqual([]);
    expect(ask(flat, on, "pathCost('walk', a, a, 0)", vars)).toBe(0);
    expect(ask(flat, on, "pathCells('walk', a, a, 0)", vars)).toEqual([]);
  });

  it('answers past the limit of a search, where a call without one is refused', () => {
    const on = open(flat, { width: MAX_PATH_NODES + 2, height: 1 });
    const vars = { a: corner, b: { x: MAX_PATH_NODES + 1, y: 0 } };
    expect(ask(flat, on, "pathCost('walk', a, b, 100)", vars)).toBe(-1);
    expect(() => ask(flat, on, "pathCost('walk', a, b)", vars)).toThrow(code('limit'));
    expect(ask(flat, on, "pathCost('walk', a, b, 100)", vars)).toBe(-1);
    // A farthest cost the limit cannot reach is refused too.
    expect(() => ask(flat, on, "pathCost('walk', a, b, 1000000)", vars)).toThrow(code('limit'));
  });

  it('follows the params of the path named, though another path takes an int there', () => {
    const rules = build(false, (d) => {
      d.space.paths.tax = { params: { rate: 'int' }, cost: 'rate' };
      d.space.paths.two = { params: { rate: 'int', more: 'int' }, cost: 'rate + more' };
    });
    const on = open(rules, { width: 4, height: 1 });
    const vars = { a: corner, b: { x: 3, y: 0 } };
    expect(ask(rules, on, "pathCost('walk', a, b, 7)", vars)).toBe(-1);
    expect(ask(rules, on, "pathCost('tax', a, b, 7)", vars)).toBe(21);
    expect(ask(rules, on, "pathCost('tax', a, b, 7, 20)", vars)).toBe(-1);
    expect(ask(rules, on, "pathCells('tax', a, b, 7, 21)", vars)).toHaveLength(3);
    expect(ask(rules, on, "pathCost('two', a, b, 3, 4)", vars)).toBe(21);
    expect(ask(rules, on, "pathCost('two', a, b, 3, 4, 14)", vars)).toBe(-1);
    expect(ask(rules, on, "reachable('tax', a, 14, 7)", { a: corner })).toHaveLength(3);
  });

  it('is refused below 0 when a match works it out', () => {
    const on = open(flat, { width: 3, height: 1 });
    for (const call of ["pathCost('walk', a, b, n)", "pathCells('walk', a, b, n)", "pathCost('walk', a, a, n)"]) {
      expect(() => ask(flat, on, call, { a: corner, b: { x: 2, y: 0 }, n: -1 })).toThrow(code('invalid-value'));
    }
  });

  it.each([
    ['below 0', "pathCost('walk', a, a, -1)"],
    ['below 0 in pathCells', "pathCells('walk', a, a, -5)"],
    ['a decimal', "pathCost('walk', a, a, 1.5)"],
    ['a string', "pathCost('walk', a, a, '5')"],
    ['a bool', "pathCells('walk', a, a, true)"],
    ['a second one', "pathCost('walk', a, a, 5, 5)"],
    ['one after reachable\'s budget', "reachable('walk', a, 5, 5)"],
  ])('refuses at compile time a farthest cost that is %s', (_name, source) => {
    expect(() => compileExpression(flat, source, { vars: { a: 'cell' } })).toThrow(/refused/);
  });
});

describe("a path's params", () => {
  const params = { a: 'int', b: 'int' };
  const swapped = { b: 'int', a: 'int' };
  const toll = { params, cost: 'a * 10 + b' };
  const extended = (open: string[], said: Record<string, unknown>): Registry => compile({
    kit: standardKit, base: doc(false, (d) => { d.open = open; d.space.paths.toll = toll; }),
    extensions: [{ format: 4, extension: { id: 'x', version: '1.0.0' }, extends: { id: 'routes', version: '1.0.0' }, space: { paths: { toll: said } } }],
  });
  const cost = (registry: Registry) => {
    const on = open(registry, { width: 3, height: 1 });
    return ask(registry, on, "pathCost('toll', a, b, 1, 2)", { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } });
  };

  it.each([['whole', ['space.paths.toll']], ['only the params', ['space.paths.toll.params']]])(
    'are replaced whole and in the order given where the base opens %s', (_name, opened) => {
      expect(Number(cost(extended(opened, { params: swapped })))).toBe(21);
    });

  it.each([['closed', []], ['open only in its cost', ['space.paths.toll.cost']]])(
    'are refused where they differ in order and the path is %s (INV-2)', (_name, opened) => {
      expect(refusal(() => extended(opened, { params: swapped }))).toMatch(/does not mark "space\.paths\.toll\.params" open/);
      expect(refusal(() => extended(opened, { params }))).toBe('');
    });
});

describe('params that a pattern also gives', () => {
  const kit = { format: 4, kit: { id: 'k', version: '1.0.0' }, patterns: { p: { params: {}, emits: {
    functions: { f: { params: { a: 'int', b: 'int' }, type: 'int', value: 'a - b' } },
    space: { paths: { toll: { params: { a: 'int', b: 'int' }, cost: 'a * 10 + b' } } },
  } } } };
  const using = (change: (d: any) => void) => () => compile({ kit, base: doc(false, (d) => { d.uses = [{ pattern: 'p' }]; change(d); }) });

  it.each([
    ['functions.f.params', (d: any, params: unknown) => { d.functions = { f: { params, type: 'int', value: 'a - b' } }; }],
    ['space.paths.toll.params', (d: any, params: unknown) => { d.space.paths.toll = { params, cost: 'a * 10 + b' }; }],
  ])('conflict in %s unless the same, in order too (INV-2)', (at, say) => {
    expect(refusal(using((d) => say(d, { b: 'int', a: 'int' })))).toContain(`${at}: declared twice with different values`);
    expect(refusal(using((d) => say(d, { a: 'int', b: 'int' })))).toBe('');
  });
});
