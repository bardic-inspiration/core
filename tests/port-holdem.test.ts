// The hold 'em port plays the rules format 3's hold 'em does, and tells each player what a player at the table would
// see and nothing more (docs/format.md "The staged project"; "The ports"). The first half compares it with the
// original; the second plays pairs of matches that differ in one secret and compares what every other player is told.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { compileBehaviors, loadMap, loadScenario, Match, type GameEvent, type Option } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { readProject } from '../src/node.ts';
import { RULESETS_DIR } from '../scripts/measure.ts';
import { kit4, STAGED_DIR } from '../scripts/staged.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';
import { entriesOf, lockstep, pairOf, playBoth } from './ports.ts';

const DIR = join(STAGED_DIR, 'rulesets', 'holdem');
const pair = pairOf('holdem');
const SEEDS = Array.from({ length: 20 }, (_, at) => at + 1);

describe('hold \'em in format 4, against format 3', () => {
  it('offers the same moves at the same positions, with the same raise bounds, over a range of seeds', () => {
    let raises = 0;
    let decisions = 0;
    for (const seed of SEEDS) {
      const found = lockstep(pair, 'four-handed', seed, { ignore: ['player'], limit: 400 });
      expect(found.difference).toBeNull();
      decisions += found.decisions;
      raises += found.taken.raise ?? 0;
    }
    // The comparison reached raises, all-ins and more than one hand.
    expect(raises).toBeGreaterThan(20);
    expect(decisions).toBeGreaterThan(600);
  });

  it('plays whole matches the same way: same outcome, rolls, signals (so side pots), chips and ends', () => {
    let pots = 0;
    for (const seed of SEEDS) {
      const { was, now } = playBoth(pair, 'four-handed', seed);
      expect(now.outcome).toEqual(was.outcome);
      expect(now.chosen).toEqual(was.chosen);
      expect(now.offers.map((offer) => offer.options.map((option) => ({ ...option, params: { ...option.params, player: undefined } }))))
        .toEqual(was.offers.map((offer) => offer.options.map((option) => ({ ...option, params: { ...option.params, player: undefined } }))));
      for (const type of ['create', 'set', 'global', 'roll', 'signal', 'end']) expect(entriesOf(now.log, type)).toEqual(entriesOf(was.log, type));
      pots += entriesOf(now.log, 'signal').length;
    }
    expect(pots).toBeGreaterThan(SEEDS.length);
  });

  it('differs in the intent entries by the `player` param the actor replaces, and in what it adds and drops', () => {
    const { was, now } = playBoth(pair, 'four-handed', 1);
    const bare = (log: GameEvent[]) => entriesOf(log, 'intent').map((entry) => {
      const { params, ...rest } = entry as { params: Record<string, unknown> };
      const { player: _player, ...others } = params;
      return { ...rest, params: others };
    });
    expect(bare(now.log)).toEqual(bare(was.log));
    expect(entriesOf(was.log, 'intent').every((entry) => 'player' in (entry as { params: object }).params)).toBe(true);
    expect(entriesOf(now.log, 'intent').every((entry) => !('player' in (entry as { params: object }).params))).toBe(true);
    // Format 3 writes `perceive` entries; format 4 writes the reports and what is taken back.
    expect(was.log.some((entry) => entry.t === 'observe')).toBe(false);
    expect(now.log.some((entry) => entry.t === 'perceive')).toBe(false);
    for (const type of ['observe', 'withdraw', 'memory']) expect(now.log.some((entry) => entry.t === type)).toBe(true);
  });
});

// ---- Playing chosen hands -------------------------------------------------------------------------------------

/** `As` is the ace of spades: rank is `c / 4 + 2`, suit is `c % 4`. */
const card = (name: string): number => '23456789TJQKA'.indexOf(name[0]) * 4 + 'cdhs'.indexOf(name[1]);
const cards = (names: string): number[] => names.split(' ').map(card);

/**
 * The dice that deal the hands named, by chair, then a board of five. The first hand's button is chair 0, so the
 * cards go out from chair 1 round to chair 0, one card each and then a second. A draw takes the card at its roll.
 */
function dealing(hands: Record<number, string>, board: string, deck: number[] = Array.from({ length: 52 }, (_, at) => at)): number[] {
  const players = Object.keys(hands).length;
  const order = Array.from({ length: players }, (_, at) => (at + 1) % players);
  const wanted = [...order.map((chair) => cards(hands[chair])[0]), ...order.map((chair) => cards(hands[chair])[1]), ...cards(board)];
  const left = [...deck];
  return wanted.map((c) => {
    const at = left.indexOf(c);
    left.splice(at, 1);
    return at + 1;
  });
}

interface Table {
  registry: ReturnType<typeof compileFormat4>;
  behaviors: ReturnType<typeof compileBehaviors>;
  scenario: (change?: (doc: any) => void) => ReturnType<typeof loadScenario>;
  doc: any;
}

/** The staged ruleset, optionally with its text changed, and its four-handed scenario. */
function table(change?: (text: string) => string): Table {
  const docs = readProject(DIR);
  let text = readFileSync(join(DIR, 'ruleset.yaml'), 'utf8');
  if (change) {
    const changed = change(text);
    expect(changed).not.toBe(text);
    text = changed;
  }
  const registry = compileFormat4({ kit: kit4(), base: parse(text), extensions: [] });
  const behaviors = compileBehaviors(registry, [docs.behaviors.default as never]);
  const maps = { [loadMap(registry, docs.maps.table).id!]: docs.maps.table };
  const base = docs.scenarios['four-handed'];
  return {
    registry, behaviors, doc: base,
    scenario: (edit) => {
      const doc = structuredClone(base) as any;
      edit?.(doc);
      return loadScenario(registry, doc, { maps });
    },
  };
}

/** A scenario that stops after `hands` hands, at the same place the original does. */
const stopAfter = (hands: number) => (doc: any): void => {
  doc.end = [{ at: 'hand', when: `game.street == 'done' && game.hand >= ${hands}`, outcome: { result: "'time'", hands: 'game.hand' } }];
};

type Step = string | [string, number | 'max'];

/** Takes the option of `intent` at the seat's decision, raising to `to` when it is a raise. */
function act(match: Match, seat: string, step: Step): void {
  const [intent, to] = typeof step === 'string' ? [step, undefined] : step;
  const decision = match.advance();
  if (!decision) throw new Error(`the match ended before ${seat} could ${intent}`);
  if (decision.seat !== seat) throw new Error(`expected ${seat} to ${intent}, but it is ${decision.seat}'s decision`);
  const index = decision.options.findIndex((option) => option.intent === intent);
  if (index < 0) throw new Error(`${seat} cannot ${intent}: ${JSON.stringify(decision.options)}`);
  const option = decision.options[index];
  if (!option.ranges) return match.submit(index);
  const range = option.ranges.to;
  match.submit(index, { to: to === 'max' ? range.max : to! });
}

type Script = [string, Step][];

/**
 * Plays a script of decisions, and returns what each decision handed its driver before it was taken (with the scores of the
 * behavior its seat plays, if any) and what a bad submission was told. `capture` says which seats to capture.
 */
function play(t: Table, match: Match, script: Script, capture: (seat: string) => boolean = () => true): { seen: CapturedDecision[]; seats: string[]; refused: string[][] } {
  const seen: CapturedDecision[] = [];
  const seats: string[] = [];
  const refused: string[][] = [];
  for (const [seat, step] of script) {
    const decision = match.advance();
    if (decision && capture(seat)) {
      const named = t.doc.seats[decision.seat].behavior;
      seen.push(captureDecision(match, named ? t.behaviors.byName.get(named) : undefined));
      seats.push(seat);
      // What a bad submission is told reaches the player too, so it must not carry a secret either.
      const messages: string[] = [];
      for (const [index, values] of [[999, undefined], ...decision.options.flatMap((option, at) => (option.ranges ? [[at, { to: option.ranges.to.max + 1 }]] : []))] as [number, Record<string, number> | undefined][]) {
        try { match.submit(index, values); messages.push('accepted'); } catch (error) { messages.push((error as Error).message); }
      }
      refused.push(messages);
      expect(match.advance()).toBe(decision);
    }
    act(match, seat, step);
  }
  return { seen, seats, refused };
}

const evidenceOf = (log: GameEvent[], not: string[]): unknown[] =>
  log.filter((entry) => ['observe', 'withdraw', 'memory'].includes(entry.t) && !not.includes((entry as { agent: string }).agent));

const secret = (match: Match, id: string): unknown => match.state.entities[id].fields.hole;

// Preflop west folds, then north calls, east calls and south checks; every street after, east, south and north check.
const CONTESTED: Script = [
  ['west', 'fold'], ['north', 'call'], ['east', 'call'], ['south', 'check'],
  ...['flop', 'turn', 'river'].flatMap((): Script => [['east', 'check'], ['south', 'check'], ['north', 'check']]),
];
const BOARD = '2c 5d 9h Jc 3s';
const HANDS = { 0: 'As Ah', 1: 'Kc Kd', 2: '7h 2d' };

const run = (t: Table, hands: Record<number, string>, board: string, script: Script, change?: (doc: any) => void, capture?: (seat: string) => boolean) => {
  const match = new Match(t.registry, t.scenario((doc) => { stopAfter(1)(doc); change?.(doc); }), 1, { rolls: dealing(hands, board) });
  const result = play(t, match, script, capture);
  // The rest of the hand, and the match, run with no one asked.
  expect(match.advance()).toBeNull();
  return { match, ...result };
};

const OTHERS = ['p-north', 'p-east', 'p-south'];
const ALL = [...OTHERS, 'p-west'];

describe('what the cards reach', () => {
  const t = table();

  it('hands each player their own cards and their own reading of them, and no one else\'s', () => {
    const { match, seen, seats } = run(t, { ...HANDS, 3: 'Qs Qh' }, BOARD, CONTESTED);
    const first = (seat: string): CapturedDecision => seen[seats.indexOf(seat)];
    const reports = (seat: string) => first(seat).request.reports as Record<string, { key: string; fields: Record<string, unknown> }[]>;
    expect(reports('west').hole).toEqual([{ key: 'hole', fields: { cards: cards('Qs Qh') } }]);
    expect(reports('north').hole).toEqual([{ key: 'hole', fields: { cards: cards('As Ah') } }]);
    expect(reports('east').hole).toEqual([{ key: 'hole', fields: { cards: cards('Kc Kd') } }]);
    // A pair of aces is 50 + 14 * 3, of queens 50 + 12 * 3, of kings 50 + 13 * 3, and the seven-deuce 7 * 3 + 2 * 2 - 8.
    expect(reports('north').strength).toEqual([{ key: 'strength', fields: { value: 92 } }]);
    expect(reports('west').strength).toEqual([{ key: 'strength', fields: { value: 86 } }]);
    expect(reports('east').strength).toEqual([{ key: 'strength', fields: { value: 89 } }]);
    expect(reports('south').strength).toEqual([{ key: 'strength', fields: { value: 17 } }]);
    expect(match.advance()).toBeNull();
    expect(match.state.ended).toMatchObject({ result: 'time' });
  });

  it('gives a request the public table and not the deck, a hole card or a derived reading of one', () => {
    const { seen } = run(t, { ...HANDS, 3: 'Qs Qh' }, BOARD, CONTESTED);
    for (const { request } of seen) {
      const entities = request.entities as { player: { id: string; fields: Record<string, unknown> }[] };
      expect(entities.player.map((entry) => entry.id)).toEqual(ALL.map((id) => id));
      for (const entry of entities.player) expect(Object.keys(entry.fields).sort()).toEqual(['acted', 'chair', 'chips', 'committed', 'folded', 'seat', 'staked']);
      expect(Object.keys(request).sort()).toEqual(['actor', 'entities', 'options', 'recall', 'reports']);
      expect(JSON.stringify(request)).not.toContain('deck');
      for (const option of request.options as Option[]) expect(Object.keys(option.params)).not.toContain('player');
    }
  });

  it('gives every player equal requests, scores and refusals when a folded hand differs', () => {
    const left = run(t, { ...HANDS, 3: 'Qs Qh' }, BOARD, CONTESTED, undefined, (seat) => seat !== 'west');
    const right = run(t, { ...HANDS, 3: '9c 4s' }, BOARD, CONTESTED, undefined, (seat) => seat !== 'west');
    // The secret does differ, and the folded player is told their own.
    expect(secret(left.match, 'p-west')).not.toEqual(secret(right.match, 'p-west'));
    expect(left.seen).toHaveLength(12);
    expect(firstDifference(left.seen, right.seen)).toBeNull();
    expect(left.refused).toEqual(right.refused);
    expect(evidenceOf(left.match.log, ['p-west'])).toEqual(evidenceOf(right.match.log, ['p-west']));
    for (const id of OTHERS) expect(left.match.experience(id)).toEqual(right.match.experience(id));
    // Every decision was scored from the evidence alone, and the scores are among what is the same.
    expect(left.seen.filter((decision) => decision.scores).length).toBe(12);
    // And the pot goes the same way.
    expect(ALL.map((id) => left.match.state.entities[id].fields.chips)).toEqual(ALL.map((id) => right.match.state.entities[id].fields.chips));
    // The folded player alone is told something different, and only before the fold.
    const west = (log: GameEvent[]) => log.filter((entry) => entry.t === 'observe' && (entry as { agent: string }).agent === 'p-west' && (entry as { report: string }).report === 'hole');
    expect(west(left.match.log)).not.toEqual(west(right.match.log));
  });

  it('gives every player equal requests when a hand differs that is never shown', () => {
    // North bets and the others fold: the pot is won without a showdown, so north\'s cards are never turned over.
    const script: Script = [['west', 'fold'], ['north', ['raise', 60]], ['east', 'fold'], ['south', 'fold']];
    const left = run(t, { ...HANDS, 0: 'As Ah', 3: '9c 4s' }, BOARD, script, undefined, (seat) => seat !== 'north');
    const right = run(t, { ...HANDS, 0: '8c 3d', 3: '9c 4s' }, BOARD, script, undefined, (seat) => seat !== 'north');
    expect(secret(left.match, 'p-north')).not.toEqual(secret(right.match, 'p-north'));
    expect(left.seen).toHaveLength(3);
    expect(firstDifference(left.seen, right.seen)).toBeNull();
    expect(left.refused).toEqual(right.refused);
    expect(evidenceOf(left.match.log, ['p-north'])).toEqual(evidenceOf(right.match.log, ['p-north']));
    for (const id of ['p-west', 'p-east', 'p-south']) expect(left.match.experience(id)).toEqual(right.match.experience(id));
    expect(entriesOf(left.match.log, 'observe').some((entry) => (entry as { report: string }).report === 'hands')).toBe(false);
    expect(left.match.state.entities['p-north'].fields.chips).toBe(1030);
  });

  it('gives every other player equal requests when a live opponent\'s hand differs and the winner is the same', () => {
    const left = run(t, { ...HANDS, 1: 'Kc Kd', 3: 'Qs Qh' }, BOARD, CONTESTED, undefined, (seat) => seat === 'north' || seat === 'south');
    const right = run(t, { ...HANDS, 1: '3c 4d', 3: 'Qs Qh' }, BOARD, CONTESTED, undefined, (seat) => seat === 'north' || seat === 'south');
    expect(secret(left.match, 'p-east')).not.toEqual(secret(right.match, 'p-east'));
    // Everything the others are told before the showdown is the same. The showdown shows east\'s cards, as it should.
    expect(firstDifference(left.seen, right.seen)).toBeNull();
    const shown = (match: Match) => entriesOf(match.log, 'observe').filter((entry) => (entry as { report: string }).report === 'hands');
    expect(shown(left.match)).not.toEqual(shown(right.match));
  });

  it('turns the live hands up for every player at a contested showdown, pays, and hides them in the same step', () => {
    const { match } = run(t, { ...HANDS, 3: 'Qs Qh' }, BOARD, CONTESTED);
    const log = match.log;
    const at = (test: (entry: GameEvent & Record<string, any>) => boolean) => log.flatMap((entry, i) => (test(entry as never) ? [i] : []));
    const shown = at((entry) => entry.t === 'observe' && entry.report === 'hands');
    const pay = at((entry) => entry.t === 'signal' && entry.name === 'pot.win');
    const hide = at((entry) => entry.t === 'withdraw' && entry.report === 'hands');
    const forget = at((entry) => entry.t === 'memory' && entry.report === 'hands');
    const end = at((entry) => entry.t === 'end');
    // Four players each see three live hands, and the folded hand is never one of them.
    expect(shown).toHaveLength(12);
    const turned = shown.map((i) => log[i] as GameEvent & Record<string, any>);
    for (const id of ALL) {
      expect(turned.filter((entry) => entry.agent === id).map((entry) => [entry.key, entry.fields.cards]))
        .toEqual([['p-north', cards('As Ah')], ['p-east', cards('Kc Kd')], ['p-south', cards('7h 2d')]]);
    }
    expect(turned.some((entry) => entry.key === 'p-west' || JSON.stringify(entry.fields.cards) === JSON.stringify(cards('Qs Qh')))).toBe(false);
    // No one is asked anything between the first card turned and the last taken back, and the match ends after.
    const first = shown[0];
    const last = forget.at(-1)!;
    expect(pay.length).toBeGreaterThan(0);
    expect(Math.max(...shown)).toBeLessThan(Math.min(...pay));
    expect(Math.max(...pay)).toBeLessThan(Math.min(...hide));
    expect(log.slice(first, last + 1).some((entry) => entry.t === 'intent')).toBe(false);
    expect(hide).toHaveLength(4);
    expect(forget).toHaveLength(4);
    expect(end).toEqual([log.length - 1]);
    expect(last).toBeLessThan(end[0]);
    // Afterwards no player holds or recalls any of it.
    for (const id of ALL) {
      const { reports, recall } = match.experience(id);
      for (const name of ['hole', 'strength', 'board', 'bets', 'hands']) expect(reports[name]).toEqual([]);
      for (const name of ['hole', 'board', 'hands']) expect(recall[name]).toEqual([]);
    }
  });

  it('ends the match after the pot is paid and the cards are hidden, with no prompt to follow', () => {
    // Heads up and all in before the flop: the last hand of the match.
    const two = table();
    const doc = (edit: any): void => {
      edit.entities = edit.entities.slice(0, 2).map((entity: any) => ({ ...entity, fields: { ...entity.fields, chips: 100 } }));
      edit.seats = { north: { behavior: 'shark' }, east: { behavior: 'station' } };
      edit.end = [{ at: 'hand', when: "game.street == 'done' && all.player.filter(p, p.chips > 0).size() == 1", outcome: { result: "'win'", winner: 'all.player.filter(p, p.chips > 0).first().seat', hands: 'game.hand' } }];
    };
    const match = new Match(two.registry, two.scenario(doc), 1, { rolls: dealing({ 0: 'As Ah', 1: '7h 2d' }, BOARD) });
    // The button posts the small blind and acts first.
    act(match, 'north', ['raise', 'max']);
    act(match, 'east', 'call');
    expect(match.advance()).toBeNull();
    expect(match.state.ended).toEqual({ result: 'win', winner: 'north', hands: 1 });
    const log = match.log as (GameEvent & Record<string, any>)[];
    const order = ['observe:hands', 'signal:pot.win', 'withdraw:hands', 'memory:hands', 'end:'];
    const tags = log.map((entry) => `${entry.t}:${entry.t === 'signal' ? entry.name : (entry.report ?? '')}`);
    const places = order.map((tag) => tags.indexOf(tag));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(tags.at(-1)).toBe('end:');
    // The world was settled when it was asked: chips are paid and the street is done.
    expect(match.state.entities['p-north'].fields.chips).toBe(200);
    expect(match.state.game.street).toBe('done');
    for (const id of ['p-north', 'p-east']) {
      const { reports, recall } = match.experience(id);
      for (const name of ['hole', 'strength', 'board', 'bets', 'hands']) expect(reports[name]).toEqual([]);
      for (const name of ['hole', 'board', 'hands']) expect(recall[name]).toEqual([]);
    }
  });

  it('clears the last hand\'s cards before the next hand is dealt, so a new hand starts from nothing', () => {
    const match = new Match(t.registry, t.scenario((doc) => stopAfter(2)(doc)), 1, { rolls: dealing({ ...HANDS, 3: 'Qs Qh' }, BOARD) });
    for (const [seat, step] of CONTESTED) act(match, seat, step);
    const decision = match.advance()!;
    const request = match.evidenceRequest();
    expect(request.recall.hands).toEqual([]);
    expect(request.reports.hands).toEqual([]);
    expect(request.reports.board).toEqual([]);
    expect(request.reports.hole).toHaveLength(1);
    expect(request.recall.hole).toEqual(request.reports.hole);
    expect(decision.seat).toBeDefined();
    // Every other player's hand-one reports are gone as well.
    for (const id of ALL) expect(match.experience(id).recall.hands).toEqual([]);
  });
});

describe('a report that does reveal it (the controls)', () => {
  it('shows a folded hand to the others when the showdown turns every hand up, and the pair catches it', () => {
    const leaky = table((text) => text.replace('in: "all.player.filter(p, !p.folded)"\n                do:\n                  - observe: { to: watcher', 'in: all.player\n                do:\n                  - observe: { to: watcher'));
    const left = run(leaky, { ...HANDS, 3: 'Qs Qh' }, BOARD, CONTESTED);
    const right = run(leaky, { ...HANDS, 3: '9c 4s' }, BOARD, CONTESTED);
    expect(evidenceOf(left.match.log, ['p-west'])).not.toEqual(evidenceOf(right.match.log, ['p-west']));
  });

  it('tells a player another\'s reading of their hand, and the pair catches it in the request and the score', () => {
    // The first seat to be dealt a card is told every player\'s reading in turn, so it ends holding the last one\'s.
    const leaky = table((text) => text.replace('observe: { to: player, report: strength, key: "\'strength\'", with: { value: player.strength } }\n', 'observe: { to: "order[0]", report: strength, key: "\'strength\'", with: { value: player.strength } }\n'));
    const script: Script = [['west', 'fold'], ['north', ['raise', 60]], ['east', 'fold'], ['south', 'fold']];
    const left = run(leaky, { ...HANDS, 0: 'As Ah', 3: '9c 4s' }, BOARD, script, undefined, (seat) => seat === 'east');
    const right = run(leaky, { ...HANDS, 0: '8c 3d', 3: '9c 4s' }, BOARD, script, undefined, (seat) => seat === 'east');
    const found = firstDifference(left.seen, right.seen);
    expect(found?.index).toBe(0);
    expect(found?.path.slice(0, 4)).toEqual(['request', 'reports', 'strength', 0]);
  });

  it('keeps what was shown in memory when it is not forgotten, and the next hand\'s request shows it', () => {
    const keeps = table((text) => text.replace(/          - forget: \{ to: watcher, report: hands \}\n/, ''));
    const match = new Match(keeps.registry, keeps.scenario(stopAfter(2)), 1, { rolls: dealing({ ...HANDS, 3: 'Qs Qh' }, BOARD) });
    for (const [seat, step] of CONTESTED) act(match, seat, step);
    match.advance();
    expect(match.evidenceRequest().recall.hands).toHaveLength(3);
  });
});

// ---- Side pots, against the original --------------------------------------------------------------------------

describe('side pots', () => {
  it('pays a main pot and a side pot to different players as format 3 does', () => {
    const board = BOARD;
    const hands = { 0: 'Kc Kd', 1: 'As Ah', 2: '7h 2d' };
    const dealt = dealing(hands, board);
    const doc = (format: 3 | 4) => (edit: any): void => {
      edit.entities = edit.entities.slice(0, 3).map((entity: any, at: number) => ({ ...entity, fields: { ...entity.fields, chips: [100, 50, 200][at] } }));
      edit.seats = Object.fromEntries(Object.entries(edit.seats).slice(0, 3));
      edit.end = [{ ...(format === 4 ? { at: 'hand' } : {}), when: "game.street == 'done' && game.hand >= 1", outcome: { result: "'time'", hands: 'game.hand' } }];
    };
    // The button raises all in, the short stack calls all in, and the big blind calls.
    const script: Script = [['north', ['raise', 'max']], ['east', 'call'], ['south', 'call']];
    const was = new Match(pair.shipped.registry, (() => {
      const d = structuredClone(pair.shipped.scenarios['four-handed'].doc) as any;
      doc(3)(d);
      return loadScenario(pair.shipped.registry, d, { maps: { table: readProject(join(RULESETS_DIR, 'holdem')).maps.table } });
    })(), 1, { rolls: dealt });
    const t = table();
    const now = new Match(t.registry, t.scenario(doc(4)), 1, { rolls: dealt });
    for (const [seat, step] of script) { act(was, seat, step); act(now, seat, step); }
    expect(was.advance()).toBeNull();
    expect(now.advance()).toBeNull();
    const wins = (match: Match) => entriesOf(match.log, 'signal').map((entry) => (entry as { args: object }).args);
    expect(wins(now)).toEqual(wins(was));
    // East's aces win the main pot of three stacks of 50, and north's kings the side pot of two stacks of 50.
    expect(wins(now)).toEqual([{ player: 'p-east', amount: 150 }, { player: 'p-north', amount: 100 }]);
    for (const id of ['p-north', 'p-east', 'p-south']) expect(now.state.entities[id].fields.chips).toBe(was.state.entities[id].fields.chips);
  });
});
