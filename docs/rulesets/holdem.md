# Hold 'em

What the shipped ruleset at [`rulesets/holdem/`](../../rulesets/holdem/) models and tells its
agents (`holdem@0.6.0`). Its behavior set, maps and scenarios carry the ruleset's
version. The format is [`format.md`](../format.md).

The deck, the chairs, the record of what others did, the betting round, the hand
ranking, the side pots and the showdown are the kit's `deck`, `chairs`,
`witness`, `bettingRound`, `pokerHand`, `pots` and `showdown` [patterns](../format.md#patterns), with no limit on a raise. Who knows
what is written out. `player` is a
public kind: the seat, chair, chips, `staked`, `committed`, `folded` and
`acted` are public, so everyone at the table reads each other's stacks and
bets and whether a hand is folded; `hole` is private. The rules tell each
player, and no one else, their own two cards (`hole`, key `'hole'`). The
`board` is told to every player as it is dealt, and the bet the player about to
act faces is told to that player before the prompt (`bets`: `bet`,
`minRaise`), so the offers read `reports.bets`. Each betting action is told to
every other player (`acted`: `who`, `did`, `at`), dated by the hand's number,
the public global `hand`; a player recalls the last 64. No reading of a hand's
strength is in the ruleset: a behavior works it out from what its player was
told. `hole` and `deck` also say `visible`, so an engine's
[view](../format.md#visibility) of a seat shows its own cards, those still in at
a showdown, and never the deck.

- **A contested showdown** (more than one hand live) tells every player, the
  folded and the live, each live hand (`hands`, one key per player, the
  player's id, with `player` and `cards`). The folded hands are never told.
  The pot is paid in layers, and then every player's `hands` are withdrawn
  and forgotten, with no prompt in between, so the cards are face up only
  while the pot is paid. An uncontested hand tells no one a hand.
- **Separate hands** share keys: the next deal replaces `hole`, `board` and
  `bets` at their keys, and the end of every hand withdraws those and `hands`
  from every player and forgets `hole`, `board` and `hands` (`bets` is
  `recall: false`), so a player who sits a hand out holds and recalls no card
  of the last, and so does every player at the next hand's first prompt. The
  keys are not per hand because recall would then grow with every hand played.
  `acted` alone outlives a hand: its keys come round after 64 actions.
- **The match end** is evaluated after the pot is paid and the cards are
  hidden: the hand's last step sets the street to `done`, runs `validate:
  true` and `evaluateEnd: hand`, and the scenario's two ends are labelled
  `at: hand`. The last hand of a freeze-out therefore ends the match with
  no prompt to follow, and its log runs from the cards shown through the
  payout and the withdrawals to the `end`.

## The table's rules

- **Blinds and button.** The button passes to the next player with chips. With
  two left it posts the small blind and acts first before the flop. As a match
  comes down to two, the button goes to whoever had the big blind last, so no
  one has it twice running.
- **Raising.** A raise is at least the size of the last full one. An all-in for
  less doesn't reopen the betting to those who have acted, and short all-ins
  that add up to a full raise do. Both follow the
  [Tournament Directors Association](https://www.pokertda.com/view-poker-tda-rules/)'s
  rules (rule 47, and the button in heads-up play).

It leaves out:

- turning the hands up when everyone left is all in: they are told at the
  showdown, once the board has run out;
- burn cards, antes, and blinds that rise;
- a dead button: the button never stops at an empty chair, so when a player
  leaves, another may miss a blind;
- showing or mucking by choice, and players who buy in or leave.

## The players

The [default behaviors](../../rulesets/holdem/behaviors/default.yaml) work out
`strength`, 0 to 100, in [helpers](../format.md#considerations) over the hole
cards and the board each was told. `shark` and `maniac` score with
considerations on smooth curves, and [predict](../format.md#prediction) from the actions they
were told of whether an opponent will raise or fold, counting recent hands for
more. What each does, held by
[`tests/holdem-scoring.test.ts`](../../tests/holdem-scoring.test.ts) and,
with the rest of [What scoring is held to](../decisions.md#what-scoring-is-held-to),
[`tests/holdem-properties.test.ts`](../../tests/holdem-properties.test.ts):

| Profile | Plays |
|---|---|
| `shark` | Folds more often than `station` and calls less often. Facing a bet with a strong hand (`strength` of 60 or more), raises more often than it calls. |
| `station` | Calls more often than `shark` or `maniac`. |
| `maniac` | Raises or goes all in more often than `shark` or `station`. |
