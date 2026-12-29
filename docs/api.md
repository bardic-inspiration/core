# The API

How an engine drives core: install the package, compile documents, run a match,
read and explain it, replay and fork it, and record it. Everything in the main
entry is exported from `@bardic-inspiration/core` ([`src/index.ts`](../src/index.ts)),
and [Every export](#every-export) lists all of it. What an engine implements
for space is in [`host.md`](host.md).

Documents are passed in parsed, as plain data; core reads no file. Nothing
reachable from the main entry or `./kit` touches Node, so all of this runs as
it is in a browser or a Web Worker ([Running in a browser](#running-in-a-browser)).

## Package and entry points

Core is published to npm as **`@bardic-inspiration/core`** (public, `engines: node >= 22`).
The published package contains:

- `dist/`: unbundled ES2022 `.js` modules with a `.d.ts` declaration beside each
  and `.js` relative import specifiers, so a consumer runs it with plain `node`
  (no type stripping, no build step) and a bundler can tree-shake unused modules;
- `schemas/`: one JSON Schema per document type;
- `docs/`, `README.md`, `CHANGELOG.md`, and `LICENSE`.

It excludes TypeScript source, tests, scripts, shipped rulesets, and recorded
matches. Inside this repository, development runs TypeScript directly;
`npm run build` emits `dist/` and `schemas/` (uncommitted).

`package.json` declares a closed `exports` map; nothing outside these entry
points can be imported:

| Entry | Holds | Runs in |
|---|---|---|
| `@bardic-inspiration/core` | Everything [Every export](#every-export) lists. | Node, a browser, a Web Worker |
| `@bardic-inspiration/core/kit` | `standardKit` ([Standard kit](#standard-kit)). | Anywhere |
| `@bardic-inspiration/core/node` | Reading documents from disk and simulation in worker threads ([Node helpers](#node-helpers)). | Node |
| `@bardic-inspiration/core/schemas/<type>.json` | The JSON Schema of each document type: `ruleset`, `module`, `extension`, `kit`, `behaviorSet`, `map`, `scenario`, `content`, `entityExport`. The schemas of `module` and `extension` check the header and the section names; `compile` checks what the sections hold. An editor's YAML support can validate a game's documents with them. | Data |

Nothing reachable from `@bardic-inspiration/core` or `@bardic-inspiration/core/kit`
imports Node (`INV-5`).

## Driving a match

```ts
const registry = compile({ kit, base, modules, extensions }); // plain data in
const behaviors = compileBehaviors(registry, [defaults, variant]);
const scenario = loadScenario(registry, scenarioDoc, { maps });   // the map documents, by id
const match = new Match(registry, scenario, seed);

match.run(bindSeats(scenario, behaviors));                   // to the end, headless
```

Or one decision at a time: `advance()` runs to the next decision and returns
it (the seat, deciding agent and ordered options), and `submit(index, values?)` or
`choose(query, values?)` takes it. A human seat is driven the same way.
`step(seats)` does both with a driver.

| Call | Gives |
|---|---|
| `match.run(seats)` | Plays to the end: `{ outcome, state, log }`. |
| `match.advance()`, `match.submit(index, values?)`, `match.choose(query, values?)`, `match.step(seats)` | The next decision (`null` once the match has ended), taking one by index or by intent query (with `values` when the option has `ranges`), or both with a driver. |
| `match.log`, `match.state` | The log so far and the state it folds to. `fold(log.slice(0, n))` is the state at any earlier point. |
| `match.outcome` | The `end` entry's outcome, or `null` while the match runs. |
| `match.view(seat)` | The state without what the ruleset's [`visible`](format.md#visibility) rules hide from every live agent of the seat; unfiltered for a referee, and for a ruleset that says `visible` nowhere. |
| `match.agentView(agentId)` | The same for one live agent: no hidden entities, links, fields, or globals, and no other agent's reports. |
| `match.experience(agentId)` | What a live agent holds and recalls now, as `{ reports, recall }`, with or without a decision pending. |
| `match.violations()` | Every kind check that fails in the current state, as `id: message`. |
| `match.explain()` | Why the pending decision offers what it does (below). |
| `match.explainChoice(behavior)` | How `behavior` scores each option of the pending decision and chooses its ranged parameter values ([Explaining a choice](#explaining-a-choice)). |
| `match.request()` | What the deciding seat's driver is given ([Drivers](#drivers)). |
| `match.snapshot()`, `Match.restore(registry, scenario, snapshot)` | The match as plain data at a decision, and back. |
| `match.author(seat, changes)`, `match.adjudicate(seat, agentId, intent, params)` | A referee seat's changes and rulings. `adjudicate` takes the acting agent's entity id and derives the deciding seat from its declared `agent.seat` field. A change is one of `Authored`: a create, set, destroy, link, unlink, or `{ ground: { at, layer, value } }`, a write to a mutable layer. A `link` that exists writes nothing. |
| `scenario.mapAt(state)` | The map as it stands in a state, with what play has changed. |

One registry, one set of behaviors and one scenario serve any number of matches,
one after another or side by side, and hold nothing of a match that is dropped
([Quality bars](architecture.md#quality-bars) says what they do keep, and how long).

`compile` takes `{ kit?, base, modules?, extensions? }`, where `modules` are the
documents of the [modules](format.md#modules) the base lists, in any order.
`registry.tables` holds the
ruleset's tables after extensions, by name, as plain `Value`s, so a caller
can read a table without compiling an expression. `compile`,
`compileBehaviors`, `loadScenario`, `loadContent`, `loadMap`,
`compileExpression`, and `bindSeats` refuse with a `CompileError` whose `issues` list every reason,
each with its `code`, `path`, and `message`. A rule that cannot be carried
out in play throws a `RuleError` with a `code` ([Error codes](#error-codes),
[`matches.md`](matches.md) "Playing").

### Choosing by intent

- `findOptions(decision: Decision, query: OptionQuery): number[]` returns the
  indexes (in option order) of every option whose `intent` equals
  `query.intent` and whose `params` deeply equal every key supplied in
  `query.params`, ignoring keys `query.params` omits. `OptionQuery` is
  `{ intent: string; params?: Record<string, Value> }`.
- `match.choose(query: OptionQuery, values?: Record<string, number>)` submits
  the unique option of the pending decision matching `query`, forwarding
  `values` as `submit` does. It throws a `RuleError` with code `no-decision`
  when no decision is pending, `no-option` when zero options match,
  `ambiguous-option` when more than one matches, and `invalid-value` when
  `values` is missing, unexpected, or out of range, recording nothing to state
  or the log on failure.

### Explaining a decision

`match.explain()` returns, for the pending decision, every candidate binding
of every offered intent, legal or not:

- `intents[].domains`: each evaluation of a param's `in` list, or of the keys
  a `contact` param offers, with the params bound before it (`given`), its size, and the host calls it made.
- `intents[].candidates`: each binding, whether it is `legal`, its index
  among the decision's options when it is, and every gate in order: its
  source, `pass`, `fail`, or `error`, and the host calls it made.

A host call is `{ fn, args, result }` in plain values, such as
`{ fn: 'lineOfSight', args: [{ x: 2, y: 6 }, { x: 9, y: 6 }], result: false }`.
A gate that reads a derived value is shown the calls behind that value. Every
gate is evaluated, even past the first that fails. A gate that cannot be
evaluated has `result: 'error'` and the message in `error`. A hidden read in a
domain gives it size zero and the message in `error`. This includes a read
in a range's `min`, `max` or `step`. The range then appears in `domains` for
that binding and the candidate is illegal. The legal candidates are exactly
the decision's options, in order.
A binding that names a [catalogue](format.md#catalogues) entry the agent has not
been told of is left out, and isn't counted in the domain's size. Explaining changes nothing in the match.

### Explaining a choice

`match.explainChoice(behavior)` returns a `ChoiceExplanation`: how `behavior`
scores the pending decision's options for its agent. With no decision pending
it throws a `RuleError` (`no-decision`). A second argument, a `Map`, is given
the whole distribution predicted for each target the behavior asked about, each
intent with its probability, the likeliest first.

| Field | Holds |
|---|---|
| `seat`, `agent`, `selectionMode` | Whose decision it is, and the mode of the behavior's [`select`](format.md#selection). |
| `options[]` | Each option in order: its `index`, `intent`, `params` and `ranges`, and the fields below. |
| `options[].score` | The option's utility after active goals scale it. |
| `options[].combine` | `sum` or `product` for [terms](format.md#considerations); `scalar` for a score written as one expression. |
| `options[].terms` | Each term's `name`, `input`, `curved` value, `weight` and `contribution`. A `scalar` score has one term, `score`, with its value and a weight of 1. An intent the behavior does not score has none. |
| `options[].goals` | Each goal that scales the intent, in order: `name`, whether it is `active`, and its `factor`. |
| `options[].chosenValues` | The values the behavior chooses for the option's ranged params, when it has any. |
| `predictions` | `{ target, intent, p }` for each target and intent that scoring asked `predict` or `predictTop` for, in the order first asked. `p` is 0 for an intent with no chance, and `intent` is `''` when `predictTop` had none to name. |

A score is its terms combined, then multiplied by the `factor` of each active
goal. Under `sum` and `scalar` the terms combine by adding their
`contribution`s. Under `product` a `contribution` is
`weight * ln(max(curved, 1e-6)) / total weight`, and the combined value is the
`exp` of their sum, except that it is 0 when a term with a weight above 0 has
a `curved` of 0, or the total weight is 0.

### Analyzing matches

`analyzeMatch(registry, scenario, log, behaviors, options?)` returns a
`MatchAnalysis` of the behaviors on the log of a match played on `scenario`
([`decisions.md`](decisions.md#measuring) defines each measure).
`analyzeMatches(registry, matches, behaviors, options?)` pools a suite, each
match a `{ scenario, log }`: every decision counts once.

Each seat is analyzed under the behavior `options.bind` names for it, else the
one its scenario names, and a seat with neither is left out. A log does not say
what drove its seats, so give the same `bind` the match was played with. An
unknown seat or behavior throws a `CompileError`, and a log the rules no longer
reproduce throws as [`replay`](#replay-and-forks) does. A score worked out
with a term left out must be finite, both before scaling and after each
active goal. Otherwise analysis throws `RuleError('invalid-value')` naming the
intent and the value.

| Field | Holds |
|---|---|
| `decisions` | How many decisions were analyzed. |
| `dominance` | `{ behavior, intent, term, decisions, flipRate, varianceShare }` for each term. |
| `ignored` | `{ behavior, intent, term }` for each term that mattered nowhere. |
| `optionEntropy` | The mean entropy of each choice, 0 when none was analyzed. |
| `prediction` | `{ behavior, agent, predictions, brier, accuracy }` for each agent that predicted anyone who then acted. |

### Expressions of your own

```ts
const bloodied = compileExpression(registry, 'all.creature.filter(c, c.hp * 2 <= c.hpMax).size()');
bloodied.evaluate(match.state, scenario);                            // on any state
bloodied.evaluate(fold(log.slice(0, seq)), scenario);                // at any point of a log
const big = compileExpression(registry, 'amount >= target.hpMax / 2', { vars: { target: 'creature', amount: 'int' }, expect: 'bool' });
big.evaluate(state, scenario, { vars: { target: 'worg', amount: 14 } });   // e.g. a signal's args
```

A state of your own may be edited in place between two questions: the answer is for
the state as it is. Frozen states, as a match, `fold` and `apply` give, are quicker,
since what was worked out on one is kept for as long as it lives.

The expression gets the checks a ruleset's own get, and is refused with a
`CompileError`. `vars` declares extra variables by type; a signal's arguments
are the usual case, and `registry.signals` has their types. With
`{ viewer }` (a live agent entity id or a referee seat) it is evaluated
through that viewer's view, where reading what the viewer cannot see is an
error. If a live agent and a referee seat share an id, `viewer` selects the
agent. Omit `viewer` for an unfiltered evaluation.

### Replay and forks

`replay(registry, scenario, log)` puts a log back through the rules: every
decision is chosen again, every referee change and ruling is made again where
the log has it, and every `roll` entry marked `override: true` is verified
(matching `n`, `d`, and integer values in `[1, d]`) and fed back without
advancing `state.rng` so logs with overridden rolls replay standalone. Before
running setup or any rule, `replay` compares `log[0]` with the running
environment and throws `RuleError` (`diverged`) naming every differing field
when `format`, `ruleset.id`, `extensions` ids, `mapHash`, or `scenarioHash`
differ, or when `core`, `ruleset.version`, or an extension `version` is of
another major (below 1.0.0, another minor) or newer than the one running. A log
from an older compatible `core`, ruleset, or extension is replayed; if it later
diverges, the `RuleError` also names the version fields that differ. The rules
must answer entry for entry as the log says; the first entry that differs is an
error naming it. `{ until: seq }` stops before the entry at `seq`.
Replay compares every entry of [the log](format.md#the-log). A log whose
seed entry names another format is refused
([older inputs](format.md#older-inputs)).

The log of a match stopped by a failed check, at settlement or at a `validate`,
replays to the stopped match, which raises the same error from every later step
([snapshots](#snapshots)). A stop that wrote nothing after the log's last entry
is not in the log, so the next `advance()` raises it. A log that goes on past
the stop is `diverged`, and so is one whose entries make the rules raise any
other error, which the message gives.

`fork(registry, scenario, log, seq, options?)` returns the match as it stood
when the decision at `seq` was about to be made. Call `advance()` and choose
differently, bind another behavior, or author a change, and it is a new
branch. Choosing the same again plays out the same match, because the seats'
streams stand where they stood. Both `replay` and `fork` take `{ from: snapshot }`
to start from a snapshot of the same log instead of the beginning.
Replaying a recorded override consumes the corresponding dice from the
snapshot's queue. A fork inherits any remaining dice unless it supplies its
own `rolls`.

#### Snapshots

A `Snapshot` is plain data (it
survives a JSON round trip) and holds `format: 5`, the seed, the full log and
the state that log folds to, the execution frames with the open root and the
bindings of any contact an intent's effects are working on, the decision
count, an uncommitted seat draw (`drawn`), the dice still queued (`rolls`),
and, while a decision is pending, the entity behind each contact of each
option (`offered`, one entry per option, `null` where it has none). The
report, recall and recognition data travel in the state. A driver object, a
strategy cache or anything else a driver keeps never does. A snapshot is
privileged: it may hold private bindings, so it is kept with the log, not
shown to a seat.

`Match.restore` checks before it runs anything, and raises
`RuleError('diverged')` when:

- The snapshot omits `format` or gives a value other than `5`. The error
  names the snapshot and the expected format.
- Its seed entry is not this match: `format`, `ruleset` id and version,
  `extensions`, `mapHash`, `scenarioHash` and `core` are compared as `replay`
  compares a log, and its `seed` must be its log's.
- Its state is not what its log folds to, or a binding in its frames names an
  entity its log did not create where it says. A binding to an entity
  destroyed since, whose id was created again, is kept: it names the first.
- It is at a pending decision and holds no `offered`. (After a referee's
  change at a decision, its offer is discarded and the snapshot holds none. A
  match that has ended has no offer to hold.)

The pending offer is worked out again from the restored state when `advance`
is called, and its bindings must be the ones the snapshot holds; otherwise
`advance` raises `diverged`. A `replay` or `fork` given `{ from: snapshot }`
also refuses a snapshot whose log is not a prefix of the log it replays, entry
for entry, before any decision is asked. A referee's `author` or `adjudicate`
at the pending decision discards the offer and the bindings it held.

A match stopped by a failed check stays stopped: its snapshot holds the error
as `stopped` (its `message`), and a restored match raises it again, as
`invalid-value`, from every step. A match restored, or forked, and given the original choices and
draws plays out the original continuation, inside a nested choice too: after a
seat draw, and in a reaction with a value in flight and dice queued. A branch
shares nothing with its source, so correcting a report on one leaves the
other's evidence as it was.

### Roll overrides

`new Match(registry, scenario, seed, { rolls })` and
`fork(registry, scenario, log, seq, { rolls })` accept `rolls?: number[]`, a
FIFO queue of individual die outcomes for debug and rule-testing use (for
`fork`, applied on the new branch after `seq`). When a `roll` effect requests
`n` dice of `d` sides and `rolls` has values remaining:

- if fewer than `n` values remain, or any popped value is not an integer in
  `[1, d]`, it throws `RuleError` (`invalid-value`);
- otherwise it consumes `n` values without advancing `state.rng` and logs
  `{ t: 'roll', seq, n, d, values, rng: state.rng, override: true, cause? }`.

Once `rolls` is empty, subsequent rolls draw normally from the seeded stream
(unmarked).

## Drivers

A scenario seat names who controls an agent. The TypeScript interface
`Seat` describes the software that chooses for that seat. Several agents
can route decisions to the same driver. Use `match.request()` for the
pending agent's evidence. `match.view(seat)` is for an engine that inspects
a match, and can reveal another agent's private fields. See [what a view
retains](matches.md#hidden-information) when building a player interface.

A driver implements `Seat` as `{ name?, choose(request) }`, where `choose` returns
either the index of one option or `{ index, values? }` (`SeatChoice`) when the
option has `ranges`, and `name` is what a match record calls it. Its request is
a `SeatRequest` ([`decisions.md`](decisions.md) "Choose"):

| Field | Holds |
|---|---|
| `options` | The decision's options. The deciding seat and agent are on the `Decision` (`seat`, `agent`), not in the request. |
| `reports`, `recall` | The deciding agent's [reports](format.md#reports) now held, and what it recalls, by report type and key. |
| `entities`, `actor`, `game`, `map` | The live entities of each public kind with their public fields (of a [catalogue](format.md#catalogues), those the agent has been told of or is offered), the deciding agent's id when its kind is public, the public globals (`{}` when there are none), and the public map. |
| `pick(count)` | An integer in `[0, count)` from the seat's own stream. |

A request carries evidence alone: nothing hidden reaches a driver
([`format.md`](format.md#driver-requests)). An engine can inspect a behavior's
scores and chosen values for the pending decision with
[`match.explainChoice(behavior)`](#explaining-a-choice).

- `new RandomSeat()` picks uniformly.
- `new UtilitySeat(behavior, { host }?)` takes an option by `behavior`'s
  scores, as its [`select`](format.md#selection) says: the highest, picking
  among ties, or a weighted draw. A behavior is `behaviors.byName.get(name)`.
  `host` is the engine's own host factory, as `loadScenario` takes it, so that
  the driver measures as the engine does; without it the driver uses the
  reference host. `bindSeats` and `simulate` pass the scenario's.
- `bindSeats(scenario, behaviors, bind?)` gives a driver for every seat: the
  behavior name or `Seat` that `bind` gives it, else the behavior its
  scenario names, else a `RandomSeat`. An unknown seat or behavior is
  refused.

## Records

- `playMatch(registry, scenario, seed, seats, options?)` plays a match to its
  end and returns `{ record, log, match }`. `options.coverage` accepts a
  `CoverageTracker`.
- `summarize(registry, scenario, log, drivers?)` works a `MatchRecord` out
  from an ended match's log alone; `drivers` names what drove each seat. When
  the log contains overridden rolls, `MatchRecord.overriddenRolls` records
  their count (omitted when zero).
- `hashLog(log)` is the record's `logHash`; it leaves out `log[0].core` so a
  core release that changes no play changes no recorded match.
- `hashMap(map)` and `hashScenario(scenario)` return 8-hex-digit `hashSeed`
  hashes of their canonical JSON, a map's without its `id` (keys sorted by UTF-16 code unit, no
  whitespace, `undefined` keys dropped, array order kept). `hashScenario`
  hashes the resolved scenario (seats, entities, links, globals, setup writes,
  end conditions, limits) with the map left to `mapHash`.

What a record holds is in [`data/README.md`](../data/README.md) "A record".

## Rule coverage

`createCoverage(registry)` returns a passive `CoverageTracker` bound to one
compiled `Registry`. Pass `{ coverage: tracker }` to `new Match(...)`,
`Match.restore(...)`, `playMatch(...)`, or `replay(...)` to accumulate hit
counts across any number of runs without altering state, decisions, or the log
(`INV-3`, `INV-4`). Passing a tracker created for another registry throws
`RuleError` (`wrong-registry`).

```ts
const tracker = createCoverage(registry);
const match = new Match(registry, scenario, seed, { coverage: tracker });
const report = tracker.report();
```

`tracker.report()` returns a `CoverageReport`:

- `intents`: per-intent `{ offered, chosen }` (`offered` counts decisions where
  the intent had at least one legal option; `chosen` counts selections via
  `submit`/`choose` and `adjudicate`).
- `procedures`: per-procedure `{ called }`.
- `reactions`: per-reaction (`<signal>.<index>`) `{ triggered, matched }`
  (`triggered` when the signal emits; `matched` when `when` holds and the body
  is entered).
- `branches`: per control-flow effect (`<block>.<index>`) counts for every
  `if` (`then`, `else` — including an implicit empty `else`), `each`
  (`entered`, `empty`), `while` (`entered`, `skipped`), and `prompt` (`asked`,
  `ifNone`).
- `summary`: `{ covered, total, ratio }` for `intents`, `procedures`,
  `reactions`, `branches`, and `overall` (`ratio` is `1` when `total === 0`).
- `uncovered`: every construct path with zero hits (for example
  `intents.attack.chosen`, `procedures.damage.called`,
  `reactions.hit.0.matched`, `branches.flow.0.ifNone`).

## Batch simulation

`simulate` and `aggregate` are exported from [`src/index.ts`](../src/index.ts),
import nothing from Node (`INV-5`), and read no clock (`INV-3`).

```ts
for (const result of simulate({
  registry,
  scenarios: [expedition, vault],
  drivers: { scholar: 'scholar', random: 'random', duel: { p1: 'scholar', p2: myDriver } },
  behaviors,
  seeds: 40,
})) {
  // result: { scenario, driver, seed, record?, log, match?, failures, error? }
}
```

- `simulate(options: SimulateOptions): Generator<SimResult>` plays every
  scenario, with every driver, on every seed: scenarios in the order given,
  then drivers in key order, then seeds in order.
- `seeds` is a count `n` (seeds `1` to `n`) or an explicit list of seeds.
- A **driver** (`DriverSpec`) is one of:
  - `'random'`, a `RandomSeat` for every seat that is not a referee;
  - a behavior's name, a `UtilitySeat` with that behavior (looked up in
    `behaviors`) for every seat that is not a referee;
  - a `Seat`, for every seat that is not a referee;
  - a `SeatBinding` object binding seats by name, as `bindSeats`'s `bind`
    does, with omitted seats bound as `bindSeats` binds them;
  - a function from the `Scenario` to a `SeatBinding`.
  An unknown behavior name, a seat a binding names that the scenario lacks, or
  an invalid `seeds` count throws `CompileError` before any match is played.
- Each match is played as `playMatch` plays it, and yields a `SimResult`:
  - `scenario` (its id), `driver` (its key), `seed`;
  - `record`: the `MatchRecord`, when the match ended;
  - `log`: the event log, always;
  - `match`: the `Match`, only with `keepMatch: true`;
  - `failures`: with `verify` (default `true`), a string for each kind check
    `match.violations()` reports at the end, and `'fold'` when folding the
    log does not give the final state; empty otherwise;
  - `error`: `{ code, message }` (`SimError`) when play threw a `RuleError`
    ([Error codes](#error-codes)), and then no `record`.
- A match's failure or `RuleError` never stops the batch: the next match is
  played.
- `aggregate(results: Iterable<SimResult>): BatchSummary[]` gives one
  summary per scenario and driver, in the order they were played:
  - `scenario`, `driver`, `matches`, `failed` (matches with failures or an
    error);
  - `outcomes`: count per outcome label — the outcome's `result` and
    `winner`, where present, joined by `': '`, else `'unknown'`;
  - `decisions` (mean), `options` (`{ mean, max }`), `intents` (count of
    each intent over every seat);
  - `outcomeMeans`: the mean of each numeric outcome field other than
    `result` and `winner`, over the matches that report it.

## Standard kit

[`src/kit.ts`](../src/kit.ts) exports `standardKit: KitDoc`: the parsed pattern
kit of [`kit/patterns.yaml`](../kit/patterns.yaml), ready to pass to
`compile({ kit: standardKit, ... })`. Like `src/index.ts`, it imports nothing
from Node (`INV-5`).

## Node helpers

[`src/node.ts`](../src/node.ts) holds the Node-only utilities (never imported
by `src/index.ts` or `src/kit.ts`):

- `readYaml(path: string): unknown` parses one YAML file from disk. A file is
  parsed again only when its text has changed, here and in `readProject` and
  `loadProject`, and every caller gets a copy of its own.
- `readProject(dir: string): ProjectDocs` reads a ruleset directory laid out
  like `rulesets/<name>/` — `ruleset.yaml`, and optional `modules/`,
  `extensions/`, `behaviors/`, `maps/`, `scenarios/`, and `content/` — from any
  path. Each
  directory's `.yaml` files are returned as parsed data keyed by file name
  without `.yaml`, in name order.
- `loadProject(dir: string, options?: LoadProjectOptions): Project` compiles
  what `readProject` reads. Of the files in `modules/`, it gives `compile` those
  the ruleset lists, by file name: a module's file is `modules/<id>.yaml`, so
  one can be written and tested before it is listed.
  - `options.kit` (default `standardKit`), `options.extensions` (extension file
    names to compile with; default none), `options.host` (passed to
    `loadScenario`);
  - `options.behaviorSets` (default: `default` first if present, then the
    remaining sets in name order whose required `extensions` are loaded),
    merged in that order;
  - it loads together the content documents whose `extensions` are loaded, and
    gives them to every scenario;
  - returns `{ registry, behaviors, maps, scenarios, slotted, content }`, with
    `maps` the loaded `SpaceMap`s by map id, `scenarios` the loaded `Scenario`s
    by scenario id, and `content` a `ContentLibrary`;
  - a scenario with [slots](format.md#slots) is in `slotted`
    and not in `scenarios`, as `{ doc, load(entrants) }`. `load` gives the
    `Scenario`, with the project's maps, content and host. Anything wrong with it
    beside its empty slots refuses the project. A scenario link that may name
    what an entrant brings waits for `load`, as does a check that fails having
    read what may yet change: the entities of a kind (`all`), either end of
    such a link, or who links to a shared entity.
- `simulateInWorkers(options: WorkerSimulateOptions): AsyncGenerator<SimResult>`
  plays the same matrix as `simulate` across Node worker threads:
  - `setup` is a module URL or file path whose default export (`WorkerSetup`)
    returns (or resolves to) `SimulateOptions` without `seeds`; each worker
    imports it so hosts and custom `Seat`s are constructed where they run;
  - `workers` defaults to `Math.max(1, os.availableParallelism() - 1)`;
  - results arrive in exact `simulate` order, equal to serial `simulate`
    without `match`.

## State and randomness

- `fold(log)` is the state a log, or any prefix of one, gives (`INV-4`).
  `apply(state, entry)` is one step of it, from `emptyState()`.
- A `State` holds `entities` (each an `Entity`: `kind` and `fields`),
  `links`, `game` (the globals), `rng` (the rules' dice), `givenIds` (the highest
  number in an id core gave, by kind), `kindIds` (how many entities of each kind were created),
  `streams` (each seat's), [`ground`](host.md#when-play-changes-the-map),
  `ended`, and `experience` (each agent's reports). Every value in it is a
  `Value`: plain JSON data.
- A `GameEvent` is one log entry ([`format.md`](format.md) "The log").
- `hashSeed(key)`, `nextRandom(position)`, and `rollDice(position, n, d)` are
  the seeded streams core rolls with, for an engine that wants to check or
  reproduce a roll. A stream's position is one 32-bit integer.

## Hosts

`createGridHost(map)` is the reference geometry-only host, built once per map
when `loadScenario` is given no `host`. `compareHosts(host, reference, map,
ranges?)` checks all four geometry-only methods (passing `map`'s `blocksSight`
predicate to `lineOfSight`) and lists every answer on which two hosts differ.
`loadMap(registry, mapDoc)` gives a map document's `SpaceMap` without a
scenario. The contract is [`host.md`](host.md).

## Running in a browser

Core's main entry and [`src/kit.ts`](../src/kit.ts) import nothing from Node;
reading files and running worker threads live in [`src/node.ts`](../src/node.ts),
which is not part of either. A page parses YAML itself and passes plain data
to a worker; [`scripts/browser/worker.ts`](../scripts/browser/worker.ts) is a
complete example. `npm run check` bundles it for the browser and runs it in
headless Chromium, and `npm run browser` plays every scenario there and in
Node and prints the timings.

Two things to know when embedding:

- Document validators are pre-generated ahead of time as standalone JavaScript
  ([`src/validators/`](../src/validators/)), so core calls neither
  `new Function` nor `eval` and runs with every document validated under a
  strict content security policy (no `unsafe-eval`).
- A match is not transferable while it runs, but `snapshot()` and the log are
  plain data and cross `postMessage` as they are.

## Error codes

Every `RuleError` carries `code: RuleErrorCode`, and every entry of
`CompileError.issues` is a `CompileIssue` (`{ code, path, message }`).
Messages are free to change; codes are part of the API, and tests assert on
them. Both tables are closed and guarded by tests.

`RuleError` codes (`RuleErrorCode`):

| Code | When |
|---|---|
| `hidden` | Reading something hidden from the viewer. |
| `missing` | An entity, address, seat, declaration, or driver that does not exist. |
| `invalid-value` | A value of the wrong type, out of range, or failing a kind or cell check. |
| `not-allowed` | A write or ruling the rules do not allow: an immutable layer, a non-referee seat, a duplicate id, a `done` with no repeating prompt above it, an export that could not be imported. |
| `no-option` | Choosing an option that is not offered, or by anything but an integer index. |
| `ambiguous-option` | Choosing by intent when more than one option matches. |
| `no-decision` | A call that needs a pending decision when there is none, or after the match has ended. |
| `cycle` | A derived value, or a path search, that depends on itself. |
| `limit` | A bound reached, such as the flow's step bound. |
| `diverged` | `replay` or `fork` found the rules and the log disagree, `Match.restore` was given a snapshot that is not this match's, or the log or snapshot is malformed or of another format. |
| `expression` | An expression failed while being evaluated. |
| `no-space` | A space function where the ruleset or match has no space, or a cell off the map. |
| `wrong-registry` | A behavior compiled against another registry, or a coverage tracker made for one. |

`CompileError` issue codes (`CompileErrorCode`):

| Code | When |
|---|---|
| `schema` | The document does not match its JSON Schema. |
| `format` | The `format` is not one core reads. |
| `version` | A ruleset or extension id or version does not match. |
| `unknown` | A name that is not declared. |
| `duplicate` | A name or cell declared twice. |
| `type` | An expression or value of the wrong type. |
| `closed` | A change to what the base ruleset keeps closed. |
| `cycle` | A cycle the compiler refuses, such as functions that call one another. |
| `invalid` | Any other rule the compiler checks. |

## Every export

The whole of [`src/index.ts`](../src/index.ts). Its version is `version` in
`package.json` ([`workflow.md`](workflow.md#versioning)).

| Export | Kind | Is |
|---|---|---|
| `compile` | function | Kit, ruleset, modules, and extensions to a `Registry`. |
| `compileBehaviors` | function | Behavior sets to `Behaviors`, against a registry. |
| `compileExpression` | function | One expression to an `Expression`, against a registry. |
| `loadScenario` | function | A scenario document to a `Scenario`, with `ScenarioOptions`: `host`; `maps`, by id; `content`, a `ContentLibrary` of the same registry; `entrants`, an `ExportDoc` for each [slot](format.md#slots), by name. |
| `exportEntities` | function | Entities of a match, by id, to an `ExportDoc` that a slot of another scenario takes ([Exports](format.md#exports)). |
| `loadMap` | function | A map document to a `SpaceMap`. |
| `loadContent` | function | [Content documents](format.md#content-documents) to a `ContentLibrary`, against a registry. |
| `Match` | class | A match: [Driving a match](#driving-a-match); `MatchOptions`. |
| `findOptions` | function | [Choosing by intent](#choosing-by-intent). |
| `replay`, `fork` | function | [Replay and forks](#replay-and-forks); `ReplayOptions`, `ForkOptions`. |
| `analyzeMatch`, `analyzeMatches` | function | [Analyzing matches](#analyzing-matches). |
| `RandomSeat`, `UtilitySeat`, `bindSeats` | class, function | [Drivers](#drivers). |
| `createCoverage` | function | [Rule coverage](#rule-coverage). |
| `playMatch`, `summarize`, `hashLog`, `hashMap`, `hashScenario` | function | [Records](#records); `PlayMatchOptions`. |
| `simulate`, `aggregate` | function | [Batch simulation](#batch-simulation). |
| `fold`, `apply`, `emptyState` | function | [State and randomness](#state-and-randomness). |
| `hashSeed`, `nextRandom`, `rollDice` | function | [State and randomness](#state-and-randomness). |
| `createGridHost`, `compareHosts` | function | [Hosts](#hosts). |
| `CompileError`, `RuleError` | class | A refusal with every reason (`issues`), and a rule that failed in play (`code`). |
| `CompileErrorCode`, `CompileIssue`, `RuleErrorCode` | type | [Error codes](#error-codes). |
| `FORMAT_VERSION` | constant | This build reads `format: 5`. |
| `Registry`, `AddressInfo`, `BehaviorSpec`, `SelectSpec`, `CellLayerSpec` | type | A compiled ruleset; `registry.addresses` describes each fact it allows, `registry.cellLayers` each layer, `registry.tables` its tables after extensions as plain `Value`s, and a `BehaviorSpec` is one compiled behavior, its `select` a `SelectSpec`. |
| `ContentLibrary`, `ContentEntry` | type | Loaded content: `registry`, and `entries` by id in the order written; an entry is its document's id (`content`), `kind`, `fields` and `links`. |
| `Behaviors` | type | Compiled behavior sets: `registry`, `sets`, and `byName`. |
| `Expression`, `ExpressionOptions`, `EvaluateOptions` | type | [Expressions of your own](#expressions-of-your-own). |
| `Scenario`, `ScenarioOptions` | type | A loaded scenario: its `map`, `mapAt(state)`, `maxDecisions`, and `history`, what built the entrants in its slots: the `steps`, the `entrants` as they were exported, and `built`, which entity of the steps each one is, by its id in the match. |
| `Decision`, `Option`, `OptionQuery`, `RangeSpec`, `Seat`, `SeatChoice`, `SeatRequest`, `Snapshot`, `Authored` | type | A match's decisions, option queries, ranged bounds, drivers, snapshots, and referee changes. |
| `Evidence`, `Report`, `PublicEntity`, `PublicMap`, `PublicGrid`, `PublicPlane` | type | What a `SeatRequest` holds ([`format.md`](format.md#driver-requests)). |
| `Explanation`, `IntentExplanation`, `Candidate`, `GateResult`, `DomainTrace` | type | [Explaining a decision](#explaining-a-decision). |
| `ChoiceExplanation`, `OptionScore`, `ScoreParts`, `TermScore`, `GoalScore`, `PredictionAsked` | type | [Explaining a choice](#explaining-a-choice). |
| `CoverageTracker`, `CoverageReport`, `CoverageSummary`, `CoverageRatio`, `IntentCoverage`, `ProcedureCoverage`, `ReactionCoverage`, `BranchCoverage` | type | [Rule coverage](#rule-coverage). |
| `MatchAnalysis`, `TermDominance`, `IgnoredTerm`, `PredictionScore`, `AnalyzedMatch`, `AnalyzeOptions` | type | [Analyzing matches](#analyzing-matches). |
| `State`, `Entity`, `GameEvent`, `Value` | type | [State and randomness](#state-and-randomness). |
| `MatchRecord`, `PlayMatchOptions`, `SeatRecord` | type | [Records](#records). |
| `SimulateOptions`, `DriverSpec`, `SeatBinding`, `SimResult`, `SimError`, `BatchSummary` | type | [Batch simulation](#batch-simulation). |
| `SpaceHost`, `SpaceMap`, `HostCall`, `Point`, `Place`, `CellValues` | type | The host contract ([`host.md`](host.md)). |
| `RulesetDoc`, `ExtensionDoc`, `KitDoc`, `PatternDoc`, `BehaviorSetDoc`, `MapDoc`, `ContentDoc`, `ScenarioDoc`, `ExportDoc` with its `ExportedEntity`s, `BuildStep`s and `Entrant`s, and the types they are built from | type | The documents, as [`format.md`](format.md) describes them ([`src/format.ts`](../src/format.ts)). |
