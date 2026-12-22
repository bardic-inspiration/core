// The staged format 4 path: what it compiles, and that it refuses each kind of
// fault at the key it is about, while the public path stays on format 3.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv } from 'ajv';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';
import { compile, compileBehaviors, CompileError, FORMAT_VERSION, loadMap, loadScenario } from '../src/index.ts';
import { compileFormat4, type EffectDoc4, type RulesetDoc4, type ScenarioDoc4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { readProject } from '../src/node.ts';
import { schemas, stagedSchemas, type DocumentType } from '../src/schemas.ts';
import * as standalone from '../src/validators4.ts';
import { buildPackage } from '../scripts/build.ts';
import { checkValidatorsFresh, generateValidators, STAGED_VALIDATORS_FILE } from '../scripts/validators.ts';
import { tiny, tiny4, tinyBehaviors, tinyScenario } from './helpers.ts';

const at4 = (doc: any): any => ({ ...structuredClone(doc), format: 4 });
const kit4 = at4(standardKit);

/** A ruleset that uses every declaration format 4 adds. */
const ruleset = (): any => ({
  ...tiny4(),
  open: ['reports.+', 'reports.shot.fields.+', 'enums.+'],
  space: {
    grid: 'square', width: 3, height: 3,
    layers: {
      terrain: { type: 'string', default: 'open', mutable: true, public: true },
      trap: { type: 'bool', default: false },
      fog: { type: 'bool', default: false, public: false },
    },
  },
  reports: {
    shot: { fields: { square: 'string', hit: 'bool' } },
    contact: { subject: 'token', fields: { description: 'string' } },
    moves: { recall: false, fields: { n: 'int', x: 'number', hue: 'color', at: 'cell', path: 'list<cell>', hues: 'list<color>' } },
  },
});
const extension = (body: object): any => ({
  format: 4, extension: { id: 'extra', version: '1.0.0' }, extends: { id: 'tiny', version: '1.0.0' }, ...body,
});
const map = (): any => ({
  format: 4, map: { id: 'yard' }, ruleset: { id: 'tiny', version: '1.0.0' },
  legend: { '.': {}, '^': { trap: true } }, rows: ['...', '.^.', '...'],
});
const scenario = (): any => ({ ...at4(tinyScenario()), map: 'yard' });

const compile4 = (base: unknown = ruleset(), extensions: unknown[] = [], kit: unknown = kit4) => compileFormat4({ kit, base, extensions });

/** Every issue of a refusal as `code path`, sorted; fails when nothing is refused. */
function refused(run: () => unknown): string[] {
  return issuesOf(run).map((issue) => `${issue.code} ${issue.path}`).sort();
}
function issuesOf(run: () => unknown): core.CompileIssue[] {
  try {
    run();
  } catch (error) {
    if (error instanceof CompileError) return error.issues;
    throw error;
  }
  throw new Error('expected a CompileError');
}

describe('a format 4 project', () => {
  it('compiles a ruleset, extension, kit, behavior set, map, and scenario', () => {
    const registry = compile4(ruleset(), [extension({ reports: { alarm: { fields: { loud: 'bool' } }, shot: { fields: { range: 'int' } } } })]);
    expect([...registry.reports.keys()]).toEqual(['shot', 'contact', 'moves', 'alarm']);
    expect([...registry.reports.get('shot')!.fields.keys()]).toEqual(['square', 'hit', 'range']);
    expect(compileBehaviors(registry, at4(tinyBehaviors())).byName.has('eager')).toBe(true);
    expect(loadMap(registry, map()).cells).toHaveLength(1);
    expect(loadScenario(registry, scenario(), { maps: { yard: map() } }).map?.id).toBe('yard');
  });

  it('compiles each report declaration to its typed fields, subject, and recall', () => {
    const { reports } = compile4();
    expect(reports.get('shot')).toEqual({ name: 'shot', fields: new Map([['square', { k: 'string' }], ['hit', { k: 'bool' }]]), recall: true });
    expect(reports.get('contact')).toMatchObject({ subject: 'token', recall: true });
    expect(reports.get('moves')!.recall).toBe(false);
    expect(reports.get('moves')!.fields.get('path')).toEqual({ k: 'list', of: { k: 'cell' } });
  });

  it('says of every cell layer whether it is public, private when left out', () => {
    const { cellLayers } = compile4();
    expect([...cellLayers.values()].map((layer) => [layer.name, layer.public])).toEqual([['terrain', true], ['trap', false], ['fog', false]]);
  });

  it('expands a report declared by a kit pattern', () => {
    const kit = { format: 4, kit: { id: 'k', version: '1.0.0' }, patterns: {
      sighting: { params: { of: {} }, emits: { reports: { '${of}Seen': { subject: '${of}', fields: { near: 'bool' } } } } },
    } };
    const registry = compile4({ ...ruleset(), uses: [{ pattern: 'sighting', with: { of: 'token' } }] }, [], kit);
    expect(registry.reports.get('tokenSeen')).toMatchObject({ subject: 'token' });
  });

  const shipped = ['checkers', 'holdem', 'dnd-5e-2024-slice'].map((name) => ({ name, docs: readProject(fileURLToPath(new URL(`../rulesets/${name}`, import.meta.url))) }));

  it.each(shipped)('refuses $name only where an offer reads more than the agent\'s evidence', ({ docs }) => {
    // A format 3 ruleset's gates and domains read the whole world, and its intents name no actor. Each fault is one of those, none a retired key.
    const issues = issuesOf(() => compileFormat4({ kit: kit4, base: at4(docs.ruleset), extensions: Object.values(docs.extensions).map(at4) }));
    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) expect(issue.message).toMatch(/outside the agent's evidence|not a public parameter|private|bound in effects only|missing key "actor"|a parameter holds/);
  });

  it.each(shipped)('reads the maps, scenarios and behavior sets of $name once they say format 4', ({ docs }) => {
    // Maps and scenarios depend on the kinds and the space alone, so a ruleset with no offers can load them.
    const quiet = (doc: any): any => ({ ...at4(doc), intents: {}, procedures: {}, reactions: [], menus: {}, flow: [] });
    const registry = compileFormat4({ kit: kit4, base: quiet(docs.ruleset), extensions: Object.values(docs.extensions).map((doc) => {
      const { intents: _intents, procedures: _procedures, reactions: _reactions, menus: _menus, flow: _flow, ...rest } = at4(doc);
      return rest;
    }) });
    const maps = Object.fromEntries(Object.values(docs.maps).map((doc: any) => [doc.map.id, at4(doc)]));
    for (const doc of Object.values(maps)) loadMap(registry, doc);
    const scenarios = Object.values(docs.scenarios);
    expect(scenarios.length).toBeGreaterThan(0);
    for (const doc of scenarios) loadScenario(registry, at4(doc), { maps });
    // A behavior set's scores read the world too, so it is held to the format 4 schema here.
    const behaviors = Object.values(docs.behaviors);
    expect(behaviors.length).toBeGreaterThan(0);
    for (const doc of behaviors) expect(standalone.behaviorSet(at4(doc))).toBe(true);
  });
});

describe('format numbers', () => {
  const registry = compile4();
  const cases: [string, string, (format: unknown) => unknown][] = [
    ['ruleset', 'ruleset', (format) => compile4({ ...ruleset(), format })],
    ['extension', 'extensions.0', (format) => compile4(ruleset(), [{ ...extension({}), format }])],
    ['kit', 'kit', (format) => compile4(ruleset(), [], { ...kit4, format })],
    ['behavior set', 'behaviors.0', (format) => compileBehaviors(registry, { ...tinyBehaviors(), format })],
    ['map', 'map', (format) => loadMap(registry, { ...map(), format })],
    ['scenario', 'scenario', (format) => loadScenario(registry, { ...scenario(), format })],
  ];
  it.each(cases)('refuses a %s of any other number, naming both versions', (_name, prefix, run) => {
    for (const format of [3, 5, 4.5]) {
      expect(issuesOf(() => run(format))).toEqual([{ code: 'format', path: `${prefix}.format`, message: `expected format 4, received format ${format}` }]);
    }
    expect(issuesOf(() => run('4'))).toEqual([{ code: 'schema', path: `${prefix}.format`, message: 'must be 4' }]);
    expect(refused(() => run(undefined))).toEqual([`schema ${prefix}.format`]);
  });

  it('refuses the number before it resolves a name', () => {
    const doc = ruleset();
    doc.format = 3;
    doc.kinds.token.fields.value = 'integer';
    doc.rules = {};
    expect(refused(() => compile4(doc))).toEqual(['format ruleset.format']);
  });
});

describe('faults in a ruleset', () => {
  const faults: [string, (doc: any) => void, string[]][] = [
    ['a missing key', (d) => { delete d.reports.shot.fields; }, ['schema ruleset.reports.shot.fields']],
    ['a missing key in the header', (d) => { delete d.ruleset.version; }, ['schema ruleset.ruleset.version']],
    ['a missing key in an effect', (d) => { delete d.flow[0].do; }, ['schema ruleset.flow.0.do']],
    ['a missing key deep in nested effects', (d) => { delete d.flow[0].do[0].do[0].prompt.offer; }, ['schema ruleset.flow.0.do.0.do.0.prompt.offer']],
    ['an unknown key', (d) => { d.reports.shot.visible = true; }, ['schema ruleset.reports.shot.visible']],
    ['an unknown key in a field', (d) => { d.kinds.token.fields.value.max = 3; }, ['schema ruleset.kinds.token.fields.value.max']],
    ['an unknown effect', (d) => { d.flow.push({ teleport: 'token' }); }, ['schema ruleset.flow.1.teleport']],
    ['an effect with no head', (d) => { d.flow.push({ do: [] }); }, ['schema ruleset.flow.1']],
    ['an effect with two heads', (d) => { d.flow.push({ let: { a: 1 }, destroy: 'a' }); }, ['schema ruleset.flow.1.destroy', 'schema ruleset.flow.1.let']],
    ['the retired checkpoint effect', (d) => { d.flow[0].do.push({ checkpoint: true }); }, ['schema ruleset.flow.0.do.1.checkpoint']],
    ['a report name that is not a name', (d) => { d.reports['Shot fired'] = { fields: {} }; }, ['schema ruleset.reports.Shot fired']],
    ['recall: true', (d) => { d.reports.shot.recall = true; }, ['schema ruleset.reports.shot.recall']],
    ['public that is not a bool', (d) => { d.space.layers.trap.public = 'yes'; }, ['schema ruleset.space.layers.trap.public']],
    ['an unknown field type', (d) => { d.reports.shot.fields.hit = 'boolean'; }, ['unknown ruleset.reports.shot.fields.hit']],
    ['a list of an unknown type', (d) => { d.reports.shot.fields.hit = 'list<boolean>'; }, ['unknown ruleset.reports.shot.fields.hit']],
    ['an entity handle in a report', (d) => { d.reports.shot.fields.hit = 'token'; }, ['type ruleset.reports.shot.fields.hit']],
    ['a list of entity handles', (d) => { d.reports.shot.fields.hit = 'list<token>'; }, ['type ruleset.reports.shot.fields.hit']],
    ['a seat in a report', (d) => { d.reports.shot.fields.hit = 'seat'; }, ['type ruleset.reports.shot.fields.hit']],
    ['a list of seats', (d) => { d.reports.shot.fields.hit = 'list<seat>'; }, ['type ruleset.reports.shot.fields.hit']],
    ['a map in a report', (d) => { d.reports.shot.fields.hit = 'map<color,int>'; }, ['type ruleset.reports.shot.fields.hit']],
    ['a list of lists', (d) => { d.reports.shot.fields.hit = 'list<list<int>>'; }, ['type ruleset.reports.shot.fields.hit']],
    ['a subject of an unknown kind', (d) => { d.reports.contact.subject = 'coin'; }, ['unknown ruleset.reports.contact.subject']],
    ['a name declared as a kind and an enum', (d) => { d.kinds.color = {}; }, ['duplicate ruleset.kinds.color']],
  ];
  it.each(faults)('refuses %s at its path', (_name, breakIt, expected) => {
    const doc = ruleset();
    breakIt(doc);
    expect([...new Set(refused(() => compile4(doc)))]).toEqual(expected);
  });

  it('says a retired key is retired, only where format 3 has it', () => {
    const doc = ruleset();
    doc.flow.push({ checkpoint: 'round' });
    doc.checkpoint = true;
    const messages = Object.fromEntries(issuesOf(() => compile4(doc)).map((issue) => [issue.path, issue.message]));
    expect(messages).toEqual({
      'ruleset.flow.1.checkpoint': '"checkpoint" is a format 3 key that format 4 retires',
      'ruleset.checkpoint': 'unknown key "checkpoint"',
    });
  });

  it('refuses a report that a pattern and the ruleset declare differently', () => {
    const kit = { format: 4, kit: { id: 'k', version: '1.0.0' }, patterns: {
      shots: { params: {}, emits: { reports: { shot: { fields: { hit: 'int' } } } } },
    } };
    expect(refused(() => compile4({ ...ruleset(), uses: [{ pattern: 'shots' }] }, [], kit))).toEqual(['duplicate ruleset.reports.shot.fields.hit']);
  });
});

describe('faults across layers', () => {
  it('refuses an extension that reaches past what the base opens', () => {
    const reach = extension({ reports: { contact: { fields: { name: 'string' } }, shot: { fields: { hit: 'int' } } }, space: { layers: { trap: { public: true } } } });
    expect(refused(() => compile4(ruleset(), [reach]))).toEqual([
      'closed extensions.0.reports.contact.fields.name', 'closed extensions.0.reports.shot.fields.hit', 'closed extensions.0.space.layers.trap.public',
    ]);
  });

  it('refuses a retired key an extension adds', () => {
    const doc = { ...ruleset(), open: ['flow.+'] };
    expect(refused(() => compile4(doc, [extension({ flow: [{ checkpoint: true }] })]))).toEqual(['schema ruleset.flow.1.checkpoint']);
  });
});

describe('independent faults', () => {
  it('reports structural faults of every document together, shallow and deep', () => {
    const doc = ruleset();
    doc.rules = {};
    delete doc.reports.shot.fields;
    doc.flow[0].do.push({ checkpoint: true });
    expect(refused(() => compile4(doc, [{ ...extension({}), mystery: 1 }, { ...extension({}), format: 3 }], { ...kit4, extra: true }))).toEqual([
      'format extensions.1.format', 'schema extensions.0.mystery', 'schema kit.extra',
      'schema ruleset.flow.0.do.1.checkpoint', 'schema ruleset.reports.shot.fields', 'schema ruleset.rules',
    ]);
  });

  it('reports unresolved names in reports beside those in the rest of the ruleset', () => {
    const doc = ruleset();
    doc.reports.shot.fields.hit = 'seat';
    doc.reports.contact.subject = 'coin';
    doc.intents.bump.gate = 'token.valeu < 3';
    expect(refused(() => compile4(doc))).toEqual([
      'type ruleset.reports.shot.fields.hit', 'unknown ruleset.intents.bump.gate.0', 'unknown ruleset.reports.contact.subject',
    ]);
  });
});

describe('faults in the documents a registry reads', () => {
  const registry = compile4();

  it('refuses the retired scenario keys together', () => {
    const doc = scenario();
    doc.end[0].immediate = true;
    doc.limits = { maxDecisions: 5, maxCheckpoints: 3 };
    const issues = issuesOf(() => loadScenario(registry, doc));
    expect(issues.map((issue) => issue.path).sort()).toEqual(['scenario.end.0.immediate', 'scenario.limits.maxCheckpoints']);
    for (const issue of issues) expect(issue.message).toMatch(/format 4 retires/);
  });

  it('refuses an end condition at a label nothing schedules', () => {
    const doc = scenario();
    doc.end[0].at = 'round';
    expect(issuesOf(() => loadScenario(registry, doc, { maps: { yard: map() } })))
      .toEqual([{ code: 'unknown', path: 'scenario.end.0.at', message: 'unknown schedule label "round"' }]);
  });

  it('refuses unknown keys and names in a map and a behavior set', () => {
    expect(refused(() => loadMap(registry, { ...map(), board: 1 }))).toEqual(['schema map.board']);
    expect(refused(() => loadMap(registry, { ...map(), legend: { '.': {}, '^': { lava: true } } }))).toEqual(['unknown map.legend.^.lava']);
    expect(refused(() => compileBehaviors(registry, at4(tinyBehaviors({ eager: { scores: { jump: 1 }, moods: {} } }))))).toEqual(['schema behaviors.0.behaviors.eager.moods']);
    expect(refused(() => compileBehaviors(registry, at4(tinyBehaviors({ eager: { scores: { jump: 1 } } }))))).toEqual(['unknown behaviors.eager.scores.jump']);
  });
});

describe('types, schemas, and generated validators', () => {
  it('types what the schemas accept, and refuses the retired keys', () => {
    const base = {
      format: 4, ruleset: { id: 'typed', version: '1.0.0' },
      kinds: { token: { fields: { value: 'int' } } },
      reports: { seen: { subject: 'token', recall: false, fields: { value: 'int' } } },
      space: { grid: 'square', layers: { trap: { type: 'bool', default: false, public: true } } },
      flow: [{ if: 'true', then: [{ let: { a: 1 } }] }],
    } satisfies RulesetDoc4;
    expect(() => compile4(base)).not.toThrow();
    // @ts-expect-error a retired effect, nested
    const effect: EffectDoc4 = { if: 'true', then: [{ checkpoint: true }] };
    // @ts-expect-error a retired key
    const end: ScenarioDoc4['end'] = [{ when: 'true', immediate: true, outcome: {} }];
    // @ts-expect-error a retired key
    const limits: ScenarioDoc4['limits'] = { maxCheckpoints: 1 };
    expect([effect, end, limits]).toHaveLength(3);
  });

  it('commits validators that match the staged schemas', () => {
    expect(checkValidatorsFresh(STAGED_VALIDATORS_FILE, stagedSchemas)).toBeNull();
    expect(readFileSync(STAGED_VALIDATORS_FILE, 'utf8')).toBe(generateValidators(stagedSchemas));
  });

  it('accepts and refuses the same documents as runtime Ajv, and as format 3 but for the format', () => {
    const ajv = new Ajv({ allErrors: true, allowUnionTypes: true, strict: false });
    const docs: Record<DocumentType, any[]> = {
      ruleset: [
        tiny(), { ...tiny(), rules: 1 }, { ...tiny(), flow: 3 }, { format: 3 },
        ...[
          {}, 'done', { done: true }, { done: false }, { let: { a: 1 } }, { let: {}, roll: { as: 'n', d: 6 } }, { set: {} }, { set: { 'a.b': 1 } },
          { at: 'c', set: { trap: true } }, { at: 'c', set: { 'a.b': 1 } }, { at: 'c' }, { if: 'a' }, { if: 'a', then: [], else: [] }, { while: 'a', then: [] },
          { each: 'a', in: 'b', do: [{ nope: 1 }] }, { emit: 'a.b', with: { c: [] } }, { call: 'f', as: { a: 'b' } }, { prompt: { agent: 'a', offer: [] } },
        ].map((effect) => ({ ...tiny(), flow: [effect] })),
        ...['int', 3, { type: 'int' }, { default: 1 }, { type: 'int', visible: { token: 'a' } }, { type: 'int', visible: [] }]
          .map((field) => ({ ...tiny(), globals: { x: field } })),
        ...['true', true, ['a', 1], [[]], {}].map((gate) => ({ ...tiny(), intents: { go: { gate, params: { p: { type: 'int' }, q: 'int' }, effects: [] } } })),
      ],
      extension: [{ ...extension({}), format: 3 }, { ...extension({ enums: 1 }), format: 3 }],
      kit: [standardKit, { ...standardKit, patterns: { a: {} } }],
      behaviorSet: [tinyBehaviors(), tinyBehaviors({ bad: { nope: 1 } })],
      map: [{ ...map(), format: 3 }, { ...map(), format: 3, rows: [''] }],
      scenario: [tinyScenario(), { ...tinyScenario(), seats: {} }, { ...tinyScenario(), limits: { maxDecisions: 0 } }],
    };
    for (const [type, list] of Object.entries(docs) as [DocumentType, any[]][]) {
      const generated = (standalone as unknown as Record<DocumentType, (doc: unknown) => boolean>)[type];
      const [now, next] = [ajv.compile(schemas[type]), ajv.compile(stagedSchemas[type])];
      // Format 4 alone requires every intent to name its actor, so a document is given one before it is compared.
      const acted = (doc: any): any => ({ ...at4(doc), ...(doc.intents && typeof doc.intents === 'object' && !Array.isArray(doc.intents)
        ? { intents: Object.fromEntries(Object.entries(doc.intents).map(([key, intent]: [string, any]) => [key, intent && typeof intent === 'object' && !Array.isArray(intent) ? { actor: 'token', ...intent } : intent])) }
        : {}) });
      const verdicts = list.map((doc) => {
        const verdict = generated(acted(doc));
        expect(verdict, JSON.stringify(doc)).toBe(next(acted(doc)));
        expect(verdict, JSON.stringify(doc)).toBe(now(doc));
        return verdict;
      });
      expect(new Set(verdicts), type).toEqual(new Set([true, false]));
    }
  });
});

describe('the public path', () => {
  it('stays on format 3, refusing format 4 and its keys', () => {
    expect(FORMAT_VERSION).toBe(3);
    expect(refused(() => compile({ base: tiny4() }))).toEqual(['format ruleset.format']);
    expect(refused(() => compile({ base: { ...tiny(), reports: {} } }))).toEqual(['schema ruleset']);
    expect(Object.keys(core)).not.toContain('compileFormat4');
    expect(Object.values(schemas).every((schema) => (schema.properties as any).format.const === 3)).toBe(true);
  });

  it('leaves the format 4 path out of the browser bundle and the package', async () => {
    const result = await build({
      entryPoints: [fileURLToPath(new URL('../src/index.ts', import.meta.url))],
      bundle: true, format: 'esm', platform: 'browser', write: false, metafile: true, logLevel: 'silent',
    });
    expect(Object.keys(result.metafile.inputs).filter((file) => /(format|validators)4/.test(file))).toEqual([]);
    const out = mkdtempSync(join(tmpdir(), 'core-format4-'));
    try {
      const { distDir } = buildPackage(out);
      expect(() => readFileSync(join(distDir, 'format4.js'))).toThrow(/ENOENT/);
      expect(() => readFileSync(join(distDir, 'validators4.js'))).toThrow(/ENOENT/);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
