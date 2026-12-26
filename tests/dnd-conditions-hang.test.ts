// What hangs on a condition goes with it (docs/rulesets/dnd-5e-2024.md "Conditions"): a creature immune to the condition is
// untouched by what a spell says of one that has it, and what ends the condition ends all of it.

import { describe, expect, it } from 'vitest';
import { choose, rollSaves } from './helpers.ts';
import type { Match } from '../src/index.ts';
import { act, cast, duel, fields, has, lost, passTurn, spellEntities, value } from './dnd-spells-5.ts';
import { inflict, offers, table } from './dnd-table.ts';

const proof = (...conditionImmunities: string[]) => ({ at: [4, 2] as [number, number], fields: { conditionImmunities, hitDice: 40 } });
const mark = (match: Match, spell: string) => act(match, 'a', 'castAt', { spell, mark: 'b' });
/** What a creature may do as its turn begins, and how far it has gone. */
const turnOf = (match: Match) => ({ x: fields(match, 'b').pos.x, action: fields(match, 'b').action, bonus: fields(match, 'b').bonus });
const FREE = { x: 4, action: 1, bonus: 1 };
const HIGH = { fields: { castsAs: 17, castingAbility: 'wis' } };

describe('one immune to Charmed', () => {
  it('is not held by Hypnotic Pattern', () => {
    const match = duel(['hypnotic-pattern'], [1], proof('charmed'), HIGH);
    mark(match, 'hypnotic-pattern');
    expect([value(match, 'b', 'incapacitated'), value(match, 'b', 'pace')]).toEqual([false, 30]);
  });
  it('is not held by Modify Memory', () => {
    const match = duel(['modify-memory'], [1, 1], proof('charmed'), HIGH);
    cast(match, 'modify-memory');
    expect(value(match, 'b', 'incapacitated')).toBe(false);
  });
  it('doesn’t dance', () => {
    const match = duel(['irresistible-dance'], [1], proof('charmed'), HIGH);
    cast(match, 'irresistible-dance');
    expect([value(match, 'b', 'pace'), value(match, 'b', 'attackedWithAdvantage')]).toEqual([30, false]);
    passTurn(match, 'a');
    expect(offers(match)).not.toContain('collectSelf');
  });
  it('obeys no order of one that dominates it', () => {
    const match = duel(['dominate-monster'], [1, 1], proof('charmed'), HIGH);
    cast(match, 'dominate-monster');
    act(match, 'a', 'order', { target: 'b', way: 'halt' });
    expect(value(match, 'b', 'pace')).toBe(30);
  });
});

describe('one immune to Frightened', () => {
  it('is not driven off by Fear', () => {
    const match = duel(['fear'], [1], proof('frightened'), HIGH);
    act(match, 'a', 'castAt', { spell: 'fear' });
    passTurn(match, 'a');
    expect(turnOf(match)).toEqual(FREE);
  });
  it('is not driven off by Eyebite', () => {
    const match = duel(['eyebite', 'eyebite-asleep', 'eyebite-panicked', 'eyebite-sickened'], [1], proof('frightened'), { ...HIGH, knows: ['eyebite'] });
    cast(match, 'eyebite');
    act(match, 'a', 'pickOption', { choice: 'eyebite-panicked' });
    passTurn(match, 'a');
    expect(turnOf(match)).toEqual(FREE);
  });
  it('is hurt by Weird once, and not again each turn', () => {
    const match = duel(['weird'], [...Array(10).fill(1), 1], proof('frightened'), HIGH);
    mark(match, 'weird');
    expect(lost(match, 'b')).toBe(10);
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(lost(match, 'b')).toBe(10);
  });
});

describe('one immune to Poisoned', () => {
  it('acts in a Stinking Cloud', () => {
    const match = duel(['stinking-cloud'], [1], { ...proof('poisoned'), at: [8, 2] });
    mark(match, 'stinking-cloud');
    passTurn(match, 'a');
    expect(turnOf(match)).toEqual({ ...FREE, x: 8 });
  });
});

describe('Command', () => {
  it('hangs on no condition, so it works on one immune to every one of them', () => {
    const match = duel(['command', 'command-approach', 'command-flee', 'command-drop', 'command-grovel', 'command-halt'], [1], proof('charmed', 'frightened', 'incapacitated'), { ...HIGH, knows: ['command'] });
    cast(match, 'command');
    act(match, 'a', 'pickOption', { choice: 'command-flee' });
    passTurn(match, 'a');
    expect(fields(match, 'b').pos.x).toBeGreaterThan(4);
  });
});

describe('Mindless Rage', () => {
  it('goes on through a Hypnotic Pattern', () => {
    const match = table([
      { id: 'b', side: 'blue', at: [6, 2], fields: { ownBarbarianLevel: 6, classOrder: ['barbarian'], hpBase: 60, hitDice: 6 } },
      { id: 'a', side: 'red', at: [1, 2], knows: ['hypnotic-pattern'], fields: { castsAs: 5, noMaterial: true } },
    ], { initiative: [20, 1], rolls: [1], entities: spellEntities(['hypnotic-pattern']) });
    act(match, 'b', 'rage');
    act(match, 'b', 'dash');
    passTurn(match, 'b');
    mark(match, 'hypnotic-pattern');
    expect([value(match, 'b', 'raging'), value(match, 'b', 'pace')]).toEqual([true, 40]);
  });
});

describe('what ends a condition', () => {
  it('ends what hung on it: Self-Restoration frees a Monk of all of Hypnotic Pattern', () => {
    const match = duel(['hypnotic-pattern'], [1], { fields: { ownMonkLevel: 10, classOrder: ['monk'], monkPath: 'openHand', hpBase: 60, hitDice: 10, ability: { str: 10, dex: 16, con: 12, int: 10, wis: 14, cha: 8 } } });
    mark(match, 'hypnotic-pattern');
    act(match, 'a', 'endTurn');
    choose(match, 'b', 'monkRestore', { condition: 'charmed' });
    match.advance();
    expect([has(match, 'b', 'charmed'), has(match, 'b', 'incapacitated'), value(match, 'b', 'pace')]).toEqual([false, false, 30]);
  });
  it('ends it by the GM’s ruling too, and leaves what doesn’t hang on it', () => {
    const match = duel(['fear', 'hideous-laughter'], [1], { at: [4, 2] }, HIGH);
    act(match, 'a', 'castAt', { spell: 'fear' });
    match.adjudicate('referee', 'b', 'cure', { condition: 'frightened' });
    match.advance();
    passTurn(match, 'a');
    expect(turnOf(match)).toEqual(FREE);
  });
  it('keeps the laughing one Prone when only Incapacitated is cured', () => {
    const match = duel(['hideous-laughter'], [1], proof('incapacitated'), HIGH);
    cast(match, 'hideous-laughter');
    expect([has(match, 'b', 'prone'), has(match, 'b', 'incapacitated')]).toEqual([true, false]);
  });
});

describe('Protection from Evil and Good', () => {
  it('keeps Fear from driving its target, as it keeps the Frightened condition off', () => {
    const water = { id: 'water', kind: 'item', fields: { name: 'water', componentFor: 'protection-from-evil-and-good' } };
    const match = table([
      { id: 'b', side: 'blue', at: [4, 2], knows: ['protection-from-evil-and-good'], fields: { castsAs: 3 } },
      { id: 'a', side: 'red', at: [1, 2], knows: ['fear'], fields: { castsAs: 5, noMaterial: true, creatureType: 'fiend' } },
    ], { initiative: [20, 1], rolls: [1], entities: [water, ...spellEntities(['protection-from-evil-and-good', 'fear'])], links: [{ rel: 'holds', from: 'b', to: 'water' }] });
    act(match, 'b', 'cast', { spell: 'protection-from-evil-and-good', target: 'b' });
    passTurn(match, 'b');
    act(match, 'a', 'castAt', { spell: 'fear', mark: 'b' });
    passTurn(match, 'a');
    expect([has(match, 'b', 'frightened'), turnOf(match)]).toEqual([false, FREE]);
  });
});
