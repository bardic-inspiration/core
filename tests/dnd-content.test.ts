// 5e's stat blocks, weapons and spells are content: a scenario places them and
// writes none of them out.

import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { loadRuleset, readContent, loadScenarioFile, readYaml } from '../src/load.ts';
import { loadScenario, refusal } from './helpers.ts';

const registry = loadRuleset('dnd-5e-2024');
const scenarios = readdirSync('rulesets/dnd-5e-2024/scenarios').map((file) => file.replace('.yaml', ''));
const read = (name: string): any => readYaml(`rulesets/dnd-5e-2024/scenarios/${name}.yaml`);

/** What a placement may give: where it stands and who plays it. Every number is the content's. */
const PLACEMENT = ['seat', 'side', 'pos'];

/** The ids of the entities a scenario writes out, or gives more than a place to. */
const inline = (doc: any): string[] =>
  (doc.entities ?? [])
    .filter((entity: any) => entity.from === undefined || Object.keys(entity.fields ?? {}).some((field) => !PLACEMENT.includes(field)))
    .map((entity: any) => entity.id);

describe('5e content', () => {
  it.each(scenarios)('%s defines no creature, stat block, weapon, or spell inline', (name) => {
    expect(inline(read(name))).toEqual([]);
  });

  it('tells a stat block or a spell written into a scenario', () => {
    const doc = read('mage-duel');
    doc.entities.push({ id: 'zap', kind: 'spell', fields: {} }, { id: 'brute', kind: 'statBlock', fields: {} });
    doc.entities[0].fields.statedAc = 20;
    expect(inline(doc)).toEqual(['ember', 'zap', 'brute']);
  });

  it('makes a spell, a weapon, and a stat block one shared entity of a match', () => {
    for (const kind of ['spell', 'weapon', 'statBlock']) expect(registry.kinds.get(kind)!.shared).toBe(true);
    const match = new Match(registry, loadScenarioFile(registry, 'dnd-5e-2024', 'pack-ambush'), 1);
    const of = (kind: string) => Object.entries(match.state.entities).filter(([, e]) => e.kind === kind).map(([id]) => id);
    expect(of('statBlock').filter((id) => id.startsWith('wolf'))).toEqual(['wolf-stats']);
    for (const wolf of ['wolf-a', 'wolf-b', 'wolf-c']) expect(match.state.entities[wolf].fields.statBlock).toEqual(['wolf-stats']);
  });

  it('gives every spell its school, and lists the second forms of one for no class', () => {
    const spells = [...readContent(registry, 'dnd-5e-2024').entries].filter(([, entry]) => entry.kind === 'spell').map(([id, { fields }]) => ({ id, ...fields }) as Record<string, any>);
    expect(spells.filter((spell) => (spell.school ?? 'none') === 'none').map((spell) => spell.id)).toEqual([]);
    const listed = spells.filter((spell) => (spell.classes ?? []).length > 0);
    expect(listed.filter((spell, i) => listed.findIndex((other) => other.name === spell.name) !== i).map((spell) => spell.id)).toEqual([]);
  });

  it('refuses a creature with a stat block that gives a number of its own', () => {
    for (const fields of [{ statedAc: 20 }, { speed: 10 }, { hitDice: 3 }, { castingAbility: 'wis' }]) {
      const doc = read('worg-vs-scout');
      Object.assign(doc.entities[0].fields, fields);
      expect(refusal(() => loadScenario(registry, doc))).toMatch(/creature with a stat block/);
    }
  });
});
