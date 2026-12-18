import { describe, expect, it } from 'vitest';
import {
  bindSeats, compileBehaviors, Match, replay, RuleError, type Seat,
} from '../src/index.ts';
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
  it('accepts kinds.<k>.agent with seat and optional string/enum archetype', () => {
    const doc = tiny();
    doc.kinds.token.agent = { seat: 'owner', archetype: 'self.color' };
    const registry = compileWith(doc);
    expect(registry.kinds.get('token')?.agent?.seat).toBe('owner');
    expect(registry.kinds.get('token')?.agent?.archetype?.source).toBe('self.color');
  });

  it('allows agent.archetype to read fields and globals with visible: true', () => {
    const doc = tiny();
    doc.globals.tag = { type: 'string', default: 'x', visible: true };
    doc.kinds.token.fields.label = { type: 'string', default: 'a', visible: true };
    doc.kinds.token.agent = { seat: 'owner', archetype: 'self.label + game.tag' };
    expect(refusal(() => compileWith(doc))).toBe('');
  });

  it('refuses agent.seat missing or not of type seat', () => {
    const missing = tiny();
    missing.kinds.token.agent = { seat: 'nope' };
    expect(refusal(() => compileWith(missing))).toContain('kinds.token.agent.seat');

    const wrongType = tiny();
    wrongType.kinds.token.agent = { seat: 'value' };
    expect(refusal(() => compileWith(wrongType))).toContain('must have type seat');
  });

  it('refuses agent.archetype that is not string/enum over { self }', () => {
    const badType = tiny();
    badType.kinds.token.agent = { seat: 'owner', archetype: 'self.value' };
    expect(refusal(() => compileWith(badType))).toContain('kinds.token.agent.archetype');

    const badVar = tiny();
    badVar.kinds.token.agent = { seat: 'owner', archetype: 'viewer' };
    expect(refusal(() => compileWith(badVar))).toContain('kinds.token.agent.archetype');
  });

  it('refuses agent.archetype reading a field, derived value, or global with restricted visibility', () => {
    const secretField = tiny();
    secretField.kinds.token.fields.secret = { type: 'string', default: 'x', visible: 'viewer == self.owner' };
    secretField.kinds.token.agent = { seat: 'owner', archetype: 'self.secret' };
    expect(refusal(() => compileWith(secretField))).toContain('restricted visibility');

    const secretDerived = tiny();
    secretDerived.kinds.token.fields.secret = { type: 'string', default: 'x', visible: false };
    secretDerived.kinds.token.derived.tag = { type: 'string', value: 'self.secret' };
    secretDerived.kinds.token.agent = { seat: 'owner', archetype: 'self.tag' };
    expect(refusal(() => compileWith(secretDerived))).toContain('restricted visibility');

    const secretGlobal = tiny();
    secretGlobal.globals.secret = { type: 'string', default: 'x', visible: false };
    secretGlobal.kinds.token.agent = { seat: 'owner', archetype: 'game.secret' };
    expect(refusal(() => compileWith(secretGlobal))).toContain('restricted visibility');

    // Derived value reading a restricted global.
    const derivedGlobal = tiny();
    derivedGlobal.globals.secret = { type: 'string', default: 'x', visible: false };
    derivedGlobal.kinds.token.derived.role = { type: 'string', value: 'game.secret' };
    derivedGlobal.kinds.token.agent = { seat: 'owner', archetype: 'self.role' };
    expect(refusal(() => compileWith(derivedGlobal))).toContain('restricted visibility');

    // Reading a restricted kind via all.<kind>.
    const hiddenKind = tiny();
    hiddenKind.kinds.spy = { visible: false, fields: { code: { type: 'string', default: 's' } } };
    hiddenKind.kinds.token.agent = { seat: 'owner', archetype: 'all.spy.size() > 0 ? "a" : "b"' };
    expect(refusal(() => compileWith(hiddenKind))).toContain('restricted visibility');

    // Reading a restricted field on another kind via all.<kind>.
    const otherKindField = tiny();
    otherKindField.kinds.npc = { fields: { secret: { type: 'string', default: 's', visible: false } } };
    otherKindField.kinds.token.agent = { seat: 'owner', archetype: 'all.npc.size() > 0 ? all.npc.first().secret : "none"' };
    expect(refusal(() => compileWith(otherKindField))).toContain('restricted visibility');

    // Reading a restricted field via a ref field.
    const refField = tiny();
    refField.kinds.npc = { fields: { secret: { type: 'string', default: 's', visible: false } } };
    refField.kinds.token.fields.partner = { type: 'npc' };
    refField.kinds.token.agent = { seat: 'owner', archetype: 'self.partner.secret' };
    expect(refusal(() => compileWith(refField))).toContain('restricted visibility');

    // Reading a restricted entity via a relation traversal.
    const relKind = tiny();
    relKind.kinds.spy = { visible: false, fields: { code: { type: 'string', default: 's' } } };
    relKind.relations = { watches: { from: 'token', to: 'spy' } };
    relKind.kinds.token.agent = { seat: 'owner', archetype: 'self.watches.size() > 0 ? "a" : "b"' };
    expect(refusal(() => compileWith(relKind))).toContain('restricted visibility');

    // Bracket indexing on self and game.
    const bracketSelf = tiny();
    bracketSelf.kinds.token.fields.secret = { type: 'string', default: 'x', visible: false };
    bracketSelf.kinds.token.agent = { seat: 'owner', archetype: "self['secret']" };
    expect(refusal(() => compileWith(bracketSelf))).toContain('restricted visibility');

    const bracketGame = tiny();
    bracketGame.globals.secret = { type: 'string', default: 'x', visible: false };
    bracketGame.kinds.token.agent = { seat: 'owner', archetype: "game['secret']" };
    expect(refusal(() => compileWith(bracketGame))).toContain('restricted visibility');

    // cel.bind aliasing self or game.
    const bindSelf = tiny();
    bindSelf.kinds.token.fields.secret = { type: 'string', default: 'x', visible: false };
    bindSelf.kinds.token.agent = { seat: 'owner', archetype: 'cel.bind(x, self, x.secret)' };
    expect(refusal(() => compileWith(bindSelf))).toContain('restricted visibility');

    const bindGame = tiny();
    bindGame.globals.secret = { type: 'string', default: 'x', visible: false };
    bindGame.kinds.token.agent = { seat: 'owner', archetype: 'cel.bind(g, game, g.secret)' };
    expect(refusal(() => compileWith(bindGame))).toContain('restricted visibility');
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
  it('carries both seat and agent on Decision, SeatRequest, and intent log entries', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());
    const behaviors = compileBehaviors(registry, tinyBehaviors());
    const match = new Match(registry, scenario, 1);

    const decision = match.advance()!;
    expect(decision.seat).toBe('a');
    expect(decision.agent).toBe('t1');

    const req = match.request();
    expect(req.seat).toBe('a');
    expect(req.agent).toBe('t1');
    expect(req.scores(behaviors.byName.get('eager')!)).toEqual([1]);

    match.submit(0);
    const entry = match.log.find((e) => e.t === 'intent');
    expect(entry).toMatchObject({ t: 'intent', seat: 'a', agent: 't1', intent: 'bump' });
  });

  it('mutating an agent seat field takes effect at the next decision', () => {
    const doc = tiny();
    doc.intents.flip = {
      params: { actor: 'token' },
      effects: [{ set: { 'actor.owner': "seat == 'a' ? 'b' : 'a'" } }],
    };
    doc.flow = [{
      each: 't',
      in: "all.token.filter(x, x.id == 't1')",
      do: [{ prompt: { agent: 't', with: { actor: 't' }, offer: ['flip'], repeat: true } }],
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
      params: { actor: 'token' },
      effects: [{ destroy: 'actor' }],
    };
    doc.flow = [{
      each: 't',
      in: "all.token.filter(x, x.id == 't1')",
      do: [{ prompt: { agent: 't', with: { actor: 't' }, offer: ['vanish'], repeat: true } }],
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
      params: { actor: 'token' },
      effects: [{ set: { 'actor.owner': "'ghost'" } }],
    };
    badSeatDoc.flow = [{
      each: 't',
      in: "all.token.filter(x, x.id == 't1')",
      do: [{ prompt: { agent: 't', with: { actor: 't' }, offer: ['corrupt'], repeat: true } }],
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

    expectRuleError(() => match.adjudicate('ref', 'missing', 'bump', { token: 't1' }), 'missing');
    expectRuleError(() => match.adjudicate('ref', 'p1', 'bump', { token: 't1' }), 'not-allowed');

    match.adjudicate('ref', 't2', 'bump', { token: 't2' });
    const seats: Record<string, Seat> = bindSeats(scenario, compileBehaviors(registry, tinyBehaviors()));
    match.run(seats);

    const ruled = match.log.find((e) => e.t === 'intent' && e.by === 'ref');
    expect(ruled).toMatchObject({ t: 'intent', seat: 'b', agent: 't2', intent: 'bump', by: 'ref' });

    const replayed = replay(registry, scenario, match.log);
    expect(replayed.state).toEqual(match.state);
  });

  it('rejects null or extra params in adjudicate and clones params into the log', () => {
    const registry = compileWith(tiny());
    const scenDoc = tinyScenario();
    scenDoc.seats.ref = { referee: true };
    const scenario = loadScenario(registry, scenDoc);
    const match = new Match(registry, scenario, 1);

    expectRuleError(() => match.adjudicate('ref', 't1', 'bump', null as never), 'invalid-value');
    expectRuleError(() => match.adjudicate('ref', 't1', 'bump', { token: 't1', extra: 1 }), 'invalid-value');

    const params = { token: 't1' } as Record<string, unknown>;
    match.adjudicate('ref', 't1', 'bump', params);
    params.token = 'mutated';
    const ruled = match.log.find((e) => e.t === 'intent' && e.by === 'ref');
    expect(ruled?.t === 'intent' && ruled.params.token).toBe('t1');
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
