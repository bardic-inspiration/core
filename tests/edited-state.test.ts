// An expression asked of a state that its caller edits in place answers for the state as it is now. A match's own states
// never change, so what was worked out on one is kept (tests/functions.test.ts "what a function gave before").

import { describe, expect, it } from 'vitest';
import { compileExpression, loadScenario, Match, type State } from '../src/index.ts';
import { compileWith } from './helpers.ts';

const registry = compileWith({
  format: 4, ruleset: { id: 'edits', version: '1.0.0' },
  space: {
    grid: 'square', adjacency: 8, corners: 'open', unit: 5,
    layers: { wall: { type: 'bool', default: false, mutable: true } },
    blocksMove: 'cell.wall',
    paths: { walk: { cost: '5', passable: '!all.pawn.exists(p, p.pos == to)' } },
  },
  functions: { closed: { params: { at: 'cell' }, type: 'bool', value: 'cellAt(at).wall' }, count: { params: { n: 'int' }, type: 'int', value: 'all.pawn.size() + n' } },
  kinds: { pawn: { agent: { seat: 'owner' }, fields: { owner: 'seat', pos: 'cell' } } },
  reports: { word: { fields: { text: 'string' } } },
  intents: { wait: { actor: 'pawn', effects: [] } },
  flow: [
    { each: 'p', in: 'all.pawn', do: [{ observe: { to: 'p', report: 'word', key: "'k'", with: { text: "'old'" } } }] },
    { at: 'cell(0, 4)', set: { wall: 'true' } },
    { prompt: { agent: 'all.pawn[0]', offer: ['wait'] } },
  ],
});
const scenario = loadScenario(registry, {
  format: 4, scenario: { id: 'one' }, ruleset: { id: 'edits', version: '1.0.0' }, seats: { a: {} }, space: { width: 3, height: 5, cells: [{ at: [0, 1], wall: true }, { at: [2, 1], wall: true }] },
  entities: [{ id: 'one', kind: 'pawn', fields: { owner: 'a', pos: [0, 0] } }, { id: 'two', kind: 'pawn', fields: { owner: 'a', pos: [2, 4] } }],
  end: [{ when: 'false', outcome: {} }],
});
const match = new Match(registry, scenario, 1);
match.advance();

/** What `source` gives on a copy, asked before and after each of `edits`, in place. */
const asked = (source: string, ...edits: ((state: any) => void)[]): unknown[] => {
  const expression = compileExpression(registry, source);
  const state = structuredClone(match.state) as State;
  return [() => {}, ...edits].map((edit) => { edit(state); return expression.evaluate(state, scenario); });
};

describe('an expression asked of a state edited in place', () => {
  it('follows a creature that moves into the way, and one that is added', () => {
    expect(asked("pathCost('walk', cell(1, 0), cell(1, 2))", (s) => { s.entities.two.fields.pos = { x: 1, y: 1 }; })).toEqual([10, -1]);
    expect(asked('count(1)', (s) => { s.entities.three = { kind: 'pawn', fields: { owner: 'a', pos: { x: 1, y: 4 } } }; })).toEqual([3, 4]);
  });

  it('follows the ground, in a cell play has written and in one it has not', () => {
    const wall = (at: string, wall: boolean) => (s: any) => { s.ground[at] = { ...s.ground[at], wall }; };
    const within = (at: string, wall: boolean) => (s: any) => { s.ground[at].wall = wall; };
    for (const source of ['closed(cell(1, 1))', 'cellAt(cell(1, 1)).wall', '!inBounds(cell(1, 1))']) {
      expect(asked(source, wall('1,1', true), within('1,1', false), (s) => { delete s.ground['1,1']; }), source).toEqual([false, true, false, false]);
    }
    expect(asked('cellAt(cell(0, 4)).wall', within('0,4', false))).toEqual([true, false]);
  });

  it('follows what an agent recalls', () => {
    const source = 'recallOf(all.pawn[0]).word[0].fields.text';
    expect(asked(source, (s) => { s.experience.one.word.k.current.fields.text = 'new'; s.experience.one.word.k.base = { text: 'new' }; })).toEqual(['old', 'new']);
  });

  it('changes nothing in the state, and keeps what it found on one that never changes', () => {
    const state = structuredClone(match.state);
    compileExpression(registry, 'closed(cell(1, 1))').evaluate(state, scenario);
    expect(state).toEqual(match.state);
    expect(compileExpression(registry, 'closed(cell(0, 4))').evaluate(match.state, scenario)).toBe(true);
  });
});
