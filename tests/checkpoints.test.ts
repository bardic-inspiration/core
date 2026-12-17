import { describe, expect, it } from 'vitest';
import {
  compile,
  CompileError,
  fold,
  fork,
  FORMAT_VERSION,
  loadScenario,
  Match,
  replay,
  RuleError,
} from '../src/index.ts';

function baseRuleset(extra: Record<string, unknown> = {}) {
  return {
    format: FORMAT_VERSION,
    ruleset: { id: 'cp-test', version: '1.0.0' },
    seats: ['a'],
    globals: {
      step: { type: 'int', default: 0 },
      score: { type: 'int', default: 0 },
    },
    kinds: {
      actor: {
        agent: { seat: 'seat' },
        fields: {
          seat: 'seat',
          hp: { type: 'int', default: 10 },
        },
        checks: [
          { that: 'self.hp >= 0', message: 'hp must be non-negative' },
        ],
      },
    },
    intents: {
      act: {
        params: { actor: 'actor' },
        effects: [
          { set: { 'game.step': 'game.step + 1' } },
          { checkpoint: 'turn' },
        ],
      },
    },
    flow: [
      {
        while: 'true',
        do: [
          { prompt: { agent: 'all.actor.first()', with: { actor: 'all.actor.first()' }, offer: ['act'] } },
        ],
      },
    ],
    ...extra,
  };
}

function baseScenario(extra: Record<string, unknown> = {}) {
  return {
    format: FORMAT_VERSION,
    scenario: { id: 'cp-scenario' },
    ruleset: { id: 'cp-test', version: '1.0.0' },
    seats: { a: {} },
    entities: [{ id: 'p1', kind: 'actor', fields: { seat: 'a', hp: 10 } }],
    ...extra,
  };
}

describe('checkpoints, end conditions, kind checks, and maxCheckpoints', () => {
  describe('schema and compile-time validation', () => {
    it('accepts string label and true (normalized to "default")', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { checkpoint: 'round' },
          { checkpoint: true },
        ],
      }) });
      expect(reg.checkpoints.has('turn')).toBe(true);
      expect(reg.checkpoints.has('round')).toBe(true);
      expect(reg.checkpoints.has('default')).toBe(true);
    });

    it('refuses invalid checkpoint values at schema validation', () => {
      for (const bad of ['', false, 0, 123, {}]) {
        expect(() => compile({ base: baseRuleset({ flow: [{ checkpoint: bad }] }) })).toThrow(CompileError);
      }
    });

    it('refuses scenario end[].at naming an undeclared checkpoint label', () => {
      const reg = compile({ base: baseRuleset() });
      let err: unknown;
      try {
        loadScenario(reg, baseScenario({
          end: [{ at: 'nonexistent', when: 'game.step > 0', outcome: { result: "'win'" } }],
        }));
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(CompileError);
      const ce = err as CompileError;
      expect(ce.issues.some((i) => i.code === 'unknown' && i.path === 'scenario.end.0.at')).toBe(true);
    });

    it('refuses scenario limits.maxCheckpoints map key naming an undeclared checkpoint label', () => {
      const reg = compile({ base: baseRuleset() });
      let err: unknown;
      try {
        loadScenario(reg, baseScenario({
          limits: { maxCheckpoints: { nonexistent: 5 } },
        }));
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(CompileError);
      const ce = err as CompileError;
      expect(ce.issues.some((i) => i.code === 'unknown' && i.path === 'scenario.limits.maxCheckpoints.nonexistent')).toBe(true);
    });
  });

  describe('checkpoint execution order and state tracking', () => {
    it('logs checkpoint entries and updates state.checkpoints and state.checkpointsByLabel', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { checkpoint: 'phase' },
          { checkpoint: true },
          { checkpoint: 'phase' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario());
      const match = new Match(reg, scenario, 'seed-1');
      match.advance();

      const cpEvents = match.log.filter((e) => e.t === 'checkpoint');
      expect(cpEvents.map((e) => ({ label: e.label, count: e.count }))).toEqual([
        { label: 'phase', count: 1 },
        { label: 'default', count: 2 },
        { label: 'phase', count: 3 },
      ]);
      expect(match.state.checkpoints).toBe(3);
      expect(match.state.checkpointsByLabel).toEqual({ phase: 2, default: 1 });
    });

    it('runs kind checks at checkpoints and throws RuleError(invalid-value) with entity id and message', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { let: { a: 'all.actor.first()' } },
          { set: { 'a.hp': '-5' } },
          { checkpoint: 'turn' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario());
      const match = new Match(reg, scenario, 'seed-check');

      let err: unknown;
      try {
        match.advance();
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(RuleError);
      const re = err as RuleError;
      expect(re.code).toBe('invalid-value');
      expect(re.message).toContain('p1');
      expect(re.message).toContain('hp must be non-negative');
    });

    it('allows temporary kind check violation between writes if restored before checkpoint', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { let: { a: 'all.actor.first()' } },
          { set: { 'a.hp': '-5' } },
          { set: { 'a.hp': '1' } },
          { checkpoint: 'turn' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario());
      const match = new Match(reg, scenario, 'seed-ok');
      match.advance();
      expect(match.state.checkpoints).toBe(1);
      expect(match.state.entities.p1.fields.hp).toBe(1);
    });
  });

  describe('end conditions with checkpoints', () => {
    it('defers non-immediate end conditions until checkpoint when ruleset declares checkpoints', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { set: { 'game.score': '10' } },
          { set: { 'game.score': '0' } },
          { checkpoint: 'turn' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario({
        end: [
          { when: 'game.score >= 10', outcome: { result: "'win'" } },
        ],
      }));
      const match = new Match(reg, scenario, 'seed-defer');
      match.advance();
      // Score was transiently 10, then reset to 0 before checkpoint; match ended because flow finished, not from end condition.
      expect(match.state.ended).toEqual({ result: 'complete' });
    });

    it('runs immediate: true end conditions after every write even when ruleset declares checkpoints', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { set: { 'game.score': '10' } },
          { set: { 'game.score': '0' } },
          { checkpoint: 'turn' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario({
        end: [
          { immediate: true, when: 'game.score >= 10', outcome: { result: "'instant'" } },
        ],
      }));
      const match = new Match(reg, scenario, 'seed-imm');
      match.advance();
      expect(match.state.ended).toEqual({ result: 'instant' });
      expect(match.state.checkpoints).toBe(0);
    });

    it('evaluates end[].at only at matching checkpoint labels, in declaration order', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { set: { 'game.score': '10' } },
          { checkpoint: 'turn' },
          { checkpoint: 'hand' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario({
        end: [
          { at: 'hand', when: 'game.score >= 10', outcome: { result: "'hand-win'" } },
        ],
      }));
      const match = new Match(reg, scenario, 'seed-at');
      match.advance();
      expect(match.state.ended).toEqual({ result: 'hand-win' });
      // Both 'turn' and 'hand' checkpoints ran before 'hand' ended the match
      expect(match.state.checkpoints).toBe(2);
      expect(match.state.checkpointsByLabel).toEqual({ turn: 1, hand: 1 });
    });

    it('keeps running end conditions after every write when ruleset has no checkpoints', () => {
      const reg = compile({ base: baseRuleset({
        intents: {},
        flow: [
          { set: { 'game.score': '10' } },
          { set: { 'game.score': '0' } },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario({
        end: [
          { when: 'game.score >= 10', outcome: { result: "'win'" } },
        ],
      }));
      const match = new Match(reg, scenario, 'seed-no-cp');
      match.advance();
      expect(match.state.ended).toEqual({ result: 'win' });
    });
  });

  describe('limits.maxCheckpoints', () => {
    it('ends the match when total checkpoints reach integer maxCheckpoints', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { checkpoint: 'a' },
          { checkpoint: 'b' },
          { checkpoint: 'a' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario({
        limits: { maxCheckpoints: 2 },
      }));
      const match = new Match(reg, scenario, 'seed-limit-int');
      match.advance();
      expect(match.state.ended).toEqual({ result: 'limit', limit: 'checkpoints', label: 'b' });
      expect(match.state.checkpoints).toBe(2);
    });

    it('ends the match when a label reaches its limit in map maxCheckpoints', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { checkpoint: 'turn' },
          { checkpoint: 'turn' },
          { checkpoint: 'hand' },
          { checkpoint: 'turn' },
          { checkpoint: 'hand' },
          { checkpoint: 'hand' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario({
        limits: { maxCheckpoints: { hand: 2 } },
      }));
      const match = new Match(reg, scenario, 'seed-limit-map');
      match.advance();
      expect(match.state.ended).toEqual({ result: 'limit', limit: 'checkpoints', label: 'hand' });
      expect(match.state.checkpoints).toBe(5);
      expect(match.state.checkpointsByLabel).toEqual({ turn: 3, hand: 2 });
    });

    it('evaluates end conditions before maxCheckpoints at the same checkpoint', () => {
      const reg = compile({ base: baseRuleset({
        flow: [
          { set: { 'game.score': '10' } },
          { checkpoint: 'turn' },
        ],
      }) });
      const scenario = loadScenario(reg, baseScenario({
        end: [{ at: 'turn', when: 'game.score >= 10', outcome: { result: "'win'" } }],
        limits: { maxCheckpoints: { turn: 1 } },
      }));
      const match = new Match(reg, scenario, 'seed-order');
      match.advance();
      expect(match.state.ended).toEqual({ result: 'win' });
    });
  });

  describe('fold, replay, fork, and Snapshot', () => {
    it('preserves state.checkpoints and state.checkpointsByLabel across fold, replay, fork, and snapshot', () => {
      const reg = compile({ base: baseRuleset() });
      const scenario = loadScenario(reg, baseScenario({
        limits: { maxCheckpoints: { turn: 3 } },
      }));
      const match = new Match(reg, scenario, 'seed-persist');

      // Step 1
      let decision = match.advance();
      expect(decision).not.toBeNull();
      match.choose(decision!.options[0]);
      decision = match.advance();
      expect(match.state.checkpoints).toBe(1);
      expect(match.state.checkpointsByLabel).toEqual({ turn: 1 });

      // Snapshot & restore mid-match
      const snap = match.snapshot();
      expect(snap.state.checkpoints).toBe(1);
      expect(snap.state.checkpointsByLabel).toEqual({ turn: 1 });
      const restored = Match.restore(reg, scenario, snap);
      expect(restored.state.checkpoints).toBe(1);
      expect(restored.state.checkpointsByLabel).toEqual({ turn: 1 });

      // Finish match
      while (decision) {
        match.choose(decision.options[0]);
        decision = match.advance();
      }
      expect(match.state.ended).toEqual({ result: 'limit', limit: 'checkpoints', label: 'turn' });
      expect(match.state.checkpoints).toBe(3);
      expect(match.state.checkpointsByLabel).toEqual({ turn: 3 });

      // fold
      const folded = fold(match.log);
      expect(folded.checkpoints).toBe(3);
      expect(folded.checkpointsByLabel).toEqual({ turn: 3 });

      // replay
      const replayed = replay(reg, scenario, match.log);
      expect(replayed.state.checkpoints).toBe(3);
      expect(replayed.state.checkpointsByLabel).toEqual({ turn: 3 });

      // fork at second intent
      const intents = match.log.filter((e) => e.t === 'intent');
      const forked = fork(reg, scenario, match.log, intents[1].seq);
      expect(forked.state.checkpoints).toBe(1);
      expect(forked.state.checkpointsByLabel).toEqual({ turn: 1 });
    });

    it('defers non-immediate end conditions after Match.author when checkpoints are declared', () => {
      const reg = compile({ base: baseRuleset({ seats: ['a', 'ref'] }) });
      const scenario = loadScenario(reg, baseScenario({
        seats: { a: {}, ref: { referee: true } },
        end: [{ when: 'all.actor.exists(x, x.hp <= 1)', outcome: { result: "'ko'" } }],
      }));
      const match = new Match(reg, scenario, 'seed-author');
      match.advance();
      match.author('ref', [{ set: { id: 'p1', field: 'hp', value: 1 } }]);
      // Non-immediate end condition waits for the checkpoint instead of ending mid-turn.
      expect(match.outcome).toBeNull();

      match.advance();
      match.choose({ intent: 'act' });
      match.advance();
      expect(match.outcome).toEqual({ result: 'ko' });
    });
  });
});
