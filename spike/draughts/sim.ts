// SPIKE: thrown away. Plays the two behaviors against each other from the
// opening for a run of seeds, and says how each game ended.
import { Match, bindSeats, compileBehaviors, loadScenario, replay, hashLog } from '../../src/index.ts';
import { loadRules, maps, opening, readDoc, scenarioDoc } from './harness.ts';

const registry = loadRules(process.env.RULES ?? 'ruleset.yaml');
const behaviors = compileBehaviors(registry, [readDoc('behaviors/default.yaml')]);
const seeds = Number(process.argv[2] ?? 40);
for (const size of [10, 8]) {
  for (const [white, black] of [['runner', 'keeper'], ['keeper', 'runner'], ['keeper', 'keeper']]) {
    const doc: any = scenarioDoc(size, opening(size));
    doc.seats = { white: { behavior: white }, black: { behavior: black } };
    const scenario = loadScenario(registry, doc, { maps });
    const ends: Record<string, number> = {};
    let decisions = 0, bytes = 0, ms = 0, longest = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const match = new Match(registry, scenario, seed);
      const began = performance.now();
      const { outcome, log } = match.run(bindSeats(scenario, behaviors));
      ms += performance.now() - began;
      const o: any = outcome;
      const end = o.result === 'win' ? `${o.winner} wins` : `${o.result}${o.why ? `: ${o.why}` : ''}`;
      ends[end] = (ends[end] ?? 0) + 1;
      const made = log.filter((e: any) => e.t === 'intent').length;
      decisions += made; longest = Math.max(longest, made);
      bytes += JSON.stringify(log).length;
      if (seed <= 3 && hashLog(replay(registry, scenario, log).log) !== hashLog(log)) throw new Error('replay differs');
    }
    console.log(`${size}x${size} ${white} v ${black}: ${JSON.stringify(ends)}; ${(decisions / seeds).toFixed(0)} decisions a game (longest ${longest}), ${(bytes / decisions).toFixed(0)} bytes a decision, ${(ms / decisions).toFixed(1)} ms a decision`);
  }
}
