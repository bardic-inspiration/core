# Hold 'em

What the shipped ruleset at [`rulesets/holdem/`](../../rulesets/holdem/) models and tells its
agents (`holdem@0.5.4`). Its behavior set, maps and scenarios carry the ruleset's
version. The format is [`format.md`](../format.md).

The deck, the chairs, the betting round, the hand ranking, the side pots and the
showdown are the kit's `deck`, `chairs`, `bettingRound`, `pokerHand`, `pots` and
`showdown` [patterns](../format.md#patterns), with no limit on a raise. Who knows
what is written out. `player` is a
public kind: the seat, chair, chips, `staked`, `committed`, `folded` and
`acted` are public, so everyone at the table reads each other's stacks and
bets and whether a hand is folded; `hole` is private. The rules tell each
player, and no one else, their own two cards (`hole`, key `'hole'`) and the
reading of the hand (`strength`, key `'strength'`), which the `strength`
derived value works out from the hole cards and the board, and again each
time a card joins the board. The `board` is told to every player as it is
dealt, and the bet the player about to act faces is told to that player
before the prompt (`bets`: `bet`, `minRaise`), so the offers read
`reports.bets`. A behavior scores from `reports.strength` and
`reports.bets`, and from the public stacks and `committed` chips: a hand's
strength reaches its owner alone. `hole` and `deck` also say `visible`, so an
engine's [view](../format.md#visibility) of a seat shows its own cards, those still in at
a showdown, and never the deck.

- **A contested showdown** (more than one hand live) tells every player, the
  folded and the live, each live hand (`hands`, one key per player, the
  player's id, with `player` and `cards`). The folded hands are never told.
  The pot is paid in layers, and then every player's `hands` are withdrawn
  and forgotten, with no prompt in between, so the cards are face up only
  while the pot is paid. An uncontested hand tells no one a hand.
- **Separate hands** share keys, and nothing outlives a hand: the next deal
  replaces `hole`, `strength`, `board` and `bets` at their keys, and the end
  of every hand withdraws all five reports from every player and forgets
  `hole`, `board` and `hands` (`strength` and `bets` are `recall: false`),
  so a player who sits a hand out holds and recalls nothing of the last, and
  so does every player at the next hand's first prompt. The keys are not
  per hand because recall would then grow with every hand played.
- **The match end** is evaluated after the pot is paid and the cards are
  hidden: the hand's last step sets the street to `done`, runs `validate:
  true` and `evaluateEnd: hand`, and the scenario's two ends are labelled
  `at: hand`. The last hand of a freeze-out therefore ends the match with
  no prompt to follow, and its log runs from the cards shown through the
  payout and the withdrawals to the `end`.
