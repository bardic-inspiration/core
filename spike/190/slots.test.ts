// Spike for #190, throwaway. One slot table for one class or several, with Pact Magic beside it.
import { describe, expect, it } from 'vitest';
import { compileExpression, Match } from '../../src/index.ts';
import { readYaml } from '../../src/load.ts';
import { choose, compileWith, loadScenario, read as readState } from '../../tests/helpers.ts';

const registry = compileWith(readYaml('spike/190/slots.yaml'));
const scenarioOf = (levels: Record<string, number>) => loadScenario(registry, {
  format: 4, scenario: { id: 'bench' }, ruleset: { id: 'spike-slots', version: '0.0.1' }, seats: { a: {} },
  entities: [{ id: 'caster', kind: 'creature', fields: { seat: 'a', ...levels } }],
});
const of = (match: Match, scenario: ReturnType<typeof scenarioOf>, member: string) =>
  readState(registry, scenario, match.state, `all.creature.first().${member}`);
const row = (slots: number[]) => [...slots, ...Array(9 - slots.length).fill(0)];
const slotsOf = (levels: Record<string, number>) => {
  const scenario = scenarioOf(levels);
  return of(new Match(registry, scenario, 1), scenario, 'slotMax');
};

// The Paladin Features table, SRD 5.2.1 page 53. The Ranger's is the same, and the five full casters' tables are the
// Multiclass Spellcaster table row for row: all seven were compared with the PDF's text while this was written.
const PALADIN = [[2], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1],
  [4, 3, 3, 2], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2]];

describe('one table', () => {
  it('gives a single-classed half-caster its own class table at every level', () => {
    for (let level = 1; level <= 20; level++) {
      expect(slotsOf({ paladin: level })).toEqual(row(PALADIN[level - 1]));
      expect(slotsOf({ ranger: level })).toEqual(row(PALADIN[level - 1]));
    }
  });

  it('adds the classes up as the SRD does', () => {
    // Its own example: a level 4 Ranger / level 3 Sorcerer counts as level 5.
    expect(slotsOf({ ranger: 4, sorcerer: 3 })).toEqual(row([4, 3, 2]));
    expect(slotsOf({ cleric: 5, wizard: 5, paladin: 3 })).toEqual(row([4, 3, 3, 3, 2, 1]));
    expect(slotsOf({ warlock: 7 })).toEqual(row([]));
    expect(slotsOf({})).toEqual(row([]));
  });

  it('reads the two ways to halve differently: Paladin 1 / Ranger 1', () => {
    // Each class by itself rounds up to 1, and together they make level 2; halving their sum makes level 1.
    expect(slotsOf({ paladin: 1, ranger: 1 })).toEqual(row([3]));
    const together = compileExpression(registry, 'tables.spellSlots[string(ceilDiv(paladin + ranger, 2))]', { vars: { paladin: 'int', ranger: 'int' } });
    const scenario = scenarioOf({});
    expect(together.evaluate(new Match(registry, scenario, 1).state, scenario, { vars: { paladin: 1, ranger: 1 } })).toEqual(row([2]));
  });
});

describe('pact magic beside it', () => {
  const levels = { warlock: 3, wizard: 3 };
  const scenario = scenarioOf(levels);
  const options = (match: Match) => match.advance()!.options.filter((option) => option.intent === 'cast').map((option) => `${option.params.level} ${option.params.from}`);

  it('offers a slot of either pool, and returns each at its own rest', () => {
    const match = new Match(registry, scenario, 1);
    expect(of(match, scenario, 'slotMax')).toEqual(row([4, 2]));
    expect([of(match, scenario, 'pactMax'), of(match, scenario, 'pactLevel')]).toEqual([2, 2]);
    // A level 1 slot comes from the table alone; a level 2 slot from either.
    expect(options(match)).toEqual(['1 slots', '2 slots', '2 pact']);
    choose(match, 'a', 'cast', { level: 2, from: 'pact' });
    choose(match, 'a', 'cast', { level: 2, from: 'pact' });
    expect(options(match)).toEqual(['1 slots', '2 slots']);
    choose(match, 'a', 'cast', { level: 2, from: 'slots' });
    choose(match, 'a', 'cast', { level: 2, from: 'slots' });
    choose(match, 'a', 'cast', { level: 1, from: 'slots' });
    expect(options(match)).toEqual(['1 slots']);
    expect(of(match, scenario, 'slotsLeft')).toEqual(row([3, 0]));

    choose(match, 'a', 'shortRest');
    expect(options(match)).toEqual(['1 slots', '2 pact']);
    expect(of(match, scenario, 'slotsLeft')).toEqual(row([3, 0]));
    choose(match, 'a', 'longRest');
    expect(options(match)).toEqual(['1 slots', '2 slots', '2 pact']);
    expect(of(match, scenario, 'slotsLeft')).toEqual(row([4, 2]));
    expect(match.violations()).toEqual([]);
  });

  it('holds a slot the table does not give until a long rest', () => {
    const match = new Match(registry, scenario, 1);
    choose(match, 'a', 'createSlot', { level: 2 });
    choose(match, 'a', 'createSlot', { level: 8 });
    match.advance();
    expect(of(match, scenario, 'slotsLeft')).toEqual([4, 3, 0, 0, 0, 0, 0, 1, 0]);
    expect(options(match)).toEqual(['1 slots', '2 slots', '2 pact', '8 slots']);
    choose(match, 'a', 'cast', { level: 8, from: 'slots' });
    expect(match.violations()).toEqual([]);
    choose(match, 'a', 'longRest');
    match.advance();
    expect(of(match, scenario, 'slotsLeft')).toEqual(row([4, 2]));
  });

  it('gains a level with slots spent: what is left follows the table', () => {
    const match = new Match(registry, scenario, 1);
    choose(match, 'a', 'cast', { level: 2, from: 'slots' });
    choose(match, 'a', 'gainWizardLevel');
    match.advance();
    expect(of(match, scenario, 'slotMax')).toEqual(row([4, 3]));
    expect(of(match, scenario, 'slotsLeft')).toEqual(row([4, 2]));
    // The spending is one keyed write, and the gain one field.
    expect(match.log.filter((event) => event.t === 'set').map((event: any) => [event.field, event.key, event.value])).toEqual([['spent', '2', 1], ['wizard', undefined, 4]]);
  });
});
