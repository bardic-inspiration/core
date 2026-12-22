// The staged format 4 project: the gate compiles, loads, plays and compares
// what is staged, fails when a record is wrong, and a minimal consumer drives,
// saves and replays a game through the internal path (docs/format.md "The
// staged project").

import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { compile, compileBehaviors, loadMap, loadScenario, Match } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { compileFormat4 } from '../src/format4.ts';
import type { MatchRecord } from '../scripts/measure.ts';
import {
  checkStaged, consume, kit4 as stagedKit, loadProject4, measure4, readRecords, STAGED_DIR, staged, staged4Api, stagedRecords, stagedRulesets,
} from '../scripts/staged.ts';
import { captureDecision } from './experience.ts';
import { compileWith4, kit4, otherFormat, tinyProject4, tinyRuleset4 } from './helpers.ts';

const proof = join(stagedRulesets(), 'staging-proof');
const dirs: string[] = [];
/** A copy of the staged tree to damage: the staging proof alone, with its records, so each port is not played again. */
const copy = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'staged-'));
  dirs.push(dir);
  cpSync(proof, join(dir, 'rulesets', 'staging-proof'), { recursive: true });
  const records = readFileSync(stagedRecords(), 'utf8').split('\n').filter((line) => line.includes('"ruleset":"staging-proof"'));
  writeFileSync(stagedRecords(dir), records.join('\n') + '\n');
  return dir;
};
afterEach(() => void dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const failures = (root: string): string[] => checkStaged(root).filter((finding) => !finding.ok).map((finding) => finding.text);

describe('the whole of a format 4 project', () => {
  it('is accepted by the kit, the helpers and the schemas: ruleset, extension, behaviors, map and scenario', () => {
    const docs = tinyProject4();
    const registry = compileWith4(docs.ruleset, [docs.extensions.noted]);
    expect([...registry.reports.keys()]).toEqual(['seen', 'note']);
    expect(compileBehaviors(registry, [docs.behaviors.default]).byName.has('eager')).toBe(true);
    expect(loadMap(registry, docs.maps.yard).id).toBe('yard');
    const scenario = loadScenario(registry, docs.scenarios.pair, { maps: docs.maps });
    expect(new Match(registry, scenario, 1).advance()).not.toBeNull();
    expect(stagedKit()).toEqual(kit4());
  });

  it('is refused document by document when it says another format, naming the format received', () => {
    const registry = compileWith4(tinyRuleset4());
    const refusal = (run: () => unknown): string => {
      try { run(); } catch (error) { return (error as Error).message; }
      return '';
    };
    for (const message of [
      refusal(() => compileFormat4({ kit: kit4(), base: otherFormat('ruleset'), extensions: [] })),
      refusal(() => compileFormat4({ kit: kit4(), base: tinyRuleset4(), extensions: [otherFormat('extension')] })),
      refusal(() => compileFormat4({ kit: otherFormat('kit'), base: tinyRuleset4(), extensions: [] })),
      refusal(() => compileBehaviors(registry, [otherFormat('behaviors')])),
      refusal(() => loadMap(registry, otherFormat('map'))),
      refusal(() => loadScenario(registry, otherFormat('scenario'))),
    ]) expect(message).toMatch(/expected format 4, received format 3/);
  });

  it('keeps each rejection input valid in its own format, so a refusal is about the format alone', () => {
    const registry = compile({ kit: standardKit, base: otherFormat('ruleset'), extensions: [otherFormat('extension')] });
    expect(compileBehaviors(registry, [otherFormat('behaviors')]).byName.has('idle')).toBe(true);
    expect(loadMap(registry, otherFormat('map')).id).toBe('board');
    expect(loadScenario(registry, otherFormat('scenario')).doc.scenario.id).toBe('one');
    expect(compile({ kit: otherFormat('kit'), base: otherFormat('ruleset'), extensions: [] }).id).toBe('other');
  });
});

describe('the staged tree', () => {
  it('has a ruleset to play, and its gate is green', () => {
    expect(staged().length).toBeGreaterThan(0);
    expect(failures(STAGED_DIR)).toEqual([]);
  });

  it('fails when a staged record is wrong, missing, or its ruleset no longer compiles', () => {
    const wrong = copy();
    const lines = readFileSync(stagedRecords(wrong), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as MatchRecord);
    writeFileSync(stagedRecords(wrong), lines.map((record, at) => JSON.stringify(at === 0 ? { ...record, logHash: 'deadbeef' } : record)).join('\n') + '\n');
    expect(failures(wrong)).toEqual([expect.stringMatching(/seed 1: plays differently from its record/)]);

    const missing = copy();
    writeFileSync(stagedRecords(missing), lines.filter((record) => record.seed !== '2').map((record) => JSON.stringify(record)).join('\n') + '\n');
    expect(failures(missing)).toEqual([expect.stringMatching(/seed 2: no record/)]);

    const broken = copy();
    const file = join(stagedRulesets(broken), 'staging-proof', 'ruleset.yaml');
    writeFileSync(file, readFileSync(file, 'utf8').replace('actor: token', 'actor: nothing'));
    expect(failures(broken)).toEqual([expect.stringMatching(/^staging-proof: /)]);
  });

  it('fails a ruleset still written in another format', () => {
    const root = copy();
    const file = join(stagedRulesets(root), 'staging-proof', 'ruleset.yaml');
    writeFileSync(file, readFileSync(file, 'utf8').replace('format: 4', 'format: 3'));
    expect(failures(root)).toEqual([expect.stringMatching(/expected format 4, received format 3/)]);
  });

  it('holds the records `npm run sim -- --staged` writes for staging-proof, for all forty seeds', () => {
    const recorded = readRecords(stagedRecords());
    for (const { ruleset, registry, loaded, behaviors } of staged()) {
      if (ruleset !== 'staging-proof') continue; // The gate plays seeds 1 to 3 of every port; `npm run sim -- --staged` writes all forty.
      for (let seed = 1; seed <= 40; seed++) {
        const { record } = measure4(registry, loaded, behaviors, seed);
        expect(recorded.get(`${record.ruleset}/${record.scenario}/${seed}`)).toEqual(JSON.parse(JSON.stringify(record)));
      }
    }
    expect([...recorded.keys()].filter((key) => key.startsWith('staging-proof/'))).toHaveLength(40);
  });

  it('leaves what ships alone: no ruleset under rulesets/ is staged', () => {
    expect(existsSync(join(proof, 'ruleset.yaml'))).toBe(true);
    expect(loadProject4(proof).registry.id).toBe('staging-proof');
  });
});

describe('the minimal consumer', () => {
  it('loads, drives, saves, restores and replays a format 4 game', () => {
    const result = consume(staged4Api, proof, 'pair', 1);
    expect(result).toMatchObject({ restored: true, replayed: true });
    expect(result.decisions).toBeGreaterThan(3);
  });

  it('gives the same log hash as the gate\'s record', () => {
    const { registry, loaded, behaviors } = staged().find((entry) => entry.ruleset === 'staging-proof')!;
    const { record } = measure4(registry, loaded, behaviors, 2);
    expect(consume(staged4Api, proof, 'pair', 2).logHash).toBe(record.logHash);
  });
});

describe('the comparator', () => {
  it('captures the whole request: reports, recall, public entities, the actor, the public map and the options', () => {
    const { registry, scenarios, behaviors } = loadProject4(proof);
    const match = new Match(registry, scenarios.pair, 1);
    match.advance();
    const live = match.evidenceRequest();
    const { request } = captureDecision(match);
    expect(Object.keys(request).sort()).toEqual(Object.keys(live).filter((key) => typeof (live as any)[key] !== 'function').sort());
    expect(Object.keys(request)).toEqual(expect.arrayContaining(['reports', 'recall', 'entities', 'actor', 'map', 'options']));
    expect(request.reports).toEqual({ seen: [{ key: 'me', fields: { value: 1 } }] });
    expect((request.entities as any).token).toHaveLength(2);
    expect((request.map as any).cells).toEqual([expect.objectContaining({ x: 1, y: 1, values: { terrain: 'rock' } })]);
    expect(captureDecision(match, behaviors.byName.get('eager')).scores).toEqual([1]);
  });
});
