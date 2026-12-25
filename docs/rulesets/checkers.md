# Checkers

What the shipped ruleset at [`rulesets/checkers/`](../../rulesets/checkers/) models and tells its
agents (`checkers@0.4.1`). Its behavior set, maps and scenarios carry the ruleset's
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
other player does not move first. The game of forty quiet king moves ends
when the move that makes it is done.
