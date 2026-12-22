// A till whose two-write transfers settle once (tests/settlement.test.ts, tests/reconstruction.test.ts).

import { loadScenario as loadScenarioWith, Match, type Registry, compile as compileRuleset } from '../../src/index.ts';
import { standardKit } from '../../src/kit.ts';

export const debit = { set: { 'actor.stack': 'actor.stack - 5' } };
export const credit = { set: { 'actor.pot': 'actor.pot + 5' } };

/** A till holds a stack and a pot that always add up to its total. */
export const ruleset = (change: (doc: any) => void = () => {}): any => {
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
export const scenarioDoc = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4, scenario: { id: 'one' }, ruleset: { id: 'till', version: '1.0.0' }, seats: { a: {}, ref: { referee: true } },
    entities: [{ id: 'till1', kind: 'till', fields: { owner: 'a' } }],
    end: [{ when: 'all.till.exists(t, t.pot == 5)', outcome: { result: "'paid'" } }],
  };
  change(doc);
  return doc;
};
export const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });
export const play = (rules?: (doc: any) => void, scenario?: (doc: any) => void): Match => {
  const registry = compile(rules);
  return new Match(registry, loadScenarioWith(registry, scenarioDoc(scenario)), 'seed');
};
