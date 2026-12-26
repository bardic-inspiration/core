# Monsters

Part of [D&D 5e](../dnd-5e-2024.md).
[`content/monsters.yaml`](../../../rulesets/dnd-5e-2024/content/monsters.yaml) holds each monster as a `statBlock` of
its published numbers, its attacks and a creature that uses it.
[`modules/monsters.yaml`](../../../rulesets/dnd-5e-2024/modules/monsters.yaml) holds what recurs among monsters, and
[`tests/dnd-monsters.test.ts`](../../../tests/dnd-monsters.test.ts) holds each block's numbers, speeds, immunities,
senses, damage and skills to the SRD's.
[`tests/dnd-monster-parts.test.ts`](../../../tests/dnd-monster-parts.test.ts) holds it to the SRD's traits, actions,
spells and tags: each is there, or is listed with the ledger unit that says why not.

## What a stat block says

| Field | What it does |
|---|---|
| `traits` | `magicResistance`, `invisible` (it has the Invisible condition for good), `undeadFortitude`, `incorporeal`, `earthGlide`, `swarm` (shares spaces and squeezes at no cost), `fireForm` (shares spaces), `bloodiedFury`, `sunlightSensitivity`, `diesOnlyUnregenerated`, `devilsSight` (its Darkvision sees through magical Darkness), `flyby` (flying provokes no Opportunity Attack), `agile` (no movement does), `waterBreathing`, `siege` (double damage to objects), `abductor` (dragging costs no more), `corrodesWeapons`, `corrodesAmmunition`, and `amphibious` (it breathes water, as `waterBreathing` does) |
| `initiative` | Its Initiative modifier, where that is not its Dexterity modifier alone |
| `skillMore` | What a skill's bonus has beside its ability and proficiency, where the published one is not their sum |
| `regenerates`, `regenerationStops` | Hit Points it regains as its turn starts, and the damage types that stop the next one |
| `auras` | [Auras and bursts](#auras-and-bursts) and [actions](#actions-that-call-for-a-save) |
| `legendaryResistance` | Times a day it turns a failed save into a success. It is asked each time |
| `legendaryUses`, `legendary` | [Legendary Actions](#legendary-actions) |
| `lends`, `lendsKnown`, `lentDc`, `lendsAt`, `lendsQuick`, `lendsLegendary`, `lendsBare` | [What it casts with no slot](#what-it-casts) |
| `recharge`, `daily`, `dailyAs` | When each of those is spent |
| `parry` | Its Reaction adds this to its AC against a melee hit while it holds a melee weapon |
| `forms`, `shiftsQuick` | [Shape-Shift](#shape-shift) |
| `charger`, `swimsAt` | It can move up to half its Speed straight toward an enemy it can see, as a Bonus Action. With `swimsAt` it swims up to its Swim Speed, and only from water |
| `teleports` | Feet it teleports, as a Bonus Action, to an unoccupied space it can see. It is spent as its `recharge` of `teleport` says |
| `absorbs`, `immutable` | Damage of these types heals it, and it can't be shape-shifted |
| `swallows`, `swallowDice`, `swallowDie`, `swallowType`, `disgorges`, `swallowBars` | [Swallow](#swallow) |
| `sheds`, `shedsDim`, `snuffs` | The Bright Light it sheds, and the Dim Light beyond. With `snuffs` it puts that out or kindles it as a Bonus Action (`monsterKindle`) |
| `grappleLimbs` | How many creatures its attacks hold at once. Its grapples take no hand |
| `quick` | Dash, Disengage or Hide as a Bonus Action |
| `leaps` | Feet it jumps as a Bonus Action for 10 feet of movement |
| `longLeap`, `highLeap`, `standingLeap` | What its jumps reach, and whether they need no run |
| `holdsBreath` | Seconds it holds its breath. A `waterBreathing` creature holds it out of water |
| `sunburn` | Radiant damage it takes as it starts its turn in sunlight |
| `rampage` | Once it hurts a Bloodied creature: move up to half its Speed and make this attack, as a Bonus Action, as `daily` of `rampage` allows |
| `lairUses`, `lairResistance` | Legendary Action and Legendary Resistance uses more, while the creature's `inLair` is set |
| `swallowsQuick`, `swallowDc`, `digestsAtStart`, `regurgitates`, `regurgitateAt` | [Swallow](#swallow) |

Everything else a stat block says is [`statBlock`'s](../dnd-5e-2024.md#content): speeds, `spiderClimb`, `multiattack`,
`packTactics`, `nimbleEscape`, `amorphous`, saves, skills and damage types.

The `ethereal` trait sees into the Ethereal Plane, and one that has it is seen from the Material Plane while it is on
the Ethereal (`seenAcross`).

## What a hit does

An `attack` says what a hit does beside its damage. `upTo`, `spares` and `sparesTags` limit by size, creature type and
tag which targets it inflicts on, grapples, moves, saps, attaches to or leaves an affliction on, and `only` to the
types listed. `upTo` limits a charge too. With `immunizes`, one that saves is immune to what the attack leaves, from
that monster, for 24 hours.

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
| `holds` | What its grapple does beside: [holds](#what-a-grapple-does) |
| `attaches` | [The monster attaches](#attached) |
| `edgeIf` | Advantage against a creature it holds (`held`), or one short of its maximum (`hurt`) |
| `slays` | A creature it leaves at 0 Hit Points dies |
| `eatsArmor` | Nonmagical armor the target wears loses 1 AC, down to 10 |
| `onlyIn` | It works only in these [forms](#shape-shift) |
| `bloodiedDice` | The attack rolls this many dice while its monster is Bloodied |
| `coversTo` | The largest creature `covers` works on |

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
(`monsterRouse`). `unrested` keeps a Long Rest from restoring Hit Points or Exhaustion, and `shaky` gives Disadvantage
on saves to keep Concentration. A `cursed` one is a curse, which what removes a curse ends, and `withers` takes 3d6 off
the Hit Point maximum every 24 hours, which no Long Rest gives back. An affliction that takes the Bonus Action doesn't
count as one taken.

A spell with `webs` holds what it Restrains by a web, an object with AC 10 and 5 Hit Points that fire harms twice over.
The creature, or one beside it, attacks the web (`monsterSever`), and it is free once the web is destroyed. There is no
check to escape.

## What a grapple does

A `monsterHold` lasts as long as the grapple: a second condition (`also`), no Verbal spells (`hushed`), suffocation
(`chokes`), damage as each of the holder's turns starts, attacks of the holder that miss the held creature (`bars`), and
whether one within 5 feet of the holder can pull it out with an Athletics check (`pullable`, `monsterPry`).

## Attached

A hit with `attaches` puts the monster in the target's space, with Speed 0, and it moves with the target.
`attachedDice` of `attachedDie` damage the target as each of the monster's turns starts, and the monster can't make
that attack meanwhile, unless `onlyAttached`. It comes off on its turn (`monsterDetach`), or by an Athletics check of
the target or one beside it (`monsterPry`). `covers` blinds and chokes the target where the hit had Advantage, and
`onlyAttached` lets it attack that creature alone, with Advantage.

## Corrosion

A nonmagical melee weapon that hurts a `corrodesWeapons` creature takes a cumulative -1, and misses from -5. Ammunition
that hurts a `corrodesAmmunition` one isn't recovered. The GM clears a penalty when Mending is cast.

## Shape-Shift

A stat block's `forms` are [`guise`](../dnd-5e-2024.md#changed-forms) entries. It takes one, or returns to its own
form, as an action, or as a Bonus Action with `shiftsQuick`. An attack with `onlyIn` is offered only in the forms
listed, where `true` is its own.

## Auras and bursts

A `monsterAura` reaches the creatures within `radius` feet: as one of them starts its turn (`at: turnStart`), the
first time each turn the monster enters its space (`enter`), as the monster's turn ends (`turnEnd`) or as it dies
(`death`). It may call for a save, deal damage (`dice` of `die`, plus `flat`), inflict a condition, set them burning,
and make one that saved immune to that monster's for 24 hours (`immunizes`). A monster that can't act has none, but
for the one as it dies. `unmasked` names a spell that hides what does this, while the monster keeps it up.

The damage is rolled once for all an aura or an action takes in, and each saves against it. Cover from where it comes
adds to a Dexterity save. Solid rock, force and what encloses a creature stop it (`flows`), and it stays on its own plane.

## Actions that call for a save

A `monsterAura` with `at: action` is an action of the stat block, or a Bonus Action with `bonus`. It takes in one
creature within `range` feet that the monster sees, a `cone` or a `line`, or else the Emanation of `radius`. `only`
and `spares` limit it by creature type, and `sight`, `foes`, `needs` and `fresh` to those who see the monster, other
sides, those with a condition, and those not still under it. `upTo` limits the size of the one picked, and `sharing`
picks only one in the monster's own space. A failure takes damage, `inflicts`, `leaves`
[afflictions](#afflictions), gains Exhaustion, is pulled, or drops to 0 with `fallsAt` Hit Points or fewer. Where the
block's `multiattack` names the action, it is a part of the Multiattack. `recharge` and `daily` of the stat block spend
it by its id.

A failure may also take a second type of damage (`moreDice`), which with `feeds` lowers the maximum and heals the
monster by as much; lower the maximum by the first (`saps`); be Grappled (`grapples`, `holds`), as many at once as
`limbs` allows; or be sent away until the monster's next turn (`banishes`). `sphere` takes in every creature within that
many feet of the one picked, so the point of a Sphere is a creature.

## What it casts

A breath weapon, a web or a spell is a `spell` entry the stat block lends
([how](../dnd-5e-2024.md#how-a-class-or-a-stat-block-lends-a-spell)), so it is offered among the creature's castings. `lends` names spells of
the same file, and `lendsKnown` ids of spells the creature `knows`. One in `recharge` is spent once cast until a d6 at the
start of the monster's turn reaches its number, or it rests. One in `daily` has that many uses until a Long Rest, and
`dailyAs` has several spells draw on one, as Divine Aid does. A spell is cast at its own level, or at the one `lendsAt`
gives, with no Material component. One in `lendsBare` takes no component at all, one in `lendsQuick` is a Bonus Action,
and one in `lendsLegendary` is cast by a Legendary Action alone. A spell the block's `multiattack` names takes the place
of an attack. A reaction spell it lends answers on that spell's trigger. A stat block that restricts
a spell has an entry of its own for it, as an Imp's Invisibility on itself alone is.

## Legendary Actions

As another creature's turn ends, a monster with uses left is asked for one `legendaryAction` or none. It may first move up
to half its Speed (`moves`) or teleport up to `teleports` feet, then makes one attack (`attack`) or one casting (`casts`). One with `again: false` isn't
offered again until the monster's next turn, when all its uses return. One with `does` uses that action on one
creature, at no other cost, and the action is offered no other way.

## Swallow

A monster with `swallowDice` may, as an action or with `swallowsQuick` a Bonus Action, swallow a creature it grapples
that is no larger than `swallows`, one at a time. With `swallowDc` the creature may avoid it by a Dexterity save. The
swallowed creature is no longer Grappled, is Blinded and Restrained, moves with the monster, and takes nothing from
attacks or damage that isn't the monster's. It takes the damage as each of the monster's turns ends, or starts with
`digestsAtStart`; with `disgorges`, once, at the end of the monster's next turn, and comes out Prone beside it. If the
monster dies it is freed, Prone. With `regurgitates`, a monster that takes `regurgitateAt` damage from inside in one
turn makes a Constitution save against that DC as the turn ends, or it is freed too. The monster can't use
`swallowBars` meanwhile.

## Also

A turn that an `incorporeal` creature ends inside an object costs it 1d10 Force damage.

A `berserk` creature that starts a turn Bloodied rolls a d6, and on a 6 attacks the nearest creature it sees or hears
on each of its turns (`runAmok`), until it starts one Bloodied no longer. No shipped stat block has the trait.

## What is left out

The ledger's `stubbed` and `excluded` monster units, each with its reason.

- Scrying is the GM's to rule for any caster, so a stat block's uses a day of it aren't counted.
- A Vampire Spawn doesn't bite a willing creature, a Gold Dragon doesn't choose where a banished creature returns, and
  leaving a dead swallower takes no movement.
