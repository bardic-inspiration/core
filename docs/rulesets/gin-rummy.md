# Gin rummy

What the shipped ruleset at [`rulesets/gin-rummy/`](../../rulesets/gin-rummy/) models and tells
its agents (`gin-rummy@0.1.2`). Its behavior set, map and scenario carry the
ruleset's version. The format is [`format.md`](../format.md).

## What it models

Two players, ten cards each and an upcard. The player who does not deal may
take the upcard or pass, then the dealer; if both pass, the first player draws
from the stock. A turn takes the top of the pile or the top of the stock, then
discards. A card taken from the pile may not be discarded in the same turn.

A set is three or four cards of a rank, and a run is three or more in a row in
one suit, with the ace low only. Faces count 10, an ace 1, and every other card
its number. A card belongs to one meld.

| A hand ends with | When | The winner scores |
|---|---|---|
| Knock | A discard leaves 10 or less. The other player lays cards off on the knocker's melds, one at a time. | The difference in deadwood. |
| Undercut | The other player's deadwood is no more than the knocker's. | The difference and 25. |
| Gin | A knock that leaves no deadwood. Nothing may be laid off. | The other hand's deadwood and 25. |
| Big gin | All eleven cards meld, with no discard. | The other hand's deadwood and 31. |
| Void | A turn ends with two cards left in the stock and no knock. | Nothing, and the same player deals again. |

The loser of a hand deals the next. A knocker whose cards meld in more than one
way with the same deadwood chooses which to lay down (`arrange`). The game goes
to the scenario's `target`. Its outcome's `margin` is the winner's total less the
loser's, where a total is the score and 25 for each hand won. The winner's also
has 100 for the game, and is doubled when the loser scored nothing. The shipped
scenario stops with no winner when 60 hands have not reached the target.

## Who knows what

`player` and `meld` are public kinds, so scores, hands won and the melds on the
table are known to both. So are these [globals](../format.md#public-globals):
the top of the discard pile (`top`), the number of cards in the stock
(`stockCount`), and the card just taken (`barred`).

Each player is told their own hand, with its deadwood and, holding eleven, the
deadwood each discard would leave (`hand`: `cards`, `left`, `deadwood`). A
player is told which card the other took from the pile (`theirs`): the report is
held until that card is discarded, and recalled until the hand ends. A knocker with a choice is told each way to lay down
(`layout`), and both players are told how a hand ended (`result`). Nothing
tells a player the other hand, the stock, or the pile beneath its top card. A
[view](../format.md#visibility) also shows the knocker's hand while a knock is
scored.

The melds and the deadwood are [functions](../format.md#functions) over a list
of cards, so a behavior asks whether the pile's card would lower its deadwood
(`takeHelps`). The deck is the kit's [`deck`](../format.md#patterns), where
`c / 4` runs from the twos to the aces; `rankOf` puts the ace low.

## Behaviors

| Behavior | How it plays |
|---|---|
| `knocker` | Takes a card that lowers its deadwood, discards to the least deadwood, and knocks as soon as it may. |
| `hunter` | The same, but knocks only for gin, unless six cards or fewer are left in the stock. |

Both lay off every card that leaves them less deadwood, and never break a meld to do it. The scenario `to-100` seats one of each.

## What it leaves out

- The other player's own melds are not a choice: the rules count the best.
- A knocker lays down only a spread with the least deadwood.
- A knocker's unmelded cards are not told to the other player, who learns the
  score.
- Variants: no knock limit set by the upcard (Oklahoma), no doubling for spades,
  and no play for more than two.
