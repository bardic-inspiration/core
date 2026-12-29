// Public kinds: a kind and its fields that every agent knows, read by offers and scores.

import { describe, expect, it } from 'vitest';
import {
  compile as compileRuleset, compileBehaviors, compileExpression, loadScenario as loadScenarioWith, Match, replay, type Behaviors, type Registry, type Scenario,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { formOffers, refusal, refusalInEveryForm, tiny } from './helpers.ts';


/**
 * Two players and their pieces on a 3 by 3 board. A player and a piece are public; a piece's owner, place and
 * weight are public and its mine is not; a ghost is a private kind. `heavy` reads a public field, `danger` a
 * private one and `chain` the one that does.
 */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5,
    ruleset: { id: 'pk', version: '1.0.0' },
    space: {
      grid: 'square', adjacency: 4, unit: 5, size: { min: [1, 1], max: [5, 5] },
      layers: { rock: { type: 'bool', default: false, mutable: true, public: true } },
      blocksMove: 'cell.rock',
    },
    kinds: {
      player: { public: true, agent: { seat: 'owner' }, fields: { owner: { type: 'seat', public: true } } },
      piece: {
        public: true,
        fields: {
          owner: { type: 'seat', public: true },
          pos: { type: 'cell', public: true },
          weight: { type: 'int', default: 1, public: true },
          mined: { type: 'bool', default: false },
        },
        derived: {
          heavy: { type: 'bool', value: 'self.weight > 1' },
          doubled: { type: 'int', value: 'self.weight * 2' },
          twice: { type: 'int', value: 'self.doubled * 2' },
          danger: { type: 'bool', value: 'self.mined' },
          chain: { type: 'bool', value: 'self.danger' },
        },
      },
      ghost: { fields: { n: { type: 'int', default: 0 } } },
    },
    relations: { next: { from: 'piece', to: 'piece', inverse: 'prev' } },
    reports: { tip: { fields: { text: 'string' } } },
    intents: {
      step: {
        actor: 'player',
        params: {
          piece: { type: 'piece', in: 'all.piece.filter(p, p.owner == actor.owner)' },
          to: { type: 'cell', in: 'neighbors(piece.pos)' },
        },
        effects: [{ set: { 'piece.pos': 'to' } }],
      },
      grow: {
        actor: 'player',
        params: { piece: { type: 'piece', in: 'all.piece.filter(p, p.owner == actor.owner && !p.heavy)' } },
        effects: [{ set: { 'piece.weight': 'piece.weight + 1' } }],
      },
    },
    flow: [{ while: 'true', do: [{ each: 'c', in: 'all.player', do: [{ prompt: { agent: 'c', offer: ['step', 'grow'] } }] }] }],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });

const scenarioDoc = (more: any[] = []): any => ({
  format: 5, scenario: { id: 'pair' }, ruleset: { id: 'pk', version: '1.0.0' }, seats: { a: {}, b: {}, ref: { referee: true } },
  space: { width: 3, height: 3, cells: [] },
  entities: [
    { kind: 'player', fields: { owner: 'a' } },
    { kind: 'player', fields: { owner: 'b' } },
    { kind: 'piece', fields: { owner: 'a', pos: [0, 0] } },
    { kind: 'piece', fields: { owner: 'b', pos: [2, 2] } },
    { kind: 'ghost' },
    ...more,
  ],
  end: [{ when: 'all.piece.exists(p, p.twice > 99)', outcome: {} }],
});
const load = (registry: Registry, more: any[] = []): Scenario => loadScenarioWith(registry, scenarioDoc(more));
const play = (registry = compile()): Match => new Match(registry, load(registry), 'seed');

/** The pieces a decision offers to step, with where each may go. */
const offered = (decision: { options: readonly { intent: string; params: Record<string, unknown> }[] }): string[] =>
  decision.options.map((o) => `${o.intent} ${JSON.stringify(o.params)}`);

describe('declaring what is public', () => {
  it('says in the compiled registry which kinds and fields are public, and leaves the rest private', () => {
    const registry = compile();
    expect(registry.kinds.get('piece')!.public).toBe(true);
    expect(registry.kinds.get('ghost')!.public).toBe(false);
    const fields = registry.kinds.get('piece')!.fields;
    expect([...fields].map(([name, spec]) => `${name}:${spec.public}`)).toEqual(['owner:true', 'pos:true', 'weight:true', 'mined:false']);
    expect(compile((d) => { d.kinds.piece.public = false; d.kinds.piece.fields.pos.public = false; d.kinds.piece.fields.owner.public = false; d.kinds.piece.fields.weight.public = false; d.intents = {}; d.flow = []; })
      .kinds.get('piece')!.public).toBe(false);
  });

  it('refuses a public field of a private kind, naming it', () => {
    expect(refusal(() => compile((d) => { d.kinds.ghost.fields.n.public = true; }))).toMatch(/kinds\.ghost\.fields\.n\.public: field "n" cannot be public: kind "ghost" is private/);
  });

  it('refuses a public field whose type names a private kind, at any depth', () => {
    for (const type of ['ghost', 'list<ghost>', 'map<string, ghost>', 'list<list<ghost>>']) {
      expect(refusal(() => compile((d) => { d.kinds.piece.fields.pet = { type, public: true }; })), type)
        .toMatch(/kinds\.piece\.fields\.pet\.public: field "pet" cannot be public: its type names the private kind "ghost"/);
    }
    expect(refusal(() => compile((d) => { d.kinds.piece.fields.pet = { type: 'list<piece>', public: true }; }))).toBe('');
    expect(refusal(() => compile((d) => { d.kinds.piece.fields.pet = { type: 'ghost' }; }))).toBe('');
  });

  it('refuses a public field that also says visible, and a public kind that says visible', () => {
    expect(refusal(() => compile((d) => { d.kinds.piece.fields.weight.visible = 'true'; }))).toMatch(/weight\.public: field "weight" cannot be public and also say visible/);
    expect(refusal(() => compile((d) => { d.kinds.piece.visible = 'true'; }))).toMatch(/kinds\.piece\.public: kind "piece" is public, so it cannot also say visible/);
  });

  it('allows a parameter of a public kind and refuses one of a private kind', () => {
    expect(refusal(() => compile())).toBe('');
    expect(refusal(() => compile((d) => { d.intents.step.params.g = { type: 'ghost', in: 'all.piece.map(p, p)' }; })))
      .toMatch(/params\.g: a parameter cannot be an entity of the private kind "ghost"/);
    expect(refusal(() => compile((d) => { d.intents.step.params.g = { type: 'list<piece>', in: '[all.piece]' }; })))
      .toMatch(/params\.g: a parameter may be an entity of a public kind, not a list or map of them/);
  });
});

describe('what an offer reads of a public kind', () => {
  const refused = (gate: string): string => refusalInEveryForm((form) => compile((d) => { d.intents.grow.gate = gate; formOffers(d, form); }));

  it('reads the list, ids, public fields, derived values over them, and the actor', () => {
    for (const gate of [
      'all.piece.exists(p, p.weight > 0)',
      'all.piece.exists(p, p.id == p.id)',
      'all.piece.exists(p, p.heavy)',
      'all.piece.exists(p, p.twice > 1)',
      "all.piece.exists(p, p['weight'] > 0)",
      'all.piece.size() > 0 && all.player.size() > 0',
      'actor.owner == actor.owner',
      'all.piece.exists(p, p == piece)',
      'piece.pos == piece.pos && piece.twice > 0',
      'all.piece.filter(p, p.owner == actor.owner).map(p, p.weight).size() > 0',
      'cel.bind(q, all.piece.first(), q.weight > 0)',
      'has(piece.weight)',
      'sortBy(all.piece, all.piece.map(p, p.weight)).size() > 0',
    ]) expect(refused(gate), gate).toBe('');
  });

  it('refuses a private kind, naming it', () => {
    expect(refused('all.ghost.size() > 0')).toMatch(/the kind "ghost" is private/);
    expect(refused("all['ghost'].size() > 0")).toMatch(/the kind "ghost" is private/);
    expect(refused('all.piece.exists(p, all.ghost.size() > 0)')).toMatch(/the kind "ghost" is private/);
    expect(refused('all.piece.map(p, p.next).size() > 0')).toMatch(/relation piece\.next is private/);
  });

  it('refuses a private field, naming it', () => {
    expect(refused('all.piece.exists(p, p.mined)')).toMatch(/the field piece\.mined is private/);
    expect(refused("all.piece.exists(p, p['mined'])")).toMatch(/the field piece\.mined is private/);
    expect(refused('piece.mined')).toMatch(/the field piece\.mined is private/);
    expect(refused('all.piece.exists(p, has(p.mined))')).toMatch(/the field piece\.mined is private/);
    expect(refused('all.piece.filter(p, p.owner == actor.owner).exists(p, p.mined)')).toMatch(/the field piece\.mined is private/);
    expect(refused('cel.bind(q, all.piece.first(), q.mined)')).toMatch(/the field piece\.mined is private/);
  });

  it('refuses a derived value that reads a private field, through any number of derived values', () => {
    expect(refused('all.piece.exists(p, p.danger)')).toMatch(/the derived value piece\.danger cannot be read: .*the field piece\.mined is private/);
    expect(refused('all.piece.exists(p, p.chain)')).toMatch(/the derived value piece\.chain cannot be read: the derived value piece\.danger cannot be read: .*the field piece\.mined is private/);
  });

  it('refuses a private read whatever stands before the dot', () => {
    for (const receiver of [
      '(all.piece)[0]', '((all.piece))[0]', '((all).piece)[0]', "(all)['piece'][0]", '(true ? all.piece : all.piece)[0]', '(piece == piece ? piece : all.piece[0])',
      '(all.piece.filter(p, p.weight > 0))[0]', '(all.piece + all.piece)[0]', '(all.piece).first()', '(sortBy(all.piece, all.piece.map(p, p.weight)))[0]',
      "([piece])[0]", "({'a': piece})['a']", '(all.piece.map(p, p)).first()', '(cel.bind(q, (all.piece)[0], q))',
      "(all.piece.filter(p, p.owner == ')'))[0]", '(all.piece // ) the board (\n)[0]', "(all.piece.filter(p, p.owner != '\u{1f600}('))[0]",
    ]) {
      expect(refused(`${receiver}.mined`), receiver).toMatch(/the field piece\.mined is private/);
      expect(refused(`${receiver}['mined']`), receiver).toMatch(/the field piece\.mined is private/);
      expect(refused(`${receiver}.danger`), receiver).toMatch(/the derived value piece\.danger cannot be read/);
      expect(refused(`cel.bind(q, ${receiver}, (q).mined)`), receiver).toMatch(/the field piece\.mined is private/);
      expect(refused(`[${receiver}].exists(q, (q).mined)`), receiver).toMatch(/the field piece\.mined is private/);
      expect(refused(`${receiver}.weight > 0`), receiver).toBe('');
    }
    expect(refused('(all.piece).exists(p, (p).mined)')).toMatch(/the field piece\.mined is private/);
    expect(refused('(all.piece).filter(p, true).exists(q, [q].exists(r, (r).mined))')).toMatch(/the field piece\.mined is private/);
    // `bind` runs whatever it is called on, which the checker never looks at.
    expect(refused('all.bind(q, all.piece[0], q.mined)')).toMatch(/cannot be determined|is private/);
  });

  it('asks `has` only of what an agent may read, along the whole chain', () => {
    const chain = (gate: string): string => refusalInEveryForm((form) => compile((d) => {
      d.kinds.piece.fields.twin = { type: 'piece', public: true };
      d.kinds.piece.fields.spy = 'piece';
      d.intents.grow.gate = form(gate);
    }));
    expect(chain('has(piece.twin.weight)')).toBe('');
    expect(chain('has(piece.twin.nothing)')).toBe('');
    expect(chain('has(piece.twin.mined)')).toMatch(/the field piece\.mined is private/);
    expect(chain('has(piece.spy.weight)')).toMatch(/the field piece\.spy is private/);
    expect(chain('has(all.ghost)')).toMatch(/the kind "ghost" is private/);
    expect(chain('has(piece.nothing.weight)')).toMatch(/cannot be determined/);
  });

  it('gives a derived value in a cycle the same verdict whichever is read first, and again after a refusal', () => {
    // Each reads the others over other pieces, which only play can tell from a cycle, and one reads a private field.
    const others = (name: string) => `all.piece.filter(p, p.weight > self.weight).exists(p, p.${name})`;
    const names = ['one', 'two', 'three'];
    const registry = (): Registry => compile((d) => {
      Object.assign(d.kinds.piece.derived, {
        one: { type: 'bool', value: others('two') }, two: { type: 'bool', value: `${others('three')} || ${others('one')}` },
        three: { type: 'bool', value: `${others('one')} || self.mined` },
        open: { type: 'bool', value: others('shut') }, shut: { type: 'bool', value: others('open') },
      });
    });
    const read = (on: Registry, name: string): string => refusal(() => compileBehaviors(on, {
      format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'pk', version: '1.0.0' }, behaviors: { eager: { intents: { step: `piece.${name} ? 1 : 2` } } },
    }));
    const alone = new Map(names.map((name) => [name, read(registry(), name)]));
    for (const name of names) expect(alone.get(name)).toMatch(new RegExp(`the derived value piece\\.${name} cannot be read: .*the field piece\\.mined is private`));
    for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const on = registry();
      for (const at of [...order, ...order]) expect(read(on, names[at]), `${names[at]} in ${order}`).toBe(alone.get(names[at]));
      expect([read(on, 'open'), read(on, 'shut')]).toEqual(['', '']);
    }
  });

  it('refuses a relation', () => {
    expect(refused('all.piece.exists(p, p.next.size() > 0)')).toMatch(/the relation piece\.next is private/);
    expect(refused('all.piece.exists(p, p.prev.size() > 0)')).toMatch(/the relation piece\.prev is private/);
    expect(refused('actor.owner == "a" && all.piece.exists(p, p["next"].size() > 0)')).toMatch(/the relation piece\.next is private/);
  });

  it('refuses every way to lose an entity\'s type', () => {
    for (const gate of [
      'dyn(all).ghost.size() > 0',
      "dyn(all)['ghost'].size() > 0",
      'dyn(all.piece[0]).mined == true',
      'dyn(piece).mined == true',
      'dyn(actor).owner == "a"',
      '[all.piece[0], 1][0].mined == true',
      "{'a': all.piece[0], 'b': 1}['a'].mined == true",
      "{'a': all.piece[0]}['a'].mined",
      'all.piece.map(p, dyn(p)).exists(q, q.mined)',
      'cel.bind(q, dyn(piece), q.mined == true)',
      "dyn(all.piece)[0].danger == true",
      'size(dyn(all).ghost) > 0',
      "[all][0].ghost.size() > 0",
      "(true ? all.piece[0] : dyn(1)).mined == true",
    ]) expect(refused(gate), gate).not.toBe('');
  });

  it('refuses a member or a kind that is computed, not named', () => {
    const name = "'mi' + 'ned'";
    expect(refused(`all.piece.exists(p, p[${name}] == true)`)).not.toBe('');
    expect(refused(`all[${"'gh' + 'ost'"}].size() > 0`)).not.toBe('');
    expect(refused('all.piece.exists(p, p[piece.owner] == true)')).not.toBe('');
  });

  it('refuses awareness and another agent\'s recall, which are not evidence', () => {
    expect(refused("aware(piece, 'mined')")).toMatch(/aware reads what an agent knows beyond its own evidence/);
    expect(refused('aware(piece)')).toMatch(/aware reads/);
    expect(refused('recallOf(actor).tip.size() > 0')).toMatch(/recallOf reads/);
    expect(refused('all.player.exists(q, recallOf(q).tip.size() > 0)')).toMatch(/recallOf reads/);
  });

  const changed = (change: (doc: any) => void): string => refusalInEveryForm((form) => compile((d) => { change(d); formOffers(d, form); }));

  it('reads the actor only where the intent\'s actor kind is public, and never in a prompt binding', () => {
    expect(changed((d) => { d.kinds.player.public = false; d.intents.grow.gate = 'actor.owner == "a"'; })).toMatch(/"actor" is outside the agent's evidence/);
    expect(changed((d) => { d.intents.say = { actor: 'player', params: { word: 'string' }, effects: [] }; d.flow[0].do[0].do[0].prompt.offer = ['say']; d.flow[0].do[0].do[0].prompt.with = { word: 'actor.owner' }; }))
      .toMatch(/prompt\.with\.word: "actor" is outside the agent's evidence/);
    expect(changed((d) => { d.intents.grow.gate = 'actor.owner == "a"'; })).toBe('');
    expect(changed((d) => { d.intents.grow.params.piece.in = 'all.piece.filter(p, p.owner == actor.owner)'; d.intents.grow.params.n = { type: 'int', range: { min: '0', max: 'actor.owner == "a" ? 2 : 1' } }; })).toBe('');
  });

  it('refuses a private derived value even when the kind and the intent read it indirectly in a bound', () => {
    expect(changed((d) => { d.intents.grow.params.n = { type: 'int', range: { min: '0', max: 'all.piece.first().danger ? 2 : 1' } }; })).toMatch(/piece\.danger cannot be read/);
  });
});

describe('aware(e, field)', () => {
  it('names a field or derived value of the kind, whatever stands for the entity', () => {
    const registry = compile();
    const refused = (source: string): string => refusalInEveryForm((form) => compileExpression(registry, form(source)));
    for (const entity of ['all.piece[0]', '(all.piece)[0]', '((all).piece)[0]', '(all.piece.filter(p, true)).first()', 'cel.bind(q, (all.piece)[0], q)', '(true ? all.piece[0] : all.piece[1])']) {
      expect(refused(`aware(${entity}, 'nope')`), entity).toMatch(/kind "piece" has no field or derived value "nope"/);
      expect(refused(`aware(${entity}, 'mined') && aware(${entity}, 'danger')`), entity).toBe('');
    }
    expect(refused("(all.piece).exists(p, aware((p), 'nope'))")).toMatch(/has no field or derived value "nope"/);
  });
});

describe('what a score reads of a public kind', () => {
  const behaviors = (registry: Registry, scores: Record<string, string>, goals?: unknown[]): Behaviors =>
    compileBehaviors(registry, {
      format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'pk', version: '1.0.0' }, behaviors: { eager: { intents: scores, ...(goals ? { goals } : {}) } },
    });
  const bad = (scores: Record<string, string>, goals?: any[]): string => refusalInEveryForm((form) => behaviors(
    compile(), Object.fromEntries(Object.entries(scores).map(([intent, source]) => [intent, form(source)])), goals?.map((goal) => ({ ...goal, when: form(goal.when) })),
  ));

  it('reads the actor, the parameters, and public fields', () => {
    expect(bad({ step: 'piece.weight + (actor.owner == "a" ? 1 : 0)', grow: 'all.piece.size()' })).toBe('');
    expect(bad({ step: '1' }, [{ name: 'g', when: 'piece.heavy && actor.owner == "a"', scale: { step: 2 } }])).toBe('');
  });

  it('refuses what an offer refuses', () => {
    expect(bad({ step: 'piece.mined ? 1 : 2' })).toMatch(/the field piece\.mined is private/);
    expect(bad({ step: 'all.ghost.size()' })).toMatch(/the kind "ghost" is private/);
    expect(bad({ step: 'piece.chain ? 1 : 2' })).toMatch(/piece\.chain cannot be read/);
    expect(bad({ step: 'dyn(piece).mined == true ? 1 : 2' })).not.toBe('');
    expect(bad({ step: '1' }, [{ name: 'g', when: 'all.piece.exists(p, p.mined)', scale: { step: 2 } }])).toMatch(/the field piece\.mined is private/);
    expect(bad({ step: 'recallOf(actor).tip.size()' })).toMatch(/recallOf reads/);
  });

  it('scores an option by what the agent reads of the entities', () => {
    const registry = compile();
    const scenario = load(registry);
    const set = behaviors(registry, { step: 'piece.owner == actor.owner ? all.piece.size() + piece.weight : 0', grow: '1' });
    const match = new Match(registry, scenario, 'seed');
    const decision = match.advance()!;
    const scores = match.scores(set.byName.get('eager')!, decision.seat, decision.options, decision.agent);
    expect(scores).toEqual(decision.options.map((o) => (o.intent === 'step' ? 3 : 1)));
  });
});

describe('what a driver is offered', () => {
  it('offers an entity of a public kind as its id, and binds the live entity in effects', () => {
    const match = play();
    const decision = match.advance()!;
    expect(decision.agent).toBe('player#1');
    const steps = decision.options.filter((o) => o.intent === 'step');
    expect(new Set(steps.map((o) => o.params.piece))).toEqual(new Set(['piece#1']));
    expect(offered(decision)).toContain('grow {"piece":"piece#1"}');
    match.submit(decision.options.findIndex((o) => o.intent === 'grow'));
    expect(match.advance()!.agent).toBe('player#2');
    expect(match.state.entities['piece#1'].fields.weight).toBe(2);
    const own = match.advance()!;
    match.submit(own.options.findIndex((o) => o.intent === 'step'));
    match.advance();
    expect(match.state.entities['piece#2'].fields.pos).not.toEqual({ x: 2, y: 2 });
  });

  it('refuses an id that is not in the domain', () => {
    const match = play();
    const decision = match.advance()!;
    expect(decision.options.some((o) => o.params.piece === 'piece#2')).toBe(false);
  });
});

describe('what changes the next offer', () => {
  const cells = (decision: { options: readonly { intent: string; params: Record<string, unknown> }[] }): string[] => offered(decision).sort();
  const same = (a: Match, b: Match): void => {
    const [x, y] = [a.advance()!, b.advance()!];
    expect(x.agent).toBe(y.agent);
    expect(cells(x)).toEqual(cells(y));
  };

  it('shows every agent a public creation, live and replayed', () => {
    const registry = compile();
    const scenario = load(registry);
    const match = new Match(registry, scenario, 'seed');
    const before = cells(match.advance()!);
    match.author('ref', [{ create: { kind: 'piece', fields: { owner: 'a', pos: { x: 1, y: 1 } } } }]);
    const after = match.advance()!;
    expect(cells(after)).not.toEqual(before);
    expect(offered(after)).toContain('grow {"piece":"piece#3"}');
    expect(cells(replay(registry, scenario, match.log).advance()!)).toEqual(cells(after));
    expect(Match.restore(registry, scenario, replay(registry, scenario, match.log).snapshot()).advance()!.options).toEqual(after.options);
    // The other agent sees it too, once it is asked.
    match.submit(0);
    match.author('ref', [{ create: { kind: 'piece', fields: { owner: 'b', pos: { x: 1, y: 2 } } } }]);
    const second = match.advance()!;
    expect(second.agent).toBe('player#2');
    expect(offered(second)).toContain('grow {"piece":"piece#4"}');
  });

  it('shows every agent a public destruction', () => {
    const registry = compile();
    const scenario = load(registry);
    const match = new Match(registry, scenario, 'seed');
    const before = cells(match.advance()!);
    match.author('ref', [{ destroy: 'piece#1' }]);
    const after = match.advance()!;
    expect(cells(after)).not.toEqual(before);
    expect(offered(after).some((line) => line.includes('piece#1'))).toBe(false);
    expect(cells(replay(registry, scenario, match.log).advance()!)).toEqual(cells(after));
  });

  it('shows every agent a write to a public field, through a derived value that was cached', () => {
    const registry = compile();
    const scenario = load(registry);
    const match = new Match(registry, scenario, 'seed');
    const before = match.advance()!;
    expect(offered(before)).toContain('grow {"piece":"piece#1"}');
    // The scenario's end condition reads `twice`, so it is cached now.
    expect(match.state.entities['piece#1'].fields.weight).toBe(1);
    match.author('ref', [{ set: { id: 'piece#1', field: 'weight', value: 5 } }]);
    const after = match.advance()!;
    expect(offered(after)).not.toContain('grow {"piece":"piece#1"}');
    expect(cells(replay(registry, scenario, match.log).advance()!)).toEqual(cells(after));
    match.author('ref', [{ set: { id: 'piece#1', field: 'weight', value: 1 } }]);
    expect(offered(match.advance()!)).toContain('grow {"piece":"piece#1"}');
  });

  it('shows every agent a write that moves a public place', () => {
    const registry = compile();
    const match = new Match(registry, load(registry), 'seed');
    const before = cells(match.advance()!);
    match.author('ref', [{ set: { id: 'piece#1', field: 'pos', value: { x: 1, y: 1 } } }]);
    expect(cells(match.advance()!)).not.toEqual(before);
  });

  it('shows no agent the creation, destruction, or write of anything private', () => {
    const registry = compile();
    const scenario = load(registry);
    const match = new Match(registry, scenario, 'seed');
    const before = match.advance()!.options;
    match.author('ref', [{ create: { kind: 'ghost', fields: { n: 1 } } }]);
    expect(match.advance()!.options).toEqual(before);
    match.author('ref', [{ set: { id: 'ghost#1', field: 'n', value: 2 } }]);
    expect(match.advance()!.options).toEqual(before);
    match.author('ref', [{ set: { id: 'piece#1', field: 'mined', value: true } }]);
    expect(match.advance()!.options).toEqual(before);
    match.author('ref', [{ destroy: 'ghost#1' }]);
    expect(match.advance()!.options).toEqual(before);
    expect(replay(registry, scenario, match.log).advance()!.options).toEqual(before);
  });

  it('numbers an entity of a public kind that a rule made while the match played in its kind, and shows it', () => {
    const registry = compile((d) => {
      d.intents.grow.effects.push({ create: { kind: 'piece', fields: { owner: 'actor.owner', pos: 'piece.pos' } } });
    });
    const match = new Match(registry, load(registry), 'seed');
    const first = match.advance()!;
    match.submit(first.options.findIndex((o) => o.intent === 'grow'));
    match.advance();
    expect(Object.keys(match.state.entities).filter((id) => id.startsWith('piece'))).toEqual(['piece#1', 'piece#2', 'piece#3']);
    expect(match.request().entities.piece.map((piece) => piece.id)).toEqual(['piece#1', 'piece#2', 'piece#3']);
  });
});

describe('ids that core assigns to a public entity', () => {
  /** The same match with one hidden creation more, which the first never makes. */
  const pair = (): [Match, Match] => {
    const registry = compile();
    const scenario = load(registry);
    const plain = new Match(registry, scenario, 'seed');
    const hidden = new Match(registry, scenario, 'seed');
    hidden.author('ref', [{ create: { kind: 'ghost', fields: { n: 9 } } }, { create: { kind: 'ghost', fields: {} } }]);
    return [plain, hidden];
  };

  it('count their own kind alone, so one hidden creation moves nothing public', () => {
    const [plain, hidden] = pair();
    for (const match of [plain, hidden]) match.author('ref', [{ create: { kind: 'piece', fields: { owner: 'a', pos: { x: 1, y: 1 } } } }]);
    expect(Object.keys(plain.state.entities).filter((id) => id.startsWith('piece'))).toEqual(['piece#1', 'piece#2', 'piece#3']);
    expect(Object.keys(hidden.state.entities).filter((id) => id.startsWith('piece'))).toEqual(['piece#1', 'piece#2', 'piece#3']);
    expect(plain.advance()!.options).toEqual(hidden.advance()!.options);
    expect(Object.keys(hidden.state.entities).filter((id) => id.startsWith('ghost'))).toHaveLength(3);
  });

  it('are not reused after a destruction', () => {
    const registry = compile();
    const match = new Match(registry, load(registry), 'seed');
    match.author('ref', [{ destroy: 'piece#2' }, { create: { kind: 'piece', fields: { owner: 'b', pos: { x: 2, y: 2 } } } }]);
    expect(Object.keys(match.state.entities).filter((id) => id.startsWith('piece'))).toEqual(['piece#1', 'piece#3']);
  });

  it('replay and restore to the same ids', () => {
    const registry = compile();
    const scenario = load(registry);
    const match = new Match(registry, scenario, 'seed');
    match.author('ref', [{ create: { kind: 'ghost', fields: {} } }, { create: { kind: 'piece', fields: { owner: 'a', pos: { x: 1, y: 1 } } } }]);
    const again = replay(registry, scenario, match.log);
    expect(Object.keys(again.state.entities)).toEqual(Object.keys(match.state.entities));
    again.advance();
    const restored = Match.restore(registry, scenario, again.snapshot());
    restored.author('ref', [{ create: { kind: 'piece', fields: { owner: 'b', pos: { x: 1, y: 2 } } } }]);
    expect(Object.keys(restored.state.entities)).toContain('piece#4');
  });

  it('count the ids core gave in a private kind, whatever else was made before', () => {
    const registry = compile();
    const match = new Match(registry, load(registry), 'seed');
    expect(Object.keys(match.state.entities).filter((id) => id.startsWith('ghost'))).toEqual(['ghost#1']);
    match.author('ref', [{ create: { kind: 'ghost', fields: {} } }]);
    expect(Object.keys(match.state.entities).filter((id) => id.startsWith('ghost'))).toEqual(['ghost#1', 'ghost#2']);
  });

});
