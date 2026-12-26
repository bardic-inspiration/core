// The Gameplay Toolbox's hazards, one unit of the coverage ledger at a time (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, offers, rule, signals, table, time, value, withModule, type Table, type Who } from './dnd-table.ts';

const from = (...ids: string[]) => ids.map((id) => ({ id, from: id }));
const holds = (who: string, ...to: string[]) => to.map((id) => ({ rel: 'holds', from: who, to: id }));
const conditions = (match: Match, id = 'a') => value(match, id, 'conditions') as string[];
const lost = (match: Match, id = 'a') => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const effects = (match: Match, id = 'a') => value(match, id, 'effects.map(e, e.id)') as string[];
const terrain = (match: Match, x: number, y: number, z = 0) => (match.state as any).ground?.[`${x},${y},${z}`]?.terrain;
/** The referee rules, and every save the rule asks for is rolled. */
const gm = (match: Match, id: string, intent: string, params: Record<string, unknown> = {}) => {
  rule(match, id, intent, params);
  rollSaves(match);
};
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const pass = (match: Match, seconds: number) => gm(match, 'a', 'advanceTime', { seconds });
const step = (match: Match, seat: string, x: number, y: number, z = 0) => act(match, seat, 'move', { mode: 'walk', to: { x, y, z } });
/** `a` and `b`, with 20 Hit Dice so that nothing here kills them: Constitution +1, Dexterity +2, Wisdom +1, no proficiency in Constitution. */
function pair(rolls: number[] = [], options: Table = {}, a: Partial<Who> = {}, b: Partial<Who> = {}): Match {
  return table([{ id: 'a', ...a, fields: { hitDice: 20, ...a.fields } }, { id: 'b', ...b, fields: { hitDice: 20, ...b.fields } }], { ...options, rolls });
}
const tox = (toxin: string, rolls: number[], options: Table = {}, a: Partial<Who> = {}) => {
  const match = pair(rolls, { ...options, entities: [{ from: toxin }, ...(options.entities ?? [])] }, a);
  gm(match, 'a', 'poison', { toxin });
  return match;
};

describe('poison', () => {
  it('takes its damage on a failed save, and half on a success where it says so', () => {
    expect(lost(tox('wyvern-poison', [2, 6, 6, 6, 6, 6, 6, 6]))).toBe(42);
    expect(lost(tox('wyvern-poison', [18, 6, 6, 6, 6, 6, 6, 6]))).toBe(21);
    expect(lost(tox('purple-worm-poison', [19, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]))).toBe(10);
    expect(lost(tox('serpent-venom', [10, 2, 2, 2]))).toBe(3);
  });

  it('gives the Poisoned condition for a set time on a failed save', () => {
    const match = tox('assassins-blood', [2, 7]);
    expect([lost(match), conditions(match)]).toEqual([7, ['poisoned']]);
    pass(match, 86399);
    expect(conditions(match)).toEqual(['poisoned']);
    pass(match, 1);
    expect(conditions(match)).toEqual([]);
    const saved = tox('assassins-blood', [20, 7]);
    expect([lost(saved), conditions(saved)]).toEqual([3, []]);
  });

  it('keeps a second condition while the creature is Poisoned in this way', () => {
    const match = tox('malice', [2]);
    expect(conditions(match).sort()).toEqual(['blinded', 'poisoned']);
    gm(match, 'a', 'cure', { condition: 'poisoned' });
    expect(conditions(match)).toEqual([]);
  });

  it('repeats the save at the end of each turn, and a success ends it', () => {
    const match = tox('crawler-mucus', [2, 2, 18]);
    expect(conditions(match).sort()).toEqual(['paralyzed', 'poisoned']);
    act(match, 'a', 'endTurn');
    expect(conditions(match).sort()).toEqual(['paralyzed', 'poisoned']);
    // Paralyzed, `a` has nothing to decide on its next turn, at whose end it saves again.
    act(match, 'b', 'endTurn');
    expect(conditions(match)).toEqual([]);
  });

  it('repeats the save at the start of each turn, taking damage on each failure until three successes', () => {
    const match = tox('burnt-othur-fumes', [2, 1, 1, 1, 2, 4, 18, 18, 18]);
    expect([lost(match), conditions(match)]).toEqual([3, []]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(lost(match)).toBe(7);
    for (let i = 0; i < 3; i++) {
      expect(effects(match).length).toBe(1);
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
    }
    expect([effects(match), lost(match)]).toEqual([[], 7]);
  });

  it('ends after seven successful saves, a day apart', () => {
    const match = tox('pale-tincture', [2, 4, ...Array(7).fill(18)]);
    for (let day = 0; day < 6; day++) pass(match, 86400);
    expect(conditions(match)).toEqual(['poisoned']);
    pass(match, 86400);
    expect(conditions(match)).toEqual([]);
  });

  it('can not heal what Pale Tincture dealt while the creature stays Poisoned', () => {
    const match = tox('pale-tincture', [2, 4, 3, 5]);
    pass(match, 86400);
    expect(lost(match)).toBe(4 + 5);
    gm(match, 'a', 'hurt', { amount: 2, damageType: 'force' });
    gm(match, 'a', 'mend', { amount: 100 });
    expect(lost(match)).toBe(9);
    gm(match, 'a', 'longRest');
    expect(lost(match)).toBe(9);
    gm(match, 'a', 'cure', { condition: 'poisoned' });
    gm(match, 'a', 'mend', { amount: 100 });
    expect(lost(match)).toBe(0);
  });

  it('adds a worse condition on a save failed by 5 or more', () => {
    // DC 13: a 7 with +1 is 8, five short; an 8 is four short.
    expect(conditions(tox('spiders-sting', [7])).sort()).toEqual(['poisoned', 'prone', 'unconscious']);
    expect(conditions(tox('spiders-sting', [8]))).toEqual(['poisoned']);
  });

  it('wakes a creature that poison put to sleep when it takes damage', () => {
    const match = tox('oil-of-taggit', [2]);
    expect(conditions(match)).toContain('unconscious');
    gm(match, 'a', 'hurt', { amount: 1, damageType: 'force' });
    expect(conditions(match).sort()).toEqual(['poisoned', 'prone']);
  });

  it('wakes a poisoned sleeper that another creature takes an action to shake', () => {
    const match = pair([2], { entities: [{ from: 'essence-of-ether' }] });
    gm(match, 'b', 'poison', { toxin: 'essence-of-ether' });
    gm(match, 'a', 'shakeAwake', { target: 'b' });
    expect([conditions(match, 'b').sort(), fields(match, 'a').action]).toEqual([['poisoned', 'prone'], 0]);
    const taggit = tox('oil-of-taggit', [2]);
    gm(taggit, 'b', 'shakeAwake', { target: 'a' });
    expect(conditions(taggit)).toContain('unconscious');
  });

  it('does nothing until midnight, and then forces the save', () => {
    const match = tox('midnight-tears', [18, ...Array(9).fill(2)]);
    expect([lost(match), conditions(match), signals(match, 'save.rolled').length]).toEqual([0, [], 0]);
    pass(match, 86399);
    expect(lost(match)).toBe(0);
    pass(match, 1);
    expect(lost(match)).toBe(9);
  });

  it('is neutralized by whatever ends the Poisoned condition before midnight', () => {
    const match = tox('midnight-tears', []);
    gm(match, 'a', 'cure', { condition: 'poisoned' });
    pass(match, 86400);
    expect([lost(match), effects(match)]).toEqual([0, []]);
  });

  it('halves Speed while Torpor lasts, for 4d6 hours', () => {
    const match = tox('torpor', [2, 1, 2, 3, 4]);
    expect(value(match, 'a', 'pace')).toBe(15);
    pass(match, 10 * 3600);
    expect(value(match, 'a', 'pace')).toBe(30);
  });

  it('stops the Poisoned from knowingly lying under Truth Serum', () => {
    const match = tox('truth-serum', [2]);
    gm(match, 'a', 'callFor', { dc: 5, other: '', near: true });
    act(match, 'a', 'skillCheck', { skill: 'deception' });
    expect(signals(match, 'check.rolled').at(-1)!.success).toBe(false);
  });

  it('swallows a whole dose in food or drink', () => {
    const match = pair([20, 7], { entities: from('assassins-blood-dose') });
    gm(match, 'a', 'swallow', { dose: 'assassins-blood-dose' });
    expect([lost(match), match.state.entities['assassins-blood-dose']]).toEqual([3, undefined]);
  });

  it('releases inhaled poison into a 5-foot Cube, which breath held does not stop', () => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [2, 2], fields: { hitDice: 20 } }, { id: 'c', at: [3, 2], fields: { hitDice: 20 } }], {
      entities: from('malice-dose'), links: holds('a', 'malice-dose'), rolls: [2],
    });
    gm(match, 'b', 'holdBreath');
    gm(match, 'a', 'releasePoison', { dose: 'malice-dose', at: { x: 2, y: 2, z: 0 } });
    expect([conditions(match, 'b').sort(), conditions(match, 'c'), fields(match, 'a').action]).toEqual([['blinded', 'poisoned'], [], 0]);
    expect(match.state.entities['malice-dose']).toBeUndefined();
  });

  it('leaves contact poison on an object until it is touched with bare skin', () => {
    const match = pair([2], { entities: [...from('crawler-mucus-dose'), { id: 'cup', kind: 'item', fields: { name: 'cup' } }], links: holds('a', 'crawler-mucus-dose') });
    gm(match, 'a', 'smear', { dose: 'crawler-mucus-dose', on: 'cup' });
    gm(match, 'b', 'touch', { item: 'cup' });
    expect(conditions(match, 'b').sort()).toEqual(['paralyzed', 'poisoned']);
    gm(match, 'a', 'touch', { item: 'cup' });
    expect(conditions(match)).toEqual([]);
  });

  it('washes contact poison off', () => {
    const match = pair([], { entities: [...from('crawler-mucus-dose'), { id: 'cup', kind: 'item', fields: { name: 'cup' } }], links: holds('a', 'crawler-mucus-dose') });
    gm(match, 'a', 'smear', { dose: 'crawler-mucus-dose', on: 'cup' });
    gm(match, 'a', 'washOff', { item: 'cup' });
    gm(match, 'b', 'touch', { item: 'cup' });
    expect(conditions(match, 'b')).toEqual([]);
  });

  it('coats a weapon with injury poison as a Bonus Action', () => {
    const match = pair([], { entities: from('serpent-venom-dose'), links: holds('a', 'serpent-venom-dose') }, { wields: ['club'] });
    gm(match, 'a', 'envenom', { dose: 'serpent-venom-dose', on: 'club' });
    expect([fields(match, 'a').bonus, value(match, 'a', 'effects.map(e, e.onWeapon)')]).toEqual([0, ['club']]);
  });

  it('subjects who takes Piercing or Slashing damage from a coated weapon, once', () => {
    const blade = { id: 'blade', kind: 'weapon', fields: { name: 'blade', dice: 1, die: 4, damageType: 'slashing' } };
    const match = pair([15, 1, 2, 3, 3, 3], { entities: [...from('serpent-venom-dose'), blade], links: holds('a', 'serpent-venom-dose') }, { wields: ['blade'] });
    gm(match, 'a', 'envenom', { dose: 'serpent-venom-dose', on: 'blade' });
    act(match, 'a', 'attack', { weapon: 'blade', target: 'b' });
    // 1 on the blade and 3 Strength, then 9 Poison on a failed save.
    expect([lost(match, 'b'), effects(match)]).toEqual([4 + 9, []]);
  });

  it('harvests one dose from a dead venomous creature, and no more', () => {
    const match = pair([1, 20], { entities: [...from('serpent-venom-dose'), { id: 'kit', kind: 'item', fields: { name: 'kit', tool: 'poisoners' } }], links: holds('a', 'kit') }, {}, {
      fields: { venom: ['serpent-venom'] },
    });
    gm(match, 'b', 'hurt', { amount: 1000, damageType: 'force' });
    gm(match, 'a', 'harvest', { from: 'b' });
    expect([time(match), value(match, 'a', "holds.filter(i, i.toxin.size() > 0).size()"), fields(match, 'b').harvested]).toEqual([60, 1, true]);
    gm(match, 'a', 'harvest', { from: 'b' });
    expect(value(match, 'a', "holds.filter(i, i.toxin.size() > 0).size()")).toBe(1);
  });

  it('exposes the harvester on a check failed by 5 or more', () => {
    for (const [roll, hurt] of [[15, 9], [16, 0]] as const) {
      const match = pair([1, roll, 2, 3, 3, 3], { entities: [...from('serpent-venom-dose'), { id: 'kit', kind: 'item', fields: { name: 'kit', tool: 'poisoners' } }], links: holds('a', 'kit') }, {}, {
        fields: { venom: ['serpent-venom'] },
      });
      gm(match, 'b', 'hurt', { amount: 1000, damageType: 'force' });
      gm(match, 'a', 'harvest', { from: 'b' });
      expect(lost(match)).toBe(hurt);
    }
  });
});

/** An id and an ill effect for a contagion of `a`, already past its incubation. */
function sick(plague: string, rolls: number[], options: Table = {}, a: Partial<Who> = {}, b: Partial<Who> = {}): Match {
  const match = pair(rolls, { ...options, entities: [{ from: plague }, ...(options.entities ?? [])] }, a, b);
  gm(match, 'a', 'expose', { plague });
  return match;
}
const day = 86400;

describe('contagion', () => {
  it('infects only the creature types it names, and no gnome with Cackle Fever', () => {
    for (const fields of [{ creatureType: 'undead' }, { tags: ['gnome'] }]) {
      const match = sick('cackle-fever', [], {}, { fields });
      expect([effects(match), signals(match, 'save.rolled')]).toEqual([[], []]);
    }
    expect(effects(sick('cackle-fever', [1, 2])).length).toBe(1);
    expect(effects(sick('sight-rot', [1], {}, { fields: { creatureType: 'beast' } })).length).toBe(1);
  });

  it('takes effect after an incubation of days', () => {
    const match = sick('cackle-fever', [1, 2]);
    pass(match, 2 * day - 1);
    expect(fields(match, 'a').exhaustion).toBe(0);
    pass(match, 1);
    expect(fields(match, 'a').exhaustion).toBe(1);
  });

  it('keeps its Exhaustion through Long Rests until the contagion ends', () => {
    const match = sick('cackle-fever', [1, 1, 1, 1]);
    pass(match, day);
    gm(match, 'a', 'longRest');
    expect(fields(match, 'a').exhaustion).toBe(1);
  });

  it('ends after three saves at the end of Long Rests, with a year of immunity', () => {
    const match = sick('cackle-fever', [1, 1, 18, 18, 18, 1]);
    pass(match, day);
    for (let i = 0; i < 3; i++) {
      gm(match, 'a', 'longRest');
      pass(match, 57600);
    }
    expect([fields(match, 'a').exhaustion, value(match, 'a', 'effects.filter(e, e.immunity).size()')]).toEqual([0, 1]);
    gm(match, 'a', 'expose', { plague: 'cackle-fever' });
    expect(signals(match, 'save.rolled').length).toBe(4);
    pass(match, 31536000);
    gm(match, 'a', 'expose', { plague: 'cackle-fever' });
    expect(signals(match, 'save.rolled').length).toBe(5);
  });

  it('sets off laughter on damage other than Psychic, which ends on a save', () => {
    const match = sick('cackle-fever', [1, 1, 2, 4]);
    pass(match, day);
    gm(match, 'a', 'hurt', { amount: 1, damageType: 'psychic' });
    expect(conditions(match)).toEqual([]);
    gm(match, 'a', 'hurt', { amount: 1, damageType: 'force' });
    expect([lost(match), conditions(match)]).toEqual([1 + 1 + 4, ['incapacitated']]);
  });

  it('ends the laughter on a save at a turn’s end, or by itself after a minute', () => {
    const match = sick('cackle-fever', [1, 1, 2, 4]);
    pass(match, day);
    gm(match, 'a', 'hurt', { amount: 1, damageType: 'force' });
    pass(match, 59);
    expect(conditions(match)).toEqual(['incapacitated']);
    pass(match, 1);
    expect(conditions(match)).toEqual([]);
  });

  it('spreads to a Humanoid that starts its turn within 10 feet', () => {
    const match = sick('cackle-fever', [1, 1, 2, 3]);
    pass(match, day);
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'effects.filter(e, e.plague.size() > 0 && !e.immunity).size()')).toBe(1);
  });

  it('protects a Humanoid for 24 hours from the one it saved against', () => {
    const match = sick('cackle-fever', [1, 1, 18]);
    pass(match, day);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect(signals(match, 'save.rolled').length).toBe(2);
    pass(match, day);
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect(signals(match, 'save.rolled').length).toBeGreaterThan(2);
  });

  it('infects who a carrier wounds', () => {
    const match = pair([15, 1, 1, 2], { entities: [{ from: 'sewer-plague' }] }, { wields: ['club'], fields: { bears: ['sewer-plague'] } });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(value(match, 'b', 'effects.filter(e, e.plague.size() > 0).size()')).toBe(1);
  });

  it('infects who comes into contact with filth', () => {
    expect(effects(sick('sewer-plague', [1, 2])).length).toBe(1);
  });

  it('halves what Hit Point Dice restore while Exhausted', () => {
    const match = sick('sewer-plague', [1, 1, 8], {}, { fields: { hp: 10 } });
    pass(match, day);
    gm(match, 'a', 'shortRest');
    act(match, 'a', 'spendHitDie');
    expect(fields(match, 'a').hp).toBe(10 + 4);
  });

  it('restores no Hit Points or Exhaustion on a Long Rest while Exhausted', () => {
    const match = sick('sewer-plague', [1, 1], {}, { fields: { hp: 10 } });
    pass(match, day);
    gm(match, 'a', 'longRest');
    expect([fields(match, 'a').hp, fields(match, 'a').exhaustion]).toEqual([10, 1]);
  });

  it('raises or lowers the Exhaustion by a save at each dawn', () => {
    const match = sick('sewer-plague', [1, 1, 2, 18]);
    pass(match, day);
    gm(match, 'a', 'dawn');
    expect(fields(match, 'a').exhaustion).toBe(2);
    gm(match, 'a', 'dawn');
    expect([fields(match, 'a').exhaustion, effects(match).length]).toEqual([1, 1]);
  });

  it('ends when the Exhaustion reaches 0', () => {
    const match = sick('sewer-plague', [1, 1, 18]);
    pass(match, day);
    gm(match, 'a', 'dawn');
    expect([fields(match, 'a').exhaustion, effects(match)]).toEqual([0, []]);
  });

  it('Blinds who fails the save against tainted water, until it ends', () => {
    const match = sick('sight-rot', [2]);
    expect(conditions(match)).toEqual(['blinded']);
    expect(conditions(sick('sight-rot', [18]))).toEqual([]);
  });

  it('is ended at once by magic such as Lesser Restoration', () => {
    const match = sick('sight-rot', [2]);
    gm(match, 'a', 'cureContagion');
    expect(effects(match)).toEqual([]);
  });

  it('is suppressed for 24 hours by ointment that an hour with a Herbalism Kit makes', () => {
    const kit = { id: 'kit', kind: 'item', fields: { name: 'kit', tool: 'herbalism' } };
    const match = sick('sight-rot', [2], { entities: [kit], links: holds('b', 'kit') }, {}, { fields: { toolTraining: ['herbalism'] } });
    gm(match, 'b', 'brewOintment');
    const dose = value(match, 'b', 'holds.filter(i, i.ointment)[0].id') as string;
    expect(time(match)).toBe(3600);
    gm(match, 'b', 'applyOintment', { dose, target: 'a' });
    expect(conditions(match)).toEqual([]);
    pass(match, day);
    expect(conditions(match)).toEqual(['blinded']);
  });

  it('ends once ointment has suppressed it for 72 hours', () => {
    const doses = ['x', 'y', 'z'].map((id) => ({ id, kind: 'item', fields: { name: id, ointment: true } }));
    const match = sick('sight-rot', [2], { entities: doses, links: holds('b', 'x', 'y', 'z') });
    for (const dose of ['x', 'y', 'z']) {
      gm(match, 'b', 'applyOintment', { dose, target: 'a' });
      pass(match, day);
    }
    expect(effects(match)).toEqual([]);
  });

  it('spreads by skin contact', () => {
    const match = sick('sight-rot', [2, 2]);
    gm(match, 'b', 'skinContact', { target: 'a' });
    expect(conditions(match, 'b')).toEqual(['blinded']);
  });

  it('gives Advantage against contagions for 24 hours after three days of recuperation', () => {
    const match = pair([18, 2, 18], { entities: [{ from: 'sight-rot' }] });
    gm(match, 'a', 'recuperate');
    expect(time(match)).toBe(3 * day);
    gm(match, 'a', 'expose', { plague: 'sight-rot' });
    expect(conditions(match)).toEqual([]);
  });
});

describe('a curse of Demonic Possession', () => {
  const beset = (rolls: number[], options: Table = {}) => {
    const match = pair(rolls, options);
    gm(match, 'a', 'beset', { gm: 'referee' });
    return match;
  };
  const attackAt = (match: Match) => gm(match, 'a', 'attackAt', { ac: 10 });

  it('possesses a creature that fails a DC 15 Charisma save', () => {
    expect(value(beset([2]), 'a', "effects.exists(e, e.curse == 'demonic')")).toBe(true);
    expect(effects(beset([18]))).toEqual([]);
  });

  it('gives the demon control on a 1 on a D20 Test', () => {
    const match = beset([2, 1]);
    attackAt(match);
    expect(fields(match, 'a').seat).toBe('referee');
  });

  it('gives back control on a DC 15 Charisma save at the end of a later turn', () => {
    const match = beset([2, 1, 2, 18]);
    attackAt(match);
    act(match, 'referee', 'endTurn');
    expect([fields(match, 'a').seat, signals(match, 'save.rolled').length]).toEqual(['referee', 1]);
    act(match, 'b', 'endTurn');
    act(match, 'referee', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'referee', 'endTurn');
    expect(fields(match, 'a').seat).toBe('a');
  });

  it('ends on a DC 15 Charisma save after a Long Rest', () => {
    const match = beset([2, 18]);
    gm(match, 'a', 'longRest');
    expect(value(match, 'a', "effects.exists(e, e.curse == 'demonic')")).toBe(false);
  });

  it('is ended by what removes a curse', () => {
    const match = beset([2, 1]);
    attackAt(match);
    gm(match, 'a', 'removeCurse');
    expect([effects(match), fields(match, 'a').seat]).toEqual([[], 'a']);
  });
});

describe('fear and stress', () => {
  it('repeats the save at the end of each turn of a Frightened creature', () => {
    const match = pair([2, 2, 18]);
    gm(match, 'a', 'frighten', { dc: 15, by: 'b' });
    act(match, 'a', 'endTurn');
    expect(conditions(match)).toEqual(['frightened']);
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect(conditions(match)).toEqual([]);
  });

  it('suppresses stress with Calm Emotions, and removes it with restoration', () => {
    const match = pair([1]);
    gm(match, 'a', 'strain', { kind: 'short', condition: 'stunned', abilities: ['str'] });
    expect(conditions(match)).toEqual(['stunned']);
    gm(match, 'a', 'calm', { seconds: 30 });
    expect(conditions(match)).toEqual([]);
    pass(match, 30);
    expect(conditions(match)).toEqual(['stunned']);
    gm(match, 'a', 'restore', { greater: false });
    expect(effects(match)).toEqual([]);
    const lasting = pair([]);
    gm(lasting, 'a', 'strain', { kind: 'indefinite', condition: 'none', abilities: ['str'] });
    gm(lasting, 'a', 'restore', { greater: false });
    expect(effects(lasting).length).toBe(1);
    gm(lasting, 'a', 'restore', { greater: true });
    expect(effects(lasting)).toEqual([]);
  });
});

const at = (x: number, y = 2, z = 0) => ({ x, y, z });
/** A trap from content over `cells`, with `a` one step west of the first. */
const trap = (from: string, fields: Record<string, unknown>, id = 't') => ({ id, from, fields });
/** `a` steps east from [1, 2] onto a trap at [2, 2]. */
function walk(kind: string, rolls: number[], fields: Record<string, unknown> = {}, options: Table = {}, a: Partial<Who> = {}): Match {
  const match = pair(rolls, { ...options, entities: [trap(kind, { cells: [[2, 2, 0]], area: [[2, 2, 0]], ...fields }), ...(options.entities ?? [])] }, { at: [1, 2], ...a }, { at: [9, 2] });
  step(match, 'a', 2, 2);
  return match;
}
const trapped = (match: Match) => match.state.entities.t.fields as Record<string, any>;
/** A floor with a 10-foot pit under [2, 0], on levels of rock. */
const PIT = { legend: { ' ': {}, '.': { terrain: 'rock' }, '-': {} }, rows: [['.. ..'], ['.....'], ['-----']], levels: 8 };
const pit = (kind: string, rolls: number[], a: Partial<Who> = {}, fields: Record<string, unknown> = {}) => {
  const match = pair(rolls, {
    space: PIT, entities: [trap(kind, { cells: [[2, 0, 2]], lid: [[2, 0, 1]], bottom: [[2, 0, 0]], lidded: [[1, 0, 0], [3, 0, 0]], ...fields })],
  }, { at: [1, 0, 2], ...a }, { at: [4, 0, 2] });
  return match;
};

describe('a trap', () => {
  it('goes off when its trigger happens, and is inert after', () => {
    const match = walk('collapsing-roof', [5, 5, 2]);
    expect([lost(match), trapped(match).armed, trapped(match).uses]).toEqual([10, false, 1]);
    step(match, 'a', 1, 2);
    step(match, 'a', 2, 2);
    expect(lost(match)).toBe(10);
  });

  it('makes each creature in its area save against its damage, rolled once', () => {
    const match = walk('collapsing-roof', [5, 6, 2], { area: [[2, 2, 0], [2, 3, 0]] });
    expect(signals(match, 'save.rolled').length).toBe(1);
    const two = table([{ id: 'a', at: [1, 2], fields: { hitDice: 20 } }, { id: 'b', at: [2, 3], fields: { hitDice: 20 } }], {
      entities: [trap('collapsing-roof', { cells: [[2, 2, 0]], area: [[2, 2, 0], [2, 3, 0]] })], rolls: [5, 6, 2, 18],
    });
    step(two, 'a', 2, 2);
    expect([lost(two, 'a'), lost(two, 'b')]).toEqual([11, 5]);
  });

  it('leaves rubble that is Difficult Terrain', () => {
    const match = walk('collapsing-roof', [1, 1, 2]);
    expect(terrain(match, 2, 2)).toBe('difficult');
  });

  it('lasts as long as it says, as a net does until escaped', () => {
    const match = walk('falling-net', [2, 1]);
    expect(conditions(match)).toEqual(['restrained']);
    pass(match, 3600);
    expect(conditions(match)).toEqual(['restrained']);
  });

  it('frees who makes the Athletics check against its Net', () => {
    const match = walk('falling-net', [2, 18]);
    act(match, 'a', 'escape', { who: 'a' });
    expect(conditions(match)).toEqual([]);
  });

  it('frees who is in a Net brought to 0 Hit Points', () => {
    const match = walk('falling-net', [2]);
    gm(match, 'a', 'damageNet', { amount: 100, damageType: 'bludgeoning' });
    expect(conditions(match)).toEqual(['restrained']);
    gm(match, 'a', 'damageNet', { amount: 5, damageType: 'slashing' });
    expect(conditions(match)).toEqual([]);
  });

  it('catches nothing Huge or larger in a Net', () => {
    const match = pair([], { entities: [trap('falling-net', { cells: [[4, 2, 0]] })] }, { at: [0, 0], fields: { size: 'huge' } }, { at: [12, 2] });
    step(match, 'a', 1, 0);
    step(match, 'a', 2, 0);
    expect([conditions(match), trapped(match).uses]).toEqual([[], 1]);
  });

  it('is set with Thieves’ Tools, a Net, ten minutes and a DC 13 check', () => {
    const things = [{ id: 'picks', kind: 'item', fields: { name: 'picks', tool: 'thieves' } }, { id: 'mesh', kind: 'item', fields: { name: 'mesh', restrains: true } }];
    const match = pair([11], { entities: things, links: holds('a', 'picks', 'mesh') });
    gm(match, 'a', 'setNetTrap', { net: 'mesh', at: at(2) });
    expect([time(match), value(match, 'a', 'holds.size()'), Object.values(match.state.entities).filter((e) => e.kind === 'trap').length]).toEqual([600, 1, 1]);
  });

  it('is found by a Search action and a check, which tells nothing of what it misses', () => {
    const match = pair([2, 18], { entities: [trap('collapsing-roof', { cells: [[2, 2, 0]] })] });
    gm(match, 'a', 'examine', { trap: 't', part: 'trigger' });
    expect([trapped(match).found, fields(match, 'a').action]).toEqual([[], 0]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    gm(match, 'a', 'examine', { trap: 't', part: 'trigger' });
    expect(trapped(match).found).toEqual(['a:trigger']);
  });

  it('has a trip wire that, once found, is avoided or cut with no check', () => {
    const match = walk('collapsing-roof', [], { found: ['a:trigger'] });
    expect([lost(match), trapped(match).armed]).toEqual([0, true]);
    gm(match, 'a', 'disarm', { trap: 't', way: 'cut' });
    expect(trapped(match).defused).toBe(true);
  });

  it('shows its magical aura to Detect Magic', () => {
    const match = pair([], { entities: [trap('fire-casting-statue', { cells: [[5, 2, 0]] })] });
    gm(match, 'a', 'detectMagic');
    expect(trapped(match).found).toEqual(['a:aura']);
  });

  it('resets at the start of the next turn, and burns again who starts a turn on the plate', () => {
    const match = walk('fire-casting-statue', [3, 3, 2, 4, 4, 2]);
    expect(lost(match)).toBe(6);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(lost(match)).toBe(14);
  });

  it('is disarmed by defacing a found glyph with a sharp tool, as an action', () => {
    const knife = { id: 'knife', kind: 'item', fields: { name: 'knife', sharp: true } };
    const match = pair([18, 18], { entities: [trap('fire-casting-statue', { cells: [[2, 2, 0]] }), knife], links: holds('a', 'knife') }, {}, { at: [9, 2] });
    gm(match, 'a', 'disarm', { trap: 't', way: 'deface' });
    expect(trapped(match).defused).toBe(false);
    gm(match, 'a', 'examine', { trap: 't', part: 'glyph' });
    gm(match, 'a', 'disarm', { trap: 't', way: 'deface' });
    // Finding the glyph took this turn's action.
    expect(trapped(match).defused).toBe(false);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    gm(match, 'a', 'disarm', { trap: 't', way: 'deface' });
    expect(trapped(match).defused).toBe(true);
  });

  it('takes one spike at a time from a bundle of Iron Spikes', () => {
    const bundle = { id: 'iron', from: 'iron-spikes' };
    const match = pair([], { entities: [trap('poisoned-darts', { cells: [[2, 2, 0]], area: [[2, 2, 0]], found: ['a:trigger'] }), bundle], links: holds('a', 'iron') }, { at: [1, 2] }, { at: [9, 2] });
    gm(match, 'a', 'disarm', { trap: 't', way: 'wedge' });
    step(match, 'a', 2, 2);
    expect((match.state.entities.iron.fields as any).bundle).toBe(9);
  });

  it('is kept from triggering by a spike wedged under its plate', () => {
    const spike = { id: 'iron', from: 'iron-spike' };
    const match = pair([], { entities: [trap('poisoned-darts', { cells: [[2, 2, 0]], area: [[2, 2, 0]], found: ['a:trigger'] }), spike], links: holds('a', 'iron') }, { at: [1, 2] }, { at: [9, 2] });
    gm(match, 'a', 'disarm', { trap: 't', way: 'wedge' });
    step(match, 'a', 2, 2);
    expect([lost(match), match.state.entities.iron]).toEqual([0, undefined]);
  });

  it('shoots 1d3 darts, each dealing Poison damage, at most three times', () => {
    const match = walk('poisoned-darts', [2, 2, 3, 4], {});
    expect(lost(match)).toBe(7);
    expect(trapped(match).uses).toBe(1);
    const spent = walk('poisoned-darts', [], { uses: 3 });
    expect(lost(spent)).toBe(0);
  });

  it('fires no darts once all its holes are plugged', () => {
    const match = pair([], { entities: [trap('poisoned-darts', { cells: [[2, 2, 0]], area: [[2, 2, 0]], found: ['a:holes'] })] }, { at: [1, 2] }, { at: [9, 2] });
    gm(match, 'a', 'disarm', { trap: 't', way: 'plug' });
    step(match, 'a', 2, 2);
    expect(lost(match)).toBe(0);
  });

  it('springs a needle from a lock opened without its key, and not with it or by Knock', () => {
    const key = { id: 'key', kind: 'item', fields: { name: 'key' } };
    const needle = (rolls: number[], open: Record<string, unknown>, held: boolean) => {
      const match = pair(rolls, { entities: [trap('poisoned-needle', { key: 'key', cells: [[2, 2, 0]] }), key], links: held ? holds('a', 'key') : [] });
      gm(match, 'a', 'openLock', { trap: 't', magically: false, ...open });
      return match;
    };
    const stung = needle([2, 6], {}, false);
    expect([lost(stung), conditions(stung)]).toEqual([6, ['poisoned']]);
    pass(stung, 3600);
    expect(conditions(stung)).toEqual([]);
    expect(lost(needle([18, 6], {}, false))).toBe(3);
    expect(lost(needle([], { magically: true }, false))).toBe(0);
    expect(lost(needle([], {}, true))).toBe(0);
  });

  it('is disarmed by a DC 15 Sleight of Hand check, and triggered by failing it', () => {
    for (const [roll, hurt] of [[18, 0], [2, 6]] as const) {
      const match = pair([roll, 2, 6], { entities: [trap('poisoned-needle', { found: ['a:trigger'] })] });
      gm(match, 'a', 'disarm', { trap: 't', way: 'pick' });
      expect([lost(match), trapped(match).defused]).toEqual([hurt, hurt === 0]);
    }
  });

  it('opens a pit’s lid under a creature, which falls and takes the fall’s damage', () => {
    const match = pit('hidden-pit', [4]);
    step(match, 'a', 2, 0, 2);
    expect([fields(match, 'a').pos.z, lost(match), terrain(match, 2, 0, 1)]).toEqual([0, 4, 'open']);
  });

  it('adds Piercing damage from spikes to the fall’s', () => {
    const match = pit('spiked-pit', [4, 3, 5]);
    step(match, 'a', 2, 0, 2);
    expect(lost(match)).toBe(4 + 8);
  });

  it('has smooth walls that need a Climb Speed, climbing gear or magic', () => {
    const match = pit('hidden-pit', [4]);
    step(match, 'a', 2, 0, 2);
    expect((match.state as any).ground['1,0,0'].grip).toBe('none');
  });

  it('stays shut while Arcane Lock holds its lid', () => {
    const match = pit('hidden-pit', []);
    gm(match, 'a', 'holdShut', { trap: 't' });
    step(match, 'a', 2, 0, 2);
    expect([fields(match, 'a').pos.z, lost(match)]).toEqual([2, 0]);
  });
});

/** A stone released by `a`, rolling east from [4, 2] along a hall 16 squares long. */
const stone = (rolls: number[], fields: Record<string, unknown> = {}, b: Partial<Who> = {}, others: Record<string, unknown>[] = []) => {
  const match = pair(rolls, {
    entities: [trap('rolling-stone', { cells: [[2, 2, 0]], start: [4, 1, 0], body: 'orb', ...fields }), { id: 'orb', from: 'stone-orb' }, ...others],
  }, { at: [1, 2] }, { at: [12, 1], ...b });
  step(match, 'a', 2, 2);
  return match;
};
const orb = (match: Match) => trapped(match).at as { x: number; y: number };

describe('a rolling stone', () => {
  it('rolls Initiative with +8 and moves 60 feet on its own turn', () => {
    const match = stone([10, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect([trapped(match).initiative, orb(match).x]).toEqual([18, 4]);
    // Lower than `a`'s 20 and higher than `b`'s 1, so it goes before `b`: 60 feet, to where the hall ends.
    act(match, 'a', 'endTurn');
    expect([orb(match).x, trapped(match).moved]).toEqual([14, 1]);
  });

  it('turns only where a passage curves, and stops at a wall', () => {
    const match = stone([1], { bends: [[6, 1, 0]], turns: [[0, 1, 0]], initiativeBonus: -20 });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([orb(match), trapped(match).rolling]).toEqual([{ x: 6, y: 3, z: 0 }, false]);
  });

  it('strikes who it meets, once a turn, and knocks them Prone', () => {
    const match = stone([1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], { initiativeBonus: -20 });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([lost(match, 'b'), conditions(match, 'b')]).toEqual([10, ['prone']]);
  });

  it('makes its space Difficult Terrain to creatures that move through it', () => {
    const match = stone([10]);
    expect((match.state as any).ground['4,1,0'].hindering).toBe(true);
    // Five feet on to the lid, then ten into the stone's space.
    step(match, 'a', 3, 2);
    step(match, 'a', 4, 2);
    expect(fields(match, 'a').movement).toBe(30 - 5 - 5 - 10);
  });

  it('is a Large object with AC 17, 100 Hit Points, a Damage Threshold of 10 and immunities', () => {
    const match = stone([10]);
    gm(match, 'a', 'strikeStone', { stone: 'orb', amount: 9, damageType: 'slashing' });
    gm(match, 'a', 'strikeStone', { stone: 'orb', amount: 50, damageType: 'poison' });
    expect(match.state.entities.orb.fields.hp).toBe(100);
    gm(match, 'a', 'strikeStone', { stone: 'orb', amount: 100, damageType: 'force' });
    expect(match.state.entities.orb).toBeUndefined();
  });

  it('is slowed 15 feet by an action and a DC 20 Athletics check, and stops at 0', () => {
    const match = stone([10, 16], { speed: 15 }, {}, []);
    gm(match, 'a', 'slowStone', { trap: 't' });
    expect([trapped(match).pace, trapped(match).rolling]).toEqual([-1, true]);
    const strong = pair([10, 20], { entities: [trap('rolling-stone', { cells: [[2, 2, 0]], start: [4, 1, 0], speed: 15 })] }, { at: [1, 2], fields: { ability: { str: 20, dex: 14, con: 12, int: 10, wis: 13, cha: 8 }, skills: ['athletics'] } }, { at: [12, 1] });
    step(strong, 'a', 2, 2);
    gm(strong, 'a', 'slowStone', { trap: 't' });
    expect([trapped(strong).pace, trapped(strong).rolling]).toEqual([0, false]);
  });
});

const zone = (form: string, fields: Record<string, unknown> = {}, id = 'z') => ({ id, kind: 'zone', fields: { name: id, form, ...fields } });
/** `a` in a zone of weather covering everything, unless given cells. */
const weather = (forms: string[], rolls: number[] = [], options: Table = {}, a: Partial<Who> = {}, b: Partial<Who> = {}) =>
  pair(rolls, { ...options, entities: [...forms.map((form) => zone(form, {}, form)), ...(options.entities ?? [])] }, a, b);
const exhaustion = (match: Match) => fields(match, 'a').exhaustion as number;

describe('water and weather', () => {
  it('takes a DC 10 save each hour of deep water from whoever has no Swim Speed', () => {
    const match = pair([2]);
    gm(match, 'a', 'swimHour');
    expect(exhaustion(match)).toBe(1);
    const fish = pair([], {}, { fields: { swimSpeed: 30 } });
    gm(fish, 'a', 'swimHour');
    expect([exhaustion(fish), signals(fish, 'save.rolled')]).toEqual([0, []]);
  });

  it('takes a DC 10 save against extreme cold, which Resistance or Immunity passes', () => {
    const match = pair([2]);
    gm(match, 'a', 'endureCold', { dc: 10 });
    expect(exhaustion(match)).toBe(1);
    for (const field of ['resists', 'immune']) {
      const hardy = pair([], {}, { fields: { [field]: ['cold'] } });
      gm(hardy, 'a', 'endureCold', { dc: 10 });
      expect([exhaustion(hardy), signals(hardy, 'save.rolled')]).toEqual([0, []]);
    }
  });

  it('takes a save against extreme heat whose DC rises by 1 each hour', () => {
    const match = pair([2, 2]);
    gm(match, 'a', 'heatHour');
    gm(match, 'a', 'heatHour');
    expect([signals(match, 'save.rolled').map((s) => s.dc), exhaustion(match)]).toEqual([[5, 6], 2]);
    gm(match, 'a', 'cool');
    expect(fields(match, 'a').heatHours).toBe(0);
  });

  it('gives Disadvantage on the heat save in Medium or Heavy armor', () => {
    const mail = { id: 'mail', kind: 'armor', fields: { name: 'mail', category: 'heavy', ac: 16 } };
    const match = pair([18, 1], { entities: [mail], links: [{ rel: 'dons', from: 'a', to: 'mail' }] });
    gm(match, 'a', 'heatHour');
    expect(exhaustion(match)).toBe(1);
  });

  it('passes the heat save with Resistance or Immunity to Fire', () => {
    for (const field of ['resists', 'immune']) {
      const match = pair([], {}, { fields: { [field]: ['fire'] } });
      gm(match, 'a', 'heatHour');
      expect([exhaustion(match), signals(match, 'save.rolled')]).toEqual([0, []]);
    }
  });

  it('does nothing in frigid water for minutes equal to Constitution', () => {
    const soaked = pair([], { entities: [zone('frigidWater', { cells: [[1, 2, 0]] })] });
    pass(soaked, 12 * 60);
    expect([exhaustion(soaked), signals(soaked, 'save.rolled')]).toEqual([0, []]);
  });

  it('takes a DC 10 save each further minute in frigid water', () => {
    const match = pair([2, 2], { entities: [zone('frigidWater', { cells: [[1, 2, 0]] })] });
    pass(match, 14 * 60);
    expect(exhaustion(match)).toBe(2);
  });

  it('passes the frigid water save with Cold Resistance, Immunity or adaptation', () => {
    for (const fields_ of [{ resists: ['cold'] }, { immune: ['cold'] }, { coldAdapted: true }]) {
      const match = pair([], { entities: [zone('frigidWater', { cells: [[1, 2, 0]] })] }, { fields: fields_ });
      pass(match, 20 * 60);
      expect(exhaustion(match)).toBe(0);
    }
  });

  it('makes heavy rain or snow Lightly Obscured', () => {
    for (const form of ['rain', 'snow']) expect(value(weather([form]), 'a', 'lightlyObscured')).toBe(true);
    expect(value(weather(['wind']), 'a', 'lightlyObscured')).toBe(false);
  });

  it('gives Disadvantage on Perception checks in heavy rain or snow, and in a sandstorm', () => {
    for (const form of ['rain', 'snow', 'sandstorm']) {
      const match = weather([form], [18, 2]);
      gm(match, 'a', 'callFor', { dc: 10, other: '', near: true });
      act(match, 'a', 'skillCheck', { skill: 'perception' });
      expect(signals(match, 'check.rolled').at(-1)!.success).toBe(false);
    }
  });

  it('puts out open flames in heavy rain or strong wind, not a lantern’s', () => {
    for (const form of ['rain', 'wind']) {
      const lights = [{ id: 'brand', from: 'torch-light', fields: { lit: true } }, { id: 'lamp', from: 'hooded-lantern', fields: { lit: true } }];
      const match = weather([form], [], { entities: lights, links: [...holds('a', 'brand', 'lamp'), { rel: 'wields', from: 'a', to: 'torch-as-weapon' }] });
      act(match, 'a', 'endTurn');
      expect([match.state.entities.brand.fields.lit, match.state.entities.lamp.fields.lit]).toEqual([false, true]);
    }
  });

  it('disperses fog in strong wind', () => {
    const haze = { legend: { '.': {}, f: { obscure: 'heavy' } }, rows: [['.....', '..f..', '.....']], levels: 4 };
    const match = pair([], { space: haze, entities: [zone('wind', {}, 'wind'), zone('fog', { cells: [[2, 1, 0]] }, 'fog')] }, { at: [0, 0] }, { at: [4, 0] });
    act(match, 'a', 'endTurn');
    expect([match.state.entities.fog.fields.dispersed, (match.state as any).ground['2,1,0'].obscure]).toEqual([true, 'none']);
  });

  it('gives Disadvantage on ranged weapon attacks in strong wind', () => {
    const match = weather(['wind'], [18, 2], {}, { wields: ['bow'] }, { at: [9, 2] });
    act(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    expect(lost(match, 'b')).toBe(0);
  });

  it('makes a flyer in strong wind land at the end of its turn, or fall', () => {
    const match = weather(['wind'], [3], {}, { at: [1, 2, 2], fields: { hold: 'flying', flySpeed: 30 } });
    expect(fields(match, 'a').pos.z).toBe(2);
    act(match, 'a', 'endTurn');
    expect([fields(match, 'a').pos.z, lost(match)]).toEqual([0, 3]);
  });
});

describe('heights and ice', () => {
  it('counts each travel hour at 10,000 feet or higher as two', () => {
    const match = pair([]);
    gm(match, 'a', 'climbTo', { feet: 10000 });
    gm(match, 'a', 'travelHour');
    expect(fields(match, 'a').travelHours).toBe(2);
  });

  it('acclimates a creature after 30 days at altitude', () => {
    const match = pair([]);
    gm(match, 'a', 'climbTo', { feet: 12000 });
    pass(match, 1000000);
    pass(match, 1000000);
    expect(value(match, 'a', 'acclimated')).toBe(false);
    pass(match, 592000);
    expect(value(match, 'a', 'acclimated')).toBe(true);
    gm(match, 'a', 'travelHour');
    expect(fields(match, 'a').travelHours).toBe(1);
  });

  it('acclimates nobody above 20,000 feet unless native to it', () => {
    for (const [highborn, expected] of [[false, false], [true, true]]) {
      const match = pair([], {}, { fields: { highborn, altitude: 25000, aloft: 2592000 } });
      expect(value(match, 'a', 'acclimated')).toBe(expected);
    }
  });

  const icy = { legend: { '.': {}, i: { ice: true } }, rows: [['.....', '.i...', '.....']], levels: 4 };

  it('makes slippery ice Difficult Terrain', () => {
    const match = pair([18], { space: icy }, { at: [0, 1] }, { at: [4, 1] });
    step(match, 'a', 1, 1);
    expect(fields(match, 'a').movement).toBe(20);
  });

  it('knocks Prone who moves onto ice and fails a DC 10 Dexterity save, once a turn', () => {
    const match = pair([2], { space: icy }, { at: [0, 1] }, { at: [4, 1] });
    step(match, 'a', 1, 1);
    expect([conditions(match), signals(match, 'save.rolled').length]).toEqual([['prone'], 1]);
  });

  it('forces the save again on who starts a turn on ice', () => {
    const match = pair([18, 2], { space: icy }, { at: [0, 1] }, { at: [4, 1] });
    step(match, 'a', 1, 1);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(conditions(match)).toEqual(['prone']);
  });

  it('breaks thin ice under more than 3d10 × 10 pounds, and drops them into frigid water', () => {
    // 3d10 of 1, 1 and 1 bears 30 pounds, far less than one Medium creature.
    const floor = { legend: { '.': {}, r: { terrain: 'rock' } }, rows: [['rrrrr'], ['.....']], levels: 4 };
    const sheet = zone('thinIce', { cells: [[1, 0, 1], [2, 0, 1]] });
    const light = pair([10, 10, 10], { space: floor, entities: [sheet] }, { at: [0, 0, 1], fields: { weight: 100 } }, { at: [4, 0, 1] });
    step(light, 'a', 1, 0, 1);
    expect(light.state.entities.z.fields.broken).toBe(false);
    const heavy = pair([1, 1, 1], { space: floor, entities: [sheet] }, { at: [0, 0, 1] }, { at: [4, 0, 1] });
    step(heavy, 'a', 1, 0, 1);
    expect([heavy.state.entities.z.fields.broken, terrain(heavy, 1, 0, 1)]).toEqual([true, 'water']);
  });

  it('counts whoever falls through as in frigid water', () => {
    const match = pair([2], { entities: [zone('thinIce', { cells: [[1, 2, 0]], broken: true })] });
    pass(match, 13 * 60);
    expect(exhaustion(match)).toBe(1);
  });
});

describe('on a character that is down', () => {
  /** `a` at 0 Hit Points, dying. */
  const down = (rolls: number[], options: Table = {}) => {
    const match = pair(rolls, options);
    gm(match, 'a', 'hurt', { amount: value(match, 'a', 'hpMax'), damageType: 'force' });
    return match;
  };

  it('takes a trap’s damage and a poison’s as failed death saves', () => {
    const match = down([18, 3, 3, 3], { entities: [{ from: 'serpent-venom' }] });
    gm(match, 'a', 'poison', { toxin: 'serpent-venom' });
    expect([fields(match, 'a').failures, fields(match, 'a').dead]).toEqual([1, false]);
  });

  it('can be exposed to a contagion, and fails a trap’s Dexterity save outright', () => {
    const roof = trap('collapsing-roof', { cells: [[3, 2, 0]], area: [[1, 2, 0]] });
    const match = down([1, 2, 5, 5], { entities: [{ from: 'sewer-plague' }, roof] });
    gm(match, 'a', 'expose', { plague: 'sewer-plague' });
    expect(value(match, 'a', 'effects.exists(e, e.plague.size() > 0)')).toBe(true);
    const saves = signals(match, 'save.rolled').length;
    act(match, 'a', 'endTurn');
    step(match, 'b', 3, 2);
    expect([signals(match, 'save.rolled').slice(saves).map((save) => save.saved), fields(match, 'a').failures]).toEqual([[false], 1]);
  });
});

describe('what a rest and a day do not cover', () => {
  it('gives recuperation’s Advantage against the contagion alone', () => {
    const match = pair([18, 10]);
    gm(match, 'a', 'recuperate');
    const before = d20s(match);
    gm(match, 'a', 'askSave', { ability: 'con', dc: 10 });
    expect(d20s(match) - before).toBe(1);
  });

  it('asks a save for each day of a daily poison that passes at once', () => {
    const match = tox('pale-tincture', [2, 4, 18, 18, 18]);
    const before = d20s(match);
    pass(match, 3 * 86400);
    expect(d20s(match) - before).toBe(3);
  });

  it('does not hurt on spikes one who flies down into the pit', () => {
    // The lid is already open.
    const open = { ...PIT, rows: [['.. ..'], ['.. ..'], ['-----']] };
    const spikes = trap('spiked-pit', { cells: [[2, 0, 2]], bottom: [[2, 0, 0]], armed: false });
    const match = pair([], { space: open, entities: [spikes] }, { at: [1, 0, 2], fields: { flySpeed: 30 } }, { at: [4, 0, 2] });
    act(match, 'a', 'move', { mode: 'fly', to: { x: 2, y: 0, z: 2 } });
    act(match, 'a', 'move', { mode: 'fly', to: { x: 2, y: 0, z: 1 } });
    act(match, 'a', 'move', { mode: 'fly', to: { x: 2, y: 0, z: 0 } });
    expect(lost(match)).toBe(0);
  });
});
