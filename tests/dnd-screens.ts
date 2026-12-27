// A battle whose spells and items are the content's, for the tests of what keeps magic from getting through.

import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { fields, offers, table, value, type Table, type Who } from './dnd-table.ts';

export const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
export const cell = (x: number, y = 2, z = 0) => ({ x, y, z });
/** Answers whatever a cast asks besides: it takes every creature, and aims at no more. */
export const settle = (match: Match) => {
  for (;;) {
    rollSaves(match);
    const asked = match.advance();
    const intents = asked?.options.map((option) => option.intent) ?? [];
    if (intents.length === 0 || !intents.every((i) => ['include', 'stopAiming', 'aim', 'leapTo', 'addCube', 'stopStorm'].includes(i))) return;
    if (intents.includes('include')) choose(match, asked!.seat, 'include', { take: true });
    else choose(match, asked!.seat, intents.includes('stopAiming') ? 'stopAiming' : 'stopStorm');
  }
};
export const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}, more = true) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  rollSaves(match);
  if (more) settle(match);
};
export const end = (match: Match, ...seats: string[]) => seats.forEach((seat) => act(match, seat, 'endTurn'));
export const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
export const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
export const dice = (match: Match, d: number) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === d).length;
export const ongoing = (match: Match): any[] => Object.values(match.state.entities).filter((e) => e.kind === 'ongoing').map((e) => e.fields);

export const mage = (id: string, at: Who['at'], side: string, knows: string[], more: Partial<Who> = {}): Who =>
  ({ id, side, at, knows, ...more, fields: { castsAs: 17, noMaterial: true, ...more.fields } });
/** A battle whose creatures take their turns in the order given. Their spells, and what `also` names, are the content's. */
export const field = (who: Who[], { also = [], entities = [], ...more }: Table & { also?: string[] } = {}): Match => {
  const ids = [...new Set([...who.flatMap((one) => [...(one.knows ?? []), ...(one.wields ?? [])]), ...also])].filter((id) => !['blast', 'hold', 'bolt', 'club', 'bow', ...entities.map((one) => one.id)].includes(id));
  return table(who, { initiative: who.map((_, i) => 20 - i), ...more, entities: [...ids.map((from) => ({ from })), ...entities] });
};
export const NULL = 'antimagic-field';
export const ward = (match: Match, seat: string, spell = NULL, slot = spell === NULL ? 8 : 6) => {
  act(match, seat, 'cast', { spell, slot, target: seat }, false);
  if (offers(match).includes('answer')) act(match, seat, 'answer', { one: 'here' });
};
export const free = Array(60).fill(10);
