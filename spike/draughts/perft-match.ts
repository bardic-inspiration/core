// SPIKE: thrown away. Perft through the ruleset itself: every line of play to a
// depth, counted by restoring the match at each decision and taking each option.
import { Match } from '../../src/index.ts';
import { loadRules, opening, position } from './harness.ts';

const registry = loadRules(process.env.RULES ?? 'ruleset.yaml');
const size = Number(process.argv[2] ?? 10), depth = Number(process.argv[3] ?? 4);
const scenario = position(registry, size, opening(size));

/** Options that start and end on the same squares and take the same pieces count once, as published counts do. */
const distinct = (options: readonly any[]): number =>
  new Set(options.map((o) => o.intent === 'step' ? `${o.params.piece}>${JSON.stringify(o.params.to)}`
    : `${o.params.piece}>${JSON.stringify(o.params.path.at(-1))}x${o.params.taken.map((c: any) => `${c.x},${c.y}`).sort().join(';')}`)).size;

let routes = 0;
function count(match: Match, left: number): number {
  const decision = match.advance();
  if (!decision) return 0;
  if (left === 1) { routes += decision.options.length; return distinct(decision.options); }
  const snapshot = match.snapshot();
  let n = 0;
  for (let i = 0; i < decision.options.length; i++) {
    const branch = Match.restore(registry, scenario, snapshot);
    branch.advance();
    branch.submit(i);
    n += count(branch, left - 1);
  }
  return n;
}

for (let d = 1; d <= depth; d++) {
  routes = 0;
  const began = Date.now();
  console.log(`${size}x${size} depth ${d}: ${count(new Match(registry, scenario, 1), d)} moves (${routes} routes), ${((Date.now() - began) / 1000).toFixed(1)} s`);
}
