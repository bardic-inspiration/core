// The pack ambush: ten creatures on seven seats. Tests the rules it adds to
// the 5e ruleset (Pack Tactics, Prone, Nimble Escape, extra damage with
// Advantage, healing) and what its behaviors choose.

import { describe, expect, it } from 'vitest';
import { Match, type Decision } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readMaps, readYaml } from '../src/load.ts';
import { behaviorsFor, loadScenario, play, read as readState } from './helpers.ts';

const registry = loadRuleset('dnd-5e-2024');
const shipped = loadScenarioFile(registry, 'dnd-5e-2024', 'pack-ambush');

/** The scenario with some creatures moved; everyone else stays where the file puts them. */
const arranged = (positions: Record<string, [number, number]>, change: (doc: any) => void = () => {}) => {
  const doc = readYaml('rulesets/dnd-5e-2024/scenarios/pack-ambush.yaml') as any;
  for (const entity of doc.entities) if (entity.id in positions) entity.fields.pos = [...positions[entity.id], 0];
  change(doc);
  return loadScenario(registry, doc, { maps: readMaps('dnd-5e-2024') });
};

/** Passes every decision until `actor` has its turn, and returns that decision. */
const turnOf = (match: Match, actor: string): Decision => {
  for (let decision = match.advance(); decision; decision = match.advance()) {
    if (decision.agent === actor && decision.options.some((option) => option.intent === 'endTurn')) return decision;
    match.submit(decision.options.findIndex((option) => option.intent === 'endTurn' || option.intent === 'holdReaction'));
  }
  throw new Error(`the match ended before ${actor} had a turn`);
};
const take = (match: Match, intent: string, want: Record<string, unknown> = {}) => {
  const decision = match.advance()!;
  const index = decision.options.findIndex((option) =>
    option.intent === intent && Object.entries(want).every(([name, value]) => JSON.stringify(option.params[name]) === JSON.stringify(value)));
  if (index < 0) throw new Error(`cannot ${intent} ${JSON.stringify(want)}; legal: ${JSON.stringify(decision.options)}`);
  match.submit(index);
};
const d20s = (match: Match, from: number) => match.log.slice(from).filter((event) => event.t === 'roll' && event.d === 20).length;

describe('the scenario', () => {
  it('derives every stat block\'s hit points from its Hit Dice, size, and Constitution', () => {
    const match = new Match(registry, shipped, 1);
    const hp = (id: string) => match.state.entities[id].fields.hp;
    expect({ worg: hp('worg'), wolf: hp('wolf-a'), goblin: hp('goblin-a'), tough: hp('tough'), guard: hp('guard'), scout: hp('scout'), acolyte: hp('acolyte') })
      .toEqual({ worg: 26, wolf: 11, goblin: 10, tough: 32, guard: 11, scout: 16, acolyte: 11 });
    expect(readState(registry, shipped, match.state, "all.creature.filter(c, c.id == 'acolyte').first().spellDc")).toBe(12);
  });

  it('is played by six seats, some running several creatures', () => {
    const { log, outcome } = play(registry, shipped, 1);
    const deciders = new Map<string, Set<string>>();
    for (const event of log) {
      if (event.t !== 'intent') continue;
      deciders.set(event.seat, (deciders.get(event.seat) ?? new Set()).add(event.agent));
    }
    expect([...deciders.keys()].sort()).toEqual(['goblins', 'healer', 'pack', 'ranger', 'sentry', 'vanguard']);
    // A creature that falls before its first turn never decides anything.
    expect(deciders.get('pack')!.size).toBeGreaterThanOrEqual(3);
    expect(deciders.get('goblins')!.size).toBe(2);
    expect(outcome.result).toBe('win');
  });
});

describe('pack tactics', () => {
  it('gives advantage when an able ally is next to the target', () => {
    // Two wolves on the guard: the attack roll is two d20s.
    const flanked = new Match(registry, arranged({ 'wolf-a': [8, 8], 'wolf-b': [8, 9] }), 1);
    turnOf(flanked, 'wolf-a');
    let from = flanked.log.length;
    take(flanked, 'useAttack', { target: 'guard' });
    flanked.advance();
    expect(d20s(flanked, from)).toBe(2);

    // One wolf alone: a single d20.
    const alone = new Match(registry, arranged({ 'wolf-a': [8, 8] }), 1);
    turnOf(alone, 'wolf-a');
    from = alone.log.length;
    take(alone, 'useAttack', { target: 'guard' });
    alone.advance();
    expect(d20s(alone, from)).toBe(1);
  });
});

describe('prone', () => {
  it('follows a wolf\'s bite, leaves only crawling, and costs half of Speed to end', () => {
    const scenario = arranged({ 'wolf-a': [8, 8] });
    // 7 initiative rolls, one for the three wolves and one for the two goblins, then wolf-a's bite: d20 = 19 (hits, not a crit), 2d4 = [1, 1] (non-lethal).
    const bitten = () => {
      const match = new Match(registry, scenario, 1, { rolls: [...Array(7).fill(10), 19, 1, 1] });
      turnOf(match, 'wolf-a');
      take(match, 'useAttack', { target: 'guard' });
      match.advance();
      return match;
    };
    const match = bitten();
    expect(readState(registry, scenario, match.state, "all.creature.filter(c, c.id == 'guard').first().prone")).toBe(true);
    expect(match.state.entities.guard.fields.defeated).toBe(false);
    const turn = turnOf(match, 'guard');
    const intents = new Set(turn.options.map((option) => option.intent));
    expect(intents.has('standUp')).toBe(true);
    // Crawling costs 1 extra foot for each foot, so a square costs 10.
    expect(intents.has('move')).toBe(true);
    const crawling = bitten();
    turnOf(crawling, 'guard');
    // A square still beside the wolf, so that no Opportunity Attack comes first.
    take(crawling, 'move', { to: { x: 7, y: 7, z: 0 } });
    crawling.advance();
    expect(crawling.state.entities.guard.fields.movement).toBe(20);
    take(match, 'standUp');
    const after = match.advance()!;
    expect(match.state.entities.guard.fields.movement).toBe(15);
    expect(after.options.some((option) => option.intent === 'move')).toBe(true);
    expect(Object.values(match.state.entities).some((entity) => entity.kind === 'effect' && entity.fields.condition === 'prone')).toBe(false);
  });
});

describe('nimble escape', () => {
  const scenario = arranged({ 'goblin-a': [8, 6] }); // next to the tough at 7,6

  it('lets a goblin leave an enemy\'s reach without an opportunity attack', () => {
    const match = new Match(registry, scenario, 1);
    turnOf(match, 'goblin-a');
    take(match, 'nimbleEscape');
    take(match, 'move', { to: { x: 9, y: 6, z: 0 } });
    // Nobody is asked for a reaction: the goblin moves on.
    expect(match.advance()!.seat).toBe('goblins');
    expect(match.state.entities['goblin-a'].fields).toMatchObject({ pos: { x: 9, y: 6, z: 0 }, bonus: 0, disengaged: true, action: 1 });
  });

  it('is what saves it: without it, the tough gets a swing', () => {
    const match = new Match(registry, scenario, 1);
    turnOf(match, 'goblin-a');
    take(match, 'move', { to: { x: 9, y: 6, z: 0 } });
    const reaction = match.advance()!;
    expect(reaction.seat).toBe('vanguard');
    expect(reaction.options.map((option) => option.intent)).toEqual(['opportunityAttack', 'opportunityPunch', 'holdReaction']);
  });

  it('is not open to a creature without the trait', () => {
    const match = new Match(registry, scenario, 1);
    const turn = turnOf(match, 'tough');
    expect(turn.options.some((option) => option.intent === 'nimbleEscape')).toBe(false);
    expect(turn.options.some((option) => option.intent === 'disengage')).toBe(true);
  });
});

describe('advantage', () => {
  it('adds a goblin\'s extra damage die, and comes from attacking a prone creature up close', () => {
    const scenario = arranged({ 'goblin-a': [8, 6] });
    // 7 initiative rolls, one for the three wolves and one for the two goblins, then goblin-a's advantage attack: two d20s [15, 18] (hits), d6 [3], extra d4 [2].
    const match = new Match(registry, scenario, 1, { rolls: [...Array(7).fill(10), 15, 18, 3, 2] });
    turnOf(match, 'goblin-a');
    // The referee knocks the tough down.
    match.author('referee', [
      { create: { id: 'down', kind: 'effect', fields: { condition: 'prone', source: 'goblin-a' } } },
      { link: { rel: 'affects', from: 'down', to: 'tough' } },
    ]);
    const from = match.log.length;
    take(match, 'attack', { weapon: 'goblin-scimitar', target: 'tough' });
    match.advance();
    expect(d20s(match, from)).toBe(2);
    expect(match.log.slice(from).some((event) => event.t === 'signal' && event.name === 'attack.hit')).toBe(true);
    const rolls = match.log.slice(from).filter((event) => event.t === 'roll').map((event) => (event as any).d);
    // Two d20s, the scimitar's d6, and the extra d4.
    expect(rolls).toEqual([20, 20, 6, 4]);
  });
});

describe('behaviors', () => {
  const best = (match: Match, behavior: string) => {
    const decision = match.advance()!;
    const scores = match.explainChoice(behaviorsFor(registry).byName.get(behavior)!).options.map(({ score }) => score);
    return { option: decision.options[scores.indexOf(Math.max(...scores))], scores, decision };
  };

  it('has the medic heal a bloodied ally before anything else', () => {
    const match = new Match(registry, shipped, 1);
    turnOf(match, 'acolyte');
    // It may bless or ward an ally with its Divine Aid, but heals nobody who isn't hurt.
    expect(best(match, 'medic').option.params.spell).not.toBe('healing-word');
    // A creature scores on what it has been told, so the ally is bloodied from the start.
    const hurt = new Match(registry, arranged({}, (doc) => { doc.entities.find((entity: any) => entity.id === 'tough').fields.hp = 5; }), 1);
    turnOf(hurt, 'acolyte');
    expect(best(hurt, 'medic').option).toEqual({ intent: 'cast', params: { spell: 'healing-word', via: 'monster', slot: 1, pool: 'item', target: 'tough' } });
    take(hurt, 'cast', { spell: 'healing-word', target: 'tough' });
    hurt.advance();
    // 2d4 + 2, as a Bonus Action and its one Divine Aid of the day: the action is still there to attack with.
    expect(hurt.state.entities.tough.fields.hp).toBeGreaterThanOrEqual(9);
    expect(hurt.state.entities.acolyte.fields).toMatchObject({ bonus: 0, action: 1, usesSpent: { divineAid: 1 } });
  });

  it('has the defender advance, but not far from the ally it guards', () => {
    /** The guard's turn, 10 feet from the acolyte at 5,8 and from the tough at 7,6, and what it scores a step there. */
    const guard = (hurt: boolean) => {
      const match = new Match(registry, arranged({}, (doc) => {
        if (hurt) Object.assign(doc.entities.find((one: { id: string }) => one.id === 'acolyte').fields, { hp: 1 });
      }), 1);
      turnOf(match, 'guard');
      const score = (to: { x: number; y: number; z: number }) => {
        const { decision, scores } = best(match, 'defender');
        return scores[decision.options.findIndex((option) => option.intent === 'move' && JSON.stringify(option.params.to) === JSON.stringify(to))];
      };
      return { match, score };
    };
    // The acolyte is Bloodied, so it is the one to stay by.
    const { match, score } = guard(true);
    expect(score({ x: 8, y: 8, z: 0 })).toBeGreaterThan(0); // 15 feet away: fine
    take(match, 'move', { to: { x: 8, y: 8, z: 0 } });
    expect(score({ x: 9, y: 8, z: 0 })).toBe(0); // 20 feet away: the goal holds it back
    expect(score({ x: 9, y: 7, z: 0 })).toBe(0);
    expect(score({ x: 8, y: 7, z: 0 })).toBeGreaterThan(0); // still 15 feet away, and straighter toward the enemy
    // With nobody Bloodied it stays by the nearest, the tough, which is 10 feet from there.
    const unhurt = guard(false);
    take(unhurt.match, 'move', { to: { x: 8, y: 8, z: 0 } });
    expect(unhurt.score({ x: 9, y: 8, z: 0 })).toBeGreaterThan(0);
  });

  it('has the pack go for whoever is down', () => {
    // Next to the tough, the guard, and the acolyte, with the tough already down: the wolf sees that it is prone.
    const match = new Match(registry, arranged({ 'wolf-a': [6, 7] }, (doc) => {
      doc.entities.push({ id: 'down', kind: 'effect', fields: { condition: 'prone', source: 'wolf-a' } });
      doc.links = [{ rel: 'affects', from: 'down', to: 'tough' }];
    }), 1);
    turnOf(match, 'wolf-a');
    expect(best(match, 'packHunter').option).toMatchObject({ intent: 'useAttack', params: { target: 'tough' } });
  });
});
