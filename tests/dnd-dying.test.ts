// Dropping to 0 Hit Points, Death Saving Throws and being Stable, one unit of the coverage ledger at a time
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, rollSaves, until } from './helpers.ts';
import { fields, rule, table, time, value, withModule, type Table, type Who } from './dnd-table.ts';

/** `a` acts first, `b` is a character 5 feet away with 22 Hit Points, and `c` stands far off. */
function fight(rolls: number[] = [], b: Partial<Who> = {}, options: Table = {}): Match {
  return table([{ id: 'a', wields: ['club'] }, { id: 'b', ...b }, { id: 'c', at: [12, 2] }], { rolls, ...options });
}
const hurt = (match: Match, amount: number, id = 'b') => rule(match, id, 'hurt', { amount, damageType: 'slashing' });
/** `a` drops `b`, then ends its turns until `b` has started `turns` of its own, rolling a Death Saving Throw at each. */
function pass(match: Match, turns: number): Match {
  for (let i = 0; i < turns; i++) {
    until(match, 'a', 'endTurn');
    choose(match, 'a', 'endTurn');
    until(match, 'a', 'endTurn');
  }
  match.advance();
  return match;
}
const saves = (match: Match, id = 'b') => [fields(match, id).successes, fields(match, id).failures, fields(match, id).stable, fields(match, id).dead];

describe('0 Hit Points', () => {
  it('leaves a character Unconscious, and kills a monster', () => {
    const match = fight();
    hurt(match, 22);
    expect([fields(match, 'b').hp, fields(match, 'b').dead, fields(match, 'b').defeated, value(match, 'b', 'unconscious'), value(match, 'b', 'prone')])
      .toEqual([0, false, false, true, true]);
    const wolf = table([{ id: 'a' }, { id: 'b', fields: { statBlock: ['wolf-stats'] } }], { blocks: [{ from: 'wolf-stats' }] });
    hurt(wolf, 100);
    expect([fields(wolf, 'b').dead, fields(wolf, 'b').defeated]).toEqual([true, true]);
  });

  it('lets the GM have a monster fall as a character does', () => {
    const match = table([{ id: 'a' }, { id: 'b', fields: { statBlock: ['wolf-stats'], fallsAtZero: true } }], { blocks: [{ from: 'wolf-stats' }] });
    rule(match, 'b', 'hurt', { amount: value(match, 'b', 'hp'), damageType: 'slashing' });
    expect([fields(match, 'b').dead, value(match, 'b', 'unconscious')]).toEqual([false, true]);
  });

  it('ends the unconsciousness with any Hit Point regained, and leaves it Prone', () => {
    const match = fight();
    hurt(match, 22);
    rule(match, 'b', 'mend', { amount: 1 });
    expect([fields(match, 'b').hp, value(match, 'b', 'unconscious'), value(match, 'b', 'prone')]).toEqual([1, false, true]);
  });

  it('kills a character outright when what is left over equals its Hit Point maximum', () => {
    const near = fight();
    hurt(near, 43);
    expect(fields(near, 'b').dead).toBe(false);
    const far = fight();
    hurt(far, 44);
    expect(fields(far, 'b').dead).toBe(true);
  });

  it('kills a creature whose Hit Point maximum reaches 0', () => {
    const match = fight();
    rule(match, 'b', 'reduce', { hitPoints: 22, ability: 'con', points: 0 });
    expect([fields(match, 'b').dead, fields(match, 'b').hp]).toEqual([true, 0]);
  });
});

describe('Death Saving Throws', () => {
  it('are rolled as a dying character starts its turn, and 10 or higher succeeds', () => {
    const match = fight([10, 9]);
    hurt(match, 22);
    expect(saves(pass(match, 1))).toEqual([1, 0, false, false]);
    expect(saves(pass(match, 1))).toEqual([1, 1, false, false]);
  });

  it('are saving throws, so being Poisoned or Frightened does not hinder them', () => {
    for (const has of ['poisoned', 'frightened']) {
      const match = fight([12, 3], { has, by: 'a' });
      hurt(match, 22);
      expect([has, saves(pass(match, 1))]).toEqual([has, [1, 0, false, false]]);
    }
  });

  it('take a natural 1 as two failures whatever is added to it', () => {
    const reg = withModule({ reactions: [{ on: 'd20.prepare', when: "test == 'death'", do: [{ let: { bonus: 'bonus + 9' } }] }] });
    const match = fight([1, 2], {}, { reg });
    hurt(match, 22);
    expect(saves(pass(match, 1))).toEqual([0, 2, false, false]);
    expect(saves(pass(match, 1))).toEqual([1, 2, false, false]);
  });

  it('leave it Stable at the third success and kill it at the third failure, in any order', () => {
    const lives = fight([10, 2, 11, 3, 12, 2]);
    hurt(lives, 22);
    expect(saves(pass(lives, 5))).toEqual([0, 0, true, false]);
    const dies = fight([2, 11, 3, 12, 4]);
    hurt(dies, 22);
    expect(saves(pass(dies, 5))).toEqual([2, 3, false, true]);
  });

  it('count a natural 1 as two failures', () => {
    const match = fight([1]);
    hurt(match, 22);
    expect(saves(pass(match, 1))).toEqual([0, 2, false, false]);
  });

  it('restore 1 Hit Point on a natural 20, which resets both counts and lets it act', () => {
    const match = fight([11, 2, 20]);
    hurt(match, 22);
    pass(match, 2);
    until(match, 'a', 'endTurn');
    choose(match, 'a', 'endTurn');
    until(match, 'b');
    expect([fields(match, 'b').hp, ...saves(match), value(match, 'b', 'unconscious')]).toEqual([1, 0, 0, false, false, false]);
  });

  it('are failed once by damage, twice by a Critical Hit, and damage of the Hit Point maximum kills', () => {
    const match = fight();
    hurt(match, 22);
    hurt(match, 1);
    expect(saves(match)).toEqual([0, 1, false, false]);
    hurt(match, 22);
    expect(fields(match, 'b').dead).toBe(true);

    // A hit from within 5 feet on an Unconscious creature is a Critical Hit: the attack rolls with Advantage.
    const struck = fight([10, 11, 3, 3]);
    hurt(struck, 22);
    choose(struck, 'a', 'attack', { weapon: 'club', target: 'b' });
    struck.advance();
    expect(saves(struck)).toEqual([0, 2, false, false]);
  });

  it('are subject to what lies on every D20 Test, such as Exhaustion', () => {
    const match = fight([11], { fields: { exhaustion: 1 } });
    hurt(match, 22);
    expect(saves(pass(match, 1))).toEqual([0, 1, false, false]);
  });
});

describe('a Stable creature', () => {
  const stable = (rolls: number[] = []) => {
    const match = fight([10, 11, 12, 2, ...rolls]);
    hurt(match, 22);
    return pass(match, 3);
  };

  it('makes no Death Saving Throws and stays Unconscious at 0 Hit Points', () => {
    const match = pass(stable(), 2);
    expect([fields(match, 'b').hp, value(match, 'b', 'unconscious'), ...saves(match)]).toEqual([0, true, 0, 0, true, false]);
  });

  it('starts making them again when it takes damage', () => {
    const match = stable([15]);
    hurt(match, 1);
    expect(saves(match)).toEqual([0, 1, false, false]);
    expect(saves(pass(match, 1))).toEqual([1, 1, false, false]);
  });

  it('regains 1 Hit Point after 1d4 hours', () => {
    const match = stable();
    const due = fields(match, 'b').recoverIn as number;
    expect(due).toBeGreaterThan(7100);
    rule(match, 'b', 'advanceTime', { seconds: due - 1 });
    expect(fields(match, 'b').hp).toBe(0);
    rule(match, 'b', 'advanceTime', { seconds: 1 });
    expect([fields(match, 'b').hp, value(match, 'b', 'unconscious')]).toEqual([1, false]);
  });

  it('is what a DC 10 Medicine check of the Help action makes of one at 0 Hit Points', () => {
    for (const [roll, steadied] of [[9, true], [8, false]] as const) {
      const match = fight([roll, 3], { side: 'a' });
      hurt(match, 22);
      // It learns of the fall the next time it is told anything.
      choose(match, 'a', 'dropProne');
      choose(match, 'a', 'firstAid', { target: 'b' });
      match.advance();
      expect([fields(match, 'b').stable, fields(match, 'b').hp]).toEqual([steadied, 0]);
    }
  });

  it('is what a use of a Healer’s Kit makes of one, with no check', () => {
    const match = fight([3], {}, { entities: [{ id: 'kit', from: 'healers-kit' }], links: [{ rel: 'holds', from: 'a', to: 'kit' }] });
    rollSaves(match);
    expect(match.request().options.filter((o) => o.intent === 'use')).toEqual([]);
    hurt(match, 22);
    choose(match, 'a', 'dropProne');
    choose(match, 'a', 'use', { item: 'kit', target: 'b' });
    match.advance();
    expect([fields(match, 'b').stable, fields(match, 'a').action, match.state.entities.kit.fields.charges]).toEqual([true, 0, 9]);
  });
});
