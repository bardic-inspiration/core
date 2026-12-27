# Rogue

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/rogue.yaml`](../../../rulesets/dnd-5e-2024/modules/rogue.yaml) is the
Rogue, levels 1 to 20, with the Thief. [`behaviors/rogue.yaml`](../../../rulesets/dnd-5e-2024/behaviors/rogue.yaml)
scores its intents for AI seats, and the [ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it
models. `quickRogue` is its [preset](../dnd-5e-2024.md#presets). A creature has a feature by its `rogueLevel`, and a
Thief's by its `rogueSubclass` as well.

## Creation and levels

The class is chosen at a level as any other is (`takeClass`), or by `quickRogue`, which takes the level with its
choices made: skills Stealth, Sleight of Hand, Perception and Acrobatics (Stealth alone for a multiclass), Expertise
in the first two and at level 6 the others, the Thief, and the starting package, with Abyssal for the other language of
Thieves’ Cant. It asks Weapon Mastery and feats as usual.

Only a character whose first class is Rogue is proficient with Finesse and Light Martial weapons by it.

The starting package's Leather Armor and weapons come from a catalogue of them, and its Thieves' Tools, Quiver and
Burglar's Pack from `rogue-kit` in [`content/rogue.yaml`](../../../rulesets/dnd-5e-2024/content/rogue.yaml), which also
offers a Poisoner's Kit and needs `content/gear.yaml`. The Burglar's Pack is one item: what is in it is not.

## In play

| Feature | How it goes |
|---|---|
| Sneak Attack | Added to the first weapon hit of a turn that earns it, without asking. |
| Cunning Strike | Asked when Sneak Attack is dealt (`cunningStrike`, `none` to decline), twice from level 11. Only what can be paid for and used is offered. The effects happen after the attack's damage. |
| Cunning Action, Fast Hands | `dash`, `disengage`, `hide`, and Utilize or a magic item's Magic action, take a Bonus Action. Where an action would pay too, the creature is asked which (`payWith`). |
| Steady Aim | `steadyAim`, while the Rogue hasn't moved on its turn. |
| Uncanny Dodge | Asked (`uncannyDodge`) when an attacker it sees hits it. |
| Stroke of Luck | Asked (`strokeOfLuck`) when a D20 Test of its own is failing. |
| Stealth Attack | A Cunning Strike effect for one that attacked while hidden. The hiding is checked for cover at the end of the turn. |

## What the GM rules

- Picking a pocket: what is in it, and the DC of the Sleight of Hand check the GM calls for.
