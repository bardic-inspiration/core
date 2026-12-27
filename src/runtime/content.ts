// Content documents: named instances of declared kinds, for scenarios to
// place. They are checked against their ruleset as strictly as a scenario is,
// and refused with every reason found. A shared entry is one entity of every
// match that uses it, so it is built and checked whole here. A template entry
// may leave fields for its placement to give, so only what it gives is checked.

import { freeze } from 'immer';
import { versionSatisfies } from '../compile/layers.ts';
import { CompileError, RuleError, type CompileErrorCode, type Registry } from '../compile/program.ts';
import type { ContentDoc } from '../format.ts';
import { noSpace } from '../host/grid.ts';
import { refuse, type Issue } from '../validate.ts';
import { instantiate } from './instantiate.ts';
import { isVertical } from './map.ts';
import { Session, invalid, normalize, type World } from './session.ts';
import { apply, emptyState, type State, type Value } from './state.ts';

export interface ContentEntry {
  /** The id of the content document that holds it. */
  content: string;
  kind: string;
  /** The fields it gives. */
  fields: Record<string, unknown>;
  links: { rel: string; to: string }[];
}

export interface ContentLibrary {
  /** The registry the content was loaded against. */
  registry: Registry;
  /** By entry id, in the order of the documents and their entries. */
  entries: Map<string, ContentEntry>;
}

/** Whether every extension a document says it needs is among the registry's layers. A document that is no object is left to be refused. */
export function extensionsLoaded(registry: Registry, raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return true;
  const needed = (raw as { extensions?: unknown }).extensions;
  return !Array.isArray(needed) || needed.every((id) => registry.layers.some((layer) => layer.id === id));
}

export function loadContent(registry: Registry, docs: unknown[]): ContentLibrary {
  const issues: Issue[] = [];
  const issue = (code: CompileErrorCode, path: string, message: string) => issues.push({ code, path, message });
  const entries = new Map<string, ContentEntry>();
  const paths = new Map<string, string>();

  docs.forEach((raw, index) => {
    const prefix = `content.${index}`;
    const refused = refuse('content', prefix, raw);
    if (refused.length > 0) return issues.push(...refused);
    const doc = raw as ContentDoc;
    if (doc.ruleset.id !== registry.id || !versionSatisfies(registry.version, doc.ruleset.version)) {
      issue('version', `${prefix}.ruleset`, `written for ${doc.ruleset.id}@${doc.ruleset.version}, but the ruleset is ${registry.id}@${registry.version}`);
    }
    for (const extension of doc.extensions ?? []) {
      if (!registry.layers.some((layer) => layer.id === extension)) {
        issue('version', `${prefix}.extensions`, `needs the extension "${extension}", which is not loaded`);
      }
    }
    for (const [id, { kind, fields = {}, links = [] }] of Object.entries(doc.entries)) {
      const path = `${prefix}.entries.${id}`;
      if (entries.has(id)) issue('duplicate', path, `an entry "${id}" already exists`);
      else {
        entries.set(id, { content: doc.content.id, kind, fields, links });
        paths.set(id, path);
      }
    }
  });

  // Nothing is placed yet: there is no map, and only a ruleset that fixes its seats says which there are.
  const world: World = {
    host: noSpace,
    space: { width: registry.space.width ?? 0, height: registry.space.height ?? 0, unit: registry.space.unit ?? 1, ...(isVertical(registry) ? { levels: registry.space.levels ?? 1 } : {}) },
    seats: registry.seats ?? Object.assign([] as string[], { includes: () => true }),
  };
  let state: State = emptyState();
  for (const spec of registry.globals.values()) {
    if (spec.default !== undefined) state = apply(state, { t: 'global', field: spec.name, value: spec.default });
  }

  // Nobody has seen this state yet, so entries are added to it in place: a new state for each would copy all before it.
  const entities: State['entities'] = {};
  state = { ...state, entities };

  /** Entries with no reason against them so far. */
  const sound = new Set<string>(entries.keys());
  const against = (id: string, code: CompileErrorCode, at: string, message: string) => {
    sound.delete(id);
    issue(code, `${paths.get(id)}${at}`, message);
  };

  const kindOf = (id: string) => registry.kinds.get(entries.get(id)!.kind);
  const shared = [...entries.keys()].filter((id) => kindOf(id)?.shared);
  // Shared entries first: they are the only entities a `ref` may name, each one after those before it.
  for (const id of [...shared, ...[...entries.keys()].filter((id) => !kindOf(id)?.shared)]) {
    const entry = entries.get(id)!;
    const kind = kindOf(id);
    if (!kind) {
      against(id, 'unknown', '.kind', `the ruleset declares no kind "${entry.kind}"`);
      continue;
    }
    const fields: Record<string, unknown> = {};
    for (const [name, given] of Object.entries(entry.fields)) {
      const spec = kind.fields.get(name);
      if (!spec) {
        against(id, 'unknown', `.fields.${name}`, `${kind.name} has no field "${name}"`);
        continue;
      }
      const value = normalize(spec.type, given);
      const reason = invalid(registry, world, state, spec.type, value);
      if (reason) against(id, 'type', `.fields.${name}`, reason);
      else fields[name] = value;
    }
    const given = entry.fields;
    entry.fields = fields;
    if (!kind.shared) continue;
    for (const spec of kind.fields.values()) {
      if (spec.default === undefined && !spec.init && !Object.hasOwn(given, spec.name)) {
        against(id, 'invalid', `.fields.${spec.name}`, `${kind.name} needs "${spec.name}"`);
      }
    }
    let built = fields as Record<string, Value>;
    if (sound.has(id)) {
      try {
        built = instantiate(registry, world, state, kind.name, id, fields);
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        against(id, 'invalid', '', error.message);
      }
    }
    entities[id] = freeze({ kind: kind.name, fields: built }, true);
  }
  Object.freeze(entities);

  for (const [id, entry] of entries) {
    entry.links.forEach((link, index) => {
      const at = `.links.${index}`;
      const relation = registry.relations.get(link.rel);
      if (!relation) return against(id, 'unknown', `${at}.rel`, `unknown relation "${link.rel}"`);
      if (!kindOf(id)) return;
      if (relation.from !== entry.kind) return against(id, 'invalid', `${at}.rel`, `${link.rel} joins from a ${relation.from}, not a ${entry.kind}`);
      const to = entries.get(link.to);
      if (to?.kind !== relation.to) return against(id, to ? 'type' : 'unknown', `${at}.to`, `"${link.to}" is not an entry of kind ${relation.to}`);
      if (!kindOf(id)!.shared) return;
      // A template is copied for each placement, so a shared entry would have no one copy to link to.
      if (!kindOf(link.to)!.shared) return against(id, 'invalid', `${at}.to`, `a shared entry links only to shared entries, and "${link.to}" is a template`);
      // A repeat is one link, as it is in a match.
      if (!state.links[link.rel]?.some(([a, b]) => a === id && b === link.to)) state = apply(state, { t: 'link', rel: link.rel, from: id, to: link.to });
    });
  }

  const session = new Session(registry, state, world);
  for (const id of shared) {
    if (!sound.has(id)) continue;
    try {
      for (const message of session.failedChecks(id)) issue('invalid', paths.get(id)!, message);
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      issue('invalid', paths.get(id)!, error.message);
    }
  }

  if (issues.length > 0) throw new CompileError(issues);
  return { registry, entries };
}
