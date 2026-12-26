# Battleship

What the shipped ruleset at [`rulesets/battleship/`](../../rulesets/battleship/) models and tells its
agents (`battleship@0.3.0`). Its behavior set, maps and scenarios carry the ruleset's
version. The format is [`format.md`](../format.md).

The ships are the secret, and a shooter
is told the result of a shot and nothing else. `player` is a public kind:
its seat and `shots`, the number of shots it has taken, are public, and the
count goes up by one for every shot whatever it finds. `ship` is a private
kind (its owner, its `cells`, the `hits` struck so far, and a derived `sunk`),
so no agent can read a ship, count the ships or learn an id, and the
scenario places them. It says `visible` to its owner alone, so an engine's
[view](../format.md#visibility) of a seat has none of the other fleet. The board is a 6 by 6 sea with a public standard map and
no layers. The seats alternate, one `fire` prompt each. The offer of `fire` is
every square of the board the shooter has not been told about, in board
order, and reads the shooter's own `shot` reports alone: a ship never adds,
removes or reorders a square. Whether the shot struck a ship is worked out in
the effects, after the choice. The shooter is then told one `shot` report
(`recall: false`, key `x,y`, fields `at` and `hit`), whether it hit or missed.
Nothing says which ship a hit is on while it is afloat. The shot that strikes
a ship's last square adds one `sunk` report (`recall: false`, the same key,
field `cells`): the squares the ship covered, every one of which the shooter
has hit. It names no ship and counts none, and the opponent is told nothing of
a shot. The scenario's two ends are
checked at every settlement: a fleet is sunk when every square of every ship
has been struck, so the match ends with the shot whose report tells the last
square, and nothing earlier says how many ships are left. A square
already tried and a square off the board are not options, and an index
outside the offer raises `RuleError('no-option')` before anything is written:
no shot is counted and the offer stays pending. The `hunter` behavior shoots
in line with two hits in a row on a ship it has not sunk, or else beside a hit
on one, and on a checkerboard otherwise, from those two reports alone.
[`tests/battleship.test.ts`](../../tests/battleship.test.ts) plays the pairs
([Paired runs](../testing.md#paired-runs)).

A ship is straight and in one piece, across or down, and ships of a fleet don't
share a square. They may touch.

## What it leaves out

- The full game's sea of 10 by 10 and its fleet of five. This one is 6 by 6, and
  its scenarios give each side a cruiser of three squares and two patrol boats
  of two.
- Players placing their own ships: the scenario places them.
- Telling the defender where a shot fell.
- Variants: another shot after a hit, a salvo of shots a turn, and naming the
  kind of ship that was hit.
