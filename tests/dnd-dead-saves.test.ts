// A creature that dies on its own turn still ends it (docs/rulesets/dnd-5e-2024.md "Dying"), and saves against nothing then.

import { describe, expect, it } from 'vitest';
import { choose, rollSaves } from './helpers.ts';
import { d20s, fields, registry, rule, signals, table, withModule } from './dnd-table.ts';

/** What saves as `a` ends its turn: an effect's fields and the content spell that gives it. */
const SAVES: [string, Record<string, unknown>, string?][] = [
  ['any effect that a save ends', { condition: 'poisoned', ends: 'saveAtTurnEnd' }],
  ['Fear', { condition: 'frightened' }, 'fear'],
  ['Phantasmal Killer', { condition: 'frightened' }, 'phantasmal-killer'],
  ['Prismatic Spray', { condition: 'restrained', ray: 'indigo' }],
  ['Sleep', { condition: 'incapacitated', drowsy: true }],
  ['Weird', {}, 'weird'],
  ['Flesh to Stone', { condition: 'restrained' }, 'flesh-to-stone'],
];

const under = (given: Record<string, unknown>, spell: string | undefined, reg = registry) => table([{ id: 'a' }, { id: 'b', at: [14, 2] }], {
  reg,
  // Something solid between them, so that Fear lets it save.
  space: { legend: { '#': { terrain: 'rock' }, '.': {} }, rows: [['.......#........', '.......#........', '.......#........']] },
  entities: [{ id: 'mark', kind: 'effect', fields: { source: 'b', dc: 30, save: 'wis', ...given } }, ...(spell ? [{ from: spell }] : [])],
  links: [{ rel: 'affects', from: 'mark', to: 'a' }, ...(spell ? [{ rel: 'gives', from: 'mark', to: spell }] : [])],
  initiative: given.condition ? [20, 20, 1] : [20, 1],
  rolls: Array(12).fill(2),
});

/** `a` dies with its turn still to end. */
function die(match: ReturnType<typeof table>): void {
  rule(match, 'a', 'hurt', { amount: 200, damageType: 'force' });
  choose(match, 'a', 'endTurn');
  rollSaves(match);
}

describe('a creature that died on its own turn', () => {
  it.each(SAVES)('rolls no save against %s as the turn ends, and one that lives does', (_name, given, spell) => {
    const alive = under(given, spell);
    rule(alive, 'a', 'hurt', { amount: 1, damageType: 'force' });
    rollSaves(alive);
    choose(alive, 'a', 'endTurn');
    rollSaves(alive);
    expect(signals(alive, 'save.rolled').filter((s) => s.creature === 'a').length).toBeGreaterThan(0);

    const match = under(given, spell);
    const before = d20s(match);
    die(match);
    expect([fields(match, 'a').dead, match.advance()!.seat]).toEqual([true, 'b']);
    expect([signals(match, 'save.rolled').length, d20s(match) - before]).toEqual([0, 0]);
  });

  it('rolls none that any module asks of it, and is spared what a failure does', () => {
    const reg = withModule({
      requires: ['core', 'combat'],
      kinds: { creature: { fields: { failed: { type: 'int', default: 0, carry: true } } } },
      reactions: [{
        on: 'turn.end',
        do: [
          { call: 'savingThrow', with: { creature: 'actor', ability: "'con'", dc: '30' }, as: { saved: 'saved' } },
          { if: '!saved', then: [{ set: { 'actor.failed': 'actor.failed + 1' } }] },
        ],
      }],
    });
    const match = under({}, undefined, reg);
    const before = d20s(match);
    die(match);
    expect([fields(match, 'a').failed, d20s(match) - before]).toEqual([0, 0]);
  });
});
