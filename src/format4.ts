// Format 4, staged. Core plays format 3 (`FORMAT_VERSION`); this internal path
// compiles documents that say `format: 4`. Nothing public imports it, so no
// entry point of the package reaches it. `docs/format.md` "Format 4"
// describes what it accepts.

import type { LayerInput } from './compile/layers.ts';
import { layer } from './compile/layers.ts';
import { CompileError, type CellLayerSpec, type Registry } from './compile/program.ts';
import { resolve } from './compile/resolve.ts';
import type {
  BehaviorSetDoc, CellLayerDoc, EffectDoc, ExtensionDoc, KitDoc, MapDoc, PatternDoc, RulesBody, RulesetDoc, ScenarioDoc, SpaceDoc,
} from './format.ts';
import { STAGED_FORMAT, type DocumentType } from './schemas.ts';
import { parseType, showType, type ValueType } from './types.ts';
import { setDialect, type Dialect, type Issue, type ValidationError, type Validator } from './validate.ts';
import * as validators from './validators4.ts';

// ── Documents ──────────────────────────────────────────────────────────────

/** A shape of the public format with its `checkpoint` effect taken out, at any depth. */
type Staged<T> = T extends { checkpoint: unknown } ? never : T extends object ? { [K in keyof T]: Staged<T[K]> } : T;

export type EffectDoc4 = Staged<EffectDoc>;

/** One thing the rules can tell one observer. */
export interface ReportDoc {
  /** Types by name: bool, int, number, string, an enum, cell, or a list of one of these. */
  fields: Record<string, string>;
  /** The kind of the entity a report of this type is about. The observer never sees which entity it is. */
  subject?: string;
  /** `false`: current evidence only, leaving nothing to recall. */
  recall?: false;
}

export interface CellLayerDoc4 extends CellLayerDoc {
  /** Whether every agent knows the layer's value in every cell. Absent: private. */
  public?: boolean;
}

export type SpaceDoc4 = Omit<SpaceDoc, 'layers'> & { layers?: Record<string, CellLayerDoc4> };
export type RulesBody4 = Omit<Staged<RulesBody>, 'space'> & { space?: SpaceDoc4; reports?: Record<string, ReportDoc> };
export type RulesetDoc4 = RulesBody4 & Omit<RulesetDoc, keyof RulesBody>;
export type ExtensionDoc4 = RulesBody4 & Omit<ExtensionDoc, keyof RulesBody>;
export type KitDoc4 = Omit<KitDoc, 'patterns'> & { patterns: Record<string, Omit<PatternDoc, 'emits'> & { emits: RulesBody4 }> };
export type BehaviorSetDoc4 = BehaviorSetDoc;
export type MapDoc4 = MapDoc;
export type ScenarioDoc4 = Omit<ScenarioDoc, 'end' | 'limits'> & {
  end?: Omit<NonNullable<ScenarioDoc['end']>[number], 'immediate'>[];
  limits?: Omit<NonNullable<ScenarioDoc['limits']>, 'maxCheckpoints'>;
};

// ── Structure ──────────────────────────────────────────────────────────────

/** The format 3 key an unknown key is, when it is one format 4 retires. */
const retired = (error: ValidationError): boolean => {
  switch (error.params.additionalProperty) {
    case 'checkpoint': return /\/(flow|effects|do|then|else|ifNone)\/\d+$/.test(error.instancePath);
    case 'immediate': return /^\/end\/\d+$/.test(error.instancePath);
    case 'maxCheckpoints': return error.instancePath === '/limits';
    default: return false;
  }
};

/** Turns Ajv's errors into issues, each at the key it is about. The schemas have no alternatives to choose between, so every error is one the author made. */
function structuralIssues(prefix: string, errors: ValidationError[]): Issue[] {
  const found = new Map<string, Issue>();
  const unknownAt = new Set(errors.filter((error) => error.keyword === 'additionalProperties').map((error) => error.instancePath));
  for (const error of errors) {
    const at = error.instancePath.split('/').slice(1).map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
    const add = (message: string, ...key: unknown[]) => {
      const path = [prefix, ...at, ...key].join('.');
      found.set(`${path}: ${message}`, { code: 'schema', path, message });
    };
    const { params } = error;
    if (error.keyword === 'if' || error.keyword === 'propertyNames') continue; // Each repeats an error reported beside it.
    if (error.schemaPath.includes('/anyOf')) {
      // Only an effect with no head key fails an `anyOf`. An unknown key there says it better.
      if (error.keyword === 'anyOf' && !unknownAt.has(error.instancePath)) add('names no effect');
    } else if (error.keyword === 'additionalProperties') {
      const key = params.additionalProperty;
      add(retired(error) ? `"${key}" is a format 3 key that format ${STAGED_FORMAT} retires` : `unknown key "${key}"`, key);
    } else if (error.keyword === 'required') add(`missing key "${params.missingProperty}"`, params.missingProperty);
    else if (error.keyword === 'const') add(`must be ${JSON.stringify(params.allowedValue)}`);
    else if (error.propertyName !== undefined) add(`"${error.propertyName}" is not a valid name: ${error.message}`, error.propertyName);
    else add(error.message ?? error.keyword);
  }
  return [...found.values()];
}

const dialect: Dialect = {
  format: STAGED_FORMAT,
  refuse(type, prefix, raw) {
    const received = typeof raw === 'object' && raw !== null ? (raw as { format?: unknown }).format : undefined;
    if (typeof received === 'number' && received !== STAGED_FORMAT) {
      return [{ code: 'format', path: `${prefix}.format`, message: `expected format ${STAGED_FORMAT}, received format ${received}` }];
    }
    const validate = (validators as Record<DocumentType, unknown>)[type] as Validator;
    return validate(raw) ? [] : structuralIssues(prefix, validate.errors ?? []);
  },
};

// ── The registry ───────────────────────────────────────────────────────────

export interface ReportSpec {
  name: string;
  fields: Map<string, ValueType>;
  /** The kind of its subject; absent when it has none. */
  subject?: string;
  /** Whether a delivery leaves something to recall. */
  recall: boolean;
}

export interface CellLayerSpec4 extends CellLayerSpec {
  /** Whether every agent knows its value in every cell. */
  public: boolean;
}

export interface Registry4 extends Registry {
  cellLayers: Map<string, CellLayerSpec4>;
  reports: Map<string, ReportSpec>;
}

const SCALAR_FIELDS = new Set<ValueType['k']>(['bool', 'int', 'number', 'string', 'enum', 'cell']);

function resolveReports(doc: RulesetDoc4, issues: Issue[]): Map<string, ReportSpec> {
  const names = { enums: new Set(Object.keys(doc.enums ?? {})), kinds: new Set(Object.keys(doc.kinds ?? {})) };
  const reports = new Map<string, ReportSpec>();
  for (const [name, report] of Object.entries(doc.reports ?? {})) {
    const path = `ruleset.reports.${name}`;
    const fields = new Map<string, ValueType>();
    for (const [field, text] of Object.entries(report.fields)) {
      const at = `${path}.fields.${field}`;
      try {
        const type = parseType(text, names);
        const item = type.k === 'list' ? type.of : type;
        if (SCALAR_FIELDS.has(item.k)) fields.set(field, type);
        else issues.push({ code: 'type', path: at, message: `a report field holds a bool, int, number, string, enum, cell, or a list of one of these, not a ${showType(type)}` });
      } catch (error) {
        const { message } = error as Error;
        issues.push({ code: message.startsWith('unknown type') ? 'unknown' : 'type', path: at, message });
      }
    }
    if (report.subject !== undefined && !names.kinds.has(report.subject)) {
      issues.push({ code: 'unknown', path: `${path}.subject`, message: `unknown kind "${report.subject}"` });
    }
    reports.set(name, { name, fields, ...(report.subject === undefined ? {} : { subject: report.subject }), recall: report.recall !== false });
  }
  return reports;
}

/**
 * Compiles format 4 layers into a registry, or throws a CompileError listing
 * every reason they were refused. `compileBehaviors`, `loadMap`, and
 * `loadScenario` read format 4 documents when given the registry.
 */
export function compileFormat4(input: LayerInput): Registry4 {
  const issues: Issue[] = [];
  const layered = layer(input, issues, dialect);
  if (!layered || issues.length > 0) throw new CompileError(issues);
  const registry = resolve(layered, issues) as Registry4;
  const doc = layered.doc as RulesetDoc4;
  registry.reports = resolveReports(doc, issues);
  for (const [name, spec] of registry.cellLayers) {
    registry.cellLayers.set(name, { ...spec, public: doc.space!.layers![name].public === true });
  }
  if (issues.length > 0) throw new CompileError(issues);
  setDialect(registry, dialect);
  return registry;
}
