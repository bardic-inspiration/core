// Seat drivers for headless play. A driver keeps no state of its own: when
// it needs chance it draws from its seat's stream, which the match holds
// (`request.pick`), keyed by the match seed and the seat. So the game's dice
// are untouched by how a seat decides, the same seed always gives the same
// match, and a match resumed from a snapshot or forked from a log plays on
// with the streams where they stood.

import { exp } from '../lib/math.ts';
import { CompileError, type BehaviorSpec, type CompileIssue, type SelectSpec } from '../compile/program.ts';
import type { Behaviors } from '../compile/behaviors.ts';
import type { SeatChoice } from './match.ts';
import { chooseRequestValues, scoreRequest, type HostFactory, type Seat, type SeatRequest } from './request.ts';
import { stepCount, stepValue } from './range.ts';
import type { Scenario } from './scenario.ts';

/** Picks uniformly among the legal intents. */
export class RandomSeat implements Seat {
  readonly name = 'random';
  choose(request: SeatRequest): SeatChoice {
    const index = request.pick(request.options.length);
    const option = request.options[index];
    if (!option.ranges) return index;
    const values: Record<string, number> = {};
    for (const [name, spec] of Object.entries(option.ranges)) {
      if (spec.step !== undefined) {
        values[name] = stepValue(spec, request.pick(stepCount(spec)));
      } else {
        values[name] = spec.min + (request.pick(1001) / 1000) * (spec.max - spec.min);
      }
    }
    return { index, values };
  }
}

/** The most one option may weigh in a weighted draw. */
const MAX_WEIGHT = 1_000_000;

/**
 * The options a behavior's `select` chooses among, each with its share of the draw. A score that is not a number is
 * left out; when none is one, the options are all as good as each other. Weights are whole numbers, so that every
 * engine draws alike. Under `best` these are the top options, in order.
 */
export function selectionWeights(select: SelectSpec, scores: readonly number[]): { index: number; weight: number }[] {
  const all = scores.map((score, index) => ({ score, index }));
  const numbers = all.filter(({ score }) => !Number.isNaN(score));
  const valid = numbers.length > 0 ? numbers : all.map(({ index }) => ({ score: 0, index }));
  const best = valid.reduce((max, { score }) => Math.max(max, score), -Infinity);
  if (select.mode === 'best') return valid.filter(({ score }) => score === best).map(({ index }) => ({ index, weight: 1 }));
  // An infinite best has no distance from itself, so scores are compared before they are subtracted.
  const kept = valid.sort((a, b) => (a.score === b.score ? a.index - b.index : a.score > b.score ? -1 : 1)).slice(0, select.top);
  // Small enough that the weights add up to a number `pick` can draw under.
  const most = Math.min(MAX_WEIGHT, Math.floor((2 ** 31 - 1) / kept.length));
  return kept.map(({ score, index }) => ({ index, weight: Math.round(exp(score === best ? 0 : (score - best) / select.temperature) * most) }));
}

/** The option a behavior's `select` takes from `scores`, with `pick` drawing from the seat's stream. */
function selectOption(select: SelectSpec, scores: readonly number[], pick: (count: number) => number): number {
  const kept = selectionWeights(select, scores);
  if (select.mode === 'best') return kept[kept.length === 1 ? 0 : pick(kept.length)].index;
  let drawn = pick(kept.reduce((total, { weight }) => total + weight, 0));
  return kept.find(({ weight }) => (drawn -= weight) < 0)!.index;
}

/**
 * Utility scoring: takes an option by the behavior's scores, as its `select` says: the highest, breaking ties at
 * random, or a weighted draw. It works the behavior out on
 * the request's evidence, entities, map and options alone, and keeps nothing between requests.
 */
export class UtilitySeat implements Seat {
  readonly behavior: BehaviorSpec;
  readonly name: string;
  readonly #host?: HostFactory;
  /** `host` is the engine's own geometry, called with the map a request shows. Absent: the reference grid host. */
  constructor(behavior: BehaviorSpec, options: { host?: HostFactory } = {}) {
    this.behavior = behavior;
    this.name = behavior.name;
    this.#host = options.host;
  }
  choose(request: SeatRequest): SeatChoice {
    // One decision: its scores and its values predict the same agents.
    const predictions = new Map();
    const scores = scoreRequest(this.behavior, request, this.#host, predictions);
    const index = selectOption(this.behavior.select, scores, request.pick);
    if (!request.options[index].ranges) return index;
    return { index, values: chooseRequestValues(this.behavior, request, index, this.#host, predictions) };
  }
}

/** A person or a program that decides from the request: a manual UI hands it the request and returns the choice. */
export class ManualSeat implements Seat {
  readonly name = 'manual';
  readonly decide: (request: SeatRequest) => SeatChoice;
  constructor(decide: (request: SeatRequest) => SeatChoice) {
    this.decide = decide;
  }
  choose(request: SeatRequest): SeatChoice {
    return this.decide(request);
  }
}

/**
 * A driver for every seat of a scenario. A seat plays the behavior `bind`
 * gives it, else the one the scenario names, else at random. `bind` is the
 * run's own choice: it is how one scenario is played by different behaviors
 * without editing it. An unknown behavior is refused.
 */
export function bindSeats(scenario: Scenario, behaviors: Behaviors, bind: Record<string, string | Seat> = {}): Record<string, Seat> {
  const issues: CompileIssue[] = [];
  for (const seat of Object.keys(bind)) {
    if (!(seat in scenario.doc.seats)) issues.push({ code: 'unknown', path: `bind.${seat}`, message: `"${seat}" is not a seat in this scenario` });
  }
  const seats = Object.fromEntries(Object.entries(scenario.doc.seats).map(([id, spec]): [string, Seat] => {
    const chosen = bind[id] ?? spec.behavior;
    if (chosen === undefined) return [id, new RandomSeat()];
    if (typeof chosen !== 'string') return [id, chosen];
    const behavior = behaviors.byName.get(chosen);
    if (!behavior) issues.push({ code: 'unknown', path: id in bind ? `bind.${id}` : `scenario.seats.${id}.behavior`, message: `unknown behavior "${chosen}"` });
    return [id, behavior ? new UtilitySeat(behavior, { host: scenario.host }) : new RandomSeat()];
  }));
  if (issues.length > 0) throw new CompileError(issues);
  return seats;
}
