# Monsters

Part of [D&D 5e](../dnd-5e-2024.md).

[`content/monsters.yaml`](../../../rulesets/dnd-5e-2024/content/monsters.yaml) holds each monster as a `statBlock` of
its published numbers, its attacks and a creature that uses it.
[`modules/monsters.yaml`](../../../rulesets/dnd-5e-2024/modules/monsters.yaml) holds what recurs among monsters, and
[`tests/dnd-monsters.test.ts`](../../../tests/dnd-monsters.test.ts) holds each block's numbers to the SRD's.

## What a stat block says

| Field | What it does |
|---|---|
| `traits` | `magicResistance`, `undeadFortitude`, `incorporeal`, `earthGlide`, `swarm`, `fireForm` (shares spaces), `bloodiedFury`, `sunlightSensitivity`, `diesOnlyUnregenerated`, `flyby` (flying provokes no Opportunity Attack), `agile` (no movement does), and `amphibious`, which nothing reads yet |
| `initiative` | Its Initiative modifier, where that is not its Dexterity modifier alone |
| `regenerates`, `regenerationStops` | Hit Points it regains as its turn starts, and the damage types that stop the next one |
| `auras` | [Auras and bursts](#auras-and-bursts) and [actions](#actions-that-call-for-a-save) |
| `legendaryResistance` | Times a day it turns a failed save into a success. It is asked each time |
| `legendaryUses`, `legendary` | [Legendary Actions](#legendary-actions) |
| `lends`, `lendsKnown`, `lentDc`, `lendsAt` | [What it casts with no slot](#what-it-casts) |
| `recharge`, `daily`, `dailyAs` | When each of those is spent |
| `parry` | Its Reaction adds this to its AC against a melee hit while it holds a melee weapon |
| `forms`, `shiftsQuick` | [Shape-Shift](#shape-shift) |
| `charger` | It can move up to half its Speed straight toward an enemy it can see, as a Bonus Action |
| `teleports` | Feet it teleports, as a Bonus Action, to an unoccupied space it can see. It is spent as its `recharge` of `teleport` says |
| `absorbs`, `immutable` | Damage of these types heals it, and it can't be shape-shifted |
| `swallows`, `swallowDice`, `swallowDie`, `swallowType`, `disgorges`, `swallowBars` | [Swallow](#swallow) |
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
| `pushes`, `pulls` | It is moved that many feet straight away from the monster, or toward it |
| `drains` | Its Hit Point maximum drops by the damage it took |
| `ignites` | It starts burning |
| `saps` | It has Disadvantage on its next attack roll before the end of its next turn |
| `chargeFeet`, `chargeDice`, `chargeDie`, `chargeProne` | After that many feet walked straight and closer to the target, more damage and Prone |
| `leaves` | [Afflictions](#afflictions), which wait on `saveDc` too |
| `onlyIn` | It works only in these [forms](#shape-shift) |
| `bloodiedDice` | The attack rolls this many dice while its monster is Bloodied |

## Afflictions

A `monsterAffliction` is what a hit leaves until its `ends` or `lasts`: a condition (and nothing where the target is
immune to it), no regaining of Hit Points (`noHealing`), no Reactions or Bonus Action, feet off its Speed, moving or
acting but not both (`oneDeed`), or a wound. A wound takes Hit Points as its bearer's turn starts, isn't given to one
that has one, and is closed by time, by a spell that restores Hit Points, or by a Medicine check of the bearer or of
one within 5 feet, as an action (`monsterStanch`).

An affliction may also halve its Speed or make it 0, leave an action or a Bonus Action but not both (`eitherAct`), cut
its AC, give Disadvantage on Strength-based D20 Tests, take a die off its damage or off its checks and attacks, or give a
second condition (`also`). With `repeats` it is saved against as each of the bearer's turns ends, and `worse` is what
takes its place on a failure. `endsOnDamage` and `shaken` end it on damage, or by an action of one within 5 feet
(`monsterRouse`).

## Shape-Shift

A stat block's `forms` are [`guise`](../dnd-5e-2024.md#changed-forms) entries. It takes one, or returns to its own
form, as an action, or as a Bonus Action with `shiftsQuick`. An attack with `onlyIn` is offered only in the forms
listed, where `true` is its own.

## Auras and bursts

A `monsterAura` reaches the creatures within `radius` feet: as one of them starts its turn (`at: turnStart`), as the
monster's turn ends (`turnEnd`) or as it dies (`death`). It may call for a save, deal damage, inflict a condition,
set them burning, and make one that saved immune to that monster's (`immunizes`). A monster that can't act has none.

## Actions that call for a save

A `monsterAura` with `at: action` is an action of the stat block, or a Bonus Action with `bonus`. It takes in one
creature within `range` feet that the monster sees, a `cone` or a `line`, or else the Emanation of `radius`. `only` and
`spares` limit it by creature type, and `sight`, `foes`, `needs` and `fresh` to those who see the monster, other sides,
those with a condition, and those not still under it. A failure takes damage, `inflicts`, `leaves`
[afflictions](#afflictions), gains Exhaustion, is pulled, or drops to 0 with `fallsAt` Hit Points or fewer. With
`multiattack` it costs the Magic action no second time: the action gives those attacks beside it. `recharge` and `daily`
of the stat block spend it by its id.

## What it casts

A breath weapon, a web or a spell is a `spell` entry the stat block lends
([how](../dnd-5e-2024.md#how-a-class-or-a-stat-block-lends-a-spell)), so it is offered among the creature's castings. `lends` names spells of
the same file, and `lendsKnown` ids of spells the creature `knows`. One in `recharge` is spent once cast until a d6 at the
start of the monster's turn reaches its number, or it rests. One in `daily` has that many uses until a Long Rest, and
`dailyAs` has several spells draw on one, as Divine Aid does. A spell is cast at its own level, or at the one `lendsAt`
gives, with no Material component. A reaction spell it lends answers on that spell's trigger. A stat block that restricts
a spell has an entry of its own for it, as an Imp's Invisibility on itself alone is.

## Legendary Actions

As another creature's turn ends, a monster with uses left is asked for one `legendaryAction` or none. It may first move up
to half its Speed (`moves`), then makes one attack (`attack`) or one casting (`casts`). One with `again: false` isn't
offered again until the monster's next turn, when all its uses return.

## Swallow

A monster with `swallowDice` may, as an action, swallow a creature it grapples that is no larger than `swallows`, one at a
time. The swallowed creature is no longer Grappled, is Blinded and Restrained, moves with the monster, and takes nothing
from attacks or damage that isn't the monster's. It takes the damage as each of the monster's turns ends; with
`disgorges`, once, at the end of the monster's next turn, and comes out Prone beside it. If the monster dies it is freed,
Prone. The monster can't use `swallowBars` meanwhile.

## Not built

The ledger's `unbuilt` monster units. Beside them:

- The Adult Black Dragon has no Spellcasting and no Frightful Presence, since no module has built Acid Arrow, Fear or
  Vitriolic Sphere. Its Cloud of Insects doesn't give Disadvantage on Concentration.
- A Giant Spider's Web can be escaped but not destroyed.
