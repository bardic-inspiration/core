# Spec

What core will do and doesn't yet. Each section describes one piece of design in the present tense, as if built, and names the plan that builds it. The PR that builds a section moves it into [`docs/`](docs/README.md) and deletes it here. [Spec-driven development](docs/spec-driven-development.md#what-the-spec-contains) says what each part of a section holds.

Every example is written in format 4. The shared terms and [invariants](docs/architecture.md#invariants) are in the [architecture](docs/architecture.md).

| Read | For |
|---|---|
| [`spec/decisions.md`](spec/decisions.md) | v2.1.0: the bundled strategy's selection and measures. |
| [`spec/srd-ruleset.md`](spec/srd-ruleset.md) | v2.1.0: the SRD 5.2 ruleset's document hierarchy, modules, content, characters, monsters, coverage ledger and testing. |
| [`spec/decisions-brief.md`](spec/decisions-brief.md) | Decision directions after v2.1.0, not contract: lookahead, hidden-value inference, reflection, and cross-match memory. |

## v2.1.0 — the build-out

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** What every v2.1.0 section is held to. v2.1.0 is [Fixture rulesets and kit patterns](#fixture-rulesets-and-kit-patterns), and the whole of [`spec/srd-ruleset.md`](spec/srd-ruleset.md) and [`spec/decisions.md`](spec/decisions.md). The plan holds what finishes it.

**Shape.**

- **Additive.** v2.1.0 adds to the format, the behavior format, and the exported API. A change it turns out to need that would break v2.0.0 is a major version of its own, not part of v2.1.0.
- **Genre-neutral vocabulary.** No core concept, effect, type, or function is named for a genre or a single game, and a mechanism enters core when at least two shipped rulesets of different genres can use it. This is a goal each section is designed toward, not an invariant: `INV-1` keeps binding the runtime, and a section whose mechanism one genre motivates names, in its `Why:`, the other ruleset that uses it.
  Why: 5e is the largest ruleset shaping the format, and nothing else stops its vocabulary from becoming core's.
- **No browser in the gate.** No release here makes `check` depend on a browser. Logs are the same in every engine because core computes them from arithmetic ECMAScript defines exactly ([Deterministic math](docs/architecture.md#deterministic-math)), and the performance targets are measured and reported, never gated on time ([Quality bars](docs/architecture.md#quality-bars)).
  Why: a gate that needs a configured browser fails for reasons unrelated to the change, and a gate on wall-clock time fails at random.

**Not changing.** Every document v2.0.0 accepts is accepted and plays the same, and every engine, host, and log reader written for it works unchanged.

**Makes false.** Nothing by itself. Each section lists its own.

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
  and neither needs a [function](docs/format.md#functions):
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

- **Should an import prove links?** An [import](docs/format.md#exports) takes a
  link as exported, held to the kinds' checks alone, so a link added by hand from
  a character to a spell it never learned is not caught. Links can't all be held
  to the build, because play makes and breaks them too (an item picked up, a
  weapon drawn). A relation could say `carry`, as a field does.

- **How do two characters with an id in common meet?** An entity keeps its id
  through an [import](docs/format.md#exports), so two characters that each bring a
  `gear#5`, made by builds on the same scenario, can't enter one match. An import
  could give new ids, if an export then said which entity of its steps each one is.

- **How does an agent learn what a referee changed?** A referee's `author`
  writes facts and tells no agent, so an offer built from reports is made again
  from what the agent was told before. In the 5e slice, a creature moved at its
  own prompt is still offered steps from where it was. A referee could author a
  report, a ruleset could name a procedure to run after a referee's change, or a
  prompt could run one before it asks again.
