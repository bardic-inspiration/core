// Hidden information and computed map keys: the two things the format gained
// for poker and for spell slots. Tested here on the tiny ruleset, apart from
// any game.

import { describe, expect, it } from 'vitest';
import { compileBehaviors, Match, RuleError } from '../src/index.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { compileWith, loadScenario, refusal, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';

/** The tiny ruleset with a secret on each token, a secret global, and a tally kept by seat. */
const secretive = (change: (doc: any) => void = () => {}) => {
  const doc = tiny();
  doc.kinds.token.fields.secret = { type: 'int', default: 7, visible: 'viewer == self' };
  doc.globals.vault = { type: 'int', default: 99, visible: false };
  doc.globals.tally = { type: 'map<string,int>', default: {} };
  doc.intents.bump.effects.push({ set: { 'game.tally[seat]': "(seat in game.tally ? game.tally[seat] : 0) + 1" } });
  change(doc);
  return doc;
};
const start = (doc = secretive()) => {
  const registry = compileWith(doc);
  const scenario = loadScenario(registry, { ...tinyScenario(), seats: { a: {}, b: {}, ref: { referee: true } } });
  return new Match(registry, scenario, 1);
};

describe('hidden information', () => {
  it('gives each seat and agent the state without what is hidden from it', () => {
    const match = start();
    const a = match.view('a');
    expect(a.entities.t1.fields.secret).toBe(7);
    expect('secret' in a.entities.t2.fields).toBe(false);
    expect('vault' in a.game).toBe(false);
    expect(a.game.turns).toBe(0);
    expect(match.view('b').entities.t2.fields.secret).toBe(7);
    expect(match.agentView('t1').entities.t1.fields.secret).toBe(7);
    expect('secret' in match.agentView('t1').entities.t2.fields).toBe(false);
    // The rules, the log, and a referee see everything.
    expect(match.state.entities.t2.fields.secret).toBe(7);
    expect(match.view('ref')).toBe(match.state);
  });

  it('leaves the state alone when a ruleset hides nothing', () => {
    const registry = compileWith(tiny());
    const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
    expect(match.view('a')).toBe(match.state);
    expect(match.agentView('t1')).toBe(match.state);
  });

  it('scores a behavior through the deciding agent\'s own view, so reading a secret is an error', () => {
    const match = start();
    const decision = match.advance()!;
    expect(decision.seat).toBe('a');
    expect(decision.agent).toBe('t1');
    const { byName } = compileBehaviors(match.registry, tinyBehaviors({
      honest: { scores: { bump: 'token.secret' } },
      guarded: { scores: { bump: "all.token.filter(t, aware(t, 'secret')).map(t, t.secret).sum()" } },
      peeker: { scores: { bump: 'all.token.map(t, t.secret).sum()' } },
      thief: { scores: { bump: 'game.vault' } },
    }));
    expect(match.scores(byName.get('honest')!, 'a', decision.options)).toEqual([7]);
    expect(match.scores(byName.get('guarded')!, 'a', decision.options)).toEqual([7]);
    expect(() => match.scores(byName.get('peeker')!, 'a', decision.options)).toThrow(RuleError);
    expect(() => match.scores(byName.get('peeker')!, 'a', decision.options)).toThrow(/token\.secret of "t2" is hidden from agent "t1"/);
    expect(() => match.scores(byName.get('thief')!, 'a', decision.options)).toThrow(/game\.vault is hidden from agent "t1"/);
  });

  it('omits candidates whose gates or domains read hidden values and reports them as hidden in explain()', () => {
    // A gate that reads another agent's secret omits that candidate and reports `hidden` in explain().
    const doc = secretive((d) => {
      d.intents.peek = {
        params: { target: { type: 'token', in: 'all.token' } },
        gate: 'target.secret > 0',
        effects: [{ set: { 'game.turns': 'game.turns + 1' } }],
      };
      d.intents.vaulted = {
        params: { n: { type: 'int', in: '[game.vault]' } },
        effects: [{ set: { 'game.turns': 'game.turns + 1' } }],
      };
      d.flow[0].while = 'game.turns < 1';
      d.flow[0].do[0].do[0].prompt.offer = ['bump', 'peek', 'vaulted'];
    });
    const match = start(doc);
    const decision = match.advance()!;
    // t1 can peek t1 (own secret), not t2 (hidden); vaulted's domain reads hidden game.vault.
    expect(decision.options.filter((o) => o.intent === 'peek')).toEqual([{ intent: 'peek', params: { target: 't1' } }]);
    expect(decision.options.filter((o) => o.intent === 'vaulted')).toEqual([]);

    const explanation = match.explain();
    expect(explanation.agent).toBe('t1');
    const peekExplain = explanation.intents.find((i) => i.intent === 'peek')!;
    const t2Candidate = peekExplain.candidates.find((c) => c.params.target === 't2')!;
    expect(t2Candidate.legal).toBe(false);
    expect(t2Candidate.gates[0].result).toBe('hidden');
    const vaultedExplain = explanation.intents.find((i) => i.intent === 'vaulted')!;
    expect(vaultedExplain.domains[0].hidden).toBe(true);
    expect(vaultedExplain.domains[0].size).toBe(0);
  });

  it('supports whole-entity hiding, relation filtering, self-existence, and SeatRequest.state as agentView', () => {
    const doc = tiny();
    // Two tokens on seat a: t1 and t3. Only t1 can see hidden props; t3 cannot.
    doc.kinds.token.visible = 'false'; // Even with kind.visible: false, an agent is always aware of itself!
    doc.kinds.token.fields.secret = { type: 'int', default: 5, visible: false };
    doc.kinds.prop = {
      visible: 'viewer.id == "t1"',
      fields: { label: { type: 'string', default: 'box' } },
    };
    doc.relations = { carries: { from: 'token', to: 'prop', inverse: 'carrier' } };
    const registry = compileWith(doc);
    const sDoc = tinyScenario();
    sDoc.seats = { a: {}, b: {}, empty: {} };
    sDoc.entities.push(
      { id: 't3', kind: 'token', fields: { owner: 'a', value: 0, color: 'red' } },
      { id: 'p1', kind: 'prop', fields: { label: 'gem' } },
    );
    sDoc.links = [{ rel: 'carries', from: 't1', to: 'p1' }, { rel: 'carries', from: 't3', to: 'p1' }];
    const match = new Match(registry, loadScenario(registry, sDoc), 1);

    // t1 is aware of itself (even though token.visible is false), not of t2/t3, and aware of p1.
    // t1's own field `secret` is still hidden by fields.secret.visible: false.
    const v1 = match.agentView('t1');
    expect(Object.keys(v1.entities).sort()).toEqual(['p1', 't1']);
    expect('secret' in v1.entities.t1.fields).toBe(false);
    expect(v1.links.carries).toEqual([['t1', 'p1']]);

    // t3 is aware of itself, not p1, so links referencing p1 are omitted.
    const v3 = match.agentView('t3');
    expect(Object.keys(v3.entities)).toEqual(['t3']);
    expect(v3.links.carries).toEqual([]);

    // Seat view for 'a' is the union of t1 and t3 (so p1 is visible via t1, t1 & t3 are visible).
    const va = match.view('a');
    expect(Object.keys(va.entities).sort()).toEqual(['p1', 't1', 't3']);

    // Seat view for 'empty' (no live agents) sees only viewer-independent items (none of token/prop here).
    const vEmpty = match.view('empty');
    expect(Object.keys(vEmpty.entities)).toEqual([]);

    // SeatRequest.state is match.agentView(decision.agent), not match.view(decision.seat).
    match.advance();
    const req = match.request();
    expect(req.agent).toBe('t1');
    expect(Object.keys(req.state.entities).sort()).toEqual(['p1', 't1']);
  });

  it('supports multi-agent-kind visible maps with default and checks aware(e, field) at compile time', () => {
    const doc = tiny();
    doc.kinds.drone = {
      agent: { seat: 'owner' },
      fields: { owner: 'seat', range: { type: 'int', default: 2 } },
    };
    doc.kinds.token.fields.secret = {
      type: 'int',
      default: 7,
      visible: { token: 'viewer == self', default: false },
    };
    const registry = compileWith(doc);
    const sDoc = tinyScenario();
    sDoc.entities.push({ id: 'd1', kind: 'drone', fields: { owner: 'a', range: 2 } });
    const match = new Match(registry, loadScenario(registry, sDoc), 1);
    expect(match.agentView('t1').entities.t1.fields.secret).toBe(7);
    expect('secret' in match.agentView('d1').entities.t1.fields).toBe(false);

    // Refuses bare expression reading viewer when >1 agent kinds exist.
    expect(refusal(() => compileWith({
      ...doc,
      kinds: { ...doc.kinds, token: { ...doc.kinds.token, fields: { ...doc.kinds.token.fields, secret: { type: 'int', default: 7, visible: 'viewer == self' } } } },
    }))).toMatch(/multiple agent kinds/);

    // Refuses visible map missing an agent kind without default.
    expect(refusal(() => compileWith({
      ...doc,
      kinds: { ...doc.kinds, token: { ...doc.kinds.token, fields: { ...doc.kinds.token.fields, secret: { type: 'int', default: 7, visible: { token: 'viewer == self' } } } } },
    }))).toMatch(/missing: drone/);

    // Refuses aware(e, 'nonexistent') at compile time.
    expect(refusal(() => compileWith(secretive((d) => {
      d.intents.bump.gate = "aware(token, 'nonexistent')";
    })))).toMatch(/kind "token" has no field or derived value "nonexistent"/);

    // Refuses aware(c, 'bogusField') when c is bound via cel.bind.
    expect(refusal(() => compileWith(secretive((d) => {
      d.intents.bump.gate = "cel.bind(c, all.token.first(), aware(c, 'bogusField'))";
    })))).toMatch(/kind "token" has no field or derived value "bogusField"/);

    // Accepts aware(c, 'secret') when c is bound via cel.bind.
    expect(refusal(() => compileWith(secretive((d) => {
      d.intents.bump.gate = "cel.bind(c, all.token.first(), aware(c, 'secret'))";
    })))).toBe('');
  });

  it('refuses a visibility rule that is not a yes or no, or that reads what is out of scope', () => {
    expect(refusal(() => compileWith(secretive((doc) => { doc.kinds.token.fields.secret.visible = 'self.value'; }))))
      .toMatch(/kinds\.token\.fields\.secret\.visible: is int, but bool is needed/);
    expect(refusal(() => compileWith(secretive((doc) => { doc.globals.vault.visible = 'self.owner == viewer'; }))))
      .toMatch(/globals\.vault\.visible/);
    expect(refusal(() => compileWith(secretive((doc) => { doc.intents.bump.params.viewer = 'seat'; }))))
      .toMatch(/"viewer" is a reserved name/);
  });

  it('enforces agent visibility in enumerate, explain, scores, and chooseParams even when the deciding seat is a referee', () => {
    const doc = secretive((d) => {
      d.intents.peek = {
        params: { target: { type: 'token', in: 'all.token' } },
        gate: 'target.secret > 0',
        effects: [{ set: { 'game.turns': 'game.turns + 1' } }],
      };
      d.intents.vaulted = {
        params: { n: { type: 'int', in: '[game.vault]' } },
        effects: [{ set: { 'game.turns': 'game.turns + 1' } }],
      };
      d.intents.wager = {
        params: { amount: { type: 'int', range: { min: 1, max: 10, step: 1 } } },
        effects: [{ set: { 'game.turns': 'game.turns + 1' } }],
      };
      d.flow[0].while = 'game.turns < 1';
      d.flow[0].do[0].do[0].prompt.offer = ['bump', 'peek', 'vaulted', 'wager'];
    });
    const registry = compileWith(doc);
    const sDoc = tinyScenario();
    sDoc.seats = { ref: { referee: true }, b: {} };
    sDoc.entities[0].fields.owner = 'ref';
    const match = new Match(registry, loadScenario(registry, sDoc), 1);

    // match.view('ref') remains unfiltered for the referee seat itself.
    expect(match.view('ref')).toBe(match.state);

    const decision = match.advance()!;
    expect(decision.seat).toBe('ref');
    expect(decision.agent).toBe('t1');

    // SeatRequest.state hides secrets from t1.
    const req = match.request();
    expect('secret' in req.state.entities.t2.fields).toBe(false);
    expect('vault' in req.state.game).toBe(false);

    // enumerate() omits candidates whose gates or domains read hidden values.
    expect(decision.options.filter((o) => o.intent === 'peek')).toEqual([{ intent: 'peek', params: { target: 't1' } }]);
    expect(decision.options.filter((o) => o.intent === 'vaulted')).toEqual([]);

    // explain() reports hidden gates and domains as hidden.
    const explanation = match.explain();
    const peekExplain = explanation.intents.find((i) => i.intent === 'peek')!;
    expect(peekExplain.candidates.find((c) => c.params.target === 't2')!.gates[0].result).toBe('hidden');
    const vaultedExplain = explanation.intents.find((i) => i.intent === 'vaulted')!;
    expect(vaultedExplain.domains[0].hidden).toBe(true);

    // scores() and chooseParams() evaluate through t1's view and reject hidden reads.
    const { byName } = compileBehaviors(match.registry, tinyBehaviors({
      peeker: { scores: { bump: 'all.token.map(t, t.secret).sum()' } },
      thief: { scores: { bump: 'game.vault' } },
      cheater: { chooseParam: { wager: { amount: 'game.vault' } } },
    }));
    expect(() => req.scores(byName.get('peeker')!)).toThrow(/token\.secret of "t2" is hidden from agent "t1"/);
    expect(() => req.scores(byName.get('thief')!)).toThrow(/game\.vault is hidden from agent "t1"/);
    const wagerIndex = decision.options.findIndex((o) => o.intent === 'wager');
    expect(() => req.chooseParams(byName.get('cheater')!, wagerIndex)).toThrow(/game\.vault is hidden from agent "t1"/);
  });
});

describe('an attempt against a hidden value', () => {
  /** One token guesses a hidden number. Each guess costs 1 of its value, right or wrong, and the answer is public. */
  const guessing = (secret: number) => {
    const doc = tiny();
    doc.globals.secret = { type: 'int', default: 0, visible: false };
    doc.globals.answer = { type: 'string', default: '' };
    doc.intents = {
      guess: {
        params: { token: 'token', n: { type: 'int', in: '[1, 2]' } },
        gate: 'token.value > 0',
        effects: [
          { set: { 'token.value': 'token.value - 1' } },
          { if: 'n == game.secret', then: [{ set: { 'game.answer': "'right'" } }], else: [{ set: { 'game.answer': "'wrong'" } }] },
        ],
      },
    };
    doc.flow = [{ each: 't', in: "all.token.filter(x, x.id == 't1')", do: [{ prompt: { agent: 't', with: { token: 't' }, offer: ['guess'], repeat: true } }] }];
    const registry = compileWith(doc);
    const scenario = tinyScenario();
    scenario.game = { secret };
    scenario.entities[0].fields.value = 2;
    scenario.end = [];
    const { byName } = compileBehaviors(registry, tinyBehaviors({ fixed: { scores: { guess: 'n * 10 + token.value' } } }));
    const match = new Match(registry, loadScenario(registry, scenario), 1);
    match.advance();
    return { match, behavior: byName.get('fixed')! };
  };
  const runs = () => [guessing(1), guessing(2)];
  const captured = (run: ReturnType<typeof guessing>) => [captureDecision(run.match, run.behavior)];

  it('offers the same guesses at the same scores whatever the secret is', () => {
    const [one, two] = runs();
    expect([one, two].map(({ match }) => match.state.game.secret)).toEqual([1, 2]);
    expect(firstDifference(captured(one), captured(two))).toBeNull();
    const [{ request, scores }] = captured(one);
    expect(request.options).toEqual([1, 2].map((n) => ({ intent: 'guess', params: { token: 't1', n } })));
    expect(scores).toEqual([12, 22]);
  });

  it('refuses an index that is not on offer the same way in both, and records nothing', () => {
    const refusals = runs().map(({ match }) => {
      const before = match.snapshot();
      let refused: unknown;
      try {
        match.submit(2);
      } catch (error) {
        refused = error;
      }
      expect(refused).toBeInstanceOf(RuleError);
      expect(match.snapshot()).toEqual(before);
      return { code: (refused as RuleError).code, message: (refused as RuleError).message };
    });
    expect(refusals[0].code).toBe('no-option');
    expect(refusals[1]).toEqual(refusals[0]);
  });

  it('charges a right and a wrong guess the same, once, and tells them apart only by the public answer', () => {
    const [one, two] = runs();
    const effects = [one, two].map(({ match }) => {
      const from = match.log.length;
      match.submit(0);
      match.advance();
      return match.log.slice(from);
    });
    const [right, wrong] = effects;
    const choice = { t: 'intent', seat: 'a', agent: 't1', intent: 'guess', params: { token: 't1', n: 1 }, of: 2 };
    const witnessed = { t: 'perceive', kind: 'action', by: ['t2'], actor: 't1', intent: 'guess' };
    const cost = { t: 'set', id: 't1', field: 'value', value: 1 };
    expect(right).toMatchObject([choice, witnessed, cost, { t: 'global', field: 'answer', value: 'right' }]);
    expect(wrong).toMatchObject([choice, witnessed, cost, { t: 'global', field: 'answer', value: 'wrong' }]);
    expect(right.slice(0, 3)).toEqual(wrong.slice(0, 3));

    // The full results differ in the secret and the answer. The next decision differs in the answer alone.
    expect(one.match.state).toEqual({ ...two.match.state, game: { ...two.match.state.game, secret: 1, answer: 'right' } });
    const [next, other] = [captured(one), captured(two)];
    expect(firstDifference(next, other)).toEqual({ index: 0, path: ['request', 'state', 'game', 'answer'], left: 'right', right: 'wrong' });
    (other[0].request.state as { game: Record<string, unknown> }).game.answer = 'right';
    expect(firstDifference(next, other)).toBeNull();
  });
});

describe('a write to a computed map key', () => {
  it('writes one entry and keeps the rest', () => {
    const match = start();
    for (let i = 0; i < 3; i++) {
      match.advance();
      match.submit(0);
    }
    match.advance();
    expect(match.state.game.tally).toEqual({ a: 2, b: 1 });
    // Setup logs the starting map whole; each keyed write logs only { key, value }.
    expect(match.log.filter((event) => event.t === 'global' && event.field === 'tally').map((event) =>
      event.t === 'global' ? (event.key === undefined ? { value: event.value } : { key: event.key, value: event.value }) : null,
    )).toEqual([{ value: {} }, { key: 'a', value: 1 }, { key: 'b', value: 1 }, { key: 'a', value: 2 }]);
  });

  it('writes an entry of an entity\'s map, as a keyed event', () => {
    const doc = secretive((d) => {
      d.kinds.token.fields.marks = { type: 'map<color,int>', default: { red: 0, blue: 0 } };
      d.intents.bump.effects.push({ set: { 'token.marks[token.color]': 'token.marks[token.color] + 1' } });
    });
    const match = start(doc);
    match.advance();
    match.submit(0);
    match.advance();
    expect(match.state.entities.t1.fields.marks).toEqual({ red: 1, blue: 0 });
    expect(match.log.find((event) => event.t === 'set' && event.field === 'marks')).toMatchObject({ id: 't1', key: 'red', value: 1 });
  });

  it('refuses a key on something that is not a map, and a key of the wrong type', () => {
    expect(refusal(() => compileWith(secretive((d) => { d.intents.bump.effects.push({ set: { 'token.value[seat]': 1 } }); }))))
      .toMatch(/"value" has no keys/);
    expect(refusal(() => compileWith(secretive((d) => { d.intents.bump.effects.push({ set: { 'game.tally[token.value]': 1 } }); }))))
      .toMatch(/is int, but string is needed/);
  });

  it('refuses, when the write runs, a key the map\'s enum does not have', () => {
    const doc = secretive((d) => {
      d.kinds.token.fields.marks = { type: 'map<color,int>', default: { red: 0, blue: 0 } };
      d.intents.bump.effects.push({ set: { 'token.marks[seat]': 1 } });
    });
    const match = start(doc);
    match.advance();
    match.submit(0);
    expect(() => match.advance()).toThrow(/"a" is not a valid color/);
  });
});

describe('view and scores validation', () => {
  it('throws RuleError(missing) for an unknown seat in Match.view', () => {
    const match = start();
    expect(() => match.view('nonexistent')).toThrow(RuleError);
    try {
      match.view('nonexistent');
    } catch (err) {
      expect((err as RuleError).code).toBe('missing');
    }
  });

  it('validates explicit agent and refuses omitted agent without a matching pending decision in scores', () => {
    const match = start();
    const decision = match.advance()!;
    const { byName } = compileBehaviors(match.registry, tinyBehaviors({
      honest: { scores: { bump: 'token.secret' } },
    }));
    const honest = byName.get('honest')!;

    // Pending decision is for seat 'a' (t1), not seat 'b'.
    expect(() => match.scores(honest, 'b', decision.options)).toThrow(RuleError);
    expect(() => match.scores(honest, 'a', decision.options, 'missing')).toThrow(RuleError);
    expect(() => match.scores(honest, 'a', decision.options, 't2')).toThrow(RuleError);
  });
});
