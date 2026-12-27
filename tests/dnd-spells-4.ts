// Two creatures and the spells of this place, for its tests.

import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { table, value, type Who } from './dnd-table.ts';

export const at = (x: number): [number, number] => [x, 2];

export function act(match: Match, seat: string, intent: string, params: Record<string, unknown> = {}): void {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
}

/** The content entries of the spells named that no table makes. */
export const used = (spells: string[]) => [...new Set(spells)].filter((id) => !['blast', 'hold', 'bolt'].includes(id)).map((from) => ({ from }));

/** A component of each spell named whose own costs something, in `a`'s hands. */
export const costly = (spells: string[]) => {
  const items = spells.filter((id) => ['programmed-illusion', 'project-image', 'plane-shift'].includes(id))
    .map((id) => ({ id: `${id}-component`, kind: 'item', fields: { name: `${id}-component`, componentFor: id } }));
  return { items, links: items.map((i) => ({ rel: 'holds', from: 'a', to: i.id })) };
};

/** `a` knows `spells` and goes first; `b` is its enemy, five squares off. */
export function duel(spells: string[], rolls: number[] = [], b: Partial<Who> = {}, a: Partial<Who> = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells, ...a, fields: { castsAs: 17, noMaterial: true, ...a.fields } },
    { id: 'b', side: 'blue', at: [6, 2], ...b },
  ], { initiative: [20, 1], rolls, entities: used([...spells, ...(b.knows ?? [])]) });
}

export const has = (match: Match, id = 'b') => value(match, id, 'conditions') as string[];
