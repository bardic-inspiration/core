// What a class may change of a spell's roll and of a saving throw (SRD 5.2). Each hook is used from a module of its own,
// as the class it is named after would use it: the creature with that class's tag has the feature.

import { describe, expect, it } from 'vitest';
import type { Match, Registry } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, inflict, registry, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', ...more } });
const is = (name: string) => `'${name}' in self.tags`;
interface Feature { creature?: Record<string, string>; ongoing?: Record<string, string>; fields?: Record<string, unknown>; intents?: Record<string, unknown>; reactions?: Record<string, unknown>[] }
const features: Record<string, Feature> = {};
/** Gives a class a feature: what it adds to composed values, its intents and its reactions. The test then plays with it. */
const feature = (name: string, one: Feature): void => { features[name] = one; };
let compiled: Registry | undefined;
/** The ruleset with every feature, compiled once. */
function reg(): Registry {
  const sources = (part: 'creature' | 'ongoing') => {
    const derived: Record<string, { sources: Record<string, string> }> = {};
    for (const [name, one] of Object.entries(features)) for (const [value, source] of Object.entries(one[part] ?? {})) (derived[value] ??= { sources: {} }).sources[name] = source;
    return derived;
  };
  const all = Object.values(features);
  return compiled ??= withModule({
    requires: ['core', 'equipment', 'combat', 'magic'],
    kinds: { creature: { fields: Object.assign({}, ...all.map((one) => one.fields ?? {})), derived: sources('creature') }, ongoing: { derived: sources('ongoing') } },
    intents: Object.assign({}, ...all.map((one) => one.intents ?? {})),
    reactions: all.flatMap((one) => one.reactions ?? []),
  });
}

/** `a`, of the class, who knows `spells` and is `b`'s foe, four squares off. */
function duel(tag: string, spells: Record<string, unknown>[], rolls: number[], more: Table = {}, a: Partial<Who> = {}, b: Partial<Who> = {}, others: Who[] = []): Match {
  return table([
    { id: 'a', at: [1, 2], knows: spells.map((one) => one.id as string), ...a, fields: { castsAs: 5, tags: [tag], hitDice: 20, ...a.fields } },
    { id: 'b', at: [5, 2], ...b, fields: { hitDice: 20, ...b.fields } }, ...others,
  ], { reg: reg(), ...more, entities: [...spells, ...(more.entities ?? [])], rolls });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const conditions = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const saves = (match: Match) => signals(match, 'save.rolled').map((one) => [one.creature, one.saved]);
/** How many d20s were rolled after Initiative's. */
const d20s = (match: Match, creatures = 2) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === 20).length - creatures;
const asked = (match: Match) => match.request().options.map((option) => option.intent);

describe('Evasion, for the Monk and the Rogue', () => {
  feature('rogue', { creature: { evades: `a == 'dex' && ${is('rogue')}` } });
  const rogue = { fields: { tags: ['rogue'] } };
  const burns = (more: Record<string, unknown>, roll: number, b: Partial<Who> = rogue) => {
    const match = duel('mage', [spell('burst', { half: true, ...more })], [5, 4, roll], {}, {}, b);
    act(match, 'a', 'cast', { spell: 'burst' });
    return lost(match, 'b');
  };

  it('takes half on a failed Dexterity save and nothing on a success', () => {
    expect([burns({}, 1), burns({}, 20)]).toEqual([4, 0]);
    expect([burns({}, 1, {}), burns({}, 20, {})]).toEqual([9, 4]);
  });

  it('does nothing for another ability, a save that doesn’t halve, or one who is Incapacitated', () => {
    expect([burns({ save: 'con' }, 1), burns({ half: false }, 1)]).toEqual([9, 9]);
    expect(burns({}, 1, { ...rogue, has: 'incapacitated' })).toBe(9);
  });

  it('works alike against a trap, a breath and an item', () => {
    const roof = (roll: number) => {
      const match = duel('rogue', [], [5, 6, roll], { entities: [{ id: 'roof', from: 'collapsing-roof', fields: { cells: [[2, 2, 0]], area: [[2, 2, 0]] } }] });
      act(match, 'a', 'move', { mode: 'walk', to: { x: 2, y: 2, z: 0 } });
      return lost(match, 'a');
    };
    expect([roof(1), roof(20)]).toEqual([5, 0]);
    const breath = (roll: number) => {
      const match = duel('', [], [9, roll], {}, { fields: { ownSpecies: 'dragonborn', lineage: 'red' } }, { ...rogue, at: [3, 2] });
      act(match, 'a', 'breathWeapon', { shape: 'cone', mark: 'b' });
      return lost(match, 'b');
    };
    expect([breath(1), breath(20)]).toEqual([4, 0]);
    const staff = (roll: number) => {
      const match = duel('', [], [2, roll], {
        entities: [{ id: 'staff', kind: 'item', fields: { name: 'staff', retributive: 4, chargesMax: 5, charges: 2 } }], links: [{ rel: 'holds', from: 'a', to: 'staff' }],
      }, {}, rogue);
      act(match, 'a', 'breakStaff', { item: 'staff' });
      return lost(match, 'b');
    };
    expect([staff(1), staff(20)]).toEqual([4, 0]);
  });
});

describe('the roll of a spell', () => {
  feature('life', {
    creature: { shapesSpells: is('life') },
    reactions: [{ on: 'spell.healing', when: "'life' in caster.tags && caster.castSlot > 0", do: [{ let: { amount: 'amount + 2 + caster.castSlot' } }] }],
  });
  feature('supreme', {
    creature: { shapesSpells: is('supreme') },
    reactions: [{ on: 'spell.rolled', when: "heals && 'supreme' in caster.tags", do: [{ let: { dice: 'dice.map(d, spell.die)' } }] }],
  });
  const cure = spell('cure', { form: 'heal', reach: 'touch', addsModifier: true, dicePerLevel: 2 });
  const mended = (tag: string, fields_: Record<string, unknown>, params: Record<string, unknown>, dice: number[], one = cure) => {
    const match = duel(tag, [one], dice, {}, { fields: fields_ }, { side: 'a', at: [2, 2], fields: { hp: 1 } });
    act(match, 'a', 'cast', { spell: one.id, target: 'b', ...params });
    return fields(match, 'b').hp - 1;
  };

  it('gives more by the slot for Disciple of Life, and nothing more with no slot', () => {
    // 4d6 of 1s from a level 2 slot, 0 for Intelligence, then 2 and the slot's level.
    expect(mended('life', {}, { slot: 2 }, [1, 1, 1, 1])).toBe(4 + 4);
    expect(mended('none', {}, { slot: 2 }, [1, 1, 1, 1])).toBe(4);
    expect(mended('life', { perDay: { cure: 1 } }, { slot: 1, pool: 'free' }, [1, 1])).toBe(2);
    // A spell that restores a set number does so too.
    expect(mended('life', {}, { slot: 1 }, [], spell('whole', { form: 'heal', reach: 'touch', dice: 0, flat: 7 }))).toBe(7 + 3);
  });

  it('heals the most each die could for Supreme Healing', () => {
    expect(mended('supreme', {}, { slot: 1 }, [1, 2])).toBe(12);
  });

  feature('empowered', {
    creature: { shapesSpells: is('empowered') },
    intents: {
      empower: { actor: 'creature', returns: { again: 'bool' }, effects: [{ let: { again: true } }] },
      keepRoll: { actor: 'creature', returns: { again: 'bool' }, effects: [{ let: { again: false } }] },
    },
    reactions: [{
      on: 'spell.rolled', when: "!heals && 'empowered' in caster.tags",
      do: [
        { prompt: { agent: 'caster', offer: ['empower', 'keepRoll'], as: { yes: 'again' }, default: { again: false } } },
        { if: 'yes', then: [
          { roll: { as: 'fresh', d: 'spell.die' } },
          { let: { low: 'dice.min()', done: false, kept: 'range(0)' } },
          { each: 'die', in: 'dice', do: [{ if: '!done && die == low', then: [{ let: { done: true, kept: 'kept + [fresh]' } }], else: [{ let: { kept: 'kept + [die]' } }] }] },
          { let: { dice: 'kept' } },
        ] },
      ],
    }],
  });
  it('is told die by die, so that Empowered Spell can roll some again', () => {
    const run = (pick: string, rolls: number[]) => {
      const match = duel('empowered', [spell('burst')], rolls);
      choose(match, 'a', 'cast', { spell: 'burst' });
      act(match, 'a', pick);
      return lost(match, 'b');
    };
    expect([run('empower', [1, 5, 6, 1]), run('keepRoll', [1, 5, 1])]).toEqual([11, 6]);
  });

  feature('transmuted', {
    creature: { shapesSpells: `${is('transmuted')} || ${is('affinity')}` },
    reactions: [
      { on: 'spell.shaping', when: "'transmuted' in caster.tags && damageType == 'fire'", do: [{ let: { turns: "['fire', 'cold']" } }] },
      { on: 'spell.rolled', when: "damageType == 'cold' && ('transmuted' in caster.tags || 'affinity' in caster.tags)", do: [{ let: { bonus: 'bonus + 3' } }] },
    ],
  });
  it('is changed in type for Transmuted Spell, with Resistance to the new one, and stays so while the spell lasts', () => {
    const plain = duel('transmuted', [spell('burst')], [5, 4, 1], {}, {}, { fields: { resists: ['cold'] } });
    act(plain, 'a', 'cast', { spell: 'burst' });
    // Elemental Affinity sees the new type: 9 and 3 more, halved.
    expect([lost(plain, 'b'), signals(plain, 'wound.taken')[0].damageType]).toEqual([6, 'cold']);
    const pool = spell('pool', { form: 'area', shape: 'sphere', size: 10, lasts: 60, triggers: ['startTurn'], onAppear: false });
    const stays = duel('transmuted', [pool], [5, 4, 1]);
    act(stays, 'a', 'castAt', { spell: 'pool', mark: 'b' });
    act(stays, 'a', 'endTurn');
    expect([lost(stays, 'b'), signals(stays, 'wound.taken')[0].damageType, fields(stays, 'a').castTurns]).toEqual([12, 'cold', []]);
    // One whose type its caster chooses.
    const orb = duel('affinity', [spell('orb', { damageTypes: ['fire', 'cold'] })], [5, 4, 1]);
    choose(orb, 'a', 'cast', { spell: 'orb' });
    act(orb, 'a', 'pickType', { kind: 'cold' });
    expect(lost(orb, 'b')).toBe(12);
  });

  feature('overchannel', {
    creature: { shapesSpells: is('overchannel') },
    reactions: [
      { on: 'spell.rolled', when: "'overchannel' in caster.tags && !heals && caster.castSlot >= 1 && caster.castSlot <= 5", do: [{ let: { dice: 'dice.map(d, spell.die)', moreDice: 'moreDice.map(d, spell.moreDie)' } }] },
      { on: 'spell.finished', when: "'overchannel' in caster.tags && caster.castSlot >= 1", do: [
        { roll: { as: 'price', n: '2 * caster.castSlot', d: 12 } },
        { set: { 'game.unresisted': true } },
        { call: 'harm', with: { by: 'caster', target: 'caster', amount: 'price', damageType: "'necrotic'" } },
      ] },
    ],
  });
  it('is at its most for Overchannel, whose price ignores Resistance and Immunity', () => {
    const match = duel('overchannel', [spell('burst', { moreDice: 1, moreDie: 4 })], [1, 1, 1, 1, 3, 4], {}, { fields: { immune: ['necrotic'], resists: ['necrotic'] } });
    act(match, 'a', 'cast', { spell: 'burst', slot: 1 });
    expect([lost(match, 'b'), lost(match, 'a')]).toEqual([16, 7]);
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'necrotic' });
    expect(lost(match, 'a')).toBe(7);
  });

  feature('evoker', { creature: { cantripsGraze: is('evoker') } });
  it('is half for Potent Cantrip where the cantrip misses or is saved against, with none of its effect', () => {
    const run = (one: Record<string, unknown>, rolls: number[], tag = 'evoker') => {
      const match = duel(tag, [one], rolls);
      act(match, 'a', 'cast', { spell: one.id });
      return [lost(match, 'b'), conditions(match, 'b')];
    };
    const ray = spell('ray', { form: 'attack', level: 0, dice: 1, applies: 'poisoned', lasts: 6 });
    const splash = spell('splash', { level: 0, dice: 1, applies: 'poisoned', lasts: 6 });
    // A level 5 caster's two dice.
    expect([run(ray, [2, 1, 4]), run(ray, [2], 'none')]).toEqual([[2, []], [0, []]]);
    expect([run(splash, [1, 4, 20]), run(splash, [1, 4, 20], 'none')]).toEqual([[2, []], [0, []]]);
  });

  feature('blessed', {
    fields: { blessed: { type: 'bool', default: false, carry: true } },
    creature: { shapesSpells: is('blessed') },
    reactions: [
      { on: 'spell.healing', when: "'blessed' in caster.tags && target.id != caster.id && caster.castSlot > 0", do: [{ set: { 'caster.blessed': true } }] },
      { on: 'spell.finished', when: 'caster.blessed', do: [{ set: { 'caster.blessed': false } }, { call: 'heal', with: { target: 'caster', amount: '2 + caster.castSlot' } }] },
    ],
  });
  it('heals its caster after a spell that healed another, for Blessed Healer', () => {
    const match = duel('blessed', [cure], [1, 1], {}, { fields: { hp: 10 } }, { side: 'a', at: [2, 2], fields: { hp: 1 } });
    act(match, 'a', 'cast', { spell: 'cure', target: 'b', slot: 1 });
    expect([fields(match, 'a').hp, fields(match, 'b').hp, fields(match, 'a').castSlot]).toEqual([13, 3, -1]);
  });
});

describe('those a spell is aimed at', () => {
  const picks = (why: string, most: string, returns: string) => ({
    on: 'spell.shaping',
    when: `'${why}' in caster.tags`,
    do: [
      { call: 'nameSome', with: { who: 'caster', spell: 'spell', why: `'${why}'`, among: 'targets', most }, as: { named: 'chosen' } },
      { let: { [returns]: 'named' } },
    ],
  });
  feature('metamagic', {
    creature: { shapesSpells: `${is('spare')} || ${is('hinder')}` },
    reactions: [picks('spare', '1 + spell.level', 'spares'), picks('hinder', '1', 'hinders')],
  });
  const burst = spell('burst', { form: 'area', shape: 'sphere', size: 20, half: true });
  const ally: Who = { id: 'c', at: [6, 2], side: 'a', fields: { hitDice: 20 } };

  it('can be spared by Careful Spell and Sculpt Spells: they succeed, and take nothing where a success halves', () => {
    const match = duel('spare', [burst], [5, 4, 1], {}, {}, {}, [ally]);
    choose(match, 'a', 'castAt', { spell: 'burst', mark: 'b' });
    match.advance();
    // It is asked only of others.
    expect(match.request().options.map((option) => option.params.target ?? option.intent).sort()).toEqual(['b', 'c', 'singleNoMore']);
    act(match, 'a', 'singleOut', { target: 'c' });
    act(match, 'a', 'singleNoMore');
    expect([lost(match, 'b'), lost(match, 'c'), saves(match), fields(match, 'a').castSpares]).toEqual([9, 0, [['b', false]], []]);
  });

  it('are asked of only where the caster knows of them', () => {
    const wall = { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows: [['........', '......W.', '......W.', '........', '........']] };
    const match = duel('spare', [burst], [5, 4, 1, 1], { space: wall }, {}, {}, [{ ...ally, at: [7, 2] }]);
    choose(match, 'a', 'castAt', { spell: 'burst', mark: 'b' });
    match.advance();
    expect(asked(match)).toEqual(['singleOut', 'singleNoMore']);
  });

  it('stay spared while the spell lasts', () => {
    const cloud = spell('cloud', { form: 'area', shape: 'sphere', size: 20, half: true, lasts: 60, triggers: ['startTurn'] });
    const match = duel('spare', [cloud], [5, 4, 1, 5, 4, 1], {}, {}, {}, [ally]);
    choose(match, 'a', 'castAt', { spell: 'cloud', mark: 'b' });
    act(match, 'a', 'singleOut', { target: 'c' });
    act(match, 'a', 'singleNoMore');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([18, 0]);
  });

  it('have Disadvantage for Heightened Spell, on the saves that end the spell too', () => {
    const hold = spell('grip', { dice: 0, save: 'wis', applies: 'paralyzed', ends: 'saveAtTurnEnd', concentration: true, lasts: 60 });
    const match = duel('hinder', [hold], [18, 2, 18, 3]);
    choose(match, 'a', 'cast', { spell: 'grip' });
    act(match, 'a', 'singleOut', { target: 'b' });
    expect([conditions(match, 'b'), d20s(match)]).toEqual([['paralyzed'], 2]);
    // It can do nothing on its turn but save.
    act(match, 'a', 'endTurn');
    expect([conditions(match, 'b'), d20s(match)]).toEqual([['paralyzed'], 4]);
    expect(fields(match, 'a').castHinders).toEqual([]);
  });
});

describe('who and what a saving throw is against', () => {
  const dread = (more: Record<string, unknown> = {}) => spell('dread', { dice: 0, save: 'wis', applies: 'charmed', ends: 'saveAtTurnEnd', lasts: 60, ...more });
  /** `b` fails its save, and repeats it as its turn ends: how many d20s it took. */
  const repeated = (b: Partial<Who>, more: Table = {}, a: Partial<Who> = {}, first = 2) => {
    const match = duel('', [dread()], [...Array(first).fill(1), 19, 19], more, a, b);
    act(match, 'a', 'cast', { spell: 'dread' });
    const before = d20s(match);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    return [before, d20s(match) - before, conditions(match, 'b')];
  };

  it('are told again when it is repeated: an Elf has Advantage to end Charmed as to avoid it', () => {
    expect(repeated({ fields: { ownSpecies: 'elf' } })).toEqual([2, 2, []]);
    expect(repeated({}, {}, {}, 1)).toEqual([1, 1, []]);
  });

  feature('devil', { creature: { magicResistant: is('devil') } });
  it('count Magic Resistance on a repeated save, from an item or a stat block’s trait', () => {
    const cloak = { entities: [{ id: 'cloak', kind: 'item', fields: { name: 'cloak', magicResistance: true } }], links: [{ rel: 'holds', from: 'b', to: 'cloak' }] };
    expect(repeated({}, cloak)).toEqual([2, 2, []]);
    expect(repeated({ fields: { tags: ['devil'] } })).toEqual([2, 2, []]);
    // What a creature's fright does without magic is none of it.
    const match = duel('', [], [1, 19], cloak);
    rule(match, 'b', 'frighten', { dc: 10, by: 'a' });
    rollSaves(match);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([conditions(match, 'b'), d20s(match)]).toEqual([[], 2]);
  });

  it('count Magic Resistance on the save of an unwilling target', () => {
    const match = duel('', [spell('bind', { form: 'special', dice: 0, save: 'wis', applies: 'restrained', unwillingSave: true })], [1, 19], {}, {}, { fields: { tags: ['devil'] } });
    act(match, 'a', 'cast', { spell: 'bind' });
    expect([conditions(match, 'b'), d20s(match)]).toEqual([[], 2]);
  });

  it('leave Magic Resistance out of a breath weapon written as an entry that isn’t `magical`, first and again', () => {
    const breath = dread({ magical: false });
    const match = duel('', [breath], [1, 19], {}, {}, { fields: { tags: ['devil'] } });
    act(match, 'a', 'cast', { spell: 'dread' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([conditions(match, 'b'), d20s(match)]).toEqual([[], 2]);
  });

  feature('nimbus', {
    reactions: [{
      on: 'd20.prepare', when: "test == 'save' && 'nimbus' in roller.tags && all.creature.exists(c, c.id == game.saveBy && c.ownCreatureType in ['fiend', 'undead'])",
      do: [{ let: { advantage: true } }],
    }],
  });
  it('give Holy Nimbus Advantage on what a Fiend or an Undead forces, first and again', () => {
    const paladin = { fields: { tags: ['nimbus'] } };
    expect(repeated(paladin, {}, { fields: { creatureType: 'fiend' } })).toEqual([2, 2, []]);
    expect(repeated(paladin, {}, {}, 1)).toEqual([1, 1, []]);
  });

  it('is told of a grapple, a shove and a weapon that topples, so that a Barbarian’s Rage can go on', () => {
    const by = (intent: string, more: Table = {}, a: Partial<Who> = {}) => {
      const match = duel('', [], [15, 3, 1, 1], more, a, { at: [2, 2] });
      choose(match, 'a', intent, { target: 'b' });
      for (let turn = match.advance(); turn && turn.seat === 'b' && !turn.options.some((o) => o.intent === 'endTurn'); turn = match.advance()) match.submit(0);
      return signals(match, 'save.rolled').map((one) => one.by);
    };
    const maul = { id: 'maul', kind: 'weapon', fields: { name: 'maul', dice: 1, die: 6, damageType: 'bludgeoning', mastery: 'topple' } };
    expect(by('attack', { entities: [maul] }, { wields: ['maul'], fields: { mastered: ['maul'] } })).toEqual(['a']);
    const grapple = duel('', [], [1], {}, {}, { at: [2, 2] });
    const names = asked(grapple);
    for (const intent of ['grapple', 'shove'].filter((one) => names.includes(one))) expect(by(intent)).toEqual(['a']);
    // Nobody forces the save to keep Concentration.
    const match = duel('', [dread({ concentration: true })], [1, 15]);
    act(match, 'a', 'cast', { spell: 'dread' });
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    rollSaves(match);
    expect(signals(match, 'save.rolled').map((one) => one.by)).toEqual(['a', '']);
  });

  it('leave nothing behind for the next save', () => {
    const match = duel('', [dread({ advantageInFight: true, disadvantaged: ['humanoid'] })], [1]);
    act(match, 'a', 'cast', { spell: 'dread' });
    expect(match.state.game).toMatchObject({ saveAgainst: 'none', saveAlso: 'none', saveMagic: false, saveBy: '', saveEdge: 0, saveHindered: false });
  });
});

describe('a saving throw that failed', () => {
  const dread = spell('dread', { dice: 0, save: 'wis', applies: 'frightened', ends: 'saveAtTurnEnd', lasts: 60 });
  feature('bard', {
    creature: { swaysSaves: is('bard') },
    intents: {
      countercharm: { actor: 'creature', returns: { sings: 'bool' }, effects: [{ let: { sings: true } }] },
    },
    reactions: [{
      on: 'save.failing', when: "savesAgainst('charmed') || savesAgainst('frightened')",
      do: [{
        each: 'bard', in: "all.creature.filter(c, 'bard' in c.tags && c.able && c.reaction > 0 && atFeet(c, creature, 30))",
        do: [{ if: '!again && !saved', then: [
          { prompt: { agent: 'bard', offer: ['countercharm', 'holdReaction'], as: { yes: 'sings' }, default: { sings: false } } },
          { if: 'yes', then: [{ set: { 'bard.reaction': 'bard.reaction - 1' } }, { let: { again: true, edge: 1 } }] },
        ] }],
      }],
    }],
  });
  it('is rolled again with Advantage for Countercharm, against Charmed and Frightened alone', () => {
    const run = (one: Record<string, unknown>, rolls: number[]) => {
      const match = duel('', [one], rolls, {}, {}, {}, [{ id: 'c', at: [6, 2], side: 'b', fields: { tags: ['bard'] } }]);
      act(match, 'a', 'cast', { spell: 'dread', target: 'b' });
      if (asked(match).includes('countercharm')) act(match, 'c', 'countercharm');
      return [conditions(match, 'b'), d20s(match, 3), signals(match, 'save.rolled').length, value(match, 'c', 'reaction')];
    };
    expect(run(dread, [1, 2, 18])).toEqual([[], 3, 1, 0]);
    expect(run(dread, [1, 2, 3])).toEqual([['frightened'], 3, 1, 0]);
    expect(run(spell('dread', { dice: 0, save: 'wis', applies: 'poisoned', lasts: 60 }), [1])).toEqual([['poisoned'], 1, 1, 1]);
  });

  feature('legend', {
    creature: { swaysSaves: is('legend') },
    reactions: [{ on: 'save.failing', when: "'legend' in creature.tags", do: [{ let: { saved: true } }] }],
  });
  it('is a success for a Legendary Resistance, even one that failed without a roll', () => {
    const match = duel('', [spell('burst', { half: true })], [5, 4], {}, {}, { has: 'stunned', fields: { tags: ['legend'] } });
    act(match, 'a', 'cast', { spell: 'burst' });
    expect([lost(match, 'b'), saves(match)]).toEqual([4, [['b', true]]]);
  });
});

describe('the save to keep Concentration', () => {
  const mark = spell('mark', { form: 'special', dice: 0, concentration: true, lasts: 60 });
  const other = spell('other', { form: 'special', dice: 0, concentration: true, lasts: 60 });
  feature('ranger', { ongoing: { steady: "self.spell.id == 'mark' && 'ranger' in self.caster.tags" } });
  feature('warlock', { ongoing: { eased: "'warlock' in self.caster.tags" } });
  const run = (tag: string, id: string, rolls: number[]) => {
    const match = duel(tag, [mark, other], rolls);
    act(match, 'a', 'cast', { spell: id });
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    rollSaves(match);
    return [value(match, 'a', 'concentrating'), d20s(match)];
  };

  it('is not made for Relentless Hunter’s own mark, and is for any other spell', () => {
    expect([run('ranger', 'mark', []), run('ranger', 'other', [1])]).toEqual([[true, 0], [false, 1]]);
    const match = duel('ranger', [mark], []);
    act(match, 'a', 'cast', { spell: 'mark' });
    inflict(match, 'a', 'incapacitated');
    expect(value(match, 'a', 'concentrating')).toBe(false);
  });

  it('has Advantage for Eldritch Mind', () => {
    expect([run('warlock', 'mark', [1, 15]), run('none', 'mark', [15])]).toEqual([[true, 2], [true, 1]]);
  });
});

describe('several creatures caught at once', () => {
  it('by a wall that appears, or an aura that moves onto them, save against one roll of its damage', () => {
    const wall = spell('blaze', { form: 'wall', length: 60, tall: 10, lasts: 60, half: true, triggers: ['enter'] });
    const match = duel('', [wall], [5, 4, 1, 1], {}, {}, { at: [5, 2] }, [{ id: 'c', at: [5, 3], side: 'b', fields: { hitDice: 20 } }]);
    choose(match, 'a', 'castWall', { spell: 'blaze', at: { x: 5, y: 2, z: 0 }, up: 0 });
    act(match, 'a', 'runWall', { run: 'south' });
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([9, 9]);
    const aura = spell('aura', { form: 'area', shape: 'emanation', reach: 'self', size: 10, lasts: 60, half: true, follows: true, onAppear: false, triggers: ['moved'] });
    const moved = duel('', [aura], [5, 4, 1, 1], {}, { at: [3, 2] }, { at: [5, 2] }, [{ id: 'c', at: [5, 3], side: 'b', fields: { hitDice: 20 } }]);
    act(moved, 'a', 'castAt', { spell: 'aura' });
    expect(lost(moved, 'b')).toBe(0);
    for (const x of [2, 3]) act(moved, 'a', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    expect([lost(moved, 'b'), lost(moved, 'c')]).toEqual([9, 9]);
  });
});

describe('a spell that asks for a creature type', () => {
  const wolf = { id: 'cur', kind: 'statBlock', fields: { name: 'Cur', size: 'medium', cr: '1', hitDice: 20, ability: { str: 10, dex: 10, con: 10, int: 3, wis: 10, cha: 6 }, speed: 30, ac: 10, creatureType: 'beast' } };
  it('reads it from the stat block of a creature that has one', () => {
    const run = (more: Record<string, unknown>, rolls: number[]) => {
      const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2], fields: { statBlock: ['cur'] } }],
        { blocks: [wolf], entities: [spell('s', { dice: 1, half: true, ...more })], rolls });
      act(match, 'a', 'cast', { spell: 's' });
      return [lost(match, 'b'), d20s(match)];
    };
    expect([run({ types: ['humanoid'] }, []), run({ types: ['beast'] }, [4, 1])]).toEqual([[0, 0], [4, 1]]);
    expect([run({ autoSaves: ['beast'] }, [4]), run({ autoFails: ['beast'] }, [4]), run({ disadvantaged: ['beast'] }, [4, 19, 2])]).toEqual([[2, 0], [4, 0], [4, 2]]);
  });

  it('is so of one that finds a kind of creature', () => {
    const seek = spell('seek', { form: 'locate', reach: 'self', range: 1000, seeks: 'beast' });
    const match = table([{ id: 'a', at: [1, 2], knows: ['seek'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2], fields: { statBlock: ['cur'] } }], { blocks: [wolf], entities: [seek] });
    act(match, 'a', 'locate', { spell: 'seek', name: 'beast' });
    expect(match.experience('a').reports.bearing?.[0]?.fields).toMatchObject({ x: 1, y: 0, feet: 20 });
  });
});

describe('healing by a spell', () => {
  // What heals without being a spell, by module: a class feature, an item, a stat block, a rest or a rule.
  const NOT_SPELLS: Record<string, number> = {
    cleric: 3, core: 4, druid: 1, fighter: 2, gear: 2, monk: 2, monsters: 3, paladin: 1, warlock: 1,
    // The celestial steed's Life Bond and Healing Touch are its stat block's.
    'spells-4-beings': 2,
    // Repairing a Simulacrum, which the GM rules.
    'spells-5-wish': 1,
    // `healBySpell` itself.
    magic: 1,
  };

  it('goes by `healBySpell`, where the features that shape it are told of it', () => {
    const direct = Object.values(readProject('rulesets/dnd-5e-2024').modules).map((doc) => {
      const { module } = doc as { module: { id: string } };
      return [module.id, JSON.stringify(doc).split('"call":"heal"').length - 1] as const;
    });
    expect(Object.fromEntries(direct.filter(([, count]) => count > 0))).toEqual(NOT_SPELLS);
  });

  const shipped = readContent(registry, 'dnd-5e-2024');
  const real = (id: string) => ({ id, kind: 'spell', fields: { ...shipped.entries.get(id)!.fields } });
  const told = (match: Match) => signals(match, 'spell.healing').map((one) => one.target);
  const knows = (id: string, a: Partial<Who> = {}) => duel('life', [real(id)], [], {}, { at: [4, 2], ...a, fields: { castsAs: 20, noMaterial: true, ...a.fields } });

  it('includes a Goodberry, eaten', () => {
    const match = knows('goodberry', { fields: { hp: 5 } });
    act(match, 'a', 'cast', { spell: 'goodberry', target: 'a' });
    const which = Object.keys(match.state.entities).find((key) => match.state.entities[key].kind === 'ongoing')!;
    act(match, 'a', 'eatBerry', { which });
    expect([told(match), fields(match, 'a').hp]).toEqual([['a'], 6]);
  });

  it('includes what an Aura of Life restores', () => {
    const match = duel('life', [real('aura-of-life')], [], {}, { at: [4, 2], fields: { castsAs: 20 } }, { side: 'a', fields: { hp: 0 } });
    act(match, 'a', 'cast', { spell: 'aura-of-life' });
    act(match, 'a', 'endTurn');
    expect([told(match), fields(match, 'b').hp]).toEqual([['b'], 1]);
  });

  it('includes what Regenerate restores as turns start', () => {
    const match = knows('regenerate', { fields: { hp: 5 } });
    act(match, 'a', 'beginCast', { spell: 'regenerate' });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    act(match, 'a', 'cast', { spell: 'regenerate', target: 'a' });
    const before = told(match).length;
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(told(match).slice(before)).toEqual(['a']);
  });
});
