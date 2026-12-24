// SPIKE, throwaway. Plays Spades over many seeds and checks every decision and
// every score against the rules written here a second time, in TypeScript.
//   node --experimental-strip-types --no-warnings scripts/spike-spades.ts [seeds]

import { fileURLToPath } from 'node:url';
import { Match, bindSeats } from '../src/index.ts';
import { loadProject } from '../src/node.ts';

const seeds = Number(process.argv[2] ?? 40);
const { registry, behaviors, scenarios } = loadProject(fileURLToPath(new URL('../rulesets/spades', import.meta.url)));
const suit = (c: number) => c % 4;
const rank = (c: number) => Math.floor(c / 4);
const fail = (why: string): never => { throw new Error(why); };
const count = { matches: 0, hands: 0, plays: 0, nilMade: 0, nilFailed: 0, blindOffers: 0, blindNils: 0, passes: 0, bagPenalties: 0, sets: 0, bothNil: 0, spadeLeadsUnbroken: 0, requests: 0 };

for (const name of ['to-500', 'random']) {
  for (let seed = 1; seed <= seeds; seed++) {
    const scenario = scenarios[name];
    const match = new Match(registry, scenario, String(seed));
    const seats = bindSeats(scenario, behaviors);
    const e: Record<string, any> = {};
    let at = 0;
    let table: { agent: string, card: number }[] = [];
    const told = new Set<string>();
    const players = () => Object.entries(e).filter(([, v]) => v.kind === 'player').map(([id, v]) => ({ id, ...v }));
    const trick = () => e['trick#1'];
    const legal = (hand: number[]) => {
      const t = trick();
      if (t.led < 0) return t.broken || hand.every((c) => suit(c) === 3) ? hand : hand.filter((c) => suit(c) !== 3);
      return hand.some((c) => suit(c) === t.led) ? hand.filter((c) => suit(c) === t.led) : hand;
    };
    const consume = () => {
      const log = match.log as any[];
      for (; at < log.length; at++) {
        const ev = log[at];
        if (ev.t === 'create') e[ev.id] = { kind: ev.kind, ...structuredClone(ev.fields) };
        else if (ev.t === 'set') {
          if (ev.field === 'score') e[ev.id].before = e[ev.id].score;
          e[ev.id][ev.field] = structuredClone(ev.value);
        } else if (ev.t === 'observe') told.add(ev.agent);
        else if (ev.t === 'withdraw') told.delete(ev.agent);
        else if (ev.t === 'intent') {
          const me = e[ev.agent];
          const other = players().find((p) => p.side !== me.side)!.side;
          if (ev.intent === 'blindNil' || ev.intent === 'look') {
            count.blindOffers++;
            if (ev.intent === 'blindNil') count.blindNils++;
            if (e[other].score - e[me.side].score < 100) fail(`${ev.seq}: blind nil offered to a side not 100 behind`);
            if (told.has(ev.agent)) fail(`${ev.seq}: asked about a blind nil after being told the cards`);
            if (ev.of !== 2) fail(`${ev.seq}: blind nil prompt had ${ev.of} options`);
          } else if (ev.intent === 'bid') {
            if (ev.of !== 14) fail(`${ev.seq}: ${ev.of} bids offered`);
            if (!told.has(ev.agent)) fail(`${ev.seq}: bid before being told the cards`);
          } else if (ev.intent === 'pass') {
            count.passes++;
            if (!me.cards.includes(ev.params.card) || ev.of !== me.cards.length) fail(`${ev.seq}: passed a card not held`);
            const partner = players().find((p) => p.side === me.side && p.id !== ev.agent)!;
            if (!me.blind && !partner.blind) fail(`${ev.seq}: passed without a blind nil`);
          } else if (ev.intent === 'play') {
            if (table.length === 0 && trick().gone.length === 0 && players().some((p) => p.cards.length !== 13 || p.passing.length !== 0)) fail(`${ev.seq}: a hand of other than thirteen at the first lead`);
            count.plays++;
            const options = legal(me.cards);
            if (trick().led < 0 && !trick().broken && me.cards.some((c: number) => suit(c) === 3) && options.length < me.cards.length) count.spadeLeadsUnbroken++;
            if (!options.includes(ev.params.card)) fail(`${ev.seq}: ${ev.agent} played ${ev.params.card}, not one of ${options}`);
            if (ev.of !== options.length) fail(`${ev.seq}: ${ev.of} cards offered, ${options.length} legal`);
            table.push({ agent: ev.agent, card: ev.params.card });
          }
        } else if (ev.t === 'signal' && ev.name === 'trick.won') {
          if (table.length !== 4) fail(`${ev.seq}: a trick of ${table.length} cards`);
          const led = suit(table[0].card);
          const power = (c: number) => (suit(c) === 3 ? 100 + rank(c) : suit(c) === led ? 1 + rank(c) : 0);
          const best = table.reduce((a, b) => (power(b.card) > power(a.card) ? b : a));
          if (best.agent !== ev.args.player) fail(`${ev.seq}: trick to ${ev.args.player}, should be ${best.agent}`);
          table = [];
        } else if (ev.t === 'signal' && ev.name === 'hand.scored') {
          const side = e[ev.args.side];
          const members = players().filter((p) => p.side === ev.args.side);
          if (members.reduce((n, p) => n + p.cards.length, 0) !== 0) fail(`${ev.seq}: scored with cards in hand`);
          if (players().reduce((n, p) => n + p.tricks, 0) !== 13) fail(`${ev.seq}: not thirteen tricks`);
          const bidders = members.filter((p) => p.bid > 0);
          const nils = members.filter((p) => p.bid === 0);
          const contract = bidders.reduce((n, p) => n + p.bid, 0);
          const made = bidders.reduce((n, p) => n + p.tricks, 0);
          const strays = nils.reduce((n, p) => n + p.tricks, 0);
          let points = 0;
          let over = strays;
          if (contract > 0 && made >= contract) { points += 10 * contract; over += made - contract; }
          if (contract > 0 && made < contract) { points -= 10 * contract; count.sets++; }
          if (contract === 0) count.bothNil++;
          for (const p of nils) {
            points += (p.tricks === 0 ? 1 : -1) * (p.blind ? 200 : 100);
            if (p.tricks === 0) count.nilMade++; else count.nilFailed++;
          }
          points += over;
          // The side's score and bags are written before the signal: `before` is the score it had.
          const bagsBefore = side.bagsBefore ?? 0;
          const total = bagsBefore + over;
          if (total >= 10) { points -= 100 * Math.floor(total / 10); count.bagPenalties++; }
          if (points !== ev.args.points) fail(`${ev.seq}: ${ev.args.side} scored ${ev.args.points}, should be ${points}`);
          if (side.score !== (side.before ?? 0) + points) fail(`${ev.seq}: score ${side.score} after ${side.before} + ${points}`);
          if (side.bags !== total % 10) fail(`${ev.seq}: bags ${side.bags}, should be ${total % 10}`);
          side.bagsBefore = side.bags;
          side.before = side.score;
          if (ev.args.side === 'ew') count.hands++;
        }
      }
    };
    for (;;) {
      const decision = match.advance();
      consume();
      if (!decision) break;
      // What the driver is given: its own cards at most, and no one's cards among the public fields.
      const request = match.request() as any;
      count.requests++;
      const mine = e[(decision as any).agent].cards;
      const hands = request.reports.hand as any[];
      if (hands.length > 1) fail('more than one hand reported');
      if (hands.length === 1 && [...hands[0].fields.cards].sort().join() !== [...mine].sort().join()) fail('a hand that is not the actor\'s');
      for (const p of request.entities.player) if ('cards' in p.fields) fail('cards among the public fields');
      if (JSON.stringify(request).includes('deck')) fail('the deck in a request');
      match.step(seats);
    }
    consume();
    const outcome = match.outcome as any;
    if (!outcome || !['win', 'time'].includes(outcome.result)) fail(`seed ${seed}: ended ${JSON.stringify(outcome)}`);
    if (outcome.result === 'win') {
      const [a, b] = [e.ns.score, e.ew.score];
      if (Math.max(a, b) < 500 || a === b || outcome.winner !== (a > b ? 'ns' : 'ew')) fail(`seed ${seed}: wrong winner`);
    }
    count.matches++;
  }
}
console.log(JSON.stringify(count, null, 2));
