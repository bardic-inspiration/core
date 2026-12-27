// A party of 5e characters for the tests that put classes together: built from the ruleset's own content, and put into a
// fight in the gatehouse yard.

import { expect } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { loadRuleset } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { random } from './dnd-build.ts';

export const reg = loadRuleset('dnd-5e-2024');
export const project = readProject('rulesets/dnd-5e-2024');
export const PRESETS = {
  barbarian: 'quickBarbarian', bard: 'quickLore', cleric: 'quickCleric', druid: 'quickDruid', fighter: 'quickFighter', monk: 'quickMonk',
  paladin: 'quickPaladin', ranger: 'quickRanger', rogue: 'quickRogue', sorcerer: 'quickSorcerer', warlock: 'quickFiend', wizard: 'quickEvoker',
};
export type Cls = keyof typeof PRESETS;
export const CLASSES = Object.keys(PRESETS) as Cls[];

type Entries = Record<string, { kind: string; fields: { level?: number; classes?: string[] } }>;
const documents = Object.values(project.content) as { entries?: Entries }[];
const spells = documents.flatMap((doc) => Object.entries(doc.entries ?? {})).filter(([, entry]) => entry.kind === 'spell');

/**
 * The ruleset's content, and a catalogue of the spells these classes may have at a level: a preset prepares from its
 * class's whole list. The acolyte's Magic Initiate takes level 0 and 1 Cleric spells. Each match makes every spell of its
 * catalogues, so one of all of them would take most of the time.
 */
export function libraryFor(classes: Cls[], level: number) {
  const top = Math.min(9, Math.ceil(level / 2));
  const links = spells.filter(([, { fields }]) => (fields.level ?? 0) <= top
    && (classes.some((cls) => fields.classes?.includes(cls)) || ((fields.level ?? 0) <= 1 && fields.classes?.includes('cleric'))))
    .map(([to]) => ({ rel: 'offersSpells', to }));
  return loadContent(reg, [...documents, {
    format: 4, content: { id: 'shelf', version: '0.1.0', title: 'Shelf' }, ruleset: { id: reg.id, version: reg.version },
    entries: { shelf: { kind: 'catalogue', fields: { name: 'Shelf' }, links } },
  }]);
}
export type Library = ReturnType<typeof libraryFor>;

export const catalogues = ['armory', 'shelf', 'monk-supplies', 'bard-supplies', 'ranger-supplies', 'rogue-kit', 'warlock-supplies', 'wizard-supplies', 'druid-beasts']
  .map((id) => ({ id, from: id }));
export const scenario = (extra: Record<string, unknown>) => ({
  format: 4, scenario: { id: 'together' }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, ...extra,
});

/** Plays a build out, taking `preset` while it is offered and it has levels to give. */
export function finish(match: Match, preset: string, levels: number): Match {
  let left = levels;
  for (let decision = match.advance(); decision; decision = match.advance()) {
    let at = left > 0 ? decision.options.findIndex((option) => option.intent === preset) : -1;
    if (at >= 0) left--;
    // An Orc acolyte who stops shopping and takes fixed Hit Points.
    else at = Math.max(0, decision.options.findIndex((option) => option.intent === 'doneShopping' || option.intent === 'fixedHitPoints'
      || option.params.species === 'orc' || option.params.background === 'acolyte'));
    match.submit(at);
  }
  expect([preset, left]).toEqual([preset, 0]);
  return match;
}

export function built(library: Library, cls: Cls, level: number): ExportDoc {
  const doc = scenario({
    build: true,
    entities: [...catalogues, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
  });
  const match = finish(new Match(reg, loadScenario(reg, doc, { content: library }), 1), PRESETS[cls], level);
  expect((match.state.entities.hero.fields as Record<string, any>)[`own${cls[0].toUpperCase()}${cls.slice(1)}Level`]).toBe(level);
  return exportEntities(match, ['hero']);
}

const FOES: Record<number, string[]> = {
  1: ['goblin-warrior', 'wolf', 'skeleton'], 5: ['ettin', 'werewolf', 'mage'],
  20: ['adult-black-dragon', 'iron-golem', 'ice-devil'],
};
const HERO_CELLS = [[2, 4, 2], [1, 2, 2], [1, 6, 2], [3, 7, 2]];
const FOE_CELLS = [[13, 7, 2], [13, 2, 3], [11, 8, 2]];

/** A few decisions of a fight in the gatehouse yard, each option as likely as another. */
export function play(library: Library, heroes: ExportDoc[], level: number, decisions: number, seed = level): number {
  const ids = heroes.map((_, i) => `h${i}`);
  // The monsters of the nearest level below.
  const foes = FOES[level >= 20 ? 20 : level >= 5 ? 5 : 1];
  const doc = scenario({
    space: undefined, map: 'gatehouse',
    seats: { ...Object.fromEntries([...ids, ...foes.map((_, i) => `m${i}`)].map((id) => [id, {}])), referee: { referee: true } },
    slots: Object.fromEntries(ids.map((id, i) => [id, { kind: 'creature', fields: { seat: id, side: 'heroes', pos: HERO_CELLS[i] } }])),
    entities: [...catalogues, ...foes.map((from, i) => ({ id: `m${i}`, from, fields: { seat: `m${i}`, side: 'monsters', pos: FOE_CELLS[i] } }))],
  });
  delete (doc as { space?: unknown }).space;
  const entrants = Object.fromEntries(ids.map((id, i) => [id, heroes[i]]));
  const match = new Match(reg, loadScenario(reg, doc, { content: library, entrants, maps: project.maps }), seed);
  const pick = random(seed);
  let made = 0;
  for (; made < decisions; made++) {
    const decision = match.advance();
    if (!decision) break;
    const option = decision.options[pick(decision.options.length)];
    const at = decision.options.indexOf(option);
    const values = option.ranges ? Object.fromEntries(Object.entries(option.ranges).map(([name, range]) => [name, (range as { min: number }).min])) : undefined;
    match.submit(at, values);
  }
  return made;
}
