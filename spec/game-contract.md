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
  readonly actor?: string                  // the deciding agent, when its kind is public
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

`entities` has one list for each [public kind](../docs/format.md#public-kinds), empty when none
is live, in the order `all.<kind>` gives. Each entry has the public fields
alone. A private kind or field is not mentioned.

`actor` is the deciding agent's id when its kind is public, so it always names
an entry in `entities`. It is absent when the kind is private.
Why: a score may read `actor` for a public kind, and a driver that has the
request alone must be able to work out the same score.

The request has no state, seat union, agent id or subject id, except the ids of
public entities in `entities`, `actor` and `options`. It has no log,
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

In checkers, players and pieces are [public kinds](../docs/format.md#public-kinds), so offers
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
