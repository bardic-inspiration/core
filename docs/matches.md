# Matches

The rules that hold across areas: how documents are compiled, and how a
match is played, decided, hidden, refereed, logged, and laid on its ground.
A surface's own rules are in its file ([`README.md`](README.md)).

## Compiling

- Every document is checked against a schema, then resolved against what it
  refers to. A document with an unknown key, an unknown name, an ill-typed
  expression, or a `format` other than the one core reads is refused.
- A refusal is a `CompileError` listing every reason found, each with the
  path of what it refuses, not only the first (`INV-2`).
- A base ruleset may be split into [modules](format.md#modules), each naming
  only what it `requires`.
- An extension may change only what its base lists under `open`. Two
  declarations that disagree are a conflict, not a merge.
- An extension, a behavior set, a map, a content document, and a scenario each
  name the ruleset
  `id` and `version` they are written for. The ruleset satisfies a wanted
  version when its major number is the same and it is not older; below
  1.0.0, the minor number must be the same too. Anything else is refused.
- An expression is typed and cannot loop. It reads and writes nothing
  outside the registry's addresses.
- A map is refused when it fails any of its ruleset's criteria, whether it
  is a document or written inline in a scenario. A refused map is never
  handed to a host.
- A scenario's entities are instances of the ruleset's kinds, made as play
  makes them: every field is typed, and every kind check holds on the
  starting state.

## Playing

- A match starts from its seed and its scenario's setup, both written to the
  log, then runs the ruleset's `flow`.
- The flow runs until a prompt needs a decision ([Decisions](#decisions)),
  and goes on when the decision is taken.
- A match ends in one of three ways, each an `end` entry:
  - with the outcome of the first scenario end condition that holds, checked
    at [settlement](format.md#settlement), or for an end with an `at`, where
    an `evaluateEnd` asks;
  - as `{ result: complete }` when the flow runs out;
  - as `{ result: limit }` when a decision is needed and the match has
    already taken the scenario's `limits.maxDecisions` (10,000 when it gives
    none).
- Nothing runs after a match has ended.
- A rule that cannot be carried out raises a `RuleError` saying why, from the
  call that ran it, with what was written before it still in the log. Do not
  play that match on: only a failed check at a settlement or a `validate` is
  raised again by every later call. Among them: a `create` whose instance fails a kind check, a
  settlement where a live entity fails a kind check, a value of the wrong
  type, a write to a cell off the map or one that leaves the cell failing a
  check, a `roll` of fewer
  than zero dice or of a die with no sides, a `done` outside any prompt, and
  a flow that runs a million steps without reaching a decision.
- A kind's checks are enforced when an instance is created, after a
  referee's changes, at every [settlement](format.md#settlement) and at
  `validate`. A rule's `set` does not run
  them; `Match.violations()` reports every check that fails in the current
  state.
- Chance comes only from seeded streams: one for the rules' dice, keyed by
  the match seed, and one for each seat's driver, keyed by the seed and the
  seat. How a seat decides never moves the dice (`INV-3`).

## Decisions

A turn and a reaction use the same decision process. A prompt names a
live agent. The runtime reads its seat from the declared `agent.seat`
field and enumerates options over the agent's evidence. The driver selects
an index and supplies any ranged values. The choice is one `intent` entry
carrying both `seat` and `agent`. See [Decisions](decisions.md) for the
contract and a worked example.

## Hidden information

- The rules see everything. An agent is told what [reports](format.md#reports),
  public kinds and public globals give it, and its options and a behavior's
  scores are worked out from that evidence alone ([Visibility](format.md#visibility)).
- A kind, field, or global may declare `visible` to say which agents see it,
  for an engine that inspects a match through `match.agentView(agent)` and
  `match.view(seat)`.
- When `kind.visible` is `false` for an agent, that entity is absent from
  `all.<kind>`, relation traversals, `state.entities`, and `state.links` in
  that agent's view. An agent is always aware of its own existence, though its
  own fields may still be hidden.
- Reading something hidden in a view throws `RuleError` (`hidden`) unless
  guarded by `aware(e)` / `aware(e, 'f')`.
- A derived value is hidden from an agent whenever anything it reads is.
- `match.view(seat)` includes viewer-independent items always, and
  viewer-dependent items when any live agent of `seat` is aware of them. A
  referee seat sees the unfiltered `match.state`.
- The full log contains setup and hidden writes.

**What an engine can share.** A view filters declared game data. It still
carries runtime details such as `rng`, `streams`, and `nextId`. Entity
references use match ids. A view leaves out only what a `visible` hides, not
what is merely private. When a ruleset says `visible` nowhere, the view is the
state itself, every agent's reports included. Treat these as engine interfaces. A client
that must keep secrets needs a deliberate selection of player-visible data.
Keep the full log, snapshots, referee tools and gate diagnostics private.

## Referees

- A scenario marks a seat as a referee. Only a referee may author changes
  or make rulings, and only while the match has not ended.
- An authored change is a create, a set, a destroy, a link, an unlink, or a
  write to a mutable cell layer. Each must be something the ruleset
  declares, typed as it declares it. The changes of one call are applied
  together or not at all. Core checks every surviving entity against the
  final batch before committing it. A rejected batch leaves the log, state
  and pending decision intact.
- A ruling makes an intent happen for an acting agent, whatever is on offer;
  the deciding seat is derived from that agent's declared `agent.seat` field.
  Its params are type-checked; its gates are not evaluated.
- A change or a ruling made while a decision is pending sets that decision
  aside; the prompt asks again afterwards. An authored change tells no agent
  anything, and no rule runs because of it: an offer built from reports stays as
  it was until the rules report again.
- Every entry a referee authors carries `by`, the referee's seat. A ruling, or
  the first entry of a call's changes, also carries `pending: true` when a
  decision was pending ([the log](format.md#the-log)).

## The log, replay, and forks

- Each write, roll, decision, and signal is one entry, numbered by `seq`
  from 0. An entry made under an intent or a signal carries that entry's
  `seq` as `cause`.
- A write that changes nothing in a cell layer makes no entry.
- `fold` of a log, or of any prefix of it, gives the state at that point,
  the seats' streams included (`INV-4`).
- `replay` puts a log's decisions, referee changes, and rulings back through
  the rules, each where the log has it. It fails at the first entry the
  rules would now write differently, and at a recorded decision that is no
  longer an option, naming the entry.
- `fork` returns the match as it stood when a given decision was about to be
  made. Choosing the same again plays out the same match. An entry that is
  not a decision cannot be forked at.
- A snapshot is taken while a decision is pending. A match restored from
  one plays on as the original would have. `replay` and `fork` may start
  from a snapshot of the same log.
  A restore or a fork checks the snapshot against its own log, and
  against the log it replays, before it runs anything
  ([snapshots](api.md#snapshots)).
- A record is worked out from a log alone, and only from the log of a match
  that has ended. It holds nothing that differs between two runs of the same
  seed.

## The ground

- A map document is never changed. A match holds its writes to mutable
  layers in its state; the ground is the map with those laid over it.
- Expressions answer from the ground as it stands, so a write takes effect
  from the next expression on.
- A grid host answers pure geometry. A match's is built once per map, in
  `loadScenario`; the bundled strategy [builds its
  own](host.md#when-a-strategy-measures) for each decision. A write to one cell updates only that cell's overlay and
  recomputes `blocksMove` and `blocksSight` for that cell alone.
- `scenario.mapAt(state)` is materialized lazily and memoized by
  `state.ground` identity, returning the same object for the same
  `state.ground`.
- Two matches on one map do not see each other's writes.

## Limits

What core does not do.

- Space is a square grid, flat or [vertical](format.md#vertical-space), or a
  plane with no grid.
- A plane with no grid has a size and places. No rule can ask a spatial
  question of it, and no host is built for it.
- The two space rules read one cell's layers and nothing else.
- A log does not hold its map; it holds what play changed on it.
- A write to one key of a map-typed global logs `{ t: 'global', field, key, value }` and `apply` updates only `draft.game[field][key]`; a whole-map write logs `{ t: 'global', field, value }`.
- Core tracks read dependencies for cached derived values, scenario end conditions, settlement kind checks, and evidence settling so unaffected entries are carried across state transitions and only expressions whose dependencies changed are re-evaluated.
