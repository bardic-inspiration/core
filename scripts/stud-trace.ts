// SPIKE: prints hands of a stud match in words.  node --experimental-strip-types scripts/stud-trace.ts <seed> <hands>
import { fileURLToPath } from 'node:url';
import { Match, bindSeats } from '../src/index.ts';
import { loadProject } from '../src/node.ts';

const [seed = '1', hands = '1', scenarioName = 'six-handed'] = process.argv.slice(2);
const { registry, behaviors, scenarios } = loadProject(fileURLToPath(new URL('../rulesets/stud', import.meta.url)));
const scenario = scenarios[scenarioName];
const match = new Match(registry, scenario, seed);
const { log, outcome } = match.run(bindSeats(scenario, behaviors));
const name = (c: number) => '23456789TJQKA'[Math.floor(c / 4)] + 'cdhs'[c % 4];
let hand = 0;
for (const e of log as any[]) {
  if (e.t === 'global' && e.field === 'hand') hand = e.value;
  if (hand > Number(hands)) break;
  if (hand === 0) continue;
  if (e.t === 'global' && ['street', 'bet', 'limit', 'top', 'board'].includes(e.field)) console.log(`  ${e.field} = ${JSON.stringify(e.value)}`);
  if (e.t === 'set' && (e.field === 'up' || e.field === 'down')) console.log(`    ${e.id} ${e.field}: ${(e.value as number[]).map(name).join(' ')}`);
  if (e.t === 'set' && e.field === 'chips') console.log(`    ${e.id} chips ${e.value}`);
  if (e.t === 'intent') console.log(`  > ${e.agent} ${e.intent} ${JSON.stringify(e.params)} (of ${e.of})`);
  if (e.t === 'observe' && e.report === 'bets') console.log(`  ? ${e.agent} faces ${JSON.stringify(e.fields)}`);
  if (e.t === 'observe' && e.report === 'dead') console.log(`    ${e.agent} saw ${e.key} fold ${(e.fields.cards as number[]).map(name).join(' ')}`);
  if (e.t === 'signal') console.log(`  * ${e.signal ?? e.name} ${JSON.stringify(e.params ?? e.with ?? e)}`);
}
console.log(JSON.stringify(outcome));
