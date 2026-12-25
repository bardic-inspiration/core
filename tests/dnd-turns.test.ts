// Initiative, turns, the action economy, Dodge, Ready and the end of a fight, one unit of the coverage ledger at a time
// (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { loadScenarioFile } from '../src/load.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { Match as Running } from '../src/index.ts';
import { d20s, fields, inflict, offers, registry, rule, signals, table, targets, time, value, type Table, type Who } from './dnd-table.ts';

const two = (a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}) =>
  table([{ id: 'a', wields: ['club'], ...a }, { id: 'b', wields: ['club'], ...b }], options);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const global = (match: Match, path: string) => readState(match.registry, match.scenario, match.state, path);
const order = (match: Match) => signals(match, 'turn.start').map((s) => s.actor);

describe('Initiative', () => {
  it('is a Dexterity check, so a character adds its Dexterity modifier', () => {
    const match = two({}, {}, { initiative: [10, 4] });
    expect([fields(match, 'a').initiative, fields(match, 'b').initiative]).toEqual([12, 6]);
  });

  it('gives turns from highest to lowest, in the same order every round', () => {
    const match = two({}, {}, { initiative: [3, 17] });
    for (let i = 0; i < 4; i++) act(match, i % 2 === 0 ? 'b' : 'a', 'endTurn');
    expect(order(match).slice(0, 4)).toEqual(['b', 'a', 'b', 'a']);
  });

  it('gives identical monsters on a side one roll', () => {
    const wolf = { fields: { statBlock: ['wolf-stats'] }, side: 'pack' };
    const match = table([{ id: 'a', ...wolf }, { id: 'b', ...wolf }, { id: 'c' }], { blocks: [{ from: 'wolf-stats' }], initiative: [7, 12] });
    expect(fields(match, 'a').initiative).toBe(fields(match, 'b').initiative);
    expect(d20s(match)).toBe(2);
  });

  it('is rolled with Disadvantage by one caught unaware', () => {
    const match = two({}, { fields: { surprised: true } }, { initiative: [10, 18, 3] });
    expect(fields(match, 'b').initiative).toBe(5);
  });

  it('orders a tie by the choice of the GM and the players, then by Dexterity', () => {
    const match = two({}, { fields: { tieRank: 1 } }, { initiative: [10, 10] });
    expect(order(match)[0]).toBe('b');
    const quick = two({}, { fields: { ability: { str: 16, dex: 15, con: 12, int: 10, wis: 13, cha: 8 } } }, { initiative: [10, 10] });
    expect(order(quick)[0]).toBe('b');
  });

  it('may be a score of 10 plus the Dexterity modifier in place of a roll, 5 more or less with Advantage or Disadvantage', () => {
    const scores = [
      [{}, 12],
      [{ has: 'invisible' }, 17],
      [{ fields: { fixedInitiative: true, surprised: true } }, 7],
    ] as const;
    for (const [who, score] of scores) {
      const match = two({}, { ...who, fields: { fixedInitiative: true, ...('fields' in who ? who.fields : {}) } }, { initiative: [10] });
      expect([fields(match, 'b').initiative, d20s(match)]).toEqual([score, 1]);
    }
  });
});

describe('the round', () => {
  it('gives each participant one turn, and is 6 seconds', () => {
    const match = two();
    expect([global(match, 'game.round'), time(match)]).toEqual([1, 0]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([global(match, 'game.round'), time(match), order(match)]).toEqual([2, 6, ['a', 'b', 'a']]);
  });
});

describe('actions, Bonus Actions and Reactions', () => {
  const bonus = ['nimbleEscape', 'offHandAttack'];

  it('gives one action on a turn', () => {
    const match = two({}, {}, { rolls: [2] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(offers(match).filter((o) => ['attack', 'dash', 'disengage', 'dodge', 'ready'].includes(o))).toEqual([]);
  });

  it('has a Bonus Action only where something grants one, and one a turn', () => {
    const plain = two();
    expect(offers(plain).filter((o) => bonus.includes(o))).toEqual([]);
    const goblin = two({ fields: { nimbleEscape: true } });
    act(goblin, 'a', 'nimbleEscape');
    expect([fields(goblin, 'a').bonus, offers(goblin).includes('nimbleEscape')]).toEqual([0, false]);
  });

  it('lets the creature choose when on its turn to take a Bonus Action', () => {
    const match = two({ fields: { nimbleEscape: true } }, {}, { rolls: [2] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(offers(match)).toContain('nimbleEscape');
  });

  it('takes Bonus Actions from a creature that can take no actions', () => {
    const match = two({ fields: { nimbleEscape: true }, has: 'incapacitated' });
    expect(offers(match)).not.toContain('nimbleEscape');
    expect(offers(match)).not.toContain('attack');
  });

  it('takes a Reaction on another’s turn, after which that turn goes on', () => {
    const match = two({}, {}, { rolls: [2] });
    act(match, 'a', 'move', { mode: 'walk', to: { x: 0, y: 2, z: 0 } });
    expect(match.advance()!.seat).toBe('b');
    act(match, 'b', 'opportunityAttack', { target: 'a', weapon: 'club' });
    expect([fields(match, 'b').reaction, match.advance()!.seat, fields(match, 'a').pos.x]).toEqual([0, 'a', 0]);
    expect(fields(match, 'a').action).toBe(1);
  });
});

describe('a turn', () => {
  it('may be spent doing nothing', () => {
    const match = two();
    act(match, 'a', 'endTurn');
    expect([fields(match, 'a').action, fields(match, 'a').movement, match.advance()!.seat]).toEqual([1, 30, 'b']);
  });
});

describe('attacks', () => {
  it('are aimed at a creature within range, and a hit rolls its damage', () => {
    const match = two({}, {}, { rolls: [15, 4] });
    expect(targets(match, 'attack')).toEqual(['b']);
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(fields(match, 'b').hp).toBe(22 - 4 - 3);
  });

  it('can’t be aimed beyond a single range', () => {
    const space = { width: 30, height: 5, levels: 4 };
    for (const [x, reachable] of [[25, true], [26, false]] as const) {
      const match = table([{ id: 'a', at: [1, 2], knows: ['bolt'] }, { id: 'b', at: [x, 2] }], { space });
      expect(targets(match, 'cast').includes('b')).toBe(reachable);
    }
  });
});

describe('Dodge', () => {
  /** `b` dodges, and `a` attacks it with the dice given. */
  const dodged = (rolls: number[], b: Partial<Who> = {}) => {
    const match = two({}, b, { rolls, initiative: [1, 20] });
    act(match, 'b', 'dodge');
    act(match, 'b', 'endTurn');
    return match;
  };

  it('gives Disadvantage to attacks by those it sees, until its next turn', () => {
    const match = dodged([18, 2]);
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect([fields(match, 'b').hp, d20s(match)]).toEqual([22, 4]);
    act(match, 'a', 'endTurn');
    expect(fields(match, 'b').dodging).toBe(false);
  });

  it('gives Advantage on Dexterity saving throws', () => {
    const match = dodged([2, 18]);
    rule(match, 'b', 'askSave', { ability: 'dex', dc: 15 });
    rollSaves(match);
    expect(signals(match, 'save.rolled').at(-1)).toMatchObject({ saved: true });
  });

  it('is lost while Incapacitated or at Speed 0', () => {
    for (const condition of ['incapacitated', 'grappled', 'restrained']) {
      const match = dodged([]);
      inflict(match, 'b', condition, 'a');
      expect(value(match, 'b', 'dodgeActive')).toBe(false);
    }
  });

  it('is what a controlled mount may do at its rider’s word', () => {
    const match = table([
      { id: 'a', at: [1, 2], side: 'x', fields: { steering: true } },
      { id: 'horse', at: [1, 2], side: 'x', fields: { size: 'large', trained: true, mountable: true } },
      { id: 'z', at: [9, 2] },
    ], { links: [{ rel: 'rides', from: 'a', to: 'horse' }] });
    act(match, 'a', 'rideDodge');
    expect([fields(match, 'horse').dodging, fields(match, 'horse').action, fields(match, 'a').action]).toEqual([true, 0, 1]);
  });
});

describe('Ready', () => {
  const away = () => two({ at: [1, 2] }, { at: [4, 2] }, { rolls: [15, 4] });
  const ready = (match: Match, trigger: string, response: string) => act(match, 'a', 'ready', { trigger, response });

  it('waits for a trigger, and takes its action by Reaction', () => {
    const match = away();
    ready(match, 'approach', 'attack');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 2, z: 0 } });
    act(match, 'b', 'move', { mode: 'walk', to: { x: 2, y: 2, z: 0 } });
    expect(match.advance()!.seat).toBe('a');
    act(match, 'a', 'readyAttack', { target: 'b', weapon: 'club' });
    expect([fields(match, 'b').hp, fields(match, 'a').reaction, match.advance()!.seat]).toEqual([15, 0, 'b']);
  });

  it('may hold movement of up to its Speed instead', () => {
    const match = away();
    ready(match, 'approach', 'move');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 2, z: 0 } });
    act(match, 'b', 'move', { mode: 'walk', to: { x: 2, y: 2, z: 0 } });
    act(match, 'a', 'readyMove');
    expect(fields(match, 'a').movement).toBe(30);
    act(match, 'a', 'move', { mode: 'walk', to: { x: 0, y: 2, z: 0 } });
    // Leaving reach gives an Opportunity Attack, as any movement of its own does.
    act(match, 'b', 'holdReaction');
    act(match, 'a', 'endReadied');
    expect([fields(match, 'a').pos.x, fields(match, 'a').movement]).toEqual([0, 0]);
  });

  it('may be let pass, keeping the Reaction, and is gone at its next turn', () => {
    const match = away();
    ready(match, 'approach', 'attack');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 2, z: 0 } });
    act(match, 'b', 'move', { mode: 'walk', to: { x: 2, y: 2, z: 0 } });
    act(match, 'a', 'holdReaction');
    expect(fields(match, 'a').reaction).toBe(1);
    act(match, 'b', 'endTurn');
    expect(fields(match, 'a').readyOn).toBe('');
  });
});

describe('two things at once', () => {
  it('come in the order the one whose turn it is says', () => {
    for (const [first, rolls] of [['saveFirst', [20, 3]], ['burnFirst', [3, 20]]] as const) {
      const match = two({}, {}, { rolls: [...rolls] });
      rule(match, 'b', 'hurt', { amount: 22, damageType: 'slashing' });
      rule(match, 'b', 'ignite');
      act(match, 'a', 'endTurn');
      expect(match.request().options.map((o) => o.intent)).toEqual(['burnFirst', 'saveFirst']);
      act(match, 'b', first);
      // Saved first, the natural 20 brings it round and the flames burn a conscious creature. Burnt first, the flames are a
      // failure at 0 Hit Points and the natural 20 then ends it.
      expect([fields(match, 'b').hp > 0, fields(match, 'b').failures]).toEqual(first === 'saveFirst' ? [false, 0] : [true, 0]);
    }
  });
});

describe('the end of a fight', () => {
  const fight = () => {
    const match = new Running(registry, loadScenarioFile(registry, 'dnd-5e-2024', 'pack-ambush'), 1);
    match.advance();
    return match;
  };
  const sides = (match: Match, side: string) => Object.entries(match.state.entities)
    .filter(([, entity]) => entity.kind === 'creature' && entity.fields.side === side).map(([id]) => id);

  it('comes when a side is defeated, whether by surrender or by flight', () => {
    for (const intent of ['surrender', 'flee']) {
      const match = fight();
      for (const id of sides(match, 'monsters')) rule(match, id, intent);
      expect(match.outcome).toMatchObject({ result: 'win', winner: 'adventurers' });
    }
  });

  it('can come when both sides agree', () => {
    const match = fight();
    rule(match, 'worg', 'callTruce');
    expect(match.outcome).toMatchObject({ result: 'draw' });
  });
});
