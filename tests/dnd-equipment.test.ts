// Weapons, armor, carrying and Attunement, one unit of the coverage ledger at a time
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { readContent, readYaml } from '../src/load.ts';
import { choose, loadScenario, read as readState, refusal, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, offers, registry, rule, signals, table, time, value, withModule, type Table, type Who } from './dnd-table.ts';

const from = (...ids: string[]) => ids.map((id) => ({ from: id }));
/** Items the SRD doesn't have, for what no item of its in the shared content does. */
const LESSONS = { id: 'lessons', kind: 'item', fields: { name: 'Lessons', grantsSkills: ['sleightOfHand'] } };
const BANNER = { id: 'war-banner', kind: 'item', fields: { name: 'Sigil', attunement: true, grantsArmor: ['heavy'], grantsWeapons: ['martial'] } };
const BRACER = { id: 'bracer', kind: 'item', fields: { name: 'Bracer', reducesTypes: ['bludgeoning', 'piercing', 'slashing'], reducesDie: 4 } };
/** The catalogue a creature here may wield or wear, beside the club and the bow of `table`. */
const CATALOGUE = [
  'dagger', 'mace', 'quarterstaff', 'spear', 'javelin', 'shortsword', 'scimitar', 'longsword', 'warhammer', 'greataxe', 'glaive',
  'lance', 'shortbow', 'longbow', 'hand-crossbow', 'blowgun', 'torch', 'improvised', 'leather', 'chain-shirt', 'chain-mail',
  'shield-armor',
];
const wears = (who: string, ...to: string[]) => to.map((id) => ({ rel: 'dons', from: who, to: id }));
const ammo = (kind: 'arrow' | 'bolt' | 'needle', n: number) => ({ none: 0, arrow: 0, bolt: 0, bullet: 0, needle: 0, [kind]: n });

/** `a` against `b`, 5 feet apart, unless said otherwise. Both have Armor Class 10. */
function duel(a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}): Match {
  return table([{ id: 'a', ...a }, { id: 'b', fields: { hitDice: 20 }, ...b }], { ...options, entities: [...from(...CATALOGUE), ...(options.entities ?? [])] });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown>) => {
  choose(match, seat, intent, params);
  match.advance();
};
const attack = (match: Match, weapon: string, target = 'b') => act(match, 'a', 'attack', { weapon, target });
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - (fields(match, id).hp as number);
const attacks = (match: Match) =>
  offers(match).includes('attack') ? match.request().options.filter((o) => o.intent === 'attack').map((o) => o.params.weapon) : [];

describe('Armor Class', () => {
  const ac = (armor: string[], extra: Record<string, unknown> = {}) =>
    value(duel({ fields: { statedAc: 0, armorTraining: ['light', 'medium', 'heavy', 'shield'], ...extra } }, {}, { links: wears('a', ...armor) }), 'a', 'armorClass');

  it('is 10 plus the Dexterity modifier without armor', () => {
    expect(ac([])).toBe(12);
  });

  it('is what the armor says, by its category', () => {
    const nimble = { ability: { str: 16, dex: 18, con: 12, int: 10, wis: 13, cha: 8 } };
    expect(ac(['leather'], nimble)).toBe(15);
    expect(ac(['chain-shirt'], nimble)).toBe(15);
    expect(ac(['chain-mail'], nimble)).toBe(16);
  });

  it('counts one base calculation, the best, and a module adds another', () => {
    expect(ac(['leather'], { statedAc: 17 })).toBe(17);
    expect(ac(['chain-mail'], { statedAc: 11 })).toBe(16);
    const hide = withModule({ requires: ['core', 'equipment'], kinds: { creature: { derived: { ac: { sources: { hide: "13 + self.mod['con']" } } } } } });
    const match = duel({ fields: { statedAc: 0 } }, {}, { reg: hide });
    expect(value(match, 'a', 'armorClass')).toBe(14);
  });

  it('adds 2 for a Shield only with training in it', () => {
    expect(ac(['shield-armor'])).toBe(14);
    expect(ac(['shield-armor'], { armorTraining: [] })).toBe(12);
  });

  it('allows one suit and one Shield at a time', () => {
    expect(refusal(() => duel({}, {}, { links: wears('a', 'leather', 'chain-mail') }))).toMatch(/at most one suit/);
    const two = () => table([{ id: 'a' }], { entities: [...from('shield-armor'), { id: 'other', kind: 'armor', fields: { name: 'other', category: 'shield' } }], links: wears('a', 'shield-armor', 'other') });
    expect(refusal(two)).toMatch(/at most one Shield/);
  });
});

describe('armor', () => {
  it('gives the untrained Disadvantage on Strength and Dexterity D20 Tests', () => {
    const match = duel({ wields: ['club'] }, {}, { links: wears('a', 'leather'), initiative: [20, 20, 1], rolls: [15, 1] });
    attack(match, 'club');
    expect(d20s(match)).toBe(5);
    expect(lost(match)).toBe(0);
  });

  it('stops the untrained casting', () => {
    const casts = (armorTraining: string[]) =>
      offers(duel({ knows: ['bolt'], fields: { armorTraining, castingAbility: 'int' } }, { at: [3, 2] }, { links: wears('a', 'leather') })).includes('cast');
    expect([casts([]), casts(['light'])]).toEqual([false, true]);
  });

  it('cuts Speed by 10 feet for a wearer weaker than it asks', () => {
    const trained = { armorTraining: ['heavy'] };
    const speed = (str: number) => {
      const match = duel({ fields: { ...trained, ability: { str, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }, {}, { links: wears('a', 'chain-mail') });
      return fields(match, 'a').movement;
    };
    expect([speed(13), speed(12)]).toEqual([30, 20]);
  });

  it('gives Disadvantage on Stealth when it says so', () => {
    const match = duel({ fields: { armorTraining: ['heavy'] } }, {}, { links: wears('a', 'chain-mail') });
    expect([value(match, 'a', "checkDisadvantage['stealth']"), value(match, 'a', "checkDisadvantage['athletics']")]).toEqual([true, false]);
  });

  it('is trained in by a monster whose stat block it is in', () => {
    const scenario = loadScenario(registry, readYaml('rulesets/dnd-5e-2024/scenarios/pack-ambush.yaml'));
    const match = new Match(registry, scenario, 1);
    expect(readState(registry, scenario, match.state, "all.creature.filter(c, c.id == 'guard').first().armorTrained['heavy']")).toBe(true);
  });

  it('takes its time to don and doff, by category', () => {
    const match = duel({ fields: { statedAc: 0, doffed: ['chain-mail'] } }, {}, { links: wears('a', 'chain-mail') });
    rule(match, 'a', 'donArmor', { armor: 'chain-mail' });
    expect([time(match), value(match, 'a', 'armorClass')]).toEqual([600, 16]);
    rule(match, 'a', 'doffArmor');
    expect([time(match), value(match, 'a', 'armorClass')]).toEqual([900, 12]);
  });

  it('takes up or puts away a Shield with a Utilize action', () => {
    const match = duel({ fields: { statedAc: 0, armorTraining: ['shield'] } }, {}, { links: wears('a', 'shield-armor') });
    act(match, 'a', 'doffShield', {});
    expect([fields(match, 'a').action, value(match, 'a', 'armorClass')]).toEqual([0, 12]);
    expect(offers(match)).not.toContain('donShield');
  });
});

describe('weapons', () => {
  it('uses Strength in melee and Dexterity at range', () => {
    const melee = duel({ wields: ['club'] }, {}, { rolls: [10, 1] });
    attack(melee, 'club');
    expect(lost(melee)).toBe(4);
    const ranged = duel({ wields: ['bow'] }, { at: [8, 2] }, { rolls: [10, 1] });
    attack(ranged, 'bow');
    expect(lost(ranged)).toBe(3);
  });

  it('adds the Proficiency Bonus only with training in the category', () => {
    for (const [weaponTraining, damage] of [[['martial'], 4], [['simple'], 0]] as const) {
      // 10 + 3 meets an Armor Class of 15 only with the +2.
      const match = duel({ wields: ['longsword'], fields: { weaponTraining } }, { fields: { statedAc: 15, hitDice: 20 } }, { rolls: [10, 1] });
      attack(match, 'longsword');
      expect(lost(match) > 0).toBe(damage > 0);
    }
  });

  it('attacks within 5 feet in melee and beyond it at range', () => {
    expect(attacks(duel({ wields: ['club', 'bow'] }, { at: [8, 2] }))).toEqual(['bow']);
  });

  it('deals its own dice and type, and a Versatile one its larger die two-handed', () => {
    const match = duel({ wields: ['longsword'] }, {}, { rolls: [10, 10] });
    attack(match, 'longsword');
    expect(lost(match)).toBe(13);
    expect(signals(match, 'wound.incoming')[0].damageType).toBe('slashing');
    const shielded = duel({ wields: ['longsword'] }, {}, { rolls: [10, 8], links: wears('a', 'shield-armor') });
    attack(shielded, 'longsword');
    expect(lost(shielded)).toBe(11);
  });

  it('deals fixed damage with no roll and no ability modifier', () => {
    const match = duel({ wields: ['torch'] }, {}, { rolls: [10] });
    attack(match, 'torch');
    expect(lost(match)).toBe(1);
  });

  it('counts a makeshift weapon as improvised: 1d4, no Proficiency Bonus, thrown 20/60', () => {
    const match = duel({ wields: ['improvised'] }, { at: [13, 2], fields: { statedAc: 15, hitDice: 20 } }, { rolls: [10, 10] });
    expect(attacks(match)).toEqual(['improvised']);
    attack(match, 'improvised');
    // 10 + 3 misses, though with Proficiency it would hit; beyond normal range it takes the lower die.
    expect(lost(match)).toBe(0);
    const near = duel({ wields: ['improvised'] }, {}, { rolls: [15, 4] });
    attack(near, 'improvised');
    expect(lost(near)).toBe(7);
  });
});

describe('weapon properties', () => {
  it('needs ammunition for an Ammunition weapon, and expends one piece each attack', () => {
    expect(attacks(duel({ wields: ['longbow'] }, { at: [8, 2] }))).toEqual([]);
    const match = duel({ wields: ['longbow'], fields: { ammo: ammo('arrow', 1) } }, { at: [8, 2] }, { rolls: [10, 1] });
    attack(match, 'longbow');
    expect([fields(match, 'a').ammo.arrow, fields(match, 'a').ammoSpent.arrow]).toEqual([0, 1]);
  });

  it('needs a free hand to load a one-handed Ammunition weapon', () => {
    const who = { wields: ['hand-crossbow'], fields: { ammo: ammo('bolt', 5) } };
    expect(attacks(duel(who, { at: [3, 2] }))).toEqual(['hand-crossbow']);
    expect(attacks(duel(who, { at: [3, 2] }, { links: wears('a', 'shield-armor') }))).toEqual([]);
  });

  it('recovers half the ammunition used, rounded down, in a minute', () => {
    const match = duel({ fields: { ammo: ammo('arrow', 2), ammoSpent: ammo('arrow', 5) } });
    rule(match, 'a', 'recoverAmmunition');
    expect([fields(match, 'a').ammo.arrow, fields(match, 'a').ammoSpent.arrow, time(match)]).toEqual([4, 0, 60]);
  });

  it('uses the better of Strength and Dexterity with a Finesse weapon, for both rolls', () => {
    const match = duel({ wields: ['shortsword'], fields: { ability: { str: 8, dex: 16, con: 12, int: 10, wis: 10, cha: 10 } } }, {}, { rolls: [10, 1] });
    attack(match, 'shortsword');
    expect(lost(match)).toBe(4);
  });

  it('gives a Heavy weapon Disadvantage under 13 in Strength, or Dexterity at range', () => {
    const weak = { str: 12, dex: 12, con: 10, int: 10, wis: 10, cha: 10 };
    const melee = duel({ wields: ['greataxe'], fields: { ability: weak } }, {}, { rolls: [15, 1] });
    attack(melee, 'greataxe');
    expect([d20s(melee), lost(melee)]).toEqual([4, 0]);
    const ranged = duel({ wields: ['longbow'], fields: { ability: weak, ammo: ammo('arrow', 1) } }, { at: [8, 2] }, { rolls: [15, 1] });
    attack(ranged, 'longbow');
    expect([d20s(ranged), lost(ranged)]).toEqual([4, 0]);
  });

  it('gives a Light weapon an extra attack with another Light weapon as a Bonus Action', () => {
    const match = duel({ wields: ['shortsword', 'dagger'] }, {}, { rolls: [10, 4, 10, 3] });
    expect(offers(match)).not.toContain('offHandAttack');
    attack(match, 'shortsword');
    expect(match.request().options.filter((o) => o.intent === 'offHandAttack').map((o) => o.params.weapon)).toEqual(['dagger']);
    act(match, 'a', 'offHandAttack', { weapon: 'dagger', target: 'b' });
    // 4 + 3 with the shortsword, then 3 alone.
    expect([lost(match), fields(match, 'a').bonus]).toEqual([10, 0]);
    expect(offers(match)).not.toContain('offHandAttack');
  });

  it('keeps a negative modifier on the extra attack of a Light weapon', () => {
    const clumsy = { str: 8, dex: 8, con: 10, int: 10, wis: 10, cha: 10 };
    const match = duel({ wields: ['shortsword', 'dagger'], fields: { ability: clumsy } }, {}, { rolls: [15, 4, 15, 3] });
    attack(match, 'shortsword');
    act(match, 'a', 'offHandAttack', { weapon: 'dagger', target: 'b' });
    expect(lost(match)).toBe(3 + 2);
  });

  it('fires a Loading weapon once an action, however many attacks it gives', () => {
    const who = { wields: ['hand-crossbow', 'club'], fields: { attacksPerAction: 2, ammo: ammo('bolt', 5) } };
    const match = duel(who, {}, { rolls: [10, 1, 1] });
    attack(match, 'hand-crossbow');
    expect(attacks(match)).toEqual(['club']);
  });

  it('reaches 5 feet further with a Reach weapon, to attack', () => {
    expect(attacks(duel({ wields: ['glaive', 'club'] }, { at: [3, 2] }))).toEqual(['glaive']);
  });

  it('reaches 5 feet further with a Reach weapon, to make an Opportunity Attack', () => {
    // `b` steps from 10 to 15 feet away.
    const match = table([{ id: 'b', at: [3, 2] }, { id: 'a', at: [1, 2], wields: ['glaive'] }], { entities: from('glaive') });
    act(match, 'b', 'move', { to: { x: 4, y: 2, z: 0 } });
    expect(match.request().options.map((o) => o.intent)).toContain('opportunityAttack');
  });

  it('throws a Thrown weapon, with the ability its melee attack uses', () => {
    const match = duel({ wields: ['javelin'] }, { at: [6, 2] }, { rolls: [10, 1] });
    attack(match, 'javelin');
    // Strength +3, though the javelin is thrown.
    expect(lost(match)).toBe(4);
    expect(attacks(duel({ wields: ['javelin'] }, { at: [3, 2] }))).toEqual(['javelin']);
  });

  it('needs two hands for a Two-Handed weapon', () => {
    expect(attacks(duel({ wields: ['greataxe'] }, {}, { links: wears('a', 'shield-armor') }))).toEqual([]);
  });

  it('frees a hand for a Lance only when mounted', () => {
    const links = wears('a', 'shield-armor');
    expect(attacks(duel({ wields: ['lance'] }, {}, { links }))).toEqual([]);
    expect(attacks(duel({ wields: ['lance'], fields: { mounted: true } }, {}, { links }))).toEqual(['lance']);
  });
});

/** `a` has the mastery of everything it wields unlocked. */
const master = (...wields: string[]): Partial<Who> => ({ wields, fields: { mastered: wields } });

describe('weapon mastery', () => {
  it('works only where a feature unlocks it', () => {
    const match = duel({ wields: ['mace'] }, {}, { rolls: [10, 1] });
    attack(match, 'mace');
    expect(value(match, 'b', 'effects.size()')).toBe(0);
  });

  it('Cleave hits a second creature beside the first, once a turn, without the ability modifier', () => {
    const match = table([
      { id: 'a', ...master('greataxe'), fields: { mastered: ['greataxe'], attacksPerAction: 2 } },
      { id: 'b', at: [2, 2], fields: { hitDice: 20 } },
      { id: 'c', at: [2, 3], side: 'b', fields: { hitDice: 20 } },
    ], { entities: from('greataxe'), rolls: [10, 6, 10, 5, 10, 2] });
    attack(match, 'greataxe');
    act(match, 'a', 'cleaveAttack', { weapon: 'greataxe', target: 'c' });
    expect([lost(match), lost(match, 'c')]).toEqual([9, 5]);
    attack(match, 'greataxe');
    expect(offers(match)).not.toContain('cleaveAttack');
  });

  it('Graze deals the ability modifier on a miss', () => {
    const match = duel(master('glaive'), {}, { rolls: [1] });
    attack(match, 'glaive');
    expect(lost(match)).toBe(3);
  });

  it('Graze deals only what the ability modifier is', () => {
    const match = duel({ ...master('glaive'), fields: { mastered: ['glaive'], ability: { str: 20, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }, {}, { rolls: [1] });
    attack(match, 'glaive');
    expect(lost(match)).toBe(5);
  });

  it('Nick makes the Light extra attack part of the Attack action, once a turn', () => {
    const match = duel({ wields: ['shortsword', 'dagger'], fields: { mastered: ['dagger'] } }, {}, { rolls: [10, 4, 10, 3] });
    attack(match, 'shortsword');
    act(match, 'a', 'offHandAttack', { weapon: 'dagger', target: 'b' });
    expect(fields(match, 'a').bonus).toBe(1);
    expect(offers(match)).not.toContain('offHandAttack');
  });

  it('Push moves a Large or smaller creature 10 feet straight away', () => {
    const match = duel(master('warhammer'), {}, { rolls: [10, 1] });
    attack(match, 'warhammer');
    act(match, 'a', 'pushTarget', { target: 'b' });
    expect(fields(match, 'b').pos).toEqual({ x: 4, y: 2, z: 0 });
    const huge = duel(master('warhammer'), { fields: { size: 'huge', hitDice: 20 } }, { rolls: [10, 1] });
    attack(huge, 'warhammer');
    expect(offers(huge)).not.toContain('pushTarget');
  });

  it('Sap gives the target Disadvantage on its next attack', () => {
    const match = duel(master('mace'), { wields: ['club'] }, { rolls: [10, 1, 15, 2] });
    attack(match, 'mace');
    act(match, 'a', 'endTurn', {});
    const before = d20s(match);
    act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
    expect([d20s(match) - before, lost(match, 'a')]).toEqual([2, 0]);
  });

  it('Slow takes 10 feet of Speed on a damaging hit, and no more however often', () => {
    const match = duel({ ...master('javelin'), fields: { mastered: ['javelin'], attacksPerAction: 2 } }, {}, { rolls: [10, 1, 10, 1] });
    attack(match, 'javelin');
    attack(match, 'javelin');
    expect(value(match, 'b', 'speedNow')).toBe(20);
    act(match, 'a', 'endTurn', {});
    expect(fields(match, 'b').movement).toBe(20);
  });

  it('Topple knocks Prone on a failed Constitution save', () => {
    const match = duel(master('quarterstaff'), {}, { rolls: [10, 1, 2] });
    attack(match, 'quarterstaff');
    rollSaves(match);
    expect(value(match, 'b', 'prone')).toBe(true);
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ ability: 'con', dc: 13 });
  });

  it('Vex gives Advantage on the next attack on that target, before the end of the next turn', () => {
    const match = duel({ ...master('shortsword'), fields: { mastered: ['shortsword'], attacksPerAction: 2 } }, {}, { rolls: [10, 1, 1, 15, 1] });
    attack(match, 'shortsword');
    const before = d20s(match);
    attack(match, 'shortsword');
    expect(d20s(match) - before).toBe(2);
  });

  it('loses a Vex at the end of the next turn', () => {
    const match = duel(master('shortsword'), {}, { rolls: [10, 1] });
    attack(match, 'shortsword');
    for (const id of ['a', 'b']) act(match, id, 'endTurn', {});
    expect(value(match, 'b', 'effects.size()')).toBe(1);
    act(match, 'a', 'endTurn', {});
    expect(value(match, 'b', 'effects.size()')).toBe(0);
  });
});

describe('carrying', () => {
  const small = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

  it('carries Strength times a factor by size, and drags twice that', () => {
    const capacity = (size: string) => value(duel({ fields: { size, ability: small } }), 'a', 'carryCapacity');
    expect(['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'].map(capacity)).toEqual([75, 150, 150, 300, 600, 1200]);
    const match = duel({ fields: { ability: small } });
    rule(match, 'a', 'burden', { load: 0, hauling: 301 });
    expect(fields(match, 'a').hauling).toBe(0);
    rule(match, 'a', 'burden', { load: 0, hauling: 300 });
    expect(fields(match, 'a').hauling).toBe(300);
  });

  it('caps Speed at 5 feet while dragging or lifting more than it can carry', () => {
    const match = duel({ fields: { ability: small } });
    rule(match, 'a', 'burden', { load: 0, hauling: 151 });
    act(match, 'a', 'dash', {});
    expect(value(match, 'a', 'pace')).toBe(5);
  });

  it('counts fifty coins a pound, and the weight of what it wields and wears', () => {
    const match = duel({ wields: ['greataxe'], fields: { purse: { cp: 100, sp: 49, ep: 0, gp: 0, pp: 0 }, load: 3, armorTraining: ['light'] } }, {}, { links: wears('a', 'leather') });
    expect(value(match, 'a', 'carried')).toBe(2 + 3 + 7 + 10);
  });
});

describe('Attunement', () => {
  const item = (id: string, name = id, cursed = false) => ({ id, kind: 'item', fields: { name, cursed } });
  const holds = (...ids: string[]) => ids.map((to) => ({ rel: 'holds', from: 'a', to }));
  const bearer = (ids: string[], extra: Record<string, unknown> = {}, items = ids.map((id) => item(id))) =>
    table([{ id: 'a', fields: extra }, { id: 'b' }], { entities: items, links: holds(...ids) });
  const attune = (match: Match, id: string) => {
    rule(match, 'a', 'attune', { item: id });
    rule(match, 'a', 'advanceTime', { seconds: 3600 });
  };
  const attuned = (match: Match) => fields(match, 'a').attuned;

  it('attunes at the end of a Short Rest spent on the item', () => {
    const match = bearer(['ring']);
    rule(match, 'a', 'attune', { item: 'ring' });
    expect(attuned(match)).toEqual([]);
    rule(match, 'a', 'advanceTime', { seconds: 3600 });
    expect(attuned(match)).toEqual(['ring']);
  });

  it('fails when the Short Rest is interrupted', () => {
    const match = bearer(['ring']);
    rule(match, 'a', 'attune', { item: 'ring' });
    rule(match, 'a', 'hurt', { amount: 1, damageType: 'slashing' });
    rule(match, 'a', 'shortRest');
    expect(attuned(match)).toEqual([]);
  });

  it('takes a whole Short Rest, not the end of one already under way', () => {
    const match = bearer(['one', 'two']);
    rule(match, 'a', 'attune', { item: 'one' });
    rule(match, 'a', 'advanceTime', { seconds: 3540 });
    rule(match, 'a', 'attune', { item: 'two' });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(attuned(match)).toEqual(['one']);
  });

  it('is to three items at most', () => {
    const match = bearer(['one', 'two', 'three', 'four']);
    for (const id of ['one', 'two', 'three', 'four']) attune(match, id);
    expect(attuned(match)).toEqual(['one', 'two', 'three']);
  });

  it('is to one copy of an item', () => {
    const match = bearer(['ring', 'ring-2'], {}, [item('ring', 'Ring'), item('ring-2', 'Ring')]);
    attune(match, 'ring');
    attune(match, 'ring-2');
    expect(attuned(match)).toEqual(['ring']);
  });

  it('ends with another Short Rest on the item, unless it is cursed', () => {
    const match = bearer(['ring', 'idol'], {}, [item('ring'), item('idol', 'idol', true)]);
    for (const id of ['ring', 'idol', 'ring', 'idol']) attune(match, id);
    expect(attuned(match)).toEqual(['idol']);
  });

  it('ends when another creature attunes to the item', () => {
    const match = table([{ id: 'a' }, { id: 'b' }], { entities: [item('ring')], links: [...holds('ring'), { rel: 'holds', from: 'b', to: 'ring' }] });
    attune(match, 'ring');
    rule(match, 'b', 'attune', { item: 'ring' });
    rule(match, 'b', 'advanceTime', { seconds: 3600 });
    expect([attuned(match), fields(match, 'b').attuned]).toEqual([[], ['ring']]);
  });

  it('ends when the creature dies', () => {
    const match = bearer(['ring'], { attuned: ['ring'] });
    rule(match, 'a', 'hurt', { amount: 100, damageType: 'slashing' });
    expect(attuned(match)).toEqual([]);
  });
});

/** Where the weapons lying on the map are, and which each is. */
const loose = (match: Match) =>
  Object.values(match.state.entities).filter((e) => e.kind === 'loose').map((e) => [(e.fields.weapon as string[])[0], (e.fields.pos as { x: number }).x]);
const held = (match: Match, id = 'a') => [value(match, id, 'wields.map(w, w.id)'), fields(match, id).extra];
const pickUps = (match: Match) => match.request().options.filter((o) => o.intent === 'pickUp').map((o) => o.params.item);

describe('two of a weapon', () => {
  const two = (other: Partial<Who> = {}, options: Table = {}) => duel({ wields: ['dagger'], fields: { extra: ['dagger'] } }, other, options);

  it('lets two daggers use the Light extra attack', () => {
    const match = two({}, { rolls: [10, 4, 10, 3] });
    attack(match, 'dagger');
    act(match, 'a', 'offHandAttack', { weapon: 'dagger', target: 'b' });
    expect(lost(match)).toBe(7 + 3);
    const one = duel({ wields: ['dagger'] }, {}, { rolls: [10, 4] });
    attack(one, 'dagger');
    expect(offers(one)).not.toContain('offHandAttack');
  });

  it('counts the weight of both', () => {
    expect(value(two(), 'a', 'carried')).toBe(2);
  });

  it('keeps the other when one is thrown, which can make the extra attack', () => {
    const match = two({ at: [6, 2] }, { rolls: [10, 4, 10, 3] });
    attack(match, 'dagger');
    expect(held(match)).toEqual([['dagger'], []]);
    act(match, 'a', 'offHandAttack', { weapon: 'dagger', target: 'b' });
    expect(held(match)).toEqual([[], []]);
    expect(loose(match)).toEqual([['dagger', 6], ['dagger', 6]]);
  });
});

describe('a thrown weapon', () => {
  it('leaves the hand and lands on its target, hit or miss', () => {
    for (const roll of [10, 1]) {
      const match = duel({ wields: ['javelin'] }, { at: [6, 2] }, { rolls: [roll, 1] });
      attack(match, 'javelin');
      expect([held(match)[0], loose(match)]).toEqual([[], [['javelin', 6]]]);
      expect(attacks(match)).toEqual([]);
    }
  });

  it('stays in hand in melee', () => {
    const match = duel({ wields: ['javelin'] }, {}, { rolls: [10, 1] });
    attack(match, 'javelin');
    expect([held(match)[0], loose(match)]).toEqual([['javelin'], []]);
  });

  it('can be picked up by anyone within 5 feet', () => {
    const match = duel({ wields: ['javelin'] }, { at: [6, 2] }, { rolls: [10, 1] });
    attack(match, 'javelin');
    expect(pickUps(match)).toEqual([]);
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'pickUp', { item: pickUps(match)[0] });
    expect([held(match, 'b')[0], loose(match)]).toEqual([['javelin'], []]);
  });

  it('is picked up as a second of its kind by one who holds one', () => {
    const match = duel({ wields: ['dagger'] }, { at: [6, 2], wields: ['dagger'] }, { rolls: [10, 1] });
    attack(match, 'dagger');
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'pickUp', { item: pickUps(match)[0] });
    expect(held(match, 'b')).toEqual([['dagger'], ['dagger']]);
  });
});

/** A weapon lying under `a`. */
const lying = (id: string, weapon: string) => ({ id, kind: 'loose', fields: { weapon: [weapon], pos: [1, 2, 0], owner: 'a' } });

describe('picking up', () => {
  const two = [lying('one', 'mace'), lying('two', 'mace')];

  it('takes one without an action, then another with a Utilize action', () => {
    const match = duel({}, {}, { entities: two });
    act(match, 'a', 'pickUp', { item: 'one' });
    expect(fields(match, 'a').action).toBe(1);
    act(match, 'a', 'pickUp', { item: 'two' });
    expect([held(match), fields(match, 'a').action]).toEqual([[['mace'], ['mace']], 0]);
  });

  it('takes a free hand', () => {
    const match = duel({ wields: ['club'] }, {}, { entities: two });
    act(match, 'a', 'pickUp', { item: 'one' });
    expect(pickUps(match)).toEqual([]);
  });

  it('takes no more than the creature can carry', () => {
    const heavy = { id: 'anvil', kind: 'weapon', fields: { name: 'anvil', die: 6, damageType: 'bludgeoning', weight: 10 } };
    const offered = (load: number) => pickUps(duel({ fields: { load } }, {}, { entities: [heavy, lying('one', 'anvil')] }));
    expect([offered(230), offered(231)]).toEqual([['one'], []]);
  });
});

/** The intents offered that name the weapon. */
const offeredWith = (match: Match, intent: string) =>
  match.request().options.filter((o) => o.intent === intent).map((o) => o.params.weapon).sort();

describe('drawing and stowing', () => {
  const three = (extra: Record<string, unknown> = {}, options: Table = {}) =>
    duel({ wields: ['club', 'mace', 'dagger'], fields: { stowed: ['dagger'], ...extra } }, {}, options);

  it('carries more than two kinds of weapon, holding at most two', () => {
    expect([value(three(), 'a', 'wields.size()'), value(three(), 'a', 'held.map(w, w.id)')]).toEqual([3, ['club', 'mace']]);
    expect(() => duel({ wields: ['club', 'mace', 'dagger'] })).toThrow(/two hands hold at most two things/);
    expect(() => duel({ wields: ['club'], fields: { stowed: ['mace'] } })).toThrow(/stows only what it carries/);
  });

  it('draws into a free hand only', () => {
    const match = three();
    expect(offeredWith(match, 'draw')).toEqual([]);
    expect(offeredWith(match, 'stow')).toEqual(['club', 'mace']);
    act(match, 'a', 'stow', { weapon: 'mace' });
    expect(offeredWith(match, 'draw')).toEqual(['dagger', 'mace']);
  });

  it('gives one draw or stow without an action, and a Utilize action for the next', () => {
    const match = three();
    act(match, 'a', 'stow', { weapon: 'mace' });
    expect(fields(match, 'a').action).toBe(1);
    act(match, 'a', 'draw', { weapon: 'dagger' });
    expect([value(match, 'a', 'held.map(w, w.id)'), fields(match, 'a').action]).toEqual([['club', 'dagger'], 0]);
    expect(offeredWith(match, 'stow')).toEqual([]);
  });

  it('gives one more with each attack', () => {
    const match = three({ attacksPerAction: 2 }, { rolls: [10, 1] });
    act(match, 'a', 'stow', { weapon: 'mace' });
    attack(match, 'club');
    act(match, 'a', 'draw', { weapon: 'dagger' });
    expect(value(match, 'a', 'held.map(w, w.id)')).toEqual(['club', 'dagger']);
  });

  it('draws the weapon an attack is made with, where a hand is free for it', () => {
    expect(attacks(three()).sort()).toEqual(['club', 'mace']);
    const match = duel({ wields: ['club', 'dagger'], fields: { stowed: ['dagger'] } }, {}, { rolls: [10, 1] });
    attack(match, 'dagger');
    expect([value(match, 'a', 'held.map(w, w.id)'), fields(match, 'a').grabs]).toEqual([['club', 'dagger'], 1]);
  });

  it('stows the other weapon to shoot a bow, which holds on to neither an Opportunity Attack nor a free draw', () => {
    const match = duel({ wields: ['club', 'longbow'], fields: { ammo: ammo('arrow', 1) } }, { at: [8, 2] }, { rolls: [10, 1] });
    expect(value(match, 'a', 'reach')).toBe(5);
    attack(match, 'longbow');
    expect([value(match, 'a', 'held.map(w, w.id)'), value(match, 'a', 'reach'), fields(match, 'a').grabs]).toEqual([['longbow'], 0, 1]);
  });

  it('takes the other hand for a Versatile weapon’s larger die only when it is empty', () => {
    const match = duel({ wields: ['longsword', 'dagger'] }, {}, { rolls: [10, 8] });
    attack(match, 'longsword');
    expect((match.log as any[]).filter((e) => e.t === 'roll').map((e) => e.d)).toContain(8);
  });

  it('keeps to the smaller die while the other hand holds a grapple', () => {
    for (const [held, die] of [[false, 10], [true, 8]] as const) {
      const match = duel({ wields: ['longsword'] }, {}, { rolls: [10, 8] });
      if (held) inflict(match, 'b', 'grappled', 'a');
      attack(match, 'longsword');
      expect((match.log as any[]).filter((e) => e.t === 'roll').map((e) => e.d).at(-1)).toBe(die);
    }
  });

  it('drops only what is in hand', () => {
    const match = three();
    inflict(match, 'a', 'unconscious');
    expect([value(match, 'a', 'wields.map(w, w.id)'), loose(match).map(([w]) => w).sort()]).toEqual([['dagger'], ['club', 'mace']]);
  });
});

const BITE = [
  { id: 'fang', kind: 'attack', fields: { name: 'Fang', die: 6, damageType: 'piercing' } },
  { id: 'hound', kind: 'statBlock', fields: { name: 'Hound', size: 'medium', cr: '1', hitDice: 4, ac: 12, speed: 40, ability: { str: 14, dex: 10, con: 10, int: 3, wis: 10, cha: 6 } } },
];
const FANGS = [{ rel: 'strikes', from: 'hound', to: 'fang' }];

describe('the attacks of a stat block', () => {
  const hound = (b: Partial<Who> = {}, options: Table = {}) =>
    table([{ id: 'a', fields: { statBlock: ['hound'] } }, { id: 'b', fields: { hitDice: 20 }, ...b }],
      { ...options, blocks: BITE, links: FANGS });
  const bites = (match: Match) => match.request().options.filter((o) => o.intent === 'useAttack').map((o) => o.params.attack);

  it('are offered to the creature that uses it, and told to no other', () => {
    const match = hound({}, { rolls: [10, 4] });
    expect(bites(match)).toEqual(['fang']);
    act(match, 'a', 'useAttack', { attack: 'fang', target: 'b' });
    // 4 on the die and +2 Strength.
    expect(lost(match)).toBe(6);
    act(match, 'a', 'endTurn', {});
    expect(match.request().reports.blow ?? []).toEqual([]);
  });

  it('give its reach, and an Opportunity Attack', () => {
    const match = hound({ at: [2, 2] });
    act(match, 'a', 'endTurn', {});
    act(match, 'b', 'move', { to: { x: 3, y: 2, z: 0 } });
    expect(match.request().options.map((o) => o.intent)).toContain('opportunityStrike');
  });
});

describe('what the Unconscious drop', () => {
  it('keeps its natural attacks', () => {
    const match = table([{ id: 'a', wields: ['club'], fields: { statBlock: ['hound'] } }, { id: 'b' }], { blocks: BITE, links: FANGS });
    inflict(match, 'a', 'unconscious');
    expect([value(match, 'a', 'wields.map(w, w.id)'), value(match, 'a', 'attacks.map(x, x.id)')]).toEqual([[], ['fang']]);
  });
});

describe('what an item gives', () => {
  /** `a` holds a copy of each item named, and is attuned to those in `attuned`. */
  const bears = (ids: string[], options: { attuned?: string[]; fields?: Record<string, unknown>; b?: Partial<Who> } & Table = {}) => {
    const { attuned = ids, fields: extra = {}, b = {}, ...rest } = options;
    return duel({ wields: ['club'], fields: { attuned, ...extra } }, b, {
      ...rest, entities: [...ids.filter((id) => !rest.entities?.some((e) => e.id === id)).map((id) => ({ id, from: id })), ...(rest.entities ?? [])], links: [...ids.map((to) => ({ rel: 'holds', from: 'a', to })), ...(rest.links ?? [])],
    });
  };
  const hurt = (match: Match, amount: number, damageType: string) => {
    rule(match, 'a', 'hurt', { amount, damageType });
    return lost(match, 'a');
  };

  it('gives nothing to one not attuned to an item that needs it', () => {
    expect([value(bears(['ring-of-protection']), 'a', 'armorClass'), value(bears(['ring-of-protection'], { attuned: [] }), 'a', 'armorClass')]).toEqual([11, 10]);
  });

  it('adds its bonus to Armor Class', () => {
    const match = bears(['ring-of-protection'], { fields: { statedAc: 0, armorTraining: ['shield'] }, links: wears('a', 'shield-armor') });
    expect(value(match, 'a', 'armorClass')).toBe(10 + 2 + 2 + 1);
  });

  it('adds its bonus to saving throws', () => {
    // 13 on the die, +1 Wisdom: the Stone's +1 meets 15.
    for (const [items, saved] of [[['stone-of-good-luck'], true], [[], false]] as const) {
      const match = bears([...items], { rolls: [13] });
      rule(match, 'a', 'askSave', { ability: 'wis', dc: 15 });
      rollSaves(match);
      expect(signals(match, 'save.rolled').at(-1)!.saved).toBe(saved);
    }
  });

  it('adds its bonus to the checks it names', () => {
    const match = bears(['stone-of-good-luck'], { rolls: [10] });
    rule(match, 'a', 'callFor', { dc: 14, other: '', near: true });
    act(match, 'a', 'skillCheck', { skill: 'athletics', ability: 'str' });
    expect(signals(match, 'check.rolled').at(-1)!.total).toBe(14);
  });

  it('adds its bonus to every ability check, Initiative among them, when it names none', () => {
    const initiative = (items: string[]) => fields(bears(items), 'a').initiative;
    expect(initiative(['stone-of-good-luck']) - initiative([])).toBe(1);
  });

  it('gives Advantage on the checks it names', () => {
    expect(value(bears(['cloak-of-elvenkind']), 'a', "checkAdvantage['stealth']")).toBe(true);
  });

  it('gives Resistance to its damage types', () => {
    const ward = { id: 'ward', kind: 'item', fields: { name: 'ward', resists: ['cold'] } };
    expect(hurt(bears(['ward'], { entities: [ward] }), 9, 'cold')).toBe(4);
  });

  it('gives Immunity to its damage types, once attuned', () => {
    expect(hurt(bears(['periapt-of-proof-against-poison']), 9, 'poison')).toBe(0);
    expect(hurt(bears(['periapt-of-proof-against-poison'], { attuned: [] }), 9, 'poison')).toBe(9);
  });

  it('takes 2d8 from the Cold damage of one attuned to a Ring of Warmth', () => {
    expect(hurt(bears(['ring-of-warmth'], { rolls: [3, 4] }), 20, 'cold')).toBe(13);
    expect(hurt(bears(['ring-of-warmth'], { rolls: [3, 4] }), 6, 'cold')).toBe(0);
    expect(hurt(bears(['ring-of-warmth'], { attuned: [] }), 9, 'cold')).toBe(9);
  });

  it('gives Immunity to its conditions', () => {
    const match = bears(['periapt-of-proof-against-poison']);
    inflict(match, 'a', 'poisoned');
    expect(value(match, 'a', 'conditions')).toEqual([]);
  });

  it('sets an ability score, with no effect on one as high', () => {
    const str = (score: number) =>
      value(bears(['gauntlets-of-ogre-power'], { fields: { ability: { str: score, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }), 'a', "curAbility['str']");
    expect([str(16), str(20)]).toEqual([19, 20]);
  });

  it('raises an ability score by 2, up to its maximum, once it is tossed into orbit', () => {
    const stone = (score: number) => bears(['ioun-stone-of-strength'], { fields: { ability: { str: score, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } });
    const str = (score: number) => {
      const match = stone(score);
      match.advance();
      choose(match, 'a', 'tossStone', { item: 'ioun-stone-of-strength' });
      match.advance();
      return value(match, 'a', "curAbility['str']");
    };
    expect(value(stone(16), 'a', "curAbility['str']")).toBe(16);
    expect([str(16), str(19), str(20)]).toEqual([18, 20, 20]);
  });

  it('seizes and stows an orbiting stone, which then does nothing', () => {
    const match = bears(['ioun-stone-of-strength'], { fields: { ability: { str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } });
    match.advance();
    choose(match, 'a', 'tossStone', { item: 'ioun-stone-of-strength' });
    match.advance();
    choose(match, 'a', 'endTurn');
    match.advance();
    choose(match, 'b', 'endTurn');
    match.advance();
    choose(match, 'a', 'seizeStones', { item: 'ioun-stone-of-strength' });
    match.advance();
    expect(value(match, 'a', "curAbility['str']")).toBe(16);
  });

  it('adds 5 to Sleight of Hand checks, and gives no proficiency', () => {
    const match = bears(['gloves-of-thievery'], { rolls: [10] });
    rule(match, 'a', 'callFor', { dc: 14, other: '', near: true });
    act(match, 'a', 'skillCheck', { skill: 'sleightOfHand', ability: 'dex' });
    // 10 on the die, +2 Dexterity, +5.
    expect(signals(match, 'check.rolled').at(-1)!.total).toBe(17);
    expect(value(match, 'a', "skillBonus['sleightOfHand']")).toBe(2);
  });

  it('gives a proficiency its bearer lacks', () => {
    expect(value(bears(['lessons'], { entities: [LESSONS] }), 'a', "skillBonus['sleightOfHand']")).toBe(2 + 2);
    const trained = bears(['war-banner'], { entities: [BANNER], fields: { weaponTraining: [] } });
    expect([value(trained, 'a', "armorTrained['heavy']"), value(trained, 'a', "weaponTrained['martial']")]).toEqual([true, true]);
  });

  /** How many d20s `b`'s bow rolls against `a`, who wears the cloak. */
  const shotAt = (match: Match) => {
    const before = d20s(match);
    act(match, 'b', 'attack', { weapon: 'bow', target: 'a' });
    return d20s(match) - before;
  };
  const cloaked = (rolls: number[], fieldsOfA: Record<string, unknown> = {}) => {
    const match = bears(['cloak-of-displacement'], { b: { at: [8, 2], wields: ['bow'] }, rolls, fields: fieldsOfA });
    act(match, 'a', 'endTurn', {});
    return match;
  };

  it('gives attacks against its bearer Disadvantage', () => {
    expect(shotAt(cloaked([15, 1]))).toBe(2);
  });

  it('stops displacing once its bearer takes damage, until the start of its next turn', () => {
    const match = cloaked([15, 1, 15]);
    rule(match, 'a', 'hurt', { amount: 1, damageType: 'fire' });
    expect(shotAt(match)).toBe(1);
    act(match, 'b', 'endTurn', {});
    act(match, 'a', 'endTurn', {});
    expect(shotAt(match)).toBe(2);
  });

  it('is suppressed while its bearer’s Speed is 0', () => {
    expect(shotAt(cloaked([15], { speed: 0 }))).toBe(1);
  });

  it('takes a roll away from the damage of its types', () => {
    expect(hurt(bears(['bracer'], { entities: [BRACER], rolls: [3] }), 9, 'slashing')).toBe(6);
  });
});

describe('magic weapons and armor', () => {
  const swing = (weapon: string, rolls: number[], b: Partial<Who> = {}) => {
    const match = duel({ wields: [weapon] }, b, { rolls, entities: from(weapon) });
    attack(match, weapon);
    return match;
  };

  it('adds a magic weapon’s bonus to the attack and the damage', () => {
    // 9 + 3 + 2 is 14: a hit on 15 only with the +1.
    expect(lost(swing('longsword-plus-1', [9, 1], { fields: { statedAc: 15, hitDice: 20 } }))).toBe(5);
  });

  /** `a` holding one magic weapon that waits on a command, attuned to it unless said otherwise. */
  const armed = (weapon: string, rolls: number[] = [], attuned = [weapon], b: Partial<Who> = {}) =>
    duel({ wields: [weapon], fields: { attuned } }, b, { rolls, entities: from(weapon) });
  const command = (match: Match, weapon: string) => act(match, 'a', 'commandWeapon', { weapon });
  const reach = (match: Match) => [value(match, 'a', 'shineBright'), value(match, 'a', 'shineReach')];

  it('deals a Flame Tongue’s fire only while it is ablaze, which lights 40 feet and 40 more', () => {
    const cold = armed('flame-tongue', [10, 4]);
    attack(cold, 'flame-tongue');
    expect([lost(cold), reach(cold)]).toEqual([4 + 3, [0, 0]]);
    const match = armed('flame-tongue', [10, 4, 2, 3]);
    command(match, 'flame-tongue');
    expect([fields(match, 'a').bonus, reach(match)]).toEqual([0, [40, 80]]);
    attack(match, 'flame-tongue');
    expect(lost(match)).toBe(4 + 3 + 5);
    expect(signals(match, 'wound.incoming').map((s) => s.damageType)).toEqual(['slashing', 'fire']);
  });

  it('puts a Flame Tongue out on the same command, or when it is stowed', () => {
    const match = armed('flame-tongue');
    command(match, 'flame-tongue');
    act(match, 'a', 'stow', { weapon: 'flame-tongue' });
    expect([reach(match), fields(match, 'a').ablaze]).toEqual([[0, 0], []]);
  });

  it('offers the command only to one attuned', () => {
    expect(offers(armed('flame-tongue', [], []))).not.toContain('commandWeapon');
    expect(offers(armed('flame-tongue'))).toContain('commandWeapon');
  });

  it('gives a Sun Blade no blade until it is commanded, and the hilt attacks nothing', () => {
    const match = armed('sun-blade');
    expect(attacks(match)).toEqual([]);
    command(match, 'sun-blade');
    expect([attacks(match), reach(match)]).toEqual([['sun-blade'], [15, 30]]);
  });

  it('deals 1d8 more Radiant damage to an Undead with a Sun Blade', () => {
    for (const [creatureType, damage] of [['undead', 4 + 3 + 2 + 5], ['humanoid', 4 + 3 + 2]] as const) {
      const match = armed('sun-blade', [10, 4, 5], ['sun-blade'], { fields: { creatureType, hitDice: 20 } });
      command(match, 'sun-blade');
      attack(match, 'sun-blade');
      expect([creatureType, lost(match)]).toEqual([creatureType, damage]);
    }
  });

  it('widens and narrows a Sun Blade’s sunlight by 5 feet, from 10 to 30', () => {
    const match = armed('sun-blade');
    command(match, 'sun-blade');
    act(match, 'a', 'tuneBlade', { feet: 5 });
    expect([fields(match, 'a').action, reach(match)]).toEqual([0, [20, 40]]);
  });

  it('deals extra damage only against the creature types it names', () => {
    expect(lost(swing('dragon-slayer', [10, 4]))).toBe(4 + 3 + 1);
    expect(lost(swing('dragon-slayer', [10, 4, 1, 2, 3], { fields: { creatureType: 'dragon', hitDice: 20 } }))).toBe(8 + 6);
  });

  it('marks every weapon with a power of its own as magical', () => {
    const content = readContent(registry, 'dnd-5e-2024');
    for (const id of ['longsword-plus-1', 'flame-tongue', 'dragon-slayer', 'sun-blade']) expect([id, content.entries.get(id)!.fields.magical]).toEqual([id, true]);
  });

  it('deals the damage type the weapon says', () => {
    const match = armed('sun-blade', [10, 4]);
    command(match, 'sun-blade');
    attack(match, 'sun-blade');
    expect(signals(match, 'wound.incoming')[0].damageType).toBe('radiant');
  });

  it('adds magic armor’s bonus only while it is worn', () => {
    const match = duel({ fields: { statedAc: 0, armorTraining: ['heavy'] } }, {}, { entities: from('chain-mail-plus-1'), links: wears('a', 'chain-mail-plus-1') });
    expect(value(match, 'a', 'armorClass')).toBe(17);
    rule(match, 'a', 'doffArmor');
    expect(value(match, 'a', 'armorClass')).toBe(12);
  });
});

describe('an item that raises Constitution', () => {
  const AMULET = { id: 'amulet', kind: 'item', fields: { name: 'amulet', setsAbility: 'con', setsScore: 19 } };
  const IOUN = { id: 'ioun', kind: 'item', fields: { name: 'ioun', raisesAbility: 'con', raisesBy: 2 } };
  const bearer = (item: typeof AMULET | typeof IOUN, fields: Record<string, unknown> = {}) =>
    duel({ fields: { hitDice: 4, ...fields } }, {}, { entities: [item], links: [{ rel: 'holds', from: 'a', to: item.id }] });
  const most = (match: Match) => value(match, 'a', 'hpMax') as number;

  it('raises the Hit Point maximum by the higher modifier for each Hit Die', () => {
    const plain = most(duel({ fields: { hitDice: 4 } }));
    // The bearer's own Constitution is 12: 19 gives three more a die, and 14 one more.
    expect([most(bearer(AMULET)) - plain, most(bearer(IOUN)) - plain]).toEqual([12, 4]);
  });

  it('takes what it added with it, and the Hit Points above what is left', () => {
    const before = most(bearer(AMULET));
    const match = bearer(AMULET, { hp: before });
    rule(match, 'a', 'removeItem', { item: 'amulet' });
    expect([most(match), fields(match, 'a').hp]).toEqual([before - 12, before - 12]);
  });
});

describe('what reaches no further than the rules let it', () => {
  it('rolls no extra dice on one the hit knocks out', () => {
    const match = duel({ wields: ['flame-tongue'] }, { fields: { hp: 1 } }, { rolls: [15, 3], entities: from('flame-tongue') });
    attack(match, 'flame-tongue');
    act(match, 'a', 'knockOutBlow', {});
    expect([fields(match, 'b').hp, value(match, 'b', 'unconscious'), signals(match, 'wound.incoming').length]).toEqual([1, true, 1]);
  });

  it('leaves one a Push moves where the Push put it, not where it was stepping', () => {
    const match = duel({ at: [4, 2] }, { ...master('warhammer'), at: [3, 2] }, { rolls: [10, 1] });
    act(match, 'a', 'move', { to: { x: 5, y: 2, z: 0 } });
    act(match, 'b', 'opportunityAttack', { weapon: 'warhammer', target: 'a' });
    act(match, 'b', 'pushTarget', { target: 'a' });
    expect([fields(match, 'a').pos, fields(match, 'a').movement]).toEqual([{ x: 6, y: 2, z: 0 }, 30]);
  });

  it('gives a Cleave no one who charmed the attacker', () => {
    const match = table([
      { id: 'a', ...master('greataxe') },
      { id: 'b', at: [2, 2], fields: { hitDice: 20 } },
      { id: 'c', at: [2, 3], side: 'b', fields: { hitDice: 20 } },
    ], { entities: from('greataxe'), rolls: [10, 6] });
    inflict(match, 'a', 'charmed', 'c');
    attack(match, 'greataxe');
    expect(offers(match)).not.toContain('cleaveAttack');
  });

  it('offers no ranged attack of a stat block as an Opportunity Attack', () => {
    const spit = { id: 'spit', kind: 'attack', fields: { name: 'Spit', die: 6, damageType: 'acid', ranged: true, range: 30, longRange: 60 } };
    const match = table([{ id: 'a' }, { id: 'b', fields: { statBlock: ['hound'] } }], { blocks: [spit, ...BITE], links: [...FANGS, { rel: 'strikes', from: 'hound', to: 'spit' }] });
    act(match, 'a', 'move', { to: { x: 0, y: 2, z: 0 } });
    expect(match.request().options.filter((o) => o.intent === 'opportunityStrike').map((o) => o.params.attack)).toEqual(['fang']);
  });

  it('makes the Light extra attack with a second of a kind only once it is in hand', () => {
    const match = duel({ wields: ['dagger'], fields: { extra: ['dagger'], stowed: ['dagger'] } }, {}, { rolls: [10, 1] });
    attack(match, 'dagger');
    expect(offers(match)).not.toContain('offHandAttack');
    act(match, 'a', 'draw', { weapon: 'dagger' });
    expect(offers(match)).toContain('offHandAttack');
  });

  it('refuses a second copy of a weapon it does not carry', () => {
    expect(() => duel({ wields: ['club'], fields: { extra: ['mace'] } })).toThrow(/a second copy is of a weapon it carries/);
  });
});
