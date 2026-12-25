// Repo-local helpers for loading shipped rulesets under `rulesets/`.
// The tests load the same files many times over, so each is parsed once.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { listedModules } from './compile/modules.ts';
import { compile, loadScenario, type Registry, type Scenario } from './index.ts';
import { standardKit } from './kit.ts';
import { extensionsLoaded, loadContent, type ContentLibrary } from './runtime/content.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const rulesetDir = (name: string): string => join(root, 'rulesets', name);

/** What each file held when it was last parsed. Parsing a big ruleset takes longer than playing a match of it. */
const parsed = new Map<string, { text: string; doc: unknown }>();

/** One YAML file, parsed: a copy of its own for each caller, which may change it. */
export function readYaml(path: string): unknown {
  const file = path.startsWith('/') ? path : join(root, path);
  const text = readFileSync(file, 'utf8');
  let known = parsed.get(file);
  if (known?.text !== text) parsed.set(file, known = { text, doc: parse(text) });
  return structuredClone(known!.doc);
}

/** The documents in one folder of `rulesets/<name>/`, by file name without `.yaml`, in name order. Empty when it has no such folder. */
function readFolder(name: string, folder: string): Record<string, unknown> {
  const dir = join(rulesetDir(name), folder);
  if (!existsSync(dir)) return {};
  const files = readdirSync(dir).filter((file) => file.endsWith('.yaml')).sort();
  return Object.fromEntries(files.map((file) => [file.slice(0, -'.yaml'.length), readYaml(join(dir, file))]));
}

/** The standard pattern kit that ships with core. */
export const loadKit = (): unknown => standardKit;

/** Compiles `rulesets/<name>/ruleset.yaml` with the standard kit and any extension files. */
export function loadRuleset(name: string, extensions: string[] = []): Registry {
  const base = readYaml(join(rulesetDir(name), 'ruleset.yaml'));
  const known = readFolder(name, 'extensions');
  return compile({
    kit: standardKit,
    base,
    modules: listedModules(base, readFolder(name, 'modules')),
    extensions: extensions.map((file) => known[file]),
  });
}

/** Every map document under `rulesets/<name>/maps/`, as parsed, by its id. */
export function readMaps(name: string): Record<string, unknown> {
  return Object.fromEntries(
    Object.values(readFolder(name, 'maps')).map((doc) => [(doc as { map?: { id?: string } })?.map?.id ?? '', doc]),
  );
}

/** The content under `rulesets/<name>/content/` that the registry's layers can hold, loaded. */
export function readContent(registry: Registry, name: string): ContentLibrary {
  return loadContent(registry, Object.values(readFolder(name, 'content')).filter((raw) => extensionsLoaded(registry, raw)));
}

export const loadScenarioFile = (registry: Registry, name: string, scenario: string): Scenario =>
  loadScenario(registry, readFolder(name, 'scenarios')[scenario], { maps: readMaps(name), content: readContent(registry, name) });
