// Signs of success 2 and 3: every ruleset runs to an end state with every seat
// filled by an AI; the same seed gives the same log; replay gives the same
// final state. The rulesets share no code: each is a YAML file.
// Each scenario has a test file of its own (`determinism-<name>.test.ts`), so they run side by side.

import { describe, expect, it } from 'vitest';
import { fold, fork, Match, replay } from '../src/index.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { aiSeats, behaviorsFor, play as playOnce } from './helpers.ts';

const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

/** The cases every scenario must pass. `results` are the ends its matches may come to. */
export const isDeterministic = (name: string, ruleset: string, scenarioName: string, results: string[]) => describe(name, () => {
  const registry = loadRuleset(ruleset);
  const scenario = loadScenarioFile(registry, ruleset, scenarioName);
  const behaviors = behaviorsFor(registry);
  const again = (seed: number) => playOnce(registry, scenario, seed);
  const played = new Map<number, ReturnType<typeof again>>();
  /** The match of one seed. Several cases read it, so it is played for the first and kept: none of them changes it. */
  const play = (seed: number) => {
    if (!played.has(seed)) played.set(seed, again(seed));
    return played.get(seed)!;
  };

  it.each(seeds)('seed %i runs to an end state the scenario declares', (seed) => {
    const { match, outcome, log } = play(seed);
    expect(results).toContain(outcome.result);
    expect(log[log.length - 1].t).toBe('end');
    expect(match.advance()).toBeNull();
    expect(match.violations()).toEqual([]);
  });

  it('gives the same log for the same seed', () => {
    for (const seed of seeds.slice(0, 3)) {
      expect(again(seed).log).toEqual(play(seed).log);
    }
  });

  it('gives different matches for different seeds', () => {
    const logs = new Set(seeds.map((seed) => JSON.stringify(play(seed).log.slice(1))));
    expect(logs.size).toBeGreaterThan(1);
  });

  it('rebuilds the final state from the log alone', () => {
    for (const seed of seeds.slice(0, 3)) {
      const { state, log } = play(seed);
      expect(fold(log)).toEqual(state);
      // The log is plain data: it survives a trip through JSON.
      expect(fold(JSON.parse(JSON.stringify(log)))).toEqual(state);
    }
  });

  it('reproduces the match exactly when its recorded decisions are replayed through the rules', () => {
    const original = play(5);
    const replayed = replay(registry, scenario, original.log);
    expect(replayed.log).toEqual(original.log);
    expect(replayed.state).toEqual(original.state);
  });

  it('refuses to replay a decision the rules no longer allow', () => {
    const { log } = play(5);
    const tampered = log.map((event) => (event.t === 'intent' ? { ...event, intent: 'cheat' } : event));
    expect(() => replay(registry, scenario, tampered)).toThrow(/is not legal here/);
  });

  it('refuses a log the rules would no longer write', () => {
    const { log } = play(5);
    const at = log.findIndex((event) => event.t === 'intent') + 1;
    const tampered = log.map((event) => (event.seq === at ? { ...event, cause: 0 } : event));
    expect(() => replay(registry, scenario, tampered)).toThrow(new RegExp(`parts from the log at entry ${at}`));
  });

  /** Where a match is saved or forked: the decisions taken by then, of those it has. A case each, so each is timed by itself. */
  const stops: [string, (decisions: number) => number][] = [
    ['the start', () => 0], ['the first decision', () => 1],
    ['the middle', (decisions) => Math.floor(decisions / 2)], ['the last decision', (decisions) => decisions - 1],
  ];
  it.each(stops)('can be saved at %s and resumed to the same end', (_, stopAt) => {
    const reference = play(4);
    const decisions = reference.log.filter((event) => event.t === 'intent').length;
    const first = new Match(registry, scenario, 4);
    const seats = aiSeats(scenario, behaviors);
    for (let taken = 0; taken < stopAt(decisions); taken++) first.step(seats);
    first.advance();
    // The snapshot is plain data, and holds every seat's random stream: fresh drivers pick up where the old ones stopped.
    const saved = JSON.parse(JSON.stringify(first.snapshot()));
    const resumed = Match.restore(registry, scenario, saved);
    resumed.run(aiSeats(scenario, behaviors));
    expect(resumed.log).toEqual(reference.log);
    expect(resumed.state).toEqual(reference.state);
  });

  it.each(stops.filter(([at]) => at !== 'the first decision'))('forks at %s, and plays out the same match when the same choice is made', (_, stopAt) => {
    const reference = play(4);
    const decisions = reference.log.filter((event) => event.t === 'intent');
    const at = stopAt(decisions.length);
    const forked = fork(registry, scenario, reference.log, decisions[at].seq);
    expect(forked.log).toEqual(reference.log.slice(0, decisions[at].seq));
    expect(forked.state).toEqual(fold(forked.log));
    forked.run(aiSeats(scenario, behaviors));
    expect(forked.log).toEqual(reference.log);
  });

  it('links every entry to the intent or signal it ran under', () => {
    const { log } = play(2);
    const setup = scenario.setup.length + 1;
    for (const event of log) {
      if (event.seq < setup) expect(event.cause).toBeUndefined();
      if (event.cause === undefined) continue;
      expect(event.cause).toBeLessThan(event.seq);
      expect(['intent', 'signal']).toContain(log[event.cause].t);
    }
    // What a decision does is logged under it.
    const decision = log.find((event) => event.t === 'intent')!;
    expect(log.some((event) => event.cause === decision.seq)).toBe(true);
  });
});
