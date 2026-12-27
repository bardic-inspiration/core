# Bard

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/bard.yaml`](../../../rulesets/dnd-5e-2024/modules/bard.yaml) is the
Bard, levels 1 to 20, with the College of Lore.
[`behaviors/bard.yaml`](../../../rulesets/dnd-5e-2024/behaviors/bard.yaml) scores its intents for AI seats, and the
[ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickLore` is its
[preset](../dnd-5e-2024.md#presets). [`content/bard.yaml`](../../../rulesets/dnd-5e-2024/content/bard.yaml) holds the
Musical Instruments as its Spellcasting Focus, which the catalogue `bard-supplies` brings into a match.

## Creation and levels

`quickLore` takes a level with its choices made, and replaces no spell the Bard has.

## Bardic Inspiration

`inspireAlly` is a Bonus Action that gives a die to a creature within 60 feet. To one that can neither see nor hear the
Bard, or that holds a die, nothing is given and nothing is spent. The Bard sees as much: `uninspired` names those it has
tried in vain, and they aren't offered again until its next turn. The die is the holder's: when a D20 Test fails as it
stands, the holder is asked whether to add it, and it is gone an hour after it was given.

`regainInspiration` (Font of Inspiration) spends a slot for a use. It is offered on the Bard's own turn.

## Reactions on another's roll

| Feature | When the Bard is asked |
|---|---|
| Cutting Words, on a D20 Test | An ability check or attack roll of one it sees within 60 feet, no ally of its own, succeeds as it stands. A natural 20 to attack is not asked about. |
| Cutting Words, on damage | A weapon or stat block's attack of such a creature hits, or its spell's damage is rolled. |
| Countercharm | A save against being Charmed or Frightened fails, of itself, or of one within 30 feet that is an ally or in its sight. |

Cutting Words is not offered for the damage of a hazard or anything else that is neither an attack nor a spell. While a
Lore Bard is in a match, every other caster's spells emit [the signals of a changed spell](../dnd-5e-2024.md#how-a-class-changes-a-spell).

## Spells

It prepares from the spells in the match whose `classes` has `bard`, and from level 10 those of the Cleric, Druid and
Wizard too (Magical Secrets). A spell of the Bard list that no content holds cannot be prepared. Magical Discoveries are
always prepared, and Words of Creation names Power Word Heal and Power Word Kill in `twoTargets`.

## What is left out

The Entertainer's Pack of the starting equipment is not given: no content holds it.
