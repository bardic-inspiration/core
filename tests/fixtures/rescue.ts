// A strike and a healer's nested rescue (tests/suspension.test.ts, tests/reconstruction.test.ts).

import { loadScenario as loadScenarioWith, Match, type Registry, compile } from '../../src/index.ts';
import { standardKit } from '../../src/kit.ts';



export const healer = "all.unit.filter(u, u.id == 'healer')[0]";
export const party = "all.unit.filter(u, u.id == 'ally')[0]";
export const report = (to: string, name: string) => ({ observe: { to, report: name, key: "'hp'", with: { hp: 'game.hp' } } });

/** A strike hurts a unit; the healer may rescue before the strike's own defeat check. */
export const ruleset = (change: (doc: any) => void = () => {}): any => {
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
export const scenarioDoc = (change: (doc: any) => void = () => {}): any => {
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
export const play = (rules?: (doc: any) => void, scenario?: (doc: any) => void): Match => {
  const registry: Registry = compile({ kit: standardKit, base: ruleset(rules), extensions: [] });
  return new Match(registry, loadScenarioWith(registry, scenarioDoc(scenario)), 'seed');
};
