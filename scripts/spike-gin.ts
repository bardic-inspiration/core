// SPIKE (#187): checks the derived meld search against a brute force, and times it.
import { fileURLToPath } from 'node:url';
import { Match, compileExpression, loadScenario, replay, bindSeats } from '../src/index.ts';
import { loadProject } from '../src/node.ts';

const { registry, behaviors, scenarios } = loadProject(fileURLToPath(new URL('../rulesets/gin-rummy', import.meta.url)));
const value = (c: number) => Math.min(10, Math.floor(c / 4) + 1);

// Brute force: every subset of the hand that is a meld, then a recursive best cover.
function melds(hand: number[]): number[][] {
  const out: number[][] = [];
  for (let mask = 1; mask < 1 << hand.length; mask++) {
    const cs = hand.filter((_, i) => mask & (1 << i));
    if (cs.length < 3) continue;
    const set = cs.length <= 4 && cs.every((c) => c >> 2 === cs[0] >> 2);
    const sorted = [...cs].sort((a, b) => a - b);
    const run = sorted.every((c, i) => i === 0 || c === sorted[i - 1] + 4);
    if (set || run) out.push(cs);
  }
  return out;
}
function best(hand: number[], ms = melds(hand)): number {
  let low = hand.reduce((a, c) => a + value(c), 0);
  for (const m of ms) {
    const rest = hand.filter((c) => !m.includes(c));
    low = Math.min(low, best(rest, ms.filter((x) => x.every((c) => rest.includes(c)))));
  }
  return low;
}

const base = scenarios['to-100'].doc;
const expr = compileExpression(registry, "cel.bind(p, all.player[0], [p.deadwood, p.melds.size(), p.pairs.size(), p.spreads.size()] + p.left)");
function measure(hand: number[]): { ms: number; out: number[] } {
  const doc = structuredClone(base) as any;
  doc.entities[0].fields.hand = [...hand].sort((a, b) => a - b);
  const scenario = loadScenario(registry, doc);
  const match = new Match(registry, scenario, 1);
  const t = performance.now();
  const out = expr.evaluate(match.state, scenario) as number[];
  return { ms: performance.now() - t, out };
}

let seed = 12345;
const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) >>> 0) >>> 8) % n;
function deal(n: number, pool = [...Array(52).keys()]): number[] {
  const p = [...pool];
  const h: number[] = [];
  while (h.length < n) h.push(...p.splice(rand(p.length), 1));
  return h;
}

const named: Record<string, number[]> = {
  'eleven in one suit': [...Array(11).keys()].map((r) => r * 4),
  'thirteen ranks short: A-J spades + nothing': [...Array(11).keys()].map((r) => r * 4 + 1),
  'two fours of a kind and a set': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  'three by three grid plus two': [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13],
  'four by three grid (sets or runs)': [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13].slice(0, 9).concat([12, 16]),
  'no meld': [0, 5, 10, 15, 16, 21, 26, 31, 32, 37, 42],
};
let wrong = 0;
const check = (hand: number[], label?: string) => {
  const { ms, out } = measure(hand);
  const [dead, nm, np, ns, ...left] = out;
  const sorted = [...hand].sort((a, b) => a - b);
  const want = best(sorted);
  const wantLeft = sorted.map((c) => best(sorted.filter((x) => x !== c)));
  const ok = dead === want && left.every((l, i) => l === wantLeft[i]);
  if (!ok) { wrong++; console.log('WRONG', sorted, { dead, want, left, wantLeft }); }
  if (label) console.log(`${label}: melds ${nm - 1}, pairs ${np}, spreads ${ns}, deadwood ${dead}, ${ms.toFixed(1)} ms${ok ? '' : ' WRONG'}`);
  return { ms, ns };
};
for (const [label, hand] of Object.entries(named)) check(hand, label);

// Random hands, and hands biased towards melds (drawn from three suits of seven ranks).
const times: number[] = [];
let most = 0;
for (let i = 0; i < 400; i++) { const r = check(deal(11)); times.push(r.ms); most = Math.max(most, r.ns); }
const dense = [...Array(52).keys()].filter((c) => c % 4 < 3 && c >> 2 < 7);
const denseTimes: number[] = [];
for (let i = 0; i < 200; i++) { const r = check(deal(11, dense)); denseTimes.push(r.ms); most = Math.max(most, r.ns); }
for (let i = 0; i < 200; i++) check(deal(10));
const stat = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return `mean ${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2)} ms, p95 ${s[Math.floor(s.length * 0.95)].toFixed(2)} ms, max ${s[s.length - 1].toFixed(2)} ms`; };
console.log(`random 11-card hands (400): ${stat(times)}`);
console.log(`meld-dense 11-card hands (200): ${stat(denseTimes)}`);
console.log(`most spreads in a sampled hand: ${most}; wrong answers: ${wrong}`);

// Decision latency over whole matches, and replay.
for (const name of ['to-100', 'loose']) {
  const lat: number[] = [];
  let decisions = 0, events = 0;
  for (let s = 1; s <= 10; s++) {
    const scenario = scenarios[name];
    const match = new Match(registry, scenario, s);
    const seats = bindSeats(scenario, behaviors);
    for (;;) {
      const t = performance.now();
      const more = match.step(seats);
      lat.push(performance.now() - t);
      if (!more) break;
    }
    decisions += match.log.filter((e) => e.t === 'intent').length;
    events += match.log.length;
    replay(registry, scenario, match.log);
  }
  console.log(`${name}, seeds 1-10: ${decisions} decisions, ${events} events, per step ${stat(lat)}; replays clean`);
}
