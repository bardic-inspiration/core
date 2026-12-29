# The space host

What an engine implements for core: the geometry of a map. Everything named
here is exported from [`src/index.ts`](../src/index.ts); how an engine drives
a match is in [`api.md`](api.md).

## The contract

Core holds the rules of space and asks the host for pure grid geometry. The
host is four functions ([`SpaceHost`](../src/lib/functions.ts)). A match's is
built **once per map** in `loadScenario`, and a strategy [builds its
own](#when-a-strategy-measures). Core owns `blocksMove`, `blocksSight`, `corners`,
and cell layer lookups (`cellAt`), laying the live ground over the host's
geometry answers.

A cell is `{ x, y }`, both integers, with `(0, 0)` at one corner of the map,
`x` running to `width - 1` and `y` to `height - 1`. A distance or a range is
an integer in **game units**: `unit` per cell, as the ruleset declares
(5 for 5e's feet, 1 when it declares none).

| Function | Arguments | Returns |
|---|---|---|
| `distance(a, b)` | Any two cells. | Pure grid distance in game units: the steps between them times `unit`. With adjacency 8 a diagonal step counts as one, so steps are `max(|dx|, |dy|)`; with adjacency 4 they are `|dx| + |dy|`. Ignores blocking. |
| `adjacent(cell)` | Any cell. | The cells on the map geometrically adjacent to `cell` (without `cell` itself), ignoring blocking. |
| `cellsInRange(cell, range)` | Any cell; a range in game units, 0 or more. | Every cell on the map with `distance(cell, other) <= range` (ignoring blocking). A range that is not a whole number of cells reaches as far as the whole cells within it. |
| `lineOfSight(a, b, isBlocked)` | Any two cells, and a predicate `isBlocked(cell) => boolean` for sight-blocking cells. | `false` when a cell for which `isBlocked` holds lies strictly between them. The two end cells never break the line, and a cell is always in sight of itself and of a cell adjacent to it. |

Over those four geometry answers and the live ground, core answers the
expression space functions:

- `cellAt(c)`: O(1) lookup by row and column in `state.ground`, with the
  remaining layers from `map.cells` or `map.defaults` (`RuleError` off-map);
- `inBounds(c)`: on the map and `!blocksMove(c)`;
- `distance(a, b)`: `host.distance(a, b)`;
- `neighbors(c)`: `host.adjacent(c)` filtered by `!blocksMove(other)` and,
  with `corners: closed`, excluding diagonals where `(other.x, c.y)` or
  `(c.x, other.y)` blocks movement (the edge of the map is not a corner);
- `cellsWithin(c, range)`: `host.cellsInRange(c, range)` filtered by
  `!blocksMove(other)`;
- `lineOfSight(a, b)`: `host.lineOfSight(a, b, isSightBlocked)`.

Three things hold for all four host functions:

- **Pure.** The same map and arguments give the same answer every time. A
  host keeps no state between calls and reads nothing but the map's geometry
  (and `isBlocked` in `lineOfSight`). Core relies on it: it may keep an answer
  for as long as the ground stands, and not ask again.
- **Ordered.** `adjacent` and `cellsInRange` return cells in row order:
  ascending `y`, then ascending `x`. The order is part of the contract,
  because it decides the order of a seat's options, and that reaches the log.
  A host that answers in another order plays different matches from the same
  seed.
- **Total.** No function throws for a cell off the map. `adjacent` and
  `cellsInRange` leave off-map cells out, and `distance` and `lineOfSight`
  answer as if the grid went on.

### The map

The host does not read the ruleset or evaluate a rule. When a map loads, by
itself (`loadMap`) or as part of a scenario, core works it out and hands it
over as plain data
([`SpaceMap`](../src/lib/functions.ts)):

| Field | Holds |
|---|---|
| `id` | The map document's id. Absent when the map was written inline in a scenario. |
| `grid`, `adjacency`, `unit` | The ruleset's grid: `square`, 4 or 8, and game units per cell. `grid` is `none` for a plane with no grid: such a map has a size and places, and no host is built for it. |
| `corners` | `open` or `closed`: whether a diagonal step may pass the corner of a cell that blocks movement. Core enforces this in `neighbors` and nothing else; `distance` and `cellsWithin` still count cells by the shortest route. |
| `width`, `height` | The map's size in cells. |
| `levels` | The map's size in levels, on a [vertical map](#vertical-space) only. |
| `defaults` | The layer values of every cell not listed in `cells`. |
| `cells` | The cells the map gives values to: `{ x, y, values }`, every layer filled in. |
| `blocksMove`, `blocksSight` | The cells the ruleset's two space rules hold for, as `{ x, y }`, in row order. |
| `places` | Named places, by name: `{ x, y }`, with a `width` and `height` when it is an area, and on a vertical map a `z`, and `levels` for an area. In cells on a grid, in game units without one. |

```ts
const scenario = loadScenario(registry, doc, { host: (map) => myGeometryHost(map) });
```

### When play changes the map

A ruleset may let play write a cell's layers (`mutable` in
[`format.md`](format.md#what-play-may-change)). The match keeps the values
it writes in `state.ground[row][column][layer]`. The row key is `"y"` on a
flat map and `"y,z"` on a vertical one. The column key is `"x"`. Rows and
cells that play has never written are absent.

A write that changes nothing leaves the state and log untouched. A change
recomputes `blocksMove` and `blocksSight` for that cell alone. The host is
built once and receives the live sight-blocking predicate when core calls
`host.lineOfSight`.

`scenario.mapAt(state)` is the map as it stands in any state: for the
current one, or for `fold(log.slice(0, n))` when scrubbing. It is materialized
lazily and memoized by `state.ground` identity, so it returns the same object
for the same `state.ground` and can be compared by identity to tell whether
the board needs drawing again.

`scenario.map` is the same data as the host was given, for drawing. `loadMap(registry, mapDoc)`
gives it for a map document without a scenario: enough to draw a board, or to
build a host and ask it questions, before anything stands on it. The map is
all a view needs for the ground: the size, each cell's layer values, and
where movement and sight are blocked. What the values look like is the
view's own. Without `host`, core uses its
reference host ([`src/host/grid.ts`](../src/host/grid.ts)), which is also the
worked example of this contract. Its line of sight is a plain walk along the
line; a host with better geometry may answer `lineOfSight` differently, and
then plays different matches, on purpose.

`compareHosts(host, reference, map, ranges?)` asks both hosts all four
geometry questions over a map and a margin around it — passing `map`'s
`blocksSight` predicate to `lineOfSight` — and returns each answer that
differs. An engine's host that is meant to agree with the reference should
come back with none.

### When a strategy measures

The bundled strategy (`UtilitySeat`) scores from a driver's request alone, so it
builds a host of its own from the [public map](format.md#the-public-map) the
request shows. `bindSeats` and `simulate` have it use the factory `loadScenario`
was given, which is then also called while a match is played. Its host is kept for
as long as the map stands, so the factory is called once for each state of the map
a strategy decides on. A request whose map is a copy, such as one sent to a
worker, has a host built for it alone. That map has no `id` and no `places`, and holds
public layers alone. A factory answers from the map it is handed: one that
answers from what it knows of the real map would tell a strategy what the rules
do not.

## Vertical space

A ruleset in format 5 may declare a [vertical
space](format.md#vertical-space). Everything above holds for it with a third
coordinate, and nothing changes for a flat space.

On a vertical map a cell is `{ x, y, z }`, with `z` running to `levels - 1`,
and `SpaceMap` carries `levels`. A flat map has no `levels`, and its cells and
`blocksMove`, `blocksSight`, `cells`, and places carry no `z`. A host that can
only answer flat maps can tell by `levels`.

| Question | Answer on a vertical map |
|---|---|
| `distance` | With adjacency 8, `max(\|dx\|, \|dy\|, \|dz\|)` steps; with adjacency 4, `\|dx\| + \|dy\| + \|dz\|`; times `unit`. |
| `adjacent` | Every cell on the map one step away: up to 26 with adjacency 8, up to 6 with adjacency 4. |
| `cellsInRange` | Every cell on the map within the range, levels included. |
| `lineOfSight` | The reference host walks the line in all three coordinates, in `max(\|dx\|, \|dy\|, \|dz\|)` steps, rounding each as it rounds `x` and `y`. |

- A cell is a cube: `unit` is its size in every direction.
- `adjacent` and `cellsInRange` answer in ascending `z`, then `y`, then `x`.
- With `corners: closed`, `neighbors` leaves out a step that changes more than
  one coordinate when a cell reached by making only some of those changes
  blocks movement.
- `compareHosts` asks its questions over every level and one level beyond the
  map on each side.
- A vertical map of one level answers every question as the flat map of the
  same rows does, apart from `z: 0` in its cells.
