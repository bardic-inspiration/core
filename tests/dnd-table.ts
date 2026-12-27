// A small 5e battle with the dice given, for the tests of its rules.

import { listedModules } from '../src/compile/modules.ts';
import { compile, Match, type GameEvent, type Registry } from '../src/index.ts';
import { loadKit, loadRuleset, readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { loadScenario, read as readState, rollSaves } from './helpers.ts';

export const NAME = 'dnd-5e-2024';
export const registry = loadRuleset(NAME);

/** The ruleset with one more module. */
export function withModule(module: Record<string, unknown>): Registry {
  const base = structuredClone(readYaml(`rulesets/${NAME}/ruleset.yaml`)) as { modules: string[] };
  base.modules.push('test');
  return compile({
    kit: loadKit(),
    base,
    modules: listedModules(base, {
      ...readProject(`rulesets/${NAME}`).modules,
      test: { format: 4, module: { id: 'test', title: 'Test' }, ruleset: { id: NAME, version: registry.version }, requires: ['core'], ...module },
    }),
  });
}

/** Strength +3, Dexterity +2, Constitution +1, Wisdom +1, Charisma -1, Proficiency +2; 4d8 + 4 = 22 Hit Points. */
export const BASE = { size: 'medium', cr: '1', statedAc: 10, hitDice: 4, speed: 30, ability: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } };

export interface Who {
  id: string;
  /** Its cell, `[x, y]` on the ground or `[x, y, z]`. */
  at?: [number, number] | [number, number, number];
  side?: string;
  fields?: Record<string, unknown>;
  wields?: string[];
  knows?: string[];
  /** A condition it starts with, from the creature `by`, or itself. */
  has?: string;
  by?: string;
}

const weapon = (id: string, fields: Record<string, unknown>) => ({ id, kind: 'weapon', fields: { name: id, dice: 1, die: 6, damageType: 'bludgeoning', ...fields } });
/** The weapons and spells a creature here may wield or know. */
const ITEMS = [
  weapon('club', {}),
  weapon('bow', { ranged: true, range: 150, longRange: 600 }),
  { id: 'blast', kind: 'spell', fields: { name: 'blast', level: 3, form: 'area', shape: 'sphere', size: 20, range: 150, save: 'dex', dice: 8, die: 6, damageType: 'fire' } },
  { id: 'hold', kind: 'spell', fields: { name: 'hold', level: 2, form: 'save', range: 60, save: 'wis', applies: 'paralyzed', concentration: true, lasts: 60 } },
  { id: 'bolt', kind: 'spell', fields: { name: 'bolt', level: 0, form: 'attack', range: 120, die: 10, dice: 1 } },
];

/** Initiative takes two dice from a creature that rolls it with Advantage or Disadvantage. */
const TWO = ['frightened', 'poisoned', 'incapacitated', 'invisible', 'paralyzed', 'petrified', 'stunned', 'unconscious'];

export interface Table {
  rolls?: number[];
  /** The dice Initiative takes, in place of a 20 for the first creature and 1 for each other. */
  initiative?: number[];
  reg?: Registry;
  entities?: Record<string, unknown>[];
  links?: Record<string, unknown>[];
  /** Entities a creature's fields name, such as a stat block, which are made before the creatures. */
  blocks?: Record<string, unknown>[];
  /** The space, in place of open ground 16 squares by 5: a width, height and levels, or a map's legend and rows. */
  space?: Record<string, unknown>;
}

/**
 * A catalogue that offers each spell, weapon, armor and stat block of `entities`, to spread into a table: what a creature
 * may be offered to choose is what a catalogue offers, or its own already.
 */
export function offering(entities: Record<string, unknown>[]): { entities: Record<string, unknown>[]; links: Record<string, unknown>[] } {
  const rels: Record<string, string> = { spell: 'offersSpells', weapon: 'offersWeapons', armor: 'offersArmor', statBlock: 'offers' };
  return {
    entities: [{ id: 'on-offer', kind: 'catalogue', fields: { name: 'on offer' } }],
    links: entities.filter((one) => (one.kind as string) in rels).map((one) => ({ rel: rels[one.kind as string], from: 'on-offer', to: one.id })),
  };
}

/** A match where the first of `who` takes its turn first, unless it has no turn to take. `rolls` follow Initiative. */
export function table(who: Who[], { rolls = [], initiative: given, reg = registry, entities = [], links = [], blocks = [], space = { width: 16, height: 5, levels: 4 } }: Table = {}): Match {
  const scenario = loadScenario(reg, {
    format: 4, scenario: { id: 'test' }, ruleset: { id: reg.id, version: reg.version },
    seats: { ...Object.fromEntries(who.map((one) => [(one.fields?.seat as string) ?? one.id, {}])), referee: { referee: true } },
    ...('rows' in space ? { map: 'drawn' } : { space }),
    entities: [
      ...blocks,
      ...who.map((one, i) => ({
        id: one.id, kind: 'creature',
        fields: { name: one.id, seat: one.id, side: one.side ?? one.id, ...(one.fields?.statBlock ? {} : BASE), pos: one.at?.length === 3 ? one.at : [...(one.at ?? [1 + i, 2]), 0], ...one.fields },
      })),
      ...who.filter((one) => one.has).map((one) => ({ id: `${one.id}-has`, kind: 'effect', fields: { condition: one.has, source: one.by ?? one.id } })),
      ...ITEMS,
      ...entities,
    ],
    links: [
      ...who.flatMap((one) => [
        ...(one.wields ?? []).map((to) => ({ rel: 'wields', from: one.id, to })),
        ...(one.knows ?? []).map((to) => ({ rel: 'knows', from: one.id, to })),
        ...(one.has ? [{ rel: 'affects', from: `${one.id}-has`, to: one.id }] : []),
      ]),
      ...links,
    ],
    end: [{ when: 'false', outcome: { result: "'win'" } }],
    limits: { maxDecisions: 200 },
  } as never, 'rows' in space ? { maps: { drawn: { format: 4, map: { id: 'drawn' }, ruleset: { id: reg.id, version: reg.version }, ...space } } } : {});
  const initiative = given ?? who.flatMap((one, i) => Array(one.has && TWO.includes(one.has) ? 2 : 1).fill(i === 0 ? 20 : 1));
  const match = new Match(reg, scenario, 1, { rolls: [...initiative, ...rolls] });
  match.advance();
  return match;
}

export const value = (match: Match, id: string, path: string): any =>
  readState(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == '${id}').first().${path}`);
export const fields = (match: Match, id: string) => match.state.entities[id].fields as Record<string, any>;
export const time = (match: Match): number => readState(match.registry, match.scenario, match.state, 'game.time') as number;

/** The referee rules a rule for a creature. Whatever it asks of a player is left for the test to answer. */
export function rule(match: Match, id: string, intent: string, params: Record<string, unknown> = {}): void {
  match.adjudicate('referee', id, intent, params);
  match.advance();
}
export const inflict = (match: Match, id: string, condition: string, by = '', lasts = 0) =>
  rule(match, id, 'inflict', { condition, by, lasts });

/** What the decision now asked offers. */
export const offers = (match: Match): string[] => {
  rollSaves(match);
  return match.request().options.map((option) => option.intent);
};
export const targets = (match: Match, intent: string): unknown[] => {
  rollSaves(match);
  return [...new Set(match.request().options.filter((option) => option.intent === intent).map((option) => option.params.target))];
};

export const signals = (match: Match, name: string) =>
  match.log.filter((event): event is GameEvent & { t: 'signal'; args: Record<string, any> } => event.t === 'signal' && event.name === name)
    .map((event) => event.args);

/** How many d20s the log holds. */
export const d20s = (match: Match): number =>
  match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === 20).length;
