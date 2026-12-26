// What a match leaves behind. A server plays matches on one compiled ruleset all day, so once a match is dropped, nothing
// that outlives it may hold it: not the ruleset, an expression, the scenario, the content or a behavior set. These count
// live objects after a full collection, which does not depend on how busy the machine is, as bytes and times would.

import { queryObjects } from 'node:v8';
import { Environment } from '@marcbachmann/cel-js';
import { describe, expect, it } from 'vitest';
import { bindSeats, compile, compileBehaviors, Match, type Behaviors, type Scenario } from '../src/index.ts';
import { Answers } from '../src/compile/memo.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { Session } from '../src/runtime/session.ts';
import { apply, emptyState, type State } from '../src/runtime/state.ts';
import type { ValueType } from '../src/types.ts';
import { behaviorsFor, loadScenario, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';

/** How many instances of a class are live after a full collection. */
const live = (of: unknown): number => queryObjects(of as never, { format: 'count' }) as unknown as number;

/**
 * Expects no more instances of a class than `before`. What only the engine still had a hand on, such as a frame it has
 * just left, is gone when asked again. What something holds never is.
 */
async function expectLetGo(of: unknown, before: number): Promise<void> {
  let left = Infinity;
  for (let asked = 0; asked < 3 && left > before; asked++) {
    await new Promise((resolve) => { setImmediate(resolve); });
    left = live(of);
  }
  expect(left).toBeLessThanOrEqual(before);
}

/** Plays some decisions of a match and gives nothing back, so that nothing here holds it. */
function play(scenario: Scenario, behaviors: Behaviors, seed: number, decisions = 40): void {
  const match = new Match(behaviors.registry, scenario, seed);
  const seats = bindSeats(scenario, behaviors);
  for (let made = 0; made < decisions && match.step(seats); made++);
  expect(match.log.length).toBeGreaterThan(0);
}

/** Plays two matches of each scenario. Apart from the test that waits, whose frame would hold the last scenario of a loop. */
function playEach(tables: { scenario: Scenario | undefined; behaviors: Behaviors }[]): void {
  for (const { scenario, behaviors } of tables) for (const seed of [1, 2]) play(scenario!, behaviors, seed);
}

describe('an expression', () => {
  const INT: ValueType = { k: 'int' };
  const registry = compile({ base: tiny() });
  const { world, setup } = loadScenario(registry, tinyScenario());
  const state = setup.reduce<State>(apply, emptyState());

  it('lets go of what it was evaluated in, whatever binds a name in it', async () => {
    const expressions = [
      'all.token.all(t, t.value > v)',
      'all.token.exists(t, t.value > v)',
      'all.token.exists_one(t, t.value > v)',
      'all.token.filter(t, t.value > v)',
      'all.token.map(t, t)',
      'all.token.map(t, t.value > v, t)',
      'cel.bind(first, all.token[0], first.value + v)',
      'all.token.map(t, all.token.filter(u, u.value + t.value > v).size())',
      '[all.token.exists(t, t.value > v), all.token.exists(t, t.value < v)]',
      'all.token.map(t, t.value / v)', // Divides by zero.
    ].map((source) => registry.compileExpr(source, new Map([['v', INT]]), 'test', []));
    /** Evaluates each in a session of its own, and says how many failed. */
    const evaluateAll = () => expressions.filter((expression) => {
      try {
        new Session(registry, state, world).eval(expression, { v: 0n });
        return false;
      } catch (error) {
        expect(String(error)).toContain('division by zero');
        return true;
      }
    }).length;
    const before = live(Session);
    expect(evaluateAll()).toBe(1);
    await expectLetGo(Session, before);
    expect(evaluateAll()).toBe(1);
  });
});

describe('a match that is dropped', () => {
  // Several cases, since all of these in one run near a case's time limit.
  it.each<[string, [string, string][]]>([
    ['mage-duel', [['dnd-5e-2024', 'mage-duel']]],
    ['pack-ambush', [['dnd-5e-2024', 'pack-ambush']]],
    ['of the smaller games', [['junkyard', 'yard'], ['pathfinder-2e-slice', 'roadside'], ['holdem', 'four-handed']]],
  ])('leaves nothing on its ruleset, its scenario or its behaviors: %s', async (_, played) => {
    const tables = played.map(([name, scenario]) => {
      const registry = loadRuleset(name);
      return { scenario: loadScenarioFile(registry, name, scenario) as Scenario | undefined, behaviors: behaviorsFor(registry) };
    });
    const [sessions, answers] = [live(Session), live(Answers)];
    playEach(tables);
    await expectLetGo(Session, sessions);
    // What functions gave about a scenario's map is kept for its next match, and goes with the scenario.
    expect(live(Answers)).toBeGreaterThan(answers);
    for (const table of tables) table.scenario = undefined;
    await expectLetGo(Answers, answers);
  });

  it('leaves no ruleset behind when that is dropped too', async () => {
    const once = () => {
      const registry = compile({ base: tiny() });
      play(loadScenario(registry, tinyScenario()), compileBehaviors(registry, [tinyBehaviors()]), 1);
    };
    once();
    const before = live(Environment);
    for (let i = 0; i < 5; i++) once();
    await expectLetGo(Environment, before);
  });
});
