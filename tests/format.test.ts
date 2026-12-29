// The format: what a project of documents compiles to, and that each kind of fault is refused at the key it is about.

import { fileURLToPath } from 'node:url';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import * as core from '../src/index.ts';
import { compile, compileBehaviors, CompileError, FORMAT_VERSION, loadMap, loadScenario, type BehaviorDoc, type EffectDoc, type RulesetDoc, type ScenarioDoc } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { readProject } from '../src/node.ts';
import { schemas, type DocumentType } from '../src/schemas.ts';
import * as standalone from '../src/validators.ts';
import { checkValidatorsFresh, SRC_DIR } from '../scripts/validators.ts';
import { tiny, tinyBehaviors, tinyScenario } from './helpers.ts';


/** A ruleset with cell layers and reports. */
const ruleset = (): any => ({
  ...tiny(),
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
  format: 5, extension: { id: 'extra', version: '1.0.0' }, extends: { id: 'tiny', version: '1.0.0' }, ...body,
});
const map = (): any => ({
  format: 5, map: { id: 'yard' }, ruleset: { id: 'tiny', version: '1.0.0' },
  legend: { '.': {}, '^': { trap: true } }, rows: ['...', '.^.', '...'],
});
const scenario = (): any => ({ ...structuredClone(tinyScenario()), map: 'yard' });

const compileDoc = (base: unknown = ruleset(), extensions: unknown[] = [], kit: unknown = standardKit) => compile({ kit, base, extensions });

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

describe('a format 5 project', () => {
  it('compiles a ruleset, extension, kit, behavior set, map, and scenario', () => {
    const registry = compileDoc(ruleset(), [extension({ reports: { alarm: { fields: { loud: 'bool' } }, shot: { fields: { range: 'int' } } } })]);
    expect([...registry.reports.keys()]).toEqual(['shot', 'contact', 'moves', 'alarm']);
    expect([...registry.reports.get('shot')!.fields.keys()]).toEqual(['square', 'hit', 'range']);
    expect(compileBehaviors(registry, structuredClone(tinyBehaviors())).byName.has('eager')).toBe(true);
    expect(loadMap(registry, map()).cells).toHaveLength(1);
    expect(loadScenario(registry, scenario(), { maps: { yard: map() } }).map?.id).toBe('yard');
  });

  it('compiles each report declaration to its typed fields, subject, and recall', () => {
    const { reports } = compileDoc();
    expect(reports.get('shot')).toEqual({ name: 'shot', fields: new Map([['square', { k: 'string' }], ['hit', { k: 'bool' }]]), recall: true });
    expect(reports.get('contact')).toMatchObject({ subject: 'token', recall: true });
    expect(reports.get('moves')!.recall).toBe(false);
    expect(reports.get('moves')!.fields.get('path')).toEqual({ k: 'list', of: { k: 'cell' } });
  });

  it('says of every cell layer whether it is public, private when left out', () => {
    const { cellLayers } = compileDoc();
    expect([...cellLayers.values()].map((layer) => [layer.name, layer.public])).toEqual([['terrain', true], ['trap', false], ['fog', false]]);
  });

  it('expands a report declared by a kit pattern', () => {
    const kit = { format: 5, kit: { id: 'k', version: '1.0.0' }, patterns: {
      sighting: { params: { of: {} }, emits: { reports: { '${of}Seen': { subject: '${of}', fields: { near: 'bool' } } } } },
    } };
    const registry = compileDoc({ ...ruleset(), uses: [{ pattern: 'sighting', with: { of: 'token' } }] }, [], kit);
    expect(registry.reports.get('tokenSeen')).toMatchObject({ subject: 'token' });
  });
});

describe('format numbers', () => {
  const registry = compileDoc();
  const cases: [string, string, (format: unknown) => unknown][] = [
    ['ruleset', 'ruleset', (format) => compileDoc({ ...ruleset(), format })],
    ['extension', 'extensions.0', (format) => compileDoc(ruleset(), [{ ...extension({}), format }])],
    ['kit', 'kit', (format) => compileDoc(ruleset(), [], { ...standardKit, format })],
    ['behavior set', 'behaviors.0', (format) => compileBehaviors(registry, { ...tinyBehaviors(), format })],
    ['map', 'map', (format) => loadMap(registry, { ...map(), format })],
    ['scenario', 'scenario', (format) => loadScenario(registry, { ...scenario(), format })],
  ];
  it.each(cases)('refuses a %s of any other number, naming both versions', (_name, prefix, run) => {
    for (const format of [3, 4, 6, 4.5]) {
      expect(issuesOf(() => run(format))).toEqual([{ code: 'format', path: `${prefix}.format`, message: `expected format 5, received format ${format}` }]);
    }
    expect(issuesOf(() => run('5'))).toEqual([{ code: 'schema', path: `${prefix}.format`, message: 'must be 5' }]);
    expect(refused(() => run(undefined))).toEqual([`schema ${prefix}.format`]);
  });

  it('refuses the number before it resolves a name', () => {
    const doc = ruleset();
    doc.format = 3;
    doc.kinds.token.fields.value = 'integer';
    doc.rules = {};
    expect(refused(() => compileDoc(doc))).toEqual(['format ruleset.format']);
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
    expect([...new Set(refused(() => compileDoc(doc)))]).toEqual(expected);
  });

  it('says a retired key is retired, only where format 3 has it', () => {
    const doc = ruleset();
    doc.flow.push({ checkpoint: 'round' });
    doc.checkpoint = true;
    const messages = Object.fromEntries(issuesOf(() => compileDoc(doc)).map((issue) => [issue.path, issue.message]));
    expect(messages).toEqual({
      'ruleset.flow.1.checkpoint': '"checkpoint" is a format 3 key that format 5 retires',
      'ruleset.checkpoint': 'unknown key "checkpoint"',
    });
  });

  it('refuses a report that a pattern and the ruleset declare differently', () => {
    const kit = { format: 5, kit: { id: 'k', version: '1.0.0' }, patterns: {
      shots: { params: {}, emits: { reports: { shot: { fields: { hit: 'int' } } } } },
    } };
    expect(refused(() => compileDoc({ ...ruleset(), uses: [{ pattern: 'shots' }] }, [], kit))).toEqual(['duplicate ruleset.reports.shot.fields.hit']);
  });
});

describe('faults across layers', () => {
  it('refuses an extension that reaches past what the base opens', () => {
    const reach = extension({ reports: { contact: { fields: { name: 'string' } }, shot: { fields: { hit: 'int' } } }, space: { layers: { trap: { public: true } } } });
    expect(refused(() => compileDoc(ruleset(), [reach]))).toEqual([
      'closed extensions.0.reports.contact.fields.name', 'closed extensions.0.reports.shot.fields.hit', 'closed extensions.0.space.layers.trap.public',
    ]);
  });

  it('refuses a retired key an extension adds', () => {
    const doc = { ...ruleset(), open: ['flow.+'] };
    expect(refused(() => compileDoc(doc, [extension({ flow: [{ checkpoint: true }] })]))).toEqual(['schema ruleset.flow.1.checkpoint']);
  });
});

describe('independent faults', () => {
  it('reports structural faults of every document together, shallow and deep', () => {
    const doc = ruleset();
    doc.rules = {};
    delete doc.reports.shot.fields;
    doc.flow[0].do.push({ checkpoint: true });
    expect(refused(() => compileDoc(doc, [{ ...extension({}), mystery: 1 }, { ...extension({}), format: 3 }], { ...standardKit, extra: true }))).toEqual([
      'format extensions.1.format', 'schema extensions.0.mystery', 'schema kit.extra',
      'schema ruleset.flow.0.do.1.checkpoint', 'schema ruleset.reports.shot.fields', 'schema ruleset.rules',
    ]);
  });

  it('reports unresolved names in reports beside those in the rest of the ruleset', () => {
    const doc = ruleset();
    doc.reports.shot.fields.hit = 'seat';
    doc.reports.contact.subject = 'coin';
    doc.intents.bump.gate = 'token.valeu < 3';
    expect(refused(() => compileDoc(doc))).toEqual([
      'type ruleset.reports.shot.fields.hit', 'unknown ruleset.intents.bump.gate.0', 'unknown ruleset.reports.contact.subject',
    ]);
  });
});

describe('faults in the documents a registry reads', () => {
  const registry = compileDoc();

  it('refuses the retired scenario keys together', () => {
    const doc = scenario();
    doc.end[0].immediate = true;
    doc.limits = { maxDecisions: 5, maxCheckpoints: 3 };
    const issues = issuesOf(() => loadScenario(registry, doc));
    expect(issues.map((issue) => issue.path).sort()).toEqual(['scenario.end.0.immediate', 'scenario.limits.maxCheckpoints']);
    for (const issue of issues) expect(issue.message).toMatch(/format 5 retires/);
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
    expect(refused(() => compileBehaviors(registry, structuredClone(tinyBehaviors({ eager: { intents: { jump: 1 }, moods: {} } }))))).toEqual(['schema behaviors.0.behaviors.eager.moods']);
    expect(refused(() => compileBehaviors(registry, structuredClone(tinyBehaviors({ eager: { intents: { jump: 1 } } }))))).toEqual(['unknown behaviors.eager.intents.jump']);
  });
});

describe('types, schemas, and generated validators', () => {
  it('types what the schemas accept, and refuses the retired keys', () => {
    const base = {
      format: 5, ruleset: { id: 'typed', version: '1.0.0' },
      kinds: { token: { fields: { value: 'int' } } },
      reports: { seen: { subject: 'token', recall: false, fields: { value: 'int' } } },
      space: { grid: 'square', layers: { trap: { type: 'bool', default: false, public: true } } },
      flow: [{ if: 'true', then: [{ let: { a: 1 } }] }],
    } satisfies RulesetDoc;
    expect(() => compileDoc(base)).not.toThrow();
    // @ts-expect-error a retired effect, nested
    const effect: EffectDoc = { if: 'true', then: [{ checkpoint: true }] };
    // @ts-expect-error a retired key
    const end: ScenarioDoc['end'] = [{ when: 'true', immediate: true, outcome: {} }];
    // @ts-expect-error a retired key
    const limits: ScenarioDoc['limits'] = { maxCheckpoints: 1 };
    // @ts-expect-error a behavior declares its expressions under intents
    const behavior: BehaviorDoc = { scores: { bump: 1 } };
    expect([effect, end, limits, behavior]).toHaveLength(4);
  });

  it('commits validators that match the schemas', () => {
    expect(checkValidatorsFresh(SRC_DIR, schemas)).toBeNull();
  });

  it('accepts and refuses the same documents as runtime Ajv', () => {
    const ajv = new Ajv({ allErrors: true, allowUnionTypes: true, strict: false });
    const content = { format: 5, content: { id: 'c', version: '1.0.0' }, ruleset: { id: 'tiny', version: '1.0.0' }, entries: { a: { kind: 'token' } } };
    const exported = {
      format: 5, export: { ruleset: { id: 'tiny', version: '1.0.0' }, extensions: [] }, entities: [{ id: 'a', kind: 'token', fields: {} }], links: [], build: { steps: [] },
    };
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
      module: [
        { format: 5, module: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, flow: [{ done: true }] },
        { format: 5, module: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, open: [] },
      ],
      extension: [extension({}), extension({ enums: 1 }), { ...extension({}), format: 3 }],
      kit: [standardKit, { ...standardKit, patterns: { a: {} } }],
      behaviorSet: [tinyBehaviors(), tinyBehaviors({ bad: { nope: 1 } }), tinyBehaviors({ bad: { scores: { bump: 1 } } })],
      map: [map(), { ...map(), format: 3 }, { ...map(), rows: [''] }],
      scenario: [tinyScenario(), { ...tinyScenario(), seats: {} }, { ...tinyScenario(), limits: { maxDecisions: 0 } }],
      content: [content, { ...content, entries: { a: {} } }, { ...content, format: 3 }],
      entityExport: [exported, { ...exported, entities: [] }, { ...exported, format: 3 }],
    };
    for (const [type, list] of Object.entries(docs) as [DocumentType, any[]][]) {
      const generated = (standalone as unknown as Record<DocumentType, (doc: unknown) => boolean>)[type];
      const runtime = ajv.compile(schemas[type]);
      const verdicts = list.map((doc) => {
        const verdict = generated(doc);
        expect(verdict, JSON.stringify(doc)).toBe(runtime(doc));
        return verdict;
      });
      expect(new Set(verdicts), type).toEqual(new Set([true, false]));
    }
  });
});

describe('the public names', () => {
  it('says format 5, and has no second path to compile', () => {
    expect(FORMAT_VERSION).toBe(5);
    expect(Object.keys(core).filter((name) => /format[45]|staged|[45]$/i.test(name))).toEqual([]);
    expect(Object.values(schemas).every((schema) => (schema.properties as any).format.const === 5)).toBe(true);
  });
});
