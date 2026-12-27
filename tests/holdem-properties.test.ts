// The hold 'em behaviors held to docs/decisions.md "What scoring is held to", over seeds 1 to 40, each profile in each
// chair in turn.

import { describe, expect, it } from 'vitest';
import { analyzeMatches, bindSeats, compileBehaviors, Match, type AnalyzedMatch, type BehaviorSetDoc, type Registry } from '../src/index.ts';
import { loadRuleset, readYaml } from '../src/load.ts';
import { compileWith, loadScenario } from './helpers.ts';
import { addCounts, briers, countIntents, distances, faults, frequency, gapOf, LIMITS, noDraws, playCounting, SEEDS, type Counts } from './properties.ts';

const CHAIRS = ['north', 'east', 'south', 'west'];
const sets = [readYaml('rulesets/holdem/behaviors/default.yaml') as BehaviorSetDoc];
/** The shipped table, with `roles` in its chairs, moved on by one for each seed. `change` may alter a player's fields. */
function seat(registry: Registry, seed: number, roles: string[], behavior: (role: string) => string, change: (role: string) => Record<string, unknown> = () => ({})) {
  const doc = structuredClone(readYaml('rulesets/holdem/scenarios/four-handed.yaml')) as any;
  const role = Object.fromEntries(CHAIRS.map((chair, at) => [chair, roles[(at + seed) % roles.length]]));
  doc.seats = Object.fromEntries(CHAIRS.map((chair) => [chair, { behavior: behavior(role[chair]) }]));
  for (const { fields } of doc.entities) Object.assign(fields, change(role[fields.seat]));
  return { role, scenario: loadScenario(registry, doc) };
}

describe('the hold \'em behaviors', () => {
  const registry = loadRuleset('holdem');
  const behaviors = compileBehaviors(registry, sets);
  const PROFILES = ['shark', 'station', 'maniac'];
  const suite: AnalyzedMatch[] = [];
  const draws = noDraws();
  const profiles = new Map<string, Counts>(PROFILES.map((name) => [name, {}]));

  it('play each seed to its end', () => {
    for (const seed of SEEDS) {
      const { role, scenario } = seat(registry, seed, PROFILES, (name) => name);
      const match = playCounting(registry, scenario, behaviors, seed, draws);
      expect(match.log.at(-1)).toMatchObject({ t: 'end' });
      for (const name of PROFILES) addCounts(profiles.get(name)!, countIntents(match, (chair) => role[chair] === name));
      suite.push(match);
    }
  });

  it('choose a lower-scored option less often, where they draw', () => {
    expect(draws.pairs).toBeGreaterThan(1000);
    expect(gapOf(draws)).toBeGreaterThanOrEqual(LIMITS.gap);
    // It holds of the second and the third too, not of the first alone.
    expect(draws.ranks.length).toBe(2);
    for (const { higher, lower } of draws.ranks) expect(lower).toBeLessThan(higher);
  });

  it('do different things', () => {
    expect(distances(profiles).filter(({ apart }) => apart < LIMITS.apart)).toEqual([]);
  });

  it('do what their descriptions say', () => {
    const [shark, station, maniac] = PROFILES.map((name) => profiles.get(name)!);
    // The shark is tight, and the station all but never folds.
    expect(frequency(shark, 'fold')).toBeGreaterThan(frequency(maniac, 'fold'));
    expect(frequency(shark, 'fold')).toBeGreaterThan(frequency(station, 'fold') + 0.1);
    // The station calls.
    expect(frequency(station, 'call')).toBeGreaterThan(frequency(shark, 'call') + 0.1);
    expect(frequency(station, 'call')).toBeGreaterThan(frequency(maniac, 'call'));
    // The maniac raises.
    expect(frequency(maniac, 'raise', 'allIn')).toBeGreaterThan(frequency(shark, 'raise', 'allIn') + 0.1);
    expect(frequency(maniac, 'raise', 'allIn')).toBeGreaterThan(frequency(station, 'raise', 'allIn') + 0.1);
  });

  it('weigh every term, and none decides an intent alone', () => {
    const { dominance } = analyzeMatches(registry, suite, behaviors);
    expect(dominance.length).toBeGreaterThan(0);
    expect(faults(dominance)).toEqual({ dominant: [], idle: [] });
  });

  it('predict the others better when they are told what those did', () => {
    // The shipped rules tell every player of each action. Here one who isn't `attentive` misses them all.
    const rules = structuredClone(readYaml('rulesets/holdem/ruleset.yaml')) as any;
    rules.kinds.player.fields.attentive = { type: 'bool', default: true };
    rules.uses.find((use: any) => use.pattern === 'bettingRound').with.tell = 'tellAttentive';
    rules.procedures.tellAttentive = {
      params: { by: 'player', did: 'action', at: 'int' },
      do: [{ each: 'watcher', in: 'all.player.filter(p, p.id != by.id && p.attentive)', do: [{ call: 'actedTo', with: { to: 'watcher', who: 'by.id', did: 'did', at: 'at' } }] }],
    };
    const told = compileWith(rules);
    const players = compileBehaviors(told, sets);
    const roles = new Map<unknown, Record<string, string>>();
    const matches = SEEDS.map((seed) => {
      const { role, scenario } = seat(told, seed, ['attentive', 'inattentive', 'station', 'maniac'],
        (name) => (name.endsWith('attentive') ? 'shark' : name), (name) => ({ attentive: name !== 'inattentive' }));
      roles.set(scenario, role);
      return { scenario, log: new Match(told, scenario, seed).run(bindSeats(scenario, players)).log };
    });
    const { attentive, inattentive } = briers(told, matches, players, (agent, scenario) => roles.get(scenario)![agent.slice('p-'.length)]);
    expect(Math.min(attentive.predictions, inattentive.predictions)).toBeGreaterThan(200);
    expect(attentive.brier).toBeLessThanOrEqual(inattentive.brier - LIMITS.brier);
  });
});
