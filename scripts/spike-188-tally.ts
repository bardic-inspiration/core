// SPIKE (#188): throwaway. Plays seeds of the Pathfinder slice and tallies which rules fired.
//   node --experimental-strip-types --no-warnings scripts/spike-188-tally.ts roadside 60
import { fileURLToPath } from 'node:url';
import { Match, bindSeats, replay, hashLog } from '../src/index.ts';
import { loadProject } from '../src/node.ts';
const { registry, behaviors, scenarios } = loadProject(fileURLToPath(new URL('../rulesets/pathfinder-2e-slice', import.meta.url)));
const scenario = scenarios[process.argv[2] ?? 'roadside'];
const n = Number(process.argv[3] ?? 50);
const intents: Record<string, number> = {}; const degrees: Record<string, number> = {}; const outcomes: Record<string, number> = {};
const conds: Record<string, number> = {}; let sets = 0, errors = 0, maxAttacks = 0, events = 0, decisions = 0, replays = 0;
for (let seed = 1; seed <= n; seed++) {
  try {
    const match = new Match(registry, scenario, String(seed));
    const { outcome, log } = match.run(bindSeats(scenario, behaviors));
    outcomes[JSON.stringify(outcome)] = (outcomes[JSON.stringify(outcome)] ?? 0) + 1;
    events += log.length;
    for (const e of log as any[]) {
      if (e.t === 'intent') { decisions++; const k = e.intent + (e.params?.actions ? '/' + e.params.actions : ''); intents[k] = (intents[k] ?? 0) + 1; }
      if (e.t === 'signal' && (e.signal ?? e.name) === 'check.made') { const k = e.args.stat + ':' + e.args.degree; degrees[k] = (degrees[k] ?? 0) + 1; }
      if (e.t === 'create' && e.kind === 'effect') { const k = e.fields.condition + ' ' + e.fields.value; conds[k] = (conds[k] ?? 0) + 1; }
      if (e.t === 'set' && e.field === 'value') sets++;
      if (e.t === 'set' && e.field === 'attacks') maxAttacks = Math.max(maxAttacks, e.value);
    }
    if (seed <= 5) { const again = replay(registry, scenario, log); if (hashLog(again.log ?? again) === hashLog(log)) replays++; }
  } catch (error) { errors++; if (errors < 4) console.log('seed', seed, String(error).slice(0, 300)); }
}
console.log({ n, errors, events, decisions, replays, maxAttacks, valueWrites: sets });
console.log('intents', intents); console.log('degrees', degrees); console.log('effects created', conds); console.log('outcomes', outcomes);
