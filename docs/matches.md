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
- An extension may change only what its base lists under `open`. Two
  declarations that disagree are a conflict, not a merge.
- An extension, a behavior set, a map, and a scenario each name the ruleset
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
  - with the outcome of the first scenario end condition that holds. In format
    4 this is [settlement](format.md#settlement). In format 3, when a
    ruleset declares no `checkpoint` effects, end conditions are checked in
    declaration order once after setup and after every write a rule or a
    referee makes. When a ruleset declares at least one `checkpoint`, end
    conditions run after setup (for conditions without `at`) and at
    checkpoints whose label matches `at` (or any checkpoint when `at` is
    absent), never mid-rule between writes — except conditions marked
    `immediate: true`, which also run after every write;
  - as `{ result: complete }` when the flow runs out;
  - as `{ result: limit }` when a decision is needed and the match has
    already taken the scenario's `limits.maxDecisions` (10,000 when it gives
    none), or as `{ result: limit, limit: 'checkpoints', label }` when a
    checkpoint reaches `limits.maxCheckpoints` (either an integer bounding
    total checkpoints or a per-label map).
- When a `checkpoint` effect executes, it runs in exact order:
  1. logs `{ t: 'checkpoint', seq, label, count, cause? }` and increments
     `state.checkpoints` and `state.checkpointsByLabel[label]`;
  2. evaluates kind `checks` on live entities, throwing `RuleError`
     (`invalid-value`) listing entity id and message on failure;
  3. settles every live agent's perception against what it was last aware of,
     logging `t: 'perceive'` entries (`lost` / `seen`);
  4. evaluates scenario `end` conditions in declaration order whose `at` is
     absent or equals `label`, ending the match on the first that holds;
  5. checks `limits.maxCheckpoints`, ending the match with
     `{ result: 'limit', limit: 'checkpoints', label }` when reached.
- Nothing runs after a match has ended.
- A rule that cannot be carried out stops the match with a `RuleError`
  saying why. Among them: a `create` whose instance fails a kind check, a
  `checkpoint` where a live entity fails a kind check, a value of the wrong
  type, a write to a cell off the map or one that leaves the cell failing a
  check, a read of a value hidden from the deciding agent, a `roll` of fewer
  than zero dice or of a die with no sides, a `done` outside any prompt, and
  a flow that runs a million steps without reaching a decision.
- A kind's checks are enforced when an instance is created, after a
  referee's changes, and at every `checkpoint` (in format 4, at every
  [settlement](format.md#settlement) and at `validate`). A rule's `set` does not run
  them; `Match.violations()` reports every check that fails in the current
  state.
- Chance comes only from seeded streams: one for the rules' dice, keyed by
  the match seed, and one for each seat's driver, keyed by the seed and the
  seat. How a seat decides never moves the dice (`INV-3`).

Declaring a checkpoint and executing one have different consequences.
Even an uncalled procedure that declares the only checkpoint changes
when end conditions run and which [memory clock](decisions.md#memory)
applies. If the flow finishes without reaching a checkpoint, an ordinary
win condition that became true during play can go unchecked. The
[design for independent boundaries](../spec/game-ontology.md#what-ends-when-a-block-ends)
addresses that distinction.

## Decisions

A turn and a reaction use the same decision process. A prompt names a
live agent. The runtime reads its seat from the declared `agent.seat`
field and enumerates options through the agent's view. The driver selects
an index and supplies any ranged values. The choice is one `intent` entry
carrying both `seat` and `agent`. See [Decisions](decisions.md) for the
contract and a worked example.

## Hidden information

- A kind, field, or global may declare `visible` to say which agents see it.
  The rules see everything.
- An agent's options, and a behavior's scores for them, are worked out through
  the deciding agent's view (`match.agentView(agent)`).
- When `kind.visible` is `false` for an agent, that entity is absent from
  `all.<kind>`, relation traversals, `state.entities`, and `state.links` in
  that agent's view. An agent is always aware of its own existence, though its
  own fields may still be hidden.
- In intent domains and gates, reading something hidden omits that candidate
  and `match.explain()` reports it as `hidden`. In behavior expressions,
  reading something hidden throws `RuleError` (`hidden`) unless guarded by
  `aware(e)` / `aware(e, 'f')`.
- A derived value is hidden from an agent whenever anything it reads is.
- `match.view(seat)` includes viewer-independent items always, and
  viewer-dependent items when any live agent of `seat` is aware of them. A
  referee seat sees the unfiltered `match.state`.
- The full log contains setup and hidden writes. Removing `perceive` entries
  with [`stripPerception`](api.md#replay-and-forks) leaves those secrets in
  place.

**What an engine can share.** A view filters declared game data. It still
carries runtime details such as `rng`, `streams`, `nextId` and checkpoint
counts. Entity references use match ids. When the ruleset has no secrets,
the view can be the state itself. Treat these as engine interfaces. A client
that must keep secrets needs a deliberate selection of player-visible data.
Keep the full log, snapshots, referee tools and gate diagnostics private.
See [agent perception](../SPEC.md#agent-perception) for the stronger
guarantee under design.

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
  aside; the prompt asks again afterwards.
- Every entry a referee authors carries `by`, the referee's seat.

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
  In format 4 a restore or a fork checks the snapshot against its own log, and
  against the log it replays, before it runs anything
  ([snapshots](api.md#snapshots-in-format-4)).
- A record is worked out from a log alone, and only from the log of a match
  that has ended. It holds nothing that differs between two runs of the same
  seed.

## The ground

- A map document is never changed. A match holds its writes to mutable
  layers in its state; the ground is the map with those laid over it.
- Expressions answer from the ground as it stands, so a write takes effect
  from the next expression on.
- A grid host answers pure geometry and is built once per map in
  `loadScenario`. A write to one cell updates only that cell's overlay and
  recomputes `blocksMove` and `blocksSight` for that cell alone.
- `scenario.mapAt(state)` is materialized lazily and memoized by
  `state.ground` identity, returning the same object for the same
  `state.ground`.
- Two matches on one map do not see each other's writes.

## Limits

What core does not do.

- Space is a two-dimensional square grid, or a plane with no grid.
  `space.vertical` is refused.
- A plane with no grid has a size and places. No rule can ask a spatial
  question of it, and no host is built for it.
- The two space rules read one cell's layers and nothing else.
- An intent chosen at a prompt returns no value to the effects that
  prompted it, and a signal returns none to what emitted it.
- A log does not hold its map; it holds what play changed on it.
- A write to one key of a map-typed global logs `{ t: 'global', field, key, value }` and `apply` updates only `draft.game[field][key]`; a whole-map write logs `{ t: 'global', field, value }`.
- Core tracks read dependencies for cached derived values, scenario end conditions, checkpoint kind checks, and perception settling so unaffected entries are carried across state transitions and only expressions whose dependencies changed are re-evaluated.
