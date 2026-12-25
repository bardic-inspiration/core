// Position and movement: rules that depend on where a creature is, and what a module above may add to them, each
// added here as the monster it is for would add it (SRD 5.2, "Grappled", "Incorporeal Movement", "Earth Glide",
// "Swarm", "Hold Breath").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { fields, offers, rule, signals, table, value, type Who } from './dnd-table.ts';
import { choose, read, rollSaves } from './helpers.ts';

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const offered = (match: Match, intent: string) =>
  (match.advance(), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 1, die: 6, damageType: 'fire', ...more } });
const caster = (known: string[], more: Partial<Who> = {}): Who =>
  ({ id: 'a', knows: known, ...more, fields: { castsAs: 9, ...more.fields } });

describe('faults', () => {
  it('leaves the ability modifier out of Cleave for a creature with Two-Weapon Fighting too', () => {
    const match = table([
      { id: 'a', wields: ['greataxe'], fields: { mastered: ['greataxe'], feats: ['twoWeaponFighting'] } },
      { id: 'b', at: [2, 2], fields: { hitDice: 20 } },
      { id: 'c', at: [2, 3], side: 'b', fields: { hitDice: 20 } },
    ], { entities: [{ from: 'greataxe' }], rolls: [10, 6, 10, 5] });
    act(match, 'a', 'attack', { weapon: 'greataxe', target: 'b' });
    act(match, 'a', 'cleaveAttack', { weapon: 'greataxe', target: 'c' });
    expect(lost(match, 'c')).toBe(5);
  });

  it('counts an Unarmed Strike from within 5 feet of a dying creature as a Critical Hit', () => {
    const match = table([{ id: 'a' }, { id: 'b', fields: { hp: 0 }, has: 'unconscious' }], { rolls: [10, 10] });
    act(match, 'a', 'punch', { target: 'b' });
    expect(fields(match, 'b').failures).toBe(2);
  });

  it('ends the turn of a creature that dies on it', () => {
    const boom = spell('boom', { form: 'area', shape: 'sphere', size: 5, range: 60, dice: 8 });
    const match = table([caster(['boom'], { at: [1, 2], fields: { hp: 1, hitDice: 1 } }), { id: 'b', at: [9, 2] }], { entities: [boom], rolls: [6, 6, 6, 6, 6, 6, 6, 6, 3] });
    const own = offered(match, 'castAt').find((o) => o.spell === 'boom')!;
    act(match, 'a', 'castAt', own);
    expect(value(match, 'a', 'defeated')).toBe(true);
    expect(signals(match, 'turn.end').map((args) => args.actor)).toContain('a');
    expect(fields(match, 'a').acting).toBe(false);
  });

  it('no longer offers or counts a long casting once it is released', () => {
    const long = spell('call', { form: 'bestow', applies: 'invisible', castSeconds: 60, time: 'action', lasts: 0 });
    const match = table([{ id: 'a', side: 'red', knows: ['call'], fields: { castsAs: 9 } }, { id: 'b', side: 'blue', at: [6, 2] }], { entities: [long], initiative: [20, 1] });
    act(match, 'a', 'beginCast', { spell: 'call', slot: 1 });
    for (let i = 0; i < 60 && !offered(match, 'cast').length; i++) {
      const { seat } = match.advance()!;
      if (offered(match, 'keepCasting').length) act(match, seat, 'keepCasting');
      else act(match, seat, 'endTurn');
    }
    act(match, 'a', 'cast', { spell: 'call', target: 'a' });
    expect(read(match.registry, match.scenario, match.state, 'all.ongoing.filter(w, w.casting).size()')).toBe(0);
    expect(read(match.registry, match.scenario, match.state, 'game.ongoings')).toBe(0);
    expect(offers(match)).not.toContain('dismiss');
  });

  it('lets a creature sharing cells with one on another plane act and end its turn, on its feet', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: { plane: 'ethereal' } }, { id: 'b', at: [1, 2] }]);
    expect(offers(match)).toEqual(expect.arrayContaining(['endTurn', 'dodge']));
    act(match, 'a', 'endTurn');
    expect(value(match, 'a', 'prone')).toBe(false);
  });
});
