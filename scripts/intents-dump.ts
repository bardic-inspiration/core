// SPIKE: writes every decision of a scenario over seeds 1..n, to compare play before and after a refactor.
//   node --experimental-strip-types scripts/intents-dump.ts <ruleset> <scenario> <seeds> <out>
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Match, bindSeats } from '../src/index.ts';
import { loadProject } from '../src/node.ts';

const [ruleset, scenarioName, seeds, out] = process.argv.slice(2);
const { registry, behaviors, scenarios } = loadProject(fileURLToPath(new URL(`../rulesets/${ruleset}`, import.meta.url)));
const scenario = scenarios[scenarioName];
const lines: string[] = [];
for (let seed = 1; seed <= Number(seeds); seed++) {
  const match = new Match(registry, scenario, seed);
  const { log, outcome } = match.run(bindSeats(scenario, behaviors));
  for (const e of log as any[]) {
    if (e.t === 'intent') lines.push(`${seed} ${e.agent} ${e.intent} ${JSON.stringify(e.params)} of ${e.of} rng ${e.rng ?? '-'}`);
    if (e.t === 'roll') lines.push(`${seed} roll ${JSON.stringify(e.values)} d${e.d}`);
    if (e.t === 'signal') lines.push(`${seed} ${e.name} ${JSON.stringify(e.args)}`);
  }
  lines.push(`${seed} outcome ${JSON.stringify(outcome)}`);
}
writeFileSync(out, lines.join('\n') + '\n');
console.log(`${lines.length} lines`);
