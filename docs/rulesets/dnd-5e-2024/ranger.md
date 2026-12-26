# Ranger

Part of [D&D 5e](../dnd-5e-2024.md). The Ranger of SRD 5.2.1, levels 1 to 20, with the Hunter, its one subclass, which
every Ranger of level 3 or more is. It is [`ranger.yaml`](../../../rulesets/dnd-5e-2024/modules/ranger.yaml), tested in
[`dnd-ranger.test.ts`](../../../tests/dnd-ranger.test.ts).

[`content/ranger.yaml`](../../../rulesets/dnd-5e-2024/content/ranger.yaml) holds **Hunter's Mark**, which no other class
list has, a Sprig of Mistletoe as a Druidic Focus, and the catalogue `ranger-supplies` that brings both into a match. A
scenario with a Ranger places it, and a `quiver`. The rest of the Ranger's list is the spells' own places' work: a Ranger
prepares whatever in the match lists `ranger`.

## Building one

`quickRanger` takes three skills, studded leather, a scimitar, shortsword, longbow and 20 arrows, the masteries of the
longbow and shortsword, and Cure Wounds and Ensnaring Strike where the match holds them. The later choices are asked as
they come. At level 2 it chooses a Fighting Style feat or Druidic Warrior, which is offered where the match holds two
Druid cantrips. Those cantrips count as always prepared Ranger spells, and each later level may change one.

## In play

- **Hunter's Mark** is cast as any spell is, with a slot or one of Favored Enemy's free castings. Its extra Force damage
  is dealt on every attack roll that hits the quarry. Once the quarry has dropped, `rangerMoveMark` moves it.
- **Hunter's Lore** is told to the Ranger alone, in the report `rangerLore`, while the quarry is marked.
- **`rangerTireless`** and **`rangerVeil`** are offered on the Ranger's turn.
- **Hunter's Prey** and **Defensive Tactics** are asked about after each rest, to keep or change.
- **Colossus Slayer** adds its die to the first weapon hit of a turn that it can.
- **Horde Breaker** (`rangerBreak`), **Superior Hunter's Prey** (`rangerSpill`) and **Superior Hunter's Defense**
  (`rangerWard`) are asked about as they come up.

## Simpler than at a table

- Hunter's Mark gives no Advantage on Wisdom (Perception or Survival) checks to find the quarry: a check doesn't say
  what it looks for.
- Horde Breaker and Superior Hunter's Prey offer only creatures of another side. Horde Breaker isn't offered for a
  Loading weapon.
- Superior Hunter's Prey is asked about as the attack's own damage lands, before the mark's die is rolled.
