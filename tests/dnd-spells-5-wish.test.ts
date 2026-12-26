// Wish and Simulacrum (SRD 5.2), with the dice given. Each test names the rule units it covers in the ledger by its
// title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { read, rollSaves } from './helpers.ts';
import { act, duel, fields, lost, passTurn, spellEntities, value } from './dnd-spells-5.ts';
import { inflict, offering, offers, rule } from './dnd-table.ts';

const state = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, path);
const high = (more: Record<string, unknown> = {}) => ({ at: [1, 2] as [number, number], fields: { castsAs: 17, ...more } });
/** `a` knows Wish and `spells`, and a catalogue offers what else is in the match, which a Wish may copy. */
const wisher = (spells: string[], rolls: number[] = [], b: Record<string, unknown> = {}, a: Record<string, unknown> = {}, more: Record<string, any> = {}) => {
  const offer = offering(more.entities ?? []);
  return duel(['wish', ...spells], rolls, { side: 'red', at: [3, 2], ...b }, { ...high(a) },
    { ...more, entities: [...(more.entities ?? []), ...offer.entities], links: [...(more.links ?? []), ...offer.links] });
};
/** Casts Wish for one of its uses: at `target`, or at the place `at`, where the use asks. */
const act9 = (match: Match, intent: string, { via, target, ...params }: Record<string, unknown> = {}) => {
  act(match, 'a', 'castWish', { slot: 9, pool: 'slot', ...(via ? { via } : {}) });
  act(match, 'a', intent, params);
  if (target) act(match, 'a', 'wishAt', { target });
};
/** 2d4 days of Strength 3, then the chance of losing Wish. */
const STRESS = [1, 1, 90];

describe('Wish', () => {
  it('duplicates a spell of level 8 or lower with none of its requirements', () => {
    const fireball = { id: 'blaze', kind: 'spell', fields: { name: 'blaze', level: 3, form: 'area', shape: 'sphere', size: 5, range: 150, save: 'dex', dice: 1, die: 6, damageType: 'fire', component: true, material: true } };
    const match = wisher([], [3, 1], { side: 'blue' }, {}, { entities: [fireball] });
    act9(match, 'wishSpell', { spell: 'blaze', target: 'b' });
    expect(lost(match, 'b')).toBe(3);
  });

  it('duplicates one that lasts, which takes its Concentration and runs out in its own time', () => {
    const veil = { id: 'veil', kind: 'spell', fields: { name: 'veil', level: 2, form: 'bestow', reach: 'self', acBonus: 2, concentration: true, lasts: 60 } };
    const match = wisher([], [], {}, {}, { entities: [veil] });
    const before = value(match, 'a', 'armorClass') as number;
    act9(match, 'wishSpell', { spell: 'veil', target: 'a' });
    expect([value(match, 'a', 'armorClass'), value(match, 'a', 'concentrating'), fields(match, 'a').stressed ?? false]).toEqual([before + 2, true, false]);
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(value(match, 'a', 'armorClass')).toBe(before);
  });

  it('duplicates a spell that raises a wall', () => {
    const match = wisher(['wall-of-force']);
    act9(match, 'wishPlace', { spell: 'wall-of-force', at: { x: 8, y: 2, z: 0 }, up: 0, variant: '' });
    act(match, 'a', 'runWall', { run: 'south', side: 1 });
    expect(state(match, "all.ongoing.exists(w, w.spell.id == 'wall-of-force' && w.placed && w.concentration)")).toBe(true);
  });

  it('duplicates a spell that brings a creature', () => {
    const match = wisher(['unseen-servant'], [], {}, {}, { blocks: spellEntities(['unseen-servant-stats']), links: [{ rel: 'calls', from: 'unseen-servant', to: 'unseen-servant-stats' }] });
    act9(match, 'wishPlace', { spell: 'unseen-servant', at: { x: 2, y: 3, z: 0 }, up: 0, variant: 'unseen-servant-stats' });
    expect(state(match, "all.ongoing.exists(w, w.spell.id == 'unseen-servant' && w.raises.size() == 1)")).toBe(true);
  });

  describe('duplicates a spell cast by an intent of its own', () => {
    /** Wishes for a spell and casts it with its own intent, if it has one to ask for. The caster knows Wish alone. */
    const copy = (spell: string, how: [string, Record<string, unknown>] | null, rolls: number[] = [], b: Record<string, unknown> = {}, a: Record<string, unknown> = {}, more: Record<string, any> = {}, before = (_: Match) => {}) => {
      const match = wisher([], rolls, b, a, { ...more, entities: [...spellEntities([spell, ...(more.also ?? [])]), ...(more.entities ?? [])] });
      before(match);
      act9(match, 'wishCasting', { spell });
      if (how) act(match, 'a', how[0], how[1]);
      return match;
    };
    /** The slots spent, whether an action is left, and whether anything is still lent. */
    const paid = (match: Match) => [fields(match, 'a').slotsSpent, fields(match, 'a').action, fields(match, 'a').wishCopy];
    const WISH = [{ 9: 1 }, 0, ''];

    it('Dimension Door, for the slot and action of the Wish alone', () => {
      const match = copy('dimension-door', ['castDoor', { to: { x: 12, y: 2, z: 0 } }]);
      expect([fields(match, 'a').pos, ...paid(match)]).toEqual([{ x: 12, y: 2, z: 0 }, ...WISH]);
    });

    it('Dispel Magic, on what lasts on a creature', () => {
      const veil = { id: 'veil', kind: 'spell', fields: { name: 'veil', level: 2, form: 'bestow', reach: 'self', acBonus: 2, lasts: 600 } };
      const match = copy('dispel-magic', ['castDispel', { target: 'a' }], [], {}, {}, { entities: [veil] }, (before) => {
        act9(before, 'wishSpell', { spell: 'veil', target: 'a' });
        expect(state(before, "all.ongoing.exists(w, w.spell.id == 'veil')")).toBe(true);
        rule(before, 'a', 'longRest');
        passTurn(before, 'a');
        passTurn(before, 'b');
      });
      expect(state(match, "all.ongoing.exists(w, w.spell.id == 'veil')")).toBe(false);
    });

    it('Shield, on the caster until its next turn', () => {
      const match = copy('shield', null);
      expect([value(match, 'a', 'armorClass'), ...paid(match)]).toEqual([15, ...WISH]);
    });

    it('Feather Fall, which slows only what is falling as the Wish is made', () => {
      const match = copy('feather-fall', null, [4], { at: [6, 2, 3], fields: { flySpeed: 30, hold: 'flying' } });
      expect(state(match, "all.ongoing.exists(w, w.spell.id == 'feather-fall')")).toBe(false);
      inflict(match, 'b', 'incapacitated');
      expect([fields(match, 'b').pos.z, lost(match, 'b'), ...paid(match)]).toEqual([0, 4, ...WISH]);
    });

    it('Revivify and Raise Dead, on a body the caster can touch', () => {
      for (const spell of ['revivify', 'raise-dead']) {
        const match = copy(spell, ['castRevive', { body: 'b' }], [], { at: [2, 2], side: 'red', fields: { hp: 0, dead: true, defeated: true } });
        act(match, 'b', 'comeBack');
        expect([fields(match, 'b').dead, fields(match, 'b').hp, ...paid(match)]).toEqual([false, 1, ...WISH]);
      }
    });

    it('Enlarge/Reduce, whose way is asked for as it is cast', () => {
      const match = copy('enlarge-reduce', ['castResize', { target: 'a', option: 'enlarge-reduce-enlarge' }], [], {}, {}, { also: ['enlarge-reduce-enlarge', 'enlarge-reduce-reduce'] });
      expect([value(match, 'a', 'curSize'), value(match, 'a', 'concentrating'), ...paid(match)]).toEqual(['large', true, ...WISH]);
    });

    it('Tiny Hut and Tsunami, with none of their casting time', () => {
      const hut = copy('tiny-hut', ['raiseHut', {}]);
      expect([state(hut, "all.ongoing.exists(w, w.spell.id == 'tiny-hut' && !w.casting && w.placed)"), ...paid(hut)]).toEqual([true, ...WISH]);
      const wave = copy('tsunami', ['raiseTsunami', { way: 'east', cells: 5 }]);
      expect([state(wave, "all.ongoing.exists(w, w.spell.id == 'tsunami' && !w.casting && w.surge > 0)"), ...paid(wave)]).toEqual([true, ...WISH]);
    });

    it('what the GM rules, such as Teleport and Sending, before the turn ends', () => {
      const gone = copy('teleport', ['holdCasting', {}], [50], { side: 'blue', at: [9, 2] });
      expect(fields(gone, 'a').wishCopy).toBe('teleport');
      rule(gone, 'a', 'teleport', { via: 'wish', spell: 'teleport', slot: 7, pool: 'item', known: 'permanentCircle' });
      act(gone, 'a', 'stopAiming');
      expect([fields(gone, 'a').plane, ...paid(gone)]).toEqual(['away', ...WISH]);
      const sent = copy('sending', ['holdCasting', {}]);
      rule(sent, 'a', 'send', { via: 'wish', target: 'b' });
      expect(paid(sent)).toEqual(WISH);
    });

    it('which may be held until the turn ends, and no longer', () => {
      const match = copy('dimension-door', ['holdCasting', {}]);
      expect(offers(match)).toContain('castDoor');
      passTurn(match, 'a');
      expect(fields(match, 'a').wishCopy).toBe('');
      passTurn(match, 'b');
      expect(offers(match)).not.toContain('castDoor');
    });

    it('but not a Counterspell or a smite, which have nothing to answer', () => {
      const match = wisher([], [], {}, {}, { entities: spellEntities(['counterspell', 'divine-smite', 'dimension-door', 'meteor-swarm']) });
      act(match, 'a', 'castWish', { slot: 9, pool: 'slot' });
      expect(match.request().options.filter((o) => ['wishSpell', 'wishPlace', 'wishCasting'].includes(o.intent)).map((o) => o.params.spell)).toEqual(expect.not.arrayContaining(['counterspell', 'divine-smite', 'meteor-swarm']));
      expect(match.request().options.filter((o) => o.intent === 'wishCasting').map((o) => o.params.spell)).toEqual(['dimension-door']);
    });

    it('at no cost to a caster worn by the stress of an earlier Wish', () => {
      const match = copy('dimension-door', ['castDoor', { to: { x: 12, y: 2, z: 0 } }], [], {}, { stressed: true });
      expect(lost(match, 'a')).toBe(0);
    });
  });

  it('restores all Hit Points to those it is wished on, and ends what Greater Restoration ends', () => {
    const match = wisher([], STRESS, { fields: { hp: 3, exhaustion: 2 }, has: 'charmed' });
    act9(match, 'wishHealth');
    expect([lost(match, 'b'), fields(match, 'b').exhaustion, value(match, 'b', 'conditions')]).toEqual([0, 0, []]);
  });

  it('grants up to ten creatures a permanent Resistance', () => {
    const match = wisher([], STRESS);
    act9(match, 'wishResist', { harm: 'fire' });
    expect(value(match, 'b', "resisting['fire']")).toBe(true);
  });

  it('grants up to ten creatures immunity to one spell for 8 hours', () => {
    const zap = { id: 'zap', kind: 'spell', fields: { name: 'zap', level: 1, form: 'darts', range: 60, dice: 1, die: 4, count: 1, damageType: 'force' } };
    const match = wisher([], STRESS, {}, {}, { entities: [zap] });
    act9(match, 'wishImmunity');
    act(match, 'a', 'wishAgainst', { against: 'zap' });
    expect(fields(match, 'b').wishWard).toEqual(['zap']);
    rule(match, 'b', 'advanceTime', { seconds: 28800 });
    expect(fields(match, 'b').wishWard).toEqual([]);
  });

  it('costs 1d10 Necrotic damage for each level of each spell cast after a use that copies nothing', () => {
    const hold = { id: 'guise', kind: 'spell', fields: { name: 'guise', level: 2, form: 'bestow', reach: 'self' } };
    const match = duel(['wish'], [...STRESS, 4, 5], { side: 'red', at: [3, 2] }, { ...high(), knows: ['wish', 'guise'] }, { entities: [hold] });
    act9(match, 'wishResist', { harm: 'fire' });
    expect(lost(match, 'a')).toBe(0);
    passTurn(match, 'a');
    passTurn(match, 'b');
    act(match, 'a', 'cast', { spell: 'guise', target: 'a', slot: 2 });
    expect(lost(match, 'a')).toBe(9);
  });

  it('leaves its caster with Strength 3 for 2d4 days, which resting halves', () => {
    const match = wisher([], STRESS);
    act9(match, 'wishResist', { harm: 'fire' });
    expect([value(match, 'a', "curAbility['str']"), fields(match, 'a').withered]).toEqual([3, 172800]);
    rule(match, 'a', 'advanceTime', { seconds: 172800 });
    expect(value(match, 'a', "curAbility['str']")).toBe(16);
  });

  it('may be lost for good, on a 33 percent chance', () => {
    const match = wisher([], [1, 1, 33]);
    act9(match, 'wishResist', { harm: 'fire' });
    expect(value(match, 'a', "knows.exists(s, s.id == 'wish')")).toBe(false);
  });

  it('is lost from what a character prepared and learned too, so that it stays a legal one', () => {
    const match = wisher([], [1, 1, 33], {}, { preparedBy: { wizard: ['wish'] }, learnedBy: { wizard: ['wish'] } });
    act9(match, 'wishResist', { harm: 'fire' });
    expect([fields(match, 'a').preparedBy, fields(match, 'a').learnedBy]).toEqual([{ wizard: [] }, { wizard: [] }]);
  });
});

describe('Simulacrum', () => {
  const made = () => {
    const match = duel(['simulacrum'], [], { side: 'blue', at: [2, 2], fields: { statBlock: ['guard-stats'] } }, high(), {
      blocks: spellEntities(['guard-stats']), entities: [{ id: 'ruby', kind: 'item', fields: { name: 'ruby', componentFor: 'simulacrum' } }],
      links: [{ rel: 'holds', from: 'a', to: 'ruby' }],
    });
    const make = () => rule(match, 'a', 'makeSimulacrum', { via: '', spell: 'simulacrum', slot: 7, pool: 'slot', original: 'b', x: 1, y: 3 });
    make();
    rollSaves(match);
    const id = Object.keys(match.state.entities).find((key) => key.startsWith('creature'))!;
    return { match, id, make };
  };
  it('makes a Construct double with half the Hit Point maximum from a Beast or Humanoid', () => {
    const { match, id } = made();
    expect([value(match, id, 'ownCreatureType'), value(match, id, 'hpMax'), value(match, 'b', 'hpMax')]).toEqual(['construct', 5, 11]);
  });

  it('is on the side of its caster, acts on its turn and cannot cast', () => {
    const { match, id } = made();
    expect([value(match, id, 'side'), value(match, id, 'muted'), fields(match, id).initiative]).toEqual(['red', true, fields(match, 'a').initiative]);
  });

  it('cannot rest, and is repaired only during its caster\'s Long Rest', () => {
    const { match, id } = made();
    rule(match, id, 'hurt', { amount: 3, damageType: 'fire' });
    rule(match, 'a', 'repairSimulacrum', { twin: id, points: 3 });
    expect([value(match, id, 'noRestRecovery'), lost(match, id)]).toEqual([true, 3]);
  });

  it('melts at 0 Hit Points', () => {
    const { match, id } = made();
    rule(match, id, 'hurt', { amount: 5, damageType: 'fire' });
    rollSaves(match);
    expect(fields(match, id).dead).toBe(true);
    expect(state(match, 'all.creature.size()')).toBe(3);
  });
});

describe('a casting intent of spells-5 and the sources of a class', () => {
  it('casts with the ability of the source it is cast from, for the Wish and for what it copies', () => {
    const sear = { id: 'sear', kind: 'spell', fields: { name: 'sear', level: 1, form: 'save', save: 'dex', range: 60, dice: 1, die: 6, damageType: 'fire' } };
    // Proficiency Bonus 2: Wisdom 10 gives a save DC of 10, and Charisma 18 one of 14.
    const dcOf = (via: string) => {
      const match = duel(['wish'], [3, 15], { at: [3, 2] }, high({
        ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 18 },
        castingAs: { magicInitiateCleric: 'wis', magicInitiateWizard: 'cha' }, sourceClass: { magicInitiateCleric: 'cleric', magicInitiateWizard: 'wizard' },
        preparedBy: { magicInitiateCleric: ['wish'], magicInitiateWizard: ['wish'] },
      }), { entities: [sear, ...offering([sear]).entities], links: offering([sear]).links });
      act9(match, 'wishSpell', { spell: 'sear', via, target: 'b' });
      return match.log.filter((event: any) => event.t === 'signal' && event.name === 'save.rolled').map((event: any) => event.args.dc);
    };
    expect([dcOf('magicInitiateCleric'), dcOf('magicInitiateWizard')]).toEqual([[10], [14]]);
  });
});
