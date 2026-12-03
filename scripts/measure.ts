// Finds every shipped scenario and plays it with its AI seats, timed. The
// record itself is core's (`src/record.ts`).

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bindSeats, fold, playMatch, type Behaviors, type GameEvent, type MatchRecord, type Registry, type Scenario } from '../src/index.ts';
import { loadProject, readProject } from '../src/node.ts';

export type { MatchRecord };

export const RULESETS_DIR = fileURLToPath(new URL('../rulesets', import.meta.url));

export function measure(
  registry: Registry, scenario: Scenario, behaviors: Behaviors, seed: number,
): { record: MatchRecord; log: GameEvent[]; ms: number } {
  const started = performance.now();
  const { record, log, match } = playMatch(registry, scenario, seed, bindSeats(scenario, behaviors));
  const ms = performance.now() - started;
  if (JSON.stringify(fold(log)) !== JSON.stringify(match.state)) throw new Error('folding the log did not give the final state');
  return { record, log, ms };
}

export interface Shipped {
  ruleset: string;
  scenario: string;
  registry: Registry;
  /** The ruleset's default behavior set, loaded apart from it. */
  behaviors: Behaviors;
  loaded: Scenario;
}

/** Every scenario under `rulesets/`, compiled and loaded. Throws a CompileError if any is refused. */
export function shipped(): Shipped[] {
  const out: Shipped[] = [];
  for (const ruleset of readdirSync(RULESETS_DIR).sort()) {
    const project = loadProject(join(RULESETS_DIR, ruleset), { behaviorSets: ['default'] });
    for (const [scenario, loaded] of Object.entries(project.scenarios)) {
      out.push({ ruleset, scenario, registry: project.registry, behaviors: project.behaviors, loaded });
    }
  }
  return out;
}

/** The extension files of a ruleset, by name. */
export const extensionsOf = (ruleset: string): string[] => Object.keys(readProject(join(RULESETS_DIR, ruleset)).extensions);

/** The behavior sets of a ruleset, by name. */
export const behaviorSetsOf = (ruleset: string): string[] => Object.keys(readProject(join(RULESETS_DIR, ruleset)).behaviors);
