# Warlock

Part of [D&D 5e](../dnd-5e-2024.md). `modules/warlock.yaml`: levels 1 to 20 with the Fiend Patron, from pages 70 to 76 of
the SRD. `content/warlock.yaml` has its starting items and the stat blocks of the Pact of the Chain's special forms, and
`warlock-supplies` brings them into a match. Its tests are [`dnd-warlock.test.ts`](../../../tests/dnd-warlock.test.ts).

## Building one

The class is [built as any other](../dnd-5e-2024.md#writing-a-class). `quickFiend` takes a level with its choices made.
An invocation is an entry of `invocations`. One taken more than once names what it was taken for, as
`agonizingBlast:eldritch-blast` or `lessonsOfTheFirstOnes:alert`. On each level after the first, one that no other asks for
may be replaced. Its Origin feat goes with a replaced Lessons of the First Ones, but not what the feat granted once.

## Spells

Pact Magic is `pactLevel`. Each of these is [lent](../dnd-5e-2024.md#how-a-class-or-a-stat-block-lends-a-spell), so it is
offered beside the creature's own spells with no slot: an at-will invocation, Gift of the Depths' Water Breathing, Contact
Patron, each Mystic Arcanum, and Find Familiar for the Pact of the Chain. A spell the match's content doesn't have is not
offered and not prepared.

Pact of the Tome's three cantrips and two Rituals are a source of their own, `warlockTome`, chosen again at a Short or Long
Rest, when the book is conjured anew.

## Features in play

| Feature | How it is played |
|---|---|
| Magical Cunning | `magicalCunning`, with no enemy in sight, while it has the use left and a slot spent (`cunning`). The minute it takes is not counted. |
| Pact of the Blade | `conjurePact` bonds a Melee weapon, a magic one only where the Warlock holds it; one not already in hand needs a free hand, which a conjured weapon it replaces leaves. `pactDamageType` sets what it deals until changed. The bond ends on another use and on death. |
| Eldritch Smite, Lifedrinker, Repelling Blast, Hurl Through Hell | Asked on a hit. Each is not asked about a target the hit drops. One hurled is Incapacitated and goes nowhere until it is back. |
| Pact of the Chain | `pactStrike` gives up an attack for the familiar's, with its Reaction. `commandFamiliar` is Quick Attack. A special form's attacks are made only this way. A Pseudodragon's Sting poisons for an hour, and puts to sleep one who fails by 5 or more. |
| Gaze of Two Minds | `gazeConnect` connects and holds. `gazeOrigin` casts from the other's space. The special senses borrowed are the other's own, never what it borrows in turn. |
| Gift of the Protectors | `writeName` takes an action beside the Warlock, who allows it. `eraseName` takes an action. |
| Dark One's Own Luck | Asked when a check or save against a number has failed. |
| Fiendish Resilience | Asked after a rest. |

## What is left out

- A bond doesn't end for a weapon left more than 5 feet away for a minute.
- `eraseName` doesn't ask that the Warlock touch the page.
- A familiar's Invisibility, Shape-Shift, Scare and Heart Sight are not among its actions.
