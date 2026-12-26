# Spells, Create or Destroy Water to Gaseous Form

Part of [D&D 5e](../dnd-5e-2024.md). The spells of this range, but for those in [`spells-plain-a`](spells-plain-a.md),
most of them content alone, and those in [`content/spells.yaml`](../../../rulesets/dnd-5e-2024/content/spells.yaml).
Their entries are in [`content/spells-2.yaml`](../../../rulesets/dnd-5e-2024/content/spells-2.yaml), their rules in
[`modules/spells-2.yaml`](../../../rulesets/dnd-5e-2024/modules/spells-2.yaml), and the
[ledger](../dnd-5e-2024.md#coverage-ledger) says which rule of each is modelled.

A spell cast from one of several sources keeps that source's numbers for all it
does later: its saves, its attacks and its damage.

## What a creature is offered

| Spell | What is offered |
|---|---|
| Create Undead | `raiseUndead`, on Humanoid corpses within 10 feet or to `hold` those it has for another 24 hours; `addCorpse`; `command` |
| Dancing Lights | `placeAt` for each light, `stopLights`; `moveLights` |
| Delayed Blast Fireball | `placeAt`, to one that touches the bead and saves |
| Detect Magic, Detect Thoughts | `seeAuras`, `probeThoughts`; the probed creature `shutOut` |
| Dimension Door | `castDoor` |
| Disintegrate | `disintegrateThing`, for an object or a wall of force |
| Dispel Evil and Good | `breakEnchantment`, `dismissOutsider` |
| Dispel Magic | `castDispel`, `castDispelArea` |
| Dragon's Breath | `exhale` |
| Dream | `nightmare` |
| Druidcraft, Elementalism | `kindleFlame` |
| Earthquake | `quakeFissure`; `collapseStructure`, on the GM's word |
| Enlarge/Reduce | `castResize`, `resizeThing` |
| Ensnaring Strike | `freeVines`, to one beside a creature of its side that is held |
| Expeditious Retreat | `retreatDash` |
| Eyebite | `gaze` |
| Feather Fall | `castFeather`, as a creature falls |
| Find Familiar | `callFamiliar`, `familiarEyes`, `deliverTouch`, `dismissFamiliar`, `recallFamiliar` |
| Fire Storm | `castStorm`, `addCube`, `stopStorm` |
| Flame Blade | `slashBlade`, `dropBlade`, `evokeBlade` |
| Flaming Sphere | `rollFlames` |
| Forbiddance | `chooseBane` |
| Freedom of Movement | `slipFree` |
| Freezing Sphere | `holdGlobe`, `throwGlobe` |
| Gaseous Form | `seep`, through bars; `endMist` |
| Summon Dragon | `pickResistance`, `spiritBreath`, with one aim for each set of creatures it would catch |

## Familiars and what lies where it fell

A familiar takes one of the forms the spell calls, or any other Beast of Challenge Rating
0 that a catalogue offers, as a Celestial, Fey or Fiend; a Druid's Wild Companion is Fey alone. A casting that spends a slot is
offered with the lowest one that can pay, since a higher one does nothing more. What it wields and carries stays in
its space when it goes. So does a magic item of a creature Disintegrate turns to
dust. An item lies as a `parcel`, which a creature within 5 feet takes up with
`gatherItem`.

## Where play is simpler than at a table

| Spell | Not done |
|---|---|
| Create Undead | Night is the GM's to hold the caster to. One onyx does for a casting, not one a corpse, and the spell doesn't use it up. The four undead attack with their first attack and its Necrotic damage, without their other attacks and traits. The command has no range. |
| Disguise Self | Nothing is told what a creature looks like, so the changed look is played. |
| Earthquake | The GM says what is a structure, and brings it down. A fissure is one cell, and on a map with nothing below it is Difficult Terrain. |
| Enlarge/Reduce | A weapon on the map has no size. |
| Floating Disk | Nothing is put on the disk. |

## What other modules can use

| Name | Where | What it says |
|---|---|---|
| `pacifist` | `combat` | It can't attack, so it is offered no attack, grapple or shove. |
| `handless` (report `me`) | `combat` | It handles no objects. A creature that moves only by flying is. |
| `turned` | `core` | A creature type in place of its stat block's. |
| `flyOnly`, `sizeShift` | `combat`, `core` | It moves only by flying; it is a size larger or smaller. |
| `hp.dropping`, `death.coming` | `core` | A creature is about to drop to 0 Hit Points, or to die without damage. |
| `spell.riding` | `spell-rules` | A spell is riding a hit. |
| `creature.summoned` | `summons` | A casting that keeps its creature up has brought one. |
| `bring` | `summons` | Brings a creature of any stat block for a spell. |
