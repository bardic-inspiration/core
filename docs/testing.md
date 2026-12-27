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
  compares play with the recorded matches in `data/`, beside the tests
  ([`scripts/check.ts`](../scripts/check.ts)).
- A golden hash or a recorded match is never updated to hide a disclosure:
  regenerate one only for a change in play that was meant.
- Test names state the behavior: "returns an empty list when the input is
  empty", not "test_parse_2".
- Shared test data lives in one fixtures directory. For each surface, provide
  a **minimal**, a **typical**, and a **maxed-out** case.

## What a run costs

Playing matches takes most of the time, and loading and compiling the big
rulesets most of the rest. GitHub splits a run into
[shares](ci.md#shares). Five things keep a run short, and
[`vitest.config.ts`](../vitest.config.ts) sets the last four:

- **A ruleset is loaded through [`src/load.ts`](../src/load.ts).**
  `loadRuleset` and `readContent` compile and load each one once in a worker and
  share it, so its cost doesn't grow with the number of test files. What is
  shared is read, never changed: the ruleset's document is frozen, and a test
  that needs other rules compiles its own (`compileWith`, or `withModule` in
  [`tests/dnd-table.ts`](../tests/dnd-table.ts)).
- **Test files that run in one worker share their modules.** A file must
  leave nothing behind that another could notice: no global, no changed
  prototype. A file that replaces a module, a global or the clock with `vi` is
  found by its text and runs in a worker of its own.
- **Long files start first.** A run can't be shorter than its longest
  file. Split a file that takes more than about a minute into files that run
  side by side, as the `determinism-*.test.ts` files do with the cases in
  [`tests/determinism.ts`](../tests/determinism.ts), and give the long ones
  their seconds in [`tests/sequencer.ts`](../tests/sequencer.ts), which orders
  them and weighs the shares by them.
- **A file that starts threads or processes of its own** (`node`, `batch`,
  `batch-stats`) runs after the rest, one at a time: beside a worker on every
  core it is starved, and its cases take several times as long.
- **The tests use every core**, so on a machine with four, four workers hold
  what one does. One 5e ruleset takes about 90 MB, and
  [`tests/heap.ts`](../tests/heap.ts) keeps a worker's garbage to half of what
  it has in use. A file that compiles its own rulesets lets each go when it is
  done with it.

A case that needs a match another case of its file has played can read that
one. A case that compares two plays of a seed plays it again.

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

## Random matches of 5e

`npm run wild` plays 300 random matches of 5e by [`tests/dnd-wild.ts`](../tests/dnd-wild.ts), and exits 1 if one threw.
It takes some forty minutes on four cores, so it is run by hand: before a release, and after a change to how 5e's turns, forms
or lasting effects work. `npm run wild -- --from 17 --matches 1 --watch` plays one of them again and prints each choice.

- **Who plays:** a character of each class in turn, at levels 1, 5, 11 and 20, a mage with 14 random spells and three
  feats, each stat block in turn, two monsters and a hero, with random magic items on three of them. Their seats choose
  at random, and the GM now and then lets time or a rest go by.
- **What it looks for:** each intent on offer is also tried on a copy of the match, up to four times. A choice that stops
  the match is a fault, and so is a creature that is asked a hundred times in a row with no turn to end. A choice after
  which only its cost has changed is printed at the end, as an offer that did nothing.
- **What it lets do nothing:** the list below.

[`tests/dnd-ended.ts`](../tests/dnd-ended.ts) looks for what is left on offer after something has ended. It uses a spell,
an item, a stat block or a class's features, ends it in every way that something ends (time, its caster, Dispel Magic,
Banishment, death, an Antimagic Field, another form, being dropped), and takes whatever is still offered. `npm run ended`
does so with every spell, item and stat block and each class at level 20, in some five minutes on four cores, and exits 1
where it finds a fault. Run it after a change to a module that others of 5e build on, such as `combat`, `magic`, `gear`
or `lasting`, and with a new class or batch of spells, items or monsters. `npm run ended -- flame-blade` does one.
`check` holds a share to it (`tests/dnd-ended-*.test.ts`): each that was once at fault, one of each kind, and a part of
each class.

**What they let by, and why:**

| Let by | Why |
|---|---|
| Shaking a sleeper awake, binding a creature, commanding a Reaction, compelling a direction | Whether it can work isn't told, or may have changed since. |
| A breath, a charge, the attack of Conjure Fey's spirit, Detect Magic's look for auras, Mage Hand | They may find nobody, or nothing. |
| Holding an item out, using a tool | The other may refuse, and the GM says what comes of a tool. |
| A Celestial steed's touch | The edge of an Antimagic Field isn't told. |
| Water Walk's dip where there is no liquid | A fault left as it is: it does nothing and costs nothing. |
| Escaping, bursting or undoing a bond after what made it is gone | The bond is still there. |
| Casting a spell again, dismissing it, or finishing a long casting | The spell is still known. |
| Attacking with, drawing, stowing or binding with a magic thing in an Antimagic Field | It is still a weapon or a chain. |
| What is on offer straight after a referee's ruling at a creature's own turn | It learns of it at the next thing it does. A throw there is still a fault. |
| The fourth choice and on of one intent at one decision | Time. The first three of each are tried. |

The names are in `VAIN` and `STAYS` in the two files.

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
  which do not compile when they read one
  ([`decisions.md`](decisions.md) "Ask").
- Run both with the same rules, public setup, observer and behavior, and the
  same choices and seat draws up to the first difference the rules allow.
- Compare everything the observer is given, in order, from setup through the
  next decision after the same play: whether a prompt comes at all and whether
  the match ends; the reports and recall, with their keys, which are the
  identities the observer recognizes; the options, with their count, order,
  entity ids, and range minima, maxima and steps; the bundled behavior's
  scores and chosen values; and what a refused submission is told. A run's log,
  a gap in event numbers, an id allocation counter, a random stream position or
  a raw state hash is not what a player is given, and a player-facing error
  never carries more than the public index or bound.
- Before the rules reveal something, everything is equal. At the reveal, assert
  the exact permitted difference (a hit versus a miss). Where what was told
  stays equal, go on comparing through the next decision; where it differs,
  compare each continuation to its own expected evidence.
- Apply the pair to a closed game and to one with a referee alike: a referee's
  privileged view is never what a driver is given.
- Include a control in which the rules deliberately reveal the secret, and
  assert the pair catches it at the reveal and not before. A runtime that hides
  everything fails that case.

The pairs that ship:

| Test | What differs | What the observer is given |
|---|---|---|
| [`battleship.test.ts`](../tests/battleship.test.ts) | A ship under the square or none; one ship under it or another, sinking neither; a second hit that sinks a ship or strikes another | The same ordered targets, scores and refusals before the shot, and one `hit` field at it; nothing that tells the ships apart, through every later request. At the hit that sinks a ship, its squares, told to the shooter alone. Controls: a report naming the ship, a count that moves only on a hit. |
| [`spell-pair.test.ts`](../tests/spell-pair.test.ts) | A charm at a disguised dragon, or at a humanoid who saves | The same offer, slot spent, die rolled, report and next request; the log names the immunity and the save. |
| [`pathfinder.test.ts`](../tests/pathfinder.test.ts) | A foe's Hit Points, its Reactive Strike, its shield's Hardness; a reaction spent or kept | Equal requests and scores. Control: where the foe stands. |
| [`junkyard-pair.test.ts`](../tests/junkyard-pair.test.ts) | A rival machine's brain | Equal requests for the other seat; the brain's own seat is told it, which is the control. |
| [`stolen-sword.test.ts`](../tests/stolen-sword.test.ts) | Each row of the [six distinctions](architecture.md#fact-event-observation-memory-inference-choice) alone, and testimony gated on recall | What the guard is given changes only where its row says; two forks keep their own evidence. |
| [`familiar.test.ts`](../tests/familiar.test.ts) | A trap the familiar sees or none, and its route; a change of seat; two scouts' behaviors | The wizard's requests are equal until a warning; evidence moves with the familiar ([Who is behind a seat](decisions.md#who-is-behind-a-seat)). |
| [`recognition.test.ts`](../tests/recognition.test.ts) | One masked stranger or two | The same, until a report reuses a key. |
| [`public-kinds.test.ts`](../tests/public-kinds.test.ts) "ids that core assigns to a public entity" | A hidden creature made or not | The next public entity's id and place in its list are the same. |
| [`catalogue.test.ts`](../tests/catalogue.test.ts), [`dnd-told.test.ts`](../tests/dnd-told.test.ts) "what an unseen enemy carries" | What an enemy nobody has seen use it carries, knows or can turn into | The same request, scores, views and explanations, until a report names the entry. |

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

## Evaluating the language

The rules language makes two predictions, and a third check makes sure a
person can follow the result:

1. **Composing.** As authors try unfamiliar genres, more of their mechanics
   should be expressed by what core already has.
2. **Authoring.** An AI author should need fewer corrections to get unseen
   rules right than with general-purpose tools.
3. **Reading.** A human reader should be able to say, from the declarations
   alone, who learns what and when.

These are evaluations, not tests. They are **not part of the release gate**:
`npm run check` does not run them, and a release does not wait on them
([`ci.md`](ci.md)). A round is recorded as agent-kit's
[`evaluate`](https://github.com/bardic-inspiration/agent-kit/blob/main/skills/evaluate/SKILL.md)
skill says under "Record", with fixtures from `rulesets/` and `data/`, and
determinism and Node–browser parity measured where the target claims them.
Here the measuring script and its results JSON are committed, and the next
round is compared with them. This section says only what is specific to the
language.

Two rules hold for all three:

- **Compiling is not evidence of authoring success.** A ruleset that compiles
  and loads can still play wrongly. Only a passing behavioral test counts.
- **Report only what was measured.** A cell with no measurement says
  `not measured`, not an estimate.

### 1. Composing rules across genres

You need Node 22.6 or later, the repository installed (`npm install`), and
about an afternoon.

1. Pick the set of mechanics to sort: the rulesets under `rulesets/`, or
   unfamiliar rule text. Write down the commit you start from
   (`git rev-parse --short HEAD`).
2. Split each into **mechanics**: the entries of its `ruleset.yaml`. Count
   these kinds of entry: kinds, and each kind's fields, derived values and
   checks; relations; signals; reactions; reports; procedures; intents.
   Count what is written in the file and what compiles from it, so a kit
   pattern's output is counted once, under the pattern.
3. Sort every mechanic into exactly one bucket:

   | Bucket | A mechanic goes here when |
   |---|---|
   | **Declared** | The ruleset wrote it, in the declarations core already has. |
   | **Composed** | A kit pattern (`uses:`) produced it. |
   | **By hand** | The ruleset wrote it out, and it has the shape of a kit pattern's output, because the pattern could not serve. Name the pattern and why. |
   | **Core change** | The language could not say it, and core had to change first. Name the change (the PR) and the ruleset that needed it. |

   A mechanic that is game-specific runtime code is not a bucket: it breaks
   `INV-1` ([`architecture.md`](architecture.md) "Invariants"), so it is a
   failure, not a count.
4. Record one row per ruleset, and one for the set:

   | Ruleset @ version | Declared | Composed | By hand | Core change | Total |
   |---|---|---|---|---|---|
   | example@0.1.0 | 40 | 6 | 2 | 1 | 49 |

   (A row of invented numbers, to show the layout. The measured rows are
   below.)
5. Compare successive sets of similarly varied mechanics by the fraction
   expressed **without a new primitive**: everything except the core-change
   bucket. Report the fraction with the by-hand count beside it, because a
   mechanic written out by hand is a pattern that did not fit.
6. Save the counts as JSON from a script in the repo, with the date and
   commit, so the next round can rerun it.

#### Worked example: the shipped rulesets

Counted by [`scripts/count-mechanics.ts`](../scripts/count-mechanics.ts) on
2026-12-26, for the ruleset versions in the table. Run it with
`node --experimental-strip-types --no-warnings scripts/count-mechanics.ts`.

How it counts:

- **Written** is the number of entries of the kinds in step 2 in the
  ruleset's own `ruleset.yaml` and modules. Extensions, behavior sets, maps,
  content and scenarios are not counted, and neither are globals.
- **Composed** is the compiled count (standard kit, no extensions) minus the
  written count, for each kind of entry.
- **By hand** is a short list in the script: the written entries that spell
  out what a pattern emits, each named. It is a judgement from reading the
  files, not a computation, and the list is there to be disputed. Those
  entries are taken out of Declared.
- **Core change** cannot be counted from a ruleset's files. It is named
  below, not counted.

| Ruleset @ version | Declared | Composed | By hand | Total |
|---|---|---|---|---|
| battleship@0.3.0 | 15 | 0 | 0 | 15 |
| checkers@0.5.0 | 9 | 12 | 0 | 21 |
| chess@0.1.2 | 17 | 12 | 0 | 29 |
| dnd-5e-2024@0.22.0 | 5103 | 24 | 0 | 5127 |
| gin-rummy@0.1.2 | 35 | 5 | 0 | 40 |
| holdem@0.7.0 | 8 | 40 | 0 | 48 |
| international-draughts@0.1.2 | 10 | 12 | 0 | 22 |
| junkyard@0.5.2 | 62 | 11 | 2 | 75 |
| pathfinder-2e-slice@0.2.0 | 115 | 14 | 0 | 129 |
| seven-card-stud@0.2.0 | 17 | 45 | 0 | 62 |
| spades@0.2.0 | 29 | 5 | 0 | 34 |
| **All eleven** | **5420** | **180** | **2** | **5602** |
| **All but 5e** | **317** | **156** | **2** | **475** |

What the table does and does not say:

- Ten of the eleven use the kit. Outside 5e the patterns made 156 of 475
  mechanics (33%). The patterns were drawn from these rulesets, so this
  measures what they share, not what the kit gives a game it has not seen.
- 5e is 92% of the mechanics counted, and nearly all of it is declared: a class
  feature, a spell with a rule of its own or a monster's action is written once,
  for one game. Read the other ten apart from it.
- The junkyard writes its slots by hand (`mounts` and the check on it). The
  `slots` pattern makes a relation, and an agent cannot read one
  ([`format.md`](format.md) "Patterns").
- By hand counts only what an existing pattern could have made. The Pathfinder
  slice and 5e both write lasting effects and damage in a shape that no
  pattern makes, and those count as declared.
- One core change is named: public kinds, which Checkers needed (every piece
  is public, and an offer reads the board directly; #137). No other core change
  has been audited, so no fraction "without a new primitive" is claimed.
- These rulesets are the baseline. The next round selects a disjoint set,
  counts it the same way, and compares.

### 2. An AI author on unseen rules

1. **Choose the cases.** Each is a short rule text for a mechanic or a game
   the author has not seen, such as one no shipped ruleset has. Write each
   case's **behavioral tests** from the rule text first, before choosing any
   example.
2. **Keep the tests independent of the examples.** The examples an author is
   given are shipped rulesets and scenarios that are not the case. The tests
   use other starting positions, other `{ rolls }` and other seeds
   ([Deterministic, always](#deterministic-always)), and at least one test
   per rule that no example exercises. Where what an observer learns matters,
   the tests are [paired runs](#paired-runs). Keep the test files outside
   the author's working copy and out of every message to it.
3. **Fix the conditions.** Per case, the same rule text, the same examples,
   the same time limit and the same number of feedback rounds for every
   arm. An arm is one tool: core, or a comparable general-purpose one. Start
   each author in a fresh session.
4. **Run.** The author submits. A harness runs the tests and replies with the
   failing test's name and message only. The repository has no harness yet:
   the first round writes one, a script that runs a case's tests against a
   submission and prints only that. The author may revise, until a test
   run passes or the feedback budget or time is spent.
5. **Count**, for each case and arm:

   | Count | Meaning |
   |---|---|
   | **First-pass success** | The first submission passes every behavioral test, before any feedback. |
   | **Corrections to pass** | Submissions made after feedback, up to the first that passes. Each counts 1, however much it changed. Note whether each followed a compile error or a failing test. |
   | **Unsolved** | The budget ended with a test still failing. |
   | **Wrong play that compiles** | A submission that compiled and loaded, and failed a test. Count these among the corrections and among the unsolved, so a reader sees how many were wrong while looking right. |

   | Case | Arm | First pass | Corrections | Unsolved | Compiled but wrong |
   |---|---|---|---|---|---|
   | example-case | core | no | 2 | no | 2 |

   (A row of invented numbers, to show the layout. No arm has been run.)
6. **Test outcomes and what each observer learns**: a case passes only if
   its tests on results *and* its paired tests on what each seat is given
   pass.
7. Report each count with its case count, and what a count of one case can
   say, which is little. Save the submissions, the test results and the
   counts. They are the baseline.

### 3. A human reader checking a result

1. Play a match and keep its log from the reader
   (`npm run play -- <ruleset> <scenario> <seed>` prints it). Give the reader
   the ruleset's declarations and the scenario, and from the log only the
   choices and the dice: the intent and parameters of each `intent` entry, and
   the values of each `roll` entry.
2. Ask, for each decision in turn: what the acting seat is offered, what each
   other seat is told, and what changes. The reader writes this down before
   seeing the trace.
3. Show the reader the log, the trace of that play. The same choices give
   the same log again through [`replay`](api.md#replay-and-forks).
4. Compare each prediction with the trace, decision by decision, and record a
   row for every difference:

   | Decision | Seat | Predicted | Trace | Kind |
   |---|---|---|---|---|
   | 3 | blue | offered `fire` at 36 squares | offered 35 squares | offer |

   (A row of invented values, to show the layout. No reader has been run.)
5. **Keep every disagreement, including when the final position matches.** A
   reader who reaches the right position by a wrong path has misread the
   rules, and the table is where that shows. Tally by kind (offer, report,
   state, end, roll use) and by who it was about.
6. Report the number of decisions compared and the number that agreed, with
   the disagreements listed in full, not a single score.

### Open experiments

The language experiments still open, in one place. Each says what a round
would settle. A round is recorded as above, and none of them gates a release.

| Experiment | What a round would settle |
|---|---|
| **Composing, next round.** Select a larger set of rulesets disjoint from those counted, count it the way the worked example does, and compare ([above](#worked-example-the-shipped-rulesets)). | Whether the fraction expressed without a new primitive holds on unfamiliar genres; whether the kit's patterns serve them or only the rulesets they were drawn from; whether the junkyard's by-hand count (the `slots` pattern makes a relation, which an agent cannot read) is one case or a rule. |
| **Composing, the core-change bucket.** Audit every core change since format 4 for the ruleset that needed it. The worked example names only public kinds. | Whether the bucket can be counted, and with it a fraction "without a new primitive", which the example does not claim. |
| **Authoring.** Run each arm on cases with independent tests ([2](#2-an-ai-author-on-unseen-rules)); no arm has been run. | Whether an AI author needs fewer corrections with core than with a general-purpose tool, and how often a ruleset compiles and still plays wrongly. |
| **Reading.** Run a reader through a trace ([3](#3-a-human-reader-checking-a-result)); no reader has been run. | Whether a person can say from the declarations alone who learns what and when, and which kinds of difference (offer, report, state, end, roll use) they miss. |

## Checking by hand

If a change alters how a match plays, watch one — `npm run play -- <ruleset>
<scenario> <seed>` prints its event log ([`AGENTS.md`](../AGENTS.md)
"Commands") — and say in the PR's Testing section what you looked at. Passing
tests don't show that a match still plays sensibly.

## Quality bar to merge

- `check` is green, which means the full suite is. No skipped tests, unless
  marked with a reason in the code and justified in the PR.
- New behavior ships with its tests, in the same PR.
