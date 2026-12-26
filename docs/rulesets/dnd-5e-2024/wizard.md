# Wizard

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/wizard.yaml`](../../../rulesets/dnd-5e-2024/modules/wizard.yaml) is the
Wizard from level 1 to 20, with the Evoker, and [`content/wizard.yaml`](../../../rulesets/dnd-5e-2024/content/wizard.yaml)
its spellbook and staff, which the catalogue `wizard-supplies` brings into a match.
[`tests/dnd-wizard.test.ts`](../../../tests/dnd-wizard.test.ts) is its tests. Its preset is `quickEvoker`.

## Spells

- It casts with Intelligence and prepares from its spellbook, which the [class's spells](../dnd-5e-2024.md#how-a-class-gives-spells)
  describe. A Long Rest changes any of them and one cantrip, and a Short Rest one of them from level 5 (Memorize Spell).
- **Ritual Adept** needs the spellbook held and a caster that can see.
- **Arcane Recovery** is asked at the end of a Short Rest, a slot at a time (`recoverSlot`, `stopRecovering`).
- **Spell Mastery** is the source `wizardMastery`, which counts as the Wizard's. A Long Rest asks whether to change each of
  the two. A Signature Spell is always prepared, and lent at level 3 once a Short Rest.
- A copy from a Spell Scroll is `copyPage`, with its Gold Pieces and no time.

## Evoker

- **Sculpt Spells** asks which creatures it sees to spare, one and the level of the spell (of the slot, where one is spent).
- **Empowered Evocation** adds to the first damage roll made as the spell is cast. A lasting area that only deals damage
  later gets nothing added.
- **Overchannel** is asked at the first damage roll of a Wizard spell with a slot of level 1 to 5 (`overchannelSpell`,
  `holdBack`), and maximizes the rolls of that casting. A later turn's damage is rolled.

## Stubbed

A second spellbook, and replacing a lost one.

`content/spells.yaml` gives its spells no school, so the module names its evocations itself (`wizardUnschooled`). The
spells of the Wizard's list that no content has yet can't be learned.
