import { describe, expect, it } from 'vitest';
import {
  apply,
  compile,
  fold,
  loadScenario,
  Match,
  replay,
  RuleError,
  type RulesetDoc,
  type ScenarioDoc,
  type State,
} from '../src/index.ts';
import { Session } from '../src/runtime/session.ts';

function countRuns(compiled: { run: (vars: Record<string, unknown>) => unknown }): () => number {
  let count = 0;
  const orig = compiled.run;
  compiled.run = (vars) => {
    count++;
    return orig(vars);
  };
  return () => count;
}

describe('Work in proportion to change', () => {
  it('globals: keyed map write logs only { t: global, field, key, value }, while whole-map write logs the full map', () => {
    const keys = Array.from({ length: 20 }, (_, i) => `k${i}`);
    const initMap = Object.fromEntries(keys.map((k, i) => [k, i]));

    const ruleset: RulesetDoc = {
      format: 4,
      ruleset: { id: 'prop-globals', version: '1.0.0' },
      globals: {
        scores: { type: 'map<string, int>', default: initMap },
      },
      kinds: {
        actor: {
          agent: { seat: 'seat' },
          fields: { seat: { type: 'seat' } },
        },
      },
      intents: {
        bumpOne: {
          actor: 'actor',
          effects: [{ set: { 'game.scores["k0"]': '999' } }],
        },
        resetAll: {
          actor: 'actor',
          effects: [{ set: { 'game.scores': 'game.scores' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.actor[0]', offer: ['bumpOne'] } },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 4,
      scenario: { id: 's1' },
      ruleset: { id: 'prop-globals', version: '1.0.0' },
      seats: { p1: {} },
      entities: [{ id: 'a1', kind: 'actor', fields: { seat: 'p1' } }],
    };

    const registry = compile({ base: ruleset });
    const loaded = loadScenario(registry, scenario);
    const match = new Match(registry, loaded, 1);

    const req = match.advance()!;
    match.choose(req.options[0]);
    match.advance();

    const keyed = match.log.find((e) => e.t === 'global' && e.field === 'scores' && 'key' in e && e.key !== undefined);
    expect(keyed).toBeDefined();
    expect(keyed).toMatchObject({ t: 'global', field: 'scores', key: 'k0', value: 999 });

    // Payload size of keyed write is much smaller than the initial whole-map write.
    const whole = match.log.find((e) => e.t === 'global' && e.field === 'scores' && !('key' in e));
    expect(whole).toBeDefined();
    expect(JSON.stringify(keyed).length).toBeLessThan(JSON.stringify(whole).length / 2);

    // State, fold, and replay all agree.
    expect((match.state.game.scores as Record<string, number>).k0).toBe(999);
    expect((match.state.game.scores as Record<string, number>).k1).toBe(1);
    expect(fold(match.log).game.scores).toEqual(match.state.game.scores);
    const replayed = replay(registry, loaded, match.log);
    expect(replayed.state.game.scores).toEqual(match.state.game.scores);
  });

  it('derived values: carries unaffected cached entries across writes and recomputes only affected ones', () => {
    const ruleset: RulesetDoc = {
      format: 4,
      ruleset: { id: 'prop-derived', version: '1.0.0' },
      globals: {
        total: { type: 'int', default: 0 },
      },
      kinds: {
        unit: {
          agent: { seat: 'seat' },
          fields: {
            seat: { type: 'seat' },
            hp: { type: 'int', default: 10 },
          },
          derived: {
            doubleHp: { type: 'int', value: 'self.hp * 2' },
          },
        },
      },
      intents: {
        sumAll: {
          actor: 'unit',
          effects: [{ set: { 'game.total': 'size(all.unit.filter(u, u.doubleHp > 18))' } }],
        },
        hurtOne: {
          actor: 'unit',
          effects: [{ set: { 'actor.hp': 'actor.hp - 1' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.unit[0]', offer: ['sumAll'] } },
        { prompt: { agent: 'all.unit[0]', offer: ['hurtOne'] } },
        { prompt: { agent: 'all.unit[0]', offer: ['sumAll'] } },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 4,
      scenario: { id: 's1' },
      ruleset: { id: 'prop-derived', version: '1.0.0' },
      seats: { p1: {} },
      entities: Array.from({ length: 10 }, (_, i) => ({
        id: `u${i}`,
        kind: 'unit',
        fields: { seat: 'p1', hp: 10 },
      })),
    };

    const registry = compile({ base: ruleset });
    const derivedEvals = countRuns(registry.kinds.get('unit')!.derived.get('doubleHp')!.value);
    const loaded = loadScenario(registry, scenario);
    const match = new Match(registry, loaded, 1);

    // 1. First sumAll: evaluates doubleHp for all 10 units.
    match.choose(match.advance()!.options[0]);
    const req2 = match.advance()!;
    expect(match.state.game.total).toBe(10);
    expect(derivedEvals()).toBe(10);

    // 2. hurtOne mutates only u0.hp.
    match.choose(req2.options[0]);
    const req3 = match.advance()!;
    expect(derivedEvals()).toBe(10);

    // 3. Second sumAll: only u0's doubleHp is recomputed (1 eval, not 10).
    match.choose(req3.options[0]);
    match.advance();
    expect(match.state.game.total).toBe(9);
    expect(derivedEvals()).toBe(11);
  });

  it('end conditions: re-evaluates only end conditions whose read dependencies changed', () => {
    const ruleset: RulesetDoc = {
      format: 4,
      ruleset: { id: 'prop-end', version: '1.0.0' },
      globals: {
        flagA: { type: 'bool', default: false },
        flagB: { type: 'bool', default: false },
        unrelated: { type: 'int', default: 0 },
      },
      kinds: {
        actor: {
          agent: { seat: 'seat' },
          fields: { seat: { type: 'seat' } },
        },
      },
      intents: {
        touchUnrelated: {
          actor: 'actor',
          effects: [{ set: { 'game.unrelated': 'game.unrelated + 1' } }],
        },
        setA: {
          actor: 'actor',
          effects: [{ set: { 'game.flagA': 'true' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.actor[0]', offer: ['touchUnrelated'] } },
        { prompt: { agent: 'all.actor[0]', offer: ['setA'] } },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 4,
      scenario: { id: 's1' },
      ruleset: { id: 'prop-end', version: '1.0.0' },
      seats: { p1: {} },
      entities: [{ id: 'a1', kind: 'actor', fields: { seat: 'p1' } }],
      end: [
        { when: 'game.flagA', outcome: { winner: "'A'" } },
        { when: 'game.flagB', outcome: { winner: "'B'" } },
      ],
    };

    const registry = compile({ base: ruleset });
    const loaded = loadScenario(registry, scenario);
    const evalsA = countRuns(loaded.end[0].when);
    const evalsB = countRuns(loaded.end[1].when);

    const match = new Match(registry, loaded, 1);
    // Setup evaluates both once.
    expect(evalsA()).toBe(1);
    expect(evalsB()).toBe(1);

    // Mutating game.unrelated evaluates neither end condition.
    match.choose(match.advance()!.options[0]);
    const req2 = match.advance()!;
    expect(evalsA()).toBe(1);
    expect(evalsB()).toBe(1);

    // Mutating game.flagA re-evaluates only condition A (not B).
    match.choose(req2.options[0]);
    match.advance();
    expect(evalsA()).toBe(2);
    expect(evalsB()).toBe(1);
    expect(match.outcome).toEqual({ winner: 'A' });
  });

  it('kind checks: at settlement, evaluates only checks of created or affected entities', () => {
    const ruleset: RulesetDoc = {
      format: 4,
      ruleset: { id: 'prop-checks', version: '1.0.0' },
      kinds: {
        unit: {
          agent: { seat: 'seat' },
          fields: {
            seat: { type: 'seat' },
            hp: { type: 'int', default: 10 },
          },
          checks: [{ that: 'self.hp >= 0', message: 'hp must be non-negative' }],
        },
      },
      intents: {
        hurtOne: {
          actor: 'unit',
          effects: [{ set: { 'actor.hp': 'actor.hp - 1' } }],
        },
        killOne: {
          actor: 'unit',
          effects: [{ set: { 'actor.hp': '-5' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.unit[0]', offer: ['hurtOne'] } },
        { prompt: { agent: 'all.unit[0]', offer: ['killOne'] } },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 4,
      scenario: { id: 's1' },
      ruleset: { id: 'prop-checks', version: '1.0.0' },
      seats: { p1: {} },
      entities: Array.from({ length: 10 }, (_, i) => ({
        id: `u${i}`,
        kind: 'unit',
        fields: { seat: 'p1', hp: 10 },
      })),
    };

    const registry = compile({ base: ruleset });
    const loaded = loadScenario(registry, scenario);
    const checkEvals = countRuns(registry.kinds.get('unit')!.checks[0].that);
    const match = new Match(registry, loaded, 1);

    // The match starts settled: all 10 created units are checked before the first prompt.
    const req1 = match.advance()!;
    expect(checkEvals()).toBe(10);

    // Mutate only u0.hp, and when the action settles only u0 is checked (+1, not +10).
    match.choose(req1.options[0]);
    const req2 = match.advance()!;
    expect(checkEvals()).toBe(11);

    // Mutate u0.hp to -5, and the next settlement still catches the violation.
    match.choose(req2.options[0]);
    expect(() => match.advance()).toThrow(RuleError);
    expect(checkEvals()).toBe(12);
  });

  it('evidence: a list is built once for an agent and its evidence, and a write to that evidence is seen by the next read', () => {
    const base = {
      format: 4,
      ruleset: { id: 'prop-evidence', version: '1.0.0' },
      globals: { ticks: { type: 'int', default: 0 } },
      kinds: { unit: { agent: { seat: 'seat' }, fields: { seat: { type: 'seat' } } } },
      reports: { shot: { fields: { square: 'string' } }, other: { fields: { n: 'int' } } },
      intents: {},
      flow: [
        { each: 'u', in: 'all.unit', do: [{ observe: { to: 'u', report: 'shot', key: "'k'", with: { square: "'a'" } } }] },
      ],
    } as unknown as RulesetDoc;
    const registry = compile({ base });
    const loaded = loadScenario(registry, {
      format: 4, scenario: { id: 's1' }, ruleset: { id: 'prop-evidence', version: '1.0.0' }, seats: { p1: {} },
      entities: ['u1', 'u2'].map((id) => ({ id, kind: 'unit', fields: { seat: 'p1' } })),
    } as ScenarioDoc);
    const match = new Match(registry, loaded, 1);
    match.advance();

    const read = (state: State, agent: string, scope: 'reports' | 'recall' = 'reports') =>
      (registry.evidenceFor(new Session(registry, state, loaded.world), agent)[scope] as Record<string, any[]>).shot;
    const before = read(match.state, 'u1');
    expect(before.map(({ key, fields }) => ({ key, square: fields.square }))).toEqual([{ key: 'k', square: 'a' }]);
    expect(read(match.state, 'u1')).toBe(before);
    expect(read(match.state, 'u1', 'recall')).toBe(read(match.state, 'u1', 'recall'));

    // Writes elsewhere, to another agent's evidence, and to another report leave the list as it is.
    let state = apply(match.state, { t: 'global', field: 'ticks', value: 1 });
    state = apply(state, { t: 'observe', agent: 'u2', report: 'shot', key: 'k', fields: { square: 'b' } });
    state = apply(state, { t: 'observe', agent: 'u1', report: 'other', key: 'k', fields: { n: 1 } });
    expect(read(state, 'u1')).toBe(before);
    expect(read(state, 'u2')[0].fields.square).toBe('b');

    // Each write to this evidence is seen by the next read, and the state before it still reads as it did.
    const told = apply(state, { t: 'observe', agent: 'u1', report: 'shot', key: 'k', fields: { square: 'c' } });
    expect(read(told, 'u1')[0].fields.square).toBe('c');
    const withdrawn = apply(told, { t: 'withdraw', agent: 'u1', report: 'shot', key: 'k' });
    expect(read(withdrawn, 'u1')).toHaveLength(0);
    expect(read(withdrawn, 'u1', 'recall')[0].fields.square).toBe('c');
    const forgotten = apply(withdrawn, { t: 'memory', op: 'forget', agent: 'u1', report: 'shot', key: 'k' });
    expect(read(forgotten, 'u1', 'recall')).toHaveLength(0);
    expect(read(state, 'u1')).toBe(before);
  });

  it('a list of cells: asked of cell after cell whether it holds each, it is gone through once, and read from the state once', () => {
    const registry = compile({
      base: {
        format: 4,
        ruleset: { id: 'prop-cells', version: '1.0.0' },
        space: { grid: 'square' },
        kinds: { area: { agent: { seat: 'seat' }, fields: { seat: { type: 'seat' }, cells: { type: 'list<cell>', default: [] }, n: { type: 'int', default: 0 } } } },
        intents: { count: { actor: 'area', effects: [{ set: { 'actor.n': 'actor.cells.filter(c, c in actor.cells).size() + (cell(-1, 0) in actor.cells ? 1 : 0) + (cell(0, 0) in [] ? 1 : 0)' } }] } },
        flow: [{ prompt: { agent: 'all.area[0]', offer: ['count'] } }],
      },
    } as never);
    const cells = Array.from({ length: 400 }, (_, i) => [i % 20, Math.floor(i / 20)]);
    const scenario = loadScenario(registry, {
      format: 4, scenario: { id: 's' }, ruleset: { id: 'prop-cells', version: '1.0.0' }, seats: { p1: {} }, space: { width: 20, height: 20 },
      entities: [{ id: 'a', kind: 'area', fields: { seat: 'p1', cells } }],
    } as never);
    const match = new Match(registry, scenario, 1);
    match.advance();

    // The list as rules are given it, whose cells count how often each is read.
    const kind = registry.kinds.get('area')!;
    const given = new Session(registry, match.state, scenario.world).readField('a', kind, 'cells') as { x: bigint }[];
    let reads = 0;
    for (const cell of given) {
      const { x } = cell;
      Object.defineProperty(cell, 'x', { get: () => { reads++; return x; } });
    }
    match.submit(0);
    match.advance();
    expect(match.state.entities.a.fields.n).toBe(400);
    expect(reads).toBeGreaterThan(400);
    expect(reads).toBeLessThan(5 * 400);

    // What is written in its place is read anew.
    const next = apply(match.state, { t: 'set', id: 'a', field: 'cells', value: [{ x: 1, y: 1 }] });
    expect(new Session(registry, next, scenario.world).readField('a', kind, 'cells')).toHaveLength(1);
    expect(new Session(registry, match.state, scenario.world).readField('a', kind, 'cells')).toBe(given);
  });
});
