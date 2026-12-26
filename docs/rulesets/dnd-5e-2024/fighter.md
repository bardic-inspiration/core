# Fighter

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/fighter.yaml`](../../../rulesets/dnd-5e-2024/modules/fighter.yaml) is
the Fighter, levels 1 to 20, with the Champion.
[`behaviors/fighter.yaml`](../../../rulesets/dnd-5e-2024/behaviors/fighter.yaml) scores its intents for AI seats, and
the [ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickFighter` is its
[preset](../dnd-5e-2024.md#presets). [`content/fighter.yaml`](../../../rulesets/dnd-5e-2024/content/fighter.yaml)
holds the Dungeoneer's Pack of its starting equipment, which a scenario places as it does a background's gear.

## Creation and levels

`takeClass` asks what the SRD asks: skills, starting equipment, the Fighting Style, weapon masteries, and at later levels
feats. Each level after the first also offers to replace the class's Fighting Style feat (`changeStyle` or `keepStyle`).

At level 1 `quickFighter` takes chain mail, a greatsword, a flail and 8 javelins, the Defense style, two skills and
the masteries of those weapons that the match holds, and asks for the rest.

## In play

| Intent | What it does |
|---|---|
| `fighterSecondWind` | A Bonus Action: 1d10 plus the Fighter level. From level 5 it then moves up to half its Speed without Opportunity Attacks. |
| `actionSurge` | One more action that is not a Magic action, once on a turn. |
| `tacticalMind` | Offered when an ability check fails: 1d10 more, and a Second Wind spent only if that makes it succeed. |
| `indomitable` | Offered when a save fails, a Death Saving Throw included: roll again, with the Fighter level added. |
| `tacticalMaster` | Offered at each attack with a mastered weapon: Push, Sap or Slow in place of its property. |

The rest happens by itself: the critical ranges, Studied Attacks, the move after a Critical Hit, and the Champion's
Survivor. Heroic Warrior gives Heroic Inspiration at the start of each turn without it, since there is no reason to
refuse it.

- **Indomitable on a Death Saving Throw** adds nothing when the new die is a 1, which is two failures.
- **Survivor** gives an 18 or 19 on a Death Saving Throw the 1 Hit Point of a 20. Heroic Rally comes after it at the
  same start of the turn, and applies if the Fighter is Bloodied.
