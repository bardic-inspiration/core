// What the format 4 runtime does with input written for an earlier format, and with input it can read: one test for
// each row of the table in docs/format.md "Older inputs", at the public entry
// points. The older documents, log and snapshot are kept under tests/fixtures/format3/, written by the last build that read format 3.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  compile, compileBehaviors, fold, fork, loadMap, loadScenario, Match, RandomSeat, replay, RuleError, summarize,
  type GameEvent, type Snapshot,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { otherFormat } from './helpers.ts';

const recorded = <T>(name: string): T => JSON.parse(readFileSync(new URL(`./fixtures/format3/${name}.json`, import.meta.url), 'utf8')) as T;

/** The ruleset of tests/fixtures/format3, as format 4 writes it, so that only the format of what is read differs. */
const ruleset = (): any => ({
  format: 4,
  ruleset: { id: 'other', version: '1.0.0' },
  open: ['globals.+'],
  space: { grid: 'square', width: 2, height: 2 },
  globals: { turns: { type: 'int', default: 0 } },
  kinds: { token: { agent: { seat: 'owner' }, fields: { owner: 'seat' } } },
  intents: { pass: { actor: 'token', effects: [{ set: { 'game.turns': 'game.turns + 1' } }] } },
  flow: [{ while: 'true', do: [{ each: 't', in: 'all.token', do: [{ prompt: { agent: 't', offer: ['pass'] } }] }] }],
});
const registry = compile({ kit: standardKit, base: ruleset() });
const scenario = () => loadScenario(registry, {
  format: 4, scenario: { id: 'one' }, ruleset: { id: 'other', version: '1.0.0' }, seats: { a: {} },
  entities: [{ id: 't1', kind: 'token', fields: { owner: 'a' } }],
  end: [{ when: 'game.turns >= 3', outcome: { result: "'done'" } }],
});

/** An error the call raises, or undefined. */
const raised = (run: () => unknown): unknown => {
  try { run(); } catch (error) { return error; }
  return undefined;
};
const diverged = (run: () => unknown, message: RegExp): void => {
  const error = raised(run);
  expect(error).toBeInstanceOf(RuleError);
  expect((error as RuleError).code).toBe('diverged');
  expect((error as RuleError).message).toMatch(message);
};

describe('an older ruleset, extension, behavior, kit, scenario or map', () => {
  const received = /expected format 4, received format 3/;
  const base = (): any => ruleset();

  it('is refused at document validation with the received format, for each kind of document', () => {
    const message = (run: () => unknown): string => (raised(run) as Error | undefined)?.message ?? '';
    expect(message(() => compile({ kit: standardKit, base: otherFormat('ruleset') }))).toMatch(received);
    expect(message(() => compile({ kit: standardKit, base: base(), extensions: [otherFormat('extension')] }))).toMatch(received);
    expect(message(() => compile({ kit: otherFormat('kit'), base: base() }))).toMatch(received);
    expect(message(() => compileBehaviors(registry, [otherFormat('behaviors')]))).toMatch(received);
    expect(message(() => loadMap(registry, otherFormat('map')))).toMatch(received);
    expect(message(() => loadScenario(registry, otherFormat('scenario')))).toMatch(received);
  });

  it('is refused before anything in it is resolved: a name that does not exist is not reported', () => {
    const doc = otherFormat('ruleset');
    doc.flow = [{ prompt: { agent: 'nobody', offer: ['nothing'] } }];
    const message = (raised(() => compile({ kit: standardKit, base: doc })) as Error).message;
    expect(message).toMatch(received);
    expect(message).not.toMatch(/nothing/);
  });
});

describe('an older log in replay, fork, a nonempty fold or a summary', () => {
  const log = recorded<GameEvent[]>('log');
  /** The log with a later entry no rules could make sense of: what is read first decides what is said. */
  const spoiled = (): GameEvent[] => log.map((entry, at) => (at === 2 ? ({ ...entry, t: 'nonsense' } as unknown as GameEvent) : entry));

  it('is a format 3 log, from an unreleased build whose seed entry says core 1.1.1', () => {
    expect(log[0]).toMatchObject({ t: 'seed', format: 3, core: '1.1.1' });
  });

  it('raises diverged at the seed in replay, before a later entry is processed', () => {
    diverged(() => replay(registry, scenario(), log), /differs at entry 0.*format \(log has 3, running 4\)/);
    diverged(() => replay(registry, scenario(), spoiled()), /differs at entry 0.*format \(log has 3, running 4\)/);
  });

  it('raises diverged at the seed in fork', () => {
    const decision = log.find((entry) => entry.t === 'intent')!;
    diverged(() => fork(registry, scenario(), log, decision.seq), /differs at entry 0.*format \(log has 3, running 4\)/);
  });

  it('raises diverged at the seed in a nonempty fold, and folds the empty log to the start', () => {
    diverged(() => fold(log), /differs at entry 0.*format 3/);
    diverged(() => fold(spoiled()), /differs at entry 0.*format 3/);
    expect(fold([]).entities).toEqual({});
  });

  it('raises diverged at the seed in a summary', () => {
    diverged(() => summarize(registry, scenario(), log), /differs at entry 0.*format 3/);
  });
});

describe('an older or unversioned snapshot', () => {
  const old = recorded<Snapshot>('snapshot');
  const current = (): Snapshot => {
    const match = new Match(registry, scenario(), 1);
    match.advance();
    return JSON.parse(JSON.stringify(match.snapshot()));
  };

  it('is a format 3 snapshot, which holds no format', () => {
    expect(old).not.toHaveProperty('format');
    expect(old.log[0]).toMatchObject({ t: 'seed', format: 3 });
  });

  it('is refused by restore before a frame is executed or a draw applied', () => {
    diverged(() => Match.restore(registry, scenario(), old), /not a format 4 snapshot: it has no format, expected format 4/);
    diverged(() => Match.restore(registry, scenario(), { ...current(), format: 3 as never }), /not a format 4 snapshot: it has format 3/);
    // A draw that is waiting is not applied: the refusal comes first.
    diverged(() => Match.restore(registry, scenario(), { ...old, drawn: 123 }), /not a format 4 snapshot/);
  });

  it('is refused as `from` in replay and in fork, by a log of its own format or another', () => {
    const match = new Match(registry, scenario(), 1);
    match.run({ a: new RandomSeat() });
    diverged(() => replay(registry, scenario(), match.log, { from: old }), /not a format 4 snapshot/);
    const decision = match.log.find((entry) => entry.t === 'intent')!;
    diverged(() => fork(registry, scenario(), match.log, decision.seq, { from: old }), /not a format 4 snapshot/);
    const unversioned = current() as Partial<Snapshot>;
    delete unversioned.format;
    diverged(() => Match.restore(registry, scenario(), unversioned as Snapshot), /it has no format/);
  });
});

describe('a current compatible input', () => {
  it('loads, plays, folds, replays, forks and resumes normally', () => {
    const match = new Match(registry, scenario(), 1);
    match.advance();
    const saved = JSON.parse(JSON.stringify(match.snapshot())) as Snapshot;
    const { log } = match.run({ a: new RandomSeat() });
    expect(log[0]).toMatchObject({ t: 'seed', format: 4 });
    expect(fold(log)).toEqual(match.state);
    expect(summarize(registry, scenario(), log, { a: 'random' }).outcome).toEqual({ result: 'done' });
    expect(replay(registry, scenario(), log).log).toEqual(log);
    expect(replay(registry, scenario(), log, { from: saved }).log).toEqual(log);
    const decision = log.find((entry) => entry.t === 'intent')!;
    expect(fork(registry, scenario(), log, decision.seq).log).toEqual(log.slice(0, decision.seq));
    const resumed = Match.restore(registry, scenario(), saved);
    expect(resumed.run({ a: new RandomSeat() }).log).toEqual(log);
  });
});
