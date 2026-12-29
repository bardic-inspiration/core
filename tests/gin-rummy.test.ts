// Gin rummy: the melds and the deadwood worked out by functions, knocking,
// laying off, and hands that only their owner sees.

import { describe, expect, it } from 'vitest';
import { compileExpression, Match } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readYaml } from '../src/load.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { behaviorsFor, choose, loadScenario, play } from './helpers.ts';

const registry = loadRuleset('gin-rummy');
const scenario = loadScenarioFile(registry, 'gin-rummy', 'to-100');

/** `As` is the ace of spades: rank is `c / 4 + 2` (the ace is 14) and suit is `c % 4`. Gin counts the ace low. */
const card = (name: string): number => '23456789TJQKA'.indexOf(name[0]) * 4 + 'cdhs'.indexOf(name[1]);
const cards = (names: string): number[] => (names === '' ? [] : names.split(' ').map(card));
const sorted = (list: number[]) => [...list].sort((a, b) => a - b);

const evaluate = (source: string): any =>
  compileExpression(registry, source).evaluate(new Match(registry, scenario, 1).state, scenario);
const deadwood = (hand: string): number => evaluate(`deadwoodOf([${cards(hand)}])`);

interface Deal {
  /** The first to play, since south deals. */
  north: string;
  south: string;
  up: string;
  /** The cards drawn from the stock afterwards, in order. */
  draws?: string;
}

/** The die rolls that deal these cards: each draw picks a place among the cards left, in their numbers' order. */
function rolls({ north, south, up, draws = '' }: Deal): number[] {
  const [n, s] = [cards(north), cards(south)];
  expect([n.length, s.length]).toEqual([10, 10]);
  const order = [...n.flatMap((c, i) => [c, s[i]]), card(up), ...cards(draws)];
  expect(new Set(order).size).toBe(order.length);
  const stock = Array.from({ length: 52 }, (_, c) => c);
  return order.map((c) => {
    const at = stock.indexOf(c);
    stock.splice(at, 1);
    return at + 1;
  });
}

const dealt = (deal: Deal, seed = 1) => new Match(registry, scenario, seed, { rolls: rolls(deal) });

const hand = (match: Match, id: string) => match.state.entities[id].fields.hand as number[];
const score = (match: Match, id: string) => match.state.entities[id].fields.score as number;
const offered = (match: Match) => match.advance()!.options.map((option) => option.intent);
const paramsOf = (match: Match, intent: string, name: string) =>
  match.advance()!.options.filter((option) => option.intent === intent).map((option) => option.params[name]);
const result = (match: Match) =>
  match.log.filter((event) => event.t === 'observe' && event.report === 'result').at(-1) as any;

/** North takes the upcard or passes to a forced draw, then acts. */
const draw = (match: Match) => {
  choose(match, 'north', 'pass');
  choose(match, 'south', 'pass');
  choose(match, 'north', 'draw');
};

describe('melds and deadwood', () => {
  it.each([
    ['2c 5d 8h Js', 2 + 5 + 8 + 10], // no meld
    ['7c 7d 7h', 0], // a set
    ['4h 5h 6h 7h 8h', 0], // a run
    ['As 2s 3s', 0], // the ace is low
    ['Qs Ks As', 21], // and never high
    ['7c 7d 7h 8c 9c Tc', 0], // two melds
    ['5h 5c 5d 3h 4h', 7], // the five of hearts joins the run or the set, not both: the set leaves 3 + 4
    ['9c 9d 9h 9s Tc Jc', 0], // four of a kind gives one up to a run
    ['Kc Kd Kh Ks', 0],
  ])('counts %s as %i', (held, count) => {
    expect(deadwood(held)).toBe(count);
  });

  it('works out the deadwood left after each discard', () => {
    const held = cards('4c 5c 6c Kd 2h');
    expect(evaluate(`leftOf([${held}])`)).toEqual(held.map((c) => evaluate(`deadwoodOf([${held.filter((d) => d !== c)}])`)));
    expect(evaluate(`leftOf([${held}])`)[3]).toBe(2);
  });
});

const KNOCK: Deal = {
  north: '4c 5c 6c 7d 7h 7s 9c 9d 2s 3h',
  south: 'Kc Kd Qh Qs Jc Jd 8c 8d 6h 4s',
  up: 'Ts',
  draws: 'As',
};

describe('knocking', () => {
  it('is offered for each discard that leaves ten or less, and scores the difference', () => {
    const match = dealt(KNOCK);
    draw(match);
    // 9 + 9 + 2 + 3 + 1 = 24 deadwood before discarding: only a nine leaves 15, which is too many.
    expect(paramsOf(match, 'knock', 'card')).toEqual([]);
    expect(offered(match)).not.toContain('knock');
  });

  const EASY: Deal = { ...KNOCK, north: '4c 5c 6c 7d 7h 7s 9c 2d 2s 3h' };

  it('lets the knocker discard a card and lay down', () => {
    const match = dealt(EASY);
    draw(match);
    // 9 + 2 + 2 + 3 + 1 = 17 deadwood, so only a discard of the nine (8) leaves ten or less.
    expect(paramsOf(match, 'knock', 'card')).toEqual(cards('9c'));
    choose(match, 'north', 'knock', { card: card('9c') });
    choose(match, 'south', 'stand');
    match.advance();
    // South holds 10+10+10+10+10+10+8+8+6+4 = 86.
    expect(score(match, 'p-north')).toBe(86 - 8);
    expect(score(match, 'p-south')).toBe(0);
    expect(result(match).fields).toMatchObject({ finish: 'knock', winner: 'p-north', points: 78 });
    // The loser deals next.
    expect(match.state.game).toMatchObject({ hand: 2, dealer: 1 });
  });

  it('pays the defender the difference and twenty-five for an undercut', () => {
    const match = dealt({ ...EASY, south: 'Kc Kd Kh Qc Qd Qh Jc Jd Jh Ah' });
    draw(match);
    choose(match, 'north', 'knock', { card: card('9c') });
    choose(match, 'south', 'stand');
    match.advance();
    expect(score(match, 'p-south')).toBe(8 - 1 + 25);
    expect(score(match, 'p-north')).toBe(0);
    expect(result(match).fields).toMatchObject({ finish: 'undercut', winner: 'p-south' });
  });
});

describe('laying off', () => {
  const LAY: Deal = {
    north: '4c 5c 6c 7d 7h 7s Td Th Ts 2h',
    south: '7c 3c 2c Kd Kh Ks Qd 8s 9h 5s',
    up: 'Js',
    draws: '8d',
  };

  it('lets the other player add to the knocker\'s sets and runs, one card after another', () => {
    const match = dealt(LAY);
    draw(match);
    choose(match, 'north', 'knock', { card: card('8d') });
    // The seven joins the set, and the three, then the two, extend the run downward.
    const offers = () => match.advance()!.options.filter((option) => option.intent === 'layOff').map((option) => option.params.card);
    // The seven fits both the set and the run.
    expect(sorted(offers() as number[])).toEqual(cards('3c 7c 7c'));
    choose(match, 'south', 'layOff', { card: card('3c') });
    expect(sorted(offers() as number[])).toEqual(cards('2c 7c 7c'));
    choose(match, 'south', 'layOff', { card: card('2c') });
    choose(match, 'south', 'layOff', { card: card('7c') });
    choose(match, 'south', 'stand');
    match.advance();
    // North keeps the two of hearts. South keeps 10+10+10+10+8+9+5 less the three kings.
    expect(score(match, 'p-north')).toBe(10 + 8 + 9 + 5 - 2);
    expect(Object.values(match.state.entities).filter((entity) => entity.kind === 'meld')).toEqual([]);
  });

  it('is not offered against gin, which scores twenty-five more than the deadwood', () => {
    const match = dealt({ ...LAY, north: '4c 5c 6c 7d 7h 7s Td Th Ts Tc', draws: '2h' });
    draw(match);
    choose(match, 'north', 'knock', { card: card('2h') });
    match.advance();
    // South's melds count: three kings.
    expect(score(match, 'p-north')).toBe(deadwood(LAY.south) + 25);
    expect(match.log.some((event) => event.t === 'intent' && event.intent === 'stand')).toBe(false);
    expect(result(match).fields).toMatchObject({ finish: 'gin', winner: 'p-north' });
  });

  it('pays thirty-one more for big gin, all eleven cards melded', () => {
    const match = dealt({ ...LAY, north: '4c 5c 6c 7d 7h 7s Td Th Ts Tc', draws: '3c', south: '7c 9c 2c Kd Kh Ks Qd 8s 9h 5s' });
    draw(match);
    expect(offered(match)).toContain('bigGin');
    choose(match, 'north', 'bigGin');
    match.advance();
    expect(score(match, 'p-north')).toBe(deadwood('7c 9c 2c Kd Kh Ks Qd 8s 9h 5s') + 31);
    expect(result(match).fields).toMatchObject({ finish: 'bigGin' });
  });

  it('asks a knocker with equally good spreads which to lay down', () => {
    // Six clubs in a row: one run, or two of three.
    const match = dealt({ north: '2c 3c 4c 5c 6c 7c Kd Kh Ks 2s', south: 'Qd Qh 8s 6h 5s 2d 6d 7s 9h Th', up: 'Js', draws: 'As' });
    draw(match);
    choose(match, 'north', 'knock', { card: card('2s') });
    expect(offered(match).filter((intent) => intent === 'arrange').length).toBeGreaterThan(1);
  });
});

describe('the discard pile', () => {
  it('offers each player the upcard before north must draw', () => {
    const match = dealt(KNOCK);
    expect(match.advance()!.seat).toBe('north');
    expect(offered(match)).toEqual(['take', 'pass']);
    choose(match, 'north', 'pass');
    expect(offered(match)).toEqual(['take', 'pass']);
    choose(match, 'south', 'pass');
    expect(offered(match)).toEqual(['draw']);
  });

  it('will not let the card just taken be thrown, and tells the other player who took it', () => {
    const match = dealt(KNOCK);
    choose(match, 'north', 'take');
    match.advance();
    expect(match.state.game).toMatchObject({ barred: card('Ts'), top: -1 });
    expect(paramsOf(match, 'discard', 'card')).not.toContain(card('Ts'));
    expect(match.view('south').experience['p-south'].theirs).toBeDefined();
    choose(match, 'north', 'discard', { card: card('2s') });
    match.advance();
    expect(match.state.game.top).toBe(card('2s'));
  });

  it('voids the hand when the stock is down to two cards, and the same player deals again', () => {
    const match = dealt({ ...KNOCK, south: 'Kc Kd Qc Qd Jc Jd 8c 8d 6h 4s', draws: 'As' });
    draw(match);
    let last = card('As');
    for (let decision = match.advance()!; match.state.game.hand === 1; decision = match.advance()!) {
      const intents = decision.options.map((option) => option.intent);
      if (intents.includes('discard')) {
        const held = hand(match, `p-${decision.seat}`);
        choose(match, decision.seat, 'discard', { card: held.includes(last) ? last : held[0] });
      } else {
        const before = hand(match, `p-${decision.seat}`);
        choose(match, decision.seat, 'draw');
        match.advance();
        last = hand(match, `p-${decision.seat}`).find((c) => !before.includes(c)) ?? last;
      }
    }
    expect(score(match, 'p-north') + score(match, 'p-south')).toBe(0);
    expect(match.state.game.dealer).toBe(1);
    expect(result(match).fields).toMatchObject({ finish: 'void', points: 0 });
  });
});

describe('what a player is told (INV-6)', () => {
  const behavior = behaviorsFor(registry).byName.get('knocker')!;

  /** What north's driver is given for the first five decisions, taking and throwing the same way. */
  const told = (deal: Deal) => {
    const match = dealt(deal);
    const seen = [];
    for (const [seat, intent] of [['north', 'pass'], ['south', 'pass'], ['north', 'draw'], ['north', 'discard']] as const) {
      if (match.advance()!.seat === 'north') seen.push(captureDecision(match, behavior));
      choose(match, seat, intent, intent === 'discard' ? { card: card('As') } : {});
    }
    return { match, seen };
  };

  it('gives the other hand and the stock no part in what north sees', () => {
    const one = told(KNOCK);
    const other = told({ ...KNOCK, south: 'Ac Ad Ah 2c 2d 3c 3d 4d 5d 6d' });
    expect(hand(one.match, 'p-south')).not.toEqual(hand(other.match, 'p-south'));
    expect(one.seen).toHaveLength(3);
    expect(firstDifference(one.seen, other.seen)).toBeNull();
    // The control: north's own cards are told.
    expect(firstDifference(one.seen, told({ ...KNOCK, north: '4c 5c 6c 7d 7h 7s 9c 9d 2s 3d' }).seen)).not.toBeNull();
  });

  it('shows a seat no other hand, no stock and no pile beneath its top card', () => {
    const match = dealt(KNOCK);
    match.advance();
    const view = match.view('north');
    expect((view.entities['p-north'].fields.hand as number[]).length).toBe(10);
    expect('hand' in view.entities['p-south'].fields).toBe(false);
    expect('stock' in view.game).toBe(false);
    expect('discard' in view.game).toBe(false);
  });
});

describe('the shipped behaviors', () => {
  it('knock at once, or hold out for gin', () => {
    const match = dealt({ ...KNOCK, north: '4c 5c 6c 7d 7h 7s 9c 2d 2s 3h' });
    draw(match);
    const decision = match.advance()!;
    expect(decision.seat).toBe('north');
    const at = decision.options.findIndex((option) => option.intent === 'knock');
    const scores = (name: string) => match.explainChoice(behaviorsFor(registry).byName.get(name)!).options.map(({ score }) => score);
    const bestKnock = (name: string) => Math.max(...scores(name)) === scores(name)[at];
    expect(bestKnock('knocker')).toBe(true);
    expect(bestKnock('hunter')).toBe(false);
  });

  it('play a game to 100 with a winner', () => {
    const { match, outcome } = play(registry, scenario, 1);
    expect(outcome).toMatchObject({ result: 'win' });
    expect(match.violations()).toEqual([]);
  });

  it('ship a scenario whose seats differ', () => {
    const doc = readYaml('rulesets/gin-rummy/scenarios/to-100.yaml') as any;
    expect(doc.seats.north.behavior).not.toBe(doc.seats.south.behavior);
    expect(loadScenario(registry, doc).doc.seats).toEqual(doc.seats);
  });
});

it('no shipped player lays off a card where that raises its deadwood, or breaks a meld to do it', () => {
  // South's three sevens are a meld, and the seven of clubs would go on north's run.
  const match = dealt({ ...KNOCK, north: '4c 5c 6c 9d 9h 9s Jc Jd As 2s', south: '7c 7d 7h Kd Qs Qh 8d 3h 3c 2d', up: 'Ts', draws: 'Js' });
  draw(match);
  choose(match, 'north', 'knock', { card: card('2s') });
  expect(match.advance()!.seat).toBe('south');
  const request = match.request();
  expect(request.options.map((option) => option.params.card)).toEqual(expect.arrayContaining([card('7c'), card('3c')]));
  for (const name of ['knocker', 'hunter']) {
    const scores = match.explainChoice(behaviorsFor(registry).byName.get(name)!).options.map(({ score }) => score);
    const of = (c: string) => scores[request.options.findIndex((option) => option.params.card === card(c))];
    const stand = scores[request.options.findIndex((option) => option.intent === 'stand')];
    expect(of('7c'), name).toBeLessThan(stand);
    expect(of('3c'), name).toBeGreaterThan(stand);
  }
  let laid = 0;
  const lastOf: Record<string, number> = {};
  for (let seed = 1; seed <= 12; seed++) {
    const { match: whole } = play(registry, scenario, seed);
    let before = 0;
    for (const e of whole.log as any[]) {
      if (e.t === 'intent' && e.intent === 'layOff') before = laid += 1;
      if (e.t === 'observe' && e.report === 'hand') {
        if (before) expect(e.fields.deadwood, `seed ${seed}`).toBeLessThan(lastOf[e.agent]);
        before = 0;
        lastOf[e.agent] = e.fields.deadwood;
      }
    }
  }
  expect(laid).toBeGreaterThan(0);
});
