// A showdown that reveals, awards and conceals with no prompt between (tests/showdown.test.ts, tests/reconstruction.test.ts).

import { loadScenario, Match, type Registry, compile as compileRuleset } from '../../src/index.ts';
import { standardKit } from '../../src/kit.ts';

/** `b` folds or stays in; the folded hand is never shown. `forget` hides the shown cards from recall too. */
export const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'showdown', version: '1.0.0' },
    globals: { pot: { type: 'int', default: 4 }, won: { type: 'int', default: 0 }, clock: { type: 'int', default: 0 }, checked: { type: 'int', default: 0 } },
    kinds: {
      player: { agent: { seat: 'owner' }, fields: { owner: 'seat' } },
      hand: {
        fields: { name: 'string', card: 'int', folded: { type: 'bool', default: false } },
        checks: [{ that: 'self.card >= 0', message: 'a card is never negative' }],
      },
    },
    reports: { shown: { fields: { card: 'int' } } },
    intents: {
      bet: { actor: 'player', effects: [{ set: { 'game.pot': 'game.pot + 1' } }] },
      wait: { actor: 'player', effects: [] },
    },
    flow: [
      { prompt: { agent: 'all.player[0]', offer: ['bet', 'wait'] } },
      // The showdown: reveal, award, conceal, with no prompt between.
      { each: 'h', in: 'all.hand.filter(h, !h.folded)', do: [{ each: 'p', in: 'all.player', do: [{ observe: { to: 'p', report: 'shown', key: 'h.name', with: { card: 'h.card' } } }] }] },
      { set: { 'game.won': 'game.pot', 'game.pot': '0' } },
      { each: 'p', in: 'all.player', do: [{ withdraw: { to: 'p', report: 'shown' } }] },
      { evaluateEnd: 'showdown' },
      // Time moves in private, and nothing is observed of it.
      { set: { 'game.clock': 'game.clock + 1' } },
      { validate: true },
      { set: { 'game.checked': '1' } },
      { prompt: { agent: 'all.player[0]', offer: ['bet', 'wait'] } },
    ],
  };
  change(doc);
  return doc;
};
export const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });
/** `folded` is b's hand when it folds, which no one is shown. */
export const start = (registry: Registry, folded: number | null, end: any[] = []): Match => new Match(registry, loadScenario(registry, {
  format: 4, scenario: { id: 'one' }, ruleset: { id: 'showdown', version: '1.0.0' }, seats: { a: {}, b: {} },
  entities: [
    { id: 'pa', kind: 'player', fields: { owner: 'a' } },
    { id: 'pb', kind: 'player', fields: { owner: 'b' } },
    { id: 'ha', kind: 'hand', fields: { name: 'a', card: 7 } },
    { id: 'hb', kind: 'hand', fields: { name: 'b', card: folded ?? 5, folded: folded !== null } },
  ],
  end: [...end, { when: 'false', outcome: {} }],
} as any), 'seed');
