// Runtime document validation wired to the pre-generated standalone validators.
// Kept separate from `schemas.ts` so `scripts/validators.ts` can read the JSON
// Schemas without importing `validators.ts`, allowing regeneration from any
// state of `validators.ts`.

import type { CompileIssue as Issue } from './compile/program.ts';
import { FORMAT_VERSION } from './format.ts';
import type { DocumentType } from './schemas.ts';
import { behaviorSet, content, entityExport, extension, kit, map, module, ruleset, scenario } from './validators.ts';

export type { Issue };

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
  module: module as Validator,
  extension: extension as Validator,
  kit: kit as Validator,
  behaviorSet: behaviorSet as Validator,
  map: map as Validator,
  scenario: scenario as Validator,
  content: content as Validator,
  entityExport: entityExport as Validator,
};

/** Whether an unknown key is one that format 3 had and format 4 retires. */
const retired = (error: ValidationError): boolean => {
  switch (error.params.additionalProperty) {
    case 'checkpoint': return /\/(flow|effects|do|then|else|ifNone)\/\d+$/.test(error.instancePath);
    case 'immediate': return /^\/end\/\d+$/.test(error.instancePath);
    case 'maxCheckpoints': return error.instancePath === '/limits';
    default: return false;
  }
};

/** The start of a pattern that refuses a name every object already has (`src/schemas.ts`). */
const NOT_INHERITED = /^\^\(\?!.+?\$\)/;

/** What is wrong with a string that does not match a pattern: the pattern, or that every object already has the name. */
const mismatch = ({ params, propertyName, message }: ValidationError): string => {
  const pattern = String(params.pattern);
  if (!NOT_INHERITED.test(pattern)) return message ?? 'pattern';
  if (propertyName !== undefined && /^[a-z]/.test(propertyName) && propertyName in Object.prototype) return 'every object already has a member of that name';
  const shape = `must match pattern "${pattern.replace(NOT_INHERITED, '^')}"`;
  return propertyName === undefined ? `${shape}, and not be a name every object already has, such as "constructor"` : shape;
};

/** Turns Ajv's errors into issues, each at the key it is about. The schemas have no alternatives to choose between, so every error is one the author made. */
export function schemaIssues(prefix: string, errors: ValidationError[] | null | undefined): Issue[] {
  const found = new Map<string, Issue>();
  const all = errors ?? [];
  const unknownAt = new Set(all.filter((error) => error.keyword === 'additionalProperties').map((error) => error.instancePath));
  for (const error of all) {
    const at = error.instancePath.split('/').slice(1).map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
    const add = (message: string, ...key: unknown[]) => {
      const path = [prefix, ...at, ...key].join('.');
      found.set(`${path}: ${message}`, { code: 'schema', path, message });
    };
    const { params } = error;
    const message = error.keyword === 'pattern' ? mismatch(error) : error.message;
    if (error.keyword === 'if' || error.keyword === 'propertyNames') continue; // Each repeats an error reported beside it.
    if (error.schemaPath.includes('/anyOf')) {
      // Only an effect with no head key fails an `anyOf`. An unknown key there says it better.
      if (error.keyword === 'anyOf' && !unknownAt.has(error.instancePath)) add('names no effect');
    } else if (error.keyword === 'additionalProperties') {
      const key = params.additionalProperty;
      add(retired(error) ? `"${key}" is a format 3 key that format ${FORMAT_VERSION} retires` : `unknown key "${key}"`, key);
    } else if (error.keyword === 'required') add(`missing key "${params.missingProperty}"`, params.missingProperty);
    else if (error.keyword === 'const') add(`must be ${JSON.stringify(params.allowedValue)}`);
    else if (error.propertyName !== undefined) add(`"${error.propertyName}" is not a valid name: ${message}`, error.propertyName);
    else add(message ?? error.keyword);
  }
  return [...found.values()];
}

/** Every structural reason to refuse a document, or none. A document of another format is refused naming the format it declares. */
export function refuse(type: DocumentType, prefix: string, raw: unknown): Issue[] {
  const received = typeof raw === 'object' && raw !== null ? (raw as { format?: unknown }).format : undefined;
  if (typeof received === 'number' && received !== FORMAT_VERSION) {
    return [{ code: 'format', path: `${prefix}.format`, message: `expected format ${FORMAT_VERSION}, received format ${received}` }];
  }
  const validate = validators[type];
  return validate(raw) ? [] : schemaIssues(prefix, validate.errors);
}
