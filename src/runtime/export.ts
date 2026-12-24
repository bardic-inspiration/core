// Characters that outlive their match. An export holds entities and the steps
// that built them. Loading a scenario replays those steps through the rules,
// and refuses a character whose fields are not what its steps give. What fills
// a slot becomes the scenario's own starting writes, so the new match's log
// needs no export to be replayed.

import { CompileError, RuleError, type CompileErrorCode, type Registry } from '../compile/program.ts';
import { FORMAT_VERSION, type BuildStep, type ExportDoc, type ScenarioDoc } from '../format.ts';
import { versionSatisfies } from '../compile/layers.ts';
import { canonicalJson, hashScenario } from '../hash.ts';
import { refuse, type Issue } from '../validate.ts';
import type { Match } from './match.ts';
import { refsIn } from './placement.ts';
import { replay } from './replay.ts';
import { buildScenario, slotNames, type Brought, type Filling, type Scenario, type ScenarioOptions } from './scenario.ts';
import { own, type Entity, type GameEvent, type Value } from './state.ts';

type Exported = ExportDoc['entities'][number];
type Say = (code: CompileErrorCode, path: string, message: string) => void;

/** What the steps so far have built, by id. Two characters' steps may each have built an entity of one id. */
type Built = Map<string, Entity[]>;

/** Why a match is not one that a character can be proved by, or undefined. */
function unprovable({ outcome, log }: Match): string | undefined {
  if (!outcome) return 'the match has not ended, so its log is not complete';
  const chosen = log.find((entry) => entry.t === 'roll' && entry.override);
  return chosen && `the roll at entry ${chosen.seq} was overridden`;
}

/**
 * The entities `ids`, whole, with the links between them and to shared entities, and every step that built them.
 * The first is the character: it is what fills a slot. A link to anything else is dropped, and a field that names
 * anything else is a `RuleError`.
 */
export function exportEntities(match: Match, ids: string[]): ExportDoc {
  const { registry, state, scenario } = match;
  const refused = (message: string) => new RuleError('not-allowed', message);
  const isShared = (id: string) => registry.kinds.get(own(state.entities, id)?.kind ?? '')?.shared === true;
  const taken = new Set(ids);
  if (ids.length === 0) throw refused('an export holds at least one entity');
  if (taken.size !== ids.length) throw refused('an export holds each entity once');
  const entities = ids.map((id): Exported => {
    const entity = own(state.entities, id);
    if (!entity) throw new RuleError('missing', `"${id}" is not a live entity`);
    if (isShared(id)) throw refused(`"${id}" is of the shared kind ${entity.kind}: each match has its own, from its content`);
    for (const spec of registry.kinds.get(entity.kind)!.fields.values()) {
      const outside = refsIn(spec.type, entity.fields[spec.name]).find((ref) => !taken.has(ref as string) && !isShared(ref as string));
      if (outside !== undefined) throw refused(`${id}.${spec.name} names "${outside}", which is neither exported nor shared`);
    }
    return { id, kind: entity.kind, fields: entity.fields };
  });
  const steps = [...(scenario.history ?? [])];
  if (scenario.doc.build) {
    const reason = unprovable(match);
    if (reason) throw refused(`the match cannot be replayed as a build: ${reason}`);
    steps.push({ scenario: scenario.doc, log: match.log });
  }
  return structuredClone({
    format: FORMAT_VERSION,
    export: { ruleset: { id: registry.id, version: registry.version }, extensions: registry.layers.slice(1).map(({ id }) => id) },
    entities,
    links: Object.entries(state.links).flatMap(([rel, pairs]) =>
      pairs.filter(([from, to]) => taken.has(from) && (taken.has(to) || isShared(to))).map(([from, to]) => ({ rel, from, to }))),
    build: { steps },
  });
}

const same = (a: unknown, b: unknown) => canonicalJson(a) === canonicalJson(b);

/**
 * The fields an entity arrives with, in the order its kind declares them. Where a step built it, each field that does
 * not `carry` must be as built, but for those in `set`, which a slot gave. Undefined when there is a reason against it.
 */
function proved(registry: Registry, built: Built, { id, kind: name, fields }: Exported, isCharacter: boolean, set: ReadonlySet<string>, say: Say): Record<string, Value> | undefined {
  const kind = registry.kinds.get(name);
  let sound = true;
  const against: Say = (...reason) => {
    sound = false;
    say(...reason);
  };
  if (!kind) return void say('unknown', '.kind', `the ruleset declares no kind "${name}"`);
  if (kind.shared) return void say('invalid', '.kind', `"${id}" is of the shared kind ${name}, which comes from content and not from an export`);
  const versions = built.get(id);
  if (!versions && isCharacter) return void say('invalid', '', `no build step made "${id}", so nothing proves it`);
  for (const field of Object.keys(fields)) {
    if (!kind.fields.has(field)) against('unknown', `.fields.${field}`, `${name} has no field "${field}"`);
  }
  const specs = [...kind.fields.values()];
  const given = (field: string) => own(fields, field);
  const held = specs.filter((spec) => !spec.carry && !set.has(spec.name));
  const version = versions?.find((entity) => entity.kind === name && held.every((spec) => same(given(spec.name), entity.fields[spec.name]))) ?? versions?.at(-1);
  if (version && version.kind !== name) return void say('invalid', '.kind', `"${id}" was built as a ${version.kind}, not a ${name}`);
  const out: Record<string, Value> = {};
  for (const spec of specs) {
    const value = given(spec.name) ?? (version ? undefined : spec.default);
    if (value === undefined) against('invalid', `.fields.${spec.name}`, `${name} needs "${spec.name}"`);
    else if (version && held.includes(spec) && !same(value, version.fields[spec.name])) {
      against('invalid', `.fields.${spec.name}`, `"${id}" was built with ${JSON.stringify(version.fields[spec.name])}, not ${JSON.stringify(value)}`);
    } else out[spec.name] = value;
  }
  return sound ? out : undefined;
}

const nothing: Filling = { reaches: { entities: [], links: [] }, slots: () => new Map() };

/**
 * A step's scenario, its slots filled by what the steps before it built. Its log says who filled them: the writes that
 * follow the scenario's own are the characters, one for each slot, then what came with them, then their links.
 */
function stepScenario(registry: Registry, built: Built, { scenario: raw, log }: BuildStep, options: ScenarioOptions): Scenario {
  if (Object.keys(raw.slots ?? {}).length === 0) return buildScenario(registry, raw, options, () => nothing);
  type Setup = Extract<GameEvent, { t: 'global' | 'create' | 'link' }>;
  const isSetup = (entry: GameEvent | undefined): entry is Setup => entry !== undefined && entry.by === undefined && entry.cause === undefined
    && (entry.t === 'global' || entry.t === 'link' || (entry.t === 'create' && typeof entry.fields === 'object' && entry.fields !== null));
  const load = (setup: Setup[]) => buildScenario(registry, raw, options, (doc, issues) => {
    const creates = setup.filter((entry) => entry.t === 'create');
    const links = setup.filter((entry) => entry.t === 'link').map(({ rel, from, to }) => ({ rel, from, to }));
    return {
      reaches: { entities: creates, links },
      slots: (before) => {
        const arrived = creates.slice(before.filter((write) => write.t === 'create').length);
        const names = slotNames(doc);
        const ids = new Set(arrived.map(({ id }) => id));
        const filled = new Map<string, Brought>(names.slice(0, arrived.length).map((name) => [name, { entities: [], links: [], own: ids }]));
        arrived.forEach((entry, index) => {
          const isCharacter = index < names.length;
          const slot = names[isCharacter ? index : 0];
          const say: Say = (code, path, message) => issues.push({ code, path: `scenario.slots.${slot}${path}`, message: `entry ${entry.seq}: ${message}` });
          const fields = proved(registry, built, entry, isCharacter, new Set(isCharacter ? Object.keys(doc.slots![slot].fields ?? {}) : []), say);
          if (fields) filled.get(slot)!.entities.push({ id: entry.id, kind: entry.kind, fields });
        });
        for (const name of names.slice(arrived.length)) issues.push({ code: 'invalid', path: `scenario.slots.${name}`, message: `entry ${setup.length + 1}: nothing fills the slot` });
        filled.get(names[0])?.links.push(...links.slice(before.filter((write) => write.t === 'link').length, links.length - (doc.links?.length ?? 0)));
        return filled;
      },
    };
  });
  // The flow may open with writes like the setup's. The setup is as much of them as the log's scenario hash is of.
  let end = 1;
  while (isSetup(log[end])) end++;
  const first = log[0];
  let nearest: Scenario | undefined;
  let refusal: unknown;
  for (; end >= 1; end--) {
    try {
      const scenario = load(log.slice(1, end) as Setup[]);
      if (first?.t === 'seed' && hashScenario(scenario) === first.scenarioHash) return scenario;
      nearest ??= scenario;
    } catch (error) {
      if (!(error instanceof CompileError)) throw error;
      refusal ??= error;
    }
  }
  // Replaying the log on it says how the two differ.
  if (nearest) return nearest;
  throw refusal;
}

/** Replays every step through the rules, and gives what they built, or undefined with the first reason against one. */
function rebuild(registry: Registry, steps: BuildStep[], options: ScenarioOptions, path: string, issues: Issue[]): Built | undefined {
  const built: Built = new Map();
  for (const [index, step] of steps.entries()) {
    const at = `${path}.${index}`;
    const refused = (message: string) => void issues.push({ code: 'invalid', path: at, message: `step ${index}: ${message}` });
    if (step.scenario.build !== true) return refused('its scenario does not say build: true, so it builds nothing');
    let match: Match;
    try {
      match = replay(registry, stepScenario(registry, built, step, options), step.log);
    } catch (error) {
      if (error instanceof RuleError) return refused(error.message);
      if (!(error instanceof CompileError)) throw error;
      issues.push(...error.issues.map((issue) => ({ ...issue, path: `${at}.${issue.path}`, message: `step ${index}: ${issue.message}` })));
      return undefined;
    }
    const reason = unprovable(match);
    if (reason) return refused(reason);
    // A character a step took up is what that step left of it, and no longer what an earlier one did.
    for (const entry of match.log.slice(1, match.scenario.setup.length + 1)) if (entry.t === 'create') built.delete(entry.id);
    for (const [id, entity] of Object.entries(match.state.entities)) {
      if (!registry.kinds.get(entity.kind)!.shared) built.set(id, [...(built.get(id) ?? []), entity]);
    }
  }
  return built;
}

/** A scenario ready to play, or a `CompileError` with every reason against it, its characters' included. */
export function loadScenario(registry: Registry, raw: unknown, options: ScenarioOptions = {}): Scenario {
  const history = new Map<string, BuildStep>();
  const characters = options.characters ?? {};
  const scenario = buildScenario(registry, raw, options, (doc: ScenarioDoc, issues) => {
    const filled = new Map<string, Brought>();
    // Characters that travel together have one history, so it is replayed once.
    const rebuilt = new Map<string, Built | undefined>();
    for (const name of Object.keys(characters)) {
      if (!Object.hasOwn(doc.slots ?? {}, name)) issues.push({ code: 'unknown', path: `scenario.slots.${name}`, message: 'the scenario declares no such slot' });
    }
    for (const name of slotNames(doc)) {
      const at = `scenario.slots.${name}`;
      if (!Object.hasOwn(characters, name)) {
        issues.push({ code: 'invalid', path: at, message: 'no character was given for the slot' });
        continue;
      }
      const given: ExportDoc = characters[name];
      const refused = refuse('entityExport', at, given);
      const { ruleset, extensions = [] } = refused.length > 0 ? {} as Partial<ExportDoc['export']> : given.export;
      if (ruleset && (ruleset.id !== registry.id || !versionSatisfies(registry.version, ruleset.version))) {
        refused.push({ code: 'version', path: `${at}.export.ruleset`, message: `exported from ${ruleset.id}@${ruleset.version}, but the ruleset is ${registry.id}@${registry.version}` });
      }
      for (const extension of extensions) {
        if (!registry.layers.some((layer) => layer.id === extension)) {
          refused.push({ code: 'version', path: `${at}.export.extensions`, message: `needs the extension "${extension}", which is not loaded` });
        }
      }
      issues.push(...refused);
      if (refused.length > 0) continue;
      const { steps } = given.build;
      const key = canonicalJson(steps);
      if (!rebuilt.has(key)) rebuilt.set(key, rebuild(registry, steps, options, `${at}.build.steps`, issues));
      const built = rebuilt.get(key);
      if (!built) continue;
      for (const step of steps) history.set(canonicalJson(step), step);
      const entities = given.entities.flatMap((entity, index) => {
        const say: Say = (code, path, message) => issues.push({ code, path: `${at}.entities.${index}${path}`, message });
        const fields = proved(registry, built, entity, index === 0, new Set(), say);
        return fields ? [{ id: entity.id, kind: entity.kind, fields }] : [];
      });
      if (entities.length === given.entities.length) filled.set(name, { entities, links: given.links, own: new Set(entities.map(({ id }) => id)) });
    }
    const all = [...filled.values()];
    return { reaches: { entities: all.flatMap(({ entities }) => entities), links: all.flatMap(({ links }) => links) }, slots: () => filled };
  });
  // Copied, so that nothing done to an export later changes what this scenario's own exports say.
  return history.size > 0 ? { ...scenario, history: structuredClone([...history.values()]) } : scenario;
}
