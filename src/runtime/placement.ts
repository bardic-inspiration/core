// What placing content entries creates: the shared entries they reach, each
// once for the match, and each placement's own copies of the templates its
// entry links to. Both are listed in the order of the content documents and
// their entries, so that a log never depends on how an entry was reached.

import type { Registry } from '../compile/program.ts';
import type { ExportDoc, ScenarioDoc } from '../format.ts';
import type { ValueType } from '../types.ts';
import type { ContentEntry, ContentLibrary } from './content.ts';

const inOrder = (content: ContentLibrary, ids: Set<string>): string[] => [...content.entries.keys()].filter((id) => ids.has(id));

/** The ids a value of `type` names, however deep. A value of the wrong shape names none. */
export function refsIn(type: ValueType, value: unknown): unknown[] {
  if (type.k === 'ref') return [value];
  if (type.k === 'list') return Array.isArray(value) ? value.flatMap((item) => refsIn(type.of, item)) : [];
  if (type.k !== 'map' || typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => [...refsIn(type.key, key), ...refsIn(type.val, item)]);
}

/** The shared entries reached by the placements, named by `from`, and by what fills the slots: through links and `ref` fields. */
export function sharedReached(
  registry: Registry, content: ContentLibrary, { entities = [], slots = {} }: ScenarioDoc, brought: Pick<ExportDoc, 'entities' | 'links'>,
): string[] {
  const seen = new Set<string>();
  const shared = new Set<string>();
  const refs = (kind: string, fields: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(fields)) {
      const spec = registry.kinds.get(kind)?.fields.get(name);
      for (const id of spec ? refsIn(spec.type, value) : []) reachShared(id as string);
    }
  };
  // What is named may also be an entity the scenario writes out itself, or one that a character brings.
  const reachShared = (id: string) => {
    const entry = content.entries.get(id);
    if (entry && registry.kinds.get(entry.kind)!.shared) reach(id);
  };
  const reach = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const entry = content.entries.get(id)!;
    if (registry.kinds.get(entry.kind)!.shared) shared.add(id);
    refs(entry.kind, entry.fields);
    for (const link of entry.links) reach(link.to);
  };
  for (const { from, fields } of entities) {
    const entry = from === undefined ? undefined : content.entries.get(from);
    if (!entry) continue;
    reach(from!);
    refs(entry.kind, fields ?? {});
  }
  for (const { kind, fields } of [...Object.values(slots), ...brought.entities]) refs(kind, fields ?? {});
  for (const { to } of brought.links) reachShared(to);
  return inOrder(content, shared);
}

export interface Placement {
  clones: { id: string; entry: ContentEntry }[];
  /** The links of the placed entity, then of each clone. */
  links: { rel: string; from: string; to: string }[];
}

/** The copies and links that placing the template `from` as `id` makes. */
export function placement(registry: Registry, content: ContentLibrary, from: string, id: string): Placement {
  const isShared = (entry: string) => registry.kinds.get(content.entries.get(entry)!.kind)!.shared;
  const templates = new Set([from]);
  // A set visits what is added to it while it is walked.
  for (const entry of templates) {
    for (const { to } of content.entries.get(entry)!.links) {
      if (!isShared(to)) templates.add(to);
    }
  }
  templates.delete(from);
  const copies = inOrder(content, templates);
  /** The entity that stands for an entry in this placement: the placement itself for the entry it places. */
  const idOf = (entry: string) => (isShared(entry) ? entry : entry === from ? id : `${id}/${entry}`);
  return {
    clones: copies.map((entry) => ({ id: idOf(entry), entry: content.entries.get(entry)! })),
    links: [from, ...copies].flatMap((entry) => content.entries.get(entry)!.links.map(({ rel, to }) => ({ rel, from: idOf(entry), to: idOf(to) }))),
  };
}
