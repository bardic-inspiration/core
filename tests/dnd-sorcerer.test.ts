// The Sorcerer, levels 1 to 20, with Draconic Sorcery (docs/rulesets/dnd-5e-2024/sorcerer.md), with known rolls.

import { describe, expect, it } from 'vitest';
import { CompileError, loadContent, loadScenario, Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { d20s, fields, offers, rule, signals, table, value, type Table, type Who } from './dnd-table.ts';
import { build, classRegistry, creation, exported, hero, links, playing, random, type Pick } from './dnd-build.ts';
import { choose, rollSaves } from './helpers.ts';

const issues = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof CompileError) return error.issues.map((issue) => issue.message).join('\n');
    throw error;
  }
  return '';
};
const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', classes: ['sorcerer'], ...more } });
const RAY = spell('ray', { form: 'attack', level: 0, dice: 1, die: 10 });
const BURST = spell('burst', { half: true });
const POOL = spell('pool', { form: 'area', shape: 'sphere', size: 20, half: true });
const HOLD = spell('grip', { dice: 0, save: 'wis', applies: 'paralyzed', concentration: true, lasts: 60, ends: 'saveAtTurnEnd' });

/** A Sorcerer of a level: Charisma 16, so +3. */
const sorcerer = (level: number, more: Record<string, unknown> = {}) => ({
  ownSorcererLevel: level, classOrder: ['sorcerer'], hpBase: 4 * level + 2, hitDice: level,
  castingAs: { sorcerer: 'cha' }, sourceClass: { sorcerer: 'sorcerer' }, ability: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 16 },
  statedAc: 0, ...more,
});

/** `a`, a Sorcerer who knows `spells`, four squares from `b`. `rolls` follow Initiative, which `a` wins. */
function duel(level: number, spells: Record<string, unknown>[], rolls: number[] = [], more: Record<string, unknown> = {}, { b = {}, others = [], ...rest }: { b?: Partial<Who>; others?: Who[] } & Table = {}): Match {
  const known = spells.map((one) => one.id as string);
  const match = table([
    { id: 'a', at: [1, 2], knows: known, fields: sorcerer(level, { preparedBy: { sorcerer: known }, learnedBy: { sorcerer: known }, ...more }) },
    { id: 'b', at: [5, 2], ...b, fields: { hitDice: 40, ...b.fields } },
    ...others,
  ], { rolls, ...rest, entities: [...spells, ...(rest.entities ?? [])] });
  match.advance();
  return match;
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
  match.advance();
};
const a = (match: Match, intent: string, params: Record<string, unknown> = {}) => act(match, 'a', intent, params);
const pass = (match: Match) => {
  a(match, 'endTurn');
  act(match, 'b', 'endTurn');
};
const lost = (match: Match, id = 'b') => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const points = (match: Match) => value(match, 'a', 'sorceryPoints') as number;
const asked = (match: Match) => match.request().options.map((option) => option.intent);
const left = (match: Match, level: number) => (value(match, 'a', 'slotsLeft') as number[])[level];
/** What the params of the offers of an intent take. */
const choices = (match: Match, intent: string, param: string) => match.request().options.filter((option) => option.intent === intent).map((option) => option.params[param]);
const uses = (match: Match, feature: string) => (value(match, 'a', `featureUses['${feature}']`) as number) - (fields(match, 'a').usesSpent[feature] ?? 0);

describe('the sorcerer module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('sorcerer');
  });
});

describe('Sorcery Points and Font of Magic', () => {
  it('has as many points as its level, from level 2', () => {
    expect([1, 2, 5, 20].map((level) => points(duel(level, [])))).toEqual([0, 2, 5, 20]);
  });

  it('turns a slot into points with no action, and is offered only while short of them', () => {
    const full = duel(5, []);
    expect(offers(full)).not.toContain('convertSlot');
    const match = duel(5, [], [], { usesSpent: { sorceryPoints: 5 } });
    a(match, 'convertSlot', { level: 3 });
    expect([points(match), left(match, 3), fields(match, 'a').action, fields(match, 'a').bonus]).toEqual([3, 1, 1, 1]);
    // No more than its level.
    a(match, 'convertSlot', { level: 3 });
    expect([points(match), left(match, 3)]).toEqual([5, 0]);
    expect(offers(match)).not.toContain('convertSlot');
  });

  it('turns points into a slot with a Bonus Action, at the table’s cost and level', () => {
    expect(choices(duel(2, []), 'createSlot', 'level')).toEqual([1]);
    expect(choices(duel(9, []), 'createSlot', 'level')).toEqual([1, 2, 3, 4, 5]);
    const match = duel(9, []);
    a(match, 'createSlot', { level: 5 });
    expect([points(match), left(match, 5), fields(match, 'a').bonus]).toEqual([2, 2, 0]);
    expect(offers(match)).not.toContain('createSlot');
    rule(match, 'a', 'longRest');
    rule(match, 'a', 'advanceTime', { seconds: 28800 });
    expect([points(match), left(match, 5)]).toEqual([9, 1]);
  });

  it('regains half its level in points on one Short Rest between Long Rests', () => {
    const match = duel(5, [], [], { usesSpent: { sorceryPoints: 5 } });
    const short = () => {
      rule(match, 'a', 'shortRest');
      rule(match, 'a', 'advanceTime', { seconds: 3600 });
    };
    short();
    a(match, 'restoreSorcery');
    expect(points(match)).toBe(2);
    short();
    expect(asked(match)).not.toContain('restoreSorcery');
    expect(points(match)).toBe(2);
    rule(match, 'a', 'longRest');
    rule(match, 'a', 'advanceTime', { seconds: 28800 });
    expect([points(match), uses(match, 'sorcerousRestoration')]).toEqual([5, 1]);
  });
});

describe('a Sorcerer’s spellcasting', () => {
  it('has the slots of a full caster and as many cantrips and prepared spells as its table', () => {
    const at = (level: number) => duel(level, []);
    expect([1, 2, 3].map((level) => left(at(level), 1))).toEqual([2, 3, 4]);
    expect([9, 20].map((level) => left(at(level), 5))).toEqual([1, 3]);
    expect([1, 4, 10].map((level) => value(at(level), 'a', "cantripMax['sorcerer']"))).toEqual([4, 5, 6]);
    expect([1, 2, 5, 20].map((level) => value(at(level), 'a', "prepareMax['sorcerer']"))).toEqual([2, 4, 9, 22]);
    expect([1, 3, 17].map((level) => value(at(level), 'a', "prepareLevel['sorcerer']"))).toEqual([1, 2, 9]);
  });

  it('casts with Charisma, and gets every slot back on a Long Rest', () => {
    const match = duel(5, [BURST], [5, 4, 1]);
    expect(value(match, 'a', 'spellDc')).toBeDefined();
    a(match, 'cast', { spell: 'burst', slot: 1 });
    expect(left(match, 1)).toBe(3);
    rule(match, 'a', 'longRest');
    rule(match, 'a', 'advanceTime', { seconds: 28800 });
    expect(left(match, 1)).toBe(4);
  });

  it('takes an Arcane Focus for a Material component with no cost', () => {
    const gem = spell('gem', { material: true });
    const focus = { id: 'orb', kind: 'item', fields: { name: 'orb', focusFor: ['sorcerer'] } };
    const hands = { b: {} };
    const without = duel(1, [gem], [], {}, { ...hands, entities: [{ id: 'pouchless', kind: 'item', fields: { name: 'rock' } }] });
    const held = duel(1, [gem], [], {}, { entities: [focus], links: [{ rel: 'holds', from: 'a', to: 'orb' }] });
    expect([offers(without).includes('cast'), offers(held).includes('cast')]).toEqual([false, true]);
  });
});

describe('Innate Sorcery', () => {
  const rolled = (match: Match) => signals(match, 'attack.rolled').at(-1)!.edge;

  it('adds 1 to the save DC and gives Advantage on Sorcerer spell attacks, for a Bonus Action and a minute', () => {
    const match = duel(1, [RAY], [2, 15, 4]);
    const dc = value(match, 'a', "spellDcBonus['sorcerer']") as number;
    a(match, 'innateSorcery');
    expect([dc, value(match, 'a', "spellDcBonus['sorcerer']"), fields(match, 'a').bonus, uses(match, 'innateSorcery')]).toEqual([0, 1, 0, 1]);
    a(match, 'cast', { spell: 'ray' });
    expect([rolled(match), lost(match)]).toEqual([1, 4]);
    for (let turn = 0; turn < 10; turn += 1) pass(match);
    expect(value(match, 'a', 'sorcererInnate')).toBe(false);
  });

  it('has two uses, and from level 7 can be bought with 2 points', () => {
    const spent = { usesSpent: { innateSorcery: 2 } };
    expect(offers(duel(6, [], [], spent))).not.toContain('innateSorcery');
    const match = duel(7, [], [], spent);
    a(match, 'innateSorcery');
    expect([points(match), value(match, 'a', 'sorcererInnate')]).toEqual([5, true]);
    rule(match, 'a', 'longRest');
    rule(match, 'a', 'advanceTime', { seconds: 28800 });
    expect(uses(match, 'innateSorcery')).toBe(2);
  });
});

describe('Metamagic', () => {
  const knows = (...options: string[]) => ({ sorcererMetamagic: options });
  const ally: Who = { id: 'c', at: [6, 2], side: 'a', fields: { hitDice: 20 } };

  it('is picked before the spell, one at a time, and paid as it is cast', () => {
    const match = duel(5, [BURST], [5, 4, 1], knows('distant', 'subtle'));
    a(match, 'metamagic', { option: 'subtle' });
    expect([points(match), choices(match, 'metamagic', 'option'), choices(match, 'dropMetamagic', 'option')]).toEqual([5, [], ['subtle']]);
    a(match, 'cast', { spell: 'burst' });
    expect([points(match), fields(match, 'a').metaPick]).toEqual([4, []]);
  });

  it('keeps an option that does nothing for the spell, unpaid', () => {
    const match = duel(5, [RAY], [2], knows('twinned'));
    a(match, 'metamagic', { option: 'twinned' });
    a(match, 'cast', { spell: 'ray' });
    expect([points(match), fields(match, 'a').metaPick]).toEqual([5, ['twinned']]);
  });

  it('is not offered beyond its points', () => {
    expect(choices(duel(2, [], [], { ...knows('quickened', 'heightened'), usesSpent: { sorceryPoints: 1 } }), 'metamagic', 'option')).toEqual([]);
  });

  it('spares creatures with Careful Spell, who take nothing', () => {
    const match = duel(5, [POOL], [5, 4, 1], knows('careful'), { others: [ally] });
    a(match, 'metamagic', { option: 'careful' });
    a(match, 'castAt', { spell: 'pool', mark: 'b' });
    a(match, 'singleOut', { target: 'c' });
    a(match, 'singleNoMore');
    expect([lost(match, 'b'), lost(match, 'c'), points(match)]).toEqual([9, 0, 4]);
  });

  it('doubles a range with Distant Spell', () => {
    const far: Partial<Who> = { at: [15, 2] };
    const reach = spell('near', { range: 60 });
    const match = duel(5, [reach], [1, 1, 1], knows('distant'), { b: far });
    expect(offers(match)).not.toContain('cast');
    a(match, 'metamagic', { option: 'distant' });
    a(match, 'cast', { spell: 'near' });
    expect([lost(match), points(match)]).toEqual([2, 4]);
  });

  it('rolls the lowest dice again with Empowered Spell, beside another option', () => {
    const match = duel(5, [BURST], [5, 1, 6, 1], knows('empowered', 'subtle'));
    a(match, 'metamagic', { option: 'subtle' });
    a(match, 'cast', { spell: 'burst' });
    a(match, 'empowerSpell', { count: 1 });
    expect([lost(match), points(match)]).toEqual([11, 3]);
    const kept = duel(5, [BURST], [5, 1, 1], knows('empowered'));
    a(kept, 'cast', { spell: 'burst' });
    a(kept, 'keepRolled');
    expect([lost(kept), points(kept)]).toEqual([6, 5]);
  });

  it('doubles a duration with Extended Spell, with Advantage to keep Concentration', () => {
    const match = duel(5, [HOLD], [1, 1, 15], knows('extended'));
    a(match, 'metamagic', { option: 'extended' });
    a(match, 'cast', { spell: 'grip' });
    const work = () => Object.values(match.state.entities).find((one) => one.kind === 'ongoing')!.fields as Record<string, any>;
    expect([work().left, points(match)]).toEqual([120, 4]);
    const before = d20s(match);
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    rollSaves(match);
    expect([d20s(match) - before, value(match, 'a', 'concentrating')]).toEqual([2, true]);
  });

  it('gives one target Disadvantage with Heightened Spell', () => {
    const match = duel(5, [HOLD], [18, 2], knows('heightened'));
    a(match, 'metamagic', { option: 'heightened' });
    a(match, 'cast', { spell: 'grip' });
    a(match, 'singleOut', { target: 'b' });
    expect([value(match, 'b', 'paralyzed'), points(match)]).toEqual([true, 3]);
  });

  it('casts with a Bonus Action with Quickened Spell, and no second spell of level 1 that turn', () => {
    const match = duel(5, [BURST, RAY], [5, 4, 1, 15, 3, 3], knows('quickened'));
    a(match, 'metamagic', { option: 'quickened' });
    a(match, 'cast', { spell: 'burst' });
    expect([fields(match, 'a').action, fields(match, 'a').bonus, points(match)]).toEqual([1, 0, 3]);
    expect(choices(match, 'cast', 'spell').length).toBeGreaterThan(0);
    a(match, 'cast', { spell: 'ray' });
    expect(fields(match, 'a').action).toBe(0);
  });

  it('cannot quicken after a spell of level 1 or higher', () => {
    const second = spell('second', { time: 'bonus' });
    const match = duel(5, [BURST, second], [1, 1, 1], knows('quickened'));
    a(match, 'cast', { spell: 'second' });
    a(match, 'metamagic', { option: 'quickened' });
    expect(offers(match)).not.toContain('cast');
    expect(points(match)).toBe(5);
  });

  it('rolls a missed spell attack again with Seeking Spell', () => {
    const match = duel(5, [RAY], [2, 15, 4, 4], knows('seeking'));
    a(match, 'cast', { spell: 'ray' });
    a(match, 'seekSpell');
    expect([lost(match), points(match)]).toEqual([8, 4]);
    const kept = duel(5, [RAY], [2], knows('seeking'));
    a(kept, 'cast', { spell: 'ray' });
    a(kept, 'holdSeek');
    expect([lost(kept), points(kept)]).toEqual([0, 5]);
  });

  it('rolls a miss again with Seeking Spell beside another option', () => {
    const match = duel(5, [RAY], [2, 15, 4, 4], knows('seeking', 'distant'));
    a(match, 'metamagic', { option: 'distant' });
    a(match, 'cast', { spell: 'ray' });
    a(match, 'seekSpell');
    expect([lost(match), points(match)]).toEqual([8, 3]);
  });

  it('casts silenced with Subtle Spell', () => {
    const match = duel(5, [BURST], [1, 1, 1], knows('subtle'), { entities: [{ id: 'mute', kind: 'effect', fields: { condition: 'silenced', source: 'a' } }], links: [{ rel: 'affects', from: 'mute', to: 'a' }] });
    expect(offers(match)).not.toContain('cast');
    a(match, 'metamagic', { option: 'subtle' });
    a(match, 'cast', { spell: 'burst' });
    expect([lost(match), points(match)]).toEqual([2, 4]);
  });

  it('changes the damage type with Transmuted Spell', () => {
    const match = duel(5, [BURST], [5, 4, 1], knows('transmuted'), { b: { fields: { resists: ['fire'] } } });
    a(match, 'transmute', { to: 'cold' });
    a(match, 'cast', { spell: 'burst' });
    expect([lost(match), signals(match, 'wound.taken')[0].damageType, points(match)]).toEqual([9, 'cold', 4]);
  });

  it('raises the spell’s level by 1 for its targets with Twinned Spell', () => {
    const charm = spell('sway', { dice: 0, save: 'wis', applies: 'charmed', targetsPerLevel: 1 });
    const match = duel(5, [charm], [1, 1], knows('twinned'), { others: [{ id: 'c', at: [6, 2], side: 'b' }] });
    a(match, 'metamagic', { option: 'twinned' });
    a(match, 'cast', { spell: 'sway', target: 'b', slot: 1 });
    a(match, 'aim', { target: 'c' });
    expect([value(match, 'b', 'conditions'), value(match, 'c', 'conditions'), points(match)]).toEqual([['charmed'], ['charmed'], 4]);
  });

  it('can be used two at a time from level 7 while Innate Sorcery is active', () => {
    const two = knows('subtle', 'distant');
    const calm = duel(7, [BURST], [], two);
    a(calm, 'metamagic', { option: 'subtle' });
    expect(choices(calm, 'metamagic', 'option')).toEqual([]);
    const match = duel(7, [BURST], [5, 4, 1], two);
    a(match, 'innateSorcery');
    a(match, 'metamagic', { option: 'subtle' });
    a(match, 'metamagic', { option: 'distant' });
    a(match, 'cast', { spell: 'burst' });
    expect(points(match)).toBe(5);
  });

  it('holds back the points of an option picked, from whatever else spends them', () => {
    const two = { ...knows('heightened', 'empowered'), usesSpent: { sorceryPoints: 3 } };
    const match = duel(5, [HOLD], [1], two);
    expect(choices(match, 'createSlot', 'level')).toEqual([1]);
    a(match, 'metamagic', { option: 'heightened' });
    // Both of its points are spoken for: no slot can be made of them.
    expect([points(match), offers(match).includes('createSlot')]).toEqual([2, false]);
    a(match, 'cast', { spell: 'grip', target: 'b' });
    expect(points(match)).toBe(0);
  });

  it('asks no Empowered Spell of points an option picked is waiting on', () => {
    const match = duel(5, [BURST], [5, 1, 1], { ...knows('twinned', 'empowered'), usesSpent: { sorceryPoints: 4 } });
    a(match, 'metamagic', { option: 'twinned' });
    a(match, 'cast', { spell: 'burst' });
    expect([asked(match).includes('empowerSpell'), points(match)]).toEqual([false, 1]);
  });

  it('holds only one of two options picked once Innate Sorcery has ended', () => {
    const match = duel(7, [BURST], [5, 4, 1], knows('subtle', 'distant'));
    a(match, 'innateSorcery');
    a(match, 'metamagic', { option: 'subtle' });
    a(match, 'metamagic', { option: 'distant' });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    match.advance();
    a(match, 'cast', { spell: 'burst' });
    expect(points(match)).toBe(6);
  });

  it('gets one option a turn free from Arcane Apotheosis', () => {
    const match = duel(20, [BURST], [1, 1, 1], knows('quickened'));
    a(match, 'innateSorcery');
    pass(match);
    a(match, 'metamagic', { option: 'quickened' });
    a(match, 'cast', { spell: 'burst' });
    expect(points(match)).toBe(20);
  });
});

describe('Draconic Sorcery', () => {
  it('has more Hit Points and Armor Class from level 3', () => {
    const at = (level: number) => duel(level, []);
    // 4 per level + 2, +1 Constitution a level, and Draconic Resilience's level.
    expect([2, 3, 10].map((level) => value(at(level), 'a', 'hpMax'))).toEqual([12, 20, 62]);
    expect([2, 3].map((level) => value(at(level), 'a', 'armorClass'))).toEqual([12, 15]);
  });

  it('resists its element and adds Charisma to one damage roll of a spell of it', () => {
    const fire = { sorcererElement: 'fire' };
    const match = duel(6, [BURST], [5, 4, 1], fire);
    a(match, 'cast', { spell: 'burst' });
    expect([lost(match), value(match, 'a', "resisting['fire']"), value(match, 'a', "resisting['cold']")]).toEqual([12, true, false]);
    const cold = duel(6, [BURST], [5, 4, 1], { sorcererElement: 'cold' });
    a(cold, 'cast', { spell: 'burst' });
    expect(lost(cold)).toBe(9);
  });

  it('has wings for an hour, once a Long Rest, or for 3 points', () => {
    const match = duel(14, []);
    a(match, 'dragonWings');
    expect([value(match, 'a', 'speeds')[4], uses(match, 'dragonWings'), fields(match, 'a').bonus]).toEqual([60, 0, 0]);
    a(match, 'foldWings');
    expect(value(match, 'a', 'speeds')[4]).toBe(0);
    pass(match);
    a(match, 'dragonWings');
    expect([value(match, 'a', 'speeds')[4], points(match)]).toEqual([60, 11]);
  });

  const DRAGON = spell('summon-dragon', { level: 5, form: 'special', dice: 0, material: true, component: true, concentration: true, lasts: 3600 });
  const works = (match: Match) => Object.values(match.state.entities).filter((one) => one.kind === 'ongoing').map((one) => one.fields as Record<string, any>);

  it('casts Summon Dragon once with no slot and no Material component', () => {
    const match = duel(18, [DRAGON]);
    a(match, 'cast', { spell: 'summon-dragon', via: 'dragonCompanion' });
    expect([works(match)[0].concentration, left(match, 5), uses(match, 'dragonCompanion')]).toEqual([true, 3, 0]);
    pass(match);
    expect(offers(match)).not.toContain('cast');
  });

  it('needs no Material component with a slot either', () => {
    const match = duel(18, [DRAGON], [], { noMaterial: false, immaterial: ['summon-dragon'] });
    a(match, 'cast', { spell: 'summon-dragon', slot: 5 });
    expect([works(match).length, left(match, 5)]).toEqual([1, 2]);
  });

  it('can cast it without Concentration, for a minute', () => {
    const match = duel(18, [DRAGON]);
    a(match, 'unbindDragon');
    a(match, 'cast', { spell: 'summon-dragon', via: 'dragonCompanion' });
    expect([works(match)[0].concentration, works(match)[0].left, match.state.game.unheld]).toEqual([false, 60, false]);
  });

  it('is asked nothing more once it has died on its turn', () => {
    const match = duel(18, [DRAGON]);
    rule(match, 'a', 'hurt', { amount: 2000, damageType: 'force' });
    // It is told of its death by what it does next.
    a(match, 'move', { to: { x: 1, y: 1, z: 0 } });
    expect(match.advance()!.seat).toBe('b');
  });
});

describe('making a Sorcerer', () => {
  const reg = classRegistry(['sorcerer']);
  const yaml = (file: string) => readYaml(file) as { entries: Record<string, { kind: string; fields: { classes?: string[] } }> };
  const FILES = ['spells', 'spells-1', 'spells-2', 'spells-3', 'spells-4', 'spells-5', 'spells-plain-a', 'spells-plain-b'].map((name) => `rulesets/dnd-5e-2024/content/${name}.yaml`);
  const GEAR = ['characters', 'monsters', 'gear', 'weapons'].map((name) => readYaml(`rulesets/dnd-5e-2024/content/${name}.yaml`)).concat(FILES.map((file) => readYaml(file)));
  const offered = FILES.flatMap((file) => Object.entries(yaml(file).entries ?? {})).filter(([, entry]) => entry.kind === 'spell');
  const DRACONIC = ['alter-self', 'chromatic-orb', 'command', 'dragons-breath', 'fear', 'fly', 'arcane-eye', 'charm-monster'];
  // A catalogue of the spells and the gear a Sorcerer is made with.
  const shelf = {
    format: 5, content: { id: 'shelf', version: '0.1.0', title: 'Shelf' }, ruleset: { id: 'dnd-5e-2024', version: reg.version },
    entries: { shelf: { kind: 'catalogue', fields: { name: 'Shelf' }, links: offered.map(([id]) => ({ rel: 'offersSpells', to: id })) } },
  };
  const library = loadContent(reg, [...GEAR, shelf]);
  const stocked = (doc: object) => {
    const { entities = [] } = doc as { entities?: { id: string }[] };
    return { ...doc, entities: [...entities.filter((one) => !['stock', 'spellbook', 'library'].includes(one.id)), { id: 'shelf', from: 'shelf' }] };
  };
  const match = (level: number, picks: Pick[], seed: number) =>
    build(new Match(reg, loadScenario(reg, stocked(creation({ startLevel: level }, reg)), { content: library }), seed), picks, random(seed));
  const imports = (made: Match) =>
    issues(() => loadScenario(reg, stocked(playing(reg)), { content: library, entrants: { hero: exported(made) } }));
  const preset = (level: number) => match(level, Array.from({ length: level }, () => ['quickSorcerer'] as Pick), 1);

  it('waives the Material component of Summon Dragon from level 18', () => {
    expect([17, 18].map((level) => hero(preset(level)).immaterial)).toEqual([[], ['summon-dragon']]);
  });

  it('has its traits and level 1 features from the preset', () => {
    const made = preset(1);
    const one = hero(made);
    expect([one.ownSorcererLevel, one.saves, one.weaponTraining, one.armorTraining]).toEqual([1, ['con', 'cha'], ['simple'], []]);
    expect(one.skills).toEqual(expect.arrayContaining(['arcana', 'persuasion']));
    // Four cantrips and two spells.
    expect(one.preparedBy.sorcerer.length).toBe(6);
    expect(imports(made)).toBe('');
  });

  it('knows 2, 4 and then 6 options, has its element from 6 and its Draconic Spells', () => {
    const at = (level: number) => hero(preset(level));
    expect([2, 10, 17].map((level) => at(level).sorcererMetamagic.length)).toEqual([2, 4, 6]);
    expect([5, 6].map((level) => at(level).sorcererElement === 'none')).toEqual([true, false]);
    // Those of the table up to its level that the catalogue holds.
    const held = offered.map(([id]) => id);
    expect((at(7).alwaysBy.sorcerer as string[]).map((id) => id.split('/').at(-1)).sort()).toEqual(DRACONIC.filter((id) => held.includes(id)).sort());
  });

  // One case a level, so that each is timed by itself.
  it.each([[1, 1], [3, 2], [6, 3], [10, 4], [17, 5], [20, 6]])('is built by random choices to level %i, passes every check, and imports', (level, seed) => {
    const made = match(level, Array.from({ length: level }, () => ['takeClass', { cls: 'sorcerer' }] as Pick), seed);
    expect(hero(made).ownSorcererLevel).toBe(level);
    expect(imports(made)).toBe('');
  });

  /** The intents offered at each level as it is built by the preset, but for the last, which it takes by hand. */
  const offered_ = (level: number) => {
    const built = new Match(reg, loadScenario(reg, stocked(creation({ startLevel: level }, reg)), { content: library }), 1);
    const seen: string[] = [];
    let left = level - 1;
    for (let decision = built.advance(); decision; decision = built.advance()) {
      seen.push(...new Set(decision.options.map((option) => option.intent)));
      const preset_ = decision.options.findIndex((option) => option.intent === (left > 0 ? 'quickSorcerer' : 'takeClass') && (left > 0 || option.params.cls === 'sorcerer') || option.intent === 'doneShopping' || option.intent === 'fixedHitPoints' || option.params.species === 'orc' || option.params.background === 'acolyte');
      if (decision.options[preset_]?.intent === 'quickSorcerer') left--;
      built.submit(Math.max(preset_, 0));
    }
    return { seen, built };
  };

  it('can replace a cantrip, a prepared spell and a Metamagic option on gaining a level', () => {
    const count = (level: number, intent: string) => offered_(level).seen.filter((one) => one === intent).length;
    // A cantrip and a spell from level 2, an option from level 3.
    // Acolyte's Magic Initiate offers one spell at level 2 too.
    expect([count(2, 'forgetSpell') - count(1, 'forgetSpell'), count(2, 'swapMetamagic'), count(3, 'swapMetamagic')]).toEqual([3, 0, 1]);
  });

  it('takes a feat at levels 4, 8, 12, 16 and 19', () => {
    expect([3, 4, 19].map((level) => hero(offered_(level).built).ownFeats.length)).toEqual([1, 2, 6]);
  });

  it('gives its Hit Die and level 1 features to one that multiclasses, and no proficiencies', () => {
    // A Sorcerer that took the test class Adept first: Charisma 13 and Strength 13.
    const both = classRegistry(['adept', 'sorcerer']);
    // The test class's content, without what the ruleset's holds already.
    const held = new Set(GEAR.flatMap((file) => Object.keys((file as { entries?: object }).entries ?? {})));
    const fixtures = ['content', 'adept-content'].map((name) => {
      const file = readYaml(`tests/fixtures/dnd-classes/${name}.yaml`) as { entries: Record<string, unknown> };
      return { ...file, ruleset: { id: 'dnd-5e-2024', version: both.version }, entries: Object.fromEntries(Object.entries(file.entries).filter(([id]) => !held.has(id))) };
    });
    const all = loadContent(both, [...GEAR, { ...shelf, ruleset: { id: 'dnd-5e-2024', version: both.version } }, ...fixtures]);
    const plain = creation({ startLevel: 2 }, both) as unknown as { entities: unknown[] };
    const doc = { ...plain, entities: [...plain.entities, { id: 'shelf', from: 'shelf' }] };
    const made = build(new Match(both, loadScenario(both, doc, { content: all }), 1), [
      ...['str', 'cha', 'wis', 'dex', 'con', 'int'].map((to): Pick => ['assignScore', { to }]),
      ['takeClass', { cls: 'adept' }], ['takeClass', { cls: 'sorcerer' }],
    ]);
    const one = hero(made);
    expect([one.classOrder, one.saves, one.ownSorcererLevel]).toEqual([['adept', 'sorcerer'], ['str', 'con'], 1]);
    expect(one.preparedBy.sorcerer.length).toBeGreaterThan(0);
    expect(value(made, 'hero', "classHitDie['sorcerer']")).toBe(6);
  });

  it('may take coins for its equipment', () => {
    const made = match(1, [['takeClass', { cls: 'sorcerer' }], ['sorcererKit', { kit: 'coins' }]], 2);
    expect([links(made, 'wields'), hero(made).purse.gp >= 50]).toEqual([[], true]);
  });
});
