import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const RULES = 'rulesets/dnd-5e-2024';
const read = (path: string) => parse(readFileSync(path, 'utf8'));

interface Item { srd: string; page: number; clauses: [string, string[]][] }

const list = read('tests/fixtures/dnd-magic-item-clauses.yaml').items as Record<string, Item>;
const units = new Set((read(`${RULES}/ledger.yaml`).units as { id: string }[]).map((u) => u.id));

/** Entries that are a part of another item: the weapon a staff or a mace strikes as, and what a mace releases. */
const PARTS = ['staff-of-withering-as-weapon', 'mace-of-terror-blow', 'wave-of-terror'];

const shipped = ['items', 'wonders', 'weapons', 'armor', 'gear']
  .flatMap((file) => Object.entries(read(`${RULES}/content/${file}.yaml`).entries as Record<string, { fields: Record<string, unknown> }>))
  .filter(([id, { fields }]) => !PARTS.includes(id) && (fields.rarity || fields.attunement || fields.magical))
  .map(([id]) => id);

describe('the clauses of the magic items of dnd-5e-2024', () => {
  it('are listed for every magic item the content ships, and for no other', () => {
    expect(Object.keys(list).sort()).toEqual([...shipped].sort());
  });

  it('are each held by a unit of the ledger', () => {
    const loose = Object.entries(list).flatMap(([item, { clauses }]) =>
      clauses.filter(([, held]) => !held.length || held.some((id) => !units.has(id))).map(([text, held]) => `${item}: ${text} [${held.join(', ')}]`));
    expect(loose).toEqual([]);
  });
});
