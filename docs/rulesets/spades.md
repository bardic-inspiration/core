# Spades

What the shipped ruleset at [`rulesets/spades/`](../../rulesets/spades/) models
and tells its agents (`spades@0.2.0`). Its behavior set, map and scenario carry
the ruleset's version. The format is [`format.md`](../format.md).

## What it models

Partnership Spades for four players, two sides of two who sit opposite.

- **Deal and bidding.** The dealer moves round and thirteen cards go to each
  player. Each bids once, from the dealer's left, 0 to 13 tricks. A bid of 0
  is nil.
- **Blind nil.** A player whose side is `blindDeficit` (100) or more behind is
  asked, before being told the cards, whether to bid nil blind. The bidder and
  the partner then exchange `pass` (2) cards: each sets theirs aside before
  being told what they are given.
- **Play.** A player follows the suit led when able. A spade can't be led until
  one has been played, unless the leader holds nothing else. The highest spade
  takes the trick, or else the highest card of the suit led, and its player
  leads the next.
- **Scoring.** A side's contract is the bids of its members who did not bid
  nil: 10 a trick when made, minus 10 a trick when set. An overtrick is a point
  and a bag, and every `bagLimit` (10) bags cost 100, with the rest carried
  over. A nil wins or loses `nil` (100), twice that when blind. The tricks of a
  failed nil are bags and do not count toward the partner's bid.
- **The end.** A side at or past `target` (500) and ahead wins; a tie at the
  top plays another hand. The shipped scenario also ends after 60 hands, to
  the side ahead.

Each number given above with a name is a global a scenario may set.

## What it leaves out

- Tables of other than four, jokers, and ranking the deuces high.
- House rules: a minimum bid for a side, a double nil, a bonus for bidding ten
  or more, a loss at minus 500, and barring a spade from the first trick
  (a player void in the suit led may always trump).
- Claiming the rest of the tricks, and table talk.

## Who knows what

The deck is the kit's `deck` [pattern](../format.md#patterns), which no offer
can read. `player` and `side` are public kinds: seats, chairs, bids, whether a
bid was blind, tricks taken, the card each has on the table, and each side's
score and bags. The hand and trick numbers, the dealer, the leader, the suit
led, whether spades are broken and the house rules are
[public globals](../format.md#public-globals), so offers read them directly.

A player's cards are told to that player alone (`hand`, key `'hand'`,
`recall: false`), and again after each card they play or pass. Until then a
[view](../format.md#visibility) of the player's seat hides them too, so one who
may still bid nil blind can't look. Cards set aside
for a partner are private until both have chosen.

When a trick ends, every player is told its cards in the order played
(`trick`, keyed by the trick's number). The rules keep no other list of the
cards gone: what a behavior knows of them is what it recalls. All of it is
withdrawn and forgotten when the hand is scored.

## Behaviors

| Behavior | Plays |
|---|---|
| `counter` | Bids its aces, kings and long spades, and nil with a hand that has none. Wins only what its side owes, throws its lowest card on a trick its partner is taking, and leads a card that nothing still out can beat, worked out from the tricks it recalls. |
| `bold` | Bids what it counts, and never nil once it has seen its cards. One of the pair bids blind nil when 300 behind. Takes every trick it can, and recalls nothing. |

The scenario `partnership` seats `counter` north and south against `bold`.
