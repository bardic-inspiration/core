// Suspension and limits: a nested prompt holds the whole outer action, which
// then finishes once; play that never reaches an end stops at a fixed point.

import { describe, expect, it } from 'vitest';
import { loadScenario as loadScenarioWith, Match, RuleError, type Registry } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { choose } from './helpers.ts';

const kit4 = { ...structuredClone(standardKit), format: 4 };

const healer = "all.unit.filter(u, u.id == 'healer')[0]";
const party = "all.unit.filter(u, u.id == 'ally')[0]";
const report = (to: string, name: string) => ({ observe: { to, report: name, key: "'hp'", with: { hp: 'game.hp' } } });

/** A strike hurts a unit; the healer may rescue before the strike's own defeat check. */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'rescue', version: '1.0.0' },
    globals: { hp: { type: 'int', default: 3 }, rescued: { type: 'bool', default: false }, defeats: { type: 'int', default: 0 }, fallback: { type: 'int', default: 0 } },
    kinds: { unit: { agent: { seat: 'owner' }, fields: { owner: 'seat' } } },
    reports: { injury: { fields: { hp: 'int' } }, result: { fields: { hp: 'int' } } },
    signals: { damaged: { params: { unit: 'unit' } } },
    reactions: [{
      on: 'damaged',
      do: [report(healer, 'injury'), { prompt: { agent: healer, offer: ['rescue', 'decline'] } }, report(party, 'result')],
    }],
    intents: {
      strike: {
        actor: 'unit',
        effects: [
          { set: { 'game.hp': 0 } },
          { emit: 'damaged', with: { unit: 'actor' } },
          { if: 'game.hp <= 0 && !game.rescued', then: [{ set: { 'game.defeats': 'game.defeats + 1' } }] },
        ],
      },
      rescue: { actor: 'unit', effects: [{ set: { 'game.hp': 1, 'game.rescued': true } }] },
      decline: { actor: 'unit', effects: [] },
    },
    flow: [{ prompt: { agent: "all.unit.filter(u, u.id == 'foe')[0]", offer: ['strike'] } }],
  };
  change(doc);
  return doc;
};
const scenarioDoc = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4, scenario: { id: 'one' }, ruleset: { id: 'rescue', version: '1.0.0' }, seats: { a: {}, b: {}, ref: { referee: true } },
    entities: [
      { id: 'foe', kind: 'unit', fields: { owner: 'b' } },
      { id: 'healer', kind: 'unit', fields: { owner: 'a' } },
      { id: 'ally', kind: 'unit', fields: { owner: 'a' } },
    ],
  };
  change(doc);
  return doc;
};
const play = (rules?: (doc: any) => void, scenario?: (doc: any) => void): Match => {
  const registry: Registry = compileFormat4({ kit: kit4, base: ruleset(rules), extensions: [] });
  return new Match(registry, loadScenarioWith(registry, scenarioDoc(scenario)), 'seed');
};
const tags = (match: Match, ...of: string[]) => match.log.filter((entry) => of.includes(entry.t));
const sequence = (match: Match) => match.log.map((entry) => (entry.t === 'observe' ? `observe:${(entry as any).report}` : entry.t === 'global' ? `set:${(entry as any).field}` : entry.t));

describe('a nested prompt', () => {
  it('delivers only what already ran before asking, and defeat comes after the second report', () => {
    const match = play();
    choose(match, 'b', 'strike');
    const nested = match.advance()!;
    expect(nested.seat).toBe('a');
    expect(nested.agent).toBe('healer');
    // The injury is reported; the result and the defeat check wait.
    expect(tags(match, 'observe')).toMatchObject([{ agent: 'healer', report: 'injury', fields: { hp: 0 } }]);
    expect(match.state.game.defeats).toBe(0);
    choose(match, 'a', 'decline');
    expect(match.advance()).toBeNull();
    expect(tags(match, 'observe')).toMatchObject([{ agent: 'healer', report: 'injury' }, { agent: 'ally', report: 'result', fields: { hp: 0 } }]);
    expect(match.state.game.defeats).toBe(1);
    const order = sequence(match);
    expect(order.indexOf('observe:result')).toBeLessThan(order.lastIndexOf('set:defeats'));
  });

  it('suspends performing no check and no disclosure of its own', () => {
    const match = play();
    choose(match, 'b', 'strike');
    match.advance();
    const before = match.log.length;
    match.advance();
    match.advance();
    expect(match.log).toHaveLength(before);
    expect(match.log.slice(before).filter((entry) => ['perceive', 'checkpoint', 'observe'].includes(entry.t))).toEqual([]);
  });

  it('lets a rescue prevent ordinary defeat, with the party seeing the rescued health', () => {
    const match = play();
    choose(match, 'b', 'strike');
    choose(match, 'a', 'rescue');
    expect(match.advance()).toBeNull();
    expect(match.state.game.defeats).toBe(0);
    expect(tags(match, 'observe').map((entry: any) => [entry.agent, entry.report, entry.fields.hp])).toEqual([['healer', 'injury', 0], ['ally', 'result', 1]]);
  });

  it('keeps the cause: the chosen response and the outer strike are one chain', () => {
    const match = play();
    choose(match, 'b', 'strike');
    choose(match, 'a', 'rescue');
    match.advance();
    const strike = match.log.find((entry) => entry.t === 'intent' && (entry as any).intent === 'strike')!;
    const signal = match.log.find((entry) => entry.t === 'signal')!;
    expect((signal as any).cause).toBe((strike as any).seq);
    const result = tags(match, 'observe')[1] as any;
    expect(result.cause).toBe((signal as any).seq);
  });

  it('continues the same way from a restore at that prompt, once', () => {
    const direct = play();
    choose(direct, 'b', 'strike');
    direct.advance();
    const restored = Match.restore(direct.registry, direct.scenario, direct.snapshot());
    for (const match of [direct, restored]) {
      choose(match, 'a', 'decline');
      expect(match.advance()).toBeNull();
    }
    expect(restored.log).toEqual(direct.log);
    expect(restored.state.game.defeats).toBe(1);
    expect(tags(restored, 'observe')).toHaveLength(2);
  });
});

describe('a prompt with no legal option', () => {
  it('runs its fallback and invents no choice, then finishes the action once', () => {
    const match = play((doc) => {
      doc.intents.rescue.gate = 'false';
      doc.intents.decline.gate = 'false';
      doc.reactions[0].do[1].prompt.ifNone = [{ set: { 'game.fallback': 'game.fallback + 1' } }];
    });
    choose(match, 'b', 'strike');
    expect(match.advance()).toBeNull();
    expect(match.state.game.fallback).toBe(1);
    expect(match.state.game.defeats).toBe(1);
    expect(tags(match, 'intent').map((entry: any) => entry.intent)).toEqual(['strike']);
    expect(tags(match, 'observe').map((entry: any) => entry.report)).toEqual(['injury', 'result']);
  });
});

describe('an explicit earlier exit', () => {
  it('ends the match at its label and stops the pending report and defeat', () => {
    const match = play(
      (doc) => {
        doc.reactions[0].do.splice(2, 0, { evaluateEnd: 'early' });
      },
      (doc) => { doc.end = [{ at: 'early', when: 'game.hp <= 0', outcome: { result: "'down'" } }]; },
    );
    choose(match, 'b', 'strike');
    choose(match, 'a', 'decline');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'down' });
    expect(tags(match, 'observe').map((entry: any) => entry.report)).toEqual(['injury']);
    expect(match.state.game.defeats).toBe(0);
  });
});

describe('bounded execution', () => {
  const runaway = (change: (doc: any) => void = () => {}) =>
    play((doc) => {
      doc.signals.loop = { params: {} };
      doc.reactions.push({ on: 'loop', when: 'game.fallback >= 0', do: [{ set: { 'game.fallback': 'game.fallback + 1' } }, { emit: 'loop' }] });
      doc.intents.strike.effects = [{ emit: 'loop' }];
      change(doc);
    });

  it('raises RuleError(limit) for a reaction that triggers itself, at the same point every run', () => {
    const counts = [0, 1].map(() => {
      const match = runaway();
      choose(match, 'b', 'strike');
      let error: unknown;
      try {
        match.advance();
      } catch (caught) {
        error = caught;
      }
      expect(error).toBeInstanceOf(RuleError);
      expect((error as RuleError).code).toBe('limit');
      return [match.state.game.fallback, match.log.length];
    });
    expect(counts[0]).toEqual(counts[1]);
    expect(counts[0][0]).toBeGreaterThan(1000);
  });

  it('is not reset by a report, a clock change, a signal or a procedure return', () => {
    const match = runaway((doc) => {
      doc.procedures = { tick: { params: {}, do: [{ set: { 'game.hp': 'game.hp + 1' } }] } };
      doc.reactions[1].do = [
        report(healer, 'injury'),
        { call: 'tick' },
        { set: { 'game.fallback': 'game.fallback + 1' } },
        { emit: 'loop' },
      ];
    });
    choose(match, 'b', 'strike');
    expect(() => match.advance()).toThrow(expect.objectContaining({ code: 'limit' }));
  });

  it('is not reset by a prompt with no legal option', () => {
    const match = runaway((doc) => {
      doc.reactions[1].do = [
        { prompt: { agent: healer, offer: ['rescue'], ifNone: [{ set: { 'game.fallback': 'game.fallback + 1' } }] } },
        { emit: 'loop' },
      ];
      doc.intents.rescue.gate = 'false';
    });
    choose(match, 'b', 'strike');
    expect(() => match.advance()).toThrow(expect.objectContaining({ code: 'limit' }));
  });

  it('logs a terminal limit at the decision cap before any driver is asked', () => {
    const match = play(
      (doc) => {
        doc.flow = [{ while: 'true', do: [{ prompt: { agent: "all.unit.filter(u, u.id == 'foe')[0]", offer: ['pass'] } }] }];
        doc.intents.pass = { actor: 'unit', effects: [] };
      },
      (doc) => { doc.limits = { maxDecisions: 3 }; },
    );
    for (let i = 0; i < 3; i++) choose(match, 'b', 'pass');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'limit' });
    expect(match.log.at(-1)).toMatchObject({ t: 'end', outcome: { result: 'limit' } });
  });
});
