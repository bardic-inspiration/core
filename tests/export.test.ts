import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import {
  compile, CompileError, exportEntities, fold, hashScenario, loadContent, loadScenario, Match, replay, RuleError,
  type CompileIssue, type ExportDoc, type GameEvent, type ScenarioOptions,
} from '../src/index.ts';
import { loadProject } from '../src/node.ts';
import { choose } from './helpers.ts';

/** Heroes train, learn every skill of the match, forge gear, and wear it down. What a match moves or wears down is `carry`. */
const ruleset = (version = '1.0.0'): any => ({
  format: 5,
  ruleset: { id: 'guild', version },
  open: ['enums'],
  kinds: {
    hero: {
      public: true,
      agent: { seat: 'seat' },
      fields: {
        seat: { type: 'seat', carry: true, public: true },
        level: { type: 'int', default: 1, public: true },
        hp: { type: 'int', init: 'self.hpMax', carry: true },
        pos: { type: 'cell', carry: true },
      },
      derived: { hpMax: { type: 'int', value: 'self.level * 10' } },
      checks: [{ that: 'self.hp >= 0 && self.hp <= self.hpMax', message: 'hp out of range' }],
    },
    gear: { fields: { owner: 'hero', worth: { type: 'int', default: 5 }, wear: { type: 'int', default: 0, carry: true }, styles: { type: 'list<skill>', default: [] } } },
    skill: { content: 'shared', fields: { power: 'int' } },
    chest: { fields: { holds: { type: 'list<gear>', default: [] } } },
  },
  relations: {
    knows: { from: 'hero', to: 'skill' },
    carries: { from: 'hero', to: 'gear', carry: true },
    rival: { from: 'hero', to: 'hero' },
    needs: { from: 'skill', to: 'skill' },
  },
  space: { grid: 'square', size: { min: [1, 1], max: [9, 9] } },
  intents: {
    train: { actor: 'hero', gate: 'actor.level < 3', effects: [{ set: { 'actor.level': 'actor.level + 1' } }, { set: { 'actor.hp': 'actor.hpMax' } }] },
    learn: { actor: 'hero', effects: [{ each: 's', in: 'all.skill', do: [{ link: { rel: 'knows', from: 'actor', to: 's' } }] }] },
    forge: {
      actor: 'hero',
      effects: [{ create: { kind: 'gear', as: 'g', fields: { owner: 'actor', styles: 'all.skill' } } }, { link: { rel: 'carries', from: 'actor', to: 'g' } }],
    },
    scrap: { actor: 'hero', effects: [{ each: 'g', in: 'actor.carries', do: [{ destroy: 'g' }] }] },
    fight: {
      actor: 'hero',
      effects: [
        { roll: { as: 'n', d: 4 } }, { set: { 'actor.hp': 'actor.hp - n' } },
        { each: 'g', in: 'actor.carries', do: [{ set: { 'g.wear': 'g.wear + 1' } }] },
      ],
    },
    stop: { actor: 'hero', effects: [{ done: true }] },
  },
  flow: [{ each: 'h', in: 'all.hero', do: [{ prompt: { agent: 'h', repeat: true, offer: ['train', 'learn', 'forge', 'scrap', 'fight', 'stop'] } }] }],
});

const registry = compile({ base: ruleset() });
const contentOf = (on = registry, power = 1) => loadContent(on, [{
  format: 5, content: { id: 'skills', version: '1.0.0' }, ruleset: { id: 'guild', version: '1.0.0' },
  entries: {
    parry: { kind: 'skill', fields: { power }, links: [{ rel: 'needs', to: 'stance' }] },
    stance: { kind: 'skill', fields: { power } },
    unused: { kind: 'skill', fields: { power } },
  },
}]);
const content = contentOf();

const scenarioDoc = (extra: Record<string, unknown> = {}) => ({
  format: 5, scenario: { id: 's' }, ruleset: { id: 'guild', version: '1.0.0' }, seats: { me: {} }, space: { width: 5, height: 5 }, ...extra,
});
/** A build that makes one hero, with `parry` there to learn. */
const creation = (id = 'mira', extra: Record<string, unknown> = {}) => scenarioDoc({
  scenario: { id: 'creation' }, build: true,
  entities: [{ from: 'parry' }, { id, kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }, { id: 'tutor', kind: 'gear', fields: { owner: id, worth: 9 } }],
  ...extra,
});
const slot = { kind: 'hero', fields: { seat: 'party', pos: [2, 2] } };
const quest = (extra: Record<string, unknown> = {}) => scenarioDoc({ scenario: { id: 'quest' }, seats: { party: {} }, slots: { hero1: slot }, ...extra });

const load = (doc: unknown, entrants?: Record<string, ExportDoc>, options: ScenarioOptions = {}, on = registry) =>
  loadScenario(on, doc, { content, ...(entrants ? { entrants } : {}), ...options });

/** Plays a match in which each hero in turn does what it is told, and then stops. */
function play(doc: unknown, intents: string[][], entrants?: Record<string, ExportDoc>, options: ScenarioOptions = {}, seed = 1): Match {
  const match = new Match(registry, load(doc, entrants, options), seed);
  for (const mine of intents) for (const intent of [...mine, 'stop']) choose(match, match.advance()!.seat, intent);
  expect(match.advance()).toBeNull();
  return match;
}
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const changed = (doc: ExportDoc, change: (copy: any) => void): ExportDoc => {
  const copy = plain(doc);
  change(copy);
  return copy;
};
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
const imports = (doc: ExportDoc, options: ScenarioOptions = {}) => found(() => load(quest(), { hero1: doc }, options));

// Everything else has an id of its own, so the gear Mira forges is `gear#1`.
const built = play(creation(), [['train', 'learn', 'forge']]);
const mira = plain(exportEntities(built, ['mira', 'gear#1']));

describe('an export', () => {
  it('holds each entity whole, its links to what goes with it and to shared entries, and the step that built it', () => {
    expect(mira.format).toBe(5);
    expect(mira.export).toEqual({ ruleset: { id: 'guild', version: '1.0.0' }, extensions: [] });
    expect(mira.entities).toEqual([
      { id: 'mira', kind: 'hero', fields: { seat: 'me', level: 2, hp: 20, pos: { x: 0, y: 0 } }, built: { step: 0, id: 'mira' } },
      { id: 'gear#1', kind: 'gear', fields: { owner: 'mira', worth: 5, wear: 0, styles: ['parry', 'stance'] }, built: { step: 0, id: 'gear#1' } },
    ]);
    expect(mira.links).toEqual([
      { rel: 'knows', from: 'mira', to: 'parry' }, { rel: 'knows', from: 'mira', to: 'stance' }, { rel: 'carries', from: 'mira', to: 'gear#1' },
    ]);
    expect(mira.build.steps).toEqual([{ scenario: creation(), log: plain(built.log) }]);
  });

  it('drops a link to an entity left behind', () => {
    expect(exportEntities(built, ['mira']).links.map(({ rel }) => rel)).toEqual(['knows', 'knows']);
  });

  it('refuses a field that names an entity left behind, also inside a list', () => {
    expect(() => exportEntities(built, ['gear#1'])).toThrow(/gear#1\.owner names "mira"/);
    const stocked = new Match(registry, load(creation('mira', {
      entities: [
        { id: 'mira', kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }, { id: 'ring', kind: 'gear', fields: { owner: 'mira' } },
        { id: 'box', kind: 'chest', fields: { holds: ['ring'] } },
      ], build: false,
    })), 1);
    expect(() => exportEntities(stocked, ['box'])).toThrow(/box\.holds names "ring"/);
  });

  it('refuses no entities, one given twice, one that is not live, and a shared one', () => {
    const code = (ids: string[]) => {
      try {
        exportEntities(built, ids);
      } catch (error) {
        return (error as RuleError).code;
      }
      return 'none';
    };
    expect([[], ['mira', 'mira'], ['nobody'], ['constructor'], ['parry']].map(code)).toEqual(['not-allowed', 'not-allowed', 'missing', 'missing', 'not-allowed']);
  });

  it('refuses a build that has not ended, or that had its dice chosen', () => {
    const open = new Match(registry, load(creation()), 1);
    open.advance();
    expect(() => exportEntities(open, ['mira'])).toThrow(/has not ended/);
    const chosen = new Match(registry, load(creation()), 1, { rolls: [1] });
    choose(chosen, 'me', 'fight');
    choose(chosen, 'me', 'stop');
    chosen.advance();
    expect(() => exportEntities(chosen, ['mira'])).toThrow(/overridden/);
  });

  it('refuses a build in which a referee changed something, on export and on import (INV-2)', () => {
    const refereed = scenarioDoc({ ...creation(), seats: { me: {}, dm: { referee: true } } });
    const honest = plain(exportEntities(play(refereed, [[]]), ['mira']));
    const rulings: ((match: Match) => void)[] = [
      (match) => match.author('dm', [{ set: { id: 'mira', field: 'level', value: 20 } }]),
      (match) => match.adjudicate('dm', 'mira', 'train', {}),
    ];
    for (const rule of rulings) {
      const match = new Match(registry, load(refereed), 1);
      match.advance();
      rule(match);
      choose(match, 'me', 'stop');
      expect(match.advance()).toBeNull();
      expect(() => exportEntities(match, ['mira'])).toThrow(/a referee/);
      const forged = changed(honest, (doc) => {
        doc.entities[0].fields.level = match.state.entities.mira.fields.level;
        doc.build.steps[0].log = plain(match.log);
      });
      expect(issuesOf(() => load(quest(), { hero1: forged }))).toEqual([expect.objectContaining({
        code: 'invalid', path: 'scenario.slots.hero1.build.steps.0', message: expect.stringContaining('a referee'),
      })]);
    }
  });

  it('shares nothing with the match', () => {
    const doc = exportEntities(built, ['mira']);
    doc.entities[0].fields.level = 9;
    (doc.build.steps[0].log as GameEvent[]).length = 0;
    expect(built.state.entities.mira.fields.level).toBe(2);
    expect(built.log.length).toBeGreaterThan(0);
  });
});

describe('an import', () => {
  it('gives the same entities and links, with the slot\'s fields over the character\'s', () => {
    const { entities, links } = new Match(registry, load(quest(), { hero1: mira }), 1).state;
    expect(entities.mira).toEqual({ kind: 'hero', fields: { ...mira.entities[0].fields, seat: 'party', pos: { x: 2, y: 2 } } });
    expect(entities['gear#1']).toEqual({ kind: 'gear', fields: mira.entities[1].fields });
    // The shared entries it reaches come from the new match's content, and what built it stays behind.
    expect(Object.keys(entities)).toEqual(['parry', 'stance', 'mira', 'gear#1']);
    expect(links).toEqual({
      needs: [['parry', 'stance']], knows: [['mira', 'parry'], ['mira', 'stance']], carries: [['mira', 'gear#1']],
    });
  });

  it('writes the match\'s own start, so its log folds and replays without the export (INV-4)', () => {
    const match = play(quest(), [['fight', 'forge']], { hero1: mira });
    const log = plain(match.log) as GameEvent[];
    expect(fold(log)).toEqual(match.state);
    expect(replay(registry, load(quest(), { hero1: mira }), log).state).toEqual(match.state);
    const written = match.scenario.setup.map((write) => (write.t === 'create' ? write.id : write.t === 'link' ? `${write.from} ${write.rel} ${write.to}` : write.t));
    expect(written).toEqual(['parry', 'stance', 'parry needs stance', 'mira', 'gear#1', 'mira knows parry', 'mira knows stance', 'mira carries gear#1']);
  });

  it('creates a shared entry that a slot\'s own fields name', () => {
    const base = ruleset();
    base.kinds.hero.fields.focus = { type: 'list<skill>', default: [], carry: true };
    const on = compile({ base });
    const options = { content: contentOf(on) };
    const match = new Match(on, load(creation(), undefined, options, on), 1);
    choose(match, 'me', 'stop');
    match.advance();
    const doc = exportEntities(match, ['mira']);
    const focused = quest({ slots: { hero1: { ...slot, fields: { ...slot.fields, focus: ['unused'] } } } });
    expect(Object.keys(new Match(on, load(focused, { hero1: doc }, options, on), 1).state.entities)).toEqual(['unused', 'mira']);
  });

  it('passes over an id that a character brought', () => {
    // The one she brought is numbered 2, so the first that this match makes is the next.
    const busy = quest({ entities: [{ id: 'spare', kind: 'chest' }] });
    const match = play(busy, [['forge']], { hero1: changed(mira, (doc) => { doc.entities[1].id = 'gear#2'; doc.links[2].to = 'gear#2'; }) });
    expect(Object.keys(match.state.entities)).toEqual(['parry', 'stance', 'spare', 'mira', 'gear#2', 'gear#3']);
  });

  it('ignores the order that slots and fields are written in', () => {
    const otto = exportEntities(play(creation('otto'), [[]]), ['otto']);
    const reversed = changed(mira, (doc) => { doc.entities[0].fields = Object.fromEntries(Object.entries(doc.entities[0].fields).reverse()); });
    const one = load(quest({ slots: { a: slot, b: slot } }), { a: mira, b: otto });
    const two = load(quest({ slots: { b: slot, a: slot } }), { b: otto, a: reversed });
    expect(JSON.stringify(two.setup)).toBe(JSON.stringify(one.setup));
    expect(one.setup.flatMap((write) => (write.t === 'create' ? [write.id] : []))).toEqual(['parry', 'stance', 'mira', 'otto', 'gear#1']);
  });

  it('refuses any change to a field that does not carry', () => {
    const change = (index: number, field: string, value: unknown) => imports(changed(mira, (doc) => { doc.entities[index].fields[field] = value; }));
    expect(change(0, 'level', 3)).toEqual(['invalid scenario.slots.hero1.entities.0.fields.level']);
    expect(change(1, 'worth', 500)).toEqual(['invalid scenario.slots.hero1.entities.1.fields.worth']);
    expect(change(1, 'styles', ['stance', 'parry'])).toEqual(['invalid scenario.slots.hero1.entities.1.fields.styles']);
    expect(change(0, 'level', undefined)).toEqual(['invalid scenario.slots.hero1.entities.0.fields.level']);
    expect(change(0, 'wings', 2)).toEqual(['unknown scenario.slots.hero1.entities.0.fields.wings']);
    expect(imports(changed(mira, (doc) => { doc.entities[1].kind = 'chest'; doc.entities[1].fields = { holds: [] }; }))).toEqual(['invalid scenario.slots.hero1.entities.1.kind']);
  });

  it('holds a change to a field that carries to its type and the kind\'s checks alone', () => {
    const hurt = (hp: unknown) => changed(mira, (doc) => { doc.entities[0].fields.hp = hp; });
    expect(new Match(registry, load(quest(), { hero1: hurt(3) }), 1).state.entities.mira.fields.hp).toBe(3);
    expect(imports(hurt(21))).toEqual(['invalid scenario.entities.mira']);
    expect(imports(hurt('lots'))).toEqual(['type scenario.slots.hero1.entities.0.fields.hp']);
  });

  it('carries what play changed since the build, and holds the rest to it', () => {
    const played = play(quest(), [['fight', 'fight']], { hero1: mira });
    const after = plain(exportEntities(played, ['mira', 'gear#1']));
    // A match that does not say `build` adds no step.
    expect(after.build).toEqual(mira.build);
    expect(after.entities[1].fields.wear).toBe(2);
    const next = new Match(registry, load(quest(), { hero1: after }), 1).state.entities;
    expect(next.mira.fields).toEqual(played.state.entities.mira.fields);
    expect(imports(changed(after, (doc) => { doc.entities[1].fields.worth = 6; }))).toEqual(['invalid scenario.slots.hero1.entities.1.fields.worth']);
    // Training outside a build is a change no step made.
    const trained = exportEntities(play(quest(), [['train']], { hero1: mira }), ['mira']);
    expect(imports(trained)).toEqual(['invalid scenario.slots.hero1.entities.0.fields.level']);
  });

  it('takes what no step built as data, and only beside a character that one did', () => {
    const played = play(quest({ entities: [{ id: 'lamp', kind: 'chest' }] }), [['forge']], { hero1: mira });
    const picked = plain(exportEntities(played, ['mira', 'gear#2', 'lamp']));
    expect(Object.keys(new Match(registry, load(quest(), { hero1: picked }), 1).state.entities)).toEqual(['parry', 'stance', 'mira', 'gear#2', 'lamp']);
    // A field its kind has a default for may be missing, as in an export from an earlier version.
    expect(imports(changed(picked, (doc) => { delete doc.entities[1].fields.worth; }))).toEqual([]);
    expect(imports(changed(picked, (doc) => { delete doc.entities[1].fields.owner; }))).toEqual(['invalid scenario.slots.hero1.entities.1.fields.owner']);
    expect(imports(changed(mira, (doc) => { delete doc.entities[0].built; }))).toContain('invalid scenario.slots.hero1.entities.0');
    expect(imports(changed(mira, (doc) => { doc.build.steps = []; }))).toEqual(['unknown scenario.slots.hero1.entities.0.built', 'unknown scenario.slots.hero1.entities.1.built']);
  });

  it('refuses a dangling link or field, and one to an entity the export does not hold (INV-2)', () => {
    const linked = (link: unknown) => changed(mira, (doc) => { doc.links.push(link); });
    expect(imports(linked({ rel: 'knows', from: 'mira', to: 'nothing' }))).toEqual(['unknown scenario.slots.hero1.links.3.to']);
    expect(imports(linked({ rel: 'loves', from: 'mira', to: 'parry' }))).toEqual(['unknown scenario.slots.hero1.links.3.rel']);
    expect(imports(linked({ rel: 'knows', from: 'gear#1', to: 'parry' }))).toEqual(['unknown scenario.slots.hero1.links.3.from']);
    // The skills come from content, so a match without it has none.
    expect(imports(mira, { content: undefined })).toContain('unknown scenario.slots.hero1.build.steps.0.scenario.entities.0.from');
    const otto = exportEntities(play(creation('otto'), [[]]), ['otto']);
    const toOtto = linked({ rel: 'rival', from: 'mira', to: 'otto' });
    expect(found(() => load(quest({ slots: { a: slot, b: slot } }), { a: toOtto, b: otto }))).toEqual(['unknown scenario.slots.a.links.3.to']);
    const picked = plain(exportEntities(play(quest(), [['forge']], { hero1: mira }), ['mira', 'gear#1', 'gear#2']));
    const owned = changed(picked, (doc) => { doc.entities[2].fields.owner = 'otto'; });
    expect(found(() => load(quest({ slots: { a: slot, b: slot } }), { a: owned, b: otto }))).toEqual(['unknown scenario.slots.a.entities.2.fields.owner']);
  });

  it('refuses an entity said to be one that no step left (INV-2)', () => {
    const from = (built: unknown) => imports(changed(mira, (doc) => { doc.entities[1].built = built; }));
    expect(from({ step: 0, id: 'gear#2' })).toEqual(['unknown scenario.slots.hero1.entities.1.built']);
    expect(from({ step: 0, id: 'constructor' })).toEqual(['unknown scenario.slots.hero1.entities.1.built']);
    expect(from({ step: 1, id: 'gear#1' })).toEqual(['unknown scenario.slots.hero1.entities.1.built']);
    // It is held to the one it says it is: the tutor's gear is worth more.
    expect(from({ step: 0, id: 'tutor' })).toEqual(['invalid scenario.slots.hero1.entities.1.fields.worth', 'invalid scenario.slots.hero1.entities.1.fields.styles']);
    expect(from({ step: -1, id: 'gear#1' })).toEqual(['schema scenario.slots.hero1.entities.1.built.step']);
  });

  it('refuses a character of another kind, one entity given twice, and a shared entity (INV-2)', () => {
    const boxed = play(creation('mira', { entities: [{ id: 'mira', kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }, { id: 'box', kind: 'chest' }] }), [[]]);
    expect(imports(exportEntities(boxed, ['box', 'mira']))).toContain('type scenario.slots.hero1.entities.0.kind');
    // The gear of one build is one thing, whatever id its copy has.
    const gear = (id: string) => changed(mira, (doc) => { doc.entities.push({ ...doc.entities[1], id }); });
    expect(imports(gear('gear#1'))).toEqual(['duplicate scenario.slots.hero1.entities.2', 'duplicate scenario.slots.hero1.entities.2.built']);
    expect(imports(gear('gear#2'))).toEqual(['duplicate scenario.slots.hero1.entities.2.built']);
    expect(imports(changed(mira, (doc) => { doc.entities.push({ id: 'mastery', kind: 'skill', fields: { power: 99 } }); }))).toEqual(['invalid scenario.slots.hero1.entities.2.kind']);
  });

  it('refuses a document that is not an export of this ruleset', () => {
    expect(imports({} as ExportDoc).every((line) => line.startsWith('schema scenario.slots.hero1.'))).toBe(true);
    expect(imports({ ...mira, format: 3 })).toEqual(['format scenario.slots.hero1.format']);
    expect(imports(changed(mira, (doc) => { doc.export.ruleset.id = 'other'; }))).toEqual(['version scenario.slots.hero1.export.ruleset']);
    expect(imports(changed(mira, (doc) => { doc.export.ruleset.version = '1.1.0'; }))).toEqual(['version scenario.slots.hero1.export.ruleset']);
    expect(imports(changed(mira, (doc) => { doc.export.extensions = ['more']; }))).toEqual(['version scenario.slots.hero1.export.extensions']);
  });

  it('imports under a compatible version of the ruleset, and refuses a build that version no longer allows', () => {
    const on = (base: any) => {
      const later = compile({ base });
      return found(() => load(quest(), { hero1: mira }, { content: contentOf(later) }, later));
    };
    expect(on(ruleset('1.2.0'))).toEqual([]);
    const strict = ruleset('1.2.0');
    strict.intents.train.gate = 'actor.level < 1';
    expect(on(strict)).toEqual(['invalid scenario.slots.hero1.build.steps.0']);
  });

  it('loads an export under the extensions that made it', () => {
    const extension = { format: 5, extension: { id: 'more', version: '1.0.0' }, extends: { id: 'guild', version: '1.0.0' }, enums: { mood: ['calm'] } };
    const more = compile({ base: ruleset(), extensions: [extension] });
    const options = { content: contentOf(more) };
    const match = new Match(more, load(creation(), undefined, options, more), 1);
    choose(match, 'me', 'stop');
    match.advance();
    const doc = exportEntities(match, ['mira']);
    expect(doc.export.extensions).toEqual(['more']);
    expect(found(() => load(quest(), { hero1: doc }, options, more))).toEqual([]);
    expect(imports(doc)).toEqual(['version scenario.slots.hero1.export.extensions']);
  });
});

describe('the links of an import', () => {
  const why = (doc: ExportDoc, options: ScenarioOptions = {}) => issuesOf(() => load(quest(), { hero1: doc }, options)).map(({ path, message }) => `${path}: ${message}`);
  const none = (link: string) => `no build step left the link ${link}, and "knows" does not say carry`;

  it('refuses one added, dropped or changed on a relation that does not carry, naming it and both entities (INV-2)', () => {
    const unread = quest({ entities: [{ from: 'unused' }] });
    const links = (change: (all: any[]) => void) => issuesOf(() => load(unread, { hero1: changed(mira, (doc) => change(doc.links)) }))
      .map(({ code, path, message }) => `${code} ${path}: ${message}`);
    const lacks = 'invalid scenario.slots.hero1.links: a build step left the link "mira" knows "parry", which the export lacks, and "knows" does not say carry';
    expect(links((all) => { all.push({ rel: 'knows', from: 'mira', to: 'unused' }); })).toEqual([`invalid scenario.slots.hero1.links.3: ${none('"mira" knows "unused"')}`]);
    expect(links((all) => { all.shift(); })).toEqual([lacks]);
    expect(links((all) => { all[0].to = 'unused'; })).toEqual([lacks, `invalid scenario.slots.hero1.links.0: ${none('"mira" knows "unused"')}`]);
    // One link is one link.
    expect(links((all) => { all.push(all[0]); })).toEqual([`invalid scenario.slots.hero1.links.3: ${none('"mira" knows "parry"')}`]);
  });

  it('refuses one that play made outside a build on a relation that does not carry (INV-2)', () => {
    const novice = plain(exportEntities(play(creation(), [[]]), ['mira']));
    const taught = plain(exportEntities(play(quest({ entities: [{ from: 'unused' }] }), [['learn']], { hero1: novice }), ['mira']));
    expect(why(taught, {})).toEqual([`scenario.slots.hero1.links.0: ${none('"mira" knows "unused"')}`]);
  });

  it('refuses one to what no step built, on a relation that does not carry (INV-2)', () => {
    const met = plain(exportEntities(play(quest({ entities: [{ id: 'foe', kind: 'hero', fields: { seat: 'party', pos: [1, 1] } }] }), [[], []], { hero1: mira }), ['mira', 'foe']));
    expect(why(met)).toEqual([]);
    expect(why(changed(met, (doc) => { doc.links.push({ rel: 'rival', from: 'mira', to: 'foe' }); }))).toEqual([
      'scenario.slots.hero1.links.2: no build step left the link "mira" rival "foe", and "rival" does not say carry',
    ]);
  });

  it('takes those that play made or broke on a relation that carries', () => {
    const picked = plain(exportEntities(play(quest(), [['forge']], { hero1: mira }), ['mira', 'gear#1', 'gear#2']));
    expect(new Match(registry, load(quest(), { hero1: picked }), 1).state.links.carries).toEqual([['mira', 'gear#1'], ['mira', 'gear#2']]);
    expect(new Match(registry, load(quest(), { hero1: changed(picked, (doc) => { doc.links = doc.links.filter((link: any) => link.rel !== 'carries'); }) }), 1).state.links.carries).toBeUndefined();
  });

  it('may leave out one to an entity left behind', () => {
    const base = ruleset();
    delete base.relations.carries.carry;
    const on = compile({ base });
    const options = { content: contentOf(on) };
    const match = new Match(on, load(creation(), undefined, options, on), 1);
    for (const intent of ['forge', 'stop']) choose(match, match.advance()!.seat, intent);
    match.advance();
    const [alone, both] = [['mira'], ['mira', 'gear#1']].map((ids) => plain(exportEntities(match, ids)));
    expect(found(() => load(quest(), { hero1: alone }, options, on))).toEqual([]);
    expect(found(() => load(quest(), { hero1: both }, options, on))).toEqual([]);
    both.links = [];
    expect(found(() => load(quest(), { hero1: both }, options, on))).toEqual(['invalid scenario.slots.hero1.links']);
  });
});

describe('a link of an export', () => {
  it('is refused when given twice, whether or not its relation carries (INV-2)', () => {
    // One that doesn't carry is refused first as one more than the steps left.
    for (const [rel, code] of [['carries', 'duplicate'], ['knows', 'invalid']]) {
      const at = mira.links.findIndex((link) => link.rel === rel);
      const twice = changed(mira, (doc) => { doc.links.push(doc.links[at]); });
      expect(imports(twice)).toEqual([`${code} scenario.slots.hero1.links.${mira.links.length}`]);
    }
  });
});

describe('characters with ids in common', () => {
  const two = { a: slot, b: { kind: 'hero', fields: { seat: 'party', pos: [4, 4] } } };
  const party = (extra: Record<string, unknown> = {}) => quest({ slots: two, ...extra });
  const idsOf = (match: Match) => Object.keys(match.state.entities);
  /** Another hero called Mira, from the same scenario, whose gear has the id of the first one's and is not the same gear. */
  const other = plain(exportEntities(play(creation(), [['forge', 'train', 'train', 'learn', 'fight', 'forge']], undefined, {}, 7), ['mira', 'gear#1', 'gear#2']));

  it('enter one match, and the links and references of each reach its own', () => {
    const base = ruleset();
    base.kinds.hero.fields.pack = { type: 'list<gear>', default: [], carry: true };
    base.kinds.hero.fields.worn = { type: 'map<string,gear>', default: {}, carry: true };
    base.intents.pack = { actor: 'hero', effects: [{ set: { 'actor.pack': 'actor.carries' } }, { each: 'g', in: 'actor.carries', do: [{ set: { 'actor.worn[g.id]': 'g' } }] }] };
    base.flow[0].do[0].prompt.offer.push('pack');
    const on = compile({ base });
    const options = { content: contentOf(on) };
    const build = (intents: string[]) => {
      const match = new Match(on, load(creation(), undefined, options, on), 1);
      for (const intent of [...intents, 'pack', 'stop']) choose(match, match.advance()!.seat, intent);
      match.advance();
      return plain(exportEntities(match, ['mira', 'gear#1']));
    };
    const [a, b] = [build(['learn', 'forge']), build(['forge', 'train'])];
    const { entities, links } = new Match(on, load(party(), { a, b }, options, on), 1).state;
    expect(Object.keys(entities)).toEqual(['parry', 'stance', 'mira', 'hero#2', 'gear#1', 'gear#2']);
    expect(links.carries).toEqual([['mira', 'gear#1'], ['hero#2', 'gear#2']]);
    expect(entities['gear#1'].fields.owner).toBe('mira');
    expect(entities['gear#2'].fields.owner).toBe('hero#2');
    expect(entities['hero#2'].fields.pack).toEqual(['gear#2']);
    // The key is text, and stays as it is.
    expect(entities['hero#2'].fields.worn).toEqual({ 'gear#1': 'gear#2' });
  });

  it('get the same new ids every time, whatever the order the characters are given in (INV-3)', () => {
    const one = play(party(), [['forge'], ['fight']], { a: mira, b: other });
    const two = play(party(), [['forge'], ['fight']], { b: plain(other), a: plain(mira) });
    expect(two.log).toEqual(one.log);
    // The second Mira's `gear#2` is free, so it is kept, and passed over for her `gear#1`.
    expect(idsOf(one).slice(0, 7)).toEqual(['parry', 'stance', 'mira', 'hero#2', 'gear#1', 'gear#3', 'gear#2']);
    expect(one.state.entities['gear#3'].fields).toEqual({ ...other.entities[1].fields, owner: 'hero#2', wear: 2 });
  });

  it('write a log that folds and replays by itself (INV-4)', () => {
    const match = play(party(), [['forge', 'fight'], ['scrap']], { a: mira, b: other });
    const log = plain(match.log) as GameEvent[];
    expect(fold(log)).toEqual(match.state);
    expect(replay(registry, load(party(), { a: mira, b: other }), log).state).toEqual(match.state);
  });

  it('give way to what the scenario and its content make, whose ids stay', () => {
    const named = quest({ entities: [{ id: 'mira', kind: 'chest' }] });
    const { entities, links } = new Match(registry, load(named, { hero1: mira }), 1).state;
    expect(entities.mira.kind).toBe('chest');
    expect(entities['hero#1'].fields.level).toBe(2);
    expect(entities['gear#1'].fields.owner).toBe('hero#1');
    expect(links.knows).toEqual([['hero#1', 'parry'], ['hero#1', 'stance']]);
    // A hero named as a shared entry is a hero, and does not bring the entry along.
    const unused = plain(exportEntities(play(creation('unused'), [['forge']]), ['unused', 'gear#1']));
    expect(idsOf(new Match(registry, load(quest(), { hero1: unused }), 1))).toEqual(['parry', 'stance', 'unused', 'gear#1']);
    const beside = new Match(registry, load(quest({ entities: [{ from: 'unused' }] }), { hero1: unused }), 1).state.entities;
    expect(beside.unused.kind).toBe('skill');
    expect(beside['gear#1'].fields.owner).toBe('hero#1');
  });

  it('play, export and import again, and the longer history still proves them', () => {
    const lesson = party({ scenario: { id: 'lesson' }, build: true });
    let [a, b] = [mira, other];
    const names = (doc: ExportDoc) => doc.entities.map(({ id }) => id);
    for (const [round, doc] of [party(), lesson, party(), lesson, party()].entries()) {
      const match = play(doc, [['fight', 'forge'], ['fight']], { a, b }, {}, round);
      const [heroA, heroB] = Object.entries(match.state.entities).flatMap(([id, { kind }]) => (kind === 'hero' ? [id] : []));
      [a, b] = [heroA, heroB].map((id) => plain(exportEntities(match, [id, ...match.state.links.carries.flatMap(([from, to]) => (from === id ? [to] : []))])));
      expect(names(b)[0]).toBe('hero#2');
      expect([a, b].map((one) => one.entities[0].fields.level)).toEqual([2, 3]);
      expect(imports(a)).toEqual([]);
      expect(imports(b)).toEqual([]);
      // What was built stays provable under its new id, and a cheat stays one.
      expect(imports(changed(b, (copy) => { copy.entities[0].fields.level = 2; }))).toEqual(['invalid scenario.slots.hero1.entities.0.fields.level']);
      expect(imports(changed(b, (copy) => { copy.links = copy.links.filter((link: any) => link.to !== 'parry'); }))).toEqual(['invalid scenario.slots.hero1.links']);
      const traded = changed(b, (copy) => { [copy.entities[0].built, copy.entities[1].built] = [copy.entities[1].built, copy.entities[0].built]; });
      expect(imports(traded)).toContain('invalid scenario.slots.hero1.entities.0.kind');
    }
    expect(a.build.steps.map(({ scenario }) => scenario.scenario.id)).toEqual(['creation', 'creation', 'lesson', 'lesson']);
    expect(b.build.steps).toEqual(a.build.steps);
    // Alone she keeps the id she has now, and meeting a first Mira again changes nothing.
    expect(idsOf(new Match(registry, load(quest(), { hero1: b }), 1))).toContain('hero#2');
    expect(found(() => load(party(), { a: mira, b }))).toEqual([]);
  });

  it('may be one export given twice, and each goes on as a character of its own', () => {
    let [a, b] = [mira, mira];
    const lesson = party({ scenario: { id: 'lesson' }, build: true });
    for (const doc of [party(), lesson, party()]) {
      const match = play(doc, doc === lesson ? [['train'], []] : [[], []], { a, b });
      const [first, second] = Object.keys(match.state.entities).filter((id) => match.state.entities[id].kind === 'hero');
      const gear = (hero: string) => Object.keys(match.state.entities).find((id) => match.state.entities[id].fields.owner === hero)!;
      expect(second).toBe('hero#2');
      [a, b] = [first, second].map((id) => plain(exportEntities(match, [id, gear(id)])));
    }
    expect([a, b].map(({ entities }) => entities[0].fields.level)).toEqual([3, 2]);
    expect(a.build.steps.map(({ scenario }) => scenario.scenario.id)).toEqual(['creation', 'creation', 'lesson']);
    expect(b.build.steps).toEqual(a.build.steps);
    // Taken from two points of one life, she has one history for each.
    expect(play(party(), [[], []], { a: mira, b: a }).scenario.history!.steps).toHaveLength(4);
  });

  it('hold a reference the export lacks to be missing, even when a new id is the same (INV-2)', () => {
    const picked = plain(exportEntities(play(quest(), [['forge']], { hero1: other }), ['mira', 'gear#1', 'gear#2', 'gear#3']));
    const dangling = changed(picked, (doc) => { doc.entities[3].fields.owner = 'hero#2'; });
    expect(found(() => load(party(), { a: mira, b: dangling }))).toEqual(['unknown scenario.slots.b.entities.3.fields.owner']);
  });

  it('do not lend their build to what core makes later, nor their ids once they are gone', () => {
    const match = play(quest(), [['scrap', 'forge']], { hero1: mira });
    expect(Object.keys(match.state.entities).filter((id) => id.startsWith('gear#'))).toEqual(['gear#2']);
    const again = plain(exportEntities(match, ['mira', 'gear#2']));
    expect(again.entities[0].built).toEqual({ step: 0, id: 'mira' });
    expect(again.entities[1].built).toBeUndefined();
    expect(imports(again)).toEqual([]);
  });

  it('keep an id held as text as it was, and bring nothing of what they recalled', () => {
    const base = ruleset();
    base.kinds.hero.fields.motto = { type: 'string', default: '', carry: true, public: true };
    base.reports = { contact: { subject: 'gear', fields: { worth: 'int' } } };
    base.intents.study = {
      actor: 'hero',
      effects: [{ each: 'g', in: 'actor.carries', do: [
        { observe: { to: 'actor', report: 'contact', key: 'g.id', subject: 'g', with: { worth: 'g.worth' } } }, { set: { 'actor.motto': 'g.id' } },
      ] }],
    };
    base.flow[0].do[0].prompt.offer.push('study');
    const on = compile({ base });
    const options = { content: contentOf(on) };
    const run = (doc: unknown, intents: string[][], entrants?: Record<string, ExportDoc>) => {
      const match = new Match(on, load(doc, entrants, options, on), 1);
      for (const mine of intents) for (const intent of [...mine, 'stop']) choose(match, match.advance()!.seat, intent);
      match.advance();
      return match;
    };
    const made = run(creation(), [['forge', 'study']]);
    expect(Object.keys(made.state.experience.mira.contact)).toEqual(['gear#1']);
    const doc = plain(exportEntities(made, ['mira', 'gear#1']));
    const met = run(party(), [[], ['study']], { a: doc, b: doc });
    expect(met.scenario.setup.flatMap((write) => (write.t === 'create' && write.kind === 'hero' ? [write.fields.motto] : []))).toEqual(['gear#1', 'gear#1']);
    // Only what she studied here, by the id it has here.
    expect(met.state.experience.mira).toBeUndefined();
    expect(Object.keys(met.state.experience['hero#2'].contact)).toEqual([met.state.links.carries[1][1]]);
    expect(met.state.entities['hero#2'].fields.motto).toBe(met.state.links.carries[1][1]);
    expect(met.state.links.carries[1][1]).not.toBe('gear#1');
  });
});

describe('the steps of a build', () => {
  const refusal = (doc: ExportDoc, options: ScenarioOptions = {}) => {
    const issues = issuesOf(() => load(quest(), { hero1: doc }, options));
    expect(issues.length).toBeGreaterThan(0);
    return issues[0];
  };

  it('refuses a choice the rules do not allow, naming the step and the entry', () => {
    const at = mira.build.steps[0].log.findIndex((entry) => entry.t === 'intent' && entry.intent === 'learn');
    const issue = refusal(changed(mira, (doc) => { doc.build.steps[0].log[at].intent = 'cheat'; }));
    expect(issue).toMatchObject({ code: 'invalid', path: 'scenario.slots.hero1.build.steps.0' });
    expect(issue.message).toMatch(new RegExp(`step 0: .*entry ${at}\\b`));
  });

  it('refuses a log that is cut short, had its dice chosen, or is not one', () => {
    expect(refusal(changed(mira, (doc) => { doc.build.steps[0].log.pop(); })).message).toMatch(/has not ended/);
    expect(refusal(changed(mira, (doc) => { doc.build.steps[0].log = []; })).message).toMatch(/entry 0/);
    const match = new Match(registry, load(creation()), 1, { rolls: [1] });
    choose(match, 'me', 'fight');
    choose(match, 'me', 'stop');
    match.advance();
    const lucky = changed(mira, (doc) => { doc.build.steps[0].log = plain(match.log); });
    expect(refusal(lucky).message).toMatch(/roll at entry \d+ was overridden/);
  });

  it('refuses a scenario that is no build, is refused itself, or is not the one played', () => {
    expect(refusal(changed(mira, (doc) => { delete doc.build.steps[0].scenario.build; })).message).toMatch(/step 0: .*build/);
    expect(refusal(changed(mira, (doc) => { doc.build.steps[0].scenario.board = 1; })).path).toBe('scenario.slots.hero1.build.steps.0.scenario.board');
    expect(refusal(changed(mira, (doc) => { doc.build.steps[0].scenario.entities[1].fields.level = 3; })).message).toMatch(/step 0: .*entry 0.*scenarioHash/);
    // Its content is the caller's, as the scenario's own is.
    expect(refusal(mira, { content: contentOf(registry, 2) }).message).toMatch(/scenarioHash/);
  });

  it('replays a step on a map from the maps the scenario is given', () => {
    const map = (id: string, rows: string[]) => ({ format: 5, map: { id }, ruleset: { id: 'guild', version: '1.0.0' }, legend: { '.': {} }, rows });
    const { space: _space, ...mapped } = creation();
    const maps = { hall: map('hall', ['...', '...']) };
    const doc = plain(exportEntities(play({ ...mapped, map: 'hall' }, [['train']], undefined, { maps }), ['mira']));
    expect(doc.build.steps[0].scenario.map).toBe('hall');
    expect(imports(doc, { maps })).toEqual([]);
    expect(imports(doc)).toEqual(['unknown scenario.slots.hero1.build.steps.0.scenario.map']);
    expect(refusal(doc, { maps: { hall: map('hall', ['..', '..']) } }).message).toMatch(/step 0: .*entry 0.*mapHash/);
  });

  // A build on characters made elsewhere. Its flow opens with writes like the setup's own when `opens` is given.
  const lesson = (extra: Record<string, unknown> = {}) => scenarioDoc({
    scenario: { id: 'lesson' }, build: true, seats: { party: {} },
    entities: [{ from: 'unused' }, { id: 'desk', kind: 'chest' }], slots: { hero1: slot }, ...extra,
  });

  it('refuses a step under the key `characters`, as it does any unknown key (INV-2)', () => {
    const doc = plain(exportEntities(play(lesson(), [['train']], { hero1: mira }), ['mira']));
    const old = changed(doc, (copy) => { const step = copy.build.steps[1]; step.characters = step.entrants; delete step.entrants; });
    expect(imports(old).some((issue) => issue.includes('build.steps.1'))).toBe(true);
    expect(found(() => load(quest(), undefined, { characters: { hero1: mira } } as ScenarioOptions))).toContain('invalid scenario.slots.hero1');
  });

  it('adds a step for each later build, and imports the longer history', () => {
    const second = play(lesson(), [['train', 'forge', 'scrap', 'forge']], { hero1: plain(exportEntities(play(quest(), [['fight']], { hero1: mira }), ['mira', 'gear#1'])) });
    const ids = Object.keys(second.state.entities).filter((id) => id.startsWith('gear#'));
    const doc = plain(exportEntities(second, ['mira', ...ids]));
    expect(doc.build.steps.map(({ scenario }) => scenario.scenario.id)).toEqual(['creation', 'lesson']);
    expect(doc.entities[0].fields.level).toBe(3);
    const after = new Match(registry, load(quest(), { hero1: doc }), 1).state;
    expect(after.entities.mira.fields.level).toBe(3);
    // What an earlier step left of the character is not what the last one did.
    expect(imports(changed(doc, (copy) => { copy.entities[0].fields.level = 2; }))).toContain('invalid scenario.slots.hero1.entities.0.fields.level');
    // The second step's own start is held to the first's end.
    const at = doc.build.steps[1].log.findIndex((entry) => entry.t === 'create' && entry.id === 'mira');
    const issue = refusal(changed(doc, (copy) => { copy.build.steps[1].log[at].fields.level = 1; }));
    expect(issue.path).toBe('scenario.slots.hero1.build.steps.1');
    expect(issue.message).toMatch(new RegExp(`step 1: .*entry ${at}\\b`));
    // So is the character it was given, and what the first left can go on only once.
    const given = (change: (party: any, copy: any) => void) => refusal(changed(doc, (copy) => { change(copy.build.steps[1].entrants.hero1, copy); }));
    expect(given((party) => { party.entities[0].fields.level = 1; }).path).toBe('scenario.slots.hero1.build.steps.1.scenario.slots.hero1.entities.0.fields.level');
    expect(given((party) => { party.links = []; }).path).toBe('scenario.slots.hero1.build.steps.1.scenario.slots.hero1.links');
    expect(given((_party, copy) => { delete copy.build.steps[1].entrants; }).path).toBe('scenario.slots.hero1.build.steps.1.scenario.slots.hero1');
    expect(given((_party, copy) => { copy.entities[0].built = { step: 0, id: 'mira' }; })).toMatchObject({ code: 'duplicate', path: 'scenario.slots.hero1.entities.0.built' });
    // A third step, on that.
    const third = exportEntities(play(lesson(), [['learn']], { hero1: doc }), ['mira']);
    expect(third.build.steps).toHaveLength(3);
    expect(imports(plain(third))).toEqual([]);
  });

  it('tells the characters of a step from what its flow makes first', () => {
    const base = ruleset();
    base.flow = [{ create: { kind: 'chest' } }, { create: { kind: 'chest' } }, ...base.flow];
    const on = compile({ base });
    const options = { content: contentOf(on) };
    const run = (doc: unknown, entrants?: Record<string, ExportDoc>) => {
      const match = new Match(on, load(doc, entrants, options, on), 1);
      for (let decision = match.advance(); decision; decision = match.advance()) choose(match, decision.seat, 'stop');
      return match;
    };
    const [a, b] = ['ann', 'bob'].map((id) => exportEntities(run(creation(id)), [id]));
    const both = lesson({ slots: { x: slot, y: { kind: 'hero', fields: { seat: 'party', pos: [4, 4] } } }, links: [{ rel: 'needs', from: 'unused', to: 'unused' }] });
    const doc = plain(exportEntities(run(both, { x: a, y: b }), ['bob', 'ann']));
    expect(doc.build.steps).toHaveLength(3);
    expect(doc.entities[0].fields.pos).toEqual({ x: 4, y: 4 });
    expect(found(() => load(quest(), { hero1: doc }, options, on))).toEqual([]);
  });

  it('keeps one copy of a step that several characters share', () => {
    const otto = exportEntities(play(creation('otto'), [[]]), ['otto']);
    const party = quest({ slots: { a: slot, b: slot } });
    let [a, b] = [mira, otto];
    for (let round = 0; round < 3; round++) {
      const match = play(party, [['fight'], ['fight']], { a, b }, {}, round);
      [a, b] = [['mira', 'gear#1'], ['otto']].map((ids) => plain(exportEntities(match, ids)));
    }
    expect(a.build.steps).toHaveLength(2);
    expect(b.build.steps).toEqual(a.build.steps);
  });

  it('is not confused by an entity of the same id that another character\'s build left behind', () => {
    const otto = exportEntities(play(creation('otto'), [['learn', 'forge']]), ['otto']);
    const match = play(quest({ slots: { a: slot, b: slot } }), [[], []], { a: mira, b: otto });
    expect(imports(plain(exportEntities(match, ['mira', 'gear#1'])))).toEqual([]);
  });

  it('leaves the scenario hash as it is without slots', () => {
    const { build: _build, ...unmarked } = creation() as Record<string, unknown>;
    expect(hashScenario(load(creation()))).toBe(hashScenario(load(unmarked)));
  });
});

describe('a link that exists is not made again', () => {
  const pairs = (match: Match, rel: string) => match.state.links[rel] ?? [];
  const mine = { rel: 'carries', from: 'mira', to: 'gear#1' };
  const knows = { rel: 'knows', from: 'mira', to: 'parry' };
  /** Plays `doc` with one hero who stops, and gives the export of `ids`. */
  const exported = (doc: unknown, entrants?: Record<string, ExportDoc>, ids = ['mira', 'gear#1']) =>
    plain(exportEntities(play(doc, [[]], entrants), ids));

  it('by a referee, so that the character is taken on (INV-2)', () => {
    const doc = quest({ seats: { party: {}, dm: { referee: true } } });
    const match = new Match(registry, load(doc, { hero1: mira }), 1);
    match.advance();
    const before = match.log.length;
    match.author('dm', [{ link: mine }, { link: knows }]);
    expect(match.log).toHaveLength(before);
    choose(match, 'party', 'stop');
    match.advance();
    expect(imports(plain(exportEntities(match, ['mira', 'gear#1'])))).toEqual([]);
  });

  it('by a scenario that repeats one its character brings (INV-2)', () => {
    const doc = exported(quest({ links: [mine, knows] }), { hero1: mira });
    expect(doc.links).toEqual(mira.links);
    expect(imports(doc)).toEqual([]);
  });

  it('by a build scenario that gives one twice (INV-2)', () => {
    const entities = [{ from: 'parry' }, { id: 'mira', kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }, { id: 'ring', kind: 'gear', fields: { owner: 'mira' } }];
    const links = [{ rel: 'carries', from: 'mira', to: 'ring' }, knows];
    const doc = exported(creation('mira', { entities, links: [...links, ...links] }), undefined, ['mira', 'ring']);
    expect(doc.links).toEqual([links[0], knows]);
    expect(imports(doc)).toEqual([]);
  });

  it('by a content entry that gives one twice, shared or a template (INV-2)', () => {
    const twice = loadContent(registry, [{
      format: 5, content: { id: 'twice', version: '1.0.0' }, ruleset: { id: 'guild', version: '1.0.0' },
      entries: {
        stance: { kind: 'skill', fields: { power: 1 } },
        parry: { kind: 'skill', fields: { power: 1 }, links: [{ rel: 'needs', to: 'stance' }, { rel: 'needs', to: 'stance' }] },
        page: { kind: 'hero', fields: { seat: 'me', pos: [1, 1] } },
        squire: { kind: 'hero', links: [{ rel: 'rival', to: 'page' }, { rel: 'rival', to: 'page' }, { rel: 'knows', to: 'parry' }] },
      },
    }]);
    const match = new Match(registry, load(scenarioDoc({ entities: [{ id: 'bob', from: 'squire', fields: { seat: 'me', pos: [0, 0] } }] }), undefined, { content: twice }), 1);
    expect(pairs(match, 'needs')).toEqual([['parry', 'stance']]);
    expect(pairs(match, 'rival')).toEqual([['bob', 'bob/page']]);
  });

  const ring = { rel: 'carries', from: 'mira', to: 'ring' };
  const repeated = scenarioDoc({
    seats: { me: {}, dm: { referee: true } },
    entities: [{ id: 'mira', kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }, { id: 'ring', kind: 'gear', fields: { owner: 'mira' } }],
    links: [ring, { ...ring }],
  });

  it('by a scenario without a build, slots or placements (INV-4)', () => {
    const match = play(repeated, [['fight']]);
    expect(pairs(match, 'carries')).toEqual([['mira', 'ring']]);
    expect(match.log.filter((entry) => entry.t === 'link')).toHaveLength(1);
    expect(match.state.entities.ring.fields.wear).toBe(1);
    expect(replay(registry, load(repeated), match.log).state).toEqual(match.state);
  });

  it('by a referee in a batch that removes and restores it (INV-4)', () => {
    const match = new Match(registry, load(repeated), 1);
    match.advance();
    const before = match.log.length;
    match.author('dm', [{ link: ring }, { unlink: ring }, { link: ring }, { link: ring }]);
    expect(match.log.slice(before).map((entry) => entry.t)).toEqual(['unlink', 'link']);
    expect(replay(registry, load(repeated), plain(match.log)).log).toEqual(match.log);
  });

  it('on replay, so a log with a referee\'s repeat diverges at that entry (INV-4)', () => {
    const match = new Match(registry, load(repeated), 1);
    match.advance();
    const log = plain(match.log);
    const logged: GameEvent = { seq: log.length, t: 'link', ...ring, by: 'dm', pending: true };
    expect(() => replay(registry, load(repeated), [...log, logged])).toThrow(expect.objectContaining({
      code: 'diverged', message: expect.stringContaining(`entry ${log.length}`),
    }));
  });
});

describe('a project', () => {
  const dir = mkdtempSync(join(tmpdir(), 'export-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const put = (path: string, doc: unknown) => {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), stringify(doc));
  };
  put('ruleset.yaml', ruleset());
  put('scenarios/creation.yaml', creation('mira', { entities: [{ id: 'mira', kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }] }));
  put('scenarios/quest.yaml', quest());

  it('lists a scenario with slots apart, and loads it when given its characters', () => {
    const project = loadProject(dir);
    expect(Object.keys(project.scenarios)).toEqual(['creation']);
    expect(Object.keys(project.slotted)).toEqual(['quest']);
    const match = new Match(project.registry, project.scenarios.creation, 1);
    choose(match, 'me', 'stop');
    match.advance();
    const { doc, load: fill } = project.slotted.quest;
    expect(Object.keys(doc.slots!)).toEqual(['hero1']);
    expect(fill({ hero1: exportEntities(match, ['mira']) }).setup).toHaveLength(1);
    expect(found(() => fill({}))).toEqual(['invalid scenario.slots.hero1']);
  });

  it('refuses one with a fault that no character would mend (INV-2)', () => {
    const refused = (extra: Record<string, unknown>) => {
      put('scenarios/quest.yaml', quest(extra));
      return found(() => loadProject(dir));
    };
    expect(refused({ slots: { hero1: null }, entities: [{ id: 'x', kind: 'dragon' }] })).toEqual(['schema scenario.slots.hero1']);
    const bob = (fields: Record<string, unknown>) => ({ id: 'bob', kind: 'hero', fields: { seat: 'party', pos: [1, 1], ...fields } });
    expect(refused({ entities: [bob({ hp: 999 })] })).toEqual(['invalid scenario.entities.bob']);
    expect(refused({ entities: [bob({})], links: [{ rel: 'carries', from: 'bob', to: 'bob' }] })).toEqual(['type scenario.links.0.to']);
    // No character can be a shared entity, so a missing one is missing.
    expect(refused({ entities: [bob({})], links: [{ rel: 'knows', from: 'bob', to: 'nothing' }] })).toEqual(['unknown scenario.links.0.to']);
  });

  it('leaves a link that may name what a character brings until it is given one (INV-2)', () => {
    const bob = { id: 'bob', kind: 'hero', fields: { seat: 'party', pos: [1, 1] } };
    put('scenarios/quest.yaml', quest({ entities: [bob], links: [{ rel: 'rival', from: 'bob', to: 'mira' }, { rel: 'carries', from: 'mira', to: 'gear#9' }] }));
    const { load: fill } = loadProject(dir).slotted.quest;
    expect(found(() => fill({}))).toEqual(['invalid scenario.slots.hero1']);
    // Given its character, a link that names nothing is refused.
    const doc = exportEntities(play(scenarioDoc({ scenario: { id: 'creation' }, build: true, entities: [{ id: 'mira', kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }] }), [[]]), ['mira']);
    expect(found(() => fill({ hero1: doc }))).toEqual(['unknown scenario.links.1.to']);
  });

  it('leaves a check that reads what a character may bring until it is given one', () => {
    const rules = ruleset();
    const check = (that: string) => ({ that, message: that });
    rules.relations.sits = { from: 'chest', to: 'hero' };
    rules.kinds.chest.checks = [
      check('all.hero.size() > 1'),
      check('all.hero[1].level > 0'),
      // Over two links: to Bob, and from Bob to who has yet to arrive.
      check('self.sits.all(h, h.rival.size() > 0)'),
    ];
    const where = mkdtempSync(join(tmpdir(), 'export-'));
    const write = (path: string, doc: unknown) => {
      mkdirSync(join(where, path, '..'), { recursive: true });
      writeFileSync(join(where, path), stringify(doc));
    };
    write('ruleset.yaml', rules);
    write('scenarios/quest.yaml', quest({
      seats: { party: {}, me: {} },
      entities: [{ id: 'camp', kind: 'chest' }, { id: 'bob', kind: 'hero', fields: { seat: 'me', pos: [1, 1] } }],
      links: [{ rel: 'sits', from: 'camp', to: 'bob' }, { rel: 'rival', from: 'bob', to: 'mira' }],
    }));
    const { load: fill } = loadProject(where).slotted.quest;
    expect(found(() => fill({}))).toEqual(['invalid scenario.slots.hero1']);
    const doc = exportEntities(play(scenarioDoc({ scenario: { id: 'creation' }, build: true, entities: [{ id: 'mira', kind: 'hero', fields: { seat: 'me', pos: [0, 0] } }] }), [[]]), ['mira']);
    expect(Object.keys(fill({ hero1: doc }).doc.slots!)).toEqual(['hero1']);
    rmSync(where, { recursive: true, force: true });
  });

  it('leaves the check of a shared entity that counts who links to it (INV-2)', () => {
    const rules = ruleset();
    rules.relations.knows.inverse = 'knownBy';
    // It holds with no one, as the content is checked, and with two, but not with one.
    rules.kinds.skill.checks = [{ that: 'self.knownBy.size() != 1', message: 'one knows it' }];
    const on = compile({ base: rules });
    const skills = contentOf(on);
    const doc = quest({ entities: [{ id: 'bob', kind: 'hero', fields: { seat: 'party', pos: [1, 1] } }], links: [{ rel: 'knows', from: 'bob', to: 'parry' }] });
    const reaching = { ...doc, entities: [{ from: 'parry' }, ...(doc as any).entities] };
    expect(found(() => loadScenario(on, reaching, { content: skills }))).toEqual(['invalid scenario.slots.hero1']);
  });

  it('refuses one with anything else wrong, and a second of the same id', () => {
    put('scenarios/quest.yaml', quest({ slots: { hero1: { kind: 'dragon' } } }));
    expect(found(() => loadProject(dir))).toEqual(['unknown scenario.slots.hero1.kind']);
    put('scenarios/quest.yaml', quest({ scenario: { id: 'creation' } }));
    expect(found(() => loadProject(dir))).toEqual(['duplicate scenarios.creation']);
  });
});
