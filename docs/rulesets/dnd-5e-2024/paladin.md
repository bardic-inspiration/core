# Paladin

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/paladin.yaml`](../../../rulesets/dnd-5e-2024/modules/paladin.yaml) is
the Paladin, levels 1 to 20, with the Oath of Devotion.
[`behaviors/paladin.yaml`](../../../rulesets/dnd-5e-2024/behaviors/paladin.yaml) scores its intents for AI seats, and
the [ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickPaladin` is its
[preset](../dnd-5e-2024.md#presets).

## Creation and levels

- `quickPaladin` takes a level in the class. It chooses Athletics and Persuasion, the Chain Mail, Shield, Longsword and
  Javelins with the mastery of both weapons, and at level 2 the Defense Fighting Style, or, for one who has it already, a choice of another.
- The equipment package gives an amulet as the Holy Symbol and what a catalogue in the match offers of a Priest's Pack.
- Level 3 gives the Oath of Devotion's features with no question, as it is the one subclass.
- An Oath of Devotion spell, Divine Smite or Find Steed is learned where a catalogue in the match has it at that level.

## Auras

Who is in an Aura of Protection is worked out from where the Paladin stands whenever it is asked, so the aura follows the
Paladin and is gone while the Paladin is Incapacitated. A creature takes one aura alone: the one it chose with
`chooseAura`, offered on its turn while it stands in two, or else the one with the larger bonus. Aura of Courage,
Aura of Devotion, Smite of Protection and the save bonus all come from that one. Holy Nimbus is the Paladin's own and
does not depend on the choice.

## What the Paladin is asked

| Question | When | Answered with |
|---|---|---|
| Sacred Weapon | It takes the Attack action holding a Melee weapon, with a use of Channel Divinity and none imbued | `sacredWeapon` or `holdReaction` |
| Radiant or normal damage | Before each attack roll with the imbued weapon | `sacredRadiance` or `holdReaction` |
| Which condition to end | `layOnHands`, while 5 points are left | `liftNext` or `liftNoMore` |
| How many Hit Points | `layOnHands`, after the conditions | `pour` |
| Whom to abjure | `abjureFoes`, one at a time | `abjure` or `abjureNoMore` |
| Feat or Blessed Warrior | Level 2 | `fightingWay` |

## Calls the rules make for the player

- Lay On Hands offers each condition it may end, and spends points only for one the creature touched has.
- Lay On Hands spends what the Paladin pours, though the creature touched may lack fewer Hit Points.
- Divine Sense reports the type and place of each Celestial, Fiend and Undead in range as it is used. While it lasts,
  the Paladin knows where each one in range is, seen or not (`locatesType`). It is fooled by Arcanist's
  Magic Aura ([creature types](spells-1.md#creature-types)).

## What the GM rules

- Which places and objects are consecrated or desecrated. Divine Sense says nothing of them.
