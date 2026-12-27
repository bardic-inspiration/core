// Readied spells, glyphs and alarms (SRD 5.2). Each test names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { rule, table, value } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'area', shape: 'sphere', size: 10, range: 60, ...more } });
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};

describe('a readied spell', () => {
  const zap = spell('zap', { form: 'save', save: 'dex', dice: 1, die: 8 });
  const duel = (spells = [zap]) => table([
    { id: 'a', side: 'red', at: [1, 2], knows: ['zap'], fields: { castsAs: 3 } },
    { id: 'b', side: 'blue', at: [5, 2] },
  ], { initiative: [20, 1], entities: spells, rolls: [5, 1] });

  it('is cast and spent at once, and released when its trigger comes', () => {
    const match = duel([{ ...zap, fields: { ...zap.fields, range: 120 } }]);
    act(match, 'a', 'readySpell', { spell: 'zap', trigger: 'approach' });
    expect([read(match, 'all.ongoing.map(w, w.held)'), value(match, 'a', 'concentrating')]).toEqual([[true], true]);
    expect(value(match, 'a', "slotsSpent['1']")).toBe(1);
    act(match, 'a', 'endTurn');
    for (const x of [4, 3, 2]) act(match, 'b', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    act(match, 'a', 'releaseSpell', { target: 'b' });
    expect([value(match, 'b', 'hp'), read(match, 'all.ongoing.size()'), value(match, 'a', 'reaction')]).toEqual([17, 0, 0]);
  });

  it('is lost when Concentration breaks', () => {
    const match = duel();
    act(match, 'a', 'readySpell', { spell: 'zap', trigger: 'approach' });
    rule(match, 'a', 'inflict', { condition: 'incapacitated', by: '', lasts: 6 });
    expect(read(match, 'all.ongoing.size()')).toBe(0);
  });
});

describe('what a readied spell may be released on', () => {
  const NAMED = ['haste', 'blindness-deafness', 'cure-wounds', 'fireball'];
  /** `a` readies a spell with a friend `c` beside it, and the enemy `b` comes within its reach. */
  const readied = (spell: string, rolls: number[] = [], c: Record<string, unknown> = {}) => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: NAMED, fields: { castsAs: 9, noMaterial: true } },
      { id: 'b', side: 'blue', at: [4, 2] },
      { id: 'c', side: 'red', at: [1, 1], fields: c },
    ], { initiative: [20, 1, 10], entities: NAMED.map((from) => ({ from })), rolls });
    act(match, 'a', 'readySpell', { spell, trigger: 'approach' });
    act(match, 'a', 'endTurn');
    act(match, 'c', 'endTurn');
    for (const x of [3, 2]) act(match, 'b', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    return match;
  };

  it('helps a friend when an enemy sets it off, and not that enemy alone', () => {
    const match = readied('haste');
    act(match, 'a', 'releaseSpell', { target: 'c' });
    expect([value(match, 'c', 'pace'), value(match, 'b', 'pace')]).toEqual([60, 30]);
    const healed = readied('cure-wounds', [8, 8], { hp: 3 });
    act(healed, 'a', 'releaseSpell', { target: 'c' });
    expect(value(healed, 'c', 'hp')).toBeGreaterThan(3);
  });

  it('asks its caster for the choice the spell leaves', () => {
    const match = readied('blindness-deafness', [1]);
    act(match, 'a', 'releaseSpell', { target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'blindness-deafness-blinded' });
    expect(value(match, 'b', 'conditions')).toContain('blinded');
  });
});

describe('a glyph', () => {
  const glyph = spell('glyph', {
    level: 1, lasts: 86400, triggers: ['enter'], springs: true, designates: true, hidden: true, save: 'dex', dice: 2, die: 8,
    damageType: 'fire', onAppear: false,
  });
  function laid(rolls: number[] = []) {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['glyph'], fields: { castsAs: 3 } },
      { id: 'b', side: 'blue', at: [9, 2] },
    ], { initiative: [20, 1], entities: [glyph], rolls });
    act(match, 'a', 'castAt', { spell: 'glyph', mark: 'b' });
    act(match, 'a', 'include', { take: true });
    match.advance();
    return match;
  }

  it('goes off once when a creature it does not spare enters it', () => {
    const match = laid([4, 4, 1]);
    expect(read(match, 'all.ongoing[0].spared')).toEqual(['a']);
    act(match, 'a', 'endTurn');
    for (const x of [10, 11, 12, 11]) act(match, 'b', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    expect([value(match, 'b', 'hp'), read(match, 'all.ongoing.size()')]).toEqual([14, 0]);
  });

  it('is noticed by a Perception check against its caster save DC', () => {
    const match = laid([20]);
    rule(match, 'b', 'searchGlyph', { at: { x: 9, y: 2, z: 0 } });
    expect(read(match, "recallOf(all.creature.filter(c, c.id == 'b')[0]).glyphs.size()")).toBe(1);
  });
});
