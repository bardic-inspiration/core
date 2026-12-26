# Checkers

What the shipped ruleset at [`rulesets/checkers/`](../../rulesets/checkers/) models and tells its
agents (`checkers@0.5.0`). Its behavior set, maps and scenarios carry the ruleset's
version. The format is [`format.md`](../format.md).

`player` and `piece` are public kinds, with
every field public, so each offer reads the board directly: a piece's
`steps`, `jumps` and the forced capture are derived from public fields. The
piece that must keep jumping is told to the player whose chain it is, as the
`chain` report (key `'chain'`, the piece's id), delivered when a jump leaves
another jump to make and withdrawn when the chain ends. The `jump` offer
reads that report and the `step` gate reads that it is absent. The
authoritative `game.chain` stays in the world. A player with no legal move
ends the game at once: the `ifNone` of the prompt runs `evaluateEnd:
blocked` and the scenario's `blocked` end is labelled `at: blocked`, so the
other player does not move first.

## Draws

- **Repetition.** A position stands a third time with the same player to move.
- **Forty moves.** Each player has made forty moves in a row with no man moved
  and no piece taken.

Both numbers are those of the World Checkers Draughts Federation's
[rules](https://wcdf.net/rules/rules_of_checkers_english.pdf) (1.32). There a
player claims the draw from the referee. Here it ends the game by itself, as
soon as the move that makes it is done.

## What it leaves out

- Resigning, agreeing to a draw, clocks and the touch-move rule.
- The openings drawn by lot in tournaments (three-move restriction).
- Boards other than 8 by 8, and other countries' draughts:
  [international draughts](international-draughts.md) is a ruleset of its own.
