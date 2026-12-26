# Spells, Geas to Vitriolic Sphere

Part of [D&D 5e](../dnd-5e-2024.md). The spells of this range that have no rule of their own in the five spell parts.
Most are content alone. Their entries are in
[`content/spells-plain-b.yaml`](../../../rulesets/dnd-5e-2024/content/spells-plain-b.yaml), and the
[ledger](../dnd-5e-2024.md#coverage-ledger) says which rule of each is modelled.

What no shared part says is in [`spells-plain-b`](../../../rulesets/dnd-5e-2024/modules/spells-plain-b.yaml):

| Spell | Rule |
|---|---|
| Geas | `geasDefied`, the GM's, deals its damage once a day. Remove Curse or Greater Restoration ends it. |
| Hellish Rebuke | `castRebuke`, a Reaction offered as damage from a creature it sees within 60 feet lands |
| Ice Storm | `briefly`: its Difficult Terrain ends with the caster's next turn |
| Mass Cure Wounds | `huddle`: a target more than 60 feet from one already chosen is not healed |
| Mass Suggestion, Suggestion | `mustHear`: it does nothing to one that can't hear its caster; `suggestionDone`, the GM's, frees one that has done it |
| Nondetection | Hides its creature from Divination (`veils`) |
| Produce Flame | `hurlFlame`, a Magic action |
| Protection from Poison | Advantage on saves against being Poisoned |
| Spiritual Weapon | `weaponStrike` as it appears, `weaponMove` as a Bonus Action later |
| Sunbeam | `sunbeamAgain`, a Magic action; a mote of sunlight 30 feet around its caster |
| Telepathic Bond | `needsSpeech`: it does nothing to one that can't communicate |

## What the GM rules

Legend Lore, Locate Animals or Plants, Tongues and what Telepathic Bond carries are answered at the table, as are what a
Geas commands and what a Suggestion asks.

## Where play is simpler than at a table

- Mass Cure Wounds asks for no point for its Sphere: its targets need only be within 60 feet of each other, each within
  the spell's range.
- Spiritual Weapon moves only to where a creature other than its caster is within 5 feet of it.
- Produce Flame is hurled at a creature, not at an object.
- Incendiary Cloud drifts straight away from its caster, who picks no other direction.
- Nondetection is cast on a creature, not on a place or an object, and does not hide it from a scrying sensor.
- Geas succeeds on no save by itself for a target that can't understand it. The GM rules that.
