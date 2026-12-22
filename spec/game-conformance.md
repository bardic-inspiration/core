# Conformance tests for the game model

Release: v2.0.0. Plan: [#103](https://github.com/bardic-inspiration/core/issues/103).

Test controls written against the existing engine, before the contract
changes. They distinguish world state from a player's evidence using the
[paired tests](game-ontology.md#paired-tests), and each holds before and after
the change to [format 4](game-contract.md). The [timing
tests](game-ontology.md#timing-tests) describe behavior the existing engine
does not have, so the tasks that build it write them.

## Compare exchanges

Plan: #103. Task: [#104](https://github.com/bardic-inspiration/core/issues/104).

`tests/experience.ts` supplies a test-only `captureDecision(match, behavior?)`
at a pending decision and `firstDifference(left, right)` on arrays of
captured decisions. The latter returns `null` for equality or the first
`{ index, path, left, right }` difference, where `index` is the zero-based
decision and `path` is a list of object keys and array indexes below it.
A missing decision differs at its index with an empty path. Missing fields
differ from present ones. Preserve list order, compare object keys in
UTF-16 order and stop at the first difference.

Capture every data field of the request, whatever fields it has, so the
helper serves the current request and [its
replacement](game-contract.md#driver-requests). For a fixed behavior, also
capture scores and the parameter suggestions for each ranged option in offer
order. Keep functions, the engine's explanation and the authoritative log
outside this comparison. Use identical scripted calls on separate branches
for draws and for invalid submissions. Compare their results or the error
code and message. Never advance a stream as a side effect of inspection.

`tests/experience.test.ts` exercises independent equal runs, changed option
order, a changed bound, a missing prompt, a changed nested identifier and a
changed stream position. Check that the pending decision, log and snapshot
are unchanged by capture. No helper is exported by core.

## Attempted actions

Plan: #103. Task: [#105](https://github.com/bardic-inspiration/core/issues/105).

In `tests/hidden.test.ts`, use the tiny fixture with a hidden integer global
`secret`. Run twice with values 1 and 2. Offer the same two public guesses in
both positions and test the secret only in the effects.

Before choosing, the entire request and fixed scores agree. An invalid index
leaves both snapshots unchanged. Submit guess 1 to both. Charge the same cost
once, record the same chosen parameters, then report success only in the
first run. Require different authoritative results and the declared public
difference.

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
