// Holds the shipped 5e scenarios to docs/decisions.md "What scoring is held to", over seeds 1 to 40, and prints what it
// measured. It takes about ten minutes on four cores, so it is run by hand; tests/dnd-properties*.test.ts hold smaller
// fights to the same in `npm run check`. It exits 1 when a term decides an intent alone or never moves it, and lists the
// profiles that do much the same with the same body, which may still differ in whom they go for and where they stand.
//   npm run properties
//   npm run properties -- --seeds 4

import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { analyzeMatches, bindSeats, Match, type AnalyzedMatch, type GameEvent, type Scenario } from '../src/index.ts';
import { loadScenarioFile } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { skirmish, squaresOf } from '../tests/dnd-skirmish.ts';
import { NAME, registry } from '../tests/dnd-table.ts';
import { behaviorsFor } from '../tests/helpers.ts';
import { addCounts, countIntents, distances, faults, LIMITS, type Counts } from '../tests/properties.ts';

const behaviors = behaviorsFor(registry);
const SCENARIOS = Object.keys(readProject(`rulesets/${NAME}`).scenarios).sort();
const PROFILES = [...behaviors.byName.keys()].filter((name) => name !== 'company');

const play = (scenario: Scenario, seed: number): AnalyzedMatch =>
  ({ scenario, log: new Match(registry, scenario, seed).run(bindSeats(scenario, behaviors)).log });
const seedsTo = (last: number) => Array.from({ length: last }, (_, index) => index + 1);

/** One job, in a process of its own: plays every seed of a scenario and leaves the logs, or of a profile and leaves its counts. */
function work(kind: string, name: string, seeds: number, dir: string): void {
  if (kind === 'scenario') {
    const scenario = loadScenarioFile(registry, NAME, name);
    for (const seed of seedsTo(seeds)) writeFileSync(join(dir, `${name}-${seed}.json`), JSON.stringify(play(scenario, seed).log));
    return;
  }
  const counts: Counts = {};
  for (const seed of seedsTo(seeds)) addCounts(counts, countIntents(play(skirmish(name, squaresOf(seed)), seed), (seat) => seat === 'raiders'));
  writeFileSync(join(dir, `${name}.json`), JSON.stringify(counts));
}

/** Runs the jobs, as many at once as there are cores. */
async function runAll(jobs: [string, string][], seeds: number, dir: string): Promise<void> {
  const left = [...jobs];
  const worker = async () => {
    for (let job = left.shift(); job; job = left.shift()) {
      const args = [...process.execArgv, fileURLToPath(import.meta.url), '--job', job[0], '--name', job[1], '--seeds', String(seeds), '--dir', dir];
      const code = await new Promise((done, fail) => spawn(process.execPath, args, { stdio: 'inherit' }).on('error', fail).on('close', done));
      if (code !== 0) throw new Error(`${job.join(' ')} failed`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), jobs.length) }, worker));
}

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const round = (value: number) => value.toFixed(3);

async function main(seeds: number): Promise<number> {
  const dir = mkdtempSync(join(tmpdir(), 'properties-'));
  try {
    await runAll([...SCENARIOS.map((name): [string, string] => ['scenario', name]), ...PROFILES.map((name): [string, string] => ['profile', name])], seeds, dir);
    const profiles = new Map(PROFILES.map((name) => [name, read(join(dir, `${name}.json`)) as Counts]));
    const near = distances(profiles).filter(({ apart }) => apart < LIMITS.apart);
    console.log(`Profiles under ${LIMITS.apart} apart with the same body, of ${(PROFILES.length * (PROFILES.length - 1)) / 2} pairs`);
    for (const { pair, apart } of near) console.log(`  ${round(apart)}  ${pair}`);

    // The shares are over every decision of the suite, so one process reads all the logs, one at a time.
    const suite = function* (): Iterable<AnalyzedMatch> {
      for (const name of SCENARIOS) {
        const scenario = loadScenarioFile(registry, NAME, name);
        for (const seed of seedsTo(seeds)) yield { scenario, log: read(join(dir, `${name}-${seed}.json`)) as GameEvent[] };
      }
    };
    const { decisions, dominance, ignored } = analyzeMatches(registry, suite(), behaviors);
    console.log(`\nThe share of each term, over ${decisions} decisions of ${SCENARIOS.length} scenarios`);
    for (const { behavior, intent, term, varianceShare, flipRate, decisions: offered } of dominance) {
      console.log(`  ${round(varianceShare)}  ${behavior}.${intent}.${term} (changes ${round(flipRate)} of ${offered})`);
    }
    const { dominant, idle } = faults(dominance);
    console.log(`\nOver ${LIMITS.share}: ${dominant.join(', ') || 'none'}\nNever varies: ${idle.join(', ') || 'none'}`);
    console.log(`Ignored: ${ignored.map(({ behavior, intent, term }) => `${behavior}.${intent}.${term}`).join(', ') || 'none'}`);
    return dominant.length + idle.length > 0 ? 1 : 0;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const { values } = parseArgs({ options: { seeds: { type: 'string', default: '40' }, job: { type: 'string' }, name: { type: 'string' }, dir: { type: 'string' } } });
const seeds = Number(values.seeds);
if (!Number.isInteger(seeds) || seeds < 1) throw new Error(`--seeds takes a whole number of 1 or more, not "${values.seeds}"`);
if (values.job) work(values.job, values.name!, seeds, values.dir!);
else process.exitCode = await main(seeds);
