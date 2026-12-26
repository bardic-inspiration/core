// What the 5e computer players make of a moment: each case is a small scene, and what a sensible player would do in it
// (docs/rulesets/dnd-5e-2024.md "How its creatures play").

import { describe, expect, it } from 'vitest';
import { Match, UtilitySeat } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { behaviorsFor } from './helpers.ts';
import { NAME, offering, registry, signals, table, type Table, type Who } from './dnd-table.ts';

const behaviors = behaviorsFor(registry);
const content = readContent(registry, NAME);
const entry = (id: string) => ({ id, kind: content.entries.get(id)!.kind, fields: content.entries.get(id)!.fields });
const POUCH = { id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } };

interface Scene extends Table {
  /** Spells, weapons and stat blocks of the ruleset's own content that the scene uses. */
  uses?: string[];
  /** How each of the others plays. One not named ends its turns. */
  plays?: Record<string, string>;
  /** Who carries a Component Pouch. */
  pouches?: string[];
  /** The turns of the first creature to play. */
  turns?: number;
}
type Did = { intent: string; params: Record<string, any> };

/** What the first of `who` chooses under a behavior, up to the end of its turns, answers to questions included. */
function plays(behavior: string, who: Who[], { uses = [], plays: others = {}, pouches = [who[0].id], turns = 1, entities = [], links = [], ...more }: Scene = {}) {
  const match = table(who, {
    space: { width: 30, height: 13, levels: 4 }, ...more,
    entities: [...uses.map(entry), POUCH, ...entities],
    links: [...pouches.map((from) => ({ rel: 'holds', from, to: 'pouch' })), ...links],
  });
  const seats = Object.fromEntries(who.map(({ id }, i) => [id, i === 0 ? behavior : others[id]]).filter(([, name]) => name)
    .map(([id, name]) => [id, new UtilitySeat(behaviors.byName.get(name!)!)]));
  const done: Did[] = [];
  let ended = 0;
  for (let decision = match.advance(), n = 0; decision && ended < turns && n < 400; decision = match.advance(), n++) {
    const seat = seats[decision.agent as string];
    const choice = seat ? seat.choose(match.request()) : Math.max(0, decision.options.findIndex(({ intent }) => ['endTurn', 'rollSave', 'holdReaction', 'keepDice'].includes(intent)));
    const index = typeof choice === 'number' ? choice : choice.index;
    if (decision.agent === who[0].id) {
      done.push(decision.options[index] as never);
      if (decision.options[index].intent === 'endTurn') ended++;
    }
    match.submit(index, typeof choice === 'number' ? undefined : choice.values);
  }
  return { match, done, did: done.map(({ intent }) => intent), of: (intent: string) => done.filter((one) => one.intent === intent).map(({ params }) => params) };
}
const foe = (id: string, x: number, y: number, more: Partial<Who> = {}): Who => ({ id, side: 'them', at: [x, y], ...more, fields: { hitDice: 10, ...more.fields } });
const friend = (id: string, x: number, y: number, more: Partial<Who> = {}): Who => ({ ...foe(id, x, y, more), side: 'us' });

/** A caster of a class, with its slots. */
const caster = (at: [number, number], knows: string[], more: Record<string, unknown> = {}): Who =>
  ({ id: 'me', side: 'us', at, knows, fields: { castsAs: 9, hitDice: 10, ability: { str: 8, dex: 12, con: 12, int: 18, wis: 11, cha: 10 }, slots: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 }, ...more } });

describe('a caster with an enemy beside it', () => {
  it('uses its cantrip, not a weapon it is no good with', () => {
    const { did } = plays('controller', [{ ...caster([5, 5], ['acid-splash', 'fire-bolt']), wields: ['club'] }, foe('x', 6, 5)], { uses: ['fire-bolt', 'acid-splash'] });
    expect(did).not.toContain('attack');
    expect(did.some((one) => ['cast', 'castAt'].includes(one))).toBe(true);
  });

  it('uses the cantrip it casts best', () => {
    // It has Sacred Flame from a feat, with Wisdom, and Mind Sliver's like from its class.
    const { of } = plays('controller', [{ ...caster([5, 5], ['sacred-flame', 'vicious-mockery']), fields: {
      ...caster([5, 5], []).fields, castsAs: 5, statedAc: 0, ability: { str: 8, dex: 12, con: 12, int: 10, wis: 8, cha: 18 },
      castingAs: { bard: 'cha', magicInitiateCleric: 'wis' }, sourceClass: { bard: 'bard', magicInitiateCleric: '' },
      preparedBy: { bard: ['vicious-mockery'], magicInitiateCleric: ['sacred-flame'] }, slots: {},
    } }, foe('x', 10, 5)], { uses: ['sacred-flame', 'vicious-mockery'] });
    expect(of('cast')[0]).toMatchObject({ spell: 'vicious-mockery' });
  });
});

describe('a caster and its friends', () => {
  const MAGE = caster([2, 6], ['fireball', 'fire-bolt']);
  const uses = ['fireball', 'fire-bolt'];
  /** Two enemies beside a friend, whose state is the case's. */
  const melee = (hp: Record<string, unknown>) => [MAGE, foe('x', 16, 5), foe('y', 16, 7), friend('ettin', 16, 6, { fields: { hitDice: 10, ...hp } })];

  it('burns a crowd of enemies', () => {
    expect(plays('artillery', [MAGE, foe('x', 16, 5), foe('y', 16, 7), foe('z', 17, 6)], { uses }).did).toContain('castAt');
  });

  it('spares a friend that is worn down', () => {
    for (const hp of [{ hp: 20 }, { hp: 1 }]) {
      const { match } = plays('artillery', melee(hp), { uses });
      expect(signals(match, 'save.rolled').map((one) => one.creature)).not.toContain('ettin');
    }
  });

  it('burns them all the same when it can keep the friend from harm', () => {
    const evoker: Who = { ...MAGE, knows: [], fields: {
      ability: { str: 8, dex: 14, con: 12, int: 18, wis: 12, cha: 10 }, saves: ['int'], hitDice: 9, cr: '', statedAc: 0, ownWizardLevel: 9, wizardPath: 'evoker', classOrder: ['wizard'], hpBase: 60, ownFeats: ['alert'],
      castingAs: { wizard: 'int' }, sourceClass: { wizard: 'wizard' }, preparedBy: { wizard: ['fireball', 'fire-bolt'] }, learnedBy: { wizard: ['fireball', 'fire-bolt'] },
    } };
    const { did, match } = plays('artillery', [evoker, ...melee({ hp: 20 }).slice(1)], { uses, links: uses.flatMap((to) => ['knows', 'learned'].map((rel) => ({ rel, from: 'me', to }))) });
    expect(did).toContain('castAt');
    expect(signals(match, 'save.rolled').map((one) => one.creature)).not.toContain('ettin');
  });
});

describe('a caster with slots of every level', () => {
  const slots = { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 2, 8: 1, 9: 1 };

  it('keeps the highest for a spell that is worth it', () => {
    const { of } = plays('artillery', [caster([2, 6], ['scorching-ray', 'meteor-swarm', 'fire-bolt'], { castsAs: 20, slots }), foe('x', 20, 6)], { uses: ['scorching-ray', 'meteor-swarm', 'fire-bolt'] });
    for (const { spell, slot } of [...of('cast'), ...of('castAt')]) if (spell !== 'meteor-swarm') expect(slot).toBeLessThan(6);
  });

  it('sends every ray at one enemy, when none is worse off than another', () => {
    const who = [caster([2, 6], ['scorching-ray']), foe('x', 14, 4), foe('y', 14, 6), foe('z', 14, 8)];
    const { done } = plays('artillery', who, { uses: ['scorching-ray'], seed: 3 } as never);
    const rays = done.filter(({ intent }) => ['cast', 'aim'].includes(intent)).map(({ params }) => params.target);
    expect([rays.length >= 3, new Set(rays).size]).toEqual([true, 1]);
  });
});

describe('a defender', () => {
  const guard: Who = { id: 'me', side: 'us', at: [4, 6], wields: ['club'], fields: { hitDice: 10 } };
  const bowman = (x: number) => foe('archer', x, 6, { wields: ['bow'], fields: { hitDice: 10, ammo: { none: 0, arrow: 40, bolt: 0, bullet: 0, needle: 0 } } });

  it('waits with its weapon ready for one that is coming', () => {
    expect(plays('defender', [guard, foe('x', 14, 6)]).did).toContain('ready');
  });

  it('goes for one that shoots at it and stays away', () => {
    const { of, match } = plays('defender', [guard, bowman(16)], { plays: { archer: 'sniper' }, turns: 4 });
    expect(of('ready').length).toBeLessThanOrEqual(1);
    const [me, them] = ['me', 'archer'].map((id) => match.state.entities[id].fields as { pos: { x: number } });
    expect(Math.abs(me.pos.x - them.pos.x)).toBeLessThan(9);
  });

  it('goes for one that never comes', () => {
    expect(plays('defender', [guard, foe('x', 14, 6)], { turns: 5 }).of('ready').length).toBeLessThanOrEqual(2);
  });
});

void offering;
