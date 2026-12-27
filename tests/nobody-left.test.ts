// How a shipped scenario ends when nobody is left in it, as when one spell fells the last of both sides. An end that
// names a winner must find one there, and a fight that leaves nobody standing is a draw. The ends are worked out on a
// state made for it, so no match is played.

import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileExpression, Match, type State } from '../src/index.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';

/** The outcome of the first end that holds in a state, `at` a label or not, as nothing here depends on when. */
function outcomeOf(ruleset: string, name: string, change: (entities: State['entities']) => State['entities']) {
  const registry = loadRuleset(ruleset);
  const scenario = loadScenarioFile(registry, ruleset, name);
  const start = new Match(registry, scenario, 1).state;
  const state: State = { ...start, entities: change(structuredClone(start.entities)) };
  const worth = ({ source }: { source: string }) => compileExpression(registry, source).evaluate(state, scenario);
  const end = scenario.end.find(({ when }) => worth(when) === true);
  return end && Object.fromEntries(end.outcome.map(({ name: field, value }) => [field, worth(value)]));
}

const SHIPPED = readdirSync('rulesets').flatMap((ruleset) =>
  readdirSync(`rulesets/${ruleset}/scenarios`).map((file) => ({ ruleset, name: file.replace(/\.yaml$/, '') })));
const FIGHTS = SHIPPED.filter(({ ruleset }) => ['dnd-5e-2024', 'pathfinder-2e-slice'].includes(ruleset));

describe('a shipped scenario', () => {
  it.each(SHIPPED)('works out its end with nothing left on the table: $ruleset $name', ({ ruleset, name }) => {
    expect(() => outcomeOf(ruleset, name, () => ({}))).not.toThrow();
  });

  it.each(FIGHTS)('is a draw when both sides have fallen, and a win when one has: $ruleset $name', ({ ruleset, name }) => {
    /** Everyone falls but the side given. */
    const fell = (stands?: string) => outcomeOf(ruleset, name, (entities) => {
      for (const { kind, fields } of Object.values(entities)) if (kind === 'creature' && fields.side !== stands) Object.assign(fields, { hp: 0, defeated: true });
      return entities;
    });
    expect(fell()).toMatchObject({ result: 'draw' });
    expect(fell()).not.toHaveProperty('winner');
    const sides = new Set(Object.values(new Match(loadRuleset(ruleset), loadScenarioFile(loadRuleset(ruleset), ruleset, name), 1).state.entities)
      .filter(({ kind }) => kind === 'creature').map(({ fields }) => fields.side as string));
    expect(sides.size).toBe(2);
    for (const side of sides) expect(fell(side)).toMatchObject({ result: 'win', winner: side });
  });
});
