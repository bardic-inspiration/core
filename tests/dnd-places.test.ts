// The places of `dnd-5e-2024` that are filled side by side: each is listed and has files of its own, a module adds its
// intents to the turn menu from its own file, and one with nothing in it changes no match.

import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listedModules } from '../src/compile/modules.ts';
import { compile } from '../src/index.ts';
import { loadKit, loadScenarioFile, readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { play } from './helpers.ts';

const NAME = 'dnd-5e-2024';
const DIR = `rulesets/${NAME}`;
const CLASSES = ['barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk', 'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard'];
const PLACES = ['spells-1', 'spells-2', 'spells-3', 'spells-4', 'spells-5', ...CLASSES, 'monsters'];

const docs = readProject(DIR);
type Base = { ruleset: { version: string }; modules: string[]; menus: { turn: string[] } };
const base = () => structuredClone(readYaml(`${DIR}/ruleset.yaml`)) as Base;

/** A module that declares one intent and puts it in the turn menu. */
const offering = (id: string, version: string) => ({
  format: 4, module: { id }, ruleset: { id: NAME, version }, requires: ['core', 'equipment', 'combat'],
  intents: { [`${id}Act`]: { actor: 'creature', effects: [] } }, menus: { turn: [`${id}Act`] },
});

/** The turn menu as the turn's prompt offers it: the offer that ends the turn. */
function turnOffer(value: unknown, seen = new Set<unknown>()): string[] | undefined {
  if (typeof value !== 'object' || value === null || seen.has(value)) return undefined;
  seen.add(value);
  const { op, offer } = value as { op?: string; offer?: string[] };
  if (op === 'prompt' && offer?.includes('endTurn')) return offer;
  for (const inner of value instanceof Map ? value.values() : Object.values(value)) {
    const found = turnOffer(inner, seen);
    if (found) return found;
  }
  return undefined;
}

describe('the places filled side by side', () => {
  it.each(PLACES)('%s is listed and has files of its own', (place) => {
    expect(base().modules).toContain(place);
    expect(Object.keys(docs.modules)).toContain(place);
    expect(existsSync(`${DIR}/content/${place}.yaml`)).toBe(true);
    expect(existsSync(`tests/dnd-${place}.test.ts`)).toBe(true);
    expect(existsSync(`tests/fixtures/dnd-requires/${place}.yaml`)).toBe(true);
    expect(existsSync(`docs/rulesets/dnd-5e-2024/${place}.md`)).toBe(true);
  });

  it('offer their intents after the ruleset’s, in the order the modules are listed', () => {
    const ruleset = base();
    const added = ['zulu', 'alpha'];
    ruleset.modules.push(...added);
    const files = { ...docs.modules, ...Object.fromEntries(added.map((id) => [id, offering(id, ruleset.ruleset.version)])) };
    const given = listedModules(ruleset, files);
    for (const modules of [given, [...given].reverse()]) {
      const registry = compile({ kit: loadKit(), base: ruleset, modules });
      expect(turnOffer(registry)!.slice(-2)).toEqual(['zuluAct', 'alphaAct']);
    }
  });

  it('change no match while a module is empty', () => {
    const logged = (listed: string[]) => {
      const ruleset = base();
      ruleset.modules.push(...listed);
      const empty = { format: 4, module: { id: 'zulu' }, ruleset: { id: NAME, version: ruleset.ruleset.version }, requires: ['core'] };
      const registry = compile({ kit: loadKit(), base: ruleset, modules: listedModules(ruleset, { ...docs.modules, zulu: empty }) });
      return play(registry, loadScenarioFile(registry, NAME, 'gatehouse'), 1).log;
    };
    expect(logged(['zulu'])).toEqual(logged([]));
  });
});
