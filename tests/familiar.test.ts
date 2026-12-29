// Control (docs/decisions.md "Who is behind a seat"): a wizard and its familiar share a seat, and a scout is driven by two
// different strategies. A test-only ruleset, played whole. What the familiar sees reaches the wizard only through the
// rule that conveys it; the familiar's evidence goes with it to another seat; and a driver that is swapped changes the
// choices and nothing it was given (INV-6).
//
// Builds on tests/agents.test.ts "agents that share a seat" (one pair of runs through a change of seat and a warning)
// and tests/request.test.ts "what a seat shared by two agents is given". Here the pairs run whole matches with
// drivers, and each has a control that shows the secret differs or the rules reveal it.

import { describe, expect, it } from 'vitest';
import {
  bindSeats, compile, compileBehaviors, fork, loadScenario, Match, replay, type Registry, type SeatRequest,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { entriesOf } from './helpers.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

// ── The wizard and the familiar ────────────────────────────────────────────

/**
 * The wizard and its familiar are both seat `a`. Only the familiar is told where the trap is (`sight`, with its
 * route), when there is one. `warn` tells the wizard that there is a trap; `betray` is the same warning with the
 * route in it, which only a control offers. `leave` gives the familiar to seat `b`.
 */
const watching = (leaky = false): any => ({
  format: 5,
  ruleset: { id: 'familiar', version: '1.0.0' },
  kinds: {
    seer: { agent: { seat: 'owner' }, fields: { owner: 'seat' } },
    trap: { fields: { route: 'string' } },
  },
  reports: { sight: { fields: { route: 'string' } }, warning: { fields: leaky ? { route: 'string' } : {} } },
  intents: {
    wait: { actor: 'seer', effects: [] },
    warn: {
      actor: 'seer',
      gate: 'reports.sight.size() > 0',
      effects: [{
        each: 'w', in: "all.seer.filter(s, s.id == 'wizard')",
        do: [{ observe: { to: 'w', report: 'warning', key: "'trap'", with: leaky ? { route: 'all.trap[0].route' } : {} } }],
      }],
    },
    leave: { actor: 'seer', effects: [{ set: { 'actor.owner': "'b'" } }] },
  },
  flow: [
    { each: 't', in: "all.seer.filter(s, s.id == 'familiar')", do: [{ each: 'x', in: 'all.trap', do: [{ observe: { to: 't', report: 'sight', key: "'trap'", with: { route: 'x.route' } } }] }] },
    { while: 'true', do: [{ each: 't', in: 'all.seer', do: [{ prompt: { agent: 't', offer: ['wait', 'warn', 'leave'] } }] }] },
  ],
});

const behaviorsDoc = {
  format: 5, behaviorSet: { id: 'default' }, ruleset: { id: 'familiar', version: '1.0.0' },
  behaviors: { idle: { intents: { wait: 1 } }, tell: { intents: { warn: 5, wait: 1 } }, go: { intents: { leave: 5, wait: 1 } } },
};

const setup = (leaky = false) => {
  const registry: Registry = compile({ kit: standardKit, base: watching(leaky), extensions: [] });
  return { registry, behaviors: compileBehaviors(registry, [behaviorsDoc as never]) };
};

type Plan = Record<string, string>;
/** A trap on `route`, or none. */
const scenarioFor = (registry: Registry, route?: string) => loadScenario(registry, {
  format: 5, scenario: { id: 'patrol' }, ruleset: { id: 'familiar', version: '1.0.0' },
  seats: { a: {}, b: {} },
  entities: [
    { id: 'wizard', kind: 'seer', fields: { owner: 'a' } },
    { id: 'familiar', kind: 'seer', fields: { owner: 'a' } },
    ...(route ? [{ id: 'trap', kind: 'trap', fields: { route } }] : []),
  ],
  end: [],
} as any);

interface Prompt { agent: string; seat: string; captured: CapturedDecision }

/**
 * Plays `rounds` decisions. `plan` names, by agent, the intent that agent takes when it is offered it, and
 * `wait` otherwise. Each prompt is captured as its driver was given it.
 */
function patrol(route: string | undefined, plan: Plan, options: { leaky?: boolean; decisions?: number } = {}) {
  const { registry } = setup(options.leaky);
  const scenario = scenarioFor(registry, route);
  const match = new Match(registry, scenario, 5);
  const prompts: Prompt[] = [];
  const limit = options.decisions ?? 6;
  while (prompts.length < limit) {
    const decision = match.advance()!;
    prompts.push({ agent: decision.agent, seat: decision.seat, captured: captureDecision(match) });
    const wanted = plan[decision.agent];
    match.choose({ intent: wanted && decision.options.some((option) => option.intent === wanted) ? wanted : 'wait' });
  }
  return { match, prompts, registry, scenario };
}

/** The prompts of one agent, in order. */
const of = (prompts: Prompt[], agent: string): CapturedDecision[] => prompts.filter((prompt) => prompt.agent === agent).map((prompt) => prompt.captured);
const request = (captured: CapturedDecision) => captured.request as any;

describe('a warning from the familiar', () => {
  const warned = { familiar: 'warn' };

  it('tells the wizard there is a trap, and the same whatever the route is', () => {
    const door = patrol('door', warned);
    const stairs = patrol('stairs', warned);
    // The control: the worlds differ, and so does what the familiar is told.
    expect((door.match.state.entities.trap as any).fields.route).toBe('door');
    expect((stairs.match.state.entities.trap as any).fields.route).toBe('stairs');
    expect(firstDifference(of(door.prompts, 'familiar'), of(stairs.prompts, 'familiar'))?.path)
      .toEqual(['request', 'recall', 'sight', 0, 'fields', 'route']);
    // The wizard's requests are equal at every prompt: before the warning and after it.
    const wizard = (run: typeof door) => of(run.prompts, 'wizard');
    expect(wizard(door).length).toBeGreaterThanOrEqual(2);
    expect(firstDifference(wizard(door), wizard(stairs))).toBeNull();
    expect(request(wizard(door).at(-1)!).reports.warning).toEqual([{ key: 'trap', fields: {} }]);
    expect(request(wizard(door).at(-1)!).reports.sight).toEqual([]);
    expect(JSON.stringify(wizard(door))).not.toMatch(/door|stairs/);
  });

  it('is the only thing that changes what the wizard is given, between a trap and none', () => {
    const trap = patrol('door', warned);
    const none = patrol(undefined, warned);
    const wizard = (run: typeof trap) => of(run.prompts, 'wizard');
    // Before the warning the wizard's request is the same, whether or not there is a trap.
    expect(firstDifference(wizard(trap).slice(0, 1), wizard(none).slice(0, 1))).toBeNull();
    // The familiar is the one who differs: it has a sight, and may warn.
    expect(request(of(trap.prompts, 'familiar')[0]).options.map((o: any) => o.intent)).toEqual(['wait', 'warn', 'leave']);
    expect(request(of(none.prompts, 'familiar')[0]).options.map((o: any) => o.intent)).toEqual(['wait', 'leave']);
    // After it the wizard differs by the warning, as the rule declares it, and by nothing else.
    const found = firstDifference(wizard(trap), wizard(none));
    expect(found).toMatchObject({ index: 1, path: ['request', 'recall', 'warning', 0] });
    expect(entriesOf(trap.match.log, 'observe').filter((entry) => (entry as any).report === 'warning').length).toBeGreaterThan(0);
    expect(entriesOf(none.match.log, 'observe').filter((entry) => (entry as any).report === 'warning')).toEqual([]);
  });

  it('would give away the route if the rule that conveys it did: a control caught at the warning, and not before', () => {
    const door = patrol('door', warned, { leaky: true });
    const stairs = patrol('stairs', warned, { leaky: true });
    const wizard = (run: typeof door) => of(run.prompts, 'wizard');
    expect(firstDifference(wizard(door).slice(0, 1), wizard(stairs).slice(0, 1))).toBeNull();
    expect(firstDifference(wizard(door), wizard(stairs))).toEqual({
      index: 1,
      path: ['request', 'recall', 'warning', 0, 'fields', 'route'],
      left: 'door',
      right: 'stairs',
    });
  });
});

describe('a change of control', () => {
  const leaving = { familiar: 'leave' };

  /** Plays five decisions by hand, keeping each request as the driver of its seat was given it. */
  function played(route: string | undefined, plan: Plan) {
    const { registry } = setup();
    const match = new Match(registry, scenarioFor(registry, route), 5);
    const asked: { seat: string; request: SeatRequest }[] = [];
    const prompts: Prompt[] = [];
    for (let n = 0; n < 5; n++) {
      const decision = match.advance()!;
      asked.push({ seat: decision.seat, request: match.request() });
      prompts.push({ agent: decision.agent, seat: decision.seat, captured: captureDecision(match) });
      const wanted = plan[decision.agent];
      match.choose({ intent: wanted && decision.options.some((option) => option.intent === wanted) ? wanted : 'wait' });
    }
    return { match, prompts, asked };
  }

  it('moves the familiar\'s evidence with it, and gives the wizard nothing', () => {
    const door = played('door', leaving);
    const stairs = played('stairs', leaving);
    const stayed = played('door', {});
    // The familiar leaves at its first prompt, and is next asked on seat b.
    expect(door.prompts.map((prompt) => `${prompt.agent}@${prompt.seat}`)).toEqual([
      'wizard@a', 'familiar@a', 'wizard@a', 'familiar@b', 'wizard@a',
    ]);
    expect(stayed.prompts.map((prompt) => prompt.seat)).toEqual(['a', 'a', 'a', 'a', 'a']);
    // Its evidence follows it. The control: the two worlds differ, and the new seat's driver is given the difference.
    const moved = (run: typeof door) => of(run.prompts, 'familiar')[1];
    expect(request(moved(door)).recall.sight).toEqual([{ key: 'trap', fields: { route: 'door' } }]);
    expect(firstDifference([moved(door)], [moved(stairs)])?.path).toEqual(['request', 'recall', 'sight', 0, 'fields', 'route']);
    expect(door.asked.filter((entry) => entry.seat === 'b')).toHaveLength(1);
    expect((door.asked.find((entry) => entry.seat === 'b')!.request as any).recall.sight).toEqual([{ key: 'trap', fields: { route: 'door' } }]);
    // The wizard gains nothing by having shared a seat: its requests are equal across the worlds, and to those of a
    // run in which the familiar never left.
    const wizard = (run: typeof door) => of(run.prompts, 'wizard');
    expect(firstDifference(wizard(door), wizard(stairs))).toBeNull();
    expect(firstDifference(wizard(door), wizard(stayed))).toBeNull();
    expect(JSON.stringify(wizard(door))).not.toMatch(/door|stairs/);
    expect(door.match.experience('wizard')).toEqual(stayed.match.experience('wizard'));
    // The seat that gave the familiar up is not asked for it again.
    expect(door.asked.filter((entry) => entry.seat === 'a')).toHaveLength(4);
  });
});

// ── The scouts ─────────────────────────────────────────────────────────────

/**
 * A scout and an enemy, a round at a time. The scout starts in the open, where it can shoot or take cover. In cover
 * it can step out or wait; the enemy hurts it in the open and never in cover. The match ends when the enemy is
 * down, the scout is, or the fourth round is over.
 */
const skirmish = (): any => ({
  format: 5,
  ruleset: { id: 'skirmish', version: '1.0.0' },
  globals: { round: { type: 'int', default: 0 } },
  kinds: {
    scout: { public: true, agent: { seat: 'owner' }, fields: { owner: { type: 'seat', public: true }, hp: { type: 'int', default: 3, public: true }, covered: { type: 'bool', default: false, public: true } } },
    enemy: { public: true, fields: { hp: { type: 'int', default: 2, public: true } } },
  },
  intents: {
    shoot: { actor: 'scout', gate: '!actor.covered', effects: [{ let: { foe: 'all.enemy[0]' } }, { set: { 'foe.hp': 'foe.hp - 1' } }] },
    takeCover: { actor: 'scout', gate: '!actor.covered', effects: [{ set: { 'actor.covered': true } }] },
    stepOut: { actor: 'scout', gate: 'actor.covered', effects: [{ set: { 'actor.covered': false } }] },
    wait: { actor: 'scout', effects: [] },
  },
  flow: [{
    while: 'true',
    do: [
      { let: { me: 'all.scout[0]', foe: 'all.enemy[0]' } },
      { prompt: { agent: 'me', offer: ['shoot', 'takeCover', 'stepOut', 'wait'] } },
      { if: 'foe.hp > 0 && !me.covered', then: [{ set: { 'me.hp': 'me.hp - 1' } }] },
      { set: { 'game.round': 'game.round + 1' } },
    ],
  }],
});

const skirmishBehaviors = {
  format: 5, behaviorSet: { id: 'default' }, ruleset: { id: 'skirmish', version: '1.0.0' },
  behaviors: {
    // The cautious scout puts cover first and leaves it for nothing. The aggressive one shoots whenever it can.
    cautious: { intents: { takeCover: 4, shoot: 2, wait: 1, stepOut: 0 } },
    aggressive: { intents: { shoot: 4, takeCover: 1, wait: 1, stepOut: 3 } },
  },
};

describe('driver substitution', () => {
  const registry: Registry = compile({ kit: standardKit, base: skirmish(), extensions: [] });
  const set = compileBehaviors(registry, [skirmishBehaviors as never]);
  const scenario = loadScenario(registry, {
    format: 5, scenario: { id: 'ridge' }, ruleset: { id: 'skirmish', version: '1.0.0' },
    seats: { me: {} },
    entities: [{ id: 'scout', kind: 'scout', fields: { owner: 'me' } }, { id: 'enemy', kind: 'enemy', fields: {} }],
    end: [
      { when: 'all.enemy[0].hp <= 0', outcome: { result: "'won'" } },
      { when: 'all.scout[0].hp <= 0', outcome: { result: "'lost'" } },
      { when: 'game.round >= 4', outcome: { result: "'stalled'" } },
    ],
  } as any);

  /** The match as it is when the scout makes its first decision, from a source match played by a random seat. */
  const source = new Match(registry, scenario, 11);
  source.advance();
  source.submit(0);
  const at = source.log.findIndex((entry) => entry.t === 'intent');

  const play = (behavior: string) => {
    const branch = fork(registry, scenario, source.log, at);
    const seats = bindSeats(scenario, set, { me: behavior });
    const offered = branch.advance()!.options.map((option) => option.intent);
    const first = captureDecision(branch);
    while (branch.advance()) branch.step(seats);
    return { branch, first, offered };
  };
  const cautious = play('cautious');
  const aggressive = play('aggressive');
  const count = (match: Match, intent: string) => entriesOf(match.log, 'intent').filter((entry) => (entry as any).intent === intent).length;

  it('gives both branches the same evidence and ordered offers, with cover and a clear shot to choose between', () => {
    expect(firstDifference([cautious.first], [aggressive.first])).toBeNull();
    expect(cautious.offered).toEqual(['shoot', 'takeCover', 'wait']);
    expect(aggressive.offered).toEqual(cautious.offered);
  });

  it('lets the strategies choose differently there, and measures movement and attacks, not wins alone', () => {
    const chosen = (match: Match) => entriesOf(match.log, 'intent').slice(0, 1).map((entry) => (entry as any).intent);
    expect(chosen(cautious.branch)).toEqual(['takeCover']);
    expect(chosen(aggressive.branch)).toEqual(['shoot']);
    // The cautious scout takes cover and holds it: a move, no attacks, and a stalemate.
    expect(count(cautious.branch, 'takeCover')).toBe(1);
    expect(count(cautious.branch, 'shoot')).toBe(0);
    expect(cautious.branch.outcome).toEqual({ result: 'stalled' });
    // The aggressive one shoots, and is not hurt enough to stop: it wins.
    expect(count(aggressive.branch, 'shoot')).toBeGreaterThanOrEqual(2);
    expect(count(aggressive.branch, 'takeCover')).toBe(0);
    expect(aggressive.branch.outcome).toEqual({ result: 'won' });
    // The control: the logs differ from the choice on, and the first decision is where.
    expect(cautious.branch.log).not.toEqual(aggressive.branch.log);
  });

  it('replays each branch from its recorded choices alone, with no behavior set', () => {
    for (const { branch } of [cautious, aggressive]) {
      const again = replay(registry, scenario, branch.log);
      expect(again.log).toEqual(branch.log);
      expect(again.state).toEqual(branch.state);
      expect(again.outcome).toEqual(branch.outcome);
    }
    expect(replay(registry, scenario, cautious.branch.log).outcome).not.toEqual(replay(registry, scenario, aggressive.branch.log).outcome);
  });
});
