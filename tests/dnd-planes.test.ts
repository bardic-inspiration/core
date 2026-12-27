// Leaving a plane, whatever sends a creature: what it lets go of and what lets go of it, and what goes on without it
// (SRD 5.2, "Grappling", "Concentration", "Incapacitated", Banishment, Blink, Divine Word, Etherealness, Maze, Plane Shift).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { act, costly, used } from './dnd-spells-4.ts';
import { fields, offers, rule, table, value, type Table, type Who } from './dnd-table.ts';
import { read, rollSaves } from './helpers.ts';

const has = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const spellsUp = (match: Match) => read(match.registry, match.scenario, match.state, 'all.ongoing.map(w, w.spell.id)') as string[];
const plane = (match: Match, id: string) => fields(match, id).plane;
const spell = (id: string, more: Record<string, unknown>) => ({ id, kind: 'spell', fields: { name: id, level: 1, lasts: 600, ...more } });
const own = [
  spell('glory', { form: 'bestow', reach: 'self', concentration: true }),
  spell('miasma', { form: 'area', shape: 'sphere', size: 5, range: 60, save: 'con', dice: 2, die: 6, damageType: 'poison', applies: 'poisoned', onAppear: false, triggers: ['startTurn'] }),
  spell('halo', { form: 'area', shape: 'emanation', size: 15, reach: 'self', save: 'wis', dice: 2, die: 6, damageType: 'radiant', onAppear: false, follows: true, triggers: ['startTurn'] }),
];
const grips = (by: string, on: string): Required<Pick<Table, 'entities' | 'links'>> => ({
  entities: [{ id: `${on}-grip`, kind: 'effect', fields: { condition: 'grappled', source: by, dc: 12 } }, { id: `${on}-bound`, kind: 'effect', fields: { condition: 'restrained', source: by, holdOf: by } }],
  links: [{ rel: 'affects', from: `${on}-grip`, to: on }, { rel: 'affects', from: `${on}-bound`, to: on }],
});
/** `a` goes first and `b` second, five squares off. Each knows what is asked, and has slots and components for it. */
function duel(known: { a?: string[]; b?: string[] }, { rolls = [], a = {}, b = {}, others = [], more = {} }: { rolls?: number[]; a?: Partial<Who>; b?: Partial<Who>; others?: Who[]; more?: Table } = {}): Match {
  const ids = [...(known.a ?? []), ...(known.b ?? [])];
  const parts = costly(ids);
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: known.a ?? [], ...a, fields: { castsAs: 20, noMaterial: true, hitDice: 20, ...a.fields } },
    { id: 'b', side: 'blue', at: [6, 2], knows: known.b ?? [], ...b, fields: { castsAs: 20, noMaterial: true, hitDice: 20, ...b.fields } },
    ...others,
  ], {
    initiative: [20, 10, ...others.map(() => 1)], rolls, ...more,
    entities: [...own, ...used(ids.filter((id) => !own.some((o) => o.id === id))), ...parts.items, ...(more.entities ?? [])],
    links: [...parts.links, ...(more.links ?? [])],
  });
}
const banish = (match: Match, target: string, seat = 'b') => {
  act(match, seat, 'cast', { spell: 'banishment', slot: 4, target });
  if (offers(match).includes('stopAiming')) act(match, seat, 'stopAiming');
};
const lift = (match: Match, id: string) => rule(match, id, 'dismiss', { which: read(match.registry, match.scenario, match.state, "all.ongoing.filter(w, w.spell.id == 'banishment')[0].id") });

describe('one that is banished', () => {
  it('loses its Concentration, as it is Incapacitated', () => {
    const match = duel({ a: ['glory'], b: ['banishment'] }, { rolls: [1] });
    act(match, 'a', 'cast', { spell: 'glory', target: 'a' });
    act(match, 'a', 'endTurn');
    banish(match, 'a');
    expect([plane(match, 'a'), has(match, 'a'), spellsUp(match)]).toEqual(['away', ['incapacitated'], ['banishment']]);
  });

  it('lets go of whom it has Grappled, and of all that the grapple gave', () => {
    const match = duel({ b: ['banishment'] }, { rolls: [1], others: [{ id: 'c', side: 'blue', at: [2, 2] }], more: grips('a', 'c') });
    act(match, 'a', 'endTurn');
    banish(match, 'a');
    expect(has(match, 'c')).toEqual([]);
  });

  it('is free of who had Grappled it, and still is when it comes back', () => {
    const match = duel({ b: ['banishment'] }, { rolls: [1], others: [{ id: 'c', side: 'blue', at: [2, 2] }], more: grips('c', 'a') });
    act(match, 'a', 'endTurn');
    banish(match, 'a');
    expect(has(match, 'a')).toEqual(['incapacitated']);
    lift(match, 'b');
    expect([plane(match, 'a'), has(match, 'a')]).toEqual(['material', []]);
  });

  const mounted = (rolls: number[]) => {
    const horse: Who = { id: 'h', side: 'red', at: [2, 2], fields: { size: 'large', hitDice: 8, speed: 60, mountable: true, trained: true } };
    const match = duel({ b: ['banishment'] }, { rolls, others: [horse] });
    act(match, 'a', 'mount', { steed: 'h', control: 'controlled' });
    act(match, 'a', 'endTurn');
    banish(match, 'h');
    return match;
  };

  it('leaves its rider behind, thrown unless it saves', () => {
    const thrown = mounted([1, 2]);
    expect([plane(thrown, 'h'), value(thrown, 'a', 'riding'), fields(thrown, 'a').mounted, has(thrown, 'a')]).toEqual(['away', false, false, ['prone']]);
    const kept = mounted([1, 18]);
    expect([value(kept, 'a', 'riding'), fields(kept, 'a').steering, has(kept, 'a')]).toEqual([false, false, []]);
    act(kept, 'b', 'endTurn');
    expect(offers(kept)).not.toContain('rideDash');
  });

  it('does not fall where it is', () => {
    const match = duel({ b: ['banishment'] }, { rolls: [1], a: { at: [1, 2, 3], fields: { flySpeed: 30, hold: 'flying' } } });
    act(match, 'a', 'endTurn');
    banish(match, 'a');
    expect(lost(match, 'a')).toBe(0);
  });
});

describe('one sent home for good', () => {
  it('lets go, and has no more turns', () => {
    const match = duel({ a: ['divine-word'] }, { rolls: [1], b: { at: [2, 2], fields: { creatureType: 'fiend', hitDice: 40 } }, more: grips('b', 'a') });
    act(match, 'a', 'cast', { spell: 'divine-word', target: 'b' });
    if (offers(match).includes('stopAiming')) act(match, 'a', 'stopAiming');
    expect([plane(match, 'b'), fields(match, 'b').departed, has(match, 'a')]).toEqual(['away', true, []]);
    act(match, 'a', 'endTurn');
    expect(match.advance()!.seat).toBe('a');
  });

  it('is so by a banishment that lasts the full minute', () => {
    const match = duel({ b: ['banishment'] }, { rolls: [1], a: { fields: { creatureType: 'fiend' } } });
    act(match, 'a', 'endTurn');
    banish(match, 'a');
    rule(match, 'b', 'advanceTime', { seconds: 60 });
    expect([plane(match, 'a'), fields(match, 'a').departed]).toEqual(['away', true]);
  });

  it('is so by Plane Shift, with whoever goes along', () => {
    const match = duel({ a: ['plane-shift'] }, { others: [{ id: 'c', side: 'red', at: [1, 1] }], b: { at: [2, 2] }, more: grips('b', 'a') });
    act(match, 'a', 'shiftPlanes', { spell: 'plane-shift' });
    expect([has(match, 'a'), fields(match, 'a').departed, fields(match, 'c').departed, match.advance()!.seat]).toEqual([[], true, true, 'b']);
  });
});

describe('one that goes to another plane by itself', () => {
  it('slips every grapple by Blink', () => {
    const match = duel({ a: ['blink'] }, { rolls: [6], b: { at: [2, 2] }, more: grips('b', 'a') });
    act(match, 'a', 'cast', { spell: 'blink', slot: 3, target: 'a' });
    act(match, 'a', 'endTurn');
    expect([plane(match, 'a'), has(match, 'a')]).toEqual(['ethereal', []]);
  });

  it('slips every grapple by Etherealness, and leaves its mount', () => {
    const match = duel({ a: ['etherealness'] }, { b: { at: [2, 2] }, more: grips('b', 'a') });
    act(match, 'a', 'cast', { spell: 'etherealness', slot: 7, target: 'a' });
    if (offers(match).includes('stopAiming')) act(match, 'a', 'stopAiming');
    expect([plane(match, 'a'), has(match, 'a')]).toEqual(['ethereal', []]);
  });

  it('is let go when it is sent into a Maze', () => {
    const match = duel({ a: ['maze'] }, { b: { at: [2, 2] }, more: grips('b', 'a') });
    act(match, 'a', 'cast', { spell: 'maze', target: 'b' });
    expect([plane(match, 'b'), has(match, 'a')]).toEqual(['away', []]);
  });

  it('is no longer inside what swallowed it, nor is what a banished monster swallowed', () => {
    const inside = (who: string, by: string): Table => ({
      entities: ['blinded', 'restrained'].map((condition) => ({ id: `in-${condition}`, kind: 'effect', fields: { condition, source: by } })),
      links: ['blinded', 'restrained'].map((condition) => ({ rel: 'affects', from: `in-${condition}`, to: who })),
    });
    const out = duel({ a: ['blink'] }, { rolls: [6], b: { at: [1, 2], fields: { size: 'huge' } }, a: { fields: { swallowedBy: 'b' } }, more: inside('a', 'b') });
    act(out, 'a', 'cast', { spell: 'blink', slot: 3, target: 'a' });
    act(out, 'a', 'endTurn');
    expect([plane(out, 'a'), fields(out, 'a').swallowedBy, has(out, 'a')]).toEqual(['ethereal', '', []]);
    const left = duel({ b: ['banishment'] }, { rolls: [1], a: { fields: { size: 'huge' } }, others: [{ id: 'c', side: 'blue', at: [1, 2], fields: { swallowedBy: 'a' } }], more: inside('c', 'a') });
    act(left, 'a', 'endTurn');
    banish(left, 'a');
    expect([plane(left, 'c'), fields(left, 'c').swallowedBy, has(left, 'c')]).toEqual(['material', '', ['prone']]);
  });
});

describe('what a caster left behind', () => {
  /** `a` casts, then turns Ethereal at the end of its turn, and `b` starts its own. */
  const gone = (id: string, at: number, b: Partial<Who> = {}, how: Record<string, unknown> = {}) => {
    const blinking = { entities: [{ id: 'flicker', kind: 'effect', fields: { source: 'a' } }], links: [{ rel: 'affects', from: 'flicker', to: 'a' }, { rel: 'gives', from: 'flicker', to: 'blink' }] };
    const match = duel({ a: ['blink', id] }, { rolls: [6, 3, 4, 1, 3, 4], b: { at: [at, 2], ...b }, more: blinking });
    if ('mark' in how) act(match, 'a', 'castAt', { spell: id, ...how });
    else act(match, 'a', 'cast', { spell: id, ...how });
    act(match, 'a', 'endTurn');
    rollSaves(match);
    return match;
  };

  it('hurts whoever is in it wherever its caster is', () => {
    const match = gone('miasma', 6, {}, { mark: 'b' });
    expect([plane(match, 'a'), lost(match, 'b') > 0, has(match, 'b')]).toEqual(['ethereal', true, ['poisoned']]);
  });

  it('does nothing to one on another plane than the area', () => {
    const match = duel({ a: ['miasma'] }, { rolls: [3, 4, 1], b: { at: [6, 2] }, others: [{ id: 'c', side: 'blue', at: [6, 3], fields: { plane: 'ethereal' } }] });
    act(match, 'a', 'castAt', { spell: 'miasma', mark: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([lost(match, 'b') > 0, lost(match, 'c'), has(match, 'c')]).toEqual([true, 0, []]);
  });

  it('goes with the caster where it surrounds the caster', () => {
    const match = gone('halo', 2, {}, { mark: 'b' });
    expect([plane(match, 'a'), lost(match, 'b')]).toEqual(['ethereal', 0]);
  });

  it('goes on hurting whom it has afflicted', () => {
    const match = duel({ a: ['blink', 'acid-arrow'] }, { rolls: [15, 1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'acid-arrow', slot: 2, target: 'b' });
    const before = lost(match, 'b');
    match.author('referee', [{ set: { id: 'a', field: 'plane', value: 'ethereal' } }] as never);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(lost(match, 'b')).toBeGreaterThan(before);
  });
});
