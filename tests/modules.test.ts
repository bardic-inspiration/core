// Modules: one base ruleset compiled from several documents, each reaching only
// what it requires.

import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { compile, hashLog, Match, type Registry } from '../src/index.ts';
import { loadRuleset, readYaml } from '../src/load.ts';
import { standardKit } from '../src/kit.ts';
import { loadProject, readProject } from '../src/node.ts';
import { schemas } from '../src/schemas.ts';
import { validators } from '../src/validate.ts';
import { compileDocs } from '../scripts/check.ts';
import { aiSeats, behaviorsFor, loadScenario, refusal, tiny, tinyScenario } from './helpers.ts';

type Body = Record<string, unknown>;

/** The manifest of a modular `tiny`, which declares nothing itself unless `body` says so. */
const manifest = (modules: string[], body: Body = {}): any => ({
  format: 4, ruleset: { id: 'tiny', version: '1.0.0' }, modules, ...body,
});

const mod = (id: string, requires: string[], body: Body = {}): any => ({
  format: 4, module: { id }, ruleset: { id: 'tiny', version: '1.0.0' }, requires, ...body,
});

const build = (base: unknown, modules: unknown[], extensions: unknown[] = []): Registry =>
  compile({ kit: standardKit, base, modules, extensions });

/** The whole of `tiny` as one module. */
const core = (): any => {
  const { format: _format, ruleset: _ruleset, ...body } = tiny();
  return mod('core', [], body);
};

// ── One file and many ──────────────────────────────────────────────────────

/** The sections each module of a split ruleset takes. Each module requires every one before it. */
const SPLIT: [string, string[]][] = [
  ['names', ['seats', 'enums', 'tables', 'functions', 'space']],
  ['things', ['kinds', 'relations', 'globals', 'reports', 'signals', 'uses']],
  ['verbs', ['procedures', 'intents', 'menus']],
  ['rules', ['reactions', 'flow']],
];

/** A one-file ruleset written as a manifest and four modules. */
const split = (doc: Record<string, any>): { base: unknown; modules: unknown[] } => {
  const { format, ruleset, open, ...body } = doc;
  const placed = new Set(SPLIT.flatMap(([, sections]) => sections));
  expect(Object.keys(body).filter((section) => !placed.has(section))).toEqual([]);
  const header = { id: ruleset.id, version: ruleset.version };
  return {
    base: { format, ruleset, ...(open === undefined ? {} : { open }), modules: SPLIT.map(([id]) => id) },
    modules: SPLIT.map(([id, sections], index) => ({
      format,
      module: { id },
      ruleset: header,
      requires: SPLIT.slice(0, index).map(([before]) => before),
      ...Object.fromEntries(sections.filter((section) => body[section] !== undefined).map((section) => [section, body[section]])),
    })),
  };
};

const RULESETS = fileURLToPath(new URL('../rulesets', import.meta.url));

/** Everything about a registry whose order can change how a match plays. */
const shape = (registry: Registry) => ({
  doc: registry.doc,
  layers: registry.layers,
  addresses: [...registry.addresses],
  kinds: [...registry.kinds.values()].map((kind) => [kind.name, [...kind.fields.keys()], [...kind.derived.keys()], [...kind.traversals.keys()], kind.checks.map((check) => check.message)]),
  globals: [...registry.globals.keys()],
  intents: [...registry.intents.keys()],
  signals: [...registry.signals.values()].map((signal) => [signal.name, signal.reactions.length]),
});

describe('a ruleset split into modules', () => {
  // A ruleset that is written whole is split here; one already written as modules is not split again.
  const whole = readdirSync(RULESETS).sort().filter((name) => !(readYaml(`rulesets/${name}/ruleset.yaml`) as { modules?: unknown }).modules);
  const cases = whole.flatMap((name) => {
    const extensions = Object.keys(readProject(join(RULESETS, name)).extensions);
    return [[name, [] as string[]] as const, ...extensions.map((extension) => [name, [extension]] as const)];
  });

  it.each(cases)('compiles to the same registry and plays the same matches: %s %j', (name, extensions) => {
    const docs = readProject(join(RULESETS, name));
    const whole = loadRuleset(name, [...extensions]);
    const parts = split(readYaml(`rulesets/${name}/ruleset.yaml`) as Record<string, any>);
    // Passed backwards: module order, not the order given, decides how they merge.
    const registry = build(parts.base, [...parts.modules].reverse(), extensions.map((file) => docs.extensions[file]));
    expect(shape(registry)).toEqual(shape(whole));
    for (const scenario of Object.values(docs.scenarios)) {
      const logs = [whole, registry].map((compiled) => {
        const loaded = loadScenario(compiled, scenario);
        const match = new Match(compiled, loaded, 1);
        return hashLog(match.run(aiSeats(loaded, behaviorsFor(compiled))).log);
      });
      expect(logs[1]).toBe(logs[0]);
    }
  });

  it('lets a module add fields, derived values, checks, enum values, menu entries and reactions to what it requires', () => {
    const registry = build(manifest(['core', 'more']), [
      { ...core(), menus: { acts: ['bump'] }, flow: [{ each: 't', in: 'all.token', do: [{ prompt: { agent: 't', offer: ['acts'] } }] }] },
      mod('more', ['core'], {
        enums: { color: ['green'] },
        kinds: { token: { fields: { weight: { type: 'int', default: 2 } }, derived: { mass: { type: 'int', value: 'self.weight * self.double' } }, checks: [{ that: 'self.weight > 0', message: 'weightless' }] } },
        intents: { drop: { actor: 'token', effects: [{ set: { 'actor.weight': '1' } }] } },
        menus: { acts: ['drop'] },
        reactions: [{ on: 'bumped', do: [{ set: { 'token.weight': 'token.weight + 1' } }] }],
      }),
    ]);
    expect(registry.enums.get('color')).toEqual(['red', 'blue', 'green']);
    expect([...registry.kinds.get('token')!.fields.keys()]).toEqual(['owner', 'color', 'value', 'weight']);
    expect([...registry.kinds.get('token')!.derived.keys()]).toEqual(['double', 'mass']);
    expect(registry.kinds.get('token')!.checks).toHaveLength(2);
    expect(registry.doc.menus!.acts).toEqual(['bump', 'drop']);
    expect(registry.signals.get('bumped')!.reactions).toHaveLength(2);
    expect('modules' in registry.doc).toBe(false);
    expect(registry.layers).toEqual([{ id: 'tiny', version: '1.0.0' }]);
  });

  it('lets an extension change and append to a module\'s declarations with what the module itself may not reach', () => {
    const modules = [
      core(),
      mod('a', ['core'], { globals: { score: { type: 'int', default: 0 } } }),
      mod('b', ['core'], { kinds: { token: { derived: { d: { type: 'int', value: '0' } } } } }),
    ];
    const extension = {
      format: 4, extension: { id: 'more', version: '1.0.0' }, extends: { id: 'tiny', version: '1.0.0' },
      kinds: { token: { derived: { d: { value: 'game.score' } }, checks: [{ that: 'game.score >= 0', message: 'owing' }] } },
      reactions: [{ on: 'bumped', do: [{ set: { 'game.score': 'game.score + 1' } }] }],
    };
    const base = manifest(['core', 'a', 'b'], { open: ['kinds.token.derived.d.value', 'kinds.token.checks', 'reactions'] });
    expect(refusal(() => build(base, modules, [extension]))).toBe('');
  });

  it('runs the reactions to one signal in module order, whatever order the modules are passed in', () => {
    const mark = (letter: string) => [{ on: 'bumped', do: [{ set: { 'game.trace': `game.trace + '${letter}'` } }] }];
    const parts = [
      { ...core(), globals: { turns: { type: 'int', default: 0 }, trace: { type: 'string', default: '' } } },
      mod('x', ['core'], { reactions: mark('x') }),
      mod('y', ['core'], { reactions: mark('y') }),
      mod('z', ['y', 'core'], { reactions: mark('z') }),
    ];
    // Listed as z, x, y, core: each waits for what it requires, and ties go to the earlier in the list.
    const base = manifest(['z', 'x', 'y', 'core'], { reactions: mark('m') });
    for (const passed of [parts, [...parts].reverse(), [parts[2], parts[0], parts[3], parts[1]]]) {
      const registry = build(base, passed);
      const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
      match.advance();
      match.submit(0);
      match.advance();
      expect(match.state.game.trace).toBe('mxyz');
    }
  });
});

// ── Refusals ───────────────────────────────────────────────────────────────

describe('refused modules (INV-2)', () => {
  const two = (first: Body = {}, second: Body = {}) => [core(), mod('a', ['core'], first), mod('b', ['core'], second)];
  const refused = (modules: unknown[], base = manifest(['core', 'a', 'b'])) => refusal(() => build(base, modules));

  it('refuses a listed module that is not passed (INV-2)', () => {
    expect(refusal(() => build(manifest(['core', 'a']), [core()]))).toMatch(/module "a" is listed but was not given/);
  });

  it('refuses a module that is passed but not listed (INV-2)', () => {
    expect(refusal(() => build(manifest(['core']), [core(), mod('a', [])]))).toMatch(/module "a" is not listed/);
    expect(refusal(() => build(tiny(), [mod('a', [])]))).toMatch(/module "a" is not listed/);
  });

  it('refuses a duplicate module id (INV-2)', () => {
    expect(refusal(() => build(manifest(['core']), [core(), core()]))).toMatch(/two modules have the id "core"/);
    expect(refusal(() => build(manifest(['core', 'core']), [core()]))).toMatch(/modules/);
  });

  it('refuses a module written for another ruleset or version (INV-2)', () => {
    for (const ruleset of [{ id: 'other', version: '1.0.0' }, { id: 'tiny', version: '1.0.1' }]) {
      expect(refusal(() => build(manifest(['core']), [{ ...core(), ruleset }]))).toMatch(/written for (other|tiny)@1\.0\.[01], but the ruleset is tiny@1\.0\.0/);
    }
  });

  it('refuses a module document with an unknown key or another format (INV-2)', () => {
    expect(refusal(() => build(manifest(['core']), [{ ...core(), open: [] }]))).toMatch(/modules\.0\.open: unknown key "open"/);
    expect(refusal(() => build(manifest(['core']), [{ ...core(), format: 3 }]))).toMatch(/expected format 4, received format 3/);
  });

  it('refuses what a section of a module holds wrongly, at the module (INV-2)', () => {
    const bad = (body: Body) => refusal(() => build(manifest(['core']), [{ ...core(), ...body }]));
    expect(bad({ reactions: {} })).toMatch(/modules\.0\.reactions: must be array/);
    expect(bad({ kinds: { token: { fields: 'owner' } } })).toMatch(/modules\.0\.kinds\.token\.fields: must be object/);
    expect(bad({ flow: [{ teleport: 'token' }] })).toMatch(/modules\.0\.flow\.0\.teleport: unknown key "teleport"/);
  });

  it('refuses a pattern that expands to the wrong shape inside a module (INV-2)', () => {
    const odd = { format: 4, kit: { id: 'odd', version: '1.0.0' }, patterns: { p: { params: { c: {} }, emits: { kinds: { token: { checks: '${c}' } } } } } };
    const modules = [{ ...core(), uses: [{ pattern: 'p', with: { c: 5 } }] }];
    expect(refusal(() => compile({ kit: odd, base: manifest(['core']), modules }))).toMatch(/modules\.core\.kinds\.token\.checks: must be array/);
  });

  it('refuses a requires that the ruleset does not list (INV-2)', () => {
    expect(refusal(() => build(manifest(['core']), [{ ...core(), requires: ['magic'] }]))).toMatch(/requires "magic", which the ruleset does not list/);
  });

  it('refuses a circular requires with the path of the cycle (INV-2)', () => {
    const modules = [core(), mod('a', ['core', 'c']), mod('b', ['a']), mod('c', ['b'])];
    expect(refusal(() => build(manifest(['core', 'a', 'b', 'c']), modules))).toMatch(/a -> c -> b -> a/);
    expect(refusal(() => build(manifest(['core', 'a']), [core(), mod('a', ['a'])]))).toMatch(/a -> a/);
  });

  // ── Undeclared reach ──
  /** What module `a` declares, one of each thing a module can reach. */
  const owned: Body = {
    enums: { stone: ['flint'] },
    tables: { weights: { flint: 2 } },
    globals: { score: { type: 'int', default: 0 } },
    kinds: {
      rock: { fields: { heft: { type: 'int', default: 1 } } },
      token: { fields: { weight: { type: 'int', default: 1 } } },
    },
    relations: { holds: { from: 'token', to: 'rock', inverse: 'holders' } },
    signals: { thrown: { params: { at: 'token' } } },
    procedures: { toss: { do: [] } },
    intents: { throwIt: { actor: 'token', effects: [] } },
    menus: { throws: ['throwIt'] },
    reports: { sighting: { fields: { value: 'int' } } },
  };
  const effect = (...effects: unknown[]) => ({ intents: { act: { actor: 'token', effects } } });
  const reaches: [string, Body, RegExp][] = [
    // Types.
    ['a field of an enum', { kinds: { token: { fields: { stone: { type: 'stone', default: 'flint' } } } } }, /enum "stone"/],
    ['a parameter of a kind', { procedures: { p: { params: { it: 'rock' }, do: [] } } }, /kind "rock"/],
    ['a signal parameter of an enum', { signals: { s: { params: { it: 'list<stone>' } } } }, /enum "stone"/],
    ['a global of a kind', { globals: { best: { type: 'map<string,rock>', default: {} } } }, /kind "rock"/],
    ['an intent parameter of an enum', { intents: { act: { actor: 'token', params: { s: { type: 'stone', in: "['flint']" } }, effects: [] } } }, /enum "stone"/],
    // Expressions.
    ['a global', { kinds: { token: { derived: { d: { type: 'int', value: 'game.score' } } } } }, /global "score"/],
    ['a kind through all', { kinds: { token: { derived: { d: { type: 'int', value: 'all.rock.size()' } } } } }, /kind "rock"/],
    ['a table', { kinds: { token: { derived: { d: { type: 'int', value: "tables.weights['flint']" } } } } }, /table "weights"/],
    ['a field', { kinds: { token: { checks: [{ that: 'self.weight > 0', message: 'm' }] } } }, /"token\.weight"/],
    ['a field through a bound name', { kinds: { token: { derived: { d: { type: 'bool', value: 'all.token.exists(t, t.weight > 0)' } } } } }, /"token\.weight"/],
    ['a field through aware', { kinds: { token: { derived: { d: { type: 'bool', value: "aware(self, 'weight')" } } } } }, /"token\.weight"/],
    ['a relation', { kinds: { token: { derived: { d: { type: 'int', value: 'self.holds.size()' } } } } }, /"token\.holds"/],
    ['a global asked about with has', { kinds: { token: { derived: { d: { type: 'bool', value: 'has(game.score)' } } } } }, /global "score"/],
    ['a gate', { intents: { act: { actor: 'token', gate: 'tables.weights.size() > 0', effects: [] } } }, /table "weights"/],
    // Effects.
    ['a write to a global', effect({ set: { 'game.score': '1' } }), /global "score"/],
    ['a write to a field', effect({ set: { 'actor.weight': '1' } }), /"token\.weight"/],
    ['a create', effect({ create: { kind: 'rock' } }), /kind "rock"/],
    ['a created field', effect({ create: { kind: 'token', fields: { owner: "'a'", color: "'red'", weight: '1' } } }), /"token\.weight"/],
    ['a link', effect({ create: { kind: 'rock', as: 'r' } }, { link: { rel: 'holds', from: 'actor', to: 'r' } }), /relation "holds"/],
    ['a call', effect({ call: 'toss' }), /procedure "toss"/],
    ['an emit', effect({ emit: 'thrown', with: { at: 'actor' } }), /signal "thrown"/],
    ['a prompt of an intent', effect({ prompt: { agent: 'actor', offer: ['throwIt'] } }), /intent "throwIt"/],
    ['a prompt of a menu', effect({ prompt: { agent: 'actor', offer: ['throws'] } }), /menu "throws"/],
    // Reports.
    ['an observe', effect({ observe: { to: 'actor', report: 'sighting', key: "'k'", with: { value: '1' } } }), /report "sighting"/],
    ['a report read', { intents: { act: { actor: 'token', gate: 'reports.sighting.size() > 0', effects: [] } } }, /report "sighting"/],
    ['a report about a kind', { reports: { r: { fields: { value: 'int' }, subject: 'rock' } } }, /kind "rock"/],
    ['a report field of an enum', { reports: { r: { fields: { value: 'stone' } } } }, /enum "stone"/],
    // Relations.
    ['a relation to a kind', { relations: { near: { from: 'token', to: 'rock' } } }, /kind "rock"/],
    // Uses.
    ['a pattern on a kind', { uses: [{ pattern: 'pool', with: { kind: 'rock', name: 'hp', max: '3' } }] }, /kind "rock"/],
    ['a pattern that reads a global', { uses: [{ pattern: 'pool', with: { kind: 'token', name: 'hp', max: 'game.score' } }] }, /global "score"/],
    // Menus.
    ['a menu entry', { menus: { mine: ['throwIt'] } }, /intent "throwIt"/],
    ['an appended menu entry', { menus: { throws: ['bump'] } }, /menu "throws"/],
    // Reactions.
    ['a reaction to a signal', { reactions: [{ on: 'thrown', do: [] }] }, /signal "thrown"/],
    ['a reaction that reads a global', { reactions: [{ on: 'bumped', when: 'game.score > 0', do: [] }] }, /global "score"/],
    // Contributions.
    ['a field added to a kind', { kinds: { rock: { fields: { moss: { type: 'int', default: 0 } } } } }, /kind "rock"/],
    ['a value appended to an enum', { enums: { stone: ['chert'] } }, /enum "stone"/],
  ];

  it.each(reaches)('refuses undeclared reach in %s (INV-2)', (_name, body, what) => {
    const message = refused(two(owned, body));
    expect(message).toMatch(/does not require/);
    expect(message).toMatch(what);
    // The same body is accepted from a module that requires the owner.
    expect(refused([core(), mod('a', ['core'], owned), mod('b', ['core', 'a'], body)])).toBe('');
  });

  it.each([
    ['an entity', 'dyn(self).weight == 1'],
    ['the globals', 'dyn(game).score == 1'],
    ['all of a kind', 'dyn(all).token.size() == 2'],
  ])('refuses %s held where its type is lost, so that no name goes unchecked (INV-2)', (_name, value) => {
    const body = { kinds: { token: { derived: { d: { type: 'bool', value } } } } };
    expect(refused(two(owned, body))).toMatch(/type is lost/);
  });

  it('refuses reach through a module that another requires (INV-2)', () => {
    const modules = [core(), mod('a', ['core'], owned), mod('b', ['core', 'a']), mod('c', ['core', 'b'], { kinds: { token: { derived: { d: { type: 'int', value: 'game.score' } } } } })];
    expect(refusal(() => build(manifest(['core', 'a', 'b', 'c']), modules))).toMatch(/module "c" reaches global "score".*module "a".*does not require/);
  });

  it('lets the ruleset document reach every module, and every module reach it', () => {
    const base = manifest(['core', 'a'], {
      globals: { house: { type: 'int', default: 0 } },
      kinds: { token: { derived: { d: { type: 'int', value: 'self.double + game.score' } } } },
    });
    const modules = [core(), mod('a', [], { globals: { score: { type: 'int', default: 0 } }, procedures: { p: { do: [{ set: { 'game.house': '1' } }] } } })];
    expect(refusal(() => build(base, modules))).toBe('');
  });

  it('lets the ruleset document say what a kind is, and then no module may (INV-2)', () => {
    const agent = { kinds: { token: { agent: { seat: 'owner' } } } };
    const unsaid = () => { const module = core(); delete module.kinds.token.agent; return module; };
    expect(refusal(() => build(manifest(['core'], agent), [unsaid()]))).toBe('');
    expect(refusal(() => build(manifest(['core'], agent), [core()]))).toMatch(/"agent" of kind "token" is said by the ruleset document/);
  });

  it('checks what the ruleset document says of a kind as its own, whichever module names the kind', () => {
    const base = manifest(['core', 'a'], { kinds: { token: { agent: { seat: 'owner' }, visible: 'game.score == 0' } } });
    const unsaid = core();
    delete unsaid.kinds.token.agent;
    const modules = [unsaid, mod('a', ['core'], { globals: { score: { type: 'int', default: 0 } } })];
    expect(refusal(() => build(base, modules))).toBe('');
  });

  // ── Overwriting ──
  const overwrites: [string, Body, RegExp][] = [
    ['field', { kinds: { token: { fields: { value: { type: 'int', default: 9 } } } } }, /field "token\.value"/],
    ['derived value', { kinds: { token: { derived: { double: { type: 'int', value: '0' } } } } }, /derived value "token\.double"/],
    ['procedure', { procedures: { toss: { do: [] } } }, /procedure "toss"/],
    ['intent', { intents: { bump: { actor: 'token', effects: [] } } }, /intent "bump"/],
    ['report', { reports: { sighting: { fields: { value: 'int' } } } }, /report "sighting"/],
    ['global', { globals: { turns: { type: 'int', default: 0 } } }, /global "turns"/],
    ['table', { tables: { weights: { flint: 3 } } }, /table "weights"/],
    ['signal', { signals: { bumped: { params: { token: 'token' } } } }, /signal "bumped"/],
    ['relation', { relations: { holds: { from: 'token', to: 'rock' } } }, /relation "holds"/],
    ['kind property', { kinds: { token: { public: true } } }, /public.*kind "token"/],
  ];

  it.each(overwrites)('refuses a module that declares another module\'s %s (INV-2)', (_name, body, what) => {
    const modules = [core(), mod('a', ['core'], owned), mod('b', ['core', 'a'], body)];
    const message = refused(modules);
    expect(message).toMatch(what);
    expect(message).toMatch(/modules\.b\./);
  });

  it.each([
    ['space', { space: { grid: 'square', width: 2, height: 2 } }],
    ['flow', { flow: [] }],
    ['seats', { seats: ['a', 'b'] }],
  ] as [string, Body][])('refuses %s declared by more than one document (INV-2)', (section, body) => {
    const clash = new RegExp(`"${section}" is declared by`);
    const without = () => { const { flow: _flow, ...rest } = core(); return rest; };
    expect(refused([without(), mod('a', [], body), mod('b', [], body)])).toMatch(clash);
    expect(refusal(() => build(manifest(['core', 'a'], body), [without(), mod('a', [], body)]))).toMatch(clash);
  });
});

// ── On disk and in the package ─────────────────────────────────────────────

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length > 0) rmSync(dirs.pop()!, { recursive: true, force: true });
});

/** A ruleset directory: `tiny` as a manifest and modules. */
const project = (modules: Record<string, unknown>, listed = ['core']): string => {
  const dir = mkdtempSync(join(tmpdir(), 'core-modules-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'ruleset.yaml'), stringify(manifest(listed)), 'utf8');
  mkdirSync(join(dir, 'modules'));
  for (const [name, doc] of Object.entries(modules)) writeFileSync(join(dir, 'modules', `${name}.yaml`), stringify(doc), 'utf8');
  mkdirSync(join(dir, 'scenarios'));
  writeFileSync(join(dir, 'scenarios', 'pair.yaml'), stringify(tinyScenario()), 'utf8');
  return dir;
};

describe('modules on disk', () => {
  const draft = mod('draft', ['core'], { globals: { later: { type: 'int', default: 0 } } });

  it('reads every file in modules/, and loads the ones the ruleset lists', () => {
    const dir = project({ core: core(), draft });
    expect(Object.keys(readProject(dir).modules)).toEqual(['core', 'draft']);
    const { registry, scenarios } = loadProject(dir);
    expect([...registry.globals.keys()]).toEqual(['turns']);
    expect(Object.keys(scenarios)).toEqual(['pair']);
  });

  it('refuses a listed module with no file (INV-2)', () => {
    expect(refusal(() => loadProject(project({ core: core() }, ['core', 'gone'])))).toMatch(/module "gone" is listed but was not given/);
  });

  it('gives a ruleset without modules no modules', () => {
    expect(readProject(join(RULESETS, 'checkers')).modules).toEqual({});
  });

  it('check compiles a modular ruleset', () => {
    const docs = readProject(project({ core: core(), draft }));
    expect(compileDocs(docs).id).toBe('tiny');
  });
});

describe('the schema of a module document', () => {
  it('is one of the schemas core ships', () => {
    expect(schemas.module).toBeDefined();
    expect(validators.module(core())).toBe(true);
    expect(validators.module({ ...core(), module: {} })).toBe(false);
  });
});

describe('the paths a module declares', () => {
  const calls = [
    "size(reachable('walk', cell(0, 0), 5)) > 0",
    "pathCost('walk', cell(0, 0), cell(1, 0)) > 0",
    "size(pathCells('walk', cell(0, 0), cell(1, 0))) > 0",
  ];
  const ground = mod('ground', [], { space: { grid: 'square', width: 4, height: 4, paths: { walk: { cost: '1' } } } });
  const peer = (requires: string[], value: string) => () => build(
    manifest(['ground', 'peer']),
    [ground, mod('peer', requires, { functions: { near: { type: 'bool', value } } })],
  );

  it.each(calls)('are reached only by a module that requires it: %s (INV-2)', (value) => {
    expect(refusal(peer(['ground'], value))).toBe('');
    expect(refusal(peer([], value))).toMatch(/module "peer" reaches path "walk", which module "ground" declares/);
  });
});
