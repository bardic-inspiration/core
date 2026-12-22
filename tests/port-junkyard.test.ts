// The junkyard port plays the rules format 3's junkyard does, and tells a machine what its brains want
// (docs/format.md "The staged project").

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, Match } from '../src/index.ts';
import { loadProject4, STAGED_DIR } from '../scripts/staged.ts';
import { lockstep, pairOf } from './ports.ts';

const pair = pairOf('junkyard');
const { registry } = loadProject4(join(STAGED_DIR, 'rulesets', 'junkyard'));

const PRIMITIVES: Record<string, [string, string]> = {
  generator: ['energy', 'source'], legs: ['motion', 'source'], gripper: ['matter', 'gate'],
  eye: ['signal', 'sensor'], brain: ['signal', 'gate'], striker: ['motion', 'gate'],
};
type Entity = { id: string; kind: string; fields: Record<string, unknown> };
const part = (id: string, job: string, on: string, fields: Record<string, unknown> = {}): Entity =>
  ({ id, kind: 'part', fields: { flow: PRIMITIVES[job][0], role: PRIMITIVES[job][1], on, ...fields } });
/** A machine that closes the loop, with a brain that wants what `drives` says. */
const robot = (id: string, seat: string, pos: [number, number], drives = { hoard: 1, build: 2, fight: 3 }): Entity[] => [
  { id, kind: 'machine', fields: { seat, pos, gauge: 2 } },
  part(`${id}-eye`, 'eye', id), part(`${id}-brain`, 'brain', id, { drives }), part(`${id}-legs`, 'legs', id, { rate: 2 }),
  part(`${id}-grip`, 'gripper', id), part(`${id}-panel`, 'generator', id),
];
const bench = (entities: Entity[], game: Record<string, unknown> = {}) => loadScenario(registry, {
  format: 4, scenario: { id: 'bench' }, ruleset: { id: 'junkyard', version: '0.5.0' },
  seats: { rust: {}, chrome: {}, yardmaster: { referee: true } },
  space: { width: 6, height: 6 }, game: { dropEvery: 0, ...game }, entities,
  end: [{ at: 'tick', when: 'game.tick > 20', outcome: { result: "'census'" } }],
});
const brains = (match: Match, id: string) => match.experience(id).reports.brain;
const idle = (match: Match) => {
  const decision = match.advance()!;
  match.submit(decision.options.findIndex((option) => option.intent === 'idle'));
  return decision;
};

describe('junkyard in format 4', () => {
  it('offers the same moves at every position, by what each is and not by where it falls in a list', () => {
    const taken: Record<string, number> = {};
    for (let seed = 1; seed <= 6; seed++) {
      const result = lockstep(pair, 'yard', seed, { avoid: 'idle', limit: 100, ignore: ['bot'] });
      expect(result.difference).toBeNull();
      expect(result.decisions).toBeGreaterThan(0);
      for (const [intent, count] of Object.entries(result.taken)) taken[intent] = (taken[intent] ?? 0) + count;
    }
    expect(Object.keys(taken)).toEqual(expect.arrayContaining(['move', 'attach', 'drop']));
  });

  it('puts the same dice to the same use: the same rolls, in the same order, and the same intents', () => {
    for (const seed of [1, 3]) {
      const { logs } = lockstep(pair, 'yard', seed, { avoid: 'idle', limit: 150, ignore: ['bot'] });
      const kinds = (log: typeof logs.was, type: string) => log.filter((event) => event.t === type);
      expect(kinds(logs.now, 'roll').map((event) => (event as any).value)).toEqual(kinds(logs.was, 'roll').map((event) => (event as any).value));
      expect(kinds(logs.now, 'intent').map((event) => (event as any).intent)).toEqual(kinds(logs.was, 'intent').map((event) => (event as any).intent));
    }
  });

  it('tells a machine what its working brains want, and takes it back when the brain goes', () => {
    const match = new Match(registry, bench([...robot('a', 'rust', [1, 1])]), 1);
    const request = (() => { match.advance(); return match.evidenceRequest(); })();
    expect(request.reports.brain).toEqual([{ key: 'a-brain', fields: { hoard: 1, build: 2, fight: 3 } }]);
    expect(request.reports.limit).toEqual([{ key: 'melt', fields: { meltAt: 5 } }]);
    // The brain's drives are the part's own: no public entity shows them.
    expect(JSON.stringify(request.entities)).not.toMatch(/drives|hoard/);

    const decision = match.advance()!;
    match.submit(decision.options.findIndex((option) => option.intent === 'drop' && option.params.part === 'a-brain'));
    match.advance();
    expect(brains(match, 'a')).toEqual([]);
  });

  it('tells the machine that gets a brain, and no other, and not a brain that is broken', () => {
    const entities = [
      ...robot('a', 'rust', [1, 1]),
      { id: 'b', kind: 'machine', fields: { seat: 'rust', pos: [2, 1], gauge: 2 } },
      part('b-eye', 'eye', 'b'), part('b-grip', 'gripper', 'b'), part('b-panel', 'generator', 'b'), part('b-legs', 'legs', 'b', { rate: 2 }),
      part('mind', 'brain', 'b', { broken: true, drives: { hoard: 3, build: 0, fight: 0 } }),
    ];
    const match = new Match(registry, bench(entities), 1);
    const decision = match.advance()!;
    expect(decision.seat).toBe('rust');
    expect(brains(match, 'a')).toHaveLength(1);
    expect(brains(match, 'b')).toEqual([]);
    match.submit(decision.options.findIndex((option) => option.intent === 'attach' && option.params.part === 'a-brain' && option.params.onto === 'b'));
    match.advance();
    expect(brains(match, 'a')).toEqual([]);
    expect(brains(match, 'b')).toEqual([{ key: 'a-brain', fields: { hoard: 1, build: 2, fight: 3 } }]);
  });

  it('ends each tick by moving the clock on, checking the machines and asking the scenario to stop, with no machine acting', () => {
    const match = new Match(registry, loadScenario(registry, {
      format: 4, scenario: { id: 'empty' }, ruleset: { id: 'junkyard', version: '0.5.0' },
      seats: { rust: {} }, space: { width: 4, height: 4 }, game: { dropEvery: 0 },
      end: [{ at: 'tick', when: 'game.tick > 3', outcome: { result: "'census'", tick: 'game.tick' } }],
    }), 1);
    expect(match.advance()).toBeNull();
    expect(match.state.ended).toEqual({ result: 'census', tick: 4 });
    expect(match.log.filter((event) => event.t === 'global' && event.field === 'tick').map((event) => (event as any).value)).toEqual([1, 2, 3, 4]);
  });

  it('keeps a machine\'s turn private: another seat never receives its brain report', () => {
    const match = new Match(registry, bench([...robot('a', 'rust', [1, 1]), ...robot('c', 'chrome', [4, 4], { hoard: 0, build: 0, fight: 3 })]), 1);
    match.advance();
    expect(brains(match, 'a')).toEqual([{ key: 'a-brain', fields: { hoard: 1, build: 2, fight: 3 } }]);
    expect(brains(match, 'c')).toEqual([{ key: 'c-brain', fields: { hoard: 0, build: 0, fight: 3 } }]);
    idle(match);
  });
});
