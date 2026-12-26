# Druid

Part of [D&D 5e](../dnd-5e-2024.md). [`druid`](../../../rulesets/dnd-5e-2024/modules/druid.yaml) has the Druid, levels 1 to
20, with the Circle of the Land (SRD 5.2.1, pages 41 to 47). It requires `spells-2` for Find Familiar and `summons` for what
it calls. The preset `quickDruid` takes the next level as a Warden with Primal Strike, of the temperate land.

## Wild Shape

`wildShape` (a Bonus Action and a use) takes one of `knownForms`, and `leaveShape` leaves it. The form lasts half the level
in hours and gives [Temporary Hit Points](../dnd-5e-2024.md#damage-and-healing) equal to the level. What it wears is asked
as for any [form](../dnd-5e-2024.md#changed-forms), so what it would drop on the ground is dropped before shifting or
merges. Forms are chosen from the match's stat blocks that are Beasts within the level's Challenge Rating, with no Fly Speed
before level 8, and one is replaced after a Long Rest. `druid-beasts` in [`content/druid.yaml`](../../../rulesets/dnd-5e-2024/content/druid.yaml)
brings some into a match, with the Wolf of `monsters` and the familiars of `spells-2`.

`wildResurgence` spends a slot for a use, once a turn, when none is left, and `resurgenceSlot` a use for a level 1 slot.
`natureMagician` is the Archdruid's conversion, and a use comes back at Initiative when none is left.

## Spells

The Druid prepares from the whole list. Its circle spells are a [source](../dnd-5e-2024.md#how-a-class-gives-spells) of their
own, `druidLand`, which learns every land's and prepares those of the land chosen after each Long Rest. A spell the content
doesn't have isn't offered. Wild Companion lends Find Familiar for a use or a slot, as a Magic action, and the familiar is
Fey, no other kind being offered, and goes at a Long Rest. Natural Recovery lends each prepared circle spell of level 1 or higher once, and after a Short
Rest takes back slots.

## Land's Aid and Nature's Sanctuary

Each is aimed at a creature the Druid knows of, or itself, as `castAt` is: the Sphere and the Cube are centred on its space.
`landsAid` asks which creatures in the Sphere to hurt, one at a time, and which to heal. The Sanctuary's Cube lasts a minute,
`moveSanctuary` moves it, and it ends if the Druid is Incapacitated or dies.

## Left to the referee

Druidic messages, how a form's limbs handle objects, and which equipment a form can wear (the stat block's `canWear`, none
unless said).
