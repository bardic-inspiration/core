// Choosing by intent (`findOptions`, `Match.choose`) and `registry.tables` as plain data.

import { describe, expect, it } from 'vitest';
import {
  bindSeats, compileBehaviors, findOptions, loadMap, Match, replay, RuleError,
  type Decision, type OptionQuery, type RuleErrorCode,
} from '../src/index.ts';
import { loadRuleset } from '../src/load.ts';
import { compileWith, loadScenario, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';

function expectRuleError(fn: () => unknown, code: RuleErrorCode): RuleError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    const rule = error as RuleError;
    expect(rule.code).toBe(code);
    return rule;
  }
  throw new Error(`expected RuleError(${code}), but nothing was thrown`);
}

describe('findOptions', () => {
  const decision: Decision = {
    seat: 'a',
    agent: 'u1',
    options: [
      { intent: 'move', params: { actor: 'u1', to: { x: 1, y: 2 }, tags: ['fast', 'stealth'] } },
      { intent: 'attack', params: { actor: 'u1', target: 'e1', power: 3, crit: false } },
      { intent: 'move', params: { actor: 'u1', to: { x: 2, y: 1 }, tags: ['stealth', 'fast'] } },
      { intent: 'attack', params: { actor: 'u2', target: 'e1', power: 3, crit: true } },
      { intent: 'pass', params: {} },
    ],
  };

  it('returns an empty list when the decision has no options or no intent matches', () => {
    expect(findOptions({ seat: 'a', agent: 'u1', options: [] }, { intent: 'move' })).toEqual([]);
    expect(findOptions(decision, { intent: 'flee' })).toEqual([]);
  });

  it('matches all options of an intent in option order when params is omitted or empty', () => {
    expect(findOptions(decision, { intent: 'move' })).toEqual([0, 2]);
    expect(findOptions(decision, { intent: 'attack', params: {} })).toEqual([1, 3]);
    expect(findOptions(decision, { intent: 'pass' })).toEqual([4]);
  });

  it('matches partial params and ignores omitted keys', () => {
    const query: OptionQuery = { intent: 'attack', params: { target: 'e1', power: 3 } };
    expect(findOptions(decision, query)).toEqual([1, 3]);
    expect(findOptions(decision, { intent: 'attack', params: { actor: 'u2' } })).toEqual([3]);
    expect(findOptions(decision, { intent: 'attack', params: { crit: false } })).toEqual([1]);
  });

  it('uses deep equality on Value params, ignoring object key order and respecting array order', () => {
    // Key order in nested objects does not matter.
    expect(findOptions(decision, { intent: 'move', params: { to: { y: 2, x: 1 } } })).toEqual([0]);
    expect(findOptions(decision, { intent: 'move', params: { to: { y: 1, x: 2 } } })).toEqual([2]);
    // Array order does matter.
    expect(findOptions(decision, { intent: 'move', params: { tags: ['fast', 'stealth'] } })).toEqual([0]);
    expect(findOptions(decision, { intent: 'move', params: { tags: ['stealth', 'fast'] } })).toEqual([2]);
    expect(findOptions(decision, { intent: 'move', params: { tags: ['fast'] } })).toEqual([]);
    // Distinguishes arrays from objects and null from objects.
    expect(findOptions(decision, { intent: 'move', params: { tags: { 0: 'fast', 1: 'stealth' } } })).toEqual([]);
    expect(findOptions(decision, { intent: 'move', params: { to: null } })).toEqual([]);
    expect(findOptions(decision, { intent: 'move', params: { to: { x: 1, y: 2, z: 0 } } })).toEqual([]);
  });

  it('does not match when a queried param key is absent on the option', () => {
    expect(findOptions(decision, { intent: 'pass', params: { actor: 'u1' } })).toEqual([]);
    expect(findOptions(decision, { intent: 'pass', params: { missing: null } })).toEqual([]);
    expect(findOptions(decision, { intent: 'pass', params: { toString: 'anything' } })).toEqual([]);
  });

  it('matches nested null, boolean, number, array, and object values accurately', () => {
    const nested: Decision = {
      seat: 'a',
      agent: 'u1',
      options: [
        { intent: 'cast', params: { meta: { a: [1, { b: null, c: true }], d: 'ok' } } },
        { intent: 'cast', params: { meta: { a: [1, { b: false, c: true }], d: 'ok' } } },
      ],
    };
    expect(findOptions(nested, { intent: 'cast', params: { meta: { d: 'ok', a: [1, { c: true, b: null }] } } })).toEqual([0]);
    expect(findOptions(nested, { intent: 'cast', params: { meta: { d: 'ok', a: [1, { c: true, b: false }] } } })).toEqual([1]);
  });
});

/** The tiny ruleset, with two ways to bump: by one or by two. */
const twoWays = () => {
  const doc = tiny();
  doc.intents.bump.params = { by: { type: 'int', in: '[1, 2]' } };
  doc.intents.bump.effects[0] = { set: { 'actor.value': 'actor.value + by' } };
  return doc;
};

describe('Match.choose', () => {
  it('INV-4: a driver cannot rewrite an offer or its recorded params', () => {
    const registry = compileWith(twoWays());
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const decision = match.advance()!;
    const { options } = match.request();
    expect(Reflect.set(options[0].params, 'by', 5)).toBe(false);
    expect(Reflect.set(decision, 'agent', 't2')).toBe(false);
    expect(Reflect.set(decision.options, '0', { intent: 'other' })).toBe(false);
    expect(Reflect.set(options[0], 'intent', 'other')).toBe(false);
    match.submit(0);
    expect(Reflect.set(options[0].params, 'by', 5)).toBe(false);
    match.advance();
    expect(match.state.entities.t1.fields.value).toBe(2);
    expect(match.state.entities.t2.fields.value).toBe(1);
    expect(replay(registry, scenario, match.log).log).toEqual(match.log);
  });

  it('submits the unique matching option and matches submit(index) exactly', () => {
    const registry = compileWith(twoWays());
    const scenario = loadScenario(registry, tinyScenario());

    const byChoose = new Match(registry, scenario, 1);
    const bySubmit = new Match(registry, scenario, 1);

    const dChoose = byChoose.advance()!;
    const dSubmit = bySubmit.advance()!;
    expect(dChoose.options).toEqual(dSubmit.options);

    byChoose.choose({ intent: 'bump', params: { by: 2 } });
    bySubmit.submit(findOptions(dSubmit, { intent: 'bump', params: { by: 2 } })[0]);

    expect(byChoose.log).toEqual(bySubmit.log);
    expect(byChoose.state).toEqual(bySubmit.state);

    // Finish via choose and confirm INV-4 replay holds.
    while (byChoose.advance()) {
      const dec = byChoose.advance()!;
      byChoose.choose({ intent: dec.options[0].intent, params: dec.options[0].params });
    }
    expect(replay(registry, scenario, byChoose.log).state).toEqual(byChoose.state);
  });

  it('matches deep cell params regardless of key order', () => {
    const doc = tiny();
    doc.space = { grid: 'square', width: 2, height: 2 };
    doc.kinds.token.public = true;
    doc.kinds.token.fields.pos = { type: 'cell', default: [0, 0], public: true };
    doc.intents.step = {
      actor: 'token',
      params: { to: { type: 'cell', in: 'neighbors(actor.pos)' } },
      effects: [{ set: { 'actor.pos': 'to' } }],
    };
    doc.flow = [{ prompt: { agent: 'all.token.first()', offer: ['step'] } }];
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);

    match.advance();
    match.choose({ intent: 'step', params: { to: { y: 1, x: 0 } } });
    match.advance();
    expect(match.state.entities.t1.fields.pos).toEqual({ x: 0, y: 1 });
  });

  it('throws no-decision when no decision is pending or after the match ends, recording nothing', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);

    const beforeLog = structuredClone(match.log);
    const beforeState = structuredClone(match.state);
    expectRuleError(() => match.choose({ intent: 'bump' }), 'no-decision');
    expect(match.log).toEqual(beforeLog);
    expect(match.state).toEqual(beforeState);

    match.advance();
    match.choose({ intent: 'bump' });
    const afterLog = structuredClone(match.log);
    const afterState = structuredClone(match.state);
    expectRuleError(() => match.choose({ intent: 'bump' }), 'no-decision');
    expect(match.log).toEqual(afterLog);
    expect(match.state).toEqual(afterState);

    match.run(bindSeats(scenario, compileBehaviors(registry, tinyBehaviors())));
    const endLog = structuredClone(match.log);
    const endState = structuredClone(match.state);
    expectRuleError(() => match.choose({ intent: 'bump' }), 'no-decision');
    expect(match.log).toEqual(endLog);
    expect(match.state).toEqual(endState);
  });

  it('throws no-option when zero options match, recording nothing and leaving the decision pending', () => {
    const registry = compileWith(twoWays());
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const decision = match.advance()!;

    const beforeLog = structuredClone(match.log);
    const beforeState = structuredClone(match.state);
    const beforeSnap = match.snapshot();

    expectRuleError(() => match.choose({ intent: 'pass' }), 'no-option');
    expectRuleError(() => match.choose({ intent: 'bump', params: { by: 3 } }), 'no-option');

    expect(match.log).toEqual(beforeLog);
    expect(match.state).toEqual(beforeState);
    expect(match.snapshot()).toEqual(beforeSnap);
    expect(match.advance()).toBe(decision);

    // A valid choice still succeeds on the same pending decision.
    match.choose({ intent: 'bump', params: { by: 1 } });
    match.advance();
    expect(match.state.entities.t1.fields.value).toBe(2);
  });

  it('throws ambiguous-option when multiple options match, recording nothing and leaving the decision pending', () => {
    const registry = compileWith(twoWays());
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const decision = match.advance()!;
    expect(decision.options).toHaveLength(2);

    const beforeLog = structuredClone(match.log);
    const beforeState = structuredClone(match.state);
    const beforeSnap = match.snapshot();

    expectRuleError(() => match.choose({ intent: 'bump' }), 'ambiguous-option');
    expectRuleError(() => match.choose({ intent: 'bump', params: {} }), 'ambiguous-option');

    expect(match.log).toEqual(beforeLog);
    expect(match.state).toEqual(beforeState);
    expect(match.snapshot()).toEqual(beforeSnap);
    expect(match.advance()).toBe(decision);

    // Narrowing the query chooses cleanly.
    match.choose({ intent: 'bump', params: { by: 2 } });
    match.advance();
    expect(match.state.entities.t1.fields.value).toBe(3);
  });
});

describe('a choice that is not the index of an option', () => {
  const pending = () => {
    const registry = compileWith(twoWays());
    const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
    return { match, decision: match.advance()! };
  };
  /** Runs a choice that must be refused, and checks that it wrote nothing and that the decision can still be taken. */
  const refuses = (run: (match: Match) => unknown) => {
    const { match, decision } = pending();
    const before = match.snapshot();
    expectRuleError(() => run(match), 'no-option');
    expect(match.snapshot()).toEqual(before);
    expect(match.advance()).toBe(decision);
    match.submit(0);
    match.advance();
    expect(match.state.entities.t1.fields.value).toBe(2);
  };
  const wrong: [string, unknown][] = [
    ['the name of an array member', 'length'], ['the name of an array method', 'map'], ['constructor', 'constructor'], ['__proto__', '__proto__'],
    ['an index as a string', '0'], ['a negative number', -1], ['a fraction', 0.5], ['NaN', Number.NaN],
    ['null', null], ['undefined', undefined], ['true', true], ['an array', [0]], ['an object without a prototype', Object.create(null)],
  ];

  it.each(wrong)('is refused by submit, recording nothing: %s', (_name, index) => {
    refuses((match) => match.submit(index as number));
  });

  it.each([...wrong, ['an object with no index', {}], ['an object with an index as a string', { index: '0' }]] as [string, unknown][])(
    'is refused by step from a driver, recording nothing: %s', (_name, choice) => {
      const seat = { choose: () => choice as number };
      refuses((match) => match.step({ a: seat, b: seat }));
    },
  );
});

describe('registry.tables', () => {
  it('is an empty plain object when the ruleset declares no tables', () => {
    const registry = compileWith(tiny());
    expect(registry.tables).toEqual({});
    expect(Object.getPrototypeOf(registry.tables)).toBe(Object.prototype);
  });

  it('exposes the ruleset tables after extensions as plain Values', () => {
    const base = tiny();
    base.open = ['tables.+', 'tables.costs.+'];
    base.tables = {
      costs: { sword: 10, shield: 5 },
      ranks: [1, 2, 3],
      ratios: [1, 1.5],
      labels: ['low', 'high'],
      flags: { enabled: true, hidden: false },
    };
    const ext = {
      format: 4,
      extension: { id: 'extra-tables', version: '1.0.0' },
      extends: { id: 'tiny', version: '1.0.0' },
      tables: {
        costs: { bow: 15 },
        bonuses: { str: 2, dex: 3 },
      },
    };
    const registry = compileWith(base, [ext]);

    expect(registry.tables).toEqual({
      costs: { sword: 10, shield: 5, bow: 15 },
      ranks: [1, 2, 3],
      ratios: [1, 1.5],
      labels: ['low', 'high'],
      flags: { enabled: true, hidden: false },
      bonuses: { str: 2, dex: 3 },
    });
    // Must be plain JSON Values: no BigInt, no Map, plain object prototype.
    expect(Object.getPrototypeOf(registry.tables)).toBe(Object.prototype);
    expect(registry.tables.costs).not.toBeInstanceOf(Map);
    expect(typeof (registry.tables.costs as Record<string, unknown>).sword).toBe('number');
    expect(() => JSON.stringify(registry.tables)).not.toThrow();
  });

  it('exposes shipped ruleset tables as plain Values', () => {
    const dnd = loadRuleset('dnd-5e-2024-slice');
    expect(dnd.tables.hitDie).toEqual({ tiny: 4, small: 6, medium: 8, large: 10, huge: 12, gargantuan: 20 });
    expect((dnd.tables.proficiencyByCr as Record<string, number>)['1/2']).toBe(2);

    const holdem = loadRuleset('holdem');
    expect((holdem.tables.category as string[])[0]).toBe('high card');
  });

  it('keeps space rules that read tables working alongside plain registry.tables', () => {
    const doc = tiny();
    doc.tables = {
      blocking: { wall: true, open: false },
      maxHeight: { open: 1, wall: 3 },
    };
    doc.space = {
      grid: 'square',
      width: 2,
      height: 2,
      layers: {
        terrain: { type: 'string', default: 'open' },
        height: { type: 'int', default: 0 },
      },
      blocksMove: 'tables.blocking[cell.terrain]',
      blocksSight: 'tables.blocking[cell.terrain]',
      checks: [{ that: 'cell.height <= tables.maxHeight[cell.terrain]', message: 'too tall' }],
    };
    const registry = compileWith(doc);
    expect(registry.tables).toEqual({
      blocking: { wall: true, open: false },
      maxHeight: { open: 1, wall: 3 },
    });

    const map = loadMap(registry, {
      format: 4,
      map: { id: 'room' },
      ruleset: { id: 'tiny', version: '1.0.0' },
      width: 2,
      height: 2,
      cells: [{ at: [1, 0], terrain: 'wall', height: 2 }],
    });
    expect(map.blocksMove).toEqual([{ x: 1, y: 0 }]);
    expect(map.blocksSight).toEqual([{ x: 1, y: 0 }]);
  });
});
