# Spells, Acid Arrow to Create Food and Water

Part of [D&D 5e](../dnd-5e-2024.md). The spells of this range, but for those in [`spells-plain-a`](spells-plain-a.md),
most of them content alone, and those in [`content/spells.yaml`](../../../rulesets/dnd-5e-2024/content/spells.yaml).
Their entries are in [`content/spells-1.yaml`](../../../rulesets/dnd-5e-2024/content/spells-1.yaml), their rules in
the modules below, and the [ledger](../dnd-5e-2024.md#coverage-ledger) says which rule of each is modelled.

| Module | Its spells |
|---|---|
| [`spells-1`](../../../rulesets/dnd-5e-2024/modules/spells-1.yaml) | Those that attack or afflict. |
| [`spells-1-areas`](../../../rulesets/dnd-5e-2024/modules/spells-1-areas.yaml) | Auras, walls, wards and spells that wait. |
| [`spells-1-conjure`](../../../rulesets/dnd-5e-2024/modules/spells-1-conjure.yaml) | Spirits, the Arcane Hand and animated objects. |
| [`spells-1-craft`](../../../rulesets/dnd-5e-2024/modules/spells-1-craft.yaml) | Those cast away from a fight, or that change the world. |

## Creature types

Spells read a creature's type as `magicType`: its stat block's type, or the one a Mask (Arcanist's Magic Aura) has it
taken for. A rule of magic that depends on a type reads that field, not `creatureType`. That is every spell, and what
else is magical: a magic item's power, a magic weapon's extra dice against a type, Turn Undead and Divine Sense. What
isn't, such as Holy Water, a disease, Persuasion or a monster's own attack, reads `ownCreatureType`, what it truly is.

## Spirits and hands

The Arcane Hand and the Conjure Fey spirit attack from where they are: range, cover, and the Advantage or Disadvantage of
distance are measured from there, and so is [what stops them](../dnd-5e-2024.md#what-magic-doesnt-get-through). Inside an Antimagic Field they do nothing. Later attacks and saves use the numbers of
the casting that made them.

A conjured pack or spirit asks nothing about a creature its caster can't see, and spares its caster's side. The spirit of
Conjure Elemental seizes no one as it appears: it does so to one that starts its turn within 5 feet of it, or comes into
its space, and is asked about each time while it holds no one.

The Arcane Hand's grapple holds while the target is within 5 feet of the hand, and Athletics or Acrobatics escapes it
(`escapeEither`), whichever the target is better at.

## Whom a side is fighting

A spell that asks whether its caster or its companions are fighting a creature, as Charm Person, Modify Memory and
Enthrall do, reads `fought`: one side has attacked or damaged the other (`feuds`), at any distance, and the creature has
not since surrendered, fled or been made friendly or calm (`atPeace`). Standing near isn't fighting.

## Antimagic Field

[What magic doesn't get through](../dnd-5e-2024.md#what-magic-doesnt-get-through) says what the field does to spells,
effects, forms and items. An Artifact's properties still work there, but its spells are suppressed like any others. A
creature a spell brought winks out, to come back when the field no longer takes in its space, unless the spell was
Instantaneous, as Animate Dead and Find Steed are. An aura cast on oneself stops altogether while its caster is in a
field, outside the field too. A Bonus Action may still direct from inside a field what a spell made outside it, as the
field bars only Magic actions.

## Laid until dispelled

Continual Flame and Arcane Lock keep a casting that names its object (`thing`), so Dispel Magic at the object's cell ends
them, and it ends if the object is destroyed. One that `staysPut` can't be dismissed by its caster.

## Arcane Lock

It locks an object in reach or a container the caster holds. Nothing goes into or out of a locked container
(`stash`, `retrieve`) but by one it lets through, or for the minute after its password is spoken. Whether a door or chest
on the map opens is the GM's to run, from its `arcaneLocked` and `opensFor`. A trap's lid is held with `holdShut`.

## Where play is simpler than at a table

- **Call Lightning:** a later bolt strikes only the space of a creature its caster knows of.
- **Antipathy/Sympathy:** it goes on a creature, not an object, and the kinds offered are those of creatures in the match.

## What the GM rules

`stormGathers`, `triggerContingency`, `witherPlant`, `dispatch`, `capsize`, `clearTheAir`, `goIndoors`,
`natureSpeaks` and `leaveAstral` say what the map and the rules can't.
