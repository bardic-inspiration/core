import { describe, expect, it } from 'vitest';
import {
  bindSeats, compileBehaviors, Match, replay, RuleError, type Seat,
} from '../src/index.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { compileWith, loadScenario, refusal, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';

function expectRuleError(run: () => unknown, code: string): void {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    expect((error as RuleError).code).toBe(code);
    return;
  }
  throw new Error(`expected RuleError(${code}), but nothing was thrown`);
}

describe('agent kinds and prompt.agent (compile-time)', () => {
  it('accepts kinds.<k>.agent with its seat field, and refuses any other key there', () => {
    expect(compileWith(tiny()).kinds.get('token')?.agent).toEqual({ seat: 'owner' });

    const extra = tiny();
    extra.kinds.token.agent = { seat: 'owner', archetype: 'self.color' };
    expect(refusal(() => compileWith(extra))).toMatch(/kinds\.token\.agent.*unknown key "archetype"/);
  });

  it('refuses agent.seat missing or not of type seat', () => {
    const missing = tiny();
    missing.kinds.token.agent = { seat: 'nope' };
    expect(refusal(() => compileWith(missing))).toContain('kinds.token.agent.seat');

    const wrongType = tiny();
    wrongType.kinds.token.agent = { seat: 'value' };
    expect(refusal(() => compileWith(wrongType))).toContain('must have type seat');
  });

  it('refuses a ruleset with a prompt effect declaring no agent kind', () => {
    const doc = tiny();
    delete doc.kinds.token.agent;
    expect(refusal(() => compileWith(doc))).toContain('agent kind');
  });

  it('refuses prompt.seat and non-agent prompt.agent', () => {
    const withSeat = tiny();
    withSeat.flow = [{ prompt: { seat: "'a'", offer: ['bump'] } }];
    expect(refusal(() => compileWith(withSeat))).toContain('prompt');

    const withProp = tiny();
    withProp.kinds.prop = { fields: { name: 'string' } };
    withProp.flow = [{ each: 'p', in: 'all.prop', do: [{ prompt: { agent: 'p', offer: ['bump'] } }] }];
    expect(refusal(() => compileWith(withProp))).toContain('declared agent kind');

    const withScalar = tiny();
    withScalar.flow = [{ prompt: { agent: "'a'", offer: ['bump'] } }];
    expect(refusal(() => compileWith(withScalar))).toContain('declared agent kind');
  });
});

describe('agent-scoped decisions and adjudication (runtime)', () => {
  it('carries both seat and agent on Decision and intent log entries', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());
    const behaviors = compileBehaviors(registry, tinyBehaviors());
    const match = new Match(registry, scenario, 1);

    const decision = match.advance()!;
    expect(decision.seat).toBe('a');
    expect(decision.agent).toBe('t1');

    expect(match.scores(behaviors.byName.get('eager')!, decision.seat, decision.options, decision.agent)).toEqual([1]);

    match.submit(0);
    const entry = match.log.find((e) => e.t === 'intent');
    expect(entry).toMatchObject({ t: 'intent', seat: 'a', agent: 't1', intent: 'bump' });
  });

  it('mutating an agent seat field takes effect at the next decision', () => {
    const doc = tiny();
    doc.intents.flip = {
      actor: 'token',
      effects: [{ set: { 'actor.owner': "seat == 'a' ? 'b' : 'a'" } }],
    };
    doc.flow = [{
      each: 't',
      in: "all.token.filter(x, x.id == 't1')",
      do: [{ prompt: { agent: 't', offer: ['flip'], repeat: true } }],
    }];
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);

    const first = match.advance()!;
    expect(first).toMatchObject({ seat: 'a', agent: 't1' });
    match.submit(0);

    const second = match.advance()!;
    expect(second).toMatchObject({ seat: 'b', agent: 't1' });
  });

  it('throws RuleError if the deciding agent is destroyed or has an invalid seat', () => {
    const doc = tiny();
    doc.intents.vanish = {
      actor: 'token',
      effects: [{ destroy: 'actor' }],
    };
    doc.flow = [{
      each: 't',
      in: "all.token.filter(x, x.id == 't1')",
      do: [{ prompt: { agent: 't', offer: ['vanish'], repeat: true } }],
    }];
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);

    const first = match.advance()!;
    expect(first).toMatchObject({ seat: 'a', agent: 't1' });
    match.submit(0);
    expectRuleError(() => match.advance(), 'missing');

    // Invalid seat field at runtime
    const badSeatDoc = tiny();
    badSeatDoc.intents.corrupt = {
      actor: 'token',
      effects: [{ set: { 'actor.owner': "'ghost'" } }],
    };
    badSeatDoc.flow = [{
      each: 't',
      in: "all.token.filter(x, x.id == 't1')",
      do: [{ prompt: { agent: 't', offer: ['corrupt'], repeat: true } }],
    }];
    const badReg = compileWith(badSeatDoc);
    const badScen = loadScenario(badReg, tinyScenario());
    const badMatch = new Match(badReg, badScen, 1);
    badMatch.advance();
    badMatch.submit(0);
    expectRuleError(() => badMatch.advance(), 'invalid-value');
  });

  it('adjudicates by agentId, derives seat, rejects missing/non-agent, and replays cleanly', () => {
    const doc = tiny();
    doc.kinds.prop = { fields: { name: 'string' } };
    const registry = compileWith(doc);
    const scenDoc = tinyScenario();
    scenDoc.seats.ref = { referee: true };
    scenDoc.entities.push({ id: 'p1', kind: 'prop', fields: { name: 'rock' } });
    const scenario = loadScenario(registry, scenDoc);
    const match = new Match(registry, scenario, 1);

    expectRuleError(() => match.adjudicate('ref', 'missing', 'bump', {}), 'missing');
    expectRuleError(() => match.adjudicate('ref', 'p1', 'bump', {}), 'not-allowed');

    match.adjudicate('ref', 't2', 'bump', {});
    const seats: Record<string, Seat> = bindSeats(scenario, compileBehaviors(registry, tinyBehaviors()));
    match.run(seats);

    const ruled = match.log.find((e) => e.t === 'intent' && e.by === 'ref');
    expect(ruled).toMatchObject({ t: 'intent', seat: 'b', agent: 't2', intent: 'bump', by: 'ref' });

    const replayed = replay(registry, scenario, match.log);
    expect(replayed.state).toEqual(match.state);
  });

  it('rejects null or extra params in adjudicate and clones params into the log', () => {
    const doc = tiny();
    doc.intents.note = { actor: 'token', params: { n: { type: 'int', range: { min: 0, max: 5 } } }, effects: [] };
    const registry = compileWith(doc);
    const scenDoc = tinyScenario();
    scenDoc.seats.ref = { referee: true };
    const scenario = loadScenario(registry, scenDoc);
    const match = new Match(registry, scenario, 1);

    expectRuleError(() => match.adjudicate('ref', 't1', 'bump', null as never), 'invalid-value');
    expectRuleError(() => match.adjudicate('ref', 't1', 'bump', { extra: 1 }), 'invalid-value');

    const params = { n: 3 } as Record<string, unknown>;
    match.adjudicate('ref', 't1', 'note', params);
    params.n = 5;
    const ruled = match.log.find((e) => e.t === 'intent' && e.by === 'ref');
    expect(ruled?.t === 'intent' && ruled.params.n).toBe(3);
  });

  it('does not emit a duplicate type error when prompt.agent fails to compile', () => {
    const doc = tiny();
    doc.flow = [{ prompt: { agent: 'unknownAgent', offer: ['bump'] } }];
    let caught: unknown;
    try {
      compileWith(doc);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    const issues = (caught as { issues: { code: string; path: string }[] }).issues;
    const promptIssues = issues.filter((i) => i.path.includes('prompt.agent'));
    expect(promptIssues.every((i) => i.code === 'unknown')).toBe(true);
  });
});

describe('agents that share a seat', () => {
  /** A wizard and its familiar, both seat a's. Only the familiar is told where the trap is, and `warn` says there is one, not where. */
  const scouting = (place: string): Match => {
    const doc = tiny();
    doc.kinds.token.fields.scout = { type: 'bool', default: false };
    doc.kinds.trap = { fields: { place: 'string' } };
    doc.reports = { sight: { fields: { place: 'string' } }, warning: { fields: {} } };
    doc.intents = {
      wait: { actor: 'token', effects: [{ set: { 'game.turns': 'game.turns + 1' } }] },
      warn: {
        actor: 'token', gate: 'reports.sight.size() > 0',
        effects: [{ each: 't', in: 'all.token', do: [{ observe: { to: 't', report: 'warning', key: "'trap'", with: {} } }] }],
      },
      leave: { actor: 'token', gate: 'reports.sight.size() > 0 && reports.warning.size() == 0', effects: [{ set: { 'actor.owner': "'b'" } }] },
    };
    doc.flow = [
      { each: 't', in: 'all.token.filter(t, t.scout)', do: [{ observe: { to: 't', report: 'sight', key: "'trap'", with: { place: 'all.trap[0].place' } } }] },
      { while: 'true', do: [{ each: 't', in: 'all.token', do: [{ prompt: { agent: 't', offer: ['wait', 'warn', 'leave'] } }] }] },
    ];
    const registry = compileWith(doc);
    const scenario = tinyScenario();
    scenario.entities = [
      { id: 'wizard', kind: 'token', fields: { owner: 'a', color: 'red' } },
      { id: 'familiar', kind: 'token', fields: { owner: 'a', color: 'red', scout: true } },
      { id: 'trap', kind: 'trap', fields: { place } },
    ];
    scenario.end = [];
    return new Match(registry, loadScenario(registry, scenario), 1);
  };

  it('keeps one agent\'s evidence from the other, through a change of seat and a warning', () => {
    const pair = [scouting('door'), scouting('stairs')];
    /** Both runs' next decision, which `agent` makes for `seat`, and where the two requests first differ. */
    const next = (seat: string, agent: string) => {
      for (const match of pair) expect(match.advance()).toMatchObject({ seat, agent });
      const [left, right] = pair.map((match) => [captureDecision(match)]);
      return { request: left[0].request as any, difference: firstDifference(left, right) };
    };
    const choose = (intent: string) => pair.forEach((match) => match.choose({ intent }));
    const seen = { index: 0, path: ['request', 'recall', 'sight', 0, 'fields', 'place'], left: 'door', right: 'stairs' };

    // The seat's other agent is told where the trap is. The wizard's request does not hold it.
    const wizard = next('a', 'wizard');
    expect(wizard.difference).toBeNull();
    expect(wizard.request.reports.sight).toEqual([]);
    expect(wizard.request.recall).not.toHaveProperty('sight.0');
    expect(wizard.request.options.map((option: any) => option.intent)).toEqual(['wait']);
    choose('wait');

    const familiar = next('a', 'familiar');
    expect(familiar.difference).toEqual(seen);
    expect(familiar.request.options.map((option: any) => option.intent)).toEqual(['wait', 'warn', 'leave']);
    choose('leave');

    // The familiar's evidence goes with it to its new seat. The wizard gains nothing from having shared one.
    const after = next('a', 'wizard');
    expect(after.difference).toBeNull();
    expect(after.request.reports.sight).toEqual([]);
    expect(JSON.stringify(after.request)).not.toMatch(/door|stairs/);
    choose('wait');

    const moved = next('b', 'familiar');
    expect(moved.difference).toEqual(seen);
    expect(moved.request.recall.sight).toEqual(moved.request.reports.sight);
    choose('warn');

    // A warning says no more than it declares.
    const warned = next('a', 'wizard');
    expect(warned.difference).toBeNull();
    expect(warned.request.reports.warning).toEqual([{ key: 'trap', fields: {} }]);
    expect(warned.request.reports.sight).toEqual([]);
    expect(pair.map((match) => match.state.entities.trap.fields.place)).toEqual(['door', 'stairs']);
  });
});
