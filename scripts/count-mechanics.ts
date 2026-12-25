// Counts a shipped ruleset's mechanics by where each came from, for the worked
// example in docs/testing.md "Evaluating the language". Read-only: it compiles
// each ruleset under rulesets/ (base layer only) and prints JSON.
//
//   node --experimental-strip-types --no-warnings scripts/count-mechanics.ts
//
// A mechanic is one entry of: a kind, a kind's field, derived value or check, a
// relation, a signal, a reaction, a report, a procedure, or an intent.
//   written    = entries in ruleset.yaml and its modules themselves
//   composed   = entries the kit's patterns add (compiled count - written count)
//   byHand     = written entries that spell out what a pattern makes, named in
//                BY_HAND below; they are taken out of `declared`
//   declared   = written - byHand
// Changes to core cannot be counted from a ruleset's files; the doc lists them.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { listedModules } from '../src/compile/modules.ts';
import { loadProject, readProject } from '../src/node.ts';

const root = new URL('../rulesets/', import.meta.url).pathname;

// Entries written by hand that a kit pattern would otherwise make, and why the
// pattern could not serve: it makes a relation, and an agent cannot read one.
const BY_HAND: Record<string, { pattern: string; entries: string[] }[]> = {
  junkyard: [
    { pattern: 'slots', entries: ['derived machine.mounts', 'check machine "mounts holds at most self.sockets"'] },
  ],
};

const keys = (o: unknown): string[] => (o && typeof o === 'object' ? Object.keys(o) : []);

function written(doc: any): Record<string, number> {
  const kinds = doc.kinds ?? {};
  const sum = (f: (k: any) => number) => keys(kinds).reduce((n, k) => n + f(kinds[k]), 0);
  return {
    kinds: keys(kinds).length,
    fields: sum((k) => keys(k.fields).length),
    derived: sum((k) => keys(k.derived).length),
    checks: sum((k) => (k.checks ?? []).length),
    relations: keys(doc.relations).length,
    signals: keys(doc.signals).length,
    reactions: (doc.reactions ?? []).length,
    reports: keys(doc.reports).length,
    procedures: keys(doc.procedures).length,
    intents: keys(doc.intents).length,
  };
}

function compiled(registry: any): Record<string, number> {
  const kinds = [...registry.kinds.values()] as any[];
  const sum = (f: (k: any) => number) => kinds.reduce((n, k) => n + f(k), 0);
  return {
    kinds: kinds.length,
    fields: sum((k) => k.fields.size),
    derived: sum((k) => k.derived.size),
    checks: sum((k) => k.checks.length),
    relations: registry.relations.size,
    signals: registry.signals.size,
    reactions: ([...registry.signals.values()] as any[]).reduce((n, s) => n + s.reactions.length, 0),
    reports: registry.reports.size,
    procedures: registry.procedures.size,
    intents: registry.intents.size,
  };
}

/** A ruleset document and its modules as one document: what each adds to a kind, side by side. */
function joined(docs: any[]): any {
  const out: any = {};
  const join = (into: any, from: any): any => {
    for (const [key, value] of Object.entries(from ?? {})) {
      if (Array.isArray(value)) into[key] = [...(into[key] ?? []), ...value];
      else if (value && typeof value === 'object') into[key] = join(into[key] ?? {}, value);
      else into[key] = value;
    }
    return into;
  };
  for (const doc of docs) join(out, doc);
  return out;
}

const total = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0);
const out: Record<string, unknown> = {};
for (const id of readdirSync(root).sort()) {
  const project = readProject(join(root, id));
  const doc: any = joined([project.ruleset, ...listedModules(project.ruleset, project.modules)]);
  const w = written(doc);
  const c = compiled(loadProject(join(root, id)).registry);
  const composedBy: Record<string, number> = {};
  for (const k of Object.keys(w)) composedBy[k] = c[k] - w[k];
  const uses = (doc.uses ?? []).length;
  const byHand = (BY_HAND[id] ?? []).reduce((n, p) => n + p.entries.length, 0);
  out[id] = {
    uses,
    written: total(w), composed: total(composedBy), byHand, declared: total(w) - byHand,
    total: total(c),
    writtenBy: w, composedBy,
    byHandBy: Object.fromEntries((BY_HAND[id] ?? []).map((p) => [p.pattern, p.entries.length])),
  };
}
console.log(JSON.stringify(out, null, 2));
