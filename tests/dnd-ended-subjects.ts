// What `tests/dnd-ended.ts` ends, one at a time: every spell of content, every item, every stat block, and
// what a character of each class has.

import { loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { built, catalogues, CLASSES, libraryFor, reg, scenario, type Cls } from './dnd-party.ts';
import { field, mage } from './dnd-screens.ts';
import { BASE, type Who } from './dnd-table.ts';
import { ender, ENDS, roundTo, used, type Faults } from './dnd-ended.ts';

const content = readContent(reg, reg.id);
type Entry = { kind: string; fields: Record<string, any>; links?: { rel: string; to: string }[] };
const entries = [...content.entries] as unknown as [string, Entry][];
const ids = (kinds: string[], fits: (entry: Entry) => boolean = () => true) =>
  entries.filter(([, entry]) => kinds.includes(entry.kind) && fits(entry)).map(([id]) => id).sort();

export const SPELLS = ids(['spell'], ({ fields }) => (fields.classes ?? []).length > 0);
export const ITEMS = ids(['item', 'weapon', 'armor'], ({ fields }) => (fields.rarity ?? 'mundane') !== 'mundane');
export const GEAR = ids(['item'], ({ fields }) => (fields.rarity ?? 'mundane') === 'mundane');
export const BLOCKS = ids(['statBlock']);

/** An enemy beside `a` that fails what it must save against, a friend beside it, and `k`, who knows what ends things. */
const others: Who[] = [
  { id: 'b', side: 'blue', at: [4, 2], fields: { hitDice: 40, creatureType: 'humanoid', ability: { str: 10, dex: 1, con: 1, int: 3, wis: 1, cha: 1 } } },
  { id: 'c', side: 'red', at: [3, 3], fields: { hitDice: 20, fallsAtZero: true } },
  ender,
];
const beside = (a: Who, more: Parameters<typeof field>[1] = {}) => {
  const match = field([a, ...others], more);
  roundTo(match, a.id);
  return match;
};
const offered = (match: Match) => match.advance()!.options.map((option) => option.intent);

/** `a`, who knows the spells and casts them in an action however long they take, unless it is `slow`. */
const casts = (spells: string[], slow = false) => {
  const match = field([mage('a', [3, 2], 'red', spells, { fields: { hitDice: 30 } }), ...others]);
  if (!slow) {
    const { entities } = match.state;
    const quick = spells.map((id) => [id, { ...entities[id], fields: { ...entities[id].fields, castSeconds: 0 } }]);
    match.state = { ...match.state, entities: { ...entities, ...Object.fromEntries(quick) } };
  }
  roundTo(match, 'a');
  return match;
};
/** What a caster, one with a weapon, and one with nothing at all may do. */
let common: ReadonlySet<string> | undefined;
const bare = () => common ??= new Set([
  ...offered(casts(['fire-bolt', 'bless', 'wall-of-fire', 'fireball', 'counterspell'])), ...offered(beside({ id: 'a', side: 'red', at: [3, 2], wields: ['club', 'bow'] })), 'draw', 'stow', 'doffShield', 'jump', 'specialDash', 'standUp', 'shake', 'firstAid', 'useAttack', 'ride', 'mount', 'move', 'breakGrapple', 'release', 'hide', 'seek', 'extinguish', 'studyIllusion',
]);

export function spellFaults(spell: string): Faults {
  const faults = (slow: boolean) => used({
    match: casts([spell], slow), who: 'a', bare: bare(), names: `"${spell}"`, over: ['time', 'the caster', 'Dispel Magic'], spell: true,
  }, spell);
  return [...faults(false), ...('castSeconds' in content.entries.get(spell)!.fields ? faults(true) : [])];
}

export function itemFaults(id: string): Faults {
  const { kind, fields, links = [] } = content.entries.get(id) as unknown as Entry;
  const rel = { item: 'holds', weapon: 'wields', armor: 'dons' }[kind]!;
  const doubled = links.filter((link) => link.rel === 'doubles').map(({ to }) => ({ rel: 'wields', from: 'a', to }));
  const match = beside(
    mage('a', [3, 2], 'red', ['fire-bolt'], { fields: { hitDice: 30, attuned: fields.attunement ? [id] : [] } }),
    { entities: [reg.kinds.get(kind)!.shared ? { from: id } : { id, from: id }], links: [{ rel, from: 'a', to: id }, ...doubled] },
  );
  const magic = (fields.rarity ?? 'mundane') !== 'mundane';
  return used({ match, who: 'a', bare: bare(), names: `"${id}"`, things: [id], over: ['being dropped', 'another form', ...(magic ? ['an Antimagic Field' as const] : [])] }, id);
}

export const blockFaults = (block: string): Faults =>
  used({ match: beside({ id: 'a', side: 'red', at: [3, 2], fields: { statBlock: [block], size: 'medium' } }, { also: [block] }), who: 'a', bare: bare(), over: ['another form'] }, block);

/** A character of one class, or one of so many parts of what it can do. */
export function classFaults(cls: Cls, level: number, part = 0, parts = 1): Faults {
  const library = libraryFor([cls], level);
  const exported: ExportDoc = built(library, cls, level);
  const doc = scenario({
    space: { width: 16, height: 5, levels: 4 },
    seats: { ...Object.fromEntries(['a', 'b', 'c', 'k'].map((id) => [id, {}])), referee: { referee: true } },
    slots: { a: { kind: 'creature', fields: { seat: 'a', side: 'red', pos: [3, 2, 0] } } },
    entities: [
      ...catalogues, ...ENDS.map((from) => ({ from })),
      ...others.map((one) => ({ id: one.id, kind: 'creature', fields: { ...BASE, name: one.id, seat: one.id, side: one.side, pos: [...one.at!, 0].slice(0, 3), ...one.fields } })),
    ],
    links: ENDS.map((to) => ({ rel: 'knows', from: 'k', to })),
    limits: { maxDecisions: 2000 },
  });
  const match = new Match(reg, loadScenario(reg, doc, { content: library, entrants: { a: exported } }), 7);
  const { id } = exported.entities[0];
  roundTo(match, id);
  return used({ match, who: id, bare: bare(), over: ['another form'] }, `${cls} ${level}`, part, parts);
}

/** How many parts what a class can do is cut into, so that none takes long. */
const PARTS: Record<Cls, number> = {
  barbarian: 1, bard: 2, cleric: 2, druid: 4, fighter: 1, monk: 2, paladin: 2, ranger: 3, rogue: 1, sorcerer: 8, warlock: 2, wizard: 2,
};
/** What each class can do at level 20, part by part. */
export const CLASS_PARTS = CLASSES.flatMap((cls) => Array.from({ length: PARTS[cls] }, (_, part) => ({ cls, part, name: `${cls}, part ${part + 1} of ${PARTS[cls]}` })));
export const classPartFaults = ({ cls, part }: { cls: Cls; part: number }): Faults => classFaults(cls, 20, part, PARTS[cls]);

/** Everything there is to end, by name. `npm run ended` ends it all, and `check` a share. */
export const EVERY: ReadonlyMap<string, () => Faults> = new Map([
  ...CLASS_PARTS.map((one) => [one.name, () => classPartFaults(one)] as const),
  ...SPELLS.map((id) => [id, () => spellFaults(id)] as const),
  ...[...ITEMS, ...GEAR].map((id) => [id, () => itemFaults(id)] as const),
  ...BLOCKS.map((id) => [id, () => blockFaults(id)] as const),
]);

/** The first of a list of each kind. */
const firsts = (list: string[], kindOf: (entry: Entry) => string) => {
  const seen = new Map<string, string>();
  for (const id of list) {
    const kind = kindOf(content.entries.get(id) as unknown as Entry);
    if (!seen.has(kind)) seen.set(kind, id);
  }
  return [...seen.values()];
};
/** What once had something left on offer that was over, or that stopped a match. */
const FAULTY = [
  'arcane-eye', 'flame-blade', 'tiny-hut', 'speak-with-plants', 'detect-thoughts', 'levitate', 'rope-trick', 'freedom-of-movement', 'passwall', 'dominate-person',
  'antimagic-field', 'alter-self', 'polymorph', 'pearl-of-power', 'flame-tongue', 'sun-blade', 'scimitar-of-speed', 'dagger-of-venom', 'boots-of-speed',
  'ring-of-elemental-command-fire', 'candle', 'gorgon-stats', 'lion-stats', 'werewolf-stats', 'blink-dog-stats', 'troll-stats', 'magmin-stats', 'steed-celestial',
];
/** Those, and one of each kind: a spell of each form, an item of each category, a stat block of each creature type. */
export const SHARE = [...new Set([
  ...FAULTY, ...firsts(SPELLS, ({ fields }) => fields.form), ...firsts(ITEMS, ({ kind, fields }) => fields.category ?? kind), ...firsts(GEAR, () => ''),
  ...firsts(BLOCKS, ({ fields }) => fields.creatureType ?? 'humanoid'),
])];
