// Spike for #189. Throwaway: plays each variant's scenarios for seeds 1 to SEEDS and prints what they cost.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CompileError } from '../../src/index.ts';
import { loadProject } from '../../src/node.ts';
import { measure } from '../../scripts/measure.ts';

const SEEDS = Number(process.env.SEEDS ?? 40);
const names = process.argv.slice(2).length > 0 ? process.argv.slice(2) : ['baseline', 'footprint', 'vertical', 'altitude'];

for (const name of names) {
  const dir = fileURLToPath(new URL(`./out/${name}`, import.meta.url));
  if (!existsSync(dir)) continue;
  try {
    const project = loadProject(dir, { behaviorSets: ['default'] });
    for (const [scenario, loaded] of Object.entries(project.scenarios)) {
      let ms = 0, decisions = 0, offered = 0, most = 0, events = 0;
      const wins: Record<string, number> = {};
      const outcomes: string[] = [];
      for (let seed = 1; seed <= SEEDS; seed++) {
        const run = measure(project.registry, loaded, project.behaviors, seed);
        ms += run.ms;
        decisions += run.record.decisions;
        offered += run.record.options.mean * run.record.decisions;
        most = Math.max(most, run.record.options.max);
        events += run.log.length;
        const winner = String((run.record.outcome as Record<string, unknown>)?.winner ?? 'none');
        wins[winner] = (wins[winner] ?? 0) + 1;
        outcomes.push(`${winner}/${run.record.decisions}`);
      }
      console.log(JSON.stringify({
        variant: name, scenario, seeds: SEEDS, msPerMatch: Math.round(ms / SEEDS), msPerDecision: Math.round((ms / decisions) * 100) / 100,
        decisions: Math.round(decisions / SEEDS), optionsMean: Math.round((offered / decisions) * 100) / 100, optionsMax: most,
        events: Math.round(events / SEEDS), wins, fingerprint: hash(outcomes.join(',')),
      }));
    }
  } catch (error) {
    if (!(error instanceof CompileError)) throw error;
    console.log(`${name}: refused\n${error.message}`);
  }
}

function hash(text: string): string {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return (h >>> 0).toString(16);
}
