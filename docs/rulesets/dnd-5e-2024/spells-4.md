# Spells, Mending to Shillelagh

Part of [D&D 5e](../dnd-5e-2024.md). The spells of this range, but for those in [`spells-plain-b`](spells-plain-b.md),
most of them content alone, and those in [`content/spells.yaml`](../../../rulesets/dnd-5e-2024/content/spells.yaml).
Their entries are in [`content/spells-4.yaml`](../../../rulesets/dnd-5e-2024/content/spells-4.yaml), their rules in
the modules below, and the [ledger](../dnd-5e-2024.md#coverage-ledger) says which rule of each is modelled.

| Module | Requires | Holds |
|---|---|---|
| [`spells-4`](../../../rulesets/dnd-5e-2024/modules/spells-4.yaml) | `core`, `equipment`, `combat`, `magic`, `lasting`, `zones`, `spell-rules`, `spellcraft`, `senses`, `revival` | Spells that matter in a fight |
| [`spells-4-places`](../../../rulesets/dnd-5e-2024/modules/spells-4-places.yaml) | those and `walls`, `spell-move`, `spells-4` | Ground, walls, planes, sensors and illusions |
| [`spells-4-beings`](../../../rulesets/dnd-5e-2024/modules/spells-4-beings.yaml) | `core`, `equipment`, `combat`, `magic`, `lasting`, `spell-rules`, `spell-move`, `summons`, `revival`, `gear`, `toolbox`, `characters`, `origins`, `spells-4` | Creatures brought, bound, raised and changed, and what they carry or send |

## Casting

A spell of `form: own` is offered by no shared part. It has an intent of its own.

| Intent | Spell | The caster names |
|---|---|---|
| `castSwarm` | Meteor Swarm | A creature it knows of, then up to three more. The Spheres are centred on their spaces. |
| `castPasswall` | Passwall | A direction. The passage opens in the first rock that way, 20 feet deep and 10 high. |
| `castMoveEarth`, then `shapeEarth` | Move Earth | A creature to centre an area 40 feet across on, and whether to raise or lower it. It changes 10 minutes later. |
| `shiftPlanes` | Plane Shift | Nothing: up to eight of its side beside it go with it, out of the fight. |

## What the GM rules

The GM casts these, naming what the rules can't: `scry` and `scryPlace` (how well the caster knows the target, and what
it holds of it), `hideChest`, `purify`, `send` and `prestidigitate`. The GM also says when something has happened:
`setOffIllusion` for a Programmed Illusion's trigger, `strikeCopy` for damage to Project Image's copy, and `breakLayer`
for what destroys the outermost layer of a Prismatic Wall.

## Where play is simpler than at a table

- Sanctuary's failed attacker loses the attack or spell, and is not offered another target.
- Project Image appears at a point `castAt` offers, which is one near a creature the caster knows of.
- Shillelagh's damage is always Force.
- Shapechange takes the Beasts that it brings into the match as seen, besides the creatures its caster has seen there.
- Rope Trick's space is on the Ethereal Plane, so Truesight sees into it.
- A wall of Prismatic Wall sheds its light on the ground within 40 squares of its middle.
- A Prismatic Wall stops a spell, a magic ranged attack or a plain one while its indigo, orange or red layer stands. A shot
  is magic by its weapon or its piece of ammunition. A creature its caster lets pass still can't cast through it.
- A creature may teleport out of a Resilient Sphere.
- Phantom Steed's saddle and bridle are not items.

## Otherworldly Steed

Find Steed calls one of `steed-celestial`, `steed-fey` and `steed-fiend`, whose Armor Class and Hit Points its slot raises.
A creature with one of these stat blocks has its Hit Points, and the Bonus Action of its type: `healingTouch`,
`feyStep` or `fellGlare`, once between Long Rests. It flies when the slot that called it was level 4 or higher, and heals
with its rider. Its rider is whoever shares its seat.
