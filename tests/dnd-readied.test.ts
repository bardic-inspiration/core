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
    { id: 'a', side: 'red', at: [1, 2], knows: ['zap'], fields: { fullCasterLevels: 3 } },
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

describe('a glyph', () => {
  const glyph = spell('glyph', {
    level: 1, lasts: 86400, triggers: ['enter'], springs: true, designates: true, hidden: true, save: 'dex', dice: 2, die: 8,
    damageType: 'fire', onAppear: false,
  });
  function laid(rolls: number[] = []) {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['glyph'], fields: { fullCasterLevels: 3 } },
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
