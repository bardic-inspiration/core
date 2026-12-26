// Rules that a search of the whole ruleset for what no test and no recorded match reached found: a stat block's readied
// attack and a readied Dodge, the GM's rulings that only the referee's seat makes, and the noncombat menu.

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { loadScenario, choose, rollSaves } from './helpers.ts';
import { fields, offers, registry, rule, signals, table, value } from './dnd-table.ts';

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};

/** A wolf and a goblin four squares apart, the wolf first. */
function beasts(rolls: number[] = []): Match {
  const scenario = loadScenario(registry, {
    format: 4, scenario: { id: 'unreached' }, ruleset: { id: registry.id, version: registry.version },
    seats: { a: {}, b: {}, referee: { referee: true } }, space: { width: 12, height: 5, levels: 2 },
    entities: [
      { id: 'a', from: 'wolf', fields: { seat: 'a', side: 'a', pos: [1, 2, 0] } },
      { id: 'b', from: 'goblin-warrior', fields: { seat: 'b', side: 'b', pos: [4, 2, 0] } },
    ],
    end: [{ when: 'false', outcome: { result: "'win'" } }], limits: { maxDecisions: 100 },
  } as never);
  const match = new Match(registry, scenario, 1, { rolls: [20, 1, ...rolls] });
  match.advance();
  return match;
}

/** `a` readies, ends its turn, and `b` walks up to it. */
function approached(response: string, rolls: number[] = []): Match {
  const match = beasts(rolls);
  act(match, 'a', 'ready', { trigger: 'approach', response });
  act(match, 'a', 'endTurn');
  act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 2, z: 0 } });
  act(match, 'b', 'move', { mode: 'walk', to: { x: 2, y: 2, z: 0 } });
  return match;
}

describe('a readied action', () => {
  it('may be an attack of a stat block', () => {
    const match = approached('attack', [15, 4]);
    act(match, 'a', 'readyStrike', { target: 'b', attack: 'wolf-bite' });
    expect([signals(match, 'attack.rolled').length, fields(match, 'a').reaction]).toEqual([1, 0]);
    expect(fields(match, 'b').hp).toBeLessThan(value(match, 'b', 'hpMax'));
  });

  it('may be a Dodge', () => {
    const match = approached('dodge');
    act(match, 'a', 'readyDodge');
    expect([fields(match, 'a').dodging, fields(match, 'a').reaction]).toEqual([true, 0]);
  });
});

describe('the GM’s rulings', () => {
  const one = () => table([{ id: 'a' }, { id: 'b', at: [3, 2] }]);

  it('says who is caught unaware, and breaks a tie of Initiative', () => {
    const match = one();
    rule(match, 'b', 'surprise', { caught: true });
    rule(match, 'b', 'breakTie', { rank: 7 });
    expect([fields(match, 'b').surprised, fields(match, 'b').tieRank]).toEqual([true, 7]);
  });

  it('brings and takes coins, and never leaves a purse below nothing', () => {
    const match = one();
    rule(match, 'a', 'purse', { coin: 'gp', amount: 12 });
    rule(match, 'a', 'purse', { coin: 'gp', amount: -5 });
    rule(match, 'a', 'purse', { coin: 'gp', amount: -100 });
    expect(fields(match, 'a').purse.gp).toBe(7);
  });

  /** `a`, proficient in a skill and beside an ally, so that every noncombat rule is open to it. */
  const called = () => table([{ id: 'a', side: 'x', fields: { skills: ['perception'] } }, { id: 'b', at: [3, 2], side: 'x' }]);

  it('calls on a creature, which is offered every noncombat rule', () => {
    const match = called();
    rule(match, 'a', 'callFor', { dc: 10, other: 'b', near: true });
    const menu = registry.doc.menus!.noncombat as string[];
    expect(menu.filter((intent) => !offers(match).includes(intent))).toEqual([]);
  });

  it('may rule each noncombat rule itself', () => {
    const match = called();
    rule(match, 'a', 'callFor', { dc: 10, other: 'b', near: true });
    const params = new Map(match.request().options.map((option) => [option.intent, option.params]));
    for (const intent of registry.doc.menus!.noncombat as string[]) {
      rule(match, 'a', intent, params.get(intent));
      rollSaves(match);
    }
    const ruled = match.log.flatMap((event) => (event.t === 'intent' && event.by === 'referee' ? [event.intent] : []));
    expect(ruled.slice(-(registry.doc.menus!.noncombat as string[]).length)).toEqual(registry.doc.menus!.noncombat);
  });
});

describe('Primal Knowledge', () => {
  it('asks a raging Barbarian whose Strength is the worse score whether to use it', () => {
    const match = table([
      { id: 'a', fields: { ownBarbarianLevel: 3, classOrder: ['barbarian'], hitDice: 3, hpBase: 24, ability: { str: 10, dex: 14, con: 14, int: 10, wis: 18, cha: 8 } } },
      { id: 'b', at: [3, 2] },
    ], { rolls: [5, 9] });
    act(match, 'a', 'rage');
    rule(match, 'a', 'skillCheck', { skill: 'perception', ability: 'wis' });
    act(match, 'a', 'primally');
    // Strength adds nothing where Wisdom added 4, and the two dice are what it chose it for.
    expect(signals(match, 'check.rolled')[0].total).toBe(9);
  });
});

describe('a Pact Magic slot', () => {
  it('becomes as many Sorcery Points as its level', () => {
    const match = table([
      {
        id: 'a', fields: {
          ownSorcererLevel: 3, ownWarlockLevel: 3, classOrder: ['sorcerer', 'warlock'], hitDice: 6, hpBase: 30, usesSpent: { sorceryPoints: 3 },
          ability: { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 16 }, castingAs: { sorcerer: 'cha', warlock: 'cha' },
        },
      },
      { id: 'b', at: [3, 2] },
    ]);
    act(match, 'a', 'convertPact');
    expect([value(match, 'a', 'sorceryPoints'), value(match, 'a', 'pactLeft')]).toEqual([2, 1]);
  });
});
