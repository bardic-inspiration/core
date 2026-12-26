// How the shipped chess players play: a won game finished, nothing given away for nothing, and few draw offers.

import { describe, expect, it } from 'vitest';
import { bindSeats, Match } from '../src/index.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { behaviorsFor, loadScenario } from './helpers.ts';

const registry = loadRuleset('chess');
const behaviors = behaviorsFor(registry);
const standard = loadScenarioFile(registry, 'chess', 'standard');
const TYPES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** These pieces, as `'Ke1'`, upper case white, with a player for each side. */
const position = (pieces: string, game: Record<string, unknown> = {}, white = 'material', black = 'attacker') =>
  loadScenario(registry, {
    format: 4, scenario: { id: 'position' }, ruleset: { id: 'chess', version: registry.version },
    seats: { white: { behavior: white }, black: { behavior: black } }, game,
    entities: pieces.split(' ').map((word) => ({
      id: word, kind: 'piece',
      fields: { owner: word[0] < 'a' ? 'white' : 'black', type: TYPES[word[0].toLowerCase()], pos: [word.charCodeAt(1) - 97, Number(word[2]) - 1], moved: true },
    })),
    end: standard.doc.end,
  });

const played = (scenario: ReturnType<typeof position>, seed: number) => {
  const match = new Match(registry, scenario, seed);
  return { outcome: match.run(bindSeats(scenario, behaviors)).outcome as Record<string, unknown>, match };
};
const intents = (match: Match) => match.log.filter((e: any) => e.t === 'intent') as any[];

/** The one move a player makes from here, as `'Qe4e5'`. */
const firstMove = (pieces: string, player: string, seed: number, turn: 'white' | 'black' = 'white') => {
  const scenario = position(pieces, { turn }, player, player);
  const match = new Match(registry, scenario, seed);
  const drivers = bindSeats(scenario, behaviors) as any;
  const decision = match.advance()!;
  match.submit(drivers[decision.seat].choose(match.request(), decision.options));
  const { params } = intents(match)[0];
  return `${params.piece}${String.fromCharCode(97 + params.to.x)}${params.to.y + 1}`;
};

const seeds = [1, 2, 3, 4, 5];

describe.each(['material', 'attacker'])('%s finishes a won game', (player) => {
  it.each(['Ke1 Qd1 ke5', 'Ka1 Qh8 kc3', 'Kh1 Qa8 ke4'])('mates a bare king with a queen from %s', (pieces) => {
    for (const seed of seeds) expect(played(position(pieces, {}, player, 'material'), seed).outcome, `seed ${seed}`).toEqual({ result: 'win', winner: 'white' });
  });

  it.each(['Ke1 Ra1 ke5', 'Kh1 Ra8 kd4'])('mates a bare king with a rook from %s', (pieces) => {
    for (const seed of seeds) expect(played(position(pieces, {}, player, 'material'), seed).outcome, `seed ${seed}`).toEqual({ result: 'win', winner: 'white' });
  });

  it('does not stalemate it', () => {
    // Qb6, Qc7, or Kc7 would each leave black no move and no check.
    for (const pieces of ['Kd6 Qb5 ka8', 'Kc6 Qe7 ka8', 'Kf6 Qg3 kh8']) {
      for (const seed of seeds) {
        const { outcome } = played(position(pieces, {}, player, 'material'), seed);
        expect(outcome, `${pieces}, seed ${seed}`).toEqual({ result: 'win', winner: 'white' });
      }
    }
  });
});

describe('a queen', () => {
  it.each(['material', 'attacker'])('of %s is not given for a pawn', (player) => {
    // The pawn on e5 is held by the one on d6.
    for (const seed of seeds) expect(firstMove('Kg1 Qe2 Pa2 ke8 pe5 pd6 pa7', player, seed)).not.toBe('Qe2e5');
  });

  it('takes a pawn that nothing holds', () => {
    for (const seed of seeds) expect(firstMove('Kg1 Qe2 Pa2 ka8 pe5 pa7', 'material', seed)).toBe('Qe2e5');
  });

  it('is moved out of the way of a pawn', () => {
    for (const seed of seeds) expect(firstMove('Kg1 Qe4 Pa2 ke8 pd5 pc6 pa7', 'material', seed)).toMatch(/^Qe4/);
  });
});

it('material offers a draw no more often than every ten moves', () => {
  let offers = 0;
  for (const seed of seeds) {
    const { match } = played(position('Ke1 Pa2 ke8 qd8 pa7 rh8', {}, 'material', 'attacker'), seed);
    const at: number[] = [];
    let moves = 0;
    for (const e of intents(match)) {
      if (e.intent === 'move' && e.agent === intents(match)[0].agent) moves++;
      if (e.intent === 'offerDraw') at.push(moves);
    }
    offers += at.length;
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(10);
  }
  expect(offers).toBeGreaterThan(0);
});
