// Functions: an expression a ruleset names, gives typed params, and calls from any expression in which its body would
// compile.

import { describe, expect, it } from 'vitest';
import {
  compile as compileRuleset, compileBehaviors, compileExpression, createGridHost, loadMap, loadScenario, Match, replay, RuleError, type Registry, type Scenario, type SpaceHost,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { Answers } from '../src/compile/memo.ts';
import { scoreRequest } from '../src/runtime/request.ts';
import { formOffers, refusal, refusalInEveryForm } from './helpers.ts';

/** One function for each row of what a body may read, and archers who shoot by range. */
const FUNCTIONS = (): any => ({
  feetBetween: {
    doc: 'A range on the grid, with every second diagonal counted twice.',
    params: { a: 'cell', b: 'cell' }, type: 'int',
    value: 'cel.bind(dx, abs(a.x - b.x), cel.bind(dy, abs(a.y - b.y), 5 * (max(dx, dy) + min(dx, dy) / 2)))',
  },
  steep: { params: { height: 'int' }, type: 'bool', value: 'height > tables.limit' },
  // What every agent knows.
  steps: { params: { a: 'cell', b: 'cell' }, type: 'int', value: 'distance(a, b) / space.unit' },
  flags: { type: 'int', value: 'all.flag.filter(f, f.up).size() + game.wind' },
  tall: { params: { f: 'flag' }, type: 'bool', value: 'f.high' },
  // The state.
  tired: { params: { who: 'archer' }, type: 'bool', value: 'who.shots > game.stamina' },
  leads: { params: { of: 'seat' }, type: 'bool', value: 'seats[0] == of' },
  // The deciding agent's evidence.
  told: { params: { key: 'string' }, type: 'cell', value: 'reports.contact.filter(c, c.key == key)[0].fields.at' },
  heard: { type: 'int', value: 'recall.contact.size()' },
});

const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5,
    ruleset: { id: 'fn', version: '1.0.0' },
    enums: { mood: ['calm', 'wild'] },
    tables: { limit: 2 },
    globals: { wind: { type: 'int', default: 1, public: true }, stamina: { type: 'int', default: 1 } },
    space: {
      grid: 'square', adjacency: 8, unit: 5, size: { min: [1, 1], max: [9, 9] },
      layers: { height: { type: 'int', default: 0, public: true, mutable: true } },
    },
    functions: FUNCTIONS(),
    kinds: {
      archer: {
        public: true, agent: { seat: 'owner' },
        fields: { owner: { type: 'seat', public: true }, pos: 'cell', shots: { type: 'int', default: 0 }, mood: { type: 'mood', default: 'calm' } },
      },
      flag: {
        public: true,
        fields: { up: { type: 'bool', default: true, public: true }, feet: { type: 'int', default: 9, public: true } },
        derived: { high: { type: 'bool', value: 'self.feet > 5' } },
      },
      ghost: { fields: { hidden: { type: 'int', default: 1 } } },
    },
    reports: { me: { fields: { at: 'cell' } }, contact: { fields: { at: 'cell' }, subject: 'archer' } },
    intents: {
      shoot: {
        actor: 'archer',
        params: { target: { type: 'string', contact: 'contact' } },
        gate: 'feetBetween(reports.me[0].fields.at, told(target)) <= 20',
        effects: [{ set: { 'actor.shots': 'actor.shots + 1' } }],
      },
      wait: { actor: 'archer', effects: [] },
    },
    flow: [{ while: 'true', do: [{ each: 'a', in: 'all.archer', do: [
      { observe: { to: 'a', report: 'me', key: "'me'", with: { at: 'a.pos' } } },
      { each: 'b', in: 'all.archer.filter(b, b != a)', do: [{ observe: { to: 'a', report: 'contact', key: 'b.owner', subject: 'b', with: { at: 'b.pos' } } }] },
      { prompt: { agent: 'a', offer: ['shoot', 'wait'] } },
    ] }] }],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change) });
const scenarioDoc = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5, scenario: { id: 'field' }, ruleset: { id: 'fn', version: '1.0.0' }, seats: { a: {}, b: {} },
    space: { width: 9, height: 9 },
    entities: [
      { id: 'ann', kind: 'archer', fields: { owner: 'a', pos: [0, 0] } }, { id: 'bob', kind: 'archer', fields: { owner: 'b', pos: [2, 2] } },
      { id: 'f1', kind: 'flag' }, { id: 'g1', kind: 'ghost' },
    ],
  };
  change(doc);
  return doc;
};
const load = (registry: Registry, change?: (doc: any) => void): Scenario => loadScenario(registry, scenarioDoc(change));
const play = (registry = compile(), change?: (doc: any) => void): Match => new Match(registry, load(registry, change), 'seed');
const refused = (change: (doc: any) => void): string => refusal(() => compile(change));
/** Why a ruleset with one more function is refused. */
const declaring = (fn: Record<string, unknown>, name = 'probe'): string => refused((d) => { d.functions[name] = { type: 'int', ...fn }; });
const value = (source: string, state = play().state, registry = compile()) => compileExpression(registry, source).evaluate(state, load(registry));

/** A call of each function, by what its body reads. */
const CALLS = {
  tables: ['feetBetween(cell(0, 0), cell(1, 1)) == 5', 'steep(3)'],
  public: ['steps(cell(0, 0), cell(1, 1)) == 1', 'flags() == 2', 'all.flag.exists(f, tall(f))'],
  state: ["all.archer.exists(a, tired(a))", "leads('a')"],
  evidence: ["told('b') == cell(0, 0)", 'heard() > 0'],
};

/** Where an expression may be written, each with a ruleset that has a bool one there. */
const RULES: [string, (doc: any, source: string) => void][] = [
  ['an effect', (d, source) => { d.flow.unshift({ let: { x: source } }); }],
  ["a reaction's when", (d, source) => { d.signals = { ping: {} }; d.reactions = [{ on: 'ping', when: source, do: [] }]; }],
  ['a derived value', (d, source) => { d.kinds.ghost.derived = { odd: { type: 'bool', value: source } }; }],
  ['a source of a composed one', (d, source) => { d.kinds.ghost.derived = { odd: { type: 'bool', combine: 'any', sources: { one: source } } }; }],
  ["a kind's check", (d, source) => { d.kinds.ghost.checks = [{ that: source, message: 'no' }]; }],
  ['a visible', (d, source) => { d.kinds.ghost.visible = source; }],
  ['a path', (d, source) => { d.space.paths = { walk: { cost: '1', passable: source } }; }],
];
const OFFERS: [string, (doc: any, source: string) => void][] = [
  ['a gate', (d, source) => { d.intents.wait.gate = source; }],
  ['a domain', (d, source) => { d.intents.wait.params = { ok: { type: 'bool', in: `[${source}]` } }; }],
  ['a bound', (d, source) => { d.intents.wait.params = { n: { type: 'int', range: { min: '0', max: `${source} ? 1 : 2` } } }; }],
  ['a prompt binding', (d, source) => { d.intents.wait.params = { ok: 'bool' }; d.flow[0].do[0].do[2].prompt.with = { ok: source }; }],
];
const SPACE: [string, (doc: any, source: string) => void][] = [
  ['blocksMove', (d, source) => { d.space.blocksMove = source; }],
  ['blocksSight', (d, source) => { d.space.blocksSight = source; }],
  ["the space's checks", (d, source) => { d.space.checks = [{ that: source, message: 'no' }]; }],
];

describe('where a function may be called', () => {
  it.each([...RULES, ...OFFERS, ...SPACE])('calls one that reads tables or nothing from %s', (_name, put) => {
    for (const call of CALLS.tables) expect(refused((d) => put(d, call)), call).toBe('');
  });

  it.each([...RULES, ...OFFERS])('calls one that reads what every agent knows from %s', (_name, put) => {
    for (const call of CALLS.public) expect(refused((d) => put(d, call)), call).toBe('');
  });

  it.each(RULES)('calls one that reads the rest of the state from %s, and none that reads evidence (INV-2)', (_name, put) => {
    for (const call of CALLS.state) expect(refused((d) => put(d, call)), call).toBe('');
    expect(refused((d) => put(d, CALLS.evidence[0]))).toMatch(/the function "told" cannot be called here: it reads "reports", which is a deciding agent's evidence \(in/);
    expect(refused((d) => put(d, CALLS.evidence[1]))).toMatch(/the function "heard" cannot be called here: it reads "recall"/);
  });

  it.each(OFFERS)('calls one that reads evidence from %s, and none that reads the rest of the state (INV-2)', (_name, put) => {
    for (const call of CALLS.evidence) expect(refused((d) => put(d, call)), call).toBe('');
    expect(refused((d) => put(d, 'tired(all.archer[0])'))).toMatch(/the function "tired" cannot be called here: the field archer\.shots is private/);
    expect(refused((d) => put(d, CALLS.state[1]))).toMatch(/the function "leads" cannot be called here: "seats" is outside the agent's evidence/);
  });

  it.each(SPACE)('refuses in %s one that reads the state, evidence, or asks the host anything (INV-2)', (_name, put) => {
    expect(refused((d) => put(d, 'steps(cell(0, 0), cell(1, 1)) == 1'))).toMatch(/space\.\S+: the function "steps" cannot be called here: it (asks the host "distance"|reads "space")/);
    expect(refused((d) => put(d, 'flags() == 2'))).toMatch(/the function "flags" cannot be called here: it reads "all"/);
    expect(refused((d) => put(d, "leads('a')"))).toMatch(/the function "leads" cannot be called here: it reads "seats"/);
    expect(refused((d) => put(d, 'heard() > 0'))).toMatch(/the function "heard" cannot be called here: it reads "recall"/);
    for (const body of ['distance(c, c)', 'neighbors(c).size()', 'cellsWithin(c, 5).size()', 'cellAt(c).height', 'inBounds(c) ? 1 : 0', 'lineOfSight(c, c) ? 1 : 0']) {
      expect(refused((d) => { d.functions.ask = { params: { c: 'cell' }, type: 'int', value: body }; put(d, 'ask(cell(0, 0)) == 0'); }), body)
        .toMatch(/the function "ask" cannot be called here: it asks the host/);
    }
    expect(refused((d) => {
      d.space.paths = { walk: { cost: '1' } };
      d.functions.ask = { params: { c: 'cell' }, type: 'int', value: "pathCost('walk', c, c)" };
      put(d, 'ask(cell(0, 0)) == 0');
    })).toMatch(/the function "ask" cannot be called here: it asks for a path/);
  });

  it('runs in a space rule, over the tables', () => {
    const registry = compile((d) => { d.space.blocksMove = 'steep(cell.height)'; });
    const map = loadMap(registry, { format: 5, map: { id: 'm' }, ruleset: { id: 'fn', version: '1.0.0' }, legend: { '.': {}, '2': { height: 2 }, '3': { height: 3 } }, rows: ['.23'] });
    expect(map.blocksMove).toEqual([{ x: 2, y: 0 }]);
  });

  it('calls the state from a scenario\'s end and from compileExpression, and evidence from neither (INV-2)', () => {
    const registry = compile();
    const ended = play(registry, (d) => { d.end = [{ when: 'all.archer.exists(a, tired(a))', outcome: { tired: 'flags()' } }]; });
    while (ended.advance()) ended.submit(0);
    expect(ended.outcome).toEqual({ tired: 2 });
    expect(refusal(() => play(registry, (d) => { d.end = [{ when: 'heard() > 0', outcome: {} }]; }))).toMatch(/end\.0\.when: the function "heard" cannot be called here/);
    expect(value('feetBetween(cell(0, 0), cell(4, 3))')).toBe(25);
    expect(value("leads('a')")).toBe(true);
    expect(refusal(() => compileExpression(registry, 'heard()'))).toMatch(/the function "heard" cannot be called here/);
  });

  it('follows calls through any number of functions and derived values (INV-2)', () => {
    const through = (put: (d: any, source: string) => void, leaf: string) => refused((d) => {
      d.functions.one = { params: { f: 'flag' }, type: 'int', value: 'two(f)' };
      d.functions.two = { params: { f: 'flag' }, type: 'int', value: 'f.reach' };
      d.functions.three = { type: 'int', value: leaf };
      d.kinds.flag.derived.reach = { type: 'int', value: 'self.further' };
      d.kinds.flag.derived.further = { type: 'int', value: 'three() + 1' };
      put(d, 'all.flag.exists(f, one(f) > 0)');
    });
    const [gate, effect] = [OFFERS[0][1], RULES[0][1]];
    expect(through(gate, 'game.wind')).toBe('');
    expect(through(effect, 'game.stamina')).toBe('');
    expect(through(gate, 'game.stamina')).toMatch(/gate\.0: the function "one" cannot be called here: the function "two" .*the derived value flag\.reach .*the derived value flag\.further .*the function "three" .*the global "stamina" is private/);
    // A derived value is a rule, so it calls nothing that reads evidence.
    expect(through(gate, 'heard()')).toMatch(/kinds\.flag\.derived\.further\.value: the function "three" cannot be called here: the function "heard" cannot be called here: it reads "recall"/);
  });

  it('reads a derived value that calls a function in evidence scope exactly when the function can be called there (INV-2)', () => {
    const reading = (body: string) => refusalInEveryForm((form) => compile((d) => {
      d.kinds.flag.derived.seen = { type: 'bool', value: body };
      d.intents.wait.gate = 'all.flag.exists(f, f.seen)';
      formOffers(d, form);
    }));
    expect(reading('tall(self) && steep(self.feet)')).toBe('');
    expect(reading('all.archer.exists(a, tired(a))')).toMatch(/the derived value flag\.seen cannot be read: the function "tired" cannot be called here: the field archer\.shots is private/);
  });

  it('reads the public map in evidence scope, and no private layer of it, directly or through a rule of the space (INV-2)', () => {
    const asking = (body: string) => refused((d) => {
      d.space.layers.trap = { type: 'int', default: 0 };
      d.space.blocksSight = 'cell.trap > 0';
      d.functions.ask = { params: { c: 'cell' }, type: 'bool', value: body };
      d.intents.wait.gate = 'ask(reports.me[0].fields.at)';
    });
    expect(asking('cellAt(c).height == 0 && inBounds(c) && neighbors(c).size() > 0')).toBe('');
    expect(asking('cellAt(c).trap == 0')).toMatch(/the function "ask" cannot be called here: the layer "trap" is private/);
    expect(asking('lineOfSight(c, c)')).toMatch(/the function "ask" cannot be called here: lineOfSight follows blocksSight, which reads the private layer "trap"/);
  });

  it('gives an entity a function returns the same verdict as any other (INV-2)', () => {
    const with_ = (gate: string) => refused((d) => {
      d.functions.lead = { type: 'archer', value: 'all.archer[0]' };
      d.functions.spook = { type: 'ghost', value: 'all.ghost[0]' };
      d.intents.wait.gate = gate;
    });
    expect(with_("lead().owner == 'a'")).toBe('');
    expect(with_('lead().shots > 0')).toMatch(/the field archer\.shots is private/);
    expect(with_('spook().hidden > 0')).toMatch(/the kind "ghost" is private/);
  });
});

describe('a behavior set', () => {
  const set = (registry: Registry, doc: Record<string, unknown>) => compileBehaviors(registry, {
    format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'fn', version: '1.0.0' }, behaviors: { b: { intents: { wait: 1 } } }, ...doc,
  });

  it('calls every function evidence scope may, from its helpers and scores, and scores from the request alone', () => {
    const registry = compile();
    const behaviors = set(registry, {
      helpers: { near: { params: { key: 'string' }, type: 'int', value: '100 - feetBetween(reports.me[0].fields.at, told(key))' } },
      behaviors: { b: { intents: { shoot: 'near(target) + flags()', wait: 'heard() * 10' } } },
    });
    const match = play(registry);
    const decision = match.advance()!;
    const b = behaviors.byName.get('b')!;
    expect(match.scores(b, decision.seat, decision.options, decision.agent)).toEqual([87, 10]);
    expect(scoreRequest(b, match.request())).toEqual([87, 10]);
  });

  it('calls no other (INV-2)', () => {
    const registry = compile();
    expect(refusal(() => set(registry, { behaviors: { b: { intents: { wait: "leads('a') ? 1 : 2" } } } }))).toMatch(/behaviors\.b\.intents\.wait: the function "leads" cannot be called here: "seats" is outside/);
    expect(refusal(() => set(registry, { helpers: { h: { type: 'bool', value: "leads('a')" } } }))).toMatch(/helpers\.h\.value: the function "leads" cannot be called here/);
  });

  it('refuses a helper with the name of a function, wherever that may be called (INV-2)', () => {
    for (const name of ['feetBetween', 'tired']) {
      expect(refusal(() => set(compile(), { helpers: { [name]: { type: 'int', value: '1' } } }))).toMatch(new RegExp(`helpers\\.${name}: expressions already have a function "${name}"`));
    }
  });
});

describe('what a call gives', () => {
  it('is what the body gives written in its place, over the state as it stands', () => {
    const registry = compile((d) => {
      d.flow = [
        { let: { before: 'flags()' } },
        { set: { 'game.wind': '40' } },
        { each: 'a', in: 'all.archer', do: [{ set: { 'a.shots': 'flags() + before' } }, { prompt: { agent: 'a', offer: ['wait'] } }] },
      ];
    });
    const match = play(registry);
    match.advance();
    // One flag up, and a wind of 1 before it changed and 40 after.
    expect(match.state.entities.ann.fields.shots).toBe(43);
    expect(value('tired(all.archer[0])', match.state, registry)).toBe(true);
  });

  it('plays as the ruleset with every body written in its place, log for log', () => {
    const inline = compile((d) => {
      d.functions = {};
      const at = '(reports.contact.filter(c, c.key == target)[0].fields.at)';
      const me = '(reports.me[0].fields.at)';
      d.intents.shoot.gate = `cel.bind(dx, abs(${me}.x - ${at}.x), cel.bind(dy, abs(${me}.y - ${at}.y), 5 * (max(dx, dy) + min(dx, dy) / 2))) <= 20`;
    });
    const logs = [compile(), inline].map((registry) => {
      const match = play(registry, (d) => { d.limits = { maxDecisions: 8 }; });
      while (match.advance()) match.submit(0);
      return match.log;
    });
    expect(logs[0]).toEqual(logs[1]);
    const registry = compile();
    expect(replay(registry, load(registry, (d) => { d.limits = { maxDecisions: 8 }; }), logs[0]).log).toEqual(logs[0]);
  });

  it('works out each argument once, in order, before the body, and shows its host calls', () => {
    const registry = compile((d) => {
      d.functions.twice = { params: { a: 'int', b: 'int' }, type: 'int', value: 'distance(cell(0, 0), cell(3, 3)) + b + b + a + a' };
      d.intents.wait.gate = 'twice(distance(cell(0, 0), cell(1, 1)), distance(cell(0, 0), cell(2, 2))) == 45';
    });
    const match = play(registry);
    match.advance();
    const wait = match.explain()!.intents.find((intent) => intent.intent === 'wait')!;
    expect(wait.candidates[0].legal).toBe(true);
    expect(wait.candidates[0].gates[0].calls.map((call) => call.result)).toEqual([5, 10, 15]);
    // The first argument to fail is the one named, inside a macro too.
    const failing = (source: string) => () => value(source, match.state, registry);
    expect(failing('twice([0][1], 1 / 0)')).toThrow(/No such key|out of/);
    expect(failing('[1].map(n, twice([0][n], n / 0))')).toThrow(/No such key|out of/);
    expect(failing('cel.bind(n, 1, twice([0][n], n / 0))')).toThrow(/No such key|out of/);
  });

  it('writes no log entry', () => {
    const registry = compile((d) => { d.flow.unshift({ let: { n: 'flags()' } }); });
    const plain = compile((d) => { d.flow.unshift({ let: { n: '2' } }); });
    const logs = [registry, plain].map((r) => { const match = play(r); match.advance(); return match.log; });
    expect(logs[0]).toEqual(logs[1]);
  });

  it('is hidden in a view when anything it reads is', () => {
    const registry = compile((d) => {
      d.kinds.archer.fields.shots.visible = 'viewer == self';
      d.functions.shotsOf = { params: { who: 'archer' }, type: 'int', value: 'who.shots' };
      d.kinds.archer.derived = { spent: { type: 'int', value: 'shotsOf(self)' } };
    });
    const { state } = play(registry);
    const read = (source: string, viewer?: string) => compileExpression(registry, source).evaluate(state, load(registry), viewer ? { viewer } : {});
    for (const source of ['shotsOf(all.archer[0])', 'all.archer[0].spent']) {
      expect(read(source)).toBe(0);
      expect(read(source, 'ann')).toBe(0);
      expect(() => read(source, 'bob')).toThrow(expect.objectContaining({ name: 'RuleError', code: 'hidden' }));
    }
    expect(read("aware(all.archer[0], 'spent')", 'bob')).toBe(false);
  });

  it('names functions.<name>.value in an error of its body', () => {
    const registry = compile((d) => { d.functions.share = { params: { n: 'int' }, type: 'int', value: '10 / n' }; });
    let error: unknown;
    try { value('share(0)', play(registry).state, registry); } catch (caught) { error = caught; }
    expect(error).toBeInstanceOf(RuleError);
    expect(error).toMatchObject({ code: 'expression', message: expect.stringMatching(/functions\.share\.value: division by zero \(in `10 \/ n`\)/) });
  });

  it('stops a circle of derived values that passes through a function in play', () => {
    const registry = compile((d) => {
      d.functions.look = { params: { f: 'flag' }, type: 'int', value: 'f.round' };
      d.kinds.flag.derived.round = { type: 'int', value: 'look(self) + 1' };
    });
    expect(() => value('all.flag[0].round', play(registry).state, registry)).toThrow(expect.objectContaining({ code: 'cycle' }));
  });

  it('takes and gives any type, a kind included', () => {
    const registry = compile((d) => {
      Object.assign(d.functions, {
        others: { params: { who: 'archer', all_: 'list<archer>' }, type: 'map<string, list<archer>>', value: "{'x': all_.filter(a, a != who)}" },
        moody: { params: { m: 'mood', s: 'seat' }, type: 'mood', value: "s == 'a' ? m : 'wild'" },
        half: { params: { n: 'number' }, type: 'number', value: 'n / 2.0' },
      });
    });
    const { state } = play(registry);
    expect(value("others(all.archer[0], all.archer)['x']", state, registry)).toEqual(['bob']);
    expect(value("others(all.archer[0], [])['x']", state, registry)).toEqual([]);
    expect(value("[moody('calm', 'a'), moody('calm', 'b')]", state, registry)).toEqual(['calm', 'wild']);
    expect(value('half(3.0)', state, registry)).toBe(1.5);
  });
});

describe('what is refused', () => {
  const calling = (source: string): string => refusal(() => compileExpression(compile(), source));

  it('refuses a call without every argument, or with one of another type or none that is known (INV-2)', () => {
    expect(calling('steep()')).toMatch(/no matching overload for 'steep\(\)'/);
    expect(calling('steep(1, 2)')).toMatch(/no matching overload for 'steep\(int, int\)'/);
    expect(calling("steep('high')")).toMatch(/no matching overload for 'steep\(string\)'/);
    expect(calling('steep(1.0)')).toMatch(/no matching overload/);
    expect(calling('tired(all.flag[0])')).toMatch(/no matching overload/);
    expect(calling("steep(dyn('high'))")).toMatch(/the type of an argument of "steep" cannot be determined/);
  });

  it('refuses a value of another type than it declares (INV-2)', () => {
    expect(declaring({ value: "'one'" })).toMatch(/functions\.probe\.value: is string, but int is needed/);
    expect(declaring({ value: 'dyn(1)' })).toMatch(/functions\.probe\.value: its type cannot be determined/);
    expect(declaring({ type: 'colour', value: '1' })).toMatch(/functions\.probe\.type: unknown type "colour"/);
    expect(declaring({ params: { a: 'colour' }, value: '1' })).toMatch(/functions\.probe\.params\.a: unknown type "colour"/);
  });

  it('refuses a declaration without a type or a value, or with another key (INV-2)', () => {
    expect(refused((d) => { d.functions.probe = { type: 'int' }; })).toMatch(/functions.*probe.*value/);
    expect(refused((d) => { d.functions.probe = { value: '1' }; })).toMatch(/functions.*probe.*type/);
    expect(declaring({ value: '1', returns: 'int' })).toMatch(/returns/);
  });

  it("refuses a value that sees anything of its caller's (INV-2)", () => {
    for (const name of ['self', 'actor', 'seat', 'viewer', 'cell', 'target']) {
      expect(declaring({ value: `${name} == ${name} ? 1 : 2` }), name).toMatch(new RegExp(`functions\\.probe\\.value: Unknown variable: ${name}`));
    }
  });

  it("refuses a value that compiles in neither scope, called or not, with evidence scope's reasons when it reads evidence (INV-2)", () => {
    expect(declaring({ value: 'game.nothing' })).toMatch(/functions\.probe\.value: No such key: nothing/);
    expect(declaring({ value: '1 +' })).toMatch(/functions\.probe\.value: /);
    const both = declaring({ value: "reports.contact.size() + (leads('a') ? 1 : 2) + game.stamina" });
    expect(both).toMatch(/functions\.probe\.value: the function "leads" cannot be called here: "seats" is outside the agent's evidence/);
    expect(both).toMatch(/functions\.probe\.value: the global "stamina" is private/);
    expect(both).not.toMatch(/which is a deciding agent's evidence/);
    // Evidence read through another function counts as its own.
    expect(declaring({ value: 'heard() + game.stamina' })).toMatch(/functions\.probe\.value: the global "stamina" is private/);
    // Without any, the rules' reasons.
    expect(declaring({ value: "steps(cell(0, 0), cell(1, 1)) + nobody" })).toMatch(/functions\.probe\.value: Unknown variable: nobody/);
  });

  it('gives the reasons once, and not again at each call (INV-2)', () => {
    const message = refused((d) => {
      d.functions.probe = { type: 'int', value: 'game.nothing' };
      d.functions.other = { type: 'int', value: 'probe() + 1' };
      d.intents.wait.gate = 'other() > probe()';
    });
    expect(message.match(/\n/g)).toHaveLength(1);
    expect(message).toMatch(/functions\.probe\.value: No such key: nothing/);
  });

  it('refuses functions that call one another in a circle, naming the path (INV-2)', () => {
    const circle = refused((d) => { d.functions.one = { type: 'int', value: 'two()' }; d.functions.two = { type: 'int', value: '1 + one()' }; });
    expect(circle).toMatch(/functions\.one: functions call one another: one -> two -> one/);
    expect(declaring({ params: { n: 'int' }, value: 'n == 0 ? 0 : probe(n - 1)' })).toMatch(/functions\.probe: functions call one another: probe -> probe/);
    expect(() => compile((d) => { d.functions.one = { type: 'int', value: 'one()' }; }))
      .toThrow(expect.objectContaining({ issues: [expect.objectContaining({ code: 'cycle', path: 'ruleset.functions.one' })] }));
  });

  it('refuses a name expressions can already call (INV-2)', () => {
    for (const name of ['max', 'distance', 'sortBy', 'size', 'first', 'exists', 'aware', 'recallOf', 'has', 'int', 'targets', 'predict', 'predictTop']) {
      expect(refused((d) => { d.functions = { [name]: { params: { a: 'int' }, type: 'int', value: '1' } }; d.intents.shoot.gate = 'true'; }), name)
        .toMatch(new RegExp(`functions\\.${name}: expressions already have a function "${name}"`));
    }
    const walk = (paths: object) => refused((d) => { d.space.paths = paths; d.functions.reachable = { type: 'int', value: '1' }; });
    expect(walk({ walk: { cost: '1' } })).toMatch(/expressions already have a function "reachable"/);
  });

  it('may take the name of a path function where the ruleset has no path, and be called from every scope', () => {
    for (const name of ['pathCost', 'pathCells', 'reachable']) {
      const registry = compile((d) => {
        d.functions[name] = { params: { a: 'cell', b: 'cell' }, type: 'bool', value: 'distance(a, b) <= 5' };
        d.intents.wait.gate = `${name}(reports.me[0].fields.at, cell(0, 0))`;
        d.intents.wait.effects = [{ if: `${name}(actor.pos, cell(8, 8))`, then: [{ set: { 'actor.shots': '9' } }] }];
      });
      expect(registry.intents.has('wait')).toBe(true);
    }
  });

  it('refuses a name and a param that CEL reserves, and a param with a name every expression reads (INV-2)', () => {
    for (const name of ['if', 'in', 'true', 'null', 'while', 'package']) {
      expect(declaring({ value: '1' }, name), name).toMatch(new RegExp(`functions\\.${name}: "${name}" is a reserved name`));
      expect(declaring({ params: { [name]: 'int' }, value: '1' }), name).toMatch(new RegExp(`functions\\.probe\\.params\\.${name}: "${name}" is a reserved name`));
    }
    for (const name of ['reports', 'recall', 'space', 'tables', 'all', 'cel', 'game', 'seats', 'self', 'seat', 'viewer']) {
      expect(declaring({ params: { [name]: 'int' }, value: '1' }), name).toMatch(new RegExp(`functions\\.probe\\.params\\.${name}: "${name}" is a reserved name`));
    }
    expect(declaring({ params: { actor: 'archer', cell: 'cell' }, value: 'actor.shots + cell.x' })).toBe('');
  });

  it('refuses targets(...) in a value (INV-2)', () => {
    expect(declaring({ params: { mark: 'string' }, value: 'targets(mark).size()' })).toMatch(/functions\.probe\.value: targets\(param\) names a contact parameter/);
  });

  it('refuses a call of a helper, which only a behavior set has (INV-2)', () => {
    expect(declaring({ value: 'near()' })).toMatch(/no matching overload for 'near\(\)'/);
  });
});

describe('the documents a function comes from', () => {
  const { format, ruleset: header, ...body } = ruleset();
  const extended = (open: string[], functions: Record<string, unknown>, more: Record<string, unknown> = {}) => compileRuleset({
    kit: standardKit, base: { ...ruleset(), open },
    extensions: [{ format, extension: { id: 'more', version: '1.0.0' }, extends: { id: 'fn', version: '1.0.0' }, functions, ...more }],
  });

  it('adds one from an extension where the base opens functions.+, and nowhere else (INV-2)', () => {
    const registry = extended(['functions.+'], { third: { type: 'int', value: 'flags() + 1' } });
    expect(value('third()', play(registry).state, registry)).toBe(3);
    expect(refusal(() => extended([], { third: { type: 'int', value: '1' } }))).toMatch(/does not mark "functions\.third" open/);
    expect(refusal(() => extended(['functions.+'], { flags: { type: 'int', value: '1' } }))).toMatch(/does not mark "functions\.flags\.value" open/);
  });

  it('replaces one where the base opens it, its params whole and in the order given', () => {
    const cheap = extended(['functions.feetBetween'], { feetBetween: { value: '5 * max(abs(a.x - b.x), abs(a.y - b.y))' } });
    expect(value('feetBetween(cell(0, 0), cell(4, 3))', play(cheap).state, cheap)).toBe(20);
    const whole = extended(['functions.feetBetween'], { feetBetween: { params: { to: 'cell', a: 'cell' }, type: 'int', value: 'to.x - a.x' } });
    expect(value('feetBetween(cell(7, 0), cell(4, 3))', play(whole).state, whole)).toBe(3);
  });

  it('refuses an extension whose params differ, in order too, where the function is not open (INV-2)', () => {
    const { a, b } = FUNCTIONS().feetBetween.params;
    const reordered = () => extended(['functions.feetBetween.value'], { feetBetween: { params: { b, a }, value: 'b.x - a.x' } });
    expect(refusal(reordered)).toMatch(/does not mark "functions\.feetBetween\.params" open/);
    expect(refusal(() => extended([], { feetBetween: { params: { a, b } } }))).toBe('');
  });

  it('expands one from a pattern', () => {
    const kit: any = { format, kit: { id: 'k', version: '1.0.0' }, patterns: { scale: { params: { name: {}, by: {} }, emits: { functions: { '${name}': { params: { n: 'int' }, type: 'int', value: 'n * ${by}' } } } } } };
    const registry = compileRuleset({ kit, base: { ...ruleset(), uses: [{ pattern: 'scale', with: { name: 'triple', by: '3' } }] } });
    expect(value('triple(4)', play(registry).state, registry)).toBe(12);
  });

  it('belongs to the module that declares it: another calls it only when it requires that module (INV-2)', () => {
    const { functions, intents, flow, ...rest } = body;
    const modules = (requires: string[], more: Record<string, unknown> = {}) => compileRuleset({
      kit: standardKit, base: { format, ruleset: header, modules: ['range', 'play'], ...rest, functions: { base: { type: 'int', value: 'feetBetween(cell(0, 0), cell(1, 0))' } } },
      modules: [
        { format, module: { id: 'range' }, ruleset: { id: 'fn', version: '1.0.0' }, functions },
        { format, module: { id: 'play' }, ruleset: { id: 'fn', version: '1.0.0' }, requires, intents, flow, ...more },
      ],
    });
    expect(refusal(() => modules(['range']))).toBe('');
    const out = refusal(() => modules([]));
    expect(out).toMatch(/intents\.shoot\.gate\.0: module "play" reaches function "feetBetween", which module "range" declares/);
    expect(out).toMatch(/reaches function "told"/);
    expect(refusal(() => modules([], { intents: {}, flow: [], functions: { mine: { type: 'int', value: 'flags()' } } })))
      .toMatch(/functions\.mine\.value: module "play" reaches function "flags"/);
    expect(refusal(() => modules(['range'], { functions: { flags: { type: 'int', value: '1' } } }))).toMatch(/function "flags" is declared by module "range"; module "play" may not declare it again/);
  });
});

describe('what a function gave before', () => {
  /** A scenario whose host counts the distances it is asked. */
  const counting = (registry: Registry, change?: (doc: any) => void) => {
    let asked = 0;
    const host = (map: Parameters<typeof createGridHost>[0]): SpaceHost => {
      const grid = createGridHost(map);
      return { ...grid, distance: (a, b) => { asked += 1; return grid.distance(a, b); } };
    };
    return { scenario: loadScenario(registry, scenarioDoc(change), { host }), asked: () => asked };
  };

  it('is given again for the same arguments, in every later state and match on the same ground', () => {
    const registry = compile((d) => {
      d.flow = [{ while: 'true', do: [
        { set: { 'game.wind': 'game.wind + steps(cell(0, 0), cell(3, 1)) + steps(cell(0, 0), cell(3, 1))' } },
        { prompt: { agent: 'all.archer[0]', offer: ['wait'] } },
      ] }];
    });
    const { scenario, asked } = counting(registry, (d) => { d.limits = { maxDecisions: 3 }; });
    for (const seed of [1, 2]) {
      const match = new Match(registry, scenario, seed);
      while (match.advance()) match.submit(0);
      expect(match.state.game.wind).toBe(25);
    }
    expect(asked()).toBe(1);
  });

  it('is worked out again on ground that was written to, for all that had read it', () => {
    const change = (body: string, call: string) => (d: any) => {
      d.functions.climb = { params: { c: 'cell' }, type: 'int', value: body };
      d.functions.twoUp = { params: { c: 'cell' }, type: 'int', value: '2 * climb(c)' };
      d.kinds.archer.derived = { high: { type: 'int', value: call } };
      d.globals.total = { type: 'int', default: 0 };
      d.flow = [{ each: 'h', in: '[1, 2, 2, 0]', do: [
        { at: 'all.archer[1].pos', set: { height: 'h' } },
        { set: { 'game.total': 'game.total * 10 + all.archer[1].high' } },
        { prompt: { agent: 'all.archer[0]', offer: ['wait'] } },
      ] }];
    };
    const logs = [change('cellAt(c).height', 'twoUp(self.pos) + climb(self.pos)'), change('0', '3 * cellAt(self.pos).height')].map((put) => {
      const registry = compile(put);
      const scenario = load(registry, (d) => { d.end = [{ when: 'all.archer[1].high == 0 && game.total > 300', outcome: { total: 'game.total' } }]; });
      // The second starts on the map as it was, whatever the first wrote.
      return [1, 1].map((seed) => {
        const match = new Match(registry, scenario, seed);
        while (match.advance()) match.submit(0);
        return match.log;
      });
    });
    expect(logs[0][1]).toEqual(logs[0][0]);
    expect(logs[0]).toEqual(logs[1]);
    expect(logs[0][0].at(-1)).toMatchObject({ t: 'end', outcome: { total: 3660 } });
  });

  it('is worked out again once something it read of the state changes, also for what was given it a second time', () => {
    const registry = compile((d) => {
      // The second of these is given what the first worked out, and depends on what that read.
      d.kinds.archer.derived = { one: { type: 'bool', value: 'tired(self)' }, two: { type: 'bool', value: 'tired(self)' } };
      d.flow = [{ while: 'true', do: [
        { set: { 'game.wind': 'all.archer[0].one && all.archer[0].two ? 7 : (all.archer[0].one || all.archer[0].two ? 5 : 3)' } },
        { prompt: { agent: 'all.archer[0]', offer: ['wait'] } },
        { each: 'a', in: 'all.archer', do: [{ set: { 'a.shots': 'a.shots + 1' } }] },
      ] }];
    });
    const match = play(registry);
    const winds = [0, 1, 2, 3].map(() => { match.advance(); const { wind } = match.state.game; match.submit(0); return wind; });
    expect(winds).toEqual([3, 3, 7, 7]);
  });

  it('is given again to the agent whose evidence it reads, in one state, and is never what another was given', () => {
    const registry = compile((d) => {
      // How far the one the agent was told of is, asked twice by each of its intents.
      const far = "distance(reports.me[0].fields.at, reports.contact[0].fields.at) + game.wind";
      d.globals.wind = { type: 'int', default: 0, public: true };
      d.functions.reach = { type: 'int', value: far };
      d.intents.wait.params = { n: { type: 'int', in: '[reach(), reach() + 100]' } };
      d.intents.wait.gate = 'n >= reach()';
      d.flow = [
        { each: 'a', in: 'all.archer', do: [
          { observe: { to: 'a', report: 'me', key: "'me'", with: { at: 'a.pos' } } },
          { each: 'b', in: 'all.archer.filter(b, b != a)', do: [{ observe: { to: 'a', report: 'contact', key: 'b.owner', subject: 'b', with: { at: "a.owner == 'a' ? b.pos : cell(8, 8)" } } }] },
        ] },
        { while: 'true', do: [
          { each: 'a', in: 'all.archer', do: [{ prompt: { agent: 'a', offer: ['wait'] } }] },
          { set: { 'game.wind': 'game.wind + 10' } },
        ] },
      ];
    });
    const { scenario, asked } = counting(registry, (d) => { d.limits = { maxDecisions: 4 }; });
    const match = new Match(registry, scenario, 1);
    const offered: unknown[] = [];
    for (let decision = match.advance(); decision; decision = match.advance()) {
      offered.push([decision.agent, ...decision.options.map((option) => option.params.n)]);
      match.submit(0);
    }
    expect(offered).toEqual([['ann', 10, 110], ['bob', 30, 130], ['ann', 20, 120], ['bob', 40, 140]]);
    // Once for each agent as the wind changes, the prompt that the limit then ends among them: a choice changes nothing it reads.
    expect(asked()).toBe(5);
  });

  it('is never what other arguments were given', () => {
    const registry = compile((d) => {
      d.functions.words = { params: { a: 'string', b: 'string' }, type: 'string', value: "a + '|' + b" };
      d.functions.digits = { params: { a: 'list<int>', b: 'list<int>' }, type: 'int', value: 'a.size() * 100 + b.size()' };
      d.functions.far = { params: { c: 'cell', n: 'int' }, type: 'int', value: 'c.x * 1000 + c.y + n' };
      d.functions.half = { params: { n: 'number', up: 'bool' }, type: 'string', value: "string(n) + (up ? 'up' : 'down')" };
      d.functions.pair = { params: { who: 'archer', other: 'archer' }, type: 'string', value: "who.id + other.id" };
    });
    const { state } = play(registry);
    const scenario = load(registry);
    const at = (source: string) => compileExpression(registry, source).evaluate(state, scenario);
    const cells = [-200, -9, -8, 0, 16, 17, 300];
    const ints = [-1000, -129, -128, 127, 128, 1000];
    // Twice, so that each is asked for after all the others were kept.
    for (let round = 0; round < 2; round++) {
      // More strings than have numbers, so that the pairs after them are told apart by their text.
      for (let n = 0; n < 40; n++) expect(at(`words('w${n}', 'x${n}')`)).toBe(`w${n}|x${n}`);
      for (const [a, b] of [['a', 'b;c'], ['a;b', 'c'], ['', '1:a'], ['1:a', ''], ['1:a;', ';'], ['é', '']]) expect(at(`words('${a}', '${b}')`)).toBe(`${a}|${b}`);
      for (const [a, b] of [[[1, 2], [3]], [[1], [2, 3]], [[12], [3]], [[], [1, 2, 3]]]) expect(at(`digits(${JSON.stringify(a)}, ${JSON.stringify(b)})`)).toBe(a.length * 100 + b.length);
      for (const x of cells) for (const y of cells) for (const n of ints) expect(at(`far(cell(${x}, ${y}), ${n})`)).toBe(x * 1000 + y + n);
      for (const [n, up] of [[0.5, true], [0.5, false], [1.5, true]]) expect(at(`half(${n}, ${up})`)).toBe(`${n}${up ? 'up' : 'down'}`);
      expect(at('pair(all.archer[0], all.archer[1]) + pair(all.archer[1], all.archer[0])')).toBe('annbobbobann');
    }
  });

  it('is not kept from a call that failed', () => {
    const registry = compile((d) => { d.functions.over = { params: { n: 'int' }, type: 'int', value: '10 / n' }; });
    const { state } = play(registry);
    const scenario = load(registry);
    for (let i = 0; i < 2; i++) expect(() => compileExpression(registry, 'over(0)').evaluate(state, scenario)).toThrow(/functions\.over\.value: .*zero/);
    expect(compileExpression(registry, 'over(5)').evaluate(state, scenario)).toBe(2);
  });

  it('is kept for a bounded number of arguments', () => {
    const answers = new Answers([{ k: 'int' }, { k: 'string' }], { width: 1, height: 1, unit: 1 });
    const key = (n: number) => answers.keyOf([BigInt(n), 'x']);
    for (let n = 0; n <= 1 << 14; n++) answers.keep(key(n), n);
    expect(answers.get(key(0))).toBeUndefined();
    expect(answers.get(key(1 << 14))).toBe(1 << 14);
  });
});
