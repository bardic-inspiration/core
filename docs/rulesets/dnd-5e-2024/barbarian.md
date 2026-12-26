# Barbarian

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/barbarian.yaml`](../../../rulesets/dnd-5e-2024/modules/barbarian.yaml)
is the Barbarian, levels 1 to 20, with the Path of the Berserker.
[`behaviors/barbarian.yaml`](../../../rulesets/dnd-5e-2024/behaviors/barbarian.yaml) scores its intents for AI seats,
and the [ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickBarbarian` is its
[preset](../dnd-5e-2024.md#presets).

## Creation and levels

- `quickBarbarian` takes a level in the class and, at level 1, chooses Athletics and Perception, the Greataxe and four
  Handaxes, and masters both.
- The equipment package gives the bedroll, rope, tinderbox and flask of oil of an Explorer's Pack, where a catalogue in
  the match offers them. The rest of the pack is not given.
- Level 3 gives the Berserker's features with no question, as it is the one subclass.
- Primal Champion raises Strength and Constitution as the level is taken.

## Rage

A Rage is an effect on the Barbarian that ends with its next turn, or with 10 minutes. Extending it carries the effect on
a turn: an attack roll against an enemy does, and so does a saving throw it forces one to make. `keepRaging`, a Bonus
Action, is offered only on a turn the Rage would otherwise end with. While Heavy armor is worn a Rage does nothing.

From level 15 it needs no extending, and only Unconsciousness ends it early.

## What the Barbarian is asked

| Question | When | Answered with |
|---|---|---|
| Strength after all | Before an attack that would use another ability, as with a Finesse weapon, while raging or still able to attack recklessly | `strongly` or `holdReaction` |
| Reckless Attack | Before its first attack roll on its turn | `recklessly` or `holdReaction` |
| Brutal Strike | After Reckless Attack, a Strength attack roll on its turn with no Disadvantage, once a turn | `brutally` or `holdReaction` |
| The effect | The Brutal Strike hit and the target still stands | `brutalStrike`, or `holdReaction` for none |
| Primal Knowledge | A raging check with one of its skills, where Strength is the worse score | `primally` or `holdReaction` |
| Persistent Rage | Initiative is rolled, with uses of Rage spent | `rekindle` or `holdReaction` |
| Retaliation | A creature it sees, within 5 feet, has damaged it | `retaliate`, `retaliateUnarmed` or `holdReaction` |

## Calls the rules make for the player

- Primal Knowledge uses Strength unasked where its modifier is as high as the check's own ability's.
- Relentless Rage rolls its save unasked: there is nothing to gain by giving it up.
- Intimidating Presence takes every creature not allied to the Barbarian, in reach of the Emanation and not behind Total
  Cover, as the ones of its choice.
- Using Intimidating Presence again spends the use of Rage that restores it.
