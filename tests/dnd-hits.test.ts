// A hit is one blow whatever parts it comes in, and what comes of hurting, dying and casting
// (docs/rulesets/dnd-5e-2024.md "Damage and healing", "Spellcasting").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { rollSaves } from './helpers.ts';
import { act, cast, duel, effects, has, lost, passTurn, spellEntities } from './dnd-spells-5.ts';
import { fields, inflict, offers, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown>) => ({ id, kind: 'spell', fields: { name: id, level: 0, form: 'attack', range: 120, dice: 1, die: 4, damageType: 'force', ...more } });
const weapon = (id: string, more: Record<string, unknown>) => ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 6, damageType: 'slashing', ...more } });
const saves = (match: Match, id: string, ability?: string) =>
  signals(match, 'save.rolled').filter((one) => one.creature === id && (!ability || one.ability === ability));
/** With what each saving throw of a creature was rolled: 1 with Advantage. */
const modes = (match: Match, id: string) => signals(match, 'd20.rolled').filter((one) => one.test === 'save' && one.roller === id).map((one) => one.mode);
const CASTER = { castsAs: 9, noMaterial: true };
const TOUGH = { hitDice: 40 };

describe('the effects of one spell cast twice', () => {
  /** Two casters of one side, `a` then `c`, and then `b`, which the spells are aimed at. */
  const twice = (spells: string[], rolls: number[], b: Partial<Who> = {}, more: Table = {}) => table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells, fields: CASTER },
    { id: 'c', side: 'red', at: [1, 4], knows: spells, fields: CASTER },
    { id: 'b', side: 'blue', at: [6, 2], ...b, fields: { ...TOUGH, ...b.fields } },
  ], { initiative: [20, 10, 1], rolls, ...more, entities: [...spellEntities(spells), ...(more.entities ?? [])] });

  it('slow it once: two Rays of Frost take 10 feet', () => {
    const match = twice(['ray-of-frost'], [15, 1, 1, 15, 1, 1]);
    act(match, 'a', 'cast', { spell: 'ray-of-frost', target: 'b' });
    expect(value(match, 'b', 'speedNow')).toBe(20);
    passTurn(match, 'a');
    act(match, 'c', 'cast', { spell: 'ray-of-frost', target: 'b' });
    expect([effects(match).filter((one) => one.speedBonus === -10).length, value(match, 'b', 'speedNow')]).toEqual([2, 20]);
  });
  it('leave the other in force when the one that applied is over', () => {
    const match = twice(['ray-of-frost'], [15, 1, 1, 15, 1, 1]);
    act(match, 'a', 'cast', { spell: 'ray-of-frost', target: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'cast', { spell: 'ray-of-frost', target: 'b' });
    passTurn(match, 'c');
    passTurn(match, 'b');
    expect([effects(match).filter((one) => one.speedBonus === -10).length, value(match, 'b', 'speedNow')]).toEqual([1, 20]);
  });
  it('count the higher level over the later', () => {
    const gift = spell('gift', { level: 1, form: 'bestow', reach: 'feet', range: 60, lasts: 60, friendly: false, hpBoost: 5, hpBoostPerLevel: 5 });
    const mire = spell('mire', { level: 1, form: 'save', save: 'wis', lasts: 60, dice: 0, slow: 10 });
    const match = twice([], [1, 1], {}, { entities: [gift, mire], links: ['a', 'c'].map((from) => ({ rel: 'knows', from, to: 'mire' })) });
    act(match, 'a', 'cast', { spell: 'mire', slot: 2, target: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'cast', { spell: 'mire', slot: 1, target: 'b' });
    const force = value(match, 'b', 'inForce.map(e, e.source.id)');
    expect([force, value(match, 'b', 'speedNow')]).toEqual([['a'], 20]);
  });
  it('are one spell’s whichever option each took: a creature enlarged and then reduced is reduced', () => {
    const match = twice(['enlarge-reduce', 'enlarge-reduce-enlarge', 'enlarge-reduce-reduce'], [1, 1]);
    act(match, 'a', 'castResize', { spell: 'enlarge-reduce', option: 'enlarge-reduce-enlarge', target: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'castResize', { spell: 'enlarge-reduce', option: 'enlarge-reduce-reduce', target: 'b' });
    expect([value(match, 'b', 'boons.map(b, b.id)'), value(match, 'b', 'curSize')]).toEqual([['enlarge-reduce-reduce'], 'small']);
  });
  it('are one spell’s by its forms too: two Enhance Abilities help with the later ability alone', () => {
    const match = twice(['enhance-ability', 'enhance-ability-str', 'enhance-ability-dex'], [], { side: 'red', at: [2, 3] }, {
      links: [['enhance-ability', 'enhance-ability-str'], ['enhance-ability', 'enhance-ability-dex']].map(([from, to]) => ({ rel: 'forms', from, to })),
    });
    for (const [id, ability] of [['a', 'str'], ['c', 'dex']]) {
      act(match, id, 'cast', { spell: 'enhance-ability', target: 'b' });
      act(match, id, 'pickAbility', { ability });
      passTurn(match, id);
    }
    expect(value(match, 'b', "boons.filter(s, 'check' in s.advantageOn).map(s, s.abilities[0])")).toEqual(['dex']);
  });
  it('hurt once a turn where two Moonbeams shine', () => {
    const match = twice(['moonbeam'], [5, 5, 1, 5, 5, 1]);
    act(match, 'a', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
    expect(lost(match, 'b')).toBe(10);
    passTurn(match, 'a');
    act(match, 'c', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
    // Another turn, and neither is the more potent, so the later counts.
    expect(lost(match, 'b')).toBe(20);
    passTurn(match, 'c');
    const before = signals(match, 'damage.landed').length;
    passTurn(match, 'b');
    expect(signals(match, 'damage.landed').length - before).toBe(1);
  });
  it('do nothing as a weaker Moonbeam appears in a stronger one', () => {
    const match = twice(['moonbeam'], [5, 5, 5, 1]);
    act(match, 'a', 'castAt', { spell: 'moonbeam', slot: 3, mark: 'b' });
    expect(lost(match, 'b')).toBe(15);
    passTurn(match, 'a');
    act(match, 'c', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
    expect(lost(match, 'b')).toBe(15);
  });
  it('are dealt once a step in two Spike Growths', () => {
    const match = twice(['spike-growth'], [2, 2], { at: [6, 2] });
    act(match, 'a', 'castAt', { spell: 'spike-growth', mark: 'b' });
    passTurn(match, 'a');
    act(match, 'c', 'castAt', { spell: 'spike-growth', mark: 'b' });
    passTurn(match, 'c');
    const before = signals(match, 'damage.landed').length;
    act(match, 'b', 'move', { mode: 'walk', to: { x: 7, y: 2, z: 0 } });
    expect(signals(match, 'damage.landed').length - before).toBe(1);
  });
  it('leave each Hex to its own caster', () => {
    const match = twice(['hex', 'hex-str', 'hex-dex', 'eldritch-blast'], [15, 1, 1, 1, 15, 1, 1, 1]);
    for (const [id, choice] of [['a', 'hex-str'], ['c', 'hex-dex']]) {
      act(match, id, 'cast', { spell: 'hex', target: 'b' });
      act(match, id, 'pickOption', { choice });
      const from = signals(match, 'wound.taken').length;
      act(match, id, 'cast', { spell: 'eldritch-blast', target: 'b' });
      expect(signals(match, 'wound.taken').slice(from, from + 2).map((one) => one.damageType)).toEqual(['force', 'necrotic']);
      passTurn(match, id);
    }
  });
});

describe('a hit of two damage types', () => {
  const flaming = weapon('flaming', { flat: 6, extraDice: 3, extraDie: 6, extraType: 'fire' });
  const swing = (b: Record<string, unknown>, rolls: number[], reg?: Table['reg']) => {
    const match = table([{ id: 'a', side: 'red', wields: ['flaming'] }, { id: 'b', side: 'blue', has: b.hp === 0 ? 'unconscious' : undefined, fields: b }], { rolls, entities: [flaming], reg });
    act(match, 'a', 'attack', { weapon: 'flaming', target: 'b' });
    return match;
  };
  it('kills outright by all it deals: 12 and 18 on a creature with 5 of 22 Hit Points', () => {
    // 15 hits. 1d6 + 6 + 3 = 12 slashing, and 3d6 = 18 fire.
    const match = swing({ hp: 5 }, [15, 3, 6, 6, 6]);
    act(match, 'a', 'finishOff');
    expect(fields(match, 'b').dead).toBe(true);
  });
  it('kills one already at 0 Hit Points when its parts come to the maximum', () => {
    // A Critical Hit, as on any Unconscious creature within 5 feet: 2d6 + 9 = 11, and 6d6 = 12.
    const match = swing({ hp: 0 }, [15, 15, 1, 1, 2, 2, 2, 2, 2, 2]);
    expect(fields(match, 'b').dead).toBe(true);
  });
  it('fails one Death Saving Throw, or two for a Critical Hit, when only its second type hurts', () => {
    const proof = withModule({ kinds: { creature: { derived: { immuneTo: { sources: { test: "self.id == 'b' && t == 'slashing'" } } } } } });
    const match = swing({ hp: 0, hitDice: 20 }, [15, 15, 1, 1, 1, 1, 1, 1, 1, 1], proof);
    expect([fields(match, 'b').failures, fields(match, 'b').dead]).toEqual([2, false]);
  });
  it('is spared whole by knocking the target out, whichever type would drop it', () => {
    const match = swing({ hp: 14 }, [15, 3, 1, 1, 1]);
    act(match, 'a', 'knockOutBlow');
    expect([fields(match, 'b').hp, has(match, 'b', 'unconscious'), fields(match, 'b').resting]).toEqual([1, true, 'short']);
    const first = swing({ hp: 5 }, [15, 3, 6, 6, 6]);
    act(first, 'a', 'knockOutBlow');
    expect([fields(first, 'b').hp, has(first, 'b', 'unconscious'), fields(first, 'b').resting]).toEqual([1, true, 'short']);
  });
});

describe('knocking out', () => {
  it('is offered for a melee spell attack, and not for a ranged one', () => {
    for (const [id, more, offered, rolls] of [['chill', { reach: 'touch', range: 5 }, true, [15, 4, 4]], ['shot', {}, false, [15, 15, 4, 4]]] as const) {
      const match = table([{ id: 'a', side: 'red', knows: [id], fields: CASTER }, { id: 'b', side: 'blue', fields: { hp: 1 } }],
        { rolls: [...rolls], entities: [spell(id, more)] });
      act(match, 'a', 'cast', { spell: id, target: 'b' });
      expect([id, offers(match).includes('knockOutBlow')]).toEqual([id, offered]);
    }
  });
  it('is offered for the damage a feature adds to a melee hit', () => {
    const match = table([
      { id: 'a', side: 'red', wields: ['club'], fields: { classOrder: ['cleric'], ownClericLevel: 7, blessedStrikes: 'strike', statedAc: 0 } },
      { id: 'b', side: 'blue', fields: { hp: 6 } },
    ], { rolls: [15, 1, 8] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    act(match, 'a', 'divineStrike', { damage: 'radiant' });
    act(match, 'a', 'knockOutBlow');
    expect([fields(match, 'b').hp, has(match, 'b', 'unconscious')]).toEqual([1, true]);
  });
  it('is offered for what a species adds to a melee hit', () => {
    const match = table([{ id: 'a', side: 'red', wields: ['club'], fields: { ownSpecies: 'goliath', lineage: 'fire' } }, { id: 'b', side: 'blue', fields: { hp: 6 } }], { rolls: [15, 1, 9] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    act(match, 'a', 'useGiant');
    expect(offers(match)).toContain('knockOutBlow');
  });
});

describe('damage in parts', () => {
  it('asks a creature under Hideous Laughter for one save a beam, for an Eldritch Blast and its Hex', () => {
    const match = duel(['hideous-laughter', 'hex', 'hex-str', 'eldritch-blast'], [1, 1, ...[1, 2].flatMap(() => [15, 15, 3, 3, 1, 1])], { fields: TOUGH }, {}, {
      entities: [{ id: 'mark', kind: 'effect', fields: { source: 'a', extraDice: 1, extraDie: 6, extraType: 'necrotic' } }],
      links: [{ rel: 'affects', from: 'mark', to: 'b' }],
    });
    cast(match, 'hideous-laughter');
    passTurn(match, 'a');
    passTurn(match, 'b');
    const before = saves(match, 'b', 'wis').length;
    act(match, 'a', 'cast', { spell: 'eldritch-blast', target: 'b' });
    rollSaves(match);
    const blows = signals(match, 'attack.rolled').filter((one) => one.hit).length;
    expect([blows, signals(match, 'wound.taken').length]).toEqual([2, 4]);
    expect(saves(match, 'b', 'wis').length - before).toBe(2);
  });
});

describe('beginning a Concentration spell', () => {
  const veil = spell('veil', { form: 'bestow', reach: 'self', concentration: true, lasts: 60, dice: 0 });
  const other = spell('other', { level: 1, form: 'bestow', reach: 'self', concentration: true, lasts: 60, dice: 0 });
  const plain = spell('plain', { level: 1, form: 'bestow', reach: 'self', lasts: 60, dice: 0 });
  const countered = (id: string) => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['veil', 'other', 'plain'], fields: CASTER },
      { id: 'b', side: 'blue', at: [6, 2], knows: ['counterspell'], fields: CASTER },
    ], { rolls: [1], entities: [veil, other, plain, ...spellEntities(['counterspell'])] });
    act(match, 'a', 'cast', { spell: 'veil', target: 'a' });
    act(match, 'b', 'holdReaction');
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(value(match, 'a', 'concentrating')).toBe(true);
    act(match, 'a', 'cast', { spell: id, slot: 1, target: 'a' });
    act(match, 'b', 'counterspell', { spell: 'counterspell' });
    return value(match, 'a', 'concentrating');
  };
  it('ends the one before, though the new one is countered', () => {
    expect(countered('other')).toBe(false);
  });
  it('and a spell that takes none leaves it, countered or not', () => {
    expect(countered('plain')).toBe(true);
  });
});

describe('Sleep', () => {
  it('leaves an elf its Concentration, and asks it for no save', () => {
    const veil = spell('veil', { form: 'bestow', reach: 'self', concentration: true, lasts: 60, dice: 0 });
    for (const proof of [{ ownSpecies: 'elf' }, { tags: ['elf'] }, { conditionImmunities: ['exhaustion'] }]) {
      const match = duel(['sleep'], [1], { knows: ['veil'], fields: { castsAs: 3, ...proof } }, {}, { initiative: [1, 20], entities: [veil] });
      act(match, 'b', 'cast', { spell: 'veil', target: 'b' });
      passTurn(match, 'b');
      act(match, 'a', 'castAt', { spell: 'sleep', mark: 'b' });
      expect([value(match, 'b', 'concentrating'), saves(match, 'b').length]).toEqual([true, 0]);
    }
  });
});

describe('Chill Touch', () => {
  it('stops healing no longer once its caster is dead', () => {
    const match = duel(['chill-touch'], [15, 4, 4], { at: [2, 2] });
    cast(match, 'chill-touch');
    expect(value(match, 'b', 'unhealable')).toBeGreaterThan(0);
    rule(match, 'a', 'hurt', { amount: 500, damageType: 'force' });
    expect([fields(match, 'a').dead, value(match, 'b', 'unhealable')]).toEqual([true, 0]);
  });
});

describe('a melee spell attack of a spell’s own', () => {
  it('sets off a Fire Shield, by a Flame Blade', () => {
    const match = duel(['flame-blade'], [15, 1, 1, 1, 6, 5], { at: [2, 2], knows: ['fire-shield'], fields: { ...TOUGH, ...CASTER } }, { fields: { ...TOUGH, castsAs: 9 } },
      { initiative: [1, 20], entities: spellEntities(['fire-shield', 'fire-shield-warm', 'fire-shield-chill']) });
    act(match, 'b', 'cast', { spell: 'fire-shield', target: 'b' });
    act(match, 'b', 'pickOption', { choice: 'fire-shield-warm' });
    passTurn(match, 'b');
    act(match, 'a', 'cast', { spell: 'flame-blade', target: 'a' });
    act(match, 'a', 'slashBlade', { target: 'b' });
    expect(lost(match, 'a')).toBe(11);
  });
  it('is one a creature it drops can be knocked out by', () => {
    const match = duel(['flame-blade'], [15, 6, 6, 6], { at: [2, 2], fields: { hp: 3 } });
    act(match, 'a', 'cast', { spell: 'flame-blade', target: 'a' });
    act(match, 'a', 'slashBlade', { target: 'b' });
    expect(offers(match)).toContain('knockOutBlow');
  });
});

describe('Disciplined Survivor on a Death Saving Throw', () => {
  const dying = (level: number, rolls: number[]) => {
    const match = table([
      { id: 'b', side: 'blue', at: [6, 2] },
      { id: 'a', side: 'red', at: [1, 2], has: 'unconscious', fields: { classOrder: ['monk'], ownMonkLevel: level, monkPath: 'openHand', hitDice: level, hpBase: 60, hp: 0, statedAc: 0 } },
    ], { initiative: [20, 1, 1], rolls });
    // Uncanny Metabolism, which it lets pass.
    act(match, 'a', 'holdReaction');
    passTurn(match, 'b');
    return match;
  };
  it('rolls a failure again for a Focus Point', () => {
    const match = dying(14, [3, 12]);
    act(match, 'a', 'monkYes');
    expect([fields(match, 'a').successes, fields(match, 'a').failures, fields(match, 'a').usesSpent.focus]).toEqual([1, 0, 1]);
  });
  it('adds its Proficiency Bonus, as to any saving throw', () => {
    expect(fields(dying(14, [5]), 'a').successes).toBe(1);
    expect(fields(dying(13, [5]), 'a').failures).toBe(1);
  });
});

describe('Magic Resistance', () => {
  const resistant = withModule({ kinds: { creature: { derived: { magicResistant: { sources: { test: "self.id == 'b'" } } } } } });
  it('counts against a magic weapon’s save, and not against another’s', () => {
    for (const magical of [true, false]) {
      const sting = weapon('sting', { onHitDc: 15, onHitSave: 'con', onHitCondition: 'poisoned', magical });
      const match = table([{ id: 'a', side: 'red', wields: ['sting'] }, { id: 'b', side: 'blue', fields: TOUGH }], { reg: resistant, rolls: [15, 1, 1, 1], entities: [sting] });
      act(match, 'a', 'attack', { weapon: 'sting', target: 'b' });
      expect(modes(match, 'b')).toEqual([magical ? 1 : 0]);
    }
  });
  it('counts against a Compulsion’s save after each march', () => {
    const match = duel(['compulsion'], [1, 1, 1, 1, 1], { fields: TOUGH }, { fields: CASTER }, { reg: resistant });
    cast(match, 'compulsion');
    act(match, 'a', 'compelDirection', { way: 'east' });
    passTurn(match, 'a');
    expect(modes(match, 'b').length).toBeGreaterThan(1);
    expect(modes(match, 'b').every((mode) => mode === 1)).toBe(true);
  });
  it('counts against a curse that takes the turn', () => {
    const match = duel(['bestow-curse', 'bestow-curse-dodge'], [1, 1, 1, 1], { at: [2, 2] }, { fields: CASTER }, { reg: resistant });
    cast(match, 'bestow-curse');
    act(match, 'a', 'pickOption', { choice: 'bestow-curse-dodge' });
    passTurn(match, 'a');
    expect(modes(match, 'b')).toEqual([1, 1]);
  });
});

describe('a ranged attack beside an enemy', () => {
  const shot = (has?: string) => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], wields: ['bow'] }, { id: 'near', side: 'blue', at: [2, 2], has }, { id: 'b', side: 'blue', at: [9, 2] },
    ], { rolls: [15, 4] });
    act(match, 'a', 'attack', { weapon: 'bow', target: 'b' });
    return [signals(match, 'attack.rolled')[0].edge];
  };
  it('has Disadvantage while that one can see the shooter, and none when it can’t', () => {
    expect([shot()[0], shot('blinded')[0]]).toEqual([-1, 0]);
  });
});

describe('a creature held still', () => {
  it('has no movement to use, and has it back that turn if it gets free', () => {
    const match = table([{ id: 'a', side: 'red', at: [3, 2], has: 'grappled', by: 'b' }, { id: 'b', side: 'blue', at: [2, 2] }], { rolls: [20] });
    expect([fields(match, 'a').movement, value(match, 'a', 'halted')]).toEqual([0, true]);
    act(match, 'a', 'breakGrapple');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 4, y: 2, z: 0 } });
    expect(fields(match, 'a').movement).toBe(25);
  });
  it('can’t spend its movement on what isn’t a step, such as the leap of a Jump spell', () => {
    const offered = (a: Partial<Who>) => {
      const match = duel(['jump'], [], { at: [2, 2] }, a);
      act(match, 'a', 'cast', { spell: 'jump', target: 'a' });
      return offers(match).includes('leap');
    };
    expect([offered({}), offered({ has: 'grappled', by: 'b' })]).toEqual([true, false]);
  });
  it('is not marched by a Compulsion', () => {
    const match = duel(['compulsion'], [1], { fields: TOUGH }, { fields: CASTER });
    cast(match, 'compulsion');
    inflict(match, 'b', 'grappled', 'a');
    act(match, 'a', 'compelDirection', { way: 'east' });
    passTurn(match, 'a');
    expect(fields(match, 'b').pos.x).toBe(6);
  });
});
