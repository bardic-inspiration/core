# Wizard

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/wizard.yaml`](../../../rulesets/dnd-5e-2024/modules/wizard.yaml) is the
Wizard, levels 1 to 20, with the Evoker.
[`behaviors/wizard.yaml`](../../../rulesets/dnd-5e-2024/behaviors/wizard.yaml) scores its intents for AI seats, and
the [ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickEvoker` is its
[preset](../dnd-5e-2024.md#presets). [`content/wizard.yaml`](../../../rulesets/dnd-5e-2024/content/wizard.yaml) holds
its spellbook and staff, which the catalogue `wizard-supplies` brings into a match.

## Spells

- It casts with Intelligence and prepares from its spellbook, which the [class's spells](../dnd-5e-2024.md#how-a-class-gives-spells)
  describe. A Long Rest changes any of them and one cantrip, and a Short Rest one of them from level 5 (Memorize Spell).
- **Ritual Adept** needs the spellbook held and a caster that can see.
- **Arcane Recovery** is asked at the end of a Short Rest, a slot at a time (`recoverSlot`, `stopRecovering`).
- **Spell Mastery** is the source `wizardMastery`, which counts as the Wizard's. A Long Rest asks about the level 1
  spell, and if that is kept the level 2 one, so one is changed at most. A Signature Spell is always prepared, and lent at level 3 once a Short Rest.
- A copy from a Spell Scroll is `copyPage`, with its Gold Pieces and no time.

## Evoker

- **Sculpt Spells** asks, for an evocation that calls for a saving throw, which creatures it sees to spare, one and the level of the spell (of the slot, where one is spent).
- **Empowered Evocation** adds to the first damage roll made as the spell is cast. A lasting area that only deals damage
  later gets nothing added.
- **Overchannel** is asked at the first damage roll of a Wizard spell with a slot of level 1 to 5 (`overchannelSpell`,
  `holdBack`), and maximizes the rolls of that casting. A later turn's damage is rolled.

## What is left out

A second spellbook, and replacing a lost one.
