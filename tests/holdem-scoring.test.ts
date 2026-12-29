// Hold 'em's players: what they are told of the others, how they read their own hand, and whether the settings of
// each profile show in what it does.

import { describe, expect, it } from 'vitest';
import { analyzeMatches, bindSeats, compileBehaviors, Match, type AnalyzedMatch } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readYaml } from '../src/load.ts';
import { choose, loadScenario } from './helpers.ts';

const registry = loadRuleset('holdem');
const scenario = loadScenarioFile(registry, 'holdem', 'four-handed');
const defaults = () => readYaml('rulesets/holdem/behaviors/default.yaml');
const behaviors = compileBehaviors(registry, [defaults()]);
const OPPONENTS = ['p-north', 'p-south', 'p-west'];

describe('what a player is told of the others', () => {
  const acted = (match: Match, id: string) => match.experience(id).recall.acted ?? [];

  it('tells every other player each action, and keeps it past the hand', () => {
    const match = new Match(registry, scenario, 1);
    choose(match, 'west', 'fold');
    choose(match, 'north', 'fold');
    choose(match, 'east', 'fold');
    match.advance();
    expect(match.state.game.hand).toBe(2);
    expect(acted(match, 'p-south').map((r: any) => r.fields)).toEqual([
      { who: 'p-west', did: 'fold', at: 1 }, { who: 'p-north', did: 'fold', at: 1 }, { who: 'p-east', did: 'fold', at: 1 },
    ]);
    // No one is told their own.
    expect(acted(match, 'p-west').map((r: any) => r.fields.who)).toEqual(['p-north', 'p-east']);
  });
});

/** The reading of a hand the behaviors make, worked out here independently. */
function reading(hole: number[], board: number[]): number {
  const rank = (c: number) => Math.floor(c / 4) + 2;
  const all = [...hole, ...board];
  const count = (r: number) => all.filter((c) => rank(c) === r).length;
  const ranks = Array.from({ length: 13 }, (_, i) => i + 2);
  const [hi, lo] = [Math.max(...hole.map(rank)), Math.min(...hole.map(rank))];
  if (board.length === 0) {
    if (hi === lo) return Math.min(100, 50 + hi * 3);
    return hi * 3 + lo * 2 - 8 + (hole[0] % 4 === hole[1] % 4 ? 6 : 0) + (hi - lo === 1 ? 3 : 0);
  }
  const straight = (cards: number[]) => Array.from({ length: 10 }, (_, i) => i + 5)
    .some((top) => [0, 1, 2, 3, 4].every((k) => cards.some((c) => rank(c) === (top - k === 1 ? 14 : top - k))));
  const suit = (s: number) => all.filter((c) => c % 4 === s);
  const flush = [0, 1, 2, 3].some((s) => suit(s).length >= 5);
  const most = Math.max(...ranks.map(count));
  const pairs = ranks.filter((r) => count(r) >= 2);
  const category = [0, 1, 2, 3].some((s) => straight(suit(s))) ? 8 : most === 4 ? 7 : most === 3 && pairs.length >= 2 ? 6
    : flush ? 5 : straight(all) ? 4 : most === 3 ? 3 : pairs.length >= 2 ? 2 : pairs.length === 1 ? 1 : 0;
  const mine = hole.some((c) => count(rank(c)) >= 2);
  if (category >= 4) return 88 + category;
  if (category === 3) return mine ? 85 : 40;
  if (category === 2) return mine ? 72 : 30;
  if (category === 1) return !mine ? 22 : Math.max(...pairs) >= Math.max(...board.map(rank)) ? 62 : 45;
  return 10 + (hi >= 13 ? 6 : 0) + (board.length < 5 && hole.some((c) => suit(c % 4).length === 4) ? 14 : 0);
}

describe('the reading of a hand', () => {
  it('is worked out by the behavior from what the player was told', () => {
    const probe = { format: 5, behaviorSet: { id: 'probe' }, ruleset: (defaults() as any).ruleset,
      behaviors: { probe: { intents: { fold: 'strength()', check: 'strength()' } } } };
    const probes = compileBehaviors(registry, [defaults(), probe]);
    let read = 0;
    const streets = new Set<number>();
    for (let seed = 1; seed <= 3; seed++) {
      const match = new Match(registry, scenario, seed);
      for (let decision = match.advance(); decision && read < 900; decision = match.advance()) {
        const { reports } = match.experience(decision.agent);
        const hole = (reports.hole[0] as any).fields.cards as number[];
        const board = ((reports.board?.[0] as any)?.fields.cards ?? []) as number[];
        streets.add(board.length);
        const option = match.explainChoice(probes.byName.get('probe')!).options.find((o) => o.intent === 'fold' || o.intent === 'check')!;
        expect(option.score, `hole ${hole}, board ${board}`).toBe(reading(hole, board));
        read += 1;
        const at = decision.options.findIndex((o) => o.intent === 'call' || o.intent === 'check');
        match.submit(Math.max(at, 0));
      }
    }
    expect([...streets].sort()).toEqual([0, 3, 4, 5]);
  });

  it('is no longer a number the ruleset has', () => {
    expect(registry.kinds.get('player')!.derived.has('strength')).toBe(false);
    expect(registry.reports.has('strength')).toBe(false);
  });
});

describe('the profiles', () => {
  const SEEDS = 10;
  const names = ['shark', 'station', 'maniac'];
  // Each profile takes each chair in turn, so that no frequency is the chair's doing.
  const suite: AnalyzedMatch[] = [];
  const counts = new Map<string, Map<string, number>>();
  // What the shark does with a strong hand when it may call or raise.
  const strong = { fold: 0, call: 0, raise: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const binding: Record<string, string> = {};
    ['north', 'east', 'south', 'west'].forEach((seat, chair) => { binding[seat] = names[(chair + seed) % names.length]; });
    const doc = readYaml('rulesets/holdem/scenarios/four-handed.yaml') as any;
    doc.seats = Object.fromEntries(Object.entries(binding).map(([seat, behavior]) => [seat, { behavior }]));
    const table = loadScenario(registry, doc);
    const match = new Match(registry, table, seed);
    const seats = bindSeats(table, behaviors);
    for (let decision = match.advance(); decision; decision = match.advance()) {
      const choice = seats[decision.seat].choose(match.request()!);
      const { index, values } = typeof choice === 'number' ? { index: choice, values: undefined } : choice;
      const offered = decision.options.map((o) => o.intent);
      if (binding[decision.seat] === 'shark' && offered.includes('call') && offered.includes('raise')) {
        const { reports } = match.experience(decision.agent);
        const cards = (report: string) => ((reports[report]?.[0] as any)?.fields.cards ?? []) as number[];
        if (reading(cards('hole'), cards('board')) >= 60) strong[offered[index] as keyof typeof strong] += 1;
      }
      match.submit(index, values);
    }
    suite.push({ scenario: table, log: match.log });
    for (const event of match.log) {
      if (event.t !== 'intent') continue;
      const name = binding[event.seat];
      const of = counts.get(name) ?? new Map<string, number>();
      counts.set(name, of.set(event.intent, (of.get(event.intent) ?? 0) + 1));
    }
  }
  const often = (name: string, ...intents: string[]) => {
    const of = counts.get(name)!;
    const total = [...of.values()].reduce((a, b) => a + b, 0);
    return intents.reduce((sum, intent) => sum + (of.get(intent) ?? 0), 0) / total;
  };

  it('plays as each profile says it does', () => {
    // The shark is tight: it folds more than the station, which all but never does.
    expect(often('shark', 'fold')).toBeGreaterThan(often('station', 'fold') + 0.1);
    // The station calls more than either.
    expect(often('station', 'call')).toBeGreaterThan(often('shark', 'call') + 0.1);
    expect(often('station', 'call')).toBeGreaterThan(often('maniac', 'call'));
    // The maniac raises more than either.
    expect(often('maniac', 'raise', 'allIn')).toBeGreaterThan(often('shark', 'raise', 'allIn') + 0.1);
    expect(often('maniac', 'raise', 'allIn')).toBeGreaterThan(often('station', 'raise', 'allIn') + 0.1);
  });

  it('has the shark raise a bet with a strong hand more often than it only calls', () => {
    expect(strong.raise).toBeGreaterThan(strong.call);
    expect(strong.fold).toBe(0);
  });

  it('has no term that is ignored or decides an intent alone', () => {
    const { ignored, dominance, prediction } = analyzeMatches(registry, suite, behaviors);
    expect(ignored).toEqual([]);
    expect(new Set(dominance.map((d) => `${d.behavior}.${d.intent}`)))
      .toEqual(new Set(['shark.fold', 'shark.call', 'shark.raise', 'maniac.fold', 'maniac.raise']));
    for (const term of dominance) {
      const name = `${term.behavior}.${term.intent}.${term.term}`;
      expect(term.varianceShare, name).toBeLessThanOrEqual(0.9);
      expect(term.varianceShare, name).toBeGreaterThan(0);
    }
    expect(prediction.length).toBeGreaterThan(0);
  });

  it('uses memory that decays, and predicts what opponents will bet', () => {
    const sharks = behaviors.byName.get('shark')!;
    expect(sharks.memory?.decay).toBeDefined();
    const match = new Match(registry, scenario, 1);
    choose(match, 'west', 'raise', { to: 60 });
    choose(match, 'north', 'call');
    match.advance();
    const asked = match.explainChoice(sharks).predictions;
    expect(asked.some((p) => OPPONENTS.includes(p.target) && p.intent === 'raise')).toBe(true);
  });
});
