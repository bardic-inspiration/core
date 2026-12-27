// Repo-local helpers for loading shipped rulesets under `rulesets/`.
// Every test file loads the same ones, and those that run in one worker share this module, so each ruleset is compiled
// once there and its content loaded once. What is shared is read, never changed: a test that changes a ruleset compiles its own.

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freeze } from 'immer';
import { listedModules } from './compile/modules.ts';
import { compile, loadScenario, type Registry, type Scenario } from './index.ts';
import { standardKit } from './kit.ts';
import { extensionsLoaded, loadContent, type ContentLibrary } from './runtime/content.ts';
import { parsedFile, readYaml as readYamlFile } from './yaml.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const rulesetDir = (name: string): string => join(root, 'rulesets', name);

/** One YAML file, parsed: a copy of its own for each caller, which may change it. */
export const readYaml = (path: string): unknown => readYamlFile(path.startsWith('/') ? path : join(root, path));

/** The paths of the documents in one folder of `rulesets/<name>/`, by file name without `.yaml`, in name order. Empty when it has no such folder. */
function filesIn(name: string, folder: string): Map<string, string> {
  const dir = join(rulesetDir(name), folder);
  if (!existsSync(dir)) return new Map();
  const files = readdirSync(dir).filter((file) => file.endsWith('.yaml')).sort();
  return new Map(files.map((file) => [file.slice(0, -'.yaml'.length), join(dir, file)]));
}

const readFolder = (name: string, folder: string): Record<string, unknown> =>
  Object.fromEntries([...filesIn(name, folder)].map(([file, path]) => [file, readYamlFile(path)]));

/** What was made from a list of files, for as long as none of them changes. */
interface Made<T> { from: unknown[]; value: T }

/** What `make` gives from `files`: what it gave before, when they still hold the same. */
function madeOnce<K, T>(known: { get(key: K): Made<T> | undefined; set(key: K, made: Made<T>): unknown }, key: K, files: Iterable<string>, make: () => T): T {
  const from = [...files].map((file) => parsedFile(file).doc);
  let made = known.get(key);
  if (made?.from.length !== from.length || made.from.some((doc, index) => doc !== from[index])) known.set(key, made = { from, value: make() });
  return made!.value;
}

/** The standard pattern kit that ships with core. */
export const loadKit = (): unknown => standardKit;

const registries = new Map<string, Made<Registry>>();
const contents = new WeakMap<Registry, Made<ContentLibrary>>();

/** `rulesets/<name>/ruleset.yaml` compiled with the standard kit and any extension files, and shared by everyone who asks for it. */
export function loadRuleset(name: string, extensions: string[] = []): Registry {
  const file = join(rulesetDir(name), 'ruleset.yaml');
  const known = filesIn(name, 'extensions');
  const files = [file, ...filesIn(name, 'modules').values(), ...extensions.map((extension) => known.get(extension)!)];
  return madeOnce(registries, [name, ...extensions].join(), files, () => {
    const base = readYaml(file);
    const registry = compile({
      kit: standardKit,
      base,
      modules: listedModules(base, readFolder(name, 'modules')),
      extensions: extensions.map((extension) => readYaml(known.get(extension)!)),
    });
    freeze(registry.doc, true);
    return registry;
  });
}

/** Every map document under `rulesets/<name>/maps/`, as parsed, by its id. */
export function readMaps(name: string): Record<string, unknown> {
  return Object.fromEntries(
    Object.values(readFolder(name, 'maps')).map((doc) => [(doc as { map?: { id?: string } })?.map?.id ?? '', doc]),
  );
}

/** The content under `rulesets/<name>/content/` that the registry's layers can hold, loaded once for each registry. */
export function readContent(registry: Registry, name: string): ContentLibrary {
  return madeOnce(contents, registry, filesIn(name, 'content').values(), () =>
    loadContent(registry, Object.values(readFolder(name, 'content')).filter((raw) => extensionsLoaded(registry, raw))));
}

export const loadScenarioFile = (registry: Registry, name: string, scenario: string): Scenario =>
  loadScenario(registry, readFolder(name, 'scenarios')[scenario], { maps: readMaps(name), content: readContent(registry, name) });
