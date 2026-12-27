# Spec: breaking changes

What core changes now that a document, log or snapshot of the last release need not keep working. Each section is one change. The last three are built only after an [evaluation](#evaluations) and the owner's word.

Line numbers are of `af177c6`.

## Format 5

Plan: #464, task #474.

**What.** The format number is 5. The sections below change what a document may say and what a log and a snapshot hold, so core refuses the older ones by name instead of misreading them.

Why 5, and once: [`docs/workflow.md`](../docs/workflow.md#versioned-surfaces) raises the number in the PR that breaks the format. Every section here builds on one integration branch, so the first raises it for all. The call was the spec author's; the alternative, staying at 4, is what the last build chose.

**Shape.**

- `FORMAT_VERSION` in `src/format.ts` is `5`.
- Every shipped document says `format: 5`: the 164 under `rulesets/`, `kit/patterns.yaml`, and the 13 format 4 fixtures under `tests/fixtures/`.
- A format 4 document is refused with `format` ("expected format 5, received format 4"), and a format 4 log and snapshot with `diverged`, as [older inputs](../docs/format.md#older-inputs) are today.
- The recorded matches are regenerated, because the seed entry holds the format.

**Not changing.** How an older input is refused. The format 3 fixtures. Each ruleset's `version`. Why: a ruleset's version covers its own declarations, and a new stamp changes none. Core's own version, which a release sets.

**Makes false.**

- [`docs/format.md`](../docs/format.md): every "format 4", and "a minor core version adds keys to format 4 without changing its number".
- [`docs/api.md`](../docs/api.md#snapshots): "`format` is not `4`".
- [`SPEC.md`](../SPEC.md): "Every example is written in format 4."

## One key for scores

Plan: #464, task #475.

**What.** A behavior scores its intents under `intents` and nowhere else. `scores` took an expression for each intent; `intents` takes the same and [terms](../docs/format.md#considerations) as well, so an author had two keys for one thing and a rule that an intent may not be under both.

**Shape.**

- The behavior set schema has no `scores`. A behavior that gives it is refused as any unknown key is.
- `BehaviorDoc` in `src/format.ts` has no `scores`.
- The 104 shipped and fixture entries under `scores` move to `intents`, unchanged.
- An issue with such an expression is at `behaviors.<name>.intents.<intent>`.

**Not changing.** What a behavior compiles to, how an option is scored, and how a behavior inherits. No match plays differently.

**Makes false.**

- [`docs/format.md`](../docs/format.md#behaviors): "`intents` says the same as `scores` … One behavior scores an intent under one of the two, not both", "Its `intents`, `scores` and `chooseParam` replace the parent's by name", and each example that says `scores:`.

## Faults refused

Plan: #464, task #476.

**What.** Three faults that load and then play wrongly are refused, as `INV-2` asks.

**Shape.**

- **A score that is not a finite number** stops the match with a `RuleError` (`invalid-value`) naming `behaviors.<name>.intents.<intent>` and the value. An expression score is held to what a [term](../docs/format.md#considerations) already is. The bundled strategy no longer leaves such an option out, or counts every option as equal when none has a number.

  Why infinity too: the terms refuse it, and no shipped behavior scores one. The call was the spec author's.
- **A range's `step`.** Written as a number, a `step` of 0 or less, or a fraction on an `int`, is refused at compile time with `invalid` at `intents.<intent>.params.<param>.range.step`. Worked out in play, the same fault stops the match with `invalid-value`.

  A range with `min > max` still offers nothing, without error. Why: that is how a ruleset says there is nothing to choose, such as a raise with no chips.
- **A cell layer named `levels` in a vertical space** is refused at compile time with `invalid` at `space.layers.levels`. In a vertical space `levels` in a legend entry is always [how high the symbol reaches](../docs/format.md#maps).

**Not changing.** A flat space may have a layer named `levels`. A range's `min` and `max`.

**Makes false.**

- [`docs/format.md`](../docs/format.md#behaviors): "an option whose score is not a number is left out, and when no score is a number every option counts as equal."
- [`docs/decisions.md`](../docs/decisions.md): a candidate whose range has "`step <= 0`, or (for `int`) a non-whole … `step`, is omitted."
- [`docs/format.md`](../docs/format.md#maps): "Where the ruleset declares a layer named `levels`, the key is that layer, and a symbol fills one cell."

## No link twice

Plan: #464, task #477.

**What.** Nothing makes a link that exists. Two exceptions made one twice so that an older scenario and an older log kept their meaning; format 5 refuses both inputs.

**Shape.**

- A scenario's `links` are joined whatever its shape: a repeat is one link.
- `match.author` writes nothing for a `link` that exists, in a replay as in play.

**Not changing.** The `link` effect, content that gives a link twice, and an export that gives one twice, which is still refused.

**Makes false.**

- [`docs/format.md`](../docs/format.md#scenarios): "The one exception is a scenario with no `build`, no `slots` and no entity placed `from` content, whose own `links` are made as written, a repeat included."

## One call explains a choice

Plan: #464, task #478.

**What.** An engine asks what a behavior makes of the pending decision with `match.explainChoice(behavior)`. It gives each option's score and the values chosen for its ranges, with what they were worked out from.

**Shape.** `Match` has no `scores` and no `chooseParams`.

Why not keep them for an agent that is not deciding: options exist only for the pending decision, so the `seat` and `agent` arguments named what the match already knows. The call was the spec author's.

**Not changing.** `match.explainChoice` and `ChoiceExplanation`. What a driver calls on a request: `scoreRequest`, `chooseRequestValues`, `requestPrecedents`.

**Makes false.**

- [`docs/api.md`](../docs/api.md): the row for `match.scores(behavior, seat, options, agent?)` and `match.chooseParams(behavior, seat, option, agent?)`, and "A behavior's scores are `match.scores` and `match.chooseParams`".
- [`docs/format.md`](../docs/format.md): "`Match.scores(behavior, seat, options, agent?)` and `Match.chooseParams` work a behavior out on the deciding agent's evidence", and the two places that name the three as an engine's.
- [`docs/migration.md`](../docs/migration.md): "`match.scores` remains, and `match.chooseParams` is new".

## Leftovers

Plan: #464, task #479.

**What.** Three things that exist only because something older did.

**Shape.**

- **An explanation has no `hidden`.** `GateResult.result` is `'pass' | 'fail' | 'error'`, and `DomainTrace` has no `hidden`. No offer that compiles reads what its agent was not told, so nothing gave either. If one ever did, the explanation reports `error` with the message.
- **`SeatRequest.game` is always there:** `{}` when the ruleset has no public global.
- **The kit has no `slots` pattern.** No shipped ruleset uses it. `src/kit.ts` is regenerated.

**Not changing.** The guard that refuses a hidden read, in play and in an agent's view. Why: it is what holds `INV-6` if the compiler lets one through; only its unreachable result leaves the types. The call was the spec author's. The kit's `check` and `duration`, each of which has one user.

**Makes false.**

- [`docs/api.md`](../docs/api.md): "The types also allow `hidden`, which no offer that compiles gives."
- [`docs/format.md`](../docs/format.md): `game` — "the key is absent when the ruleset declares no public global."
- [`docs/format.md`](../docs/format.md#patterns): the `slots` row. The `repetition` row also leaves out checkers, which uses it.

## The ground by row

Plan: #464, task #480.

**What.** A match holds what it has written to the map by row, so a write copies one row and not every cell written so far. Writing a very large area no longer takes time that rises with the square of its size.

**Shape.**

```ts
// State
ground: Record<string, Record<string, Record<string, Value>>>;
//             row            column          layer
```

- A row's name is `"y"` in a flat space and `"y,z"` in a vertical one. A column's is `"x"`.
- A row with nothing written is absent, and so is a cell.
- A write to a cell copies the map of rows and that row. The cost of one write is bounded by the rows written and the cells written in its row.

**Not changing.** The `ground` log entry, so no log changes. `scenario.mapAt(state)`, the way an engine reads the ground. That a write that changes nothing is not an event, and that answers are kept for as long as the ground stands.

**Makes false.**

- [`docs/architecture.md`](../docs/architecture.md): "a ground write copies the index of every cell written so far. The last makes the time of a very large area, thousands of cells, rise with the square of its size." It also cites `tests/proportional.test.ts` for counting ground writes, which that file doesn't do.
- [`docs/host.md`](../docs/host.md): "`cellAt(c)`: O(1) lookup in `state.ground`", if the wording implies one map.

## A report that says nothing new

Plan: #464, task #481.

**What.** Telling an agent what it already holds and recalls writes nothing. Every other write that changes nothing is already left out; a report was the exception, so a ruleset tested for a change itself and named each field a third time to do it.

**Shape.**

- An `observe` is written only when applying it would change `state.experience`. That is when the agent holds no report at `(report, key)`, or one with other `fields` or another `subject`, or, for a type it recalls, when what it recalls there differs or is [edited](../docs/format.md#recall).
- The kit's `contacts` pattern has no `same`. It tells `who` of each `c` it knows of whenever it is called.
- The rules that test a report's fields against recall only to avoid telling it twice lose the test: five in `dnd-5e-2024` and one in `pathfinder-2e-slice`. Removing them changes no recorded match.
- The recorded matches are regenerated once, for the change in core.

**Not changing.** A report told after a `withdraw` is written, since the agent holds none. `withdraw` and `memory` entries. A rule that tests whether anything was told yet.

A ruleset that means two tellings as two events gives each its own key, or withdraws the first.

**Makes false.**

- [`docs/format.md`](../docs/format.md#reports): "Delivering a value again is a new entry."
- [`docs/format.md`](../docs/format.md#patterns): the `same` row and its example line, and "the rules tell what has changed from what was last told."

## Evaluations

Two changes are measured before they are built. Each evaluation builds its section below as a [spike](../docs/workflow.md#spikes), scores it against the goals here with the `evaluate` skill, and posts the round on its issue: #483 and #484. A goal marked ★ is one a script measures, and the round keeps the script.

The owner then keeps or drops each change in #485, whichever way its goals fall. A dropped section is deleted from this file. The thresholds were the spec author's call.

Measure on one machine, each time against the commit the spike branches from, in alternating runs, and report the median of five.

### Evaluating conditions before choices

The target is [Conditions before choices](#conditions-before-choices) with [5e's groups and gates](#5es-groups-and-gates), in a spike.

- ★ **Time.** Over seeds 1 to 10 of `mage-duel`, `pack-ambush` and `gatehouse`, the time of a match falls by 15% or more in at least two, and rises in none by more than 5%.
- ★ **Same play.** Each of the 720 recorded matches has the log it had, entry for entry, apart from the ruleset version in its seed entry.
- ★ **No new stop.** No recorded match, and no match of a ten-minute `npm run wild`, stops with an error it did not stop with before.
- ★ **Less to write.** Of the 59 choice lists in `dnd-5e-2024` that start with a condition giving an empty list, count those that no longer need it. Half or more.
- **Explained.** `match.explain()` says why an intent that a group or an early gate stopped is not offered.

The round also reports what the early gates give without groups, and groups without early gates.

### Evaluating changed fields

The target is [Only the changed fields of a report](#only-the-changed-fields-of-a-report), in a spike.

- ★ **Size.** Over seeds 1 to 10 of the seven `dnd-5e-2024` scenarios, the logs as canonical JSON are 15% smaller or more in total, and no ruleset's recorded matches have larger logs.
- ★ **Same state.** For each of the 720 recorded matches, folding the log gives the state it gave before, and the log replays.
- ★ **Time.** No scenario's matches are more than 5% slower.
- ★ **Readers.** Each place in `src/`, `scripts/` and `tests/` that reads an `observe` entry's `fields` is listed, with whether it had to change.
- **Read alone.** The round says what a reader of a log without core must now do to know what an agent held at an entry, and what it costs.

## Only the changed fields of a report

Plan: #464, task #486, after [its evaluation](#evaluating-changed-fields).

**What.** An `observe` entry holds the fields that differ from what the agent holds, not every field. A 5e creature's report of itself has 54 fields and is told again after each thing it does, mostly to say that one changed.

**Shape.**

- When the agent holds a report at `(report, key)` with the same `subject`, the entry's `fields` has only those whose value differs from the held one, compared as canonical JSON. It may be `{}`, when only what is recalled changes.
- Otherwise it has every field, as now.
- Folding lays an entry's `fields` over those held at its key. What is recalled is the result.
- `subject` and `recall: false` are on every entry of a type that has them.

**Not changing.** When an `observe` is written. `state.experience`, `match.experience`, and what a request holds: a driver never sees an entry. `INV-4`: the log folds to the state and replays entry for entry.

**Makes false.**

- [`docs/format.md`](../docs/format.md#the-log): "An `observe` also has `fields`", read as all of them.

## Conditions before choices

Plan: #464, task #487, after [its evaluation](#evaluating-conditions-before-choices).

**What.** Core checks what it can about an intent before it lists the intent's choices, and a ruleset can give several intents one condition. A 5e turn offers 259 intents, of which a few percent have a legal option, and listing the choices of the rest is about a third of a match. Authors now start a choice list with a condition that empties it; this says the same where it belongs.

**Shape.**

*Early gates.* The gates of an intent that come before its first gate to read a param with `in` or `contact` are its early gates. For each offered intent they are evaluated once, in order, before any choice list. If one fails, the intent offers nothing and none of its lists is evaluated. The other gates are evaluated at each binding, as now.

Why only the leading ones: a later gate may rely on an earlier one holding.

*Groups.* A new section of a ruleset or module:

```yaml
groups:
  barbarian:
    gate: "reports.me[0].fields.barbarian > 0"    # an expression or a list
    intents: [rage, keepRaging, intimidatingPresence]
```

- A group's `gate` has the scope of an intent's gate with no params, and must be a bool.
- At a prompt a group's gates are evaluated at most once, when the first of its offered intents is reached. If one fails, none of its intents is evaluated at that prompt: no gate and no choice list.
- An intent is in at most one group (`duplicate`), and each name is an intent (`unknown`).
- A module adds intents to another's group as it adds entries to a menu. `open` takes `groups.+` and `groups.*.intents.+`.

*Explained.* An `IntentExplanation` that a group stopped has `group: { name, gates }` with each gate's result, and no domains or candidates. One that an early gate stopped has no domains and one candidate, with no params and the early gates' results.

**Not changing.** The order of options, and what is legal: no offer differs unless an expression that is now skipped would have failed. Menus.

A ruleset breaks where an early gate relied on a choice list being empty to go unread. Such a gate now stops the match with its error.

**Makes false.**

- [`docs/format.md`](../docs/format.md#intents): "The legal intents are every discrete binding for which all gates hold", as an account of the order, and "Where to put a condition."
- [`docs/decisions.md`](../docs/decisions.md): that every binding is enumerated before a gate is asked.
- [`docs/api.md`](../docs/api.md): what `match.explain()` returns.

## 5e's groups and gates

Plan: #464, task #488, after [its evaluation](#evaluating-conditions-before-choices).

**What.** `dnd-5e-2024` says once what each class's intents need, and its guarded choice lists become gates.

**Shape.**

- Each class module declares one group for the intents only that class has, gated on what the actor's report says of the class.
- A choice list that starts `<condition> ? [] : …`, where the condition reads no param, loses the condition to an early gate or to its group.
- No recorded match changes but for the ruleset's version.

**Not changing.** What any creature is offered.

**Makes false.**

- [`docs/rulesets/dnd-5e-2024.md`](../docs/rulesets/dnd-5e-2024.md): nothing known; the task checks what it says of how a class's intents are offered.
