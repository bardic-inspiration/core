// Bringing back the dead (SRD 5.2 "Dead", and the revival spells).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, offers, rule, table, value, type Who } from './dnd-table.ts';

const spell = (more: Record<string, unknown> = {}) =>
  ({ id: 'raise', kind: 'spell', fields: { name: 'raise', level: 1, form: 'revive', reach: 'touch', reviveHp: 1, deadWithin: 60, ...more } });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};

/** `a` beside `b`, its ally, who is dead. */
function dead(more: Record<string, unknown> = {}, b: Partial<Who> = {}): Match {
  return table([
    { id: 'a', at: [1, 2], knows: ['raise'], fields: { castsAs: 5 } },
    { id: 'b', at: [2, 2], side: 'a', ...b, fields: { dead: true, defeated: true, hp: 0, ...b.fields } },
    { id: 'c', at: [9, 2] },
  ], { entities: [spell(more)] });
}
const revive = (match: Match, accept = true) => {
  act(match, 'a', 'castRevive', { spell: 'raise', body: 'b' });
  act(match, 'b', accept ? 'comeBack' : 'stayDead');
};

describe('bringing back the dead', () => {
  it('returns a creature with the Hit Points the spell states, unless its spirit refuses', () => {
    const match = dead();
    revive(match);
    expect([fields(match, 'b').dead, fields(match, 'b').hp]).toEqual([false, 1]);
    const full = dead({ reviveHp: 0 });
    revive(full);
    expect(fields(full, 'b').hp).toBe(value(full, 'b', 'hpMax'));
    const refused = dead();
    revive(refused, false);
    expect(fields(refused, 'b').dead).toBe(true);
  });

  it('keeps the conditions that still last, and one Exhaustion level fewer', () => {
    const match = dead({}, { has: 'deafened', fields: { exhaustion: 2 } });
    revive(match);
    expect([(value(match, 'b', 'conditions') as string[]).includes('deafened'), fields(match, 'b').exhaustion]).toEqual([true, 1]);
  });

  it('works only within its time limit', () => {
    const match = dead();
    rule(match, 'a', 'advanceTime', { seconds: 61 });
    act(match, 'a', 'castRevive', { spell: 'raise', body: 'b' });
    expect(fields(match, 'b').dead).toBe(true);
  });

  it('fails for one that died of old age or was Undead, and for a body without what it needs', () => {
    const fails = (b: Record<string, unknown>, more: Record<string, unknown> = {}) => {
      const match = dead(more, { fields: b });
      act(match, 'a', 'castRevive', { spell: 'raise', body: 'b' });
      return match.request().options.every((o) => o.intent !== 'comeBack');
    };
    expect([fails({ diedOfAge: true }), fails({ creatureType: 'undead' }), fails({ missingVital: true })]).toEqual([true, true, true]);
    const wight = table([{ id: 'a', at: [1, 2], knows: ['raise'], fields: { castsAs: 5 } },
      { id: 'b', at: [2, 2], side: 'a', fields: { statBlock: ['wight'], dead: true, defeated: true, hp: 0 } }, { id: 'c', at: [9, 2] }], {
      blocks: [{ id: 'wight', kind: 'statBlock', fields: { name: 'Wight', size: 'medium', cr: '1', hitDice: 4, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, speed: 30, ac: 10, creatureType: 'undead' } }], entities: [spell()],
    });
    act(wight, 'a', 'castRevive', { spell: 'raise', body: 'b' });
    expect(wight.request().options.some((o) => o.intent === 'comeBack')).toBe(false);
    const match = dead({ restoresParts: true }, { fields: { missingVital: true, missingParts: true } });
    revive(match);
    expect([fields(match, 'b').missingVital, fields(match, 'b').missingParts]).toEqual([false, false]);
  });

  it('neutralizes poison where the spell does', () => {
    const match = dead({ neutralizesPoison: true }, { has: 'poisoned' });
    revive(match);
    expect((value(match, 'b', 'conditions') as string[]).includes('poisoned')).toBe(false);
  });

  it('leaves a penalty to D20 Tests that each Long Rest eases by 1', () => {
    const match = dead({ ordeal: 4 });
    revive(match);
    expect(fields(match, 'b').ordeal).toBe(4);
    rule(match, 'b', 'longRest');
    expect(fields(match, 'b').ordeal).toBe(3);
  });
});

describe('what a revival reaches', () => {
  it('neutralizes a dose of poison that has not taken effect', () => {
    const dose = { id: 'dose', kind: 'effect', fields: { source: 'b', toxin: ['midnight-tears'], dormant: true } };
    const match = table([
      { id: 'a', at: [1, 2], knows: ['raise'], fields: { castsAs: 5 } },
      { id: 'b', at: [2, 2], side: 'a', fields: { dead: true, defeated: true, hp: 0 } },
    ], { entities: [spell({ neutralizesPoison: true }), { from: 'midnight-tears' }, dose], links: [{ rel: 'affects', from: 'dose', to: 'b' }] });
    revive(match);
    expect(value(match, 'b', 'effects.size()')).toBe(0);
  });

  it('offers a Large corpse that stands beside its caster to a touch spell', () => {
    const match = table([
      { id: 'a', at: [3, 2], knows: ['raise'], fields: { castsAs: 5 } },
      { id: 'b', at: [1, 2], side: 'a', fields: { size: 'large', dead: true, defeated: true, hp: 0 } },
    ], { entities: [spell()] });
    expect(offers(match)).toContain('castRevive');
  });
});
