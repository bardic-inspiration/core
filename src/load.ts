// Repo-local helpers for loading shipped rulesets under `rulesets/`.
// Delegates file reading and compilation to `src/node.ts` and `src/kit.ts`.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listedModules } from './compile/modules.ts';
import { compile, loadScenario, type Registry, type Scenario } from './index.ts';
import { standardKit } from './kit.ts';
import { readProject, readYaml as readYamlFile } from './node.ts';
import { extensionsLoaded, loadContent, type ContentLibrary } from './runtime/content.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const rulesetDir = (name: string): string => join(root, 'rulesets', name);

export const readYaml = (path: string): unknown => readYamlFile(path.startsWith('/') ? path : join(root, path));

/** The standard pattern kit that ships with core. */
export const loadKit = (): unknown => standardKit;

/** Compiles `rulesets/<name>/ruleset.yaml` with the standard kit and any extension files. */
export function loadRuleset(name: string, extensions: string[] = []): Registry {
  const docs = readProject(rulesetDir(name));
  return compile({
    kit: standardKit,
    base: docs.ruleset,
    modules: listedModules(docs.ruleset, docs.modules),
    extensions: extensions.map((file) => docs.extensions[file]),
  });
}

/** Every map document under `rulesets/<name>/maps/`, as parsed, by its id. */
export function readMaps(name: string): Record<string, unknown> {
  const dir = rulesetDir(name);
  if (!existsSync(join(dir, 'ruleset.yaml'))) return {};
  const docs = readProject(dir);
  return Object.fromEntries(
    Object.values(docs.maps).map((doc) => [(doc as { map?: { id?: string } })?.map?.id ?? '', doc]),
  );
}

/** The content under `rulesets/<name>/content/` that the registry's layers can hold, loaded. */
export function readContent(registry: Registry, name: string): ContentLibrary {
  const dir = rulesetDir(name);
  const docs = existsSync(join(dir, 'ruleset.yaml')) ? Object.values(readProject(dir).content) : [];
  return loadContent(registry, docs.filter((raw) => extensionsLoaded(registry, raw)));
}

export const loadScenarioFile = (registry: Registry, name: string, scenario: string): Scenario => {
  const docs = readProject(rulesetDir(name));
  return loadScenario(registry, docs.scenarios[scenario], { maps: readMaps(name), content: readContent(registry, name) });
};
