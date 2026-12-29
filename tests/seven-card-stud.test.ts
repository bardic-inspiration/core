// Seven-card stud: up cards and down cards, the bring-in, and five betting rounds opened by the cards showing.

import { describe, expect, it } from 'vitest';
import { bindSeats, compileBehaviors, Match, replay } from '../src/index.ts';
import { loadRuleset, readYaml } from '../src/load.ts';
import { choose, loadScenario } from './helpers.ts';

const registry = loadRuleset('seven-card-stud');
const scenarioDoc = (): any => readYaml('rulesets/seven-card-stud/scenarios/six-handed.yaml');

/** `As` is the ace of spades: rank is `c / 4 + 2`, suit is `c % 4`, clubs lowest. */
const card = (name: string): number => '23456789TJQKA'.indexOf(name[0]) * 4 + 'cdhs'.indexOf(name[1]);
const cards = (names: string): number[] => names.split(/\s+/).filter(Boolean).map(card);

/** The rolls that deal these cards in this order: each roll picks among the cards left, lowest first. */
const dealing = (names: string): number[] => {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  return cards(names).map((c) => {
    const at = deck.indexOf(c);
    if (at < 0) throw new Error(`card ${c} dealt twice`);
    deck.splice(at, 1);
    return at + 1;
  });
};

/** A table of `seats` players in chair order a, b, c..., each with `chips`, playing one hand. */
const table = (seats: number, chips: number | number[] = 1000) => {
  const doc = scenarioDoc();
  const ids = 'abcdefgh'.slice(0, seats).split('');
  doc.seats = Object.fromEntries(ids.map((id) => [id, {}]));
  doc.entities = ids.map((id, chair) => ({ id: `p-${id}`, kind: 'player', fields: { seat: id, chair, chips: Array.isArray(chips) ? chips[chair] : chips } }));
  doc.end = [{ at: 'hand', when: "game.street == 'done' && game.hand >= 1", outcome: { result: "'one hand'" } }];
  return loadScenario(registry, doc);
};

const fields = (match: Match, id: string) => match.state.entities[id].fields;
const intents = (match: Match) => match.advance()!.options.map((option) => option.intent);
const raiseTo = (match: Match) => match.advance()!.options.find((option) => option.intent === 'raise')?.ranges?.to;

// Three players. Down cards first, twice round, then the up cards: a shows 9h, b shows 4d, c shows 4c.
const three = 'Ah Kd 7s  Ad Kc 2h  9h 4d 4c';

describe('third street', () => {
  it('takes the antes, deals two down and one up, and asks the lowest card, by suit, to bring it in', () => {
    const match = new Match(registry, table(3), 1, { rolls: dealing(three) });
    const first = match.advance()!;
    expect(fields(match, 'p-a')).toMatchObject({ chips: 995, committed: 5, staked: 0, down: cards('Ah Ad'), up: cards('9h') });
    expect(fields(match, 'p-c')).toMatchObject({ down: cards('7s 2h'), up: cards('4c') });
    expect((match.state.game.deck as number[]).length).toBe(43);
    // Two fours show: clubs is below diamonds.
    expect(first.seat).toBe('c');
    expect(first.options.map((option) => option.intent)).toEqual(['bringIn', 'raise']);
    expect(first.options[1].ranges).toEqual({ to: { type: 'int', min: 20, max: 20, step: 20 } });
  });

  it('gives the bring-in no second word when everyone only calls it', () => {
    const match = new Match(registry, table(3), 1, { rolls: dealing(three) });
    choose(match, 'c', 'bringIn');
    expect(intents(match)).toEqual(['fold', 'call', 'raise']);
    expect(raiseTo(match)).toMatchObject({ min: 20, max: 20 }); // completing the bet
    expect(match.state.game.bet).toBe(10);
    choose(match, 'a', 'call');
    choose(match, 'b', 'call');
    match.advance();
    expect(match.state.game.street).toBe('fourth');
    expect(match.state.entities['p-c'].fields.committed).toBe(15);
  });

  it('reopens the betting when the bring-in is completed, and caps the street at a bet and three raises', () => {
    const match = new Match(registry, table(3), 1, { rolls: dealing(three) });
    choose(match, 'c', 'bringIn');
    choose(match, 'a', 'call');
    choose(match, 'b', 'raise', { to: 20 }); // completes
    // c and a had acted; the completion is a full bet, so each may raise again, by the small bet.
    expect(match.advance()!.seat).toBe('c');
    expect(raiseTo(match)).toMatchObject({ min: 40, max: 40 });
    choose(match, 'c', 'raise', { to: 40 });
    choose(match, 'a', 'raise', { to: 60 });
    choose(match, 'b', 'raise', { to: 80 });
    expect(match.advance()!.seat).toBe('c');
    expect(intents(match)).toEqual(['fold', 'call']);
    expect(match.state.game.raises).toBe(4);
  });

  it('passes the bring-in to the left of a low card that is all in for the ante', () => {
    const match = new Match(registry, table(3, [1000, 1000, 5]), 1, { rolls: dealing(three) });
    const first = match.advance()!;
    expect(fields(match, 'p-c')).toMatchObject({ chips: 0, committed: 5 });
    expect(first.seat).toBe('a');
    expect(first.options.map((option) => option.intent)).toEqual(['bringIn', 'raise']);
  });
});

describe('a short all-in', () => {
  /** On fifth street with a big bet of 40: b bets, c calls, and a goes all in for `more` above the bet. */
  const shove = (more: number) => {
    const match = new Match(registry, table(3, [55 + more, 1000, 1000]), 1, { rolls: dealing(`${three} 2c Ks Kh 4s 3c 3d`) });
    choose(match, 'c', 'bringIn');
    choose(match, 'a', 'call');
    choose(match, 'b', 'call');
    for (const seat of ['b', 'c', 'a']) choose(match, seat, 'check');
    choose(match, 'b', 'raise', { to: 40 });
    choose(match, 'c', 'call');
    choose(match, 'a', 'allIn');
    return intents(match);
  };

  it('reopens the betting when it is half a bet or more, and not when it is less', () => {
    expect(shove(20)).toEqual(['fold', 'call', 'raise']);
    expect(shove(19)).toEqual(['fold', 'call']);
  });
});

describe('the later streets', () => {
  /** Plays third street as a bring-in and two calls, with these cards to come. */
  const afterThird = (rest: string, deal = three, seats = 3) => {
    const match = new Match(registry, table(seats), 1, { rolls: dealing(`${deal} ${rest}`) });
    choose(match, 'c', 'bringIn');
    choose(match, 'a', 'call');
    choose(match, 'b', 'call');
    return match;
  };

  it('opens with the best hand showing, and the nearest the dealer\'s left of two that tie', () => {
    // Fourth street: a shows 9h 2c, b shows 4d Ks, c shows 4c Kh. King-four twice: b is nearer the dealer's left.
    const match = afterThird('2c Ks Kh  4s 3c 3d');
    expect(match.advance()!.seat).toBe('b');
    expect(intents(match)).toEqual(['check', 'raise']);
    expect(raiseTo(match)).toMatchObject({ min: 20, max: 20 }); // no pair shows: the small bet
    choose(match, 'b', 'check');
    choose(match, 'c', 'check');
    choose(match, 'a', 'check');
    // Fifth street: b shows a pair of fours, and bets are the big bet.
    expect(match.advance()!.seat).toBe('b');
    expect(match.state.game.street).toBe('fifth');
    expect(raiseTo(match)).toMatchObject({ min: 40, max: 40 });
  });

  it('lets anyone bet the small or the big bet when a pair shows on fourth street', () => {
    // a shows 9h 9s: a pair, so a opens, for 20 or 40.
    const match = afterThird('9s Ks Qh');
    expect(match.advance()!.seat).toBe('a');
    expect(raiseTo(match)).toEqual({ type: 'int', min: 20, max: 40, step: 20 });
    choose(match, 'a', 'raise', { to: 20 });
    // After the small bet, a raise is to 40 or to 60.
    expect(raiseTo(match)).toEqual({ type: 'int', min: 40, max: 60, step: 20 });
    choose(match, 'b', 'raise', { to: 60 });
    // After a big raise, every raise is a big one.
    expect(raiseTo(match)).toEqual({ type: 'int', min: 100, max: 100, step: 20 });
  });

  it('deals the seventh card face down, and the hand that opened sixth street opens again', () => {
    const match = afterThird('2c Ks Qh  3c 3d 5h  6c 6d 8h  Tc Td Th');
    for (const street of ['fourth', 'fifth', 'sixth']) {
      expect(match.advance()!.seat).toBe('b'); // king high throughout
      expect(match.state.game.street).toBe(street);
      for (const seat of ['b', 'c', 'a']) choose(match, seat, 'check');
    }
    expect(match.advance()!.seat).toBe('b');
    expect(match.state.game.street).toBe('seventh');
    expect(fields(match, 'p-a')).toMatchObject({ down: cards('Ah Ad Tc'), up: cards('9h 2c 3c 6c') });
    expect(match.state.game.board).toEqual([]);
  });

  it('deals one card for everyone when the deck cannot give each player a seventh', () => {
    const scenario = table(8);
    const match = new Match(registry, scenario, 3);
    for (let decision = match.advance(); decision && match.state.game.street !== 'seventh'; decision = match.advance()) {
      match.submit(decision.options.findIndex((option) => ['bringIn', 'call', 'check'].includes(option.intent)));
    }
    expect((match.state.game.board as number[]).length).toBe(1);
    expect((match.state.game.deck as number[]).length).toBe(3);
    for (const player of Object.values(match.state.entities)) expect((player.fields.down as number[]).length).toBe(2);
    expect(match.request().game!.board).toEqual(match.state.game.board);
    // The hand is the best five of the six a player holds and the one they share.
    for (let decision = match.advance(); decision; decision = match.advance()) {
      match.submit(decision.options.findIndex((option) => ['call', 'check'].includes(option.intent)));
    }
    expect(match.log.some((event) => event.t === 'signal' && event.name === 'pot.win')).toBe(true);
    expect(match.violations()).toEqual([]);
  });
});

describe('who knows what', () => {
  it('tells a player the same, whatever cards another holds face down (INV-6)', () => {
    const asked = (deal: string) => {
      const match = new Match(registry, table(3), 1, { rolls: dealing(deal) });
      choose(match, 'c', 'bringIn');
      match.advance(); // a decides
      return { match, request: match.request() };
    };
    const first = asked(three);
    // b is dealt other cards face down, and a's view of the table is the same.
    const other = asked('Ah Qd 7s  Ad Qc 2h  9h 4d 4c');
    expect(fields(other.match, 'p-b').down).not.toEqual(fields(first.match, 'p-b').down);
    expect(JSON.stringify(other.request)).toBe(JSON.stringify(first.request));
    expect(other.match.experience('p-a')).toEqual(first.match.experience('p-a'));
  });

  it('shows every player the up cards and the hand they make, and a player their own down cards alone', () => {
    const match = new Match(registry, table(3), 1, { rolls: dealing(three) });
    choose(match, 'c', 'bringIn');
    match.advance();
    const request = match.request(); // a decides
    expect(request.actor).toBe('p-a');
    expect(request.reports.down).toEqual([{ key: 'down', fields: { cards: cards('Ah Ad') } }]);
    expect(request.entities.player.map((player) => player.fields.up)).toEqual([cards('9h'), cards('4d'), cards('4c')]);
    for (const player of request.entities.player) expect('down' in player.fields).toBe(false);
    expect(JSON.stringify(request)).not.toContain(JSON.stringify(cards('Kd Kc')));
    const view = match.view('a');
    expect(view.entities['p-a'].fields.down).toEqual(cards('Ah Ad'));
    expect('down' in view.entities['p-b'].fields).toBe(false);
    expect('deck' in view.game).toBe(false);
  });

  it('turns a folded hand\'s cards over, and leaves them in what the others recall', () => {
    const match = new Match(registry, table(3), 1, { rolls: dealing(three) });
    choose(match, 'c', 'bringIn');
    choose(match, 'a', 'fold');
    match.advance();
    // b decides: a has folded, and its card shows until the round ends.
    expect(match.request().entities.player[0].fields).toMatchObject({ folded: true, up: cards('9h') });
    choose(match, 'b', 'call');
    match.advance(); // fourth street
    const request = match.request();
    expect(request.entities.player[0].fields).toMatchObject({ folded: true, up: [] });
    expect(request.reports.dead).toEqual([]);
    expect(request.recall.dead).toEqual([{ key: 'p-a', fields: { cards: cards('9h') } }]);
    // The hand ends, and nothing of it is recalled in the next.
    const next = new Match(registry, loadScenario(registry, { ...scenarioDoc(), end: [{ at: 'hand', when: 'game.hand >= 2', outcome: { result: "'two'" } }] }), 5);
    for (let decision = next.advance(); decision && next.state.game.hand === 1; decision = next.advance()) {
      next.submit(decision.options.findIndex((option) => ['bringIn', 'fold', 'check'].includes(option.intent)));
    }
    expect(next.state.game.hand).toBe(2);
    expect(next.request().recall.dead).toEqual([]);
  });

  it('will not compile a behavior that reads another player\'s whole hand, and compiles one that reads what it shows', () => {
    const set = (score: string) => ({
      format: 5, behaviorSet: { id: 'x' }, ruleset: { id: 'seven-card-stud', version: '0.2.0' }, behaviors: { x: { intents: { call: score } } },
    });
    expect(() => compileBehaviors(registry, [set('all.player.map(p, p.hand).max()')])).toThrow(/the field player\.down is private/);
    expect(() => compileBehaviors(registry, [set('all.player.map(p, p.handUp).max()')])).not.toThrow();
  });
});

describe('side pots', () => {
  it('pays each layer to the best hand among those who paid into it', () => {
    // a has 30 chips and aces up, b and c play on. a can win the main pot only; b beats c for the side pot.
    const match = new Match(registry, table(3, [30, 1000, 1000]), 1, { rolls: dealing(`${three} 9s 4s Qc  3c 5s 8d  6c 6d Jd  Tc Td Th`) });
    choose(match, 'c', 'bringIn');
    choose(match, 'a', 'call');
    choose(match, 'b', 'raise', { to: 20 });
    choose(match, 'c', 'raise', { to: 40 });
    for (let decision = match.advance(); decision; decision = match.advance()) {
      match.submit(decision.options.findIndex((option) => ['call', 'check'].includes(option.intent)));
    }
    const won = match.log.flatMap((event) => (event.t === 'signal' && event.name === 'pot.win' ? [event.args] : []));
    expect(won).toEqual([{ player: 'p-a', amount: 90 }, { player: 'p-b', amount: 30 }]);
  });
});

describe('the showdown', () => {
  it('gives the pot to the best five cards of seven, and the down cards of the live hands to everyone', () => {
    // a: aces up with a nine. b: kings and fours, a higher two pair than c's. c folds on seventh street.
    const match = new Match(registry, table(3), 1, { rolls: dealing(`${three} 9s 4s Qh  3c 5s 8h  6c 6d Jh  Tc Td Th`) });
    choose(match, 'c', 'bringIn');
    choose(match, 'a', 'call');
    choose(match, 'b', 'call');
    for (let decision = match.advance(); decision && match.state.game.street !== 'seventh'; decision = match.advance()) {
      match.submit(decision.options.findIndex((option) => option.intent === 'check'));
    }
    const opener = match.advance()!.seat;
    choose(match, opener, 'raise', { to: 40 });
    for (let decision = match.advance(); decision; decision = match.advance()) {
      match.submit(decision.options.findIndex((option) => option.intent === (decision.seat === 'c' ? 'fold' : 'call')));
    }
    const shown = match.log.filter((event) => event.t === 'observe' && event.report === 'hands' && event.agent === 'p-c');
    expect(shown.map((event: any) => [event.key, event.fields.cards])).toEqual([['p-a', cards('Ah Ad Tc')], ['p-b', cards('Kd Kc Td')]]);
    // a holds aces and nines; b holds kings and tens. Aces up wins.
    expect(match.log.filter((event) => event.t === 'signal' && event.name === 'pot.win')).toMatchObject([{ args: { player: 'p-a', amount: 125 } }]);
    expect(replay(registry, table(3), match.log).log).toEqual(match.log);
  });
});

it('plays the six-handed scenario to its end with the shipped behaviors, and replays it', () => {
  const scenario = loadScenario(registry, scenarioDoc());
  const behaviors = compileBehaviors(registry, [readYaml('rulesets/seven-card-stud/behaviors/default.yaml')]);
  const first = play(1);
  expect(first.outcome).toMatchObject({ hands: expect.any(Number) });
  expect(play(1).log).toEqual(first.log);
  expect(replay(registry, scenario, first.log).log).toEqual(first.log);
  // Chips are conserved.
  expect(Object.values(first.state.entities).map((player) => player.fields.chips as number).reduce((a, b) => a + b, 0)).toBe(1200);

  function play(seed: number) {
    const match = new Match(registry, scenario, seed);
    const result = match.run(bindSeats(scenario, behaviors));
    return { ...result, state: match.state };
  }
});
