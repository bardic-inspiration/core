// Settlement: a whole outer action settles once. State is checked and victory
// evaluated then, or where the rules say so with `validate` and `evaluateEnd`.

import { describe, expect, it } from 'vitest';
import { loadScenario as loadScenarioWith, Match, RuleError, type Registry } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { choose, refusal } from './helpers.ts';

const kit4 = { ...structuredClone(standardKit), format: 4 };

const debit = { set: { 'actor.stack': 'actor.stack - 5' } };
const credit = { set: { 'actor.pot': 'actor.pot + 5' } };

/** A till holds a stack and a pot that always add up to its total. */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'till', version: '1.0.0' },
    globals: { after: { type: 'int', default: 0 } },
    kinds: {
      till: {
        agent: { seat: 'owner' },
        fields: { owner: 'seat', stack: { type: 'int', default: 10 }, pot: { type: 'int', default: 0 }, total: { type: 'int', default: 10 } },
        checks: [{ that: 'self.stack + self.pot == self.total', message: 'the till must balance' }],
      },
    },
    signals: { paid: { params: { till: 'till' } } },
    reactions: [{ on: 'paid', do: [{ prompt: { agent: 'till', offer: ['shrug'] } }] }],
    intents: {
      pay: { actor: 'till', effects: [debit, credit] },
      short: { actor: 'till', effects: [debit] },
      check: { actor: 'till', effects: [debit, { validate: true }, credit] },
      checkLate: { actor: 'till', effects: [debit, credit, { validate: true }, { set: { 'game.after': 'game.after + 1' } }] },
      peek: { actor: 'till', effects: [debit, credit, { evaluateEnd: 'mid' }, { set: { 'game.after': 'game.after + 1' } }] },
      slow: { actor: 'till', effects: [debit, credit, { emit: 'paid', with: { till: 'actor' } }, { set: { 'game.after': 'game.after + 1' } }] },
      skim: { actor: 'till', effects: [{ each: 't', in: 'all.till', do: [{ set: { 't.stack': 't.stack - 1' } }] }] },
      shrug: { actor: 'till', effects: [] },
    },
    flow: [{ each: 't', in: 'all.till', do: [{ prompt: { agent: 't', offer: ['pay', 'short', 'check', 'checkLate', 'peek', 'slow', 'skim'] } }] }],
  };
  change(doc);
  return doc;
};
const scenarioDoc = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4, scenario: { id: 'one' }, ruleset: { id: 'till', version: '1.0.0' }, seats: { a: {}, ref: { referee: true } },
    entities: [{ id: 'till1', kind: 'till', fields: { owner: 'a' } }],
    end: [{ when: 'all.till.exists(t, t.pot == 5)', outcome: { result: "'paid'" } }],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileFormat4({ kit: kit4, base: ruleset(change), extensions: [] });
const play = (rules?: (doc: any) => void, scenario?: (doc: any) => void): Match => {
  const registry = compile(rules);
  return new Match(registry, loadScenarioWith(registry, scenarioDoc(scenario)), 'seed');
};
const ends = (match: Match) => match.log.filter((entry) => entry.t === 'end');

describe('settling an outer action', () => {
  it('checks a two-write transfer once, after both writes, and wins only after the payout', () => {
    // After the debit alone the till does not balance and `pot == 0` would be a victory.
    const match = play(undefined, (doc) => { doc.end.unshift({ when: 'all.till.exists(t, t.pot == 0 && t.stack < 10)', outcome: { result: "'intermediate'" } }); });
    choose(match, 'a', 'pay');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'paid' });
    const sets = match.log.filter((entry) => entry.t === 'set');
    expect(sets).toHaveLength(2);
    expect(match.log.at(-1)).toMatchObject({ t: 'end' });
    expect(ends(match)).toHaveLength(1);
  });

  it('fails a transfer with no credit, names the entity and the check, and keeps the earlier write', () => {
    const match = play();
    choose(match, 'a', 'short');
    let error: unknown;
    try {
      match.advance();
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(RuleError);
    expect((error as RuleError).code).toBe('invalid-value');
    expect((error as RuleError).message).toMatch(/till1: the till must balance/);
    expect(match.log.filter((entry) => entry.t === 'set')).toHaveLength(1);
    expect(ends(match)).toHaveLength(0);
  });

  it('never checks victory after a failed check at the same settlement', () => {
    const match = play(undefined, (doc) => { doc.end = [{ when: 'all.till.exists(t, t.stack == 5)', outcome: { result: "'early'" } }]; });
    choose(match, 'a', 'short');
    expect(() => match.advance()).toThrow(/till must balance/);
    expect(match.outcome).toBeNull();
  });

  it('stops play at a failed check: a further advance raises it again and runs nothing more', () => {
    const match = play((doc) => { doc.flow.push({ set: { 'game.after': '1' } }, { prompt: { agent: 'all.till[0]', offer: ['shrug'] } }); });
    choose(match, 'a', 'short');
    let first: unknown;
    try {
      match.advance();
    } catch (caught) {
      first = caught;
    }
    expect(first).toBeInstanceOf(RuleError);
    const log = match.log.length;
    for (const step of [() => match.advance(), () => match.author('ref', [{ set: { id: 'till1', field: 'pot', value: 5 } }]), () => match.adjudicate('ref', 'till1', 'shrug', {})]) {
      expect(step).toThrow(first as Error);
    }
    expect(match.log).toHaveLength(log);
    expect(match.state.game.after).toBe(0);
    expect(match.outcome).toBeNull();
  });

  it('checks the affected entities by entity id', () => {
    const match = play(undefined, (doc) => {
      doc.entities.unshift({ id: 'till2', kind: 'till', fields: { owner: 'a' } });
      doc.entities.push({ id: 'till3', kind: 'till', fields: { owner: 'a' } });
    });
    choose(match, 'a', 'skim');
    expect(() => match.advance()).toThrow(/till1: .*; till2: .*; till3: /);
  });

  it('settles when the flow is exhausted, and records completion only if no end matched', () => {
    const none = play(undefined, (doc) => { doc.end = [{ when: 'false', outcome: { result: "'never'" } }]; });
    choose(none, 'a', 'pay');
    expect(none.advance()).toBeNull();
    expect(none.outcome).toEqual({ result: 'complete' });
    const won = play(undefined, (doc) => { doc.end = [{ when: 'game.after == 0', outcome: { result: "'flow'" } }]; });
    expect(won.outcome).toEqual({ result: 'flow' });
  });

  it('settles after every iteration of a repeating top-level prompt', () => {
    const match = play((doc) => {
      doc.flow = [{ prompt: { agent: 'all.till[0]', offer: ['pay'], repeat: true } }];
    });
    choose(match, 'a', 'pay');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ result: 'paid' });
  });

  it('evaluates the ends in declaration order and stops at the first match', () => {
    const match = play(undefined, (doc) => {
      doc.end = [
        { when: 'false', outcome: { result: "'no'" } },
        { when: 'all.till.exists(t, t.pot == 5)', outcome: { result: "'first'" } },
        { when: 'all.till.exists(t, t.pot >= 5)', outcome: { result: "'second'" } },
      ];
    });
    choose(match, 'a', 'pay');
    match.advance();
    expect(match.outcome).toEqual({ result: 'first' });
  });
});

describe('validate and evaluateEnd', () => {
  it('validate checks alone: it fails an unbalanced till, and ends nothing', () => {
    const failing = play();
    choose(failing, 'a', 'check');
    expect(() => failing.advance()).toThrow(/till1: the till must balance/);
    expect(ends(failing)).toHaveLength(0);

    const passing = play();
    choose(passing, 'a', 'checkLate');
    passing.advance();
    const log = passing.log;
    const endAt = log.findIndex((entry) => entry.t === 'end');
    const afterAt = log.findIndex((entry) => entry.t === 'global');
    expect(afterAt).toBeGreaterThan(-1);
    expect(afterAt).toBeLessThan(endAt);
  });

  it('evaluateEnd evaluates only the ends with its label, and labelled ends wait for it', () => {
    const scenario = (doc: any) => {
      doc.end = [
        { when: 'all.till.exists(t, t.pot == 5)', outcome: { result: "'unlabelled'" } },
        { at: 'mid', when: 'all.till.exists(t, t.pot == 5)', outcome: { result: "'mid'" } },
      ];
    };
    const stopped = play(undefined, (doc) => {
      scenario(doc);
      doc.end[0].when = 'false';
    });
    choose(stopped, 'a', 'peek');
    stopped.advance();
    expect(stopped.outcome).toEqual({ result: 'mid' });
    expect(stopped.state.game.after).toBe(0); // The effect after the stop did not run.

    // Without the effect, the labelled end never runs, and the unlabelled one waits for settlement.
    const settled = play(undefined, scenario);
    choose(settled, 'a', 'pay');
    settled.advance();
    expect(settled.outcome).toEqual({ result: 'unlabelled' });
  });

  it('refuses an end at a label no evaluateEnd names, at its path', () => {
    expect(refusal(() => play(undefined, (doc) => { doc.end[0].at = 'nowhere'; }))).toMatch(/end\.0\.at.*schedule label "nowhere"/);
  });

  it('refuses a retired checkpoint effect and an evaluateEnd that is not a label', () => {
    expect(refusal(() => compile((doc) => { doc.intents.pay.effects.push({ checkpoint: true }); }))).toMatch(/checkpoint/);
    expect(refusal(() => compile((doc) => { doc.intents.pay.effects.push({ evaluateEnd: '' }); }))).toMatch(/evaluateEnd/);
    expect(refusal(() => compile((doc) => { doc.intents.pay.effects.push({ validate: false }); }))).toMatch(/validate/);
  });

  it('does not advance time, change the log, or record anything of its own', () => {
    const plain = play();
    choose(plain, 'a', 'pay');
    plain.advance();
    const checked = play((doc) => { doc.intents.pay.effects.push({ validate: true }, { evaluateEnd: 'never' }); });
    choose(checked, 'a', 'pay');
    checked.advance();
    expect(checked.log).toEqual(plain.log);
  });
});

describe('an unused declaration', () => {
  it('changes nothing: both runs win at settlement with the same log', () => {
    const run = (rules?: (doc: any) => void) => {
      const match = play(rules);
      choose(match, 'a', 'pay');
      match.advance();
      return match;
    };
    const plain = run();
    const withProcedure = run((doc) => {
      doc.procedures = { audit: { do: [{ validate: true }, { evaluateEnd: 'audited' }] } };
    });
    expect(withProcedure.outcome).toEqual({ result: 'paid' });
    expect(plain.outcome).toEqual({ result: 'paid' });
    expect(withProcedure.log).toEqual(plain.log);
    expect(withProcedure.state).toEqual(plain.state);
  });
});

describe('independent clocks', () => {
  it('neither observing nor writing a clock implicitly advances the other', () => {
    const rules = (doc: any) => {
      doc.globals.clock = { type: 'int', default: 0 };
      doc.reports = { seen: { fields: { n: 'int' } } };
      doc.intents.look = { actor: 'till', effects: [{ observe: { to: 'actor', report: 'seen', key: "'k'", with: { n: '1' } } }] };
      doc.intents.tick = { actor: 'till', effects: [{ set: { 'game.clock': 'game.clock + 1' } }] };
      doc.flow[0].do[0].prompt.offer.push('look', 'tick');
    };
    const registry = compile(rules);
    const match = new Match(registry, loadScenarioWith(registry, scenarioDoc((doc) => { doc.end = [{ when: 'false', outcome: {} }]; })), 'seed');
    choose(match, 'a', 'look');
    match.advance();
    expect(match.log.some((entry) => entry.t === 'observe')).toBe(true);
    expect(match.state.game.clock).toBe(0);
    const reports = match.log.length;
    const again = new Match(registry, loadScenarioWith(registry, scenarioDoc((doc) => { doc.end = [{ when: 'false', outcome: {} }]; })), 'seed');
    choose(again, 'a', 'tick');
    again.advance();
    expect(again.state.game.clock).toBe(1);
    expect(again.log.some((entry) => entry.t === 'observe')).toBe(false);
    expect(reports).toBeGreaterThan(0);
  });
});

describe('a suspended outer action', () => {
  it('holds victory until the action returns', () => {
    const match = play();
    choose(match, 'a', 'slow');
    // The till already shows the payout, but the action is waiting on a nested prompt.
    const nested = match.advance()!;
    expect(nested.options.map((option) => option.intent)).toEqual(['shrug']);
    expect(match.state.entities.till1.fields.pot).toBe(5);
    expect(match.outcome).toBeNull();
    match.submit(0);
    expect(match.advance()).toBeNull();
    expect(match.state.game.after).toBe(1);
    expect(match.outcome).toEqual({ result: 'paid' });
  });

  it('validates a referee batch atomically, but holds victory for the root', () => {
    const match = play();
    choose(match, 'a', 'slow');
    match.advance();
    expect(() => match.author('ref', [{ set: { id: 'till1', field: 'pot', value: 1 } }])).toThrow(/till must balance/);
    match.author('ref', [{ set: { id: 'till1', field: 'stack', value: 3 } }, { set: { id: 'till1', field: 'pot', value: 7 } }]);
    expect(match.outcome).toBeNull();
    match.advance();
    match.submit(0);
    match.advance();
    expect(match.outcome).toEqual({ result: 'complete' }); // pot is 7, not 5, once the action returns.
    expect(match.state.entities.till1.fields.pot).toBe(7);
  });

  it('settles a referee batch outside any root on commit', () => {
    const match = play();
    match.advance();
    match.author('ref', [{ set: { id: 'till1', field: 'stack', value: 5 } }, { set: { id: 'till1', field: 'pot', value: 5 } }]);
    expect(match.outcome).toEqual({ result: 'paid' });
  });

  it('keeps the root through a restore at the nested prompt', () => {
    const match = play();
    choose(match, 'a', 'slow');
    match.advance();
    const registry = match.registry;
    const restored = Match.restore(registry, match.scenario, match.snapshot());
    restored.advance();
    expect(restored.outcome).toBeNull();
    restored.submit(0);
    restored.advance();
    expect(restored.outcome).toEqual({ result: 'paid' });
  });
});

describe('setup', () => {
  it('settles at the start: an end that already holds ends the match', () => {
    const match = play(undefined, (doc) => { doc.end = [{ when: 'true', outcome: { result: "'now'" } }]; });
    expect(match.outcome).toEqual({ result: 'now' });
  });
});
