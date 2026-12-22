# Format 4 game contract

Release: v2.0.0. Plan: [#103](https://github.com/bardic-inspiration/core/issues/103).

How authors deliver evidence, how drivers act on it and how engines
reproduce play. The [game ontology](game-ontology.md) gives the behavioral
tests. The [reference](../docs/README.md) describes the shipping interfaces.

## Document boundary

Plan: #103.

`FORMAT_VERSION` is 4. The document types in `src/format.ts`, closed schemas
in `src/schemas.ts`, generated validators and published JSON Schemas agree.
Every input document requires `format: 4`. A mismatched version produces a
`CompileError` at `format` naming expected and received versions before
resolution. A missing key, unknown name, duplicate declaration, invalid
type or reference across a closed extension boundary is a compile error
at the offending path. Report all independent errors within the accepted
format. Kit expansion and extension order retain their existing meaning.

A ruleset adds `reports` beside `signals`. Each key declares one report type.
A signal triggers reactions in the world. A report tells one observer
something. Neither implies the other. Visibility expressions can guide what
the author chooses to report and remain available to engine inspection. They
grant no driver access to state. A cell layer may declare
[`public`](#public-map). The host still supplies geometry only, with a third
coordinate where the ruleset declares [vertical
space](../SPEC.md#vertical-space).

## Reports

Plan: #103.

`reports.<name>` has `fields: Record<string, string>`, an optional `subject`
naming a kind and an optional [`recall: false`](#recall). Field types are
bool, int, number, string, enum, cell or lists of these values. A cell has the
coordinates its space has. No entity handles, seat references or untyped
objects cross this boundary. For example, a shot can disclose a result while a
contact can identify an apparent target.

```yaml
reports:
  shot:
    fields: { square: string, hit: bool }
  contact:
    subject: creature
    fields: { description: string }
```

After testing occupancy in the firing intent, deliver the result.

```yaml
- observe:
    to: actor
    report: shot
    key: square
    with: { square: square, hit: occupied }
```

`observe: { to, report, key, with, subject? }` executes once at its position
in an effect list. Evaluate `to` (one live agent), `key` (nonempty string),
each field in `with` and any `subject` in the authoritative effect scope.
`report` is a literal name. Require exactly the declared fields and require
a live subject of the declared kind exactly when specified. Validate before
writing. Invalid runtime values raise `RuleError('invalid-value')` without a
partial delivery. Use `each` to deliver to several agents in authored order.

A delivery appends an immutable observation and replaces the current report at
the observer's `(report, key)`. It also establishes a fresh recall entry
there. `withdraw: { to, report, key }` removes the current report and its
targeting permission only. Without `key` it removes every current report of
that type from that observer, as one log entry. Withdrawing an absent report
does nothing. Repeated observations are distinct events even when values
match. No prompt, checkpoint, turn change or later read is needed. A ruleset
can send initial reports in the opening flow before its first prompt and final
reports before the effect that ends play.
Why `key` is optional: a rule cannot list what an agent currently holds, so
clearing last turn's legal moves would mean working out their keys again.

The author explicitly discloses the report name, key, payload, recipient's
receipt and position in that recipient's stream. A string made from a
secret is a disclosure too. The compiler cannot infer which such strings
are intentional. Use the [paired tests](game-ontology.md#paired-tests)
to check the authored policy. No automatic report includes log positions,
causes, match ids, hidden writes or timestamps.

## Recognition

Plan: #103.

A subject report privately associates its key with an entity for this
observer. A visible key is an authored name such as `masked`, independent
of allocation order. Reuse across encounters asserts recognition. A new
key asserts no link. Rebinding a key can express mistaken recognition.
A second observer's mapping is independent even on the same seat.
A replacement affects subsequent offers only. A remembered report carries
no live reference.

A current contact remains an apparent target until withdrawn or replaced,
even if its subject is destroyed. Resolve the binding captured for the
selected option. Destruction leaves no live target and cannot redirect
the attempt to a new entity reusing an id. The private binding therefore
includes the subject's creation event. A rule can still spend the cost
and report an apparent failure. A change to a pending decision by a
referee discards its bindings and rebuilds the offer.

For example, the guard receives a contact while the bystander sees only
the transfer. Here `stranger` is a private entity binding and the driver
can use only the key `masked` as a target.

```yaml
- observe:
    to: guard
    report: contact
    key: "'masked'"
    subject: stranger
    with: { description: "'a person in a mask'" }
- withdraw: { to: guard, report: contact, key: "'masked'" }
```

After withdrawal the guard can recall the description but cannot target
the absent figure. A second encounter under the key `guest` discloses no
identity link.

## Recall

Plan: #103.

Each agent has a base of observed values and, per `(report, key)`, at most
one active edit. The following effects take `to`, `report` and `key` as for
`observe`. Payloads obey the same field types. Edits never supply a subject.

| Effect | Transition |
|---|---|
| `forget: { to, report, key? }` | Hide the recalled value while preserving its base. Without `key`, do so for every recalled value of that type, as one log entry. |
| `replaceMemory: { to, report, key, with }` | Substitute a value for a key with an observation. |
| `fabricate: { to, report, key, with }` | Supply recall for a key with no observation. |
| `restoreMemory: { to, report, key }` | Clear the edit. Restore the original observed value or remove a fabrication. |

A new edit supersedes the active edit. Forgetting a key requires a recalled
value. Forgetting a whole type that has none does nothing. A replacement
requires an observed base. Fabrication requires neither base nor edit.
Restoration requires an edit. Invalid operations fail before writing. A fresh
observation of that key supersedes the base and clears any edit. Earlier log
prefixes never change. To retain multiple sightings use distinct keys.

A report type with `recall: false` is current evidence only. Its deliveries
leave nothing to recall. It has no entry under `recall` or `recallOf`, and an
expression or a recall effect that names it there fails compilation. Use it
for what is stale once replaced, such as the legal moves of one turn.

Core sets no limit on how many keys an agent holds. Recall grows with the
distinct keys a ruleset uses, not with the length of play, so a ruleset that
names each sighting apart also forgets them.
Why: a limit has to drop something, and dropping an entry would silently
change what a rule gated on recall allows.

Only the resulting values are exposed. A driver cannot detect fabrication
from a tag or a missing sequence number. Forgetting affects recall alone,
so withdraw the current report too if it must no longer be visible.
A rule can gate testimony on recalled identification, for example with
`recall.identification.exists(r, r.key == 'sword')` when the author
declares an `identification` report. Strategy decay
cannot change that gate. An imported agent receives no other agent's
history merely by taking its seat.

## Evidence expressions

Plan: #103.

In the deciding agent's expression scope, `reports.<name>` and
`recall.<name>` are typed lists of `{ key: string, fields: ... }`, one
entry per current or recalled key respectively. Order by key in UTF-16
order, never by private entity id. A declared type with no entries gives
an empty list. A rule outside a decision can explicitly query
`recallOf(agent).<name>` for a live agent. It cannot query a driver's
guesses, preferences or weights.

Compile `prompt.with`, parameter domains and bounds, gates, helpers,
scores, goals and parameter suggestions in evidence scope. Allow the two
lists, immutable public constants, the [public map](#public-map), pure value
operations and prior public parameters where already in scope. Reject direct
or transitive reads of world globals, entities, effect locals, other
observers, private layers and random streams. A private value must be
conveyed deliberately before it can bind a public parameter. In particular
`with: { secret: game.secret }` fails compilation at the binding. An intent
declares `actor: <agentKind>`. Check this against every prompt and ruling.
Bind the live entity as `actor` in effects only, outside public parameters.
Reserve that name there. Selecting whom to prompt remains an authoritative
rule and the occurrence of the prompt is observable.

## Public map

Plan: #103.

A cell layer may declare `public: true`: every agent knows its value in every
cell, at every moment. A layer that does not say so is private, and
`public: false` is the same as leaving it out.

```yaml
space:
  layers:
    terrain: { type: terrain, default: open, mutable: true, public: true }
    trap: { type: bool, default: false }
  blocksMove: "cell.terrain == 'rock'"
  blocksSight: "cell.terrain == 'rock'"
```

In evidence scope:

| Expression | Allowed |
|---|---|
| `distance`, cell arithmetic and `space`'s dimensions and unit | Always. They read no layer. |
| `cellAt(c).<layer>` | When that layer is public. |
| `inBounds`, `neighbors`, `cellsWithin` | When every layer `blocksMove` reads is public, or the space has no `blocksMove`. |
| `lineOfSight` | When every layer `blocksSight` reads is public, or the space has no `blocksSight`. |

Anything else fails compilation at the expression, naming the private layer.
The answers come from the ground as it stands, so a write to a public layer
is a disclosure to every agent at that write, whether or not it saw the
cause. Its `ground` entry is the record, and no `observe` is added. An author
who wants only some agents to learn of a change keeps the layer private and
reports it. Rules outside evidence scope read every layer, public or not.

A private layer that blocks movement closes `neighbors` to gates and scores
altogether. For a secret wall in an otherwise public map, leave its layer out
of `blocksMove` and resolve the collision in the intent's effects, as for any
[attempt](#attempts).

Why: a step scored without the map needs a report for each nearby square and
each enemy, which made a small skirmish's log several times larger for the
same play. Private is the default so that a forgotten declaration fails to
compile instead of revealing a trap.

## Settlement

Plan: #103.

A **root action** starts with an accepted choice or referee ruling outside
any unresolved action. Nested intents, calls, signals and reactions share
that root. Settling it means returning from all that work before the
surrounding flow resumes. Each iteration of a repeating top-level prompt
starts a new root. Setup and normal flow exhaustion also settle. A referee
batch outside a root settles on commit. During a suspended root the
batch still validates atomically but ordinary victory waits for the
root. Settle once per boundary, never after a terminal result.

1. Check all affected live entities in deterministic order (entity id,
   then check declaration). Creation and type, reference and map safety
   checks remain immediate. Referee edits still validate atomically.
2. Evaluate ordinary scenario ends in declaration order. Record the first
   matching outcome and stop. If the exhausted flow has no winner, record
   generic completion only after this pass.

Two independent effects allow earlier intervention. `validate: true`
runs the checks alone. `evaluateEnd: label` evaluates just the conditions
with that literal `end[].at` label in declaration order at this point.
Unlabelled conditions run only at settlement. Reject an unknown schedule
label. Neither effect advances time, delivers evidence or implies rollback.
A failed check stops play with `RuleError('invalid-value')` identifying the
entity and failed check. Earlier valid writes stay in the log. Never check
victory after a failed validation at the same settlement.

`checkpoint`, `end[].immediate` and `limits.maxCheckpoints` are rejected.
Authors use explicit writes to game clocks and named signals for elapsed
time. A driver can age evidence only from information made available to it.
Adding an unused declaration cannot change execution.

## Suspension and limits

Plan: #103.

Suspend the entire outer action on a nested prompt. Before asking, deliver
only observations already executed. Resume exactly once after submission,
including remaining reactions in authored order and pending
[returned values](../SPEC.md#returned-values).
A no-option branch runs its normal fallback without inventing a choice.

For example, report an injury to the healer before the rescue prompt.
After the response, report the resulting health to the party. A successful
rescue prevents ordinary defeat. Declining produces one defeat after the
second report. An explicit earlier exit stops the remaining work, including
any pending reports. Suspension itself performs no check or disclosure.

Keep the independent step guard of 1,000,000 interpreter steps per advance
and the scenario decision cap (default 10,000). Exhausting the step guard
raises `RuleError('limit')`. Needing another decision at the cap logs a
terminal limit before requesting a driver. No report, clock change,
signal, procedure return or empty prompt resets the step guard. Scenario
limits on rounds or hands are ordinary authored end conditions.

## Attempts

Plan: #103.

Retain intent and discrete domain order, gate order and the existing
numeric range and step rules. Public parameters accept only report field
types. No authoritative object is a legal driver value. Options are immutable and contain only
`{ intent, params, ranges? }` in public values. A subject parameter uses
`{ type: string, contact: <reportName> }`. Its domain is the ordered list
of current keys of that subject report. An optional `in` restricts it to
a subset, preserving the list order. Unknown or duplicate keys cannot add
targets. Refuse `contact` on any other type or a report without a subject.
In effects, `targets(param)` returns a typed list of zero or one live
entities from the captured private binding. Never test its length in a gate.

```yaml
intents:
  charm:
    actor: creature
    params:
      mark: { type: string, contact: contact }
    effects:
      - set: { actor.slots: "actor.slots - 1" }
      - each: target
        in: "targets(mark)"
        do:
          - if: "target.humanoid"
            then:
              - emit: charm.attempted
                with: { target: target }
```

This excerpt assumes a prompt with an available slot. The rule separately
reports the apparent result. An immune target and a saving target can
produce the same report. A rejected index or ranged value has no world
effect, commits no draw and preserves the pending offer. A valid failed
attempt logs the choice and runs its costs exactly once. Late failure
cannot retroactively invalidate it. Invalid player submissions report
only the public index, parameter or bound. Engine errors stay privileged.

## Driver requests

Plan: #103.

`src/index.ts` exports these types. The two evidence maps contain all declared
report types, `recall` without those declared `recall: false`. Lists and their
nested values are immutable.

```ts
type Report = { readonly key: string, readonly fields: Readonly<Record<string, Value>> }
type Evidence = Readonly<Record<string, readonly Report[]>>
type PublicMap = {
  readonly grid: 'square'
  readonly adjacency: 4 | 8
  readonly corners: 'open' | 'closed'
  readonly unit: number
  readonly width: number
  readonly height: number
  readonly levels?: number                 // a vertical space only
  readonly defaults: CellValues            // public layers only
  readonly cells: readonly (Point & { readonly values: CellValues })[]
  readonly blocksMove?: readonly Point[]
  readonly blocksSight?: readonly Point[]
}
type SeatRequest = {
  readonly reports: Evidence
  readonly recall: Evidence
  readonly map?: PublicMap                 // absent without a grid
  readonly options: readonly Option[]
  pick(count: number): number
}
```

`Match.request()` returns this request for the pending agent.
`Match.advance()` retains the engine's `Decision` with seat and agent ids
for routing. Pass the request alone to a player, including a manual UI.
`Seat.choose(request)` and `SeatChoice` keep index and optional ranged
values. The engine can read current `{ reports, recall }` via
`Match.experience(agentId)` for a live agent, even without a prompt.
An engine presenting transient reports consumes the delivery events in
order, sending only the recipient's public report values. A later request
does not resend withdrawn observations or a history of edits.

`map` is the [public map](#public-map) as the ground stands, so any driver can
work out what the bundled one can. `cells` lists, in the space's order, only
cells whose public values differ from `defaults`. `blocksMove` and
`blocksSight` are present only when every layer their rule reads is public,
and empty when the space has no such rule. The map carries no id, no places
and no mention of a private layer, whose name, values and writes would each
disclose something. An author reports a place an agent should know.

The request has no state, seat union, raw agent or subject id, log,
diagnostic, private metadata or arbitrary query callbacks. `pick` uses
the deciding seat's independent stream. It reveals only the requested
bounded draw. A stale request cannot draw for a different decision.
It raises `RuleError('no-decision')` before consuming a draw.
The utility driver evaluates its compiled behavior on the same evidence
and options as any other driver. A random driver needs only options and
draws. Neither stores evidence across requests.

Remove request methods `scores` and `chooseParams`. Engine scoring and
choice inspection evaluate the same pure behavior on the pending evidence.
`Match.explain()`, unrestricted expression evaluation, `view`, `agentView`,
state, log and snapshots stay engine-only. A player-facing strategy
explanation uses only the request and its own profile. The engine is
responsible for withholding privileged interfaces from untrusted clients.

## Authoritative log

Plan: #103.

The seed entry stamps format 4 and the existing rule, map and scenario
metadata. Include schedules in `hashScenario`. A change to declared report
types requires a matching ruleset version change.
`GameEvent` retains ordered `seq` and optional parent `cause`. Replace
`perceive` and `checkpoint` with these private entries. Each has
`agent`, `report` and `key` strings in addition to the fields below. `key` is
absent only from a `withdraw` or `forget` of a whole report type.

| Tag | Additional data | Fold operation |
|---|---|---|
| `observe` | `fields: Record<string, Value>`, optional `subject: { id: string, created: number }`, `recall: false` for a type declared so | Replace current and base values, clear edit, set private binding. With `recall: false`, replace the current value and binding alone. |
| `withdraw` | None | Remove current value and binding. Without `key`, those of every key of that report. |
| `memory` | `op: 'forget' \| 'replaceMemory' \| 'fabricate' \| 'restoreMemory'`, `fields` only for replacement or fabrication | Apply the [recall transition](#recall). A `forget` without `key` applies to every recalled key of that report. |

`State.experience` replaces the previous action memory and checkpoint
counters. It is keyed by live agent id, then report name and key. Each
entry stores the current report and binding, base and edit where present.
Destroying an observer drops its state. The log retains earlier deliveries.
Index private subjects by creation event so destruction cannot grant new
access. Unrelated agents' evidence is structurally shared across writes.

An `intent` logs the actual seat and agent, public selection and ranged
values, option count, any committed draw position and cause. Private
targets are reproducible from the prefix. Replay compares all entries
including evidence, cause and order. A difference raises
`RuleError('diverged')` at the first differing entry. `fold` works on
every valid prefix, including the empty prefix, without consulting a
driver or running expressions. `hashLog` covers all evidence. Match
records summarize the new event tags and omit checkpoint counters.

Remove `stripPerception` and `ignorePerception`. Any build-step import
uses complete format 4 logs. Replay needs the evidence events
to reconstruct the options. A stripped log still contains world secrets.

## Continuations

Plan: #103.

`Snapshot` requires `format: 4`, full log and matching state, seed,
execution frames, open root and pending decision bindings, decision
count, any uncommitted draw and remaining roll overrides. It retains
report, recall and recognition data through the state. No driver object
or strategy cache travels in a snapshot.

Before executing or restoring, validate the format and seed metadata,
including scenario and map hashes, ruleset and extension identity and
compatible versions. Reject a legacy, missing or mismatched format with
`RuleError('diverged')` identifying the input and expected format.
A snapshot offered to replay or fork must match the source log prefix.
A restored offer, its private bindings and the evidence must agree with
that prefix. Reject inconsistent state or bindings before asking a driver.

Fork only at a decision. Restore and reselect the original option to
obtain the same continuation with the same inputs. A branch that corrects
a memory must not alter the original. Test after a seat draw and inside
the damage reaction, including pending return values and a queued roll.

## Fixture migration

Plan: #103.

Port each ruleset with its own version bump and matching dependencies.
Name the observation points, clocks, validation and end schedules. Replace
each fixture and its records in place. Never update a golden hash to hide
a disclosure.

### Shared inputs

The kit, test helpers, schemas and examples accept an entire format 4
project. Keep one small, self-contained input of each kind with another
format number for rejection tests. A minimal package consumer can load,
drive, save and replay a game.
The test comparator captures the new request in full, including reports,
recall and the public map.

### Board and sandbox

In checkers, report the board and legal movement inputs. The same
position gives the same forced capture and ordered continuations. In
junkyard, report the acting machine's parts, withdraw a lost part and
advance the game clock by the declared tick. At the end of each tick
validate and evaluate the scheduled stop explicitly, even when no
machine acts.

### Cards

Hold'em reports bets, private hands and a contested showdown explicitly.
Withdraw shown cards before the next hand. Use distinct keys for separate
hands or explicitly clear recall when required by the game. Preserve
range bounds, side-pot accounting and the exclusion of folded cards.
Evaluate the scenario end after payout and concealment, including when
there is no further prompt.

### Tactical play

The 5e ruleset, maps, extensions and profiles express per-creature sight and
reaction offers. Test a ward, an opportunity attack and a nested counter with
restored decisions. Terrain is a [public layer](#public-map), so gates and
scores ask the map about steps, cover and sight. They cannot ask it about a
private layer or an unreported creature. If more content is present at
cutover, apply the same evidence and replay checks to it.

## Public cutover

Plan: #103.

The published package, schemas, kit and Node and browser entry points
agree on one format. Regenerate validators, kit and records together.
Compare seeds 1–40 for each scenario, explain changed outcomes and verify
raw cross-platform log equality for the browser suite. Recheck the
[quality bars](../docs/architecture.md#quality-bars), including the cost of
an unrelated write. The host's four functions, platform constraints,
rules' dice and separation of seat streams are unchanged.

| Input to the new runtime | Required result |
|---|---|
| Older ruleset, extension, behavior, kit, scenario or map | Refuse at document validation with the received format. |
| Older log in replay, fork, nonempty fold or summarization | Raise `RuleError('diverged')` at the seed before processing later entries. |
| Older or unversioned snapshot, including `from` | Refuse before executing a frame or applying a draw. |
| Current compatible input | Load, fold, replay or resume normally. |

The migration guide covers one step, from v1.1.1 to v2.0.0, for an author,
an engine and a host. It includes every breaking change since v1.1.1, not
only format 4's. Documents and logs written for v1.1.1 play on v1.1.1, which
stays on npm. No automatic conversion, silent fallback, mixed-format play or
rewriting historical evidence. Core's package version changes only in the
release PR.
