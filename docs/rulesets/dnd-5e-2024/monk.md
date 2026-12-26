# Monk

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/monk.yaml`](../../../rulesets/dnd-5e-2024/modules/monk.yaml) is the Monk,
levels 1 to 20, with the Warrior of the Open Hand. [`tests/dnd-monk.test.ts`](../../../tests/dnd-monk.test.ts) plays
each feature, and [`behaviors/monk.yaml`](../../../rulesets/dnd-5e-2024/behaviors/monk.yaml) scores its intents.
`quickMonk` is its [preset](../dnd-5e-2024.md#presets).

A creature with `monkLevel` has its features. `monkState` tells it what they allow now.

## How features are used

| Feature | As played |
|---|---|
| Martial Arts | Applies unarmed or with Monk weapons only, without armor or Shield. `bonusStrike` spends the Bonus Action on one attack for `punch`, `grapple` or `shove`. The Martial Arts die replaces a weapon's die only where it is larger. |
| Monk's Focus | `flurryOfBlows`, `patientDefense` and `stepOfTheWind` spend a point. With none, Patient Defense is `disengage` paid with the Bonus Action, and Step of the Wind is `windDash`. |
| Deflect Attacks | Asked when a hit lands. Brought to nothing, `monkRedirect` picks whom the force turns on. |
| Slow Fall | Asked as a fall of 10 feet or more begins. |
| Uncanny Metabolism, Perfect Focus | When Initiative is rolled. |
| Stunning Strike | Asked on a hit with a Monk weapon or an Unarmed Strike, once a turn. |
| Empowered Strikes | Each Unarmed Strike asks for Force damage (`monkForce`) or its own. |
| Acrobatic Movement | On its turn it has a Climb Speed equal to its Speed and stands on a liquid's surface, so a wall with no grip and water cost it nothing extra. When the turn ends it falls from a wall with no grip, and is in the water. A wall with a grip still holds it, as it does any climber. |
| Heightened Step of the Wind | `windBring` asks a creature of its side within 5 feet, which then moves with it until the turn ends, with no Opportunity Attacks on it. |
| Self-Restoration | `monkRestore` at the end of its turn. |
| Disciplined Survivor | One reroll of a failed save that had dice. |
| Superior Defense | Asked at the start of its turn. |
| Open Hand Technique | Asked on each Flurry of Blows hit: `openHand`, with `addle`, `push` or `topple`. |
| Fleet Step | After its Bonus Action goes on something else, Step of the Wind is offered again until the turn ends. |
| Quivering Palm | Asked on an Unarmed Strike hit. `quiveringPalm` ends the vibrations in place of an attack, `quiveringStill` harmlessly. |

## Not built

- **Fleet Step's "immediately".** No signal says that a Bonus Action was taken, so Step of the Wind stays open for the rest of the turn.
- **Self-Restoration and food.** `endDay` has no hook that a feature could use to stop the Exhaustion of going unfed.
- **The Explorer's Pack** of the starting equipment is not given: no content has it.
- **Ending Quivering Palm with an action** is the same intent as giving up an attack, which a Monk of that level always has to give with its action.
