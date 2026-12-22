// Resolution: turns the merged document into a Registry. Every name is
// resolved and every expression parsed and type-checked here, against CEL
// types generated from the ruleset's own declarations, so a ruleset that
// compiles cannot name a fact that does not exist. Issues are collected and
// reported together; any issue refuses the whole ruleset.

import { Environment } from '@marcbachmann/cel-js';
import type { EffectDoc, Expr, FieldDoc, RulesetDoc, VisibleDoc } from '../format.ts';
import { cellKey, plain, registerFunctions, tracedHost, type Cell, type Point } from '../lib/functions.ts';
import { emptyState, heldOf, recalled, type Experience, type Value } from '../runtime/state.ts';
import { experienceDep, invalid, normalize, type Session } from '../runtime/session.ts';
import type { Issue } from '../validate.ts';
import { RESERVED_TYPE_NAMES, celAssignable, celType, parseType, showType, type ValueType } from '../types.ts';
import { checkStatic, collectCellReads, collectSelfReads, readsWholeCell } from './checks.ts';
import { layer, type LayerInput, type Layered } from './layers.ts';
import {
  CompileError, RuleError,
  type Binding, type CellLayerSpec, type CompileErrorCode, type Compiled, type FieldSpec, type Fx, type IntentSpec, type KindSpec,
  type ProcedureSpec, type Registry, type ReportSpec, type SetTarget, type SignalSpec, type VisibleSpec,
  TARGETS,
} from './program.ts';

// The shapes of format 4's report declarations and effects, which `src/format4.ts` documents.
interface ReportDoc { fields: Record<string, string>; subject?: string; recall?: false }
interface ObserveDoc { observe: { to: Expr; report: string; key: Expr; with: Record<string, Expr>; subject?: Expr } }
interface WithdrawDoc { withdraw: { to: Expr; report: string; key?: Expr } }
type MemoryOp = 'forget' | 'replaceMemory' | 'fabricate' | 'restoreMemory';
interface MemoryDoc { to: Expr; report: string; key?: Expr; with?: Record<string, Expr> }

/** Names an effect may not bind: the globals every expression sees. */
const RESERVED_VARS = new Set(['game', 'all', 'space', 'tables', 'seats', 'cel', 'self', 'seat', 'viewer']);

type Vars = Map<string, ValueType>;
interface Scope {
  vars: Vars;
  parent?: Scope;
}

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
export function resolve({ doc, layers }: Layered, issues: Issue[]): Registry {
  const issue = (code: CompileErrorCode, path: string, message: string) => issues.push({ code, path: `ruleset.${path}`, message });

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
      return parseType(text, names);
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
    const spec: FieldSpec = { name, type: type(fieldDoc.type, `${path}.type`), public: (fieldDoc as { public?: boolean }).public === true };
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
  const relations = new Map<string, { from: string; to: string }>();
  const globals = new Map<string, FieldSpec>();
  const registry = {
    doc, id: doc.ruleset.id, version: doc.ruleset.version, layers, seats: doc.seats, enums,
    space: doc.space ?? { grid: 'none' as const }, hasSpace: doc.space !== undefined,
    globals, kinds, relations,
    signals: new Map<string, SignalSpec>(), procedures: new Map<string, ProcedureSpec>(),
    intents: new Map<string, IntentSpec>(), cellLayers: new Map<string, CellLayerSpec>(),
    reports: new Map<string, ReportSpec>(), blocks: new Map<string, Fx[]>(), checkpoints: new Set<string>(), schedules: new Set<string>(), addresses: new Map(), tables: {}, secrets: false, active: null, trace: null,
  } as unknown as Registry;

  // Vertical space is format 4's. Format 3 stays flat.
  const staged = (doc as { format?: number }).format === 4;
  const vertical = staged && registry.space.vertical === true && registry.space.grid === 'square';
  if (registry.space.vertical === true && !staged) issue('invalid', 'space.vertical', 'vertical space is a format 4 feature');
  else if (registry.space.vertical === true && registry.space.grid !== 'square') issue('invalid', 'space.vertical', 'vertical space needs a square grid');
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
    registry.cellLayers.set(name, { name, type: layerType, default: layerDoc.default as Value, mutable: layerDoc.mutable === true });
  }

  // Report declarations are format 4's; format 3 has none and refuses the key.
  const SCALAR_FIELDS = new Set<ValueType['k']>(['bool', 'int', 'number', 'string', 'enum', 'cell']);
  for (const [name, report] of Object.entries((doc as { reports?: Record<string, ReportDoc> }).reports ?? {})) {
    const path = `reports.${name}`;
    const fields = new Map<string, ValueType>();
    for (const [field, text] of Object.entries(report.fields)) {
      const at = `${path}.fields.${field}`;
      try {
        const fieldType = parseType(text, names);
        const item = fieldType.k === 'list' ? fieldType.of : fieldType;
        if (SCALAR_FIELDS.has(item.k)) fields.set(field, fieldType);
        else issue('type', at, `a report field holds a bool, int, number, string, enum, cell, or a list of one of these, not a ${showType(fieldType)}`);
      } catch (error) {
        const { message } = error as Error;
        issue(message.startsWith('unknown type') ? 'unknown' : 'type', at, message);
      }
    }
    if (report.subject !== undefined && !names.kinds.has(report.subject)) issue('unknown', `${path}.subject`, `unknown kind "${report.subject}"`);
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
      handle: undefined as never,
    };
    for (const [field, raw] of Object.entries(kindDoc.fields ?? {})) {
      claim(name, field, `kinds.${name}.fields.${field}`);
      spec.fields.set(field, fieldSpec(field, raw, `kinds.${name}.fields.${field}`));
    }
    for (const [derived, derivedDoc] of Object.entries(kindDoc.derived ?? {})) {
      const path = `kinds.${name}.derived.${derived}`;
      claim(name, derived, path);
      const derivedType = type(derivedDoc.type, `${path}.type`);
      let each: { variable: string; keys: string[] } | undefined;
      if (derivedDoc.each !== undefined) {
        if (derivedType.k === 'map' && derivedType.key.k === 'enum') {
          each = { variable: derivedDoc.each, keys: enums.get(derivedType.key.name)! };
        } else issue('type', `${path}.each`, 'each needs a map type keyed by an enum');
      }
      spec.derived.set(derived, { name: derived, type: derivedType, each, value: undefined as never });
    }
    if (kindDoc.agent) {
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
    relations.set(name, { from: relation.from, to: relation.to });
    claim(from.name, name, path);
    from.traversals.set(name, { rel: name, side: 'from', other: to.name });
    if (relation.inverse) {
      claim(to.name, relation.inverse, `${path}.inverse`);
      to.traversals.set(relation.inverse, { rel: name, side: 'to', other: from.name });
    }
  }

  // Public kinds and fields are format 4's. A public kind has no hidden members, so nothing that hides one may
  // be declared on it, and nothing public may name an entity of a private kind.
  const containsRefType = (t: ValueType): boolean => t.k === 'ref' || (t.k === 'list' && containsRefType(t.of)) || (t.k === 'map' && containsRefType(t.val));
  const namesPrivateKind = (fieldType: ValueType): string | undefined => {
    if (fieldType.k === 'ref') return kinds.get(fieldType.kind)?.public ? undefined : fieldType.kind;
    if (fieldType.k === 'list') return namesPrivateKind(fieldType.of);
    if (fieldType.k === 'map') return namesPrivateKind(fieldType.val);
    return undefined;
  };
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

  // A cell's layer values, typed from the declarations, so `cellAt(c).terain` fails the build.
  class CellData {
    constructor(values: Record<string, unknown>) {
      Object.assign(this, values);
    }
  }
  env.registerType('CellData', {
    ctor: CellData, fields: Object.fromEntries([...registry.cellLayers.values()].map((layer) => [layer.name, celType(layer.type)])),
  } as never);
  registry.cellData = (values) => new CellData(Object.fromEntries([...registry.cellLayers.values()].map((layer) =>
    [layer.name, layer.type.k === 'int' ? BigInt(values[layer.name] as number) : values[layer.name]])));
  env.registerFunction('cellAt(Cell): CellData', ((cell: Cell) => {
    const ctx = spaceNow();
    const at = plain(cell);
    if (at.x < 0 || at.y < 0 || at.x >= ctx.width || at.y >= ctx.height || (ctx.levels !== undefined && (at.z! < 0 || at.z! >= ctx.levels))) {
      throw new RuleError('no-space', `cellAt: ${at.z === undefined ? `(${at.x}, ${at.y})` : `(${at.x}, ${at.y}, ${at.z})`} is off the map`);
    }
    return registry.cellData(ctx.cellAt(at));
  }) as never);

  /** A class whose getters read through the session it was made for. */
  const reader = (members: Record<string, (self: { $s: Session; id: string }) => unknown>) => {
    const Reader = class {
      declare $s: Session;
      id: string;
      constructor(session: Session, id: string) {
        Object.defineProperty(this, '$s', { value: session, enumerable: false });
        this.id = id;
      }
    };
    for (const [member, read] of Object.entries(members)) {
      Object.defineProperty(Reader.prototype, member, { get(this: { $s: Session; id: string }) { return read(this); }, enumerable: true });
    }
    return Reader;
  };

  for (const spec of kinds.values()) {
    const members: Record<string, (self: { $s: Session; id: string }) => unknown> = {};
    const fields: Record<string, string> = { id: 'string' };
    for (const field of spec.fields.values()) {
      members[field.name] = (self) => self.$s.readField(self.id, spec, field.name);
      fields[field.name] = celType(field.type);
    }
    for (const derived of spec.derived.values()) {
      members[derived.name] = (self) => self.$s.readDerived(self.id, spec, derived.name);
      fields[derived.name] = celType(derived.type);
    }
    for (const [name, traversal] of spec.traversals) {
      members[name] = (self) => self.$s.readRelation(self.id, spec, name);
      fields[name] = `list<kind.${traversal.other}>`;
    }
    spec.handle = reader(members);
    env.registerType(`kind.${spec.name}`, { ctor: spec.handle, fields } as never);
    env.registerOperator(`kind.${spec.name} == kind.${spec.name}`, ((a: { id: string }, b: { id: string }) => a.id === b.id) as never);
    env.registerFunction(`aware(kind.${spec.name}): bool`, ((entity: { id: string }) => {
      const session = registry.active;
      return session ? session.isAware(entity.id) : true;
    }) as never);
    env.registerFunction(`aware(kind.${spec.name}, string): bool`, ((entity: { id: string }, field: string) => {
      const session = registry.active;
      return session ? session.isAwareField(entity.id, spec, field) : true;
    }) as never);
  }

  const Game = reader(Object.fromEntries([...globals.keys()].map((name) => [name, (self) => self.$s.readGlobal(name)])));
  const All = reader(Object.fromEntries([...kinds.keys()].map((name) => [name, (self) => self.$s.entitiesOf(name)])));
  const Space = reader({
    width: (self) => BigInt(self.$s.world.space.width),
    height: (self) => BigInt(self.$s.world.space.height),
    unit: (self) => BigInt(self.$s.world.space.unit),
    ...(vertical ? { levels: (self: { $s: Session }) => BigInt(self.$s.world.space.levels!) } : {}),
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

  // Per-agent memory types (exposed to behavior expressions only, never to rules/gates/domains/derived/end).
  class MemoryAction {
    actor: string;
    archetype: string;
    intent: string;
    at: bigint;
    age: bigint;
    constructor(actor: string, archetype: string, intent: string, at: bigint, age: bigint) {
      this.actor = actor;
      this.archetype = archetype;
      this.intent = intent;
      this.at = at;
      this.age = age;
    }
  }
  env.registerType('MemoryAction', {
    ctor: MemoryAction,
    fields: { actor: 'string', archetype: 'string', intent: 'string', at: 'int', age: 'int' },
  } as never);
  const memoryFieldsCtors = new Map<string, new (values: Record<string, unknown>) => object>();
  const memoryRecordCtors = new Map<string, new (id: string, whole: boolean, at: bigint, age: bigint, fields: object) => object>();
  const memoryLastFields: Record<string, string> = {};
  for (const [kindName, spec] of kinds) {
    class MemoryFields {
      constructor(values: Record<string, unknown>) { Object.assign(this, values); }
    }
    class MemoryRecord {
      id: string;
      whole: boolean;
      at: bigint;
      age: bigint;
      fields: object;
      constructor(id: string, whole: boolean, at: bigint, age: bigint, fields: object) {
        this.id = id;
        this.whole = whole;
        this.at = at;
        this.age = age;
        this.fields = fields;
      }
    }
    memoryFieldsCtors.set(kindName, MemoryFields);
    memoryRecordCtors.set(kindName, MemoryRecord);
    const kindFieldTypes = Object.fromEntries([...spec.fields].map(([fname, fspec]) => [fname, celType(fspec.type)]));
    env.registerType(`MemoryFields.${kindName}`, { ctor: MemoryFields, fields: kindFieldTypes } as never);
    env.registerType(`MemoryRecord.${kindName}`, {
      ctor: MemoryRecord,
      fields: { id: 'string', whole: 'bool', at: 'int', age: 'int', fields: `MemoryFields.${kindName}` },
    } as never);
    memoryLastFields[kindName] = `list<MemoryRecord.${kindName}>`;
  }
  class MemoryLast {
    constructor(byKind: Record<string, object[]>) { Object.assign(this, byKind); }
  }
  class Memory {
    actions: MemoryAction[];
    last: MemoryLast;
    constructor(actions: MemoryAction[], last: MemoryLast) {
      this.actions = actions;
      this.last = last;
    }
  }
  env.registerType('MemoryLast', { ctor: MemoryLast, fields: memoryLastFields } as never);
  env.registerType('Memory', { ctor: Memory, fields: { actions: 'list<MemoryAction>', last: 'MemoryLast' } } as never);

  // Format 4's evidence: `reports.<name>` and `recall.<name>` are typed lists of `{ key, fields }` in UTF-16 key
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
    const listOf = (pick: (held: Experience) => Record<string, Value> | undefined) => (session: Session, agent: string): object[] => {
      session.noteDep(experienceDep(agent, report.name));
      const held = heldOf(session.state, agent, report.name) ?? {};
      return Object.keys(held).sort().flatMap((key) => {
        const values = pick(held[key]);
        if (!values) return [];
        const hydrated = Object.fromEntries([...report.fields].map(([name, type]) => [name, session.hydrate(values[name], type)]));
        return [new EvidenceEntry(key, new EvidenceFields(hydrated))];
      });
    };
    reportLists[report.name] = `list<Evidence.${report.name}>`;
    currentOf[report.name] = listOf((held) => held.current?.fields);
    if (report.recall) {
      recallLists[report.name] = `list<Evidence.${report.name}>`;
      recalledOf[report.name] = listOf(recalled);
    }
  }
  const evidenceMap = (members: Record<string, (session: Session, agent: string) => object[]>) => class {
    constructor(session: Session, agent: string) {
      for (const [name, list] of Object.entries(members)) {
        Object.defineProperty(this, name, { get: () => list(session, agent), enumerable: true });
      }
    }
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
      }) as never);
    }
  }
  registry.evidenceFor = staged ? (session, agent) => ({ reports: new Reports(session, agent), recall: new Recalls(session, agent) }) : undefined;

  // The space rules are worked out once per map, before any match: they see a cell and the tables, and no state.
  // Cloning closes an environment to new entries, so both scopes are clones of the bare one.
  const staticEnv = env.clone();
  staticEnv.registerVariable('tables', 'Tables');
  const full = env.clone();
  full.registerVariable('game', 'Game').registerVariable('all', 'All').registerVariable('space', 'Space')
    .registerVariable('tables', 'Tables').registerVariable('seats', 'list<string>');
  registry.tables = structuredClone(doc.tables ?? {}) as Record<string, Value>;
  registry.globalsFor = (session) => ({
    game: new Game(session, 'game'), all: new All(session, 'all'), space: new Space(session, 'space'),
    tables: celTables, seats: session.world.seats,
  });
  registry.memoryFor = (session, agentId, clock, entityKinds) => {
    const mem = session.state.memory?.[agentId];
    const actions = (mem?.actions ?? []).map((a) => new MemoryAction(
      a.actor, a.archetype, a.intent, BigInt(a.at), BigInt(clock - a.at),
    ));
    const byKind: Record<string, object[]> = {};
    for (const kindName of kinds.keys()) byKind[kindName] = [];
    if (mem) {
      const targetIds = Object.keys(mem.last).sort();
      for (const targetId of targetIds) {
        const rec = mem.last[targetId];
        const kindName = session.state.entities[targetId]?.kind ?? entityKinds?.get(targetId);
        if (!kindName) continue;
        const spec = kinds.get(kindName);
        if (!spec) continue;
        const hydratedFields: Record<string, unknown> = {};
        for (const [fname, fval] of Object.entries(rec.fields)) {
          const fspec = spec.fields.get(fname);
          if (fspec) hydratedFields[fname] = session.hydrate(fval, fspec.type);
        }
        const FieldsCtor = memoryFieldsCtors.get(kindName)!;
        const RecordCtor = memoryRecordCtors.get(kindName)!;
        byKind[kindName].push(new RecordCtor(
          targetId, rec.whole, BigInt(rec.at), BigInt(clock - rec.at), new FieldsCtor(hydratedFields),
        ));
      }
    }
    return new Memory(actions, new MemoryLast(byKind));
  };

  // What a deciding agent can read: its evidence, the public map, the tables and the space's dimensions.
  const evidence = env.clone();
  evidence.registerVariable('reports', 'Reports').registerVariable('recall', 'Recalls').registerVariable('space', 'Space')
    .registerVariable('tables', 'Tables').registerVariable('all', 'All');

  const environments = new Map<string, Environment>();
  const envFor = (vars: ReadonlyMap<string, ValueType | 'CellData' | 'Memory'>, root: Environment): Environment => {
    const entries = [...vars].map(([name, varType]) => [name, typeof varType === 'string' ? varType : celType(varType)] as const)
      .sort(([a], [b]) => a.localeCompare(b));
    const key = `${root === full ? '' : root === evidence ? 'evidence;' : 'static;'}${entries.map(([name, cel]) => `${name}:${cel}`).join(';')}`;
    let scoped = environments.get(key);
    if (!scoped) {
      scoped = root.clone();
      for (const [name, cel] of entries) scoped.registerVariable(name, cel);
      environments.set(key, scoped);
    }
    return scoped;
  };

  const FAILED: Compiled = { source: '', path: '', type: 'dyn', run: () => { throw new RuleError('expression', 'expression did not compile'); } };

  const celCode = (error: unknown, message: string): CompileErrorCode => {
    const name = error instanceof Error ? error.name : '';
    if (name === 'ParseError') return 'invalid';
    if (/^(Unknown variable|No such key):/.test(message)) return 'unknown';
    if (name === 'TypeError') return 'type';
    return 'invalid';
  };

  const COMPREHENSIONS = new Set(['all', 'exists', 'exists_one', 'filter', 'map']);
  const extendComprehension = (
    ast: { op?: unknown; args?: unknown }, text: string, scopeEnv: Environment,
  ): { receiver: unknown; bodies: unknown[]; innerEnv: Environment } | null => {
    if (ast.op !== 'rcall' || !Array.isArray(ast.args) || typeof ast.args[0] !== 'string' || !COMPREHENSIONS.has(ast.args[0])) {
      return null;
    }
    const receiver = ast.args[1] as { start?: number; end?: number } | undefined;
    const callArgs = ast.args[2] as unknown[] | undefined;
    if (!Array.isArray(callArgs) || callArgs.length < 2) return null;
    let innerEnv = scopeEnv;
    if (receiver?.start !== undefined && receiver?.end !== undefined) {
      const iterVar = callArgs[0] as { op?: unknown; args?: unknown };
      if (iterVar?.op === 'id' && typeof iterVar.args === 'string') {
        const recvCheck = scopeEnv.check(text.slice(receiver.start, receiver.end));
        if (recvCheck.valid) {
          const match = /^list<(.+)>$/.exec(String(recvCheck.type));
          if (match) {
            innerEnv = scopeEnv.clone();
            innerEnv.registerVariable(iterVar.args, match[1]);
          }
        }
      }
    }
    return { receiver, bodies: callArgs.slice(1), innerEnv };
  };
  const extendBind = (
    ast: { op?: unknown; args?: unknown }, text: string, scopeEnv: Environment,
  ): { init: unknown; body: unknown; innerEnv: Environment } | null => {
    if (
      ast.op !== 'rcall' || !Array.isArray(ast.args) || ast.args[0] !== 'bind' ||
      !ast.args[1] || typeof ast.args[1] !== 'object' ||
      (ast.args[1] as { op?: unknown; args?: unknown }).op !== 'id' ||
      (ast.args[1] as { op?: unknown; args?: unknown }).args !== 'cel' ||
      !Array.isArray(ast.args[2]) || ast.args[2].length !== 3
    ) {
      return null;
    }
    const [varNode, initNode, bodyNode] = ast.args[2] as [
      { op?: unknown; args?: unknown },
      { start?: number; end?: number },
      unknown,
    ];
    let innerEnv = scopeEnv;
    if (varNode?.op === 'id' && typeof varNode.args === 'string' && initNode?.start !== undefined && initNode?.end !== undefined) {
      const initCheck = scopeEnv.check(text.slice(initNode.start, initNode.end));
      if (initCheck.valid) {
        innerEnv = scopeEnv.clone();
        innerEnv.registerVariable(varNode.args, String(initCheck.type));
      }
    }
    return { init: initNode, body: bodyNode, innerEnv };
  };

  interface VisibilityReads {
    globals: Set<string>;
    dynamicGame: boolean;
    kinds: Set<string>;
    dynamicAll: boolean;
    members: Map<string, Set<string>>;
    dynamicKinds: Set<string>;
  }
  const emptyVisibilityReads = (): VisibilityReads => ({
    globals: new Set(),
    dynamicGame: false,
    kinds: new Set(),
    dynamicAll: false,
    members: new Map(),
    dynamicKinds: new Set(),
  });
  const addKindMember = (members: Map<string, Set<string>>, kindName: string, member: string): void => {
    let set = members.get(kindName);
    if (!set) {
      set = new Set();
      members.set(kindName, set);
    }
    set.add(member);
  };
  const collectVisibilityReads = (node: unknown, text: string, scopeEnv: Environment, out: VisibilityReads): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) collectVisibilityReads(item, text, scopeEnv, out);
      return;
    }
    const ast = node as { op?: unknown; args?: unknown; start?: number; end?: number };
    const comp = extendComprehension(ast, text, scopeEnv);
    if (comp) {
      collectVisibilityReads(comp.receiver, text, scopeEnv, out);
      for (const body of comp.bodies) collectVisibilityReads(body, text, comp.innerEnv, out);
      return;
    }
    const bind = extendBind(ast, text, scopeEnv);
    if (bind) {
      collectVisibilityReads(bind.init, text, scopeEnv, out);
      collectVisibilityReads(bind.body, text, bind.innerEnv, out);
      return;
    }
    const isDot = (ast.op === '.' || ast.op === '.?') && Array.isArray(ast.args) && ast.args.length === 2 && typeof ast.args[1] === 'string';
    const isBracket = ast.op === '[]' && Array.isArray(ast.args) && ast.args.length === 2;
    if (isDot || isBracket) {
      const target = (ast.args as unknown[])[0] as { start?: number; end?: number } | undefined;
      let memberName: string | null = null;
      if (isDot) {
        memberName = (ast.args as unknown[])[1] as string;
      } else {
        const indexNode = (ast.args as unknown[])[1] as { op?: unknown; args?: unknown } | undefined;
        if (indexNode?.op === 'value' && typeof indexNode.args === 'string') {
          memberName = indexNode.args;
        }
      }
      if (target?.start !== undefined && target?.end !== undefined) {
        const targetCheck = scopeEnv.check(text.slice(target.start, target.end));
        if (targetCheck.valid) {
          const targetType = String(targetCheck.type);
          if (targetType === 'Game') {
            if (memberName !== null) out.globals.add(memberName);
            else out.dynamicGame = true;
          } else if (targetType === 'All') {
            if (memberName !== null) out.kinds.add(memberName);
            else out.dynamicAll = true;
          } else {
            const match = /^kind\.(.+)$/.exec(targetType);
            if (match) {
              if (memberName !== null) addKindMember(out.members, match[1], memberName);
              else out.dynamicKinds.add(match[1]);
            }
          }
        }
      }
      if (ast.start !== undefined && ast.end !== undefined) {
        const resCheck = scopeEnv.check(text.slice(ast.start, ast.end));
        if (resCheck.valid) {
          for (const match of String(resCheck.type).matchAll(/\bkind\.([A-Za-z_][A-Za-z0-9_]*)\b/g)) {
            out.kinds.add(match[1]);
          }
        }
      }
      collectVisibilityReads(target, text, scopeEnv, out);
      if (isBracket) collectVisibilityReads((ast.args as unknown[])[1], text, scopeEnv, out);
      return;
    }
    if (ast.args !== undefined) collectVisibilityReads(ast.args, text, scopeEnv, out);
  };

  const checkAwareCalls = (
    node: unknown, text: string, scopeEnv: Environment, path: string,
    report: (code: CompileErrorCode, path: string, message: string) => void,
  ): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) checkAwareCalls(item, text, scopeEnv, path, report);
      return;
    }
    const ast = node as { op?: unknown; args?: unknown; start?: number; end?: number };
    const comp = extendComprehension(ast, text, scopeEnv);
    if (comp) {
      checkAwareCalls(comp.receiver, text, scopeEnv, path, report);
      for (const body of comp.bodies) checkAwareCalls(body, text, comp.innerEnv, path, report);
      return;
    }
    const bind = extendBind(ast, text, scopeEnv);
    if (bind) {
      checkAwareCalls(bind.init, text, scopeEnv, path, report);
      checkAwareCalls(bind.body, text, bind.innerEnv, path, report);
      return;
    }
    if (ast.op === 'call' && Array.isArray(ast.args) && ast.args[0] === 'aware' && Array.isArray(ast.args[1]) && ast.args[1].length === 2) {
      const [entityArg, fieldArg] = ast.args[1] as [{ start?: number; end?: number }, { op?: unknown; args?: unknown }];
      if (fieldArg?.op !== 'value' || typeof fieldArg.args !== 'string') {
        report('invalid', path, `aware(e, field) requires a string literal field name (in \`${text}\`)`);
      } else if (entityArg?.start !== undefined && entityArg?.end !== undefined) {
        const entityCheck = scopeEnv.check(text.slice(entityArg.start, entityArg.end));
        if (entityCheck.valid) {
          const match = /^kind\.(.+)$/.exec(String(entityCheck.type));
          if (match) {
            const kindSpec = kinds.get(match[1]);
            if (kindSpec && !kindSpec.fields.has(fieldArg.args) && !kindSpec.derived.has(fieldArg.args)) {
              report('unknown', path, `kind "${kindSpec.name}" has no field or derived value "${fieldArg.args}" (in \`${text}\`)`);
            }
          }
        }
      }
      checkAwareCalls(entityArg, text, scopeEnv, path, report);
      return;
    }
    if (ast.args !== undefined) checkAwareCalls(ast.args, text, scopeEnv, path, report);
  };

  /** Parses and type-checks one expression. `expected` lists the CEL types it may have. */
  const expr = (
    source: Expr, vars: ReadonlyMap<string, ValueType | 'CellData' | 'Memory'>, path: string, expected?: string[],
    report: (code: CompileErrorCode, path: string, message: string) => unknown = issue, prefix = 'ruleset.', root = full, onAst?: (ast: unknown, scoped: Environment) => void,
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
      const scoped = envFor(vars, root);
      const checked = scoped.check(code);
      if (!checked.valid) {
        const message = String(checked.error?.message ?? 'invalid expression').split('\n')[0];
        return fail(celCode(checked.error, message), message);
      }
      const actual = String(checked.type);
      if (actual.includes('dyn')) return fail('type', 'its type cannot be determined');
      if (expected && !expected.some((want) => celAssignable(actual, want))) {
        return fail('type', `is ${actual}, but ${expected.join(' or ')} is needed`);
      }
      const parsed = scoped.parse(code);
      checkAwareCalls(parsed.ast, code, scoped, path, report);
      onAst?.(parsed.ast, scoped);
      return { source: text, path: `${prefix}${path}`, type: actual, run: (context) => parsed(context) };
    } catch (error) {
      const message = (error as Error).message.split('\n')[0];
      return fail(celCode(error, message), message);
    }
  };
  // ── Evidence scope ───────────────────────────────────────────────────────
  // A rule that shapes an offer or a score reads the deciding agent's evidence and the public map, and nothing
  // else of the world: no `game`, `all`, entity, effect local, seat, memory or other observer. Those names are
  // not in the environment, so a read of one, direct or through a value built from it, fails at the expression.
  const publicLayer = (name: string): boolean => (doc.space?.layers?.[name] as { public?: boolean } | undefined)?.public === true;
  /** The private layers a space rule reads, which close the map functions that use it. */
  const privateReads = (rule: 'blocksMove' | 'blocksSight'): string[] => {
    const source = registry.space[rule];
    if (source === undefined) return [];
    const { ast } = staticEnv.parse(String(source));
    // A rule that uses the whole cell, not a named layer of it, may read any layer.
    const reads = new Set<string>(readsWholeCell(ast) ? registry.cellLayers.keys() : []);
    collectCellReads(ast, reads);
    return [...reads].filter((layerName) => !publicLayer(layerName));
  };
  if (staged) registry.publicRules = { blocksMove: privateReads('blocksMove').length === 0, blocksSight: privateReads('blocksSight').length === 0 };
  const MAP_FUNCTIONS: Record<string, 'blocksMove' | 'blocksSight'> = {
    inBounds: 'blocksMove', neighbors: 'blocksMove', cellsWithin: 'blocksMove', lineOfSight: 'blocksSight',
  };
  /** The CEL type of one node of `text`, or undefined when it cannot be checked alone. */
  const typeOf = (node: unknown, text: string, scopeEnv: Environment): string | undefined => {
    const { start, end } = (node ?? {}) as { start?: number; end?: number };
    if (start === undefined || end === undefined) return undefined;
    const checked = scopeEnv.check(text.slice(start, end));
    return checked.valid ? String(checked.type) : undefined;
  };
  /** Whether any node below has a type matching `pattern`. */
  const holds = (node: unknown, text: string, scopeEnv: Environment, pattern: RegExp): boolean => {
    if (!node || typeof node !== 'object') return false;
    if (Array.isArray(node)) return node.some((item) => holds(item, text, scopeEnv, pattern));
    if (pattern.test(typeOf(node, text, scopeEnv) ?? '')) return true;
    const { args } = node as { args?: unknown };
    return args !== undefined && holds(args, text, scopeEnv, pattern);
  };
  const CELL_TYPE = /\bCellData\b/;
  const ENTITY_TYPE = /\b(All|kind\.[A-Za-z_]\w*)\b/;
  /** Why a derived value cannot be read in evidence scope, or undefined when it can. Memoized; a cycle reads only what the rest of it does. */
  const unreadable = new Map<string, string | undefined>();
  const derivedProblem = (kindName: string, name: string): string | undefined => {
    const key = `${kindName}.${name}`;
    if (unreadable.has(key)) return unreadable.get(key);
    unreadable.set(key, undefined);
    const spec = kinds.get(kindName)!.derived.get(name)!;
    const vars: Vars = new Map([['self', { k: 'ref', kind: kindName }]]);
    let want = spec.type;
    if (spec.each) {
      vars.set(spec.each.variable, STRING);
      want = (spec.type as { val: ValueType }).val;
    }
    const found: string[] = [];
    evidenceExpr(kindDocs[kindName].derived![name].value, vars, `kinds.${kindName}.derived.${name}.value`, [celType(want)], (_code, _at, message) => found.push(message));
    const problem = found[0]?.replace(/ \(in `[^`]*`\)$/, '');
    unreadable.set(key, problem);
    return problem;
  };
  /** Why an agent cannot read `member` of an entity of `kindName`, or undefined when it can. */
  const memberProblem = (kindName: string, member: string): string | undefined => {
    const kind = kinds.get(kindName)!;
    if (!kind.public) return `the kind "${kindName}" is private`;
    if (member === 'id') return undefined;
    const field = kind.fields.get(member);
    if (field) return field.public ? undefined : `the field ${kindName}.${member} is private`;
    if (kind.derived.has(member)) {
      const problem = derivedProblem(kindName, member);
      return problem === undefined ? undefined : `the derived value ${kindName}.${member} cannot be read: ${problem}`;
    }
    if (kind.traversals.has(member)) return `the relation ${kindName}.${member} is private`;
    return undefined;
  };
  const checkEvidence = (
    node: unknown, text: string, scopeEnv: Environment, path: string,
    report: (code: CompileErrorCode, path: string, message: string) => void,
  ): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) checkEvidence(item, text, scopeEnv, path, report);
      return;
    }
    const ast = node as { op?: unknown; args?: unknown };
    const comp = extendComprehension(ast, text, scopeEnv);
    if (comp) {
      checkEvidence(comp.receiver, text, scopeEnv, path, report);
      for (const body of comp.bodies) checkEvidence(body, text, comp.innerEnv, path, report);
      return;
    }
    const bind = extendBind(ast, text, scopeEnv);
    if (bind) {
      checkEvidence(bind.init, text, scopeEnv, path, report);
      checkEvidence(bind.body, text, bind.innerEnv, path, report);
      return;
    }
    const own = typeOf(ast, text, scopeEnv);
    // A cell or an entity held where its type is lost, as in `dyn(cellAt(c))` or `[actor, 1][0]`, can be asked for
    // any layer or member by a name the checker cannot see, so one may not be held there at all.
    if (own !== undefined && /\bdyn\b/.test(own)) {
      if (holds(ast.args, text, scopeEnv, CELL_TYPE)) {
        report('invalid', path, `a cell's layers must be named, and here its type is lost (in \`${text}\`)`);
        return;
      }
      if (holds(ast.args, text, scopeEnv, ENTITY_TYPE)) {
        report('invalid', path, `an entity's members must be named, and here its type is lost (in \`${text}\`)`);
        return;
      }
    }
    // A value of a private kind, held in any way, is an entity an agent cannot know.
    for (const named of own?.matchAll(/\bkind\.([A-Za-z_]\w*)/g) ?? []) {
      if (!kinds.get(named[1])?.public) {
        report('invalid', path, `the kind "${named[1]}" is private: an agent cannot read it (in \`${text}\`)`);
        return;
      }
    }
    if (ast.op === 'call' && Array.isArray(ast.args) && (ast.args[0] === 'aware' || ast.args[0] === 'recallOf')) {
      report('invalid', path, `${ast.args[0]} reads what an agent knows beyond its own evidence, so it is not in the agent's evidence (in \`${text}\`)`);
      return;
    }
    if (ast.op === 'call' && Array.isArray(ast.args) && typeof ast.args[0] === 'string' && ast.args[0] in MAP_FUNCTIONS) {
      const rule = MAP_FUNCTIONS[ast.args[0]];
      const closed = privateReads(rule);
      if (closed.length > 0) {
        report('invalid', path, `${ast.args[0]} follows ${rule}, which reads the private layer "${closed[0]}" (in \`${text}\`)`);
      }
    }
    const isDot = (ast.op === '.' || ast.op === '.?') && Array.isArray(ast.args) && ast.args.length === 2 && typeof ast.args[1] === 'string';
    const isBracket = (ast.op === '[]' || ast.op === '[?]') && Array.isArray(ast.args) && ast.args.length === 2;
    if (isDot || isBracket) {
      const [target, index] = ast.args as [{ start?: number; end?: number }, { op?: unknown; args?: unknown }];
      const targetType = typeOf(target, text, scopeEnv);
      const member = isDot ? (ast.args as unknown[])[1] as string : index?.op === 'value' && typeof index.args === 'string' ? index.args : undefined;
      if (targetType === 'CellData') {
        if (member === undefined) report('invalid', path, `a cell's layer must be named, not computed, in evidence (in \`${text}\`)`);
        else if (!publicLayer(member)) report('invalid', path, `the layer "${member}" is private: an agent cannot read it (in \`${text}\`)`);
      } else if (targetType === 'All') {
        if (member === undefined) report('invalid', path, `a kind must be named, not computed, in evidence (in \`${text}\`)`);
        else if (kinds.has(member) && !kinds.get(member)!.public) report('invalid', path, `the kind "${member}" is private: an agent cannot list it (in \`${text}\`)`);
      } else {
        const kindName = /^kind\.(.+)$/.exec(targetType ?? '')?.[1];
        if (kindName !== undefined) {
          if (member === undefined) report('invalid', path, `a member of an entity must be named, not computed, in evidence (in \`${text}\`)`);
          else {
            const problem = memberProblem(kindName, member);
            if (problem !== undefined) report('invalid', path, `${problem}: an agent cannot read it (in \`${text}\`)`);
          }
        }
      }
    }
    if (ast.args !== undefined) checkEvidence(ast.args, text, scopeEnv, path, report);
  };
  /** Compiles an expression in evidence scope. `vars` are the prior public parameters. */
  const evidenceExpr = (
    source: Expr, vars: Vars, path: string, expected?: string[],
    report: (code: CompileErrorCode, path: string, message: string) => void = issue, prefix = 'ruleset.',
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
        once(code, at, `"${name}" is outside the agent's evidence: only reports, recall, public kinds, the public map, tables, the space's size and earlier public parameters can be read here (in \`${text}\`)`);
      } else once(code, at, message);
    }, prefix, evidence, (ast, scoped) => checkEvidence(ast, text, scoped, path, once));
  };
  registry.compileExpr = (source, vars, path, into, expected, options) => {
    if (staged && options?.evidence) {
      const found = new Map([...vars].filter(([name]) => name !== 'seat')) as Vars;
      return evidenceExpr(source, found, path, expected, (code, at, message) => into.push({ code, path: at, message }), '');
    }
    const scopedVars: ReadonlyMap<string, ValueType | 'CellData' | 'Memory'> = options?.memory
      ? new Map<string, ValueType | 'CellData' | 'Memory'>([...vars, ['memory', 'Memory']])
      : vars;
    return expr(source, scopedVars, path, expected, (code, at, message) => into.push({ code, path: at, message }), '');
  };

  for (const rule of ['blocksMove', 'blocksSight'] as const) {
    const source = registry.space[rule];
    if (source !== undefined) {
      const compiled = expr(source, new Map([['cell', 'CellData']]), `space.${rule}`, ['bool'], issue, 'ruleset.', staticEnv);
      registry[rule] = { ...compiled, run: (context) => compiled.run({ ...context, tables: celTables }) };
    }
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
  const restrictedGlobals = new Set<string>();
  for (const [name, raw] of Object.entries(doc.globals ?? {})) {
    if (typeof raw === 'string' || raw.visible === undefined) continue;
    const compiled = compileVisible(raw.visible, undefined, `globals.${name}.visible`);
    globals.get(name)!.visible = compiled;
    if (compiled.constant !== true) restrictedGlobals.add(name);
    registry.secrets = true;
  }
  const derivedReads = new Map<string, Map<string, Set<string>>>();
  const derivedVisibilityReads = new Map<string, Map<string, VisibilityReads>>();
  const restrictedKinds = new Set<string>();
  const restrictedFields = new Map<string, Set<string>>();
  for (const [name, kindDoc] of Object.entries(kindDocs)) {
    const spec = kinds.get(name)!;
    const self: Vars = new Map([['self', { k: 'ref', kind: name }]]);
    if (kindDoc.visible !== undefined) {
      spec.visible = compileVisible(kindDoc.visible, self, `kinds.${name}.visible`);
      if (spec.visible.constant !== true) restrictedKinds.add(name);
      registry.secrets = true;
    }
    const hiddenFields = new Set<string>();
    restrictedFields.set(name, hiddenFields);
    for (const [field, raw] of Object.entries(kindDoc.fields ?? {})) {
      if (typeof raw !== 'string' && raw.visible !== undefined) {
        const compiled = compileVisible(raw.visible, self, `kinds.${name}.fields.${field}.visible`);
        spec.fields.get(field)!.visible = compiled;
        if (compiled.constant !== true) hiddenFields.add(field);
        registry.secrets = true;
      }
      if (typeof raw !== 'string' && raw.init !== undefined) {
        const fieldType = spec.fields.get(field)!.type;
        spec.fields.get(field)!.init = expr(raw.init, self, `kinds.${name}.fields.${field}.init`, [celType(fieldType)]);
      }
    }
    const kindReads = new Map<string, Set<string>>();
    derivedReads.set(name, kindReads);
    const kindVisReads = new Map<string, VisibilityReads>();
    derivedVisibilityReads.set(name, kindVisReads);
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
      const visReads = emptyVisibilityReads();
      kindVisReads.set(derived, visReads);
      const derivedText = String(derivedDoc.value);
      derivedSpec.value = expr(
        derivedDoc.value, vars, `kinds.${name}.derived.${derived}.value`, [celType(want)],
        issue, 'ruleset.', full, (ast, scoped) => {
          collectSelfReads(ast, reads);
          collectVisibilityReads(ast, derivedText, scoped, visReads);
        },
      );
    }
    (kindDoc.checks ?? []).forEach((check, index) => {
      spec.checks.push({ that: expr(check.that, self, `kinds.${name}.checks.${index}.that`, ['bool']), message: check.message });
    });
  }
  for (const [name, kindDoc] of Object.entries(kindDocs)) {
    const spec = kinds.get(name)!;
    if (kindDoc.agent?.archetype === undefined || !spec.agent) continue;
    const self: Vars = new Map([['self', { k: 'ref', kind: name }]]);
    const archPath = `kinds.${name}.agent.archetype`;
    const archText = String(kindDoc.agent.archetype);
    const archReads = emptyVisibilityReads();
    spec.agent.archetype = expr(
      kindDoc.agent.archetype, self, archPath, ['string'],
      issue, 'ruleset.', full, (ast, scoped) => {
        collectVisibilityReads(ast, archText, scoped, archReads);
      },
    );
    const allGlobals = new Set(archReads.globals);
    const allKinds = new Set(archReads.kinds);
    let dynamicGame = archReads.dynamicGame;
    let dynamicAll = archReads.dynamicAll;
    const dynamicKinds = new Set(archReads.dynamicKinds);
    const visits: [string, string][] = [];
    const seen = new Set<string>();
    for (const [k, members] of archReads.members) {
      for (const m of members) {
        const key = `${k}.${m}`;
        seen.add(key);
        visits.push([k, m]);
      }
    }
    while (visits.length > 0) {
      const [k, member] = visits.pop()!;
      if (restrictedFields.get(k)?.has(member)) {
        issue('invalid', archPath, `agent.archetype may not read field "${member}" with restricted visibility`);
      } else {
        const nextReads = derivedVisibilityReads.get(k)?.get(member);
        if (nextReads) {
          for (const g of nextReads.globals) allGlobals.add(g);
          for (const nk of nextReads.kinds) allKinds.add(nk);
          if (nextReads.dynamicGame) dynamicGame = true;
          if (nextReads.dynamicAll) dynamicAll = true;
          for (const dk of nextReads.dynamicKinds) dynamicKinds.add(dk);
          for (const [nk, members] of nextReads.members) {
            for (const nm of members) {
              const key = `${nk}.${nm}`;
              if (!seen.has(key)) {
                seen.add(key);
                visits.push([nk, nm]);
              }
            }
          }
        }
      }
    }
    for (const g of allGlobals) {
      if (restrictedGlobals.has(g)) {
        issue('invalid', archPath, `agent.archetype may not read global "${g}" with restricted visibility`);
      }
    }
    if (dynamicGame && restrictedGlobals.size > 0) {
      issue('invalid', archPath, 'agent.archetype may not dynamically index game when globals have restricted visibility');
    }
    for (const k of allKinds) {
      if (restrictedKinds.has(k)) {
        issue('invalid', archPath, `agent.archetype may not read kind "${k}" with restricted visibility`);
      }
    }
    if (dynamicAll && restrictedKinds.size > 0) {
      issue('invalid', archPath, 'agent.archetype may not dynamically index all when kinds have restricted visibility');
    }
    for (const k of dynamicKinds) {
      if ((restrictedFields.get(k)?.size ?? 0) > 0) {
        issue('invalid', archPath, `agent.archetype may not dynamically index kind "${k}" with restricted visibility`);
      }
    }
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
    // Format 4's offers and bounds read evidence: no `seat`, and the acting agent is bound in effects only.
    const discreteVars: Vars = new Map(staged ? [] : [['seat', { k: 'seat' }]]);
    const ex = (source: Expr, vars: Vars, path: string, expected?: string[]): Compiled =>
      staged ? evidenceExpr(source, vars, path, expected) : expr(source, vars, path, expected);
    for (const param of params) {
      if (staged && param.name === 'actor') {
        issue('invalid', `intents.${name}.params.actor`, '"actor" is bound in effects only: declare `actor: <agentKind>` on the intent, not a parameter');
      }
      if (staged && !(param.type.k === 'ref' && kinds.get(param.type.kind)?.public)) {
        const hidden = namesPrivateKind(param.type) ?? (containsRefType(param.type) ? 'a list or map of entities' : undefined);
        if (hidden !== undefined) {
          issue('invalid', `intents.${name}.params.${param.name}`, hidden.startsWith('a ')
            ? 'a parameter may be an entity of a public kind, not a list or map of them'
            : `a parameter cannot be an entity of the private kind "${hidden}": a driver is never shown one`);
        } else {
          // A driver's value is as plain as a report's: a seat or a map has no place in an option.
          const item = param.type.k === 'list' ? param.type.of : param.type;
          if (!SCALAR_FIELDS.has(item.k)) {
            issue('type', `intents.${name}.params.${param.name}`, `a parameter holds a bool, int, number, string, enum, cell, an entity of a public kind, or a list of one of these, not a ${showType(param.type)}`);
          }
        }
      }
      if (param.source !== undefined && param.range !== undefined) {
        issue('invalid', `intents.${name}.params.${param.name}`, 'a parameter cannot declare both "in" and "range"');
      }
      if (param.contact !== undefined) {
        const reportSpec = registry.reports.get(param.contact);
        if (param.type.k !== 'string') issue('type', `intents.${name}.params.${param.name}.contact`, 'a contact is offered by its key: the parameter must be a string');
        else if (!reportSpec) issue('unknown', `intents.${name}.params.${param.name}.contact`, `unknown report "${param.contact}"`);
        else if (reportSpec.subject === undefined) issue('invalid', `intents.${name}.params.${param.name}.contact`, `the report "${param.contact}" has no subject, so it has no contacts`);
        if (param.range !== undefined) issue('invalid', `intents.${name}.params.${param.name}`, 'a contact parameter cannot have a range');
      }
      if (param.source === undefined && param.range === undefined) discreteVars.set(param.name, param.type);
    }
    const spec: IntentSpec = { name, params: [], gates: [], effects: `intents.${name}.effects`, returns: types((intent as { returns?: Record<string, string> }).returns, `intents.${name}.returns`) };
    for (const returned of spec.returns.keys()) {
      if (params.some((param) => param.name === returned) || returned === 'actor') {
        issue('duplicate', `intents.${name}.returns.${returned}`, `"${returned}" is already bound in the intent's effects`);
      }
    }
    const actorKind = (intent as { actor?: string }).actor;
    if (staged && actorKind !== undefined) {
      if (!kinds.get(actorKind)?.agent) issue(kinds.has(actorKind) ? 'type' : 'unknown', `intents.${name}.actor`, `"${actorKind}" is not a declared agent kind`);
      else {
        spec.actor = actorKind;
        // The acting agent is in evidence when every agent knows its kind.
        if (kinds.get(actorKind)!.public) discreteVars.set('actor', { k: 'ref', kind: actorKind });
      }
    }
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
      } else if (param.source !== undefined && param.range === undefined) {
        const domain = ex(param.source, discreteVars, `intents.${name}.params.${param.name}.in`, [`list<${celType(param.type)}>`]);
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
    if (staged) {
      effectVars.set('seat', { k: 'seat' });
      if (spec.actor) effectVars.set('actor', { k: 'ref', kind: spec.actor });
    }
    registry.intents.set(name, spec);
    intentScopes.set(name, effectVars);
  }

  for (const [name, entries] of Object.entries(doc.menus ?? {})) {
    if (registry.intents.has(name)) issue('duplicate', `menus.${name}`, `"${name}" is already an intent`);
    for (const entry of entries) {
      if (!registry.intents.has(entry)) issue('unknown', `menus.${name}`, `unknown intent "${entry}"`);
    }
  }

  // ── Effects ─────────────────────────────────────────────────────────────
  const bindings = (
    given: Record<string, Expr> | undefined, wanted: Vars, scope: Scope, path: string, what: string,
  ): (Binding & { type: ValueType })[] => {
    const out: (Binding & { type: ValueType })[] = [];
    for (const [name, wantedType] of wanted) {
      if (given?.[name] === undefined) issue('invalid', path, `${what} needs "${name}"`);
      else out.push({ name, type: wantedType, value: expr(given[name], visible(scope), `${path}.with.${name}`, [celType(wantedType)]) });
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
          const value = expr(source, here(), `${path}.let.${name}`);
          return { name, value, type: bind(name, value.type, `${path}.let.${name}`) };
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
          if (!layer) issue('unknown', `${path}.set.${name}`, 'the ruleset declares no such cell layer');
          else if (!layer.mutable) issue('invalid', `${path}.set.${name}`, `the layer "${name}" is not mutable, so play cannot write it`);
          else return [{ layer: name, type: layer.type, value: expr(source, here(), `${path}.set.${name}`, [celType(layer.type)]) }];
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
          if (owner === 'game') spec = globals.get(field);
          else {
            const ownerType = here().get(owner);
            if (!ownerType || ownerType.k !== 'ref') {
              issue(ownerType ? 'type' : 'unknown', at, `"${owner}" is not an entity in scope`);
              return [];
            }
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
          let target = spec.type;
          if (indexed) {
            if (spec.type.k !== 'map') {
              issue('type', at, `"${field}" has no keys`);
              return [];
            }
            const index = expr(indexed[3], here(), `${at}.key`, ['string']);
            return [{ target: { owner, field, index, type: spec.type.val }, value: expr(source, here(), at, [celType(spec.type.val)]) }];
          }
          if (key !== undefined) {
            if (spec.type.k !== 'map') {
              issue('type', at, `"${field}" has no keys`);
              return [];
            }
            if (spec.type.key.k === 'enum' && !enums.get(spec.type.key.name)!.includes(key)) {
              issue('type', at, `"${key}" is not a ${spec.type.key.name}`);
            }
            target = spec.type.val;
          }
          return [{ target: { owner, field, key, type: target }, value: expr(source, here(), at, [celType(target)]) }];
        });
        out.push({ op: 'set', writes });
      } else if ('create' in fx) {
        const kind = kinds.get(fx.create.kind);
        if (!kind) {
          issue('unknown', `${path}.create.kind`, `unknown kind "${fx.create.kind}"`);
          return;
        }
        const given = (fx.create.fields ?? {}) as Record<string, Expr>;
        const fields: Binding[] = [];
        for (const [name, source] of Object.entries(given)) {
          const spec = kind.fields.get(name);
          if (!spec) issue('unknown', `${path}.create.fields.${name}`, `${kind.name} has no field "${name}"`);
          else fields.push({ name, value: expr(source, here(), `${path}.create.fields.${name}`, [celType(spec.type)]) });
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
        out.push({ op: 'destroy', target });
      } else if ('link' in fx || 'unlink' in fx) {
        const op = 'link' in fx ? 'link' : 'unlink';
        const spec = fx[op];
        const relation = relations.get(spec.rel);
        if (!relation) {
          issue('unknown', `${path}.${op}.rel`, `unknown relation "${spec.rel}"`);
          return;
        }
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
        if (staged && 'actor' in given) issue('invalid', `${path}.prompt.with.actor`, '"actor" is bound in effects only: the prompt names the agent, not a parameter');
        const agentKindName = agent !== FAILED && agent.type.startsWith('kind.') ? agent.type.slice(5) : undefined;
        const used = new Set<string>();
        const withTypes = new Map<string, ValueType>();
        const menus = doc.menus ?? {};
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
            value: staged ? evidenceExpr(source, new Map(), `${path}.prompt.with.${name}`, [celType(wanted)]) : expr(source, here(), `${path}.prompt.with.${name}`, [celType(wanted)]),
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
          return [{ name: returned, type: returnedType, value: expr(source, here(), `${path}.prompt.default.${returned}`, [celType(returnedType)]) }];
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
            else fields.push({ name: field, value: expr(source, here(), `${here_}.with.${field}`, [celType(wanted)]) });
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
            else fields.push({ name: field, value: expr(source, here(), `${here_}.with.${field}`, [celType(wanted)]) });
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
      } else if ('checkpoint' in fx) {
        const label = fx.checkpoint === true ? 'default' : fx.checkpoint;
        registry.checkpoints.add(label);
        out.push({ op: 'checkpoint', label });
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

  checkStatic(registry, derivedReads, issue);

  return registry;
}

export type { RulesetDoc };
