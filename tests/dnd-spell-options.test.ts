// Placing a shipped spell brings the other entries its casting may take: its options, and each effect a rule reads
// by id (docs/rulesets/dnd-5e-2024.md).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { choose, rollSaves } from './helpers.ts';
import { registry, table, value } from './dnd-table.ts';

const shipped = readContent(registry, 'dnd-5e-2024');
const spells = [...shipped.entries].filter(([, entry]) => entry.kind === 'spell');
const isSpell = new Set(spells.map(([id]) => id));

/** What placing an entry brings besides itself: all it links to, and all those do. */
const brought = (id: string, seen = new Set<string>()): Set<string> => {
  for (const { to } of shipped.entries.get(id)!.links ?? []) {
    if (!seen.has(to as string)) {
      seen.add(to as string);
      brought(to as string, seen);
    }
  }
  return seen;
};

/** The fields of a spell that name other spells. */
const NAMING = ['options', 'stormDice', 'bursts'];
/** The spell an entry's id extends, as `eyebite-asleep` does `eyebite`: the longest there is. */
const parent = (id: string) => id.split('-').map((_, i, parts) => parts.slice(0, -i - 1).join('-')).find((one) => isSpell.has(one));
const modules = JSON.stringify(readProject('rulesets/dnd-5e-2024').modules);

describe('placing a spell', () => {
  it('brings every spell its fields name', () => {
    const missing = spells.flatMap(([id, entry]) => NAMING.flatMap((field) => [entry.fields[field] ?? []].flat() as string[])
      .filter((named) => !brought(id).has(named)).map((named) => `${id}: ${named}`));
    expect(missing).toEqual([]);
  });

  it('brings every effect of its own, one no class lists or one a rule reads by id', () => {
    const read = new Set([...modules.matchAll(/s\.id == '([a-z0-9-]+)'/g)].map((found) => found[1]));
    const missing = spells.filter(([id, entry]) => (!(entry.fields.classes as string[] | undefined)?.length || read.has(id)) && parent(id))
      .filter(([id]) => !brought(parent(id)!).has(id)).map(([id]) => `${parent(id)}: ${id}`);
    expect(missing).toEqual([]);
  });

  /** A match that places `spell` alone, which `a` knows, against `b` beside it. */
  const alone = (spell: string, rolls: number[] = []): Match => table(
    [{ id: 'a', at: [1, 2], knows: [spell], fields: { castsAs: 20, noMaterial: true } }, { id: 'b', at: [2, 2] }],
    { entities: [{ from: spell }], rolls },
  );
  const act = (match: Match, intent: string, params: Record<string, unknown>) => {
    match.advance();
    choose(match, 'a', intent, params);
    rollSaves(match);
  };

  it('has every option of each spell whose caster chooses one', () => {
    for (const [id, entry] of spells.filter(([, one]) => (one.fields.options as string[] | undefined)?.length)) {
      const match = alone(id);
      expect((entry.fields.options as string[]).filter((option) => !(option in match.state.entities)), id).toEqual([]);
    }
  });

  it('lets a chosen option take effect', () => {
    const match = alone('eyebite', [1]);
    act(match, 'cast', { spell: 'eyebite', target: 'b' });
    act(match, 'pickOption', { choice: 'eyebite-asleep' });
    expect(value(match, 'b', 'conditions')).toContain('unconscious');
  });
});
