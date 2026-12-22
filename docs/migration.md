# Moving from v1.1.1 to v2.0.0

What an author, an engine and a host change to move from core v1.1.1 (which
reads `format: 2`) to v2.0.0 (which reads `format: 4`). Each change names where
the new behavior is described. Core reads one format: a document, log or
snapshot of another format is refused, and the message names both formats
([Older inputs](format.md#older-inputs)).

Format 3 was never a release of its own on this path: v2.0.0 skips it. The
changes of both steps are here, each once, as they stand now.

## Everyone

- **One format.** Every document says `format: 4`, and `FORMAT_VERSION` is `4`.
  Core refuses `format: 2` and `format: 3` documents, logs whose seed entry
  names another format, and snapshots without `format: 4`. A log or a record
  made by v1.1.1 cannot be replayed; play it again from its seed.
- **Logs and hashes change.** `log[0]` is a seed entry that carries `format`,
  `core`, `ruleset`, `extensions`, `mapHash` and `scenarioHash`, and `replay`
  compares it with what is running before it plays anything. `hashLog` and
  `replay` compare canonical JSON, so key order never matters. Every
  recorded match and every stored `logHash` is new.
- **Seats order by the ruleset.** `seats` lists the match's seats in the
  ruleset's declared order, or in UTF-16 code unit order when the ruleset leaves
  seats open. The order of keys in a scenario no longer decides turn order: a
  rule that relied on it names the order.

## An author

Everything below is in [`format.md`](format.md).

**Agents and prompts.**

- A kind that decides is an **agent kind**: `kinds.<k>.agent.seat` names its
  `seat` field. A `prompt` names `agent:` (an expression for an agent) where it
  named `seat:`. Every intent declares `actor:`, the kind of agent that acts it,
  and its effects bind that agent as `actor`.
- An intent may declare `returns`, and a reaction or `call` may use what it
  returns ([Returned values](format.md#returned-values)).
- A param may be **ranged**: `range: { min, max, step? }`. A behavior chooses
  its value with `chooseParam`, and `Option.ranges` carries the bounds.

**What an agent is told.** This replaces `visible` as the way an agent's
choice is informed.

- A choice is made on **evidence**: the agent's reports, what it recalls of
  reports it no longer holds, and the public kinds and map. An offer, a gate and
  a score read that and nothing else, and one that would read a hidden value is
  refused when the ruleset compiles ([What an agent is told](format.md#what-an-agent-is-told)).
- Rules give an agent knowledge with `observe`, take it away with `withdraw` and
  `forget`, and edit what it recalls with `replaceMemory`, `fabricate` and
  `restoreMemory` ([Reports](format.md#reports), [Recall](format.md#recall)).
- A kind or a layer is **public** with `public: true`
  ([Public kinds](format.md#public-kinds), [Public layers](format.md#public-layers)).
  A param cannot be an entity of a private kind: one that names a thing the
  agent knows by a report takes `contact:`, and its effects reach the entity
  with `targets(param)` ([Attempts](format.md#attempts)). A `prompt`'s `with`
  binds no entity of a private kind either.
- `visible`, and the `aware()` function that guards a read through it, are
  for an engine that inspects a match with `match.view` and
  `match.agentView`. A driver never sees through them, and an offer, gate or
  score cannot call `aware()`.
- The `memory` variable in behavior expressions, and the memory and `perceive`
  mechanism behind it, are gone. State what an agent should remember as a
  report with `recall`.

**Timing.**

- The `checkpoint` effect, `end[].immediate` and `limits.maxCheckpoints` are
  gone. Kind `checks` and scenario `end` conditions
  run at **settlement**, when a whole outer action has finished
  ([Settlement](format.md#settlement)); `validate` and `evaluateEnd` run them
  where a rule says so. A ruleset whose end condition relied on running
  after every write now has it run after the action. An end that says `at:
  <label>` runs only where an `evaluateEnd: <label>` effect asks for it.
- A suspended action resumes once, and play inside it is bounded
  ([Suspension and limits](format.md#suspension-and-limits)).
- Vertical space: a map may declare `z` ([Vertical space](format.md#vertical-space)).

**Documents and kit.**

- `kit/patterns.yaml` and the standard patterns are format 4.
- A behavior set is format 4. It reads reports, public entities and the public
  map in place of the view. The shipped behavior sets show how.
- The shipped rulesets are new versions: `checkers` 0.4.0, `holdem` 0.5.0,
  `junkyard` 0.5.0, `dnd-5e-2024-slice` 0.6.1 and `second-wind` 0.2.0.
  `battleship` 0.1.0 is new in format 4. A ruleset or extension of your own
  carries its own `version`.

## An engine

Everything below is in [`api.md`](api.md).

- **Drivers.** A driver is a `Seat`, `{ name?, choose(request) }`, and its
  `SeatRequest` is evidence alone: `reports`, `recall`, `entities`, `actor`,
  `map`, `options` and `pick(count)`. It no longer holds `seat`, `state`,
  `scores`, `chooseParams` or a view; the deciding seat and agent are on the
  `Decision` that `match.advance()` returns. `choose` returns a `SeatChoice`:
  an option's index, or `{ index, values }` for an option with `ranges`.
  `UtilitySeat` scores from that request.
  `RandomSeat`, `UtilitySeat` and `bindSeats` keep their names.
  A driver that sorts or edits the options it is given copies them and
  submits the original index: the decision is frozen.
- **Deciding.** `match.advance()`, `match.submit(index, values?)`,
  `match.choose(query, values?)` and `match.step(seats)` take ranged values.
  A `Decision` holds `seat`, `agent` and `options`, and it and its options are
  frozen. `submit`'s seat-stream position, which a replay passes, is now its
  third argument, after `values`.
  `match.request()` gives the pending driver's request.
  `match.scores` and `match.chooseParams` remain for an engine's own
  inspection.
- **Agents.** `match.adjudicate(seat, agentId, intent, params)` takes the acting
  agent's entity id; the deciding seat comes from its declared seat field.
  `match.view(seat)` unions the views of the seat's live agents, and
  `match.agentView(agentId)` gives one agent's. A viewer id shared by a live
  agent and a referee seat selects the agent.
- **Replay and snapshots.** `replay` and `fork` check `log[0]` first and take
  `{ from: snapshot }`. A snapshot is restored with `Match.restore` alone:
  `new Match(registry, scenario, seed, options?)` takes `MatchOptions`
  (`rolls`, `coverage`) as its fourth argument, not a snapshot. A `Snapshot` is plain data with `format: 4`, holds the
  roll queue and any draw not yet committed, and restores in the middle of a
  nested choice. A referee's changes made while a decision is pending are
  logged with `pending: true` so a replay reproduces them. `stripPerception` and
  `{ ignorePerception: true }` are gone: a replay compares every entry.
- **State.** `State` gains `kindIds` and `experience`; `checkpoints`, `checkpointsByLabel` and `memory` are
  gone, as are `MAX_MEMORY_LENGTH` and the `AgentMemory`, `MemorySnapshot` and
  `PerceivedAction` types.
  The log has `observe`, `withdraw` and `memory` (with `op` one of `forget`,
  `replaceMemory`, `fabricate` and `restoreMemory`), and the other entries that
  [`format.md`](format.md#the-log) lists; it has no `checkpoint` or
  `perceive`. An `intent` entry carries `agent`, and `ranged: true` when its
  option had ranged params; a referee's entry made at a pending decision
  carries `pending: true`.
- **Tools.** `createCoverage(registry)` tracks which rules a match ran;
  `{ rolls }` overrides dice for a test; `playMatch(..., options?)` takes
  `{ coverage }`; `hashMap` and `hashScenario` are exported.
- **Records.** A match record's `logHash` is of the new log, and a record
  counts `overriddenRolls` when dice were overridden. Regenerate stored
  records with `npm run sim`.
- **Types.** `Seat`, `SeatRequest`, `Evidence`, `Report`, `PublicMap` and
  `PublicEntity` are exported, along with `RangeSpec`, `SeatChoice`,
  `ReplayOptions`, `ForkOptions` and `PlayMatchOptions`.

## A host

Everything below is in [`host.md`](host.md).

The host is geometry alone: four pure functions, built once per map, in place
of v1.1.1's six.

| v1.1.1 | Now |
|---|---|
| `inBounds(cell)`, `neighbors(cell)`, `cellsWithin(cell, range)` | `adjacent(cell)` and `cellsInRange(cell, range)`: every cell on the map, ignoring blocking. Core filters out the cells that block movement and applies closed corners. |
| `lineOfSight(a, b)` | `lineOfSight(a, b, isBlocked)`: core passes the predicate for sight-blocking cells. |
| `cellAt(cell)` | Gone from the host. Core answers it from the ground laid over the map. |
| `distance(a, b)` | Unchanged. |

`adjacent` and `cellsInRange` still answer in row order, which decides option
order and so the log. A map that declares `z` adds a third coordinate to a cell
([`host.md`](host.md)).

## Checking the move

1. Change every document to format 4 and compile it; the compiler names each
   key that no longer exists.
2. Replay nothing from v1.1.1: play again from the seeds.
3. Run a driver against `match.request()` and check it reads only the request.
4. Compare each shipped scenario's outcome against your own, seed by seed. A
   behavior that scored from the whole state now scores from evidence, so its
   winners can differ where the old score read a hidden value.
