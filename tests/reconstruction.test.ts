// Timing and forks through the package's own exports (docs/format.md "Settlement", "Suspension and limits";
// docs/api.md "Replay and forks"). A showdown, a nested rescue, a failed check and every shipped scenario are each
// played live, restored at decisions through JSON, forked at them with the original choices, and replayed. Each way
// gives the same log, state, evidence, outcome, ends and offers, or the same stop.
// The timing questions themselves are proved where they are: tests/showdown.test.ts (a reveal, game time,
// validation, exits and observation each on their own), tests/settlement.test.ts, tests/suspension.test.ts.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compile as compileRuleset, loadScenario, type Decision } from '../src/index.ts';
import { loadProject } from '../src/node.ts';
import { RULESETS_DIR } from '../scripts/measure.ts';
import { compile as compileShowdown, start as startShowdown } from './fixtures/showdown.ts';
import { play as rescue } from './fixtures/rescue.ts';
import { compile as compileTill, scenarioDoc as tillScenario } from './fixtures/till.ts';
import { reconstruct } from './reconstruct.ts';

const named = (...intents: string[]) => (decision: Decision, n: number) => {
  const index = decision.options.findIndex((option) => option.intent === intents[Math.min(n, intents.length - 1)]);
  if (index < 0) throw new Error(`no ${intents[n]} among ${decision.options.map((option) => option.intent)}`);
  return { index };
};
const names = (log: readonly { t: string }[], type: string) => log.filter((entry) => entry.t === type).length;

describe('a showdown', () => {
  it('reveals, pays and hides the same way live, restored, forked and replayed, and ends on the last hand', () => {
    const registry = compileShowdown();
    const match = startShowdown(registry, null, [{ at: 'showdown', when: 'game.won > 0', outcome: { result: "'awarded'" } }]);
    const run = reconstruct(registry, match.scenario, 'seed', { pick: named('bet') });
    expect(run.live.outcome).toEqual({ result: 'awarded' });
    expect(run.live.ends).toHaveLength(1);
    expect(run.live.requests).toHaveLength(1);
  });

  it('does the same when the match goes on past the showdown', () => {
    const registry = compileShowdown();
    const run = reconstruct(registry, startShowdown(registry, 9).scenario, 'seed', { pick: named('bet', 'wait') });
    expect(run.live.outcome).toEqual({ result: 'complete' });
    expect(run.live.requests).toHaveLength(2);
    expect(run.points).toBe(2);
  });
});

describe('a nested rescue', () => {
  for (const [response, defeats] of [['rescue', 0], ['decline', 1]] as const) {
    it(`settles once when the healer chooses to ${response}`, () => {
      const run = reconstruct(rescue().registry, rescue().scenario, 'seed', { pick: named('strike', response) });
      expect((run.live.state as any).game.defeats).toBe(defeats);
      expect(run.live.requests).toHaveLength(2);
      expect(names(run.live.log as any, 'observe')).toBe(2);
      expect(run.points).toBe(2);
    });
  }
});

describe('a group whose check fails', () => {
  it('keeps its earlier writes, ends nothing, and is stopped the same way each way it is rebuilt', () => {
    const registry = compileTill();
    const run = reconstruct(registry, loadScenario(registry, tillScenario()), 'seed', { pick: named('short') });
    expect(run.live.stopped).toMatch(/^invalid-value: .*till1: the till must balance/);
    expect(names(run.live.log as any, 'set')).toBe(1);
    expect(run.live.ends).toEqual([]);
  });
});

describe('every shipped scenario', () => {
  const rulesets = ['holdem', 'battleship', 'checkers', 'chess', 'international-draughts', 'junkyard', 'dnd-5e-2024-slice'];
  for (const id of rulesets) {
    const { registry, scenarios } = loadProject(join(RULESETS_DIR, id), { behaviorSets: ['default'] });
    for (const [name, scenario] of Object.entries(scenarios)) {
      it(`${id}/${name} is the same live, restored, forked and replayed`, () => {
        const run = reconstruct(registry, scenario, 7, { limit: 30, points: 4 });
        expect(run.choices.length).toBeGreaterThan(0);
        expect(run.points).toBeGreaterThan(0);
      });
    }
  }
});
