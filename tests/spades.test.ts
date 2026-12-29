// Partnership Spades: bidding and nil, following suit, trumps and breaking
// spades, scoring and bags, and who is told which cards. Cards are dealt by
// giving the match its die rolls.

import { describe, expect, it } from 'vitest';
import { bindSeats, Match } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readYaml } from '../src/load.ts';
import { behaviorsFor, choose, loadScenario, play } from './helpers.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

const registry = loadRuleset('spades');
const shipped = loadScenarioFile(registry, 'spades', 'partnership');
const doc = (): any => readYaml('rulesets/spades/scenarios/partnership.yaml');

/** `As` is the ace of spades: rank is `c / 4 + 2`, suit is `c % 4`. */
const card = (name: string): number => '23456789TJQKA'.indexOf(name[0]) * 4 + 'cdhs'.indexOf(name[1]);
/** `suit('s', 'AK2')` is the ace, king and two of spades. */
const suit = (s: string, ranks: string): string[] => [...ranks].map((r) => r + s);
const ALL = '23456789TJQKA';

type Deal = Record<'north' | 'east' | 'south' | 'west', string[]>;

/** The die rolls that deal these hands. North deals the first hand, so the cards go east, south, west, north. */
function rolls(deal: Deal): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  const out: number[] = [];
  for (let round = 0; round < 13; round++) {
    for (const seat of ['east', 'south', 'west', 'north'] as const) {
      const at = deck.indexOf(card(deal[seat][round]));
      out.push(at + 1);
      deck.splice(at, 1);
    }
  }
  return out;
}

/** Each player holds one suit, so north, with the spades, takes every trick. */
const SUITED: Deal = { north: suit('s', ALL), east: suit('c', ALL), south: suit('d', ALL), west: suit('h', ALL) };

/** East and north share the clubs out; south and west are each void somewhere. */
const MIXED: Deal = {
  east: [...suit('c', '23456'), ...suit('s', '23'), ...suit('d', '234567')],
  south: [...suit('c', '789'), ...suit('s', '4567'), ...suit('h', '234567')],
  west: [...suit('d', '89TJQKA'), ...suit('h', '89TJQK')],
  north: [...suit('s', '89TJQKA'), 'Ah', ...suit('c', 'TJQKA')],
};

/** A scenario that ends after one hand, with what each side starts with. */
const oneHand = (sides: { ns?: object; ew?: object } = {}) => {
  const d = doc();
  d.entities[0].fields = sides.ns ?? {};
  d.entities[1].fields = sides.ew ?? {};
  d.end = [{ at: 'hand', when: '!game.playing', outcome: { result: "'done'" } }];
  return loadScenario(registry, d);
};

const dealt = (deal: Deal, scenario = oneHand()) => new Match(registry, scenario, 1, { rolls: rolls(deal) });

/** The cards the pending decision offers to play or pass, by name. */
const offered = (match: Match): string[] =>
  match.advance()!.options.map((o) => {
    const c = o.params.card as number;
    return ALL[Math.floor(c / 4)] + 'cdhs'[c % 4];
  }).sort();

const bids = (match: Match, east: number, south: number, west: number, north: number): void => {
  for (const [seat, tricks] of [['east', east], ['south', south], ['west', west], ['north', north]] as const) choose(match, seat, 'bid', { tricks });
};

const playCard = (match: Match, seat: string, name: string): void => choose(match, seat, 'play', { card: card(name) });

/** Plays the hand out, taking the first card offered each time. */
const finish = (match: Match): void => {
  for (let d = match.advance(); d; d = match.advance()) {
    expect(d.options[0].intent).toBe('play');
    match.submit(0);
  }
};

const side = (match: Match, id: 'ns' | 'ew') => match.state.entities[id].fields as { score: number; bags: number };
const player = (match: Match, seat: string) => match.state.entities[`p-${seat}`].fields as Record<string, any>;

describe('bidding', () => {
  it('asks once round from the dealer\'s left, for 0 to 13, with the earlier bids in the open', () => {
    const match = dealt(SUITED);
    const east = match.advance()!;
    expect(east.seat).toBe('east');
    expect(east.options.map((o) => o.params.tricks)).toEqual(Array.from({ length: 14 }, (_, i) => i));
    choose(match, 'east', 'bid', { tricks: 3 });
    expect(match.advance()!.seat).toBe('south');
    const request = match.request() as any;
    expect(request.entities.player.find((p: any) => p.id === 'p-east').fields.bid).toBe(3);
  });

  it('offers a blind nil only to a side a hundred behind, before its cards are told', () => {
    const behind = dealt(SUITED, oneHand({ ew: { score: 100 } }));
    // East's side is ahead, so east bids; south is a hundred behind.
    expect(behind.advance()!.options[0].intent).toBe('bid');
    choose(behind, 'east', 'bid', { tricks: 0 });
    expect(behind.advance()!.options.map((o) => o.intent)).toEqual(['blindNil', 'look']);
    expect((behind.request() as any).reports.hand).toEqual([]);
    choose(behind, 'south', 'look');
    behind.advance();
    expect((behind.request() as any).reports.hand[0].fields.cards).toHaveLength(13);

    const close = dealt(SUITED, oneHand({ ew: { score: 99 } }));
    choose(close, 'east', 'bid', { tricks: 0 });
    expect(close.advance()!.options[0].intent).toBe('bid');
  });

  it('has a blind nil bidder and the partner exchange two cards, neither told until both have chosen', () => {
    const match = dealt(SUITED, oneHand({ ew: { score: 100 } }));
    choose(match, 'east', 'bid', { tricks: 3 });
    choose(match, 'south', 'blindNil');
    choose(match, 'west', 'bid', { tricks: 3 });
    choose(match, 'north', 'look');
    choose(match, 'north', 'bid', { tricks: 4 });
    expect(player(match, 'south')).toMatchObject({ bid: 0, blind: true });
    playPass(match, 'south', '2d');
    playPass(match, 'south', '3d');
    // North chooses knowing nothing of what was set aside.
    match.advance();
    const hand = (match.request() as any).reports.hand[0].fields.cards as number[];
    expect(hand).toHaveLength(13);
    expect(hand).not.toContain(card('2d'));
    playPass(match, 'north', '2s');
    playPass(match, 'north', '3s');
    match.advance();
    expect(player(match, 'south').cards).toEqual(expect.arrayContaining([card('2s'), card('3s')]));
    expect(player(match, 'north').cards).toEqual(expect.arrayContaining([card('2d'), card('3d')]));
    expect(player(match, 'south').cards).toHaveLength(13);
    expect(player(match, 'north').passing).toEqual([]);
  });
});

function playPass(match: Match, seat: string, name: string): void {
  choose(match, seat, 'pass', { card: card(name) });
}

describe('following suit, trumps and breaking spades', () => {
  it('will not let a spade be led until one has been played, and makes a player follow the suit led', () => {
    const match = dealt(MIXED);
    bids(match, 3, 3, 3, 4);
    // East leads, and holds spades it may not lead.
    expect(offered(match)).toEqual([...suit('c', '23456'), ...suit('d', '234567')].sort());
    playCard(match, 'east', '2c');
    expect(offered(match)).toEqual(suit('c', '789').sort());
    playCard(match, 'south', '9c');
    // West has no club and may throw anything.
    expect(offered(match)).toHaveLength(13);
    playCard(match, 'west', '8d');
    expect(offered(match)).toEqual(suit('c', 'TJQKA').sort());
    playCard(match, 'north', 'Ac');
    // The highest card of the suit led takes the trick, and its player leads.
    expect(match.advance()!.seat).toBe('north');
    expect(player(match, 'north').tricks).toBe(1);
    expect(offered(match)).toEqual([...suit('c', 'TJQK'), 'Ah'].sort());
    playCard(match, 'north', 'Ah');
    // East has no heart, so may trump.
    expect(offered(match)).toContain('2s');
    playCard(match, 'east', '2s');
    playCard(match, 'south', '2h');
    playCard(match, 'west', '8h');
    // The smallest spade beats the ace of the suit led, and spades are now broken.
    expect(match.advance()!.seat).toBe('east');
    expect(player(match, 'east').tricks).toBe(1);
    expect(offered(match)).toContain('3s');
  });

  it('lets a leader who holds nothing but spades lead one', () => {
    const match = dealt({ ...SUITED, north: suit('c', ALL), east: suit('s', ALL) });
    bids(match, 3, 3, 3, 4);
    expect(offered(match)).toHaveLength(13);
  });

  it('does not let a low card of the suit led tie with a discard', () => {
    const match = dealt({ ...SUITED, east: suit('c', ALL), south: suit('d', ALL), west: suit('h', ALL), north: suit('s', ALL) });
    bids(match, 1, 1, 1, 1);
    playCard(match, 'east', '2c');
    playCard(match, 'south', 'Ad');
    playCard(match, 'west', 'Ah');
    playCard(match, 'north', '2s');
    match.advance();
    expect(player(match, 'north').tricks).toBe(1);
  });
});

describe('scoring', () => {
  // North takes all thirteen. East and west bid 3 each and are set.
  it.each([
    { what: 'a made contract, its overtricks and a made nil', south: 0, north: 10, points: 100 + 3 + 100, bags: 3 },
    { what: 'a failed nil, whose tricks are bags and do not count for the partner', south: 4, north: 0, points: -100 - 40 + 13 - 100, bags: 3 },
    { what: 'a set contract', south: 7, north: 7, points: -140, bags: 0 },
    { what: 'a contract made exactly', south: 6, north: 7, points: 130, bags: 0 },
  ])('scores $what', ({ south, north, points, bags }) => {
    const match = dealt(SUITED);
    bids(match, 3, south, 3, north);
    finish(match);
    expect(side(match, 'ns')).toMatchObject({ score: points, bags });
    expect(side(match, 'ew')).toMatchObject({ score: -60, bags: 0 });
  });

  it('takes a hundred points for every ten bags and carries the rest', () => {
    const match = dealt(SUITED, oneHand({ ns: { bags: 8 } }));
    bids(match, 3, 0, 3, 11);
    finish(match);
    // 110 for the contract, 100 for the nil, 2 bags, and 10 bags cost 100.
    expect(side(match, 'ns')).toMatchObject({ score: 110 + 100 + 2 - 100, bags: 0 });
  });

  it('doubles a blind nil', () => {
    const match = dealt({ ...SUITED, north: suit('c', ALL), east: suit('s', ALL) }, oneHand({ ew: { score: 100 } }));
    choose(match, 'east', 'bid', { tricks: 13 });
    choose(match, 'south', 'blindNil');
    choose(match, 'west', 'bid', { tricks: 0 });
    choose(match, 'north', 'look');
    choose(match, 'north', 'bid', { tricks: 1 });
    for (const [seat, c] of [['south', '2d'], ['south', '3d'], ['north', '2c'], ['north', '3c']]) playPass(match, seat, c);
    finish(match);
    // South took nothing for 200; north's 1 was set.
    expect(side(match, 'ns').score).toBe(200 - 10);
  });

  it('plays on while the sides are level at the target, and ends when one is ahead', () => {
    const d = doc();
    d.game = { target: 130, blindDeficit: 1000 };
    d.entities[0].fields = { score: 0 };
    d.entities[1].fields = { score: 190 };
    const match = new Match(registry, loadScenario(registry, d), 1, { rolls: rolls(SUITED) });
    bids(match, 3, 6, 3, 7);
    // North and south make 130 and east and west fall to 130: level, so another hand.
    while (match.advance() && match.state.game.hand === 1) match.submit(0);
    expect(match.outcome).toBeNull();
    expect(side(match, 'ns').score).toBe(130);
    expect(side(match, 'ew').score).toBe(130);
  });
});

/** What `seat` is given at each of its decisions, playing the scripted choices. */
function seen(deal: Deal, seat: string, choices: [string, string, (number | string)?][]): CapturedDecision[] {
  const match = dealt(deal);
  const out: CapturedDecision[] = [];
  for (const [who, intent, value] of choices) {
    if (match.advance()!.seat === seat) out.push(captureDecision(match));
    choose(match, who, intent, intent === 'bid' ? { tricks: value } : { card: card(value as string) });
  }
  if (match.advance()?.seat === seat) out.push(captureDecision(match));
  return out;
}

describe('what a player is told (INV-6)', () => {
  const opening: [string, string, number][] = [['east', 'bid', 3], ['south', 'bid', 3], ['west', 'bid', 3], ['north', 'bid', 4]];
  // West and north swap a card, so only they can tell the two deals apart.
  const swapped: Deal = {
    ...MIXED,
    west: MIXED.west.map((c) => (c === '8d' ? 'Ah' : c)),
    north: MIXED.north.map((c) => (c === 'Ah' ? '8d' : c)),
  };

  it('tells a player nothing of the other hands until a card is played', () => {
    const first: [string, string, string] = ['east', 'play', '2c'];
    const second: [string, string, string] = ['south', 'play', '9c'];
    for (const seat of ['east', 'south']) {
      const held = [MIXED, swapped].map((deal) => {
        const match = dealt(deal);
        match.advance();
        return player(match, 'west').cards;
      });
      expect(held[0]).not.toEqual(held[1]);
      const [a, b] = [MIXED, swapped].map((deal) => seen(deal, seat, [...opening, first, second]));
      expect(a.length).toBeGreaterThan(0);
      expect(firstDifference(a, b)).toBeNull();
    }
  });

  it('shows the difference once one of the swapped cards is played', () => {
    // Control: west throws the card each deal gave them.
    const line = (thrown: string): [string, string, (number | string)?][] => [
      ...opening, ['east', 'play', '2c'], ['south', 'play', '9c'], ['west', 'play', thrown], ['north', 'play', 'Ac'], ['north', 'play', 'Kc'],
    ];
    const difference = firstDifference(seen(MIXED, 'east', line('8d')), seen(swapped, 'east', line('Ah')));
    // East's bid and lead are the same, and the next decision is not.
    expect(difference?.index).toBe(2);
  });

  it('hides a player\'s own cards from its view until it has looked, or bid nil blind', () => {
    for (const intent of ['look', 'blindNil']) {
      const match = dealt(SUITED, oneHand({ ew: { score: 100 } }));
      choose(match, 'east', 'bid', { tricks: 0 });
      expect(match.advance()!.options.map((o) => o.intent)).toContain(intent);
      const own = () => (match.view('south').entities['p-south'] as any).fields.cards;
      expect(own()).toBeUndefined();
      expect((match.agentView('p-south').entities['p-south'] as any).fields.cards).toBeUndefined();
      choose(match, 'south', intent);
      match.advance();
      expect(own()).toHaveLength(13);
      expect((match.view('west').entities['p-south'] as any).fields.cards).toBeUndefined();
    }
  });

  it('gives a player their own cards, the public bids and tricks, and never the deck', () => {
    const match = dealt(MIXED);
    match.advance();
    const request = match.request() as any;
    expect([...request.reports.hand[0].fields.cards].sort()).toEqual(MIXED.east.map(card).sort());
    for (const p of request.entities.player) expect(Object.keys(p.fields)).not.toContain('cards');
    expect('deck' in request.game).toBe(false);
  });

  it('reports each finished trick to every player, to be recalled until the hand is over', () => {
    const d = doc();
    d.end = [{ at: 'hand', when: '!game.playing && game.hand >= 2', outcome: { result: "'done'" } }];
    const match = dealt(SUITED, loadScenario(registry, d));
    bids(match, 3, 3, 3, 4);
    for (const [seat, c] of [['east', '2c'], ['south', '2d'], ['west', '2h'], ['north', '2s']]) playCard(match, seat, c);
    match.advance();
    const request = match.request() as any;
    expect(request.recall.trick.map((r: any) => r.fields)).toEqual([{ number: 1, cards: [card('2c'), card('2d'), card('2h'), card('2s')] }]);
    // At the next hand's first decision, the last hand's tricks are forgotten.
    while (match.state.game.hand === 1) {
      match.submit(0);
      match.advance();
    }
    expect((match.request() as any).recall.trick).toEqual([]);
  });
});

describe('the shipped behaviors', () => {
  const behaviors = behaviorsFor(registry);
  const table = (name: string) => ({ north: name, east: name, south: name, west: name });
  const run = (name: string) => {
    const d = doc();
    d.seats = Object.fromEntries(Object.entries(table(name)).map(([s, behavior]) => [s, { behavior }]));
    const scenario = loadScenario(registry, d);
    const match = new Match(registry, scenario, 3, { rolls: rolls(MIXED) });
    match.run(bindSeats(scenario, behaviors));
    return match.log.filter((e: any) => e.t === 'intent').slice(0, 56).map((e: any) => JSON.stringify([e.agent, e.intent, e.params]));
  };

  it('play differently from the same deal', () => {
    expect(run('counter')).not.toEqual(run('bold'));
  });

  it("counter throws its lowest card on a trick its partner is taking, while its side still needs tricks", () => {
    const deal: Deal = {
      north: ['Ac', 'Ah', ...suit('s', '23456789TJQ')],
      east: ['2c', ...suit('h', '3456'), ...suit('c', '56789TJQ')],
      south: ['3c', 'Kh', '2h', ...suit('d', '23456789TJ')],
      west: ['4c', 'Kc', ...suit('h', '789TJQ'), ...suit('d', 'QKA'), 'Ks', 'As'],
    };
    const match = dealt(deal);
    bids(match, 3, 3, 3, 3);
    for (const [seat, c] of [['east', '2c'], ['south', '3c'], ['west', '4c'], ['north', 'Ac'], ['north', 'Ah'], ['east', '3h']]) playCard(match, seat, c);
    // North's ace is taking the trick, and south holds the king and the two.
    expect(offered(match)).toEqual(['2h', 'Kh']);
    const { options } = match.request();
    const scores = match.explainChoice(behaviors.byName.get('counter')!).options.map(({ score }) => score);
    expect(options[scores.indexOf(Math.max(...scores))].params.card).toBe(card('2h'));
  });

  it('leaves neither side to win every match', () => {
    const winners = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => play(registry, shipped, seed).outcome.winner);
    expect(new Set(winners)).toEqual(new Set(['ns', 'ew']));
  }, 30_000);

  it('play a whole partnership match to a win', () => {
    const { outcome, match } = play(registry, shipped, 1);
    expect(outcome.result).toBe('win');
    expect(match.violations()).toEqual([]);
  });
});
