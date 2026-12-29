# Moving from v1.1.1 to v2.0.0

What an author, an engine and a host change to move from core v1.1.1 (which
reads `format: 2`) to v2.0.0 (which reads `format: 4`). Each change names where
the new behavior is described. Core reads one format: a document, log or
snapshot of another format is refused, and the message names both formats
([Older inputs](format.md#older-inputs)).

Format 3 was never released: v2.0.0 skips it. This guide lists what v1.1.1 had
and what replaces it. What only an unreleased format 3 build had is at the end
([If you ran a format 3 build](#if-you-ran-a-format-3-build)).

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
- An intent may declare `returns`, which the `prompt` that offered it takes with
  `as`, and a signal may declare `returns`, which its reactions change and the
  `emit` takes ([Returned values](format.md#returned-values)).
- A param may be **ranged**: `range: { min, max, step? }`. A behavior chooses
  its value with `chooseParam`, and `Option.ranges` carries the bounds.

**What an agent is told.** This replaces `visible` as the way an agent's
choice is informed.

- A choice is made on **evidence**: the reports the agent holds, what it recalls
  (a report it still holds is in both), and the public kinds, globals and map. An offer, a gate and
  a score read that and nothing else, and one that would read a hidden value is
  refused when the ruleset compiles ([What an agent is told](format.md#what-an-agent-is-told)).
- **Porting an offer or a gate.** Most of a v1.1.1 ruleset's `params` domains
  and `gate`s read the world, so most need rewriting. `seat` is not in scope.
  The acting agent is `actor`, which an offer or a gate reads only when its kind
  is public, and then only its public fields, such as `actor.owner` for its
  seat. Otherwise tell the agent what its offer needs as a report.
  `game.<global>` is in scope only when the global says `public: true`, for a
  value everyone knows: have the rule `observe` any other to the agent as a
  report. A kind whose
  entities an offer lists, such as `all.piece`, is `public: true`, with
  `public: true` on each field the offer reads. What v1.1.1 hid with `visible`
  is private by saying nothing, and no offer can read it. Keep its `visible` if
  you show `match.view` or `match.agentView` to a player: a view hides nothing
  else. In it, `viewer` is the viewing agent, not a seat: `viewer == self.owner`
  becomes `viewer == self` on the agent's own kind, or
  `viewer.owner == self.owner` on another. With several agent kinds, one that
  reads `viewer` is a map by agent kind ([Visibility](format.md#visibility)). A
  field that says `public: true` may not say `visible`. For example:

  ```yaml
  # v1.1.1
  kinds:
    hunter:
      fields: { owner: seat, pos: cell }
  intents:
    walk:
      params:
        hunter: { type: hunter, in: "all.hunter.filter(h, h.owner == seat)" }
        to: { type: cell, in: "neighbors(hunter.pos)" }
  # format 4: the prompt names the hunter, so the intent acts for it, and the
  # offer reads `actor.pos` because every agent knows where the hunters are
  kinds:
    hunter:
      public: true
      agent: { seat: owner }
      fields:
        owner: { type: seat, public: true }
        pos: { type: cell, public: true }
  intents:
    walk:
      actor: hunter
      params:
        to: { type: cell, in: "neighbors(actor.pos)" }
      effects:
        - set: { actor.pos: to }
  ```

  Where the hunters' positions are secret, keep `hunter` private and offer
  `neighbors(reports.place[0].fields.at)` from a `place` report the rules
  deliver, as the `step` example in [Evidence scope](format.md#evidence-scope)
  does.

  The compiler refuses each leftover read at its path and names the name it
  read, so compile and follow the list.
- Rules give an agent knowledge with `observe`, take it away with `withdraw` and
  `forget`, and edit what it recalls with `replaceMemory`, `fabricate` and
  `restoreMemory` ([Reports](format.md#reports), [Recall](format.md#recall)).
- A kind or a layer is **public** with `public: true`
  ([Public kinds](format.md#public-kinds), [Public layers](format.md#public-layers)).
  A param cannot be an entity of a private kind: one that names a thing the
  agent knows by a report takes `contact:`, and its effects reach the entity
  with `targets(param)` ([Attempts](format.md#attempts)).
- A `prompt`'s `with` reads evidence too: no effect local, no global, no entity
  of a private kind. Where it passed one, such as `with: { target: foe }`,
  `observe` the value to the agent before the prompt and read it from `reports`,
  or offer it as a contact.
- An entity of a public kind gets an id that counts its own kind alone, where
  every generated id shared one counter. Give an entity an `id` of its own
  where a scenario's `links` or an engine names it.
- `visible` is for an engine that inspects a match with `match.view` and
  `match.agentView`. A driver never sees through it.

**Timing.**

- v1.1.1 ran a scenario's `end` conditions after every write, and a kind's
  `checks` when a scenario loaded, when a rule created an entity, on a
  referee's changes, and when an engine called `match.violations()`. The ends
  now run at **settlement**, when a whole outer action has finished
  ([Settlement](format.md#settlement)). The checks still run where they did, a
  referee's changes now checking every live entity, and at settlement too, where
  a failed one stops the match with `RuleError('invalid-value')`. `validate` and
  `evaluateEnd` run them where a rule says so. A ruleset whose end condition relied on running after
  every write now has it run after the action. An end that says
  `at: <label>` runs only where an `evaluateEnd: <label>` effect asks for it.
- A suspended action resumes once, and play inside it is bounded
  ([Suspension and limits](format.md#suspension-and-limits)).
- The compiler refuses three faults that v1.1.1 left to play: a cycle of
  derived values on one kind, a `done` outside an intent that a repeating prompt
  offers, and procedures or signals that call themselves without a condition
  ([Static checks](format.md#static-checks)).
- A name every JavaScript object already has, such as `constructor` or
  `toString`, is refused as a name or a scenario's entity id
  ([Names](format.md#names)), and a literal map key is refused when it is not in
  the map's enum or among the seats the ruleset fixes
  ([Addresses](format.md#addresses)).
- Vertical space: a ruleset's `space` may say `vertical: true`, and its maps then
  have `levels` and its cells a `z` ([Vertical space](format.md#vertical-space)).

**Documents and kit.**

- `kit/patterns.yaml` and the standard patterns are format 4.
- A behavior set is format 4. It reads reports, public entities and the public
  map in place of the view. `seat` is not in scope: a score reads the acting
  agent as `actor` when its kind is public. The shipped behavior sets show how.
- v2.0.0 ships these versions of the rulesets: `checkers` 0.4.0, `holdem` 0.5.1,
  `junkyard` 0.5.1, `dnd-5e-2024-slice` 0.7.0 and `second-wind` 0.2.0.
  `battleship` 0.2.1 is new in format 4. A ruleset or extension of your own
  carries its own `version`.

## An engine

Everything below is in [`api.md`](api.md).

- **Drivers.** A driver is a `Seat`, `{ name?, choose(request) }`, and its
  `SeatRequest` is evidence alone: `reports`, `recall`, `entities`, `actor`,
  `game`, `map`, `options` and `pick(count)`. It no longer holds `seat`, `state` or
  `scores`; the deciding seat and agent are on the `Decision` that `match.advance()` returns. `choose` returns a `SeatChoice`:
  an option's index, or `{ index, values }` for an option with `ranges`.
  `UtilitySeat` scores from that request, and measures with the host the
  scenario was loaded with when `bindSeats` or `simulate` makes it. One made
  directly takes it as `new UtilitySeat(behavior, { host })`.
  `RandomSeat`, `UtilitySeat` and `bindSeats` keep their names.
  A driver that read `request.scores(behavior)` wraps `new UtilitySeat(behavior)`
  and hands it the request.
  A driver that sorts or edits the options it is given copies them and
  submits the original index: the decision is frozen.
- **Deciding.** `match.advance()`, `match.submit(index, values?)`,
  `match.choose(query, values?)` and `match.step(seats)` take ranged values.
  A `Decision` holds `seat`, `agent` and `options`, and it and its options are
  frozen. `submit`'s seat-stream position, which a replay passes, is now its
  third argument, after `values`. An index is an integer number: the string
  `"0"` is refused with `no-option`.
  `match.request()` gives the pending driver's request.
  To inspect the pending decision, an engine calls
  [`match.explainChoice(behavior)`](api.md#explaining-a-choice) and reads each
  option's `score` and, for ranged parameters, `chosenValues`. The match
  supplies the seat, agent and options.
  `match.explain()` lists the host's own calls: `distance`, `adjacent`,
  `cellsInRange` and `lineOfSight`.
- **Agents.** `match.adjudicate(seat, agentId, intent, params)` takes the acting
  agent's entity id where it took the acting seat; the deciding seat comes from its declared seat field.
  It refuses a parameter the intent does not declare. What `match.author`
  changes reaches an offer built from reports only when the rules report it
  again ([Referees](matches.md#referees)).
  `match.view(seat)` unions the views of the seat's live agents, and
  the new `match.agentView(agentId)` gives one agent's. A viewer id shared by a live
  agent and a referee seat selects the agent. The `viewer` that an expression's
  `evaluate` takes is a live agent's id or a referee seat, and any other seat is
  refused.
- **Replay and snapshots.** `replay` and `fork` check `log[0]` first and take
  `{ from: snapshot }`. A snapshot is restored with `Match.restore` alone:
  `new Match(registry, scenario, seed, options?)` takes `MatchOptions`
  (`rolls`, `coverage`) as its fourth argument, not a snapshot. A `Snapshot` is plain data with `format: 4`, holds the
  roll queue and any draw not yet committed, and restores in the middle of a
  nested choice. A referee's ruling made while a decision is pending, and the
  first entry of each `author` call made then, are logged with `pending: true`
  so a replay reproduces them. A replay compares every entry.
- **State.** `State` gains `kindIds` and `experience`.
  A write to one key of a map-typed global logs `key` and that entry's `value`,
  where it logged the whole map: a log reader of your own must apply the key.
  The log has `observe`, `withdraw` and `memory` (with `op` one of `forget`,
  `replaceMemory`, `fabricate` and `restoreMemory`), and the other entries that
  [`format.md`](format.md#the-log) lists. An `intent` entry carries `agent`, and `ranged: true` when its
  option had ranged params; a referee's ruling at a pending decision, and the
  first entry of an `author` call made at one, carry `pending: true`.
- **Tools.** `createCoverage(registry)` tracks which rules a match ran;
  `{ rolls }` overrides dice for a test; `playMatch(..., options?)` takes
  `{ coverage }`; `hashMap` and `hashScenario` are exported.
- **Records.** A match record's `logHash` is of the new log, and a record
  counts `overriddenRolls` when dice were overridden. Play the matches of
  stored records again with `playMatch`.
- **Types.** `Seat` and `SeatRequest` change as above. `Evidence`, `Report`,
  `PublicMap`, `PublicGrid`, `PublicPlane`, `PublicEntity`, `RangeSpec`, `SeatChoice`, `MatchOptions`,
  `ForkOptions`, `PlayMatchOptions` and the coverage types are new exports.

## A host

Everything below is in [`host.md`](host.md).

The host is geometry alone: four pure functions of one map, in place of
v1.1.1's six. `loadScenario` calls the factory once per map, and the bundled
strategy calls it again while a match is played, once for each state of the map
it decides on, with the public map: no `id`, no `places`, public layers alone
([When a strategy measures](host.md#when-a-strategy-measures)).

| v1.1.1 | Now |
|---|---|
| `inBounds(cell)`, `neighbors(cell)`, `cellsWithin(cell, range)` | `adjacent(cell)` and `cellsInRange(cell, range)`: every cell on the map, ignoring blocking. Core filters out the cells that block movement and applies closed corners. |
| `lineOfSight(a, b)` | `lineOfSight(a, b, isBlocked)`: core passes the predicate for sight-blocking cells. |
| `cellAt(cell)` | Gone from the host. Core answers it from the ground laid over the map. |
| `distance(a, b)` | Unchanged. |

`adjacent` and `cellsInRange` still answer in row order, which decides option
order and so the log. On a vertical map, which has `levels`, a cell has a `z`
([`host.md`](host.md)).

## If you ran a format 3 build

An unreleased format 3 build had mechanisms that v1.1.1 never shipped, and
format 4 has none of them. Only code written against that build needs these:

- The `checkpoint` effect, `end[].immediate` and `limits.maxCheckpoints`.
  Settlement replaces them.
- The `memory` variable in behavior expressions, and the memory and `perceive`
  mechanism behind it. State what an agent should remember as a report with
  `recall`.
- `stripPerception` and `{ ignorePerception: true }`, and the `perceive` log
  entry.
- `agent.archetype` on a kind, and `AgentSpec.archetype` in the registry.
- `checkpoints`, `checkpointsByLabel` and `memory` on `State`, and
  `MAX_MEMORY_LENGTH`, `AgentMemory`, `MemorySnapshot` and `PerceivedAction`.

## Checking the move

1. Change every document to format 4 and compile it; the compiler names each
   key that no longer exists.
2. Replay nothing from v1.1.1: play again from the seeds.
3. Run a driver against `match.request()` and check it reads only the request.
4. Compare each shipped scenario's outcome against your own, seed by seed. A
   behavior that scored from the whole state now scores from evidence, so its
   winners can differ where the old score read a hidden value.
