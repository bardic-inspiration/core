// What only exists once spells that last and items that cast meet: an item's Concentration and numbers, one blow for
// all a hit deals, and a long casting that is countered.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { fields, rule, table, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'bestow', range: 60, lasts: 60, ...more } });
const item = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'item', fields: { name: id, category: 'wand', ...more } });
const holds = (who: string, what: string) => ({ rel: 'holds', from: who, to: what });

/** `a`, its ally `c` beside it and the enemy `b`, four squares off. `a` goes first unless `initiative` says. */
function party(entities: Record<string, unknown>[], links: Record<string, unknown>[], who: Partial<Record<'a' | 'b' | 'c', Partial<Who>>> = {}, more: Table = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], ...who.a },
    { id: 'c', side: 'red', at: [2, 2], ...who.c },
    { id: 'b', side: 'blue', at: [6, 2], ...who.b },
  ], { initiative: [20, 10, 1], ...more, entities, links });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
/** Ends turns until the seat is asked for its turn. */
const until = (match: Match, seat: string) => {
  for (let i = 0; i < 40; i++) {
    const decision = rollSaves(match)!;
    if (decision.seat === seat && decision.options.some((o) => o.intent === 'endTurn')) return;
    match.submit(Math.max(0, decision.options.findIndex((o) => ['endTurn', 'holdReaction', 'stopAiming'].includes(o.intent))));
  }
  throw new Error(`${seat} was never asked`);
};
const offered = (match: Match, intent: string) => (match.advance(), rollSaves(match), match.request().options.filter((o) => o.intent === intent));
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const works = (match: Match) => read(match, 'all.ongoing.map(w, w.spell.id)');
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
const signals = (match: Match, name: string, from = 0) =>
  match.log.slice(from).filter((event) => event.t === 'signal' && event.name === name).map((event) => (event as any).args);
const hurt = (match: Match, id: string, amount: number) => {
  rule(match, id, 'hurt', { amount, damageType: 'fire' });
  rollSaves(match);
};

describe('a Concentration spell cast from an item', () => {
  const veil = spell('veil', { applies: 'invisible', concentration: true });
  const wand = item('wand', { spells: ['veil'], charges: 3, chargesMax: 3 });

  it('takes its user’s Concentration, and ends with it', () => {
    const match = party([veil, wand], [holds('a', 'wand')], {}, { rolls: [1] });
    act(match, 'a', 'cast', { spell: 'veil', via: 'wand', target: 'c' });
    expect([value(match, 'a', 'concentrating'), has(match, 'c', 'invisible'), (match.state.entities.wand.fields as any).charges]).toEqual([true, true, 2]);
    hurt(match, 'a', 4);
    expect([value(match, 'a', 'concentrating'), has(match, 'c', 'invisible'), works(match)]).toEqual([false, false, []]);
  });

  it('is not offered to one that can’t cast spells', () => {
    const gag = spell('gag', { mutes: true, level: 0 });
    const match = party([veil, wand, gag], [holds('a', 'wand'), { rel: 'knows', from: 'c', to: 'gag' }]);
    act(match, 'a', 'endTurn');
    act(match, 'c', 'cast', { spell: 'gag', target: 'a' });
    until(match, 'a');
    expect([value(match, 'a', 'muted'), offered(match, 'cast').length]).toEqual([true, 0]);
  });

  it('takes none while it is only being stored', () => {
    const ring = item('ring', { category: 'ring', stores: 5 });
    const match = party([veil, ring], [holds('a', 'ring'), { rel: 'knows', from: 'a', to: 'veil' }], { a: { fields: { fullCasterLevels: 5 } } });
    act(match, 'a', 'storeSpell', { spell: 'veil', item: 'ring' });
    expect([value(match, 'a', 'concentrating'), works(match)]).toEqual([false, []]);
  });
});

describe('a lasting area cast from an item', () => {
  it('saves at the item’s DC for as long as it lasts', () => {
    const cloud = spell('cloud', { form: 'area', shape: 'sphere', size: 10, range: 60, save: 'dex', dice: 1, die: 6, damageType: 'poison', triggers: ['endTurn'], onAppear: false });
    const wand = item('wand', { spells: ['cloud'], itemDc: 19 });
    const match = party([cloud, wand], [holds('a', 'wand')], { b: { at: [12, 2] } }, { rolls: [3, 10] });
    act(match, 'a', 'castAt', { spell: 'cloud', via: 'wand', mark: 'b' });
    const before = fields(match, 'b').hp;
    expect([value(match, 'a', 'spellDc'), read(match, 'all.ongoing.map(w, w.castDc)')]).toEqual([10, [19]]);
    until(match, 'b');
    act(match, 'b', 'endTurn');
    // A 12 would save against its user's DC of 10, and fails against 19.
    expect([signals(match, 'save.rolled').map((s) => [s.dc, s.saved]), before - fields(match, 'b').hp]).toEqual([[[19, false]], 3]);
    expect(value(match, 'a', 'spellDc')).toBe(10);
  });
});

describe('one blow', () => {
  const focus = spell('focus', { level: 0, concentration: true, resist: ['cold'] });
  const mark = spell('mark', { form: 'special', time: 'bonus', level: 0, concentration: true, extraDice: 1, extraDie: 6 });
  const smite = spell('smite', { form: 'rider', time: 'bonus', level: 1, dice: 2, die: 8, damageType: 'radiant', lasts: 0 });

  /** `b` concentrates, then `a` marks it and attacks with `club`, and the saves `b` made for the hit are returned. */
  function hit(intent: 'attack' | 'cast', rider = false) {
    const zap = spell('zap', { form: 'attack', level: 0, dice: 1, die: 6, lasts: 0 });
    const match = party([focus, mark, smite, zap], [
      ...['mark', ...(rider ? ['smite'] : []), 'zap'].map((to) => ({ rel: 'knows', from: 'a', to })),
      { rel: 'knows', from: 'b', to: 'focus' },
    ], { a: { wields: ['club'], fields: { fullCasterLevels: 5 } }, b: { at: [2, 3] } }, { initiative: [10, 1, 20], rolls: intent === 'cast' ? [15, 15, 4, 4, 4, 4] : [15, 4, 4, 4, 4, 18] });
    act(match, 'b', 'cast', { spell: 'focus', target: 'b' });
    until(match, 'a');
    act(match, 'a', 'cast', { spell: 'mark', target: 'b' });
    if (rider) {
      // The mark took the Bonus Action, so the smite waits for the next turn.
      act(match, 'a', 'endTurn');
      until(match, 'a');
    }
    const from = match.log.length;
    act(match, 'a', intent, intent === 'attack' ? { target: 'b', weapon: 'club' } : { spell: 'zap', target: 'b' });
    if (rider) act(match, 'a', 'castRider', { spell: 'smite' });
    return { saves: signals(match, 'save.rolled', from).filter((s) => s.ability === 'con'), totals: signals(match, 'damage.landed', from).map((s) => s.amount) };
  }

  it('calls for one Concentration save with a mark’s dice on a weapon’s hit', () => {
    const { saves, totals } = hit('attack');
    expect([saves.length, totals]).toEqual([1, [11]]);
  });

  it('calls for one with a mark’s dice on a spell’s attack', () => {
    const { saves, totals } = hit('cast');
    expect([saves.length, totals]).toEqual([1, [12]]);
  });

  it('calls for one when a spell is cast on the hit too', () => {
    const { saves, totals } = hit('attack', true);
    expect([saves.length, totals.length]).toEqual([1, 1]);
  });
});

describe('a long casting that is countered', () => {
  it('is over, with the slot kept and nothing done', () => {
    const rite = spell('rite', { applies: 'invisible', castSeconds: 60 });
    const no = spell('no', { form: 'counter', level: 3, time: 'reaction', range: 60, save: 'con', lasts: 0 });
    const match = party([rite, no], [{ rel: 'knows', from: 'a', to: 'rite' }, { rel: 'knows', from: 'b', to: 'no' }],
      { a: { fields: { fullCasterLevels: 5 } }, b: { fields: { fullCasterLevels: 5 } } }, { rolls: [1] });
    act(match, 'a', 'beginCast', { spell: 'rite' });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    const slots = value(match, 'a', 'slotsLeft');
    act(match, 'a', 'cast', { spell: 'rite', target: 'c' });
    act(match, 'b', 'counterspell', { spell: 'no' });
    expect([works(match), has(match, 'c', 'invisible'), value(match, 'a', 'slotsLeft'), value(match, 'a', 'concentrating')])
      .toEqual([[], false, slots, false]);
  });
});
