import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { compile, CompileError, loadContent, Match, loadScenario, RuleError, type CompileIssue } from '../src/index.ts';
import { loadProject, readProject } from '../src/node.ts';
import { loadEveryContent } from '../scripts/check.ts';

const base = (extra: Record<string, unknown> = {}) => ({
  format: 4,
  ruleset: { id: 'lib', version: '1.0.0' },
  seats: ['wild'],
  kinds: {
    creature: {
      agent: { seat: 'seat' },
      fields: { seat: 'seat', name: 'string', hp: { type: 'int', default: 1 }, pos: 'cell', foe: { type: 'list<creature>', default: [] } },
      checks: [{ that: 'self.hp > 0', message: 'hp must be positive' }],
    },
    statBlock: {
      content: 'shared',
      fields: { name: 'string', ac: 'int', speed: { type: 'int', default: 30 }, half: { type: 'int', init: 'floorDiv(self.speed, 2)' } },
      checks: [
        { that: 'self.ac > 0', message: 'ac must be positive' },
        { that: 'size(self.strikes) > 0', message: 'needs an attack' },
      ],
    },
    attack: { content: 'shared', fields: { name: 'string', uses: { type: 'map<string,int>', default: {} } } },
    spell: { content: 'shared', fields: { school: 'attack' } },
  },
  relations: {
    block: { from: 'creature', to: 'statBlock' },
    strikes: { from: 'statBlock', to: 'attack', inverse: 'struckBy' },
    rider: { from: 'statBlock', to: 'creature' },
  },
  space: { grid: 'square', width: 4, height: 4 },
  intents: { pass: { actor: 'creature', effects: [] } },
  flow: [],
  ...extra,
});

const registryOf = (extra: Record<string, unknown> = {}) => compile({ base: base(extra) });

const doc = (entries: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  format: 4, content: { id: 'monsters', version: '0.1.0' }, ruleset: { id: 'lib', version: '1.0.0' }, extensions: [], entries, ...extra,
});

const bite = { kind: 'attack', fields: { name: 'Bite' } };
const worgBlock = { kind: 'statBlock', fields: { name: 'Worg', ac: 13 }, links: [{ rel: 'strikes', to: 'worgBite' }] };
const worg = { kind: 'creature', fields: { name: 'Worg' }, links: [{ rel: 'block', to: 'worgBlock' }] };

function issuesOf(run: () => unknown): CompileIssue[] {
  try {
    run();
  } catch (error) {
    if (error instanceof CompileError) return error.issues;
    throw error;
  }
  return [];
}
const paths = (run: () => unknown) => issuesOf(run).map((issue) => issue.path);

describe('a shared kind', () => {
  const writes = { set: { 'b.ac': 1 } };
  const destroy = { destroy: 'b' };
  const each = (effect: unknown) => [{ each: 'b', in: 'all.statBlock', do: [effect] }];
  const places: [string, (effect: unknown) => Record<string, unknown>][] = [
    ['the flow', (effect) => ({ flow: each(effect) })],
    ['an intent', (effect) => ({ intents: { pass: { actor: 'creature', effects: each(effect) } } })],
    ['a procedure', (effect) => ({ procedures: { p: { do: each(effect) } } })],
    ['a reaction', (effect) => ({ signals: { hit: {} }, reactions: [{ on: 'hit', do: each(effect) }] })],
    ['a nested branch', (effect) => ({ flow: [{ if: 'true', then: [], else: each(effect) }] })],
    ['a ref param', (effect) => ({ procedures: { p: { params: { b: 'statBlock' }, do: [effect] } } })],
  ];

  it.each(places)('is not written in %s', (_name, place) => {
    expect(issuesOf(() => registryOf(place(writes)))).toEqual([expect.objectContaining({ code: 'invalid', message: expect.stringContaining('shared') })]);
    expect(issuesOf(() => registryOf(place(destroy)))).toEqual([expect.objectContaining({ code: 'invalid', message: expect.stringContaining('shared') })]);
  });

  it.each(places.filter(([name]) => name !== 'a ref param'))('is not linked from, unlinked from, or created in %s (INV-2)', (_name, place) => {
    for (const effect of [{ link: { rel: 'strikes', from: 'b', to: 'b.strikes[0]' } }, { unlink: { rel: 'strikes', from: 'b', to: 'b.strikes[0]' } }, { create: { kind: 'attack', fields: { name: "'Claw'" } } }]) {
      expect(issuesOf(() => registryOf(place(effect)))).toEqual([expect.objectContaining({ code: 'invalid', message: expect.stringContaining('shared') })]);
    }
  });

  it('may be linked to (INV-2)', () => {
    const effect = { each: 'c', in: 'all.creature', do: [{ each: 'b', in: 'all.statBlock', do: [{ link: { rel: 'block', from: 'c', to: 'b' } }] }] };
    expect(() => registryOf({ flow: [effect] })).not.toThrow();
  });

  it('refuses a write to one key of a map', () => {
    const effect = { each: 'a', in: 'all.attack', do: [{ set: { 'a.uses.x': 1 } }, { set: { 'a.uses["y"]': 1 } }] };
    expect(issuesOf(() => registryOf({ flow: [effect] }))).toHaveLength(2);
  });

  it('leaves a template kind writable, declared or not', () => {
    const flow = [{ each: 'c', in: 'all.creature', do: [{ set: { 'c.hp': 2 } }, { destroy: 'c' }] }];
    expect(() => registryOf({ flow })).not.toThrow();
    const kinds = base().kinds;
    expect(() => registryOf({ flow, kinds: { ...kinds, creature: { ...kinds.creature, content: 'template' } } })).not.toThrow();
  });

  it('takes no other value', () => {
    const kinds = base().kinds;
    expect(paths(() => registryOf({ kinds: { ...kinds, attack: { ...kinds.attack, content: 'copied' } } }))).toContain('ruleset.kinds.attack.content');
  });

  it('is not written or destroyed by a referee', () => {
    const registry = registryOf();
    const scenario = loadScenario(registry, {
      format: 4, scenario: { id: 's' }, ruleset: { id: 'lib', version: '1.0.0' }, seats: { wild: { referee: true } },
      entities: [{ id: 'b', kind: 'attack', fields: { name: 'Bite' } }],
    });
    const match = new Match(registry, scenario, 1);
    for (const change of [{ set: { id: 'b', field: 'name', value: 'Claw' } }, { destroy: 'b' }]) {
      expect(() => match.author('wild', [change])).toThrow(RuleError);
    }
  });

  it('is not linked from, unlinked from, or created by a referee, who may link to it (INV-2)', () => {
    const registry = registryOf();
    const scenario = loadScenario(registry, {
      format: 4, scenario: { id: 's' }, ruleset: { id: 'lib', version: '1.0.0' }, seats: { wild: { referee: true } },
      entities: [
        { id: 'b', kind: 'attack', fields: { name: 'Bite' } }, { id: 's', kind: 'statBlock', fields: { name: 'Worg', ac: 13 } },
        { id: 'c', kind: 'creature', fields: { seat: 'wild', name: 'Worg', pos: [0, 0] } },
      ],
      links: [{ rel: 'strikes', from: 's', to: 'b' }],
    });
    const match = new Match(registry, scenario, 1);
    const link = { rel: 'strikes', from: 's', to: 'b' };
    for (const change of [{ link }, { unlink: link }, { create: { kind: 'attack', fields: { name: 'Claw' } } }]) {
      expect(() => match.author('wild', [change])).toThrow(/shared kind/);
    }
    match.author('wild', [{ link: { rel: 'block', from: 'c', to: 's' } }]);
    expect(match.state.links.block).toEqual([['c', 's']]);
  });
});

describe('loadContent', () => {
  const registry = registryOf();

  it('loads entries across documents, in order', () => {
    const library = loadContent(registry, [
      doc({ worg, worgBlock }),
      doc({ worgBite: bite }, { content: { id: 'attacks', version: '1.0.0', title: 'Attacks' } }),
    ]);
    expect([...library.entries.keys()]).toEqual(['worg', 'worgBlock', 'worgBite']);
    expect(library.entries.get('worg')).toEqual({ content: 'monsters', kind: 'creature', fields: { name: 'Worg' }, links: [{ rel: 'block', to: 'worgBlock' }] });
    expect(library.registry).toBe(registry);
  });

  it('gives a cell its coordinates', () => {
    const library = loadContent(registry, [doc({ c: { kind: 'creature', fields: { pos: [1, 2] } } })]);
    expect(library.entries.get('c')!.fields.pos).toEqual({ x: 1, y: 2 });
  });

  it('lists every reason, each with its path', () => {
    const issues = issuesOf(() => loadContent(registry, [
      doc({
        a: { kind: 'dragon' },
        b: { kind: 'creature', fields: { hp: 'lots', wings: 2 }, links: [{ rel: 'owns', to: 'a' }, { rel: 'block', to: 'nobody' }, { rel: 'strikes', to: 'worgBite' }, { rel: 'block', to: 'worgBite' }] },
        worgBite: bite,
      }, { ruleset: { id: 'lib', version: '2.0.0' }, extensions: ['flying'] }),
      doc({ worgBite: bite }),
    ]));
    expect(issues.map(({ code, path }) => `${code} ${path}`).sort()).toEqual([
      'duplicate content.1.entries.worgBite',
      'invalid content.0.entries.b.links.2.rel',
      'type content.0.entries.b.fields.hp',
      'type content.0.entries.b.links.3.to',
      'unknown content.0.entries.a.kind',
      'unknown content.0.entries.b.fields.wings',
      'unknown content.0.entries.b.links.0.rel',
      'unknown content.0.entries.b.links.1.to',
      'version content.0.extensions',
      'version content.0.ruleset',
    ]);
  });

  it('refuses what a document may not hold', () => {
    expect(paths(() => loadContent(registry, [doc({}, { kinds: {} })]))).toEqual(['content.0.kinds']);
    expect(paths(() => loadContent(registry, [doc({ a: { kind: 'attack', checks: [] } })]))).toEqual(['content.0.entries.a.checks']);
    expect(paths(() => loadContent(registry, [{ ...doc({}), content: { id: 'x' } }]))).toEqual(['content.0.content.version']);
    expect(issuesOf(() => loadContent(registry, [{ ...doc({}), format: 3 }]))[0].code).toBe('format');
    expect(paths(() => loadContent(registry, [doc({ 'a#1': bite })]))).not.toEqual([]);
  });

  it('wants every required field of a shared entry, and every check to hold', () => {
    expect(issuesOf(() => loadContent(registry, [doc({ a: { kind: 'attack' } })]))).toEqual([
      expect.objectContaining({ code: 'invalid', path: 'content.0.entries.a.fields.name' }),
    ]);
    const issues = issuesOf(() => loadContent(registry, [doc({ b: { kind: 'statBlock', fields: { name: 'B', ac: 0 } } })]));
    expect(issues.map((issue) => issue.message)).toEqual(['ac must be positive', 'needs an attack']);
    expect(issues.every((issue) => issue.path === 'content.0.entries.b')).toBe(true);
  });

  it('refuses a shared entry that links to a template', () => {
    const entries = { worgBite: bite, w: worg, worgBlock: { ...worgBlock, links: [...worgBlock.links, { rel: 'rider', to: 'w' }] } };
    expect(paths(() => loadContent(registry, [doc(entries)]))).toEqual(['content.0.entries.worgBlock.links.1.to']);
  });

  it('takes a ref to an earlier shared entry, and no other', () => {
    const fire = { kind: 'spell', fields: { school: 'worgBite' } };
    expect(() => loadContent(registry, [doc({ worgBite: bite, fire })])).not.toThrow();
    expect(paths(() => loadContent(registry, [doc({ fire, worgBite: bite })]))).toEqual(['content.0.entries.fire.fields.school']);
    expect(paths(() => loadContent(registry, [doc({ c: { kind: 'creature' }, d: { kind: 'creature', fields: { foe: ['c'] } } })]))).toEqual(['content.0.entries.d.fields.foe']);
  });

  it('leaves a template its missing fields and its checks, and type-checks what it gives', () => {
    expect(() => loadContent(registry, [doc({ c: { kind: 'creature', fields: { hp: 0 } } })])).not.toThrow();
    expect(paths(() => loadContent(registry, [doc({ c: { kind: 'creature', fields: { seat: 'town' } } })]))).toEqual(['content.0.entries.c.fields.seat']);
  });
});

describe('content on disk', () => {
  const dir = mkdtempSync(join(tmpdir(), 'content-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const write = (path: string, value: unknown) => writeFileSync(join(dir, path), stringify(value));
  mkdirSync(join(dir, 'content'));
  mkdirSync(join(dir, 'extensions'));
  write('ruleset.yaml', base());
  write('extensions/more.yaml', { format: 4, extension: { id: 'more', version: '1.0.0' }, extends: { id: 'lib', version: '1.0.0' } });
  write('content/core.yaml', doc({ worgBite: bite }));
  write('content/more.yaml', doc({ claw: bite }, { extensions: ['more'] }));

  it('is read, and loaded when its extensions are', () => {
    expect(Object.keys(readProject(dir).content)).toEqual(['core', 'more']);
    expect([...loadProject(dir).content.entries.keys()]).toEqual(['worgBite']);
    expect([...loadProject(dir, { extensions: ['more'] }).content.entries.keys()]).toEqual(['worgBite', 'claw']);
  });

  it('is all loaded by `check`', () => {
    expect(loadEveryContent(readProject(dir))).toEqual([
      { documents: ['core'], entries: 1 },
      { documents: ['core', 'more'], entries: 2 },
    ]);
    const docs = readProject(dir);
    docs.content.more = doc({ claw: { kind: 'dragon' } }, { extensions: ['absent'] });
    expect(loadEveryContent(docs).at(-1)).toMatchObject({ error: expect.stringContaining('dragon') });
  });
});
