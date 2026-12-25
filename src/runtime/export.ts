// Characters that outlive their match. An export holds entities and the steps
// that built them, and says which entity of those steps each one is. Loading a
// scenario replays the steps through the rules, and refuses a character whose
// fields or links are not what they give. What fills a slot becomes the
// scenario's own starting writes, so the new match's log needs no export to be
// replayed.

import { CompileError, RuleError, type CompileErrorCode, type Registry } from '../compile/program.ts';
import { FORMAT_VERSION, type BuildStep, type ExportDoc, type ExportedEntity, type Party, type ScenarioDoc } from '../format.ts';
import { versionSatisfies } from '../compile/layers.ts';
import { canonicalJson } from '../hash.ts';
import { refuse, type Issue } from '../validate.ts';
import type { Match } from './match.ts';
import { refsIn, renameRefs } from './placement.ts';
import { replay } from './replay.ts';
import { buildScenario, NO_CHARACTER, slotNames, type Brought, type Scenario, type ScenarioOptions } from './scenario.ts';
import { own, type State, type Value } from './state.ts';

type Say = (code: CompileErrorCode, path: string, message: string) => void;
type Origin = NonNullable<ExportedEntity['built']>;

/** What a list of build steps left behind. */
interface Built {
  /** The state each step ended in, by its index. */
  left: State[];
  /**
   * Every entity of a step that has gone on, into a later step or a slot. One goes on once: what a step left of a
   * character is not what an earlier one did, and a sword is not two swords.
   */
  gone: Set<string>;
}

const keyOf = ({ step, id }: Origin) => `${step} ${id}`;

/** Why a match is not one that a character can be proved by, or undefined. */
function unprovable({ outcome, log }: Match): string | undefined {
  if (!outcome) return 'the match has not ended, so its log is not complete';
  const chosen = log.find((entry) => entry.t === 'roll' && entry.override);
  if (chosen) return `the roll at entry ${chosen.seq} was overridden`;
  // Replay puts a referee's changes and rulings back as they were, so it proves none of them.
  const ruled = log.find((entry) => entry.by !== undefined);
  return ruled && `entry ${ruled.seq} is a referee's doing`;
}

const isShared = (registry: Registry, state: State, id: string) => registry.kinds.get(own(state.entities, id)?.kind ?? '')?.shared === true;

/**
 * The entities `ids`, whole, with the links between them and to shared entities, and every step that built them.
 * The first is the character: it is what fills a slot. A link to anything else is dropped, and a field that names
 * anything else is a `RuleError`.
 */
export function exportEntities(match: Match, ids: string[]): ExportDoc {
  const { registry, state, scenario } = match;
  const refused = (message: string) => new RuleError('not-allowed', message);
  const shared = (id: string) => isShared(registry, state, id);
  const taken = new Set(ids);
  if (ids.length === 0) throw refused('an export holds at least one entity');
  if (taken.size !== ids.length) throw refused('an export holds each entity once');
  const steps = [...(scenario.history?.steps ?? [])];
  // Core may give an id again once what arrived with it is destroyed, so what arrived is what no later entry created.
  const made = new Set(match.log.slice(scenario.setup.length + 1).flatMap((entry) => (entry.t === 'create' ? [entry.id] : [])));
  const builtAs = (id: string): Origin | undefined =>
    (scenario.doc.build ? { step: steps.length, id } : made.has(id) ? undefined : scenario.history?.built.get(id));
  const entities = ids.map((id): ExportedEntity => {
    const entity = own(state.entities, id);
    if (!entity) throw new RuleError('missing', `"${id}" is not a live entity`);
    if (shared(id)) throw refused(`"${id}" is of the shared kind ${entity.kind}: each match has its own, from its content`);
    for (const spec of registry.kinds.get(entity.kind)!.fields.values()) {
      const outside = refsIn(spec.type, entity.fields[spec.name]).find((ref) => !taken.has(ref as string) && !shared(ref as string));
      if (outside !== undefined) throw refused(`${id}.${spec.name} names "${outside}", which is neither exported nor shared`);
    }
    const built = builtAs(id);
    return { id, kind: entity.kind, fields: entity.fields, ...(built ? { built } : {}) };
  });
  if (scenario.doc.build) {
    const reason = unprovable(match);
    if (reason) throw refused(`the match cannot be replayed as a build: ${reason}`);
    steps.push({ scenario: scenario.doc, ...(scenario.history ? { characters: scenario.history.characters } : {}), log: match.log });
  }
  return structuredClone({
    format: FORMAT_VERSION,
    export: { ruleset: { id: registry.id, version: registry.version }, extensions: registry.layers.slice(1).map(({ id }) => id) },
    entities,
    links: Object.entries(state.links).flatMap(([rel, pairs]) =>
      pairs.filter(([from, to]) => taken.has(from) && (taken.has(to) || shared(to))).map(([from, to]) => ({ rel, from, to }))),
    build: { steps },
  });
}

const same = (a: unknown, b: unknown) => canonicalJson(a) === canonicalJson(b);

/** What arrives in a slot, with every field of its kinds, or undefined when there is a reason against one of its entities. */
function arrive(registry: Registry, { left, gone }: Built, { entities, links }: Party, say: Say): Brought | undefined {
  /** The id in the export of each entity that a step built. */
  const exported = new Map<string, string>();
  const ids = new Set<string>();
  let sound = true;
  const against: Say = (...reason) => {
    sound = false;
    say(...reason);
  };
  entities.forEach(({ id, built }, index) => {
    if (ids.has(id)) against('duplicate', `.entities.${index}`, `the export holds "${id}" twice`);
    ids.add(id);
    if (!built) return;
    const at = `.entities.${index}.built`;
    if (own(left[built.step]?.entities, built.id) === undefined) against('unknown', at, `step ${built.step} left no "${built.id}"`);
    else if (gone.has(keyOf(built))) against('duplicate', at, `"${built.id}" of step ${built.step} is in the export already, or went on into a later step`);
    gone.add(keyOf(built));
    exported.set(keyOf(built), id);
  });
  if (!sound) return undefined;

  /** The id in the export of what a step called `id`. A shared entity has one id everywhere. */
  const idHere = (step: number, id: string) => (isShared(registry, left[step], id) ? id : exported.get(keyOf({ step, id })));
  const whole = entities.map((entity, index) => {
    const fields = provedFields(registry, left, idHere, entity, index === 0, (code, path, message) => against(code, `.entities.${index}${path}`, message));
    return { ...entity, fields: fields ?? {} };
  });
  if (!sound) return undefined;

  // A relation that carries is taken as exported. Any other has the links its steps left between what is here.
  const unmet = [...new Set(entities.flatMap(({ built }) => (built ? [built.step] : [])))].flatMap((step) =>
    [...registry.relations].filter(([, { carry }]) => !carry).flatMap(([rel]) =>
      (own(left[step].links, rel) ?? []).flatMap(([wasFrom, wasTo]) => {
        const from = exported.get(keyOf({ step, id: wasFrom }));
        const to = idHere(step, wasTo);
        return from === undefined || to === undefined ? [] : [{ rel, from, to }];
      })));
  const held = links.map((link) => {
    if (registry.relations.get(link.rel)?.carry !== false) return link;
    const at = unmet.findIndex((made) => same(made, link));
    if (at < 0) return { ...link, against: `no build step left the link "${link.from}" ${link.rel} "${link.to}", and "${link.rel}" does not say carry` };
    unmet.splice(at, 1);
    return link;
  });
  for (const { rel, from, to } of unmet) against('invalid', '.links', `a build step left the link "${from}" ${rel} "${to}", which the export lacks, and "${rel}" does not say carry`);
  return { entities: whole, links: held };
}

/**
 * The fields an entity arrives with, in the order its kind declares them. Where a step built it, each field that does
 * not `carry` must be as built. Undefined when there is a reason against it.
 */
function provedFields(
  registry: Registry, left: State[], idHere: (step: number, id: string) => string | undefined,
  { id, kind: name, fields, built }: ExportedEntity, isCharacter: boolean, say: Say,
): Record<string, Value> | undefined {
  const kind = registry.kinds.get(name);
  if (!kind) return void say('unknown', '.kind', `the ruleset declares no kind "${name}"`);
  if (kind.shared) return void say('invalid', '.kind', `"${id}" is of the shared kind ${name}, which comes from content and not from an export`);
  if (!built && isCharacter) return void say('invalid', '', `no build step made "${id}", so nothing proves it`);
  const was = built && left[built.step].entities[built.id];
  if (was && was.kind !== name) return void say('invalid', '.kind', `"${id}" was built as a ${was.kind}, not a ${name}`);
  for (const field of Object.keys(fields)) {
    if (!kind.fields.has(field)) say('unknown', `.fields.${field}`, `${name} has no field "${field}"`);
  }
  const out: Record<string, Value> = {};
  for (const { name: field, type, carry, default: initial } of kind.fields.values()) {
    const value = own(fields, field) ?? (was ? undefined : initial);
    if (value === undefined) {
      say('invalid', `.fields.${field}`, `${name} needs "${field}"`);
      continue;
    }
    out[field] = value;
    if (!was || carry) continue;
    const before = was.fields[field];
    const absent = refsIn(type, before).find((ref) => idHere(built.step, ref as string) === undefined);
    if (absent !== undefined) say('invalid', `.fields.${field}`, `"${id}" was built with "${absent}", which the export lacks`);
    else {
      const expected = renameRefs(type, before, (ref) => idHere(built.step, ref)!);
      if (!same(value, expected)) say('invalid', `.fields.${field}`, `"${id}" was built with ${JSON.stringify(expected)}, not ${JSON.stringify(value)}`);
    }
  }
  return out;
}

/** What fills each of a scenario's slots, by name: what `take` makes of the character given for it. */
function fillSlots<T>(
  doc: ScenarioDoc, characters: Record<string, T>, issues: Issue[], take: (character: T, name: string, say: Say) => Brought | undefined,
): Map<string, Brought> {
  const filled = new Map<string, Brought>();
  for (const name of Object.keys(characters)) {
    if (!Object.hasOwn(doc.slots ?? {}, name)) issues.push({ code: 'unknown', path: `scenario.slots.${name}`, message: 'the scenario declares no such slot' });
  }
  for (const name of slotNames(doc)) {
    const say: Say = (code, path, message) => issues.push({ code, path: `scenario.slots.${name}${path}`, message });
    if (!Object.hasOwn(characters, name)) {
      say('invalid', '', NO_CHARACTER);
      continue;
    }
    const brought = take(characters[name], name, say);
    if (brought) filled.set(name, brought);
  }
  return filled;
}

/** Replays every step through the rules, and gives what they built, or undefined with the first reason against one. */
function rebuild(registry: Registry, steps: BuildStep[], options: ScenarioOptions, path: string, issues: Issue[]): Built | undefined {
  const built: Built = { left: [], gone: new Set() };
  for (const [index, step] of steps.entries()) {
    const at = `${path}.${index}`;
    const refused = (message: string) => void issues.push({ code: 'invalid', path: at, message: `step ${index}: ${message}` });
    if (step.scenario.build !== true) return refused('its scenario does not say build: true, so it builds nothing');
    let match: Match;
    try {
      const { scenario } = buildScenario(registry, step.scenario, options, (doc, against) =>
        fillSlots(doc, step.characters ?? {}, against, (party, _name, say) => arrive(registry, built, party, say)));
      match = replay(registry, scenario, step.log);
    } catch (error) {
      if (error instanceof RuleError) return refused(error.message);
      if (!(error instanceof CompileError)) throw error;
      issues.push(...error.issues.map((issue) => ({ ...issue, path: `${at}.${issue.path}`, message: `step ${index}: ${issue.message}` })));
      return undefined;
    }
    const reason = unprovable(match);
    if (reason) return refused(reason);
    built.left.push(match.state);
  }
  return built;
}

/** The histories of characters that meet, as one. */
class Histories {
  steps: BuildStep[] = [];
  readonly characters: Record<string, Party> = {};
  private keys: string[] = [];
  private gone = new Set<string>();

  /**
   * Adds the character for a slot. Characters that travelled together have steps in common, which are kept once. That
   * can't be when it would send one entity of a step two ways, as for a character that fills two slots: its steps are
   * then its own, and so is everything they built.
   */
  add(slot: string, { entities, links, build }: ExportDoc): void {
    if (!this.merge(slot, { entities, links }, build.steps, true)) this.merge(slot, { entities, links }, build.steps, false);
  }

  private merge(slot: string, party: Party, theirs: BuildStep[], sharing: boolean): boolean {
    const steps = [...this.steps];
    const keys = [...this.keys];
    const gone = new Set(this.gone);
    /** Where each of their steps is in `steps`. */
    const at: number[] = [];
    const moved = ({ entities, links }: Party): Party => ({
      entities: entities.map((entity) => (entity.built ? { ...entity, built: { step: at[entity.built.step], id: entity.built.id } } : entity)), links,
    });
    /** Whether none of these has gone on before. */
    const goes = ({ entities }: Party) => entities.every(({ built }) => !built || (!gone.has(keyOf(built)) && gone.add(keyOf(built))));
    for (const step of theirs) {
      const { characters } = step;
      const next: BuildStep = characters ? { ...step, characters: Object.fromEntries(Object.entries(characters).map(([name, one]) => [name, moved(one)])) } : step;
      const key = canonicalJson(next);
      let index = sharing ? keys.findIndex((other, there) => other === key && !at.includes(there)) : -1;
      if (index < 0) {
        index = steps.push(next) - 1;
        keys.push(key);
        if (!Object.values(next.characters ?? {}).every(goes)) return false;
      }
      at.push(index);
    }
    const character = moved(party);
    if (!goes(character)) return false;
    Object.assign(this, { steps, keys, gone });
    this.characters[slot] = character;
    return true;
  }
}

/** A scenario ready to play, or a `CompileError` with every reason against it, its characters' included. */
export function loadScenario(registry: Registry, raw: unknown, options: ScenarioOptions = {}): Scenario {
  const histories = new Histories();
  // Characters that travel together have one history, so it is replayed once.
  const rebuilt = new Map<string, Built | undefined>();
  const { scenario, ids } = buildScenario(registry, raw, options, (doc, issues) => fillSlots(doc, options.characters ?? {}, issues, (given, name, say) => {
    const at = `scenario.slots.${name}`;
    const refused = refuse('entityExport', at, given);
    issues.push(...refused);
    if (refused.length > 0) return undefined;
    const { ruleset, extensions } = given.export;
    let fits = true;
    const unfit = (path: string, message: string) => {
      fits = false;
      say('version', path, message);
    };
    if (ruleset.id !== registry.id || !versionSatisfies(registry.version, ruleset.version)) {
      unfit('.export.ruleset', `exported from ${ruleset.id}@${ruleset.version}, but the ruleset is ${registry.id}@${registry.version}`);
    }
    for (const extension of extensions) {
      if (!registry.layers.some((layer) => layer.id === extension)) unfit('.export.extensions', `needs the extension "${extension}", which is not loaded`);
    }
    if (!fits) return undefined;
    const { steps } = given.build;
    const key = canonicalJson(steps);
    if (!rebuilt.has(key)) rebuilt.set(key, rebuild(registry, steps, options, `${at}.build.steps`, issues));
    const built = rebuilt.get(key);
    const brought = built && arrive(registry, { left: built.left, gone: new Set(built.gone) }, given, say);
    if (brought) histories.add(name, given);
    return brought;
  }));
  if (ids.size === 0) return scenario;
  const { steps, characters } = histories;
  const built = new Map(Object.entries(characters).flatMap(([slot, { entities }]) =>
    entities.flatMap((entity) => (entity.built ? [[ids.get(slot)!.get(entity.id)!, entity.built] as const] : []))));
  // Copied, so that nothing done to an export later changes what this scenario's own exports say.
  return { ...scenario, history: structuredClone({ steps, characters, built }) };
}
