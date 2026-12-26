// Layers: the pattern kit expands into each layer, the base's modules merge into
// it, and extensions merge onto it under its `open` list. The result is one plain document,
// the input to `resolve.ts`.

import type { ExtensionDoc, KitDoc, ModuleDoc, PatternUse, RulesBody, RulesetDoc } from '../format.ts';
import { own } from '../runtime/state.ts';
import { body as sections } from '../schemas/ruleset.ts';
import { refuse, type Issue } from '../validate.ts';
import { mergeModules, orderModules, refuseUnsourced, type Ownership } from './modules.ts';

type Json = unknown;
const isObject = (value: Json): value is Record<string, Json> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Replaces `${param}` in every key and string. A string that is exactly one placeholder takes the raw value. */
function substitute(node: Json, args: Record<string, Json>, where: string, issues: Issue[]): Json {
  const lookup = (key: string): Json => {
    if (!Object.hasOwn(args, key)) {
      issues.push({ code: 'unknown', path: where, message: `pattern body uses \${${key}}, which is not one of its params` });
      return '';
    }
    return args[key];
  };
  const text = (source: string): Json => {
    const whole = /^\$\{(\w+)\}$/.exec(source);
    if (whole) return lookup(whole[1]);
    return source.replace(/\$\{(\w+)\}/g, (_, key: string) => String(lookup(key)));
  };
  if (typeof node === 'string') return text(node);
  if (Array.isArray(node)) return node.map((item) => substitute(item, args, where, issues));
  if (isObject(node)) {
    return Object.fromEntries(
      Object.entries(node).map(([key, value]) => [String(text(key)), substitute(value, args, where, issues)]),
    );
  }
  return node;
}

/** Sets a key as the object's own whatever its name: assigning to `__proto__` would replace or write through a prototype. */
const define = (target: Record<string, Json>, key: string, value: Json): void => {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
};

const equal = (a: Json, b: Json): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Lists read by position, which merging two would reorder or lengthen: the params of a function or a path, which a
 * call's arguments follow, and the bounds of a size.
 */
const POSITIONAL = /^((functions|space\.paths)\.[^.]+\.params|space\.size\.(min|max))$/;

/**
 * Merges `source` into `target` within one layer. Maps merge by key, lists of
 * scalars union, lists of objects append, and two different values at the
 * same place are a conflict.
 */
function mergeInto(target: Record<string, Json>, source: Record<string, Json>, root: string, issues: Issue[], path = ''): void {
  for (const [key, value] of Object.entries(source)) {
    const at = path ? `${path}.${key}` : key;
    const existing = own(target, key);
    const conflict = () => issues.push({ code: 'duplicate', path: root ? `${root}.${at}` : at, message: 'declared twice with different values' });
    if (existing === undefined) define(target, key, structuredClone(value));
    else if (POSITIONAL.test(at)) {
      if (!equal(existing, value)) conflict();
    } else if (isObject(existing) && isObject(value)) mergeInto(existing, value, root, issues, at);
    else if (Array.isArray(existing) && Array.isArray(value)) {
      for (const item of value) {
        if (isObject(item) || !existing.some((have) => equal(have, item))) existing.push(structuredClone(item));
      }
    } else if (!equal(existing, value)) conflict();
  }
}

/** Expands a layer's `uses` and merges the layer's own declarations over them. `root` starts the path of a conflict. */
export function expandPatterns(layer: RulesBody, kit: KitDoc | undefined, prefix: string, issues: Issue[], root = ''): RulesBody {
  const { uses = [], ...rest } = layer;
  const out: Record<string, Json> = {};
  uses.forEach((use: PatternUse, index) => {
    const where = `${prefix}.uses.${index}`;
    const pattern = own(kit?.patterns, use.pattern);
    if (!pattern) {
      issues.push({ code: 'unknown', path: where, message: `unknown pattern "${use.pattern}"` });
      return;
    }
    const args: Record<string, Json> = {};
    for (const [name, spec] of Object.entries(pattern.params)) {
      if (use.with && Object.hasOwn(use.with, name)) args[name] = use.with[name];
      else if ('default' in spec) args[name] = spec.default;
      else issues.push({ code: 'invalid', path: where, message: `pattern "${use.pattern}" needs "${name}"` });
    }
    for (const name of Object.keys(use.with ?? {})) {
      if (!Object.hasOwn(pattern.params, name)) issues.push({ code: 'unknown', path: `${where}.with.${name}`, message: `pattern "${use.pattern}" has no param "${name}"` });
    }
    mergeInto(out, substitute(pattern.emits, args, where, issues) as Record<string, Json>, root, issues);
  });
  mergeInto(out, rest as Record<string, Json>, root, issues);
  return out as RulesBody;
}

type Change = 'add' | 'append' | 'replace';

/**
 * Whether the base's `open` list allows a change at `path`. An entry `x`
 * opens everything at or under x. An entry `x.+` allows only additions
 * directly under x: a new key, or a new item when x is a list. `*` stands
 * for any one key.
 */
function isOpen(open: string[], path: string, change: Change): boolean {
  const at = path.split('.');
  const matches = (pattern: string[], target: string[]) =>
    pattern.length === target.length && pattern.every((part, index) => part === '*' || part === target[index]);
  return open.some((entry) => {
    const parts = entry.split('.');
    if (parts[parts.length - 1] !== '+') return parts.length <= at.length && matches(parts, at.slice(0, parts.length));
    const parent = parts.slice(0, -1);
    if (change === 'add') return matches(parent, at.slice(0, -1));
    return change === 'append' && matches(parent, at);
  });
}

/**
 * Whether a base declares what an `open` path names, where `*` stands for any key that leads on. An entry that names
 * nothing opens nothing that was meant.
 */
function namesSomething(said: Json | undefined, parts: string[]): boolean {
  const [part, ...rest] = parts;
  if (part === undefined) return true;
  if (!isObject(said)) return false;
  const under = part === '*' ? Object.values(said) : [own(said, part)];
  return under.some((value) => value !== undefined && namesSomething(value, rest));
}

const isComposed = (declaration: Record<string, Json>, path: string): boolean =>
  /^kinds\.[^.]+\.derived\.[^.]+$/.test(path) && own(declaration, 'combine') !== undefined;

/**
 * What an extension says of a composed derived value, less what it may not say however open the base: a `value`,
 * another `type` or `combine`, or a source name that is taken.
 */
function onlyAdded(
  existing: Record<string, Json>, said: Record<string, Json>, path: string, prefix: string, issues: Issue[],
): Record<string, Json> {
  const refuse = (at: string, message: string) => issues.push({ code: 'duplicate', path: `${prefix}.${path}.${at}`, message });
  const added = { ...said };
  for (const key of ['value', 'type', 'combine', 'each']) {
    if (added[key] === undefined || equal(added[key], existing[key])) continue;
    refuse(key, `"${key}" of a composed derived value is said by the document that declares it`);
    delete added[key];
  }
  if (isObject(added.sources)) {
    const taken = own(existing, 'sources') ?? {};
    added.sources = Object.fromEntries(Object.entries(added.sources).filter(([name]) => {
      if (!Object.hasOwn(taken as object, name)) return true;
      refuse(`sources.${name}`, `source "${name}" is already declared`);
      return false;
    }));
  }
  return added;
}

/** Refuses each composed derived value of `doc` that has no source and is not yet known to. */
function refuseAllUnsourced(doc: Record<string, Json>, prefix: string, known: Set<string>, issues: Issue[]): void {
  for (const [kind, said] of Object.entries((doc.kinds ?? {}) as Record<string, { derived?: Record<string, Record<string, Json>> }>)) {
    for (const [name, declaration] of Object.entries(said.derived ?? {})) {
      const path = `kinds.${kind}.derived.${name}`;
      if (known.has(path)) continue;
      const before = issues.length;
      refuseUnsourced(declaration, `${prefix}.${path}`, issues);
      if (issues.length > before) known.add(path);
    }
  }
}

/** Merges an extension onto the base, refusing every change the base does not mark open. `wrote` is told each path it writes. */
function mergeExtension(
  target: Record<string, Json>, source: Record<string, Json>, open: string[], path: string, prefix: string, issues: Issue[],
  wrote: (path: string) => void,
): void {
  for (const [key, value] of Object.entries(source)) {
    const at = path ? `${path}.${key}` : key;
    const existing = own(target, key);
    const refuse = (what: string) =>
      issues.push({ code: 'closed', path: `${prefix}.${at}`, message: `${what}, but the base ruleset does not mark "${at}" open` });
    if (existing === undefined) {
      if (isOpen(open, at, 'add')) {
        define(target, key, structuredClone(value));
        wrote(at);
      } else refuse('adds this');
    } else if (POSITIONAL.test(at) && !equal(existing, value)) {
      if (isOpen(open, at, 'replace')) {
        define(target, key, structuredClone(value));
        wrote(at);
      } else refuse('replaces this');
    } else if (isObject(existing) && isObject(value)) {
      const added = isComposed(existing, at) ? onlyAdded(existing, value, at, prefix, issues) : value;
      mergeExtension(existing, added, open, at, prefix, issues, wrote);
    } else if (Array.isArray(existing) && Array.isArray(value)) {
      if (isOpen(open, at, 'append')) {
        for (const item of value) {
          if (isObject(item) || !existing.some((have) => equal(have, item))) {
            wrote(`${at}.${existing.length}`);
            existing.push(structuredClone(item));
          }
        }
      } else refuse('appends to this');
    } else if (!equal(existing, value)) {
      if (isOpen(open, at, 'replace')) {
        define(target, key, structuredClone(value));
        wrote(at);
      } else refuse('replaces this');
    }
  }
}

const SEMVER = /^\d+\.\d+\.\d+$/;

/** `1.4.2` satisfies a requirement of `1.2.0`: same major (same minor too while major is 0), and not older. */
export function versionSatisfies(actual: string, wanted: string): boolean {
  if (!SEMVER.test(actual) || !SEMVER.test(wanted)) return false;
  const a = actual.split('.').map(Number);
  const w = wanted.split('.').map(Number);
  if (a[0] !== w[0]) return false;
  if (a[0] === 0 && a[1] !== w[1]) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== w[i]) return a[i] > w[i];
  }
  return true;
}

export interface LayerInput {
  kit?: unknown;
  base: unknown;
  /** The documents of the modules the base lists, as parsed, in any order. */
  modules?: unknown[];
  extensions?: unknown[];
}

export interface Layered {
  /** The merged document, with no `uses` left in it. */
  doc: RulesetDoc;
  /** The id and version of every layer that went in, base first. */
  layers: { id: string; version: string }[];
  /** Who declared what, in a ruleset with modules. */
  ownership?: Ownership;
}

/** Validates each document's structure and merges them. Issues are collected, never thrown. */
export function layer(input: LayerInput, issues: Issue[]): Layered | undefined {
  const structure = (which: 'ruleset' | 'module' | 'extension' | 'kit', doc: unknown, prefix: string): boolean => {
    const found = refuse(which, prefix, doc);
    issues.push(...found);
    return found.length === 0;
  };

  // A fault in one document does not hide another's.
  if (input.kit !== undefined) structure('kit', input.kit, 'kit');
  structure('ruleset', input.base, 'ruleset');
  // A module's sections are a ruleset's, so what they hold is checked as a ruleset with those sections.
  (input.modules ?? []).forEach((raw, index) => {
    if (!structure('module', raw, `modules.${index}`)) return;
    const { format, module: _module, ruleset, requires: _requires, ...body } = raw as ModuleDoc;
    structure('ruleset', { format, ruleset, ...body }, `modules.${index}`);
  });
  (input.extensions ?? []).forEach((raw, index) => structure('extension', raw, `extensions.${index}`));
  if (issues.length > 0) return undefined;

  const kit = input.kit as KitDoc | undefined;
  const base = input.base as RulesetDoc;
  const { format, ruleset, open = [], modules: _listed, ...baseBody } = base;
  const ordered = orderModules(base, (input.modules ?? []) as ModuleDoc[], issues);
  if (!ordered) return undefined;
  const { body: merged, ownership } = ordered.length > 0
    ? mergeModules(base, baseBody, ordered, kit, issues)
    : { body: expandPatterns(baseBody, kit, 'ruleset', issues, 'ruleset') as Record<string, Json>, ownership: undefined };
  // Held to the whole base, before any extension adds to it.
  open.forEach((entry, index) => {
    const parts = entry.split('.');
    // A section's name alone also opens adding that section, where the base has none.
    if (parts.length === 1 && Object.hasOwn(sections, parts[0])) return;
    if (parts[parts.length - 1] === '+') parts.pop();
    if (!namesSomething(merged, parts)) {
      issues.push({ code: 'unknown', path: `ruleset.open.${index}`, message: `"${entry}" names nothing the base ruleset declares` });
    }
  });
  const layers = [{ id: ruleset.id, version: ruleset.version }];
  // `mergeModules` has asked each module for its own sources.
  const unsourced = new Set<string>();
  if (!ownership) refuseAllUnsourced(merged, 'ruleset', unsourced, issues);

  (input.extensions ?? []).forEach((raw, index) => {
    const prefix = `extensions.${index}`;
    const { format: _format, extension, extends: wants, ...body } = raw as ExtensionDoc;
    if (wants.id !== ruleset.id || !versionSatisfies(ruleset.version, wants.version)) {
      issues.push({ code: 'version', path: `${prefix}.extends`, message: `extends ${wants.id}@${wants.version}, but the base is ${ruleset.id}@${ruleset.version}` });
      return;
    }
    const expanded = expandPatterns(body, kit, prefix, issues, prefix) as Record<string, Json>;
    mergeExtension(merged, expanded, open, '', prefix, issues, (path) => ownership?.authors.set(path, ''));
    refuseAllUnsourced(merged, prefix, unsourced, issues);
    layers.push({ id: extension.id, version: extension.version });
  });

  const doc = { format, ruleset, open, ...merged } as RulesetDoc;
  // Substitution can produce shapes no single layer was checked for.
  if (!structure('ruleset', doc, 'ruleset')) return undefined;
  return { doc, layers, ...(ownership ? { ownership } : {}) };
}
