// SPIKE (#183): the same count by `fork`, as the spec words it, rather than `Match.restore`.
import { Match, fork, type Scenario } from '../src/index.ts';
import { fromFen, registry } from './perft.ts';

function perft(match: Match, scenario: Scenario, depth: number): number {
  const decision = match.advance();
  if (!decision) return 0;
  if (depth === 1) return decision.options.length;
  const snapshot = match.snapshot();
  const seq = match.log.length;          // where this decision's intent will be logged
  match.submit(0);
  const log = match.log.slice();
  let nodes = perft(match, scenario, depth - 1);
  for (let i = 1; i < decision.options.length; i++) {
    const branch = fork(registry, scenario, log, seq, { from: snapshot });
    branch.advance();
    branch.submit(i);
    nodes += perft(branch, scenario, depth - 1);
  }
  return nodes;
}
const scenario = fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
const started = Date.now();
console.log('kiwipete depth 2 by fork:', perft(new Match(registry, scenario, 1), scenario, 2), Date.now() - started, 'ms');
