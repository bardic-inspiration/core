// A small battle in which the creatures know spells of the ruleset's content, for the tests of spells-5's rules.

import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, registry, table, value, type Table, type Who } from './dnd-table.ts';

export { fields, value };
const content = readContent(registry, 'dnd-5e-2024');

/** The entities of the content's spells named. */
export const spellEntities = (ids: string[]) =>
  ids.map((id) => {
    const { kind, fields } = content.entries.get(id)!;
    return { id, kind, fields: { ...fields } as Record<string, any> };
  });

/** The fields of a creature of the other side that say nothing but that. */
export const BLUE = { side: 'blue' };

/** `a` knows the spells and takes the first turn; `b` is an enemy 25 feet off. */
export function duel(spells: string[], rolls: number[] = [], b: Partial<Who> = {}, a: Partial<Who> = {}, more: Table = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells, ...a, fields: { castsAs: 5, noMaterial: true, ...a.fields } },
    { id: 'b', side: 'blue', at: [6, 2], ...b },
  ], { initiative: [20, 1], rolls, ...more, entities: [...spellEntities(spells), ...(more.entities ?? [])] });
}

export function act(match: Match, seat: string, intent: string, params: Record<string, unknown> = {}): void {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
  settleAsked(match);
}

/** Takes every creature an area asks about, and aims at no more than the first. */
function settleAsked(match: Match): void {
  for (let intents = asked(match); intents.length > 0 && intents.every((i) => i === 'include' || i === 'stopAiming' || i === 'aim'); intents = asked(match)) {
    const seat = match.advance()!.seat;
    if (intents.includes('include')) choose(match, seat, 'include', { take: true });
    else choose(match, seat, 'stopAiming');
    match.advance();
    rollSaves(match);
  }
}
const asked = (match: Match): string[] => match.advance()?.options.map((option) => option.intent) ?? [];
export const cast = (match: Match, spell: string, target = 'b') => act(match, 'a', 'cast', { spell, target });
export const passTurn = (match: Match, seat: string) => act(match, seat, 'endTurn');
export const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
export const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
export const effects = (match: Match) =>
  Object.values(match.state.entities).filter((entity) => entity.kind === 'effect').map((entity) => entity.fields as Record<string, any>);
