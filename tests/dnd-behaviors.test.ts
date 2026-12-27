// The 5e behaviors: that they score all a creature may be offered in a fight, what a caster and a dragon do
// with their turns, and that no creature stands idle or asks for the same thing over and over
// (docs/rulesets/dnd-5e-2024.md "How its creatures play").

import { describe, expect, it } from 'vitest';
import { bindSeats, Match, UtilitySeat } from '../src/index.ts';
import { readProject } from '../src/node.ts';
import { behaviorsFor, loadScenario } from './helpers.ts';
import { loadScenarioFile, readContent } from '../src/load.ts';
import { fields, NAME, registry, signals, table, value, type Who } from './dnd-table.ts';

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

// ---- What each choice of a caster comes to ------------------------------------------------------------------------

describe('a caster', () => {
  const content = readContent(registry, NAME);
  const spell = (id: string) => ({ id, kind: 'spell', fields: content.entries.get(id)!.fields });
  const SPELLS = ['wall-of-fire', 'wall-of-stone', 'misty-step', 'fire-storm', 'fire-bolt', 'disintegrate', 'magic-missile'].map(spell);
  /** What a caster with one spell and a cantrip does with its turn under a behavior, up to the end of it. */
  const turn = (name: string, knows: string, who: Who[], fields: Record<string, unknown> = {}) => {
    const match = table([
      { id: 'mage', side: 'us', at: [2, 6], knows: [knows, 'fire-bolt'], fields: { castsAs: 13, hitDice: 10, slots: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1 }, ...fields } },
      ...who,
    ], {
      space: { width: 24, height: 13, levels: 4 },
      entities: [...SPELLS.filter((one) => ['fire-bolt', knows].includes(one.id)), { id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } }],
      links: [{ rel: 'holds', from: 'mage', to: 'pouch' }],
    });
    const seat = new UtilitySeat(behaviors.byName.get(name)!);
    const done: { intent: string; params: Record<string, any> }[] = [];
    for (let decision = match.advance(); decision && done.at(-1)?.intent !== 'endTurn' && done.length < 40; decision = match.advance()) {
      const choice = seat.choose(match.request());
      const index = typeof choice === 'number' ? choice : choice.index;
      if (decision.agent === 'mage') done.push(decision.options[index] as never);
      match.submit(index, typeof choice === 'number' ? undefined : choice.values);
    }
    return { match, done, did: done.map((one) => one.intent) };
  };
  const foe = (id: string, x: number, y: number): Who => ({ id, side: 'them', at: [x, y], fields: { hitDice: 10 } });

  it('runs a wall of fire through the enemies in a row, and through no friend', () => {
    const { match, done, did } = turn('artillery', 'wall-of-fire', [foe('x', 14, 3), foe('y', 14, 6), foe('z', 14, 9), { ...foe('friend', 11, 6), side: 'us' }]);
    expect(did).toContain('castWall');
    expect(done.find((one) => one.intent === 'runWall')!.params.run).toBe('south');
    const burnt = signals(match, 'save.rolled').map((one) => one.creature);
    expect(new Set(burnt)).toEqual(new Set(['x', 'y', 'z']));
  });

  it('keeps the wall for more than it could burn better', () => {
    expect(turn('artillery', 'wall-of-fire', [{ ...foe('friend', 13, 6), side: 'us' }, foe('x', 14, 6)]).did).not.toContain('takeBack');
  });

  it('raises a wall to stand behind across the way to it, when it is hurt', () => {
    const { did, done } = turn('artillery', 'wall-of-stone', [foe('x', 14, 6), foe('y', 14, 7)], { hp: 12 });
    expect(did).toContain('castWall');
    expect(done.find((one) => one.intent === 'placeAt')!.params.at).toMatchObject({ x: 8, y: 6 });
    expect(done.find((one) => one.intent === 'runWall')!.params.run).toBe('south');
    expect(turn('artillery', 'wall-of-stone', [foe('x', 14, 6), foe('y', 14, 7)]).did).not.toContain('castWall');
  });

  it('teleports out of a fight hand to hand, as far as it can', () => {
    const { match, did } = turn('artillery', 'misty-step', [foe('x', 3, 6)]);
    expect(did.slice(0, 2)).toEqual(['castStep', 'placeAt']);
    expect(value(match, 'mage', 'pos.x')).toBeLessThanOrEqual(8);
    const far = match.state.entities.mage.fields.pos as { x: number; y: number };
    expect(Math.max(Math.abs(far.x - 3), Math.abs(far.y - 6))).toBeGreaterThanOrEqual(6);
    expect(did).not.toContain('takeBack');
  });

  it('has a storm of fire fall on a crowd, and none on a friend', () => {
    const { match, did } = turn('artillery', 'fire-storm', [foe('x', 14, 6), foe('y', 15, 6), foe('z', 14, 7), { ...foe('friend', 9, 6), side: 'us' }]);
    expect(did).toContain('castStorm');
    expect(new Set(signals(match, 'save.rolled').map((one) => one.creature))).toEqual(new Set(['x', 'y', 'z']));
  });

  it('sends every dart at one enemy, when none is worse off than another', () => {
    const { done } = turn('artillery', 'magic-missile', [foe('x', 14, 4), foe('y', 14, 6), foe('z', 14, 8)], { slots: { 1: 4 }, castsAs: 1 });
    const darts = done.filter((one) => ['cast', 'aim'].includes(one.intent)).map((one) => one.params.target);
    expect([darts.length, new Set(darts).size]).toEqual([3, 1]);
  });

  it('spends its high slots at a high level, where there are more of them', () => {
    const slots = { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 2, 8: 1, 9: 1 };
    const { done } = turn('artillery', 'disintegrate', [foe('x', 14, 6), foe('y', 20, 1)], { castsAs: 20, slots: { ...slots, 6: 0 } });
    expect(done.find((one) => one.intent === 'cast')!.params).toMatchObject({ spell: 'disintegrate' });
  });
});

describe('a creature in the space of another', () => {
  it('closes in on a place that is free, not one a friend has', () => {
    const match = table([
      { id: 'a', side: 'us', at: [1, 2], wields: ['club'] },
      { id: 'friend', side: 'us', at: [3, 2] },
      { id: 'b', side: 'them', at: [4, 2] },
    ]);
    const seat = new UtilitySeat(behaviors.byName.get('reckless')!);
    for (let i = 0; i < 4 && match.advance()!.agent === 'a'; i++) {
      const choice = seat.choose(match.request());
      const index = typeof choice === 'number' ? choice : choice.index;
      if (match.request().options[index].intent !== 'move') break;
      match.submit(index);
      expect(fields(match, 'a').pos).not.toEqual({ x: 3, y: 2, z: 0 });
    }
    expect(fields(match, 'a').pos.x).toBe(3);
  });

  it('steps out of it, and gives up nothing of its own', () => {
    // An enemy that is down can be walked over, but not stood on.
    const match = table([
      { id: 'a', side: 'us', at: [2, 2], knows: ['hold'], fields: { castsAs: 5, slots: { 2: 1 }, pos: [3, 2, 0] } },
      { id: 'b', side: 'them', at: [3, 2], has: 'unconscious' },
      { id: 'c', side: 'them', at: [12, 2], has: 'unconscious' },
    ]);
    expect(match.request().options.map((o) => o.intent)).not.toContain('endTurn');
    const seat = new UtilitySeat(behaviors.byName.get('hunter')!);
    const choice = seat.choose(match.request());
    expect(match.request().options[typeof choice === 'number' ? choice : choice.index].intent).toBe('move');
  });
});

// ---- What each choice of a creature comes to ----------------------------------------------------------------------

describe('a creature with Heroic Inspiration', () => {
  /** What it does about the dice of its attack. */
  const asked = (rolls: number[], has?: string) => {
    const match = table([
      { id: 'a', side: 'us', at: [2, 2], wields: ['club'], fields: { inspiration: true } },
      { id: 'b', side: 'them', at: [3, 2], has },
    ], { initiative: [20, 1], rolls });
    const seat = new UtilitySeat(behaviors.byName.get('hunter')!);
    // It keeps the 20 it rolls for Initiative.
    const did: [string, unknown][] = [];
    for (let decision = match.advance(); decision && did.length < 2; decision = match.advance()) {
      const choice = seat.choose(match.request());
      const index = typeof choice === 'number' ? choice : choice.index;
      const { intent, params } = decision.options[index];
      if (intent === 'keepDice' || intent === 'rerollDie') did.push([intent, params.die]);
      match.submit(index, typeof choice === 'number' ? undefined : choice.values);
    }
    return did.at(-1);
  };

  it('rolls a poor die again, and keeps a good one', () => {
    expect(asked([3, 12])).toEqual(['rerollDie', 1]);
    expect(asked([19])).toEqual(['keepDice', undefined]);
  });

  it('spends it on the lower of two dice, and only when neither is any good', () => {
    expect(asked([6, 2, 12], 'prone')).toEqual(['rerollDie', 2]);
    expect(asked([18, 2], 'prone')).toEqual(['keepDice', undefined]);
  });
});

// ---- Nobody stands idle, or asks for the same thing for ever ----------------------------------------------------

describe('in a fight', () => {
  /** What changes a match, beside the dice, what somebody chose and what somebody was told. */
  const CHANGES = new Set(['set', 'link', 'unlink', 'create', 'destroy']);
  const changed = (match: Match, from: number) => match.log.slice(from).some((event) => CHANGES.has(event.t));
  const offer = (match: Match) => JSON.stringify(match.request().options.map(({ intent, params }) => [intent, params]));
  const seen = new Set<string>();

  it.each(['sunken-crypt', 'ravine-bridge', 'devils-court', 'mage-duel'])('nobody passes an attack by, and nothing that is offered on a turn does nothing: %s', (name) => {
    const scenario = loadScenarioFile(registry, NAME, name);
    const seats = bindSeats(scenario, behaviors);
    const match = new Match(registry, scenario, 1);
    const [idle, vain]: string[][] = [[], []];
    /** What was offered and chosen before, and where the log then stood. */
    let last = { agent: '', from: 0, offer: '', chose: '' };
    for (let decision = match.advance(); decision; decision = match.advance()) {
      const { agent, options } = decision;
      const side = (id: unknown) => (match.state.entities[id as string]?.fields as { side?: string } | undefined)?.side;
      const seat = seats[decision.seat];
      const request = match.request();
      const onTurn = options.some(({ intent }) => intent === 'endTurn');
      const now = onTurn ? offer(match) : '';
      if (onTurn && agent === last.agent && now === last.offer && !changed(match, last.from)) vain.push(`${agent}: ${last.chose}`);
      if (vain.length > 0) break;
      if (onTurn) {
        // Each intent once, on a branch: whoever is asked just the same again, with nothing changed, would choose it again.
        const fresh = options.map(({ intent }, index) => ({ intent, index })).filter(({ intent }) => intent !== 'endTurn' && !seen.has(intent) && seen.add(intent));
        const snapshot = fresh.length > 0 ? match.snapshot() : null;
        for (const { intent, index } of fresh) {
          const branch = Match.restore(registry, scenario, snapshot!);
          branch.advance();
          const from = branch.log.length;
          branch.submit(index);
          const next = branch.advance();
          if (next?.agent === agent && !changed(branch, from) && offer(branch) === now) vain.push(`${agent}: ${intent} ${JSON.stringify(options[index].params)}`);
        }
      }
      const choice = seat.choose(request);
      const index = typeof choice === 'number' ? choice : choice.index;
      const attacks = options.filter(({ intent, params }) => ['attack', 'useAttack'].includes(intent) && side(params.target) !== side(agent));
      if (options[index].intent === 'endTurn' && attacks.length > 0) idle.push(`${agent} in round ${(match.state.game as { round: number }).round}`);
      last = { agent, from: match.log.length, offer: now, chose: JSON.stringify(options[index]) };
      match.submit(index, typeof choice === 'number' ? undefined : choice.values);
    }
    expect(vain).toEqual([]);
    expect(idle).toEqual([]);
    expect(match.log.at(-1)).toMatchObject({ t: 'end' });
  });

  it('tries most of what there is to do', () => {
    expect(seen.size).toBeGreaterThan(50);
  });
});

describe('a dragon', () => {
  it('breathes on as many as it can, comes down to bite, and strikes between its turns', () => {
    const scenario = loadScenario(registry, {
      format: 4, scenario: { id: 'lair' }, ruleset: { id: NAME, version: registry.version }, space: { width: 24, height: 14, levels: 8 },
      seats: { dragon: { behavior: 'dragon' }, heroes: { behavior: 'defender' } },
      entities: [
        { id: 'dragon', from: 'adult-black-dragon', fields: { seat: 'dragon', side: 'dragon', pos: [18, 7, 0] } },
        ...[['fighter', 4, 6], ['paladin', 5, 9], ['cleric', 2, 5], ['barbarian', 6, 4]].map(([id, x, y]) =>
          ({ id, from: `hero-${id}`, fields: { seat: 'heroes', side: 'heroes', pos: [x, y, 0] } })),
      ],
      end: [
        { when: '!all.creature.exists(c, c.fighting && all.creature.exists(d, d.fighting && d.side != c.side))', outcome: { result: "'win'" } },
        { at: 'round', when: 'game.round > 3', outcome: { result: "'draw'" } },
      ],
    }, { content: readContent(registry, NAME) });
    const breaths: number[] = [];
    const did = new Map<string, number>();
    const { log } = new Match(registry, scenario, 2).run(bindSeats(scenario, behaviors));
    for (const [at, event] of log.entries()) {
      if (event.t !== 'intent' || event.agent !== 'dragon') continue;
      const { intent, params } = event as unknown as { intent: string; params: Record<string, unknown> };
      const what = intent === 'legendaryAct' ? `${params.action}` : intent;
      did.set(what, (did.get(what) ?? 0) + 1);
      if (intent !== 'castAt') continue;
      const next = log.slice(at + 1).findIndex((later) => later.t === 'intent' && later.agent === 'dragon');
      breaths.push(log.slice(at, next < 0 ? undefined : at + 1 + next).filter((later) => later.t === 'signal' && later.name === 'save.rolled').length);
    }
    expect(Math.max(...breaths)).toBeGreaterThanOrEqual(2);
    for (const what of ['useAttack', 'black-cloud', 'black-pounce']) expect(did.get(what), what).toBeGreaterThanOrEqual(2);
  });
});
