// Spike for #190, throwaway. What format 4 accepts today of the shapes the two rulesets lean on.
import { expect, it } from 'vitest';
import { compileExpression, Match } from '../../src/index.ts';
import { readYaml } from '../../src/load.ts';
import { compileWith, loadScenario, refusal } from '../../tests/helpers.ts';

const doc = (creature: any = {}): any => ({
  format: 4,
  ruleset: { id: 'probe', version: '1.0.0' },
  enums: { class: ['druid', 'wizard'] },
  tables: { rows: { '0': [0, 0], '1': [2, 0] }, nested: { a: { x: 1 } } },
  kinds: {
    block: { public: true, fields: { ac: { type: 'int', public: true } } },
    creature: {
      agent: { seat: 'seat' },
      fields: { seat: 'seat', ...(creature.fields ?? {}) },
      derived: { stats: { type: 'list<block>', value: 'self.forms' }, one: { type: 'block', value: 'self.forms[0]' }, row: { type: 'list<int>', value: "tables.rows['1']" } },
    },
  },
  relations: { forms: { from: 'creature', to: 'block', inverse: 'wearers' } },
  intents: { pass: { actor: 'creature', effects: [] } },
  flow: [{ each: 'c', in: 'all.creature', do: [{ prompt: { agent: 'c', offer: ['pass'] } }] }],
});

it('accepts a table of lists, a nested table, and a derived value that is an entity or a list of them', () => {
  expect(refusal(() => compileWith(doc()))).toBe('');
});

it('wants every key of an enum in a map\'s default, so a map of class levels cannot be defaulted by a module that does not list the classes', () => {
  expect(refusal(() => compileWith(doc({ fields: { levels: { type: 'map<class,int>', default: {} } } })))).toMatch(/levels\.default: map is missing druid, wizard/);
  expect(refusal(() => compileWith(doc({ fields: { levels: { type: 'map<string,int>', default: {} } } })))).toBe('');
});

it('prints what one read of Armor Class through a stat block costs', () => {
  const time = (registry: any, scenario: any, source: string) => {
    const state = new Match(registry, scenario, 1).state;
    const compiled = compileExpression(registry, source);
    const start = performance.now();
    for (let i = 0; i < 2000; i++) compiled.evaluate(state, scenario);
    return (performance.now() - start) / 2000;
  };
  const shift = compileWith(readYaml('spike/190/shift.yaml'));
  const shiftScenario = loadScenario(shift, {
    format: 4, scenario: { id: 't' }, ruleset: { id: 'spike-shift', version: '0.0.1' }, seats: { a: {} },
    entities: [
      { id: 'wolf', kind: 'statBlock', fields: { name: 'Wolf', size: 'medium', ac: 12, hp: 11, speed: 40, ability: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 }, saves: { str: 2, dex: 2, con: 1, int: -4, wis: 1, cha: -2 } } },
      { id: 'w1', kind: 'creature', fields: { name: 'w', seat: 'a', side: 'a' } },
    ],
    links: [{ rel: 'block', from: 'w1', to: 'wolf' }],
  });
  console.log('ms per read of acNow through a stat block:', time(shift, shiftScenario, 'all.creature.map(c, c.acNow)').toFixed(4));
});
