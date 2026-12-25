// Modules: the documents a base ruleset may be written as, beside the ruleset
// document that lists them. They merge into one body in module order, each
// declaration owned by the document that declares it, so that `resolve.ts` can
// refuse a module's naming of what its `requires` does not cover.

import type { KitDoc, ModuleDoc, RulesBody, RulesetDoc } from '../format.ts';
import { refuse, type Issue } from '../validate.ts';
import { expandPatterns } from './layers.ts';

/** Who declared what. The ruleset document and extensions are `''`, which every module reaches. */
export interface Ownership {
  /** The module that declares a name, by a key such as `global turns` or `member token.value`. */
  owners: Map<string, string>;
  /** The module that wrote what is at a path of the merged document. The longest path that is here decides. */
  authors: Map<string, string>;
  /** What each module requires directly. */
  requires: Map<string, ReadonlySet<string>>;
}

/** The module that wrote what is at `path`, or `''` when none did. */
export function authorAt({ authors }: Ownership, path: string): string {
  for (let at = path; at !== ''; at = at.slice(0, Math.max(0, at.lastIndexOf('.')))) {
    const author = authors.get(at);
    if (author !== undefined) return author;
  }
  return '';
}

/** Why the module `author` may not name `what`, or undefined when it may. */
export function outOfReach({ owners, requires }: Ownership, author: string, key: string, what: string): string | undefined {
  const owner = owners.get(key);
  if (!author || !owner || owner === author || requires.get(author)!.has(owner)) return undefined;
  return `module "${author}" reaches ${what}, which module "${owner}" declares, and "${author}" does not require "${owner}" directly`;
}

/** The documents of the modules `base` lists, from those of a project's `modules/` by file name. */
export function listedModules(base: unknown, files: Record<string, unknown>): unknown[] {
  const listed = (base as { modules?: unknown } | null | undefined)?.modules;
  // A list that is not one is refused by `compile`, which is where to say so.
  return Array.isArray(listed) ? listed.filter((id) => Object.hasOwn(files, id)).map((id) => files[id]) : [];
}

/**
 * The modules the ruleset lists, in module order: each after what it requires, ties going to the earlier in the
 * list. Every reason the set of documents is refused is added to `issues`, and then there is no order.
 */
export function orderModules(base: RulesetDoc, given: ModuleDoc[], issues: Issue[]): ModuleDoc[] | undefined {
  const before = issues.length;
  const listed = base.modules ?? [];
  const byId = new Map<string, ModuleDoc>();
  given.forEach((doc, index) => {
    const { id } = doc.module;
    const path = `modules.${index}`;
    if (byId.has(id)) issues.push({ code: 'duplicate', path: `${path}.module.id`, message: `two modules have the id "${id}"` });
    else if (!listed.includes(id)) issues.push({ code: 'unknown', path: `${path}.module.id`, message: `module "${id}" is not listed in the ruleset's modules` });
    else byId.set(id, doc);
    const { ruleset } = doc;
    if (ruleset.id !== base.ruleset.id || ruleset.version !== base.ruleset.version) {
      issues.push({ code: 'version', path: `${path}.ruleset`, message: `module "${id}" is written for ${ruleset.id}@${ruleset.version}, but the ruleset is ${base.ruleset.id}@${base.ruleset.version}` });
    }
  });
  listed.forEach((id, index) => {
    if (!byId.has(id)) issues.push({ code: 'unknown', path: `ruleset.modules.${index}`, message: `module "${id}" is listed but was not given` });
  });
  for (const doc of byId.values()) {
    for (const required of doc.requires ?? []) {
      if (!listed.includes(required)) issues.push({ code: 'unknown', path: `modules.${doc.module.id}.requires`, message: `requires "${required}", which the ruleset does not list` });
    }
  }
  if (issues.length > before) return undefined;

  const ordered: ModuleDoc[] = [];
  const placed = new Set<string>();
  const waitsFor = (id: string): string | undefined => (byId.get(id)!.requires ?? []).find((required) => !placed.has(required));
  for (let next = listed.find((id) => waitsFor(id) === undefined); next !== undefined; next = listed.find((id) => !placed.has(id) && waitsFor(id) === undefined)) {
    placed.add(next);
    ordered.push(byId.get(next)!);
  }
  const stuck = listed.find((id) => !placed.has(id));
  if (stuck === undefined) return ordered;
  // Every module left waits for another that is left, so following what one waits for comes round.
  const walked: string[] = [];
  let at = stuck;
  while (!walked.includes(at)) {
    walked.push(at);
    at = waitsFor(at)!;
  }
  const cycle = [...walked.slice(walked.indexOf(at)), at];
  issues.push({ code: 'cycle', path: `modules.${at}.requires`, message: `circular requires: ${cycle.join(' -> ')}` });
  return undefined;
}

type Json = Record<string, any>;

/** Refuses a composed derived value that a document declares without a source of its own. */
export function refuseUnsourced(declaration: Json, path: string, issues: Issue[]): void {
  if (declaration.combine === undefined || Object.keys(declaration.sources ?? {}).length > 0) return;
  issues.push({ code: 'invalid', path, message: 'a composed derived value has no source in the document that declares it' });
}

/** What a document adds to a derived value that it does not declare. */
interface Contribution { id: string; prefix: string; kind: string; name: string; declaration: Json }

/**
 * Adds each contribution's sources to its value, once every value is declared: the owner's sources come first, then
 * each other document's in the order the documents merge.
 */
function addSources(contributions: Contribution[], kinds: Json, ownership: Ownership, issues: Issue[]): void {
  for (const { id, prefix, kind, name, declaration } of contributions) {
    const at = `kinds.${kind}.derived.${name}`;
    const what = `derived value "${kind}.${name}"`;
    const refused = (code: Issue['code'], path: string, message: string) => issues.push({ code, path: `${prefix}.${path}`, message });
    const members = kinds[kind].derived;
    // Nothing declares it, so what `resolve.ts` finds missing says why it is refused.
    if (!Object.hasOwn(members, name)) {
      members[name] = structuredClone(declaration);
      continue;
    }
    const target = members[name];
    const why = outOfReach(ownership, id, `member ${kind}.${name}`, what);
    if (why) refused('closed', at, why);
    const owner = who(ownership.owners.get(`member ${kind}.${name}`)!);
    if (target.combine === undefined) {
      refused('duplicate', at, `${what} is declared by ${owner} and is not composed, so ${who(id)} may not add to it`);
      continue;
    }
    const { sources, ...said } = declaration;
    for (const [key, given] of Object.entries(said)) {
      if (given !== target[key]) refused('duplicate', `${at}.${key}`, `"${key}" of ${what} is said by ${owner}, and ${who(id)} may not change it`);
    }
    for (const [source, expression] of Object.entries(sources as Json)) {
      const added = (target.sources ??= {});
      if (Object.hasOwn(added, source)) refused('duplicate', `${at}.sources.${source}`, `source "${source}" of ${what} is already declared`);
      else {
        added[source] = expression;
        ownership.authors.set(`${at}.sources.${source}`, id);
      }
    }
  }
}

/** What the ruleset may declare by name, once among all its documents, and what a declaration of each is called. */
const NAMED: Record<string, string> = {
  tables: 'table', functions: 'function', globals: 'global', relations: 'relation', signals: 'signal', procedures: 'procedure', intents: 'intent', reports: 'report',
};
const who = (id: string): string => (id ? `module "${id}"` : 'the ruleset document');

/**
 * The body of the ruleset document and then of each module in `ordered`, with each document's `uses` expanded.
 * A document may add to a kind, an enum or a menu that another declares, and react to its signals; it may declare
 * nothing that another has declared.
 */
export function mergeModules(
  base: RulesetDoc, body: RulesBody, ordered: ModuleDoc[], kit: KitDoc | undefined, issues: Issue[],
): { body: Json; ownership: Ownership } {
  const merged: Json = {};
  const ownership: Ownership = {
    owners: new Map(), authors: new Map(),
    requires: new Map(ordered.map((doc) => [doc.module.id, new Set(doc.requires ?? [])])),
  };
  const { owners, authors } = ownership;
  const documents = [
    { id: '', prefix: 'ruleset', body },
    ...ordered.map(({ format: _format, module, ruleset: _ruleset, requires: _requires, ...rest }) => ({ id: module.id, prefix: `modules.${module.id}`, body: rest as RulesBody })),
  ];

  // Who may say what a kind is: the ruleset document, when it says anything of it, and otherwise the first module to name it.
  const kindSaidBy = new Map<string, string>();
  const contributions: Contribution[] = [];

  for (const { id, prefix, body: written } of documents) {
    const refused = (code: Issue['code'], path: string, message: string) => issues.push({ code, path: `${prefix}.${path}`, message });
    /** Claims a name for this document, unless one has it. */
    const declare = (key: string, what: string, path: string): boolean => {
      const owner = owners.get(key);
      if (owner === undefined) owners.set(key, id);
      else refused('duplicate', path, `${what} is declared by ${who(owner)}; ${who(id)} may not declare it again`);
      return owner === undefined;
    };
    /** Claims a name that any document may add to, and refuses an addition from a module that cannot reach it. */
    const join = (key: string, what: string, path: string): void => {
      if (!owners.has(key)) owners.set(key, id);
      const why = outOfReach(ownership, id, key, what);
      if (why) refused('closed', path, why);
    };
    const append = (list: unknown[], item: unknown, at: string): void => {
      authors.set(`${at}.${list.length}`, id);
      list.push(structuredClone(item));
    };

    // Substitution can produce shapes no document was checked for, and the merge reads them.
    const expanded = expandPatterns(written, kit, prefix, issues, prefix) as Json;
    const misshapen = refuse('ruleset', prefix, { format: base.format, ruleset: base.ruleset, ...expanded });
    if (misshapen.length > 0) {
      issues.push(...misshapen);
      continue;
    }

    for (const [section, value] of Object.entries(expanded)) {
      if (section === 'seats' || section === 'space' || section === 'flow') {
        if (!declare(section, `"${section}"`, section)) continue;
        authors.set(section, id);
        for (const layer of Object.keys(value.layers ?? {})) owners.set(`layer ${layer}`, id);
        for (const path of Object.keys(value.paths ?? {})) owners.set(`path ${path}`, id);
        merged[section] = structuredClone(value);
      } else if (section === 'reactions') {
        for (const reaction of value) append((merged.reactions ??= []), reaction, 'reactions');
      } else if (section === 'enums' || section === 'menus') {
        const lists = (merged[section] ??= {});
        for (const [name, items] of Object.entries(value as Record<string, string[]>)) {
          const kind = section === 'enums' ? 'enum' : 'menu';
          join(`${kind} ${name}`, `${kind} "${name}"`, `${section}.${name}`);
          const list: string[] = (lists[name] ??= []);
          for (const item of items) if (!list.includes(item)) append(list, item, `${section}.${name}`);
        }
      } else if (section === 'kinds') {
        const kinds = (merged.kinds ??= {});
        for (const [name, kind] of Object.entries(value as Json)) {
          const at = `kinds.${name}`;
          join(`kind ${name}`, `kind "${name}"`, at);
          if (id && !authors.has(at)) authors.set(at, id);
          const target = (kinds[name] ??= {});
          for (const [key, given] of Object.entries(kind as Json)) {
            if (key === 'fields' || key === 'derived') {
              const members = (target[key] ??= {});
              for (const [member, declaration] of Object.entries(given as Json)) {
                const said = declaration as Json;
                if (key === 'derived' && said.sources !== undefined && said.value === undefined
                  && (Object.hasOwn(members, member) || (said.type === undefined && said.combine === undefined))) {
                  contributions.push({ id, prefix, kind: name, name: member, declaration: said });
                  continue;
                }
                const what = `${key === 'fields' ? 'field' : 'derived value'} "${name}.${member}"`;
                if (!declare(`member ${name}.${member}`, what, `${at}.${key}.${member}`)) continue;
                authors.set(`${at}.${key}.${member}`, id);
                members[member] = structuredClone(declaration);
                if (key === 'derived') refuseUnsourced(said, `${prefix}.${at}.derived.${member}`, issues);
              }
            } else if (key === 'checks') {
              for (const check of given) append((target.checks ??= []), check, `${at}.checks`);
            } else {
              const sayer = kindSaidBy.get(name) ?? (id ? authors.get(at)! : '');
              if (sayer === id) {
                kindSaidBy.set(name, id);
                authors.set(`${at}.${key}`, id);
                target[key] = structuredClone(given);
              } else refused('duplicate', `${at}.${key}`, `"${key}" of kind "${name}" is said by ${who(sayer)}, and by no other document`);
            }
          }
        }
      } else {
        const entries = (merged[section] ??= {});
        for (const [name, declaration] of Object.entries(value as Json)) {
          const what = NAMED[section];
          if (!declare(`${what} ${name}`, `${what} "${name}"`, `${section}.${name}`)) continue;
          // A signal's name may hold dots, so its author is recorded for what a signal holds, by name.
          for (const part of section === 'signals' ? ['.params', '.returns'] : ['']) authors.set(`${section}.${name}${part}`, id);
          if (section === 'relations') {
            const { from, to, inverse } = declaration;
            for (const member of [`${from}.${name}`, ...(inverse ? [`${to}.${inverse}`] : [])]) {
              if (!owners.has(`member ${member}`)) owners.set(`member ${member}`, id);
            }
          }
          entries[name] = structuredClone(declaration);
        }
      }
    }
  }
  addSources(contributions, merged.kinds, ownership, issues);
  return { body: merged, ownership };
}
