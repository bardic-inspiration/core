// A step that something bars: it costs feet, whoever met it or can see it is told where it is, and the shipped
// behaviors go round it (SRD 5.2: Tiny Hut, Wind Wall, Tsunami). No match tries one step for ever.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { captureDecision } from './experience.ts';
import { behaviorsFor, rollSaves } from './helpers.ts';
import { act, fields, passTurn, spellEntities, value } from './dnd-spells-5.ts';
import { registry, table, type Who } from './dnd-table.ts';

const cell = (x: number, y = 4, z = 0) => ({ x, y, z });
const space = { width: 24, height: 9, levels: 4 };
const hunter = () => behaviorsFor(registry).byName.get('hunter')!;
const told = (match: Match): any[] => (match.request().reports as Record<string, any[]>).barred ?? [];
/** The steps offered that the hunter would take. */
const steps = (match: Match) => {
  const { request, scores } = captureDecision(match, hunter()) as any;
  return request.options.flatMap((o: any, i: number) => (o.intent === 'move' && scores[i] > 0 ? [o.params.to as { x: number; y: number; z: number }] : []));
};
const driver = (match: Match) => {
  rollSaves(match);
  expect(match.advance()!.agent).toBe('b');
};

/** `a` raises a hut around itself in the west, and ends its turn. `b` stands `at`. */
function hut(at: [number, number], b: Partial<Who> = {}): Match {
  const match = table([
    { id: 'a', side: 'red', at: [3, 4], knows: ['tiny-hut'], fields: { castsAs: 5, noMaterial: true } },
    { id: 'b', side: 'blue', at, ...b },
  ], { initiative: [20, 1], entities: spellEntities(['tiny-hut']), space });
  act(match, 'a', 'beginCast', { spell: 'tiny-hut', rite: false });
  for (let i = 0; i < 9; i++) {
    passTurn(match, 'a');
    passTurn(match, 'b');
    act(match, 'a', 'keepCasting', {});
  }
  passTurn(match, 'a');
  passTurn(match, 'b');
  act(match, 'a', 'raiseHut', { spell: 'tiny-hut' });
  passTurn(match, 'a');
  return match;
}

/** `a` raises a wind wall along x = 6, and ends its turn. `b` is a small creature in the air beside it. */
function wind(b: Partial<Who['fields']> = {}): Match {
  const match = table([
    { id: 'a', side: 'red', at: [1, 4], knows: ['wind-wall'], fields: { castsAs: 5, noMaterial: true } },
    { id: 'b', side: 'blue', at: [7, 4, 1], fields: { size: 'small', flySpeed: 30, hold: 'flying', ...b } },
  ], { initiative: [20, 1], entities: spellEntities(['wind-wall']), space });
  act(match, 'a', 'castWall', { spell: 'wind-wall', at: cell(6), up: 0 });
  act(match, 'a', 'runWall', { run: 'south' });
  passTurn(match, 'a');
  return match;
}

describe('a Tiny Hut', () => {
  it('is told to one that sees it, and the hunter does not step into it', () => {
    const match = hut([6, 4]);
    driver(match);
    expect(told(match).flatMap((r) => r.fields.cells)).toContainEqual(cell(5));
    expect(steps(match)).not.toContainEqual(cell(5));
  });

  it('costs 5 feet to step into, and is told to one that could not see it', () => {
    const match = hut([6, 4], { has: 'blinded' });
    driver(match);
    expect(told(match)).toEqual([]);
    act(match, 'b', 'move', { mode: 'walk', to: cell(5) });
    expect([fields(match, 'b').pos.x, value(match, 'b', 'movement')]).toEqual([6, 25]);
    expect(told(match).flatMap((r) => r.fields.cells)).toContainEqual(cell(5));
    expect(steps(match)).not.toContainEqual(cell(5));
  });

  it('is forgotten once it ends', () => {
    const match = hut([6, 4]);
    driver(match);
    passTurn(match, 'b');
    act(match, 'a', 'dismiss');
    passTurn(match, 'a');
    driver(match);
    expect([told(match), fields(match, 'b').bars]).toEqual([[], []]);
  });
});

describe('a Wind Wall', () => {
  it('is told to a small flyer, and the hunter does not fly into it', () => {
    const match = wind();
    driver(match);
    expect(told(match).flatMap((r) => r.fields.cells)).toContainEqual(cell(6, 4, 1));
    expect(steps(match).filter((to: { x: number }) => to.x === 6)).toEqual([]);
  });

  it('costs 5 feet to fly into', () => {
    const match = wind();
    act(match, 'b', 'move', { mode: 'fly', to: cell(6, 4, 1) });
    expect([fields(match, 'b').pos.x, value(match, 'b', 'movement')]).toEqual([7, 25]);
  });

  it('is nothing to one it does not stop', () => {
    const match = wind({ size: 'medium' });
    driver(match);
    expect(told(match)).toEqual([]);
  });
});
