# core — Specification

This specification describes the design to build. See [the reference](docs/README.md)
for what runs today and [spec-driven development](docs/spec-driven-development.md)
for how each implemented rule moves into the reference.

A ruleset is a program written as structured data. Its author describes
what can happen and what each participant can learn. The runtime applies
those rules and records the consequences. A driver decides what to try.
The same game must make sense with a human, an external strategy or the
bundled AI making those choices.

Start with the [architecture](docs/architecture.md) for the shared terms
and [invariants](docs/architecture.md#invariants). The work ahead is one
track in two releases. [v2.0.0](#v200--the-game-model) replaces how a game
reports to its players, with format 4. [v2.1.0](#v210--the-build-out) builds
on that contract and adds to it. Every example here is written in format 4.

| Read | For |
|---|---|
| [`spec/game-ontology.md`](spec/game-ontology.md) | v2.0.0: facts, events, observations, memory, inference and choices, with timing, replay and paired tests. |
| [`spec/game-contract.md`](spec/game-contract.md) | v2.0.0: format 4 declarations, evidence, drivers, settlement, the log and migration. |
| [`spec/game-conformance.md`](spec/game-conformance.md) | v2.0.0: the test controls written before the engine changes. |
| [`spec/decisions.md`](spec/decisions.md) | v2.1.0: the bundled strategy's scoring, decay, prediction, profiles, selection, deterministic math, explanations and measures, and path distance. |
| [`spec/srd-ruleset.md`](spec/srd-ruleset.md) | v2.1.0: the SRD 5.2 ruleset's document hierarchy, modules, content, characters, monsters, coverage ledger and testing. |
| [`spec/decisions-brief.md`](spec/decisions-brief.md) | Decision directions after v2.1.0, not contract: lookahead, hidden-value inference, reflection, and cross-match memory. |

## Agent perception

Release: v2.0.0. Plan: [#103](https://github.com/bardic-inspiration/core/issues/103).

**An agent experiences play only through the ruleset's perception rules.**
At an explicit observation boundary the rules determine who perceives
what, which identities each observer recognizes and the apparent result
of each action, including the observer's own. A game can show the entire
position or give two observers different impressions of the same event.
The runtime resolves actions against authoritative state. Agents receive
only what the rules convey, with no direct access to that state or the
raw event log.

**Test for a leak.** Run two positions that differ in a hidden fact. Hold
the agent's prior observations, choices and seat draws fixed. Until a rule
reveals a difference, everything the game delivers to that agent must be
indistinguishable. At a reveal only the declared result and its visible
consequences may differ. Compare the [whole exchange](spec/game-ontology.md#paired-tests),
including whether a prompt occurs, option order, identifiers, parameter
bounds, errors and explanations.

An option grants permission to try. A hidden cause of failure cannot
withdraw the offer. A rule can require knowledge to act. A driver's guess
cannot grant that knowledge. Changing drivers leaves the agent's evidence
and permissions intact at the same point in play.

| Design question | Where to look |
|---|---|
| What happened and who knows? | [Six distinctions](spec/game-ontology.md#who-took-the-sword) and [agent experience](spec/game-ontology.md#experience-belongs-to-an-agent) |
| Who chooses and what happens after a choice? | [Control](spec/game-ontology.md#control) and [attempts](spec/game-ontology.md#an-option-is-permission-to-try) |
| When does a rule take effect? | [Independent boundaries](spec/game-ontology.md#what-ends-when-a-block-ends) and [reconstruction](spec/game-ontology.md#replay-and-forks) |
| What does an author write? | [Reports](spec/game-contract.md#reports), [recognition](spec/game-contract.md#recognition) and [recall](spec/game-contract.md#recall) |
| What does an engine send? | [Driver requests](spec/game-contract.md#driver-requests) and [continuations](spec/game-contract.md#continuations) |

## Objectives

### v2.0.0 — the game model

Plan: [#103](https://github.com/bardic-inspiration/core/issues/103).

Format 4 replaces the checkpoint, driver and log contracts. The release
requires the [game contract](spec/game-contract.md), [returned
values](#returned-values), [vertical space](#vertical-space) and these
observable results across the [conformance cases](spec/game-conformance.md).

- An author can disclose a transient event to a specific observer, mask
  a subject and change recall without changing what happened.
- A manual or bundled driver gets the same evidence and ordered options
  for the acting agent. A hidden fact affects resolution without silently
  changing what may be attempted.
- The outer action settles after all nested choices and reactions. Earlier
  reports, checks and exits require explicit rules. An uncalled procedure
  cannot change the outcome.
- The full history reproduces play, including evidence and suspended work.
  The runtime [refuses](spec/game-contract.md#public-cutover) documents,
  logs and snapshots of any other format.
- A ruleset can declare a space with a third coordinate, and every rule,
  map, host call and log entry that holds a cell carries it.
- [Battleship](#battleship) ships and passes the paired tests.

`INV-1` through `INV-5` stand. The host contract keeps its four functions.

### v2.1.0 — the build-out

Plan: [#35](https://github.com/bardic-inspiration/core/issues/35).

v2.1.0 adds to the format, the behavior format, and the exported API, and
breaks nothing v2.0.0 settles: every document v2.0.0 accepts is accepted and
plays the same, and every engine, host, and log reader written for it works
unchanged. A change v2.1.0 turns out to need that would break one of these is
a major version of its own, not part of v2.1.0.

The scope includes [Modules](#modules), [Composed derived
values](#composed-derived-values), [The content level](#the-content-level),
[Fixture rulesets and kit patterns](#fixture-rulesets-and-kit-patterns), the
whole of [`spec/srd-ruleset.md`](spec/srd-ruleset.md), and the whole of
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

### How to evaluate the language

Plan: #103.

The design makes two predictions. As authors try unfamiliar genres, more
mechanics should compose from existing rules. AI authors should need fewer
corrections to get unseen mechanics right than with general-purpose tools.
Human reviewers also need to be able to follow the result. These are
evaluation criteria, separate from the release gate.

- **Can authors compose rules across genres?** For each unfamiliar mechanic,
  record what existing declarations express directly, what composes from
  patterns and what needs a change to core. Compare successive sets of
  similarly varied mechanics by the fraction expressed without a new
  primitive. A game-specific runtime branch always fails `INV-1`.
- **Can an AI author get unseen rules right?** Give fresh sessions the same
  rule text, examples, time and feedback budget, using core or comparable
  general-purpose tools. Keep independent behavioral tests out of the
  examples. Compare first-pass success, corrections to pass and unsolved
  cases, including incorrect play that compiles. Test outcomes and what
  each observer learns.
- **Can a human check the result?** Given the declarations and a fixed set
  of choices and rolls, ask who learns what and when. Compare the reader's
  predictions with the [trace](spec/game-ontology.md#replay-and-forks).
  Record disagreements even when the final position is correct.

### No browser in the gate

No release here makes `check` depend on a browser. Logs are the same in
every engine because core computes them from arithmetic ECMAScript defines
exactly ([`spec/decisions.md`](spec/decisions.md) "Deterministic math"), and
the performance targets are measured and reported, never gated on time
([`docs/architecture.md`](docs/architecture.md) "Quality bars").
Why: a gate that needs a configured browser fails for reasons unrelated to
the change, and a gate on wall-clock time fails at random.

## Returned values

Release: v2.0.0. Plan: #103.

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
    actor: creature
    returns: { countered: bool }
    effects:
      - let: { countered: "!saved" }

# At the prompt site:
- prompt:
    agent: foe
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
- Reactions run in a fixed order: the base ruleset's, then each extension's,
  in the order the extensions were given to `compile`; within one document, in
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
- A returned value belongs to the rules. An agent learns of it only through a
  [report](spec/game-contract.md#reports).

## Vertical space

Release: v2.0.0. Plan: #103.

A square grid may have a third coordinate, `z`, counting whole levels up from
0. A space that does not ask for one is **flat**, and stays as
[`docs/format.md`](docs/format.md#space) and [`docs/host.md`](docs/host.md)
describe it: its cells are `{ x, y }`, and nothing below reaches its rules,
maps, or logs.
Why: a creature in the air, a tower's floors, and a board game played on
stacked boards all need two things to share an `x` and a `y`. Reports, the
log, and the host contract all carry cells, so the third coordinate comes in
with format 4, before other work is written against them.

### The format

```yaml
space:
  grid: square
  adjacency: 8
  unit: 5
  vertical: true
  size: { min: [1, 1, 1], max: [60, 60, 12] }
  layers:
    solid: { type: bool, default: false }
  blocksMove: "cell.solid"
  blocksSight: "cell.solid"
```

```yaml
format: 4
map: { id: tower }
ruleset: { id: siege, version: 0.1.0 }
legend: { ".": {}, "#": { solid: true } }
rows:
  - ["###", "#.#", "###"]     # level 0
  - ["...", "...", "..."]     # level 1
places:
  roof: { at: [0, 0, 1], size: [3, 3, 1] }
```

- `vertical: true` gives every map of the ruleset a third dimension, `levels`,
  beside `width` and `height`. `vertical: false` is the same as leaving it out.
- `space.levels` fixes the count as `space.width` and `space.height` fix
  theirs, and `size` bounds it with a third number.
- A map gives `rows` as a list of levels, lowest first, each a picture as a
  flat map's `rows` is, all of one size. A map without a picture gives
  `width`, `height`, and `levels`. A scenario's inline `space` does the same.
- A cell in plain data (state, the log, a report, a host call) is
  `{ x, y, z }`. Where a document writes a cell as a list, it is `[x, y, z]`.
- A place is `{ at: [x, y, z] }`, and `size: [width, height, levels]` makes it
  a block of cells. Its loaded form carries `z`, and `levels` when it has a
  size.
- Expressions gain `cell(x, y, z)`, `c.z`, `c.offset(dx, dy, dz)`, and
  `space.levels`. `c.offset(dx, dy)` stays on the level of `c`, and `c.mid(d)`
  takes the middle of `z` as it does of `x` and `y`. Cells are equal when all
  three coordinates are.
- Refused at compile time (`INV-2`): `vertical: true` with a `grid` other than
  `square`; in a vertical space, `cell(x, y)`; in a flat one, `cell(x, y, z)`,
  `.z`, `offset` with three numbers, `space.levels`, and `levels`. A cell,
  place, or `size` written with the wrong count of numbers for its space is
  refused where it stands, never filled in with a level.

Core gives `z` no meaning beyond position. Gravity, falling, flight, stairs,
and what counts as a floor are the ruleset's, written with layers, gates, and
effects. `neighbors` answers with open air unless `blocksMove` holds there.
Why: a robot in orbit and a knight on a stair disagree about every one of
them (`INV-1`).

### The geometry

The host keeps its four functions ([`docs/host.md`](docs/host.md#the-contract)).
On a vertical map its cells carry `z`, and `SpaceMap` carries `levels`, which a
flat map does not have. A host that can only answer flat maps can tell by it.

| Question | Answer on a vertical map |
|---|---|
| `distance` | With adjacency 8, `max(\|dx\|, \|dy\|, \|dz\|)` steps; with adjacency 4, `\|dx\| + \|dy\| + \|dz\|`; times `unit`. |
| `adjacent` | Every cell on the map one step away: up to 26 with adjacency 8, up to 6 with adjacency 4. |
| `cellsInRange` | Every cell on the map within the range, levels included. |
| `lineOfSight` | The reference host walks the line in all three coordinates, in `max(\|dx\|, \|dy\|, \|dz\|)` steps, rounding each as it rounds `x` and `y`. |

- A cell is a cube: `unit` is its size in every direction.
- Cells are ordered by ascending `z`, then `y`, then `x`, everywhere row order
  is used. The order reaches the log through a seat's options (`INV-3`).
- With `corners: closed`, `neighbors` leaves out a step that changes more than
  one coordinate when a cell reached by making only some of those changes
  blocks movement. On one level that is the rule a flat space has.
- `compareHosts` asks its questions over every level and one level beyond the
  map on each side.
- A write to one cell recomputes that cell alone, as on a flat map ([cost of
  a change](docs/architecture.md#quality-bars)).

### What it is held to

No shipped ruleset needs to use it. A small ruleset under `tests/fixtures/`
does, and its matches replay, restore, and fold like any other. A vertical map
of one level answers every geometry question as the flat map of the same rows
does, apart from `z: 0` in its cells. The logs of flat scenarios are the same
with and without this feature.

## Modules

Release: v2.1.0. Plan: #35.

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
  format: 4
  ruleset: { id: dnd-5e-2024, version: 0.1.0, title: D&D 5e (SRD 5.2) }
  modules: [core, equipment, combat, magic, characters, fighter, monsters]
  open: [...]
  ```
  ```yaml
  # modules/fighter.yaml
  format: 4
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
    expressions, effects, reports, relations, `uses`, `menus`, or `reactions`) to a
    declaration owned by a module not directly listed in `M.requires` — a
    module reachable only through another's `requires` counts as undeclared;
  - overwriting a field, derived value, derived source, procedure, intent,
    report, global, or table declared by another module. Modules compose additively:
    adding fields, derived values, or checks to a required kind, adding
    sources to a composed derived value ([Composed derived
    values](#composed-derived-values)), appending enum values or menu
    entries, and attaching reactions to required signals;
  - `space` or `flow` declared by more than one document.
  Why: direct dependencies prevent hidden coupling between peer modules (such
  as two classes) and make each module readable from its own `requires` list.
- **Module order.** The topological order of `requires`, ties broken by
  `base.modules` order. Within the base ruleset it orders the reactions to one
  signal ([Signal returns](#signal-returns-emit--as)) and the sources of a
  composed derived value (`INV-3`).

## Composed derived values

Release: v2.1.0. Plan: #35.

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
- In an engine's filtered views, a composed derived value is hidden from a
  viewer whenever any source reads something hidden from it, as any derived
  value is ([`docs/matches.md`](docs/matches.md) "Hidden information"). A
  deciding agent learns the value only through a
  [report](spec/game-contract.md#reports).
- Why: a class feature that changes how a number is worked out (Unarmored
  Defense, a species' natural armor, Mage Armor) otherwise has to overwrite a
  derived value another module owns, which [Modules](#modules) refuses. A
  card game's hand value built from bonuses that different rules grant is
  the same shape.

## The content level

Release: v2.1.0. Plan: #35.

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
format: 4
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
- Validates `format: 4`, a `content.version`, ruleset id/version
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
  `{ format: 4, export: { ruleset, extensions }, entities, links, build: { steps } }`:
  - `entities`: every field of every entity in `ids`;
  - `links`: every link whose endpoints are both in `ids` or target a
    `shared` content entry; links to other entities are dropped, and an
    exported entity with a required `ref` field pointing outside `ids` and
    not `shared` throws `RuleError`;
  - `build.steps`: the steps of every export imported into this match, in
    order, followed by this match when its scenario declares `build: true`.
    A step is `{ scenario, log }`: the scenario document and the match's
    complete log.
- On import in `loadScenario`:
  1. checks `format: 4`, `versionSatisfies(registry.version, export.ruleset.version)`,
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

## Battleship

Release: v2.0.0. Plan: #103.

A fixture ruleset that tests [agent perception](#agent-perception) with
alternating shots and hidden placements supplied by the scenario. No
simultaneous setup is needed. It ships with agents, a behavior set, scenarios,
and recorded matches played by `check`.

Apply the [paired tests](spec/game-ontology.md#paired-tests) to the shooter.

- **Hit or miss.** Compare two positions that differ only in the opposing
  fleet's hidden placement. Before the shot, the shooter receives the same
  reports and ordered target options in both, even when the same shot hits in
  one and misses in the other. At the reveal, the shooter learns the result
  the ruleset declares.
- **Which ship.** The same shot strikes a different ship in each position. If
  both reports say only “hit”, the shooter still receives identical
  information even though the full logs distinguish the ships. Use
  non-sinking hits so no other report distinguishes them. Check the next offer
  after the same intervening play.

## Fixture rulesets and kit patterns

Release: v2.1.0. Plan: #35.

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

Release: not yet assigned. It builds on format 4 and the geometry-only host,
and adds to them, so it fits a minor version.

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
format: 4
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
  `unit`, `increment`, `width`, `height`, `vertical`, and `blocksSight` in `space`;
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
already ([`docs/host.md`](docs/host.md)), so a host that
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

- **May evidence expressions ask about the map?** (v2.0.0, answered by the
  format 4 spike before the evidence model is built.) [Evidence
  expressions](spec/game-contract.md#evidence-expressions) refuse hidden
  geometry and unfiltered host queries, and do not say whether a gate, a
  domain, or a score may use `distance`, `neighbors`, `lineOfSight`, or
  `cellAt` on what every player can see of the map. Without them, the rules
  report every distance and reachable cell before each prompt. With them, the
  spec must say what makes a map or a layer public once play writes to it.
- **How large may an agent's evidence grow?** (v2.0.0, answered by the same
  spike.) Current reports and [recall](spec/game-contract.md#recall) keep one
  entry per report and key with no limit on keys, so a ruleset that names each
  sighting apart grows its state for the whole match. Either core caps the
  entries per agent and says which one goes first, or the ruleset forgets.
- **Legality that depends on looking ahead** (explored by the same spike for
  v2.0.0; settled by the chess and draughts spikes in v2.1.0). A format 4 gate
  reads evidence, never the position, so "a move may not leave one's own king
  in check" and "the longest capture is mandatory" are worked out by the rules
  before the prompt and reported as the legal moves. Can effects do that with
  existing expressions and derived values, or do they need a read-only way to
  try a move and look?
- **May an engine answer `cellsWithin` and `neighbors` of a point space
  itself** (Point spaces), for a map too large to scan with the metric one
  pair at a time?
