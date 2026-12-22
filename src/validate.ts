// Runtime document validation wired to the pre-generated standalone validators.
// Kept separate from `schemas.ts` so `scripts/validators.ts` can read the JSON
// Schemas without importing `validators.ts`, allowing regeneration from any
// state of `validators.ts`.

import type { CompileIssue as Issue } from './compile/program.ts';
import { FORMAT_VERSION } from './format.ts';
import type { DocumentType } from './schemas.ts';
import { behaviorSet, extension, kit, map, ruleset, scenario } from './validators.ts';

export type { Issue };

/** Returns a `format` issue if `raw` declares an integer `format` other than `FORMAT_VERSION`. */
export function checkFormat(prefix: string, raw: unknown): Issue | undefined {
  if (raw && typeof raw === 'object' && 'format' in raw) {
    const value = (raw as { format: unknown }).format;
    if (typeof value === 'number' && Number.isInteger(value) && value !== FORMAT_VERSION) {
      return {
        code: 'format',
        path: `${prefix}.format`,
        message: `format ${value} is not supported; this core reads format ${FORMAT_VERSION}`,
      };
    }
  }
  return undefined;
}

export interface ValidationError {
  keyword: string;
  instancePath: string;
  schemaPath: string;
  params: Record<string, unknown>;
  propertyName?: string;
  message?: string;
}

export interface Validator {
  (data: unknown): boolean;
  errors?: ValidationError[] | null;
}

export const validators: Record<DocumentType, Validator> = {
  ruleset: ruleset as Validator,
  extension: extension as Validator,
  kit: kit as Validator,
  behaviorSet: behaviorSet as Validator,
  map: map as Validator,
  scenario: scenario as Validator,
};

/**
 * Turns Ajv's errors into issues. A failed `oneOf` reports every branch; the
 * deepest errors are the ones about the branch the author meant, so only
 * those are kept.
 */
export function schemaIssues(prefix: string, errors: ValidationError[] | null | undefined): Issue[] {
  const all = (errors ?? []).filter((e) => e.keyword !== 'oneOf' && e.keyword !== 'anyOf');
  const byParent = new Map<string, ValidationError[]>();
  for (const error of all) {
    const key = error.instancePath;
    byParent.set(key, [...(byParent.get(key) ?? []), error]);
  }
  const paths = [...byParent.keys()];
  const issues: Issue[] = [];
  for (const [path, list] of byParent) {
    if (paths.some((other) => other !== path && other.startsWith(`${path}/`))) continue;
    const messages = new Set(list.map((e) =>
      e.keyword === 'additionalProperties' ? `unknown key "${e.params.additionalProperty}"` : e.message ?? e.keyword));
    issues.push({ code: 'schema', path: `${prefix}${path.replace(/\//g, '.')}`, message: [...messages].join('; ') });
  }
  return issues;
}

/** One format's reading of a document: every structural reason to refuse it, or none. */
export interface Dialect {
  format: number;
  refuse(type: DocumentType, prefix: string, raw: unknown): Issue[];
}

export const publicDialect: Dialect = {
  format: FORMAT_VERSION,
  refuse(type, prefix, raw) {
    const formatIssue = checkFormat(prefix, raw);
    if (formatIssue) return [formatIssue];
    const validate = validators[type];
    return validate(raw) ? [] : schemaIssues(prefix, validate.errors);
  },
};

const dialects = new WeakMap<object, Dialect>();

/** The dialect a registry's behavior sets, maps, and scenarios are read in: the one it was compiled from. */
export const dialectOf = (registry: object): Dialect => dialects.get(registry) ?? publicDialect;

export const setDialect = (registry: object, dialect: Dialect): void => void dialects.set(registry, dialect);
