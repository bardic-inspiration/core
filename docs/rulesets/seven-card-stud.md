# Seven-card stud

What the shipped ruleset at
[`rulesets/seven-card-stud/`](../../rulesets/seven-card-stud/) models and tells
its agents (`seven-card-stud@0.2.0`). Its behavior set and scenario carry the
ruleset's version. The format is [`format.md`](../format.md).

The deck, the chairs, the betting round, the hand ranking, the side pots and the
showdown are the kit's `deck`, `chairs`, `bettingRound`, `pokerHand`, `pots` and
`showdown` [patterns](../format.md#patterns), as [hold 'em](holdem.md) uses them.

## What it models

- **The deal.** Each player with chips antes, and is dealt two cards face down
  and one face up. Three more come face up, one to a street, and the seventh
  face down. A betting round follows third street and each card after it.
- **The bring-in.** The lowest card showing brings it in, clubs below diamonds,
  hearts and spades. That player posts the bring-in or completes it to the
  small bet. A completion is a full bet, so it reopens the betting. A low card
  that is all in for the ante passes the bring-in to its left.
- **Who opens** each later street: the best hand showing, and of two that tie
  the lower chair.
- **Fixed limit.** The small bet on third and fourth street, the big bet from
  fifth. A pair showing on fourth street lets anyone bet either. A street is
  capped at a bet and three raises, heads-up too. A player who
  has acted may raise again when short all-ins put them half a bet or more
  behind, and not for less (rule 47 of the
  [Tournament Directors Association](https://www.pokertda.com/view-poker-tda-rules/)).
  An all-in doesn't count toward the cap.
- **Running out of cards.** When the deck cannot give each live hand a seventh
  card, one is dealt face up and every hand shares it (`game.board`).
- **The pot**, in layers: a main pot and side pots. An odd chip goes to the
  tied hand with the highest card of its own, by rank and then suit.

It leaves out burn cards, a rotating dealer, a player buying in or leaving,
showing or mucking by choice, and no-limit or pot-limit stud. The ruleset has
no map.

## Who knows what

`player` is a public kind. The seat, chair, chips, bets, `folded` and `up`, the
cards showing, are public, and so is the hand they make (`handUp`,
`categoryUp`). `down` is private: each player is told their own (`down`), and
the reading of their hand (`strength`: `value` from 0 to 100, and `hand`). A
behavior that reads another player's `hand` is refused at compile time. The
two bet sizes, the limit and the most a bet may be on this street, the cap, the
raises made and the common card are public globals. The bet and the smallest raise are told to the player
about to act (`bets`).

- **A folded hand** turns its cards over when the betting round it folded in
  ends: `up` is emptied, and each other player recalls what it showed (`dead`,
  keyed by the player) until the hand ends. Its down cards are never told.
- **A contested showdown** tells every player each live hand's down cards
  (`hands`).
- **Between hands** every report of the hand is withdrawn and forgotten.

## Seats

The behavior set has three: `rock`, tight, which gives up when the cards
showing already beat its hand; `station`, which never folds; and `maniac`,
which bets the most the street allows with a pair or better. The `six-handed`
scenario seats them with one seat that chooses at random. It is a freeze-out
of 200 chips each at 20 and 40, ante 5 and bring-in 10, and ends after 60 hands
if more than one player is left.
