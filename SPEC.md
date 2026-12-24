# Spec

What core will do and doesn't yet. Each section describes one piece of design in the present tense, as if built, and names the plan that builds it. The PR that builds a section moves it into [`docs/`](docs/README.md) and deletes it here. [Spec-driven development](docs/spec-driven-development.md#what-the-spec-contains) says what each part of a section holds.

Every example is written in format 4. The shared terms and [invariants](docs/architecture.md#invariants) are in the [architecture](docs/architecture.md).

| Read | For |
|---|---|
| [`spec/decisions.md`](spec/decisions.md) | v2.1.0: the bundled strategy's decay, prediction, selection, explanations and measures, and path distance. |
| [`spec/srd-ruleset.md`](spec/srd-ruleset.md) | v2.1.0: the SRD 5.2 ruleset's document hierarchy, modules, content, characters, monsters, coverage ledger and testing. |
| [`spec/decisions-brief.md`](spec/decisions-brief.md) | Decision directions after v2.1.0, not contract: lookahead, hidden-value inference, reflection, and cross-match memory. |

## v2.1.0 — the build-out

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** What every v2.1.0 section is held to. v2.1.0 is [Composed derived values](#composed-derived-values), [Functions](#functions), [Public globals](#public-globals), [The content level](#the-content-level), [Fixture rulesets and kit patterns](#fixture-rulesets-and-kit-patterns), and the whole of [`spec/srd-ruleset.md`](spec/srd-ruleset.md) and [`spec/decisions.md`](spec/decisions.md). The plan holds what finishes it.

**Shape.**

- **Additive.** v2.1.0 adds to the format, the behavior format, and the exported API. A change it turns out to need that would break v2.0.0 is a major version of its own, not part of v2.1.0.
- **Genre-neutral vocabulary.** No core concept, effect, type, or function is named for a genre or a single game, and a mechanism enters core when at least two shipped rulesets of different genres can use it. This is a goal each section is designed toward, not an invariant: `INV-1` keeps binding the runtime, and a section whose mechanism one genre motivates names, in its `Why:`, the other ruleset that uses it.
  Why: 5e is the largest ruleset shaping the format, and nothing else stops its vocabulary from becoming core's.
- **No browser in the gate.** No release here makes `check` depend on a browser. Logs are the same in every engine because core computes them from arithmetic ECMAScript defines exactly ([Deterministic math](docs/architecture.md#deterministic-math)), and the performance targets are measured and reported, never gated on time ([Quality bars](docs/architecture.md#quality-bars)).
  Why: a gate that needs a configured browser fails for reasons unrelated to the change, and a gate on wall-clock time fails at random.

**Not changing.** Every document v2.0.0 accepts is accepted and plays the same, and every engine, host, and log reader written for it works unchanged.

**Makes false.** Nothing by itself. Each section lists its own.

## Composed derived values

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A derived value may be composed from named sources that other modules, and
extensions where the base leaves it `open`, add to.
Why: a class feature that changes how a number is worked out (Unarmored
Defense, a species' natural armor, Mage Armor) otherwise has to overwrite a
derived value another module owns, which [Modules](docs/format.md#modules) refuses. A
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
          unarmoredDefense: "self.monk > 0 && !self.armored && !self.shielded ? 10 + self.mod['dex'] + self.mod['wis'] : 0"
```

- A composed derived value declares `combine` and `sources` (name to
  expression) in place of `value`. `combine` is `sum`, `max`, or `min` for
  `int` and `number`, and `any` or `all` for `bool`. Each source type-checks
  as the derived value's type.
- The value is `combine` over every source's value, taken in order: the
  owning module's sources, then each other module's in [module order](docs/format.md#modules), then
  each extension's in the order given to `compile`; within one document, in
  declaration order. (`sum` of `number` values adds in that order.)
- Refused at compile time (`INV-2`): a composed derived value with no source
  in its owning document; another document changing its `type` or `combine`,
  giving it a `value`, or redeclaring a source name; an extension adding a
  source to a derived value the base's `open` does not list.
- A composed derived value may have [`each`](docs/format.md#kinds), given by
  its owning document. Every source then gives one key's value and sees the
  key under that name, and `combine` applies key by key.
- In an engine's filtered views, a composed derived value is hidden from a
  viewer whenever any source reads something hidden from it, as any derived
  value is ([`docs/matches.md`](docs/matches.md) "Hidden information"). A
  deciding agent learns the value only through a
  [report](docs/format.md#reports).

**Not changing.** A derived value written with `value`, and the rule that one is hidden whenever anything it reads is.

**Makes false.** [`docs/format.md`](docs/format.md#kinds): a derived value is worked out from the one expression in its `value`.

## Functions

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A ruleset may name an expression, give it typed parameters, and call it from
any expression in which its body would compile.
Why: a rule that depends on two things at once has nowhere to be written once,
because a derived value takes no argument. Pathfinder 2e prices every second
diagonal of a range double, in gates, effects, and scores. Spades ranks a card
once for the rules, when it is on the table, and again for the behavior that
weighs playing it.

**Shape.**

```yaml
functions:
  feetBetween:
    doc: A range on the grid, with every second diagonal counted twice.
    params: { a: cell, b: cell }
    type: int
    value: >-
      cel.bind(dx, abs(a.x - b.x), cel.bind(dy, abs(a.y - b.y),
        5 * (max(dx, dy) + min(dx, dy) / 2)))

intents:
  shoot:
    actor: archer
    params:
      target: { type: string, contact: contact }
    gate: >-
      feetBetween(reports.me[0].fields.pos,
        reports.contact.filter(c, c.key == target)[0].fields.pos) <= 60
```

- `functions` is a section of a ruleset, a module, an extension, and what a
  pattern `emits`. A function declares a `type`, a `value`, and optionally
  `params` (name to type, in the order a call gives them) and `doc`. A call is
  `name(a, b)` and gives every argument.
- A param and the `type` may be any [type](docs/format.md#types), a kind
  included. Arguments and the value are type-checked as every expression is.
- The value sees its params and the names always in scope where it is called.
  It sees nothing else of the caller's: `self`, `actor`, `seat`, `viewer`,
  `cell`, and a local reach it only as arguments.
- **A call gives what its body would give written in its place**, with each
  argument worked out once, in order, before the body. So it reads the state as
  it stands, is hidden in a view when anything it reads is, shows its host calls
  in [`match.explain()`](docs/api.md#explaining-a-decision), and writes no log
  entry. An error in the body names `functions.<name>.value`.
- **A call compiles where its body would**, through any number of functions and
  derived values:

  | The body reads, beside its params | It may be called from |
  |---|---|
  | Tables, or nothing | Every expression, the space's rules and checks included |
  | What every agent knows: `space`, public kinds, [public globals](#public-globals), the [public map](docs/format.md#the-public-map) | The rules, and [evidence scope](docs/format.md#evidence-scope) |
  | Anything else of the state | The rules: effects, reactions, derived values, checks, `visible`, a scenario's `end`, and [`compileExpression`](docs/api.md#expressions-of-your-own) |
  | `reports` or `recall` | Evidence scope, where they are the deciding agent's |

  A call from anywhere else is refused at the calling expression, naming the
  function and what it reads that the caller may not. A derived value that calls
  a function can be read in evidence scope when the function can be called there.
  A space's rule or check may not call a function that asks the
  [host](docs/host.md) anything, `distance` included: they are worked out before
  there is a map to ask about.
- A behavior set's expressions, its helpers included, may call every function
  that evidence scope may. A function can't call a helper, and a helper that
  takes a function's name is refused.
- Refused at compile time (`INV-2`):
  - a `value` that compiles neither in the rules nor in evidence scope, whether
    or not anything calls the function. The reasons given are evidence scope's
    when it reads `reports` or `recall`, and the rules' otherwise;
  - functions that call one another in a circle, or one that calls itself
    (`cycle`, naming the path);
  - a name that expressions can already call, `targets` included;
  - a name or a param that CEL reserves, and a param with a name a
    [helper's](docs/format.md#considerations) param may not have;
  - `targets(...)` in a `value`, which has no contact parameter to name.
- A circle of derived values that passes through a function is stopped in play
  by the cycle guard, as one that passes through another entity is.
- An extension adds a function where the base opens `functions.+`, and replaces
  one where it opens that function. A function belongs to the
  module that declares it: another module calls it only when it `requires` that
  module, and can't declare it again.

**Not changing.** A derived value takes no argument, a procedure is still how effects are shared, and `helpers` are still a behavior set's own. A ruleset with no `functions` compiles, plays, and is scored as before.

**Makes false.**

- [`docs/format.md`](docs/format.md#the-model): what a ruleset declares; under [Function library](docs/format.md#function-library), the functions an expression may call; under [Static checks](docs/format.md#static-checks), that there are three; under [Evidence scope](docs/format.md#evidence-scope), the pure operations; and under [Considerations](docs/format.md#considerations), what a behavior set's expressions may call.
- [`docs/architecture.md`](docs/architecture.md#concepts): the list of what a ruleset declares.
- [`docs/api.md`](docs/api.md#error-codes): `cycle` is a derived value that depends on itself.

## Public globals

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A global may be public: every agent knows its value at every moment, and an
offer or a score may read it.
Why: a fact of the match that everyone at the table knows otherwise needs a
report to each agent at each change, or a public kind with one entity. In
Spades every legal card depends on the suit led. In chess a player may claim a
draw once the count of quiet moves reaches fifty each.

**Shape.**

```yaml
globals:
  led: { type: int, default: -1, public: true }             # the suit led, -1 before a lead
  deck: { type: list<int>, default: [], visible: false }    # private

intents:
  lead:
    actor: player
    params:
      card: { type: int, in: "reports.hand[0].fields.cards" }
    gate: "game.led < 0"
```

- A global that says `public: false`, or nothing, is private. The compiled
  global says which it is (`public`), as a compiled field does.
- In [evidence scope](docs/format.md#evidence-scope), `prompt.with` included,
  `game.<name>` is allowed when that global is public, and has its declared
  type. A derived value that reads one can be read in evidence scope when all
  else it reads can. Refused at the expression: a private global, naming it; a
  global that is computed, not named (`game[name]`); and `game` held where its
  type is lost (`dyn(game)`).
- Refused at compile time (`INV-2`): `public: true` on a global that also says
  `visible`, and on one whose type names a private kind, at any depth.
- Writing a public global is a disclosure to every agent at that write, whether
  or not it saw the cause. The write's own `global` entry is the record, and no
  `observe` is added: the next offer differs for every agent, live and replayed.
  A write to a private global changes no agent's evidence.
- The value a scenario gives under `game` is known from the start, so a gate or
  a score may read a house rule that a scenario sets.
- **A driver's request** gains one key:

  ```ts
  readonly game?: Readonly<Record<string, Value>>    // public globals only
  ```

  It holds every public global as it stands, in the order declared, immutable
  like the rest, with an entity of a public kind given as its id. A private
  global is not mentioned. The key is absent when the ruleset declares no public
  global. The utility driver scores from it, so a driver that has the request
  alone works out the same score.
  Why: absent, a request in a ruleset written for v2.0.0 is the same data as
  before.

**Not changing.** Private is the default. The rules read and write `game` as before, the log gains no entry type, and `visible` still says only what an engine's views show.

**Makes false.**

- [`docs/format.md`](docs/format.md#evidence-scope): `game` is not in evidence scope; the same list under [Intents](docs/format.md#intents); and under [Driver requests](docs/format.md#driver-requests), what a `SeatRequest` holds.
- [`docs/decisions.md`](docs/decisions.md#choose): what a request holds; and under [Evidence](docs/decisions.md#evidence), what an agent decides on.
- [`docs/api.md`](docs/api.md#drivers): the table of a request's fields.
- [`docs/matches.md`](docs/matches.md#hidden-information) and [`docs/architecture.md`](docs/architecture.md#concepts): an agent's evidence is its reports, its recall, and the public kinds and map.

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
    kind: creature                 # template: each placement is a creature of its own
    fields: { name: Worg }
    links:
      - { rel: block, to: worgBlock }
  worgBlock:
    kind: statBlock                # shared: one for every worg, and for a druid in its form
    fields: { name: Worg, size: large, cr: "1/2", ac: 13, hitDice: 4, speed: 50, ability: { ... } }
    links:
      - { rel: strikes, to: worgBite }
  worgBite:
    kind: attack                   # shared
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

- Six rulesets are added: seven-card stud, Spades, gin rummy, chess,
  international draughts, and a slice of Pathfinder 2e Remaster. Each declares
  agents from the start and ships with behavior sets, scenarios, and recorded
  matches played by `check`.
- **Legality that depends on looking ahead is worked out from public facts, or
  by the rules before they ask.** Neither way logs anything of its own search,
  and neither needs a [function](#functions):
  - *Chess* works it out in one derived value of the public `piece` kind: the
    squares the piece may stand on once its side has moved without its king
    being attacked, its own square included. A move's domain reads it directly,
    and a king is in check when its own square is not in it. Castling reads a
    public field for whether a piece has moved, and en passant one for the pawn
    that has just advanced two squares. A choice of promotion is a parameter
    whose domain depends on the piece and the square.
  - *Draughts* gives a quiet move, a flying king's included, as a derived value
    of the public `piece` kind. A procedure run before the prompt searches the
    captures over `let` locals, and tells the player to move one report for each
    capture that takes the most pieces (`recall: false`, withdrawn after the
    move). A quiet move is offered only to a player who holds no such report. A
    capture is one decision, however many pieces it takes.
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

- [`docs/format.md`](docs/format.md#the-format): the table of shipped rulesets, and [The rulesets](docs/README.md#shipped-rulesets). `README.md` has the same table.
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

- **Under which licence does the Pathfinder 2e slice ship?** Pathfinder's rules
  are under the ORC licence and this repo is MIT. Whether what is derived from
  them must stay under ORC has not been checked against the licence's text.
  Settle it with the owner before a ruleset or a doc of the slice is merged.

- **How does an agent learn what a referee changed?** A referee's `author`
  writes facts and tells no agent, so an offer built from reports is made again
  from what the agent was told before. In the 5e slice, a creature moved at its
  own prompt is still offered steps from where it was. A referee could author a
  report, a ruleset could name a procedure to run after a referee's change, or a
  prompt could run one before it asks again.
