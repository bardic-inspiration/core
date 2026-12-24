# The 5e slice

What the shipped ruleset at [`rulesets/dnd-5e-2024-slice/`](../../rulesets/dnd-5e-2024-slice/) models and tells its
agents (`dnd-5e-2024-slice@0.7.0`, with the `second-wind`
extension at `0.2.0`). Its behavior set, maps and scenarios carry the ruleset's
version. The format is [`format.md`](../format.md).

Every creature decides on what it has been told. A
`creature` is a private kind. `weapon` and `spell` are public kinds with
every field public, the catalogue each creature can read, and which of them
a creature wields or knows is its own `known` report, offered in the order
the catalogue was made. `terrain` is a public layer, so every offer and
score asks the map about steps (`neighbors`, `cellAt`) and sight
(`lineOfSight`). A `target` is a `string` parameter offered as a
[contact](../format.md#attempts), found in the effects with `targets(target)`. A
creature knows:

- **Itself**, from `known` (told before play, and again only when a referee
  has changed it: its side, speed, hit point maximum, reach, whether it has
  Nimble Escape, the ids of its weapons and spells, and its own key) and `me` (its position, hit points, budgets,
  Armor Class, conditions, spell slots, and whether it could ward). `me` is
  told again when its turn comes, after each thing it does (an intent ends
  by telling its actor), and before a reaction is asked of it, so that no
  offer is made on a position the rules have since changed. What a referee
  changes while a creature is deciding, it learns at the next of these, so
  the offer it is deciding on still starts from its old position.
- **Whom it can see**, from `contact`: one for each creature in line of
  sight that is not defeated, itself included, keyed by the creature's id
  (what shows from outside: its side, position, hit points, whether it is
  prone, paralyzed, shielded, marked or able). It is told when the creature
  comes into sight and again only when something it says has changed. The
  `sees` relation, which only the rules read, says whose contacts a creature
  holds now. A creature out of sight is withdrawn at the next telling. What was last seen is recalled, and
  forgotten when the creature is seen defeated or its last place is reached
  with nothing there. A defeat out of sight leaves the memory as it was. With
  no enemy in sight a behavior makes for where it last saw one, and with none
  in mind for the middle of the map. The two spellcasters keep their distance
  from where they last saw one instead, and a skirmisher down to half its hit
  points stays where it is.
- **What it has seen at work**, from `resist`: a damage type a creature it
  hurt took half of, told to the one that dealt the damage. A target's
  resistances, its slots and whether it could ward are never told, so a
  behavior values a fire spell against a creature that resists fire only
  once it has seen the damage halved, and values darts without knowing
  whether the target could ward.
- **What a reaction is about**, from a report told for that decision alone
  and then withdrawn: `leaving` (the key of the creature it can see leaving
  its reach, before it is asked for an Opportunity Attack), `incoming` (the
  attack roll that hit, or 0 for darts, before it is asked for a ward) and
  `casting` (the key of the caster and the level of the spell, before it is
  asked for a Counterspell). A Counterspell is itself a spell, so the
  creatures it can be answered by are told and asked in the same way, and a
  restore at any of these decisions continues the same way.
- **Returned values** carry a number that is still being resolved.
  `wound.incoming` returns the `amount` that a resistance halves, and
  `spell.cast` returns whether it was `countered`, which the `counterspell`
  intent returns when its saving throw fails. The `harm` procedure says who
  dealt the damage, so that it can tell them of a resistance.

The `second-wind` extension adds a `wind` report, how many it has left, told
at the start of each of the creature's turns and after it uses one. The
scenario's round limit is labelled `at: round` and the flow evaluates it at
the top of each round. The match ends when no enemy is left standing, once
the action that defeated it has settled. A creature a referee authors
mid-play is told what it knows of itself before it is first asked anything,
and takes its turn from the next round.
