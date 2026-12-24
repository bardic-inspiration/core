// Spike for #189. Throwaway: which module can own `creature`?
// Core has no `modules` yet, so this merges module documents itself, the way SPEC.md "Modules" says they
// compose (maps merge, lists append, and a second value for one key is an overwrite), and compiles the result.
// A module is checked by compiling it with the modules it requires and nothing else: what it reaches for
// outside them is then an unknown name. That catches reach into a module above or beside it. It does not
// tell a direct `requires` from an indirect one.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { compile, CompileError, loadScenario, Match, RandomSeat } from '../../src/index.ts';
import { standardKit } from '../../src/kit.ts';

type Doc = Record<string, unknown>;
const read = (name: string): Doc => parse(readFileSync(fileURLToPath(new URL(`./modules/${name}.yaml`, import.meta.url)), 'utf8')) as Doc;
const isMap = (v: unknown): v is Doc => typeof v === 'object' && v !== null && !Array.isArray(v);

function merge(into: Doc, from: Doc, path: string): void {
  for (const [key, value] of Object.entries(from)) {
    const at = path ? `${path}.${key}` : key;
    if (!(key in into)) into[key] = structuredClone(value);
    else if (isMap(into[key]) && isMap(value)) merge(into[key] as Doc, value, at);
    else if (Array.isArray(into[key]) && Array.isArray(value)) (into[key] as unknown[]).push(...structuredClone(value));
    else throw new Error(`overwrite at ${at}`);
  }
}

function closure(modules: Record<string, Doc>, id: string, seen: string[] = []): string[] {
  for (const dep of modules[id].requires as string[]) closure(modules, dep, seen);
  if (!seen.includes(id)) seen.push(id);
  return seen;
}

function build(manifest: Doc, modules: Record<string, Doc>, ids: string[]): Doc {
  const { modules: _listed, ...base } = structuredClone(manifest);
  for (const id of ids) {
    const { format: _f, module: _m, ruleset: _r, requires: _q, ...body } = modules[id];
    merge(base, body, '');
  }
  return base;
}

function check(label: string, manifest: Doc, modules: Record<string, Doc>): boolean {
  console.log(`\n== ${label}`);
  let ok = true;
  for (const id of manifest.modules as string[]) {
    const ids = closure(modules, id);
    try {
      compile({ kit: standardKit, base: build(manifest, modules, ids) });
      console.log(`  ${id} with [${ids.slice(0, -1).join(', ')}]: compiles`);
    } catch (error) {
      if (!(error instanceof CompileError)) throw error;
      ok = false;
      const issues = error.issues;
      console.log(`  ${id} with [${ids.slice(0, -1).join(', ')}]: refused, ${issues.length} issues`);
      for (const issue of issues.slice(0, 4)) console.log(`      ${issue.path}: ${issue.message}`);
    }
  }
  return ok;
}

const manifest = read('ruleset');
const modules = { core: read('core'), equipment: read('equipment'), combat: read('combat') };

// B: `core` owns the kind. `equipment` and `combat` add fields, derived values and checks to it.
const coreOwns = check('creature in core', manifest, modules);

// A: `combat` owns the kind, as spec/srd-ruleset.md has it. The same documents, with core's declaration moved.
const moved = structuredClone(modules);
const creature = (moved.core.kinds as Doc).creature as Doc;
delete (moved.core.kinds as Doc).creature;
const combatKinds = moved.combat.kinds as Doc;
const added = combatKinds.creature as Doc;
combatKinds.creature = creature;
merge(creature, added, 'kinds.creature');
check('creature in combat', manifest, moved);

// What `core` would have to give up for A to compile: every declaration of its own that names the kind.
const names = (doc: Doc): string[] => Object.entries(doc)
  .filter(([key]) => !['format', 'module', 'ruleset', 'requires'].includes(key))
  .flatMap(([key, value]) => (Array.isArray(value) ? value.map((v, i) => [`${key}[${i}]`, v] as const) : Object.entries(value as Doc).map(([k, v]) => [`${key}.${k}`, v] as const)))
  .filter(([, value]) => /\bcreature\b|\bself\.|target\.|hp\./.test(JSON.stringify(value)))
  .map(([name]) => name);
const all = Object.entries(moved.core).filter(([k]) => !['format', 'module', 'ruleset', 'requires'].includes(k))
  .reduce((n, [, v]) => n + (Array.isArray(v) ? v.length : Object.keys(v as Doc).length), 0);
console.log(`\n== what core loses if combat owns creature: ${names(moved.core).length} of its ${all} declarations`);
console.log(`  ${names(moved.core).join(', ')}`);

// B plays: the three modules as one ruleset, on the slice's worg-vs-scout, with random seats.
if (coreOwns) {
  const registry = compile({ kit: standardKit, base: build(manifest, modules, manifest.modules as string[]) });
  const doc = parse(readFileSync(fileURLToPath(new URL('../../rulesets/dnd-5e-2024-slice/scenarios/worg-vs-scout.yaml', import.meta.url)), 'utf8')) as Doc;
  doc.ruleset = { id: 'spike-modules', version: '0.1.0' };
  for (const entity of doc.entities as { kind: string; fields: Doc }[]) if (entity.kind === 'weapon') { delete entity.fields.exposes; }
  doc.limits = { ...(doc.limits as Doc | undefined) };
  const scenario = loadScenario(registry, doc);
  const wins: Record<string, number> = {};
  let violations = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const match = new Match(registry, scenario, seed);
    const seats = Object.fromEntries(Object.keys(scenario.seats ?? { wild: 0, ranger: 0 }).map((id) => [id, new RandomSeat()]));
    const { outcome } = match.run(seats);
    violations += match.violations().length;
    wins[String(outcome.winner)] = (wins[String(outcome.winner)] ?? 0) + 1;
  }
  console.log(`\n== creature in core, played: 20 seeds of worg-vs-scout with random seats`, JSON.stringify({ wins, violations }));
}
