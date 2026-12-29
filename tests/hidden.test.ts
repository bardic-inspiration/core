// Hidden information and computed map keys: the two things the format gained
// for poker and for spell slots. Tested here on the tiny ruleset, apart from
// any game.

import { describe, expect, it } from 'vitest';
import { compileBehaviors, Match, RuleError } from '../src/index.ts';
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

  it('supports whole-entity hiding, relation filtering, and self-existence', () => {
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
  });

  it('supports multi-agent-kind visible maps with a default', () => {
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
  });

  it('refuses a visibility rule that is not a yes or no, or that reads what is out of scope', () => {
    expect(refusal(() => compileWith(secretive((doc) => { doc.kinds.token.fields.secret.visible = 'self.value'; }))))
      .toMatch(/kinds\.token\.fields\.secret\.visible: is int, but bool is needed/);
    expect(refusal(() => compileWith(secretive((doc) => { doc.globals.vault.visible = 'self.owner == viewer'; }))))
      .toMatch(/globals\.vault\.visible/);
    expect(refusal(() => compileWith(secretive((doc) => { doc.intents.bump.params = { viewer: 'string' }; }))))
      .toMatch(/"viewer" is a reserved name/);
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
      d.intents.bump.effects.push({ set: { 'actor.marks[actor.color]': 'actor.marks[actor.color] + 1' } });
    });
    const match = start(doc);
    match.advance();
    match.submit(0);
    match.advance();
    expect(match.state.entities.t1.fields.marks).toEqual({ red: 1, blue: 0 });
    expect(match.log.find((event) => event.t === 'set' && event.field === 'marks')).toMatchObject({ id: 't1', key: 'red', value: 1 });
  });

  it('refuses a key on something that is not a map, and a key of the wrong type', () => {
    expect(refusal(() => compileWith(secretive((d) => { d.intents.bump.effects.push({ set: { 'actor.value[seat]': 1 } }); }))))
      .toMatch(/"value" has no keys/);
    expect(refusal(() => compileWith(secretive((d) => { d.intents.bump.effects.push({ set: { 'game.tally[actor.value]': 1 } }); }))))
      .toMatch(/is int, but string is needed/);
  });

  it('refuses, when the write runs, a key the map\'s enum does not have', () => {
    const doc = secretive((d) => {
      d.kinds.token.fields.marks = { type: 'map<color,int>', default: { red: 0, blue: 0 } };
      d.intents.bump.effects.push({ set: { 'actor.marks[seat]': 1 } });
    });
    const match = start(doc);
    match.advance();
    match.submit(0);
    expect(() => match.advance()).toThrow(/"a" is not a valid color/);
  });
});

describe('view and choice validation', () => {
  it('throws RuleError(missing) for an unknown seat in Match.view', () => {
    const match = start();
    expect(() => match.view('nonexistent')).toThrow(RuleError);
    try {
      match.view('nonexistent');
    } catch (err) {
      expect((err as RuleError).code).toBe('missing');
    }
  });

  it('explains only a pending choice for a live agent of the deciding seat', () => {
    const match = start();
    const { byName } = compileBehaviors(match.registry, tinyBehaviors({
      steady: { intents: { bump: 1 } },
    }));
    const steady = byName.get('steady')!;
    const explain = () => match.explainChoice(steady);
    expect(explain).toThrow(RuleError);
    expect(explain).toThrow(expect.objectContaining({ code: 'no-decision' }));
    match.advance();
    expect(explain()).toMatchObject({ seat: 'a', agent: 't1', options: [{ score: 1 }] });

    // Keep the offer frozen, but make its agent missing or owned by the other seat.
    const { t1, ...others } = match.state.entities;
    match.state = { ...match.state, entities: others };
    expect(explain).toThrow(RuleError);
    expect(explain).toThrow(expect.objectContaining({ code: 'missing' }));
    match.state = { ...match.state, entities: { ...others, t1: { ...t1, fields: { ...t1.fields, owner: 'b' } } } };
    expect(explain).toThrow(RuleError);
    expect(explain).toThrow(expect.objectContaining({ code: 'not-allowed' }));
  });
});
