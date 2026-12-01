# core — Specification

Design that isn't built yet: what to build next. What is built is described
in [`docs/`](docs/README.md), and the two never overlap. A PR that builds part
of this file describes it in `docs/` and deletes it here, and a release
leaves here only what it did not build
([`AGENTS.md`](AGENTS.md) "Docs and the spec"). How to write and use it:
[`docs/spec-driven-development.md`](docs/spec-driven-development.md).

The spec covers three releases, v1.1.0, v2.0.0, and v2.1.0, and every
section names the release that builds it on its first line. The rules the design must keep are
[`docs/architecture.md`](docs/architecture.md) "Invariants", and the nouns it
uses are defined in its "Concepts".

| Read | For |
|---|---|
| [`spec/package.md`](spec/package.md) | Core as a package (v1.1.0): publishing to npm, entry points, validators without `new Function`, batch simulation, choosing by intent, error codes, and reading a project from disk. |
| [`spec/decisions.md`](spec/decisions.md) | How agents decide: awareness, memory, and ranged decisions (v2.0.0); remembering with decay, prediction, considerations and profiles, selection, deterministic math, explaining a choice, path distance, and exposed measures (v2.1.0). |
| [`spec/srd-ruleset.md`](spec/srd-ruleset.md) | The SRD 5.2 ruleset (v2.1.0): the document hierarchy, modules, content, characters, monsters, the coverage ledger, and five-layer testing. |
| [`spec/decisions-brief.md`](spec/decisions-brief.md) | Decision directions after v2.1.0 (`Plan: #28`, not contract): lookahead, hidden-value inference, reflection, and cross-match memory. |

## Objectives

### v1.1.0 — core as a package

v1.1.0 makes core something a game in another repository installs and tests
with, adding to v1.0.0's API without changing it. It builds the whole of
[`spec/package.md`](spec/package.md).

It is reached when:

- a game installs `@bardic-inspiration/core` from npm by version range, and
  imports every entry point with plain `node`, with no build step of its
  own;
- a page with a strict content security policy runs core with every
  document validated;
- `simulate` plays a matrix of scenarios, drivers, and seeds, verifies each
  match, and hands back records and logs, serially or across worker
  threads with the same results;
- a test chooses an option by intent and params, and asserts on an error's
  code rather than its message.

### v2.0.0 — the contract

v2.0.0 holds every breaking change this spec makes. It settles each surface
something outside core depends on — the format's shape, the host contract,
the decision a seat is shown, and the log — so that v2.1.0 only adds.

It builds: [Format version 3](#format-version-3), [Agents and
props](#agents-and-props), [Checkpoints, end conditions, and kind
checks](#checkpoints-end-conditions-and-kind-checks), [Compile-time static
checks](#compile-time-static-checks), [Log metadata](#log-metadata), [The
roll override](#the-roll-override), [Rule coverage](#rule-coverage), the
[Geometry-only grid host](#geometry-only-grid-host), [Work in proportion to
change](#work-in-proportion-to-change), and
[`spec/decisions.md`](spec/decisions.md) "Awareness", "Memory", and
"Decisions with large ranges".

It is reached when:

- every shipped ruleset, behavior set, map, and scenario is `format: 3`;
  every shipped ruleset whose seats decide declares an agent kind; and every
  option is worked out through the deciding agent's view;
- a match records what each agent perceived, and `fold`, `replay`, `fork`,
  and snapshots reproduce every agent's memory;
- a decision with a wide numeric parameter is offered as one option with a
  range, and hold 'em's raise is one;
- the grid host answers geometry only and is built once per map;
- `replay` refuses a log it cannot replay before running any rule, naming
  why;
- no rule test searches for a seed;
- each case under [Work in proportion to
  change](#work-in-proportion-to-change) is held by a test that counts the
  work.

### v2.1.0 — the build-out

v2.1.0 adds to the format, the behavior format, and the exported API, and
breaks nothing v2.0.0 settles: every document v2.0.0 accepts is accepted and
plays the same, and every engine, host, and log reader written for v2.0.0
works unchanged. A change v2.1.0 turns out to need that would break one of
these is a major version of its own, not part of v2.1.0.

It builds: [Returned values](#returned-values),
[Modules](#modules), [Composed derived values](#composed-derived-values),
[The content level](#the-content-level), [Fixture rulesets and kit
patterns](#fixture-rulesets-and-kit-patterns), the whole of
[`spec/srd-ruleset.md`](spec/srd-ruleset.md), and the rest of
[`spec/decisions.md`](spec/decisions.md).

It is reached when:

- `dnd-5e-2024` models SRD 5.2 combat: every combat rule unit in its ledger
  is `modelled`, `stubbed`, `referee`, or `excluded` with a reason
  ([`spec/srd-ruleset.md`](spec/srd-ruleset.md) "Coverage");
- every fixture ruleset taken forward ships with agents, a behavior set,
  scenarios, and recorded matches;
- the 5e behavior set and at least one non-tactical ruleset's behavior set
  use considerations, memory with decay, and prediction, and the property
  tests of [`spec/decisions.md`](spec/decisions.md) "What scoring is held
  to" pass.

The SRD's completeness is `dnd-5e-2024`'s, measured by its ledger and
carried by its own `version`; core's quality bars do not depend on it.

### A design goal: genre-neutral vocabulary

No core concept, effect, type, or function is named for a genre or a single
game, and a mechanism enters core when at least two shipped rulesets of
different genres can use it. This is a goal each section is designed
toward, not an invariant: `INV-1` keeps binding the runtime, and a section
whose mechanism one genre motivates names, in its `Why:`, the other ruleset
that uses it.
Why: 5e is the largest ruleset shaping the format, and nothing else stops
its vocabulary from becoming core's.

### No browser in the gate

Neither release makes `check` depend on a browser. Logs are the same in
every engine because core computes them from arithmetic ECMAScript defines
exactly ([`spec/decisions.md`](spec/decisions.md) "Deterministic math"), and
the performance targets are measured and reported, never gated on time
([Work in proportion to change](#work-in-proportion-to-change)).
Why: a gate that needs a configured browser fails for reasons unrelated to
the change, and a gate on wall-clock time fails at random.

## Format version 3

Release: v2.0.0.

- `FORMAT_VERSION` is `3`. Every document — ruleset, extension, kit, behavior
  set, map, and scenario, and the module, content, and export documents
  v2.1.0 adds — declares `format: 3`. Core refuses any other `format` value
  (`INV-2`).
- A minor version adds keys to format 3 without changing its number. A core
  refuses any key it does not know (`INV-2`), so a document that uses a key
  v2.1.0 adds is refused by v2.0.0, with the key named.

## Agents and props

Release: v2.0.0.

| Term | Meaning |
|---|---|
| Agent | An entity of a kind marked `agent`: it decides, holds awareness and memory, and is owned by exactly one seat. |
| Prop | An entity of any other kind: it never decides and holds no awareness or memory (a card, a chip, a weapon, a boulder). |
| Seat | As in [`docs/architecture.md`](docs/architecture.md) "Concepts", owning any number of agents (including zero, as a referee seat does). |

### Declaring agents

```yaml
kinds:
  creature:
    agent:
      seat: seat                  # required: a declared field of type `seat` on this kind
      archetype: "self.size"      # optional: string/enum expression over `self`, for prediction
    visible: "!self.hidden || viewer.passivePerception >= self.stealth"
    fields:
      seat: seat
```

- A kind is an agent kind when it declares
  `agent: { seat: <fieldName>, archetype?: <expr> }`.
- Refused at compile time (`INV-2`):
  - `agent.seat` does not name a declared field of that kind, or that field's
    type is not `seat`;
  - `agent.archetype`, when given, does not type-check as `string` or an enum
    over `{ self }`, or reads a field, derived value, or relation that
    declares a `visible` other than `true`;
  - a ruleset contains a `prompt` effect but declares no agent kind.
  Why: an agent's archetype is recorded once for every agent that perceives
  it ([`spec/decisions.md`](spec/decisions.md) "Memory"), so it may read
  only what every viewer sees.
- An agent's archetype is the value of `agent.archetype`, or its kind's name
  when the kind declares none.
- The seat field is an ordinary field and may be written. The deciding seat
  is read from it when a decision is asked; a write afterwards takes effect
  at the next decision.
  Why: control can change hands during play (a charmed creature, a traded
  piece) without the agent's memory being lost.
- Every shipped ruleset whose seats decide declares at least one agent kind
  (`player` in hold 'em and checkers, `creature` in 5e, `machine` in
  junkyard).

### Prompts and adjudication

```yaml
- prompt:
    agent: actor                  # expression whose static type is an agent kind
    with: { actor: actor }
    offer: [turn]
    repeat: true
    ifNone: [...]
```

- `prompt` replaces `seat:` with `agent:`. The compiler verifies that `agent`
  evaluates to a declared agent kind; `prompt.seat` is refused (`INV-2`).
- At runtime, the deciding agent is that live entity (`RuleError` if missing
  or destroyed), and the deciding seat is read from its declared `agent.seat`
  field (`RuleError` if not a seat in the scenario).
- `Decision` and `SeatRequest` carry both `seat: string` and `agent: string`
  (the deciding agent's entity id). `SeatRequest.state` is
  `match.agentView(agent)`, not the seat's view. The `intent` log entry
  records both `seat` and `agent`.
  Why: a seat playing several agents would otherwise be shown, for each
  decision, what all of them perceive.
- `match.adjudicate(refereeSeat, agentId, intentName, params)` takes the
  acting agent's entity id (`RuleError` if missing or not of an agent kind);
  the deciding seat follows from its declared seat field.
- Inside an intent's `in`, `gate`, `effects`, and a behavior's expressions,
  `seat` remains in scope (type `seat`).

### Per-agent visibility and whole-entity hiding

- `visible` may be declared on a **kind**, a **field**, or a **global**.
- **Typing `viewer`:**
  - When a ruleset declares one agent kind `K`, `visible: <bool expr>` binds
    `viewer: K` (and `self` on kind and field `visible`).
  - When a ruleset declares more than one agent kind, a `visible` expression
    that reads `viewer` is written as a map keyed by agent kind
    (`visible: { creature: "...", drone: "..." }`, covering every declared
    agent kind or supplying `default: true | false`). A bare constant
    `visible: true | false` works with any number of agent kinds.
  - Why: CEL refuses `dyn`; per-kind typing keeps every visibility expression
    statically checked (`INV-2`).
- A `visible` expression always runs against the unfiltered state, so it
  cannot trigger nested visibility errors or cycles.
- **Whole-entity hiding:** When `kind.visible` evaluates to `false` for agent
  `A`:
  - the entity is absent from `all.<kind>` and from every relation traversal
    in `A`'s view;
  - in `match.agentView(agentId)`, the entity is omitted from
    `state.entities` and any link referencing it is omitted from
    `state.links`;
  - an agent is always aware of its own existence (`kind.visible` is not
    evaluated for `viewer == self`); its own individual fields may still be
    hidden from `self` by `fields.<f>.visible`.
- **Field and global hiding:** As in [`docs/matches.md`](docs/matches.md)
  "Hidden information", evaluated for the deciding agent instead of the
  seat.
- **Reading what is hidden.** A handle to a hidden entity can still reach a
  view, through a prompt's `with:` or a `ref` field.
  - `aware(e)` is `true` when the agent whose view is being evaluated is
    aware of entity `e`, and `aware(e, 'f')` when it is aware of `e` and of
    its field (or derived value) `f`; the compiler checks that `f` is
    declared on `e`'s kind. Outside a view (effects, reactions, derived
    values, end conditions), `aware` is `true`.
  - In an intent's domains and gates, a candidate whose evaluation reads a
    hidden entity, field, derived value, or global is not an option, and
    `match.explain()` reports the gate or domain that read it as `hidden`.
    Why: whether the candidate is offered does not depend on the hidden
    value, so nothing leaks, and an unseen attacker can't end the match by
    being passed to a gate.
  - Anywhere else in a view — a behavior's expressions — reading something
    hidden throws `RuleError`; `aware` guards it.
- **Seat view:** In `match.view(seat)`, an entity, link, field, or global
  whose visibility does not depend on the viewer (no `visible`, or a constant
  `true`) is always present; one that does is present when any live agent of
  `seat` is aware of it. A seat with no live agent sees only the former. A
  referee seat sees the unfiltered `match.state`.
- What is visible is worked out for an agent, not for a seat, and it is that
  agent's awareness ([`spec/decisions.md`](spec/decisions.md) "Awareness").

## Checkpoints, end conditions, and kind checks

Release: v2.0.0.

```yaml
# In a ruleset's flow or procedure:
- checkpoint: turn

# In a scenario:
end:
  - at: hand
    when: "all.player.filter(p, p.chips > 0).size() <= 1"
    outcome: { result: "'win'", winner: "all.player.filter(p, p.chips > 0).first().seat" }
limits:
  maxCheckpoints: { hand: 200 }   # or a single integer bounding all checkpoints
  maxDecisions: 10000
```

- `checkpoint: <label>` (a non-empty string, or `true` which labels it
  `'default'`) is added to the closed set of effects.
- When `checkpoint` executes, in this order:
  1. **Log entry:** appends `{ t: 'checkpoint', seq, label, count, cause? }`
     where `count` is the new total checkpoint count. `apply` increments
     `state.checkpoints` (total) and `state.checkpointsByLabel[label]`.
  2. **Kind checks:** evaluates the `checks` of every live entity created,
     or holding a value a check reads that changed, since the last
     checkpoint; any failure throws `RuleError` listing the entity id and
     message.
     Why: enforcing checks at checkpoints catches broken invariants without
     breaking multi-write transitions inside a rule. Checking only what
     changed gives the same result as checking everything
     ([Work in proportion to change](#work-in-proportion-to-change)).
  3. **Perception:** settles every agent's awareness
     ([`spec/decisions.md`](spec/decisions.md) "Memory").
  4. **End conditions:** evaluates scenario `end` conditions, in declaration
     order, whose `at` is absent or equals `label`. The first that holds ends
     the match with `{ t: 'end', outcome }`.
  5. **Checkpoint limit:** if the match has not ended and `state.checkpoints`
     reaches `limits.maxCheckpoints` (when a number) or
     `state.checkpointsByLabel[label]` reaches `limits.maxCheckpoints[label]`
     (when a map), ends the match with
     `{ t: 'end', outcome: { result: 'limit', limit: 'checkpoints', label } }`.
- Kind checks are still enforced where [`docs/matches.md`](docs/matches.md)
  says (on creation and after a referee's changes); checkpoints add a point,
  and a ruleset with no `checkpoint` keeps today's enforcement alone.
- **When end conditions run:**
  - When a ruleset declares at least one `checkpoint` effect, scenario end
    conditions run after setup and at checkpoints (never mid-rule between
    writes), except an end condition marked `immediate: true`, which also
    runs after every write.
  - When a ruleset declares no `checkpoint` effects, end conditions run after
    setup and after every write, as today.
- Refused at compile time (`INV-2`): a scenario `end[].at` or
  `limits.maxCheckpoints` key that names a checkpoint label the ruleset never
  declares.

## Compile-time static checks

Release: v2.0.0.

The compiler refuses three failure classes (`INV-2`). Each check is
syntactic: it reads the shape of the documents, not the values expressions
take.

- **Static derived-value cycles.** Any cycle in the graph of `self.<derived>`
  reads on the same kind is refused with the cycle path. The runtime cycle
  guard remains for cross-entity derived recursion.
- **Misplaced `done`.** `done: true` is refused directly in `flow`, in
  `reactions`, in an intent never offered by any `repeat: true` prompt, and in
  a procedure reachable from `flow` or a reaction without passing through such
  an intent.
- **Unconditional recursion.** Any cycle in the `procedure -> call -> procedure`
  or `signal -> reaction (without when) -> emit -> signal` graph with no
  branching construct (`if`, `while`, `each`, or reaction `when`) on the
  cycle is refused with the cycle path. A branching construct counts
  whatever its condition (`if: true` passes); the flow's step bound
  ([`docs/matches.md`](docs/matches.md)) still stops what this check lets
  through.

## Log metadata

Release: v2.0.0.

- Entry `0` (`t: 'seed'`) names what wrote the log:
  ```ts
  {
    t: 'seed',
    seq: 0,
    seed: string,
    rng: number,
    core: string,                                // core's package version
    format: number,                              // FORMAT_VERSION
    ruleset: { id: string; version: string },
    extensions: { id: string; version: string }[],
    mapHash: string | null,                      // hashMap(scenario.map), or null when no space
    scenarioHash: string,                        // hashScenario(scenario)
  }
  ```
- **Hashing.** `hashMap(map: SpaceMap): string` and
  `hashScenario(scenario: Scenario): string` are exported from
  `src/index.ts`. Each is `hashSeed` (as `hashLog` uses it) of the value's
  canonical JSON, as 8 hex digits. Canonical JSON is `JSON.stringify` with
  every object's keys sorted by UTF-16 code unit, no whitespace, and keys
  whose value is `undefined` dropped; array order is kept. Both run the same
  in every engine (`INV-5`).
- `hashScenario` hashes the scenario as `loadScenario` resolved it — seats,
  entities, links, globals, setup writes, end conditions, and limits — with
  the map left to `mapHash`. Content placed by reference and characters
  imported into slots are part of it.
  Why: without it, a changed stat block or character fails replay at the
  first entry that differs, which says nothing of the cause.
- **What `replay` accepts.** Before running setup or any rule, `replay`
  compares `log[0]` with what it is running and refuses, with a `RuleError`
  naming every field that differs, when:
  - `format` differs;
  - `core`, the ruleset's `version`, or an extension's `version` is of
    another major, or newer than the one running — that is, when
    `versionSatisfies(running, logged)` is false;
  - the ruleset `id`, the extension ids, `mapHash`, or `scenarioHash`
    differ.
  A log from an older core, ruleset, or extension of the same major is
  replayed. If it then diverges, the divergence `RuleError` also names the
  version fields that differ.
  Why: the import of an export already accepts compatible versions
  ([The content level](#the-content-level)); refusing every other version
  would make each patch release refuse every saved log.
- `hashLog` hashes the log with `log[0].core` left out, so a release that
  changes no play changes no recorded match.

## The roll override

Release: v2.0.0.

- `new Match(registry, scenario, seed, options?)` accepts `{ rolls?: number[] }`,
  a FIFO queue of individual die outcomes for debug and rule-testing use.
- When a `roll` effect requests `n` dice of `d` sides and `rolls` has values
  remaining:
  - if fewer than `n` values remain, or any popped value is not an integer in
    `[1, d]`, throws `RuleError` (`INV-2`);
  - otherwise uses those `n` values without advancing `state.rng` and logs
    `{ t: 'roll', seq, n, d, values, rng: state.rng, override: true, cause? }`.
- Once `rolls` is empty, subsequent rolls draw normally from the seeded stream
  (unmarked).
- When `replay` executes a `roll` whose log entry carries `override: true`,
  it verifies `n` and `d` match and each value is in `[1, d]`, then feeds
  `log[at].values` without advancing `state.rng`.
- The override is an input in the same sense as a decision: it is given
  after the match starts, recorded in the log, and taken from the log by
  `replay`, so a log with overridden rolls replays from itself alone
  (`INV-3`, `INV-4`).
  Why: an unmarked roll would look like a seeded one and fail replay.
- `fork(registry, scenario, log, seq, options?)` accepts `{ rolls?: number[] }`
  for the new branch after `seq`.
- `summarize` records `overriddenRolls: number` on `MatchRecord` when non-zero.
  `check` refuses any recorded match in `data/matches.jsonl` with overridden
  rolls, and no rule test searches for a seed.

## Rule coverage

Release: v2.0.0.

Rule coverage is a core, ruleset-agnostic feature (`INV-1`, `INV-5`):

```ts
const tracker = createCoverage(registry);
const match = new Match(registry, scenario, seed, { coverage: tracker });
const report = tracker.report();
```

- `createCoverage(registry: Registry): CoverageTracker` is exported from
  `src/index.ts`. One tracker accumulates across any number of `Match`,
  `playMatch`, or `replay` runs and never alters state, decisions, or the log
  (`INV-3`, `INV-4`).
- Tracks hit counts for every compiled construct in `registry`:
  - **Intents:** `offered` (legal options > 0), `chosen` (selected or
    adjudicated).
  - **Procedures:** `called`.
  - **Reactions:** `triggered` (signal emitted), `matched` (`when` held and
    body entered).
  - **Branches:** every `if` (`then`, `else` — including an implicit empty
    `else`), `each` (`entered`, `empty`), `while` (`entered`, `skipped`), and
    `prompt` (`asked`, `ifNone`).
- `tracker.report(): CoverageReport` returns per-construct counts, summary
  ratios, and `uncovered: string[]` listing every construct path with zero
  hits.

## Geometry-only grid host

Release: v2.0.0. **Breaking change** to [`docs/host.md`](docs/host.md).

A grid `SpaceHost` answers only pure grid geometry and is built **once per
map** in `loadScenario` — never rebuilt when play writes a cell. Core owns
`blocksMove`, `blocksSight`, `corners`, and cell layer lookups (`cellAt`),
laying the ground as it stands over the host's geometry answers.
Why: a host that answers blocking can only disagree with core about it, and
had to be rebuilt for every write.

```ts
export interface SpaceHost {
  /** Pure grid distance in game units between any two cells (ignores blocking). */
  distance(a: Point, b: Point): number;
  /** Cells on the map geometrically adjacent to `cell` (ignoring blocking), in row order. */
  adjacent(cell: Point): Point[];
  /** Cells on the map with `distance(cell, other) <= range` (ignoring blocking), in row order. */
  cellsInRange(cell: Point, range: number): Point[];
  /**
   * Whether `a` has line of sight to `b`, consulting `isBlocked(cell)` for
   * sight-blocking cells. Endpoints never break the line.
   */
  lineOfSight(a: Point, b: Point, isBlocked: (cell: Point) => boolean): boolean;
}
```

- Pure, ordered (row order: ascending `y`, then ascending `x`), and total (no
  function throws for off-map coordinates), as in
  [`docs/host.md`](docs/host.md).
- Core answers expression space functions over the geometry-only host:
  - `cellAt(c)`: O(1) lookup in `state.ground` → `map.cells` → `map.defaults`
    (`RuleError` off-map);
  - `inBounds(c)`: on map and `!blocksMove(c)`;
  - `distance(a, b)`: `host.distance(a, b)`;
  - `neighbors(c)`: `host.adjacent(c)` filtered by `!blocksMove(other)` and,
    with `corners: closed`, excluding diagonals where `(other.x, c.y)` or
    `(c.x, other.y)` blocks movement;
  - `cellsWithin(c, range)`: `host.cellsInRange(c, range)` filtered by
    `!blocksMove(other)`;
  - `lineOfSight(a, b)`: `host.lineOfSight(a, b, isSightBlocked)`.
- `compareHosts(host, reference, map, ranges?)` checks all four geometry-only
  methods, passing `map`'s `blocksSight` predicate to `lineOfSight`.

## Work in proportion to change

Release: v2.0.0.

When one thing changes, core aims to do work in proportion to that change, not
to the size of what surrounds it. State that did not change, and anything
derived from it, is not rebuilt, copied, or logged again. This is the goal
optimization is held to, not an invariant: it binds the cases listed here,
each of which a test counts.

- **The ground.** Built on the geometry-only host above. A write to one cell
  updates only that cell's overlay and recomputes `blocksMove` and
  `blocksSight` for that cell alone (0 host builds; O(1) cell evaluations).
  `scenario.mapAt(state)` is materialized lazily and memoized by
  `state.ground` identity. The rules under
  [`docs/matches.md`](docs/matches.md) "The ground" still hold, except that a
  host is no longer built from each ground.
- **Globals.** A write to one key of a map-typed global logs
  `{ t: 'global', field, key, value }`, as a write to an entity's field does,
  not the whole map, and `apply` updates only `draft.game[field][key]`. A
  write of the whole map still logs `{ t: 'global', field, value }`.
- **Derived values.** Core tracks read dependencies for cached derived values
  and carries unaffected entries across state transitions, recomputing a
  derived value only when something it reads has changed.
- **End conditions.** Each scenario end condition tracks its read
  dependencies and is evaluated again only when something it reads has
  changed.
- **Kind checks.** At a checkpoint, only the checks of entities created, or
  holding a value a check reads that changed, since the last checkpoint are
  evaluated.
- **Perception.** Settling awareness evaluates a `visible` expression again,
  for an agent and an entity, field, or global, only when something it reads
  has changed since the last settle
  ([`spec/decisions.md`](spec/decisions.md) "Memory").
- Each case above is held by a test that counts the work done (host builds,
  cell evaluations, log payload size, derived evaluations, end-condition
  evaluations, check evaluations, visibility evaluations) and names this
  section. Counts are deterministic, so these tests never flake.
- **Cost of a change** joins the quality bars: in proportion to what changed,
  for the cases above, held by tests that count.
- **Performance targets** join the quality bars as targets for an ordinary
  web game on mid-range hardware with no backend:
  - worker bundle from `src/index.ts`: ≤ 250 kB minified (≤ 80 kB gzip) —
    **gated** by `check`, which builds the bundle and measures its bytes;
  - ruleset compile time: ≤ 50 ms for small rulesets, ≤ 500 ms for the
    modular SRD 5.2 ruleset;
  - scripted decision latency (enumerate + score): mean ≤ 10 ms, p95 ≤ 50 ms;
  - peak match heap: ≤ 50 MB per match.
  The three targets measured in time or memory are **reported, not gated**:
  `npm run bench` measures them in Node for every shipped scenario and
  prints each against its target, and `npm run browser` measures them in a
  browser worker where one is installed.
  Why: byte counts are the same on every machine; times and heap are not, so
  a gate on them fails at random.

## Returned values

Release: v2.1.0.

An intent chosen at a prompt can return values to the effects that prompted
it, and reactions to a signal can transform values returned to what emitted
the signal.
Why: without it, everything a reaction or mid-resolution choice changes in
flight must be created and destroyed as an entity for the purpose, at two log
entries each. Chess's promotion returns a piece kind; 5e's Counterspell and
damage reduction return values to the spell or attack in flight.

### Intent returns (`prompt ... as`)

```yaml
intents:
  counterspell:
    params: { actor: creature, spell: spell }
    returns: { countered: bool }
    effects:
      - let: { countered: "!saved" }

# At the prompt site:
- prompt:
    agent: foe
    with: { actor: foe }
    offer: [counterspell, holdReaction]
    as: { wasCountered: countered }
    default: { countered: false }
```

- An intent may declare `returns: Record<string, ValueType>`. Its `effects`
  block must bind every declared return variable on every execution path
  before finishing (checked at compile time, `INV-2`).
- A `prompt` may declare `as: Record<string, string>` (local variable name to
  intent return name) and `default: Record<string, Expr>` (keyed by return
  name).
- Refused at compile time (`INV-2`):
  - `as` on a `repeat: true` prompt;
  - `as` naming a return that no offered intent declares, or two offered
    intents declaring the same return name with different types;
  - `prompt.default` omitting a return named in `as` (needed when no option is
    legal, or when the chosen intent does not declare it);
  - `as` binding a reserved variable name.
- At runtime, if the chosen intent declares the return, its final bound value
  is assigned to the caller's local variable. If the chosen intent omits that
  return, or if no option was legal (after `ifNone` runs, if any), the
  matching `default` expression (evaluated in the caller's scope before the
  prompt pushed) is assigned.
- An intent a referee adjudicates at a pending prompt returns to it the same
  way.

### Signal returns (`emit ... as`)

```yaml
signals:
  wound.incoming:
    params: { target: creature, damageType: damageType }
    returns: { amount: int }

reactions:
  - on: wound.incoming
    when: "damageType in target.resists"
    do:
      - let: { amount: "floorDiv(amount, 2)" }

# At the emit site:
- emit: wound.incoming
  with: { target: target, damageType: damageType, amount: "max(0, amount)" }
  as: { dealt: amount }
```

- A signal may declare `returns: Record<string, ValueType>`. Return names may
  not collide with `params` names or reserved variables (`INV-2`).
- Every `emit` of that signal must pass initial values for all `params` and
  all `returns` in `with:`. `as:` is optional.
- Reactions run in a fixed order: the base ruleset's, in its modules'
  topological order ([Modules](#modules)), then each extension's, in the
  order the extensions were given to `compile`; within one document, in
  declaration order (a kit pattern's reactions stand where it is used). Each
  reaction's `when` and `do` see `params` (immutable) and the current values
  of `returns` (mutable via `let`, type-checked against the declared return
  type).
- Each reaction's final `returns` values become the input `returns` values of
  the next reaction. When all reactions finish, `emit`'s `as` binds the final
  values into the emitter's scope. A reaction that prompts carries its
  `returns` across the decision.
- Return passing adds no log entries; `replay` reproduces it deterministically
  (`INV-3`, `INV-4`).

## Modules

Release: v2.1.0.

A ruleset may be split across **modules** that compile together into one base
`Registry`.
Why: a ruleset the size of the SRD can't be read, tested, or changed a part
at a time in one file. Pathfinder 2e among the fixtures, and any large card
game with variant rule sets, are the same shape.

- **Modules vs. extensions:** Modules are internal parts of one base ruleset
  with a declared dependency graph; together they form the base and declare
  its `open` list. Extensions are external overlays constrained by `open`.
- **Manifest and module documents:**
  ```yaml
  # ruleset.yaml
  format: 3
  ruleset: { id: dnd-5e-2024, version: 0.1.0, title: D&D 5e (SRD 5.2) }
  modules: [core, equipment, combat, magic, characters, fighter, monsters]
  open: [...]
  ```
  ```yaml
  # modules/fighter.yaml
  format: 3
  module: { id: fighter, title: Fighter }
  ruleset: { id: dnd-5e-2024, version: 0.1.0 }
  requires: [core, combat, characters]
  ```
- `compile({ kit?, base, modules?, extensions? })` accepts `modules?: unknown[]`
  as plain parsed documents (`INV-5`).
- Refused at compile time (`INV-2`):
  - a module listed in `base.modules` missing from `modules`, an unlisted
    module, a duplicate module id, or a `ruleset.id`/`version` mismatch;
  - a `requires` id not listed in `base.modules`, or a circular `requires`
    graph (reported with the cycle path);
  - **undeclared reach:** any reference inside module `M` (in types,
    expressions, effects, relations, `uses`, `menus`, or `reactions`) to a
    declaration owned by a module not directly listed in `M.requires` — a
    module reachable only through another's `requires` counts as undeclared;
  - overwriting a field, derived value, derived source, procedure, intent,
    global, or table declared by another module. Modules compose additively:
    adding fields, derived values, or checks to a required kind, adding
    sources to a composed derived value ([Composed derived
    values](#composed-derived-values)), appending enum values or menu
    entries, and attaching reactions to required signals;
  - `space` or `flow` declared by more than one document.
  Why: direct dependencies prevent hidden coupling between peer modules (such
  as two classes) and make each module readable from its own `requires` list.
- **Module order.** The topological order of `requires`, ties broken by
  `base.modules` order. It orders reactions to one signal and the sources of
  a composed derived value (`INV-3`).

## Composed derived values

Release: v2.1.0.

A derived value may be composed from named sources that other modules, and
extensions where the base leaves it `open`, add to.

```yaml
# modules/equipment.yaml
kinds:
  creature:
    derived:
      ac:
        type: int
        combine: max
        sources:
          worn: "10 + self.armorBonus + self.dexToAc"

# modules/monk.yaml (requires equipment)
kinds:
  creature:
    derived:
      ac:
        sources:
          unarmoredDefense: "self.levels['monk'] > 0 && !self.armored && !self.shielded ? 10 + self.mod['dex'] + self.mod['wis'] : 0"
```

- A composed derived value declares `combine` and `sources` (name to
  expression) in place of `value`. `combine` is `sum`, `max`, or `min` for
  `int` and `number`, and `any` or `all` for `bool`. Each source type-checks
  as the derived value's type.
- The value is `combine` over every source's value, taken in order: the
  owning module's sources, then each other module's in module order, then
  each extension's in the order given to `compile`; within one document, in
  declaration order. (`sum` of `number` values adds in that order.)
- Refused at compile time (`INV-2`): a composed derived value with no source
  in its owning document; another document changing its `type` or `combine`,
  giving it a `value`, or redeclaring a source name; an extension adding a
  source to a derived value the base's `open` does not list.
- A composed derived value is hidden from a viewer whenever any source reads
  something hidden from it, as any derived value is
  ([`docs/matches.md`](docs/matches.md) "Hidden information").
- Why: a class feature that changes how a number is worked out (Unarmored
  Defense, a species' natural armor, Mage Armor) otherwise has to overwrite a
  derived value another module owns, which [Modules](#modules) refuses. A
  card game's hand value built from bonuses that different rules grant is
  the same shape.

## The content level

Release: v2.1.0.

Content is a document level between extensions and scenarios, holding reusable
instances of declared kinds (stat blocks, spells, weapons, items, cards).
Why: 5e's stat blocks and spells are the largest case; a standard deck's
cards, defined once and dealt in every card-game scenario, are the second.

### Kind content mode

- A `kind` may declare `content: template | shared` (default `template`):
  - `template`: copied into a fresh instance per scenario placement, with its
    own id and mutable state.
  - `shared`: instantiated at most once per match as a shared read-only
    reference (such as a spell definition). The compiler refuses any `set`
    write to a field of, or `destroy` of, a `shared` kind (`INV-2`).
  Why: compile-time immutability guarantees entities sharing a reference cannot
  corrupt each other during play.

### Content documents

```yaml
format: 3
content: { id: srd-core-monsters, version: 0.1.0, title: SRD 5.2 Monsters }
ruleset: { id: dnd-5e-2024, version: 0.1.0 }
extensions: []
entries:
  worg:
    kind: creature
    fields: { name: Worg, size: large, cr: "1/2", ac: 13, hitDice: 4, speed: 50, ability: { ... } }
    links:
      - { rel: wields, to: bite }
  bite:
    kind: weapon
    fields: { name: Bite, ability: str, dice: 1, die: 8, damageType: piercing, exposes: true }
```

- `loadContent(registry: Registry, docs: unknown[]): ContentLibrary` is
  exported from `src/index.ts`.
- Validates `format: 3`, a `content.version`, ruleset id/version
  (`versionSatisfies`), loaded extensions, unique entry ids across `docs`,
  declared kinds and relations, and the type of every provided field.
- `shared` entries must supply all required fields and pass all `kind.checks`
  in `loadContent`. `template` entries may omit scenario-supplied required
  fields (such as `seat`, `side`, `pos`); provided fields are type-checked in
  `loadContent`, and full `kind.checks` run when placed in a scenario.
- Content documents never declare kinds, fields, rules, or behaviors (`INV-2`).

### Scenarios placing content and character slots

```yaml
entities:
  - { id: worg1, from: worg, fields: { seat: wild, side: monsters, pos: [2, 6] } }
  - { id: worg2, from: worg, fields: { seat: wild, side: monsters, pos: [4, 6] } }
slots:
  hero1:
    kind: creature
    fields: { seat: party, side: adventurers, pos: start }
```

- `loadScenario(registry, doc, { maps?, content?, characters?, host? })`:
  - an `entities` entry may give `from: <contentId>` (inheriting `kind` from
    the content entry), merging its `fields` over the template's;
  - a placed template's `links` are instantiated: a link to a `shared` entry
    targets that entry, and a link to a `template` entry targets a fresh
    clone with id `<placementId>/<entryId>`, one per placement;
  - every `shared` entry a placement reaches, directly or through links, is
    created once, with its content id as its entity id, before the
    scenario's own entities, in the order of the content documents and their
    entries. A scenario entity id equal to a created shared entry's id is a
    `CompileError`;
  - `slots` declares named character places filled by
    `options.characters[slotName]` (an `ExportDoc`), with the slot's `fields`
    overriding the export's carried values. Missing a declared slot or passing
    an unknown slot id is a `CompileError` (`INV-2`).

### Entity export and choice-replay import

- A scenario may declare `build: true`: a match on it builds what it
  exports, and its decisions are replayed on import.
- A field may declare `carry: true`: play state that travels with an export
  without being rebuilt (hit points, spent slots, experience).
- `exportEntities(match: Match, ids: string[]): ExportDoc` is exported from
  `src/index.ts`. The `ExportDoc` is
  `{ format: 3, export: { ruleset, extensions }, entities, links, build: { steps } }`:
  - `entities`: every field of every entity in `ids`;
  - `links`: every link whose endpoints are both in `ids` or target a
    `shared` content entry; links to other entities are dropped, and an
    exported entity with a required `ref` field pointing outside `ids` and
    not `shared` throws `RuleError`;
  - `build.steps`: the steps of every export imported into this match, in
    order, followed by this match when its scenario declares `build: true`.
    A step is `{ scenario, log }`: the scenario document and the match's log
    with `stripPerception` applied.
- On import in `loadScenario`:
  1. checks `format: 3`, `versionSatisfies(registry.version, export.ruleset.version)`,
     and that every extension named by the export is loaded;
  2. replays every step in order through `registry` with `replay`, which
     checks each step log's metadata, `scenarioHash` included; a step's slots
     are filled by what the steps before it built. A step the rules refuse
     rejects the import with `CompileError` naming the step and entry
     (`INV-2`);
  3. for each exported entity the steps built: requires every field not
     marked `carry` to equal the replayed value, else `CompileError`, then
     overlays the exported `carry` fields;
  4. takes each exported entity no step built (an item picked up in play) as
     data;
  5. applies the slot's override fields, verifies every `kind.checks`,
     refuses any dangling link, and emits the resulting `create` and `link`
     writes into `scenario.setup`, so the match's log stands alone (`INV-4`).
- Why: a kind's checks alone cannot tell every character the intents could
  not have built, because legality depends on the order of choices. Only
  building is replayed, so an import costs as much as a character's build,
  not its whole campaign; what play changed travels as `carry` fields, held
  only by `kind.checks`. A ruleset fix that makes an old build illegal
  refuses that character's import, naming the step.

## Fixture rulesets and kit patterns

Release: v2.1.0.

- Every fixture ruleset added (seven-card stud, Spades, gin rummy, optionally
  blackjack, chess, international or Brazilian draughts, Pathfinder 2e
  Remaster) declares agents from the start and ships with behavior sets,
  scenarios, and recorded matches played by `check`. Each opens with a spike
  recording what the format could not express; a gap is specified here
  before the rules that need it.
- **Kit pattern promotion:** Any mechanic shared by two or more shipped
  rulesets (such as a betting round, a standard deck, or trick-taking) is
  extracted into [`kit/patterns.yaml`](kit/patterns.yaml) rather than copied.
- **Prior art as test data, never code (`INV-1`):** Chess validates legal-move
  enumeration against published perft counts via match forks, loads FEN
  positions as scenarios, and replays PGN archives as recorded decisions.
- Out of reach in this spec: Hearts and every game that needs simultaneous
  or asynchronous turns.

## Point spaces

Release: not yet assigned. It builds on v2.0.0's format and geometry-only
host, and adds to them, so it fits a minor version.

A space need not have coordinates. With `grid: points` a map is a counted set
of cells, and how far apart two cells are is the engine's to say. It is the
space for an environment whose geometry is not a grid: passages of text laid
out by meaning, the nodes of a network. Everything a square grid's space has
that does not come from the grid works the same: `layers`, `mutable`,
`blocksMove`, `checks`, `places`, a standard `map`, map documents, and a
scenario's `map` or inline `space`.

Why: an engine with such an environment otherwise presents it as a grid `n`
wide and 1 high and answers the grid's host contract with something else. A
separate concept beside maps would repeat layers, the ground, and the map
document for the sake of one difference, the address of a cell.

### The format

```yaml
space:
  grid: points
  nearest: 8                    # how many cells `neighbors` gives
  size: { min: 5, max: 5000 }   # how many cells a map may have; either end optional
  layers:
    source: { type: int, default: 0 }
    dealt: { type: bool, default: false, mutable: true }
  blocksMove: "cell.dealt"
```

```yaml
format: 3
map: { id: shelf }
ruleset: { id: hand, version: 0.1.0 }
count: 3060
cells:
  - { at: 0, source: 2 }
places:
  start: { at: 12 }
```

- A cell is one index, from 0 to `count - 1`. In an expression it is
  `cell(i)`, and `c.index` is its index; two cells compare with `==`. In
  plain data (state, the log, a host call) it is `{ index }`. A scenario
  gives a `cell` field as an index or as the name of a place.
- `space.count` is the number of cells.
- A place is one cell, `{ at: index }`.
- A `ground` entry's `at`, and a referee's, is the index.
- Refused at compile time in a point space (`INV-2`): `adjacency`, `corners`,
  `unit`, `increment`, `width`, `height`, and `blocksSight` in `space`;
  `cell(x, y)`, `.x`, `.y`, `.offset`, `.mid`, `lineOfSight`, `space.width`,
  `space.height`, and `space.unit` in an expression; `neighbors` when the
  space declares no `nearest`. In a square grid, `cell(i)`, `.index`,
  `space.count`, and `nearest` are refused the same way.
- Refused by `loadMap`: `rows`, `legend`, `width`, `height`, a place with a
  `size`, a missing `count` or one outside `size`, and an index off the map
  or given twice.

### The metric

The engine answers one question about a point space, where a grid's host
answers four:

```ts
type Metric = (a: number, b: number) => number;   // two indexes on the map
const scenario = loadScenario(registry, doc, { maps, metric: (map) => myMetric(map) });
```

- The answer is a whole number, 0 or more, in units of the engine's
  choosing. `metric(a, a)` is 0, and `metric(a, b)` equals `metric(b, a)`.
- It is pure: the same map and indexes give the same answer every time.
- It does not depend on the ground. The factory is called once, with the
  starting map, and never again when play writes a cell.
- Core asks only about indexes on the map. An answer that is not a whole
  number of 0 or more stops the match with an error.
- Giving `metric` for a space that is not `points`, or `host` for one that
  is, is refused.

Core answers every space function of an expression from the metric and the
ground as it stands:

| Function | Answers |
|---|---|
| `distance(a, b)` | The metric's answer. |
| `inBounds(c)` | `c` is on the map and does not block movement. |
| `cellAt(c)` | The cell's layer values. |
| `cellsWithin(c, range)` | Every cell for which `inBounds` holds and `distance(c, other) <= range`, `c` itself included when it is in bounds. |
| `neighbors(c)` | The `nearest` cells nearest to `c` for which `inBounds` holds, without `c` itself; fewer when fewer are in bounds. |

`cellsWithin` and `neighbors` answer nearest first, and cells equally near
in ascending index. `distance`, `cellAt`, `cellsWithin`, and `neighbors` of a
cell off the map are an error; `inBounds` is false there.

Why: a set of points has no row order, and the nearest-first order is the
one a ruleset would otherwise sort into. The order reaches the log through a
seat's options, so it is part of the contract (`INV-3`).

Why: the metric is all of the geometry. Blocking and layers are core's
already ([Geometry-only grid host](#geometry-only-grid-host)), so a host that
answered more could only disagree with core about them, and would have to be
built again for every write.

Without `metric`, core uses its reference metric, which lays the points on a
line in index order: `|a - b|`. A ruleset written for a point space plays
headless on it.

The map a point space loads as, from `loadMap`, `scenario.map`, and
`scenario.mapAt(state)`, is `{ id?, grid: 'points', nearest?, count,
defaults, cells: [{ index, values }], blocksMove: [{ index }], places:
{ name: { index } } }`, with `cells` and `blocksMove` in ascending index.

`checkMetric(metric, map)` asks the metric about every pair of cells and
returns each answer that breaks the rules above. An engine's metric should
come back with none.

## Open questions

Undecided, and **not contract**: don't build against these. Resolve one by
editing the spec, then delete it here. An area's open questions are in its
file.

- **Speculative legality for board-game fixtures** (v2.1.0, answered by the
  chess and draughts spikes): whether chess check legality ("a move may not
  leave one's own king in check") and international draughts ("mandatory
  maximum-length capture sequence") require a read-only speculative
  evaluation primitive in gates or can be expressed cleanly with existing
  expressions and derived values.
- **May an engine answer `cellsWithin` and `neighbors` of a point space
  itself** (Point spaces), for a map too large to scan with the metric one
  pair at a time?
