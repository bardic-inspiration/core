# Format 4 game contract

Release: v2.0.0. Plan: [#103](https://github.com/bardic-inspiration/core/issues/103).

How authors deliver evidence, how drivers act on it and how engines
reproduce play. The [game ontology](game-ontology.md) gives the behavioral
tests. The [reference](../docs/README.md) describes the shipping interfaces.

## Document boundary

Plan: #103.

[Format 4 documents](../docs/format.md#format-4) compile on an internal path.
At the [cutover](#public-cutover) `FORMAT_VERSION` is 4, and the document
types in `src/format.ts`, the schemas, the generated validators and the
published JSON Schemas agree on it.

A signal triggers reactions in the world. A report tells one observer
something. Neither implies the other. Visibility expressions can guide what
the author chooses to report and remain available to engine inspection. They
grant no driver access to state. The host still supplies geometry only, with a
third coordinate where the ruleset declares [vertical
space](../docs/format.md#vertical-space).

## Recognition

Plan: #103.

[Recognition is built](../docs/format.md#recognition): a subject report binds
its key to an entity for one observer, and the observer sees the key alone.
What follows is how a driver acts on a contact.

A current contact remains an apparent target until withdrawn or replaced,
even if its subject is destroyed. The driver can use only the key as a
target. Resolve the binding captured for the selected option, so that a
replacement after the offer cannot redirect the attempt. A rule can still
spend the cost and report an apparent failure when the subject is gone.
A change to a pending decision by a referee discards its bindings and
rebuilds the offer.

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

The effects that edit recall and the transitions they make are
[built](../docs/format.md#recall), as is `recallOf`. What remains is how
recall is read.

Only the resulting values are exposed. A driver cannot detect fabrication
from a tag or a missing sequence number.
A rule can gate testimony on recalled identification, for example with
`recall.identification.exists(r, r.key == 'sword')` when the author
declares an `identification` report. Strategy decay
cannot change that gate. An imported agent receives no other agent's
history merely by taking its seat.

## Settlement

Plan: #103.

Authors use explicit writes to game clocks and named signals for elapsed
time. A driver can age evidence only from information made available to it.

## Suspension and limits

Plan: #103.

Suspend the entire outer action on a nested prompt. Before asking, deliver
only observations already executed. Resume exactly once after submission,
including remaining reactions in authored order and pending
[returned values](../docs/format.md#returned-values).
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

## Public kinds

Plan: #103.

A kind that says `public: true` has no hidden members. Every agent knows, at
every moment, which of its entities are live and the id of each. A field of
such a kind may say `public: true` too, and every agent then knows its value.
A kind or field that says `public: false`, or nothing, is private.
Why: in an open game such as checkers, reporting every piece to every player
before anyone can move one adds work and log entries and protects nothing.

```yaml
kinds:
  player:
    public: true
    agent: { seat: seat }
    fields:
      seat: { type: seat, public: true }
  piece:
    public: true
    fields:
      owner: { type: seat, public: true }
      pos: { type: cell, public: true }
      mined: { type: bool, default: false }     # private

intents:
  step:
    actor: player
    params:
      piece: { type: piece, in: "all.piece.filter(p, p.owner == actor.seat)" }
      to: { type: cell, in: "neighbors(piece.pos)" }
    effects:
      - set: { piece.pos: to }
```

[Evidence scope](../docs/format.md#evidence-scope) gains:

| Expression | Allowed |
|---|---|
| `all.<kind>` | When the kind is public. Its order is creation order, as elsewhere. |
| `e.id` and `e.<field>`, for an entity `e` of a public kind | The id always, a field when it is public. |
| `e.<derived>` | When the derived value has no `visible` and its own expression would compile in evidence scope, with `self` as the entity. |
| `actor` | In the domains, bounds and gates of an intent, and in the scores, goals and parameter suggestions for it, when the intent's `actor` kind is public. It reads as any other entity of that kind. |

Anything else about an entity fails compilation at the expression, naming the
private kind, field or derived value. That includes a link to or from a
public entity: a relation is private. `actor` stays reserved, and is not in
scope in `prompt.with`.

- A parameter may have a public kind as its type. Its value in an option is the
  entity's id, and effects bind the live entity. A parameter of a private kind
  is refused. Such an entity is reached through a [contact](#attempts).
- Refused at compile time (`INV-2`): `public: true` on a field of a private
  kind; on a field whose type names a private kind, at any depth; and on a
  field that also has `visible`.
- A report's fields still hold no entity, public or not. A report that needs to
  name a public one gives its id as a string.
- Creating or destroying a public entity, and writing a public field, are
  disclosures to every agent at that write. The write's own log entry is the
  record, and no `observe` is added.
- An id that core assigns to a public entity counts entities of its own kind
  alone. A count shared with private kinds would show that something hidden had
  been created. An id that an author or a referee writes is theirs to choose,
  and discloses what it says.

A creature that can hide, or pass for another, belongs to a private kind. One
kind cannot be public for some of its entities.
Why: an entity missing from a public list would be news in itself.

## Attempts

Plan: #103.

Retain intent and discrete domain order, gate order and the existing
numeric range and step rules. Public parameters accept only report field
types and [public kinds](#public-kinds). A driver value never identifies an
entity of a private kind. Options are immutable and contain only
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
type PublicEntity = { readonly id: string, readonly fields: Readonly<Record<string, Value>> }
type SeatRequest = {
  readonly reports: Evidence
  readonly recall: Evidence
  readonly entities: Readonly<Record<string, readonly PublicEntity[]>>   // public kinds only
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

`map` is the [public map](../docs/format.md#the-public-map) as the ground stands, so any driver can
work out what the bundled one can. `cells` lists, in the space's order, only
cells whose public values differ from `defaults`. `blocksMove` and
`blocksSight` are present only when every layer their rule reads is public,
and empty when the space has no such rule. The map carries no id, no places
and no mention of a private layer, whose name, values and writes would each
disclose something. An author reports a place an agent should know.

`entities` has one list for each [public kind](#public-kinds), empty when none
is live, in the order `all.<kind>` gives. Each entry has the public fields
alone. A private kind or field is not mentioned.

The request has no state, seat union, agent id or subject id, except the ids of
public entities in `entities` and `options`. It has no log,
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
`perceive` and `checkpoint` with private entries: `observe`, `withdraw` and
`memory` are [built](../docs/format.md#the-log).

`State.experience` replaces the previous action memory and checkpoint
counters. It is built, with each entry storing the current report and binding, base and
edit where present.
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
recall, public entities and the public map.

### Board and sandbox

In checkers, players and pieces are [public kinds](#public-kinds), so offers
read the board directly. Report the piece that must keep jumping. The same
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
restored decisions. Terrain is a [public layer](../docs/format.md#the-public-map), so gates and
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
