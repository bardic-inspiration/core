// Random seats building 5e characters of one class or two: used by `tests/dnd-random.test.ts` for a sample, and by
// `scripts/builds.ts` for every class and pair over many seeds.

import { CompileError, exportEntities, loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { random } from './dnd-build.ts';
import { catalogues, type Cls, type Library, project, reg, scenario } from './dnd-party.ts';

type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

/** The primary abilities a class asks 13 in to multiclass. A Fighter needs Strength or Dexterity. */
const PRIMARY: Record<Cls, Ability[]> = {
  barbarian: ['str'], bard: ['cha'], cleric: ['wis'], druid: ['wis'], fighter: ['str'], monk: ['dex', 'wis'],
  paladin: ['str', 'cha'], ranger: ['dex', 'wis'], rogue: ['dex'], sorcerer: ['cha'], warlock: ['cha'], wizard: ['int'],
};

/**
 * Where the Standard Array goes, its 15 first. Two classes may need four abilities of 13, and the array has three, so
 * the fourth is one the acolyte background raises.
 */
function order(classes: Cls[]): Ability[] {
  const need = [...new Set(classes.flatMap((cls) => PRIMARY[cls]))];
  const rank = (a: Ability) => ['str', 'dex', 'con', 'int', 'wis', 'cha'].indexOf(a);
  return [...new Set<Ability>([...need.sort((a, b) => rank(a) - rank(b)), 'con', 'dex', 'wis', 'str', 'cha', 'int'])];
}

/**
 * Builds a character of `level` in `classes`, the first class at level 1 and the second at level 2, and every other
 * choice at random. A settlement with a failed check throws, so what it returns passed them all.
 */
export function buildAtRandom(library: Library, classes: Cls[], level: number, seed: number): Match {
  const doc = scenario({
    build: true, limits: { maxDecisions: 4000 },
    entities: [...catalogues, { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
  });
  const match = new Match(reg, loadScenario(reg, doc, { content: library }), seed);
  const pick = random(seed * 7919 + 1);
  const priority = order(classes);
  const four = new Set(classes.flatMap((cls) => PRIMARY[cls])).size > 3;
  let taken = 0;
  for (let decision = match.advance(); decision; decision = match.advance()) {
    const { options } = decision;
    const index = (intent: string, params: Record<string, unknown> = {}) =>
      options.findIndex((o) => o.intent === intent && Object.entries(params).every(([name, value]) => o.params[name] === value));
    let at = -1;
    // A class's preset chooses the scores for that class alone, which may leave out what a second asks for.
    if (classes.length > 1 && index('buildOrigin') >= 0) at = index('buildOrigin');
    else if (index('takeClass') >= 0) {
      const wanted = taken < classes.length ? classes[taken] : classes[pick(classes.length)];
      at = index('takeClass', { cls: wanted });
      if (at < 0) throw new Error(`${classes.join('/')} seed ${seed}: ${wanted} is not offered at its ${taken + 1}th level`);
      taken++;
    } else if (index('scoreBy') >= 0) at = index('scoreBy', { by: 'standardArray' });
    else if (index('assignScore') >= 0) at = priority.map((to) => index('assignScore', { to })).find((i) => i >= 0) ?? -1;
    else if (four && index('chooseBackground', { background: 'acolyte' }) >= 0) at = index('chooseBackground', { background: 'acolyte' });
    else if (index('raiseScore') >= 0) {
      const scores = (match.state.entities.hero.fields as Record<string, any>).ability;
      at = priority.filter((a) => scores[a] < 13 && classes.some((cls) => PRIMARY[cls].includes(a)))
        .map((of) => index('raiseScore', { of })).find((i) => i >= 0) ?? -1;
    }
    if (at < 0) at = pick(options.length);
    const ranges = options[at].ranges;
    match.submit(at, ranges ? Object.fromEntries(Object.entries(ranges).map(([name, range]) => [name, (range as { min: number }).min])) : undefined);
  }
  if (match.outcome?.result !== 'complete') throw new Error(`${classes.join('/')} seed ${seed}: the build did not finish: ${JSON.stringify(match.outcome)}`);
  return match;
}

/** What a level of each class the hero has adds up to, to check a build took the classes asked. */
export const classLevels = (match: Match): [string, number][] =>
  (match.state.entities.hero.fields.classOrder as string[]).map((cls) => [cls, match.state.entities.hero.fields[`own${cls[0].toUpperCase()}${cls.slice(1)}Level`] as number]);

/** Why a fight refuses an export whose Hit Points were raised by hand, or nothing when it takes it. */
export function refusal(library: Library, exported: ExportDoc): string {
  const forged = structuredClone(exported);
  forged.entities[0].fields.hpBase = (forged.entities[0].fields.hpBase as number) + 1;
  const doc = scenario({ entities: catalogues, slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } } });
  try {
    loadScenario(reg, doc, { content: library, entrants: { hero: forged }, maps: project.maps });
  } catch (error) {
    if (error instanceof CompileError) return error.issues.map((issue) => issue.message).join('\n');
    throw error;
  }
  return '';
}

export const exportHero = (match: Match): ExportDoc => exportEntities(match, ['hero']);
