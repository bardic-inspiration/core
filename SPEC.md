# core — Specification

Design that isn't built yet: what to build next. What is built is described
in [`docs/`](docs/README.md), and the two never overlap. A PR that builds part
of this file describes it in `docs/` and deletes it here, and a release
leaves here only what it did not build
([`AGENTS.md`](AGENTS.md) "Docs and the spec"). How to write and use it:
[`docs/spec-driven-development.md`](docs/spec-driven-development.md).

Every section names the plan issue that builds it. Plan
[#19](https://github.com/bardic-inspiration/core/issues/19) builds v2.0.0;
plan [#21](https://github.com/bardic-inspiration/core/issues/21) is not yet
tied to a version; plan
[#28](https://github.com/bardic-inspiration/core/issues/28) explores what
follows v2.0.0. The rules the design must keep are
[`docs/architecture.md`](docs/architecture.md) "Invariants", and the nouns it
uses are defined in its "Concepts".

| Read | For |
|---|---|
| [`spec/decisions.md`](spec/decisions.md) | The v2.0.0 decision foundation: awareness, memory, prediction, considerations and profiles, selection, ranged parameters, path distance, explaining a choice, and exposed measures. |
| [`spec/srd-ruleset.md`](spec/srd-ruleset.md) | The SRD 5.2 ruleset: the document hierarchy, module architecture, content, characters, monsters, the coverage ledger, and five-layer testing. |
| [`spec/decisions-brief.md`](spec/decisions-brief.md) | Post-v2.0.0 decision directions (`Plan: #28`, not contract for v2.0.0): lookahead, hidden-value inference, reflection, and cross-match memory. |

## Format version and invariants

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

- **Format version.** `FORMAT_VERSION` is `3`. Every document type — ruleset,
  module, extension, kit, content, behavior set, map, scenario, and export —
  declares `format: 3`. Core refuses any other `format` value (`INV-2`).
- **Ruleset-agnostic design (`INV-1`).** `INV-1` in
  [`docs/architecture.md`](docs/architecture.md) "Invariants" gains an
  explicit clause: no core concept, effect, type, or function is named for a
  genre or a single game, and a mechanism enters core only when at least two
  shipped rulesets of different genres can use it.
  Why: `INV-1` previously bound only runtime code, not the vocabulary of the
  format, while 5e is the largest ruleset shaping it. Putting this in `INV-1`
  keeps the invariant list lean without reusing retired IDs.

## Agents and props

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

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
      archetype: "self.size"      # optional: string/enum expression over `self`, for opponent prediction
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
    over `{ self }`;
  - a ruleset contains a `prompt` effect but declares no agent kind.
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
  (the deciding agent's entity id). The `intent` log entry records both `seat`
  and `agent`.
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
- **Whole-entity hiding:** When `kind.visible` evaluates to `false` for agent
  `A`:
  - the entity is absent from `all.<kind>` and from every relation traversal in
    `A`'s session;
  - reading any field, derived value, or relation on a handle to that entity in
    `A`'s session throws `RuleError`;
  - in `match.agentView(agentId)`, the entity is omitted from `state.entities`
    and any link referencing it is omitted from `state.links`;
  - an agent is always aware of its own existence (`kind.visible` is not
    evaluated for `viewer == self`); its own individual fields may still be
    hidden from `self` by `fields.<f>.visible`.
- **Field and global hiding:** As in
  [`docs/matches.md`](docs/matches.md) "Hidden information", evaluated for the
  deciding agent instead of the seat.
- **Seat view:** `match.view(seat)` is the union of `match.agentView(a)` over
  every live agent `a` owned by `seat` (an entity, link, field, or global is
  present when any live agent of `seat` is aware of it). A referee seat sees
  the unfiltered `match.state`.
- What is visible is worked out for an agent, not for a seat, and it is that
  agent's awareness: a decision's options and scores are worked out through
  the deciding agent's view ([`spec/decisions.md`](spec/decisions.md)
  "Awareness").
- A `visible` expression itself always runs against the unfiltered state, so
  it cannot trigger nested visibility errors or cycles.

## Returned values

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

An intent chosen at a prompt can return values to the effects that prompted
it, and reactions to a signal can transform values returned to what emitted
the signal.
Why: without it, everything a reaction or mid-resolution choice changes in
flight must be created and destroyed as an entity for the purpose, at two log
entries each.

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
  - an offered intent omitting a return named in `as` without a matching
    `default`;
  - `prompt.default` omitting a return named in `as` (needed when no option is
    legal);
  - `as` binding a reserved variable name.
- At runtime, if the chosen intent declares the return, its final bound value
  is assigned to the caller's local variable. If the chosen intent omits that
  return, or if no option was legal (after `ifNone` runs, if any), the
  matching `default` expression (evaluated in the caller's scope before the
  prompt pushed) is assigned.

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
- Reactions run in deterministic order (topological module order, then
  declaration order within each module). Each reaction's `when` and `do` see
  `params` (immutable) and the current values of `returns` (mutable via `let`,
  type-checked against the declared return type).
- Each reaction's final `returns` values become the input `returns` values of
  the next reaction. When all reactions finish, `emit`'s `as` binds the final
  values into the emitter's scope.
- Return passing adds no log entries; `replay` reproduces it deterministically
  (`INV-3`, `INV-4`).

## Checkpoints, end conditions, and kind checks

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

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
- When `checkpoint` executes:
  1. **Log entry:** appends `{ t: 'checkpoint', seq, label, count, cause? }`
     where `count` is the new total checkpoint count. `apply` increments
     `state.checkpoints` (total) and `state.checkpointsByLabel[label]`.
  2. **Kind checks:** evaluates every live entity's `checks`; any failure
     throws `RuleError` listing the entity id and message.
     Why: enforcing checks at checkpoints catches broken invariants
     automatically without breaking multi-write transitions inside a rule.
  3. **End conditions:** evaluates scenario `end` conditions in declaration
     order whose `at` is absent or equals `label`. The first that holds ends
     the match with `{ t: 'end', outcome }`.
  4. **Checkpoint limit:** if the match has not ended and `state.checkpoints`
     reaches `limits.maxCheckpoints` (when a number) or
     `state.checkpointsByLabel[label]` reaches `limits.maxCheckpoints[label]`
     (when a map), ends the match with
     `{ t: 'end', outcome: { result: 'limit', limit: 'checkpoints', label } }`.
- **When end conditions run:**
  - When a ruleset declares at least one `checkpoint` effect, scenario end
    conditions run after setup and at checkpoints (never mid-rule between
    writes), except an end condition explicitly marked `immediate: true` which
    also runs after writes.
  - When a ruleset declares no `checkpoint` effects, end conditions run after
    setup and after every write.
- Refused at compile time (`INV-2`): a scenario `end[].at` or
  `limits.maxCheckpoints` key that names a checkpoint label the ruleset never
  declares.

## Compile-time static checks

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

The compiler refuses three failure classes (`INV-2`):

- **Static derived-value cycles.** Any cycle in the graph of `self.<derived>`
  reads on the same kind is refused with the cycle path. The runtime cycle
  guard remains for cross-entity derived recursion.
- **Misplaced `done`.** `done: true` is refused directly in `flow`, in
  `reactions`, in an intent never offered by any `repeat: true` prompt, and in
  a procedure reachable from `flow` or a reaction without passing through such
  an intent.
- **Unconditional recursion.** Any cycle in the `procedure -> call -> procedure`
  or `signal -> reaction (without when) -> emit -> signal` graph with no
  branching guard (`if`, `while`, `each`, or reaction `when`) is refused with
  the cycle path.

## Log metadata

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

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
  }
  ```
- `hashMap(map: SpaceMap): string` is exported from `src/index.ts`. It hashes
  the canonical JSON serialization of `map` in pure JS, producing identical
  results in Node and Chromium (`INV-5`).
- `replay` checks every metadata field of `log[0]` against the running core
  version, `FORMAT_VERSION`, `registry.id`/`version`,
  `registry.layers.slice(1)`, and `scenario.map ? hashMap(scenario.map) : null`
  before running setup or any rule, and refuses any mismatch with a
  `RuleError` naming the field(s) that differed.
  Why: a log from other rules or another map otherwise fails at the first
  entry that differs, which says nothing of the cause.

## The roll override

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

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
- When `replay` executes a `roll` whose corresponding log entry carries
  `override: true`, it verifies `n` and `d` match and each value is in
  `[1, d]`, then feeds `log[at].values` without advancing `state.rng`. Such a
  log therefore replays from itself alone (`INV-3`, `INV-4`).
  Why: an unmarked roll would look like a seeded one and fail replay.
- `fork(registry, scenario, log, seq, options?)` accepts `{ rolls?: number[] }`
  for the new branch after `seq`.
- `summarize` records `overriddenRolls: number` on `MatchRecord` when non-zero.
  `check` refuses any recorded match in `data/matches.jsonl` with overridden
  rolls, and no rule test searches for a seed.

## Rule coverage

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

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

## Modules

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

A ruleset may be split across **modules** that compile together into one base
`Registry`.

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
    declaration owned by a module not directly listed in `M.requires` (even
    transitively);
  - overwriting a field, derived value, procedure, intent, global, or table
    declared by another module (modules compose additively: adding fields,
    derived values, or checks to a required kind, appending enum values or
    menu entries, and attaching reactions to required signals);
  - `space` or `flow` declared by more than one document.
  Why: direct dependencies prevent hidden coupling between peer modules (such
  as two classes) and make each module readable from its own `requires` list.
- Across modules, reactions to one signal execute in topological order of
  `requires` (ties broken by `base.modules` order), and in declaration order
  within each module (`INV-3`).

## The content level

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

Content is a document level between extensions and scenarios, holding reusable
instances of declared kinds (stat blocks, spells, weapons, items).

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
content: { id: srd-core-monsters, title: SRD 5.2 Monsters }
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
- Validates `format: 3`, ruleset id/version (`versionSatisfies`), loaded
  extensions, unique entry ids across `docs`, declared kinds and relations,
  and the type of every provided field.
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
    the content entry), merging its `fields` over the template's and
    instantiating the template's `links` (linking to a `shared` target by its
    single id, or cloning a `template` target per placement);
  - `slots` declares named character places filled by
    `options.characters[slotName]` (an `ExportDoc`), with the slot's `fields`
    overriding the export's carried values. Missing a declared slot or passing
    an unknown slot id is a `CompileError` (`INV-2`).

### Entity export and choice-replay import

- `exportEntities(match: Match, ids: string[]): ExportDoc` is exported from
  `src/index.ts`:
  - exports every field of every entity in `ids`, every link whose endpoints
    are both in `ids` or target a `shared` content entry, and the ordered build
    trace (`{ ruleset, extensions, steps: [{ scenario, seed, decisions, rolls }] }`)
    for the match(es) that built those entities;
  - omits links to non-exported, non-shared entities; throws `RuleError` if an
    exported entity has a required `ref` field pointing outside `ids` and not
    `shared`.
- On import in `loadScenario`:
  - checks `format: 3`, `versionSatisfies(registry.version, export.ruleset.version)`,
    and that every extension named by the export is loaded;
  - replays every step in `export.build.steps` through `registry`; any
    decision refused by the rules rejects the import with `CompileError`
    (`INV-2`);
  - overlays the exported mutable state, applies the scenario slot's override
    fields, verifies all `kind.checks`, refuses any dangling link, and emits
    the resulting `create` and `link` writes into `scenario.setup` so the
    match's log stands alone (`INV-4`).

## Geometry-only grid host

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19). **Breaking
change** to [`docs/host.md`](docs/host.md).

A grid `SpaceHost` answers only pure grid geometry and is built **once per
map** in `loadScenario` — never rebuilt when play writes a cell. Core owns
`blocksMove`, `blocksSight`, `corners`, and cell layer lookups (`cellAt`),
laying the ground as it stands over the host's geometry answers.
Why: a host that answers blocking can only disagree with core about it, and
had to be rebuilt for every write. A point space's metric already stands apart
from the ground in this way ([Point spaces](#point-spaces)).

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

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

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
  not the whole map. `apply` updates only `draft.game[field][key]`.
- **Derived values.** Core tracks read dependencies for cached derived values
  and carries unaffected entries across state transitions, recomputing a
  derived value only when something it reads has changed.
- **End conditions.** Each scenario end condition tracks its read dependencies
  and is evaluated again only when something it reads has changed.
- **Decisions.** An agent's awareness, memory, and predictions are worked out
  again only for what has changed
  ([`spec/decisions.md`](spec/decisions.md) "Scoring").
- Each case above is held by a test that counts the work done (host builds,
  cell evaluations, log payload size, derived evaluations, end-condition
  evaluations, awareness/memory updates) and names this section.
- **Cost of a change** joins the quality bars: in proportion to what changed,
  for the cases above, held by tests that count.
- **Performance budgets** join the quality bars, held by `check` for every
  shipped scenario in Node and headless Chromium (target: an ordinary web game
  on mid-range hardware, no backend; final ceilings calibrated from Phase 4
  measurements):
  - worker bundle from `src/index.ts`: ≤ 250 kB uncompressed (≤ 80 kB gzip);
  - ruleset compile time: ≤ 50 ms for small rulesets, ≤ 500 ms for the modular
    SRD 5.2 ruleset;
  - scripted decision latency (enumerate + score): mean ≤ 10 ms, p95 ≤ 50 ms;
  - peak match heap: ≤ 50 MB per match.

## SRD coverage

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

Every combat rule unit of the SRD 5.2 has a valid status in the ledger
([`spec/srd-ruleset.md`](spec/srd-ruleset.md) "Coverage"), and this joins the
quality bars.

## Fixture library and kit patterns

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19), tracked in
[#27](https://github.com/bardic-inspiration/core/issues/27).

- Every fixture ruleset added (seven-card stud, Spades, gin rummy, optionally
  blackjack, chess, international or Brazilian draughts, Pathfinder 2e
  Remaster) declares agents from the start, ships with behavior sets,
  scenarios, and recorded matches played by `check`, and meets the performance
  budgets.
- **Kit pattern promotion:** Any mechanic shared by two or more shipped
  rulesets (such as a betting round, a standard deck, or trick-taking) is
  extracted into [`kit/patterns.yaml`](kit/patterns.yaml) rather than copied.
- **Prior art as test data, never code (`INV-1`):** Chess validates legal-move
  enumeration against published perft counts via match forks, loads FEN
  positions as scenarios, and replays PGN archives as recorded decisions.

## Point spaces

Plan: [#21](https://github.com/bardic-inspiration/core/issues/21).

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
format: 2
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
answers six:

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
already, so a host that answered the other four questions could only
disagree with core about them, and would have to be built again for every
write.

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

- **Speculative legality for board-game fixtures** (Plan [#19](https://github.com/bardic-inspiration/core/issues/19),
  Phase 2 spikes in [#27](https://github.com/bardic-inspiration/core/issues/27)):
  whether chess check legality ("a move may not leave one's own king in
  check") and international draughts ("mandatory maximum-length capture
  sequence") require a read-only speculative evaluation primitive in gates or
  can be expressed cleanly with existing expressions and derived values.
- **Final browser budget ceilings** (Plan [#19](https://github.com/bardic-inspiration/core/issues/19),
  Phase 4 entry): whether the four target ceilings under [Work in proportion
  to change](#work-in-proportion-to-change) need adjustment once measured in
  headless Chromium across all shipped rulesets.
- **May an engine answer `cellsWithin` and `neighbors` of a point space
  itself** (Plan [#21](https://github.com/bardic-inspiration/core/issues/21)),
  for a map too large to scan with the metric one pair at a time?
