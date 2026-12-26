// How `dnd-5e-2024` is split: what each module requires, that the lower ones stand without the ones above, and that
// whatever play writes is carried, so that a character can be imported again.

import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listedModules } from '../src/compile/modules.ts';
import { compile } from '../src/index.ts';
import { loadKit, loadRuleset, loadScenarioFile, readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { play } from './helpers.ts';

const NAME = 'dnd-5e-2024';
const docs = readProject(`rulesets/${NAME}`);
const modules = docs.modules as Record<string, { requires?: string[] }>;

/** What the modules of each place filled side by side require, each place in a file of its own. */
const PLACED = 'tests/fixtures/dnd-requires';
const placed = Object.assign({}, ...readdirSync(PLACED).sort().map((file) => readYaml(`${PLACED}/${file}`))) as Record<string, string[]>;

/** The ruleset with only the first modules listed, and without the turn menu, which names what the last one declares. */
const upTo = (listed: string[]) => {
  const base = structuredClone(readYaml(`rulesets/${NAME}/ruleset.yaml`)) as Record<string, unknown>;
  base.modules = listed;
  delete base.menus;
  return compile({ kit: loadKit(), base, modules: listedModules(base, docs.modules) });
};

describe('the modules of dnd-5e-2024', () => {
  it('each require what the spec says', () => {
    expect(Object.fromEntries(Object.entries(modules).map(([id, doc]) => [id, doc.requires ?? []]))).toEqual({
      ...placed,
      core: [], equipment: ['core'], combat: ['core', 'equipment'], magic: ['core', 'equipment', 'combat'], characters: ['core', 'equipment', 'combat', 'magic'], lasting: ['core', 'equipment', 'combat', 'magic'], zones: ['core', 'equipment', 'combat', 'magic', 'lasting'], summons: ['core', 'equipment', 'combat', 'magic', 'lasting'], gear: ['core', 'equipment', 'combat', 'magic'],
      trade: ['core', 'equipment', 'combat', 'magic', 'gear'], toolbox: ['core', 'equipment', 'combat', 'magic', 'gear'],
      'ice-knife': ['core', 'equipment', 'combat', 'magic'],
      'item-spells': ['core', 'equipment', 'combat', 'magic', 'characters', 'gear', 'trade'], 'spell-move': ['core', 'equipment', 'combat', 'magic', 'gear'], revival: ['core', 'equipment', 'combat', 'magic', 'toolbox'],
      'spell-rules': ['core', 'equipment', 'combat', 'magic', 'gear', 'toolbox'], 'item-powers': ['core', 'equipment', 'combat', 'magic', 'gear', 'trade', 'item-spells'],
      feats: ['core', 'equipment', 'combat', 'magic', 'characters', 'item-spells'], origins: ['core', 'equipment', 'combat', 'magic', 'characters', 'item-spells', 'feats'],
      wonders: ['core', 'equipment', 'combat', 'magic', 'characters', 'lasting', 'spell-move', 'gear', 'item-powers', 'item-spells', 'spells-3'],
      walls: ['core', 'equipment', 'combat', 'magic', 'lasting', 'zones'], granted: ['core', 'equipment', 'combat', 'magic', 'lasting', 'gear', 'toolbox', 'spell-move'],
      readied: ['core', 'equipment', 'combat', 'magic', 'lasting'], wards: ['core', 'equipment', 'combat', 'magic', 'lasting', 'zones'],
      spellcraft: ['core', 'equipment', 'combat', 'magic', 'lasting', 'zones'], senses: ['core', 'equipment', 'combat', 'magic', 'lasting', 'zones', 'spell-move'],
    });
  });

  it.each([[['core']], [['core', 'equipment']]])('compile without those above: %j', (listed) => {
    expect(upTo(listed).kinds.has('creature')).toBe(true);
  });

  it('leave the creature kind to core', () => {
    expect(upTo(['core']).kinds.has('creature')).toBe(true);
    expect(upTo(['core']).addresses.has('creature.pos')).toBe(false);
  });

  // The seeds of a scenario are split, so that no case is long.
  it.each(Object.keys(docs.scenarios).flatMap((scenario) => [[1, 2, 3], [4, 5]].map((seeds) => ({ scenario, seeds, from: seeds[0], to: seeds.at(-1) }))))(
    'carry every field and relation that play writes: $scenario, seeds $from to $to', ({ scenario, seeds }) => {
      const registry = loadRuleset(NAME, ['rally']);
      const written = new Set<string>();
      const linked = new Set<string>();
      const loaded = loadScenarioFile(registry, NAME, scenario);
      for (const seed of seeds) {
        const { log, state } = play(registry, loaded, seed);
        const setup = new Set(loaded.doc.entities!.map((entity) => entity.id));
        const start = log.findIndex((event) => event.t === 'roll');
        for (const event of log.slice(start)) {
          if (event.t === 'set' && setup.has(event.id)) written.add(`${state.entities[event.id].kind}.${event.field}`);
          if (event.t === 'link' || event.t === 'unlink') linked.add(event.rel);
        }
      }
      expect(written.size).toBeGreaterThan(5);
      expect([...written].filter((path) => {
        const [kind, field] = path.split('.');
        return !registry.kinds.get(kind)!.fields.get(field)!.carry;
      })).toEqual([]);
      expect([...linked].filter((rel) => !registry.relations.get(rel)!.carry)).toEqual([]);
    });
});
