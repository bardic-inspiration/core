// What a character keeps from its class and what changes it: the kinds of weapon it has mastered, what it is attuned to,
// what it wears in another form, its languages, and what keeps it from dropping. Each is used as a class would, by the
// test Veteran (a Barbarian's features), Cutpurse (a Rogue's) and Censer (a Cleric's) of tests/fixtures/dnd-classes, or by
// a module here.

import { describe, expect, it } from 'vitest';
import { CompileError, exportEntities, loadContent, loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { build, classRegistry, hero, type Pick } from './dnd-build.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';
import { d20s, fields, offers, rule, signals, table, value as valueOf, withModule, type Table, type Who } from './dnd-table.ts';
import { choose, read, rollSaves } from './helpers.ts';

const NAME = 'dnd-5e-2024';
const reg = classRegistry(['veteran', 'cutpurse', 'censer']);
const library = loadContent(reg, ['characters', 'weapons', 'armor', 'armory'].map((name) => readYaml(`rulesets/${NAME}/content/${name}.yaml`)));
const scene = (id: string, extra: Record<string, unknown>) => ({
  format: 4, scenario: { id }, ruleset: { id: NAME, version: reg.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, ...extra,
});
const blank = { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0] } };

/** A character of `level`, built with the ruleset's own weapons and armor. */
const made = (cls: string, level = 1, picks: Pick[] = []) => build(new Match(reg, loadScenario(reg, scene('creation', {
  build: true, entities: [{ id: 'armory', from: 'armory' }, { ...blank, fields: { ...blank.fields, startLevel: level } }],
}), { content: library }), 1), [...Array(level).fill(['takeClass', { cls }]), ...picks]);
const field = (hero: ExportDoc, extra: Record<string, unknown> = {}) => loadScenario(reg, scene('field', {
  entities: [{ id: 'armory', from: 'armory' }], slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } }, ...extra,
}), { content: library, entrants: { hero } });
const exported = (match: Match) => exportEntities(match, ['hero']);
/** The character in a match of its own, at the end of a Long Rest, or where that first asks it something. */
const rested = (built: Match) => {
  const match = new Match(reg, field(exported(built)), 1, { rolls: [10] });
  match.advance();
  rule(match, 'hero', 'longRest');
  return match;
};
const value = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
const issues = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof CompileError) return error.issues.map((issue) => issue.message).join('\n');
    throw error;
  }
  return '';
};
const master = (weapon: string): Pick => ['pickMastery', { weapon }];
/** What the request now asked offers for one param of an intent. */
const asked = (match: Match, intent: string, param: string) =>
  [...new Set(match.advance()!.options.filter((o) => o.intent === intent).map((o) => o.params[param]))];

/** Plays a build to the first decision that offers `intent`. */
function until(cls: string, intent: string): Match {
  const match = new Match(reg, loadScenario(reg, scene('creation', { build: true, entities: [{ id: 'armory', from: 'armory' }, blank] }), { content: library }), 1);
  for (let decision = match.advance(); decision; decision = match.advance()) {
    if (decision.options.some((o) => o.intent === intent)) return match;
    const wanted = decision.options.findIndex((o) => o.params.cls === cls || o.intent === 'doneShopping');
    match.submit(Math.max(wanted, 0));
  }
  throw new Error(`never offered ${intent}`);
}

describe('Weapon Mastery', () => {
  it('is chosen among the kinds of weapon the class allows, as many as its level says', () => {
    const melee = asked(until('veteran', 'pickMastery'), 'pickMastery', 'weapon');
    expect([melee.includes('greataxe'), melee.includes('handaxe'), melee.includes('longbow'), melee.includes('torch')]).toEqual([true, true, false, false]);
    // A Rogue's: what it is proficient with, at range too.
    const trained = asked(until('cutpurse', 'pickMastery'), 'pickMastery', 'weapon');
    expect(['shortbow', 'rapier', 'scimitar', 'longsword', 'longbow'].map((id) => trained.includes(id))).toEqual([true, true, true, false, false]);
    expect(hero(made('veteran', 1, [master('greataxe'), master('handaxe')])).masteredBy).toEqual({ veteran: ['greataxe', 'handaxe'] });
    expect(hero(made('veteran', 4, [master('greataxe'), master('handaxe'), master('maul')])).masteredBy.veteran).toEqual(['greataxe', 'handaxe', 'maul']);
  });

  it('unlocks every weapon of the kind, a magic one among them', () => {
    const wielder = (mastered: string[], weapon: string) => {
      const match = table([{ id: 'a', wields: [weapon], fields: { mastered } }, { id: 'b' }], { entities: [{ from: 'longsword' }, { from: 'longsword-plus-1' }] });
      return valueOf(match, 'a', 'masteries') as string[];
    };
    expect(wielder(['longsword'], 'longsword-plus-1')).toEqual(['longsword', 'longsword-plus-1']);
    expect(wielder([], 'longsword-plus-1')).toEqual([]);
  });

  it('changes one kind on a Long Rest where the class says one, and the character still exports and imports', () => {
    const match = rested(made('veteran', 1, [master('greataxe'), master('handaxe')]));
    choose(match, 'player', 'changeMastery', { from: 'handaxe', to: 'maul' });
    match.advance();
    // One is all: nothing more is asked.
    expect([hero(match).masteredBy.veteran, offers(match).includes('changeMastery')]).toEqual([['greataxe', 'maul'], false]);
    expect(value(match, 'masteries')).toEqual(['greataxe', 'maul']);
    const doc = exported(match);
    expect(issues(() => field(doc))).toBe('');
    const again = new Match(reg, field(doc), 2);
    again.advance();
    expect(hero(again).masteredBy.veteran).toEqual(['greataxe', 'maul']);
  });

  it('changes all of them on a Long Rest where the class says so, each once, or none', () => {
    const start = () => rested(made('cutpurse', 1, [master('dagger'), master('shortbow')]));
    const match = start();
    choose(match, 'player', 'changeMastery', { from: 'dagger', to: 'scimitar' });
    expect(asked(match, 'changeMastery', 'from')).toEqual(['shortbow']);
    choose(match, 'player', 'changeMastery', { from: 'shortbow', to: 'dagger' });
    match.advance();
    expect([hero(match).masteredBy.cutpurse, offers(match).includes('changeMastery')]).toEqual([['scimitar', 'dagger'], false]);
    const kept = start();
    choose(kept, 'player', 'keepMasteries');
    match.advance();
    expect(hero(kept).masteredBy.cutpurse).toEqual(['dagger', 'shortbow']);
  });

  it('is refused by an import with more kinds than the level allows, one twice, or one the class doesn’t let it choose', () => {
    const doc = exported(made('veteran', 1, [master('greataxe'), master('handaxe')]));
    const forged = (masteredBy: Record<string, string[]>) => {
      const copy = structuredClone(doc);
      copy.entities[0].fields.masteredBy = masteredBy as never;
      return issues(() => field(copy));
    };
    expect(forged({ veteran: ['maul', 'club'] })).toBe('');
    for (const bad of [{ veteran: ['maul', 'club', 'pike'] }, { veteran: ['maul', 'maul'] }, { veteran: ['longbow'] }, { cutpurse: ['dagger'] }, { nobody: ['dagger'] }] as Record<string, string[]>[]) {
      expect(forged(bad), JSON.stringify(bad)).toMatch(/unlocks the mastery of no more kinds of weapon/);
    }
  });
});

describe('the ruleset’s own weapons and armor', () => {
  it('are bought with starting coins, at the prices of the SRD’s tables', () => {
    const built = made('veteran', 1, [['buyArmor', { armor: 'leather' }], ['buyWeapon', { weapon: 'club' }]]);
    // 15 GP of the class's and 8 of the Acolyte's, less 10 GP and 1 SP.
    const { purse } = hero(built);
    expect([purse.gp, purse.sp, purse.cp]).toEqual([12, 9, 0]);
    const { links } = exported(built);
    expect([links.some((l) => l.rel === 'dons' && l.to === 'leather'), links.some((l) => l.rel === 'wields' && l.to === 'club')]).toEqual([true, true]);
  });

  it('offer what it can pay for, and nothing magical or a monster’s own', () => {
    const match = until('veteran', 'buyWeapon');
    const [weapons, armor] = [asked(match, 'buyWeapon', 'weapon'), asked(match, 'buyArmor', 'armor')];
    expect(['dart', 'battleaxe', 'longsword', 'greatsword', 'longsword-plus-1', 'improvised', 'goblin-scimitar'].map((id) => weapons.includes(id)))
      .toEqual([true, true, true, false, false, false, false]);
    expect(['leather', 'shield-armor', 'chain-shirt', 'plate-armor'].map((id) => armor.includes(id))).toEqual([true, true, false, false]);
  });
});

describe('languages', () => {
  it('are chosen from the rare ones too where a feature says so', () => {
    const match = until('cutpurse', 'pickLanguage');
    const open = asked(match, 'pickLanguage', 'language');
    expect([open.includes('abyssal'), open.includes('elvish'), open.includes('thievesCant'), open.includes('common')]).toEqual([true, true, false, false]);
    expect(hero(made('cutpurse', 1, [['pickLanguage', { language: 'infernal' }]])).languages.slice(0, 2)).toEqual(['thievesCant', 'infernal']);
  });
});

/** A creature with levels in a test class that no build gave it. */
const levels = (cls: 'veteran' | 'cutpurse', level: number) => ({ [`${cls}Level`]: level, classOrder: [cls], hpBase: 8 * level });
const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 1, die: 6, damageType: 'fire', classes: ['wizard'], ...more } });
const item = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'item', fields: { name: id, ...more } });
/** `a`, of a test class, holding `things`, and `b` four squares off. */
const holder = (cls: 'veteran' | 'cutpurse', level: number, things: ReturnType<typeof item>[], more: Table = {}, extra: Record<string, unknown> = {}) =>
  table([{ id: 'a', at: [1, 2], fields: { ...levels(cls, level), ...extra } }, { id: 'b', at: [5, 2], fields: { hitDice: 20 } }], {
    reg, ...more, entities: [...things, ...(more.entities ?? [])], links: things.map((thing) => ({ rel: 'holds', from: 'a', to: thing.id })),
  });

describe('a knack with magic items', () => {
  const rings = ['one', 'two', 'three', 'four', 'five'].map((id) => item(id));
  const attuned = (level: number) => {
    const match = holder('cutpurse', level, rings);
    for (const ring of rings) {
      rule(match, 'a', 'attune', { item: ring.id });
      rule(match, 'a', 'advanceTime', { seconds: 3600 });
    }
    return fields(match, 'a').attuned;
  };

  it('attunes to as many items as a feature says', () => {
    expect(attuned(12)).toEqual(['one', 'two', 'three']);
    expect(attuned(13)).toEqual(['one', 'two', 'three', 'four']);
  });

  it('may use an item without spending its charges', () => {
    const left = (level: number, rolls: number[]) => {
      const match = holder('cutpurse', level, [item('wand', { category: 'wand', spells: ['s'], chargesMax: 7, charges: 7 })], { entities: [spell('s')], rolls });
      choose(match, 'a', 'cast', { spell: 's', via: 'wand' });
      rollSaves(match);
      match.advance();
      return (match.state.entities.wand.fields as any).charges;
    };
    expect([left(13, [6, 1, 1]), left(13, [5, 1, 1]), left(12, [1, 1])]).toEqual([7, 6, 6]);
  });

  it('casts from any Spell Scroll with Intelligence, one of level 2 or higher with an Arcana check', () => {
    const run = (level: number, of: Record<string, unknown>, rolls: number[]) => {
      const match = holder('cutpurse', level, [item('page', { category: 'scroll', consumable: true, scrollSpell: 's' })], { entities: [spell('s', of)], rolls }, { skills: ['arcana'], ability: { str: 10, dex: 14, con: 10, int: 16, wis: 10, cha: 10 } });
      if (!match.advance()!.options.some((o) => o.intent === 'cast')) return 'unread';
      choose(match, 'a', 'cast', { spell: 's' });
      rollSaves(match);
      match.advance();
      return ['page' in match.state.entities, fields(match, 'b').hp < valueOf(match, 'b', 'hpMax')];
    };
    expect(run(12, {}, [1, 1])).toBe('unread');
    expect(run(13, {}, [1, 1])).toEqual([false, true]);
    // Intelligence +3 and +5 of proficiency against DC 13.
    expect(run(13, { level: 3 }, [5, 1, 1])).toEqual([false, true]);
    expect(run(13, { level: 3 }, [4])).toEqual([false, false]);
  });
});

describe('a form a class takes', () => {
  const wolf = {
    id: 'wolf', kind: 'statBlock',
    fields: {
      name: 'Wolf', size: 'medium', cr: '1/4', hitDice: 2, ac: 12, speed: 40, ability: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 },
      skills: ['perception', 'stealth'], expertise: ['perception'], canWear: ['cloak', 'armor'],
    },
  };
  const bear = { ...wolf, id: 'bear', fields: { ...wolf.fields, name: 'Bear', size: 'large', skills: [], expertise: [], canWear: ['armor', 'cloak'] } };
  const gear = [{ from: 'leather' }, item('cloak', { slot: 'cloak', acBonus: 1 }), item('boots', { slot: 'footwear', acBonus: 2 })];
  const shapes = classRegistry(['veteran'], [{
    format: 4, module: { id: 'shaper', title: 'Shaper' }, requires: ['core', 'equipment'],
    intents: {
      turnInto: {
        actor: 'creature', params: { form: { type: 'string', in: "['']" } },
        effects: [
          { call: 'takeShape', with: { creature: 'actor', form: 'all.statBlock.filter(b, b.id == form)[0]', keeps: "'wildShape'", temporary: 0, lasts: 0 } },
          { call: 'dressForm', with: { creature: 'actor' } },
        ],
      },
    },
  }]);
  const druid = (level: number, extra: Record<string, unknown> = {}, links: Record<string, unknown>[] = []) =>
    table([{ id: 'a', fields: { ...levels('veteran', level), statedAc: 0, ability: { str: 10, dex: 12, con: 18, int: 10, wis: 20, cha: 10 }, armorTraining: ['light'], ...extra } }, { id: 'b' }],
      { reg: shapes, blocks: [wolf, bear], entities: gear, links });
  const worn = [{ rel: 'dons', from: 'a', to: 'leather' }, ...['cloak', 'boots'].map((to) => ({ rel: 'holds', from: 'a', to }))];

  it('has the form’s proficiencies at its own Proficiency Bonus', () => {
    const match = druid(18);
    rule(match, 'a', 'assumeShape', { form: 'wolf', keeps: 'wildShape', temporary: 0, lasts: 0 });
    // Wisdom +5 and +6 of proficiency, where the wolf has +5 in all. Dexterity is the wolf's +2.
    expect([valueOf(match, 'a', "skillBonus['perception']"), valueOf(match, 'a', "skillBonus['stealth']")]).toEqual([11, 8]);
    // Its own Expertise counts, and is not added to the form's proficiency.
    const expert = druid(18, { skills: ['perception'], expertise: ['perception'] });
    rule(expert, 'a', 'assumeShape', { form: 'wolf', keeps: 'wildShape', temporary: 0, lasts: 0 });
    expect(valueOf(expert, 'a', "skillBonus['perception']")).toBe(17);
    // Where the stat block's total is higher, it stands.
    const dull = druid(1, { ability: { str: 10, dex: 12, con: 18, int: 10, wis: 8, cha: 10 } });
    rule(dull, 'a', 'assumeShape', { form: 'wolf', keeps: 'wildShape', temporary: 0, lasts: 0 });
    expect(valueOf(dull, 'a', "skillBonus['perception']")).toBe(5);
  });

  it('has the better of the form’s Armor Class and its Unarmored Defense, but none of its own when Polymorphed', () => {
    const ac = (form: string, keeps: string, extra: Record<string, unknown> = {}) => {
      const match = druid(3, extra);
      rule(match, 'a', 'assumeShape', { form, keeps, temporary: 9, lasts: 0 });
      return valueOf(match, 'a', 'armorClass');
    };
    // The wolf's Dexterity +2 and Constitution +1.
    expect(ac('wolf', 'wildShape')).toBe(13);
    expect(ac('wolf', 'polymorph')).toBe(12);
    expect(ac('wolf', 'wildShape', { veteranLevel: 0, classOrder: [] })).toBe(12);
  });

  it('wears what it is offered and chooses, which goes on working, and merges the rest', () => {
    const dress = (form: string, picks: string[]) => {
      const match = druid(3, {}, worn);
      expect(valueOf(match, 'a', 'armorClass')).toBe(11 + 1 + 3);
      match.adjudicate('referee', 'a', 'turnInto', { form });
      const offered = asked(match, 'wearInForm', 'which');
      for (const which of picks) choose(match, 'a', 'wearInForm', { which });
      if (offers(match).includes('mergeRest')) choose(match, 'a', 'mergeRest');
      match.advance();
      return [offered, valueOf(match, 'a', 'armorClass'), match] as const;
    };
    // The leather is 11 and the wolf's Dexterity +2, and the cloak adds 1. The wolf can wear no boots.
    const [offered, both, match] = dress('wolf', ['leather', 'cloak']);
    expect([offered, both]).toEqual([['leather', 'cloak'], 14]);
    expect(dress('wolf', ['cloak'])[1]).toBe(13 + 1);
    expect(dress('wolf', [])[1]).toBe(13);
    // Armor doesn't change size, so a larger form can't wear it.
    expect(dress('bear', ['cloak'])[0]).toEqual(['cloak']);
    rule(match, 'a', 'revertShape');
    expect(valueOf(match, 'a', 'armorClass')).toBe(15);
  });
});

describe('what keeps a creature from dropping', () => {
  const hurt = (match: Match, amount: number, damageType = 'slashing') => rule(match, 'a', 'hurt', { amount, damageType });

  it('may leave it with more than 1 Hit Point, more even than it had, at a price that rises', () => {
    // Level 11: 88 Hit Points and 11 of Constitution.
    const match = table([{ id: 'a', fields: { ...levels('veteran', 11), hp: 5 } }, { id: 'b' }], { reg, rolls: [9, 14, 13] });
    hurt(match, 20);
    rollSaves(match);
    match.advance();
    expect([fields(match, 'a').hp, valueOf(match, 'a', 'unconscious')]).toEqual([22, false]);
    // DC 15 now, and 20 after.
    hurt(match, 30);
    rollSaves(match);
    match.advance();
    expect(fields(match, 'a').hp).toBe(22);
    hurt(match, 30);
    rollSaves(match);
    match.advance();
    expect([fields(match, 'a').hp, valueOf(match, 'a', 'unconscious')]).toEqual([0, true]);
  });

  it('is asked of the save’s DC, type and Critical Hit where it says so, as Undead Fortitude is', () => {
    const undead = withModule({
      requires: ['core', 'equipment', 'combat'],
      kinds: { statBlock: { fields: { undeadFortitude: { type: 'bool', default: false } } }, creature: { derived: { dropWard: { sources: { fortitude: 'self.statBlock.exists(b, b.undeadFortitude)' } } } } },
      reactions: [{
        on: 'hp.dropping', when: "target.statBlock.exists(b, b.undeadFortitude) && keeps == 0 && damageType != 'radiant' && !critical",
        do: [
          { call: 'savingThrow', with: { creature: 'target', ability: "'con'", dc: '5 + taken' }, as: { saved: 'saved' } },
          { if: 'saved', then: [{ let: { keeps: 1 } }] },
        ],
      }],
    });
    const zombie = { id: 'zombie', kind: 'statBlock', fields: { name: 'Zombie', size: 'medium', cr: '1/4', hitDice: 2, ac: 8, speed: 20, ability: { str: 13, dex: 6, con: 16, int: 3, wis: 6, cha: 5 }, undeadFortitude: true } };
    const fight = (rolls: number[], act: (match: Match) => void) => {
      const match = table([{ id: 'a', fields: { statBlock: ['zombie'] } }, { id: 'b', at: [2, 2], wields: ['club'] }], { reg: undead, blocks: [zombie], rolls, initiative: [1, 20] });
      act(match);
      rollSaves(match);
      match.advance();
      return [fields(match, 'a').hp, fields(match, 'a').dead];
    };
    // 20 damage: DC 25, which 20 + 3 misses. 12 of it: DC 17, which 14 + 3 meets.
    expect(fight([20], (match) => hurt(match, 20))).toEqual([0, true]);
    expect(fight([14], (match) => hurt(match, 15))).toEqual([0, true]);
    expect(fight([17], (match) => hurt(match, 15))).toEqual([1, false]);
    expect(fight([20], (match) => hurt(match, 15, 'radiant'))).toEqual([0, true]);
    // A Critical Hit: 6 + 6 + 3.
    expect(fight([20, 6, 6, 20], (match) => {
      choose(match, 'b', 'attack', { target: 'a', weapon: 'club' });
      if (offers(match).includes('finishOff')) choose(match, 'b', 'finishOff');
    })).toEqual([0, true]);
  });

  it('isn’t needed by one that waits at 0, which dies only if it starts its turn there and doesn’t regenerate, as a Troll does', () => {
    const trolls = withModule({
      requires: ['core', 'equipment', 'combat'],
      kinds: {
        statBlock: { fields: { regeneration: { type: 'int', default: 0 } } },
        creature: { fields: { seared: { type: 'bool', default: false } }, derived: { waitsAtZero: { sources: { regeneration: 'self.statBlock.exists(b, b.regeneration > 0)' } } } },
      },
      reactions: [
        { on: 'wound.taken', when: "amount > 0 && damageType in ['acid', 'fire']", do: [{ set: { 'target.seared': true } }] },
        {
          on: 'turn.start', when: 'actor.statBlock.exists(b, b.regeneration > 0)',
          do: [{ if: '!actor.seared', then: [{ call: 'heal', with: { target: 'actor', amount: 'actor.statBlock[0].regeneration' } }] }, { set: { 'actor.seared': false } }],
        },
      ],
    });
    const troll = { id: 'troll', kind: 'statBlock', fields: { name: 'Troll', size: 'large', cr: '5', hitDice: 9, ac: 15, speed: 30, ability: { str: 18, dex: 13, con: 20, int: 7, wis: 9, cha: 7 }, regeneration: 15 } };
    const down = (...blows: [number, string][]) => {
      const match = table([{ id: 'b', at: [1, 2] }, { id: 'a', at: [4, 2], fields: { statBlock: ['troll'] } }], { reg: trolls, blocks: [troll] });
      for (const [amount, type] of blows) hurt(match, amount, type);
      return match;
    };
    const state = (match: Match) => [fields(match, 'a').hp, fields(match, 'a').dead, valueOf(match, 'a', 'unconscious'), valueOf(match, 'a', 'fighting')];
    const next = (match: Match) => {
      choose(match, 'b', 'endTurn');
      match.advance();
      return state(match);
    };
    // Enough to kill a character outright, twice, and it lies there. Its turn gives it 15, and it is up, if Prone.
    const twice = down([500, 'slashing'], [500, 'slashing']);
    expect([state(twice), next(twice), valueOf(twice, 'a', 'prone')]).toEqual([[0, false, true, true], [15, false, false, true], true]);
    // Seared before it fell or while it lay there, it dies as its turn starts, and not before.
    for (const blows of [[[5, 'fire'], [500, 'slashing']], [[500, 'slashing'], [1, 'acid']]] as [number, string][][]) {
      const match = down(...blows);
      expect([state(match), next(match).slice(0, 2), valueOf(match, 'a', 'fighting')]).toEqual([[0, false, true, true], [0, true], false]);
    }
    // One that never waited is dead at once.
    const wolf = table([{ id: 'b' }, { id: 'a', fields: { statBlock: ['wolf-stats'] } }], { reg: trolls, blocks: [{ from: 'wolf-stats' }] });
    hurt(wolf, 100);
    expect(fields(wolf, 'a').dead).toBe(true);
  });

  it('is used by one source alone, and leaves another’s for later', () => {
    const two = withModule({
      requires: ['core'],
      kinds: { creature: { fields: { charmed: { type: 'bool', default: true } }, derived: { dropWard: { sources: { charm: 'self.charmed' } } } } },
      reactions: [{ on: 'hp.dropping', when: 'keeps == 0 && target.charmed', do: [{ set: { 'target.charmed': false } }, { let: { keeps: 1 } }] }],
    });
    const orc = () => table([{ id: 'a', fields: { ownSpecies: 'orc' } }, { id: 'b' }], { reg: two });
    // The Orc declines, so the charm saves it, and its trait is there for the next blow.
    const match = orc();
    hurt(match, 25);
    choose(match, 'a', 'dropDown');
    match.advance();
    expect([fields(match, 'a').hp, fields(match, 'a').usesSpent, fields(match, 'a').charmed]).toEqual([1, {}, false]);
    hurt(match, 10);
    choose(match, 'a', 'endure');
    match.advance();
    expect([fields(match, 'a').hp, fields(match, 'a').usesSpent]).toEqual([1, { relentless: 1 }]);
    // Used first, the trait leaves the charm.
    const first = orc();
    hurt(first, 25);
    choose(first, 'a', 'endure');
    first.advance();
    expect([fields(first, 'a').hp, fields(first, 'a').charmed]).toEqual([1, true]);
  });

  it('holds for the whole hit, the other damage of it too, and not for the next', () => {
    const brand = { id: 'brand', kind: 'weapon', fields: { name: 'brand', die: 6, damageType: 'slashing', extraDice: 1, extraDie: 6, extraType: 'fire' } };
    const match = table([{ id: 'b', at: [2, 2], wields: ['brand'], fields: { attacksPerAction: 2 } }, { id: 'a', at: [1, 2], fields: { ownSpecies: 'orc', hp: 4 } }],
      { entities: [brand], rolls: [15, 6, 6, 15, 6, 6] });
    const strike = () => {
      choose(match, 'b', 'attack', { target: 'a', weapon: 'brand' });
      if (offers(match).includes('finishOff')) choose(match, 'b', 'finishOff');
    };
    strike();
    choose(match, 'a', 'endure');
    match.advance();
    expect(fields(match, 'a').hp).toBe(1);
    strike();
    match.advance();
    expect(fields(match, 'a').hp).toBe(0);
  });
});

describe('a Turned creature', () => {
  const turned = { id: 'turning', kind: 'effect', fields: { condition: 'frightened', also: 'incapacitated', source: 'a', compels: 'away', timeLeft: 60 } };
  const flee = (b: Partial<Who> = {}, more: Table = {}) => {
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2], ...b }], { entities: [turned], links: [{ rel: 'affects', from: 'turning', to: 'b' }], initiative: [20, 1, 1], ...more });
    choose(match, 'a', 'endTurn');
    match.advance();
    return match;
  };

  it('runs from whoever turned it as far as its Speed takes it, though it is Incapacitated', () => {
    const match = flee();
    expect([valueOf(match, 'b', 'incapacitated'), fields(match, 'b').pos.x, fields(match, 'b').movement]).toEqual([true, 9, 0]);
  });

  it('stays where it is while something holds it', () => {
    const held = { id: 'net', kind: 'effect', fields: { condition: 'restrained', source: 'a' } };
    const match = flee({}, { entities: [turned, held], links: [{ rel: 'affects', from: 'turning', to: 'b' }, { rel: 'affects', from: 'net', to: 'b' }] });
    expect(fields(match, 'b').pos.x).toBe(3);
  });

  it('goes round what is in its way', () => {
    // Rock at its back, open at one end.
    const match = flee({}, { space: { legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [['.........', '....#....', '....#....', '....#....']] } });
    expect(fields(match, 'b').pos.x).toBeGreaterThan(4);
  });

  it('flies where it is faster on the wing and can hover', () => {
    const ghost = { flySpeed: 40, hovers: true, speed: 5 };
    expect(fields(flee({ fields: ghost }), 'b').pos.x).toBe(11);
    // One that would fall goes on foot.
    expect(fields(flee({ fields: { ...ghost, hovers: false } }), 'b').pos.x).toBe(4);
  });
});

describe('Turn Undead, as a Cleric would have it', () => {
  const cleric = { id: 'a', at: [1, 2] as [number, number], fields: { censerLevel: 2, classOrder: ['censer'], hpBase: 16 } };
  const ghoul = (id: string, at: [number, number]) => ({ id, at, side: 'dead', fields: { creatureType: 'undead' } });
  /** The Cleric turns two of the undead, and the living one beside them is untouched. The first fails its save. */
  const turned = (rolls = [2, 20]) => {
    const match = table([cleric, ghoul('b', [3, 2]), ghoul('c', [3, 3]), { id: 'd', at: [3, 1], side: 'dead' }], { reg, rolls });
    choose(match, 'a', 'turnUndead');
    rollSaves(match);
    match.advance();
    return match;
  };
  const afraid = (match: Match) => ['b', 'c', 'd'].map((id) => valueOf(match, id, "felt.exists(c, c == 'frightened')") && valueOf(match, id, 'incapacitated'));

  it('has those that fail the save run from it', () => {
    const match = turned();
    expect(afraid(match)).toEqual([true, false, false]);
    choose(match, 'a', 'endTurn');
    match.advance();
    expect([fields(match, 'b').pos.x, fields(match, 'c').pos.x]).toEqual([9, 3]);
  });

  it('ends on one that takes any damage, and on all when its owner is Incapacitated or drops', () => {
    const hit = turned([2, 2]);
    expect(afraid(hit)).toEqual([true, true, false]);
    rule(hit, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect(afraid(hit)).toEqual([false, true, false]);
    const stunned = turned([2, 2]);
    rule(stunned, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 6 });
    expect(afraid(stunned)).toEqual([false, false, false]);
    const slain = turned([2, 2]);
    rule(slain, 'a', 'hurt', { amount: 500, damageType: 'fire' });
    expect([fields(slain, 'a').dead, afraid(slain)]).toEqual([true, [false, false, false]]);
  });
});

describe('the Boon of Fate', () => {
  const told = (a: Partial<Who>, rolls: number[], act: (match: Match) => void, b: Partial<Who> = {}) => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['club'], ...a }, { id: 'b', at: [3, 2], ...b, fields: { ownFeats: ['boonFate'], ...b.fields } }], { rolls });
    act(match);
    match.advance();
    const decision = match.request();
    return decision.options.some((o) => o.intent === 'fateKeep') ? decision.reports.fateRoll.map((r) => r.fields) : null;
  };
  const check = (id: string, dc = 0) => (match: Match) => {
    match.adjudicate('referee', id, 'callFor', { dc, other: '', near: false });
    choose(match, id, 'abilityCheck', { ability: 'str' });
  };

  it('tells its owner whether a creature it knows of succeeded, and not the total or what it was against', () => {
    expect(told({}, [15], check('a'))).toEqual([{ who: 'a', success: true, total: [] }]);
    // Its own total is its own to know.
    expect(told({}, [15], check('b'))).toEqual([{ who: 'b', success: true, total: [18] }]);
  });

  it('counts an attack’s natural 20 as a hit and its natural 1 as a miss, whatever they come to', () => {
    const swing = (roll: number, statedAc: number) =>
      told({}, [roll], (match) => choose(match, 'a', 'attack', { target: 'b', weapon: 'club' }), { at: [2, 2], fields: { statedAc } })?.[0].success;
    expect([swing(20, 40), swing(1, 5), swing(10, 15), swing(9, 15)]).toEqual([true, false, true, false]);
  });

  it('says nothing of a creature it doesn’t know is there', () => {
    const hidden = { id: 'cloak', kind: 'effect', fields: { condition: 'invisible', hiding: true, dc: 25, source: 'a' } };
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2], fields: { ownFeats: ['boonFate'] } }],
      { rolls: [15], initiative: [20, 1, 1], entities: [hidden], links: [{ rel: 'affects', from: 'cloak', to: 'a' }] });
    check('a')(match);
    match.advance();
    expect([d20s(match) > 0, offers(match).includes('fateKeep'), signals(match, 'd20.rolled').length > 0]).toEqual([true, false, true]);
  });

  /** What `b` is given at each of its decisions, once `a` has acted, passing up the boon. */
  const given = (rolls: number[], act: (match: Match) => void, hidden = false) => {
    const cloak = { id: 'cloak', kind: 'effect', fields: { condition: 'invisible', hiding: true, dc: 25, source: 'a' } };
    const match = table([{ id: 'a', at: [1, 2] }, { id: 'b', at: [3, 2], fields: { ownFeats: ['boonFate'] } }],
      { rolls, initiative: hidden ? [20, 1, 1] : [20, 1], ...(hidden ? { entities: [cloak], links: [{ rel: 'affects', from: 'cloak', to: 'a' }] } : {}) });
    act(match);
    const seen: CapturedDecision[] = [];
    for (let decision = match.advance(); decision && seen.length < 3; decision = match.advance()) {
      if (decision.agent !== 'b') {
        choose(match, 'a', 'endTurn');
        continue;
      }
      seen.push(captureDecision(match));
      choose(match, 'b', decision.options.some((o) => o.intent === 'fateKeep') ? 'fateKeep' : 'endTurn');
    }
    return { seen, totals: signals(match, 'd20.rolled').map((r) => r.total) };
  };

  it('gives its owner the same whatever the total and the DC were, and whether or not a creature it doesn’t know of rolled', () => {
    const [low, high] = [given([14], check('a', 10)), given([19], check('a', 15))];
    expect(low.totals).not.toEqual(high.totals);
    expect([low.seen.length, firstDifference(low.seen, high.seen)]).toEqual([3, null]);
    // The other outcome is what it is told.
    expect(firstDifference(low.seen, given([1], check('a', 10)).seen)).not.toBeNull();
    const [rolled, still] = [given([14], check('a'), true), given([], () => {}, true)];
    expect(rolled.totals.length).toBeGreaterThan(still.totals.length);
    expect([rolled.seen.length > 0, firstDifference(rolled.seen, still.seen)]).toEqual([true, null]);
  });
});
