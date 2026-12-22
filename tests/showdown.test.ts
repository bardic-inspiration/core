// Phase 3 of plan #103, end to end on one ruleset: a showdown reveals the live hands, awards the pot and hides
// them again with no choice between, and game time, validation, exits and observation each move on their own.
// Two runs that differ only in a folded hand give the observer the same inputs, errors and evaluations, while
// the privileged trace names the cause in each.

import { describe, expect, it } from 'vitest';
import { compileBehaviors, loadScenario, Match, RuleError, type Registry } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

const kit4 = { ...structuredClone(standardKit), format: 4 };

/** `b` folds or stays in; the folded hand is never shown. `forget` hides the shown cards from recall too. */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'showdown', version: '1.0.0' },
    globals: { pot: { type: 'int', default: 4 }, won: { type: 'int', default: 0 }, clock: { type: 'int', default: 0 }, checked: { type: 'int', default: 0 } },
    kinds: {
      player: { agent: { seat: 'owner' }, fields: { owner: 'seat' } },
      hand: {
        fields: { name: 'string', card: 'int', folded: { type: 'bool', default: false } },
        checks: [{ that: 'self.card >= 0', message: 'a card is never negative' }],
      },
    },
    reports: { shown: { fields: { card: 'int' } } },
    intents: {
      bet: { actor: 'player', effects: [{ set: { 'game.pot': 'game.pot + 1' } }] },
      wait: { actor: 'player', effects: [] },
    },
    flow: [
      { prompt: { agent: 'all.player[0]', offer: ['bet', 'wait'] } },
      // The showdown: reveal, award, conceal, with no prompt between.
      { each: 'h', in: 'all.hand.filter(h, !h.folded)', do: [{ each: 'p', in: 'all.player', do: [{ observe: { to: 'p', report: 'shown', key: 'h.name', with: { card: 'h.card' } } }] }] },
      { set: { 'game.won': 'game.pot', 'game.pot': '0' } },
      { each: 'p', in: 'all.player', do: [{ withdraw: { to: 'p', report: 'shown' } }] },
      { evaluateEnd: 'showdown' },
      // Time moves in private, and nothing is observed of it.
      { set: { 'game.clock': 'game.clock + 1' } },
      { validate: true },
      { set: { 'game.checked': '1' } },
      { prompt: { agent: 'all.player[0]', offer: ['bet', 'wait'] } },
    ],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileFormat4({ kit: kit4, base: ruleset(change), extensions: [] });
/** `folded` is b's hand when it folds, which no one is shown. */
const start = (registry: Registry, folded: number | null, end: any[] = []): Match => new Match(registry, loadScenario(registry, {
  format: 4, scenario: { id: 'one' }, ruleset: { id: 'showdown', version: '1.0.0' }, seats: { a: {}, b: {} },
  entities: [
    { id: 'pa', kind: 'player', fields: { owner: 'a' } },
    { id: 'pb', kind: 'player', fields: { owner: 'b' } },
    { id: 'ha', kind: 'hand', fields: { name: 'a', card: 7 } },
    { id: 'hb', kind: 'hand', fields: { name: 'b', card: folded ?? 5, folded: folded !== null } },
  ],
  end: [...end, { when: 'false', outcome: {} }],
} as any), 'seed');
const behaviors = (registry: Registry) => compileBehaviors(registry, {
  format: 4, behaviorSet: { id: 'b' }, ruleset: { id: 'showdown', version: '1.0.0' },
  behaviors: { eager: { scores: { bet: 'reports.shown.size() + recall.shown.map(r, r.fields.card).sum()', wait: '1' } } },
}).byName.get('eager')!;
const errorOf = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    return `${(error as RuleError).code}: ${(error as Error).message}`;
  }
  return '';
};
const types = (match: Match) => match.log.map((entry) => entry.t);

describe('a showdown', () => {
  it('reveals before it conceals with no choice between, and current evidence keeps nothing after', () => {
    const registry = compile();
    const match = start(registry, null);
    match.advance();
    match.submit(0);
    match.advance();
    const after = types(match).slice(types(match).indexOf('intent'));
    expect(after.filter((t) => t === 'intent')).toHaveLength(1);
    expect(after.indexOf('observe')).toBeLessThan(after.indexOf('withdraw'));
    const shown = match.log.filter((entry) => entry.t === 'observe');
    expect(shown.map((entry: any) => [entry.agent, entry.key, entry.fields.card])).toEqual([['pa', 'a', 7], ['pb', 'a', 7], ['pa', 'b', 5], ['pb', 'b', 5]]);
    expect(match.experience('pa').reports.shown).toEqual([]);
    expect(match.experience('pa').recall.shown.map((r) => [r.key, r.fields.card])).toEqual([['a', 7], ['b', 5]]);
  });

  it('forgets the shown cards when the rules say so', () => {
    const registry = compile((doc) => {
      doc.flow.splice(4, 0, { each: 'p', in: 'all.player', do: [{ forget: { to: 'p', report: 'shown', key: "'a'" } }, { forget: { to: 'p', report: 'shown', key: "'b'" } }] });
    });
    const match = start(registry, null);
    match.advance();
    match.submit(0);
    match.advance();
    expect(match.experience('pa').recall.shown).toEqual([]);
  });

  it('ends at the reveal, without waiting for another decision', () => {
    const registry = compile();
    const match = start(registry, null, [{ at: 'showdown', when: 'game.won > 0', outcome: { result: "'awarded'" } }]);
    match.advance();
    match.submit(0);
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'awarded' });
    expect(types(match).slice(-3)).toEqual(['withdraw', 'withdraw', 'end']);
    expect(match.state.game).toMatchObject({ won: 5, clock: 0, checked: 0 });
  });

  it('moves game time, validation, exits and observation each on their own', () => {
    const registry = compile();
    const match = start(registry, null);
    match.advance();
    match.submit(1);
    match.advance();
    // Observation advanced no clock; the clock's write delivered nothing; validation ended nothing; the exit checked nothing.
    const log = match.log;
    const clock = log.findIndex((entry: any) => entry.t === 'global' && entry.name === 'clock');
    expect(log.slice(0, clock).filter((entry: any) => entry.t === 'global' && entry.name === 'clock')).toHaveLength(0);
    expect(log.slice(clock).some((entry) => entry.t === 'observe' || entry.t === 'withdraw')).toBe(false);
    expect(match.state.game).toMatchObject({ clock: 1, checked: 1 });
    expect(match.outcome).toBeNull();
    // A hand that fails its check stops play at `validate`, after the exit and the clock, and play stays stopped.
    const broken = compile((doc) => { doc.flow.splice(5, 0, { set: { 'game.clock': 'game.clock + 1' } }, { each: 'h', in: 'all.hand', do: [{ set: { 'h.card': '-1' } }] }); });
    const stopped = start(broken, null, [{ at: 'showdown', when: 'false', outcome: {} }]);
    stopped.advance();
    stopped.submit(1);
    const error = errorOf(() => stopped.advance());
    expect(error).toMatch(/validate failed kind checks: ha: a card is never negative; hb: a card is never negative/);
    expect(stopped.state.game).toMatchObject({ clock: 2, checked: 0 });
    expect(errorOf(() => stopped.advance())).toBe(error);
    expect(stopped.state.game.checked).toBe(0);
  });
});

describe('two runs that differ in a folded hand', () => {
  const run = (folded: number) => {
    const registry = compile();
    const eager = behaviors(registry);
    const match = start(registry, folded);
    const seen: CapturedDecision[] = [];
    const errors: string[] = [];
    for (let i = 0; i < 2; i++) {
      match.advance();
      seen.push(captureDecision(match, eager));
      errors.push(errorOf(() => match.submit(9)), errorOf(() => match.submit(0, { by: 1 })));
      match.submit(0);
    }
    return { match, seen, errors };
  };

  it('give the observer the same inputs, errors and evaluations, and the trace names each cause', () => {
    const [low, high] = [run(2), run(9)];
    expect(firstDifference(low.seen, high.seen)).toBeNull();
    expect(low.seen[1].scores).toEqual([7, 1]);
    expect(low.errors).toEqual(high.errors);
    expect(low.errors.every((error) => error !== '')).toBe(true);
    expect(low.match.experience('pa')).toEqual(high.match.experience('pa'));
    // The privileged trace: the runs differ in the scenario and the folded hand alone, and it says what each hand was.
    const differ = low.match.log.flatMap((entry, i) => (JSON.stringify(entry) === JSON.stringify(high.match.log[i]) ? [] : [i]));
    expect(differ).toHaveLength(2);
    expect(low.match.log[0]).toEqual({ ...high.match.log[0], scenarioHash: (low.match.log[0] as { scenarioHash: string }).scenarioHash });
    expect([low.match.log[differ[1]], high.match.log[differ[1]]]).toMatchObject([
      { t: 'create', id: 'hb', fields: { card: 2, folded: true } },
      { t: 'create', id: 'hb', fields: { card: 9, folded: true } },
    ]);
    expect(low.match.log).toHaveLength(high.match.log.length);
  });
});
