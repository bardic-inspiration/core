// The classes together, with the ruleset's own content: each is built by its preset and put into a fight on a map with
// height, and what two classes give one character is held to what the SRD allows.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { loadRuleset } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { random } from './dnd-build.ts';

const reg = loadRuleset('dnd-5e-2024');
const project = readProject('rulesets/dnd-5e-2024');
const PRESETS = {
  barbarian: 'quickBarbarian', bard: 'quickLore', cleric: 'quickCleric', druid: 'quickDruid', fighter: 'quickFighter', monk: 'quickMonk',
  paladin: 'quickPaladin', ranger: 'quickRanger', rogue: 'quickRogue', sorcerer: 'quickSorcerer', warlock: 'quickFiend', wizard: 'quickEvoker',
};
type Cls = keyof typeof PRESETS;
const CLASSES = Object.keys(PRESETS) as Cls[];

type Entries = Record<string, { kind: string; fields: { level?: number; classes?: string[] } }>;
const documents = Object.values(project.content) as { entries?: Entries }[];
const spells = documents.flatMap((doc) => Object.entries(doc.entries ?? {})).filter(([, entry]) => entry.kind === 'spell');

/**
 * The ruleset's content, and a catalogue of the spells these classes may have at a level: a preset prepares from its
 * class's whole list. The acolyte's Magic Initiate takes level 0 and 1 Cleric spells. Each match makes every spell of its
 * catalogues, so one of all of them would take most of the time.
 */
function libraryFor(classes: Cls[], level: number) {
  const top = Math.min(9, Math.ceil(level / 2));
  const links = spells.filter(([, { fields }]) => (fields.level ?? 0) <= top
    && (classes.some((cls) => fields.classes?.includes(cls)) || ((fields.level ?? 0) <= 1 && fields.classes?.includes('cleric'))))
    .map(([to]) => ({ rel: 'offersSpells', to }));
  return loadContent(reg, [...documents, {
    format: 4, content: { id: 'shelf', version: '0.1.0', title: 'Shelf' }, ruleset: { id: reg.id, version: reg.version },
    entries: { shelf: { kind: 'catalogue', fields: { name: 'Shelf' }, links } },
  }]);
}
type Library = ReturnType<typeof libraryFor>;

const catalogues = ['armory', 'shelf', 'bard-supplies', 'ranger-supplies', 'rogue-kit', 'warlock-supplies', 'wizard-supplies', 'druid-beasts']
  .map((id) => ({ id, from: id }));
const scenario = (extra: Record<string, unknown>) => ({
  format: 4, scenario: { id: 'together' }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 2000 }, ...extra,
});

/** Plays a build out, taking `preset` while it is offered and it has levels to give. */
function finish(match: Match, preset: string, levels: number): Match {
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

function built(library: Library, cls: Cls, level: number): ExportDoc {
  const doc = scenario({
    build: true,
    entities: [...catalogues, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
  });
  const match = finish(new Match(reg, loadScenario(reg, doc, { content: library }), 1), PRESETS[cls], level);
  expect((match.state.entities.hero.fields as Record<string, any>)[`${cls}Level`]).toBe(level);
  return exportEntities(match, ['hero']);
}

const FOES: Record<number, string[]> = {
  1: ['goblin-warrior', 'wolf', 'skeleton'], 5: ['ettin', 'werewolf', 'mage'],
  20: ['adult-black-dragon', 'iron-golem', 'ice-devil'],
};
const HERO_CELLS = [[2, 4, 2], [1, 2, 2], [1, 6, 2], [3, 7, 2]];
const FOE_CELLS = [[13, 7, 2], [13, 2, 3], [11, 8, 2]];

/** A few decisions of a fight in the gatehouse yard, each option as likely as another. */
function play(library: Library, heroes: ExportDoc[], level: number, decisions: number): number {
  const ids = heroes.map((_, i) => `h${i}`);
  const foes = FOES[level];
  const doc = scenario({
    space: undefined, map: 'gatehouse',
    seats: { ...Object.fromEntries([...ids, ...foes.map((_, i) => `m${i}`)].map((id) => [id, {}])), referee: { referee: true } },
    slots: Object.fromEntries(ids.map((id, i) => [id, { kind: 'creature', fields: { seat: id, side: 'heroes', pos: HERO_CELLS[i] } }])),
    entities: [...catalogues, ...foes.map((from, i) => ({ id: `m${i}`, from, fields: { seat: `m${i}`, side: 'monsters', pos: FOE_CELLS[i] } }))],
  });
  delete (doc as { space?: unknown }).space;
  const entrants = Object.fromEntries(ids.map((id, i) => [id, heroes[i]]));
  const match = new Match(reg, loadScenario(reg, doc, { content: library, entrants, maps: project.maps }), level);
  const pick = random(level);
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

describe('each class, built by its preset', () => {
  // One case a level, so that each is timed by itself.
  it.each([1, 5, 20])('at level %i, fights beside the others', (level) => {
    for (let at = 0; at < CLASSES.length; at += 4) {
      const party = CLASSES.slice(at, at + 4);
      const library = libraryFor(party, level);
      const heroes = party.map((cls) => built(library, cls, level));
      expect(play(library, heroes, level, 8)).toBe(8);
    }
  }, 60_000);
});

describe('a Fighting Style from two classes', () => {
  it('is not one feat taken twice: a Paladin’s preset leaves Defense to the Fighter it had it from', () => {
    const library = libraryFor(['fighter', 'paladin'], 1);
    const doc = scenario({
      build: true, entities: catalogues,
      slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0], building: true, xp: 900, ability: { str: 15, dex: 13, con: 14, int: 8, wis: 10, cha: 15 } } } },
    });
    const match = finish(new Match(reg, loadScenario(reg, doc, { content: library, entrants: { hero: built(library, 'fighter', 1) } }), 1), PRESETS.paladin, 2);
    const feats = (match.state.entities.hero.fields as Record<string, any>).feats as string[];
    expect(feats.filter((feat) => feat === 'defense')).toEqual(['defense']);
    expect(feats.length).toBe(new Set(feats).size);
  });
});
