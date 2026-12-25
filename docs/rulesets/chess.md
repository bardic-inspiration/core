# Chess

What the shipped ruleset at [`rulesets/chess/`](../../rulesets/chess/) models and tells its
agents (`chess@0.1.0`). Its behavior set, map and scenario carry the ruleset's
version. The format is [`format.md`](../format.md).

## What it models

The moves of every piece, check, checkmate, stalemate, castling on either side,
capture en passant, and promotion to a queen, rook, bishop or knight.

A player resigns with `resign`. Once a turn, before moving, a player may
`offerDraw`, which the other answers at once with `acceptDraw` or
`declineDraw`. The game is drawn:

| Draw | When |
|---|---|
| Stalemate | The side to move has no legal move and is not in check. |
| Threefold repetition | A position has stood three times and the player to move takes `claimDraw`. |
| Fifty moves | Each side has made fifty moves with no capture or pawn move, and the player to move takes `claimDraw`. |
| Fivefold repetition | A position has stood five times. |
| Seventy-five moves | Each side has made seventy-five such moves, unless the last one mates. |
| Insufficient material | No pawn, rook or queen is left, and there is at most one knight or bishop, or only bishops that all stand on one colour. |
| Agreement | A draw offer is accepted. |

Two positions are the same when the same side is to move and the pieces, the
castling rights and the captures en passant are the same.

## What it leaves out

- **Clocks.** Core has no wall time, so a time control is the engine's.
- **A claim made with a move.** A draw is claimed for the position on the board,
  not for the one an intended move would make.
- **Other dead positions.** Only the material above ends the game by itself, so a
  blocked pawn wall that neither side can break plays on to the move count.
- **Chess960** and other starting rules: the rooks that castle stand in the
  corners.

## How it is written

`player` and `piece` are public kinds with every field public, and `turn`,
`quiet`, `fullmove`, `repeats` and `offered` are public globals. So each offer
and score reads the position directly, and nothing is reported.

Legality is one derived value of a piece, `stands`: the squares it may stand on
once its side has moved without its king being attacked, its own square
included. `moves` is `stands` without that square, and a king is in check when
its own square is not in its `stands`. `move` is one decision, whose `becomes`
is the piece's type afterwards: four choices for a pawn on the far row, and the
type it has otherwise. Castling reads the `moved` field, and capture en passant
the `passed` field of the pawn that has just advanced two squares.

The `record` procedure counts each position in the `seen` map. Checkmate and
stalemate are found before the prompt: when the side to move has no legal move,
the flow runs `evaluateEnd: blocked`.

## Held to outside records

The rules are compared with chess's own records, used as test data and never
as code (`INV-1`). The files in
[`tests/fixtures/chess/`](../../tests/fixtures/chess/) each name their source
and license, and [`tests/chess-notation.ts`](../../tests/chess-notation.ts)
reads them.

| Record | What is checked |
|---|---|
| Perft | The number of `move` sequences from a FEN position equals the published count, each branch a [fork](../api.md#replay-and-forks) of the match. The draw rules are left out, as perft ignores them. |
| FEN | A position loads as a scenario and is written back unchanged. |
| PGN | Each move is submitted as a decision, the game ends in its stated result, and its log replays. PGN does not say how a game ended, so where the rules have not ended it, the loser to move takes `resign` or a draw is offered and accepted. |

`npm run check` counts the start, Kiwipete and positions 5 and 6 to depth 2,
positions 3 and 4 to depth 3, and a promotion position to depth 6, in under
half a minute on four cores. `npm run perft` counts every depth the file
lists, which takes several minutes.

## Behaviors

`material` takes the most valuable piece it can and avoids standing where an
enemy bears. `attacker` presses toward the enemy king with little care for its
pieces, and resigns when far behind. Neither looks ahead. The `standard`
scenario seats `material` as white and `attacker` as black.
