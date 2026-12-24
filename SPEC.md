# Spec

What core will do and doesn't yet. Each section describes one piece of design in the present tense, as if built, and names the plan that builds it. The PR that builds a section moves it into [`docs/`](docs/README.md) and deletes it here. [Spec-driven development](docs/spec-driven-development.md#what-the-spec-contains) says what each part of a section holds.

Every example is written in format 4. The shared terms and [invariants](docs/architecture.md#invariants) are in the [architecture](docs/architecture.md).

| Read | For |
|---|---|
| [`spec/decisions.md`](spec/decisions.md) | v2.1.0: the bundled strategy's scoring, decay, prediction, profiles, selection, deterministic math, explanations and measures, and path distance. |
| [`spec/srd-ruleset.md`](spec/srd-ruleset.md) | v2.1.0: the SRD 5.2 ruleset's document hierarchy, modules, content, characters, monsters, coverage ledger and testing. |
| [`spec/decisions-brief.md`](spec/decisions-brief.md) | Decision directions after v2.1.0, not contract: lookahead, hidden-value inference, reflection, and cross-match memory. |

## v2.1.0 — the build-out

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** What every v2.1.0 section is held to. v2.1.0 is [One file per type and ruleset](#one-file-per-type-and-ruleset), [Modules](#modules), [Composed derived values](#composed-derived-values), [The content level](#the-content-level), [Fixture rulesets and kit patterns](#fixture-rulesets-and-kit-patterns), and the whole of [`spec/srd-ruleset.md`](spec/srd-ruleset.md) and [`spec/decisions.md`](spec/decisions.md). The plan holds what finishes it.

**Shape.**

- **Additive.** v2.1.0 adds to the format, the behavior format, and the exported API. A change it turns out to need that would break v2.0.0 is a major version of its own, not part of v2.1.0.
- **Genre-neutral vocabulary.** No core concept, effect, type, or function is named for a genre or a single game, and a mechanism enters core when at least two shipped rulesets of different genres can use it. This is a goal each section is designed toward, not an invariant: `INV-1` keeps binding the runtime, and a section whose mechanism one genre motivates names, in its `Why:`, the other ruleset that uses it.
  Why: 5e is the largest ruleset shaping the format, and nothing else stops its vocabulary from becoming core's.
- **No browser in the gate.** No release here makes `check` depend on a browser. Logs are the same in every engine because core computes them from arithmetic ECMAScript defines exactly ([Deterministic math](spec/decisions.md#deterministic-math)), and the performance targets are measured and reported, never gated on time ([Quality bars](docs/architecture.md#quality-bars)).
  Why: a gate that needs a configured browser fails for reasons unrelated to the change, and a gate on wall-clock time fails at random.

**Not changing.** Every document v2.0.0 accepts is accepted and plays the same, and every engine, host, and log reader written for it works unchanged.

**Makes false.** Nothing by itself. Each section lists its own.

## One file per type and ruleset

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** The files that every new document type or ruleset would edit are split, one per type or per ruleset.
Why: rulesets and format features are built side by side, and two branches that edit one generated file conflict each time. This was the planning session's call.

**Shape.**

- `src/schemas/<type>.ts` holds one document type's JSON Schema, and `src/schemas/shared.ts` what they have in common. `src/schemas.ts` still exports `schemas` and `DocumentType`.
- `src/validators/<type>.ts` holds one type's generated validator, self-contained. `src/validators.ts` re-exports them. `npm run validators` writes them all, and `check` names the one that is stale.
- `data/matches/<ruleset>.jsonl` holds one ruleset's recorded matches. `npm run sim` writes every file, and `npm run sim -- --only` still writes none. `npm run sim:diff` compares them all, a file that is new or gone included.
- `docs/rulesets/<ruleset>.md` says what one shipped ruleset models and tells its agents.

**Not changing.** What a schema accepts, what a match record holds and every `logHash`, the names the package exports, and the bundle's size budget.

**Makes false.**

- [`docs/format.md`](docs/format.md#the-rulesets): "The rulesets", which moves out.
- [`docs/ci.md`](docs/ci.md), [`docs/architecture.md`](docs/architecture.md#quality-bars), [`docs/api.md`](docs/api.md#running-in-a-browser), and [`data/README.md`](data/README.md): the paths of the validators and the recorded matches.

## Modules

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A ruleset may be split across **modules** that compile together into one base
`Registry`.
Why: a ruleset the size of the SRD can't be read, tested, or changed a part
at a time in one file. Pathfinder 2e among the fixtures, and any large card
game with variant rule sets, are the same shape.

**Shape.**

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
- **On disk**, a module is `modules/<id>.yaml` beside `ruleset.yaml`.
  `readProject` returns every file there as `modules`, and `loadProject` gives
  `compile` the ones the ruleset lists.
  Why: a module can be written and tested before the ruleset lists it; `compile`
  itself still refuses an unlisted one. This was the planning session's call.
- **Module order.** The topological order of `requires`, ties broken by
  `base.modules` order. Within the base ruleset it orders the reactions to one
  signal ([Signal returns](docs/format.md#signal-returns)) and the sources of a
  composed derived value (`INV-3`).

**Not changing.**

- What an extension may change: only what the base lists under `open`.
- Core reads no file: `modules` are parsed documents, as every document is.

**Makes false.**

- [`docs/api.md`](docs/api.md#driving-a-match): `compile` takes `{ kit?, base, extensions? }`; and under [Node helpers](docs/api.md#node-helpers), the directories `readProject` reads.
- [`docs/api.md`](docs/api.md#package-and-entry-points): the list of document types that have a schema.
- [`docs/architecture.md`](docs/architecture.md#concepts): a ruleset is one document, and a registry is a ruleset with its extensions; the [Components](docs/architecture.md#components) diagram shows the same inputs.
- [`docs/format.md`](docs/format.md#signal-returns): reactions run in the base ruleset's order, then each extension's.

## Composed derived values

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A derived value may be composed from named sources that other modules, and
extensions where the base leaves it `open`, add to.
Why: a class feature that changes how a number is worked out (Unarmored
Defense, a species' natural armor, Mage Armor) otherwise has to overwrite a
derived value another module owns, which [Modules](#modules) refuses. A
card game's hand value built from bonuses that different rules grant is
the same shape.

**Shape.**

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
  [report](docs/format.md#reports).

**Not changing.** A derived value written with `value`, and the rule that one is hidden whenever anything it reads is.

**Makes false.** [`docs/format.md`](docs/format.md#kinds): a derived value is worked out from the one expression in its `value`.

## The content level

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Content is a document level between extensions and scenarios, holding reusable
instances of declared kinds (stat blocks, spells, weapons, items, cards).
Why: 5e's stat blocks and spells are the largest case; a standard deck's
cards, defined once and dealt in every card-game scenario, are the second.
The four pieces below build it in order.

### Kind content mode

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A kind says whether its content is copied for each placement or shared by all of them.
Why: compile-time immutability guarantees entities sharing a reference cannot
corrupt each other during play.

**Shape.**

- A `kind` may declare `content: template | shared` (default `template`):
  - `template`: copied into a fresh instance per scenario placement, with its
    own id and mutable state.
  - `shared`: instantiated at most once per match as a shared read-only
    reference (such as a spell definition). The compiler refuses any `set`
    write to a field of, or `destroy` of, a `shared` kind (`INV-2`).

**Not changing.** A kind that says nothing is `template`, so every kind written for v2.0.0 keeps its meaning.

**Makes false.** [`docs/format.md`](docs/format.md#kinds): what a kind may declare.

### Content documents

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A content document holds named entries, each an instance of a declared kind, for scenarios to place.

**Shape.**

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
- **On disk**, a content document is `content/<name>.yaml` beside
  `ruleset.yaml`. `readProject` returns them as `content`, and `loadProject`
  loads those whose `extensions` are loaded and gives them to every scenario.
  `check` loads each one.
  Why: it is how behavior sets are found. This was the planning session's call.

**Not changing.** What a map, a behavior set, or an extension may hold.

**Makes false.**

- [`docs/architecture.md`](docs/architecture.md#purpose--non-goals): the content library is a separate project, and core only defines what the translator writes into. The [Components](docs/architecture.md#components) diagram and [Interfaces](docs/architecture.md#interfaces) list every document type.
- [`docs/matches.md`](docs/matches.md#compiling): which documents name the ruleset they are written for.
- [`docs/api.md`](docs/api.md#package-and-entry-points): the list of document types that have a schema; [Every export](docs/api.md#every-export); and under [Node helpers](docs/api.md#node-helpers), the directories `readProject` reads.

### Scenarios placing content and character slots

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A scenario places content entries by id, and names the places that exported characters fill.

**Shape.**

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

**Not changing.** An `entities` entry that gives its own `kind` and `fields`, and what `maps` and `host` do.

**Makes false.**

- [`docs/format.md`](docs/format.md#scenarios): a scenario writes each entity out in full, with its links.
- [`docs/api.md`](docs/api.md#every-export): `ScenarioOptions` is `host` and `maps`.

### Entity export and choice-replay import

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** An entity outlives its match as an export, and an import proves it legal by replaying the choices that built it.
Why: a kind's checks alone cannot tell every character the intents could
not have built, because legality depends on the order of choices. Only
building is replayed, so an import costs as much as a character's build,
not its whole campaign; what play changed travels as `carry` fields, held
only by `kind.checks`. A ruleset fix that makes an old build illegal
refuses that character's import, naming the step.

**Shape.**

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

**Not changing.** `replay` and what it checks, and that a log alone rebuilds its match (`INV-4`).

**Makes false.** [`docs/api.md`](docs/api.md#every-export): the list of exports, and `ScenarioOptions` is `host` and `maps`.

## Fixture rulesets and kit patterns

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** More rulesets of other genres, which show what the format cannot yet express, and the patterns they turn out to share.

**Shape.**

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

**Not changing.** The runtime: a fixture's gap is met in the format, never with code for one game (`INV-1`).

**Makes false.**

- [`docs/format.md`](docs/format.md#the-format): the table of shipped rulesets, and [The rulesets](docs/format.md#the-rulesets). `README.md` has the same table.
- [`docs/format.md`](docs/format.md#patterns): the patterns the kit holds.

## Point spaces

Plan: none yet. It builds on format 4 and the geometry-only host, and adds to
them, so it fits a minor version.

**What.** A space need not have coordinates. With `grid: points` a map is a counted set
of cells, and how far apart two cells are is the engine's to say. It is the
space for an environment whose geometry is not a grid: passages of text laid
out by meaning, the nodes of a network. Everything a square grid's space has
that does not come from the grid works the same.

Why: an engine with such an environment otherwise presents it as a grid `n`
wide and 1 high and answers the grid's host contract with something else. A
separate concept beside maps would repeat layers, the ground, and the map
document for the sake of one difference, the address of a cell.

**Shape.** The four parts below.

**Not changing.** `layers`, `mutable`, `blocksMove`, `checks`, `places`, a standard `map`, map documents, and a scenario's `map` or inline `space`; and the square grid's host contract.

**Makes false.**

- [`docs/matches.md`](docs/matches.md#limits): space is a square grid, flat or vertical, or a plane with no grid.
- [`docs/format.md`](docs/format.md#maps): the square grid is the only expression built so far; and under [Driver requests](docs/format.md#driver-requests), the forms of `PublicMap`.
- [`docs/host.md`](docs/host.md#when-a-strategy-measures): the bundled strategy always builds its own host.
- [`docs/api.md`](docs/api.md#every-export): `ScenarioOptions` is `host` and `maps`.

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
- It does not depend on a private layer. `distance` is always allowed in
  [evidence scope](docs/format.md#the-public-map), so a metric that read one
  would tell an agent what the rules do not.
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
built again for every write. An engine does not answer `cellsWithin` or
`neighbors` itself, even for a map with many cells: a search index is often
approximate, and its answers would reach the log. Core may keep the distances
it has asked for, since they never change during a match.

Without `metric`, core uses its reference metric, which lays the points on a
line in index order: `|a - b|`. A ruleset written for a point space plays
headless on it.

The map a point space loads as, from `loadMap`, `scenario.map`, and
`scenario.mapAt(state)`, is `{ id?, grid: 'points', nearest?, count,
defaults, cells: [{ index, values }], blocksMove: [{ index }], places:
{ name: { index } } }`, with `cells` and `blocksMove` in ascending index.

### What a driver sees

A request's `map` for a point space is a third form of
[`PublicMap`](docs/format.md#driver-requests):

```ts
type PublicPoints = {
  readonly grid: 'points'
  readonly nearest?: number
  readonly count: number
  readonly defaults: CellValues            // public layers only
  readonly cells: readonly { readonly index: number, readonly values: CellValues }[]
  readonly blocksMove?: readonly { readonly index: number }[]
}
```

`cells` and `blocksMove` follow the rules they follow on a grid, in ascending
index. The form carries no distances.

The bundled strategy measures with the metric the scenario built when it
loaded, or the reference metric when the engine gave none. It does not call
the factory again. `bindSeats` and `simulate` pass it on, and a strategy an
engine constructs itself takes it as `new UtilitySeat(behavior, { metric })`,
where `metric` is the built `Metric`, not the factory.

Why: on a grid a strategy [builds its own
host](docs/host.md#when-a-strategy-measures) from the public map, because
coordinates are enough to measure with. Points have none, and the public map
has no `id` for a factory to recognize the map by.

### Checking a metric

`checkMetric(metric, map)` asks the metric about every pair of cells and
returns each answer that breaks the rules above. An engine's metric should
come back with none.

## Open questions

Undecided, and **not contract**: don't build against these. Resolve one by
editing the spec, then delete it here. An area's open questions are in its
file.

- **Legality that depends on looking ahead** (settled by the chess and
  draughts spikes in v2.1.0). "A move may not leave one's own king in check"
  is a rules check on the board as the move would leave it: no piece there
  attacks the king. In an open game a gate and a domain read it from
  [public kinds](docs/format.md#public-kinds), with nothing reported. A
  derived value lists the squares a piece may stand on without its king being
  attacked, its own square included, so it answers both "is this move legal"
  and "is the king in check now", and the attack test is written once.
  Effects do "the longest capture is mandatory", as a search over `let` locals
  that logs nothing (explored in #111). Still open: whether flying kings,
  castling, en passant, and a choice of promotion fit the same way, and
  whether any of them needs a shared, parametrized expression.

- **How does an agent learn what a referee changed?** A referee's `author`
  writes facts and tells no agent, so an offer built from reports is made again
  from what the agent was told before. In the 5e slice, a creature moved at its
  own prompt is still offered steps from where it was. A referee could author a
  report, a ruleset could name a procedure to run after a referee's change, or a
  prompt could run one before it asks again.
