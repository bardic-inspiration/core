import { describe, expect, it } from 'vitest';
import {
  CompileError,
  MAX_MEMORY_LENGTH,
  Match,
  apply,
  compile,
  compileBehaviors,
  emptyState,
  fold,
  fork,
  loadScenario,
  replay,
  stripPerception,
  type GameEvent,
} from '../src/index.ts';

function baseRuleset(overrides: Record<string, unknown> = {}) {
  return {
    format: 3,
    ruleset: { id: 'mem-test', version: '1.0.0' },
    kinds: {
      unit: {
        agent: { seat: 'side', archetype: 'self.role' },
        visible: 'viewer.side == self.side || self.revealed',
        fields: {
          side: { type: 'seat' },
          role: { type: 'string', default: 'scout' },
          hp: { type: 'int', default: 10 },
          revealed: { type: 'bool', default: true },
          secret: { type: 'int', default: 0, visible: 'viewer.side == self.side || self.secretOpen' },
          secretOpen: { type: 'bool', default: true },
        },
      },
      chest: {
        visible: 'self.visible',
        fields: {
          visible: { type: 'bool', default: true },
          gold: { type: 'int', default: 50 },
        },
      },
    },
    intents: {
      wait: {
        params: { actor: { type: 'unit' } },
        effects: [],
      },
      hide: {
        params: { actor: { type: 'unit' } },
        effects: [{ set: { 'actor.revealed': false } }],
      },
      reveal: {
        params: { actor: { type: 'unit' } },
        effects: [{ set: { 'actor.revealed': true } }],
      },
      hideSecret: {
        params: { actor: { type: 'unit' } },
        effects: [{ set: { 'actor.secretOpen': false, 'actor.secret': 99 } }],
      },
      showSecret: {
        params: { actor: { type: 'unit' } },
        effects: [{ set: { 'actor.secretOpen': true } }],
      },
      hideChest: {
        params: { actor: { type: 'unit' }, target: { type: 'chest', in: 'all.chest' } },
        effects: [{ set: { 'target.visible': false } }],
      },
      destroyChest: {
        params: { actor: { type: 'unit' }, target: { type: 'chest', in: 'all.chest' } },
        effects: [{ destroy: 'target' }],
      },
      destroySelf: {
        params: { actor: { type: 'unit' } },
        effects: [{ destroy: 'actor' }],
      },
      flicker: {
        params: { actor: { type: 'unit' } },
        effects: [
          { set: { 'actor.revealed': false } },
          { set: { 'actor.revealed': true } },
        ],
      },
    },
    flow: [
      {
        while: 'true',
        do: [
          {
            each: 'u',
            in: 'all.unit',
            do: [
              {
                prompt: {
                  agent: 'u',
                  with: { actor: 'u' },
                  offer: ['wait', 'hide', 'reveal', 'hideSecret', 'showSecret', 'hideChest', 'destroyChest', 'destroySelf', 'flicker'],
                },
              },
            ],
          },
        ],
      },
    ],
    ...overrides,
  };
}

function baseScenario(overrides: Record<string, unknown> = {}) {
  return {
    format: 3,
    scenario: { id: 'mem-scen' },
    ruleset: { id: 'mem-test', version: '1.0.0' },
    seats: { a: {}, b: {}, ref: { referee: true } },
    entities: [
      { id: 'a1', kind: 'unit', fields: { side: 'a', role: 'knight', hp: 10, secret: 7 } },
      { id: 'b1', kind: 'unit', fields: { side: 'b', role: 'rogue', hp: 8, secret: 42 } },
      { id: 'c1', kind: 'chest', fields: { visible: true, gold: 50 } },
    ],
    end: [{ when: 'size(all.unit) < 2', outcome: { done: true } }],
    ...overrides,
  };
}

describe('perception and memory', () => {
  it('records lost and seen snapshots for whole entities and individual fields, and folds identically', () => {
    const registry = compile({ base: baseRuleset() });
    const scenario = loadScenario(registry, baseScenario());
    const match = new Match(registry, scenario, 'seed-1');

    // Turn 1: a1 waits; b1 perceives a1's action (clock = 1 intent)
    let dec = match.advance()!;
    expect(dec.agent).toBe('a1');
    match.choose({ intent: 'wait' });

    const actionEntry = match.log[match.log.length - 1];
    expect(actionEntry).toMatchObject({
      t: 'perceive',
      kind: 'action',
      by: ['b1'],
      actor: 'a1',
      archetype: 'knight',
      intent: 'wait',
      at: 1,
    });
    expect(match.state.memory!.b1?.actions).toEqual([
      { actor: 'a1', archetype: 'knight', intent: 'wait', at: 1 },
    ]);
    expect(match.state.memory!.a1?.actions ?? []).toEqual([]);

    // Turn 2: b1 hides its secret field (and mutates secret to 99 while hiding it)
    dec = match.advance()!;
    expect(dec.agent).toBe('b1');
    match.choose({ intent: 'hideSecret' });

    // Next decision (a1): perception settles before enumeration!
    // a1 should have lost b1.secret with its last perceived value (42, NOT 99)
    dec = match.advance()!;
    expect(dec.agent).toBe('a1');
    expect(match.state.memory!.a1?.last.b1).toEqual({
      whole: false,
      at: 2,
      fields: { secret: 42 },
    });

    // a1 waits; then b1 hides wholly
    match.choose({ intent: 'wait' });
    dec = match.advance()!;
    expect(dec.agent).toBe('b1');
    match.choose({ intent: 'hide' });

    // Next decision (a1): perception settles — a1 loses b1 wholly
    dec = match.advance()!;
    expect(dec.agent).toBe('a1');
    expect(match.state.memory!.a1?.last.b1?.whole).toBe(true);
    expect(match.state.memory!.a1?.last.b1?.fields.hp).toBe(8);
    expect(match.state.memory!.a1?.last.b1?.fields.secret).toBe(42);

    // a1 waits; b1 acts while hidden from a1 -> no action perceive entry for a1!
    match.choose({ intent: 'wait' });
    dec = match.advance()!;
    expect(dec.agent).toBe('b1');
    const logLenBefore = match.log.length;
    match.choose({ intent: 'reveal' });
    const addedAfterReveal = match.log.slice(logLenBefore);
    expect(addedAfterReveal.some((e) => e.t === 'perceive' && e.kind === 'action')).toBe(false);

    // Next decision (a1): perception settles — a1 sees b1 again (whole becomes false, hp/etc cleared, secret still lost!)
    dec = match.advance()!;
    expect(dec.agent).toBe('a1');
    expect(match.state.memory!.a1?.last.b1).toEqual({
      whole: false,
      at: 4,
      fields: { secret: 42 },
    });

    // a1 waits; b1 shows secret -> next settle clears b1 from a1.last completely
    match.choose({ intent: 'wait' });
    dec = match.advance()!;
    match.choose({ intent: 'showSecret' });
    dec = match.advance()!;
    expect(match.state.memory!.a1?.last.b1).toBeUndefined();

    // fold(log) reproduces exact state including memory
    expect(fold(match.log)).toEqual(match.state);
  });

  it('does not perceive transient visibility changes between settle points', () => {
    const registry = compile({ base: baseRuleset() });
    const scenario = loadScenario(registry, baseScenario());
    const match = new Match(registry, scenario, 'seed-flicker');

    match.advance();
    match.choose({ intent: 'flicker' });
    match.advance();

    const lostEntries = match.log.filter((e) => e.t === 'perceive' && e.kind === 'lost');
    expect(lostEntries).toEqual([]);
  });

  it('clears records of destroyed entities for aware agents only, and removes destroyed agent memory', () => {
    const registry = compile({ base: baseRuleset() });
    const scenario = loadScenario(registry, baseScenario());
    const match = new Match(registry, scenario, 'seed-destroy');

    // a1 hides c1, then b1 settles (b1 loses c1 wholly)
    match.advance();
    match.choose({ intent: 'hideChest' });
    match.advance();
    expect(match.state.memory!.a1?.last.c1?.whole).toBe(true);
    expect(match.state.memory!.b1?.last.c1?.whole).toBe(true);

    // Referee makes c1 visible to b1? No, c1.visible is viewer-independent, so instead
    // destroy c1 via referee while both a1 and b1 are unaware -> both keep their last record!
    match.author('ref', [{ destroy: 'c1' }]);
    expect(match.state.memory!.a1?.last.c1?.whole).toBe(true);
    expect(match.state.memory!.b1?.last.c1?.whole).toBe(true);

    // Destroy b1 -> b1's memory is removed from state.memory
    match.advance();
    match.choose({ intent: 'destroySelf' });
    match.advance();
    expect(match.state.memory!.b1).toBeUndefined();
    expect(fold(match.log)).toEqual(match.state);
  });

  it('uses state.checkpoints as memory clock when the ruleset declares checkpoints', () => {
    const registry = compile({ base: baseRuleset({
      flow: [
        {
          while: 'true',
          do: [
            {
              each: 'u',
              in: 'all.unit',
              do: [
                {
                  prompt: {
                    agent: 'u',
                    with: { actor: 'u' },
                    offer: ['wait', 'hide'],
                  },
                },
              ],
            },
            { checkpoint: 'round' },
          ],
        },
      ],
    }) });
    const scenario = loadScenario(registry, baseScenario());
    const match = new Match(registry, scenario, 'seed-cp');

    // Before first checkpoint: clock is 0
    match.advance();
    match.choose({ intent: 'wait' });
    expect(match.state.memory!.b1?.actions[0]?.at).toBe(0);

    match.advance();
    match.choose({ intent: 'hide' });
    // Now checkpoint 'round' runs: state.checkpoints becomes 1, then settlePerception runs at clock 1
    match.advance();
    expect(match.state.checkpoints).toBe(1);
    expect(match.state.memory!.a1?.last.b1?.at).toBe(1);
  });

  it('caps perceived actions at MAX_MEMORY_LENGTH (256), dropping oldest on overflow', () => {
    let state = emptyState();
    for (let i = 1; i <= MAX_MEMORY_LENGTH + 5; i++) {
      state = apply(state, {
        t: 'perceive',
        kind: 'action',
        by: ['a1'],
        actor: 'b1',
        archetype: 'rogue',
        intent: `move_${i}`,
        at: i,
      });
    }
    expect(state.memory!.a1.actions.length).toBe(MAX_MEMORY_LENGTH);
    expect(state.memory!.a1.actions[0].intent).toBe('move_6');
    expect(state.memory!.a1.actions[MAX_MEMORY_LENGTH - 1].intent).toBe(`move_${MAX_MEMORY_LENGTH + 5}`);
  });

  it('supports Snapshot / Match.restore, fork, replay, stripPerception, and replay with ignorePerception', () => {
    const registry = compile({ base: baseRuleset() });
    const scenario = loadScenario(registry, baseScenario());
    const match = new Match(registry, scenario, 'seed-replay');

    match.advance();
    match.choose({ intent: 'wait' });
    match.advance();
    const snap = match.snapshot();
    match.choose({ intent: 'hideSecret' });
    match.advance();
    match.choose({ intent: 'wait' });
    match.advance();
    match.choose({ intent: 'destroySelf' });
    match.advance();

    // Full replay reproduces exact log and memory
    const replayed = replay(registry, scenario, match.log);
    expect(replayed.log).toEqual(match.log);
    expect(replayed.state.memory).toEqual(match.state.memory);

    // Replay from snapshot reproduces exact log and memory
    const fromSnap = replay(registry, scenario, match.log, { from: snap });
    expect(fromSnap.log).toEqual(match.log);
    expect(fromSnap.state.memory).toEqual(match.state.memory);

    // Fork at second intent
    const secondIntentSeq = match.log.findIndex((e, i) => i > 0 && e.t === 'intent' && e.agent === 'b1');
    const forked = fork(registry, scenario, match.log, secondIntentSeq);
    expect(forked.state.memory).toEqual(fold(match.log.slice(0, secondIntentSeq)).memory);

    // stripPerception removes all perceive entries
    const stripped = stripPerception(match.log);
    expect(stripped.length).toBeLessThan(match.log.length);
    expect(stripped.some((e) => e.t === 'perceive')).toBe(false);

    // replay(..., { ignorePerception: true }) succeeds on stripped log
    const replayedStripped = replay(registry, scenario, stripped, { ignorePerception: true });
    expect(stripPerception(replayedStripped.log)).toEqual(stripped);
  });

  it('exposes memory.actions and typed memory.last.<kind> with has() to behaviors only', () => {
    const registry = compile({ base: baseRuleset() });
    const behaviors = compileBehaviors(registry, {
      format: 3,
      behaviorSet: { id: 'mem-beh' },
      ruleset: { id: 'mem-test', version: '1.0.0' },
      behaviors: {
        smart: {
          scores: {
            wait: 'size(memory.actions) * 10 + (memory.last.unit.exists(r, has(r.fields.secret)) ? memory.last.unit[0].fields.secret : 0)',
          },
          goals: [
            {
              name: 'recentAction',
              when: 'size(memory.actions) > 0 && memory.actions[0].age <= 2',
              scale: { wait: 2 },
            },
          ],
        },
      },
    });
    const scenario = loadScenario(registry, baseScenario());
    const match = new Match(registry, scenario, 'seed-beh');

    match.advance();
    match.choose({ intent: 'wait' });
    match.advance();
    match.choose({ intent: 'hideSecret' });
    const dec = match.advance()!;
    expect(dec.agent).toBe('a1');

    const waitIdx = dec.options.findIndex((o) => o.intent === 'wait');
    const scores = match.scores(behaviors.byName.get('smart')!, dec.seat, dec.options, dec.agent);
    // a1 perceived 1 action (b1's hideSecret at clock 2, age 0 <= 2 -> goal x2), and has b1.secret = 42 in memory.last.unit
    // base score = 1 * 10 + 42 = 52; with goal x2 = 104
    expect(scores[waitIdx]).toBe(104);
  });

  it('rejects memory references in rules, gates, domains, derived values, and end conditions with CompileError', () => {
    // Gate
    expect(() => compile({ base: baseRuleset({
      intents: {
        wait: { params: { actor: { type: 'unit' } }, gate: ['size(memory.actions) == 0'], effects: [] },
      },
      flow: [{ prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['wait'] } }],
    }) })).toThrow(CompileError);

    // Derived value
    expect(() => compile({ base: baseRuleset({
      kinds: {
        unit: {
          agent: { seat: 'side' },
          fields: { side: { type: 'seat' } },
          derived: { bad: { type: 'int', value: 'size(memory.actions)' } },
        },
      },
      intents: { wait: { params: { actor: { type: 'unit' } }, effects: [] } },
      flow: [{ prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['wait'] } }],
    }) })).toThrow(CompileError);

    // Rule effect
    expect(() => compile({ base: baseRuleset({
      intents: {
        wait: { params: { actor: { type: 'unit' } }, effects: [{ set: { 'actor.hp': 'size(memory.actions)' } }] },
      },
      flow: [{ prompt: { agent: 'all.unit[0]', with: { actor: 'all.unit[0]' }, offer: ['wait'] } }],
    }) })).toThrow(CompileError);

    // End condition
    const registry = compile({ base: baseRuleset() });
    expect(() => loadScenario(registry, baseScenario({
      end: [{ when: 'size(memory.actions) > 0', outcome: { done: true } }],
    }))).toThrow(CompileError);
  });
});
