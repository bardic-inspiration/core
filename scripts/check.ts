// Part of `npm run check`, the gate (AGENTS.md "Commands"): the checks on data
// and packaging that the typecheck and the tests leave out:
//   1. src/validators.ts and src/validators/ match the standalone validators generated from src/schemas.ts,
//      and src/kit.ts matches kit/patterns.yaml;
//   2. every ruleset under rulesets/ compiles, alone and with each of its extensions,
//      and every behavior set compiles against the ruleset it is written for;
//   3. every content document, map and scenario loads against its ruleset;
//   4. every scenario plays to an end the scenario or the flow declares, and folding its log gives its final state;
//   5. data/matches/ still matches how the rules play;
//   6. the built `@bardic-inspiration/core` tarball installs outside the repo,
//      plays a shipped scenario through its entry points in plain `node`, and
//      bundles for the browser with neither `new Function` nor `eval`;
//   7. the minified worker bundle from src/index.ts fits within the size budget;
//   8. a ruleset's coverage ledger (ledger.yaml) names only statuses, modules and tests that hold, and its coverage
//      is printed.
//   npm run check

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build as esbuild } from 'esbuild';
import { listedModules } from '../src/compile/modules.ts';
import { compile, compileBehaviors, CompileError, loadContent, loadMap, type BehaviorSetDoc, type Registry } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { readProject, type ProjectDocs } from '../src/node.ts';
import { CORE_VERSION } from '../src/version.ts';
import { checkKitFresh } from './kit.ts';
import { checkLedger, coverageLines, readLedger } from './ledger.ts';
import { behaviorSetsOf, extensionsOf, measure, readRecords, RECORDS_DIR, recordsName, RULESETS_DIR, shipped } from './measure.ts';
import { verifyPackage } from './package-check.ts';
import { checkValidatorsFresh } from './validators.ts';

/** How many seeds of each scenario are replayed against the recorded data. */
const SEEDS = 3;

/** Worker bundle size budget for `src/index.ts` (bytes). */
export const WORKER_BUNDLE_LIMITS = {
  minifiedBytes: 1_000_000,
  gzipBytes: 250_000,
} as const;

export interface WorkerBundleSize {
  minifiedBytes: number;
  gzipBytes: number;
}

/** Builds the minified browser worker bundle from `src/index.ts` and measures its raw and gzipped byte sizes. */
export async function measureWorkerBundle(): Promise<WorkerBundleSize> {
  const entry = fileURLToPath(new URL('../src/index.ts', import.meta.url));
  const result = await esbuild({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    write: false,
    logLevel: 'silent',
  });
  const buf = Buffer.from(result.outputFiles[0].contents);
  const gz = gzipSync(buf, { level: 9 });
  return { minifiedBytes: buf.byteLength, gzipBytes: gz.byteLength };
}

/** Returns an error message when the measured worker bundle exceeds `limits`, or `null` if within budget. */
export function checkWorkerBundle(
  measured: WorkerBundleSize,
  limits: { minifiedBytes: number; gzipBytes: number } = WORKER_BUNDLE_LIMITS,
): string | null {
  const problems: string[] = [];
  if (measured.minifiedBytes > limits.minifiedBytes) {
    problems.push(`minified ${(measured.minifiedBytes / 1000).toFixed(1)} kB exceeds ${limits.minifiedBytes / 1000} kB`);
  }
  if (measured.gzipBytes > limits.gzipBytes) {
    problems.push(`gzip ${(measured.gzipBytes / 1000).toFixed(1)} kB exceeds ${limits.gzipBytes / 1000} kB`);
  }
  return problems.length > 0 ? `src/index.ts worker bundle over budget: ${problems.join('; ')}` : null;
}

/**
 * Verifies the local Node runtime meets this repo's development requirement
 * (>=22.6 for native TypeScript stripping), distinct from the published
 * package's `engines.node` (>=22).
 */
export function checkDevNodeVersion(version: string = process.versions.node): string | null {
  const [major, minor] = version.replace(/^v/, '').split('.').map((n) => parseInt(n, 10));
  if (Number.isFinite(major) && Number.isFinite(minor) && (major > 22 || (major === 22 && minor >= 6))) {
    return null;
  }
  return `Node >=22.6 is required to develop in this repository (running v${version.replace(/^v/, '')}); see CONTRIBUTING.md`;
}

/** Compiles a project's ruleset, its modules included, with the standard kit and the extensions named. */
export function compileDocs(docs: ProjectDocs, extensions: string[] = []): Registry {
  return compile({
    kit: standardKit,
    base: docs.ruleset,
    modules: listedModules(docs.ruleset, docs.modules),
    extensions: extensions.map((name) => docs.extensions[name]),
  });
}

export type ContentLoad = { documents: string[] } & ({ entries: number } | { error: string });

/**
 * Loads a project's content as `loadProject` would, once for each set of extensions its documents need, so every
 * document is loaded. Entries of one document may link to another's.
 */
export function loadEveryContent(docs: ProjectDocs): ContentLoad[] {
  const needs = Object.values(docs.content).map((doc) => [(doc as { extensions?: string[] } | null)?.extensions ?? []].flat().sort());
  const sets = new Map(needs.map((names) => [names.join(), names]));
  return [...sets.values()].map((names) => {
    const documents = Object.keys(docs.content).filter((_, index) => needs[index].every((name) => names.includes(name)));
    try {
      const registry = compileDocs(docs, names.filter((name) => Object.hasOwn(docs.extensions, name)));
      return { documents, entries: loadContent(registry, documents.map((name) => docs.content[name])).entries.size };
    } catch (error) {
      if (!(error instanceof CompileError)) throw error;
      return { documents, error: error.message };
    }
  });
}

async function runCheck(): Promise<number> {
  const failures: string[] = [];
  const ok = (line: string) => console.log(`  ok    ${line}`);
  const fail = (line: string) => {
    console.log(`  FAIL  ${line}`);
    failures.push(line);
  };

  console.log('Runtime');
  const nodeProblem = checkDevNodeVersion();
  if (nodeProblem) fail(nodeProblem);
  else ok(`Node v${process.versions.node} (>=22.6)`);

  const recorded = readRecords(RECORDS_DIR);
  for (const record of recorded.values()) {
    if (record.overriddenRolls) {
      fail(`${record.ruleset}/${record.scenario} seed ${record.seed}: ${recordsName(record.ruleset)} contains overridden rolls (${record.overriddenRolls})`);
    }
  }

  console.log('Validators');
  const validatorProblem = checkValidatorsFresh();
  if (validatorProblem) fail(validatorProblem);
  else ok('src/validators.ts and src/validators/ match src/schemas.ts');

  console.log('Kit');
  const kitProblem = checkKitFresh();
  if (kitProblem) fail(kitProblem);
  else ok('src/kit.ts matches kit/patterns.yaml');

  console.log('Version');
  const pkgVersion = (JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as { version: string }).version;
  if (CORE_VERSION !== pkgVersion) fail(`src/version.ts CORE_VERSION (${CORE_VERSION}) does not match package.json (${pkgVersion})`);
  else ok(`src/version.ts matches package.json (${CORE_VERSION})`);

  try {
    const scenarios = shipped();
    console.log('Rulesets');
    for (const ruleset of new Set(scenarios.map((entry) => entry.ruleset))) {
      const { registry } = scenarios.find((entry) => entry.ruleset === ruleset)!;
      const docs = readProject(join(RULESETS_DIR, ruleset));
      ok(`${registry.id}@${registry.version}: ${registry.kinds.size} kinds, ${registry.intents.size} intents, ${registry.addresses.size} addresses`);
      for (const extension of extensionsOf(ruleset)) {
        try {
          compileDocs(docs, [extension]);
          ok(`${registry.id} + ${extension}`);
        } catch (error) {
          if (!(error instanceof CompileError)) throw error;
          fail(`${registry.id} + ${extension}: ${error.message}`);
        }
      }
      // A behavior set is compiled over the default set, against the ruleset with the extensions it names.
      for (const set of behaviorSetsOf(ruleset)) {
        try {
          const needs = (docs.behaviors[set] as BehaviorSetDoc).extensions ?? [];
          const withExt = compileDocs(docs, needs);
          const compiled = compileBehaviors(withExt, set === 'default' ? [docs.behaviors.default] : [docs.behaviors.default, docs.behaviors[set]]);
          ok(`${registry.id} behaviors/${set}${needs.length > 0 ? ` (with ${needs.join(', ')})` : ''}: ${compiled.byName.size} behaviors`);
        } catch (error) {
          if (!(error instanceof CompileError)) throw error;
          fail(`${registry.id} behaviors/${set}: ${error.message}`);
        }
      }
      for (const load of loadEveryContent(docs)) {
        const name = `${registry.id} content/${load.documents.join(', content/')}`;
        if ('error' in load) fail(`${name}: ${load.error}`);
        else ok(`${name}: ${load.entries} entries`);
      }
    }

    console.log('Maps');
    for (const ruleset of new Set(scenarios.map((entry) => entry.ruleset))) {
      const { registry } = scenarios.find((entry) => entry.ruleset === ruleset)!;
      const docs = readProject(join(RULESETS_DIR, ruleset));
      const maps = Object.fromEntries(
        Object.values(docs.maps).map((doc) => [(doc as { map?: { id?: string } })?.map?.id ?? '', doc]),
      );
      const standard = registry.space.map?.standard;
      if (standard !== undefined && !(standard in maps)) fail(`${registry.id}: its standard map, "${standard}", is not under maps/`);
      for (const [id, doc] of Object.entries(maps)) {
        try {
          const map = loadMap(registry, doc);
          const holds = map.grid === 'none' ? `no grid, ${Object.keys(map.places).length} places` : `${map.cells.length} cells given`;
          ok(`${registry.id} maps/${id}${id === standard ? ' (standard)' : ''}: ${map.width} by ${map.height}, ${holds}`);
        } catch (error) {
          if (!(error instanceof CompileError)) throw error;
          fail(`${registry.id} maps/${id}: ${error.message}`);
        }
      }
    }

    console.log('Scenarios');
    let stale = false;
    for (const { ruleset, scenario, registry, behaviors, loaded } of scenarios) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const name = `${ruleset}/${scenario} seed ${seed}`;
        try {
          const { record } = measure(registry, loaded, behaviors, seed);
          const was = recorded.get(`${registry.id}/${record.scenario}/${seed}`);
          if (record.outcome.result === 'limit') fail(`${name}: hit the decision limit without ending`);
          else if (!was) {
            stale = true;
            fail(`${name}: no record in ${recordsName(registry.id)}`);
          } else if (was.logHash !== record.logHash || was.version !== record.version) {
            stale = true;
            fail(`${name}: plays differently from its record in ${recordsName(registry.id)}`);
          } else ok(`${name}: ${JSON.stringify(record.outcome)}`);
        } catch (error) {
          fail(`${name}: ${(error as Error).message}`);
        }
      }
    }
    if (stale) console.log('\nThe recorded matches are out of date. If the change in play is intended, run `npm run sim` and commit data/matches/.');
  } catch (error) {
    if (!(error instanceof CompileError)) throw error;
    fail(error.message);
  }

  console.log('Ledgers');
  for (const ruleset of readdirSync(RULESETS_DIR).sort()) {
    const path = join(RULESETS_DIR, ruleset, 'ledger.yaml');
    if (!existsSync(path)) continue;
    const ledger = readLedger(path);
    const { modules = [] } = readProject(join(RULESETS_DIR, ruleset)).ruleset as { modules?: string[] };
    const faults = checkLedger(ledger, { modules, root: fileURLToPath(new URL('..', import.meta.url)) });
    for (const fault of faults) fail(`${ruleset}/ledger.yaml ${fault}`);
    if (faults.length === 0) ok(`${ruleset}/ledger.yaml: ${ledger.units.length} units`);
    for (const line of coverageLines(ledger)) console.log(`        ${line}`);
  }

  console.log('Package');
  try {
    const pkgReport = await verifyPackage();
    ok(`@bardic-inspiration/core (${pkgReport.tarballFiles.length} files, ${pkgReport.scenarioPlayed} ${pkgReport.logHash}, CSP-safe, types ok)`);
  } catch (error) {
    fail(`@bardic-inspiration/core: ${(error as Error).message}`);
  }

  console.log('Bundle');
  try {
    const bundle = await measureWorkerBundle();
    const bundleProblem = checkWorkerBundle(bundle);
    if (bundleProblem) fail(bundleProblem);
    else ok(`src/index.ts worker bundle: ${(bundle.minifiedBytes / 1000).toFixed(1)} kB minified (<= ${WORKER_BUNDLE_LIMITS.minifiedBytes / 1000} kB), ${(bundle.gzipBytes / 1000).toFixed(1)} kB gzip (<= ${WORKER_BUNDLE_LIMITS.gzipBytes / 1000} kB)`);
  } catch (error) {
    fail(`src/index.ts worker bundle: ${(error as Error).message}`);
  }

  console.log(failures.length === 0 ? '\nValid.' : `\n${failures.length} failed.`);
  return failures.length === 0 ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exit(await runCheck());
}
