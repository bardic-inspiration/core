// Battleship tells the shooter the result of a shot, and which ship went down when one does, and nothing else
// (docs/format.md "The rulesets"). Each test plays a
// pair of matches that differ in one secret, the other fleet's placement, with the same shots, and compares everything
// the shooter is given (docs/testing.md "Paired runs"): the request with its ordered targets, the scores of the
// bundled behavior, and what a bad submission is told.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { bindSeats, compile, compileBehaviors, loadMap, loadScenario, Match, RuleError, type GameEvent } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { loadProject, readProject } from '../src/node.ts';
import { RULESETS_DIR } from '../scripts/measure.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';
import { refusal } from './helpers.ts';

const DIR = join(RULESETS_DIR, 'battleship');
type Square = [number, number];

// ---- Playing chosen shots -------------------------------------------------------------------------------------

interface Sea {
  registry: ReturnType<typeof compile>;
  behaviors: ReturnType<typeof compileBehaviors>;
  doc: any;
  /** The harbor scenario, with blue's ships placed as given (a ship's name, then its squares). */
  scenario: (blue?: Record<string, Square[]>) => ReturnType<typeof loadScenario>;
}

/** The ruleset, optionally with its text changed, and the harbor scenario. */
function sea(change?: (text: string) => string): Sea {
  const docs = readProject(DIR);
  let text = readFileSync(join(DIR, 'ruleset.yaml'), 'utf8');
  if (change) {
    const changed = change(text);
    expect(changed).not.toBe(text);
    text = changed;
  }
  const registry = compile({ kit: standardKit, base: parse(text), extensions: [] });
  const behaviors = compileBehaviors(registry, [docs.behaviors.default as never]);
  const maps = { [loadMap(registry, docs.maps.board).id!]: docs.maps.board };
  const doc = docs.scenarios.harbor;
  return {
    registry, behaviors, doc,
    scenario: (blue = {}) => {
      const edit = structuredClone(doc) as any;
      for (const entity of edit.entities) if (entity.id in blue) entity.fields.cells = blue[entity.id];
      return loadScenario(registry, edit, { maps });
    },
  };
}

// Blue's fleet, as the harbor scenario places it: a cruiser of three squares and two patrol boats of two.
const HARBOR = {
  'blue-cruiser': [[5, 1], [5, 2], [5, 3]], 'blue-patrol-a': [[2, 2], [3, 2]], 'blue-patrol-b': [[0, 4], [0, 5]],
} as Record<string, Square[]>;
/** The same fleet with the patrol boat moved off (2, 2): a shot there misses. */
const EMPTY = { ...HARBOR, 'blue-patrol-a': [[3, 0], [4, 0]] } as Record<string, Square[]>;
/** The same fleet with the cruiser over (2, 2): a shot there strikes a different ship, and sinks neither. */
const CRUISER = { 'blue-cruiser': [[2, 2], [2, 3], [2, 4]], 'blue-patrol-a': [[5, 1], [5, 2]], 'blue-patrol-b': [[0, 4], [0, 5]] } as Record<string, Square[]>;

/** Who shoots where. Red's squares are shot in empty water of every placement above except where a test says. */
type Script = [seat: string, square: Square][];
const SHOTS: Script = [
  ['red', [2, 2]], ['blue', [5, 5]], ['red', [0, 0]], ['blue', [4, 5]], ['red', [1, 0]], ['blue', [3, 5]], ['red', [2, 0]], ['blue', [2, 5]],
];

interface Played {
  match: Match;
  /** Every decision's data as its driver was given it, with the scores of the behavior its seat plays. */
  seen: CapturedDecision[];
  seats: string[];
  /** What each bad submission was told, which reaches the player as the request does. */
  refused: string[][];
}

/** The index of the option that shoots at `square`. */
const shoot = (options: readonly { params: Record<string, unknown> }[], [x, y]: Square): number =>
  options.findIndex((option) => JSON.stringify(option.params.square) === JSON.stringify({ x, y }));

function play(s: Sea, match: Match, script: Script): Played {
  const played: Played = { match, seen: [], seats: [], refused: [] };
  for (const [seat, square] of script) {
    const decision = match.advance();
    if (!decision || decision.seat !== seat) throw new Error(`expected ${seat} to shoot, but the decision is ${decision?.seat}'s`);
    const named = s.doc.seats[seat].behavior;
    played.seen.push(captureDecision(match, named ? s.behaviors.byName.get(named) : undefined));
    played.seats.push(seat);
    const messages: string[] = [];
    for (const index of [decision.options.length, -1, 999]) {
      try { match.submit(index); messages.push('accepted'); } catch (error) { messages.push((error as Error).message); }
    }
    played.refused.push(messages);
    expect(match.advance()).toBe(decision);
    const index = shoot(decision.options, square);
    if (index < 0) throw new Error(`${seat} cannot shoot at ${square}`);
    match.submit(index);
  }
  // Let the last shot run to the next decision, so that what it told is in the log.
  match.advance();
  return played;
}

const start = (s: Sea, blue: Record<string, Square[]>): Match => new Match(s.registry, s.scenario(blue), 1);
const pair = (s: Sea, left: Record<string, Square[]>, right: Record<string, Square[]>, script: Script = SHOTS) =>
  [play(s, start(s, left), script), play(s, start(s, right), script)] as const;

/** The seat's decisions only. */
const of = (played: Played, seat: string): CapturedDecision[] => played.seen.filter((_, at) => played.seats[at] === seat);
/** The ships of blue's fleet a log says were struck, by name, in order. */
const struck = (log: GameEvent[]): string[] =>
  log.filter((entry): entry is Extract<GameEvent, { t: 'set' }> => entry.t === 'set' && entry.field === 'hits' && entry.id.startsWith('blue-')).map((entry) => entry.id);
const reports = (decision: CapturedDecision) => decision.request.reports as Record<string, { key: string; fields: Record<string, unknown> }[]>;

// ---- What the shooter is given --------------------------------------------------------------------------------

describe('what an engine\'s view of a seat shows', () => {
  it('has the seat\'s own ships and none of the other fleet, by view and by agentView', () => {
    const { registry, scenario } = sea();
    const match = new Match(registry, scenario(), 1);
    match.advance();
    for (const view of [match.view('red'), match.agentView('p-red')]) {
      const owners = Object.values(view.entities).filter((entity) => entity.kind === 'ship').map((entity) => entity.fields.owner);
      expect(owners.length).toBeGreaterThan(0);
      expect(new Set(owners)).toEqual(new Set(['red']));
    }
  });
});

describe('INV-6: a shot at a square that holds a ship, and one that holds none', () => {
  const s = sea();
  const [hit, miss] = pair(s, HARBOR, EMPTY);

  it('gives the shooter the same request, scores and refusals before the shot, with the same targets in the same order', () => {
    // The secrets do differ, and the first shot is a hit in one and a miss in the other.
    expect(struck(hit.match.log)).toEqual(['blue-patrol-a']);
    expect(struck(miss.match.log)).toEqual([]);
    const first = hit.seen[0];
    expect(first.scores).toHaveLength(36);
    // The shooter's first offer is the board, row by row, and has nothing to say about a ship.
    const squares = (first.request.options as { params: { square: unknown } }[]).map((option) => option.params.square);
    expect(squares).toEqual(Array.from({ length: 36 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6) })));
    expect(firstDifference([hit.seen[0], hit.seen[1]], [miss.seen[0], miss.seen[1]])).toBeNull();
    expect(hit.refused.slice(0, 2)).toEqual(miss.refused.slice(0, 2));
    expect(Object.keys(first.request).sort()).toEqual(['actor', 'entities', 'game', 'map', 'options', 'recall', 'reports']);
    expect(first.request.game).toEqual({});
    expect(JSON.stringify(first.request)).not.toMatch(/ship|hits/);
  });

  it('tells the shooter the result the ruleset declares at the shot, and nothing else', () => {
    // After the shot and one reply the next request has the same offer, and differs by exactly the one report.
    const [seenHit, seenMiss] = [of(hit, 'red')[1], of(miss, 'red')[1]];
    expect(reports(seenHit).shot).toEqual([{ key: '2,2', fields: { at: { x: 2, y: 2 }, hit: true } }]);
    expect(reports(seenMiss).shot).toEqual([{ key: '2,2', fields: { at: { x: 2, y: 2 }, hit: false } }]);
    expect(seenHit.request.options).toEqual(seenMiss.request.options);
    expect(shoot(seenHit.request.options as never, [2, 2])).toBe(-1);
    const told = structuredClone(seenMiss);
    reports(told).shot[0].fields.hit = true;
    expect(firstDifference([{ request: told.request }], [{ request: seenHit.request }])).toBeNull();
    // The scores are the bundled behavior's reading of that report: it prefers the squares beside a hit.
    const next = (seenHit.request.options as { params: { square: { x: number; y: number } } }[]).map((option) => option.params.square);
    const beside = next.flatMap(({ x, y }, at) => (Math.abs(x - 2) + Math.abs(y - 2) === 1 ? [at] : []));
    expect(beside).toHaveLength(4);
    const changed = seenHit.scores!.flatMap((score, at) => (score !== seenMiss.scores![at] ? [at] : []));
    expect(changed).toEqual(beside);
    // What a bad submission is told names the index and nothing else, hit or miss.
    expect(hit.refused).toEqual(miss.refused);
  });

  it('stays the same through every later decision, when what the shots find is the same', () => {
    // The squares red shoots after the first are empty in both placements, so the reports differ only at (2, 2). The
    // reports are listed in key order, not in the order they were told.
    const tell = (played: Played): CapturedDecision[] => of(played, 'red').map((decision) => {
      const copy = structuredClone(decision);
      for (const report of reports(copy).shot) if (report.key === '2,2') report.fields.hit = true;
      return { ...copy, scores: undefined };
    });
    expect(of(hit, 'red').map((decision) => reports(decision).shot.map((report) => report.fields.hit))).toEqual([[], [true], [false, true], [false, false, true]]);
    expect(of(miss, 'red').map((decision) => reports(decision).shot.map((report) => report.fields.hit))).toEqual([[], [false], [false, false], [false, false, false]]);
    expect(firstDifference(tell(hit).slice(1), tell(miss).slice(1))).toBeNull();
    // Blue is told nothing about red's shots and has the same requests.
    expect(firstDifference(of(hit, 'blue'), of(miss, 'blue'))).toBeNull();
    expect(hit.match.experience('p-blue')).toEqual(miss.match.experience('p-blue'));
  });
});

describe('a shot that strikes a different ship', () => {
  const s = sea();
  const [cruiser, patrol] = pair(s, CRUISER, HARBOR);

  it('tells the full logs apart and the shooter nothing, through every request after the same play', () => {
    expect(struck(cruiser.match.log)).toEqual(['blue-cruiser']);
    expect(struck(patrol.match.log)).toEqual(['blue-patrol-a']);
    // Neither ship is sunk, so no report says more than "hit".
    for (const match of [cruiser.match, patrol.match]) expect(match.state.entities['blue-cruiser'].fields.hits).not.toEqual(match.state.entities['blue-cruiser'].fields.cells);
    // Equal through the next prompt and every one after: requests, scores and refusals, for both seats.
    expect(cruiser.seen).toHaveLength(8);
    expect(firstDifference(cruiser.seen, patrol.seen)).toBeNull();
    expect(cruiser.refused).toEqual(patrol.refused);
    expect(reports(of(cruiser, 'red')[1]).shot).toEqual([{ key: '2,2', fields: { at: { x: 2, y: 2 }, hit: true } }]);
    for (const id of ['p-red', 'p-blue']) expect(cruiser.match.experience(id)).toEqual(patrol.match.experience(id));
  });

  it('gives the shooter the same number of reports, and the same ones, however the ships lie', () => {
    const told = (played: Played) => played.match.log.filter((entry) => entry.t === 'observe' || entry.t === 'withdraw' || entry.t === 'memory');
    expect(told(cruiser)).toHaveLength(8);
    expect(told(cruiser)).toEqual(told(patrol));
  });
});

describe('a shot that sinks a ship', () => {
  const s = sea();
  // Red shoots (2, 2) and then (3, 2), and strikes a ship each time. In one placement they are the two squares of a
  // patrol boat; in the other they are on different boats, and nothing is sunk.
  const script: Script = [['red', [2, 2]], ['blue', [5, 5]], ['red', [3, 2]], ['blue', [4, 5]], ['red', [0, 0]]];
  const apart = { ...HARBOR, 'blue-patrol-a': [[2, 2], [2, 3]], 'blue-patrol-b': [[3, 2], [3, 3]] } as Record<string, Square[]>;
  const [sinks, spared] = pair(s, HARBOR, apart, script);

  it('tells the shooter the ship\'s squares at that shot, and tells the two placements apart nowhere before it', () => {
    const found = firstDifference(sinks.seen, spared.seen);
    expect(found?.index).toBe(4);
    expect(found?.path.slice(0, 3)).toEqual(['request', 'reports', 'sunk']);
    expect(reports(sinks.seen[4]).sunk).toEqual([{ key: '3,2', fields: { cells: [{ x: 2, y: 2 }, { x: 3, y: 2 }] } }]);
    expect(reports(spared.seen[4]).sunk).toEqual([]);
    // The shots themselves are reported alike, and no ship is named.
    expect(reports(sinks.seen[4]).shot).toEqual(reports(spared.seen[4]).shot);
    expect(JSON.stringify(sinks.seen)).not.toMatch(/patrol|cruiser/);
  });

  it('tells the defender nothing', () => {
    expect(firstDifference(of(sinks, 'blue'), of(spared, 'blue'))).toBeNull();
    expect(sinks.match.experience('p-blue')).toEqual(spared.match.experience('p-blue'));
  });

  it('has the bundled behavior leave the squares beside it alone, and go on with a ship still afloat', () => {
    const beside = (played: Played): number[] => {
      const decision = played.seen[4];
      return (decision.request.options as { params: { square: { x: number; y: number } } }[])
        .flatMap(({ params: { square: { x, y } } }, at) => (Math.min(Math.abs(x - 2), Math.abs(x - 3)) + Math.abs(y - 2) === 1 ? [decision.scores![at]] : []));
    };
    expect(beside(sinks)).toHaveLength(6);
    expect(Math.max(...beside(sinks))).toBeLessThan(10);
    // The two in line with the hits come first.
    expect(beside(spared)).toEqual([10, 10, 20, 20, 10, 10]);
  });
});

describe('a shot that cannot be taken', () => {
  const s = sea();

  it('makes no attempt and spends nothing, whatever the reason it is refused', () => {
    const match = start(s, HARBOR);
    const decision = match.advance()!;
    const before = JSON.stringify({ log: match.log, state: match.state });
    for (const index of [decision.options.length, -1, 1e9]) {
      expect(() => match.submit(index)).toThrow(RuleError);
      try { match.submit(index); } catch (error) { expect((error as RuleError).code).toBe('no-option'); }
    }
    // Nothing was written, no shot counted, and the same decision is still waiting.
    expect(JSON.stringify({ log: match.log, state: match.state })).toBe(before);
    expect(match.state.entities['p-red'].fields.shots).toBe(0);
    expect(match.advance()).toBe(decision);
  });

  it('offers no square already tried and none off the board', () => {
    const match = start(s, HARBOR);
    play(s, match, SHOTS.slice(0, 4));
    // Red has shot (2, 2) and (0, 0), so neither is offered, and the options are the other squares of the board.
    const squares = match.advance()!.options.map((option) => option.params.square as { x: number; y: number });
    expect(squares).toHaveLength(34);
    for (const tried of [[2, 2], [0, 0]]) expect(squares).not.toContainEqual({ x: tried[0], y: tried[1] });
    for (const { x, y } of squares) expect([x, y].every((n) => Number.isInteger(n) && n >= 0 && n < 6)).toBe(true);
    // Choosing one of them by its index is an attempt of its own; an index past the end is not.
    const sent = match.log.length;
    expect(() => match.submit(squares.length)).toThrow(/no option 34/);
    expect(match.log.length).toBe(sent);
  });
});

// ---- The end -------------------------------------------------------------------------------------------------

describe('the end of the match', () => {
  const s = sea();

  it('arrives with the shot that strikes the last square of the fleet, and never earlier', () => {
    // Red shoots every square of the board in order; blue shoots red's fleet away from where it lies.
    const all: Square[] = Array.from({ length: 36 }, (_, i) => [i % 6, Math.floor(i / 6)]);
    for (const blue of [HARBOR, EMPTY, CRUISER]) {
      const match = start(s, blue);
      const hits: boolean[] = [];
      const redShots = all.slice();
      const blueShots = all.slice().reverse();
      for (let at = 0; ; at++) {
        const decision = match.advance();
        if (!decision) break;
        const mine = decision.seat === 'red';
        const square = (mine ? redShots : blueShots).shift()!;
        // A square red has not shot at is offered until the end; the match does not end before the seventh hit.
        if (mine) hits.push(blueCells(blue).some(([x, y]) => x === square[0] && y === square[1]));
        match.submit(shoot(decision.options, square));
        if (mine && hits.filter(Boolean).length < 7) expect(match.state.ended).toBeFalsy();
        else if (mine) break;
      }
      expect(match.advance()).toBeNull();
      expect(match.state.ended).toMatchObject({ result: 'win', winner: 'red' });
      // The last report the shooter was told is the seventh hit, and nothing followed it.
      expect(hits.filter(Boolean)).toHaveLength(7);
      expect(hits.at(-1)).toBe(true);
      expect(match.log.at(-1)).toMatchObject({ t: 'end' });
    }
  });

  it('arrives when a fleet is struck in all its squares, whichever ship the last hit was on', () => {
    for (const blue of [HARBOR, CRUISER]) {
      const match = start(s, blue);
      const cells = blueCells(blue);
      const away: Square[] = [[5, 5], [4, 5], [3, 5], [2, 5], [1, 4], [1, 3], [1, 2], [1, 1], [1, 0], [0, 0]];
      play(s, match, cells.flatMap((square, at): Script => [['red', square], ...(at < cells.length - 1 ? [['blue', away[at]] as Script[number]] : [])]));
      expect(match.advance()).toBeNull();
      expect(match.state.ended).toMatchObject({ result: 'win', winner: 'red', shots: 13 });
    }
  });
});

const blueCells = (blue: Record<string, Square[]>): Square[] => Object.values(blue).flat();

// ---- Controls: rules that do reveal --------------------------------------------------------------------------

describe('INV-6: a report that does reveal the ship (the controls)', () => {
  it('is caught as a difference at the reveal and not before', () => {
    // The shot report names the ship it struck. It is the only change to the rules.
    const leaky = sea((text) => text
      .replace('fields: { at: cell, hit: bool }', 'fields: { at: cell, hit: bool, ship: string }')
      .replace('with: { at: square, hit: "struck.size() > 0" }', 'with: { at: square, hit: "struck.size() > 0", ship: "struck.size() > 0 ? struck[0].id : \'\'" }'));
    const [cruiser, patrol] = pair(leaky, CRUISER, HARBOR);
    const found = firstDifference(cruiser.seen, patrol.seen);
    // Red's first decision, blue's reply, and red's second decision: the first two are equal and the third is not.
    expect(found?.index).toBe(2);
    expect(found?.path).toEqual(['request', 'reports', 'shot', 0, 'fields', 'ship']);
    expect([found?.left, found?.right]).toEqual(['blue-cruiser', 'blue-patrol-a']);
    expect(firstDifference(cruiser.seen.slice(0, 2), patrol.seen.slice(0, 2))).toBeNull();
  });

  it('is caught when a count moves only with a hit, at the first shot that finds one', () => {
    // The public shot count of the shooter goes up on a hit alone, so every player can see it.
    const leaky = sea((text) => text.replace('set: { actor.shots: actor.shots + 1 }', 'set: { actor.shots: "actor.shots + (all.ship.exists(s, s.owner != actor.seat && s.cells.exists(c, c == square)) ? 1 : 0)" }'));
    const [hit, miss] = pair(leaky, HARBOR, EMPTY);
    const found = firstDifference(hit.seen, miss.seen);
    expect(found?.index).toBe(1);
    // Blue sees it too, in the public entities, in the very request that follows the shot.
    expect(found?.path.slice(0, 4)).toEqual(['request', 'entities', 'player', 0]);
    expect([found?.left, found?.right]).toEqual([1, 0]);
  });
});

describe('what an offer or a score may read', () => {
  it('refuses a ruleset whose offer reads a ship', () => {
    const refused = (change: (text: string) => string): string => refusal(() => sea(change));
    expect(refused((text) => text.replace('.filter(c, !reports.shot.exists(r, r.fields.at == c))', '.filter(c, !all.ship.exists(s, s.cells.exists(d, d == c)))'))).toMatch(/ship/);
    const docs = readProject(DIR);
    const registry = compile({ kit: standardKit, base: parse(readFileSync(join(DIR, 'ruleset.yaml'), 'utf8')), extensions: [] });
    const greedy = structuredClone(docs.behaviors.default) as any;
    greedy.behaviors.hunter.intents.fire = 'all.ship.exists(s, s.cells.exists(c, c == square)) ? 10 : 1';
    expect(refusal(() => compileBehaviors(registry, [greedy]))).toMatch(/ship/);
  });
});

// ---- Whole matches -------------------------------------------------------------------------------------------

describe('the shipped scenarios', () => {
  it('play to a win from every seed with the bundled behavior, and tell the loser nothing of the winner\'s ships', () => {
    const { registry, behaviors, scenarios } = loadProject(DIR, { behaviorSets: ['default'] });
    for (const [name, scenario] of Object.entries(scenarios)) {
      for (const seed of [1, 2, 3]) {
        const match = new Match(registry, scenario, seed);
        match.run(bindSeats(scenario, behaviors));
        expect(match.state.ended, `${name} ${seed}`).toMatchObject({ result: 'win' });
        const all = match.log.filter((entry) => entry.t === 'observe') as (GameEvent & { agent: string; report: string; key: string })[];
        // A ship is told of once, when it is sunk.
        const down = Object.values(match.state.entities).filter((entity) => entity.kind === 'ship' && (entity.fields.hits as unknown[]).length === (entity.fields.cells as unknown[]).length);
        expect(all.filter((entry) => entry.report === 'sunk')).toHaveLength(down.length);
        // Every shot was told to its shooter alone: one report each, and the player's own.
        const told = all.filter((entry) => entry.report === 'shot');
        const shots = match.log.filter((entry) => entry.t === 'intent').length;
        expect(told).toHaveLength(shots);
        for (const player of ['p-red', 'p-blue']) {
          const keys = told.filter((entry) => entry.agent === player).map((entry) => entry.key);
          expect(new Set(keys).size).toBe(keys.length);
        }
        expect(match.violations()).toEqual([]);
      }
    }
  });
});

describe('placing a fleet', () => {
  const placed = (cells: Square[]) => refusal(() => sea().scenario({ 'blue-patrol-a': cells }));

  it('refuses a ship that is bent, in two pieces or folded on itself', () => {
    for (const cells of [[[0, 0], [5, 5]], [[2, 2], [3, 3]], [[2, 2], [4, 2]], [[2, 2], [3, 2], [3, 3]], [[2, 2], [2, 2]]] as Square[][]) {
      expect(placed(cells), JSON.stringify(cells)).toContain('a ship is straight and in one piece');
    }
  });

  it('takes a straight one, whatever order its squares are given in', () => {
    expect(() => sea().scenario({ 'blue-patrol-a': [[3, 3], [1, 3], [2, 3]] })).not.toThrow();
  });
});

it('the hunter shoots in line with two hits in a row while an end is open', () => {
  const s = sea();
  const scenario = s.scenario();
  let lined = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const match = new Match(s.registry, scenario, seed);
    const seats = bindSeats(scenario, s.behaviors);
    for (let decision = match.advance(); decision; decision = match.advance()) {
      const request = match.request() as any;
      const same = (a: any, b: any) => a.x === b.x && a.y === b.y;
      const hits = request.reports.shot.filter((r: any) => r.fields.hit).map((r: any) => r.fields.at)
        .filter((c: any) => !request.reports.sunk.some((r: any) => r.fields.cells.some((d: any) => same(c, d))));
      const ends = decision.options.map((o) => o.params.square as any).filter((q) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .some(([x, y]) => [1, 2].every((n) => hits.some((c: any) => same(c, { x: q.x + n * x, y: q.y + n * y })))));
      const choice = seats[decision.seat].choose(request) as number;
      if (ends.length > 0) {
        lined++;
        expect(ends).toContainEqual(decision.options[choice].params.square);
      }
      match.submit(choice);
    }
  }
  expect(lined).toBeGreaterThan(0);
});
