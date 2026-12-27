# Ranger

Part of [D&D 5e](../dnd-5e-2024.md). [`modules/ranger.yaml`](../../../rulesets/dnd-5e-2024/modules/ranger.yaml) is the
Ranger, levels 1 to 20, with the Hunter.
[`behaviors/ranger.yaml`](../../../rulesets/dnd-5e-2024/behaviors/ranger.yaml) scores its intents for AI seats, and
the [ledger](../dnd-5e-2024.md#coverage-ledger) names the test of each rule it models. `quickRanger` is its
[preset](../dnd-5e-2024.md#presets). [`content/ranger.yaml`](../../../rulesets/dnd-5e-2024/content/ranger.yaml) holds
**Hunter's Mark**, which no other class list has, a Sprig of Mistletoe as a Druidic Focus, and the catalogue
`ranger-supplies` that brings both into a match. A scenario with a Ranger places it, and a `quiver`. A Ranger prepares
any spell in the match whose `classes` has `ranger`.

## Creation and levels

At level 1 `quickRanger` takes three skills, studded leather, a scimitar, shortsword, longbow and 20 arrows, the
masteries of the longbow and shortsword, and Cure Wounds and Ensnaring Strike where the match holds them. The later
choices are asked as they come. At level 2 it chooses a Fighting Style feat or Druidic Warrior, which is offered where
the match holds two Druid cantrips. Those cantrips count as always prepared Ranger spells, and each later level may
change one.

## In play

- **Hunter's Mark** is cast as any spell is, with a slot or one of Favored Enemy's free castings. Its extra Force damage
  is dealt on every attack roll that hits the quarry. Once the quarry has dropped, `rangerMoveMark` moves it.
- **Hunter's Lore** is told to the Ranger alone, in the report `rangerLore`, while the quarry is marked.
- **`rangerTireless`** and **`rangerVeil`** are offered on the Ranger's turn.
- **Hunter's Prey** and **Defensive Tactics** are asked about after each rest, to keep or change.
- **Colossus Slayer** adds its die to the first weapon hit of a turn that it can.
- **Horde Breaker** (`rangerBreak`), **Superior Hunter's Prey** (`rangerSpill`) and **Superior Hunter's Defense**
  (`rangerWard`) are asked about as they come up.

## Where play is simpler than at a table

- Hunter's Mark gives no Advantage on Wisdom (Perception or Survival) checks to find the quarry: a check doesn't say
  what it looks for.
- Horde Breaker isn't offered for a Loading weapon.
- Superior Hunter's Prey is asked about as the attack's own damage lands, before the mark's die is rolled.
