// Seat drivers for headless play. A driver keeps no state of its own: when
// it needs chance it draws from its seat's stream, which the match holds
// (`request.pick`), keyed by the match seed and the seat. So the game's dice
// are untouched by how a seat decides, the same seed always gives the same
// match, and a match resumed from a snapshot or forked from a log plays on
// with the streams where they stood.

import { CompileError, type BehaviorSpec, type CompileIssue } from '../compile/program.ts';
import type { Behaviors } from '../compile/behaviors.ts';
import type { Option, Seat, SeatChoice, SeatRequest } from './match.ts';
import { chooseRequestValues, scoreRequest, type EvidenceRequest, type EvidenceSeat } from './request.ts';
import { stepCount, stepValue } from './range.ts';
import type { Scenario } from './scenario.ts';

/** Picks uniformly among the legal intents. */
export class RandomSeat implements Seat, EvidenceSeat {
  readonly name = 'random';
  /** It needs the options and the draws, so it plays a format 3 request and a format 4 one alike. */
  choose(request: { readonly options: readonly Option[]; pick(count: number): number }): SeatChoice {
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

/** Utility scoring: takes the option a behavior scores highest, breaking ties at random. */
export class UtilitySeat implements Seat {
  readonly behavior: BehaviorSpec;
  readonly name: string;
  constructor(behavior: BehaviorSpec) {
    this.behavior = behavior;
    this.name = behavior.name;
  }
  choose(request: SeatRequest): SeatChoice {
    const scores = request.scores(this.behavior);
    const valid = scores.filter((score) => !Number.isNaN(score));
    const top = valid.length === 0
      ? scores.map((_, index) => index)
      : (() => {
          const best = Math.max(...valid);
          return scores.flatMap((score, index) => (score === best ? [index] : []));
        })();
    const index = top.length === 1 ? top[0] : top[request.pick(top.length)];
    const option = request.options[index];
    if (!option.ranges) return index;
    const values = request.chooseParams(this.behavior, index);
    return { index, values };
  }
}

/**
 * Utility scoring from a format 4 request: it works the behavior out on the request's evidence, entities, map and
 * options alone, and keeps nothing between requests. Internal until the cutover.
 */
export class EvidenceUtilitySeat implements EvidenceSeat {
  readonly behavior: BehaviorSpec;
  readonly name: string;
  constructor(behavior: BehaviorSpec) {
    this.behavior = behavior;
    this.name = behavior.name;
  }
  choose(request: EvidenceRequest): SeatChoice {
    const scores = scoreRequest(this.behavior, request);
    const valid = scores.filter((score) => !Number.isNaN(score));
    const top = valid.length === 0
      ? scores.map((_, index) => index)
      : (() => {
          const best = Math.max(...valid);
          return scores.flatMap((score, index) => (score === best ? [index] : []));
        })();
    const index = top.length === 1 ? top[0] : top[request.pick(top.length)];
    if (!request.options[index].ranges) return index;
    return { index, values: chooseRequestValues(this.behavior, request, index) };
  }
}

/** A person or a program that decides from the request: a manual UI hands it the request and returns the choice. */
export class ManualSeat implements EvidenceSeat {
  readonly name = 'manual';
  readonly decide: (request: EvidenceRequest) => SeatChoice;
  constructor(decide: (request: EvidenceRequest) => SeatChoice) {
    this.decide = decide;
  }
  choose(request: EvidenceRequest): SeatChoice {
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
    return [id, behavior ? new UtilitySeat(behavior) : new RandomSeat()];
  }));
  if (issues.length > 0) throw new CompileError(issues);
  return seats;
}
