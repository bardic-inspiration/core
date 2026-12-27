// Species, backgrounds, feats and presets (SRD 5.2 pages 83 to 88, and custom backgrounds on 192 and 193). Creation is
// built with the test Adept of tests/fixtures/dnd-classes, and what a trait or feat does in play is ruled at a table.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match, type Registry } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { build, classRegistry, hero, links, type Pick } from './dnd-build.ts';
import { choose, read } from './helpers.ts';

const NAME = 'dnd-5e-2024';
const reg = classRegistry();
const content = (name: string) => readYaml(`rulesets/${NAME}/content/${name}.yaml`);
const FIXTURES = 'tests/fixtures/dnd-classes';
const fixture = (name: string, version: string) => ({ ...(readYaml(`${FIXTURES}/${name}.yaml`) as object), ruleset: { id: NAME, version } });

const spell = (classes: string[], level: number, extra: Record<string, unknown> = {}) =>
  ({ kind: 'spell', fields: { classes, name: 'test', level, form: 'heal', reach: 'touch', die: 4, dice: 1, ...extra } });
/** The spells lineages name that no content holds yet, and two more for Magic Initiate to choose between. */
const SPELLS = Object.fromEntries([
  ...['dancing-lights', 'druidcraft', 'minor-illusion', 'mending', 'poison-spray', 'chill-touch', 'thaumaturgy', 'prestidigitation'].map((id) => [id, spell([], 0)]),
  ...['faerie-fire', 'darkness', 'longstrider', 'pass-without-trace', 'speak-with-animals', 'ray-of-sickness', 'false-life', 'ray-of-enfeeblement', 'hellish-rebuke'].map((id) => [id, spell([], 1)]),
  ['guidance', spell(['cleric', 'wizard'], 0)],
  ['cure-wounds', spell(['cleric'], 1)],
]);
const weapon = (price: number, category = 'simple') =>
  ({ kind: 'weapon', fields: { name: 'test', category, dice: 1, die: 4, damageType: 'piercing', price } });
/** The SRD's weapons have no price in content, so these stand for those the backgrounds and the shop name. */
const WEAPONS = {
  dagger: weapon(200), spear: weapon(100), shortbow: weapon(2500), quarterstaff: weapon(20), mace: weapon(500),
  javelin: weapon(50), longsword: weapon(1500, 'martial'),
};
const weapons = Object.keys(WEAPONS);
const items = ['calligraphers-supplies', 'book', 'holy-symbol-amulet', 'parchment', 'robe', 'thieves-tools', 'crowbar', 'pouch', 'pouch-2', 'travelers-clothes', 'healers-kit', 'quiver'];
const spells = ['fire-bolt', 'ray-of-frost', 'magic-missile', 'sacred-flame', 'light', 'bless', 'shield', 'detect-magic', 'misty-step', 'hold-person', ...Object.keys(SPELLS)];
const catalogue = {
  format: 4, content: { id: 'origin-tests', version: reg.version, title: 'Origin tests' }, ruleset: { id: NAME, version: reg.version }, extensions: [],
  entries: {
    ...SPELLS,
    ...WEAPONS,
    everything: {
      kind: 'catalogue', fields: { name: 'Everything' },
      links: [
        ...weapons.map((to) => ({ rel: 'offersWeapons', to })),
        ...items.map((to) => ({ rel: 'offersItems', to })),
        ...spells.map((to) => ({ rel: 'offersSpells', to })),
      ],
    },
  },
};
/** The ruleset's spells, without the two that need monsters to come with them. */
const spellsAlone = () => {
  const doc = content('spells') as { entries: Record<string, unknown> };
  const { 'animate-dead': _dead, polymorph: _shape, ...entries } = doc.entries;
  return { ...doc, entries };
};
const library = (registry: Registry) => loadContent(registry, [
  content('characters'), content('gear'), spellsAlone(),
  fixture('adept-content', registry.version), catalogue,
]);

/** A character built with the Adept, at `level`. */
function made(picks: Pick[] = [], level = 1, seed = 1, rolls?: number[], registry = reg): Match {
  const scenario = loadScenario(registry, {
    format: 4, scenario: { id: 'creation' }, ruleset: { id: NAME, version: registry.version },
    seats: { player: {}, referee: { referee: true } }, space: { width: 4, height: 4, levels: 2 }, end: [],
    limits: { maxDecisions: 2000 }, build: true,
    entities: [
      { id: 'all', from: 'everything' }, { id: 'spellbook', from: 'spellbook' },
      { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } },
    ],
  }, { content: library(registry) });
  return build(new Match(registry, scenario, seed, rolls ? { rolls } : {}), picks);
}
const value = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
const species = (name: string, ...more: Pick[]): Pick[] => [['chooseSpecies', { species: name }], ...more];
const background = (name: string, ...more: Pick[]): Pick[] => [['chooseBackground', { background: name }], ...more];
const lineage = (name: string): Pick => ['chooseLineage', { lineage: name }];
const casting = (ability: string): Pick => ['featCasting', { ability }];
const feat = (name: string, ...more: Pick[]): Pick[] => [['pickFeat', { feat: name }], ...more];
const raise = (of: string): Pick => ['raiseScore', { of }];
/** What a character is, apart from the ids of what it holds. */
const sheet = (match: Match) => ({
  fields: { ...hero(match), building: undefined },
  knows: links(match, 'knows').sort(), always: links(match, 'always').sort(), learned: links(match, 'learned').sort(),
  wields: links(match, 'wields').sort(), holds: links(match, 'holds').sort(),
});

describe('a background', () => {
  it('raises its three scores by 1 each, or one by 2 and another by 1', () => {
    const scores = (match: Match) => [hero(match).ability.dex, hero(match).ability.con, hero(match).ability.int];
    const base = [14, 13, 12];
    expect(scores(made(background('criminal')))).toEqual(base.map((n) => n + 1));
    expect(scores(made(background('criminal', ['chooseSpread', { spread: 'twoAndOne' }], raise('int'), raise('dex'))))).toEqual([15, 13, 14]);
  });

  it('gives its Origin feat, two skills and a tool', () => {
    const match = made(background('criminal'));
    expect([hero(match).ownFeats, hero(match).skills.slice(2), hero(match).toolTraining])
      .toEqual([['alert'], ['sleightOfHand', 'stealth'], ['thieves']]);
    const soldier = made(background('soldier', ['skilledTool', { tool: 'playingCards' }]));
    expect([hero(soldier).ownFeats, hero(soldier).toolTraining]).toEqual([['savageAttacker'], ['playingCards']]);
  });

  it('gives its equipment package, or 50 GP to spend at once', () => {
    const kit = made([['adeptKit', { kit: 'coins' }], ['doneShopping'], ...background('criminal')]);
    expect([links(kit, 'wields'), hero(kit).extra, links(kit, 'holds').sort(), value(kit, 'purse["gp"]')])
      .toEqual([['dagger'], ['dagger'], ['all/crowbar', 'all/pouch', 'all/pouch-2', 'all/thieves-tools', 'all/travelers-clothes'], 16 + 110]);
    const soldier = made([['adeptKit', { kit: 'coins' }], ['doneShopping'], ...background('soldier')]);
    expect([links(soldier, 'wields'), hero(soldier).ammo.arrow]).toEqual([['spear', 'shortbow'], 20]);
    const coins = made([['adeptKit', { kit: 'coins' }], ['doneShopping'], ...background('criminal', ['takeCoins'], ['buyWeapon', { weapon: 'dagger' }], ['doneShopping'])]);
    // The class's 110 GP and the background's 50, less the Dagger's 2.
    expect([links(coins, 'holds'), value(coins, 'wealth')]).toEqual([[], 11000 + 5000 - 200]);
  });

  it('may be one of the player’s own: three abilities, an Origin feat, two skills, a tool and 50 GP', () => {
    const match = made([['adeptKit', { kit: 'coins' }], ['doneShopping'], ...background('custom', raise('dex'), raise('wis'), raise('cha'), ...feat('skilled', ['skilledSkill', { skill: 'arcana' }]),
      ['pickSkill', { skill: 'medicine' }], ['pickSkill', { skill: 'nature' }], ['skilledTool', { tool: 'lute' }],
      ['buyKitWeapon', { weapon: 'dagger' }], ['buyKitItem', { gear: 'all/crowbar' }], ['doneOutfitting'])]);
    expect([hero(match).ability.dex, hero(match).ability.wis, hero(match).ability.cha]).toEqual([15, 11, 9]);
    expect(hero(match).ownFeats).toEqual(['skilled']);
    expect(hero(match).skills).toEqual(expect.arrayContaining(['arcana', 'medicine', 'nature']));
    expect(hero(match).toolTraining).toContain('lute');
    // The class's 110 GP, and what is left of 50 after 2 for the Dagger and 2 for the Crowbar.
    expect([links(match, 'wields'), links(match, 'holds'), value(match, 'wealth')]).toEqual([['dagger'], ['all/crowbar'], 11000 + 4600]);
  });

  it('offers no Martial weapon and no armor for the 50 GP of one of the player’s own', () => {
    const scenario = () => made(background('custom', ['buyKitWeapon', { weapon: 'mace' }], ['doneOutfitting']));
    expect(() => scenario()).not.toThrow();
    expect(() => made(background('custom', ['buyKitWeapon', { weapon: 'longsword' }]))).toThrow(/never offered/);
  });
});

describe('a species', () => {
  it('sets creature type, size, Speed and Darkvision', () => {
    const of = (name: string, ...more: Pick[]) => {
      const match = made(species(name, ...more));
      return [value(match, 'ownCreatureType'), value(match, 'curSize'), value(match, 'curSpeed'), value(match, 'curDarkvision')];
    };
    expect(of('dwarf')).toEqual(['humanoid', 'medium', 30, 120]);
    expect(of('gnome', lineage('rockGnome'))).toEqual(['humanoid', 'small', 30, 60]);
    expect(of('goliath', lineage('hill'))).toEqual(['humanoid', 'medium', 35, 0]);
    expect(of('human', ['chooseSize', { size: 'small' }])).toEqual(['humanoid', 'small', 30, 0]);
    expect(of('tiefling', lineage('infernal'), ['chooseSize', { size: 'small' }])).toEqual(['humanoid', 'small', 30, 60]);
  });

  it('gives a Dragonborn the Resistance of its ancestry, and a Dwarf of poison and 1 Hit Point a level', () => {
    const dragon = made(species('dragonborn', lineage('blue')));
    expect([value(dragon, 'resisting["lightning"]'), value(dragon, 'resisting["fire"]')]).toEqual([true, false]);
    const [dwarf, orc] = [made(species('dwarf'), 3), made(species('orc'), 3)];
    expect([value(dwarf, 'resisting["poison"]'), value(dwarf, 'hpMax') - value(orc, 'hpMax')]).toEqual([true, 3]);
  });

  it('gives an Elf a skill, a lineage, its cantrip and a spell at 3 and 5, cast with the ability chosen', () => {
    const match = made([...background('criminal'), ...species('elf', lineage('drow'), ['pickSkill', { skill: 'survival' }], casting('cha'))], 5);
    expect([hero(match).skills.includes('survival'), value(match, 'curDarkvision')]).toEqual([true, 120]);
    expect(hero(match).alwaysBy.elf).toEqual(['dancing-lights', 'faerie-fire', 'darkness']);
    expect(hero(match).castingAs.elf).toBe('cha');
    expect(value(match, 'freeCasts')).toEqual(expect.arrayContaining(['faerie-fire', 'darkness']));
    const low = made([...background('criminal'), ...species('elf', lineage('highElf'))], 1);
    expect([links(low, 'knows'), links(low, 'always').includes('faerie-fire')]).toEqual([expect.arrayContaining(['prestidigitation']), false]);
    const wood = made([...background('criminal'), ...species('elf', lineage('woodElf'))], 3);
    expect([value(wood, 'curSpeed'), hero(wood).alwaysBy.elf]).toEqual([35, ['druidcraft', 'longstrider']]);
  });

  it('lets a High Elf swap its cantrip for another of the Wizard’s after a Long Rest', () => {
    const built = made([...background('criminal'), ...species('elf', lineage('highElf'))]);
    const scenario = loadScenario(reg, {
      format: 4, scenario: { id: 'rest' }, ruleset: { id: NAME, version: reg.version },
      seats: { player: {}, referee: { referee: true } }, space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 100 },
      entities: [{ id: 'all', from: 'everything' }, { id: 'spellbook', from: 'spellbook' }],
      slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    }, { content: library(reg), entrants: { hero: exportEntities(built, ['hero']) } });
    const match = new Match(reg, scenario, 1, { rolls: [10] });
    match.advance();
    match.adjudicate('referee', 'hero', 'longRest', {});
    choose(match, 'player', 'holdPrepared');
    choose(match, 'player', 'swapCantrip', { spell: 'guidance' });
    match.advance();
    expect([links(match, 'knows').includes('guidance'), links(match, 'knows').includes('prestidigitation'), hero(match).preparedBy.highElfCantrip])
      .toEqual([true, false, ['guidance']]);
  });

  it('gives a Gnome its cantrips, and a Forest Gnome Speak with Animals Proficiency Bonus times a day', () => {
    const rock = made(species('gnome', lineage('rockGnome')));
    expect(hero(rock).alwaysBy.gnome).toEqual(['mending', 'prestidigitation']);
    const forest = made([...background('criminal'), ...species('gnome', lineage('forestGnome'), casting('wis'))], 9);
    expect([hero(forest).alwaysBy.gnome, hero(forest).perDay['gnome/speak-with-animals']])
      .toEqual([['minor-illusion', 'speak-with-animals'], 4]);
  });

  it('gives a Tiefling its legacy’s Resistance and cantrips, and Thaumaturgy with the same ability', () => {
    const match = made([...background('criminal'), ...species('tiefling', lineage('chthonic'), casting('int'))], 3);
    expect([value(match, 'resisting["necrotic"]'), hero(match).alwaysBy.tiefling]).toEqual([true, ['chill-touch', 'thaumaturgy', 'false-life']]);
    expect(hero(match).castingAs.tiefling).toBe('int');
    const [abyssal, infernal] = [made(species('tiefling', lineage('abyssal'))), made(species('tiefling', lineage('infernal')))];
    expect([value(abyssal, 'resisting["poison"]'), links(abyssal, 'always').includes('poison-spray')]).toEqual([true, true]);
    expect([value(infernal, 'resisting["fire"]'), links(infernal, 'always').includes('fire-bolt')]).toEqual([true, true]);
  });

  it('casts a species’ spells and a feat’s each with the ability chosen for it, and a class’s with its own', () => {
    const match = made([...species('tiefling', lineage('infernal'), casting('int')), ...background('acolyte', casting('cha'))]);
    const dc = (source: string) => read(match.registry, match.scenario, match.state, `dcOf(all.creature.filter(c, c.id == 'hero')[0], '${source}')`);
    const own = (ability: string) => 8 + 2 + Math.floor((hero(match).ability[ability] - 10) / 2);
    expect(new Set([own('wis'), own('cha'), own('int')]).size).toBe(3);
    expect([dc('adept'), dc('magicInitiateCleric'), dc('tiefling')]).toEqual([own('wis'), own('cha'), own('int')]);
  });

  it('gives a Human Heroic Inspiration, a skill and an Origin feat', () => {
    const match = made(species('human', ['pickSkill', { skill: 'medicine' }], ...feat('skilled', ['skilledSkill', { skill: 'arcana' }])));
    expect([hero(match).inspiration, hero(match).skills.includes('medicine'), hero(match).ownFeats.includes('skilled')]).toEqual([true, true, true]);
  });
});

describe('a feat', () => {
  it('of a category is asked for by that category alone, and only one whose prerequisite is met', () => {
    const origin = ['alert', 'magicInitiateCleric', 'magicInitiateDruid', 'magicInitiateWizard', 'savageAttacker', 'skilled'];
    const styles = ['archery', 'defense', 'greatWeaponFighting', 'twoWeaponFighting'];
    const boons = ['boonCombatProwess', 'boonDimensionalTravel', 'boonFate', 'boonIrresistibleOffense', 'boonSpellRecall', 'boonNightSpirit', 'boonTruesight'];
    const asked = (level: number, category: string) => featsOffered(category, level);
    // The Acolyte has Magic Initiate (Cleric) already, but the class asks before the background.
    expect(asked(1, 'origin')).toEqual(origin);
    expect(asked(1, 'fightingStyle')).toEqual(styles);
    expect(asked(1, 'epicBoon')).toEqual([]);
    // Level 4 opens the General feats. A Fighting Style feat needs the feature, and a boon level 19.
    expect(asked(4, 'any')).toEqual([...origin.filter((f) => f !== 'magicInitiateCleric'), 'abilityScoreImprovement', 'grappler']);
    expect(asked(19, 'any')).toEqual(expect.arrayContaining(boons));
  });

  it('that is Repeatable may be taken again, and no other', () => {
    const match = made([...feat('skilled'), ...feat('skilled')], 8);
    expect(hero(match).ownFeats.filter((f: string) => f === 'skilled')).toHaveLength(2);
    expect(() => made([...feat('alert'), ...feat('alert')], 8)).toThrow(/never offered/);
  });

  it('Ability Score Improvement raises one score by 2 or two by 1', () => {
    const match = made(feat('abilityScoreImprovement', raise('dex'), raise('con')), 4);
    const plain = made([], 3);
    expect([hero(match).ability.dex - hero(plain).ability.dex, hero(match).ability.con - hero(plain).ability.con]).toEqual([1, 1]);
  });

  it('an Epic Boon raises the score it names by 1, past 20', () => {
    const asiStr = feat('abilityScoreImprovement', raise('str'), raise('str'));
    const match = made([...asiStr, ...asiStr, ...feat('abilityScoreImprovement', raise('str'), raise('dex')),
      ...feat('boonTruesight', raise('str'))], 19);
    expect([hero(match).boonRaised, hero(match).ability.str, value(match, 'abilityCap["str"]'), value(match, 'abilityCap["dex"]')])
      .toEqual([['str'], 21, 30, 20]);
  });

  it('Grappler raises Strength or Dexterity by 1', () => {
    const match = made(feat('grappler', raise('dex')), 4);
    expect(hero(match).ability.dex - hero(made([], 3)).ability.dex).toBe(1);
  });

  it('Magic Initiate gives two cantrips and a level 1 spell of one list, cast once a day without a slot', () => {
    const match = made(background('acolyte', casting('wis'), ['pickSpell', { spell: 'sacred-flame' }], ['pickSpell', { spell: 'light' }], ['pickSpell', { spell: 'bless' }]));
    expect([hero(match).alwaysBy.magicInitiateCleric, hero(match).castingAs.magicInitiateCleric])
      .toEqual([['sacred-flame', 'light', 'bless'], 'wis']);
    expect(value(match, 'freeCasts')).toEqual(expect.arrayContaining(['bless', 'magicInitiateCleric/bless']));
  });

  it('Magic Initiate lets one of its spells be replaced at a new level', () => {
    const match = made(background('acolyte', casting('wis'), ['pickSpell', { spell: 'sacred-flame' }], ['pickSpell', { spell: 'light' }],
      ['pickSpell', { spell: 'bless' }], ['forgetSpell', { spell: 'light' }], ['pickSpell', { spell: 'guidance' }]), 2);
    expect([links(match, 'always').includes('light'), hero(match).alwaysBy.magicInitiateCleric]).toEqual([false, ['sacred-flame', 'bless', 'guidance']]);
  });

  it('may be taken again as Magic Initiate of another list', () => {
    const match = made([...background('acolyte'), ...feat('magicInitiateWizard')], 4);
    expect(hero(match).ownFeats).toEqual(['magicInitiateCleric', 'magicInitiateWizard']);
  });
});

describe('a preset', () => {
  const same = (preset: string, picks: Pick[]) => expect(sheet(made([[preset]], 3))).toEqual(sheet(made(picks, 3)));
  const languages = (a: string, b: string): Pick[] => [['pickLanguage', { language: a }], ['pickLanguage', { language: b }]];

  it('makes the same character as its choices made one by one', () => {
    same('quickSoldier', [...species('dwarf'), ...languages('dwarvish', 'giant'), ...background('soldier', ['skilledTool', { tool: 'dice' }])]);
    same('quickCriminal', [...species('halfling'), ...languages('halfling', 'goblin'), ...background('criminal')]);
  });

  it('makes the same spellcaster too', () => {
    same('quickSage', [['pickSkill', { skill: 'athletics' }], ['pickSkill', { skill: 'history' }], ...species('elf', lineage('highElf'), casting('int'), ['pickSkill', { skill: 'perception' }]),
      ...languages('elvish', 'draconic'),
      ...background('sage', casting('int'), ['pickSpell', { spell: 'fire-bolt' }], ['pickSpell', { spell: 'ray-of-frost' }], ['pickSpell', { spell: 'magic-missile' }])]);
    same('quickAcolyte', [['pickSkill', { skill: 'athletics' }], ['pickSkill', { skill: 'history' }], ...species('human', ['pickSkill', { skill: 'perception' }], ...feat('alert')), ...languages('elvish', 'dwarvish'),
      ...background('acolyte', casting('wis'), ['pickSpell', { spell: 'sacred-flame' }], ['pickSpell', { spell: 'light' }], ['pickSpell', { spell: 'bless' }])]);
  });

  it('may be added by another module, at creation or at a level', () => {
    const extra = classRegistry(undefined, [{
      format: 4, module: { id: 'mine', title: 'Mine' }, requires: ['core', 'characters', 'origins', 'adept'],
      intents: {
        quickMine: {
          actor: 'creature', returns: { preset: 'bool' },
          effects: [
            { call: 'takeSpecies', with: { creature: 'actor', species: "'orc'", size: '[]', lineage: '[]', casting: '[]', skills: '[]', feats: '[]' } },
            { let: { preset: true } },
          ],
        },
        quickAdept: { actor: 'creature', effects: [{ call: 'gainLevel', with: { creature: 'actor', cls: "'adept'" } }] },
      },
      menus: { originStart: ['quickMine'], levelStart: ['quickAdept'] },
    }]);
    const match = made([['quickAdept'], ['quickMine']], 1, 1, undefined, extra);
    expect([hero(match).adeptLevel, hero(match).ownSpecies, hero(match).background]).toEqual([1, 'orc', 'none']);
  });
});

/** The feats offered when a module asks for one of `category` as the Adept gains `level`. */
function featsOffered(category: string, level: number): string[] {
  const asking = classRegistry(undefined, [{
    format: 4, module: { id: 'ask', title: 'Ask' }, requires: ['core', 'characters', 'feats', 'adept'],
    reactions: [{ on: 'class.gained', when: `level == ${level}`, do: [{ emit: 'feat.due', with: { creature: 'creature', category: `'${category}'` } }] }],
  }]);
  const scenario = loadScenario(asking, {
    format: 4, scenario: { id: 'creation' }, ruleset: { id: NAME, version: asking.version },
    seats: { player: {}, referee: { referee: true } }, space: { width: 4, height: 4, levels: 2 }, end: [],
    limits: { maxDecisions: 2000 }, build: true,
    entities: [{ id: 'all', from: 'everything' }, { id: 'spellbook', from: 'spellbook' },
      { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
  }, { content: library(asking) });
  const match = new Match(asking, scenario, 1);
  // The extra module asks first at its level, before the class asks at that level.
  for (let decision = match.advance(); decision; decision = match.advance()) {
    const seen = decision.options.filter((o) => o.intent === 'pickFeat').map((o) => o.params.feat as string);
    const soFar = (match.state.entities.hero.fields as any);
    if (seen.length > 0 && soFar.hitDice === level) return seen;
    const done = decision.options.findIndex((o) => ['doneShopping', 'fixedHitPoints'].includes(o.intent) || o.params.species === 'orc' || o.params.background === 'acolyte');
    match.submit(Math.max(done, 0));
  }
  return [];
}
