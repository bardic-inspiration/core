# Spells, Shocking Grasp to Zone of Truth

Part of [D&D 5e](../dnd-5e-2024.md). The spells of this range, but for those in [`spells-plain-b`](spells-plain-b.md),
most of them content alone, and those in [`content/spells.yaml`](../../../rulesets/dnd-5e-2024/content/spells.yaml).
Their entries are in [`content/spells-5.yaml`](../../../rulesets/dnd-5e-2024/content/spells-5.yaml), their rules in
the modules below, and the [ledger](../dnd-5e-2024.md#coverage-ledger) says which rule of each is modelled.

| Module | Spells |
|---|---|
| [`spells-5`](../../../rulesets/dnd-5e-2024/modules/spells-5.yaml) | The small ones: Shocking Grasp, Silence, Sleep, Slow and others |
| [`spells-5-walls`](../../../rulesets/dnd-5e-2024/modules/spells-5-walls.yaml) | What the Walls of Fire, Force, Ice, Stone and Thorns and Wind Wall do beyond a wall |
| [`spells-5-travel`](../../../rulesets/dnd-5e-2024/modules/spells-5-travel.yaml) | Telekinesis, the teleports, Tiny Hut, Tree Stride and Unseen Servant |
| [`spells-5-great`](../../../rulesets/dnd-5e-2024/modules/spells-5-great.yaml) | Storm of Vengeance, Symbol, Time Stop, True Polymorph, Tsunami and Wind Walk |
| [`spells-5-wish`](../../../rulesets/dnd-5e-2024/modules/spells-5-wish.yaml) | Wish and Simulacrum |

## Cast by an intent of its own

A spell of form `own` is not offered by the intents that cast any other spell. Its rule casts it: `raiseHut`, `raiseTsunami`,
`questionCorpse`, `shapeStone`, `teleport`, `wordOfRecall`, `animateObject`, `makeSimulacrum` and the Wish intents.
Some are the GM's to run, who names by id a creature, an object or a stat block that no agent could.

## Where play is simpler than at a table

- **Wish** is cast with `castWish`, which asks what for: one of the intents of the menu `wishes`, or `takeBack`. It
  duplicates a spell aimed at creatures (`wishSpell`, then `wishAt` for the creature) or at a place (`wishPlace`, then
  `placeAt`). One cast by an intent of its own (`wishCasting`), such as Dimension Door, Dispel Magic or Revivify, is lent
  to the caster `via` `wish`, to cast at once with no slot, time or components. If the caster holds it (`holdCasting`), as
  it does for one that the GM rules, such as Teleport, it may still be cast until its turn ends. Shield takes effect by
  itself, and so does Feather Fall, on creatures that are falling as the Wish is made. Counterspell and the smites can't be copied, as they have no spell or hit to answer. It copies, and is immune to, a spell a catalogue offers or the caster has, as told in `wishable` while it asks. Its immunity (`wishImmunity`, then `wishAgainst` for the spell) is to a spell, not to another magical effect.
- **True Polymorph** offers the kinds of creature its caster has seen, some Beasts, and an object. An object made of a creature is nowhere until the spell ends, and one turned
  into a creature is `animateObject`, the GM's.
- **Simulacrum** copies only an original with a stat block.
- **Warding Bond** takes a pair of rings of its own, and that both go on wearing them is the GM's to see to.
- **Web** burns away a square at a time, each a round after it was lit: when the creature on whose turn that was starts its next.
- **Wall of Stone** is a straight wall or a ring open at the top, of its 6-inch panels only, and takes no
  other shape.
- **Telekinesis** pulls away weapons, and no other held object. What it moves goes straight, and stops at what is in the way. It is cast at a creature: an object is moved on a later
  turn.
- **Speak with Plants** can't tell what plants make from other Difficult Terrain.
- **Silence** deafens and silences those wholly inside, and stops no sound that crosses the Sphere from outside.
- **Tiny Hut** is not opaque from outside.
- **Teleport** takes creatures, not an unattended object instead of them. Whoever it takes, or a circle or a plant whose
  other end is off the map, has left the match (`depart`).
- **Wind Wall** lifts no loose objects, and **Thunderwave**'s boom tells no one anything.
