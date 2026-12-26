// What is left to do once something has ended: a spell, an item, a feature or a form is used, it is ended in every way
// that something may end, and whatever it brought and is still on offer is taken, on a copy of the match. Nothing on offer
// may stop a match, nor do nothing, and nothing stays on offer that is over.

import type { Decision, Match, Option } from '../src/index.ts';
import { mage } from './dnd-screens.ts';
import { rule } from './dnd-table.ts';
import { idle, twin } from './dnd-wild.ts';

/** The spells that `k` ends things with, and how it is made. */
export const ENDS = ['dispel-magic', 'banishment', 'antimagic-field', 'polymorph'];
export const ender = mage('k', [5, 3], 'blue', ENDS, { fields: { hitDice: 30 } });

/** What stopped a match, did nothing or should be over: `<what> > <how it ended>: <the choice>: <the fault>`. */
export type Faults = string[];

export interface Subject {
  /** The match, at the turn of `who`. */
  match: Match;
  who: string;
  /** What `who` is offered besides without the thing, by intent. */
  bare: ReadonlySet<string>;
  /** Text in an option that shows it is of the thing, whatever its intent. */
  names?: string;
  /** The things it holds, to be handed over. */
  things?: string[];
  /** The ways to end it that leave nothing of it. */
  over: readonly (keyof typeof ENDINGS)[];
  /** Whether it is over once no spell of `who` lasts, and not before. */
  spell?: boolean;
}

/** Answers for the seat that is asked: it rolls, takes what it can and is content, and else takes the last on offer. */
function answer(match: Match): void {
  const { options } = match.advance()!;
  const wolf = options.findIndex((o) => o.intent === 'pickShape' && o.params.form === 'wolf-stats');
  const at = wolf >= 0 ? wolf : ['rollSave', 'include', 'aim', 'placeAt', 'pickShape', 'holdReaction', 'stopAiming', 'answer'].map((intent) => options.findIndex((o) => o.intent === intent)).find((i) => i >= 0) ?? options.length - 1;
  take(match, options[at], at);
}
const take = (match: Match, { ranges }: Option, at: number) =>
  match.submit(at, ranges && Object.fromEntries(Object.entries(ranges).map(([name, { min }]) => [name, min])));
const onTurn = (decision: Decision | null) => decision === null || decision.options.some((o) => o.intent === 'endTurn');
const ENDLESS = 'never done asking';
/** Answers what is asked until some creature is at its turn again. */
export function settle(match: Match): Decision | null {
  for (let left = 60; !onTurn(match.advance()); left--) {
    if (left === 0) throw new Error(`${ENDLESS}: ${JSON.stringify(match.request().options).slice(0, 200)}`);
    answer(match);
  }
  return match.advance();
}

/** Ends turns until it is that of `who` again, when everyone has been told what it sees. */
export function roundTo(match: Match, who: string): void {
  let turns = 0;
  for (let decision = settle(match); decision && (turns < 4 || decision.agent !== who); decision = settle(match), turns++) {
    match.submit(decision.options.findIndex((option) => option.intent === 'endTurn'));
  }
}

/** `k` casts a spell at another, now: the referee gives it an action for it. */
function kCasts(match: Match, intent: string, spell: string, target: string): void {
  match.author('referee', [{ set: { id: 'k', field: 'action', value: 1 } }]);
  match.adjudicate('referee', 'k', intent, { spell, via: '', slot: 9, pool: 'slot', target });
  settle(match);
}
const works = (match: Match) => Object.entries(match.state.entities).filter(([, e]) => e.kind === 'ongoing' && e.fields.caster !== 'k').map(([id]) => id);

/** The ways that something ends. Each gives whether there was anything to end. */
const ENDINGS = {
  time: (match, { who }) => (rule(match, who, 'advanceTime', { seconds: 1_000_000 }), true),
  'the caster': (match, { who }) => {
    const left = works(match);
    for (const which of left) if (match.state.entities[which]) rule(match, who, 'dismiss', { which });
    return left.length > 0;
  },
  'Dispel Magic': (match, { who }) => {
    if (works(match).length === 0) return false;
    for (const on of [who, 'b']) if (match.state.entities[on]) kCasts(match, 'castDispel', 'dispel-magic', on);
    return true;
  },
  Banishment: (match, { who }) => (kCasts(match, 'cast', 'banishment', who), match.state.entities[who].fields.plane === 'away'),
  'Banishment of the other': (match) => (kCasts(match, 'cast', 'banishment', 'b'), true),
  death: (match, { who }) => (rule(match, who, 'hurt', { amount: 1000, damageType: 'force' }), true),
  'death of the other': (match) => (rule(match, 'b', 'hurt', { amount: 1000, damageType: 'force' }), true),
  // One who falls as the field goes up may lose it again.
  'an Antimagic Field': (match) => (kCasts(match, 'cast', 'antimagic-field', 'k'), match.state.game.nulls as number > 0),
  'another form': (match, { who }) => {
    kCasts(match, 'castShape', 'polymorph', who);
    // A Legendary Resistance may keep it in its own form.
    return match.state.links.wears?.some(([from]) => from === who) ?? false;
  },
  'being dropped': (match, { who, things = [] }) => {
    match.author('referee', [{ set: { id: who, field: 'action', value: 1 } }]);
    for (const item of things) { rule(match, who, 'dropItem', { item }); settle(match); }
    return things.length > 0;
  },
} satisfies Record<string, (match: Match, subject: Subject) => boolean>;

/** The options on offer that a thing brought. A spell's own casting stays, and is no part of what it left, nor are `k`'s spells. */
const brought = ({ agent, options }: Decision, { bare, names }: Subject) => options.flatMap((option, at) =>
  option.intent !== 'pickUp' && !(agent === 'k' && option.intent.startsWith('cast')) && (!bare.has(option.intent) || (names !== undefined && !/^(cast|ready|begin|give|drop|dismiss)/.test(option.intent) && JSON.stringify(option.params).includes(names))) ? [{ option, at }] : []);

/**
 * What may be done about a thing that is no longer there or in force: what it bound stays bound, a spell may be cast
 * again or goes on in another form, and in an Antimagic Field a magic weapon still cuts and a magic chain still binds.
 */
const STAYS = /^(escape|burst|unshackle|unanchor|dismiss|cast.*|beginCast|reassertSummon|holdGlobe|wordOfRecall|raiseHut|raiseTsunami|shapeStone|attack|draw|stow|bind)$/;

/** Takes each choice a thing has on offer, on every creature's next turn. Gives those at fault, and how many there were. */
function round(match: Match, subject: Subject, where: string, after = false, over = false): { faults: Faults; found: number } {
  const faults: Faults = [];
  let found = 0;
  const turns = new Set<string>();
  // What the referee rules at a creature's turn is told to it once it has done something: `stale` is what it is offered till then.
  for (let steps = 0, stale = after; steps < 60; steps++) {
    const decision = match.advance();
    if (!decision) break;
    if (onTurn(decision) && !stale) {
      if (turns.has(decision.agent)) break;
      turns.add(decision.agent);
    }
    const tried: Record<string, number> = {};
    for (const { option, at } of brought(decision, subject)) {
      found++;
      tried[option.intent] = (tried[option.intent] ?? 0) + 1;
      if (tried[option.intent] > 3) continue;
      const copy = twin(match);
      const what = `${where}: ${decision.agent} ${option.intent} ${JSON.stringify(option.params)}`;
      if (over && !stale && onTurn(decision) && !STAYS.test(option.intent)) faults.push(`${what}: is still on offer`);
      try {
        take(copy, option, at);
        if (!stale && idle(option.intent, match, decision, copy)) faults.push(`${what}: did nothing`);
        else settle(copy);
      } catch (error) {
        faults.push(`${what}: ${(error as Error).message}`);
        // What is asked without end is one fault, and looking further would take as long.
        if ((error as Error).message.startsWith(ENDLESS)) return { faults, found };
      }
    }
    if (stale) {
      stale = false;
      rule(match, decision.agent, 'dismiss', { which: '' });
    } else if (onTurn(decision)) take(match, decision.options.find((o) => o.intent === 'endTurn')!, decision.options.findIndex((o) => o.intent === 'endTurn'));
    else answer(match);
  }
  return { faults, found };
}

/** Takes what a subject has on offer while it lasts, then ends it in every way and takes what is left. */
function ended(subject: Subject, what: string): Faults {
  const lasting = round(twin(subject.match), subject, what);
  return [...lasting.faults, ...Object.entries(ENDINGS).flatMap(([how, end]) => {
    const match = twin(subject.match);
    // Every die is a 1, so that nobody saves.
    (match as unknown as { rolls: number[] }).rolls = Array(4000).fill(1);
    const where = `${what} > ${how}`;
    try {
      if (!end(match, subject)) return [];
      settle(match);
    } catch (error) {
      return [`${where}: ${(error as Error).message}`];
    }
    // What brought nothing leaves nothing.
    return lasting.found > 0 ? round(match, subject, where, true, (subject.over as string[]).includes(how) && !(subject.spell && works(match).length > 0)).faults : [];
  })];
}

/**
 * Uses each thing a subject brought, in one way that it is offered, and then ends it. What is already in force is ended
 * first. Of a subject with much to use, one of `parts` does each part of it.
 */
export function used(subject: Subject, what: string, part = 0, parts = 1): Faults {
  const faults = part === 0 ? ended(subject, what) : [];
  const seen = new Set<string>();
  const decision = subject.match.advance()!;
  const ways = decision.options.flatMap((option, index) =>
    !subject.bare.has(option.intent) || (subject.names !== undefined && JSON.stringify(option.params).includes(subject.names)) ? [{ option, index }] : []);
  // At the other before itself: most of what is cast is meant for an enemy.
  const at = ({ params }: Option) => (params.target ?? params.mark) === 'b' ? 0 : 1;
  for (const { option, index } of ways.sort((a, b) => at(a.option) - at(b.option))) {
    if (seen.has(option.intent) || /^(ready|give|drop)/.test(option.intent)) continue;
    seen.add(option.intent);
    if (seen.size % parts !== part) continue;
    const match = twin(subject.match);
    const now = `${what} ${option.intent}`;
    try {
      take(match, option, index);
      settle(match);
    } catch (error) {
      faults.push(`${now} ${JSON.stringify(option.params)}: ${(error as Error).message}`);
      continue;
    }
    faults.push(...ended({ ...subject, match }, now));
  }
  return faults;
}
