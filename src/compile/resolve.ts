// Resolution: turns the merged document into a Registry. Every name is
// resolved and every expression parsed and type-checked here, against CEL
// types generated from the ruleset's own declarations, so a ruleset that
// compiles cannot name a fact that does not exist. Issues are collected and
// reported together; any issue refuses the whole ruleset.

import { Environment } from '@marcbachmann/cel-js';
import type { EffectDoc, Expr, FieldDoc, RulesetDoc, VisibleDoc, DerivedDoc } from '../format.ts';
import { SYNC, cellKey, holdsCell, plain, registerEquality, registerFunctions, tracedHost, type Cell, type Point } from '../lib/functions.ts';
import { emptyState, heldOf, recalled, type Experience, type Held, type Value } from '../runtime/state.ts';
import {
  GROUND_DEP, containsRef, experienceDep, fieldDep, globalDep, invalid, kindDep, normalize, relationDep, type Reads, type Session,
} from '../runtime/session.ts';
import { PREDICTIONS } from '../runtime/predict.ts';
import type { Issue } from '../validate.ts';
import { RESERVED_TYPE_NAMES, celAssignable, celType, parseType, showType, type ValueType } from '../types.ts';
import { PATH_FUNCTIONS, PATH_LOCALS, pathCallProblem, registerPathFunctions } from './paths.ts';
import { RESERVED_PARAMS, callFrames, celReserves } from './calls.ts';
import { Answers, answersByGround, keepable } from './memo.ts';
import { checkStatic, collectCalls, collectCellReads, collectFreeNames, collectSelfReads, findCycles, readsWholeCell } from './checks.ts';
import { layer, type LayerInput, type Layered } from './layers.ts';
import { COMBINES, compose } from './compose.ts';
import { authorAt, outOfReach } from './modules.ts';
import {
  CompileError, RuleError,
  type Binding, type CellLayerSpec, type CompileErrorCode, type Compiled, type FieldSpec, type Fx, type IntentSpec, type KindSpec,
  type ProcedureSpec, type Registry, type ReportSpec, type PathSpec, type SetTarget, type SignalSpec, type VisibleSpec,
  TARGETS,
} from './program.ts';

// The shapes of report declarations and the effects that deliver and edit them, which `src/format.ts` documents.
interface ReportDoc { fields: Record<string, string>; subject?: string; recall?: false }
interface ObserveDoc { observe: { to: Expr; report: string; key: Expr; with: Record<string, Expr>; subject?: Expr } }
interface WithdrawDoc { withdraw: { to: Expr; report: string; key?: Expr } }
type MemoryOp = 'forget' | 'replaceMemory' | 'fabricate' | 'restoreMemory';
interface MemoryDoc { to: Expr; report: string; key?: Expr; with?: Record<string, Expr> }

/** Names an effect may not bind: the globals every expression sees. */
const RESERVED_VARS = new Set(['game', 'all', 'space', 'tables', 'seats', 'cel', 'self', 'seat', 'viewer']);

type Vars = Map<string, ValueType>;
/** An evidence expression's variables, one of which may be named by its CEL type alone. */
type EvidenceVars = ReadonlyMap<string, ValueType | string>;
interface Scope {
  vars: Vars;
  parent?: Scope;
}

/** The expressions of a derived value, each under where it is written: its `value`, or its sources in the order taken. */
const derivedExprs = ({ combine, value, sources }: DerivedDoc): [string, Expr][] =>
  combine === undefined
    ? (value === undefined ? [] : [['value', value]])
    : Object.entries(sources ?? {}).map(([name, source]) => [`sources.${name}`, source]);

const STRING: ValueType = { k: 'string' };
const INT: ValueType = { k: 'int' };

/**
 * `text` with `rewrite` applied to each stretch of code between CEL string literals, and the literals kept as
 * they are: quoted with `'`, `"`, `'''` or `"""`, raw (`r`) or bytes (`b`) prefixed, with backslash escapes.
 */
export function outsideStrings(text: string, rewrite: (code: string) => string): string {
  let out = '';
  let from = 0;
  let i = 0;
  while (i < text.length) {
    const quote = text[i];
    if (quote !== "'" && quote !== '"') {
      i++;
      continue;
    }
    // A prefix of up to two letters, `r` and `b` in either case, belongs to the literal.
    const prefix = /(?<![\w.])[rRbB]{1,2}$/.exec(text.slice(from, i))?.[0] ?? '';
    const start = i - prefix.length;
    const raw = /[rR]/.test(prefix);
    const delimiter = text.startsWith(quote.repeat(3), i) ? quote.repeat(3) : quote;
    let end = i + delimiter.length;
    while (end < text.length && !text.startsWith(delimiter, end)) end += !raw && text[end] === '\\' ? 2 : 1;
    end = Math.min(text.length, end + delimiter.length);
    out += rewrite(text.slice(from, start)) + text.slice(start, end);
    from = i = end;
  }
  return out + rewrite(text.slice(from));
}

function visible(scope: Scope | undefined): Vars {
  if (!scope) return new Map();
  const vars = visible(scope.parent);
  for (const [name, type] of scope.vars) vars.set(name, type);
  return vars;
}

/** The value type of a CEL type the checker inferred, or undefined when it has none. */
export function fromCelType(text: string): ValueType | undefined {
  const source = text.replace(/\s+/g, '');
  if (source === 'int') return INT;
  if (source === 'double') return { k: 'number' };
  if (source === 'bool') return { k: 'bool' };
  if (source === 'string') return STRING;
  if (source === 'Cell') return { k: 'cell' };
  if (source.startsWith('kind.')) return { k: 'ref', kind: source.slice(5) };
  const list = /^list<(.+)>$/.exec(source);
  if (list) {
    const of = fromCelType(list[1]);
    return of && { k: 'list', of };
  }
  const map = /^map<string,(.+)>$/.exec(source);
  if (map) {
    const val = fromCelType(map[1]);
    return val && { k: 'map', key: STRING, val };
  }
  return undefined;
}

/** Infers a table's CEL type from its data and converts the data to match. Rows must be homogeneous. */
function inferTable(value: unknown, path: string, issues: Issue[]): { type: string; value: unknown } {
  const container = (items: unknown[], paths: string[]) => {
    let parts = items.map((item, index) => inferTable(item, paths[index], issues));
    const types = new Set(parts.map((part) => part.type));
    if (types.size === 2 && types.has('int') && types.has('double')) {
      parts = parts.map((part) => ({ type: 'double', value: Number(part.value) }));
    } else if (types.size !== 1) {
      issues.push({
        code: items.length === 0 ? 'invalid' : 'type',
        path,
        message: items.length === 0 ? 'a table may not be empty' : `table entries must share one type; found ${[...types].join(', ')}`,
      });
    }
    return parts;
  };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { type: 'int', value: BigInt(value) } : { type: 'double', value };
  }
  if (typeof value === 'string') return { type: 'string', value };
  if (typeof value === 'boolean') return { type: 'bool', value };
  if (Array.isArray(value)) {
    const parts = container(value, value.map((_, index) => `${path}.${index}`));
    return { type: `list<${parts[0]?.type ?? 'dyn'}>`, value: parts.map((part) => part.value) };
  }
  if (typeof value === 'object' && value !== null) {
    const keys = Object.keys(value);
    const parts = container(Object.values(value), keys.map((key) => `${path}.${key}`));
    return { type: `map<string, ${parts[0]?.type ?? 'dyn'}>`, value: new Map(keys.map((key, index) => [key, parts[index].value])) };
  }
  issues.push({ code: 'type', path, message: 'tables hold numbers, strings, booleans, lists, and maps' });
  return { type: 'dyn', value: null };
}

/** Compiles the layers into a registry, or throws a CompileError listing every reason it was refused. */
export function compile(input: LayerInput): Registry {
  const issues: Issue[] = [];
  const layered = layer(input, issues);
  if (!layered || issues.length > 0) throw new CompileError(issues);
  const registry = resolve(layered, issues);
  if (issues.length > 0) throw new CompileError(issues);
  return registry;
}

/** Resolves a merged document, adding every reason to refuse it to `issues`. */
export function resolve({ doc, layers, ownership }: Layered, issues: Issue[]): Registry {
  const issue = (code: CompileErrorCode, path: string, message: string) => issues.push({ code, path: `ruleset.${path}`, message });

  const authors = new Map<string, string>();
  /** The module that wrote what is at `path`, which each name in an expression there asks for. */
  const authorOf = (path: string): string => {
    let author = authors.get(path);
    if (author === undefined) authors.set(path, author = ownership ? authorAt(ownership, path) : '');
    return author;
  };
  /** Refuses a module's naming, at `path`, of what its `requires` does not cover. `key` is what `Ownership` calls it. */
  const reach = (path: string, key: string, what: string, report: (code: CompileErrorCode, path: string, message: string) => unknown = issue) => {
    const why = ownership && outOfReach(ownership, authorOf(path), key, what);
    if (why) report('closed', path, why);
  };
  const refuseShared = (path: string, kind: string) => {
    if (kinds.get(kind)?.shared) issue('invalid', path, `"${kind}" is a shared kind: nothing creates or destroys one, writes its fields, or links from it`);
  };
  const reachName = (path: string, noun: string, name: string) => reach(path, `${noun} ${name}`, `${noun} "${name}"`);
  const reachMember = (path: string, kind: string, member: string, report?: Parameters<typeof reach>[3]) =>
    reach(path, `member ${kind}.${member}`, `member "${kind}.${member}"`, report);
  const reachType = (path: string, t: ValueType): void => {
    if (t.k === 'enum') reachName(path, 'enum', t.name);
    else if (t.k === 'ref') reachName(path, 'kind', t.kind);
    else if (t.k === 'list') reachType(path, t.of);
    else if (t.k === 'map') {
      reachType(path, t.key);
      reachType(path, t.val);
    }
  };

  // ── Names and types ──────────────────────────────────────────────────────
  const enums = new Map(Object.entries(doc.enums ?? {}));
  const kindDocs = doc.kinds ?? {};
  const names = { enums: new Set(enums.keys()), kinds: new Set(Object.keys(kindDocs)) };
  for (const name of [...names.enums, ...names.kinds]) {
    const where = names.kinds.has(name) ? `kinds.${name}` : `enums.${name}`;
    if (RESERVED_TYPE_NAMES.has(name)) issue('invalid', where, `"${name}" is a reserved type name`);
    if (names.kinds.has(name) && names.enums.has(name)) issue('duplicate', where, `"${name}" is both a kind and an enum`);
  }
  const type = (text: string, path: string): ValueType => {
    try {
      const parsed = parseType(text, names);
      reachType(path, parsed);
      return parsed;
    } catch (error) {
      const message = (error as Error).message;
      issue(message.startsWith('unknown type') ? 'unknown' : 'type', path, message);
      return STRING;
    }
  };
  const types = (map: Record<string, string> | undefined, path: string): Vars =>
    new Map(Object.entries(map ?? {}).map(([name, text]) => {
      if (RESERVED_VARS.has(name)) issue('invalid', `${path}.${name}`, `"${name}" is a reserved name`);
      return [name, type(text, `${path}.${name}`)];
    }));

  const staticWorld = { host: undefined as never, space: { width: 0, height: 0, unit: 1 }, seats: doc.seats ?? [] };
  const fieldSpec = (name: string, raw: string | FieldDoc, path: string): FieldSpec => {
    const fieldDoc = typeof raw === 'string' ? { type: raw } : raw;
    const spec: FieldSpec = { name, type: type(fieldDoc.type, `${path}.type`), public: (fieldDoc as { public?: boolean }).public === true, carry: (fieldDoc as { carry?: boolean }).carry === true };
    if (fieldDoc.default !== undefined) {
      const value = normalize(spec.type, fieldDoc.default);
      const reason = invalid(registry, staticWorld, emptyState(), spec.type, value);
      if (reason) issue('type', `${path}.default`, reason);
      spec.default = value as Value;
    }
    if (fieldDoc.default !== undefined && fieldDoc.init !== undefined) issue('invalid', path, 'give a default or an init, not both');
    return spec;
  };

  const kinds = new Map<string, KindSpec>();
  const relations = new Map<string, { from: string; to: string; carry: boolean }>();
  const globals = new Map<string, FieldSpec>();
  const registry = {
    doc, id: doc.ruleset.id, version: doc.ruleset.version, layers, seats: doc.seats, enums,
    space: doc.space ?? { grid: 'none' as const }, hasSpace: doc.space !== undefined,
    globals, kinds, relations,
    signals: new Map<string, SignalSpec>(), procedures: new Map<string, ProcedureSpec>(),
    intents: new Map<string, IntentSpec>(), cellLayers: new Map<string, CellLayerSpec>(),
    paths: new Map<string, PathSpec>(), reports: new Map<string, ReportSpec>(), blocks: new Map<string, Fx[]>(), schedules: new Set<string>(), addresses: new Map(), tables: {}, secrets: false, active: null, trace: null,
  } as unknown as Registry;

  const vertical = registry.space.vertical === true && registry.space.grid === 'square';
  if (registry.space.vertical === true && registry.space.grid !== 'square') issue('invalid', 'space.vertical', 'vertical space needs a square grid');
  if (!vertical && registry.space.levels !== undefined) issue('invalid', 'space.levels', 'a flat space has no levels: declare vertical: true');
  // Without a grid a space is a plane: it has a unit, a size, places, and a standard map, and nothing about cells.
  const gridless = ['grid', 'unit', 'size', 'places', 'map'];
  for (const key of Object.keys(doc.space ?? {})) {
    if (registry.space.grid === 'none' && !gridless.includes(key)) {
      issue('invalid', `space.${key}`, 'a ruleset with no grid declares nothing else about space than its unit, size, places, and standard map');
    }
  }
  const { size } = registry.space;
  if (size) {
    const count = vertical ? 3 : 2;
    const sizes = [size.min, size.max].filter((bound): bound is number[] => bound !== undefined);
    if (sizes.some((bound) => bound.length !== count)) {
      issue('invalid', 'space.size', vertical ? 'the size of a vertical space is three numbers: width, height, and levels' : 'the size of a flat space is two numbers: width and height');
    } else {
      const [least, most] = [size.min ?? Array(count).fill(1), size.max ?? Array(count).fill(Infinity)];
      if (least.some((low, i) => low > most[i])) issue('invalid', 'space.size', 'the smallest map is larger than the largest');
      const fixed = vertical ? [registry.space.width, registry.space.height, registry.space.levels] : [registry.space.width, registry.space.height];
      if (fixed.some((side, i) => side !== undefined && (side < least[i] || side > most[i]))) {
        issue('invalid', 'space.size', `the fixed ${vertical ? 'width, height, and levels are' : 'width and height are'} outside these bounds`);
      }
    }
  }

  for (const [name, layerDoc] of Object.entries(registry.space.layers ?? {})) {
    const path = `space.layers.${name}`;
    const layerType = type(layerDoc.type, `${path}.type`);
    if (name === 'at') issue('invalid', path, '"at" is where a scenario says which cell it means; name the layer something else');
    if (!['int', 'number', 'bool', 'string', 'enum'].includes(layerType.k)) {
      issue('type', `${path}.type`, `a cell layer holds an int, number, bool, string, or enum, not a ${showType(layerType)}`);
      continue;
    }
    const reason = invalid(registry, staticWorld, emptyState(), layerType, layerDoc.default);
    if (reason) issue('type', `${path}.default`, reason);
    registry.cellLayers.set(name, { name, type: layerType, default: layerDoc.default as Value, mutable: layerDoc.mutable === true, public: layerDoc.public === true });
  }

  // Report declarations.
  const SCALAR_FIELDS = new Set<ValueType['k']>(['bool', 'int', 'number', 'string', 'enum', 'cell']);
  for (const [name, report] of Object.entries((doc as { reports?: Record<string, ReportDoc> }).reports ?? {})) {
    const path = `reports.${name}`;
    const fields = new Map<string, ValueType>();
    for (const [field, text] of Object.entries(report.fields)) {
      const at = `${path}.fields.${field}`;
      try {
        const fieldType = parseType(text, names);
        reachType(at, fieldType);
        const item = fieldType.k === 'list' ? fieldType.of : fieldType;
        if (SCALAR_FIELDS.has(item.k)) fields.set(field, fieldType);
        else issue('type', at, `a report field holds a bool, int, number, string, enum, cell, or a list of one of these, not a ${showType(fieldType)}`);
      } catch (error) {
        const { message } = error as Error;
        issue(message.startsWith('unknown type') ? 'unknown' : 'type', at, message);
      }
    }
    if (report.subject !== undefined && !names.kinds.has(report.subject)) issue('unknown', `${path}.subject`, `unknown kind "${report.subject}"`);
    else if (report.subject !== undefined) reachName(`${path}.subject`, 'kind', report.subject);
    registry.reports.set(name, { name, fields, ...(report.subject === undefined ? {} : { subject: report.subject }), recall: report.recall !== false });
  }

  for (const [name, raw] of Object.entries(doc.globals ?? {})) {
    globals.set(name, fieldSpec(name, raw, `globals.${name}`));
    if (typeof raw !== 'string' && raw.init !== undefined) issue('invalid', `globals.${name}.init`, 'a global takes a default, not an init');
  }

  const memberNames = new Map<string, Set<string>>();
  const claim = (kind: string, member: string, path: string) => {
    const taken = memberNames.get(kind) ?? new Set(['id']);
    memberNames.set(kind, taken);
    if (taken.has(member)) issue('duplicate', path, `"${member}" is already a member of ${kind}`);
    taken.add(member);
  };

  for (const [name, kindDoc] of Object.entries(kindDocs)) {
    const spec: KindSpec = {
      name, fields: new Map(), derived: new Map(), traversals: new Map(), checks: [],
      public: (kindDoc as { public?: boolean }).public === true,
      shared: kindDoc.content === 'shared',
      handle: undefined as never,
    };
    for (const [field, raw] of Object.entries(kindDoc.fields ?? {})) {
      claim(name, field, `kinds.${name}.fields.${field}`);
      spec.fields.set(field, fieldSpec(field, raw, `kinds.${name}.fields.${field}`));
    }
    for (const [derived, derivedDoc] of Object.entries(kindDoc.derived ?? {})) {
      const path = `kinds.${name}.derived.${derived}`;
      claim(name, derived, path);
      const { combine, sources, value } = derivedDoc;
      const composed = combine !== undefined || sources !== undefined;
      const lacks = (key: string, what = 'a derived value') => issue('invalid', path, `${what} needs ${key}`);
      if (derivedDoc.type === undefined) lacks('type');
      if (!composed && value === undefined) lacks('value');
      if (composed) {
        if (value !== undefined) issue('invalid', `${path}.value`, 'a composed derived value takes combine and sources in place of value');
        if (combine === undefined) lacks('combine', 'a composed derived value');
      }
      const derivedType = derivedDoc.type === undefined ? INT : type(derivedDoc.type, `${path}.type`);
      // With `each`, the sources give one key's value, and `combine` is over those.
      const combined = derivedDoc.each !== undefined && derivedType.k === 'map' ? derivedType.val : derivedType;
      if (combine !== undefined && derivedDoc.type !== undefined && !COMBINES[combine].includes(combined.k)) {
        issue('type', `${path}.combine`, `"${combine}" does not combine ${showType(combined)}: it takes ${COMBINES[combine].join(' or ')}`);
      }
      let each: { variable: string; keys: string[] } | undefined;
      if (derivedDoc.each !== undefined) {
        if (derivedType.k === 'map' && derivedType.key.k === 'enum') {
          each = { variable: derivedDoc.each, keys: enums.get(derivedType.key.name)! };
        } else issue('type', `${path}.each`, 'each needs a map type keyed by an enum');
      }
      spec.derived.set(derived, { name: derived, type: derivedType, each, value: undefined as never });
    }
    if (kindDoc.agent) {
      reachMember(`kinds.${name}.agent.seat`, name, kindDoc.agent.seat);
      const seatField = spec.fields.get(kindDoc.agent.seat);
      if (!seatField) {
        issue('unknown', `kinds.${name}.agent.seat`, `unknown field "${kindDoc.agent.seat}" on kind "${name}"`);
      } else if (seatField.type.k !== 'seat') {
        issue('type', `kinds.${name}.agent.seat`, `agent seat field "${kindDoc.agent.seat}" must have type seat, got ${showType(seatField.type)}`);
      }
      spec.agent = { seat: kindDoc.agent.seat };
    }
    kinds.set(name, spec);
  }

  for (const [name, relation] of Object.entries(doc.relations ?? {})) {
    const path = `relations.${name}`;
    const from = kinds.get(relation.from);
    const to = kinds.get(relation.to);
    if (!from) issue('unknown', `${path}.from`, `unknown kind "${relation.from}"`);
    if (!to) issue('unknown', `${path}.to`, `unknown kind "${relation.to}"`);
    if (!from || !to) continue;
    reachName(`${path}.from`, 'kind', from.name);
    reachName(`${path}.to`, 'kind', to.name);
    relations.set(name, { from: relation.from, to: relation.to, carry: relation.carry === true });
    claim(from.name, name, path);
    from.traversals.set(name, { rel: name, side: 'from', other: to.name });
    if (relation.inverse) {
      claim(to.name, relation.inverse, `${path}.inverse`);
      to.traversals.set(relation.inverse, { rel: name, side: 'to', other: from.name });
    }
  }

  // A public kind has no hidden members, so nothing that hides one may
  // be declared on it, and nothing public may name an entity of a private kind.
  const containsRefType = (t: ValueType): boolean => t.k === 'ref' || (t.k === 'list' && containsRefType(t.of)) || (t.k === 'map' && containsRefType(t.val));
  const namesPrivateKind = (fieldType: ValueType): string | undefined => {
    if (fieldType.k === 'ref') return kinds.get(fieldType.kind)?.public ? undefined : fieldType.kind;
    if (fieldType.k === 'list') return namesPrivateKind(fieldType.of);
    if (fieldType.k === 'map') return namesPrivateKind(fieldType.val);
    return undefined;
  };
  for (const [name, raw] of Object.entries(doc.globals ?? {})) {
    const spec = globals.get(name)!;
    if (!spec.public) continue;
    const hidden = namesPrivateKind(spec.type);
    if (hidden !== undefined) issue('invalid', `globals.${name}.public`, `global "${name}" cannot be public: its type names the private kind "${hidden}"`);
    else if (typeof raw !== 'string' && raw.visible !== undefined) issue('invalid', `globals.${name}.public`, `global "${name}" cannot be public and also say visible`);
  }
  for (const [name, kindDoc] of Object.entries(kindDocs)) {
    const kind = kinds.get(name)!;
    if (kind.public && kindDoc.visible !== undefined) {
      issue('invalid', `kinds.${name}.public`, `kind "${name}" is public, so it cannot also say visible: every agent knows which of its entities are live`);
    }
    for (const [field, raw] of Object.entries(kindDoc.fields ?? {})) {
      const spec = kind.fields.get(field)!;
      if (!spec.public) continue;
      const path = `kinds.${name}.fields.${field}.public`;
      const hidden = namesPrivateKind(spec.type);
      if (!kind.public) issue('invalid', path, `field "${field}" cannot be public: kind "${name}" is private`);
      else if (hidden !== undefined) issue('invalid', path, `field "${field}" cannot be public: its type names the private kind "${hidden}"`);
      else if (typeof raw !== 'string' && raw.visible !== undefined) issue('invalid', path, `field "${field}" cannot be public and also say visible`);
    }
  }

  // A path's name and params are read before any expression is checked, since the path functions are typed by them.
  for (const [name, path] of Object.entries(registry.space.paths ?? {})) {
    const at = `space.paths.${name}`;
    const params = [...types(path.params, `${at}.params`)].map(([param, paramType]) => {
      if (PATH_LOCALS.includes(param)) issue('invalid', `${at}.params.${param}`, `"${param}" is a reserved name`);
      return { name: param, type: paramType };
    });
    registry.paths.set(name, { name, params } as PathSpec);
  }

  // ── The CEL environment: one type per kind, generated from the declarations ──
  const env = new Environment();
  const spaceNow = () => {
    const session = registry.active;
    if (!session) throw new RuleError('no-space', 'spatial functions need a running match');
    if (registry.space.grid === 'none') throw new RuleError('no-space', registry.hasSpace ? "this ruleset's space has no grid" : 'this ruleset declares no space');
    const ground = session.world.ground!;
    const overlay = session.state.ground;
    return {
      host: registry.trace ? tracedHost(session.host, registry.trace) : session.host,
      width: session.world.space.width,
      height: session.world.space.height,
      levels: session.world.space.levels,
      corners: ground.corners,
      blocksMove: (cell: Point) => {
        session.noteDep(`m:${cellKey(cell)}`);
        return ground.blocksMove(overlay, cell);
      },
      blocksSight: (cell: Point) => {
        session.noteDep(`m:${cellKey(cell)}`);
        return ground.blocksSight(overlay, cell);
      },
      cellAt: (cell: Point) => {
        session.noteDep(`m:${cellKey(cell)}`);
        return ground.cellAt(overlay, cell);
      },
    };
  };
  registerFunctions(env, spaceNow, vertical);

  // A cell's layer values, typed from the declarations, so `cellAt(c).terain` fails the build. It reads them through
  // getters: copying them all for each call takes ten times as long once a ruleset has more than about 25 layers.
  class CellData {
    readonly #values: Readonly<Record<string, unknown>>;
    constructor(values: Readonly<Record<string, unknown>>) {
      this.#values = values;
    }
    static read(cell: CellData, layer: string): unknown {
      return cell.#values[layer];
    }
  }
  for (const layer of registry.cellLayers.keys()) {
    Object.defineProperty(CellData.prototype, layer, { get(this: CellData) { return CellData.read(this, layer); }, enumerable: true });
  }
  env.registerType('CellData', {
    ctor: CellData, fields: Object.fromEntries([...registry.cellLayers.values()].map((layer) => [layer.name, celType(layer.type)])),
  } as never);
  // A request's map holds the public layers alone, so a cell has a value only for the layers it is given.
  const layerValues = (values: Readonly<Record<string, unknown>>): Record<string, unknown> => Object.fromEntries([...registry.cellLayers.values()]
    .filter((layer) => Object.hasOwn(values, layer.name))
    .map((layer) => [layer.name, layer.type.k === 'int' ? BigInt(values[layer.name] as number) : values[layer.name]]));
  registry.cellData = (values) => new CellData(layerValues(values));
  // What a cell holds is one record until play writes to that cell, and rules ask about one cell many times. Cells never
  // written to can share that record, and the library takes one object for equal to itself, so each call gives an object
  // of its own: whether two cells hold alike would tell of a private layer.
  const cellsRead = new WeakMap<object, Record<string, unknown>>();
  env.registerFunction('cellAt(Cell): CellData', ((cell: Cell) => {
    const ctx = spaceNow();
    const at = plain(cell);
    if (at.x < 0 || at.y < 0 || at.x >= ctx.width || at.y >= ctx.height || (ctx.levels !== undefined && (at.z! < 0 || at.z! >= ctx.levels))) {
      throw new RuleError('no-space', `cellAt: ${at.z === undefined ? `(${at.x}, ${at.y})` : `(${at.x}, ${at.y}, ${at.z})`} is off the map`);
    }
    const values = ctx.cellAt(at);
    let data = cellsRead.get(values);
    if (data === undefined) cellsRead.set(values, data = layerValues(values));
    return new CellData(data);
  }) as never, SYNC);

  type Self = { $s: Session; id: string };
  /** One member of a reader: how it is read, and what was read of the state to give it. */
  interface Member { read(self: Self): unknown; deps?(self: Self): Reads | undefined }
  /**
   * A class whose getters read through the session it was made for. That session's state never changes, so each member
   * is read once, and an answer given again only records what it depends on. A traced read is always made anew.
   */
  const reader = (members: Record<string, Member>) => {
    const Reader = class {
      declare $s: Session;
      id: string;
      #known: Map<string, { value: unknown; deps: Reads | undefined }> | undefined;
      constructor(session: Session, id: string) {
        Object.defineProperty(this, '$s', { value: session, enumerable: false });
        this.id = id;
      }
      static get(self: Reader, member: string, { read, deps }: Member): unknown {
        if (registry.trace) return read(self);
        const known = self.#known?.get(member);
        if (!known) {
          const value = read(self);
          (self.#known ??= new Map()).set(member, { value, deps: undefined });
          return value;
        }
        if (deps) {
          known.deps ??= deps(self);
          if (known.deps === undefined) return read(self);
          self.$s.note(known.deps);
        }
        return known.value;
      }
    };
    type Reader = InstanceType<typeof Reader>;
    for (const [name, member] of Object.entries(members)) {
      Object.defineProperty(Reader.prototype, name, { get(this: Reader) { return Reader.get(this, name, member); }, enumerable: true });
    }
    return Reader;
  };

  for (const spec of kinds.values()) {
    const members: Record<string, Member> = {};
    const fields: Record<string, string> = { id: 'string' };
    for (const field of spec.fields.values()) {
      members[field.name] = { read: (self) => self.$s.readField(self.id, spec, field.name), deps: (self) => fieldDep(self.id, field.name) };
      fields[field.name] = celType(field.type);
    }
    for (const derived of spec.derived.values()) {
      members[derived.name] = { read: (self) => self.$s.readDerived(self.id, spec, derived.name), deps: (self) => self.$s.derivedDeps(self.id, derived.name) };
      fields[derived.name] = celType(derived.type);
    }
    for (const [name, traversal] of spec.traversals) {
      members[name] = { read: (self) => self.$s.readRelation(self.id, spec, name), deps: (self) => relationDep(traversal.rel, traversal.side, self.id) };
      fields[name] = `list<kind.${traversal.other}>`;
    }
    spec.handle = reader(members);
    env.registerType(`kind.${spec.name}`, { ctor: spec.handle, fields } as never);
    registerEquality<{ id: string }>(env, `kind.${spec.name}`, (a, b) => a.id === b.id);
    env.registerFunction(`aware(kind.${spec.name}): bool`, ((entity: { id: string }) => {
      const session = registry.active;
      return session ? session.isAware(entity.id) : true;
    }) as never, SYNC);
    env.registerFunction(`aware(kind.${spec.name}, string): bool`, ((entity: { id: string }, field: string) => {
      const session = registry.active;
      return session ? session.isAwareField(entity.id, spec, field) : true;
    }) as never, SYNC);
  }

  const Game = reader(Object.fromEntries([...globals.keys()].map((name) => [name, { read: (self) => self.$s.readGlobal(name), deps: () => globalDep(name) }])));
  const All = reader(Object.fromEntries([...kinds.keys()].map((name) => [name, { read: (self) => self.$s.entitiesOf(name), deps: () => kindDep(name) }])));
  const Space = reader({
    width: { read: (self) => BigInt(self.$s.world.space.width) },
    height: { read: (self) => BigInt(self.$s.world.space.height) },
    unit: { read: (self) => BigInt(self.$s.world.space.unit) },
    ...(vertical ? { levels: { read: (self: Self) => BigInt(self.$s.world.space.levels!) } } : {}),
  });
  class Tables {}
  const celTables = new Tables() as Record<string, unknown>;
  const tableTypes: Record<string, string> = {};
  for (const [name, data] of Object.entries(doc.tables ?? {})) {
    const inferred = inferTable(data, `ruleset.tables.${name}`, issues);
    celTables[name] = inferred.value;
    tableTypes[name] = inferred.type;
  }
  env.registerType('Game', { ctor: Game, fields: Object.fromEntries([...globals].map(([name, spec]) => [name, celType(spec.type)])) } as never);
  env.registerType('All', { ctor: All, fields: Object.fromEntries([...kinds.keys()].map((name) => [name, `list<kind.${name}>`])) } as never);
  env.registerType('Space', { ctor: Space, fields: { width: 'int', height: 'int', unit: 'int', ...(vertical ? { levels: 'int' } : {}) } } as never);
  env.registerType('Tables', { ctor: Tables, fields: tableTypes } as never);

  // The evidence: `reports.<name>` and `recall.<name>` are typed lists of `{ key, fields }` in UTF-16 key
  // order, one entry per current or recalled key, empty when there are none. `recallOf(agent)` is the same
  // `recall`, for a rule outside a decision. A report type that leaves nothing to recall has no member there,
  // so naming it fails the build.
  const reportLists: Record<string, string> = {};
  const recallLists: Record<string, string> = {};
  const currentOf: Record<string, (session: Session, agent: string) => object[]> = {};
  const recalledOf: Record<string, (session: Session, agent: string) => object[]> = {};
  for (const report of registry.reports.values()) {
    class EvidenceFields { constructor(values: Record<string, unknown>) { Object.assign(this, values); } }
    class EvidenceEntry {
      key: string;
      fields: object;
      constructor(key: string, fields: object) { this.key = key; this.fields = fields; }
    }
    env.registerType(`EvidenceFields.${report.name}`, {
      ctor: EvidenceFields, fields: Object.fromEntries([...report.fields].map(([name, type]) => [name, celType(type)])),
    } as never);
    env.registerType(`Evidence.${report.name}`, { ctor: EvidenceEntry, fields: { key: 'string', fields: `EvidenceFields.${report.name}` } } as never);
    const listOf = (pick: (held: Experience) => Record<string, Value> | undefined) => {
      // State is immutable: a write to this evidence replaces `held`, and any other write leaves it. So a list is built
      // once for each `held`. A report field holds no entity, so nothing in a list belongs to the session that built it.
      const built = new WeakMap<Held, object[]>();
      return (session: Session, agent: string): object[] => {
        session.noteDep(experienceDep(agent, report.name));
        const held = heldOf(session.state, agent, report.name);
        if (!held) return [];
        let list = built.get(held);
        if (!list) {
          list = Object.keys(held).sort().flatMap((key) => {
            const values = pick(held[key]);
            if (!values) return [];
            const hydrated = Object.fromEntries([...report.fields].map(([name, type]) => [name, session.hydrate(values[name], type)]));
            return [new EvidenceEntry(key, new EvidenceFields(hydrated))];
          });
          built.set(held, list);
        }
        return list;
      };
    };
    reportLists[report.name] = `list<Evidence.${report.name}>`;
    currentOf[report.name] = listOf((held) => held.current?.fields);
    if (report.recall) {
      recallLists[report.name] = `list<Evidence.${report.name}>`;
      recalledOf[report.name] = listOf(recalled);
    }
  }
  const evidenceMap = (members: Record<string, (session: Session, agent: string) => object[]>) => {
    // One is made for every intent offered, so its lists are read through the class. The names its instances hold are
    // private ones, which no report can have.
    class Held {
      readonly #session: Session;
      readonly #agent: string;
      constructor(session: Session, agent: string) {
        this.#session = session;
        this.#agent = agent;
      }
      /** The agent whose evidence this is, when `session` reads it. */
      static agentIn(held: Held, session: Session): string | undefined {
        return held.#session === session ? held.#agent : undefined;
      }
      static read(held: Held, list: (session: Session, agent: string) => object[]): object[] {
        return list(held.#session, held.#agent);
      }
    }
    for (const [name, list] of Object.entries(members)) {
      Object.defineProperty(Held.prototype, name, { get(this: Held) { return Held.read(this, list); }, enumerable: true });
    }
    return Held;
  };
  const Reports = evidenceMap(currentOf);
  const Recalls = evidenceMap(recalledOf);
  env.registerType('Reports', { ctor: Reports, fields: reportLists } as never);
  env.registerType('Recalls', { ctor: Recalls, fields: recallLists } as never);
  if (Object.keys(recalledOf).length > 0) {
    for (const spec of kinds.values()) {
      if (!spec.agent) continue;
      env.registerFunction(`recallOf(kind.${spec.name}): Recalls`, ((agent: { id: string }) => {
        const session = registry.active;
        if (!session) throw new RuleError('expression', 'recallOf: no match is being played');
        if (!session.state.entities[agent.id]) throw new RuleError('invalid-value', 'recallOf needs a live agent');
        return new Recalls(session, agent.id);
      }) as never, SYNC);
    }
  }
  registry.evidenceFor = (session, agent) => ({ reports: new Reports(session, agent), recall: new Recalls(session, agent) });

  // The space rules are worked out once per map, before any match: they see a cell and the tables, and no state.
  // Cloning closes an environment to new entries, so both scopes are clones of the bare one.
  const staticEnv = env.clone();
  staticEnv.registerVariable('tables', 'Tables');
  const full = env.clone();
  full.registerVariable('game', 'Game').registerVariable('all', 'All').registerVariable('space', 'Space')
    .registerVariable('tables', 'Tables').registerVariable('seats', 'list<string>');
  // A path reads the whole state, so only the full scope can ask for one.
  registerPathFunctions(full, registry, spaceNow);
  registry.tables = structuredClone(doc.tables ?? {}) as Record<string, Value>;
  registry.globalsFor = (session) => ({
    game: new Game(session, 'game'), all: new All(session, 'all'), space: new Space(session, 'space'),
    tables: celTables, seats: session.world.seats,
  });
  // What a deciding agent can read: its evidence, the public map, the public globals, the tables and the space's dimensions.
  const evidence = env.clone();
  evidence.registerVariable('reports', 'Reports').registerVariable('recall', 'Recalls').registerVariable('space', 'Space')
    .registerVariable('tables', 'Tables').registerVariable('all', 'All');
  if ([...globals.values()].some((spec) => spec.public)) evidence.registerVariable('game', 'Game');

  // ── Functions: signatures first, so any expression may call any of them ──
  /** What an expression may read, by where it is written: a space's rules and checks, the rules, or evidence scope. */
  type ScopeName = 'space' | 'rules' | 'evidence';
  const roots: Record<ScopeName, Environment> = { space: staticEnv, rules: full, evidence };
  /** One function's value, as one scope compiles it. */
  interface FunctionBody { compiled: Compiled; findings: Finding[]; issues: { code: CompileErrorCode; message: string }[]; ast?: Node }
  interface FunctionSpec {
    name: string; params: Map<string, ValueType>; type: ValueType; value: Expr; bodies: Record<ScopeName, FunctionBody>;
    /**
     * How long what it gives for one list of arguments stands: while the ground does, when it reads its arguments, the
     * tables and the map alone, or in one state, or in one state for one deciding agent, whose evidence it reads.
     */
    kept?: { by: 'map'; readsGround: boolean } | { by: 'state' } | { by: 'evidence' };
  }
  const functions = new Map<string, FunctionSpec>();
  /** Functions that are refused where they are declared, so that no call of one is refused again. */
  const refusedFunctions = new Set<string>();
  // A function's value is checked with its params and the variables always in scope, so it is given no other.
  const frames = callFrames(({ game, all, space, tables, seats, reports, recall }) => ({ game, all, space, tables, seats, reports, recall }));
  const answersOf = answersByGround();
  /** The agent whose evidence the expression being evaluated reads from `session`, if it has any. */
  const agentOf = (session: Session): string | undefined => {
    const { reports } = frames.current();
    return reports instanceof Reports ? Reports.agentIn(reports, session) : undefined;
  };
  /** What a function gives for `args`, called from `scope`: what it gave before, where that still stands. */
  const callFunction = (spec: FunctionSpec, scope: ScopeName, args: unknown[]): unknown => {
    const run = () => frames.call(spec.bodies[scope].compiled, spec.params.keys(), args);
    const session = registry.active;
    // A traced caller is shown every question its answer took, so each is asked again.
    if (!spec.kept || !session || registry.trace) return run();
    if (spec.kept.by === 'evidence') {
      const agent = agentOf(session);
      return agent === undefined ? run() : session.readCall(spec, spec.params.values(), args, run, agent);
    }
    if (spec.kept.by === 'state') return session.readCall(spec, spec.params.values(), args, run);
    if (spec.kept.readsGround) session.noteDep(GROUND_DEP);
    const byFunction = session.groundAnswers ??= answersOf(session);
    let answers = byFunction.get(spec);
    if (!answers) byFunction.set(spec, answers = new Answers([...spec.params.values()], session.world.space));
    const key = answers.keyOf(args);
    let answer = answers.get(key);
    if (answer === undefined) answers.keep(key, answer = session.untracked(run));
    return answer;
  };
  // Asked of the bare environment: a clone that lists its functions before its first is registered shares that one with
  // every other clone.
  const callable = new Set([
    ...env.getDefinitions().functions.map((found) => found.name), ...(registry.paths.size > 0 ? PATH_FUNCTIONS : []), 'targets', ...PREDICTIONS,
  ]);
  for (const [name, functionDoc] of Object.entries(doc.functions ?? {})) {
    const path = `functions.${name}`;
    const before = issues.length;
    const params = new Map(Object.entries(functionDoc.params ?? {}).map(([param, text]) => {
      const at = `${path}.params.${param}`;
      if (RESERVED_PARAMS.has(param) || celReserves(param)) issue('invalid', at, `"${param}" is a reserved name`);
      return [param, type(text, at)] as const;
    }));
    const spec = { name, params, type: type(functionDoc.type, `${path}.type`), value: functionDoc.value } as FunctionSpec;
    if (callable.has(name)) {
      issue('duplicate', path, `expressions already have a function "${name}"`);
      continue;
    }
    if (celReserves(name)) {
      issue('invalid', path, `"${name}" is a reserved name`);
      continue;
    }
    if (issues.length > before) refusedFunctions.add(name);
    functions.set(name, spec);
    const signature = `${name}(${[...params.values()].map(celType).join(', ')}): ${celType(spec.type)}`;
    for (const scope of Object.keys(roots) as ScopeName[]) {
      roots[scope].registerFunction(signature, ((...args: unknown[]) => callFunction(spec, scope, args)) as never, SYNC);
    }
  }

  /**
   * The environments expressions are checked in, with the variables each has. One is a copy of its whole root, names
   * and types, and a big ruleset has thousands of different scopes. So expressions share one for as long as no name
   * in them would mean another thing there: a variable is added where it is first needed, and one of another type, or
   * a name that is no variable of this scope, goes to another environment.
   */
  const environments = new WeakMap<Environment, { probe: Environment; probed: Set<string>; known: { env: Environment; types: Map<string, string> }[] }>();
  const envFor = (vars: ReadonlyMap<string, ValueType | string>, root: Environment, code: string): Environment => {
    const wanted = new Map<string, string | undefined>();
    for (const name of code.match(/[A-Za-z_]\w*/g) ?? []) {
      if (wanted.has(name)) continue;
      const varType = vars.get(name);
      wanted.set(name, varType === undefined || typeof varType === 'string' ? varType : celType(varType));
    }
    let shared = environments.get(root);
    if (!shared) environments.set(root, shared = { probe: root.clone(), probed: new Set(), known: [] });
    const { probe, probed, known } = shared;
    // A name that no variable may have is refused by the library, whether or not the expression names it.
    for (const name of vars.keys()) {
      if (probed.has(name)) continue;
      probe.registerVariable(name, 'dyn');
      probed.add(name);
    }
    let scoped = known.find(({ types }) => {
      for (const [name, cel] of wanted) if (types.has(name) && types.get(name) !== cel) return false;
      return true;
    });
    if (!scoped) known.push(scoped = { env: root.clone(), types: new Map() });
    for (const [name, cel] of wanted) {
      if (cel === undefined || scoped.types.has(name)) continue;
      scoped.env.registerVariable(name, cel);
      scoped.types.set(name, cel);
    }
    return scoped.env;
  };

  const FAILED: Compiled = { source: '', path: '', type: 'dyn', run: () => { throw new RuleError('expression', 'expression did not compile'); } };

  const celCode = (error: unknown, message: string): CompileErrorCode => {
    const name = error instanceof Error ? error.name : '';
    if (name === 'ParseError') return 'invalid';
    if (/^(Unknown variable|No such key):/.test(message)) return 'unknown';
    if (name === 'TypeError') return 'type';
    return 'invalid';
  };

  // ── Reading a checked expression ─────────────────────────────────────────
  // The checker leaves its type on every node it checks, in the scope the node is in, so no part of an expression is
  // ever cut out and checked again.
  interface Node {
    op: string;
    args: unknown;
    checkedType?: { name: string };
    /** What the library runs in place of a macro: a comprehension, or a `cel.bind`. Each keeps one scope for all its runs. */
    meta?: { alternate?: { args: { iterCtx?: MacroScope } }; macro?: { bindCtx?: MacroScope } };
    evaluate?: (ev: { run: (node: Node, ctx: unknown) => unknown }, node: Node, ctx: unknown) => unknown;
  }
  /** The scope of a macro's body: the name it binds, what a comprehension has gathered, and the scope around it. */
  interface MacroScope { iterValue: unknown; accuValue: unknown; reuse(parent: unknown): unknown }
  const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && typeof (value as Node).op === 'string';
  const isMember = (node: Node): boolean => node.op === '.' || node.op === '.?';
  const COMPREHENSIONS = new Set(['all', 'exists', 'exists_one', 'filter', 'map']);
  /** Whether a node is a macro that binds a name for its body: a comprehension, or `cel.bind`. */
  const binds = (node: Node): boolean => node.op === 'rcall' && (COMPREHENSIONS.has((node.args as [string])[0]) || (node.args as [string])[0] === 'bind');
  /** The nodes directly below one, without the name a macro binds and the `cel` of `cel.bind`, which have no value of their own. */
  const childrenOf = (node: Node): Node[] => {
    if (!binds(node)) return (Array.isArray(node.args) ? node.args.flat() : [node.args]).filter(isNode);
    const [method, receiver, [, ...rest]] = node.args as [string, Node, Node[]];
    return method === 'bind' && receiver.op === 'id' && receiver.args === 'cel' ? rest : [receiver, ...rest];
  };
  /**
   * The CEL type of a node, or undefined when the checker gave it none. It checks only the root of the chain of names
   * in `has(a.b.c)`, so the rest of the chain is typed from there.
   */
  const typeOf = (node: Node): string | undefined => {
    if (node.checkedType) return node.checkedType.name;
    if (!isMember(node)) return undefined;
    const [target, member] = node.args as [Node, string];
    const owner = typeOf(target);
    const checked = owner === undefined ? undefined : env.clone().registerVariable('it', owner).check(`it.${member}`);
    return checked?.valid ? String(checked.type) : undefined;
  };
  const kindOf = (type: string | undefined): string | undefined => /^kind\.(.+)$/.exec(type ?? '')?.[1];

  /** The name a member or an index access gives, or undefined when it is computed. */
  const namedBy = (node: Node): string | undefined => {
    const index = (node.args as [Node, Node | string])[1];
    return typeof index === 'string' ? index : index.op === 'value' && typeof index.args === 'string' ? index.args : undefined;
  };
  /** The declared type of a fact read as `game.f` or `e.f`, or of an entry of one, which says more than its CEL type: what the keys of a map are. */
  const declaredOf = (node: Node): ValueType | undefined => {
    if (!isMember(node) && node.op !== '[]') return undefined;
    const [target] = node.args as [Node];
    const name = namedBy(node) ?? '';
    const owner = typeOf(target);
    if (owner === 'Game') return globals.get(name)?.type;
    const kind = kinds.get(kindOf(owner) ?? '');
    if (kind) return (kind.fields.get(name) ?? kind.derived.get(name))?.type;
    const holder = declaredOf(target);
    return holder?.k === 'map' ? holder.val : holder?.k === 'list' ? holder.of : undefined;
  };
  /** Why `key` can never be a key of a map of this type, or undefined when it can. */
  const keyProblem = (map: ValueType & { k: 'map' }, key: string): string | undefined => {
    if (map.key.k === 'enum' && !enums.get(map.key.name)!.includes(key)) return `"${key}" is not a ${map.key.name}`;
    if (map.key.k === 'seat' && doc.seats && !doc.seats.includes(key)) return `"${key}" is not a seat`;
    return undefined;
  };

  /** Refuses a name no declaration has where only its text shows it: the field of `aware(e, 'field')`, and the literal key of a map. */
  const checkLiterals = (
    node: Node, text: string, path: string, report: (code: CompileErrorCode, path: string, message: string) => void,
  ): void => {
    const [name, given] = node.op === 'call' ? node.args as [string, Node[]] : [];
    if (name === 'has') return; // It asks whether something is there, and reads nothing.
    const key = isMember(node) || node.op === '[]' ? namedBy(node) : undefined;
    if (name !== undefined && functions.has(name) && given!.some((arg) => /\bdyn\b/.test(typeOf(arg) ?? 'dyn'))) {
      report('type', path, `the type of an argument of "${name}" cannot be determined (in \`${text}\`)`);
    }
    const map = key === undefined ? undefined : declaredOf((node.args as [Node])[0]);
    const problem = map?.k === 'map' ? keyProblem(map, key!) : undefined;
    if (problem !== undefined) report('type', path, `${problem} (in \`${text}\`)`);
    if (name === 'aware' && given?.length === 2) {
      const [entity, field] = given;
      const kind = kinds.get(kindOf(typeOf(entity)) ?? '');
      if (field.op !== 'value' || typeof field.args !== 'string') {
        report('invalid', path, `aware(e, field) requires a string literal field name (in \`${text}\`)`);
      } else if (kind && !kind.fields.has(field.args) && !kind.derived.has(field.args)) {
        report('unknown', path, `kind "${kind.name}" has no field or derived value "${field.args}" (in \`${text}\`)`);
      }
    }
    for (const child of childrenOf(node)) checkLiterals(child, text, path, report);
  };

  /** A type whose members are names a ruleset declares. */
  const NAMING_TYPE = /\b(Game|All|Tables|Reports|Recalls|CellData|kind\.[A-Za-z_]\w*)\b/;
  const NOUNS: Record<string, string> = { Game: 'global', All: 'kind', Tables: 'table', Reports: 'report', Recalls: 'report', CellData: 'layer' };
  /** Refuses every declaration a module's expression names that its `requires` does not cover (`INV-2`). */
  const checkReach = (node: Node, path: string, report: (code: CompileErrorCode, path: string, message: string) => unknown): void => {
    const refuseHere = (why: string) => report('closed', path, `module "${authorOf(path)}" ${why}`);
    if (!binds(node)) {
      // A value held where its type is lost could be asked for any name, so it may not be held there at all.
      if (/\bdyn\b/.test(typeOf(node) ?? '') && childrenOf(node).some((child) => NAMING_TYPE.test(typeOf(child) ?? ''))) {
        refuseHere('holds a value here where its type is lost, so what it names cannot be checked against requires');
      }
      if (isMember(node) || node.op === '[]' || node.op === '[?]') {
        const target = typeOf((node.args as [Node])[0]) ?? '';
        const kind = kindOf(target);
        const noun = Object.hasOwn(NOUNS, target) ? NOUNS[target] : undefined;
        const name = namedBy(node);
        if ((kind !== undefined || noun !== undefined) && name === undefined) refuseHere('computes a name here, so it cannot be checked against requires');
        else if (kind !== undefined) reachMember(path, kind, name!, report);
        else if (noun !== undefined) reach(path, `${noun} ${name}`, `${noun} "${name}"`, report);
      }
      if (node.op === 'call') {
        const [called, given] = node.args as [string, Node[]];
        if (functions.has(called)) reach(path, `function ${called}`, `function "${called}"`, report);
        // A path function names its path as a literal: any other argument is refused where the call is checked.
        if ((PATH_FUNCTIONS as readonly string[]).includes(called) && typeof given[0]?.args === 'string') reach(path, `path ${given[0].args}`, `path "${given[0].args}"`, report);
        const kind = called === 'aware' && given.length === 2 ? kindOf(typeOf(given[0])) : undefined;
        if (kind !== undefined && typeof given[1].args === 'string') reachMember(path, kind, given[1].args, report);
      }
    }
    for (const child of childrenOf(node)) checkReach(child, path, report);
  };
  /** A derived value or a function, whose own expression decides where it can be read or called. */
  type Named = { kind: string; name: string } | { fn: string };
  /** What an expression reads that its scope might not have: a reason it cannot, or something named, in the order found. */
  type Finding = string | Named;
  /** Where the expression being looked into notes what it reads by name, in place of a verdict on it. */
  let noting: Finding[] | undefined;

  /**
   * Has every call of a function work out its arguments from the first to the last, as the library starts from the last,
   * and every question whether a list holds a cell use what core knows of the list, as the library goes through it all.
   */
  const inOrder = (node: Node, scope: ScopeName): void => {
    if (node.op === 'in') {
      const [item, list] = node.args as [Node, Node];
      if (typeOf(item) === 'Cell' && typeOf(list) === 'list<Cell>') {
        node.evaluate = (ev, _node, ctx) => {
          const cell = ev.run(item, ctx) as Cell;
          return holdsCell(ev.run(list, ctx) as Cell[], cell);
        };
      }
    }
    const [name, given] = node.op === 'call' ? node.args as [string, Node[]] : [];
    const called = functions.get(name ?? '');
    if (called) {
      node.evaluate = (ev, _node, ctx) => {
        const args: unknown[] = [];
        for (const arg of given!) args.push(ev.run(arg, ctx));
        return callFunction(called, scope, args);
      };
    }
    for (const child of childrenOf(node)) inOrder(child, scope);
  };
  /** Refuses each function an expression calls that its scope may not. */
  const checkCalls = (ast: Node, scope: ScopeName, refuseCall: (message: string) => void): void => {
    if (functions.size === 0) return;
    const calls = new Set<string>();
    collectCalls(ast, calls);
    for (const called of calls) {
      if (!functions.has(called)) continue;
      if (noting) noting.push({ fn: called });
      else {
        const problem = problemOf(scope, { fn: called });
        if (problem !== undefined) refuseCall(problem);
      }
    }
  };

  /**
   * Evaluates checked expressions in the root of the scope each was checked in. Checking needs an environment that has
   * the expression's own variables. Evaluating needs only the types, which its root has too, so the expression does
   * not keep the other alive. The library runs an expression only in the environment that parsed it: here that is one
   * literal for each root, which gives the value of the expression put in its place.
   */
  const evaluators = new WeakMap<Environment, (ast: Node, context: Record<string, unknown>) => unknown>();
  const evaluatorOf = (root: Environment) => {
    let evaluator = evaluators.get(root);
    if (!evaluator) {
      const stand = root.parse('true');
      stand.check();
      let running: Node;
      (stand.ast as unknown as Node).evaluate = (ev, _node, ctx) => ev.run(running, ctx);
      evaluators.set(root, evaluator = (ast, context) => {
        running = ast;
        return stand(context);
      });
    }
    return evaluator;
  };

  /** The scopes the library keeps on a checked expression, one for each part of it that binds a name for its body. */
  const macroScopes = (node: Node): MacroScope[] => {
    const own = binds(node) ? node.meta?.alternate?.args.iterCtx ?? node.meta?.macro?.bindCtx : undefined;
    return [...(own ? [own] : []), ...childrenOf(node).flatMap(macroScopes)];
  };
  /**
   * Empties them. After a run they hold its variables, and with those its session and the whole state: an expression
   * lives as long as the ruleset, and would hold the last match it ran in for as long.
   */
  const letGo = (scopes: MacroScope[]): void => {
    for (const scope of scopes) {
      scope.reuse(undefined);
      scope.iterValue = scope.accuValue = undefined;
    }
  };
  /**
   * Runs `first`, which is `code` in `root` with `vars`, and has another of it for each depth at which it runs inside
   * itself, as a derived value does that reads itself on another entity. The library keeps where a comprehension is
   * (its item, what it has gathered, and the variables around it) on the parsed expression, one for all runs, so a run
   * inside another would leave the outer one with its own. Another is parsed once, when a run first gets that deep.
   * `scopes` are those `first` keeps.
   */
  const reentrant = (first: Node, scopes: MacroScope[], code: string, vars: [string, ValueType | string][], root: Environment, scope: ScopeName): Compiled['run'] => {
    const evaluate = evaluatorOf(root);
    const again = (): { ast: Node; scopes: MacroScope[] } => {
      const parsed = envFor(new Map(vars), root, code).parse(code);
      parsed.check();
      const ast = parsed.ast as unknown as Node;
      inOrder(ast, scope);
      return { ast, scopes: macroScopes(ast) };
    };
    const copies = [{ ast: first, scopes }];
    let depth = 0;
    return (context) => {
      const at = depth++;
      let copy: (typeof copies)[number] | undefined;
      try {
        copy = copies[at] ??= again();
        return evaluate(copy.ast, context);
      } finally {
        depth--;
        if (copy) letGo(copy.scopes);
      }
    };
  };

  const checkPaths = (node: Node, refuseCall: (message: string) => void): void => {
    const problem = pathCallProblem(registry, node, typeOf);
    if (problem !== undefined) refuseCall(problem);
    for (const child of childrenOf(node)) checkPaths(child, refuseCall);
  };
  /** Parses and type-checks one expression. `expected` lists the CEL types it may have. */
  const expr = (
    source: Expr, vars: ReadonlyMap<string, ValueType | string>, path: string, expected?: string[],
    report: (code: CompileErrorCode, path: string, message: string) => unknown = issue, prefix = 'ruleset.', root = full, onAst?: (ast: Node) => void,
  ): Compiled => {
    const text = String(source);
    // `targets(mark)` reads the entity behind a contact parameter. Where the intent has none by that name,
    // a gate or a domain for one, it stays a call that no function answers, and is refused.
    // Only the code is rewritten: the same words inside a string literal are text.
    const code = outsideStrings(text, (part) => part.replace(/\btargets\s*\(\s*([A-Za-z_]\w*)\s*\)/g, (call, param: string) => vars.has(`${TARGETS}${param}`) ? `${TARGETS}${param}` : call));
    const fail = (kind: CompileErrorCode, message: string) => {
      report(kind, path, `${message} (in \`${text}\`)`);
      return FAILED;
    };
    let unanswered = false;
    outsideStrings(code, (part) => { if (/\btargets\s*\(/.test(part)) unanswered = true; return part; });
    if (unanswered) {
      return fail('invalid', 'targets(param) names a contact parameter of the intent, and only its effects read it: not a gate, a domain or a bound');
    }
    try {
      const scoped = envFor(vars, root, code);
      const parsed = scoped.parse(code);
      const { ast } = parsed;
      const checked = parsed.check();
      if (!checked.valid) {
        const message = String(checked.error?.message ?? 'invalid expression').split('\n')[0];
        return fail(celCode(checked.error, message), message);
      }
      const actual = String(checked.type);
      if (actual.includes('dyn')) return fail('type', 'its type cannot be determined');
      if (expected && !expected.some((want) => celAssignable(actual, want))) {
        return fail('type', `is ${actual}, but ${expected.join(' or ')} is needed`);
      }
      checkLiterals(ast, code, path, report);
      // Only the full scope has the path functions; elsewhere the names are free.
      if (root === full) checkPaths(ast, (message) => report('invalid', path, `${message} (in \`${text}\`)`));
      // A derived value looked into for another's sake is checked where it is declared, not here.
      if (ownership && prefix === 'ruleset.' && !noting && authorOf(path)) {
        checkReach(ast, path, (kind, at, message) => report(kind, at, `${message} (in \`${text}\`)`));
      }
      const scope: ScopeName = root === staticEnv ? 'space' : root === full ? 'rules' : 'evidence';
      checkCalls(ast, scope, (message) => report('invalid', path, `${message} (in \`${text}\`)`));
      onAst?.(ast);
      const names = new Set<string>();
      collectFreeNames(ast, names);
      const reads = [...names];
      inOrder(ast, scope);
      const evaluate = evaluatorOf(root);
      const scopes = macroScopes(ast);
      const run: Compiled['run'] = scopes.length > 0
        ? reentrant(ast, scopes, code, [...vars].filter(([name]) => reads.includes(name)), root, scope)
        : (context) => evaluate(ast, context);
      const compiled: Compiled = { source: text, path: `${prefix}${path}`, type: actual, reads, run };
      return functions.size > 0 ? frames.framed(compiled) : compiled;
    } catch (error) {
      const message = (error as Error).message.split('\n')[0];
      return fail(celCode(error, message), message);
    }
  };
  /** Refuses, once an expression is checked, each literal it can give that is no value of `type`: an enum's, a fixed seat, or a key of a map. */
  const held = (type: ValueType, source: Expr, path: string) => (ast: Node): void => {
    const said = new Set<string>();
    const look = (node: Node | undefined, want: ValueType): void => {
      if (!node) return;
      const args = node.args as Node[];
      if (node.op === '?:') return [args[1], args[2]].forEach((branch) => look(branch, want));
      if (node.op === 'rcall') {
        const [method, receiver, [, ...rest]] = node.args as [string, Node, Node[]];
        if (method === 'bind' && receiver.op === 'id' && receiver.args === 'cel') look(rest[1], want);
        else if (method === 'map' && want.k === 'list') look(rest.at(-1), want.of);
      } else if (want.k === 'list') {
        if (node.op === 'list') for (const item of args) look(item, want.of);
        else if (node.op === '+') for (const side of args) look(side, want);
      } else if (want.k === 'map' && node.op === 'map') {
        for (const [key, value] of node.args as [Node, Node][]) {
          look(key, want.key);
          look(value, want.val);
        }
      } else if (node.op === 'value' && typeof node.args === 'string') {
        const problem = want.k === 'enum' || want.k === 'seat' ? keyProblem({ k: 'map', key: want, val: want }, node.args) : undefined;
        if (problem !== undefined && !said.has(problem)) issue('type', path, `${problem} (in \`${String(source)}\`)`);
        if (problem !== undefined) said.add(problem);
      }
    };
    look(ast, type);
  };
  /** Compiles what gives a value of `type` to whatever `path` writes. */
  const valueOf = (source: Expr, vars: ReadonlyMap<string, ValueType | string>, path: string, type: ValueType): Compiled =>
    expr(source, vars, path, [celType(type)], issue, 'ruleset.', full, held(type, source, path));
  // ── Evidence scope ───────────────────────────────────────────────────────
  // A rule that shapes an offer or a score reads the deciding agent's evidence and the public map, and nothing
  // else of the world: no private global, kind or field, effect local, seat, memory or other observer. A name that
  // holds nothing public is not in the environment, so a read of it fails at the expression.
  const publicLayer = (name: string): boolean => (doc.space?.layers?.[name] as { public?: boolean } | undefined)?.public === true;
  /** The private layers a space rule reads, which close the map functions that use it. */
  const privateReads = (rule: 'blocksMove' | 'blocksSight'): string[] => {
    const source = registry.space[rule];
    if (source === undefined) return [];
    let ast: Parameters<typeof readsWholeCell>[0];
    try {
      ({ ast } = staticEnv.parse(String(source)));
    } catch {
      // What does not parse is refused where the rule is compiled.
      return [];
    }
    // A rule that uses the whole cell, not a named layer of it, may read any layer.
    const reads = new Set<string>(readsWholeCell(ast) ? registry.cellLayers.keys() : []);
    collectCellReads(ast, reads);
    return [...reads].filter((layerName) => !publicLayer(layerName));
  };
  registry.publicRules = { blocksMove: privateReads('blocksMove').length === 0, blocksSight: privateReads('blocksSight').length === 0 };
  const MAP_FUNCTIONS: Record<string, 'blocksMove' | 'blocksSight'> = {
    inBounds: 'blocksMove', neighbors: 'blocksMove', cellsWithin: 'blocksMove', lineOfSight: 'blocksSight',
  };
  /** Whether any node below has a type matching `pattern`. */
  const holds = (node: Node, pattern: RegExp): boolean => childrenOf(node).some((child) => pattern.test(typeOf(child) ?? '') || holds(child, pattern));
  const CELL_TYPE = /\bCellData\b/;
  const ENTITY_TYPE = /\b(All|kind\.[A-Za-z_]\w*)\b/;
  const GAME_TYPE = /\bGame\b/;
  const withoutSource = (message: string): string => message.replace(/ \(in `[^`]*`\)$/, '');
  /** What one derived value's own expression reads that an agent might not. */
  const findings = new Map<string, Finding[]>();
  const findingsOf = (kindName: string, name: string): Finding[] => {
    const key = `${kindName}.${name}`;
    const known = findings.get(key);
    if (known) return known;
    const spec = kinds.get(kindName)!.derived.get(name)!;
    const vars: Vars = new Map([['self', { k: 'ref', kind: kindName }]]);
    let want = spec.type;
    if (spec.each) {
      vars.set(spec.each.variable, STRING);
      want = (spec.type as { val: ValueType }).val;
    }
    const found: Finding[] = [];
    noting = found;
    try {
      for (const [part, source] of derivedExprs(kindDocs[kindName].derived![name])) {
        evidenceExpr(source, vars, `kinds.${kindName}.derived.${name}.${part}`, [celType(want)],
          (_code, _at, message) => found.push(withoutSource(message)));
      }
    } finally {
      noting = undefined;
    }
    findings.set(key, found);
    return found;
  };
  /**
   * Why `scope` cannot read a derived value or call a function, or undefined when it can: the first reason among all it
   * reaches. Only the findings are kept, never a verdict reached part of the way round a cycle, so asking about one
   * thing never changes the answer for another. Any rule can read a derived value, so only evidence scope asks of one.
   */
  const problemOf = (scope: ScopeName, named: Named, reached = new Set<string>()): string | undefined => {
    const keyOf = (it: Named): string => ('fn' in it ? it.fn : `${it.kind}.${it.name}`);
    if ('fn' in named && refusedFunctions.has(named.fn)) return undefined;
    reached.add(keyOf(named));
    const said = (problem: string) => ('fn' in named ? `the function "${named.fn}" cannot be called here: ${problem}` : problem);
    for (const finding of 'fn' in named ? functions.get(named.fn)!.bodies[scope].findings : findingsOf(named.kind, named.name)) {
      if (typeof finding === 'string') return said(finding);
      if (reached.has(keyOf(finding))) continue;
      const problem = problemOf(scope, finding, reached);
      if (problem !== undefined) return said('fn' in finding ? problem : unreadable(finding, problem));
    }
    return undefined;
  };
  const unreadable = ({ kind, name }: { kind: string; name: string }, problem: string): string =>
    `the derived value ${kind}.${name} cannot be read: ${problem}: an agent cannot read it`;
  /** Why an agent cannot read `member` of an entity of `kindName`, or undefined when it can. */
  const memberProblem = (kindName: string, member: string): string | undefined => {
    const kind = kinds.get(kindName)!;
    if (!kind.public) return `the kind "${kindName}" is private`;
    if (member === 'id') return undefined;
    const field = kind.fields.get(member);
    if (field) return field.public ? undefined : `the field ${kindName}.${member} is private`;
    if (kind.derived.has(member)) {
      if (noting) {
        noting.push({ kind: kindName, name: member });
        return undefined;
      }
      const problem = problemOf('evidence', { kind: kindName, name: member });
      return problem === undefined ? undefined : `the derived value ${kindName}.${member} cannot be read: ${problem}`;
    }
    if (kind.traversals.has(member)) return `the relation ${kindName}.${member} is private`;
    return undefined;
  };
  /** Refuses what an agent cannot read by one member or index access: a private layer, global, kind, field, derived value or relation. */
  const checkAccess = (node: Node, refuseRead: (message: string) => void): void => {
    const targetType = typeOf((node.args as [Node])[0]);
    const member = namedBy(node);
    if (targetType === 'CellData') {
      if (member === undefined) refuseRead("a cell's layer must be named, not computed, in evidence");
      else if (!publicLayer(member)) refuseRead(`the layer "${member}" is private: an agent cannot read it`);
    } else if (targetType === 'Game') {
      if (member === undefined) refuseRead('a global must be named, not computed, in evidence');
      else if (globals.has(member) && !globals.get(member)!.public) refuseRead(`the global "${member}" is private: an agent cannot read it`);
    } else if (targetType === 'All') {
      if (member === undefined) refuseRead('a kind must be named, not computed, in evidence');
      else if (kinds.has(member) && !kinds.get(member)!.public) refuseRead(`the kind "${member}" is private: an agent cannot list it`);
    } else {
      const kindName = kindOf(targetType);
      if (kindName === undefined) return;
      if (member === undefined) return refuseRead('a member of an entity must be named, not computed, in evidence');
      const problem = memberProblem(kindName, member);
      if (problem !== undefined) refuseRead(`${problem}: an agent cannot read it`);
    }
  };
  const checkEvidence = (node: Node, refuseRead: (message: string) => void): void => {
    const below = () => { for (const child of childrenOf(node)) checkEvidence(child, refuseRead); };
    // What a macro gives is made of what its receiver and its body give.
    if (binds(node)) return below();
    const own = typeOf(node);
    // Fail closed: nothing is known of what such a node reads.
    if (own === undefined) return refuseRead('the type of what it reads cannot be determined');
    // A cell, an entity or `game` held where its type is lost, as in `dyn(cellAt(c))` or `[actor, 1]`, can be asked
    // for any layer or member by a name the checker cannot see, so one may not be held there at all.
    if (/\bdyn\b/.test(own)) {
      if (holds(node, CELL_TYPE)) return refuseRead("a cell's layers must be named, and here its type is lost");
      if (holds(node, ENTITY_TYPE)) return refuseRead("an entity's members must be named, and here its type is lost");
      if (holds(node, GAME_TYPE)) return refuseRead('a global must be named, and here its type is lost');
    }
    // A value of a private kind, held in any way, is an entity an agent cannot know.
    for (const named of own.matchAll(/\bkind\.([A-Za-z_]\w*)/g)) {
      if (!kinds.get(named[1])?.public) return refuseRead(`the kind "${named[1]}" is private: an agent cannot read it`);
    }
    if (node.op === 'call') {
      const [name, given] = node.args as [string, Node[]];
      if (name === 'aware' || name === 'recallOf') return refuseRead(`${name} reads what an agent knows beyond its own evidence, so it is not in the agent's evidence`);
      const rule = Object.hasOwn(MAP_FUNCTIONS, name) ? MAP_FUNCTIONS[name] : undefined;
      const closed = rule === undefined ? [] : privateReads(rule);
      if (closed.length > 0) refuseRead(`${name} follows ${rule}, which reads the private layer "${closed[0]}"`);
      // `has(e.x)` of an `x` that nothing declares is false, whatever `e` holds: only `e` is read.
      if (name === 'has' && isMember(given[0]) && typeOf(given[0]) === undefined) {
        checkAccess(given[0], refuseRead);
        return checkEvidence((given[0].args as [Node])[0], refuseRead);
      }
    }
    if (isMember(node) || node.op === '[]' || node.op === '[?]') checkAccess(node, refuseRead);
    below();
  };
  /** Compiles an expression in evidence scope. `vars` are the prior public parameters. */
  const evidenceExpr = (
    source: Expr, vars: EvidenceVars, path: string, expected?: string[],
    report: (code: CompileErrorCode, path: string, message: string) => void = issue, prefix = 'ruleset.',
    root = evidence, onAst?: (ast: Node) => void,
  ): Compiled => {
    const text = String(source);
    const said = new Set<string>();
    const once = (code: CompileErrorCode, at: string, message: string) => {
      if (!said.has(message)) report(code, at, message);
      said.add(message);
    };
    return expr(source, vars, path, expected, (code, at, message) => {
      const name = /^Unknown variable: (\w+)/.exec(message)?.[1];
      if (name !== undefined) {
        once(code, at, `"${name}" is outside the agent's evidence: only reports, recall, public kinds and globals, the public map, tables, the space's size and earlier public parameters can be read here (in \`${text}\`)`);
      } else {
        const asked = PATH_FUNCTIONS.find((called) => message.includes(`for '${called}(`) || message.includes(`for ${called}(`) || message.includes(`: ${called}`));
        const own = asked !== undefined && !root.getDefinitions().functions.some((found) => found.name === asked);
        once(code, at, own ? `a path reads the whole state, so evidence scope has no ${asked} (in \`${text}\`)` : message);
      }
    }, prefix, root, (ast) => {
      checkEvidence(ast, (message) => once('invalid', path, `${message} (in \`${text}\`)`));
      onAst?.(ast);
    });
  };

  // Each function's value is compiled once in each scope, and may be called where it compiles.
  /** What a function asks the host, or the ground, neither of which there is where a space's rules are worked out. */
  const HOST_CALLS = ['inBounds', 'distance', 'neighbors', 'cellsWithin', 'lineOfSight', 'cellAt'];
  /** Why a scope cannot call a function, in the words of what its value reads, from what the compiler said of that value. */
  const functionReason = (scope: ScopeName, message: string): string => {
    if (scope === 'evidence') return message;
    const name = /^Unknown variable: (\w+)/.exec(message)?.[1];
    if (name === 'reports' || name === 'recall') return `it reads "${name}", which is a deciding agent's evidence`;
    if (scope === 'space' && name !== undefined && RESERVED_VARS.has(name)) return `it reads "${name}", and a space's rules and checks read the tables alone`;
    if (scope === 'space' && PATH_FUNCTIONS.some((called) => message.includes(`'${called}(`))) return "it asks for a path, and a space's rules and checks are worked out before there is a map";
    return message;
  };
  const functionCalls = new Map<string, Set<string>>();
  const functionReads = new Map<string, Set<string>>();
  const evidenceReaders = new Set<string>();
  for (const { name, value } of functions.values()) {
    const calls = new Set<string>();
    functionCalls.set(name, calls);
    try {
      const { ast } = full.parse(String(value));
      collectCalls(ast, calls);
      const reads = new Set<string>();
      collectFreeNames(ast, reads);
      functionReads.set(name, reads);
      if (reads.has('reports') || reads.has('recall')) evidenceReaders.add(name);
    } catch {
      // What does not parse is refused below.
    }
  }
  for (const spec of functions.values()) {
    spec.bodies = Object.fromEntries((Object.keys(roots) as ScopeName[]).map((scope) => {
      const body: FunctionBody = { compiled: FAILED, findings: [], issues: [] };
      if (refusedFunctions.has(spec.name)) return [scope, body];
      const note = (code: CompileErrorCode, _path: string, message: string) => {
        body.issues.push({ code, message });
        body.findings.push(functionReason(scope, withoutSource(message)));
      };
      const compileIn = scope === 'evidence' ? evidenceExpr : expr;
      noting = body.findings;
      try {
        body.compiled = compileIn(spec.value, spec.params, `functions.${spec.name}.value`, [celType(spec.type)], note, 'ruleset.', roots[scope], (ast) => { body.ast = ast; });
      } finally {
        noting = undefined;
      }
      if (scope === 'space' && body.ast) {
        const calls = new Set<string>();
        collectCalls(body.ast, calls);
        const asked = HOST_CALLS.find((called) => calls.has(called));
        if (asked) body.findings.push(`it asks the host "${asked}", and a space's rules and checks are worked out before there is a map`);
      }
      return [scope, body];
    })) as Record<ScopeName, FunctionBody>;
  }
  for (const cycle of findCycles(functionCalls)) issue('cycle', `functions.${cycle[0]}`, `functions call one another: ${cycle.join(' -> ')}`);
  /**
   * Whether a function, with every one it calls, reads nothing but its arguments, the tables and the map. No entity
   * reaches one: it takes none, and it names nothing that holds any. That leaves the path functions, whose paths read
   * the state.
   */
  const ofMap = (name: string, seen = new Set<string>()): boolean => {
    seen.add(name);
    const { params } = functions.get(name)!;
    const reads = functionReads.get(name);
    return reads !== undefined && ![...params.values()].some(containsRef)
      && [...reads].every((read) => params.has(read) || read === 'tables' || read === 'space' || read === 'cel')
      && [...functionCalls.get(name)!].every((called) => (functions.has(called)
        ? seen.has(called) || ofMap(called, seen)
        : !(PATH_FUNCTIONS as readonly string[]).includes(called)));
  };
  const readsGround = (name: string, seen = new Set<string>()): boolean => {
    seen.add(name);
    return [...functionCalls.get(name)!].some((called) => (functions.has(called)
      ? !seen.has(called) && readsGround(called, seen)
      : called !== 'distance' && HOST_CALLS.includes(called)));
  };
  /** Whether a function reads the deciding agent's evidence, itself or through what it calls. */
  const readsEvidence = (name: string, seen = new Set<string>()): boolean => {
    seen.add(name);
    return evidenceReaders.has(name) || [...functionCalls.get(name)!].some((called) => functions.has(called) && !seen.has(called) && readsEvidence(called, seen));
  };
  for (const spec of functions.values()) {
    if (![...spec.params.values()].every(keepable)) continue;
    if (ofMap(spec.name)) spec.kept = { by: 'map', readsGround: readsGround(spec.name) };
    else if (functionReads.has(spec.name)) spec.kept = { by: readsEvidence(spec.name) ? 'evidence' : 'state' };
  }
  const nowhere = [...functions.values()].filter(({ name }) => problemOf('rules', { fn: name }) !== undefined && problemOf('evidence', { fn: name }) !== undefined);
  for (const { name } of nowhere) refusedFunctions.add(name);
  for (const { name, value, bodies } of nowhere) {
    const scope = readsEvidence(name) ? 'evidence' : 'rules';
    const at = `functions.${name}.value`;
    for (const { code, message } of bodies[scope].issues) issue(code, at, message);
    for (const finding of bodies[scope].findings) {
      const problem = typeof finding === 'string' ? undefined : problemOf(scope, finding);
      if (problem !== undefined) issue('invalid', at, `${'fn' in (finding as Named) ? problem : unreadable(finding as { kind: string; name: string }, problem)} (in \`${value}\`)`);
    }
  }
  if (ownership) {
    for (const { name, value, bodies } of functions.values()) {
      const at = `functions.${name}.value`;
      const ast = bodies.rules.ast ?? bodies.evidence.ast;
      if (ast && authorOf(at)) checkReach(ast, at, (code, path, message) => issue(code, path, `${message} (in \`${value}\`)`));
    }
  }

  const withoutSeat = (vars: EvidenceVars): EvidenceVars => new Map([...vars].filter(([name]) => name !== 'seat'));
  registry.compileExpr = (source, vars, path, into, expected, options) => {
    if (options?.evidence) {
      return evidenceExpr(source, withoutSeat(vars), path, expected, (code, at, message) => into.push({ code, path: at, message }), '');
    }
    return expr(source, vars, path, expected, (code, at, message) => into.push({ code, path: at, message }), '');
  };

  registry.evidenceFunctions = () => new Set(evidence.getDefinitions().functions.map((found) => found.name));
  registry.evidenceScope = (functions) => {
    const root = evidence.clone();
    for (const added of functions) {
      const signature = `${added.name}(${added.params.map(celType).join(', ')}): ${celType(added.type)}`;
      root.registerFunction(signature, ((...args: unknown[]) => added.call(args.slice(0, added.params.length))) as never, SYNC);
    }
    return (source, vars, path, into, expected, calls) => evidenceExpr(
      source, withoutSeat(vars), path, expected, (code, at, message) => into.push({ code, path: at, message }), '', root,
      calls && ((ast) => collectCalls(ast, calls)),
    );
  };

  for (const rule of ['blocksMove', 'blocksSight'] as const) {
    const source = registry.space[rule];
    if (source !== undefined) {
      const compiled = expr(source, new Map([['cell', 'CellData']]), `space.${rule}`, ['bool'], issue, 'ruleset.', staticEnv);
      registry[rule] = { ...compiled, run: (context) => compiled.run({ ...context, tables: celTables }) };
    }
  }

  // ── Paths: what each step is, costs, and is barred by ────────────────────
  for (const [name, path] of Object.entries(registry.space.paths ?? {})) {
    const at = `space.paths.${name}`;
    const spec = registry.paths.get(name)!;
    const params: [string, ValueType][] = spec.params.map((param) => [param.name, param.type]);
    if ((path.state === undefined) !== (path.nextState === undefined)) issue('invalid', at, 'state and nextState are given together');
    if (path.state) {
      const stateType = type(path.state.type, `${at}.state.type`);
      if (stateType.k !== 'int' && stateType.k !== 'enum') issue('type', `${at}.state.type`, `a route's state is an int or an enum, not a ${showType(stateType)}`);
      const reason = invalid(registry, staticWorld, emptyState(), stateType, path.state.init);
      if (reason) issue('type', `${at}.state.init`, reason);
      spec.state = { type: stateType, init: path.state.init };
    }
    const cell: ValueType = { k: 'cell' };
    if (path.step !== undefined) spec.step = expr(path.step, new Map([['from', cell], ...params]), `${at}.step`, ['list<Cell>']);
    const stepVars: Vars = new Map([['from', cell], ['to', cell], ...(spec.state ? [['route', spec.state.type] as const] : []), ...params]);
    spec.cost = expr(path.cost, stepVars, `${at}.cost`, ['int']);
    if (path.least !== undefined) spec.least = path.least;
    if (path.passable !== undefined) spec.passable = expr(path.passable, stepVars, `${at}.passable`, ['bool']);
    if (path.nextState !== undefined && spec.state) spec.nextState = expr(path.nextState, stepVars, `${at}.nextState`, [celType(spec.state.type)]);
  }

  // What every cell must pass. The default cell is checked here, once; a map's cells when it loads; a written cell when it is written.
  const cellChecks = (registry.space.checks ?? []).map((check, index) => ({
    that: expr(check.that, new Map([['cell', 'CellData']]), `space.checks.${index}.that`, ['bool'], issue, 'ruleset.', staticEnv),
    message: check.message,
  }));
  registry.cellFails = (values) => cellChecks
    .filter((check) => check.that.run({ cell: registry.cellData(values), tables: celTables }) !== true)
    .map((check) => check.message);
  if (issues.length === 0 && cellChecks.length > 0) {
    try {
      const defaults = Object.fromEntries([...registry.cellLayers.values()].map((layer) => [layer.name, layer.default]));
      for (const message of registry.cellFails(defaults)) issue('invalid', 'space.layers', `a cell with every layer at its default fails a check: ${message}`);
    } catch (error) {
      issue('invalid', 'space.checks', (error as Error).message.split('\n')[0]);
    }
  }

  // ── Visibility, then kinds: inits, derived values, checks ────────────────
  const agentKinds = [...kinds.values()].filter((k) => k.agent !== undefined).map((k) => k.name);
  const agentKindSet = new Set(agentKinds);
  const astUsesId = (node: unknown, id: string): boolean => {
    if (!node || typeof node !== 'object') return false;
    if (Array.isArray(node)) return node.some((item) => astUsesId(item, id));
    const ast = node as { op?: unknown; args?: unknown };
    if (ast.op === 'id' && ast.args === id) return true;
    return ast.args !== undefined && astUsesId(ast.args, id);
  };
  const compileVisible = (raw: VisibleDoc, self: Vars | undefined, path: string): VisibleSpec => {
    if (typeof raw !== 'object' || raw === null) {
      const trimmed = String(raw).trim();
      if (raw === true || trimmed === 'true') return { constant: true, usesViewer: false };
      if (raw === false || trimmed === 'false') return { constant: false, usesViewer: false };
      if (agentKinds.length === 1) {
        const vars: Vars = new Map([...(self ?? []), ['viewer', { k: 'ref', kind: agentKinds[0] }]]);
        let usesViewer = false;
        const compiled = expr(raw, vars, path, ['bool'], issue, 'ruleset.', full, (ast) => { usesViewer = astUsesId(ast, 'viewer'); });
        return { expr: compiled, usesViewer };
      }
      const vars: Vars = new Map(self ?? []);
      const localIssues: { code: CompileErrorCode; path: string; message: string }[] = [];
      const compiled = expr(raw, vars, path, ['bool'], (code, at, message) => localIssues.push({ code, path: at, message }));
      for (const item of localIssues) {
        if (/Unknown variable: viewer\b/.test(item.message)) {
          issue(
            'invalid',
            item.path,
            agentKinds.length === 0
              ? `visible reads "viewer", but no agent kind is declared (in \`${String(raw)}\`)`
              : `visible reads "viewer" with multiple agent kinds (${agentKinds.join(', ')}); write a map keyed by agent kind (in \`${String(raw)}\`)`,
          );
        } else {
          issue(item.code, item.path, item.message);
        }
      }
      return { expr: compiled, usesViewer: false };
    }
    const byKind = new Map<string, Compiled>();
    let fallback: boolean | undefined;
    for (const [key, value] of Object.entries(raw)) {
      if (key === 'default') {
        const trimmed = String(value).trim();
        if (value === true || trimmed === 'true') fallback = true;
        else if (value === false || trimmed === 'false') fallback = false;
        else issue('type', `${path}.default`, 'default must be true or false');
      } else if (!agentKindSet.has(key)) {
        issue('unknown', `${path}.${key}`, `"${key}" is not a declared agent kind`);
      } else {
        reachName(`${path}.${key}`, 'kind', key);
        const vars: Vars = new Map([...(self ?? []), ['viewer', { k: 'ref', kind: key }]]);
        byKind.set(key, expr(value, vars, `${path}.${key}`, ['bool']));
      }
    }
    if (fallback === undefined) {
      const missing = agentKinds.filter((k) => !byKind.has(k));
      if (missing.length > 0) {
        issue('invalid', path, `visible map must cover every agent kind (missing: ${missing.join(', ')}) or supply default: true | false`);
      }
    }
    return { byKind, ...(fallback !== undefined ? { default: fallback } : {}), usesViewer: true };
  };
  for (const [name, raw] of Object.entries(doc.globals ?? {})) {
    if (typeof raw === 'string' || raw.visible === undefined) continue;
    globals.get(name)!.visible = compileVisible(raw.visible, undefined, `globals.${name}.visible`);
    registry.secrets = true;
  }
  const derivedReads = new Map<string, Map<string, Set<string>>>();
  const initReads = new Map<string, Map<string, Set<string>>>();
  for (const [name, kindDoc] of Object.entries(kindDocs)) {
    const spec = kinds.get(name)!;
    const self: Vars = new Map([['self', { k: 'ref', kind: name }]]);
    if (kindDoc.visible !== undefined) {
      spec.visible = compileVisible(kindDoc.visible, self, `kinds.${name}.visible`);
      registry.secrets = true;
    }
    for (const [field, raw] of Object.entries(kindDoc.fields ?? {})) {
      if (typeof raw !== 'string' && raw.visible !== undefined) {
        spec.fields.get(field)!.visible = compileVisible(raw.visible, self, `kinds.${name}.fields.${field}.visible`);
        registry.secrets = true;
      }
      if (typeof raw !== 'string' && raw.init !== undefined) {
        const fieldType = spec.fields.get(field)!.type;
        const reads = new Set<string>();
        initReads.set(name, (initReads.get(name) ?? new Map<string, Set<string>>()).set(field, reads));
        spec.fields.get(field)!.init = expr(raw.init, self, `kinds.${name}.fields.${field}.init`, [celType(fieldType)], issue, 'ruleset.', full, (ast) => {
          collectSelfReads(ast, reads);
          held(fieldType, raw.init!, `kinds.${name}.fields.${field}.init`)(ast);
        });
      }
    }
    const kindReads = new Map<string, Set<string>>();
    derivedReads.set(name, kindReads);
    for (const [derived, derivedDoc] of Object.entries(kindDoc.derived ?? {})) {
      const derivedSpec = spec.derived.get(derived)!;
      const vars = new Map(self);
      let want = derivedSpec.type;
      if (derivedSpec.each) {
        if (RESERVED_VARS.has(derivedSpec.each.variable)) issue('invalid', `kinds.${name}.derived.${derived}.each`, `"${derivedSpec.each.variable}" is a reserved name`);
        vars.set(derivedSpec.each.variable, STRING);
        want = (derivedSpec.type as { val: ValueType }).val;
      }
      const reads = new Set<string>();
      kindReads.set(derived, reads);
      const at = `kinds.${name}.derived.${derived}`;
      const compiled = derivedExprs(derivedDoc).map(([part, source]) =>
        expr(source, vars, `${at}.${part}`, [celType(want)], issue, 'ruleset.', full, (ast) => {
          collectSelfReads(ast, reads);
          held(want, source, `${at}.${part}`)(ast);
        }));
      derivedSpec.value = derivedDoc.combine === undefined ? compiled[0] : compose(derivedDoc.combine, compiled, `ruleset.${at}`, celType(want));
    }
    (kindDoc.checks ?? []).forEach((check, index) => {
      spec.checks.push({ that: expr(check.that, self, `kinds.${name}.checks.${index}.that`, ['bool']), message: check.message });
    });
  }

  // ── Signatures first, so bodies may refer to anything declared ──────────
  for (const [name, signal] of Object.entries(doc.signals ?? {})) {
    const params = types(signal.params, `signals.${name}.params`);
    const returns = types((signal as { returns?: Record<string, string> }).returns, `signals.${name}.returns`);
    for (const returned of returns.keys()) {
      if (params.has(returned)) issue('duplicate', `signals.${name}.returns.${returned}`, `"${returned}" is also a param of the signal`);
    }
    registry.signals.set(name, { name, params, returns, reactions: [] });
  }
  for (const [name, procedure] of Object.entries(doc.procedures ?? {})) {
    registry.procedures.set(name, {
      name, params: types(procedure.params, `procedures.${name}.params`),
      returns: types(procedure.returns, `procedures.${name}.returns`), do: `procedures.${name}.do`,
    });
  }
  const intentScopes = new Map<string, Vars>();
  for (const [name, intent] of Object.entries(doc.intents ?? {})) {
    const params = Object.entries(intent.params ?? {}).map(([param, raw]) => {
      if (RESERVED_VARS.has(param)) issue('invalid', `intents.${name}.params.${param}`, `"${param}" is a reserved name`);
      const paramDoc = typeof raw === 'string' ? { type: raw } : raw;
      return {
        name: param,
        type: type(paramDoc.type, `intents.${name}.params.${param}.type`),
        source: paramDoc.in,
        range: paramDoc.range,
        contact: (paramDoc as { contact?: string }).contact,
      };
    });
    // Offers and bounds read evidence: no `seat`, and the acting agent is bound in effects only.
    const discreteVars: Vars = new Map();
    const ex = (source: Expr, vars: Vars, path: string, expected?: string[]): Compiled => evidenceExpr(source, vars, path, expected);
    for (const param of params) {
      if (param.name === 'actor') {
        issue('invalid', `intents.${name}.params.actor`, '"actor" is bound in effects only: declare `actor: <agentKind>` on the intent, not a parameter');
      }
      if (!(param.type.k === 'ref' && kinds.get(param.type.kind)?.public)) {
        const hidden = namesPrivateKind(param.type) ?? (containsRefType(param.type) ? 'a list or map of entities' : undefined);
        if (hidden !== undefined) {
          issue('invalid', `intents.${name}.params.${param.name}`, hidden.startsWith('a ')
            ? 'a parameter may be an entity of a public kind, not a list or map of them'
            : `a parameter cannot be an entity of the private kind "${hidden}": a driver is never shown one`);
        } else {
          // A driver's value is as plain as a report's: a seat or a map has no place in an option.
          const item = param.type.k === 'list' ? param.type.of : param.type;
          if (!SCALAR_FIELDS.has(item.k)) {
            issue('type', `intents.${name}.params.${param.name}`, `a parameter holds a bool, int, number, string, enum, cell, a list of one of these, or an entity of a public kind, not a ${showType(param.type)}`);
          }
        }
      }
      if (param.source !== undefined && param.range !== undefined) {
        issue('invalid', `intents.${name}.params.${param.name}`, 'a parameter cannot declare both "in" and "range"');
      }
      if (param.contact !== undefined) {
        reachName(`intents.${name}.params.${param.name}.contact`, 'report', param.contact);
        const reportSpec = registry.reports.get(param.contact);
        if (param.type.k !== 'string') issue('type', `intents.${name}.params.${param.name}.contact`, 'a contact is offered by its key: the parameter must be a string');
        else if (!reportSpec) issue('unknown', `intents.${name}.params.${param.name}.contact`, `unknown report "${param.contact}"`);
        else if (reportSpec.subject === undefined) issue('invalid', `intents.${name}.params.${param.name}.contact`, `the report "${param.contact}" has no subject, so it has no contacts`);
        if (param.range !== undefined) issue('invalid', `intents.${name}.params.${param.name}`, 'a contact parameter cannot have a range');
      }
      // Only what the prompt gives has its value from the start: a list or a contact is chosen in the order written.
      if (param.source === undefined && param.range === undefined && param.contact === undefined) discreteVars.set(param.name, param.type);
    }
    const spec: IntentSpec = { name, params: [], gates: [], effects: `intents.${name}.effects`, actor: intent.actor, returns: types(intent.returns, `intents.${name}.returns`) };
    for (const returned of spec.returns.keys()) {
      if (params.some((param) => param.name === returned) || returned === 'actor') {
        issue('duplicate', `intents.${name}.returns.${returned}`, `"${returned}" is already bound in the intent's effects`);
      }
    }
    const actorKind = intent.actor;
    reachName(`intents.${name}.actor`, 'kind', actorKind);
    if (!kinds.get(actorKind)?.agent) issue(kinds.has(actorKind) ? 'type' : 'unknown', `intents.${name}.actor`, `"${actorKind}" is not a declared agent kind`);
    // The acting agent is in evidence when every agent knows its kind.
    else if (kinds.get(actorKind)!.public) discreteVars.set('actor', { k: 'ref', kind: actorKind });
    // A contact is offered by its key, and a rule in the effects asks `targets(param)` for the entity behind it.
    const contactOf = (report: string | undefined): { contact?: { report: string; subject: string } } => {
      const subject = report === undefined ? undefined : registry.reports.get(report)?.subject;
      return report !== undefined && subject !== undefined ? { contact: { report, subject } } : {};
    };
    // Compile discrete `in` params first so `discreteVars` holds all discrete params (no ranged params).
    const compiledByName = new Map<string, IntentSpec['params'][number]>();
    for (const param of params) {
      if (param.source === undefined && param.range === undefined) {
        compiledByName.set(param.name, { name: param.name, type: param.type, ...contactOf(param.contact) });
        discreteVars.set(param.name, param.type);
      } else if (param.source !== undefined && param.range === undefined) {
        const at = `intents.${name}.params.${param.name}.in`;
        const domain = evidenceExpr(param.source, discreteVars, at, [`list<${celType(param.type)}>`], issue, 'ruleset.', evidence, held({ k: 'list', of: param.type }, param.source, at));
        compiledByName.set(param.name, { name: param.name, type: param.type, in: domain, ...contactOf(param.contact) });
        discreteVars.set(param.name, param.type);
      }
    }
    // Compile ranged params against `discreteVars` (so min/max/step cannot read any ranged param).
    const effectVars: Vars = new Map(discreteVars);
    for (const param of params) {
      if (param.range === undefined) continue;
      if (param.type.k !== 'int' && param.type.k !== 'number') {
        issue('type', `intents.${name}.params.${param.name}.range`, 'range is only allowed on int or number parameters');
        compiledByName.set(param.name, { name: param.name, type: param.type });
        continue;
      }
      const pPath = `intents.${name}.params.${param.name}.range`;
      const min = ex(param.range.min, discreteVars, `${pPath}.min`, ['int', 'double']);
      const max = ex(param.range.max, discreteVars, `${pPath}.max`, ['int', 'double']);
      const step = param.range.step !== undefined
        ? ex(param.range.step, discreteVars, `${pPath}.step`, ['int', 'double'])
        : undefined;
      compiledByName.set(param.name, { name: param.name, type: param.type, range: { min, max, ...(step ? { step } : {}) } });
      effectVars.set(param.name, param.type);
    }
    for (const param of params) spec.params.push(compiledByName.get(param.name)!);
    // Only the effects read the entity behind a contact, as a list of zero or one.
    for (const param of spec.params) {
      if (param.contact) effectVars.set(`${TARGETS}${param.name}`, { k: 'list', of: { k: 'ref', kind: param.contact.subject } });
    }
    // Gates are compiled against `discreteVars`, so reading any ranged param in a gate is a CompileError.
    const gates = intent.gate === undefined ? [] : Array.isArray(intent.gate) ? intent.gate : [intent.gate];
    gates.forEach((gate, index) => spec.gates.push(ex(gate, discreteVars, `intents.${name}.gate.${index}`, ['bool'])));
    effectVars.set('seat', { k: 'seat' });
    if (kinds.get(spec.actor)?.agent) effectVars.set('actor', { k: 'ref', kind: spec.actor });
    registry.intents.set(name, spec);
    intentScopes.set(name, effectVars);
  }

  for (const [name, entries] of Object.entries(doc.menus ?? {})) {
    if (registry.intents.has(name)) issue('duplicate', `menus.${name}`, `"${name}" is already an intent`);
    entries.forEach((entry, index) => {
      if (!registry.intents.has(entry)) issue('unknown', `menus.${name}`, `unknown intent "${entry}"`);
      reachName(`menus.${name}.${index}`, 'intent', entry);
    });
  }

  // ── Effects ─────────────────────────────────────────────────────────────
  const bindings = (
    given: Record<string, Expr> | undefined, wanted: Vars, scope: Scope, path: string, what: string,
  ): (Binding & { type: ValueType })[] => {
    const out: (Binding & { type: ValueType })[] = [];
    for (const [name, wantedType] of wanted) {
      if (given?.[name] === undefined) issue('invalid', path, `${what} needs "${name}"`);
      else out.push({ name, type: wantedType, value: valueOf(given[name], visible(scope), `${path}.with.${name}`, wantedType) });
    }
    for (const name of Object.keys(given ?? {})) {
      if (!wanted.has(name)) issue('unknown', `${path}.with.${name}`, `${what} takes no "${name}"`);
    }
    return out;
  };

  const block = (effects: EffectDoc[], parent: Scope | undefined, id: string, preset?: Vars): Scope => {
    const scope: Scope = { vars: new Map(preset), parent };
    const out: Fx[] = [];
    registry.blocks.set(id, out);
    const declare = (name: string, varType: ValueType, path: string) => {
      if (RESERVED_VARS.has(name)) issue('invalid', path, `"${name}" is a reserved name`);
      else if (visible(scope).has(name)) issue('duplicate', path, `"${name}" is already bound here`);
      scope.vars.set(name, varType);
    };
    /** Binds `name` to a value of CEL type `actual`: assigns when it is visible, declares otherwise. */
    const bind = (name: string, actual: string, path: string): ValueType => {
      const existing = visible(scope).get(name);
      if (existing) {
        if (actual !== 'dyn' && !celAssignable(actual, celType(existing))) issue('type', path, `"${name}" is ${showType(existing)}; it cannot take a ${actual}`);
        return existing;
      }
      const inferred = fromCelType(actual);
      if (!inferred && actual !== 'dyn') issue('type', path, `cannot bind "${name}" to a value of type ${actual}`);
      declare(name, inferred ?? STRING, path);
      return inferred ?? STRING;
    };

    effects.forEach((raw, index) => {
      const path = `${id}.${index}`;
      const fx = raw as Record<string, any>;
      const here = () => visible(scope);
      if ('let' in fx) {
        const vars = Object.entries(fx.let as Record<string, Expr>).map(([name, source]) => {
          let given: Node | undefined;
          const value = expr(source, here(), `${path}.let.${name}`, undefined, issue, 'ruleset.', full, (ast) => { given = ast; });
          const type = bind(name, value.type, `${path}.let.${name}`);
          if (given) held(type, source, `${path}.let.${name}`)(given);
          return { name, value, type };
        });
        out.push({ op: 'let', vars });
      } else if ('roll' in fx) {
        const n = fx.roll.n === undefined ? undefined : expr(fx.roll.n, here(), `${path}.roll.n`, ['int']);
        const d = expr(fx.roll.d, here(), `${path}.roll.d`, ['int']);
        declare(fx.roll.as, INT, `${path}.roll.as`);
        out.push({ op: 'roll', as: fx.roll.as, n, d });
      } else if ('at' in fx) {
        // A write to the ground: one cell's layers, each of which the ruleset must have declared mutable.
        const at = expr(fx.at, here(), `${path}.at`, ['Cell']);
        const writes = Object.entries(fx.set as Record<string, Expr>).flatMap(([name, source]) => {
          const layer = registry.cellLayers.get(name);
          reachName(`${path}.set.${name}`, 'layer', name);
          if (!layer) issue('unknown', `${path}.set.${name}`, 'the ruleset declares no such cell layer');
          else if (!layer.mutable) issue('invalid', `${path}.set.${name}`, `the layer "${name}" is not mutable, so play cannot write it`);
          else return [{ layer: name, type: layer.type, value: valueOf(source, here(), `${path}.set.${name}`, layer.type) }];
          return [];
        });
        out.push({ op: 'ground', at, writes });
      } else if ('set' in fx) {
        const writes = Object.entries(fx.set as Record<string, Expr>).flatMap(([address, source]): { target: SetTarget; value: Compiled }[] => {
          const at = `${path}.set.${address}`;
          // `owner.field[expr]` writes a map entry whose key is computed when the write runs.
          const indexed = /^([^.[\]]+)\.([^.[\]]+)\[(.+)\]$/.exec(address);
          const [owner, field, key, ...rest] = indexed ? [indexed[1], indexed[2]] : address.split('.');
          let spec: FieldSpec | undefined;
          if (owner === 'game') {
            spec = globals.get(field);
            reachName(at, 'global', field);
          } else {
            const ownerType = here().get(owner);
            if (!ownerType || ownerType.k !== 'ref') {
              issue(ownerType ? 'type' : 'unknown', at, `"${owner}" is not an entity in scope`);
              return [];
            }
            reachMember(at, ownerType.kind, field);
            spec = kinds.get(ownerType.kind)!.fields.get(field);
            if (!spec && kinds.get(ownerType.kind)!.derived.has(field)) {
              issue('invalid', at, `"${field}" is derived; write its inputs instead`);
              return [];
            }
          }
          if (!spec || rest.length > 0) {
            issue('unknown', at, `no such address "${address}"`);
            return [];
          }
          if (owner !== 'game') refuseShared(at, (here().get(owner) as { kind: string }).kind);
          let target = spec.type;
          if (indexed) {
            if (spec.type.k !== 'map') {
              issue('type', at, `"${field}" has no keys`);
              return [];
            }
            const index = expr(indexed[3], here(), `${at}.key`, ['string']);
            return [{ target: { owner, field, index, type: spec.type.val }, value: valueOf(source, here(), at, spec.type.val) }];
          }
          if (key !== undefined) {
            if (spec.type.k !== 'map') {
              issue('type', at, `"${field}" has no keys`);
              return [];
            }
            const problem = keyProblem(spec.type, key);
            if (problem !== undefined) issue('type', at, problem);
            target = spec.type.val;
            // Only the scenario says which seats there are, so the key is checked when the write runs, as a computed one is.
            if (spec.type.key.k === 'seat' && !doc.seats) {
              const index = expr(JSON.stringify(key), here(), `${at}.key`, ['string']);
              return [{ target: { owner, field, index, type: target }, value: valueOf(source, here(), at, target) }];
            }
          }
          return [{ target: { owner, field, key, type: target }, value: valueOf(source, here(), at, target) }];
        });
        out.push({ op: 'set', writes });
      } else if ('create' in fx) {
        const kind = kinds.get(fx.create.kind);
        if (!kind) {
          issue('unknown', `${path}.create.kind`, `unknown kind "${fx.create.kind}"`);
          return;
        }
        reachName(`${path}.create.kind`, 'kind', kind.name);
        refuseShared(`${path}.create.kind`, kind.name);
        const given = (fx.create.fields ?? {}) as Record<string, Expr>;
        for (const name of Object.keys(given)) reachMember(`${path}.create.fields.${name}`, kind.name, name);
        const fields: Binding[] = [];
        for (const [name, source] of Object.entries(given)) {
          const spec = kind.fields.get(name);
          if (!spec) issue('unknown', `${path}.create.fields.${name}`, `${kind.name} has no field "${name}"`);
          else fields.push({ name, value: valueOf(source, here(), `${path}.create.fields.${name}`, spec.type) });
        }
        for (const spec of kind.fields.values()) {
          if (!(spec.name in given) && spec.default === undefined && !spec.init) {
            issue('invalid', `${path}.create`, `${kind.name} needs "${spec.name}"`);
          }
        }
        if (fx.create.as) declare(fx.create.as, { k: 'ref', kind: kind.name }, `${path}.create.as`);
        out.push({ op: 'create', kind: kind.name, as: fx.create.as, fields });
      } else if ('destroy' in fx) {
        const target = expr(fx.destroy, here(), `${path}.destroy`);
        if (target !== FAILED && !target.type.startsWith('kind.')) issue('type', `${path}.destroy`, `destroy takes an entity, not a ${target.type}`);
        else refuseShared(`${path}.destroy`, target.type.slice(5));
        out.push({ op: 'destroy', target });
      } else if ('link' in fx || 'unlink' in fx) {
        const op = 'link' in fx ? 'link' : 'unlink';
        const spec = fx[op];
        const relation = relations.get(spec.rel);
        reachName(`${path}.${op}.rel`, 'relation', spec.rel);
        if (!relation) {
          issue('unknown', `${path}.${op}.rel`, `unknown relation "${spec.rel}"`);
          return;
        }
        refuseShared(`${path}.${op}.from`, relation.from);
        out.push({
          op, rel: spec.rel,
          from: expr(spec.from, here(), `${path}.${op}.from`, [`kind.${relation.from}`]),
          to: expr(spec.to, here(), `${path}.${op}.to`, [`kind.${relation.to}`]),
        });
      } else if ('if' in fx) {
        const when = expr(fx.if, here(), `${path}.if`, ['bool']);
        block(fx.then, scope, `${path}.then`);
        if (fx.else) block(fx.else, scope, `${path}.else`);
        out.push({ op: 'if', when, then: `${path}.then`, else: fx.else ? `${path}.else` : undefined });
      } else if ('each' in fx) {
        const list = expr(fx.in, here(), `${path}.in`);
        const listType = fromCelType(list.type);
        let item: ValueType = STRING;
        if (listType?.k === 'list') item = listType.of;
        else if (list !== FAILED) issue('type', `${path}.in`, `each needs a list, not a ${list.type}`);
        if (RESERVED_VARS.has(fx.each)) issue('invalid', `${path}.each`, `"${fx.each}" is reserved or already bound here`);
        else if (here().has(fx.each)) issue('duplicate', `${path}.each`, `"${fx.each}" is reserved or already bound here`);
        block(fx.do, scope, `${path}.do`, new Map([[fx.each, item]]));
        out.push({ op: 'each', as: fx.each, type: item, in: list, do: `${path}.do` });
      } else if ('while' in fx) {
        const when = expr(fx.while, here(), `${path}.while`, ['bool']);
        block(fx.do, scope, `${path}.do`);
        out.push({ op: 'while', when, do: `${path}.do` });
      } else if ('prompt' in fx) {
        const spec = fx.prompt;
        if ('seat' in (spec as unknown as Record<string, unknown>)) {
          issue('invalid', `${path}.prompt.seat`, 'prompt.seat is not supported; use prompt.agent');
        }
        const agent = expr(spec.agent, here(), `${path}.prompt.agent`);
        if (agent !== FAILED && agent.type) {
          const agentKind = agent.type.startsWith('kind.') ? kinds.get(agent.type.slice(5)) : undefined;
          if (!agentKind?.agent) {
            issue('type', `${path}.prompt.agent`, `prompt.agent must evaluate to a declared agent kind, got ${agent.type}`);
          }
        }
        const given = (spec.with ?? {}) as Record<string, Expr>;
        if ('actor' in given) issue('invalid', `${path}.prompt.with.actor`, '"actor" is bound in effects only: the prompt names the agent, not a parameter');
        const agentKindName = agent !== FAILED && agent.type.startsWith('kind.') ? agent.type.slice(5) : undefined;
        const used = new Set<string>();
        const withTypes = new Map<string, ValueType>();
        const menus = doc.menus ?? {};
        // Only the names written here are reached: what another module adds to a menu is offered with it.
        (spec.offer as string[]).forEach((entry, at) => reachName(`${path}.prompt.offer.${at}`, Object.hasOwn(menus, entry) ? 'menu' : 'intent', entry));
        const offer = [...new Set((spec.offer as string[]).flatMap((entry) => menus[entry] ?? [entry]))];
        for (const offered of offer) {
          const intent = registry.intents.get(offered);
          if (!intent) {
            issue('unknown', `${path}.prompt.offer`, `unknown intent "${offered}"`);
            continue;
          }
          if (intent.actor !== undefined && agentKindName !== undefined && agentKindName !== intent.actor) {
            issue('type', `${path}.prompt.offer`, `intent "${offered}" is acted by a ${intent.actor}, but the prompt is for a ${agentKindName}`);
          }
          for (const param of intent.params.filter((p) => !p.in && !p.range && !p.contact)) {
            used.add(param.name);
            const known = withTypes.get(param.name);
            if (!(param.name in given)) issue('invalid', `${path}.prompt`, `intent "${offered}" needs "${param.name}" given`);
            else if (known && celType(known) !== celType(param.type)) issue('type', `${path}.prompt.with.${param.name}`, `offered intents disagree on the type of "${param.name}"`);
            else withTypes.set(param.name, param.type);
          }
        }
        const withBindings = Object.entries(given).flatMap(([name, source]) => {
          if (!used.has(name)) {
            issue('unknown', `${path}.prompt.with.${name}`, `no offered intent takes "${name}"`);
            return [];
          }
          const wanted = withTypes.get(name)!;
          return [{
            name, type: wanted,
            value: evidenceExpr(source, new Map(), `${path}.prompt.with.${name}`, [celType(wanted)], issue, 'ruleset.', evidence, held(wanted, source, `${path}.prompt.with.${name}`)),
          }];
        });
        // What the offered intents return: a name each declares keeps one type.
        const offeredReturns = new Map<string, ValueType | null>();
        for (const offered of offer) {
          for (const [returned, returnedType] of registry.intents.get(offered)?.returns ?? []) {
            const known = offeredReturns.get(returned);
            offeredReturns.set(returned, known === undefined || (known && celType(known) === celType(returnedType)) ? returnedType : null);
          }
        }
        const asDoc = ((spec as { as?: Record<string, string> }).as ?? {});
        const defaultDoc = ((spec as { default?: Record<string, Expr> }).default ?? {});
        if (spec.repeat === true && Object.keys(asDoc).length > 0) issue('invalid', `${path}.prompt.as`, 'a prompt that repeats returns nothing: remove `as`');
        const takenReturns = new Set(Object.values(asDoc));
        const defaults = Object.entries(defaultDoc).flatMap(([returned, source]) => {
          const returnedType = offeredReturns.get(returned);
          if (!takenReturns.has(returned)) {
            issue('unknown', `${path}.prompt.default.${returned}`, `no \`as\` takes a return named "${returned}"`);
            return [];
          }
          if (!returnedType) return [];
          // The default is worked out in the caller's scope, before the prompt.
          return [{ name: returned, type: returnedType, value: valueOf(source, here(), `${path}.prompt.default.${returned}`, returnedType) }];
        });
        if (spec.ifNone) block(spec.ifNone, scope, `${path}.ifNone`);
        const as = Object.entries(asDoc).flatMap(([local, returned]) => {
          const returnedType = offeredReturns.get(returned);
          if (returnedType === undefined) {
            issue('unknown', `${path}.prompt.as.${local}`, `no offered intent returns "${returned}"`);
            return [];
          }
          if (returnedType === null) {
            issue('type', `${path}.prompt.as.${local}`, `offered intents disagree on the type of "${returned}"`);
            return [];
          }
          if (!(returned in defaultDoc)) issue('invalid', `${path}.prompt.default`, `"${returned}" needs a default: it is used when no option is legal or the chosen intent does not return it`);
          if (RESERVED_VARS.has(local)) {
            issue('invalid', `${path}.prompt.as.${local}`, `"${local}" is a reserved name`);
            return [];
          }
          return [{ local, returned, type: bind(local, celType(returnedType), `${path}.prompt.as.${local}`) }];
        });
        out.push({
          op: 'prompt', agent, with: withBindings, offer, repeat: spec.repeat === true,
          ifNone: spec.ifNone ? `${path}.ifNone` : undefined, as, defaults,
        });
      } else if ('done' in fx) {
        out.push({ op: 'done' });
      } else if ('emit' in fx) {
        const signal = registry.signals.get(fx.emit);
        reachName(`${path}.emit`, 'signal', fx.emit);
        if (!signal) {
          issue('unknown', `${path}.emit`, `unknown signal "${fx.emit}"`);
          return;
        }
        const args = bindings(fx.with, new Map([...signal.params, ...signal.returns]), scope, path, `signal "${signal.name}"`);
        const as = Object.entries((fx.as ?? {}) as Record<string, string>).flatMap(([local, returned]) => {
          const returnedType = signal.returns.get(returned);
          if (!returnedType) {
            issue('unknown', `${path}.as.${local}`, `signal "${signal.name}" returns no "${returned}"`);
            return [];
          }
          if (RESERVED_VARS.has(local)) {
            issue('invalid', `${path}.as.${local}`, `"${local}" is a reserved name`);
            return [];
          }
          return [{ local, returned, type: bind(local, celType(returnedType), `${path}.as.${local}`) }];
        });
        out.push({ op: 'emit', signal: signal.name, args, as });
      } else if ('call' in fx) {
        const procedure = registry.procedures.get(fx.call);
        reachName(`${path}.call`, 'procedure', fx.call);
        if (!procedure) {
          issue('unknown', `${path}.call`, `unknown procedure "${fx.call}"`);
          return;
        }
        const args = bindings(fx.with, procedure.params, scope, path, `procedure "${procedure.name}"`);
        const as = Object.entries((fx.as ?? {}) as Record<string, string>).flatMap(([local, returned]) => {
          const returnedType = procedure.returns.get(returned);
          if (!returnedType) {
            issue('unknown', `${path}.as.${local}`, `procedure "${procedure.name}" returns no "${returned}"`);
            return [];
          }
          return [{ local, returned, type: bind(local, celType(returnedType), `${path}.as.${local}`) }];
        });
        out.push({ op: 'call', procedure: procedure.name, args, as });
      } else if ('observe' in fx || 'withdraw' in fx) {
        const op = 'observe' in fx ? 'observe' : 'withdraw';
        const spec = (op === 'observe' ? (fx as ObserveDoc).observe : (fx as WithdrawDoc).withdraw);
        const here_ = `${path}.${op}`;
        const report = registry.reports.get(spec.report);
        reachName(`${here_}.report`, 'report', spec.report);
        if (!report) issue('unknown', `${here_}.report`, `unknown report "${spec.report}"`);
        const to = expr(spec.to, here(), `${here_}.to`);
        if (to !== FAILED && !(to.type.startsWith('kind.') && kinds.get(to.type.slice(5))?.agent)) {
          issue('type', `${here_}.to`, `${op}.to must evaluate to a declared agent kind, got ${to.type}`);
        }
        const key = spec.key === undefined ? undefined : expr(spec.key, here(), `${here_}.key`, ['string']);
        if (op === 'withdraw') {
          if (report) out.push({ op: 'withdraw', to, report: report.name, ...(key === undefined ? {} : { key }) });
          return;
        }
        const { with: given, subject } = (fx as ObserveDoc).observe;
        const fields: { name: string; value: Compiled }[] = [];
        if (report) {
          for (const [field, source] of Object.entries(given)) {
            const wanted = report.fields.get(field);
            if (!wanted) issue('unknown', `${here_}.with.${field}`, `report "${report.name}" has no field "${field}"`);
            else fields.push({ name: field, value: valueOf(source, here(), `${here_}.with.${field}`, wanted) });
          }
          for (const field of report.fields.keys()) {
            if (!(field in given)) issue('invalid', `${here_}.with`, `report "${report.name}" needs "${field}"`);
          }
        }
        let subjectCode: Compiled | undefined;
        if (report && subject === undefined && report.subject !== undefined) issue('invalid', here_, `report "${report.name}" is about a ${report.subject}: give its subject`);
        else if (report && subject !== undefined && report.subject === undefined) issue('invalid', `${here_}.subject`, `report "${report.name}" has no subject`);
        else if (report && subject !== undefined) subjectCode = expr(subject, here(), `${here_}.subject`, [`kind.${report.subject}`]);
        if (report && key !== undefined && to !== FAILED && key !== FAILED) {
          out.push({ op: 'observe', to, report: report.name, key, fields, ...(subjectCode && subjectCode !== FAILED ? { subject: subjectCode } : {}) });
        }
      } else if ('forget' in fx || 'replaceMemory' in fx || 'fabricate' in fx || 'restoreMemory' in fx) {
        const op = (['forget', 'replaceMemory', 'fabricate', 'restoreMemory'] as const).find((name) => name in fx) as MemoryOp;
        const spec = (fx as unknown as Record<MemoryOp, MemoryDoc>)[op];
        const here_ = `${path}.${op}`;
        const report = registry.reports.get(spec.report);
        reachName(`${here_}.report`, 'report', spec.report);
        if (!report) issue('unknown', `${here_}.report`, `unknown report "${spec.report}"`);
        else if (!report.recall) issue('invalid', `${here_}.report`, `report "${report.name}" is current evidence only: nothing is recalled`);
        const to = expr(spec.to, here(), `${here_}.to`);
        if (to !== FAILED && !(to.type.startsWith('kind.') && kinds.get(to.type.slice(5))?.agent)) {
          issue('type', `${here_}.to`, `${op}.to must evaluate to a declared agent kind, got ${to.type}`);
        }
        const key = spec.key === undefined ? undefined : expr(spec.key, here(), `${here_}.key`, ['string']);
        const fields: { name: string; value: Compiled }[] = [];
        if (report && spec.with) {
          for (const [field, source] of Object.entries(spec.with)) {
            const wanted = report.fields.get(field);
            if (!wanted) issue('unknown', `${here_}.with.${field}`, `report "${report.name}" has no field "${field}"`);
            else fields.push({ name: field, value: valueOf(source, here(), `${here_}.with.${field}`, wanted) });
          }
          for (const field of report.fields.keys()) {
            if (!(field in spec.with)) issue('invalid', `${here_}.with`, `report "${report.name}" needs "${field}"`);
          }
        }
        if (report?.recall && to !== FAILED && key !== FAILED) {
          if (op === 'forget') out.push({ op, to, report: report.name, ...(key === undefined ? {} : { key }) });
          else if (key !== undefined && op === 'restoreMemory') out.push({ op, to, report: report.name, key });
          else if (key !== undefined && op !== 'restoreMemory') out.push({ op, to, report: report.name, key, fields });
        }
      } else if ('validate' in fx) {
        out.push({ op: 'validate' });
      } else if ('evaluateEnd' in fx) {
        const label = (fx as unknown as { evaluateEnd: string }).evaluateEnd;
        registry.schedules.add(label);
        out.push({ op: 'evaluateEnd', label });
      }
    });
    return scope;
  };

  for (const [name, intent] of Object.entries(doc.intents ?? {})) {
    const scope = block(intent.effects, undefined, `intents.${name}.effects`, intentScopes.get(name));
    // The effects bind a return at their top level or not at all: a block's own bindings end with it.
    for (const [returned, returnedType] of registry.intents.get(name)!.returns) {
      const bound = scope.vars.get(returned);
      if (!bound) issue('invalid', `intents.${name}.returns.${returned}`, 'is not bound on every path: bind it at the top level of the intent\'s effects');
      else if (celType(bound) !== celType(returnedType)) issue('type', `intents.${name}.returns.${returned}`, `is bound as ${showType(bound)}, not ${showType(returnedType)}`);
    }
  }
  for (const [name, procedure] of Object.entries(doc.procedures ?? {})) {
    const spec = registry.procedures.get(name)!;
    const scope = block(procedure.do, undefined, spec.do, spec.params);
    for (const [returned, returnedType] of spec.returns) {
      const bound = scope.vars.get(returned);
      if (!bound) issue('invalid', `procedures.${name}.returns.${returned}`, 'is never bound at the top level of the procedure');
      else if (celType(bound) !== celType(returnedType)) issue('type', `procedures.${name}.returns.${returned}`, `is bound as ${showType(bound)}, not ${showType(returnedType)}`);
    }
  }
  (doc.reactions ?? []).forEach((reaction, index) => {
    const signal = registry.signals.get(reaction.on);
    reachName(`reactions.${index}.on`, 'signal', reaction.on);
    if (!signal) {
      issue('unknown', `reactions.${index}.on`, `unknown signal "${reaction.on}"`);
      return;
    }
    const seen = new Map([...signal.params, ...signal.returns]);
    const when = reaction.when === undefined ? undefined : expr(reaction.when, seen, `reactions.${index}.when`, ['bool']);
    block(reaction.do, undefined, `reactions.${index}.do`, seen);
    signal.reactions.push({ when, do: `reactions.${index}.do` });
  });
  block(doc.flow ?? [], undefined, 'flow');

  // ── Addresses: every fact the ruleset allows to exist ────────────────────
  const address = (path: string, of: 'field' | 'derived' | 'relation' | 'global' | 'table' | 'key', valueType: string) =>
    registry.addresses.set(path, { of, type: valueType });
  const withKeys = (path: string, valueType: ValueType) => {
    if (valueType.k === 'map' && valueType.key.k === 'enum') {
      for (const key of enums.get(valueType.key.name)!) address(`${path}.${key}`, 'key', showType(valueType.val));
    }
  };
  for (const [name, spec] of globals) {
    address(`game.${name}`, 'global', showType(spec.type));
    withKeys(`game.${name}`, spec.type);
  }
  for (const kind of kinds.values()) {
    for (const field of kind.fields.values()) {
      address(`${kind.name}.${field.name}`, 'field', showType(field.type));
      withKeys(`${kind.name}.${field.name}`, field.type);
    }
    for (const derived of kind.derived.values()) {
      address(`${kind.name}.${derived.name}`, 'derived', showType(derived.type));
      withKeys(`${kind.name}.${derived.name}`, derived.type);
    }
    for (const [name, traversal] of kind.traversals) address(`${kind.name}.${name}`, 'relation', `list<${traversal.other}>`);
  }
  for (const [name, tableType] of Object.entries(tableTypes)) address(`tables.${name}`, 'table', tableType);

  checkStatic(registry, derivedReads, initReads, issue);

  return registry;
}

export type { RulesetDoc };
