// Building characters with the test classes of tests/fixtures/dnd-classes, for the tests of creation and levels.

import { existsSync } from 'node:fs';
import { listedModules } from '../src/compile/modules.ts';
import { compile, exportEntities, loadContent, loadScenario, Match, type ContentLibrary, type ExportDoc, type Registry } from '../src/index.ts';
import { loadKit, readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';

const NAME = 'dnd-5e-2024';
const FIXTURES = 'tests/fixtures/dnd-classes';
export const CLASSES = ['adept', 'sentry', 'binder'];

/** A module by name: a test fixture, or else a module of the ruleset. */
const moduleDoc = (name: string) => {
  const fixture = `${FIXTURES}/${name}.yaml`;
  return readYaml(existsSync(fixture) ? fixture : `rulesets/${NAME}/modules/${name}.yaml`) as Record<string, any>;
};

/** The shipped ruleset with the modules named, those it does not list added after its own. */
export function classRegistry(names: string[] = CLASSES, extra: Record<string, unknown>[] = []): Registry {
  const base = structuredClone(readYaml(`rulesets/${NAME}/ruleset.yaml`)) as { ruleset: { version: string }; modules: string[] };
  const { version } = base.ruleset;
  const added = [...names.map(moduleDoc), ...extra as Record<string, any>[]]
    .map((doc) => ({ ...doc, ruleset: { id: NAME, version } }));
  // A module of the ruleset that is listed already keeps its place.
  base.modules.push(...added.map((doc) => (doc as any).module.id).filter((id) => !base.modules.includes(id)));
  const modules = Object.fromEntries(added.map((doc) => [(doc as any).module.id, doc]));
  return compile({ kit: loadKit(), base, modules: listedModules(base, { ...readProject(`rulesets/${NAME}`).modules, ...modules }) });
}

export const registry = classRegistry();

const hasAdept = (reg: Registry) => reg.intents.has('adeptStyle');
/** The spells of `casting-content.yaml` come with the Scribe, whom only the tests of casting list. */
const hasScribe = (reg: Registry) => (reg.enums.get('className') as readonly string[]).includes('scribe');

export const contentFor = (reg: Registry): ContentLibrary => loadContent(reg, [
  readYaml(`rulesets/${NAME}/content/characters.yaml`),
  ...['content', ...(hasAdept(reg) ? ['adept-content'] : []), ...(hasScribe(reg) ? ['casting-content'] : [])]
    .map((name) => ({ ...(readYaml(`${FIXTURES}/${name}.yaml`) as object), ruleset: { id: NAME, version: reg.version } })),
]);

/** What brings the tests' weapons, armor and spells into a match. */
export const catalogues = (reg: Registry) => [
  { id: 'stock', from: 'stock' }, ...(hasAdept(reg) ? [{ id: 'spellbook', from: 'spellbook' }] : []), ...(hasScribe(reg) ? [{ id: 'library', from: 'library' }] : []),
];

const scenario = (reg: Registry, id: string, extra: Record<string, unknown>) => ({
  format: 4, scenario: { id }, ruleset: { id: NAME, version: reg.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, ...extra,
});

/** A scenario that creates the character `hero`. */
export const creation = (fields: Record<string, unknown> = {}, reg = registry) => scenario(reg, 'creation', {
  build: true,
  entities: [...catalogues(reg), { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], ...fields } }],
});

/** One that levels up whoever fills its slot, with the fields the slot sets over it. */
export const levelUp = (fields: Record<string, unknown> = {}, reg = registry) => scenario(reg, 'level-up', {
  build: true,
  entities: catalogues(reg),
  slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0], building: true, ...fields } } },
});

/** A fight's scenario for what a character was built into, with no one to fight: `referee` rules what happens. */
export const playing = (reg = registry) => scenario(reg, 'playing', {
  entities: catalogues(reg),
  slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
});

export const load = (doc: unknown, entrants?: Record<string, ExportDoc>, reg = registry) =>
  loadScenario(reg, doc, { content: contentFor(reg), ...(entrants ? { entrants } : {}) });

/** A choice to make when it is offered: the intent, and the values its params must have. */
export type Pick = [string, Record<string, unknown>?];

/**
 * Plays a building match to its end. Each decision takes the first of `picks` that it offers, which is then used up.
 * With none, it is an Orc acolyte, stops shopping and takes fixed Hit Points, or else takes the option `otherwise` gives the index of, the first unless said.
 */
export function build(match: Match, picks: Pick[] = [], otherwise?: (count: number) => number): Match {
  const left = [...picks];
  for (let decision = match.advance(); decision; decision = match.advance()) {
    const wanted = (option: (typeof decision.options)[number], [intent, params = {}]: Pick) =>
      option.intent === intent && Object.entries(params).every(([name, value]) => option.params[name] === value);
    const at = left.findIndex((pick) => decision.options.some((option) => wanted(option, pick)));
    // What a player in no hurry does: stop shopping, and take the fixed Hit Points.
    // An Orc acolyte changes little of what a class gives: neither has a die or a Hit Point of its own to add.
    const done = decision.options.findIndex((option) => option.intent === 'doneShopping' || option.intent === 'fixedHitPoints'
      || option.params.species === 'orc' || option.params.background === 'acolyte');
    const index = at >= 0 ? decision.options.findIndex((option) => wanted(option, left[at]))
      : otherwise ? otherwise(decision.options.length) : Math.max(done, 0);
    if (at >= 0) left.splice(at, 1);
    match.submit(index);
  }
  if (left.length > 0) throw new Error(`never offered: ${JSON.stringify(left)}`);
  return match;
}

/** A repeatable stream of choices. */
export function random(seed: number): (count: number) => number {
  let state = seed;
  return (count) => {
    state = (state * 48271) % 2147483647;
    return state % count;
  };
}

export const created = (fields: Record<string, unknown> = {}, picks: Pick[] = [], seed = 1, rolls?: number[], reg = registry) =>
  build(new Match(reg, load(creation(fields, reg), undefined, reg), seed, rolls ? { rolls } : {}), picks);

export const exported = (match: Match): ExportDoc => exportEntities(match, ['hero']);
export const hero = (match: Match) => match.state.entities.hero.fields as Record<string, any>;
export const links = (match: Match, rel: string): string[] => (match.state.links[rel] ?? []).filter(([from]) => from === 'hero').map(([, to]) => to);
