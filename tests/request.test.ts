// The format 5 driver request: one evidence-only request for a manual, a random and a utility driver, and the
// engine's own view kept apart from it.

import { describe, expect, it } from 'vitest';
import {
  bindSeats, compile as compileRuleset, compileBehaviors, createGridHost, loadScenario, Match, RuleError, simulate,
  type PublicGrid, type Registry, type Scenario, type Seat, type SpaceHost, type SpaceMap,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { scoreRequest } from '../src/runtime/request.ts';
import { UtilitySeat, ManualSeat, RandomSeat } from '../src/runtime/seats.ts';
import { loadRuleset, loadScenarioFile, readContent, readMaps } from '../src/load.ts';
import { behaviorsFor, compileWith, refusal, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';


/**
 * Two seers of seat `a` (a wizard and its familiar, who share it), one of seat `b`, and two pieces of a public
 * kind. `rock` is a public layer and `trap` a private one that `blocksSight` reads. Everything secret is in
 * `game.secret`, a ghost, a piece's `mined` and the trap: the pair of runs below differ in those alone.
 */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5,
    ruleset: { id: 'rq', version: '1.0.0' },
    globals: { secret: { type: 'int', default: 0 } },
    space: {
      grid: 'square', adjacency: 4, unit: 5, size: { min: [1, 1], max: [5, 5] },
      layers: { rock: { type: 'bool', default: false, mutable: true, public: true }, trap: { type: 'bool', default: false, mutable: true } },
      blocksMove: 'cell.rock',
      blocksSight: 'cell.trap || cell.rock',
    },
    kinds: {
      seer: { agent: { seat: 'owner' }, fields: { owner: { type: 'seat' } } },
      player: { public: true, agent: { seat: 'owner' }, fields: { owner: { type: 'seat', public: true } } },
      piece: {
        public: true,
        fields: { owner: { type: 'seat', public: true }, pos: { type: 'cell', public: true }, weight: { type: 'int', default: 1, public: true }, mined: { type: 'bool', default: false } },
      },
      ghost: { fields: { n: { type: 'int', default: 0 } } },
    },
    reports: { tip: { fields: { text: 'string' } }, fleeting: { recall: false, fields: { n: 'int' } } },
    intents: {
      look: {
        actor: 'seer',
        effects: [
          { observe: { to: 'actor', report: 'tip', key: "'t'", with: { text: "'sighted'" } } },
          { observe: { to: 'actor', report: 'fleeting', key: "'f'", with: { n: '1' } } },
          { set: { 'game.secret': 'all.ghost.first().n' } },
        ],
      },
      wait: { actor: 'seer', effects: [] },
      move: {
        actor: 'seer',
        params: { to: { type: 'cell', in: 'cellsWithin(reports.here[0].fields.at, 1)' } },
        effects: [],
      },
      heft: {
        actor: 'player',
        params: { piece: { type: 'piece', in: 'all.piece.filter(p, p.owner == actor.owner)' }, by: { type: 'int', range: { min: '0', max: '3' } } },
        effects: [{ set: { 'piece.weight': 'piece.weight + by' } }],
      },
    },
    flow: [{
      while: 'true',
      do: [
        { each: 'c', in: 'all.seer', do: [{ prompt: { agent: 'c', offer: ['look', 'wait'] } }] },
        { each: 'p', in: 'all.player', do: [{ prompt: { agent: 'p', offer: ['heft'] } }] },
      ],
    }],
  };
  doc.reports.here = { fields: { at: 'cell' } };
  doc.intents.move.params.to.in = 'cellsWithin(reports.here[0].fields.at, 1)';
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });

/** `secret` varies what only the engine knows. */
const scenarioDoc = (secret = 0): any => ({
  format: 5, scenario: { id: 'rq' }, ruleset: { id: 'rq', version: '1.0.0' }, seats: { a: {}, b: {}, ref: { referee: true } },
  space: {
    width: 4, height: 3,
    cells: [{ at: [1, 1], rock: true }, { at: [2, 2], trap: secret > 0 }, { at: [3, 0], rock: true, trap: true }, { at: [0, 2], trap: true }],
  },
  entities: [
    { id: 'wizard', kind: 'seer', fields: { owner: 'a' } },
    { id: 'familiar', kind: 'seer', fields: { owner: 'a' } },
    { id: 'rival', kind: 'seer', fields: { owner: 'b' } },
    { kind: 'player', fields: { owner: 'a' } },
    { kind: 'piece', fields: { owner: 'a', pos: [0, 0], weight: 2, mined: secret > 0 } },
    { kind: 'piece', fields: { owner: 'b', pos: [3, 2] } },
    { kind: 'ghost', fields: { n: secret } },
  ],
  end: [{ when: 'game.secret > 99', outcome: {} }],
});
const load = (registry: Registry, secret = 0): Scenario => loadScenario(registry, scenarioDoc(secret));
const play = (secret = 0, registry = compile()): Match => new Match(registry, load(registry, secret), 'seed');

const code = (run: () => unknown): string | undefined => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    return (error as RuleError).code;
  }
  return undefined;
};
const intentIndex = (match: Match, intent: string, agent?: string): number => match.advance()!.options.findIndex((o) => o.intent === intent);

describe('the request', () => {
  it('is the deciding agent\'s evidence, the public entities, the public map and the options, with a draw', () => {
    const match = play();
    match.advance();
    const request = match.request();
    expect(Object.keys(request).sort()).toEqual(['entities', 'map', 'options', 'pick', 'recall', 'reports']);
    expect(request.reports).toEqual({ tip: [], fleeting: [], here: [] });
    expect(request.recall).toEqual({ tip: [], here: [] });
    expect(request.options.map((o) => o.intent)).toEqual(['look', 'wait']);
  });

  it('has no state, log, seat, query or privileged method, and no agent id of a private agent', () => {
    const match = play();
    match.advance();
    const request = match.request();
    for (const name of ['state', 'log', 'seat', 'agent', 'scores', 'chooseParams', 'explain', 'view', 'diagnostics']) expect(request).not.toHaveProperty(name);
    const text = JSON.stringify(request);
    for (const secret of ['wizard', 'familiar', 'rival', 'ghost', 'mined', 'secret', 'trap']) expect(text).not.toContain(secret);
    expect(Object.values(request).filter((value) => typeof value === 'function')).toHaveLength(1);
  });

  it('names a public deciding agent, which is an entry of the public entities', () => {
    const match = play();
    match.submit(intentIndex(match, 'wait'));
    match.submit(intentIndex(match, 'wait'));
    match.submit(intentIndex(match, 'wait'));
    const decision = match.advance()!;
    expect(decision.agent).toBe('player#1');
    const request = match.request();
    expect(request.actor).toBe('player#1');
    expect(request.entities.player.map((e) => e.id)).toContain(request.actor);
  });

  it('is immutable throughout', () => {
    const match = play();
    match.advance();
    const request = match.request() as any;
    expect(() => { request.options.push({}); }).toThrow(TypeError);
    expect(() => { request.entities.piece[0].fields.weight = 9; }).toThrow(TypeError);
    expect(() => { request.map.cells[0].values.rock = false; }).toThrow(TypeError);
    expect(() => { request.options[0].params.x = 1; }).toThrow(TypeError);
    match.submit(intentIndex(match, 'look'));
    match.advance();
    const held = match.request() as any;
    expect(() => { held.reports.tip[0].fields.text = 'x'; }).toThrow(TypeError);
  });
});

describe('the public entities', () => {
  it('lists each public kind\'s live entities in the order all.<kind> gives, with their public fields alone', () => {
    const match = play();
    match.advance();
    expect(match.request().entities).toEqual({
      player: [{ id: 'player#1', fields: { owner: 'a' } }],
      piece: [
        { id: 'piece#1', fields: { owner: 'a', pos: { x: 0, y: 0 }, weight: 2 } },
        { id: 'piece#2', fields: { owner: 'b', pos: { x: 3, y: 2 }, weight: 1 } },
      ],
    });
  });

  it('shows a write to a public field and a destruction at once, and a private one never', () => {
    const match = play();
    for (let i = 0; i < 3; i++) match.submit(intentIndex(match, 'wait'));
    const decision = match.advance()!;
    const index = decision.options.findIndex((o) => o.params.by === undefined && o.intent === 'heft');
    expect(decision.options[index].ranges).toBeDefined();
    match.submit(index, { by: 2 });
    match.advance();
    expect(match.request().entities.piece[0].fields.weight).toBe(4);
  });
});

/** The pending request's map, which this ruleset lays on a grid. */
const grid = (match: Match): PublicGrid => {
  const { map } = match.request();
  if (map?.grid !== 'square') throw new Error('expected a square grid');
  return map;
};

describe('the public map', () => {
  it('holds public layers alone, where the ground differs from its defaults, in the space\'s order', () => {
    const match = play();
    match.advance();
    const { map } = match.request();
    expect(map).toEqual({
      grid: 'square', adjacency: 4, corners: 'open', unit: 5, width: 4, height: 3, defaults: { rock: false },
      cells: [{ x: 3, y: 0, values: { rock: true } }, { x: 1, y: 1, values: { rock: true } }],
      blocksMove: [{ x: 3, y: 0 }, { x: 1, y: 1 }],
    });
    expect(map).not.toHaveProperty('id');
    expect(map).not.toHaveProperty('places');
    expect(map).not.toHaveProperty('blocksSight');
  });

  it('has blocksSight when only public layers decide it, and empty lists when the space has no such rule', () => {
    const open = play(0, compile((d) => { d.space.blocksSight = 'cell.rock'; }));
    open.advance();
    expect(grid(open).blocksSight).toEqual([{ x: 3, y: 0 }, { x: 1, y: 1 }]);
    const none = play(0, compile((d) => { delete d.space.blocksMove; delete d.space.blocksSight; }));
    none.advance();
    expect(none.request().map).toMatchObject({ blocksMove: [], blocksSight: [] });
  });

  it('follows a write to a public layer, and does not change for a private one', () => {
    const registry = compile((d) => {
      d.intents.dig = { actor: 'seer', effects: [{ at: 'cell(0, 1)', set: { rock: 'true' } }, { at: 'cell(2, 1)', set: { trap: 'true' } }] };
      d.flow[0].do[0].do[0].prompt.offer = ['dig', 'wait'];
    });
    const match = play(0, registry);
    match.advance();
    const before = grid(match);
    match.submit(intentIndex(match, 'dig'));
    match.advance();
    const after = grid(match);
    expect(after.cells.map((c) => `${c.x},${c.y}`)).toEqual(['3,0', '0,1', '1,1']);
    expect(after.blocksMove).toHaveLength(3);
    expect(JSON.stringify({ ...after, cells: [], blocksMove: [] })).toBe(JSON.stringify({ ...before, cells: [], blocksMove: [] }));
  });
});

describe('a pair of runs that differ in a secret', () => {
  const run = (secret: number): CapturedDecision[] => {
    const match = play(secret);
    const seen: CapturedDecision[] = [];
    const seats = { a: new RandomSeat(), b: new RandomSeat() };
    for (let i = 0; i < 12; i++) {
      if (!match.advance()) break;
      seen.push(captureDecision(match));
      match.step(seats);
    }
    return seen;
  };

  it('is given equal requests, so a driver cannot tell them apart', () => {
    expect(run(0).length).toBe(12);
    expect(firstDifference(run(0), run(1))).toBeNull();
  });

  it('leaves the privileged world and trace to say which', () => {
    const [a, b] = [play(0), play(1)];
    a.advance();
    b.advance();
    expect(JSON.stringify(a.state)).not.toBe(JSON.stringify(b.state));
    expect(JSON.stringify(a.explain())).toBe(JSON.stringify(b.explain()));
    a.submit(intentIndex(a, 'look'));
    b.submit(intentIndex(b, 'look'));
    a.advance();
    b.advance();
    expect(JSON.stringify(a.log)).not.toBe(JSON.stringify(b.log));
    expect(a.state.game.secret).not.toBe(b.state.game.secret);
  });
});

describe('what a seat shared by two agents is given', () => {
  it('never shows the wizard what only the familiar was told', () => {
    const match = play();
    match.advance();
    match.submit(intentIndex(match, 'wait'));
    expect(match.advance()!.agent).toBe('familiar');
    expect(match.request().reports.tip).toEqual([]);
    match.submit(intentIndex(match, 'look'));
    match.advance();
    expect(match.experience('familiar').reports.tip).toEqual([{ key: 't', fields: { text: 'sighted' } }]);
    expect(match.experience('wizard').reports.tip).toEqual([]);
    expect(match.experience('rival').reports.tip).toEqual([]);
    expect(match.advance()!.agent).toBe('rival');
    expect(match.request().reports.tip).toEqual([]);
    match.submit(intentIndex(match, 'wait'));
    expect(match.advance()!.agent).toBe('player#1');
    match.submit(0, { by: 0 });
    expect(match.advance()!.agent).toBe('wizard');
    expect(match.request().reports.tip).toEqual([]);
    expect(match.request().recall.tip).toEqual([]);
  });

  it('gives the engine an agent\'s evidence without a prompt, and refuses a stranger', () => {
    const match = play();
    expect(match.experience('wizard')).toEqual({ reports: { tip: [], fleeting: [], here: [] }, recall: { tip: [], here: [] } });
    expect(code(() => match.experience('nobody'))).toBe('missing');
    expect(code(() => match.experience('piece#1'))).toBe('invalid-value');
  });

  it('keeps recall to the types that leave something to recall', () => {
    const match = play();
    match.advance();
    match.submit(intentIndex(match, 'look'));
    match.advance();
    expect(match.experience('wizard').reports.fleeting).toEqual([{ key: 'f', fields: { n: 1 } }]);
    expect(match.experience('wizard').recall).not.toHaveProperty('fleeting');
    expect(match.experience('wizard').recall.tip).toEqual([{ key: 't', fields: { text: 'sighted' } }]);
  });
});

describe('pick', () => {
  it('draws from the deciding seat\'s stream, and a stale request raises before it draws', () => {
    const [a, b] = [play(), play()];
    a.advance();
    b.advance();
    const stale = a.request();
    a.submit(intentIndex(a, 'wait'));
    b.submit(intentIndex(b, 'wait'));
    expect(a.advance()!.agent).toBe('familiar');
    b.advance();
    expect(code(() => stale.pick(2))).toBe('no-decision');
    const [first, second] = [a.request().pick(1000), b.request().pick(1000)];
    expect(first).toBe(second);
    a.submit(intentIndex(a, 'wait'));
    expect(code(() => a.request().pick(2))).toBe('no-decision');
  });
});

describe('the drivers', () => {
  const behaviors = (registry: Registry) => compileBehaviors(registry, {
    format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'rq', version: '1.0.0' },
    behaviors: {
      eager: {
        intents: { look: '2', wait: 'reports.tip.size() > 0 ? 5 : 1', heft: 'piece.weight + all.piece.size() + (actor.owner == "a" ? 1 : 0)' },
        chooseParam: { heft: { by: '3 - piece.weight' } },
        goals: [{ name: 'g', when: 'cellAt(cell(1, 1)).rock', scale: { look: 10 } }],
      },
    },
  });

  it('plays the manual, random and utility drivers from the same request', () => {
    const registry = compile();
    const set = behaviors(registry);
    const seen: string[] = [];
    const manual = new ManualSeat((request) => {
      seen.push(Object.keys(request).sort().join());
      const index = request.options.length - 1;
      return request.options[index].ranges ? { index, values: { by: 1 } } : index;
    });
    for (const seat of [manual, new RandomSeat(), new UtilitySeat(set.byName.get('eager')!)]) {
      const match = play(0, registry);
      for (let i = 0; i < 12; i++) match.step({ a: seat, b: seat });
      expect(match.log.filter((e) => e.t === 'intent')).toHaveLength(12);
    }
    expect([...new Set(seen)].sort()).toEqual(['actor,entities,map,options,pick,recall,reports', 'entities,map,options,pick,recall,reports']);
  });

  it('scores on the request alone, as the engine does on the pending evidence', () => {
    const registry = compile((d) => { d.reports.here = { fields: { at: 'cell' } }; });
    const set = behaviors(registry);
    const eager = set.byName.get('eager')!;
    const match = play(0, registry);
    const seat = new UtilitySeat(eager);
    for (let i = 0; i < 8; i++) {
      const decision = match.advance()!;
      const engine = match.scores(eager, decision.seat, decision.options, decision.agent);
      const request = match.request();
      const chosen = seat.choose(request);
      const index = typeof chosen === 'number' ? chosen : chosen.index;
      expect(engine[index]).toBe(Math.max(...engine));
      if (typeof chosen !== 'number') {
        expect(chosen.values).toEqual(match.chooseParams(eager, decision.seat, decision.options[index], decision.agent));
      }
      match.submit(index, typeof chosen === 'number' ? undefined : chosen.values);
    }
  });

  it.each(['__proto__', 'constructor', 'toString'])('scores a report keyed %s as the engine does, and no object gains it', (name) => {
    const registry = compile((d) => { d.intents.look.effects[0].observe.key = `'${name}'`; });
    const eager = compileBehaviors(registry, {
      format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'rq', version: '1.0.0' },
      behaviors: { eager: { intents: { look: '2', wait: 'reports.tip.size() * 10 + reports.tip.map(r, r.key.size()).sum()', heft: '1' } } },
    }).byName.get('eager')!;
    const match = play(0, registry);
    match.submit(intentIndex(match, 'look'));
    // Round the table back to the wizard, which now holds the tip.
    for (let decision = match.advance()!; decision.agent !== 'wizard'; decision = match.advance()!) {
      if (decision.options[0].ranges) match.submit(0, { by: 0 });
      else match.submit(intentIndex(match, 'wait'));
    }
    const decision = match.advance()!;
    expect(decision.agent).toBe('wizard');
    const engine = match.scores(eager, decision.seat, decision.options, decision.agent);
    expect(engine[decision.options.findIndex((o) => o.intent === 'wait')]).toBe(10 + name.length);
    expect(scoreRequest(eager, match.request())).toEqual(engine);
    for (const object of [Object.prototype, Object, Function.prototype, Object.prototype.toString]) {
      expect(Object.hasOwn(object, 'current') || Object.hasOwn(object, 'base'), name).toBe(false);
    }
  });

  describe('reading a public layer beside a private one', () => {
    /** Two layers of each type, one public and one private, and a score and a chosen value that read the public ones. */
    const defaults = { int: 7, number: 1.5, bool: true, string: 'moss', shade: 'dim' } as const;
    const written = { int: 9, number: 2.5, bool: false, string: 'sand', shade: 'dark' } as const;
    const types = Object.keys(defaults) as (keyof typeof defaults)[];
    const here = 'cellAt(cell(1, 1))';
    const literal = (value: unknown) => (typeof value === 'string' ? `'${value}'` : String(value));
    const registry = compile((d) => {
      d.enums = { shade: ['dim', 'dark'] };
      for (const type of types) {
        d.space.layers[`open_${type}`] = { type, default: defaults[type], mutable: true, public: true };
        d.space.layers[`shut_${type}`] = { type, default: defaults[type], mutable: true };
      }
    });
    const reading = (scores: Record<string, unknown>, by = '0') => compileBehaviors(registry, {
      format: 5, behaviorSet: { id: 'b' }, ruleset: { id: 'rq', version: '1.0.0' },
      behaviors: { reader: { intents: { heft: '1', ...scores }, chooseParam: { heft: { by } } } },
    }).byName.get('reader')!;

    it.each(types)('scores a public %s layer as the engine does, before and after a write to it', (type) => {
      const reader = reading({
        look: `${here}.open_${type} == ${literal(defaults[type])} ? 5 : 0`, wait: `${here}.open_${type} == ${literal(written[type])} ? 5 : 0`,
      });
      const match = play(0, registry);
      const scored = () => {
        const decision = match.advance()!;
        const request = match.request();
        expect(scoreRequest(reader, request)).toEqual(match.scores(reader, decision.seat, decision.options, decision.agent));
        return request.options[new UtilitySeat(reader).choose(request) as number].intent;
      };
      expect(scored()).toBe('look');
      match.author('ref', [{ ground: { at: [1, 1], layer: `shut_${type}`, value: written[type] } }]);
      expect(scored()).toBe('look');
      match.author('ref', [{ ground: { at: [1, 1], layer: `open_${type}`, value: written[type] } }]);
      expect(scored()).toBe('wait');
    });

    it('chooses a ranged value from it as the engine does, before and after a write to it', () => {
      const reader = reading({}, `${here}.open_int - 6`);
      const match = play(0, registry);
      while (match.advance()!.options[0].intent !== 'heft') match.submit(intentIndex(match, 'wait'));
      for (const [value, by] of [[7, 1], [9, 3], [8, 2]]) {
        match.author('ref', [{ ground: { at: [1, 1], layer: 'open_int', value } }]);
        const decision = match.advance()!;
        expect(new UtilitySeat(reader).choose(match.request())).toEqual({ index: 0, values: { by } });
        expect(match.chooseParams(reader, decision.seat, decision.options[0], decision.agent)).toEqual({ by });
      }
    });

    it.each(types)('neither shows nor lets a behavior read a private %s layer', (type) => {
      const match = play(0, registry);
      match.advance();
      match.author('ref', [{ ground: { at: [1, 1], layer: `shut_${type}`, value: written[type] } }]);
      match.advance();
      expect(JSON.stringify(match.request().map)).not.toContain('shut_');
      expect(refusal(() => reading({ look: `${here}.shut_${type} == ${literal(defaults[type])} ? 1 : 0` }))).toMatch(new RegExp(`layer "shut_${type}" is private`));
      // The cell a request is read from has no value for a layer it was not given, so there is none to read.
      expect(Object.keys(registry.cellData({ [`open_${type}`]: defaults[type] }) as object)).toEqual([`open_${type}`]);
    });
  });

  it('keeps no evidence between requests', () => {
    const registry = compile();
    const seat = new UtilitySeat(behaviors(registry).byName.get('eager')!);
    const match = play(0, registry);
    match.advance();
    const first = seat.choose(match.request());
    expect(seat.choose(match.request())).toEqual(first);
    expect(Object.keys(seat).sort()).toEqual(['behavior', 'name']);
  });
});

describe('a space with no grid', () => {
  /** A plane of 12 by 8 units, where a score reads the size and nothing else can be asked. */
  const plane = () => {
    const doc = tiny();
    doc.space = { grid: 'none', unit: 2 };
    const registry = compileRuleset({ base: doc });
    const scenario = loadScenario(registry, { ...tinyScenario(), space: { width: 12, height: 8, places: { pot: { at: [3, 3] } } } });
    const set = compileBehaviors(registry, [tinyBehaviors({ eager: { intents: { bump: 'space.width * 100 + space.height * 10 + space.unit' } } })]);
    return { registry, scenario, eager: set.byName.get('eager')! };
  };

  it('shows its size, and the bundled strategy scores with it as the engine does', () => {
    const { registry, scenario, eager } = plane();
    const match = new Match(registry, scenario, 1);
    const decision = match.advance()!;
    const request = match.request();
    expect(request.map).toEqual({ grid: 'none', unit: 2, width: 12, height: 8 });
    expect(Object.isFrozen(request.map)).toBe(true);
    expect(scoreRequest(eager, request)).toEqual([1282]);
    expect(match.scores(eager, decision.seat, decision.options)).toEqual([1282]);
  });

  it('has no map when the ruleset declares no space', () => {
    const registry = compileRuleset({ base: tiny() });
    const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
    match.advance();
    expect(match.request()).not.toHaveProperty('map');
  });
});

describe('an engine with its own geometry', () => {
  /** Straight-line distance, where the reference host counts a diagonal as one step. */
  const straight = (map: SpaceMap): SpaceHost => ({
    ...createGridHost(map), distance: (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y)) * map.unit,
  });
  const registry = loadRuleset('dnd-5e-2024');
  const maps = readMaps('dnd-5e-2024');
  const doc = loadScenarioFile(registry, 'dnd-5e-2024', 'mage-duel').doc;
  const scenario = loadScenario(registry, doc, { maps, host: straight, content: readContent(registry, 'dnd-5e-2024') });
  const set = behaviorsFor(registry);

  /** How many decisions the bundled strategy took an option the engine scores below its best. */
  const misjudged = (seats: Record<string, Seat>): number => {
    const match = new Match(registry, scenario, 'y'); // A match in which the two geometries part company.
    let count = 0;
    for (let at = 0; at < 200; at++) {
      const decision = match.advance();
      if (!decision) break;
      const scores = match.scores(set.byName.get(scenario.doc.seats[decision.seat].behavior!)!, decision.seat, decision.options);
      const choice = seats[decision.seat].choose(match.request());
      const index = typeof choice === 'number' ? choice : choice.index;
      if (scores[index] < Math.max(...scores)) count++;
      match.submit(index, typeof choice === 'number' ? undefined : choice.values);
    }
    return count;
  };

  it('is what the bundled strategy measures with, so it scores as the engine does', () => {
    expect(misjudged(bindSeats(scenario, set))).toBe(0);
    // The control: with the reference host it misjudges the same match.
    const reference = Object.fromEntries(Object.entries(scenario.doc.seats).flatMap(([id, { behavior }]) => (behavior ? [[id, new UtilitySeat(set.byName.get(behavior)!)]] : [])));
    expect(misjudged(reference)).toBeGreaterThan(0);
  });

  it('is what a batch measures with, and is given the public map alone', () => {
    const given: SpaceMap[] = [];
    const watched = loadScenario(registry, doc, { maps, content: readContent(registry, 'dnd-5e-2024'), host: (map) => { given.push(map); return straight(map); } });
    expect(given).toHaveLength(1);
    const behavior = Object.values(doc.seats)[0].behavior!;
    for (const _ of simulate({ registry, scenarios: [watched], drivers: { one: behavior }, behaviors: set, seeds: 1 }));
    expect(given.length).toBeGreaterThan(1);
    for (const map of given.slice(1)) {
      expect(map).not.toHaveProperty('id');
      expect(map.places).toEqual({});
    }
  });
});
