// SPIKE: plays each format 4 document, checks it against an independent
// answer, and measures what its reports cost.
//   node --experimental-strip-types spike/measure.ts checkers chess longest tactical:<per side>:<variant> slice:<scenario>:<seed>
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { bindSeats, compile, compileBehaviors, fold, loadScenario, Match, replay, UtilitySeat, type Registry } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { evidence, lower, lowerExpression, toFormat4Log } from './lower.ts';

const doc = (name: string) => parse(readFileSync(new URL(`./${name}.yaml`, import.meta.url), 'utf8'));
const build = (d: any): Registry => compile({ kit: standardKit, base: lower(d) });
const scenarioOf = (d: any, rest: any) => ({ format: 3, scenario: { id: 's' }, ruleset: { id: d.ruleset.id, version: d.ruleset.version }, ...rest });
/** A small seeded generator: the spike's own choices, apart from core's. */
const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const bytes = (log: readonly unknown[]) => log.reduce<number>((n, e) => n + JSON.stringify(e).length + 1, 0);
const assert = (ok: unknown, what: string) => { if (!ok) throw new Error(what); };
const at = (c: any) => `${c.x},${c.y}`;
/** The same evidence, reported three cheaper ways. Bytes per decision, whole log. */
const cheaper = (log: any[], decisions: number) => {
  // Withdrawing a whole report type is one entry.
  const whole = log.filter((e, i) => !(e.t === 'withdraw' && log[i - 1]?.t === 'withdraw' && log[i - 1].agent === e.agent && log[i - 1].report === e.report));
  // Nothing is delivered, or withdrawn, when the observer already has exactly that.
  const held = new Map<string, string>(); const changed: any[] = [];
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    if (e.t !== 'observe' && e.t !== 'withdraw') { changed.push(e); continue; }
    const id = `${e.agent}|${e.report}|${e.key}`;
    if (e.t === 'observe') { const v = JSON.stringify(e.fields); if (held.get(id) !== v) { held.set(id, v); changed.push(e); } continue; }
    let again = false;
    for (let j = i + 1; j < log.length && (log[j].t === 'observe' || log[j].t === 'withdraw'); j++) if (`${log[j].agent}|${log[j].report}|${log[j].key}` === id) { again = log[j].t === 'observe'; break; }
    if (!again) { held.delete(id); changed.push(e); }
  }
  const per = (l: any[]) => ({ entries: +(l.length / decisions).toFixed(1), bytes: Math.round(bytes(l) / decisions) });
  return { withdrawWhole: per(whole), onlyChanges: per(changed) };
};
const row = (label: string, match: Match, decisions: number, ms: number) => {
  const log = toFormat4Log(match.log);
  const count = (t: string, r?: string) => log.filter((e) => e.t === t && (!r || e.report === r)).length;
  const reports = [...new Set(log.filter((e) => e.t === 'observe').map((e) => e.report))];
  const most = Object.values(evidence(log)).reduce((a, b) => (b.recallBytes > a.recallBytes ? b : a));
  console.log(JSON.stringify({
    label, decisions, entries: log.length, kB: +(bytes(log) / 1000).toFixed(1), perDecision: { entries: +(log.length / decisions).toFixed(1), bytes: Math.round(bytes(log) / decisions) },
    observe: Object.fromEntries(reports.map((r) => [r, count('observe', r)])), withdraw: count('withdraw'),
    evidenceKB: +(bytes(log.filter((e) => e.t === 'observe' || e.t === 'withdraw')) / 1000).toFixed(1), mostHeld: most, ...cheaper(log, decisions), msPerDecision: +(ms / decisions).toFixed(1),
  }));
};
const sound = (registry: Registry, scenario: any, match: Match) => {
  assert(JSON.stringify(fold(match.log)) === JSON.stringify(match.state), 'fold');
  assert(replay(registry, scenario, match.log).log.length === match.log.length, 'replay');
};

const checkers = () => {
  const d = doc('checkers');
  const now = loadRuleset('checkers');
  const table = loadScenarioFile(now, 'checkers', 'standard');
  const registry = build(d);
  for (let seed = 1; seed <= 4; seed++) {
    const scenario = loadScenario(registry, scenarioOf(d, { seats: { red: {}, black: {} }, entities: table.doc.entities, end: table.doc.end }));
    const pick = random(seed);
    const [old, next] = [new Match(now, table, seed), new Match(registry, scenario, seed)];
    let decisions = 0; let ms = 0;
    for (;;) {
      const a = old.advance();
      const t = performance.now(); const b = next.advance(); ms += performance.now() - t;
      assert(!a === !b, `one game ended first at ${decisions}`);
      if (!a || !b) break;
      const moves = (list: readonly any[]) => list.map((o) => `${o.params.piece}>${at(o.params.to)}`);
      const [m, n] = [moves(a.options), moves(b.options)];
      assert(a.seat === b.seat && [...m].sort().join() === [...n].sort().join(), `different moves at ${decisions}: ${m} | ${n}`);
      const move = m[Math.floor(pick() * m.length)];
      old.submit(m.indexOf(move)); next.submit(n.indexOf(move));
      decisions += 1;
    }
    sound(registry, scenario, next);
    console.log(JSON.stringify({ label: `format 3, seed ${seed}`, decisions, entries: old.log.length, kB: +(bytes(old.log) / 1000).toFixed(1) }));
    row(`format 4, seed ${seed}`, next, decisions, ms);
  }
};

// An independent move generator: makes each move on a copy and looks.
type Man = { id: string; owner: string; type: string; x: number; y: number };
const rays: Record<string, number[][]> = { rook: [[1, 0], [-1, 0], [0, 1], [0, -1]], bishop: [[1, 1], [-1, 1], [1, -1], [-1, -1]] };
rays.queen = rays.king = [...rays.rook, ...rays.bishop];
rays.knight = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const on = (x: number, y: number) => x >= 0 && y >= 0 && x < 8 && y < 8;
const targetsOf = (men: Man[], m: Man, attacks: boolean): [number, number][] => {
  const who = (x: number, y: number) => men.find((q) => q.x === x && q.y === y);
  const out: [number, number][] = [];
  if (m.type === 'pawn') {
    const f = m.owner === 'white' ? 1 : -1;
    for (const dx of [-1, 1]) if (on(m.x + dx, m.y + f) && (attacks || (who(m.x + dx, m.y + f)?.owner ?? m.owner) !== m.owner)) out.push([m.x + dx, m.y + f]);
    if (!attacks && on(m.x, m.y + f) && !who(m.x, m.y + f)) {
      out.push([m.x, m.y + f]);
      if (m.y === (f === 1 ? 1 : 6) && !who(m.x, m.y + 2 * f)) out.push([m.x, m.y + 2 * f]);
    }
    return out;
  }
  for (const [dx, dy] of rays[m.type]) {
    for (let k = 1; k < (m.type === 'king' || m.type === 'knight' ? 2 : 8); k++) {
      const [x, y] = [m.x + dx * k, m.y + dy * k];
      if (!on(x, y)) break;
      const hit = who(x, y);
      if (!hit || attacks || hit.owner !== m.owner) out.push([x, y]);
      if (hit) break;
    }
  }
  return out;
};
const legal = (men: Man[], seat: string) => men.filter((m) => m.owner === seat).flatMap((m) => targetsOf(men, m, false).filter(([x, y]) => {
  const after = men.filter((q) => !(q.x === x && q.y === y)).map((q) => (q.id === m.id ? { ...q, x, y } : q));
  const king = after.find((q) => q.type === 'king' && q.owner === seat)!;
  return !after.some((e) => e.owner !== seat && targetsOf(after, e, true).some(([a, b]) => a === king.x && b === king.y));
}).map(([x, y]) => `${m.id}>${x},${y}`));

const chess = () => {
  const d = doc('chess');
  const registry = build(d);
  const back = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
  const start: Man[] = back.flatMap((type, x) => [
    { id: `w${x}`, owner: 'white', type, x, y: 0 }, { id: `wp${x}`, owner: 'white', type: 'pawn', x, y: 1 },
    { id: `b${x}`, owner: 'black', type, x, y: 7 }, { id: `bp${x}`, owner: 'black', type: 'pawn', x, y: 6 }]);
  const scenarioFor = (men: Man[]) => loadScenario(registry, scenarioOf(d, {
    seats: { white: {}, black: {} }, entities: men.map(({ id, owner, type, x, y }) => ({ id, kind: 'piece', fields: { owner, type, pos: [x, y] } })),
    end: [{ when: "game.result != ''", outcome: { result: 'game.result' } }],
  }));
  const place = (text: string): Man[] => text.split(' ').map((s, i) => ({ id: `m${i}`, owner: s[0] === 'w' ? 'white' : 'black', type: ({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' } as any)[s[1]], x: 'abcdefgh'.indexOf(s[2]), y: Number(s[3]) - 1 }));
  const run = (label: string, men: Man[], seed: number, plies: number) => {
    const scenario = scenarioFor(men);
    const match = new Match(registry, scenario, seed);
    const pick = random(seed);
    let decisions = 0; let ms = 0; let checked = 0; let cut = 0;
    while (decisions < plies) {
      const t = performance.now(); const decision = match.advance(); ms += performance.now() - t;
      if (!decision) break;
      const now = Object.entries(match.state.entities).filter(([, e]) => e.kind === 'piece').map(([id, e]) => ({ id, owner: e.fields.owner, type: e.fields.type, ...(e.fields.pos as any) }) as Man);
      const want = legal(now, decision.seat).sort();
      const got = decision.options.map((o) => `${o.params.piece}>${at(o.params.to)}`).sort();
      assert(want.join() === got.join(), `${label} ply ${decisions}: want ${want} got ${got}`);
      const king = now.find((q) => q.type === 'king' && q.owner === decision.seat)!;
      if (now.some((e) => e.owner !== decision.seat && targetsOf(now, e, true).some(([a, b]) => a === king.x && b === king.y))) checked += 1;
      if (now.filter((m) => m.owner === decision.seat).flatMap((m) => targetsOf(now, m, false)).length > want.length) cut += 1;
      match.submit(Math.floor(pick() * decision.options.length));
      decisions += 1;
    }
    if (match.advance() === null) assert(match.outcome, 'ended without an outcome');
    sound(registry, scenario, match);
    console.log(JSON.stringify({ label, outcome: match.outcome, inCheck: checked, positionsWhereCheckRemovedMoves: cut }));
    if (decisions) row(label, match, decisions, ms);
  };
  for (const seed of [1, 2, 3]) run(`full game, seed ${seed}`, start, seed, 60);
  for (const seed of [4, 5, 6, 7]) run(`open board, seed ${seed}`, place('wke1 wqd1 wra1 wbc4 wne5 bke8 bqd8 brh8 bbb4 bnf6'), seed, 60);
  // One move from the end: the rules must find that black cannot move, attacked or not.
  for (const [name, men, piece, to, attacked] of [
    ['checkmate', 'wkg6 wra1 bkh8', 'm1', '0,7', true], ['stalemate', 'wkc7 wqb1 bka8', 'm1', '1,5', false],
  ] as const) {
    const match = new Match(registry, scenarioFor(place(men)), 1);
    const index = match.advance()!.options.findIndex((o) => o.params.piece === piece && at(o.params.to) === to);
    assert(index >= 0, `${name}: the move is not offered`);
    match.submit(index);
    assert(match.advance() === null && match.outcome!.result === 'no moves for black', `${name}: play went on`);
    const now = place(men).map((m) => (m.id === piece ? { ...m, x: Number(to[0]), y: Number(to[2]) } : m));
    const king = now.find((m) => m.type === 'king' && m.owner === 'black')!;
    assert(now.some((e) => e.owner === 'white' && targetsOf(now, e, true).some(([x, y]) => x === king.x && y === king.y)) === attacked, `${name}: oracle`);
    console.log(JSON.stringify({ label: name, outcome: match.outcome }));
  }
};

const longest = () => {
  const d = doc('longest');
  const registry = build(d);
  let routes = 0; let depth = 0; let entries = 0; let forks = 0; const N = 150; let slowest = 0;
  for (let seed = 1; seed <= N; seed++) {
    const pick = random(seed);
    const men: any[] = []; const taken = new Set<string>();
    for (let i = 0; i < 22; i++) {
      const y = Math.floor(pick() * 10); const x = 2 * Math.floor(pick() * 5) + (y % 2);
      if (taken.has(`${x},${y}`)) continue;
      taken.add(`${x},${y}`); men.push({ id: `p${i}`, owner: i < 4 ? 'red' : 'black', x, y });
    }
    const all: string[] = [];
    for (const m of men.filter((q) => q.owner === 'red')) {
      const walk = (x: number, y: number, gone: string[], path: string[]) => {
        if (gone.length) all.push(`${m.id}:${path.join(' ')}`);
        for (const [dx, dy] of rays.bishop) {
          const over = men.find((q) => q.x === x + dx && q.y === y + dy);
          const [tx, ty] = [x + 2 * dx, y + 2 * dy];
          if (!over || over.owner === 'red' || gone.includes(over.id) || tx < 0 || ty < 0 || tx > 9 || ty > 9) continue;
          if (men.some((q) => q !== m && q.x === tx && q.y === ty)) continue;
          walk(tx, ty, [...gone, over.id], [...path, `${tx},${ty}`]);
        }
      };
      walk(m.x, m.y, [], [`${m.x},${m.y}`]);
    }
    const length = (r: string) => r.split(' ').length;
    const most = Math.max(0, ...all.map(length));
    const want = all.filter((r) => length(r) === most).sort();
    const scenario = loadScenario(registry, scenarioOf(d, {
      seats: { red: {}, black: {} }, space: { width: 10, height: 10 }, entities: men.map((m) => ({ id: m.id, kind: 'piece', fields: { owner: m.owner, pos: [m.x, m.y] } })), end: [],
    }));
    const match = new Match(registry, scenario, 1);
    const t = performance.now(); match.advance(); slowest = Math.max(slowest, performance.now() - t);
    const seen = toFormat4Log(match.log).filter((e) => e.t === 'observe');
    const got = seen.map((e) => `${e.key.split('/')[0]}:${e.fields.steps.map(at).join(' ')}`).sort();
    assert(want.join('|') === got.join('|'), `seed ${seed}: want ${want} got ${got}`);
    routes += want.length; depth = Math.max(depth, most - 1); entries += seen.length; if (want.length > 1) forks += 1;
  }
  console.log(JSON.stringify({ label: `${N} random 10x10 positions`, routes, longestCapture: depth, positionsWithTies: forks, logEntriesForTheSearch: entries - routes, slowestMs: Math.round(slowest) }));
};

const tactical = (only?: string, variantOnly?: string) => {
  const base = doc('tactical');
  const rocks = ['....................', '.....##.......~~~...', '......#.......~.....', '..........##........', '...~~.....##....#...', '...~............#...', '.........~~.........', '..##....~~~....##...', '....................', '......#......#......', '......#......#......', '....................'];
  const variant = (name: string) => {
    const d = structuredClone(base); const v = d.variants[name]; delete d.variants;
    Object.assign(d.reports, v.reports ?? {});
    d.procedures.look = { params: { who: 'creature' }, do: v.look.length ? v.look : [{ if: 'false', then: [{ set: { 'game.round': 'game.round' } }] }] };
    d.intents.step.params.to = { type: 'cell', in: v.step.in }; d.intents.step.gate = v.step.gate;
    d.intents.shoot.gate = v.shoot; d.intents.swing.gate = v.swing;
    const registry = build(d);
    const e = lowerExpression;
    const behaviors = compileBehaviors(registry, { format: 3, behaviorSet: { id: 'b' }, ruleset: { id: d.ruleset.id, version: d.ruleset.version }, behaviors: { fighter: { scores: {
      shoot: 100, swing: 60, endTurn: 1, step: e(`(${v.now}) ? -5 : (${v.then}) ? 60 : (${v.near}) * 10`),
    } } } } as any);
    return { d, registry, seat: new UtilitySeat(behaviors.byName.get('fighter')!) };
  };
  for (const size of only ? [Number(only)] : [2, 4]) {
    for (const hidden of size === 4 ? [false, true] : [false]) {
      const played = ['map', 'distance', 'none'].filter((name) => !variantOnly || name === variantOnly).map((name) => {
        const { d, registry, seat } = variant(name);
        const scenario = loadScenario(registry, scenarioOf(d, {
          seats: { a: {}, b: {} }, space: { width: 20, height: 12, cells: rocks.flatMap((line, y) => [...line].flatMap((c, x) => (c === '.' ? [] : [{ at: [x, y], terrain: c === '#' ? 'rock' : 'difficult' }]))) },
          entities: ['a', 'b'].flatMap((s) => Array.from({ length: size }, (_, i) => ({ id: `${s}${i}`, kind: 'creature', fields: { seat: s, pos: [s === 'a' ? 1 : 18, 1 + i * Math.floor(10 / size)], ...(hidden && s === 'b' && i === 1 ? { hidden: true } : {}) } }))),
          end: [{ when: "game.over != ''", outcome: { winner: 'game.over' } }],
        }));
        const match = new Match(registry, scenario, 1);
        let decisions = 0; let ms = 0;
        for (;;) {
          const t = performance.now(); const decision = match.step({ a: seat, b: seat }); ms += performance.now() - t;
          if (!decision) break;
          decisions += 1;
        }
        sound(registry, scenario, match);
        row(`${size} a side${hidden ? ', one unseen' : ''}, ${name}`, match, decisions, ms);
        return JSON.stringify(match.log.filter((x) => x.t === 'intent').map(({ seq: _s, cause: _c, ...x }: any) => x));
      });
      if (played.length > 1) assert(played.every((p) => p === played[0]), 'the variants played differently');
      console.log(JSON.stringify({ choices: createHash('sha256').update(played[0]).digest('hex').slice(0, 12), variants: played.length }));
    }
  }
};

/** The shipped 5e slice, format 3: what each decision asks of the map, counted in squares. */
const slice = (name = 'mage-duel', seed = '1') => {
  const registry = loadRuleset('dnd-5e-2024-slice');
  const scenario = loadScenarioFile(registry, 'dnd-5e-2024-slice', name);
  const behaviors = compileBehaviors(registry, parse(readFileSync(new URL('../rulesets/dnd-5e-2024-slice/behaviors/default.yaml', import.meta.url), 'utf8')));
  const match = new Match(registry, scenario, Number(seed));
  const seats = bindSeats(scenario, behaviors);
  const squares: number[] = [];
  for (let d = match.advance(); d; d = match.advance()) {
    squares.push(new Set(d.options.flatMap((o) => Object.values(o.params).filter((v: any) => v && typeof v === 'object' && 'x' in v).map(at))).size);
    match.step(seats);
  }
  squares.sort((a, b) => a - b);
  console.log(JSON.stringify({ label: `5e slice ${name}, seed ${seed}`, decisions: squares.length, entries: match.log.length, kB: +(bytes(match.log) / 1000).toFixed(1),
    bytesPerDecision: Math.round(bytes(match.log) / squares.length), distinctSquaresOffered: { mean: +(squares.reduce((a, b) => a + b, 0) / squares.length).toFixed(1), p90: squares[Math.floor(squares.length * 0.9)], max: squares.at(-1) } }));
};

const parts: Record<string, (...args: string[]) => void> = { checkers, chess, longest, tactical, slice };
for (const name of process.argv.slice(2)) { const [part, ...args] = name.split(':'); parts[part](...args); }
