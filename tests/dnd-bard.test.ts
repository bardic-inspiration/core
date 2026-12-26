// The Bard and its College of Lore (`modules/bard.yaml`): the rules in a fight and a rest with known rolls, and
// characters built with it.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { build, classRegistry, hero, links, random, type Pick } from './dnd-build.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, NAME, rule, signals, table, value, type Table, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) => ({
  id, kind: 'spell',
  fields: { name: id, classes: ['bard'], level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', ...more },
});
const burst = spell('burst');
const bolt = spell('spark', { level: 0, form: 'attack', dice: 1, die: 10 });
const dread = spell('dread', { level: 0, dice: 0, save: 'wis', applies: 'frightened', lasts: 60 });

type More = { a?: Partial<Who>; b?: Partial<Who>; others?: Who[]; rolls?: number[]; spells?: Record<string, any>[]; more?: Table };

/** `a`, a Bard of Charisma 16, faces `b` two squares off. `b` takes its turn second. */
function duel(level: number, { a = {}, b = {}, others = [], rolls = [], spells = [], more = {} }: More = {}): Match {
  const ids = spells.map((one) => one.id as string);
  return table([
    {
      id: 'a', at: [1, 2], knows: ids, wields: ['club'], ...a,
      fields: {
        ability: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 16 }, hitDice: 20, hpBase: 100, ownBardLevel: level, bardPath: level >= 3 ? 'lore' : 'none',
        classOrder: ['bard'], castingAs: { bard: 'cha' }, sourceClass: { bard: 'bard' }, preparedBy: { bard: ids }, learnedBy: { bard: ids }, ...a.fields,
      },
    },
    { id: 'b', at: [2, 2], wields: ['club'], ...b, fields: { hitDice: 20, ...b.fields } }, ...others,
  ], { ...more, entities: [...spells, ...(more.entities ?? [])], rolls });
}

const pending = (match: Match) => (rollSaves(match), match.request().options);
const asked = (match: Match) => [...new Set(pending(match).map((one) => one.intent))];
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const left = (match: Match, id = 'a') => (value(match, id, 'featureUses.bardicInspiration') as number)
  - ((fields(match, id).usesSpent as Record<string, number>).bardicInspiration ?? 0);
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const die = (match: Match, id: string) => fields(match, id).bardicDie as number;
const inspire = (match: Match) => act(match, 'a', 'inspireAlly', { target: 'b' });
const ally: Partial<Who> = { side: 'a' };
/** `b` is asked for a saving throw of `dc` with Dexterity, +2. */
const save = (match: Match, dc: number, id = 'b') => match.adjudicate('referee', id, 'askSave', { ability: 'dex', dc });
const saved = (match: Match) => match.log.filter((event) => event.t === 'signal' && (event as { name: string }).name === 'save.rolled')
  .map((event) => (event as unknown as { args: { saved: boolean } }).args.saved);

describe('Bardic Inspiration', () => {
  it('is a Bonus Action that gives a die to another within 60 feet, spending a use', () => {
    const match = duel(1, { b: ally });
    expect(left(match)).toBe(3);
    inspire(match);
    expect([die(match, 'b'), left(match), value(match, 'a', 'bonus')]).toEqual([6, 2, 0]);
  });

  it('is not offered to itself, nor past 60 feet', () => {
    const match = duel(1, { b: { ...ally, at: [15, 2] } });
    expect(pending(match).filter((one) => one.intent === 'inspireAlly')).toEqual([]);
  });

  it('is offered no more this turn to one it did nothing for', () => {
    const match = duel(1, { b: ally });
    inspire(match);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(asked(match)).toContain('inspireAlly');
    inspire(match);
    expect(asked(match)).not.toContain('inspireAlly');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(asked(match)).toContain('inspireAlly');
  });

  it('is had once for each point of Charisma modifier, and at least once', () => {
    const match = duel(1, { a: { fields: { ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 8 } } } });
    expect(left(match)).toBe(1);
  });

  it('grows from a d6 to a d8, d10 and d12', () => {
    const sides = [1, 5, 10, 15].map((level) => {
      const match = duel(level, { b: ally });
      inspire(match);
      return die(match, 'b');
    });
    expect(sides).toEqual([6, 8, 10, 12]);
  });

  it('is one die at a time', () => {
    const match = duel(1, { b: ally });
    inspire(match);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    inspire(match);
    expect([die(match, 'b'), left(match)]).toEqual([6, 2]);
  });

  it('is added to a D20 Test that fails, when its holder chooses, and then is gone', () => {
    const match = duel(1, { b: ally, rolls: [8, 5] });
    inspire(match);
    save(match, 15);
    expect(asked(match)).toEqual(['useBardic', 'keepBardic']);
    act(match, 'b', 'useBardic');
    expect([saved(match), die(match, 'b')]).toEqual([[true], 0]);
  });

  it('is kept when the holder declines, and is not offered on a success', () => {
    const match = duel(1, { b: ally, rolls: [8, 18] });
    inspire(match);
    save(match, 15);
    act(match, 'b', 'keepBardic');
    expect([die(match, 'b'), saved(match)]).toEqual([6, [false]]);
    save(match, 15);
    match.advance();
    expect(asked(match)).not.toContain('useBardic');
  });

  it('is offered on an attack roll that misses, and turns it into a hit', () => {
    const match = duel(1, { b: ally, others: [{ id: 'c', side: 'c', at: [3, 2] }], rolls: [2, 4, 3] });
    inspire(match);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { target: 'c', weapon: 'club' });
    act(match, 'b', 'useBardic');
    expect(lost(match, 'c')).toBeGreaterThan(0);
  });

  it('is gone an hour after it was given', () => {
    const match = duel(1, { b: ally, rolls: [2] });
    inspire(match);
    rule(match, 'b', 'shortRest');
    save(match, 15);
    match.advance();
    expect([asked(match).includes('useBardic'), die(match, 'b')]).toEqual([false, 0]);
  });

  it('returns all its uses on a Long Rest, and before level 5 on no other', () => {
    const match = duel(4, { b: ally });
    inspire(match);
    rule(match, 'a', 'shortRest');
    expect(left(match)).toBe(value(match, 'a', 'featureUses.bardicInspiration') - 1);
    rule(match, 'a', 'longRest');
    expect(left(match)).toBe(value(match, 'a', 'featureUses.bardicInspiration'));
  });
});

describe('Font of Inspiration', () => {
  it('returns all uses on a Short Rest from level 5', () => {
    const match = duel(5, { b: ally });
    inspire(match);
    rule(match, 'a', 'shortRest');
    expect(left(match)).toBe(3);
  });

  it('spends a spell slot to regain one use, with no action', () => {
    const match = duel(5, { b: ally });
    expect(asked(match)).not.toContain('regainInspiration');
    inspire(match);
    act(match, 'a', 'regainInspiration', { level: 3 });
    expect([left(match), value(match, 'a', 'slotsLeft[3]'), value(match, 'a', 'action')]).toEqual([3, 1, 1]);
  });

  it('is not had before level 5', () => {
    const match = duel(4, { b: ally });
    inspire(match);
    match.advance();
    expect(asked(match)).not.toContain('regainInspiration');
  });
});

describe('Jack of All Trades', () => {
  const skill = (level: number, id: string) => value(duel(level, { a: { fields: { skills: ['arcana'], expertise: [] } } }), 'a', `skillProficiency.${id}`);

  it('adds half its Proficiency Bonus, rounded down, to a skill it lacks, from level 2', () => {
    expect([skill(1, 'history'), skill(2, 'history'), skill(5, 'history')]).toEqual([0, 1, 1]);
    expect(skill(9, 'history')).toBe(2);
  });

  it('adds nothing to a skill it is proficient in', () => {
    expect(skill(9, 'arcana')).toBe(4);
  });
});

describe('Countercharm', () => {
  const frightened = (level: number, rolls: number[], pick = 'singCountercharm') => {
    const match = duel(level, { b: { side: 'b', knows: ['dread'], fields: { castingAbility: 'cha', ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 } } }, more: { entities: [dread] }, rolls, others: [{ id: 'c', side: 'a', at: [2, 3] }] });
    act(match, 'a', 'endTurn');
    if (match.advance()?.seat === 'c') act(match, 'c', 'endTurn');
    act(match, 'b', 'cast', { spell: 'dread', target: 'c' });
    if (asked(match).includes('singCountercharm')) act(match, 'a', pick);
    return [(value(match, 'c', 'conditions') as string[]).includes('frightened'), value(match, 'a', 'reaction') as number];
  };
  it('has a failed save against being Frightened rolled again with Advantage, from level 7', () => {
    expect(frightened(7, [2, 3, 19])).toEqual([false, 0]);
    expect(frightened(7, [2, 3, 4])).toEqual([true, 0]);
  });

  it('may be held back, and is not had before level 7', () => {
    expect(frightened(7, [2], 'forgoCountercharm')).toEqual([true, 1]);
    expect(frightened(6, [2])).toEqual([true, 1]);
  });
});

describe('Superior Inspiration', () => {
  const roll = (level: number, spent: number) => {
    const match = duel(level, { a: { fields: { usesSpent: { bardicInspiration: spent } } } });
    return left(match);
  };

  it('regains uses until it has two when Initiative is rolled, from level 18', () => {
    expect([roll(18, 3), roll(18, 2), roll(18, 1), roll(17, 3)]).toEqual([2, 2, 2, 0]);
  });
});

describe('Words of Creation', () => {
  it('casts Power Word Kill on a second creature within 10 feet of the first', () => {
    const kill = spell('power-word-kill', { form: 'special', dice: 0, level: 9, somatic: false });
    const match = duel(20, {
      spells: [kill], b: { fields: { hitDice: 2 } }, others: [{ id: 'c', side: 'b', at: [4, 2], fields: { hitDice: 2 } }],
      a: { fields: { twoTargets: ['power-word-kill'], learnedBy: { bard: ['power-word-kill'] } } },
    });
    act(match, 'a', 'cast', { spell: 'power-word-kill', target: 'b' });
    act(match, 'a', 'aim', { target: 'c' });
    expect([value(match, 'b', 'dead'), value(match, 'c', 'dead')]).toEqual([true, true]);
  });
});

describe('a Bard’s ability checks', () => {
  const check = (level: number, rolls: number[], pick: string) => {
    const match = duel(level, { b: { side: 'b' }, rolls });
    rule(match, 'b', 'callFor', { dc: 10, other: '', near: true });
    act(match, 'b', 'skillCheck', { skill: 'athletics', ability: 'str' });
    if (asked(match).includes(pick)) act(match, 'a', pick);
    return [signals(match, 'check.rolled').map((one) => one.success), left(match)];
  };

  it('can be turned from a success by Cutting Words', () => {
    expect(check(3, [12, 6], 'cuttingWords')).toEqual([[false], 2]);
  });

  it('a Bard may turn its own failure with Peerless Skill', () => {
    const own = duel(14, { rolls: [5, 9] });
    rule(own, 'a', 'callFor', { dc: 10, other: '', near: true });
    act(own, 'a', 'skillCheck', { skill: 'athletics', ability: 'str' });
    act(own, 'a', 'peerlessSkill');
    expect([signals(own, 'check.rolled').map((one) => one.success), left(own)]).toEqual([[true], 2]);
  });
});

describe('a Musical Instrument', () => {
  const needs = spell('charm', { level: 0, form: 'save', material: true });
  const cast = (holds: boolean) => {
    const match = duel(1, {
      spells: [needs], more: holds ? { entities: [{ id: 'lute', kind: 'item', fields: { name: 'lute', focusFor: ['bard'] } }], links: [{ rel: 'holds', from: 'a', to: 'lute' }] } : {},
    });
    return pending(match).some((one) => one.intent === 'cast' && one.params.spell === 'charm');
  };

  it('is the Spellcasting Focus of a Bard’s spells', () => {
    expect([cast(true), cast(false)]).toEqual([true, false]);
  });
});

const lore = { b: { side: 'b' } as Partial<Who> };

describe('Cutting Words', () => {
  it('takes its die from a successful ability check or attack roll of one it sees', () => {
    const match = duel(3, { ...lore, rolls: [8, 5] });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
    expect(asked(match)).toEqual(['cuttingWords', 'forgoCuttingWords']);
    act(match, 'a', 'cuttingWords');
    expect([lost(match, 'a'), left(match), value(match, 'a', 'reaction')]).toEqual([0, 2, 0]);
  });

  it('takes its die from a damage roll', () => {
    const match = duel(3, { ...lore, rolls: [19, 6, 4] });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
    act(match, 'a', 'forgoCuttingWords');
    act(match, 'a', 'cuttingWords');
    // A d6 of 6 and Strength 3, less 4.
    expect(lost(match, 'a')).toBe(5);
  });

  it('takes its die from a spell’s damage', () => {
    const fire = spell('burst', { classes: ['wizard'], level: 0 });
    const match = duel(3, {
      b: { side: 'b', knows: ['burst'], fields: { castingAbility: 'int', ability: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 } } },
      more: { entities: [fire] }, rolls: [4, 4, 5, 1],
    });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'cast', { spell: 'burst', target: 'a' });
    act(match, 'a', 'cuttingWords');
    expect(lost(match, 'a')).toBe(3);
  });

  it('is not asked of a roll that fails, of an ally, or with no use left', () => {
    const miss = duel(3, { ...lore, rolls: [2] });
    act(miss, 'a', 'endTurn');
    act(miss, 'b', 'attack', { target: 'a', weapon: 'club' });
    expect(asked(miss)).not.toContain('cuttingWords');
    const spent = duel(3, { ...lore, a: { fields: { usesSpent: { bardicInspiration: 3 } } }, rolls: [19, 6] });
    act(spent, 'a', 'endTurn');
    act(spent, 'b', 'attack', { target: 'a', weapon: 'club' });
    expect(asked(spent)).not.toContain('cuttingWords');
    const friend = duel(3, { b: ally, others: [{ id: 'c', side: 'c', at: [3, 2] }], rolls: [19, 6] });
    act(friend, 'a', 'endTurn');
    act(friend, 'b', 'attack', { target: 'c', weapon: 'club' });
    expect(asked(friend)).not.toContain('cuttingWords');
  });
});

describe('Peerless Skill', () => {
  const swing = (level: number, rolls: number[]) => {
    const match = duel(level, { b: { side: 'b', fields: { statedAc: 16 } }, rolls });
    act(match, 'a', 'attack', { target: 'b', weapon: 'club' });
    if (asked(match).includes('peerlessSkill')) act(match, 'a', 'peerlessSkill');
    return [lost(match, 'b') > 0, left(match)];
  };

  it('adds its die to its own failed attack roll, and spends a use only when that succeeds', () => {
    expect(swing(14, [8, 9, 3])).toEqual([true, 2]);
    expect(swing(14, [2, 1])).toEqual([false, 3]);
    expect(swing(13, [8])).toEqual([false, 3]);
  });
});

// Characters built with the class, from the ruleset's own content and a catalogue of its spells, items and weapons.
const project = readProject(`rulesets/${NAME}`);
const documents = Object.values(project.content) as Record<string, any>[];
const idsOfKind = (kind: string) => documents.flatMap((doc) => Object.entries(doc.entries ?? {}).filter(([, one]) => (one as any).kind === kind).map(([id]) => id));
const reg = classRegistry(['bard']);
const content = loadContent(reg, [...documents, {
  format: 4, content: { id: 'bard-tests', version: reg.version, title: 'Bard tests' }, ruleset: { id: NAME, version: reg.version }, extensions: [],
  entries: {
    everything: {
      kind: 'catalogue', fields: { name: 'Everything' },
      links: [
        ...idsOfKind('weapon').map((to) => ({ rel: 'offersWeapons', to })), ...idsOfKind('armor').map((to) => ({ rel: 'offersArmor', to })),
        ...idsOfKind('item').map((to) => ({ rel: 'offersItems', to })), ...idsOfKind('spell').map((to) => ({ rel: 'offersSpells', to })),
      ],
    },
  },
}]);
const scenario = (id: string, entities: Record<string, unknown>[], more: Record<string, unknown> = {}) => loadScenario(reg, {
  format: 4, scenario: { id }, ruleset: { id: NAME, version: reg.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, entities: [{ id: 'all', from: 'everything' }, ...entities], ...more,
} as never, { content });
const made = (startLevel: number, picks: Pick[] = [], otherwise?: (count: number) => number, seed = 1) => build(new Match(reg,
  scenario('creation', [{ id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel } }], { build: true }), seed), picks, otherwise);
const quick = (level: number) => made(level, Array(level).fill(['quickLore']) as Pick[]);
const sourced = (match: Match, rel: 'preparedBy' | 'alwaysBy') => (hero(match)[rel].bard ?? []) as string[];
const levelOf = (id: string) => content.entries.get(id)!.fields.level as number;
const counts = (match: Match) => {
  const counted = sourced(match, 'preparedBy').filter((id) => !sourced(match, 'alwaysBy').includes(id));
  return [counted.filter((id) => levelOf(id) === 0).length, counted.filter((id) => levelOf(id) > 0).length];
};

describe('a Bard built', () => {
  it('has its proficiencies, training and equipment', () => {
    const match = quick(1);
    const h = hero(match);
    expect(h.saves).toEqual(['dex', 'cha']);
    expect(h.skills.length).toBeGreaterThanOrEqual(3);
    expect(h.weaponTraining).toEqual(['simple']);
    expect(h.armorTraining).toEqual(['light']);
    expect(h.toolTraining).toEqual(expect.arrayContaining(['lute', 'drum', 'flute']));
    expect([h.hitDice, h.hpBase]).toEqual([1, 8]);
    expect(links(match, 'wields').length + links(match, 'holds').length).toBeGreaterThan(0);
    expect(links(match, 'holds').some((id) => id.endsWith('bard-lute'))).toBe(true);
    expect(h.purse.gp).toBeGreaterThanOrEqual(19);
  });

  it('asks its skills, instruments and kit, and takes coins instead', () => {
    const match = made(1, [['buildOrigin'], ['takeClass', { cls: 'bard' }], ['pickInstrument', { tool: 'viol' }], ['bardKit', { kit: 'coins' }]]);
    expect(hero(match).toolTraining).toContain('viol');
    expect(hero(match).purse.gp).toBeGreaterThanOrEqual(90);
  });

  it('knows the cantrips and prepared spells of the table, and has its slots', () => {
    for (const [level, cantrips, prepared] of [[1, 2, 4], [4, 3, 7], [10, 4, 15]]) {
      const match = quick(level);
      expect(counts(match)).toEqual([cantrips, prepared]);
    }
    expect(value(quick(5), 'hero', 'slotsTotal').slice(1, 4)).toEqual([4, 3, 2]);
  });

  it('casts its Bard spells with Charisma', () => {
    const match = quick(1);
    expect(hero(match).castingAs.bard).toBe('cha');
    expect(hero(match).sourceClass.bard).toBe('bard');
  });

  it('asks Charisma 13 of one who would multiclass into or out of it', () => {
    expect(value(duel(1, {}), 'a', 'classPrimary.bard')).toBe(true);
    const weak = duel(1, { a: { fields: { ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 12 } } } });
    expect(value(weak, 'a', 'classPrimary.bard')).toBe(false);
  });

  it('may replace a cantrip and a prepared spell when it gains a level, the spell from four lists from level 10', () => {
    const swapped = made(2, [['quickLore'], ['takeClass', { cls: 'bard' }], ['forgetSpell', { spell: 'dancing-lights' }], ['forgetSpell', { spell: 'thunderwave' }]]);
    expect(sourced(swapped, 'preparedBy')).not.toContain('dancing-lights');
    expect(sourced(swapped, 'preparedBy')).not.toContain('thunderwave');
    expect(counts(swapped)).toEqual([2, 5]);
    const secret = made(11, [...Array(10).fill(['quickLore']), ['takeClass', { cls: 'bard' }], ['forgetSpell', { spell: 'thunderwave' }], ['pickSpell', { spell: 'wall-of-force' }]] as Pick[]);
    expect(sourced(secret, 'preparedBy')).toContain('wall-of-force');
  });

  it('gains Expertise at levels 2 and 9', () => {
    expect([hero(quick(1)).expertise.length, hero(quick(2)).expertise.length, hero(quick(9)).expertise.length]).toEqual([0, 2, 4]);
  });

  it('takes the College of Lore at level 3 and three more skills', () => {
    const [two, three] = [quick(2), quick(3)];
    expect(hero(three).bardPath).toBe('lore');
    expect(hero(three).skills.length).toBe(hero(two).skills.length + 3);
  });

  it('learns two Magical Discoveries at level 6, from another class’s list', () => {
    const match = quick(6);
    expect(hero(match).discoveries.length).toBe(2);
    expect(sourced(match, 'alwaysBy')).toEqual(hero(match).discoveries);
    expect(sourced(match, 'preparedBy').filter((id) => sourced(match, 'alwaysBy').includes(id))).toEqual([]);
  });

  it('may replace a Magical Discovery, and a spell, when it gains a level', () => {
    // The second: the first is also one of the Acolyte’s Magic Initiate spells, which a level may replace.
    const second = hero(quick(6)).discoveries[1] as string;
    const match = made(7, [...Array(6).fill(['quickLore']), ['takeClass', { cls: 'bard' }], ['forgetSpell', { spell: second }]] as Pick[]);
    expect(hero(match).discoveries.length).toBe(2);
    expect(hero(match).discoveries).not.toContain(second);
  });

  it('prepares from the Cleric, Druid and Wizard lists with Magical Secrets, from level 10', () => {
    const classes = (match: Match) => sourced(match, 'preparedBy').map((id) => content.entries.get(id)?.fields.classes as string[]);
    expect(classes(quick(9)).every((list) => list.includes('bard'))).toBe(true);
    const picks: Pick[] = [...Array(9).fill(['quickLore']), ['takeClass', { cls: 'bard' }], ['pickSpell', { spell: 'wall-of-force' }]] as Pick[];
    expect(sourced(made(10, picks), 'preparedBy')).toContain('wall-of-force');
  });

  it('always has Power Word Heal and Power Word Kill at level 20, uncounted', () => {
    const match = quick(20);
    expect(sourced(match, 'alwaysBy')).toEqual(expect.arrayContaining(['power-word-heal', 'power-word-kill']));
    expect(hero(match).twoTargets).toEqual(['power-word-heal', 'power-word-kill']);
    expect(counts(match)).toEqual([4, 22]);
  });

  it('gains feats at levels 4, 8, 12, 16 and 19', () => {
    expect(hero(quick(19)).ownFeats.length).toBeGreaterThanOrEqual(5);
  });

  it('is built from level 1 to 20 by random seats, and exports and imports', () => {
    for (let seed = 1; seed <= 4; seed += 1) {
      const match = made(20, [['takeClass', { cls: 'bard' }]], random(seed * 977), seed);
      if (seed === 1) {
        const doc = exportEntities(match, ['hero']);
        expect(() => loadScenario(reg, {
          format: 4, scenario: { id: 'playing' }, ruleset: { id: NAME, version: reg.version }, seats: { player: {}, referee: { referee: true } },
          space: { width: 4, height: 4, levels: 2 }, end: [], limits: {}, entities: [{ id: 'all', from: 'everything' }], slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
        } as never, { content, entrants: { hero: doc } })).not.toThrow();
      }
    }
  }, 120_000);

  it('may multiclass into Bard with one skill, one instrument, Light armor and its level 1 features', () => {
    const fixture = readYaml('tests/fixtures/dnd-classes/adept-content.yaml') as object;
    const both = classRegistry(['adept']);
    const stock = readYaml('tests/fixtures/dnd-classes/content.yaml') as object;
    const all = loadContent(both, [...[stock, fixture].map((doc) => ({ ...doc, ruleset: { id: NAME, version: both.version } })), readYaml(`rulesets/${NAME}/content/characters.yaml`), readYaml(`rulesets/${NAME}/content/bard.yaml`)]);
    const match = build(new Match(both, loadScenario(both, {
      format: 4, scenario: { id: 'creation' }, ruleset: { id: NAME, version: both.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, build: true, end: [], limits: { maxDecisions: 2000 },
      entities: [{ id: 'stock', from: 'stock' }, { id: 'spellbook', from: 'spellbook' }, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 2 } }],
    } as never, { content: all }), 1), [['buildOrigin'], ['takeClass', { cls: 'adept' }], ['assignScore', { to: 'cha' }], ['takeClass', { cls: 'bard' }]]);
    const h = hero(match);
    expect(h.classOrder).toEqual(['adept', 'bard']);
    expect(h.saves).not.toContain('cha');
    expect(h.armorTraining).toContain('light');
    expect(h.toolTraining.length).toBeGreaterThanOrEqual(1);
    expect(h.castingAs.bard).toBe('cha');
  });
});
