# Monsters

Part of [D&D 5e](../dnd-5e-2024.md).

[`content/monsters.yaml`](../../../rulesets/dnd-5e-2024/content/monsters.yaml) holds each monster as a `statBlock` of
its published numbers, its attacks and a creature that uses it.
[`modules/monsters.yaml`](../../../rulesets/dnd-5e-2024/modules/monsters.yaml) holds what recurs among monsters, and
[`tests/dnd-monsters.test.ts`](../../../tests/dnd-monsters.test.ts) holds each block's numbers to the SRD's.

## What a stat block says

| Field | What it does |
|---|---|
| `traits` | `magicResistance`, `undeadFortitude`, `incorporeal`, `earthGlide`, `swarm`, `fireForm` (shares spaces), `bloodiedFury`, `sunlightSensitivity`, `diesOnlyUnregenerated`, and `amphibious`, which nothing reads yet |
| `initiative` | Its Initiative modifier, where that is not its Dexterity modifier alone |
| `regenerates`, `regenerationStops` | Hit Points it regains as its turn starts, and the damage types that stop the next one |
| `auras` | [Auras and bursts](#auras-and-bursts) |
| `legendaryResistance` | Times a day it turns a failed save into a success. It is asked each time |
| `legendaryUses`, `legendary` | [Legendary Actions](#legendary-actions) |
| `lends`, `lendsKnown`, `lentAt`, `lentDc`, `lentAttack` | [What it casts with no slot](#what-it-casts) |
| `recharge`, `daily`, `dailyAs` | When each of those is spent |
| `charger` | It can move up to half its Speed straight toward an enemy it can see, as a Bonus Action |
| `sheds`, `shedsDim` | The Bright Light it sheds, and the Dim Light beyond |
| `grappleLimbs` | How many creatures its attacks hold at once. Its grapples take no hand |

Everything else a stat block says is [`statBlock`'s](../../format.md): speeds, `spiderClimb`, `multiattack`,
`packTactics`, `nimbleEscape`, saves, skills and damage types.

## What a hit does

An `attack` says what a hit does beside its damage. `upTo`, `spares` and `sparesTags` limit the first four.

| Field | On a hit |
|---|---|
| `inflicts`, `inflictsEnds` | The target has the condition |
| `saveDc`, `save` | The target saves first, and `inflicts` waits on a failure |
| `grapples` | The target is Grappled, with this escape DC |
| `pushes` | It is pushed that many feet straight away |
| `drains` | Its Hit Point maximum drops by the damage it took |
| `ignites` | It starts burning |
| `chargeFeet`, `chargeDice`, `chargeDie`, `chargeProne` | After that many feet walked straight and closer to the target, more damage and Prone |
| `bloodiedDice` | The attack rolls this many dice while its monster is Bloodied |

## Auras and bursts

A `monsterAura` reaches the creatures within `radius` feet: as one of them starts its turn (`at: turnStart`), as the
monster's turn ends (`turnEnd`) or as it dies (`death`). It may call for a save, deal damage, inflict a condition,
set them burning, and make one that saved immune to that monster's (`immunizes`). A monster that can't act has none.

## What it casts

A breath weapon, a web or a spell is a `spell` entry the stat block lends
([how](../dnd-5e-2024.md#how-a-class-or-a-stat-block-lends-a-spell)), so it is offered among the creature's castings. `lends` names spells of
the same file, and `lendsKnown` ids of spells the creature `knows`. One in `recharge` is spent once cast until a d6 at the
start of the monster's turn reaches its number, or it rests. One in `daily` has that many uses until a Long Rest, and
`dailyAs` has several spells draw on one, as Divine Aid does.

## Legendary Actions

As another creature's turn ends, a monster with uses left is asked for one `legendaryAction` or none. It may first move up
to half its Speed (`moves`), then makes one attack (`attack`) or one casting (`casts`). One with `again: false` isn't
offered again until the monster's next turn, when all its uses return.

## Not built

The ledger's `unbuilt` monster units. Three stat blocks fall short of the SRD's:

- The Adult Black Dragon has no Spellcasting and no Frightful Presence, since no module has built Acid Arrow, Fear or
  Vitriolic Sphere. Its Cloud of Insects doesn't give Disadvantage on Concentration.
- A Giant Spider's Web can be escaped but not destroyed.
- A Swarm regains no Hit Points, but can gain Temporary Hit Points.
