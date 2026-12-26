# Pathfinder 2e slice

What the ruleset at [`rulesets/pathfinder-2e-slice/`](../../rulesets/pathfinder-2e-slice/) models and tells
its agents (`pathfinder-2e-slice@0.2.0`). Its behavior set and scenario carry the
ruleset's version. The format is [`format.md`](../format.md).

It is a small encounter slice of Pathfinder Second Edition (Remaster), there to
test that core can model another role-playing game. It is not a way to play
Pathfinder.

**This page and the ruleset's folder are under the ORC License**, not the
repository's MIT license. The [notice](#orc-notice) is below.

## Modules

| Module | Requires | Holds |
|---|---|---|
| `core` | | The grid and its measure, the creature, Hit Points, actions and reaction, the d20 and the degrees of success |
| `conditions` | `core` | Conditions with values, dying and wounded, the recovery check |
| `combat` | `core`, `conditions` | Initiative and turns, movement, weapons and Strikes, Trip, Demoralize, shields, Reactive Strike, damage, and what each creature is told |
| `magic` | `core`, `conditions`, `combat` | Electric Arc, Fear, Heal and the slots they take |

## What it models

- **Turns.** Initiative is a Perception check, and on a tie a creature that is
  not a hero goes first. A turn has three actions, and a creature has one
  reaction, which comes back as its turn starts.
- **Degrees of success.** Every check is a critical success at 10 over the DC
  and a critical failure at 10 under it. A natural 20 makes the degree one
  better, and a natural 1 one worse.
- **Attacks.** The multiple attack penalty (-5 and -10, or -4 and -8 with an
  agile weapon), which counts Trip and leaves reactions alone. A critical hit
  doubles the damage and then adds the deadly die. Range increments,
  backstabber, weakness and resistance, and off-guard from prone and from
  flanking.
- **Movement.** Stride square by square, Step and Stand. Every second diagonal
  of a turn costs 10 feet, and every range and reach is counted the same way
  (the [function](../format.md#functions) `feetBetween`).
- **Other actions.** Trip, which needs a free hand; Demoralize, once against
  each creature; Raise a Shield.
- **Reactions.** Reactive Strike at a creature that moves out of a square in
  reach, shoots, casts or Stands, where a critical hit loses a spell. It hits a
  creature that Stands once it is up, so no longer off-guard. Shield Block.
- **Conditions.** Frightened lowers every check and DC by its value and drops by
  1 at the end of each turn. A hero brought to 0 Hit Points falls prone and
  dying, checks each turn to recover, dies at dying 4, and is wounded once it
  stops dying. Anything else dies at 0.
- **Spells.** Electric Arc at one or two creatures with a basic Reflex save;
  Fear, from two spell slots; Heal with one, two or three actions, from four
  slots of the healing font. A spell lost to a Reactive Strike still spends its
  slot.

## Who knows what

`weapon` and `spell` are [catalogues](../format.md#catalogues), so a creature
knows what each one it has been told of does, and not which others are in the match.
A creature and its effects are private.

A creature is told its own sheet (`known`), its position, Hit Points, actions,
reaction and conditions (`me`), and its spells and slots left (`book`). Of each
creature it can see, its own side's included, it is told what anyone at the
table can see (`contact`, which the kit's [`contacts`](../format.md#patterns)
keeps): side, square, whether it can act, whether it is hurt and whether badly
(at half its Hit Points or fewer), and whether it is prone, frightened, dying or
behind a raised shield. It is told
no other creature's Hit Points, Armor Class, modifiers, weapons, reaction or
whether it has Reactive Strike. A shield holder is told the damage it can block,
and a creature with Reactive Strike is told who drew it.

An engine's [view](../format.md#visibility) follows the same lines: a creature
sees its own numbers, and of those in its line of sight the name, side, square
and conditions, without how often each has been wounded. The view does still
link a creature in sight to its weapons and spells, which `contact` doesn't.

## Behaviors

| Behavior | How it plays |
|---|---|
| `vanguard` | Closes to melee, Strikes, raises its shield rather than swing at -10, casts, and heals whoever is dying or badly hurt. |
| `skirmisher` | Shoots from a distance, Steps out of melee to shoot again, and Demoralizes. It never casts or raises a shield. |

The scenario `roadside` seats a level 1 fighter and cleric (`vanguard`) against
three goblin warriors (`skirmisher`). It ends when one side has no creature able
to act, or in a draw when neither has or after 30 rounds.

## What it leaves out

- Everything but an encounter: exploration, downtime, items, hero points, and
  building a character. A creature is its modifiers; the scenario says how the
  two heroes' were worked out.
- Feats and abilities beyond Reactive Strike, Shield Block and Adapted Cantrip.
  Goblin Warriors lack Goblin Scuttle.
- Skills beyond Athletics and Intimidation; Shove and other actions; Crawl,
  Delay, Ready, Seek and Take Cover.
- A dying creature cannot be attacked, and keeps its place in the initiative
  order.
- A shield takes no damage and never breaks.
- Versatile and the mace's Shove trait; cover; concealment; persistent damage;
  nonlethal and massive damage.
- Fear's fleeing on a critical failure; Heal against undead.
- Areas other than Heal's 30 feet, and creatures larger than one square.
- Demoralize's penalty without a shared language, and its 10-minute immunity is
  for the whole match.
- Slowed, and every condition not listed above.

## ORC Notice

**ORC Notice:** This product is licensed under the ORC License located at the
Library of Congress at TX 9-307-067 and available online at various locations
including paizo.com/orclicense, www.azoralaw.com/orclicense,
www.gencon.com/orclicense and others. All warranties are disclaimed as set
forth therein.

**Attribution:** This product is based on the following Licensed Material:

- Pathfinder Player Core © 2023 Paizo Inc., designed by Logan Bonner, Jason
  Bulmahn, Stephen Radney-MacFarland, and Mark Seifter. Authors: Alexander
  Augunas, Kate Baker, Logan Bonner, Jason Bulmahn, Carlos Cabrera, Calder
  CaDavid, James Case, Eleanor Ferron, Steven Hammond, Joan Hong, Vanessa
  Hoskins, James Jacobs, Jenny Jarzabski, Erik Keith, Dustin Knight, Lyz
  Liddell, Luis Loza, Patchen Mortimer, Dennis Muldoon, Stephen
  Radney-MacFarland, Mikhail Rekun, David N. Ross, Michael Sayre, Mark
  Seifter, Kendra Leigh Speedling, Mark Thompson, Clark Valentine, Andrew
  White, Landon Winkler, and Linda Zayas-Palmer.
- Pathfinder Monster Core © 2024 Paizo Inc. Authors: Alexander Augunas, Dennis
  Baker, Kate Baker, Joshua Birdsong, Joseph Blomquist, Logan Bonner, Jason
  Bulmahn, James Case, John Compton, Paris Crenshaw, Adam Daigle, Darrin
  Drader, Brian Duckwitz, Robert N. Emerson, Scott Fernandez, Eleanor Ferron,
  Leo Glass, Matthew Goodall, BJ Hensley, Thurston Hillman, Vanessa Hoskins,
  James Jacobs, Jenny Jarzabski, Miko Kallio, Jason Keeley, Jeff Lee, Lyz
  Liddell, Luis Loza, Ron Lundeen, Robert G. McCreary, Philippe-Antoine
  Menard, Jacob W. Michaels, Dave Nelson, Jason Nelson, Tim Nightengale,
  Stephen Radney-MacFarland, Mikhail Rekun, Patrick Renie, Alex Riggs, David
  N. Ross, Michael Sayre, Mark Seifter, Chris S. Sims, Amber Stewart, Jeffrey
  Swank, William Thompson, Jason Tondro, Clark Valentine, Landon Winkler,
  Tonya Woldridge, and Linda Zayas-Palmer.

If you use this Licensed Material in your own works, please credit this one as
"bardic-inspiration/core, Pathfinder 2e encounter slice", with the works
above.

**Reserved Material:** Reserved Material elements in this product include all
elements designated as Reserved Material under the ORC License.
