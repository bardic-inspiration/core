// Node entry (`src/node.ts`): reading YAML and projects from any path on disk,
// and parallel batch simulation across worker threads matching serial `simulate`.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stringify } from 'yaml';
import { afterEach, describe, expect, it } from 'vitest';
import { CompileError, createGridHost, loadScenario, RandomSeat, simulate, type DriverSpec, type SimulateOptions, type SpaceMap, compile } from '../src/index.ts';
import { loadProject, readProject, readYaml, simulateInWorkers } from '../src/node.ts';
import { tiny, tinyBehaviors, tinyScenario } from './helpers.ts';
import { unplaced } from './dnd-places.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const rulesetDir = (name: string) => join(repoRoot, 'rulesets', name);

const tempDirs: string[] = [];
function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('readYaml, readProject, and loadProject', () => {
  it('readYaml parses a YAML file from any path on disk', () => {
    const dir = makeTempDir('core-yaml-');
    const file = join(dir, 'sample.yaml');
    writeFileSync(file, 'hello: world\ncount: 3\n', 'utf8');
    expect(readYaml(file)).toEqual({ hello: 'world', count: 3 });
  });

  it('readProject reads ruleset.yaml and optional subdirectories in sorted name order', () => {
    const minimal = makeTempDir('core-proj-min-');
    writeFileSync(join(minimal, 'ruleset.yaml'), stringify(tiny()), 'utf8');

    const minimalDocs = readProject(minimal);
    expect(minimalDocs.ruleset).toEqual(tiny());
    expect(minimalDocs.extensions).toEqual({});
    expect(minimalDocs.behaviors).toEqual({});
    expect(minimalDocs.maps).toEqual({});
    expect(minimalDocs.scenarios).toEqual({});

    const full = makeTempDir('core-proj-full-');
    writeFileSync(join(full, 'ruleset.yaml'), stringify(tiny()), 'utf8');
    mkdirSync(join(full, 'behaviors'));
    writeFileSync(join(full, 'behaviors', 'z-extra.yaml'), stringify(tinyBehaviors({ z: { intents: { bump: 2 } } })), 'utf8');
    writeFileSync(join(full, 'behaviors', 'default.yaml'), stringify(tinyBehaviors({ eager: { intents: { bump: 1 } } })), 'utf8');
    writeFileSync(join(full, 'behaviors', 'README.md'), '# ignored\n', 'utf8');
    mkdirSync(join(full, 'scenarios'));
    writeFileSync(join(full, 'scenarios', 'b.yaml'), stringify({ ...tinyScenario(), scenario: { id: 'b' } }), 'utf8');
    writeFileSync(join(full, 'scenarios', 'a.yaml'), stringify({ ...tinyScenario(), scenario: { id: 'a' } }), 'utf8');

    const docs = readProject(full);
    expect(Object.keys(docs.behaviors)).toEqual(['default', 'z-extra']);
    expect(Object.keys(docs.scenarios)).toEqual(['a', 'b']);
  });

  it('loadProject compiles shipped rulesets from any path, including extensions and default behavior ordering', () => {
    const checkers = loadProject(rulesetDir('checkers'));
    expect(checkers.registry.id).toBe('checkers');
    expect(Object.keys(checkers.maps)).toEqual(['board']);
    expect(Object.keys(checkers.scenarios)).toEqual(['standard']);
    expect(checkers.behaviors.byName.has('simple')).toBe(true);

    // dnd-5e-2024 has behaviors/rally.yaml requiring extension `rally`.
    const baseDnd = loadProject(rulesetDir('dnd-5e-2024'));
    expect(baseDnd.registry.id).toBe('dnd-5e-2024');
    expect(unplaced(baseDnd.behaviors.sets)).toEqual(['default', 'feats', 'gear', 'spells']);
    expect(Object.keys(baseDnd.scenarios).sort()).toEqual(['devils-court', 'gatehouse', 'mage-duel', 'pack-ambush', 'ravine-bridge', 'sunken-crypt', 'worg-vs-scout']);

    const withExt = loadProject(rulesetDir('dnd-5e-2024'), { extensions: ['rally'] });
    expect(withExt.registry.intents.has('rally')).toBe(true);
    expect(unplaced(withExt.behaviors.sets)).toEqual(['default', 'feats', 'gear', 'rally', 'spells']);
  });

  it('loadProject merges behaviorSets with default first, supports explicit options, and passes host', () => {
    const dir = makeTempDir('core-proj-opts-');
    const ruleset = {
      ...tiny(),
      open: ['enums.+'],
    };
    writeFileSync(join(dir, 'ruleset.yaml'), stringify(ruleset), 'utf8');
    mkdirSync(join(dir, 'extensions'));
    writeFileSync(join(dir, 'extensions', 'extra.yaml'), stringify({
      format: 5,
      extension: { id: 'extra', version: '0.1.0' },
      extends: { id: 'tiny', version: '1.0.0' },
      enums: { mood: ['calm', 'bold'] },
    }), 'utf8');
    mkdirSync(join(dir, 'behaviors'));
    // 'alpha' sorts alphabetically before 'default', so default-first ordering is observable.
    writeFileSync(join(dir, 'behaviors', 'alpha.yaml'), stringify({
      format: 5,
      behaviorSet: { id: 'alpha' },
      ruleset: { id: 'tiny', version: '1.0.0' },
      behaviors: { eager: { intents: { bump: 99 } }, alphaOnly: { intents: { bump: 5 } } },
    }), 'utf8');
    writeFileSync(join(dir, 'behaviors', 'default.yaml'), stringify({
      format: 5,
      behaviorSet: { id: 'default' },
      ruleset: { id: 'tiny', version: '1.0.0' },
      behaviors: { eager: { intents: { bump: 1 } } },
    }), 'utf8');
    mkdirSync(join(dir, 'scenarios'));
    writeFileSync(join(dir, 'scenarios', 's1.yaml'), stringify({ ...tinyScenario(), scenario: { id: 'custom-id' } }), 'utf8');

    const loaded = loadProject(dir, { extensions: ['extra'] });
    expect(loaded.registry.enums.has('mood')).toBe(true);
    expect(loaded.behaviors.sets).toEqual(['default', 'alpha']);
    expect(loaded.behaviors.byName.has('alphaOnly')).toBe(true);
    expect(Object.keys(loaded.scenarios)).toEqual(['custom-id']);

    // Explicit behaviorSets order is respected verbatim.
    const explicit = loadProject(dir, { behaviorSets: ['alpha', 'default'] });
    expect(explicit.behaviors.sets).toEqual(['alpha', 'default']);

    // Unknown extension or behavior set name throws CompileError with code 'unknown'.
    expect(() => loadProject(dir, { extensions: ['missing'] })).toThrow(CompileError);
    expect(() => loadProject(dir, { behaviorSets: ['missing'] })).toThrow(CompileError);

    // Custom host is passed to loadScenario.
    const hostMaps: string[] = [];
    const withHost = loadProject(rulesetDir('checkers'), {
      host: (map: SpaceMap) => {
        if (map.id) hostMaps.push(map.id);
        return createGridHost(map);
      },
    });
    expect(hostMaps).toContain('board');
    expect(withHost.scenarios.standard).toBeDefined();
  });

  it('loadProject refuses duplicate scenario ids or map ids with CompileError', () => {
    const dir = makeTempDir('core-proj-dup-');
    writeFileSync(join(dir, 'ruleset.yaml'), stringify(tiny()), 'utf8');
    mkdirSync(join(dir, 'scenarios'));
    writeFileSync(join(dir, 'scenarios', 'one.yaml'), stringify(tinyScenario()), 'utf8');
    writeFileSync(join(dir, 'scenarios', 'two.yaml'), stringify(tinyScenario()), 'utf8');

    try {
      loadProject(dir);
      expect.unreachable('expected CompileError');
    } catch (error) {
      expect(error).toBeInstanceOf(CompileError);
      expect((error as CompileError).issues[0].code).toBe('duplicate');
    }
  });
});

/** A project's scenario, with a draw once `rounds` have been played, if any are given. The setup file is handed its source. */
function cut(load: typeof loadScenario, project: ReturnType<typeof loadProject>, name: string, rounds: number | null) {
  const scenario = project.scenarios[name];
  if (rounds === null) return scenario;
  const over = { at: 'round', when: `game.round > ${rounds}`, outcome: { result: "'draw'", rounds: 'game.round' } };
  return load(project.registry, { ...scenario.doc, end: [...scenario.doc.end!, over] }, { content: project.content });
}

describe('simulateInWorkers', () => {
  // Split so that no case is long. Two random drivers can wander the skirmish for hundreds of rounds, and what is
  // asserted is not how long a match is, so theirs is cut off after 20 rounds. The case of another scenario crosses
  // drivers and seeds in one run.
  it.each([
    ['of a scenario\'s own drivers', ['worg-vs-scout'], ['default'], [1, 2, 3], null],
    ['of random drivers, seed 2', ['worg-vs-scout'], ['random'], [2], 20],
    ['of random drivers, seeds 1 and 3', ['worg-vs-scout'], ['random'], [1, 3], 20],
    ['of another scenario\'s own drivers and random ones', ['mage-duel'], ['default', 'random'], [1, 2, 3], null],
    ['of drivers a function makes for each match, seed 2', ['worg-vs-scout'], ['custom'], [2], 20],
    ['of drivers a function makes for each match, seeds 1 and 3', ['worg-vs-scout'], ['custom'], [1, 3], 20],
    ['of another scenario with drivers a function makes for each match', ['mage-duel'], ['custom'], [1, 2, 3], null],
  ])('yields the exact same SimResult sequence as serial simulate across multiple workers: matches %s', async (_what, scenarios, names, seeds, cutOff) => {
    const dir = makeTempDir('core-workers-');
    const nodeEntry = pathToFileURL(join(repoRoot, 'src', 'node.ts')).href;
    const indexEntry = pathToFileURL(join(repoRoot, 'src', 'index.ts')).href;
    const dndPath = rulesetDir('dnd-5e-2024');

    const setupFile = join(dir, 'setup.mjs');
    writeFileSync(setupFile, `
      import { loadProject } from ${JSON.stringify(nodeEntry)};
      import { loadScenario, RandomSeat } from ${JSON.stringify(indexEntry)};

      export default async function setup() {
        const project = loadProject(${JSON.stringify(dndPath)});
        const drivers = {
          default: {},
          random: 'random',
          custom: (sc) => Object.fromEntries(Object.keys(sc.doc.seats).map((s) => [s, new RandomSeat()])),
        };
        return {
          registry: project.registry,
          behaviors: project.behaviors,
          scenarios: ${JSON.stringify(scenarios)}.map((name) => (${cut.toString()})(loadScenario, project, name, ${cutOff})),
          drivers: Object.fromEntries(${JSON.stringify(names)}.map((name) => [name, drivers[name]])),
          keepMatch: true,
        };
      }
    `, 'utf8');

    const collect = async () => {
      const results: unknown[] = [];
      for await (const result of simulateInWorkers({ setup: pathToFileURL(setupFile), seeds, workers: 3 })) {
        expect('match' in result).toBe(false);
        results.push(result);
      }
      return results;
    };
    const collected = collect();
    // A failure is thrown where the results are awaited, after the serial run.
    collected.catch(() => {});

    // Run serial reference (without keepMatch, since worker results omit `match`), letting the workers' messages in after each match.
    const project = loadProject(dndPath);
    const drivers: Record<string, DriverSpec> = {
      default: {},
      random: 'random',
      custom: (sc) => Object.fromEntries(Object.keys(sc.doc.seats).map((s) => [s, new RandomSeat()])),
    };
    const serial: unknown[] = [];
    for (const result of simulate({
      registry: project.registry,
      behaviors: project.behaviors,
      scenarios: scenarios.map((name) => cut(loadScenario, project, name, cutOff)),
      drivers: Object.fromEntries(names.map((name) => [name, drivers[name]])),
      seeds,
    })) {
      serial.push(result);
      await setImmediate();
    }
    const parallel = await collected;

    expect(serial).toHaveLength(scenarios.length * names.length * seeds.length);
    expect(parallel).toEqual(serial);
    expect(JSON.stringify(parallel)).toBe(JSON.stringify(serial));
  });

  it('gives every scenario with every driver on every seed, in the order of serial simulate', async () => {
    const setupFile = join(makeTempDir('core-workers-matrix-'), 'setup.mjs');
    const docs = ['one', 'two', 'three'].map((id, index) => {
      const doc = { ...tinyScenario(), scenario: { id } };
      doc.entities[0].fields.value = index;
      return doc;
    });
    writeFileSync(setupFile, `
      import { compile, loadScenario, RandomSeat } from ${JSON.stringify(pathToFileURL(join(repoRoot, 'src', 'index.ts')).href)};
      export default function setup() {
        const registry = compile({ base: ${JSON.stringify(tiny())} });
        return {
          registry,
          scenarios: ${JSON.stringify(docs)}.map((doc) => loadScenario(registry, doc)),
          drivers: { random: 'random', made: () => ({ a: new RandomSeat(), b: new RandomSeat() }) },
        };
      }
    `, 'utf8');
    const { default: setup } = await import(pathToFileURL(setupFile).href) as { default: () => Omit<SimulateOptions, 'seeds'> };
    const serial = [...simulate({ ...setup(), seeds: 3 })].map(({ match: _match, ...result }) => result);
    const parallel = [];
    for await (const result of simulateInWorkers({ setup: setupFile, seeds: 3, workers: 3 })) parallel.push(result);

    expect(serial.map((result) => `${result.scenario}/${result.driver}/${result.seed}`)).toEqual(
      ['one', 'two', 'three'].flatMap((scenario) => ['random', 'made'].flatMap((driver) => [1, 2, 3].map((seed) => `${scenario}/${driver}/${seed}`))),
    );
    expect(parallel).toEqual(serial);
  });

  it('works with a string path, explicit seed list, workers: 1, and RuleError capture', async () => {
    const dir = makeTempDir('core-workers-err-');
    const indexEntry = pathToFileURL(join(repoRoot, 'src', 'index.ts')).href;
    const setupFile = join(dir, 'setup-err.mjs');
    const badRuleset = tiny();
    badRuleset.intents.crash = {
      actor: 'token',
      effects: [{ set: { 'actor.value': '1 / 0' } }],
    };
    badRuleset.flow = [{ prompt: { agent: 'all.token.first()', offer: ['crash'] } }];

    const goodScenarioDoc = {
      ...tinyScenario(),
      scenario: { id: 'good' },
      end: [{ when: 'true', outcome: { result: "'ok'", score: '42' } }],
    };
    const badScenarioDoc = { ...tinyScenario(), scenario: { id: 'bad' } };

    writeFileSync(setupFile, `
      import { compile, loadScenario } from ${JSON.stringify(indexEntry)};
      export default function setup() {
        const registry = compile({ base: ${JSON.stringify(badRuleset)} });
        return {
          registry,
          scenarios: [
            loadScenario(registry, ${JSON.stringify(badScenarioDoc)}),
            loadScenario(registry, ${JSON.stringify(goodScenarioDoc)}),
          ],
          drivers: { r: 'random' },
        };
      }
    `, 'utf8');

    const results = [];
    for await (const r of simulateInWorkers({ setup: setupFile, seeds: ['x', 'y'], workers: 1 })) {
      results.push(r);
    }
    expect(results.map((r) => [r.scenario, r.seed, r.error?.code ?? 'ok'])).toEqual([
      ['bad', 'x', 'expression'],
      ['bad', 'y', 'expression'],
      ['good', 'x', 'ok'],
      ['good', 'y', 'ok'],
    ]);
  });

  it('propagates CompileError from setup and validates seeds and workers', async () => {
    const dir = makeTempDir('core-workers-bad-');
    const indexEntry = pathToFileURL(join(repoRoot, 'src', 'index.ts')).href;
    const setupFile = join(dir, 'setup-bad.mjs');
    writeFileSync(setupFile, `
      import { compile, loadScenario } from ${JSON.stringify(indexEntry)};
      export default function setup() {
        const registry = compile({ base: ${JSON.stringify(tiny())} });
        return {
          registry,
          scenarios: [loadScenario(registry, ${JSON.stringify(tinyScenario())})],
          drivers: { broken: 'no-such-behavior' },
        };
      }
    `, 'utf8');

    const collect = async (gen: AsyncIterable<unknown>) => {
      const out = [];
      for await (const item of gen) out.push(item);
      return out;
    };

    await expect(collect(simulateInWorkers({ setup: setupFile, seeds: 2, workers: 2 }))).rejects.toThrow(CompileError);
    await expect(collect(simulateInWorkers({ setup: setupFile, seeds: -1 }))).rejects.toThrow(CompileError);
    await expect(collect(simulateInWorkers({ setup: setupFile, seeds: 1, workers: 0 }))).rejects.toThrow(CompileError);
  });

  it('handles empty seeds and early break cleanly without hanging', async () => {
    const dir = makeTempDir('core-workers-early-');
    const indexEntry = pathToFileURL(join(repoRoot, 'src', 'index.ts')).href;
    const setupFile = join(dir, 'setup-ok.mjs');
    writeFileSync(setupFile, `
      import { compile, loadScenario } from ${JSON.stringify(indexEntry)};
      export default function setup() {
        const registry = compile({ base: ${JSON.stringify(tiny())} });
        return {
          registry,
          scenarios: [loadScenario(registry, ${JSON.stringify(tinyScenario())})],
          drivers: { r: 'random' },
        };
      }
    `, 'utf8');

    const empty = [];
    for await (const r of simulateInWorkers({ setup: setupFile, seeds: 0, workers: 2 })) {
      empty.push(r);
    }
    expect(empty).toEqual([]);

    const taken = [];
    for await (const r of simulateInWorkers({ setup: setupFile, seeds: 10, workers: 2 })) {
      taken.push(r);
      if (taken.length === 2) break;
    }
    expect(taken.map((r) => r.seed)).toEqual([1, 2]);
  });
});
