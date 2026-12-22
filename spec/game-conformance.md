# Conformance tests for the game model

Release: v2.0.0. Plan: [#103](https://github.com/bardic-inspiration/core/issues/103).

Test controls written against the existing engine, before the contract
changes. They distinguish world state from a player's evidence using the
[paired tests](game-ontology.md#paired-tests), and each holds before and after
the change to [format 4](game-contract.md). The [timing
tests](game-ontology.md#timing-tests) describe behavior the existing engine
does not have, so the tasks that build it write them.

## Control and reconstruction

Plan: #103. Task: [#106](https://github.com/bardic-inspiration/core/issues/106).

In `tests/agents.test.ts`, two agents share a seat. Only the familiar sees
a trap. Vary its location. Compare the wizard's requests, then check that
the familiar's requests and the seat union differ. Transfer the familiar
to a second seat by a rule. Its next prompt follows the new binding, and
its evidence stays with it. A public warning explicitly changes the
wizard's evidence without copying the private location.

In `tests/studio.test.ts`, branch at one pending offer with two legal
actions. Choose different indices from the same request with two drivers.
Check the chosen intents and their distinct effects. For each branch,
compare `fold(log)`, driver-free replay and continuation after restoring
the pending snapshot. A draw made before saving must be preserved.
Reproducing either branch must leave the other untouched.
