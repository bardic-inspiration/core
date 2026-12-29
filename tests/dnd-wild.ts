// Random matches of 5e, for `scripts/wild.ts`: a character built at random, a mage, and monsters, with spells, feats and
// magic items at random, whose seats choose at random. No choice on offer may stop a match, whatever came before it.

import { loadScenario, Match, type Decision, type ExportDoc, type GameEvent } from '../src/index.ts';
import { readContent, readMaps } from '../src/load.ts';
import { random } from './dnd-build.ts';
import { CLASSES, libraryFor, reg, type Cls, type Library } from './dnd-party.ts';
import { buildAtRandom, exportHero } from './dnd-random.ts';

export const LEVELS = [1, 5, 11, 20];
type Entry = { kind: string; fields: Record<string, any>; links?: { rel: string; to: string }[] };
const content = readContent(reg, reg.id);
const entries = [...content.entries].map(([id, entry]) => [id, entry as unknown as Entry] as const);
const ids = (kind: string, fits: (fields: Record<string, any>) => boolean = () => true) =>
  entries.filter(([, entry]) => entry.kind === kind && fits(entry.fields)).map(([id]) => id).sort();
const SPELLS = ids('spell', (f) => (f.classes ?? []).length > 0);
const BLOCKS = ids('statBlock');
const MONSTERS = ids('creature', (f) => f.statBlock?.length > 0);
const HEROES = ids('creature', (f) => !f.building && !f.statBlock?.length);
const magic = (f: Record<string, any>) => (f.rarity ?? 'mundane') !== 'mundane';
const ITEMS = ids('item', magic);
const WEAPONS = ids('weapon', magic);
const PLAIN = [...ids('item', (f) => !magic(f)), ...ids('weapon', (f) => !magic(f))];
const ARMOR = ids('armor', magic);
const FEATS = [...reg.enums.get('feat')!];
const RELATION: Record<string, string> = { item: 'holds', weapon: 'wields', armor: 'dons' };
const kindOf = new Map(entries.map(([id, entry]) => [id, entry]));

const heroes = new Map<string, { library: Library; exported: ExportDoc }>();
/** A character of one class, built at random. */
function hero(cls: Cls, level: number, seed: number) {
  const key = `${cls} ${level} ${seed}`;
  if (!heroes.has(key)) {
    const library = libraryFor([cls], level);
    heroes.set(key, { library, exported: exportHero(buildAtRandom(library, [cls], level, seed)) });
  }
  return heroes.get(key)!;
}

const FIELD = { width: 18, height: 10, levels: 6 };
const CELLS = [[3, 4], [2, 7], [9, 5], [13, 3], [14, 7], [6, 1], [6, 8]];

/** One random match, by its number. */
export function wildMatch(seed: number): Match {
  const draw = random(seed * 6151 + 17);
  for (let i = 0; i < 5; i++) draw(2);
  const some = <T>(from: readonly T[], count: number): T[] => {
    const left = [...from];
    return Array.from({ length: Math.min(count, left.length) }, () => left.splice(draw(left.length), 1)[0]);
  };
  const cls = CLASSES[seed % CLASSES.length];
  const level = LEVELS[Math.floor(seed / CLASSES.length) % LEVELS.length];
  const { library, exported } = hero(cls, level, 1 + (seed % 3));
  const yard = draw(3) === 0;
  const up = yard ? 3 : 0;
  // What each has on it: at most one thing for each part of its body, and every weapon sheathed.
  const carried: Record<string, string[]> = { hero: [], m: [], k: [] };
  const attuned: Record<string, string[]> = {};
  const loose: Record<string, unknown>[] = [];
  const links: { rel: string; from: string; to: string }[] = [];
  const placed = new Set<string>();
  for (const [who, stowed] of Object.entries(carried)) {
    const slots = new Set<string>();
    attuned[who] = [];
    for (const id of [...some(ITEMS, 3), ...some(WEAPONS, 1), ...some(who === 'hero' ? [] : ARMOR, draw(2)), ...some(PLAIN, 2)]) {
      const { kind, fields, links: joined = [] } = kindOf.get(id)!;
      // A shared entry, such as a weapon, has one entity, whoever holds it. An item's id is its bearer's.
      const shared = reg.kinds.get(kind)!.shared;
      const slot = kind === 'armor' ? 'armor' : fields.slot;
      if ((shared && placed.has(id)) || slots.has(slot)) continue;
      if (slot && slot !== 'ring') slots.add(slot);
      const name = shared ? id : `${who}-${id}`;
      placed.add(name);
      loose.push(shared ? { from: id } : { id: name, from: id });
      links.push({ rel: RELATION[kind], from: who, to: name });
      const weapons = kind === 'weapon' ? [id] : joined.filter(({ rel }) => rel === 'doubles').map(({ to }) => to);
      if (kind !== 'weapon') for (const to of weapons) links.push({ rel: 'wields', from: who, to });
      stowed.push(...weapons.filter((to) => !stowed.includes(to)));
      if (fields.attunement && attuned[who].length < 3) attuned[who].push(name);
    }
  }
  const knows = (who: string, count: number) => some(SPELLS, count).forEach((to) => links.push({ rel: 'knows', from: who, to }));
  knows('m', 14);
  const known = [...new Set(links.filter(({ rel }) => rel === 'knows').map(({ to }) => to))];
  // The third of the monsters may be any stat block, a form or a summons among them; the others are creatures with what they carry.
  const foes = [...some(MONSTERS, 2), ...some(HEROES, 1)];
  const block = BLOCKS[seed % BLOCKS.length];
  const at = (index: number) => [...CELLS[index], up];
  const seats = ['h', 'm', 'k', ...foes.map((_, i) => `f${i}`)];
  const doc = {
    format: 5, scenario: { id: `wild-${seed}` }, ruleset: { id: reg.id, version: reg.version },
    seats: { ...Object.fromEntries(seats.map((id) => [id, {}])), referee: { referee: true } },
    ...(yard ? { map: 'gatehouse' } : { space: FIELD }),
    slots: { h: { kind: 'creature', fields: { seat: 'h', side: 'red', pos: at(0), noMaterial: true } } },
    entities: [
      ...known.map((from) => ({ from })), { from: block }, ...loose,
      { id: 'm', kind: 'creature', fields: {
        name: 'Mage', seat: 'm', side: 'red', pos: at(1), size: 'medium', cr: '17', statedAc: 13, hitDice: 24, speed: 30, castsAs: 17, noMaterial: true,
        ability: { str: 14, dex: 14, con: 14, int: 18, wis: 18, cha: 18 }, ownFeats: some(FEATS, 3), attuned: attuned.m, stowed: carried.m } },
      { id: 'k', kind: 'creature', fields: { name: 'Block', seat: 'k', side: 'blue', pos: at(2), statBlock: [block], attuned: attuned.k, stowed: carried.k } },
      ...foes.map((from, i) => ({ id: `f${i}`, from, fields: { seat: `f${i}`, side: 'blue', pos: at(3 + i) } })),
    ],
    links: links.filter(({ from }) => from !== 'hero'),
    end: [{ when: "!all.creature.exists(c, c.fighting && all.creature.exists(d, d.fighting && d.side != c.side))", outcome: { result: "'win'" } }],
    limits: { maxDecisions: 100000 },
  };
  const match = new Match(reg, loadScenario(reg, doc, { content: library, entrants: { h: exported }, maps: readMaps(reg.id) }), seed);
  // Nothing but its build gives an entrant what it brings, so the GM hands it these.
  const had = (match.state.links.wields ?? []).filter(([from]) => from === 'hero').map(([, to]) => to);
  match.author('referee', [...links.filter(({ from }) => from === 'hero').map((link) => ({ link })), { set: { id: 'hero', field: 'attuned', value: attuned.hero } },
    { set: { id: 'hero', field: 'stowed', value: [...match.state.entities.hero.fields.stowed as string[], ...carried.hero.filter((id) => !had.includes(id))] } }]);
  return match;
}

/** What the GM rules now and then, so that things end by time and by rest too. */
const RULINGS: [string, Record<string, unknown>][] = [
  ['advanceTime', { seconds: 60 }], ['advanceTime', { seconds: 600 }], ['advanceTime', { seconds: 3600 }], ['advanceTime', { seconds: 28800 }],
  ['shortRest', {}], ['longRest', {}],
];

export interface WildResult {
  seed: number;
  decisions: number;
  /** What threw, and the choices that led there: on a copy, or in the match itself, which that stops. */
  threw: { message: string; stack: string; last: string[] }[];
  /** The options taken after which nothing was different but what they cost, by intent, with how often. */
  idle: Record<string, { times: number; example: string }>;
  taken: Record<string, number>;
}

/**
 * A copy of a match at a decision, to try a choice on: what is played on it leaves the match as it was. `Match.restore`
 * does the same and checks all it is given, which takes too long for every choice of every decision.
 */
export function twin(match: Match): Match {
  const from = match as unknown as Record<string, any>;
  const copy = Object.assign(Object.create(Match.prototype), from, {
    log: [...from.log], stack: structuredClone(from.stack), session: null, views: new Map(), rolls: [...from.rolls],
    derivedCache: { entries: new Map(), byDep: new Map() }, endCache: new Map(), endByDep: new Map(), checkDeps: new Map(), checkByDep: new Map(),
    dirtyChecks: new Set(from.dirtyChecks), createdAt: new Map(from.createdAt),
  });
  return copy as Match;
}

/** What a choice costs whoever makes it. */
const COSTS = new Set(['action', 'bonus', 'reaction', 'movement', 'grabs', 'handled', 'attacksLeft', 'told']);
/** What tells a creature only of itself, and so of the cost. */
const OWN = new Set(['me', 'gait', 'passing', 'magicState', 'fitted', 'gear', 'known', 'offered']);
/** The intents that answer what the rules ask, and so change nothing by themselves. */
const ANSWERS = new Set(Object.entries((reg.doc as any).intents).filter(([, one]: [string, any]) => one.returns).map(([name]) => name).concat('endTurn', 'finishOff'));
/** What a creature may try in vain, and why. `docs/testing.md` "Random matches of 5e" says what this lets by. */
const VAIN: Record<string, string> = {
  shake: 'whether a sleeper would wake shows only when it is shaken',
  utilize: 'the GM says what comes of a tool',
  monsterBreathe: 'nobody may stand where the breath goes',
  exhale: 'nobody may stand where the breath goes',
  monsterCharge: 'nobody may stand where it charges',
  commandReaction: 'whether the other has its Reaction left is not told',
  compelDirection: 'the one compelled may be unable to move',
  seeAuras: 'nothing magic may be in sight',
  giveItem: 'the other may refuse it',
  handAct: 'the hand may find nothing to do',
  feySpiritStep: 'the spirit may miss, or find nobody',
  healingTouch: 'the edge of an Antimagic Field is not told',
  bind: 'whether the other can be bound may have changed since the binder was told',
  waterDip: 'known and left: Water Walk offers it where there is no liquid, at no cost',
};

/**
 * Whether a choice did nothing but cost something: nothing in the match differs, nobody was told anything new, and what is
 * asked next is what was asked before. `from` is the match as it was, and `next` as it is after.
 */
export function idle(intent: string, before: Match, asked: Decision, after: Match): boolean {
  const next = after.advance();
  if (ANSWERS.has(intent) || intent in VAIN || next === null || !next.options.every((o) => asked.options.some((was) => was.intent === o.intent))) return false;
  const known = before.state.experience;
  return !after.log.slice(before.log.length).some((event) => {
    if (event.t === 'intent' || event.t === 'signal') return false;
    if (event.t === 'set') return !COSTS.has(event.field) || event.value as number > (before.state.entities[event.id]?.fields[event.field] as number);
    if (event.t !== 'observe' && event.t !== 'withdraw') return true;
    if (OWN.has(event.report)) return false;
    const held = known[event.agent]?.[event.report]?.[event.key ?? '']?.current;
    return event.t === 'observe' ? JSON.stringify(held?.fields) !== JSON.stringify(event.fields) : event.key === undefined || held !== undefined && held !== null;
  });
}

/** How often in a row one creature may be asked, with no turn to end, before it is asked without end. */
const ENDLESS = 100;
/** How often each intent of a match is tried on a copy. */
const TRIES = 4;

/** Plays a random match for so many decisions. Its seats take each intent on offer as often as any other. */
export function playWild(seed: number, limit: number, watch?: (match: Match, decision: Decision, taken: string) => void): WildResult {
  const result: WildResult = { seed, decisions: 0, threw: [], idle: {}, taken: {} };
  const draw = random(seed * 48611 + 5);
  const last: string[] = [];
  const tried: Record<string, number> = {};
  /** One of the options of an intent. */
  const pick = (decision: Decision, intent: string) => {
    const those = decision.options.flatMap((o, index) => (o.intent === intent ? [index] : []));
    const at = those[draw(those.length)];
    const { params, ranges } = decision.options[at];
    const values = ranges && Object.fromEntries(Object.entries(ranges).map(([name, { min, max, step = 1 }]) => [name, min + step * draw(Math.floor((max - min) / step) + 1)]));
    return { at, values, taken: `${decision.agent} ${intent} ${JSON.stringify({ ...params, ...values })}` };
  };
  /** Makes a choice, and sees whether it did anything. */
  const take = (match: Match, asked: Decision, at: number, values: Record<string, number> | undefined, taken: string) => {
    last.push(taken);
    const intent = taken.split(' ')[1];
    result.taken[intent] = (result.taken[intent] ?? 0) + 1;
    const before = { state: match.state, log: { length: match.log.length } } as Match;
    match.submit(at, values);
    if (idle(intent, before, asked, match)) (result.idle[intent] ??= { times: 0, example: `seed ${seed}, decision ${result.decisions}: ${taken}` }).times++;
  };
  const fail = (error: unknown) => {
    const { message, stack = '' } = error as Error;
    if (!result.threw.some((one) => one.message === message)) result.threw.push({ message, stack, last: last.slice(-14) });
  };
  try {
    const match = wildMatch(seed);
    let asked = { agent: '', times: 0 };
    for (let decision = match.advance(); decision && result.decisions < limit; decision = match.advance()) {
      result.decisions++;
      const { agent, options } = decision;
      asked = options.some((o) => o.intent === 'endTurn') ? { agent: '', times: 0 } : { agent, times: agent === asked.agent ? asked.times + 1 : 1 };
      if (asked.times > ENDLESS) throw new Error(`${agent} is asked without end: ${JSON.stringify(options).slice(0, 200)}`);
      if (draw(60) === 0 && decision.options.some((o) => o.intent === 'endTurn')) {
        const [intent, params] = RULINGS[draw(RULINGS.length)];
        last.push(`${decision.agent} is ruled ${intent} ${JSON.stringify(params)}`);
        match.adjudicate('referee', decision.agent, intent, params);
        continue;
      }
      const intents = [...new Set(decision.options.map((o) => o.intent))];
      const intent = intents[draw(intents.length)];
      // What is on offer and not chosen is tried on a copy, until each intent has been so often.
      for (const other of intents) {
        if (other === intent || (tried[other] ?? 0) >= TRIES) continue;
        tried[other] = (tried[other] ?? 0) + 1;
        const { at, values, taken } = pick(decision, other);
        try {
          take(twin(match), decision, at, values, taken);
        } catch (error) {
          fail(error);
        }
        last.pop();
      }
      const { at, values, taken } = pick(decision, intent);
      watch?.(match, decision, taken);
      take(match, decision, at, values, taken);
    }
  } catch (error) {
    fail(error);
  }
  return result;
}
