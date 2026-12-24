// Behaviors are their own layer. A behavior set is a document apart from the
// ruleset, compiled against the ruleset's registry: its scores and goals are
// expressions in the scope of the intents they weigh, its helpers and
// considerations expressions of their own. The rules never read a behavior, so
// a set can be swapped or varied without recompiling them.

import type {
  BehaviorDoc, BehaviorSetDoc, ConsiderationDoc, Expr, GoalDoc, HelperDoc, SelectDoc,
} from '../format.ts';
import { celType, parseType, type ValueType } from '../types.ts';
import { refuse, type Issue } from '../validate.ts';
import { findCycles } from './checks.ts';
import { versionSatisfies } from './layers.ts';
import {
  CompileError, RuleError, type BehaviorSpec, type CompileErrorCode, type Compiled, type Registry, type ScopeFunction,
  type ScopedCompile, type SelectSpec, type TermSpec,
} from './program.ts';

export interface Behaviors {
  /** The registry the behaviors were compiled against. */
  registry: Registry;
  /** The ids of the sets that went in, in order. */
  sets: string[];
  byName: Map<string, BehaviorSpec>;
}

/** The most terms one behavior may give one intent. */
const MAX_CONSIDERATIONS = 32;

/** Names a helper's or a consideration's param may not take: what evidence scope or the rules already call something. */
const RESERVED_PARAMS = new Set(['reports', 'recall', 'space', 'tables', 'all', 'cel', 'game', 'seats', 'self', 'seat', 'viewer']);

type Report = (code: CompileErrorCode, path: string, message: string) => void;

/** How an intent is scored: by one expression, or by terms, each a consideration's weight by its name. */
type Scored =
  | { at: 'scores' | 'intents'; source: Expr }
  | { at: 'intents'; combine?: 'sum' | 'product'; terms: Map<string, Expr> };

/** A behavior as written, before it is compiled: what sets merge and `extends` inherits. */
interface Profile {
  extends?: string;
  select?: SelectDoc;
  intents: Map<string, Scored>;
  chooseParam: Record<string, Record<string, Expr>>;
  goals: GoalDoc[];
}

const emptyProfile = (): Profile => ({ intents: new Map(), chooseParam: {}, goals: [] });

/** `over` laid on `base`: intents, params and goals by name, and terms by `use`. */
function overlay(base: Profile, over: Profile): Profile {
  const intents = new Map(base.intents);
  for (const [intent, scored] of over.intents) {
    const under = intents.get(intent);
    intents.set(intent, under && 'terms' in under && 'terms' in scored
      ? { at: 'intents', combine: scored.combine ?? under.combine, terms: new Map([...under.terms, ...scored.terms]) }
      : scored);
  }
  const chooseParam = { ...base.chooseParam };
  for (const [intent, params] of Object.entries(over.chooseParam)) chooseParam[intent] = { ...chooseParam[intent], ...params };
  const goals = [...base.goals];
  for (const goal of over.goals) {
    const at = goals.findIndex((have) => have.name === goal.name);
    if (at < 0) goals.push(goal);
    else goals[at] = goal;
  }
  return { extends: over.extends ?? base.extends, select: over.select ?? base.select, intents, chooseParam, goals };
}

function profileOf(behavior: BehaviorDoc, path: string, report: Report): Profile {
  const profile: Profile = { ...emptyProfile(), extends: behavior.extends, select: behavior.select, chooseParam: behavior.chooseParam ?? {} };
  profile.goals = behavior.goals ?? [];
  for (const [intent, source] of Object.entries(behavior.scores ?? {})) profile.intents.set(intent, { at: 'scores', source });
  for (const [intent, entry] of Object.entries(behavior.intents ?? {})) {
    if (profile.intents.has(intent)) report('duplicate', `${path}.intents.${intent}`, `"${intent}" is already scored under \`scores\``);
    if (typeof entry !== 'object') {
      profile.intents.set(intent, { at: 'intents', source: entry });
      continue;
    }
    const terms = new Map<string, Expr>();
    (entry.terms ?? []).forEach((term, index) => {
      if (terms.has(term.use)) report('duplicate', `${path}.intents.${intent}.terms.${index}.use`, `"${term.use}" is already used by a term of this intent`);
      terms.set(term.use, term.weight);
    });
    profile.intents.set(intent, { at: 'intents', combine: entry.combine, terms });
  }
  return profile;
}

/** Each behavior with all it inherits. One that has no such profile, for a cycle or a parent nobody wrote, is left out. */
function inherit(written: ReadonlyMap<string, Profile>, report: Report): Map<string, Profile> {
  const done = new Map<string, Profile | undefined>();
  const resolve = (name: string, chain: string[]): Profile | undefined => {
    if (done.has(name)) return done.get(name);
    const own = written.get(name)!;
    const path = [...chain, name];
    let profile: Profile | undefined = own;
    if (own.extends !== undefined) {
      const at = `behaviors.${name}.extends`;
      if (path.includes(own.extends)) {
        report('cycle', at, `behaviors extend one another: ${[...path.slice(path.indexOf(own.extends)), own.extends].join(' -> ')}`);
        profile = undefined;
      } else if (!written.has(own.extends)) {
        report('unknown', at, `unknown behavior "${own.extends}"`);
        profile = undefined;
      } else {
        const parent = resolve(own.extends, path);
        profile = parent && overlay(parent, own);
      }
    }
    done.set(name, profile);
    return profile;
  };
  const out = new Map<string, Profile>();
  for (const name of written.keys()) {
    const profile = resolve(name, []);
    if (profile) out.set(name, profile);
  }
  return out;
}

/** The types of a helper's or a consideration's params, or undefined when one is refused. */
function paramTypes(
  registry: Registry, params: Record<string, string>, path: string, report: Report,
): Map<string, ValueType> | undefined {
  const out = new Map<string, ValueType>();
  let refused = false;
  for (const [name, text] of Object.entries(params)) {
    if (RESERVED_PARAMS.has(name)) {
      report('invalid', `${path}.params.${name}`, `"${name}" is a reserved name`);
      refused = true;
    }
    const type = typeNamed(registry, text, `${path}.params.${name}`, report);
    if (type) out.set(name, type);
    else refused = true;
  }
  return refused ? undefined : out;
}

/** A type a behavior set names: any of the ruleset's, save one that holds entities an agent cannot know. */
function typeNamed(registry: Registry, text: string, path: string, report: Report): ValueType | undefined {
  let type: ValueType;
  try {
    type = parseType(text, { enums: new Set(registry.enums.keys()), kinds: new Set(registry.kinds.keys()) });
  } catch (error) {
    const { message } = error as Error;
    report(message.startsWith('unknown type') ? 'unknown' : 'type', path, message);
    return undefined;
  }
  let held = type;
  while (held.k === 'list' || held.k === 'map') held = held.k === 'list' ? held.of : held.val;
  if (held.k === 'ref' && !registry.kinds.get(held.kind)!.public) {
    report('invalid', path, `the kind "${held.kind}" is private: an agent cannot read it`);
    return undefined;
  }
  return type;
}

/**
 * The scope a behavior set's expressions are compiled in: evidence scope with its helpers, each called by name. A
 * helper's body sees what its caller sees of the evidence, and its own params.
 */
function helperScope(registry: Registry, helpers: ReadonlyMap<string, HelperDoc>, issues: Issue[], report: Report): ScopedCompile {
  const taken = new Set([...registry.evidenceFunctions(), 'targets']);
  const bodies = new Map<string, Compiled>();
  /** The variables of the expression being evaluated, which a helper it calls reads its evidence from. */
  let frame: Record<string, unknown> = {};
  const framed = (compiled: Compiled): Compiled => ({
    ...compiled,
    run: (context) => {
      const caller = frame;
      frame = context;
      try {
        return compiled.run(context);
      } finally {
        frame = caller;
      }
    },
  });

  const declared: { name: string; doc: HelperDoc; params: Map<string, ValueType>; type: ValueType }[] = [];
  for (const [name, doc] of helpers) {
    const path = `helpers.${name}`;
    if (taken.has(name)) {
      report('duplicate', path, `expressions already have a function "${name}"`);
      continue;
    }
    const params = paramTypes(registry, doc.params ?? {}, path, report);
    const type = typeNamed(registry, doc.type, `${path}.type`, report);
    if (params && type) declared.push({ name, doc, params, type });
  }

  const functions = declared.map(({ name, params, type }): ScopeFunction => ({
    name, type, params: [...params.values()],
    call: (args) => {
      const body = bodies.get(name)!;
      const vars = { ...frame };
      [...params.keys()].forEach((param, index) => { vars[param] = args[index]; });
      try {
        return body.run(vars);
      } catch (error) {
        if (error instanceof RuleError) throw error;
        const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
        throw new RuleError('expression', `${body.path}: ${reason} (in \`${body.source}\`)`);
      }
    },
  }));
  const scope = registry.evidenceScope(functions);
  const compile: ScopedCompile = (...args) => framed(scope(...args));

  const calls = new Map<string, Set<string>>();
  for (const { name, doc, params, type } of declared) {
    const found = new Set<string>();
    calls.set(name, found);
    bodies.set(name, compile(doc.value, params, `helpers.${name}.value`, issues, [celType(type)], found));
  }
  for (const cycle of findCycles(calls)) {
    report('cycle', `helpers.${cycle[0]}`, `helpers call one another: ${cycle.join(' -> ')}`);
  }
  return compile;
}

/**
 * Compiles behavior sets against a registry, or throws a CompileError with
 * every reason they were refused. Sets merge in the order given: a later set
 * adds behaviors, and adds to or replaces the intents and goals of earlier
 * ones (a term is replaced by its consideration, a goal by its name), and
 * replaces helpers and considerations by name.
 */
export function compileBehaviors(registry: Registry, sets: unknown | unknown[]): Behaviors {
  const issues: Issue[] = [];
  const report: Report = (code, path, message) => { issues.push({ code, path, message }); };
  const merged = new Map<string, Profile>();
  const helpers = new Map<string, HelperDoc>();
  const considerations = new Map<string, ConsiderationDoc>();
  const ids: string[] = [];
  (Array.isArray(sets) ? sets : [sets]).forEach((raw, index) => {
    const prefix = `behaviors.${index}`;
    const refused = refuse('behaviorSet', prefix, raw);
    if (refused.length > 0) return issues.push(...refused);
    const doc = raw as BehaviorSetDoc;
    if (doc.ruleset.id !== registry.id || !versionSatisfies(registry.version, doc.ruleset.version)) {
      report('version', `${prefix}.ruleset`, `written for ${doc.ruleset.id}@${doc.ruleset.version}, but the ruleset is ${registry.id}@${registry.version}`);
    }
    for (const extension of doc.extensions ?? []) {
      if (!registry.layers.some((layer) => layer.id === extension)) {
        report('version', `${prefix}.extensions`, `needs the extension "${extension}", which is not loaded`);
      }
    }
    ids.push(doc.behaviorSet.id);
    for (const [name, helper] of Object.entries(doc.helpers ?? {})) helpers.set(name, helper);
    for (const [name, consideration] of Object.entries(doc.considerations ?? {})) considerations.set(name, consideration);
    for (const [name, behavior] of Object.entries(doc.behaviors)) {
      merged.set(name, overlay(merged.get(name) ?? emptyProfile(), profileOf(behavior, `${prefix}.behaviors.${name}`, report)));
    }
  });

  const compile = helperScope(registry, helpers, issues, report);

  /** Each consideration with its input compiled; undefined for one that was refused. */
  const inputs = new Map<string, { params: Map<string, ValueType>; input: Compiled } | undefined>();
  for (const [name, consideration] of considerations) {
    const path = `considerations.${name}`;
    const params = paramTypes(registry, consideration.params ?? {}, path, report);
    inputs.set(name, params && { params, input: compile(consideration.input, params, `${path}.input`, issues, ['int', 'double']) });
    for (const [key, value] of Object.entries(consideration.curve)) {
      if (typeof value === 'number' && !Number.isFinite(value)) report('invalid', `${path}.curve.${key}`, `${value} is not a finite number`);
    }
  }

  const byName = new Map<string, BehaviorSpec>();
  for (const [name, behavior] of inherit(merged, report)) {
    const written = behavior.select ?? { mode: 'best' };
    const select: SelectSpec = written.mode === 'best' ? written : { ...written, temperature: written.temperature ?? 1 };
    if (select.mode === 'weighted' && !Number.isFinite(select.temperature)) {
      report('invalid', `behaviors.${name}.select.temperature`, `${select.temperature} is not a finite number`);
    }
    const spec: BehaviorSpec = { name, registry, select, scores: new Map(), terms: new Map(), chooseParam: new Map(), goals: [] };
    /** What a score, weight or chooseParam sees: the acting agent, when its kind is public, and the intent's discrete params. */
    const scopeOf = (intent: string, path: string): Map<string, ValueType> | undefined => {
      const found = registry.intents.get(intent);
      if (!found) report('unknown', path, `unknown intent "${intent}"`);
      return found && new Map<string, ValueType>([
        // The acting agent is in evidence when every agent knows its kind.
        ...(registry.kinds.get(found.actor)?.public ? [['actor', { k: 'ref', kind: found.actor }] as [string, ValueType]] : []),
        ...found.params.filter((param) => !param.range).map((param): [string, ValueType] => [param.name, param.type]),
      ]);
    };
    for (const [intent, scored] of behavior.intents) {
      const path = `behaviors.${name}.${scored.at}.${intent}`;
      const vars = scopeOf(intent, path);
      if (!vars) continue;
      if (!('terms' in scored)) {
        spec.scores.set(intent, compile(scored.source, vars, path, issues, ['int', 'double']));
        continue;
      }
      const combine = scored.combine ?? 'sum';
      if (scored.terms.size === 0) report('invalid', path, 'has no terms, and inherits none');
      if (scored.terms.size > MAX_CONSIDERATIONS) {
        report('invalid', `${path}.terms`, `has ${scored.terms.size} terms, and an intent takes at most ${MAX_CONSIDERATIONS}`);
      }
      const terms: TermSpec[] = [];
      [...scored.terms].forEach(([use, weight], index) => {
        const at = `${path}.terms.${index}`;
        const consideration = considerations.get(use);
        if (!consideration) return report('unknown', `${at}.use`, `unknown consideration "${use}"`);
        const compiled = inputs.get(use);
        for (const [param, type] of compiled?.params ?? []) {
          const given = vars.get(param);
          if (!given) report('unknown', `${at}.use`, `consideration "${use}" needs "${param}", which intent "${intent}" does not give`);
          else if (celType(given) !== celType(type)) report('type', `${at}.use`, `consideration "${use}" needs "${param}" of another type than intent "${intent}" gives`);
        }
        // A number written as text is as much a literal as a number.
        if (typeof weight !== 'boolean' && combine === 'product' && Number(weight) < 0) {
          report('invalid', `${at}.weight`, 'a weight below 0 cannot be used under `product`');
        }
        if (typeof weight === 'number' && !Number.isFinite(weight)) report('invalid', `${at}.weight`, `${weight} is not a finite number`);
        const value = typeof weight === 'number' ? weight : compile(weight, vars, `${at}.weight`, issues, ['int', 'double']);
        if (compiled) terms.push({ use, input: compiled.input, curve: consideration.curve, weight: value });
      });
      spec.terms.set(intent, { path, combine, terms });
    }
    for (const [intent, params] of Object.entries(behavior.chooseParam)) {
      const path = `behaviors.${name}.chooseParam.${intent}`;
      const vars = scopeOf(intent, path);
      if (!vars) continue;
      const found = registry.intents.get(intent)!;
      const paramMap = new Map<string, Compiled>();
      for (const [paramName, source] of Object.entries(params)) {
        const paramSpec = found.params.find((p) => p.name === paramName);
        if (!paramSpec) {
          report('unknown', `${path}.${paramName}`, `intent "${intent}" has no param "${paramName}"`);
          continue;
        }
        if (!paramSpec.range) {
          report('invalid', `${path}.${paramName}`, `param "${paramName}" on intent "${intent}" is not ranged`);
          continue;
        }
        paramMap.set(paramName, compile(source, vars, `${path}.${paramName}`, issues, ['int', 'double']));
      }
      spec.chooseParam.set(intent, paramMap);
    }
    behavior.goals.forEach((goal, index) => {
      const scale = new Map<string, { when: Compiled; factor: number }>();
      for (const [intent, factor] of Object.entries(goal.scale)) {
        const path = `behaviors.${name}.goals.${index}`;
        const vars = scopeOf(intent, `${path}.scale.${intent}`);
        if (vars) scale.set(intent, { when: compile(goal.when, vars, `${path}.when`, issues, ['bool']), factor });
      }
      spec.goals.push({ name: goal.name, scale });
    });
    byName.set(name, spec);
  }
  if (issues.length > 0) throw new CompileError(issues);
  return { registry, sets: ids, byName };
}
