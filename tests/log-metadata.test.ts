import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  compile, FORMAT_VERSION, hashLog, hashMap, hashScenario, loadScenario, Match, RandomSeat, replay, RuleError,
  type GameEvent, type SpaceMap,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { readProject } from '../src/node.ts';

// The core that is running: this one, unless a test sets another. A release `x.0.0` has no older core of its major.
const running = vi.hoisted(() => ({ core: undefined as string | undefined }));
vi.mock('../src/version.ts', async (original) => {
  const { CORE_VERSION } = await original<typeof import('../src/version.ts')>();
  return { get CORE_VERSION() { return running.core ?? CORE_VERSION; } };
});
afterEach(() => { running.core = undefined; });

const pkgVersion = (JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as { version: string }).version;

const makeRuleset = (overrides: { id?: string; version?: string; withSpace?: boolean } = {}) => ({
  format: FORMAT_VERSION,
  ruleset: { id: overrides.id ?? 'meta-test', version: overrides.version ?? '1.2.0' },
  open: ['intents'],
  ...(overrides.withSpace ? {
    space: {
      grid: 'square',
      adjacency: 4,
      corners: 'open',
      unit: 1,
      layers: { terrain: { type: 'string', default: 'open' } },
    },
  } : {}),
  globals: {
    turn: { type: 'int', default: 0 },
  },
  kinds: {
    unit: {
      agent: { seat: 'seat' },
      fields: {
        seat: 'seat',
        hp: { type: 'int', default: 10 },
      },
    },
  },
  intents: {
    tick: {
      actor: 'unit',
      effects: [{ set: { 'game.turn': 'game.turn + 1' } }],
    },
  },
  flow: [
    { prompt: { agent: 'all.unit.first()', offer: ['tick'] } },
    { prompt: { agent: 'all.unit.first()', offer: ['tick'] } },
  ],
});

const makeExtension = (id: string, version: string, baseVersion = '1.0.0') => ({
  format: FORMAT_VERSION,
  extension: { id, version },
  extends: { id: 'meta-test', version: baseVersion },
  intents: {
    [`extra_${id}`]: {
      actor: 'unit',
      effects: [{ set: { 'game.turn': 'game.turn + 2' } }],
    },
  },
});

const makeScenario = (overrides: {
  rulesetId?: string;
  rulesetVersion?: string;
  withSpace?: boolean;
  width?: number;
  hp?: number;
  maxDecisions?: number;
} = {}) => ({
  format: FORMAT_VERSION,
  scenario: { id: 's1' },
  ruleset: { id: overrides.rulesetId ?? 'meta-test', version: overrides.rulesetVersion ?? '1.0.0' },
  seats: { a: {} },
  ...(overrides.withSpace ? { space: { width: overrides.width ?? 3, height: 3 } } : {}),
  entities: [{ id: 'u1', kind: 'unit', fields: { seat: 'a', hp: overrides.hp ?? 10 } }],
  end: [{ when: 'game.turn >= 2', outcome: { winner: '"a"' } }],
  limits: { maxDecisions: overrides.maxDecisions ?? 100 },
});

function expectDiverged(fn: () => unknown): RuleError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    expect((error as RuleError).code).toBe('diverged');
    return error as RuleError;
  }
  throw new Error('expected RuleError("diverged")');
}

describe('canonical hashing (hashMap, hashScenario)', () => {
  it('hashMap returns 8 hex digits and is invariant to key order and undefined keys', () => {
    const mapA: SpaceMap = {
      grid: 'square',
      adjacency: 4,
      corners: 'open',
      unit: 1,
      width: 2,
      height: 2,
      defaults: { terrain: 'open', cost: 1 },
      cells: [{ x: 0, y: 0, values: { terrain: 'wall', cost: 2 } }],
      blocksMove: [{ x: 0, y: 0 }],
      blocksSight: [],
      places: { start: { x: 1, y: 1, width: undefined } },
    };
    const mapB: SpaceMap = {
      places: { start: { y: 1, x: 1 } },
      blocksSight: [],
      blocksMove: [{ y: 0, x: 0 }],
      cells: [{ values: { cost: 2, terrain: 'wall' }, y: 0, x: 0 }],
      defaults: { cost: 1, terrain: 'open' },
      height: 2,
      width: 2,
      unit: 1,
      corners: 'open',
      adjacency: 4,
      grid: 'square',
    };
    const hA = hashMap(mapA);
    const hB = hashMap(mapB);
    expect(hA).toMatch(/^[0-9a-f]{8}$/);
    expect(hA).toBe(hB);

    const mapC: SpaceMap = { ...mapA, width: 3 };
    expect(hashMap(mapC)).not.toBe(hA);
  });

  it('INV-3: reordering scenario keys preserves seat order, identity and play', () => {
    const project = readProject('rulesets/checkers');
    const registry = compile({ kit: standardKit, base: project.ruleset });
    const doc = project.scenarios.standard as { seats: Record<string, unknown> };
    const reversed = { ...doc, seats: Object.fromEntries(Object.entries(doc.seats).reverse()) };
    const original = loadScenario(registry, doc, { maps: project.maps });
    const reordered = loadScenario(registry, reversed, { maps: project.maps });
    expect(hashScenario(reordered)).toBe(hashScenario(original));
    const match = new Match(registry, original, 1);
    expect(match.advance()!.seat).toBe('red');
    expect(new Match(registry, reordered, 1).advance()).toEqual(match.advance());
    expect(replay(registry, reordered, match.log).log).toEqual(match.log);
  });

  it('orders variable seats by code unit independently of scenario key order', () => {
    const reg = compile({ base: makeRuleset() });
    const scenario = loadScenario(reg, { ...makeScenario(), seats: { b: {}, a: {}, aZ: {} } });
    expect(scenario.world.seats).toEqual(['a', 'aZ', 'b']);
  });

  it('hashScenario returns 8 hex digits, reflects resolved scenario, and excludes the map', () => {
    const reg = compile({ base: makeRuleset({ withSpace: true }) });
    const s1 = loadScenario(reg, makeScenario({ withSpace: true, width: 3 }));
    const s2 = loadScenario(reg, makeScenario({ withSpace: true, width: 4 }));
    const s3 = loadScenario(reg, makeScenario({ withSpace: true, width: 3, hp: 12 }));
    const s4 = loadScenario(reg, makeScenario({ withSpace: true, width: 3, maxDecisions: 50 }));

    expect(hashScenario(s1)).toMatch(/^[0-9a-f]{8}$/);
    expect(hashScenario(s1)).toBe(hashScenario(s2));
    expect(hashMap(s1.map!)).not.toBe(hashMap(s2.map!));
    expect(hashScenario(s1)).not.toBe(hashScenario(s3));
    expect(hashScenario(s1)).not.toBe(hashScenario(s4));
  });
});

describe('log[0] metadata and hashLog', () => {
  it('records core, format, ruleset, extensions, mapHash, and scenarioHash on entry 0', () => {
    const reg = compile({
      base: makeRuleset({ withSpace: true }),
      extensions: [makeExtension('ext1', '1.3.0')],
    });
    const scenario = loadScenario(reg, makeScenario({ withSpace: true }));
    const match = new Match(reg, scenario, 'seed-1');
    const first = match.log[0];
    expect(first.t).toBe('seed');
    if (first.t !== 'seed') throw new Error('expected seed');
    expect(first.core).toBe(pkgVersion);
    expect(first.format).toBe(FORMAT_VERSION);
    expect(first.ruleset).toEqual({ id: 'meta-test', version: '1.2.0' });
    expect(first.extensions).toEqual([{ id: 'ext1', version: '1.3.0' }]);
    expect(first.mapHash).toBe(hashMap(scenario.map!));
    expect(first.scenarioHash).toBe(hashScenario(scenario));
  });

  it('records mapHash: null when the ruleset has no space', () => {
    const reg = compile({ base: makeRuleset({ withSpace: false }) });
    const scenario = loadScenario(reg, makeScenario({ withSpace: false }));
    const match = new Match(reg, scenario, 'seed-2');
    const first = match.log[0];
    if (first.t !== 'seed') throw new Error('expected seed');
    expect(first.mapHash).toBeNull();
    expect(first.extensions).toEqual([]);
  });

  it('hashLog excludes log[0].core', () => {
    const reg = compile({ base: makeRuleset() });
    const scenario = loadScenario(reg, makeScenario());
    const match = new Match(reg, scenario, 'seed-3');
    match.run({ a: new RandomSeat() });

    const originalHash = hashLog(match.log);
    const modified = structuredClone(match.log);
    if (modified[0].t === 'seed') modified[0].core = '9.9.9';
    expect(hashLog(modified)).toBe(originalHash);

    const otherModified = structuredClone(match.log);
    if (otherModified[0].t === 'seed') otherModified[0].scenarioHash = '00000000';
    expect(hashLog(otherModified)).not.toBe(originalHash);
  });
});

describe('replay compatibility checks', () => {
  it('refuses incompatible log[0] fields up front and names every differing field', () => {
    const reg = compile({
      base: makeRuleset({ withSpace: true, version: '1.2.0' }),
      extensions: [makeExtension('ext1', '1.2.0')],
    });
    const scenario = loadScenario(reg, makeScenario({ withSpace: true }));
    const match = new Match(reg, scenario, 'seed-4');
    match.run({ a: new RandomSeat() });

    const tamper = (patch: Partial<Extract<GameEvent, { t: 'seed' }>>) => {
      const log = structuredClone(match.log);
      Object.assign(log[0], patch);
      return log;
    };

    expect(expectDiverged(() => replay(reg, scenario, tamper({ format: 2 }))).message).toContain('format');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ core: '99.0.0' }))).message).toContain('core');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ ruleset: { id: 'other', version: '1.2.0' } }))).message).toContain('ruleset.id');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ ruleset: { id: 'meta-test', version: '2.0.0' } }))).message).toContain('ruleset.version');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ ruleset: { id: 'meta-test', version: '1.3.0' } }))).message).toContain('ruleset.version');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ extensions: [] }))).message).toContain('extensions');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ extensions: [{ id: 'ext1', version: '2.0.0' }] }))).message).toContain('ext1');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ mapHash: 'deadbeef' }))).message).toContain('mapHash');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ scenarioHash: 'deadbeef' }))).message).toContain('scenarioHash');

    // Multiple mismatches are all named in one error.
    const multi = expectDiverged(() => replay(reg, scenario, tamper({
      format: 2,
      mapHash: 'deadbeef',
      scenarioHash: 'cafebabe',
    })));
    expect(multi.message).toContain('format');
    expect(multi.message).toContain('mapHash');
    expect(multi.message).toContain('scenarioHash');
  });

  it('replays a log from an older compatible core, ruleset, or extension of the same major', () => {
    running.core = '1.2.0';
    const reg = compile({
      base: makeRuleset({ version: '1.2.0' }),
      extensions: [makeExtension('ext1', '1.2.0')],
    });
    const scenario = loadScenario(reg, makeScenario());
    const match = new Match(reg, scenario, 'seed-5');
    match.run({ a: new RandomSeat() });

    const older = structuredClone(match.log);
    if (older[0].t === 'seed') {
      older[0].core = '1.0.0';
      older[0].ruleset = { id: 'meta-test', version: '1.1.0' };
      older[0].extensions = [{ id: 'ext1', version: '1.0.0' }];
    }

    const replayed = replay(reg, scenario, older);
    expect(replayed.state).toEqual(match.state);
  });

  it('names differing version fields if a compatible older log diverges mid-match', () => {
    running.core = '1.2.0';
    const reg = compile({
      base: makeRuleset({ version: '1.2.0' }),
      extensions: [makeExtension('ext1', '1.2.0')],
    });
    const scenario = loadScenario(reg, makeScenario());
    const match = new Match(reg, scenario, 'seed-6');
    match.run({ a: new RandomSeat() });

    const older = structuredClone(match.log);
    if (older[0].t === 'seed') {
      older[0].core = '1.0.0';
      older[0].ruleset = { id: 'meta-test', version: '1.1.0' };
      older[0].extensions = [{ id: 'ext1', version: '1.0.0' }];
    }
    // Cause a mid-match divergence by altering a later global write.
    const globalIdx = older.findIndex((e, i) => i > 0 && e.t === 'global');
    expect(globalIdx).toBeGreaterThan(0);
    if (older[globalIdx].t === 'global') older[globalIdx].value = 999;

    const err = expectDiverged(() => replay(reg, scenario, older));
    expect(err.message).toContain('core (log has 1.0.0, running 1.2.0)');
    expect(err.message).toContain('ruleset.version');
    expect(err.message).toContain('ext1');
  });

  it('replays a shipped ruleset match cleanly', () => {
    const docs = readProject(fileURLToPath(new URL('../rulesets/checkers', import.meta.url)));
    const reg = compile({ kit: standardKit, base: docs.ruleset });
    const scenario = loadScenario(reg, Object.values(docs.scenarios)[0], { maps: docs.maps });
    const match = new Match(reg, scenario, 'checkers-meta');
    match.run({ red: new RandomSeat(), black: new RandomSeat() });
    const replayed = replay(reg, scenario, match.log);
    expect(replayed.log).toEqual(match.log);
  });

  it('refuses malformed extensions, extra-segment versions, and non-string seed with RuleError(diverged)', () => {
    const reg = compile({ base: makeRuleset({ version: '1.2.0' }) });
    const scenario = loadScenario(reg, makeScenario());
    const match = new Match(reg, scenario, '1');
    match.run({ a: new RandomSeat() });

    const tamper = (patch: Record<string, unknown>) => {
      const log = structuredClone(match.log);
      Object.assign(log[0], patch);
      return log;
    };

    expect(expectDiverged(() => replay(reg, scenario, tamper({ extensions: undefined }))).message).toContain('extensions');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ extensions: [null] }))).message).toContain('extensions');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ core: `${pkgVersion}.9` }))).message).toContain('core');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ ruleset: { id: 'meta-test', version: ' 1.2.0 ' } }))).message).toContain('ruleset.version');
    expect(expectDiverged(() => replay(reg, scenario, tamper({ seed: 1 }))).message).toContain('seed');
  });

  it('checks snapshot-past-until and cause presence', () => {
    const reg = compile({ base: makeRuleset() });
    const scenario = loadScenario(reg, makeScenario());
    const match = new Match(reg, scenario, 'seed-ig');
    match.advance();
    match.submit(0);
    match.advance();
    const snap = match.snapshot();
    match.run({ a: new RandomSeat() });

    expectDiverged(() => replay(reg, scenario, match.log, { from: snap, until: 1 }));

    const tampered = structuredClone(match.log);
    const writeIdx = tampered.findIndex((e) => e.cause !== undefined);
    expect(writeIdx).toBeGreaterThan(0);
    delete tampered[writeIdx].cause;
    expectDiverged(() => replay(reg, scenario, tampered));
  });

  it('hashLog and replay are invariant to object key insertion order', () => {
    const reverseKeys = (value: unknown): unknown => {
      if (value === null || typeof value !== 'object') return value;
      if (Array.isArray(value)) return value.map(reverseKeys);
      const entries = Object.entries(value as Record<string, unknown>).reverse();
      return Object.fromEntries(entries.map(([k, v]) => [k, reverseKeys(v)]));
    };

    const docs = readProject(fileURLToPath(new URL('../rulesets/checkers', import.meta.url)));
    const reg = compile({ kit: standardKit, base: docs.ruleset });
    const scenario = loadScenario(reg, Object.values(docs.scenarios)[0], { maps: docs.maps });
    const match = new Match(reg, scenario, 'key-order-test');
    match.run({ red: new RandomSeat(), black: new RandomSeat() });

    const reordered = reverseKeys(match.log) as GameEvent[];
    expect(hashLog(reordered)).toBe(hashLog(match.log));

    const replayed = replay(reg, scenario, reordered);
    expect(replayed.log).toEqual(match.log);
    expect(replayed.state).toEqual(match.state);
  });
});
