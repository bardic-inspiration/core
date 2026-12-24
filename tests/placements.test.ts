import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { compile, CompileError, hashScenario, loadContent, loadScenario, Match, type CompileIssue, type ScenarioOptions } from '../src/index.ts';
import { loadProject } from '../src/node.ts';

const ruleset = () => ({
  format: 4,
  ruleset: { id: 'lib', version: '1.0.0' },
  seats: ['wild'],
  kinds: {
    creature: {
      agent: { seat: 'seat' },
      fields: { seat: 'seat', hp: 'int', pos: 'cell', style: { type: 'list<style>', default: [] } },
      checks: [{ that: 'self.hp > 0', message: 'hp must be positive' }],
    },
    gear: { fields: { name: 'string', worn: { type: 'int', default: 0 } } },
    statBlock: { content: 'shared', fields: { ac: 'int' } },
    attack: { content: 'shared', fields: { name: 'string', style: { type: 'list<style>', default: [] } } },
    style: { content: 'shared', fields: { name: 'string' } },
  },
  relations: {
    block: { from: 'creature', to: 'statBlock' },
    carries: { from: 'creature', to: 'gear' },
    holds: { from: 'gear', to: 'gear' },
    owner: { from: 'gear', to: 'creature' },
    strikes: { from: 'statBlock', to: 'attack' },
  },
  space: { grid: 'square', width: 8, height: 8 },
  intents: { pass: { actor: 'creature', effects: [] } },
  flow: [],
});

const registry = compile({ base: ruleset() });

const contentDoc = (entries: Record<string, unknown>) => ({
  format: 4, content: { id: 'monsters', version: '0.1.0' }, ruleset: { id: 'lib', version: '1.0.0' }, extensions: [], entries,
});

const entries = {
  // Written before the entries it reaches, so creation order is the documents', not the order reached.
  worg: {
    kind: 'creature', fields: { hp: 26 },
    links: [{ rel: 'block', to: 'worgBlock' }, { rel: 'carries', to: 'bag' }, { rel: 'carries', to: 'pouch' }],
  },
  pouch: { kind: 'gear', fields: { name: 'Pouch' }, links: [{ rel: 'holds', to: 'coin' }] },
  bag: { kind: 'gear', fields: { name: 'Bag' }, links: [{ rel: 'holds', to: 'coin' }, { rel: 'owner', to: 'worg' }] },
  coin: { kind: 'gear', fields: { name: 'Coin' } },
  savage: { kind: 'style', fields: { name: 'Savage' } },
  unused: { kind: 'style', fields: { name: 'Unused' } },
  bite: { kind: 'attack', fields: { name: 'Bite', style: ['savage'] } },
  worgBlock: { kind: 'statBlock', fields: { ac: 13 }, links: [{ rel: 'strikes', to: 'bite' }] },
  calm: { kind: 'style', fields: { name: 'Calm' } },
};
const content = loadContent(registry, [contentDoc(entries)]);

const worg = (id: string, x: number, extra: Record<string, unknown> = {}) =>
  ({ id, from: 'worg', fields: { seat: 'wild', pos: [x, 1], ...extra } });

const scenarioDoc = (extra: Record<string, unknown> = {}) => ({
  format: 4, scenario: { id: 's' }, ruleset: { id: 'lib', version: '1.0.0' }, seats: { wild: { referee: true } },
  space: { width: 8, height: 8, places: { start: { at: [3, 3] } } },
  ...extra,
});

const load = (extra: Record<string, unknown>, options: ScenarioOptions = { content }) => loadScenario(registry, scenarioDoc(extra), options);
const creates = (extra: Record<string, unknown>) => load(extra).setup.flatMap((write) => (write.t === 'create' ? [write.id] : []));

function issuesOf(run: () => unknown): CompileIssue[] {
  try {
    run();
  } catch (error) {
    if (error instanceof CompileError) return error.issues;
    throw error;
  }
  return [];
}
const found = (run: () => unknown) => issuesOf(run).map(({ code, path }) => `${code} ${path}`);

describe('placing content', () => {
  const two = { entities: [worg('worg1', 1), worg('worg2', 2, { hp: 5 })] };

  it('gives each placement its own id and state, with its fields over the template\'s', () => {
    const match = new Match(registry, load(two), 1);
    expect(match.state.entities.worg1.fields).toMatchObject({ hp: 26, pos: { x: 1, y: 1 } });
    expect(match.state.entities.worg2.fields).toMatchObject({ hp: 5, pos: { x: 2, y: 1 } });
    match.author('wild', [{ set: { id: 'worg1', field: 'hp', value: 1 } }, { set: { id: 'worg1/bag', field: 'worn', value: 2 } }]);
    expect(match.state.entities.worg2.fields.hp).toBe(5);
    expect(match.state.entities['worg2/bag'].fields.worn).toBe(0);
  });

  it('clones linked templates per placement, and creates a shared entry once', () => {
    const state = new Match(registry, load(two), 1).state;
    expect(Object.keys(state.entities).sort()).toEqual([
      'bite', 'savage', 'worg1', 'worg1/bag', 'worg1/coin', 'worg1/pouch',
      'worg2', 'worg2/bag', 'worg2/coin', 'worg2/pouch', 'worgBlock',
    ]);
    expect(state.links.block).toEqual([['worg1', 'worgBlock'], ['worg2', 'worgBlock']]);
    expect(state.links.carries).toEqual([['worg1', 'worg1/bag'], ['worg1', 'worg1/pouch'], ['worg2', 'worg2/bag'], ['worg2', 'worg2/pouch']]);
    // One clone of an entry per placement, however many links reach it.
    expect(state.links.holds).toEqual([
      ['worg1/pouch', 'worg1/coin'], ['worg1/bag', 'worg1/coin'], ['worg2/pouch', 'worg2/coin'], ['worg2/bag', 'worg2/coin'],
    ]);
    // A link back to the placed entry reaches the placement.
    expect(state.links.owner).toEqual([['worg1/bag', 'worg1'], ['worg2/bag', 'worg2']]);
    expect(state.links.strikes).toEqual([['worgBlock', 'bite']]);
  });

  it('writes shared entries first, in the documents\' order, then the scenario\'s entities in theirs', () => {
    const { setup } = load({
      entities: [{ id: 'first', kind: 'gear', fields: { name: 'First' } }, worg('worg1', 1)],
      links: [{ rel: 'carries', from: 'worg1', to: 'first' }],
    });
    expect(setup.map((write) => (write.t === 'create' ? write.id : write.t === 'link' ? `${write.from} ${write.rel} ${write.to}` : write.t))).toEqual([
      'savage', 'bite', 'worgBlock', 'worgBlock strikes bite',
      'first',
      'worg1', 'worg1/pouch', 'worg1/bag', 'worg1/coin',
      'worg1 block worgBlock', 'worg1 carries worg1/bag', 'worg1 carries worg1/pouch',
      'worg1/pouch holds worg1/coin',
      'worg1/bag holds worg1/coin', 'worg1/bag owner worg1',
      'worg1 carries first',
    ]);
  });

  it('records the same log for the same scenario', () => {
    expect(new Match(registry, load(two), 1).log).toEqual(new Match(registry, load(two), 1).log);
  });

  it('creates a shared entry a placement\'s own ref fields name', () => {
    expect(creates({ entities: [worg('w', 1, { style: ['calm'] })] }).slice(0, 4)).toEqual(['savage', 'bite', 'worgBlock', 'calm']);
  });

  it('places a shared entry under its content id', () => {
    expect(creates({ entities: [{ from: 'worgBlock' }, { from: 'worgBlock' }, { from: 'calm' }] })).toEqual(['savage', 'bite', 'worgBlock', 'calm']);
    expect(found(() => load({ entities: [{ id: 'b', from: 'calm' }] }))).toEqual(['invalid scenario.entities.0.id']);
    expect(found(() => load({ entities: [{ from: 'calm', fields: { name: 'Loud' } }] }))).toEqual(['invalid scenario.entities.0.fields']);
  });

  it('gives a placement without an id one, and names its clones after it', () => {
    expect(creates({ entities: [{ from: 'pouch' }] })).toEqual(['gear#1', 'gear#1/coin']);
  });

  it('takes a place name for a cell', () => {
    const match = new Match(registry, load({ entities: [worg('w', 1, { pos: 'start' })] }), 1);
    expect(match.state.entities.w.fields.pos).toEqual({ x: 3, y: 3 });
  });

  it('refuses an unknown `from`, and `from` with no content', () => {
    expect(found(() => load({ entities: [{ id: 'd', from: 'dragon' }] }))).toEqual(['unknown scenario.entities.0.from']);
    expect(found(() => load({ entities: [worg('w', 1)] }, {}))).toEqual(['unknown scenario.entities.0.from']);
  });

  it('refuses an entity that gives both `kind` and `from`, or neither', () => {
    expect(found(() => load({ entities: [{ ...worg('w', 1), kind: 'creature' }] }))).toEqual(['invalid scenario.entities.0.kind']);
    expect(found(() => load({ entities: [{ id: 'w' }] }))).toEqual(['schema scenario.entities.0.kind']);
  });

  it('refuses an id that collides with a shared entry', () => {
    const own = { id: 'bite', kind: 'gear', fields: { name: 'x' } };
    expect(found(() => load({ entities: [own, worg('w', 1)] }))).toEqual(['duplicate scenario.entities.0']);
  });

  it('refuses a placement that cannot be built', () => {
    expect(found(() => load({ entities: [{ id: 'w', from: 'worg' }] }))).toEqual(['invalid scenario.entities.0']);
    expect(found(() => load({ entities: [worg('w', 1, { hp: 0 })] }))).toEqual(['invalid scenario.entities.w']);
    expect(found(() => load({ entities: [worg('w', 1, { wings: 2 })] }))).toEqual(['unknown scenario.entities.0']);
  });

  it('refuses content loaded against another registry', () => {
    const other = loadContent(compile({ base: ruleset() }), [contentDoc(entries)]);
    expect(found(() => load({}, { content: other }))).toEqual(['invalid scenario.content']);
  });

  it('leaves a scenario that uses neither as it was', () => {
    const plain = { entities: [{ id: 'g', kind: 'gear', fields: { name: 'x' } }] };
    expect(hashScenario(load(plain))).toBe(hashScenario(load(plain, {})));
    expect(load(plain).setup).toEqual(load(plain, {}).setup);
  });
});

describe('character slots', () => {
  const slots = { hero1: { kind: 'creature', fields: { seat: 'wild', pos: 'start' } } };

  it('refuses a declared slot that is not filled', () => {
    expect(found(() => load({ slots }))).toEqual(['invalid scenario.slots.hero1']);
  });

  it('refuses a character for a slot that is not declared', () => {
    expect(found(() => load({}, { characters: { hero2: {} } }))).toEqual(['unknown scenario.slots.hero2']);
  });

  it('refuses a character given for a slot', () => {
    expect(issuesOf(() => load({ slots }, { characters: { hero1: {} } }))).toEqual([
      expect.objectContaining({ code: 'invalid', path: 'scenario.slots.hero1', message: expect.stringContaining('export') }),
    ]);
  });

  it('checks what a slot declares', () => {
    const bad = (slot: unknown) => found(() => load({ slots: { h: slot } }, { characters: { h: {} } })).filter((line) => !line.endsWith('slots.h'));
    expect(bad({ kind: 'dragon' })).toEqual(['unknown scenario.slots.h.kind']);
    expect(bad({ kind: 'style' })).toEqual(['invalid scenario.slots.h.kind']);
    expect(bad({ kind: 'creature', fields: { wings: 1 } })).toEqual(['unknown scenario.slots.h.fields.wings']);
    expect(bad({ kind: 'creature', fields: { hp: 'lots' } })).toEqual(['type scenario.slots.h.fields.hp']);
    expect(bad({ kind: 'creature', fields: { pos: 'nowhere' } })).toEqual(['unknown scenario.slots.h.fields.pos']);
    expect(found(() => load({ slots: { h: {} } }))).toEqual(['schema scenario.slots.h.kind']);
  });
});

describe('a project', () => {
  const dir = mkdtempSync(join(tmpdir(), 'placements-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'content'));
  mkdirSync(join(dir, 'scenarios'));
  writeFileSync(join(dir, 'ruleset.yaml'), stringify(ruleset()));
  writeFileSync(join(dir, 'content', 'core.yaml'), stringify(contentDoc(entries)));
  writeFileSync(join(dir, 'scenarios', 's.yaml'), stringify(scenarioDoc({ entities: [worg('w', 1)] })));

  it('gives its content to every scenario', () => {
    expect(loadProject(dir).scenarios.s.setup.some((write) => write.t === 'create' && write.id === 'w/bag')).toBe(true);
  });
});
