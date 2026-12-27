# Sorcerer

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/sorcerer.yaml`](../../../rulesets/dnd-5e-2024/modules/sorcerer.yaml) is
the Sorcerer, levels 1 to 20, with the Draconic Sorcery subclass.
[`behaviors/sorcerer.yaml`](../../../rulesets/dnd-5e-2024/behaviors/sorcerer.yaml) scores its intents for AI seats,
and the [ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickSorcerer` is its
[preset](../dnd-5e-2024.md#presets).

## Creation and levels

`quickSorcerer` takes Arcana and Persuasion, a Spear, two Daggers, a focus and 28 GP, and fire for its Elemental
Affinity. Its Metamagic is Quickened and Empowered Spell, then Twinned and Heightened, then Careful and Seeking.

## Sorcery Points

They are the uses of the feature `sorceryPoints`, as many as the Sorcerer's level from level 2. `convertSlot` and
`convertPact` use up a slot for points with no action, offered only while some are spent. `createSlot` makes one with a
Bonus Action, which lasts until a Long Rest. Sorcerous Restoration is asked when a Short Rest ends.

## Metamagic

`metamagic` picks an option, and `transmute` picks Transmuted Spell with its damage type. The next spell it applies to
pays for it and uses it. One it does nothing for keeps it, unpaid, and `dropMetamagic` takes it back. Nothing else
spends the points a picked option is waiting on. An option for a
Reaction is picked on the Sorcerer's own turn. Careful and Heightened Spell then ask whom. Empowered Spell is asked when
damage is rolled, and rolls the lowest dice again, as many as the Sorcerer says. Seeking Spell is asked when a spell
attack misses. Both go beside another option.

Sorcery Incarnate allows two options a spell while Innate Sorcery is on; once it ends, only the first picked applies. Arcane Apotheosis pays for the dearest option
of the first payment on each of the Sorcerer's turns.

## Draconic Sorcery

Draconic Spells are always prepared, those of them the match's catalogue holds. Elemental Affinity adds Charisma to
the first damage roll of each casting of its type. `unbindDragon` has the next Summon Dragon take no Concentration and
last a minute. Dragon Companion's casting with no slot is lent as `dragonCompanion`. From level 18 no Summon Dragon it
casts needs the Material component.
