# Druid

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/druid.yaml`](../../../rulesets/dnd-5e-2024/modules/druid.yaml) is the
Druid, levels 1 to 20, with the Circle of the Land.
[`behaviors/druid.yaml`](../../../rulesets/dnd-5e-2024/behaviors/druid.yaml) scores its intents for AI seats, and the
[ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickDruid` is its
[preset](../dnd-5e-2024.md#presets). [`content/druid.yaml`](../../../rulesets/dnd-5e-2024/content/druid.yaml) holds
Beasts for its [Wild Shape](#wild-shape).

## Creation and levels

`quickDruid` takes a level as a Warden with Primal Strike, of the temperate land.

## Wild Shape

`wildShape` (a Bonus Action and a use) takes one of `knownForms`, and `leaveShape` leaves it. The form lasts half the
level in hours and gives [Temporary Hit Points](../dnd-5e-2024.md#damage-and-healing) equal to the level. What it goes
on wearing is asked as for any [form](../dnd-5e-2024.md#changed-forms), and the rest merges. Letting it fall to the
ground instead is not offered: the Druid drops it before shifting. A form with no room where the Druid stands is not
offered, so no use is spent on one. Extra Attack works in the form, and species' traits don't. Forms are chosen from the stat blocks a catalogue offers that
are Beasts within the level's Challenge Rating, with no Fly Speed before level 8, and one is replaced after a Long
Rest. `druid-beasts` in [`content/druid.yaml`](../../../rulesets/dnd-5e-2024/content/druid.yaml) offers some, with the
Wolf of `monsters`, the familiars of `spells-2` and Find Familiar, which Wild Companion lends.

`wildResurgence` spends a slot for a use, once a turn, when none is left, and `resurgenceSlot` a use for a level 1
slot, once until a Long Rest. `natureMagician` is the Archdruid's conversion, and a use comes back at Initiative when
none is left.

## Spells

The Druid prepares from the whole list. Its circle spells are a [source](../dnd-5e-2024.md#how-a-class-gives-spells)
of their own, `druidLand`, which learns every land's and prepares those of the land chosen after each Long Rest. A
spell that isn't [open](../dnd-5e-2024.md#characters) to it isn't offered. Wild Companion lends Find Familiar for a use or a slot, as a Magic
action, and the familiar is Fey, no other kind being offered, and goes at a Long Rest. Natural Recovery lends one
prepared circle spell of level 1 or higher, whichever is cast, and after a Short Rest takes back slots. Each comes
back with a Long Rest.

## Land's Aid and Nature's Sanctuary

Each is aimed at a creature the Druid knows of, or itself, as `castAt` is: the Sphere and the Cube are centred on its
space. `landsAid` asks which creatures in the Sphere to hurt, one at a time, and which one to heal. The Sanctuary's
Cube lasts a minute, `moveSanctuary` moves it, and it ends if the Druid is Incapacitated or dies.

## What the GM rules

Druidic messages, how a form's limbs handle objects, and which equipment a form can wear (the stat block's `canWear`, none
unless said).
