// A minimal consumer of core: loads a ruleset directory, drives a scenario with its AI seats, saves the match as
// JSON partway, restores it, plays on, and replays the log. It reaches core only through `api`, with the names the
// package exports, so the gate hands it the installed package (`scripts/package-check.ts`) and the tests hand it
// the sources. Types only are imported from the sources: transpiled alone, it runs in plain `node`.

import type { Behaviors, Match, Registry, Scenario, bindSeats, fold, hashLog, replay } from '../src/index.ts';

export interface Project {
  registry: Registry;
  behaviors: Behaviors;
  scenarios: Record<string, Scenario>;
}

/** What the consumer needs of core, by the names the package exports. */
export interface CoreApi {
  loadProject(dir: string): Project;
  Match: typeof Match;
  bindSeats: typeof bindSeats;
  replay: typeof replay;
  fold: typeof fold;
  hashLog: typeof hashLog;
}

export interface Consumed {
  decisions: number;
  logHash: string;
  /** The match was saved midway as JSON and restored, and played on to the same log. */
  restored: boolean;
  /** Replaying the log gave the final state. */
  replayed: boolean;
}

/** Loads a ruleset directory, drives one scenario to its end saving and restoring midway, and replays its log. */
export function consume(api: CoreApi, dir: string, scenarioId: string, seed: number): Consumed {
  const { registry, behaviors, scenarios } = api.loadProject(dir);
  const scenario = scenarios[scenarioId];
  if (!scenario) throw new Error(`no scenario "${scenarioId}" under ${dir}`);
  const seats = api.bindSeats(scenario, behaviors);

  const straight = new api.Match(registry, scenario, seed);
  while (straight.step(seats));

  const first = new api.Match(registry, scenario, seed);
  let decisions = 0;
  for (; decisions < 3 && first.step(seats); decisions++);
  const saved = JSON.parse(JSON.stringify(first.snapshot()));
  const second = api.Match.restore(registry, scenario, saved);
  while (second.step(seats)) decisions++;

  const log = second.log;
  const replayed = api.replay(registry, scenario, log);
  return {
    decisions,
    logHash: api.hashLog(log),
    restored: api.hashLog(straight.log) === api.hashLog(log),
    replayed: JSON.stringify(api.fold(log)) === JSON.stringify(replayed.state),
  };
}
