# Testing

Test-driven development is **required**: write a failing test before the code
that makes it pass. This is the stack-agnostic contract; the runner, the
layout, and the commands come from the stack ([`AGENTS.md`](../AGENTS.md)
"Commands").

With an agent writing the code, the failing test is the one claim of "done"
it can't talk its way past.

## Core workflow

- **Red → Green → Refactor**, per behavior, not per module. Write the smallest
  failing test that encodes one acceptance criterion, make it pass with
  minimal code, then refactor with the test as a safety net.
- **Acceptance criteria are the pre-written failing tests.** If a criterion
  can't become a test, it isn't specific enough — raise it on the issue.
- **Bug fixes ship with a regression test** that fails before the fix.

## Organization

- **Vitest**, in a `tests/` tree: `tests/<area>.test.ts`, one file per
  ruleset or area of core. Shared helpers are in `tests/helpers.ts`; test-only
  rulesets (such as the tick fixture) are in `tests/fixtures/`.
- The shipped rulesets under `rulesets/` are test data too. `npm run check`
  compiles every one, loads every map and scenario, plays every scenario, and
  compares play with the recorded matches in `data/` before the tests run
  ([`scripts/check.ts`](../scripts/check.ts)).
- A golden hash or a recorded match is never updated to hide a disclosure:
  regenerate one only for a change in play that was meant.
- Test names state the behavior: "returns an empty list when the input is
  empty", not "test_parse_2".
- Shared test data lives in one fixtures directory. For each surface, provide
  a **minimal**, a **typical**, and a **maxed-out** case.

## Deterministic, always

- No wall-clock time, unseeded randomness, live network, or dependence on
  test order. Inject a clock, seed the random source, stub the network.
- Rule tests that need specific die outcomes supply `{ rolls }` to `Match` or
  `fork` ([`api.md`](api.md) "Roll overrides") rather than searching for a seed.
- To check which intents, procedures, reactions, and branches a ruleset's tests
  exercise, pass a shared `createCoverage(registry)` tracker via `{ coverage }`
  to `Match`, `playMatch`, or `replay` and inspect `tracker.report().uncovered`
  ([`api.md`](api.md) "Rule coverage").
- A flaky test is a defect to fix, not a reason to re-run CI until it passes.

## Reconstruction

A match must be the same however it is rebuilt.
[`tests/reconstruct.ts`](../tests/reconstruct.ts) is a test-only helper;
core exports none of it. `reconstruct(registry, scenario, seed, options?)`
plays one match live, then restores it at decisions through a JSON round
trip, forks it at them with the original choices, and replays its log, and
throws at the first way that differs in the log, the state, every agent's
evidence, the outcome, the ends in order, what each decision offered, or the
rule error that stopped it. It is meant for any scenario, a shipped one
included: `options.pick` chooses, `limit` bounds a long match, and `points`
bounds how many decisions are rebuilt, so the cost stays small.
[`tests/reconstruction.test.ts`](../tests/reconstruction.test.ts) points it
at a showdown, a nested rescue, a failed check, and every shipped scenario.

## Paired runs

To check that a hidden fact stays hidden, play two matches that differ only
in that fact and compare what each decision gives its driver.
[`tests/experience.ts`](../tests/experience.ts) is the test-only helper;
core exports none of it.

- `captureDecision(match, behavior?)` copies the pending decision: every
  data field of the request, plus, for a behavior, its score for each option
  and its values for each ranged one. It changes nothing in the match, its
  log, or the seat's next draw.
- `firstDifference(left, right)` compares two lists of captured decisions
  and returns `null`, or the first `{ index, path, left, right }`: the
  zero-based decision, and the object keys and list indexes below it. The
  path is empty when one run has no such decision. Lists compare in order,
  and object keys in UTF-16 order whatever order they were written in.
- The request's functions, `explain()`, and the log are left out. Compare
  draws and refused submissions by making the same calls on a branch
  restored from each run's snapshot, so the runs themselves are untouched.
- Assert on the full log or state that the secret really differs. Otherwise
  two equal captures prove nothing.
- An option is permission to try, so an attempt that a secret defeats is
  still on offer and still costs what it costs. The control in
  [`tests/hidden.test.ts`](../tests/hidden.test.ts) guesses a hidden number:
  the offer, the scores, a refused index, the logged choice, and the charge
  are the same whatever the number is, and only the declared public answer
  differs. It tests the secret in the effects, never in a gate or a domain,
  where a candidate that reads it is left out
  ([`decisions.md`](decisions.md) "Ask").
- Every comparison starts at setup and runs through the next decision after the
  same play: the request with its options (counts, order, bound values), the
  bundled behavior's scores and chosen parameters, and what a bad submission is
  told. A run's log, a gap in event numbers or a raw state hash is not what a
  player is given, and a player-facing error never carries more than the public
  index or bound. Before the rules reveal something, everything is equal; at the
  reveal, assert the exact permitted difference (a hit versus a miss), and
  compare each continuation to its own expected evidence.
- Include a control in which the rules deliberately reveal the secret, and
  assert the pair catches it at the reveal and not before. A runtime that hides
  everything fails that case.
- [`tests/battleship.test.ts`](../tests/battleship.test.ts) is the worked
  example. A shot at a square that holds a ship and one that holds none (the
  two positions differ only in the other fleet's placement) give the shooter the
  same request, ordered targets and scores before the shot, and differ at the
  reveal by the one `hit` field. A shot that strikes a different ship without
  sinking it, with the same play after, gives the shooter equal requests
  through the next prompt and every one after, while the logs tell the ships
  apart (use hits that sink nothing, so no other report distinguishes them). The
  match ends with the shot that tells the last square of a fleet, in every
  placement. The controls report the ship, a count that moves only on a hit, and
  a sunk ship, and are caught at the report. A shot at a square already tried
  or off the board makes no attempt and spends nothing.
  [`tests/spell-pair.test.ts`](../tests/spell-pair.test.ts) casts a charm at a
  disguised dragon and at a humanoid who saves, in a whole match: the offer,
  the slot spent, the die rolled, the report and the next request are the same,
  and the log names the immunity and the save.
- [`tests/stolen-sword.test.ts`](../tests/stolen-sword.test.ts) plays a theft
  in a test-only ruleset and varies one thing at a time: the world (a sale the
  guard is not told of), the event (a taking nobody sees), the observation
  (a distraction for the guard alone), the memory (a forgotten identification)
  and the choice (two drivers, one request). Each has a control that shows the
  change differs, in the log or in what the guard is given. Testimony is gated on
  recall and holds for every driver: offered after the identification, not after
  forgetting it, offered again once restored, with one transfer and one sighting
  in the log. Two forks from one decision, one correcting what the guard recalls,
  keep their own evidence and replay to their own logs.
  [`tests/familiar.test.ts`](../tests/familiar.test.ts) shares a seat between a
  wizard and a familiar: the wizard's requests are equal whether the familiar saw
  a trap or nothing, and whichever route it saw, until a warning tells it there
  is one, and the control that puts the route in the warning is caught there. A
  familiar moved to another seat takes its evidence, and the wizard is given
  nothing. A cautious and an aggressive scout forked from one decision are
  given the same evidence and offers and choose differently, and each branch
  replays without a behavior set.

## Tests that guard invariants

Every invariant in [`architecture.md`](architecture.md) "Invariants" that a machine can check has a
test or lint rule that fails when it breaks. Name the invariant's ID in it
(`INV-2`), so a failure points straight at the rule, and `grep INV-2` finds
everything that enforces it.

Lessons that carry across projects:

- **Reproducibility tests** compare two *independent* runs that share no state
  (a fresh process, or a reset module cache), and compare the **raw output
  bytes** — never a re-serialization of parsed objects, which can hide drift
  such as key order.
- **Boundary rules** (module A never imports module B) belong in lint, where
  they fail at the cheapest step.
- **Identity tests** ("these two entry points call the *same* function")
  assert the reference itself, not merely equal output.

## Checking by hand

If a change alters how a match plays, watch one — `npm run play -- <ruleset>
<scenario> <seed>` prints its event log ([`AGENTS.md`](../AGENTS.md)
"Commands") — and say in the PR's Testing section what you looked at. Passing
tests don't show that a match still plays sensibly.

## Quality bar to merge

- `check` is green, which means the full suite is. No skipped tests, unless
  marked with a reason in the code and justified in the PR.
- New behavior ships with its tests, in the same PR.
