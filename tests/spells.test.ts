// Spellcasting in the 5e ruleset, played as the mage duel: slots, reactions
// that answer a spell or a hit while it is in flight, saving throws, lasting
// effects, concentration, and damage types.

import { describe, expect, it } from 'vitest';
import { Match, type GameEvent } from '../src/index.ts';
import { loadRuleset, readYaml } from '../src/load.ts';
import { choose, loadScenario, read as readState, rollSaves, until } from './helpers.ts';

const registry = loadRuleset('dnd-5e-2024');
const doc = (): any => readYaml('rulesets/dnd-5e-2024/scenarios/mage-duel.yaml');
/** The duel as shipped: 105 feet apart, out of reach of a counterspell. */
const far = loadScenario(registry, doc());
/** The duellists 40 feet apart, or wherever `rime` is put. */
const close = (rime: [number, number] = [18, 6]) => {
  const d = doc();
  d.entities[0].fields.pos = [10, 6, 0];
  d.entities[1].fields.pos = [...rime, 0];
  return loadScenario(registry, d);
};
const near = close();

const fields = (match: Match, id: string) => match.state.entities[id].fields as Record<string, any>;
const read = (match: Match, scenario: typeof far, id: string, member: string) =>
  readState(registry, scenario, match.state, `all.creature.filter(c, c.id == '${id}').first().${member}`);
/** Spellcasting slots left at levels 1 to 3. */
const slots = (match: Match, id: string) => (read(match, near, id, 'slotsLeft') as number[]).slice(1, 4);
const signals = (match: Match, name: string, from = 0) =>
  match.log.filter((event): event is Extract<GameEvent, { t: 'signal' }> => event.t === 'signal' && event.name === name && event.seq >= from);
const lost = (match: Match, id: string, from = 0) =>
  signals(match, 'hp.lose', from).filter((event) => event.args.target === id).reduce((sum, event) => sum + (event.args.amount as number), 0);
/** Whether `seat` is asked next and may choose `intent`. */
const asked = (match: Match, seat: string, intent: string) => {
  const decision = match.advance();
  return !!decision && decision.seat === seat && decision.options.some((option) => option.intent === intent);
};

describe('slots', () => {
  it('offers each spell at every slot level that can power it', () => {
    const match = new Match(registry, near, 1);
    until(match, 'ember', 'cast');
    const options = match.advance()!.options;
    const levels = (spell: string) => options.filter((option) => option.params.spell === spell && option.intent !== 'readySpell').map((option) => option.params.slot);
    expect(levels('fire-bolt')).toEqual([0]);
    expect(levels('magic-missile')).toEqual([1, 2, 3]);
    expect(levels('scorching-ray')).toEqual([2, 3]);
    expect(new Set(levels('fireball'))).toEqual(new Set([3]));
    // A teleport gains nothing from a bigger slot, so it takes the smallest.
    expect(new Set(levels('misty-step'))).toEqual(new Set([2]));
    // Reaction spells are not cast on a turn.
    expect(levels('shield')).toEqual([]);
    expect(levels('counterspell')).toEqual([]);
  });

  it('aims a burst at one point for each different set of creatures it would catch', () => {
    const match = new Match(registry, near, 1);
    until(match, 'ember', 'castAt');
    const offered = match.advance()!.options.filter((option) => option.intent === 'castAt');
    // Rime alone, Ember alone, and both, from between them: they stand 40 feet apart and the radius is 20.
    const reach = (a: { x: number; y: number }, b: number[]) => Math.max(Math.abs(a.x - b[0]), Math.abs(a.y - b[1])) * 5;
    const sets = offered.map((option) => [[10, 6], [18, 6]].map((place) => reach(option.params.at as { x: number; y: number }, place) <= 20).join());
    expect(sets.sort()).toEqual(['false,true', 'true,false', 'true,true']);
  });

  it('spends the slot, and allows only one slot a turn', () => {
    const match = new Match(registry, near, 1);
    until(match, 'ember', 'castStep');
    choose(match, 'ember', 'castStep', { to: { x: 10, y: 5, z: 0 } });
    choose(match, 'rime', 'holdReaction');
    const next = match.advance()!;
    expect(next.seat).toBe('ember');
    expect(fields(match, 'ember')).toMatchObject({ pos: { x: 10, y: 5, z: 0 }, bonus: 0, slotSpent: true });
    expect(slots(match, 'ember')).toEqual([4, 2, 2]);
    // Only cantrips are left this turn.
    expect(next.options.filter((option) => option.intent === 'cast').map((option) => option.params.slot)).toEqual([0]);
    expect(next.options.some((option) => option.intent === 'castAt')).toBe(false);
    // The limit lifts when the next turn starts.
    until(match, 'rime', 'cast');
    expect(fields(match, 'ember').slotSpent).toBe(false);
  });
});

describe('counterspell', () => {
  /** Ember throws a fireball at Rime, who counters it. Returns the match with Ember's save set as asked. */
  const countered = (saved: boolean) => {
    // 2 initiative rolls (ember goes first), then Ember's CON save against counterspell.
    const match = new Match(registry, near, 1, { rolls: [20, 1, saved ? 20 : 1] });
    until(match, 'ember', 'castAt');
    choose(match, 'ember', 'castAt', { at: { x: 18, y: 6, z: 0 } });
    choose(match, 'rime', 'counterspell');
    rollSaves(match);
    const save = signals(match, 'save.rolled').find((event) => event.args.creature === 'ember' && event.args.ability === 'con');
    expect(save?.args.saved).toBe(saved);
    return match;
  };

  it('stops the spell: the action is lost, and the slot is not', () => {
    const match = countered(false);
    expect(signals(match, 'spell.countered')).toHaveLength(1);
    expect(lost(match, 'rime')).toBe(0);
    expect(fields(match, 'ember')).toMatchObject({ action: 0, slotSpent: false });
    expect(slots(match, 'ember')).toEqual([4, 3, 2]);
    expect(fields(match, 'rime')).toMatchObject({ reaction: 0 });
    expect(slots(match, 'rime')).toEqual([4, 3, 1]);
    // Nothing is left in flight.
    expect(Object.values(match.state.entities).some((entity) => entity.kind === 'casting' || entity.kind === 'wound')).toBe(false);
  });

  it('fails if the caster makes the save: the spell lands and both slots are gone', () => {
    const match = countered(true);
    expect(signals(match, 'spell.countered')).toHaveLength(0);
    expect(lost(match, 'rime')).toBeGreaterThan(0);
    expect(slots(match, 'ember')).toEqual([4, 3, 1]);
    expect(slots(match, 'rime')).toEqual([4, 3, 1]);
  });

  it('is not on offer from more than 60 feet', () => {
    const match = new Match(registry, far, 1);
    until(match, 'ember', 'castAt');
    choose(match, 'ember', 'castAt', { at: { x: 28, y: 6, z: 0 } });
    // Rime is not asked: the next decision is Ember's again.
    expect(rollSaves(match)!.seat).toBe('ember');
    expect(lost(match, 'rime')).toBeGreaterThan(0);
  });

  it('cannot be answered by a caster who has already used a slot this turn', () => {
    const match = countered(false);
    // Ember was casting with a slot, so was never asked to counter the counterspell.
    const reactions = match.log.filter((event) => event.t === 'intent' && event.seat === 'ember' && event.intent !== 'castAt' && event.intent !== 'move' && event.intent !== 'endTurn');
    expect(reactions.filter((event) => event.t === 'intent' && (event.intent === 'counterspell' || event.intent === 'holdReaction'))).toEqual([]);
  });
});

describe('shield', () => {
  /** Rime hits Ember with a ray of frost, by a margin a shield would cover. Stops at Ember's decision. */
  const hit = () => {
    // 2 initiative rolls (rime goes first), then ray of frost attack roll d20 = 10 (+7 = 17, between AC 15 and 20).
    const match = new Match(registry, near, 1, { rolls: [1, 20, 10] });
    until(match, 'rime', 'cast');
    choose(match, 'rime', 'cast', { spell: 'ray-of-frost' });
    choose(match, 'ember', 'holdReaction'); // Ember lets the cantrip be cast
    expect(asked(match, 'ember', 'castWard')).toBe(true);
    // The warding spell is told the roll that hit it, and the roll alone.
    const total = match.experience('ember').reports.incoming[0].fields.total as number;
    expect(total).toBeGreaterThanOrEqual(15);
    expect(total).toBeLessThan(20);
    return match;
  };

  it('turns a hit into a miss, and lasts until the caster\'s next turn', () => {
    const match = hit();
    choose(match, 'ember', 'castWard');
    // Shield is a spell like any other: Rime could counter it, and lets it be.
    choose(match, 'rime', 'holdReaction');
    rollSaves(match);
    expect(lost(match, 'ember')).toBe(0);
    expect(read(match, near, 'ember', 'armorClass')).toBe(20);
    expect(fields(match, 'ember')).toMatchObject({ reaction: 0 });
    expect(slots(match, 'ember')).toEqual([3, 3, 2]);
    until(match, 'ember', 'endTurn');
    expect(read(match, near, 'ember', 'armorClass')).toBe(15);
    expect(Object.values(match.state.entities).some((entity) => entity.kind === 'effect')).toBe(false);
  });

  it('can be declined, and then the hit lands', () => {
    const match = hit();
    choose(match, 'ember', 'holdReaction');
    rollSaves(match);
    expect(lost(match, 'ember')).toBeGreaterThan(0);
    expect(slots(match, 'ember')).toEqual([4, 3, 2]);
  });

  it('stops magic missile, which otherwise cannot miss', () => {
    const cast = () => {
      const match = new Match(registry, near, 3);
      until(match, 'rime', 'cast');
      choose(match, 'rime', 'cast', { spell: 'magic-missile', slot: 1 });
      choose(match, 'ember', 'holdReaction'); // no counterspell
      choose(match, 'rime', 'aim');
      choose(match, 'rime', 'aim');
      rollSaves(match);
      // Nothing rolled to hit it: the warding spell is told a total of nothing.
      expect(match.experience('ember').reports.incoming[0].fields.total).toBe(0);
      return match;
    };
    const warded = cast();
    choose(warded, 'ember', 'castWard');
    rollSaves(warded);
    expect(lost(warded, 'ember')).toBe(0);
    expect(slots(warded, 'rime')).toEqual([3, 3, 2]);

    const open = cast();
    const from = open.log.length;
    choose(open, 'ember', 'holdReaction');
    rollSaves(open);
    // Three darts of 1d4 + 1 each, and no attack roll.
    expect(lost(open, 'ember')).toBeGreaterThanOrEqual(6);
    expect(lost(open, 'ember')).toBeLessThanOrEqual(15);
    expect(open.log.slice(from).some((event) => event.t === 'roll' && event.d === 20)).toBe(false);
  });
});

describe('lasting effects', () => {
  /** Rime casts Hold Person on Ember, and Ember fails the save. Stops at Rime's next decision. */
  const held = (extraRolls: number[] = []) => {
    // 2 initiative rolls (rime goes first), then Ember's WIS save = 1 (fails).
    const match = new Match(registry, near, 1, { rolls: [1, 20, 1, ...extraRolls] });
    until(match, 'rime', 'cast');
    choose(match, 'rime', 'cast', { spell: 'hold-person', slot: 2 });
    choose(match, 'ember', 'holdReaction');
    rollSaves(match);
    expect(read(match, near, 'ember', 'paralyzed')).toBe(true);
    return match;
  };

  it('paralyzes on a failed save: the creature has a turn but no choices, and saves again at the end of it', () => {
    const match = held();
    expect(read(match, near, 'ember', 'able')).toBe(false);
    expect(read(match, near, 'rime', 'concentrating')).toBe(true);
    const from = match.log.length;
    const stood = fields(match, 'ember').pos;
    until(match, 'rime', 'endTurn');
    choose(match, 'rime', 'endTurn');
    until(match, 'rime', 'cast');
    const turn = match.log.slice(from);
    // Ember's turn came and went without a decision, but with a save.
    expect(turn.some((event) => event.t === 'signal' && event.name === 'turn.start' && event.args.actor === 'ember')).toBe(true);
    expect(turn.some((event) => event.t === 'intent' && event.seat === 'ember' && event.intent !== 'rollSave')).toBe(false);
    expect(turn.some((event) => event.t === 'signal' && event.name === 'save.rolled' && event.args.creature === 'ember' && event.args.ability === 'wis')).toBe(true);
    // It was paralyzed for the turn, so it went nowhere, whether or not the save at its end then freed it.
    expect(fields(match, 'ember').pos).toEqual(stood);
  });

  it('ends when damage breaks the caster\'s concentration', () => {
    // 3d4 magic missile damage [1, 1, 1], then Rime's CON concentration save = 1 (fails).
    const match = held([1, 1, 1, 1]);
    // The referee rules that Ember's familiar sets off a wand: magic missile, out of turn.
    match.adjudicate('referee', 'ember', 'cast', { spell: 'magic-missile', via: '', slot: 1, pool: 'slot', target: 'rime' });
    match.advance();
    choose(match, 'ember', 'aim');
    choose(match, 'ember', 'aim');
    rollSaves(match);
    const save = signals(match, 'save.rolled').find((event) => event.args.creature === 'rime' && event.args.ability === 'con');
    expect(save?.args.saved).toBe(false);
    // Half the damage or 10, whichever is more, is the DC.
    expect(save!.args.dc).toBe(10);
    expect(read(match, near, 'ember', 'paralyzed')).toBe(false);
    expect(read(match, near, 'rime', 'concentrating')).toBe(false);
  });

  it('slows a creature hit by a ray of frost until the caster\'s next turn', () => {
    // 2 initiative rolls (rime goes first), then ray of frost attack d20 = 15 (hits).
    const match = new Match(registry, near, 1, { rolls: [1, 20, 15] });
    until(match, 'rime', 'cast');
    choose(match, 'rime', 'cast', { spell: 'ray-of-frost' });
    choose(match, 'ember', 'holdReaction');
    if (asked(match, 'ember', 'castWard')) choose(match, 'ember', 'holdReaction');
    rollSaves(match);
    expect(read(match, near, 'ember', 'speedNow')).toBe(20);
    until(match, 'ember', 'endTurn');
    expect(fields(match, 'ember').movement).toBe(20);
    until(match, 'rime', 'cast');
    expect(read(match, near, 'ember', 'speedNow')).toBe(30);
  });
});

describe('damage', () => {
  it('is halved by resistance, while it is still in flight', () => {
    // 2 initiative rolls (ember goes first), then fire-bolt attack d20 = 15 (hits).
    const match = new Match(registry, far, 1, { rolls: [20, 1, 15] });
    until(match, 'ember', 'cast');
    choose(match, 'ember', 'cast', { spell: 'fire-bolt' });
    if (asked(match, 'rime', 'castWard')) choose(match, 'rime', 'holdReaction');
    rollSaves(match);
    expect(lost(match, 'rime')).toBeGreaterThan(0);
    // The damage is a number in flight, and the target's resistance halves it before it comes off hit points.
    const damage = match.log.filter((event): event is Extract<GameEvent, { t: 'roll' }> => event.t === 'roll' && event.d === 10);
    const rolled = damage.flatMap((event) => event.values).reduce((sum, value) => sum + value, 0);
    expect(lost(match, 'rime')).toBe(Math.floor(rolled / 2));
    expect(Object.values(match.state.entities).some((entity) => entity.kind === 'wound')).toBe(false);
    // The caster is told that the damage was halved, and nothing else of the target's resistances.
    expect(match.experience('ember').reports.resist).toHaveLength(1);
  });

  it('from a burst reaches everyone inside it, the caster included', () => {
    const adjacent = close([11, 6]);
    const match = new Match(registry, adjacent, 1);
    until(match, 'ember', 'castAt');
    const both = match.advance()!.options.find((option) => option.intent === 'castAt' && option.params.mark === 'ember'
      && [10, 11].every((x) => Math.abs((option.params.at as { x: number }).x - x) <= 4 && Math.abs((option.params.at as { y: number }).y - 6) <= 4))!;
    choose(match, 'ember', 'castAt', { mark: 'ember', at: both.params.at });
    choose(match, 'rime', 'holdReaction');
    rollSaves(match);
    expect(lost(match, 'ember')).toBeGreaterThan(0);
    expect(lost(match, 'rime')).toBeGreaterThan(0);
    // One damage roll for both: Rime resists fire, so never takes more than Ember could have.
    expect(signals(match, 'save.rolled').map((event) => event.args.creature).sort()).toEqual(['ember', 'rime']);
    expect(match.log.filter((event) => event.t === 'roll' && event.d === 6)).toHaveLength(1);
  });
});
