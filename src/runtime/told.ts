// Which entries of a catalogue an agent has been told of.
//
// A kind that is public and `content: shared` is a catalogue: everyone who
// hears of an entry knows what it is, but a match holds only the entries that
// somebody in it uses, so which ones it holds is news. An agent is given an
// entry once something it was told, or that everyone is told, names it.

import type { KindSpec, Registry } from '../compile/program.ts';
import type { ValueType } from '../types.ts';
import type { Option } from './match.ts';
import { idsOf, own, recalled, type Entity, type Held, type State, type Value } from './state.ts';

const catalogues = new WeakMap<Registry, ReadonlySet<string>>();

/** The kinds that are catalogues: public, with each entry shared by all who use it. */
export function catalogueKinds(registry: Registry): ReadonlySet<string> {
  let known = catalogues.get(registry);
  if (!known) catalogues.set(registry, known = new Set([...registry.kinds.values()].filter((kind) => kind.public && kind.shared).map(({ name }) => name)));
  return known;
}

/** Every string in a value of `type` that can be an entity's id, however deep. An enum's value and a seat never name one. */
export function namesIn(type: ValueType, value: Value | undefined, into: Set<string>): void {
  if (value === undefined || value === null) return;
  if (type.k === 'ref' || type.k === 'string') into.add(value as string);
  else if (type.k === 'list') for (const item of value as Value[]) namesIn(type.of, item, into);
  else if (type.k === 'map') {
    for (const [key, item] of Object.entries(value as Record<string, Value>)) {
      namesIn(type.key, key, into);
      namesIn(type.val, item, into);
    }
  }
}

/** What is named by all that an agent holds and recalls of one report type. State never changes, so it stands until what is held is replaced. */
const heldNames = new WeakMap<Held, ReadonlySet<string>>();

function namesHeld(held: Held, fields: ReadonlyMap<string, ValueType>): ReadonlySet<string> {
  let known = heldNames.get(held);
  if (!known) {
    const names = new Set<string>();
    for (const [key, experience] of Object.entries(held)) {
      for (const given of [experience.current?.fields, recalled(experience)]) {
        if (!given) continue;
        names.add(key);
        for (const [name, type] of fields) namesIn(type, given[name], names);
      }
    }
    if (Object.isFrozen(held)) heldNames.set(held, names);
    known = names;
  }
  return known;
}

/** What the public fields of an entity name: of a catalogue's entry, by an entity type alone, since its text is only text. */
const fieldNames = new WeakMap<KindSpec, WeakMap<Entity, ReadonlySet<string>>>();

function namesOf(kind: KindSpec, entity: Entity): ReadonlySet<string> {
  let known = fieldNames.get(kind);
  if (!known) fieldNames.set(kind, known = new WeakMap());
  let names = known.get(entity);
  if (!names) {
    const found = new Set<string>();
    for (const { name, type, public: shown } of kind.fields.values()) {
      if (shown && (!kind.shared || holdsRef(type))) namesIn(type, entity.fields[name], found);
    }
    names = found;
    if (Object.isFrozen(entity)) known.set(entity, names);
  }
  return names;
}

const holdsRef = (type: ValueType): boolean =>
  type.k === 'ref' || (type.k === 'list' && holdsRef(type.of)) || (type.k === 'map' && holdsRef(type.val));

/**
 * The ids of the catalogue entries that `agents` have been told of between them: those named by their reports, by what
 * they recall, by `options`, and by the public globals and entities that everyone knows, and those that these name in
 * turn or are linked to.
 */
export function toldEntries(registry: Registry, state: State, agents: readonly string[], options: readonly Option[]): ReadonlySet<string> {
  const catalogue = catalogueKinds(registry);
  const told = new Set<string>();
  if (catalogue.size === 0) return told;
  const add = (names: Iterable<string>) => {
    for (const id of names) if (catalogue.has(own(state.entities, id)?.kind ?? '')) told.add(id);
  };
  add(agents);
  for (const agent of agents) {
    const reports = own(state.experience, agent) ?? {};
    for (const [name, held] of Object.entries(reports)) add(namesHeld(held, registry.reports.get(name)!.fields));
  }
  add(optionNames(registry, options));
  const everyone = new Set<string>();
  for (const { name, type, public: shown } of registry.globals.values()) if (shown) namesIn(type, state.game[name], everyone);
  add(everyone);
  for (const entity of Object.values(state.entities)) {
    const kind = registry.kinds.get(entity.kind)!;
    if (kind.public && !kind.shared) add(namesOf(kind, entity));
  }
  // An entry's own links never change, and bring what they lead to into every match that holds it.
  const links = [...registry.relations].filter(([, { from, to }]) => catalogue.has(from) && catalogue.has(to)).map(([rel]) => state.links[rel] ?? []);
  // A set visits what is added to it while it is walked.
  for (const id of told) {
    const entity = state.entities[id];
    add(namesOf(registry.kinds.get(entity.kind)!, entity));
    for (const pairs of links) add(pairs.filter(([from]) => from === id).map(([, to]) => to));
  }
  return told;
}

/** What options name by the values of their parameters. */
export function optionNames(registry: Registry, options: readonly Option[]): ReadonlySet<string> {
  const names = new Set<string>();
  for (const { intent, params } of options) {
    for (const { name, type } of registry.intents.get(intent)?.params ?? []) namesIn(type, own(params, name), names);
  }
  return names;
}

/** The catalogue entries a match holds that are not among `told`. */
export function untoldEntries(registry: Registry, state: State, told: ReadonlySet<string>): ReadonlySet<string> {
  return new Set([...catalogueKinds(registry)].flatMap((kind) => idsOf(state, kind).filter((id) => !told.has(id))));
}

/** The state without the catalogue entries that are not among `told`, nor their links, or the state itself when all are. */
export function withoutUntold(registry: Registry, state: State, told: ReadonlySet<string>): State {
  const hidden = untoldEntries(registry, state, told);
  if (hidden.size === 0) return state;
  const shown = ([from, to]: [string, string]) => !hidden.has(from) && !hidden.has(to);
  return Object.freeze({
    ...state,
    entities: Object.freeze(Object.fromEntries(Object.entries(state.entities).filter(([id]) => !hidden.has(id)))),
    links: Object.freeze(Object.fromEntries(Object.entries(state.links).map(([rel, pairs]) => [rel, pairs.every(shown) ? pairs : pairs.filter(shown)]))),
  });
}
