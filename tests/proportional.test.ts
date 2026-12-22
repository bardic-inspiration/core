import { describe, expect, it } from 'vitest';
import {
  compile,
  fold,
  loadScenario,
  Match,
  replay,
  RuleError,
  type RulesetDoc,
  type ScenarioDoc,
} from '../src/index.ts';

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
      format: 3,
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
          params: { actor: 'actor' },
          effects: [{ set: { 'game.scores["k0"]': '999' } }],
        },
        resetAll: {
          params: { actor: 'actor' },
          effects: [{ set: { 'game.scores': 'game.scores' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.actor[0]', with: { actor: 'all.actor[0]' }, offer: ['bumpOne'] } },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 3,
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
      format: 3,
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
          params: { actor: 'unit' },
          effects: [{ set: { 'game.total': 'size(all.unit.filter(u, u.doubleHp > 18))' } }],
        },
        hurtOne: {
          params: { actor: 'unit' },
          effects: [{ set: { 'actor.hp': 'actor.hp - 1' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['sumAll'] } },
        { prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['hurtOne'] } },
        { prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['sumAll'] } },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 3,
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
      format: 3,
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
          params: { actor: 'actor' },
          effects: [{ set: { 'game.unrelated': 'game.unrelated + 1' } }],
        },
        setA: {
          params: { actor: 'actor' },
          effects: [{ set: { 'game.flagA': 'true' } }],
        },
      },
      flow: [
        { prompt: { agent: 'all.actor[0]', with: { actor: 'all.actor[0]' }, offer: ['touchUnrelated'] } },
        { prompt: { agent: 'all.actor[0]', with: { actor: 'all.actor[0]' }, offer: ['setA'] } },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 3,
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

  it('kind checks: at a checkpoint, evaluates only checks of created or affected entities', () => {
    const ruleset: RulesetDoc = {
      format: 3,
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
          params: { actor: 'unit' },
          effects: [{ set: { 'actor.hp': 'actor.hp - 1' } }],
        },
        killOne: {
          params: { actor: 'unit' },
          effects: [{ set: { 'actor.hp': '-5' } }],
        },
      },
      flow: [
        { checkpoint: 'turn' },
        { prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['hurtOne'] } },
        { checkpoint: 'turn' },
        { prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['killOne'] } },
        { checkpoint: 'turn' },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 3,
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

    // First checkpoint runs before first prompt: checks all 10 created units.
    const req1 = match.advance()!;
    expect(checkEvals()).toBe(10);

    // Mutate only u0.hp, then hit second checkpoint: only u0 is checked (+1, not +10).
    match.choose(req1.options[0]);
    const req2 = match.advance()!;
    expect(checkEvals()).toBe(11);

    // Mutate u0.hp to -5, then hit third checkpoint: still catches the violation.
    match.choose(req2.options[0]);
    expect(() => match.advance()).toThrow(RuleError);
    expect(checkEvals()).toBe(12);
  });

  it('perception: settling awareness re-evaluates visible expressions only when their dependencies changed', () => {
    const ruleset: RulesetDoc = {
      format: 3,
      ruleset: { id: 'prop-perception', version: '1.0.0' },
      globals: {
        unrelated: { type: 'int', default: 0 },
      },
      kinds: {
        agent: {
          agent: { seat: 'seat' },
          fields: {
            seat: { type: 'seat' },
            spot: { type: 'int', default: 5 },
          },
        },
        target: {
          visible: 'self.stealth < viewer.spot',
          fields: {
            stealth: { type: 'int', default: 1 },
          },
        },
      },
      intents: {
        touchUnrelated: {
          params: { actor: 'agent' },
          effects: [{ set: { 'game.unrelated': 'game.unrelated + 1' } }],
        },
        hideOne: {
          params: { actor: 'agent' },
          effects: [
            { let: { t: 'all.target[0]' } },
            { set: { 't.stealth': '10' } },
          ],
        },
      },
      flow: [
        { prompt: { agent: 'all.agent[0]', with: { actor: 'all.agent[0]' }, offer: ['touchUnrelated'] } },
        { checkpoint: 'turn' },
        { prompt: { agent: 'all.agent[0]', with: { actor: 'all.agent[0]' }, offer: ['hideOne'] } },
        { checkpoint: 'turn' },
      ],
    };

    const scenario: ScenarioDoc = {
      format: 3,
      scenario: { id: 's1' },
      ruleset: { id: 'prop-perception', version: '1.0.0' },
      seats: { p1: {}, p2: {} },
      entities: [
        { id: 'a0', kind: 'agent', fields: { seat: 'p1', spot: 5 } },
        { id: 'a1', kind: 'agent', fields: { seat: 'p2', spot: 5 } },
        ...Array.from({ length: 10 }, (_, i) => ({
          id: `t${i}`,
          kind: 'target',
          fields: { stealth: 1 },
        })),
      ],
    };

    const registry = compile({ base: ruleset });
    const visEvals = countRuns(registry.kinds.get('target')!.visible!.expr!);
    const loaded = loadScenario(registry, scenario);
    const match = new Match(registry, loaded, 1);

    // Setup settle evaluates target.visible for 2 agents x 10 targets = 20.
    expect(visEvals()).toBe(20);

    // Unrelated write + checkpoint settle: 0 visibility re-evaluations.
    match.choose(match.advance()!.options[0]);
    const req2 = match.advance()!;
    expect(visEvals()).toBe(20);

    // Mutate only t0.stealth + checkpoint settle: only t0 is re-evaluated for 2 agents (+2, not +20).
    match.choose(req2.options[0]);
    match.advance();
    expect(visEvals()).toBe(22);
    expect(match.state.memory!.a0.last.t0).toBeDefined();
    expect(match.state.memory!.a1.last.t0).toBeDefined();
  });
});
