// What a caster is told of a spell that a ward stops (docs/rulesets/dnd-5e-2024.md "What a creature is told"): by a ward
// it can see, that the ward stopped it, and by one it can't, that nothing happened and no more. And what the shipped
// behaviors make of that.

import { describe, expect, it } from 'vitest';
import { UtilitySeat, type Match } from '../src/index.ts';
import { choose, behaviorsFor, rollSaves } from './helpers.ts';
import { offers, registry, table, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'attack', range: 60, dice: 2, die: 6, damageType: 'fire', ...more } });
const SPELLS = [
  spell('missile', { form: 'darts', count: 3, dice: 1, die: 4, flat: 1, damageType: 'force' }),
  spell('ray'), spell('ember', { level: 0 }), spell('chill', { form: 'save', save: 'con' }),
  spell('burst', { form: 'area', shape: 'sphere', size: 5, save: 'dex' }),
  spell('shield', { form: 'ward', reach: 'self', time: 'reaction' }),
  spell('globe', { form: 'area', shape: 'sphere', size: 5, save: 'dex', lasts: 60, screens: 5, onAppear: false }),
  spell('field', { form: 'area', shape: 'sphere', size: 5, save: 'dex', lasts: 60, screens: 9, screensUnseen: true, onAppear: false }),
  spell('wall', { form: 'wall', barrier: true, lasts: 600, length: 25, tall: 10 }),
];
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const reports = (match: Match, id: string, report: string): any[] => ((match.experience(id).reports as Record<string, any[]>)[report] ?? []).map((r) => r.fields);

/** `b` acts first, and `a` six squares off is the caster. */
const duel = (b: Partial<Who> = {}, a: Partial<Who> = {}, more: Table = {}): Match => table([
  { id: 'b', side: 'blue', at: [7, 2], knows: ['shield', 'globe', 'field', 'wall'], ...b, fields: { castsAs: 17, ...b.fields } },
  { id: 'a', side: 'red', at: [1, 2], knows: ['missile', 'ray', 'ember', 'chill', 'burst'], ...a, fields: { castsAs: 9, ...a.fields } },
], { rolls: Array(20).fill(3), ...more, entities: [...SPELLS, ...more.entities ?? []] });
/** `b` puts an area on itself, and ends its turn. */
const under = (area: string, a: Partial<Who> = {}, more: Table = {}) => {
  const match = duel({}, a, more);
  act(match, 'b', 'castAt', { spell: area, mark: 'b', slot: 1 });
  act(match, 'b', 'endTurn');
  return match;
};
const missile = (match: Match) => {
  act(match, 'a', 'cast', { spell: 'missile', slot: 1, target: 'b' });
  while (offers(match).includes('stopAiming')) act(match, 'a', 'stopAiming');
};

describe('a caster whose spell a ward stops', () => {
  it('is told so of a Shield, which stops that spell alone', () => {
    const match = duel();
    act(match, 'b', 'endTurn');
    missile(match);
    act(match, 'b', 'castWard', { spell: 'shield' });
    expect(value(match, 'b', 'hp')).toBe(22);
    expect(reports(match, 'a', 'stopped')).toEqual([{ target: 'b', spell: 'missile', level: 1, whole: false, at: 1 }]);
    expect(reports(match, 'a', 'nothing')).toEqual([]);
    // It is the caster's to know.
    expect(reports(match, 'b', 'stopped')).toEqual([]);
  });

  it('is told nothing where the darts land', () => {
    const match = duel({ knows: [] });
    act(match, 'b', 'endTurn');
    missile(match);
    expect(value(match, 'b', 'hp')).toBeLessThan(22);
    expect([reports(match, 'a', 'stopped'), reports(match, 'a', 'nothing')]).toEqual([[], []]);
  });

  it('is told of an area that screens spells out, which stops others too, by a ray, a save or an area', () => {
    for (const [name, intent, aim] of [['ray', 'cast', { target: 'b' }], ['chill', 'cast', { target: 'b' }], ['burst', 'castAt', { mark: 'b' }]] as const) {
      const match = under('globe');
      act(match, 'a', intent, { spell: name, slot: 2, ...aim });
      expect(value(match, 'b', 'hp')).toBe(22);
      expect(reports(match, 'a', 'stopped'), name).toEqual([{ target: 'b', spell: name, level: 2, whole: true, at: 1 }]);
    }
  });

  it('is told by an unseen ward that nothing happened, and by a save that it seems to have been made', () => {
    const ray = under('field');
    act(ray, 'a', 'cast', { spell: 'ray', slot: 1, target: 'b' });
    expect(value(ray, 'b', 'hp')).toBe(22);
    expect([reports(ray, 'a', 'stopped'), reports(ray, 'a', 'nothing')]).toEqual([[], [{ target: 'b', spell: 'ray', at: 1 }]]);
    for (const [name, intent, aim] of [['chill', 'cast', { target: 'b' }], ['burst', 'castAt', { mark: 'b' }]] as const) {
      const match = under('field');
      act(match, 'a', intent, { spell: name, slot: 1, ...aim });
      expect(value(match, 'b', 'hp')).toBe(22);
      expect([reports(match, 'a', 'stopped'), reports(match, 'a', 'nothing')], name).toEqual([[], []]);
    }
  });

  it('is told of no ward on one it doesn’t see', () => {
    const match = under('globe', { has: 'blinded', by: 'b' });
    act(match, 'a', 'cast', { spell: 'ray', slot: 1, target: 'b' });
    expect([reports(match, 'a', 'stopped'), reports(match, 'a', 'nothing')]).toEqual([[], [{ target: 'b', spell: 'ray', at: 1 }]]);
  });

  it('is told where a wall of force is, and nothing beside', () => {
    const match = duel();
    act(match, 'b', 'castWall', { spell: 'wall', at: { x: 4, y: 2, z: 0 }, up: 0 });
    act(match, 'b', 'runWall', { run: 'south', side: 1 });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 'ray', slot: 1, target: 'b' });
    expect(value(match, 'b', 'hp')).toBe(22);
    expect(reports(match, 'a', 'force')).toEqual([{ cells: [{ x: 4, y: 2, z: 0 }] }]);
    expect([reports(match, 'a', 'stopped'), reports(match, 'a', 'nothing')]).toEqual([[], []]);
  });

  it('is told of an item that takes its spell in, or turns it back', () => {
    for (const [fields, answer] of [[{ absorbs: 5 }, 'absorbSpell'], [{ turnsSpells: true }, 'turnSpell']] as const) {
      const match = duel({}, {}, {
        entities: [{ id: 'thing', kind: 'item', fields: { name: 'thing', ...fields } }], links: [{ rel: 'holds', from: 'b', to: 'thing' }],
        rolls: [20, 20, 2, 2, 1],
      });
      act(match, 'b', 'endTurn');
      act(match, 'a', 'cast', { spell: 'chill', slot: 1, target: 'b' });
      act(match, 'b', answer);
      expect(reports(match, 'a', 'stopped'), answer).toEqual([{ target: 'b', spell: 'chill', level: 1, whole: false, at: 1 }]);
    }
  });
});

describe('under the shipped behaviors', () => {
  const artillery = behaviorsFor(registry).byName.get('artillery')!;
  /** The spell a caster next casts on its turn, if it casts one. */
  const next = (match: Match) => {
    const seat = new UtilitySeat(artillery);
    for (let i = 0; i < 20; i++) {
      const decision = match.advance()!;
      const choice = seat.choose(match.request());
      const index = typeof choice === 'number' ? choice : choice.index;
      const { intent, params } = decision.options[index];
      if (['cast', 'castAt'].includes(intent)) return params.spell;
      if (intent === 'endTurn') return intent;
      match.submit(index, typeof choice === 'number' ? undefined : choice.values);
    }
    return undefined;
  };
  const pass = (match: Match) => { while (match.advance()!.agent !== 'a' || !offers(match).includes('endTurn')) act(match, 'b', 'endTurn'); };

  it('a caster chooses another spell once one is stopped by a Shield, and tries it again ten rounds later', () => {
    const match = duel({ fields: { hitDice: 30 } }, { knows: ['missile', 'ember'] });
    act(match, 'b', 'endTurn');
    expect(next(match)).toBe('missile');
    missile(match);
    act(match, 'b', 'castWard', { spell: 'shield' });
    act(match, 'a', 'endTurn');
    pass(match);
    expect(next(match)).toBe('ember');
    for (let round = 2; round < 11; round++) { act(match, 'a', 'endTurn'); pass(match); }
    expect(next(match)).toBe('missile');
  });

  it('and gives up on spells no higher than the one a barrier stopped', () => {
    // Its slots are all of level 1.
    const match = under('globe', { knows: ['ray', 'ember', 'missile'], fields: { castsAs: 2 } });
    expect(next(match)).toBe('missile');
    act(match, 'a', 'cast', { spell: 'ray', slot: 1, target: 'b' });
    act(match, 'a', 'endTurn');
    pass(match);
    expect(next(match)).toBe('endTurn');
  });
});
