// Whether a log's seed entry, or a snapshot's, belongs to the running ruleset,
// extensions, map and scenario. Replay and restore both check it before running anything.

import { versionSatisfies } from '../compile/layers.ts';
import { RuleError, type Registry } from '../compile/program.ts';
import { hashMap, hashScenario } from '../hash.ts';
import { dialectOf } from '../validate.ts';
import { CORE_VERSION } from '../version.ts';
import type { Scenario } from './scenario.ts';
import type { GameEvent } from './state.ts';

/**
 * Compares `log[0]` against the running environment. Throws `RuleError('diverged')`
 * naming every incompatible field; returns any compatible version differences so a
 * later divergence can name them too.
 */
export function checkMetadata(
  registry: Registry,
  scenario: Scenario,
  first: Extract<GameEvent, { t: 'seed' }>,
  what = 'the log',
): string[] {
  const noun = what === 'the log' ? 'log' : 'snapshot';
  const incompatible: string[] = [];
  const versionDiffs: string[] = [];

  if (typeof first.seed !== 'string') {
    incompatible.push(`seed (${noun} has ${JSON.stringify(first.seed)})`);
  }
  const format = dialectOf(registry).format;
  if (first.format !== format) {
    incompatible.push(`format (${noun} has ${first.format}, running ${format})`);
  }
  if (typeof first.core !== 'string' || !versionSatisfies(CORE_VERSION, first.core)) {
    incompatible.push(`core (${noun} has ${first.core}, running ${CORE_VERSION})`);
  } else if (first.core !== CORE_VERSION) {
    versionDiffs.push(`core (${noun} has ${first.core}, running ${CORE_VERSION})`);
  }

  if (first.ruleset?.id !== registry.id) {
    incompatible.push(`ruleset.id (${noun} has ${first.ruleset?.id}, running ${registry.id})`);
  }
  if (typeof first.ruleset?.version !== 'string' || !versionSatisfies(registry.version, first.ruleset.version)) {
    incompatible.push(`ruleset.version (${noun} has ${first.ruleset?.version}, running ${registry.version})`);
  } else if (first.ruleset.version !== registry.version) {
    versionDiffs.push(`ruleset.version (${noun} has ${first.ruleset.version}, running ${registry.version})`);
  }

  const runningExts = registry.layers.slice(1);
  if (!Array.isArray(first.extensions)) {
    incompatible.push(`extensions (${noun} has ${JSON.stringify(first.extensions)}, running [${runningExts.map((ext) => ext.id).join(', ')}])`);
  } else {
    const loggedExts = first.extensions;
    const validShapes = loggedExts.every((ext) => typeof ext === 'object' && ext !== null && typeof ext.id === 'string');
    if (!validShapes) {
      incompatible.push(`extensions (${noun} has malformed extension entry)`);
    } else {
      const loggedIds = loggedExts.map((ext) => ext.id);
      const runningIds = runningExts.map((ext) => ext.id);
      if (loggedIds.length !== runningIds.length || loggedIds.some((id, i) => id !== runningIds[i])) {
        incompatible.push(`extensions (${noun} has [${loggedIds.join(', ')}], running [${runningIds.join(', ')}])`);
      } else {
        for (let i = 0; i < runningExts.length; i++) {
          const logged = loggedExts[i];
          const running = runningExts[i];
          if (typeof logged.version !== 'string' || !versionSatisfies(running.version, logged.version)) {
            incompatible.push(`extensions.${running.id}.version (${noun} has ${logged.version}, running ${running.version})`);
          } else if (logged.version !== running.version) {
            versionDiffs.push(`extensions.${running.id}.version (${noun} has ${logged.version}, running ${running.version})`);
          }
        }
      }
    }
  }

  const runningMapHash = scenario.map ? hashMap(scenario.map) : null;
  if (first.mapHash !== runningMapHash) {
    incompatible.push(`mapHash (${noun} has ${first.mapHash}, running ${runningMapHash})`);
  }

  const runningScenarioHash = hashScenario(scenario);
  if (first.scenarioHash !== runningScenarioHash) {
    incompatible.push(`scenarioHash (${noun} has ${first.scenarioHash}, running ${runningScenarioHash})`);
  }

  if (incompatible.length > 0) {
    throw new RuleError('diverged', `${what === 'the log' ? 'the log differs at entry 0: incompatible log metadata' : `${what} is incompatible`}: ${incompatible.join('; ')}`);
  }
  return versionDiffs;
}

