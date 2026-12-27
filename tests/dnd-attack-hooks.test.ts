// What an attack tells, and what can change it: the hooks a class or a monster uses (docs/rulesets/dnd-5e-2024.md "Writing a
// class"). tests/fixtures/dnd-attack-hooks.yaml uses each as the class feature its test is named for would.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, fixture, rollSaves } from './helpers.ts';
import { d20s, fields, offers, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const reg = withModule(fixture('dnd-attack-hooks'));
const weapon = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 6, damageType: 'slashing', ...more } });
const WEAPONS = [
  weapon('rapier', { properties: ['finesse'], damageType: 'piercing' }),
  weapon('fang', { advantageDie: 4 }),
  weapon('brand', { extraDice: 1, extraDie: 6, extraType: 'fire' }),
  weapon('axe', { mastery: 'topple' }),
];
const HOUND = [
  { id: 'hound', kind: 'statBlock', fields: { name: 'hound', size: 'medium', cr: '1', hitDice: 4, speed: 30, ability: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 8 }, ac: 10 } },
  { id: 'bite', kind: 'attack', fields: { name: 'bite', dice: 1, die: 6, damageType: 'piercing', ability: 'str' } },
];
const BITES = [{ rel: 'strikes', from: 'hound', to: 'bite' }];
const gifts = (...names: string[]) => ({ gifts: names });

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  choose(match, seat, intent, params);
  rollSaves(match);
};
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const dice = (match: Match, d: number) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === d).length;
/** `a` beside `b`, with the weapons above, and dice for what follows Initiative. */
const pair = (a: Partial<Who>, b: Partial<Who>, rolls: number[], more: Table = {}, others: Who[] = []) =>
  table([{ id: 'a', wields: ['club'], ...a }, { id: 'b', ...b }, ...others], { reg, rolls, ...more, entities: [...WEAPONS, ...(more.entities ?? [])] });
const swing = (match: Match, id = 'club', target = 'b') => act(match, 'a', 'attack', { weapon: id, target });

describe('whether an attack roll had Advantage', () => {
  // Every attack on the Restrained has Advantage.
  const held = { has: 'restrained' };

  it('is told with the attack', () => {
    for (const [a, b, edge] of [[{}, {}, 0], [{}, held, 1], [{ has: 'poisoned' }, {}, -1]] as [Partial<Who>, Partial<Who>, number][]) {
      const match = pair(a, b, edge === 0 ? [15, 2] : [15, 15, 2]);
      swing(match);
      expect([signals(match, 'attack.hit')[0].edge, signals(match, 'attack.dealt')[0].edge, signals(match, 'attack.rolled')[0].edge]).toEqual([edge, edge, edge]);
    }
  });

  it('counts what hinders the attacker, so one Poisoned, Prone or Restrained cancels it', () => {
    for (const condition of ['poisoned', 'prone', 'restrained']) {
      const match = pair({ wields: ['fang'], has: condition }, held, [15, 2]);
      swing(match, 'fang');
      expect([condition, signals(match, 'attack.hit')[0].edge, dice(match, 4)]).toEqual([condition, 0, 0]);
    }
  });

  it('counts what a feature gives the D20 Test, so a weapon’s extra die for Advantage is rolled', () => {
    const match = pair({ wields: ['fang'], fields: gifts('guided') }, {}, [15, 15, 2, 4]);
    swing(match, 'fang');
    expect([signals(match, 'attack.hit')[0].edge, dice(match, 4), lost(match)]).toEqual([1, 1, 9]);
  });

  it('can be denied to every attack roll, as Elusive does until its owner is Incapacitated', () => {
    const match = pair({ fields: gifts('guided') }, { fields: gifts('elusive') }, [15, 2]);
    swing(match);
    expect(signals(match, 'attack.hit')[0].edge).toBe(0);
    const stunned = pair({}, { fields: gifts('elusive'), has: 'stunned' }, [15, 15, 2]);
    swing(stunned);
    expect(signals(stunned, 'attack.hit')[0].edge).toBe(1);
  });

  it('can be given up once all is counted, as Brutal Strike does for a die of damage', () => {
    const match = pair({ fields: gifts('brutal') }, {}, [15, 2, 7]);
    swing(match);
    act(match, 'a', 'useGift');
    expect([d20s(match) - 2, signals(match, 'attack.hit')[0].edge, lost(match)]).toEqual([1, 0, 2 + 3 + 7]);
    // With Disadvantage from anywhere it isn't offered.
    const poisoned = pair({ fields: gifts('brutal'), has: 'poisoned' }, {}, [15, 2]);
    swing(poisoned);
    expect([offers(poisoned).includes('useGift'), lost(poisoned)]).toEqual([false, 5]);
  });
});

describe('what an attack that hits deals', () => {
  const HELD = { has: 'restrained' };

  it('can be added to before any is dealt, as Sneak Attack does once a turn', () => {
    const match = pair({ wields: ['rapier'], fields: { ...gifts('sneak'), attacksPerAction: 2 } }, HELD, [15, 15, 2, 2, 3, 15, 15, 1]);
    swing(match, 'rapier');
    expect(lost(match)).toBe(2 + 3 + 5);
    swing(match, 'rapier');
    expect(lost(match)).toBe(10 + 1 + 3);
  });

  it('doubles the dice added on a Critical Hit, and adds none where the attack doesn’t earn them', () => {
    const match = pair({ wields: ['rapier'], fields: { ...gifts('sneak') } }, { ...HELD, fields: { hitDice: 9 } }, [20, 15, 2, 2, 3, 3, 4, 4]);
    swing(match, 'rapier');
    expect(match.log.filter((e) => e.t === 'roll' && (e as { d: number }).d === 6).map((e) => (e as unknown as { n: number }).n)).toEqual([2, 4]);
    // Neither a club nor an attack with nothing for it.
    const club = pair({ fields: gifts('sneak') }, HELD, [15, 15, 2]);
    swing(club);
    const level = pair({ wields: ['rapier'], fields: gifts('sneak') }, {}, [15, 2]);
    swing(level, 'rapier');
    expect([lost(club), lost(level)]).toEqual([5, 5]);
  });

  it('comes to one amount, which Resistance halves once', () => {
    const match = pair({ wields: ['rapier'], fields: gifts('sneak') }, { ...HELD, fields: { resists: ['piercing'] } }, [15, 15, 2, 2, 3]);
    swing(match, 'rapier');
    // 5 and 5 halved apart would be 4.
    expect(lost(match)).toBe(5);
  });

  it('can be halved after that, as Uncanny Dodge does for a Reaction', () => {
    const match = pair({ wields: ['rapier'], fields: gifts('sneak') }, { ...HELD, fields: gifts('dodge') }, [15, 15, 2, 3, 3]);
    swing(match, 'rapier');
    act(match, 'b', 'useGift');
    expect([lost(match), fields(match, 'b').reaction, signals(match, 'blow.bracing')[0].amount]).toEqual([5, 0, 11]);
    const passed = pair({}, { fields: gifts('dodge') }, [15, 2]);
    swing(passed);
    act(passed, 'b', 'holdReaction');
    expect([lost(passed), fields(passed, 'b').reaction]).toEqual([5, 1]);
  });

  it('is halved as a whole, a weapon’s second type and a mark’s extra damage with it', () => {
    const match = pair({ wields: ['brand'] }, { fields: gifts('dodge') }, [15, 2, 4]);
    swing(match, 'brand');
    act(match, 'b', 'useGift');
    // 5 slashing and 4 fire: 9 halved is 4.
    expect([lost(match), signals(match, 'blow.bracing')[0].damageTypes, signals(match, 'blow.braced')[0].left]).toEqual([4, ['slashing', 'fire'], 4]);
    const marked = pair({}, { fields: gifts('dodge') }, [15, 2, 5], {
      entities: [{ id: 'mark', kind: 'effect', fields: { source: 'a', extraDice: 1, extraDie: 6, extraType: 'force' } }],
      links: [{ rel: 'affects', from: 'mark', to: 'b' }],
    });
    swing(marked);
    act(marked, 'b', 'useGift');
    // 5 and 5 halved apart would be 4.
    expect(lost(marked)).toBe(5);
  });

  it('can be reduced in all, as Deflect Attacks does, and says when nothing was left', () => {
    // 5 slashing and 4 fire, less 3 + 2.
    const match = pair({ wields: ['brand'] }, { fields: gifts('deflect') }, [15, 2, 4, 3]);
    swing(match, 'brand');
    act(match, 'b', 'useGift');
    expect([lost(match), lost(match, 'a'), signals(match, 'blow.braced')[0].left]).toEqual([4, 0, 4]);
    // Reduced to nothing, some of it goes back.
    const all = pair({ wields: ['brand'] }, { fields: gifts('deflect') }, [15, 2, 4, 9]);
    swing(all, 'brand');
    act(all, 'b', 'useGift');
    expect([lost(all), lost(all, 'a')]).toEqual([0, 1]);
    // What was taken off this hit doesn't follow to the next.
    expect([fields(all, 'b').blowCut, fields(all, 'b').blowHalved, fields(all, 'b').blowSum]).toEqual([0, false, 0]);
  });

  it('can be reduced by one who was not hit, as Cutting Words does', () => {
    const match = pair({}, {}, [15, 4, 3], {}, [{ id: 'c', at: [4, 4], side: 'b', fields: gifts('cutting') }]);
    swing(match);
    expect([lost(match), fields(match, 'c').reaction]).toEqual([4 + 3 - 3, 0]);
  });

  it('has a penalty taken off before it is halved', () => {
    // 4 and 3 less 3 is 4, halved to 2.
    const match = pair({}, { fields: gifts('dodge') }, [15, 4, 3], {}, [{ id: 'c', at: [4, 4], side: 'b', fields: gifts('cutting') }]);
    swing(match);
    act(match, 'b', 'useGift');
    expect(lost(match)).toBe(2);
  });

  it('is told once for each hit, whatever the attack is made with', () => {
    const both = gifts('sneak', 'withdraw');
    const start = (a: Partial<Who>, rolls: number[], more: Table = {}) => pair({ ...a, fields: { ...a.fields, ...both } }, { fields: { ...gifts('dodge'), hitDice: 9 } }, rolls, more);
    const told = (match: Match) => {
      act(match, 'b', 'useGift');
      return [signals(match, 'blow.dealing'), signals(match, 'blow.bracing')].map((all) => all.map((args) => [args.form, args.using]))
        .concat([[signals(match, 'blow.braced').length], fields(match, 'a').overs]);
    };
    const swung = start({}, [15, 2]);
    swing(swung);
    expect(told(swung)).toEqual([[['weapon', 'club']], [['weapon', 'club']], [1], ['weapon hit']]);
    const punched = start({}, [15]);
    act(punched, 'a', 'punch', { target: 'b' });
    expect(told(punched)).toEqual([[['unarmed', '']], [['unarmed', '']], [1], ['unarmed hit']]);
    const bitten = start({ wields: [], fields: { statBlock: ['hound'] } }, [15, 2], { blocks: HOUND, links: BITES });
    act(bitten, 'a', 'useAttack', { attack: 'bite', target: 'b' });
    expect(told(bitten)).toEqual([[['statBlock', 'bite']], [['statBlock', 'bite']], [1], ['statBlock hit']]);
    const shot = start({ knows: ['bolt'], fields: { castsAs: 5 } }, [15, 15, 2, 2]);
    act(shot, 'a', 'cast', { spell: 'bolt', target: 'b' });
    expect(told(shot)).toEqual([[['spell', 'bolt']], [['spell', 'bolt']], [1], ['spell hit']]);
    const clubbed = start({ wields: ['bow'] }, [15, 2]);
    clubbed.adjudicate('referee', 'a', 'improvise', { weapon: 'bow', target: 'b' });
    clubbed.advance();
    expect(told(clubbed)).toEqual([[['weapon', 'bow']], [['weapon', 'bow']], [1], ['weapon hit']]);
  });

  it('is told to nobody where neither creature asks', () => {
    const match = pair({}, {}, [15, 2]);
    swing(match);
    expect(['attack.prepare', 'attack.weighed', 'weapon.striking', 'blow.dealing', 'blow.bracing', 'blow.braced', 'attack.over'].flatMap((name) => signals(match, name))).toEqual([]);
  });

  it('says at the end what a miss dealt, as Graze does', () => {
    const match = pair({ wields: ['maul'], fields: { ...gifts('withdraw'), mastered: ['maul'] } }, {}, [2], { entities: [weapon('maul', { mastery: 'graze' })] });
    swing(match, 'maul');
    expect([lost(match), signals(match, 'attack.over')[0].dealt]).toEqual([3, 3]);
  });

  it('is followed by the end of the attack, for a miss and for one that kills too', () => {
    const match = pair({ fields: { ...gifts('withdraw'), attacksPerAction: 2 } }, { fields: { hp: 1 } }, [2, 20, 4, 4]);
    swing(match);
    swing(match);
    act(match, 'a', 'finishOff');
    expect(fields(match, 'a').overs).toEqual(['weapon missed', 'weapon hit critical']);
  });
});

describe('what can change an attack roll', () => {
  it('can have Disadvantage as an Opportunity Attack alone, as Escape the Horde gives', () => {
    const match = pair({ fields: gifts('horde') }, { wields: ['club'] }, [15, 15, 2, 15, 2]);
    act(match, 'a', 'move', { mode: 'walk', to: { x: 0, y: 2, z: 0 } });
    act(match, 'b', 'opportunityAttack', { target: 'a', weapon: 'club' });
    expect(signals(match, 'attack.rolled').at(-1)!.edge).toBe(-1);
    const [prepared] = signals(match, 'attack.prepare');
    expect([prepared.opportunity, prepared.form, prepared.using, prepared.ability]).toEqual([true, 'weapon', 'club', 'str']);
    // The same creature on its own turn attacks as ever.
    act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 2, z: 0 } });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
    expect([signals(match, 'attack.prepare').at(-1)!.opportunity, signals(match, 'attack.rolled').at(-1)!.edge]).toEqual([false, 0]);
  });

  it('meets Half Cover near an ally with no effect on either, as Smite of Protection gives', () => {
    const paladin = { id: 'c', at: [3, 2], side: 'b', fields: gifts('smite') } as Who;
    // 7 + 5 meets Armor Class 12, and not 10 + 4 from Half Cover's 2.
    const open = pair({}, { fields: { statedAc: 12 } }, [7, 2], {}, [paladin]);
    swing(open);
    const under = pair({}, { fields: { statedAc: 12 } }, [7], {}, [paladin]);
    rule(under, 'c', 'raiseSmite');
    swing(under);
    expect([lost(open), lost(under)]).toEqual([5, 0]);
  });

  it('can gain a bonus for another’s attack, as Sundering Blow gives', () => {
    const blow = (source: string) => pair({}, { fields: { statedAc: 20 } }, [11, 2], {
      entities: [{ id: 'crack', kind: 'effect', fields: { source, sundered: true } }], links: [{ rel: 'affects', from: 'crack', to: 'b' }],
    });
    const other = blow('b');
    swing(other);
    const own = blow('a');
    swing(own);
    // 11 + 5 misses 20, and 5 more hits it.
    expect([lost(other), lost(own)]).toEqual([5, 0]);
  });

  it('can be turned aside for being a melee attack, as Parry does', () => {
    const match = pair({}, { fields: gifts('parry') }, [6]);
    swing(match);
    expect([lost(match), fields(match, 'b').reaction]).toEqual([0, 0]);
    const shot = pair({ wields: ['bow'], at: [1, 2] }, { at: [6, 2], fields: gifts('parry') }, [6, 2]);
    swing(shot, 'bow');
    expect([lost(shot) > 0, fields(shot, 'b').reaction]).toEqual([true, 1]);
  });
});

describe('what an attack is made with', () => {
  const nimble = { ability: { str: 8, dex: 18, con: 12, int: 10, wis: 13, cha: 8 } };

  it('can use another ability, die and damage type with no effect about, as Martial Arts does', () => {
    const match = pair({ fields: { ...gifts('martial'), ...nimble } }, {}, [10, 5, 10, 7]);
    act(match, 'a', 'punch', { target: 'b' });
    expect([lost(match), signals(match, 'wound.taken')[0].damageType]).toEqual([5 + 4, 'force']);
    const club = pair({ fields: { ...gifts('martial'), ...nimble } }, {}, [10, 7]);
    swing(club);
    expect([lost(club), dice(club, 8), signals(club, 'weapon.striking')[0].target]).toEqual([7 + 4, 1, 'b']);
  });

  it('can set the DC of a Grapple and a Shove by another ability', () => {
    expect([value(pair({ fields: { ...gifts('martial'), ...nimble } }, {}, []), 'a', 'unarmedDc'), value(pair({ fields: nimble }, {}, []), 'a', 'unarmedDc')]).toEqual([14, 9]);
    for (const [intent, more] of [['grapple', {}], ['shove', { outcome: 'prone' }]] as const) {
      const match = pair({ wields: [], fields: { ...gifts('martial'), ...nimble } }, {}, [10]);
      act(match, 'a', intent, { target: 'b', ...more });
      act(match, 'b', 'braceStr');
      expect(signals(match, 'save.rolled')[0]).toMatchObject({ dc: 14, saved: false });
    }
  });

  it('can use another mastery property for one attack, as Tactical Master does', () => {
    const skilled = { wields: ['axe'], fields: { ...gifts('tactical'), mastered: ['axe'] } };
    const match = pair(skilled, {}, [15, 2]);
    swing(match, 'axe');
    act(match, 'a', 'chooseTactic', { property: 'sap' });
    expect([value(match, 'b', 'effects.exists(e, e.sapped)'), signals(match, 'save.rolled')]).toEqual([true, []]);
    // Or its own.
    const own = pair(skilled, {}, [15, 2, 1]);
    swing(own, 'axe');
    act(own, 'a', 'holdReaction');
    expect([value(own, 'b', 'effects.exists(e, e.sapped)'), value(own, 'b', 'prone')]).toEqual([false, true]);
    // And none where it can't use the weapon's.
    const unskilled = pair({ wields: ['axe'], fields: gifts('tactical') }, {}, [15, 2]);
    swing(unskilled, 'axe');
    expect(offers(unskilled)).not.toContain('chooseTactic');
  });
});

describe('an attack of a stat block', () => {
  /** `a`, a hound with one attack, beside `b`. */
  const beast = (attack: Record<string, unknown>, b: Partial<Who>, rolls: number[], ...names: string[]) =>
    pair({ wields: [], fields: { statBlock: ['hound'], ...gifts(...names) } }, b, rolls, {
      blocks: [HOUND[0], { id: 'bite', kind: 'attack', fields: { name: 'bite', dice: 1, die: 6, damageType: 'piercing' } },
        { id: attack.id as string, kind: 'attack', fields: { name: 'it', dice: 1, die: 6, damageType: 'piercing', ...(attack.fields as object) } }],
      links: [...BITES, { rel: 'strikes', from: 'hound', to: attack.id as string }],
    });
  const use = (match: Match, attack: string) => act(match, 'a', 'useAttack', { attack, target: 'b' });
  const venom = (more: Record<string, unknown> = {}) => ({ id: 'venom', fields: { moreDice: 1, moreDie: 8, moreFlat: 1, moreType: 'necrotic', ...more } });
  const spear = { id: 'spear', fields: { thrown: true, range: 20, longRange: 60 } };

  it('says which it was, so that a rule of one is not the other’s', () => {
    const match = beast(venom(), {}, [15, 2, 4]);
    use(match, 'venom');
    expect(value(match, 'b', 'poisoned')).toBe(true);
    const other = beast(venom(), {}, [15, 2]);
    use(other, 'bite');
    expect(value(other, 'b', 'poisoned')).toBe(false);
  });

  it('deals a second type of damage, and says what the target took of each', () => {
    const match = beast(venom(), { fields: { resists: ['necrotic'] } }, [15, 2, 5]);
    use(match, 'venom');
    // 2 + 3 piercing, and half of 5 + 1 necrotic.
    expect([lost(match), fields(match, 'b').drained, fields(match, 'a').drained]).toEqual([8, 8, 3]);
    expect(signals(match, 'wound.taken').map((args) => [args.damageType, args.amount])).toEqual([['piercing', 5], ['necrotic', 3]]);
    // Twice the dice of both on a Critical Hit, and the second type is part of what is halved.
    const critical = beast(venom(), { fields: { ...gifts('dodge'), hitDice: 9 } }, [20, 2, 2, 5, 5]);
    use(critical, 'venom');
    act(critical, 'b', 'useGift');
    expect(lost(critical)).toBe(Math.floor((2 + 2 + 3 + 5 + 5 + 1) / 2));
  });

  it('is one blow, so a second type fails no second Death Saving Throw', () => {
    const match = beast(venom(), { has: 'unconscious', fields: { hp: 0 } }, [15, 15, 2, 2, 4, 4]);
    use(match, 'venom');
    expect(signals(match, 'wound.taken')).toHaveLength(2);
    expect(fields(match, 'b').failures).toBe(2);
  });

  it('knocks Prone what is no larger than it says', () => {
    const felled = (proneUpTo: string | undefined, size: string) => {
      const match = beast({ id: 'slam', fields: { knocksProne: true, ...(proneUpTo ? { proneUpTo } : {}) } }, { at: [2, 2], fields: { size, hitDice: 9 } }, [15, 2]);
      use(match, 'slam');
      return value(match, 'b', 'prone');
    };
    expect([felled('medium', 'medium'), felled('medium', 'large'), felled(undefined, 'large'), felled(undefined, 'huge'), felled('huge', 'huge')])
      .toEqual([true, false, true, false, true]);
  });

  it('that is melee or ranged is a melee attack within its reach and a ranged one past it', () => {
    const near = beast(spear, {}, [15, 2]);
    use(near, 'spear');
    const far = beast(spear, { at: [4, 2] }, [15, 2]);
    use(far, 'spear');
    const long = beast(spear, { at: [8, 2] }, [15, 15, 2]);
    use(long, 'spear');
    expect([near, far, long].map((match) => [signals(match, 'blow.landed')[0].ranged, signals(match, 'attack.rolled')[0].edge])).toEqual([[false, 0], [true, 0], [true, -1]]);
    expect(offers(beast(spear, { at: [14, 2] }, []))).not.toContain('useAttack');
  });

  it('can do something whether it hits or misses, as a spear that comes back does', () => {
    const missed = beast(spear, { at: [4, 2] }, [2], 'spear');
    use(missed, 'spear');
    const hit = beast(spear, { at: [4, 2] }, [15, 2], 'spear');
    use(hit, 'spear');
    const near = beast(spear, {}, [15, 2], 'spear');
    use(near, 'spear');
    expect([missed, hit, near].map((match) => fields(match, 'a').returned)).toEqual([1, 1, 0]);
    expect([signals(missed, 'attack.over')[0].dealt, signals(hit, 'attack.over')[0].dealt]).toEqual([0, 5]);
  });

  it('may be used as an Opportunity Attack where it is melee or ranged', () => {
    const match = beast(spear, { at: [2, 2] }, []);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 2, z: 0 } });
    expect(match.request().options.filter((o) => o.intent === 'opportunityStrike').map((o) => o.params.attack).sort()).toEqual(['bite', 'spear']);
  });
});

describe('a spell with an attack roll of its own', () => {
  it('tells and is told what any attack is', () => {
    const match = pair({ fields: gifts('horde') }, { fields: gifts('dodge') }, [15, 6]);
    match.adjudicate('referee', 'a', 'spark', { target: 'b' });
    match.advance();
    act(match, 'b', 'useGift');
    expect([lost(match), signals(match, 'attack.prepare').map((args) => [args.form, args.magical])]).toEqual([3, [['spell', true]]]);
  });
});

describe('a spell attack whose damage type its caster has changed', () => {
  it('tells the type it deals', () => {
    const match = pair({ knows: ['bolt'], fields: { castsAs: 5, ...gifts('transmuted') } }, { at: [6, 2], fields: gifts('dodge') }, [15, 2, 4]);
    act(match, 'a', 'cast', { spell: 'bolt', target: 'b' });
    act(match, 'b', 'useGift');
    expect([signals(match, 'blow.bracing')[0].damageType, signals(match, 'wound.taken')[0].damageType, lost(match)]).toEqual(['cold', 'cold', 3]);
  });
});

describe('the least roll that is a Critical Hit', () => {
  const critical = (match: Match) => signals(match, 'attack.rolled')[0].critical;

  it('is 19 or 18 with a weapon or an Unarmed Strike for one who has the feature, and 20 without', () => {
    for (const [names, roll, expected] of [[[], 19, false], [['improved'], 19, true], [['improved'], 18, false], [['improved', 'superior'], 18, true], [['superior'], 17, false]] as [string[], number, boolean][]) {
      const match = pair({ fields: gifts(...names) }, {}, [roll, 2, ...(expected ? [2] : [])]);
      swing(match);
      const fist = pair({ fields: gifts(...names) }, {}, [roll]);
      act(fist, 'a', 'punch', { target: 'b' });
      expect([names, roll, critical(match), critical(fist)]).toEqual([names, roll, expected, expected]);
    }
  });

  it('hits only where the total does, which a 20 alone need not', () => {
    const match = pair({ fields: gifts('improved') }, { fields: { statedAc: 25 } }, [19]);
    swing(match);
    expect([critical(match), lost(match)]).toEqual([false, 0]);
  });

  it('stays 20 for a spell and for a stat block’s own attack', () => {
    const spell = pair({ knows: ['bolt'], fields: { castsAs: 5, ...gifts('improved') } }, { at: [6, 2] }, [19, 2, 2]);
    act(spell, 'a', 'cast', { spell: 'bolt', target: 'b' });
    const bite = pair({ wields: [], fields: { statBlock: ['hound'], ...gifts('improved') } }, {}, [19, 2], { blocks: HOUND, links: BITES });
    act(bite, 'a', 'useAttack', { attack: 'bite', target: 'b' });
    expect([critical(spell), critical(bite)]).toEqual([false, false]);
  });
});

describe('a die already changed', () => {
  it('is read as it stands, so a second feature is not spent on a test the first has turned', () => {
    // A reroll of 20 passes, so the inspiration is kept.
    const saved = pair({ knows: ['hold'], fields: { castsAs: 5 } }, { at: [6, 2], fields: { ...gifts('indomitable'), dice: 1 } }, [2, 20]);
    act(saved, 'a', 'cast', { spell: 'hold', target: 'b' });
    expect([signals(saved, 'save.rolled')[0].saved, fields(saved, 'b').dice, signals(saved, 'd20.rolled').at(-1)!.total]).toEqual([true, 1, 3]);
    // One of 8 still fails, and 3 more isn't enough: the die is spent on what stands.
    const failed = pair({ knows: ['hold'], fields: { castsAs: 5 } }, { at: [6, 2], fields: { ...gifts('indomitable'), dice: 1 } }, [2, 8, 3]);
    act(failed, 'a', 'cast', { spell: 'hold', target: 'b' });
    expect([signals(failed, 'save.rolled')[0].saved, fields(failed, 'b').dice]).toEqual([true, 0]);
  });

  it('counts the higher of two with Advantage and the lower with Disadvantage', () => {
    for (const [mode, first, second, expected] of [[0, 7, 0, 9], [1, 7, 15, 17], [-1, 7, 15, 9]] as const) {
      const match = pair({}, {}, []);
      expect(value(match, 'a', `id == 'a' ? standing(${mode}, ${first}, ${second}, 2) : 0`)).toBe(expected);
    }
  });

  it('reads a natural 20 and a natural 1 of an attack roll whatever the total', () => {
    const match = pair({}, {}, []);
    const passes = (test: string, die: number, bonus: number, dc: number) => value(match, 'a', `id == 'a' && passes('${test}', 0, ${die}, 0, ${bonus}, ${dc})`);
    expect([passes('attack', 20, 0, 30), passes('attack', 1, 20, 10), passes('save', 20, 0, 30), passes('save', 1, 20, 10), passes('attack', 10, 5, 15)])
      .toEqual([true, false, false, true, true]);
  });
});
