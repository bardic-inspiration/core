# Spells, Gate to Meld into Stone

Part of [D&D 5e](../dnd-5e-2024.md). The spells of this range, but for those in [`spells-plain-b`](spells-plain-b.md),
most of them content alone, and those in [`content/spells.yaml`](../../../rulesets/dnd-5e-2024/content/spells.yaml).
Their entries are in [`content/spells-3.yaml`](../../../rulesets/dnd-5e-2024/content/spells-3.yaml), their rules in
the modules below, and the [ledger](../dnd-5e-2024.md#coverage-ledger) says which rule of each is modelled.

| Module | Requires | Holds |
|---|---|---|
| [`spells-3`](../../../rulesets/dnd-5e-2024/modules/spells-3.yaml) | `core`, `equipment`, `combat`, `magic`, `lasting`, `zones`, `summons`, `toolbox`, `spell-move`, `spell-rules`, `spellcraft` | What a spell helps, hinders or heals |
| [`spells-3-wards`](../../../rulesets/dnd-5e-2024/modules/spells-3-wards.yaml) | `core`, `equipment`, `combat`, `magic`, `lasting`, `zones`, `summons`, `gear`, `spell-move`, `wards`, `spells-3` | Glyph of Warding, Guardian of Faith, Gust of Wind, Hallow, Magic Circle and the Globe of Invulnerability |
| [`spells-3-prisons`](../../../rulesets/dnd-5e-2024/modules/spells-3-prisons.yaml) | `core`, `equipment`, `combat`, `magic`, `lasting`, `zones`, `senses`, `item-powers`, `spell-rules`, `spellcraft`, `spells-3`, `spells-3-wards`, `spells-3-objects` | Gate, Imprisonment, Levitate, Magic Jar, Maze and Meld into Stone |
| [`spells-3-objects`](../../../rulesets/dnd-5e-2024/modules/spells-3-objects.yaml) | `core`, `equipment`, `combat`, `magic`, `lasting`, `gear`, `spell-rules`, `spellcraft`, `revival`, `spells-3`, `spells-3-wards`, `trade` | Objects, remains, doors and finding |

The behavior set [`spells`](../../../rulesets/dnd-5e-2024/behaviors/spells.yaml) scores the intents these modules add.

## Casting

A spell that has a question of its own asks it with `choosePart`, one answer at a time, `''` for no more. So Mass Heal
divides its Hit Points, Magic Circle and Hallow take their creature types, Gate its place, size and facing, and
Magnificent Mansion the guests who may pass its door. Mass Heal takes the amount named from its pool, though the creature
may lack fewer Hit Points, and lists first an even share for each Bloodied ally in sight.

Spells with variants are chosen with `pickOption`, as Greater Restoration, Imprisonment, Glyph of Warding, Magic Circle
and Hallow are. Levitate is three spells: `levitate` on an unwilling creature, `levitate-willing`, and `levitate-object`
on a loose object of 500 pounds or less. A `thing` that is `fixed` is not loose.

## What the spells add to a turn

| Intent | From |
|---|---|
| `collectSelf` | Irresistible Dance |
| `leap`, then `jump` | Jump: 30 feet for 10 of movement, along one of the eight directions or up, as other jumps go |
| `eatBerry` | Goodberry |
| `spew` | A Giant Insect centipede |
| `turnWind` | Gust of Wind |
| `seekExit`, `leaveStone` | Maze, Meld into Stone |
| `haulAlong`, `shiftHeight` | Levitate |
| `jarPossess`, `jarLeave`, `jarReturn` | Magic Jar: the soul has one action a turn in the jar |
| `moveHand` | Mage Hand |
| `crushSapphire` | Instant Summons |
| `enterDoor`, `leaveDoor` | Magnificent Mansion |

Haste gives its action with `grantAction` at the start of each turn: one attack, or a Dash, Disengage, Hide or Utilize.

## Wards and movement

- A Magic Circle or Hallow bars its kinds from going in willingly: a step, a jump and Jump's leap. A push or a pull takes
  them in.
- A Magic Circle cast in reverse keeps them from leaving by any of these.
- A Globe of Invulnerability keeps out what is cast at a creature inside or reaches it later. A spell already on a creature
  that walks in stays on it.
- Nothing moves into a Guardian of Faith's space: a step, a leap, a push, a pull or a teleport. It fills four squares, and
  reaches 10 feet from each side of them.
- Hallow's Extradimensional Interference asks which creature types it is for, and stops one of those that teleports
  across its edge. It doesn't stop travel to another plane.
- A Gust of Wind blows from wherever its caster is, the way it was turned, and disperses gas and vapor that come into it
  later.

## Light

Light goes on an object. `light-object` is the spell on a loose one, and `light` goes on something the caster itself holds, whose
light goes where the caster goes (`ownThing`). So it is offered on no other creature.

## What the GM rules

`coverLight` (something opaque over a lit object), `breakStone` (the stone one is merged with), `breakJar` (a Magic Jar's
container) and `leadBetween` (lead between a Locate spell and what it seeks). Heat Metal takes a weapon or armor whose
`metal` is true, which it is by default.

## Where play is simpler than at a table

- Magic Jar: the body possessed has the caster's Intelligence, Wisdom, Charisma, spells and slots; one with a stat block
  keeps its own spellcasting ability. The host's trapped soul has no seat and is not given the Incapacitated condition,
  and the caster's body has no movement, action or Reaction instead of a condition. A soul that returns to the jar before
  its body's turn in the same round has that turn's action too.
- Gate opens only due north, east, south or west of its caster.
- Magnificent Mansion's door appears beside its caster, and is always open.
- Holy Aura guards all of its caster's side inside it, rather than those chosen.
- Imprisonment's prisoner still counts days without food if the GM ends one for it.
- Dispel Magic cast from a level 9 slot opens every Imprisonment to dispelling until the next spell is cast.
- Greater Restoration also offers to end mental stress, the Toolbox's rule.
- Heroes' Feast is cast over 70 minutes, its casting time and the feast's hour together.
