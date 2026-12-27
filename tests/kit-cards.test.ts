// The kit's card patterns, each in a tiny game that uses it alone (kit/patterns.yaml: `deck`,
// `bettingRound`, `pokerHand`, `pots`).

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { readFileSync } from 'node:fs';
import { loadScenario, Match, replay, type Decision, type Option, type Registry } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { compileWith, refusal } from './helpers.ts';

const load = (registry: Registry, players: Record<string, unknown>[]) => loadScenario(registry, {
  format: 4, scenario: { id: 'table' }, ruleset: { id: 'cards', version: '1.0.0' },
  seats: Object.fromEntries(players.map((_, at) => [`s${at}`, {}])),
  entities: players.map((fields, at) => ({ id: `p${at}`, kind: 'player', fields: { seat: `s${at}`, ...fields } })),
});

const player = { agent: { seat: 'seat' }, public: true, fields: { seat: { type: 'seat', public: true } } };

// ---- The deck ------------------------------------------------------------------------------------------------

/** One player draws from the deck for as long as cards are left. */
const drawing = (args: Record<string, unknown> = {}, names = { deck: 'deck', fill: 'shuffle', draw: 'draw' }): any => ({
  format: 4,
  ruleset: { id: 'cards', version: '1.0.0' },
  uses: [{ pattern: 'deck', with: args }],
  globals: { drawn: { type: 'list<int>', default: [] } },
  kinds: { player },
  intents: { stop: { actor: 'player', effects: [] } },
  flow: [
    { call: names.fill },
    {
      while: `game.${names.deck}.size() > 0`,
      do: [{ call: names.draw, as: { card: 'card' } }, { set: { 'game.drawn': 'game.drawn + [card]' } }],
    },
    { prompt: { agent: 'all.player[0]', offer: ['stop'] } },
  ],
});

const dealt = (ruleset: unknown, seed = 'seed'): Match => {
  const registry = compileWith(ruleset);
  const match = new Match(registry, load(registry, [{}]), seed);
  match.advance();
  return match;
};

describe('the deck pattern', () => {
  it('draws each of the 52 cards once, in an order the seed decides', () => {
    const order = dealt(drawing()).state.game.drawn as number[];
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, at) => at));
    expect(dealt(drawing(), 'other').state.game.drawn).not.toEqual(order);
    expect(dealt(drawing()).state.game.deck).toEqual([]);
  });

  it('takes the cards and the names it is given', () => {
    const names = { deck: 'stock', fill: 'refill', draw: 'take' };
    const match = dealt(drawing({ name: 'stock', cards: '[3, 5, 8]', fill: 'refill', draw: 'take' }, names));
    expect([...match.state.game.drawn as number[]].sort()).toEqual([3, 5, 8]);
  });

  it('keeps the cards not yet dealt from every offer (INV-6)', () => {
    const peeking = drawing();
    peeking.intents.stop.gate = 'game.deck.size() > 0';
    expect(refusal(() => compileWith(peeking))).toMatch(/evidence/);
  });
});

// ---- The betting round ---------------------------------------------------------------------------------------

/** One round of betting, opened by the chair after `last`, over blinds of nothing. */
const betting = (args: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): any => ({
  format: 4,
  ruleset: { id: 'cards', version: '1.0.0' },
  uses: [{ pattern: 'chairs', with: { kind: 'player' } }, { pattern: 'bettingRound', with: { kind: 'player', min: 'reports.bets[0].fields.bet + reports.bets[0].fields.minRaise', ...args } }],
  kinds: { player },
  intents: { stop: { actor: 'player', effects: [] } },
  flow: [
    { call: 'newRound', with: { minRaise: '10', last: '1' } },
    { call: 'bettingRound' },
    { prompt: { agent: 'all.player[0]', offer: ['stop'] } },
  ],
  ...extra,
});

function seated(ruleset: unknown, chips: number[]): { registry: Registry; match: Match; players: Record<string, unknown>[] } {
  const registry = compileWith(ruleset);
  const players = chips.map((held, chair) => ({ chair, chips: held }));
  return { registry, players, match: new Match(registry, load(registry, players), 'seed') };
}

const option = (decision: Decision, intent: string): Option | undefined => decision.options.find((o) => o.intent === intent);
const offered = (decision: Decision): string[] => decision.options.map((o) => o.intent).sort();
const to = (decision: Decision): unknown => option(decision, 'raise')?.ranges?.to;

function take(match: Match, intent: string, amount?: number): Decision {
  const decision = match.advance()!;
  match.submit(decision.options.findIndex((o) => o.intent === intent), amount === undefined ? undefined : { to: amount });
  return match.advance()!;
}

const fields = (match: Match, id: string) => match.state.entities[id].fields;

describe('the betting round pattern', () => {
  it('asks each player in turn until every bet is matched, and pays from their chips', () => {
    const { registry, match, players } = seated(betting(), [100, 100, 100]);
    expect(match.advance()!.agent).toBe('p2');
    expect(offered(match.advance()!)).toEqual(['check', 'raise']);
    expect(to(match.advance()!)).toMatchObject({ min: 10, max: 100 });
    expect(take(match, 'raise', 30).agent).toBe('p0');
    expect(offered(match.advance()!)).toEqual(['call', 'fold', 'raise']);
    expect(to(match.advance()!)).toMatchObject({ min: 60 });
    take(match, 'call');
    const after = take(match, 'fold');
    expect(offered(after)).toEqual(['stop']);
    expect(['p0', 'p1', 'p2'].map((id) => fields(match, id).chips)).toEqual([70, 100, 70]);
    expect(fields(match, 'p1').folded).toBe(true);
    expect(match.state.game.bet).toBe(30);
    expect(replay(registry, load(registry, players), match.log).log).toEqual(match.log);
  });

  it('offers a short stack all in, which does not reopen the betting', () => {
    const { match } = seated(betting(), [100, 45, 100]);
    take(match, 'raise', 30);
    take(match, 'call');
    expect(offered(match.advance()!)).toEqual(['allIn', 'call', 'fold']);
    const back = take(match, 'allIn');
    expect(back.agent).toBe('p2');
    expect(offered(back)).toEqual(['call', 'fold']);
  });

  it('reopens the betting to a player who faces a full raise made of short all-ins', () => {
    // A raise of 30, all in for 45, all in for 60: each 15 is short of the 30, and the two are not.
    const { match } = seated(betting(), [45, 60, 200, 200]);
    take(match, 'raise', 30);
    take(match, 'call');
    take(match, 'allIn');
    const again = take(match, 'allIn');
    expect(again.agent).toBe('p2');
    expect(offered(again)).toEqual(['call', 'fold', 'raise']);
    // The least raise is still the size of the last full one.
    expect(to(again)).toMatchObject({ min: 90 });
  });

  it('takes how much a player who has acted must face to raise again', () => {
    const { match } = seated(betting({ reopens: '15' }), [100, 45, 100]);
    take(match, 'raise', 30);
    take(match, 'call');
    expect(offered(take(match, 'allIn'))).toEqual(['call', 'fold', 'raise']);
  });

  it('takes a fixed limit, a step and a cap', () => {
    const limited = betting(
      {
        min: 'reports.bets[0].fields.bet + 10',
        max: 'reports.bets[0].fields.bet + 20',
        step: '10',
        canRaise: 'reports.bets[0].fields.bet < game.cap',
      },
      { globals: { cap: { type: 'int', default: 20, public: true } } },
    );
    const { match } = seated(limited, [100, 100, 100]);
    expect(to(match.advance()!)).toMatchObject({ min: 10, max: 20, step: 10 });
    take(match, 'raise', 20);
    expect(offered(match.advance()!)).toEqual(['call', 'fold']);
  });

  it('tells the player to act the bet and the smallest raise, and no more (INV-6)', () => {
    const { match } = seated(betting(), [100, 100]);
    const decision = match.advance()!;
    const { reports } = match.experience(decision.agent);
    expect(Object.keys(reports)).toEqual(['bets']);
    expect(reports.bets.map((held) => held.fields)).toEqual([{ bet: 0, minRaise: 10 }]);
  });
});

// ---- The poker hand ------------------------------------------------------------------------------------------

/** One player holding `cards`, ranked twice over: the whole list, and its first two cards under a suffix. */
const ranking = (): any => ({
  format: 4,
  ruleset: { id: 'cards', version: '1.0.0' },
  uses: [
    { pattern: 'pokerHand', with: { kind: 'player', cards: 'self.held' } },
    { pattern: 'pokerHand', with: { kind: 'player', cards: 'self.two', of: 'Two' } },
  ],
  globals: { seen: { type: 'list<int>', default: [] } },
  kinds: { player: { ...player, fields: { ...player.fields, held: { type: 'list<int>', default: [] }, two: { type: 'list<int>', default: [] } } } },
  intents: { stop: { actor: 'player', effects: [] } },
  flow: [
    { set: { 'game.seen': '[all.player[0].category, all.player[0].hand, all.player[0].categoryTwo]' } },
    { prompt: { agent: 'all.player[0]', offer: ['stop'] } },
  ],
});

describe('the poker hand pattern', () => {
  const read = (held: number[], two: number[]) => {
    const registry = compileWith(ranking());
    const match = new Match(registry, load(registry, [{ held, two }]), 'seed');
    match.advance();
    return match.state.game.seen as number[];
  };

  it('ranks the best five of the cards, under each suffix', () => {
    const [flush, high] = read([0, 4, 8, 12, 20], [0, 1]); // five clubs
    expect(flush).toBe(5);
    const [pair, low, two] = read([48, 49, 4, 9, 14], [48, 49]); // two aces
    expect([pair, two]).toEqual([1, 1]);
    expect(high).toBeGreaterThan(low);
  });
});

// ---- The pots ------------------------------------------------------------------------------------------------

describe('the pots pattern', () => {
  it('pays a side pot apart, and gives the odd chip to the first of a tie', () => {
    const doc = betting({}, {
      uses: [
        { pattern: 'chairs', with: { kind: 'player' } },
        { pattern: 'bettingRound', with: { kind: 'player', min: 'reports.bets[0].fields.bet + reports.bets[0].fields.minRaise' } },
        { pattern: 'pots', with: { kind: 'player', score: 'p.chair == 0 ? 2 : 1', odd: '-p.chair' } },
      ],
      flow: [{ call: 'awardPots' }, { prompt: { agent: 'all.player[0]', offer: ['stop'] } }],
    });
    const registry = compileWith(doc);
    const players = [5, 8, 8].map((committed, chair) => ({ chair, chips: 0, committed }));
    const match = new Match(registry, load(registry, players), 'seed');
    match.advance();
    // 15 to chair 0; the 6 left are tied between chairs 1 and 2.
    expect(['p0', 'p1', 'p2'].map((id) => fields(match, id).chips)).toEqual([15, 3, 3]);
    const odd = load(registry, players.map((held, chair) => ({ ...held, committed: chair === 0 ? 3 : 8 })));
    const other = new Match(registry, odd, 'seed');
    other.advance();
    expect(['p0', 'p1', 'p2'].map((id) => fields(other, id).chips)).toEqual([9, 5, 5]);
  });
});

// ---- The shipped ruleset -------------------------------------------------------------------------------------

describe('hold \'em on the card patterns', () => {
  it('uses them and declares nothing they emit', () => {
    const holdem = parse(readFileSync(new URL('../rulesets/holdem/ruleset.yaml', import.meta.url), 'utf8'));
    expect(holdem.uses.map((use: { pattern: string }) => use.pattern)).toEqual(['deck', 'chairs', 'witness', 'bettingRound', 'pokerHand', 'pots', 'showdown']);
    for (const name of ['deck', 'chairs', 'bettingRound', 'pots'] as const) {
      const emits = standardKit.patterns![name].emits as any;
      for (const layer of ['globals', 'reports', 'signals', 'procedures', 'intents'] as const) {
        for (const key of Object.keys(emits[layer] ?? {})) {
          const emitted = key.replace('${name}', 'deck').replace('${fill}', 'shuffle').replace('${draw}', 'draw');
          expect(Object.keys(holdem[layer] ?? {}), `${layer}.${emitted}`).not.toContain(emitted);
        }
      }
      const fields = Object.keys(emits.kinds?.['${kind}'].fields ?? {});
      expect(Object.keys(holdem.kinds.player.fields).filter((field) => fields.includes(field))).toEqual([]);
    }
    const ranked = (standardKit.patterns!.pokerHand.emits as any).kinds['${kind}'].derived;
    const derived = Object.keys(ranked).map((key) => key.replace('${of}', ''));
    expect(Object.keys(holdem.kinds.player.derived ?? {}).filter((key) => derived.includes(key))).toEqual([]);
  });
});
