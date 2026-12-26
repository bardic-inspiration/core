# International draughts

What the shipped ruleset at
[`rulesets/international-draughts/`](../../rulesets/international-draughts/)
models and tells its agents (`international-draughts@0.1.2`). Its behavior set,
map and scenario carry the ruleset's version. The format is
[`format.md`](../format.md).

## What it models

The FMJD game on the 10 by 10 board. Its counts of move sequences from the
opening match the published ones, which
[`tests/international-draughts.test.ts`](../../tests/international-draughts.test.ts)
checks to depth 4.

- Men move one square diagonally up the board and capture in all four
  directions. Kings fly: they move and capture along a whole open diagonal.
- A capture is mandatory, and it must be one that takes the most pieces, a king
  counting as one. Taken pieces leave the board when the move ends, so they
  block it and cannot be jumped twice.
- A man is crowned only where its move ends, not on passing the far row.
- A player with no legal move loses.
- A draw is 25 moves each of kings alone, a position that stands a third time,
  or a king alone that is not caught: in 16 moves each by three pieces, or
  in 5 moves each by fewer, at least one of them a king.

These draw counts come from secondary sources and have not been checked against
the FMJD text.

## What it leaves out

- Resigning, agreed draws, clocks, and the touch-move rule.
- Two routes that end on the same square having taken the same pieces are one
  move, and only the first found is offered.
- Brazilian draughts, which is this game on 8 by 8. The map is fixed at 10 by 10.
- Reading or writing PDN.

## What agents are told

`player` and `piece` are public kinds with every field public, and every global
is public, so the whole position and the counts toward a draw need no report. A
piece's quiet moves are its derived `steps`.

The longest capture takes a search, which the `findCaptures` procedure runs
before the player is asked. It tells the mover one `capture` report
(`recall: false`) for each move that takes the most: the piece, the squares it
lands on and the squares it takes from. The reports are withdrawn after the
move. A capture is one decision, with those three as its parameters, and the
`step` gate is that the mover holds no `capture` report.

The behavior set has `runner`, which races to crown, and `keeper`, which holds
its back row. Neither steps beside a man that could take it while it has
another move.
