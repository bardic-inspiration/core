// The 5e behaviors: that they score all a creature may be offered in a fight, that each profile plays as its description
// says, and that no creature stands idle or asks for the same thing over and over
// (docs/rulesets/dnd-5e-2024.md "How its creatures play").

import { describe, expect, it } from 'vitest';
import { analyzeMatches, bindSeats, Match, UtilitySeat, type AnalyzedMatch, type Scenario } from '../src/index.ts';
import { readProject } from '../src/node.ts';
import { behaviorsFor, loadScenario } from './helpers.ts';
import { BASE, NAME, registry } from './dnd-table.ts';

const behaviors = behaviorsFor(registry);
const words = (text: string) => text.trim().split(/\s+/);

// ---- What is scored ---------------------------------------------------------------------------------------------

/** What a creature is asked outside a fight, which a person answers. */
const ELSEWHERE = {
  'building a character or gaining a level': words(`
    buildOrigin quickAcolyte quickCriminal quickSage quickSoldier quickBarbarian quickLore quickCleric quickDruid quickFighter quickMonk
    quickPaladin quickRanger quickRogue quickSorcerer quickFiend quickEvoker takeClass scoreBy buyScore assignScore raiseScore
    rollHitPoints fixedHitPoints pickSkill pickExpertise pickLanguage pickMastery pickSpell pickFeat pickInstrument pickMetamagic
    skilledSkill skilledTool featCasting forgetSpell keepSpells swapMetamagic keepMetamagic swapCantrip keepCantrip
    chooseSpecies chooseBackground chooseLineage chooseSize chooseSpread chooseElement chooseDivineOrder chooseBlessedStrikes
    bardPath monkPath monkTool warlockPath warlockPick wizardPath rogueArchetype fightingWay druidChooseOrder druidChoosePath druidChooseFury
    druidLearnForm druidForgetForm druidKeepForms rangerColossus rangerHorde rangerEscape rangerDefense rangerFightingStyle rangerDruidicWarrior
    masterSpell keepMastery signSpell`),
  'outfitting it': words(`
    takeKit takeCoins buyWeapon buyArmor buyKitWeapon buyKitItem doneShopping doneOutfitting
    barbarianKit bardKit clericKit druidTakeKit fighterKit monkKit paladinKit rangerKit rogueKit sorcererKit warlockKit wizardKit`),
  'resting': words(`
    spendHitDie keepHitDice keepMasteries changeMastery druidRecover druidStopRecovering druidPickLand recoverSlot stopRecovering
    fiendishResilience mergeRest wearInForm copyPage doneCopying`),
  'exploring and talking': words('abilityCheck skillCheck passiveCheck search study influence contest help setOut forage navigate lookOut'),
};

/** Every intent some prompt of the modules offers to a creature, by name or in a menu. */
function promptedIntents(): Set<string> {
  const { ruleset, modules } = readProject(`rulesets/${NAME}`) as unknown as { ruleset: any; modules: Record<string, any> };
  const docs = [ruleset, ...Object.values(modules)];
  const menus = new Map<string, string[]>();
  for (const doc of docs) for (const [menu, names] of Object.entries<string[]>(doc.menus ?? {})) menus.set(menu, [...(menus.get(menu) ?? []), ...names]);
  const found = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') {
      const { prompt } = node as { prompt?: { offer?: string | string[] } };
      for (const name of [prompt?.offer ?? []].flat()) for (const intent of menus.get(name) ?? [name]) found.add(intent);
      Object.values(node).forEach(walk);
    }
  };
  walk(docs);
  return found;
}

describe('what the behaviors score', () => {
  const company = behaviors.byName.get('company')!;
  const scored = (intent: string) => company.scores.has(intent) || company.terms.has(intent);

  it('is every intent a creature can be offered in a fight', () => {
    const prompted = promptedIntents();
    expect(prompted.size).toBeGreaterThan(300);
    const elsewhere = Object.values(ELSEWHERE).flat();
    expect([...prompted].filter((intent) => !scored(intent) && !elsewhere.includes(intent))).toEqual([]);
    // Nothing is excused that no longer exists, or that is scored after all.
    expect(elsewhere.filter((intent) => !prompted.has(intent) || scored(intent))).toEqual([]);
  });

  it('is shared, so every behavior but `company` extends another', () => {
    for (const behavior of behaviors.byName.values()) for (const intent of [...company.scores.keys(), ...company.terms.keys()]) {
      expect(behavior.scores.has(intent) || behavior.terms.has(intent), `${behavior.name}.${intent}`).toBe(true);
    }
  });
});

// ---- How the profiles play --------------------------------------------------------------------------------------

const arrows = { ammo: { none: 0, arrow: 20, bolt: 0, bullet: 0, needle: 0 } };
const weapon = (id: string, fields: Record<string, unknown>) => ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 6, damageType: 'slashing', ...fields } });
/** Two raiders under a profile and two guards, each with a sword and a bow, 45 feet apart around a rock. */
const skirmish = (raiders: string): Scenario => {
  const creature = (id: string, side: string, x: number, y: number) =>
    ({ id, kind: 'creature', fields: { name: id, seat: side, side, ...BASE, statedAc: 13, pos: [x, y, 0], ...arrows } });
  const who = [creature('r1', 'raiders', 1, 2), creature('r2', 'raiders', 1, 5), creature('g1', 'guards', 10, 3), creature('g2', 'guards', 10, 5)];
  return loadScenario(registry, {
    format: 4, scenario: { id: 'skirmish' }, ruleset: { id: NAME, version: registry.version },
    seats: { raiders: { behavior: raiders }, guards: { behavior: 'defender' } }, space: { width: 14, height: 8, levels: 3 },
    entities: [weapon('sword', { die: 8 }), weapon('bow', { ranged: true, range: 80, longRange: 320, ammunition: 'arrow', properties: ['ammunition'] }), ...who],
    links: who.flatMap(({ id }) => ['sword', 'bow'].map((to) => ({ rel: 'wields', from: id, to }))),
    end: [
      { when: '!all.creature.exists(c, c.fighting && all.creature.exists(d, d.fighting && d.side != c.side))', outcome: { result: "'win'" } },
      { at: 'round', when: 'game.round > 10', outcome: { result: "'draw'" } },
    ],
    limits: { maxDecisions: 2000 },
  });
};

describe('the profiles', () => {
  const SEEDS = [1, 2, 3, 4, 5, 6];
  /** How often in a turn a raider under a profile does each thing. */
  const rates = (profile: string) => {
    const counts = new Map<string, number>();
    for (const seed of SEEDS) {
      const scenario = skirmish(profile);
      const { log } = new Match(registry, scenario, seed).run(bindSeats(scenario, behaviors));
      for (const event of log) if (event.t === 'intent' && event.seat === 'raiders') counts.set(event.intent, (counts.get(event.intent) ?? 0) + 1);
    }
    return (...intents: string[]) => intents.reduce((sum, intent) => sum + (counts.get(intent) ?? 0), 0) / counts.get('endTurn')!;
  };
  const [reckless, cautious, mindless] = ['reckless', 'cautious', 'mindless'].map(rates);

  it('play as they say: a reckless creature moves and attacks more in a turn than a cautious one, and guards itself less', () => {
    expect(reckless('attack')).toBeGreaterThan(cautious('attack') * 1.1);
    expect(reckless('move')).toBeGreaterThan(cautious('move') * 1.1);
    expect(reckless('dodge', 'disengage')).toBe(0);
    expect(cautious('dodge')).toBeGreaterThan(0);
    expect(cautious('disengage')).toBeGreaterThan(0);
    expect(cautious('dash')).toBe(0);
  });

  it('play as they say: a mindless creature never waits, and attacks more in a turn than a cautious one', () => {
    expect(mindless('ready', 'dodge', 'disengage')).toBe(0);
    expect(mindless('attack')).toBeGreaterThan(cautious('attack') * 1.1);
  });
});

const unused: [typeof analyzeMatches, typeof UtilitySeat, AnalyzedMatch[]] = [analyzeMatches, UtilitySeat, []];
void unused;
