// Evidence scope: everything that shapes an offer or a score reads the deciding
// agent's evidence and the public map, and nothing else of the world.

import { describe, expect, it } from 'vitest';
import {
  compileBehaviors, loadScenario as loadScenarioWith, Match, replay, RuleError, type Behaviors, type Registry, type Scenario, compile as compileRuleset } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { formOffers, refusal, refusalInEveryForm } from './helpers.ts';


/** Two scouts on a 3 by 3 map. A rock is public and a trap is not. A scout is told where it stands and what it was told. */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5,
    ruleset: { id: 'ev', version: '1.0.0' },
    enums: { mood: ['calm', 'wary'] },
    tables: { limit: 2 },
    globals: { secret: { type: 'string', default: 'hidden' } },
    space: {
      grid: 'square', adjacency: 8, unit: 5, size: { min: [1, 1], max: [5, 5] },
      layers: { rock: { type: 'bool', default: false, mutable: true, public: true }, trap: { type: 'bool', default: false, mutable: true } },
      blocksMove: 'cell.rock',
      blocksSight: 'cell.rock',
    },
    kinds: {
      scout: { agent: { seat: 'owner' }, fields: { owner: 'seat', pos: 'cell', pride: { type: 'int', default: 1 } }, derived: { twice: { type: 'int', value: 'self.pride * 2' } } },
      guard: { agent: { seat: 'owner' }, fields: { owner: 'seat' } },
    },
    reports: {
      here: { fields: { at: 'cell' } },
      tip: { fields: { text: 'string', mood: 'mood' } },
      glance: { recall: false, fields: { n: 'int' } },
    },
    intents: {
      go: {
        actor: 'scout',
        params: { to: { type: 'cell', in: 'neighbors(reports.here[0].fields.at)' } },
        effects: [{ set: { 'actor.pos': 'to' } }],
      },
      trust: {
        actor: 'scout',
        gate: "recall.tip.exists(r, r.key == 'sword')",
        effects: [{ set: { 'actor.pride': 'actor.pride + 1' } }],
      },
    },
    flow: [{
      while: 'true',
      do: [{
        each: 'c',
        in: 'all.scout',
        do: [
          { observe: { to: 'c', report: 'here', key: "'me'", with: { at: 'c.pos' } } },
          { prompt: { agent: 'c', offer: ['go', 'trust'] } },
        ],
      }],
    }],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });
const scenarioDoc = (): any => ({
  format: 5, scenario: { id: 'pair' }, ruleset: { id: 'ev', version: '1.0.0' }, seats: { a: {}, b: {}, ref: { referee: true } },
  space: { width: 3, height: 3, cells: [] },
  entities: [
    { id: 's1', kind: 'scout', fields: { owner: 'a', pos: [0, 0] } },
    { id: 's2', kind: 'scout', fields: { owner: 'b', pos: [2, 2] } },
    { id: 'g1', kind: 'guard', fields: { owner: 'a' } },
  ],
  end: [{ when: 'game.secret == "never"', outcome: {} }],
});
const load = (registry: Registry): Scenario => loadScenarioWith(registry, scenarioDoc());
const play = (registry = compile()) => new Match(registry, load(registry), 'seed');
const cells = (decision: { options: readonly { params: Record<string, unknown> }[] }): string[] =>
  decision.options.filter((o) => 'to' in o.params).map((o) => JSON.stringify(o.params.to)).sort();

describe('evidence lists', () => {
  it('are typed lists of key and fields, in UTF-16 key order, and empty when nothing is held', () => {
    const registry = compile((doc) => {
      doc.intents.count = {
        actor: 'scout',
        params: { k: { type: 'string', in: 'recall.tip.map(r, r.key)' } },
        effects: [],
      };
      doc.flow[0].do[0].do.unshift(
        { observe: { to: 'c', report: 'tip', key: "'b'", with: { text: "'x'", mood: "'calm'" } } },
        { observe: { to: 'c', report: 'tip', key: "'B'", with: { text: "'y'", mood: "'wary'" } } },
      );
      doc.flow[0].do[0].do[doc.flow[0].do[0].do.length - 1].prompt.offer = ['count'];
    });
    const match = play(registry);
    expect(match.advance()!.options.filter((o) => o.intent === 'count').map((o) => o.params.k)).toEqual(['B', 'b']);
  });

  it('reads a report type with no recall as current evidence only, and refuses its recall', () => {
    const registry = compile((doc) => { doc.intents.trust.gate = 'reports.glance.size() == 0'; });
    expect(play(registry).advance()!.options.map((o) => o.intent)).toContain('trust');
    expect(refusal(() => compile((doc) => { doc.intents.trust.gate = 'recall.glance.size() == 0'; }))).toMatch(/glance/);
    expect(refusal(() => compile((doc) => { doc.intents.trust.gate = 'reports.nope.size() == 0'; }))).toMatch(/nope/);
  });
});

describe('what an offer cannot read', () => {
  const refused = (change: (doc: any) => void): string => refusalInEveryForm((form) => compile((d) => { change(d); formOffers(d, form); }));

  it('refuses world globals, entities, seats and effect locals, in a gate, a domain, a bound, and a prompt binding', () => {
    expect(refused((d) => { d.intents.trust.gate = "game.secret == 'hidden'"; })).toMatch(/intents\.trust\.gate\.0: "game" is outside/);
    expect(refused((d) => { d.intents.trust.gate = 'all.scout.size() > 0'; })).toMatch(/the kind "scout" is private/);
    expect(refused((d) => { d.intents.trust.gate = 'seat == seat'; })).toMatch(/"seat" is outside/);
    expect(refused((d) => { d.intents.trust.gate = 'actor.pride > 0'; })).toMatch(/"actor" is outside/);
    expect(refused((d) => { d.intents.go.params.to.in = 'neighbors(all.scout[0].pos)'; })).toMatch(/params\.to\.in: the kind "scout" is private/);
    expect(refused((d) => {
      d.intents.pick = { actor: 'scout', params: { n: { type: 'int', range: { min: '0', max: 'game.turns' } } }, effects: [] };
    })).toMatch(/range\.max: "game" is outside/);
    expect(refused((d) => {
      d.intents.pick = { actor: 'scout', params: { n: { type: 'int', range: { min: '0', max: '2', step: 'game.n' } } }, effects: [] };
    })).toMatch(/range\.step: "game" is outside/);
    expect(refused((d) => {
      d.intents.say = { actor: 'scout', params: { word: 'string' }, effects: [] };
      d.flow[0].do[0].do[1].prompt.offer = ['say'];
      d.flow[0].do[0].do[1].prompt.with = { word: 'c.id' };
    })).toMatch(/prompt\.with\.word: "c" is outside/);
  });

  it('refuses a secret bound to a public parameter at the binding', () => {
    expect(refused((d) => {
      d.intents.say = { actor: 'scout', params: { secret: 'string' }, effects: [] };
      d.flow[0].do[0].do[1].prompt.offer = ['say'];
      d.flow[0].do[0].do[1].prompt.with = { secret: 'game.secret' };
    })).toMatch(/prompt\.with\.secret: "game" is outside/);
  });

  it('refuses a read through a derived value or an entity', () => {
    expect(refused((d) => { d.intents.trust.gate = 'all.scout[0].twice > 0'; })).toMatch(/the kind "scout" is private/);
    expect(refused((d) => { d.intents.trust.gate = 'game.secret.size() > 0'; })).toMatch(/"game" is outside/);
    expect(refused((d) => { d.intents.trust.gate = "recallOf(all.scout[0]).tip.size() > 0"; })).toMatch(/"recallOf"|recallOf|the kind "scout" is private/);
  });

  it('refuses another observer, the random stream, and memory, in scores and goals', () => {
    const behaviors = (scores: Record<string, string>, goals?: any[]) => (form: (source: string) => string) => ({
      format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'ev', version: '1.0.0' }, behaviors: { eager: {
        intents: Object.fromEntries(Object.entries(scores).map(([intent, source]) => [intent, form(source)])),
        ...(goals ? { goals: goals.map((goal) => ({ ...goal, when: form(goal.when) })) } : {}),
      } },
    });
    const registry = compile();
    const bad = (doc: ReturnType<typeof behaviors>) => refusalInEveryForm((form) => compileBehaviors(registry, doc(form)));
    expect(bad(behaviors({ trust: 'game.secret.size()' }))).toMatch(/"game" is outside/);
    expect(bad(behaviors({ trust: 'memory.actions.size()' }))).toMatch(/"memory" is outside/);
    expect(bad(behaviors({ trust: 'seat == seat ? 1 : 2' }))).toMatch(/"seat" is outside/);
    expect(bad(behaviors({ trust: '1' }, [{ name: 'g', when: 'all.scout.size() > 0', scale: { trust: 2 } }]))).toMatch(/the kind "scout" is private/);
    expect(bad(behaviors({ trust: 'recall.tip.size()', go: 'reports.here[0].fields.at.x' }))).toBe('');
  });

  it('refuses a parameter or binding named actor, and a parameter of a private kind', () => {
    expect(refused((d) => { d.intents.go.params.actor = 'string'; })).toMatch(/params\.actor: "actor" is bound in effects only/);
    expect(refused((d) => { d.flow[0].do[0].do[1].prompt.with = { actor: 'c' }; })).toMatch(/with\.actor: "actor" is bound in effects only/);
    expect(refused((d) => { d.intents.go.params.who = { type: 'scout' }; })).toMatch(/params\.who: a parameter cannot be an entity of the private kind "scout"/);
  });

  it('allows tables, the space dimensions, prior parameters, enum values and pure operations', () => {
    expect(() => compile((d) => {
      d.intents.go.params.to.in = 'neighbors(reports.here[0].fields.at).filter(c, distance(c, reports.here[0].fields.at) <= tables.limit && c.x < space.width)';
      d.intents.trust.gate = "recall.tip.exists(r, r.fields.mood == 'calm') || reports.tip.size() < 3";
    })).not.toThrow();
  });
});

describe('the public map', () => {
  const refused = (gate: string): string => refusalInEveryForm((form) => compile((d) => { d.intents.trust.gate = form(gate); }));

  it('reads a public layer and the geometry that follows public layers', () => {
    for (const gate of [
      'cellAt(reports.here[0].fields.at).rock', 'inBounds(reports.here[0].fields.at)', 'cellsWithin(reports.here[0].fields.at, 2).size() > 0',
      'lineOfSight(reports.here[0].fields.at, reports.here[0].fields.at)', 'distance(reports.here[0].fields.at, reports.here[0].fields.at) == 0',
    ]) expect(refused(gate), gate).toBe('');
  });

  it('refuses a private layer, naming it', () => {
    expect(refused('cellAt(reports.here[0].fields.at).trap')).toMatch(/layer "trap" is private/);
    expect(refused("cellAt(reports.here[0].fields.at)['trap']")).toMatch(/layer "trap" is private/);
    expect(refused('cellsWithin(reports.here[0].fields.at, 1).exists(c, cellAt(c).trap)')).toMatch(/layer "trap" is private/);
    expect(refused('cellsWithin(reports.here[0].fields.at, 1).map(c, cellAt(c)).exists(m, m.trap)')).toMatch(/layer "trap" is private/);
  });

  it('closes the geometry that follows a private layer', () => {
    const closed = (doc: any, rule: 'blocksMove' | 'blocksSight') => { doc.space[rule] = 'cell.trap'; };
    const move = (gate: string) => refusal(() => compile((d) => { closed(d, 'blocksMove'); d.intents.trust.gate = gate; d.intents.go.params.to.in = 'cellsWithin(reports.here[0].fields.at, 1)'; }));
    expect(move('true')).toMatch(/cellsWithin follows blocksMove, which reads the private layer "trap"/);
    for (const call of ['inBounds(reports.here[0].fields.at)', 'neighbors(reports.here[0].fields.at).size() > 0']) {
      expect(refusal(() => compile((d) => { closed(d, 'blocksMove'); d.intents.go.params.to.in = 'neighbors(reports.here[0].fields.at)'; d.intents.trust.gate = call; })), call).toMatch(/follows blocksMove, which reads the private layer "trap"/);
    }
    expect(refusal(() => compile((d) => { closed(d, 'blocksSight'); d.intents.trust.gate = 'lineOfSight(reports.here[0].fields.at, reports.here[0].fields.at)'; }))).toMatch(/lineOfSight follows blocksSight, which reads the private layer "trap"/);
    // Another function stays open, and so does a rule with no private layer.
    expect(refusal(() => compile((d) => { closed(d, 'blocksSight'); d.intents.trust.gate = 'inBounds(reports.here[0].fields.at)'; }))).toBe('');
    expect(refusal(() => compile((d) => { delete d.space.blocksMove; d.intents.trust.gate = 'neighbors(reports.here[0].fields.at).size() > 0'; }))).toBe('');
  });

  it('refuses a space rule that does not parse with every other fault, at its own path', () => {
    for (const rule of ['blocksMove', 'blocksSight']) {
      const found = refusal(() => compile((d) => { d.space[rule] = 'cell.rock ||'; d.intents.trust.gate = 'nobody'; }));
      expect(found).toMatch(new RegExp(`space\\.${rule}: `));
      expect(found).toMatch(/intents\.trust\.gate/);
    }
  });

  it('refuses a cell whose type is lost, so that its layers cannot be named', () => {
    const here = 'cellAt(reports.here[0].fields.at)';
    for (const gate of [
      `dyn(${here})['tr' + 'ap'] == true`, `dyn(${here}).trap == true`, `dyn(${here}).rock == true`, `dyn([${here}])[0].trap == true`,
      `cel.bind(x, dyn(${here}), x.trap == true)`, `[${here}].exists(c, dyn(c).trap == true)`,
    ]) expect(refused(gate), gate).toMatch(/a cell's layers must be named/);
    // Mixing a cell with other values is refused as CEL refuses it.
    for (const gate of [`[${here}, 1][0].trap == true`, `{'a': ${here}, 'b': 1}['a'].trap == true`]) expect(refused(gate), gate).not.toBe('');
    // Erasing a type that holds no cell is still allowed.
    expect(refused('dyn(reports.here.size()) == 0')).toBe('');
  });

  it('refuses a private layer of a cell however it is reached', () => {
    const here = 'cellAt(reports.here[0].fields.at)';
    for (const receiver of [`(${here})`, `([${here}])[0]`, `([${here}]).first()`, `({'a': ${here}})['a']`, `(true ? ${here} : ${here})`, `(cel.bind(c, (${here}), c))`]) {
      expect(refused(`${receiver}.trap`), receiver).toMatch(/layer "trap" is private/);
      expect(refused(`${receiver}.rock`), receiver).toBe('');
    }
  });

  it('tells nothing of a private layer when lists or maps of cells are compared', () => {
    const [near, far] = ['cellAt(cell(0, 0))', 'cellAt(cell(1, 1))'];
    for (const same of [`[${near}] == [${far}]`, `{'a': ${near}} == {'a': ${far}}`, `${near} in [${far}]`, `[${near}] != [${near}]`]) {
      const registry = compile((d) => { d.intents.trust.gate = same; });
      const [clear, trapped] = [[], [{ at: [0, 0], trap: true }]].map((marked) => {
        const doc = scenarioDoc();
        doc.space.cells = marked;
        return new Match(registry, loadScenarioWith(registry, doc), 'seed').advance()!.options;
      });
      expect(trapped, same).toEqual(clear);
    }
    expect(refused(`${near} == ${far}`)).toMatch(/no such overload/);
  });

  it('closes the geometry that follows a space rule reading the whole cell', () => {
    for (const rule of ['[cell].exists(c, c.trap)', "dyn(cell)['trap'] == true", 'cel.bind(c, [cell][0], c.trap)']) {
      expect(refusal(() => compile((d) => { d.space.blocksMove = rule; d.intents.trust.gate = 'neighbors(reports.here[0].fields.at).size() > 0'; })), rule)
        .toMatch(/neighbors follows blocksMove, which reads the private layer "trap"/);
    }
    // A rule that names only public layers, however it reaches them, stays open.
    for (const rule of ['cel.bind(c, cell, c.rock)', "cell['rock']"]) {
      expect(refusal(() => compile((d) => { d.space.blocksMove = rule; d.intents.trust.gate = 'neighbors(reports.here[0].fields.at).size() > 0'; })), rule).toBe('');
    }
  });

  it('shows every agent a write to a public layer at the next offer, live and replayed', () => {
    const registry = compile();
    const scenario = load(registry);
    const match = new Match(registry, scenario, 'seed');
    const before = match.advance()!;
    expect(cells(before)).toContain(JSON.stringify({ x: 1, y: 0 }));
    match.author('ref', [{ ground: { at: { x: 1, y: 0 }, layer: 'rock', value: true } }]);
    const after = match.advance()!;
    expect(cells(after)).not.toContain(JSON.stringify({ x: 1, y: 0 }));
    expect(cells(after)).toHaveLength(cells(before).length - 1);
    // The other agent sees a write beside it too, once it is asked.
    match.submit(0);
    const second = match.advance()!;
    expect(second.agent).toBe('s2');
    match.author('ref', [{ ground: { at: { x: 1, y: 2 }, layer: 'rock', value: true } }]);
    expect(cells(match.advance()!)).not.toContain(JSON.stringify({ x: 1, y: 2 }));
    const again = replay(registry, scenario, match.log);
    expect(cells(again.advance()!)).toEqual(cells(match.advance()!));
    expect(Match.restore(registry, scenario, again.snapshot()).advance()!.options).toEqual(match.advance()!.options);
  });

  it('shows no agent a write to a private layer', () => {
    const registry = compile();
    const match = new Match(registry, load(registry), 'seed');
    const before = match.advance()!.options;
    match.author('ref', [{ ground: { at: { x: 1, y: 0 }, layer: 'trap', value: true } }]);
    expect(match.advance()!.options).toEqual(before);
  });
});

describe('the acting kind', () => {
  it('is bound as the live agent in effects', () => {
    const match = play();
    match.advance();
    match.submit(0);
    match.advance();
    expect(match.state.entities.s1.fields.pos).not.toEqual({ x: 0, y: 0 });
  });

  it('is checked against every prompt', () => {
    expect(refusal(() => compile((d) => {
      d.flow[0].do[0].in = 'all.guard';
    }))).toMatch(/intent "go" is acted by a scout, but the prompt is for a guard/);
    expect(refusal(() => compile((d) => { d.intents.go.actor = 'rock'; }))).toMatch(/intents\.go\.actor: "rock" is not a declared agent kind/);
    expect(refusal(() => compile((d) => { d.intents.go.actor = 'seat'; }))).toMatch(/intents\.go\.actor/);
  });

  it('is checked against every ruling', () => {
    const match = play();
    expect(() => match.adjudicate('ref', 'g1', 'trust', {})).toThrow(RuleError);
    expect(() => match.adjudicate('ref', 's1', 'trust', {})).not.toThrow();
  });
});

describe('testimony', () => {
  it('offers the same options to every driver, gated on what the agent recalls', () => {
    const registry = compile((d) => {
      d.flow[0].do[0].do.unshift({ observe: { to: 'c', report: 'tip', key: "'sword'", with: { text: "'a sword'", mood: "'calm'" } } });
    });
    const behaviors: Behaviors = compileBehaviors(registry, {
      format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'ev', version: '1.0.0' },
      behaviors: { eager: { intents: { trust: "recall.tip.exists(r, r.key == 'sword') ? 5 : 1" } } },
    });
    const scenario = load(registry);
    const options = new Match(registry, scenario, 'one').advance()!.options;
    expect(options.map((o) => o.intent)).toContain('trust');
    expect(new Match(registry, scenario, 'two').advance()!.options).toEqual(options);
    const live = new Match(registry, scenario, 'one');
    const decision = live.advance()!;
    const scores = live.explainChoice(behaviors.byName.get('eager')!).options.map(({ score }) => score);
    expect(scores[decision.options.findIndex((o) => o.intent === 'trust')]).toBe(5);
    // A recall that was forgotten removes the offer.
    const forgot = compile((d) => {
      d.flow[0].do[0].do.unshift(
        { observe: { to: 'c', report: 'tip', key: "'sword'", with: { text: "'a sword'", mood: "'calm'" } } },
        { forget: { to: 'c', report: 'tip', key: "'sword'" } },
      );
    });
    expect(new Match(forgot, load(forgot), 'one').advance()!.options.map((o) => o.intent)).not.toContain('trust');
  });
});
