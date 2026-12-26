# Cleric

Part of [D&D 5e](../dnd-5e-2024.md). [`cleric.yaml`](../../../rulesets/dnd-5e-2024/modules/cleric.yaml) is the
Cleric, levels 1 to 20, with the Life Domain, and
[`behaviors/cleric.yaml`](../../../rulesets/dnd-5e-2024/behaviors/cleric.yaml) scores its intents for AI seats.
Each of its rule units in the [ledger](../dnd-5e-2024.md#coverage-ledger) names its test.

## Creation and levels

- `quickCleric` takes a level in the class and, at level 1, chooses Insight and Medicine, the equipment package, the
  Protector, Guidance, Sacred Flame and Thaumaturgy, and Bless, Cure Wounds, Guiding Bolt and Shield of Faith, where
  the match offers them.
- The equipment package gives the Holy Symbol (an amulet) and the Blanket, Holy Water, Lamp and Robe of a Priest's
  Pack, where the scenario places those items. The rest of the pack is in no catalogue.
- Level 3 gives the Life Domain's features with no question, as it is the one subclass.
- The Life Domain's spells are learned where the match holds them.

## Channel Divinity

`divineSpark`, `clericTurnUndead` and `preserveLife` are Magic actions, each spending a use. A turned creature has one effect
with both conditions, which runs it [from the Cleric](../dnd-5e-2024.md#spells-that-move-creatures) on its turns and
ends on any damage, or when the Cleric is Incapacitated or dies.

`preserveLife` asks for a Bloodied creature and an amount (`restoreLife`) until the points are spent or the Cleric stops
(`stopPreserving`). None regains Hit Points past half its maximum, and what the Cleric gives beyond that is lost, since it
[isn't told](../dnd-5e-2024.md#what-a-creature-is-told) how many it lacks. The report `preserving` says what is left and
who has been given some.

## What the Cleric is asked

| Question | When | Answered with |
|---|---|---|
| Divine Order | Level 1 | `chooseDivineOrder` |
| Blessed Strikes | Level 7 | `chooseBlessedStrikes` |
| Divine Strike | Its weapon hit on its own turn, once a turn | `divineStrike` or `holdReaction` |
| Temporary Hit Points | From level 14, after its cantrip has done damage | `vitality` or `holdReaction` |
| Divine Intervention | After `clericIntervention` | A casting intent, or `holdCasting` |

## Calls the rules make for the player

- Turn Undead takes every Undead not allied to the Cleric, within 30 feet and not behind Total Cover, as the ones of
  its choice.
- Sear Undead is always used.
- Neither Divine Spark nor Turn Undead asks that the Holy Symbol be in hand.
- With Supreme Healing a healing spell's dice are rolled and then counted at their most.

## Not covered

- Prayer of Healing and Power Word Heal restore Hit Points by rules of their own, so Disciple of Life, Blessed Healer
  and Supreme Healing add nothing to them.
- A passive Arcana or Religion score doesn't include the Thaumaturge's bonus.
- AI seats never turn Undead, as a creature is not told what type another is.
