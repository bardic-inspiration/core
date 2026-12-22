# The format

How a ruleset, an extension, a kit, a behavior set, a map, and a scenario are
written. This is format version 3 (`format: 3`); core refuses any other
`format` value, and each ruleset carries its own `version`. Format 4 is
staged beside it, internal to core ([Format 4](#format-4)).

Every document is YAML, checked against a JSON Schema
([`src/schemas.ts`](../src/schemas.ts)) and then resolved. Unknown keys (with
the offending key named), unknown names, and ill-typed expressions are all
refused; a minor core version adds keys to format 3 without changing its number,
so an older core refuses any key it does not know. The shipped rulesets are the
worked examples:

| Ruleset | Shows |
|---|---|
| [checkers](../rulesets/checkers/ruleset.yaml) | A closed game: fixed seats, a forced move, a chained move. |
| [5e slice](../rulesets/dnd-5e-2024-slice/ruleset.yaml) | Dice, derived stats, relations, reactions during resolution, spells, lasting effects. |
| [hold 'em](../rulesets/holdem/ruleset.yaml) | Hidden information, and a scheduler that is neither rounds nor ticks. |
| [junkyard](../rulesets/junkyard/ruleset.yaml) | An open game: ticks, state that grows and shrinks, no winner. What an entity can do is looked up from its parts in a table, and one behavior is weighted by data the acting entity carries. |

## The model

A ruleset is a program expressed as data. Its declarations define the facts
a match can hold, the actions it can offer, how effects change the facts
and which agents can see them. The runtime starts at `flow`.

| Concept | Declared under | Meaning |
|---|---|---|
| Kind | `kinds` | A type of entity: its stored `fields`, its `derived` values, and the `checks` every instance must pass. |
| Relation | `relations` | A link between two kinds. Composition is entities joined by links. |
| Global | `globals` | A fact about the match itself, read as `game.<name>`. |
| Enum, table | `enums`, `tables` | Closed vocabularies and constant lookup data. |
| Intent | `intents` | An action an agent can attempt, with parameters, gates and effects. |
| Menu | `menus` | A named list of intents a prompt can offer. |
| Signal, reaction | `signals`, `reactions` | A named moment, and effects that run when it is emitted. |
| Procedure | `procedures` | A reusable effect list with params and returns. |
| Flow | `flow` | The scheduler: the effect list the match runs from the start. |
| Space | `space` | What is spatially possible, and what each cell holds: the kind of map the ruleset is played on. |

A map, the playing environment itself, is not part of a ruleset either. The
ruleset's `space` says what a map is made of, and a map is a document that
fills one in ([Maps](#maps)).

A utility driver scores the options with a behavior. Behavior sets are
separate documents compiled against the ruleset
([Behaviors](#behaviors)).

### Types

`int`, `number`, `bool`, `string`, `seat`, `cell`, any enum name, any kind
name (a reference to an entity), `list<T>`, and `map<K,V>` with a string,
seat, or enum key. A map keyed by an enum must hold every key.

### Addresses

Every fact has an address: `creature.hp`, `creature.ability.str`,
`creature.mod.dex`, `creature.wields`, `game.round`, `tables.hitDie`. The
compiled registry lists them all (`registry.addresses`); nothing outside that
list can be read or written.

## Expressions

Expressions are [CEL](https://github.com/google/cel-spec). They are typed and
cannot loop. Each is checked at compile time against the variables in scope.

Always in scope:

| Variable | Holds |
|---|---|
| `game` | The globals. |
| `all` | Every live entity by kind: `all.creature` is a list. |
| `tables` | The tables. |
| `seats` | The match's seat ids in the ruleset's declared order, or in UTF-16 code unit order if the ruleset leaves seats open. The order of keys in the scenario has no effect. |
| `space` | `width`, `height`, `unit`. |

An entity reads its fields, derived values, and relations as members:
`actor.hp`, `actor.mod['dex']`, `actor.wields` (a list), and `actor.id`.
Two entities of a kind compare with `==`.

Integers and decimals do not mix; convert with `double(x)`. `/` on integers
truncates toward zero, so a rule that rounds down says `floorDiv(a, b)`.

### Function library

| Group | Functions |
|---|---|
| Math | `floorDiv` `ceilDiv` `abs` `sign` `min` `max` `clamp` `floor` `ceil` `round` |
| Lists | `.sum()` `.min()` `.max()` `.first()` `.distinct()` `sortBy(list, keys)` `range(n)`, plus CEL's `.map` `.filter` `.exists` `.all` `.size()` and `cel.bind` |
| Cells | `cell(x, y)` `.offset(dx, dy)` `.mid(other)` `==` |
| Space (host) | `inBounds(cell)` `distance(a, b)` `neighbors(cell)` `cellsWithin(cell, range)` `lineOfSight(a, b)` `cellAt(cell)` |

The host functions are answered by the engine. `distance` and `range` are in
the ruleset's units (`space.unit` per cell). What each must answer, exactly,
is in [`host.md`](host.md).

## Kinds

```yaml
kinds:
  creature:
    agent:
      seat: seat                          # required: a declared field of type `seat` on this kind
      archetype: "self.size"              # optional: string/enum expression over `self`
    fields:
      seat: seat
      speed: int                          # required
      defeated: { type: bool, default: false }
      hp: { type: int, init: self.hpMax } # computed once, at creation
    derived:
      mod: { type: "map<ability,int>", each: a, value: "floorDiv(self.ability[a] - 10, 2)" }
    checks:
      - { that: "self.speed % 5 == 0", message: speed must be a multiple of 5 feet }
```

A kind that declares `agent: { seat, archetype? }` is an **agent kind**: its
instances can be prompted to decide, and its `seat` field (which must be a
declared field of type `seat`) names the owning seat. `archetype`, when given,
must type-check as `string` or an enum over the full scope (including `self`)
and may not read (directly or transitively) any kind, field, or global with
`visible` other than `true`. A ruleset with a `prompt` effect must declare at
least one agent kind.

A derived value is never stored. With `each`, the expression is evaluated
once per key of the map's enum, with the key bound to that name. Checks run
when an instance is created (by a scenario, a `create` effect, or a referee),
at every `checkpoint`, and `Match.violations()` runs them over the whole state.

### Hidden information

A kind, a field, or a global may declare `visible` to say which agents see it:

```yaml
kinds:
  player:
    agent: { seat: seat }
    fields:
      hole:
        type: list<int>
        default: []
        visible: "viewer == self || (game.street == 'showdown' && !self.folded)"
globals:
  deck: { type: list<int>, default: [], visible: false }
```

- When a ruleset declares one agent kind `K`, `visible: <bool expr>` binds
  `viewer: K` (and `self` on kind and field `visible`).
- When a ruleset declares more than one agent kind, a `visible` expression
  that reads `viewer` is written as a map keyed by agent kind
  (`visible: { creature: "...", drone: "..." }`, covering every declared agent
  kind or supplying `default: true | false`). A bare `visible: true | false`
  works with any number of agent kinds.
- `visible` always evaluates against the unfiltered state. Without it, every
  agent sees the item. The rules themselves always see everything.
- **Whole-entity hiding:** When `kind.visible` evaluates to `false` for agent
  `A`, the entity is absent from `all.<kind>` and relation traversals in `A`'s
  view, and omitted (along with any links referencing it) from
  `match.agentView(A)`. An agent is always aware of its own existence
  (`kind.visible` is skipped for `viewer == self`), though its own fields may
  still be hidden by `fields.<f>.visible`.
- **`aware(e)` and `aware(e, 'f')`:** `aware(e)` is `true` when the viewing
  agent is aware of `e`, and `aware(e, 'f')` when it is aware of `e` and its
  field or derived value `f` (checked at compile time against `e`'s kind).
  Outside a view, `aware` is `true`.

An agent's legal intents and a behavior's scores are worked out through that
agent's view. In an intent's domains and gates, reading something hidden omits
the candidate (and `Match.explain()` reports it as `hidden`); in a behavior's
expressions, reading something hidden throws `RuleError` (code `hidden`) unless
guarded by `aware`. `Match.agentView(agentId)` returns the state as that agent
sees it; `Match.view(seat)` returns the union of the seat's live agents'
awareness plus viewer-independent items (a referee seat sees all of it). The
event log is not filtered.

## Relations

```yaml
relations:
  wields: { from: creature, to: weapon, inverse: wielders }
```

`creature.wields` lists the weapons; `weapon.wielders` lists the creatures.
A reference field is always required, so an optional association is a
relation.

## Intents

```yaml
intents:
  attack:
    params:
      actor: creature                                # given by the prompt
      weapon: { type: weapon, in: actor.wields }     # enumerated
      target: { type: creature, in: "all.creature.filter(c, c.side != actor.side)" }
    gate:
      - "distance(actor.pos, target.pos) <= weapon.maxRange"
    effects: [...]
```

A param with `in` is enumerated over that list; later params may depend on
earlier ones. A scalar param of type `int` or `number` may instead declare
`range: { min, max, step? }` (declaring both `in` and `range` is refused):
`min`, `max`, and `step` read only discrete params, `seat`, and state; for
`int`, `min`, `max`, and `step` (defaulting to `1`) must be whole numbers; for `number`, an
omitted `step` allows any finite value in `[min, max]`. Gates may not read
ranged params. A param with neither `in` nor `range` is given by the prompt.
`seat`, the deciding seat, is always bound. The legal intents are every
discrete binding for which all gates hold and all ranges are valid.

**Where to put a condition.** A gate decides whether to offer the action.
An effect decides what the action does once chosen. For a shot that can
miss, enumerate the cells the shooter can target and test for a hit in the
effects. Reading hidden occupancy in the gate can remove a candidate
([Hidden information](#hidden-information)). Scoring the shot belongs in a
[behavior](#behaviors) if the utility driver plays.

## Effects

The closed set. Each effect is one of these.

| Effect | Does |
|---|---|
| `set: { actor.hp: expr, game.round: expr }` | Writes fields, in order. A map entry is `actor.ability.str`, or `actor.slots[expr]` when the key is computed. |
| `at: cell`, `set: { layer: expr }` | Writes layers of one cell of the map. Each layer must be declared `mutable`. |
| `create: { kind, as, fields }` | Makes an instance and binds it. |
| `destroy: expr` | Removes an entity and its links. |
| `link` / `unlink: { rel, from, to }` | Joins or separates two entities. |
| `roll: { as, n, d }` | Rolls `n` dice of `d` sides from the seeded stream and binds the sum. |
| `let: { name: expr }` | Binds a variable, or assigns one already bound. |
| `if: expr`, `then`, `else` | Branches. |
| `each: name`, `in`, `do` | Runs once per item. An entity destroyed meanwhile is skipped. |
| `while: expr`, `do` | Loops. |
| `prompt: { agent, with, offer, repeat, ifNone }` | Asks an agent (and its owning seat) to choose among the offered intents. |
| `done: true` | Ends the nearest repeating prompt once the current intent finishes. |
| `emit: signal`, `with` | Emits a signal; its reactions run in declaration order. |
| `call: procedure`, `with`, `as` | Runs a procedure; `as` maps local names to its returns. |
| `checkpoint: label` (or `true`) | Marks a boundary (`true` normalizes to `'default'`), logging a `checkpoint` entry, checking live entity invariants, settling perception, evaluating matching end conditions and enforcing `limits.maxCheckpoints` in [that order](matches.md#playing). |

See [the log](#the-log) for how writes, rolls, checkpoints, signals and
choices are recorded. A prompt with no options records no choice.

### Prompts and the flow

A prompt is how any agent decides anything. `agent` is an expression whose
static type is a declared agent kind; at runtime it must evaluate to a live
entity whose declared `agent.seat` field names a seat in the scenario. The
flow uses prompts for turns; an intent's effects use them for a choice during
resolution, such as a reaction.

```yaml
flow:
  - while: true
    do:
      - each: actor
        in: "sortBy(all.creature, all.creature.map(c, -c.initiative))"
        do:
          - emit: turn.start
            with: { actor: actor }
          - prompt: { agent: actor, with: { actor: actor }, offer: [turn], repeat: true }
```

`offer` lists intents or menus. With `repeat`, the seat is asked again after
each intent resolves, until an intent runs `done` or nothing is legal.
`ifNone` runs when nothing was legal the first time.

The flow is the scheduler, and the shipped rulesets write three kinds. Rounds
of turns are the loop above. Ticks are the same shape with one prompt per
entity per pass ([junkyard](../rulesets/junkyard/ruleset.yaml)). A betting
round is a `while` over a condition, "someone still owes a decision", that
picks who is next each time round
([hold 'em](../rulesets/holdem/ruleset.yaml)).

### Things in flight

In format 3 a signal returns nothing, and an intent chosen at a prompt cannot
hand a value back to the effects that asked (format 4 can:
[Returned values](#returned-values)). When a reaction must change something
that is still being resolved, that thing is made an entity for as long as it
is in flight:

```yaml
procedures:
  harm:
    params: { target: creature, amount: int, damageType: damageType }
    do:
      - create: { kind: wound, as: wound, fields: { target: target, amount: amount, damageType: damageType } }
      - emit: wound.incoming          # any reaction may change wound.amount
        with: { wound: wound }
      - let: { dealt: wound.amount }
      - destroy: wound
      - emit: hp.lose
        with: { target: target, amount: dealt }
```

The 5e slice does this for damage (`wound`, which Resistance halves) and for
spells (`casting`, which a Counterspell stops). Because the reaction hangs on
a signal, an extension can add one without touching the procedure. A prompt
passes facts the other way through `with`: the Shield reaction is given the
attack roll it would have to beat.

### Static checks

In addition to schema, name, and type checking, the compiler runs three
syntactic static checks on a ruleset:

- **Static derived-value cycles.** Any cycle in the graph of `self.<derived>`
  reads on the same kind is refused with `CompileError` (`cycle`) naming the
  cycle path. Cross-entity derived recursion is still caught at runtime by the
  cycle guard.
- **Misplaced `done`.** `done: true` is refused with `CompileError` (`invalid`)
  directly in `flow`, in `reactions`, in an intent never offered by any
  `repeat: true` prompt, and in a procedure reachable from `flow`, a reaction,
  or an intent never offered by a `repeat: true` prompt without passing through
  such an intent.
- **Unconditional recursion.** Any cycle across `procedure -> call -> procedure`,
  `signal -> reaction (without when) -> emit -> signal`, or mixed
  `procedure <-> signal` edges with no branching construct (`if`, `while`,
  `each`, or reaction `when`) on the cycle is refused with `CompileError`
  (`cycle`) naming the cycle path. A cycle guarded by any branching construct
  passes; the flow's step bound ([`docs/matches.md`](matches.md)) still stops
  unbounded loops at runtime.

## Behaviors

A behavior set is its own document, kept apart from the rules it plays:

```yaml
format: 3
behaviorSet: { id: default }
ruleset: { id: dnd-5e-2024-slice, version: 0.4.0 }
behaviors:
  skirmisher:
    scores:
      attack: "weapon.ranged ? 100 : 80"   # sees the intent's params
      endTurn: 1
    goals:
      - { name: stand and fight, when: "actor.hp * 2 <= actor.hpMax", scale: { move: 0 } }
```

`compileBehaviors(registry, sets)` checks it against a compiled ruleset: a
score is an expression in the scope of the intent it weighs (its discrete
params — excluding ranged params — plus `seat` and `memory`), typed like any
other. Because the ruleset never reads a behavior, a set can be changed,
swapped, or varied without recompiling the rules.

A utility seat takes the highest-scoring legal intent and breaks ties with its
own seeded stream. An intent the behavior does not score counts as 0. For
intents with ranged parameters, a behavior may declare
`chooseParam: { <intent>: { <param>: <expr> } }` over the intent's discrete
params, `seat`, and `memory`; the result is clamped to `[min, max]` and snapped
to the nearest aligned step (ties toward `min`, never above `max`), defaulting
to `min` when omitted. A goal multiplies the scores it names while its
condition holds; its condition sees the same discrete params as the scores it
scales, and a negative factor turns a score around (`move: -1` makes "towards
the prey" into "away from it").

Several sets given together merge in order. A later set adds behaviors, and
adds to or replaces the scores and goals of earlier ones (a goal is replaced
by its name). That is how a variant overlays the default without editing it,
and how an extension's intents get scored: a set lists the `extensions` it
needs ([example](../rulesets/dnd-5e-2024-slice/behaviors/second-wind.yaml)).

A seat gets its behavior by name. The scenario names a default
(`seats: { wild: { behavior: hunter } }`), and a run may bind any seat to
another: `bindSeats(scenario, behaviors, { wild: 'packHunter' })`. A seat
with neither plays at random.

Two behaviors can share a score with a YAML anchor (`cast: &spellValue ...`
and `cast: *spellValue`). YAML merge keys (`<<`) are not read.

## Space

```yaml
space:
  grid: square
  adjacency: 8
  corners: closed
  unit: 5
  increment: 5
  layers:
    terrain: { type: terrain, default: open }   # an enum
    cover: { type: int, default: 0 }
  blocksMove: "cell.terrain == 'rock'"
  blocksSight: "cell.terrain == 'rock' || cell.cover >= 3"
```

`space` says what a map of this ruleset can be, and the rules the host
respects on it. Core declares those rules; positions are ordinary `cell`
fields, and geometry is the host's. A ruleset may fix `width` and `height`;
otherwise the map gives them.

A space need not have a grid. With `grid: none` it is a plane: it has a
`unit`, and may have a `size`, `places`, and a standard `map`, and declares
nothing about cells. Its maps hold a size and places, and no rule can ask a
spatial question of it. Hold 'em's table is one. A ruleset with no `space`
at all has no map.

`adjacency` says whether a diagonal step is a step (8) or not (4). With
`corners: closed`, a diagonal step may not pass the corner of a cell that
blocks movement: it is not among `neighbors`. The default is `open`.

`layers` declares what every cell holds: a typed attribute (`int`, `number`,
`bool`, `string`, or an enum) with the value of a cell the map says
nothing about. A rule reads a cell with `cellAt(c)`: `cellAt(to).cover`. The
layers are its members, so a misspelt layer or a wrongly typed comparison
fails the build. `cellAt` of a cell off the map is an error.

`blocksMove` and `blocksSight` are the two rules the host respects. Each is a
bool expression over `cell`, one cell's layer values (and `tables`); it
cannot read the match. Core works them out for every cell when a map
loads and hands the host the answer, so the host itself evaluates nothing.
Nothing can be in a cell that blocks movement: it is not `inBounds`, and
`neighbors` and `cellsWithin` leave it out. A cell that blocks sight breaks a
`lineOfSight` that crosses it.

### What a map must be

```yaml
space:
  size: { min: [8, 8], max: [40, 40] }      # [width, height], either end optional
  checks:
    - { that: "cell.terrain != 'rock' || cell.cover == 0", message: rock gives no cover of its own }
  places: [gate]                             # every map has a place of this name
  map: { standard: board, only: true }
```

These are the ruleset's criteria for its maps, and `loadMap` refuses a map
that fails one. `size` bounds the width and height. `checks` are to a cell
what a kind's checks are to an instance: bool expressions over `cell`, one
cell's layer values. `places` lists the named places every map must have.

`map` names the ruleset's standard map, a map document shipped with it. A
scenario that names no map and writes none is played on it. With `only`,
every scenario is: naming another map, or writing one inline, is refused.
Checkers is played on its `board` this way.

### What play may change

```yaml
space:
  layers:
    terrain: { type: terrain, default: open, mutable: true }
    height: { type: int, default: 0 }       # fixed: the map's value stands
```

A layer is fixed unless it says `mutable`. A rule writes a mutable layer
with the `at` effect, and a referee with `author`:

```yaml
effects:
  - at: square
    set: { terrain: "'difficult'" }
```

A write to a fixed layer, an undeclared one, or of the wrong type fails the
build. When it runs, a write off the map, or one that leaves the cell
failing a check, is an error; a write that changes nothing is not an event.

The map document is never changed. A match holds what it has written, by
cell, in its state (`state.ground`), and the ground at any moment is the map
with that laid over it. `cellAt`, the two blocking rules, and every host
function answer from the ground as it stands, so a wall a rule raises
blocks movement and sight from the next expression on. Two matches on one
map do not see each other's changes.

## Maps

A map is one playing environment for a ruleset. In the model it is a bounded
plane, and a grid is one set of rules a ruleset may lay over it: the grid
divides the plane into cells, and a cell is an address for a patch of it.
The square grid is the only expression built so far, so a map today is a
size in cells and a value for every cell. Cells, layers, and the picture
below belong to the grid, not to the map as such.

A map is a document of its own, so several scenarios can be played on one
map, and a map can be drawn, changed, or swapped without touching who stands
on it.

```yaml
format: 3
map: { id: rocky-pass, title: Rocky pass }
ruleset: { id: dnd-5e-2024-slice, version: 0.4.0 }
legend:
  '.': {}                        # every layer at its default
  '#': { terrain: rock }
  '"': { terrain: difficult }
rows:
  - '......#...'
  - '..""..#...'
  - '..""......'
cells:
  - { at: [9, 2], terrain: rock }   # one cell; overrides the picture
```

`rows` is the map as a picture: one string per row, one symbol per cell. The
first row is `y = 0` and the first symbol of a row is `x = 0`, so the picture
reads as the grid is addressed. `legend` says what each symbol holds: any of
the ruleset's layers, the rest keeping their defaults. A symbol is one
character. `cells` lists single cells, as `{ at: [x, y], <layer>: <value> }`,
and wins over the picture. A map without a picture gives `width`, `height`,
and `cells`.

```yaml
places:
  gate: { at: [12, 0] }                 # a cell
  camp: { at: [2, 3], size: [4, 3] }    # an area, from that corner
```

`places` names points and areas on the map. A scenario may stand an entity
at one by name: a `cell` field given as `gate` is that place's cell. On a
grid a place is given in whole cells. For a ruleset with no grid, a map is
`width`, `height`, and `places` in game units, and has no cells.

`loadMap(registry, doc)` checks a map against a compiled ruleset and returns
it as the plain data a host is given ([`host.md`](host.md#the-map)). Refused:
rows of different widths, a symbol not in the legend, a size that disagrees
with the picture or with what the ruleset allows, a cell off the map or
given twice, an undeclared layer, a value of the wrong type, a cell that
fails a check, a place off the map, and a missing place the ruleset needs.

What a cell's values mean is the ruleset's. The 5e slice gives each square a
`terrain`; its `space` says rock blocks movement and sight, and its `move`
intent charges what the table `squareCost` says the square costs to enter.

## Patterns

The kit ([`kit/patterns.yaml`](../kit/patterns.yaml)) holds named templates:
`pool`, `budget`, `check`, `duration`, `slots`, `stacking`. A layer uses one
with arguments:

```yaml
uses:
  - { pattern: budget, with: { kind: creature, name: movement, amount: self.speed, signal: turn.start, who: actor } }
```

The compiler substitutes `${param}` in the pattern's `emits` and merges the
result into the layer. The output is ordinary declarations, checked like any
other. Two declarations that disagree are a conflict.

## Layers

A base ruleset lists what extensions may change:

```yaml
open:
  - kinds.*.fields.+   # add fields to any kind
  - intents.+          # add intents
  - enums.damageType   # anything at or under this
```

`x` opens everything at or under x. `x.+` allows only additions directly
under x: a new key, or a new item when x is a list. `*` is any one key.
Everything else is closed. An extension names the base and version it
extends, and holds the same sections as a ruleset
([example](../rulesets/dnd-5e-2024-slice/extensions/second-wind.yaml)).

## Scenarios

```yaml
format: 3
scenario: { id: worg-vs-scout }
ruleset: { id: dnd-5e-2024-slice, version: 0.4.0 }
seats:
  wild: { behavior: hunter }
  referee: { referee: true }
map: rocky-pass                           # a map document, by id
entities:
  - { id: worg, kind: creature, fields: { ..., pos: [2, 6] } }
links:
  - { rel: wields, from: worg, to: bite }
end:
  - when: "!all.creature.exists(c, !c.defeated && c.side == 'adventurers')"
    outcome: { result: "'win'", winner: "'monsters'" }
```

`map` names the map the scenario is played on; the caller gives the map
documents (`loadScenario(registry, doc, { maps })`, by id). A scenario may
write a map inline instead, as `space: { width, height, cells, places }`,
as in a map document, and is held to the same criteria. It gives one or the
other. A scenario that gives neither is played on the ruleset's standard
map, when it has one.

End conditions belong to the scenario; the first that holds ends the match
with its outcome. Each entry may also give `at: <label>` (only evaluated at
checkpoints with that label) and `immediate: true` (also evaluated after
every write, even when the ruleset declares checkpoints). When a ruleset
declares no `checkpoint` effects, end conditions run after setup and after
every write; when it declares at least one, they run after setup (for
conditions without `at`) and at matching checkpoints. A match also ends as
`complete` when the flow runs out, or `limit` at `limits.maxDecisions` or
`limits.maxCheckpoints` (an integer bounding total checkpoints, or a map
keyed by checkpoint label). Any `end[].at` or `limits.maxCheckpoints` key
naming a label the ruleset never declares is refused at compile time.

An outcome need not name a winner: the junkyard's is a census.

## Format 4

Format 4 is internal: `compileFormat4` in
[`src/format4.ts`](../src/format4.ts) compiles it, no entry point of the
package reaches it, and the published schemas are format 3's. The rest of this
document describes format 3, which every shipped ruleset is written in. This
section says how a format 4 document differs; everything it leaves out is as
in format 3. Core acts on vertical space, reports, recognition, recall, public kinds, evidence scope, attempts, settlement, suspension and limits and returned values, below, and compiles the other
declarations without yet acting on them.

Every document says `format: 4`: ruleset, extension, kit, behavior set, map,
and scenario. `compileBehaviors`, `loadMap`, and `loadScenario` read format 4
documents when given a registry that `compileFormat4` made. Kit expansion and
extension order work as in format 3.

### Report declarations

A ruleset adds `reports` beside `signals`. Each key declares one report type,
a thing the rules can tell one observer:

```yaml
reports:
  shot:
    fields: { square: string, hit: bool }
  contact:
    subject: creature                        # the kind it is about
    fields: { description: string }
  moves:
    recall: false                            # current evidence only
    fields: { to: list<cell> }
```

`fields` is required. A field's type is `bool`, `int`, `number`, `string`, an
enum, `cell`, or a list of one of these. An entity handle, a seat, a map, and
a list of lists are refused. `subject` names a kind. `recall` may only be
`false`; without it, a report type can be recalled. The compiled registry
lists the declarations in `reports`.

### Reports

`observe` delivers a report to one agent, and `withdraw` takes it back. Each
runs once at its place in an effect list, with no prompt, checkpoint, or turn
change needed: a ruleset can report in the opening flow before its first
prompt, and report again before the effect that ends play.

```yaml
- observe:
    to: actor
    report: shot
    key: square
    with: { square: square, hit: occupied }
- withdraw: { to: guard, report: contact, key: "'masked'" }
```

`observe: { to, report, key, with, subject? }` evaluates `to` (one live agent
entity), `key` (a nonempty string), each field of `with`, and any `subject`.
`report` is a literal name. `with` gives exactly the declared fields, and
`subject` is given exactly when the report declares one, a live entity of
that kind. Everything is checked before anything is written: a dead observer,
an empty key, a field value its type does not hold, or a subject that is no
longer live raises `RuleError('invalid-value')` and delivers nothing. The
compiler refuses an unknown report, a missing or unknown field, a field of
the wrong type, and a subject given or left out against the declaration. Use
`each` to deliver to several agents, in authored order.

A delivery appends one `observe` entry, under the cause of the intent or
signal it ran under, and replaces the report the observer holds at
`(report, key)`. Delivering a value again is a new entry. It also replaces
what the observer can recall at that key. Only the agent named receives
anything: an agent on the same seat does not.

`withdraw: { to, report, key? }` removes the report held at that key. Without
`key` it removes every report of that type from that agent, as one entry.
Withdrawing what is not held writes nothing. What the agent can recall stays.

The report an agent holds, and what it last observed, are in `state.experience`,
by agent id, report name, and key. Each entry has `current` (`fields`, and the
`subject` as `{ id, created }`, the id with the `seq` of the entry that
created the entity), `base` (the observed `fields`), and `edit`, the active
[recall edit](#recall), if any. A report type declared
`recall: false` has no `base`, and its entries say `recall: false`. Destroying
an observer drops its evidence and leaves the log, and one agent's evidence
is never copied to write another's.

Why `key` is optional on `withdraw`: a rule cannot list what an agent holds,
so clearing last turn's legal moves would mean working out their keys again.

What a report discloses is the author's to choose: its name, its key, its
fields, that the agent received it, and where it falls among what that agent
receives. A string made from a secret discloses the secret too, and the
compiler cannot tell which such strings are meant. Core adds nothing of its
own to a report: no log position, cause, match id, hidden write or timestamp.

### Recognition

A report that declares a `subject` binds its `key`, for the agent it is
delivered to, to the entity it names. The binding is private to that agent: the
agent is given the report type, the key, and the fields, and nothing that
names an entity. The key is whatever the ruleset writes, such as `'masked'`,
and has nothing to do with the order entities were made in. Two agents,
even on one seat, hold bindings of their own.

Two encounters are linked only by a report that reuses a key. Delivering
`contact` under `'masked'` and later under `'guest'` shows the observer the same
thing whether the two were one entity or two. Reusing `'masked'` says they
were the same, and rebinding a key to another entity says so mistakenly or
not: either way the observer's evidence differs only by the key it was given.
No entity id, creation entry, or allocation order is in it. A rebinding
changes what a later capture takes, never one already taken, and a report
the agent recalls has only its fields, so a memory holds no reference.

The binding stored in `state.experience` is the entity's id with the `seq` of
the log entry that created it. It stays while the report is current, even once
the subject is destroyed, until the report is withdrawn or replaced. A
withdrawn key binds nothing.

[`src/runtime/recognition.ts`](../src/runtime/recognition.ts) is internal, with
no export from the package. `contactsOf(state, agent)` lists the observer's
contacts, each `{ report, key, fields }`, by report name and then key, each in
UTF-16 order, never in the order they were delivered. `captureBinding(state, agent, report,
key)` copies the binding a key holds now, or returns `undefined` for a key with
no current report. `resolveBinding(state, log, binding)` returns the live entity
the binding was made for, or `null` when it was destroyed or when a new entity
that reuses its id was created after it.

A driver acts on a contact only through its key, as an [attempt](#attempts)
offers it: the key is the whole of what the option says, and the entity behind
it is found once the attempt is under way. A key withdrawn before the offer is
not offered, and one withdrawn afterwards leaves the offer standing.

### Recall

An agent recalls the `base` it last observed at a `(report, key)`, unless an
`edit` changes it. Four effects edit what is recalled and nothing else: what
was observed stays in the log and in `current`, and no world event is needed
for a false memory. Each takes `to` and `report` as `observe` does, and `key`
a nonempty string. Their payloads obey the report's field types, and none
takes a subject.

```yaml
- forget: { to: guard, report: contact, key: "'masked'" }
- replaceMemory: { to: guard, report: shot, key: "'a'", with: { square: "'b'", hit: 'false' } }
- fabricate: { to: guard, report: shot, key: "'c'", with: { square: "'c'", hit: 'true' } }
- restoreMemory: { to: guard, report: shot, key: "'a'" }
```

| Effect | Needs | Result |
|---|---|---|
| `forget: { to, report, key? }` | A recalled value at `key` | Hides it. The base stays. Without `key`, it hides every recalled value of that type, as one entry, and writes nothing when there are none. |
| `replaceMemory: { to, report, key, with }` | An observed base at `key` | Recalls `with` instead. |
| `fabricate: { to, report, key, with }` | Nothing | Recalls `with` at `key`, whether or not anything was observed. |
| `restoreMemory: { to, report, key }` | An edit at `key` | Clears it: the observed value is recalled again, and a fabrication is gone. |

A new edit supersedes the active one, so a key has at most one. An edit that
needs what is not there, or an invalid value, key, or agent, raises
`RuleError('invalid-value')` before anything is written. A later `observe` at
the key replaces the base and clears the edit. Each edit appends one `memory`
entry. To keep several sightings, use distinct keys.

A report type with `recall: false` leaves nothing to recall, so the compiler
refuses an edit that names it, and `recallOf` has no member for it. Core sets
no limit on how many keys an agent holds and never drops one by itself: recall
grows with the keys a ruleset uses, not with the length of play. A limit would
have to drop an entry, and that would silently change what a rule gated on
recall allows.

Forgetting changes recall alone. To make the current report invisible, also
`withdraw` it. What is recalled is exposed only as values: a fabricated one is
the same as an observed one, with no tag and no sequence number to tell them apart.

`recallOf(agent).<report>` reads what an agent recalls, for a live agent: a list
of `{ key, fields }`, typed by the report, in UTF-16 key order and never by entity
id. A report with nothing recalled gives an empty list. Naming a report that is
unknown or declared `recall: false` fails compilation. Nothing else a rule
reads names what a driver guesses, prefers or weighs.

### Public layers

A cell layer may say `public: true`, for a layer every agent knows in every
cell. One that says `public: false`, or nothing, is private. The compiled
layer says which it is.

```yaml
space:
  layers:
    terrain: { type: terrain, default: open, mutable: true, public: true }
    trap: { type: bool, default: false }     # private
```

Why private is the default: a forgotten declaration must not reveal a trap.

### Evidence scope

What shapes an offer or a score reads the deciding agent's evidence and the
public map, and nothing else of the world. An expression in **evidence scope**
sees:

| Name | What it is |
|---|---|
| `reports.<name>` | The agent's current reports of that type: a list of `{ key, fields }`. |
| `all.<kind>`, and the entities of a [public kind](#public-kinds) | Only for a public kind, and only what that section allows. |
| `actor` | The acting agent, when its kind is public. |
| `recall.<name>` | What the agent recalls of that type, the same shape. A type declared `recall: false` has no member, and naming it fails compilation. |
| `tables`, enum values, `space` | Immutable public constants, and the space's `width`, `height`, `unit` and `levels`. |
| The public map | [Below](#the-public-map). |
| Earlier parameters | Those of the same intent that the expression comes after. |
| Pure operations | Arithmetic, comparison, the function library that reads no state, and `distance`. |

Both lists are in UTF-16 key order, never by entity id, and are empty when the
agent holds nothing of that type.

These compile in evidence scope: `prompt.with`, a parameter's `in` and
`range` bounds, gates, and a behavior set's scores, `chooseParam` and goals.
`game`, `self`, `seat`, `viewer`, `memory`, effect locals, other observers,
private layers and random streams are not in the scope, and `all` and an entity
are in it only as [public kinds](#public-kinds) allow. A
read of one, directly or through a value built from it, fails compilation at
the expression, so `with: { secret: game.secret }` is refused at the binding.
A private value reaches an agent only through a report. Rules outside evidence
scope (effects, reactions, derived values, scenario `end`) read the whole
world as in format 3.

Every intent declares the kind of agent that acts it with `actor: <agentKind>`,
and one that does not is refused:

```yaml
intents:
  step:
    actor: climber
    params:
      to: { type: cell, in: "neighbors(reports.place[0].fields.at)" }
    effects:
      - set: { actor.pos: to }
```

`actor` is the live entity in the intent's effects. In evidence scope it is
also in the domains, bounds and gates of the intent, and in the scores, goals
and parameter suggestions for it, when its kind is [public](#public-kinds); it
is never in `prompt.with`. A parameter or a `prompt.with` binding named `actor`
is refused. A prompt for an
agent of another kind than an offered intent's `actor` is refused at compile
time, and `adjudicate` refuses a ruling for an agent of another kind. A
parameter may have a public kind as its type, and a parameter of a private
kind is refused, because nothing in an agent's evidence names one. Selecting
whom to prompt stays an authoritative rule, and the prompt itself is
observable.

A rule outside a decision can read an agent's recall with
`recallOf(agent).<name>` ([Recall](#recall)).

### Attempts

An option is permission to try. It holds `{ intent, params, ranges? }` in public
values and nothing else, and is immutable. Intents and their discrete domains
keep their order, gates keep theirs, and a numeric range and its step follow the
rules of format 3. A parameter holds a bool, int, number, string, enum or cell,
a list of one of these, or an entity of a [public kind](#public-kinds), whose
value in the option is its id. A seat, a map and an entity of a private kind are
refused, so that a driver's value never identifies one.

A parameter offers a contact by its key with `contact: <report>`, on a
`string` parameter and a report that declares a [`subject`](#recognition):

```yaml
intents:
  charm:
    actor: creature
    gate: actor.slots > 0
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
      - observe: { to: actor, report: outcome, key: "'last'", with: { text: "'it slips away'" } }
```

- **The domain** is the keys of that report the actor holds now, in the order
  `reports.<name>` lists them. An optional `in` is a list of keys that narrows
  it, keeping that order: a key it lacks, or repeats, adds no option. `contact`
  on a parameter that is not a `string`, on a report that is not declared, or on
  one without a subject is refused, as is a range on it.
- **`targets(param)`** in the effects of the intent, for a contact `param` of
  its own, is a list of the entity the key was bound to when the option was
  offered: one live entity, or none. The binding is the one
  [`captureBinding`](#recognition) took at the offer, so a key rebound
  afterwards, or a new entity that has taken the id, is never the target, and a
  contact whose subject is destroyed is still a contact but has no target. A
  gate, a domain, a bound or a `prompt.with` cannot read it, and the compiler
  refuses `targets` there and for any name that is not a contact parameter, so
  no offer depends on what is behind a key.
- **A ruling** (`adjudicate`) for an intent with a contact names the key too,
  and the binding is the one the actor holds for it then.
- **A change by a referee** (`author`, `adjudicate`) to a pending decision
  discards the offer and its bindings. The next `advance` builds them again from
  what the actor holds, which is the same binding unless a report changed.

The engine keeps each option's bindings beside the decision, never in it, and
a driver sees the options alone. The log's `intent` entry holds the key, so a
replay or a restore finds the same entity from the prefix. A snapshot taken
inside the effects of an intent carries its bindings in the frame.

An offer is not a promise that the attempt can work. A rule spends its cost and
resolves what is hidden after the choice, and can report the same apparent result
for a disguised, an immune or a saving target. The example above resolves the
cost first and reports `it slips away` however the attempt went; a ruleset that
keeps the number of dice rolled, the cost and the report alike in those cases
gives a driver nothing to tell them apart by. A privileged log still records
which it was.

`submit` rejects an index outside the offer, and a ranged value that is missing,
unknown, not a finite number, outside its bounds, not whole where the type is
`int`, or off its step, with `RuleError('no-option')` or
`RuleError('invalid-value')`. A rejection writes nothing, commits no draw the
seat has made with `pick`, and leaves the offer pending, so the same decision can
be submitted again. Its message names only the public index, the parameter or the
bound. A valid choice that fails in the world has been chosen: its `intent` entry
is logged and its costs run once, and a later failure cannot undo them. What
`explain` says of why an offer was made or not is engine-only.

### Public kinds

A kind that says `public: true` has no hidden members. Every agent knows, at
every moment, which of its entities are live and the id of each. A field of
such a kind may say `public: true` too, and every agent then knows its value.
A kind or field that says `public: false`, or nothing, is private. The compiled
kind and field say which they are (`public` on each).
Why: in an open game such as checkers, reporting every piece to every player
before anyone can move one adds work and log entries and protects nothing.

```yaml
kinds:
  player:
    public: true
    agent: { seat: owner }
    fields:
      owner: { type: seat, public: true }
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
      piece: { type: piece, in: "all.piece.filter(p, p.owner == actor.owner)" }
      to: { type: cell, in: "neighbors(piece.pos)" }
    effects:
      - set: { piece.pos: to }
```

In [evidence scope](#evidence-scope):

| Expression | Allowed |
|---|---|
| `all.<kind>` | When the kind is public. Its order is creation order, as elsewhere. |
| `e.id` and `e.<field>`, for an entity `e` of a public kind | The id always, a field when it is public. |
| `e.<derived>` | When the derived value's own expression would compile in evidence scope, with `self` as the entity: it reads only what an agent may, through any number of derived values. |
| `actor` | When the intent's `actor` kind is public: in its domains, bounds and gates, and in the scores, goals and parameter suggestions for it. It reads as any other entity of that kind. |

Anything else about an entity fails compilation at the expression, naming the
private kind, field or derived value. That includes a link to or from a public
entity: a relation is private. It also includes a kind or member that is
computed, not named (`all[name]`, `e[name]`), and an entity held where its
type is lost, as in `dyn(e)`, `[e, 1][0]` or `cond ? e : dyn(1)`, since a
private member could be named there that the compiler cannot see. `aware` and
`recallOf` are not in evidence scope: they read what an agent knows beyond its
own evidence, and `recallOf(other)` would read another agent's recall. `actor`
stays reserved, and is not in scope in `prompt.with`.

- A parameter may have a public kind as its type. Its value in an option is the
  entity's id, and effects bind the live entity. A parameter of a private kind
  is refused, as is a list or map of entities. Such an entity is reached
  through a contact ([Attempts](#attempts)).
- Refused at compile time (`INV-2`): `public: true` on a field of a private
  kind; on a field whose type names a private kind, at any depth; and on a
  field that also has `visible`. A kind that says `public: true` may not say
  `visible` either: a kind that hides some of its members is not public.
- A report's fields still hold no entity, public or not. A report that needs to
  name a public one gives its id as a string.
- Creating or destroying a public entity, and writing a public field, are
  disclosures to every agent at that write. The write's own log entry is the
  record, and no `observe` is added: the next offer differs for every agent,
  live and replayed, and for no agent when the entity or field is private.
- An id that core assigns to a public entity counts entities of its own kind
  alone: `piece#1`, `piece#2`, however many entities of other kinds were made
  between them, and never reused after a destruction. A count shared with
  private kinds would show that something hidden had been created. An id that
  an author or a referee writes is theirs to choose, and discloses what it
  says. Every other kind, and format 3, count every creation, as before. The
  state keeps the count of each kind (`kindIds`).

A creature that can hide, or pass for another, belongs to a private kind. One
kind cannot be public for some of its entities.
Why: an entity missing from a public list would be news in itself.

### The public map

Every agent knows the value of a [public layer](#public-layers) in every cell,
at every moment. In evidence scope:

| Expression | Allowed |
|---|---|
| `distance`, cell arithmetic and `space`'s dimensions and unit | Always. They read no layer. |
| `cellAt(c).<layer>` | When that layer is public. |
| `inBounds`, `neighbors`, `cellsWithin` | When every layer `blocksMove` reads is public, or the space has no `blocksMove`. |
| `lineOfSight` | When every layer `blocksSight` reads is public, or the space has no `blocksSight`. |

Anything else fails compilation at the expression, naming the private layer.
A space rule that uses the whole cell rather than naming its layers, as
`[cell].exists(c, c.trap)` does, counts as reading every layer. A cell cannot
be held where its type is lost, as in `dyn(cellAt(c))`, since a layer could be
named there that the compiler cannot see.
The answers come from the ground as it stands, so a write to a public layer is
a disclosure to every agent at that write, whether or not it saw the cause.
Its `ground` entry is the record, and no `observe` is added: the next offer
differs for every agent, live and replayed. A write to a private layer changes
no agent's offer. An author who wants only some agents to learn of a change
keeps the layer private and reports it.

A private layer that blocks movement closes `neighbors` to gates and scores
altogether. For a secret wall in an otherwise public map, leave its layer out
of `blocksMove` and resolve the collision in the intent's effects.

Why: a step scored without the map needs a report for each nearby square and
each enemy, which made a small skirmish's log several times larger for the
same play.

### Driver requests

In format 4 a driver, a person or a program, is given one request for the
pending decision, built from the deciding agent's evidence alone. It is
internal until the public cutover: `Match.evidenceRequest()` returns it, and
format 3's `request()`, `Seat` and `SeatRequest` are unchanged. At the cutover
it is `request()`, and `src/index.ts` exports its types.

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
type EvidenceRequest = {
  readonly reports: Evidence
  readonly recall: Evidence
  readonly entities: Readonly<Record<string, readonly PublicEntity[]>>   // public kinds only
  readonly actor?: string                  // the deciding agent, when its kind is public
  readonly map?: PublicMap                 // absent without a grid
  readonly options: readonly Option[]
  pick(count: number): number
}
```

- **`reports` and `recall`** list every declared report type, each in UTF-16
  key order and empty when the agent holds nothing of it, as
  [evidence scope](#evidence-scope) reads them. `recall` leaves out the types
  declared `recall: false`. The request is the agent's evidence now: it does
  not resend a withdrawn observation or a history of edits.
- **`map`** is the [public map](#the-public-map) as the ground stands, so any
  driver can work out what the bundled one can. `cells` lists, in the space's
  order, only the cells whose public values differ from `defaults`.
  `blocksMove` and `blocksSight` are present only when every layer their rule
  reads is public, and are empty when the space has no such rule. It carries no
  id, no places and no mention of a private layer, whose name, values and writes
  would each disclose something. An author reports a place an agent should
  know.
- **`entities`** has one list for each [public kind](#public-kinds), empty when
  none is live, in the order `all.<kind>` gives. Each entry has the public
  fields alone. A private kind or field is not mentioned.
- **`actor`** is the deciding agent's id when its kind is public, so it always
  names an entry of `entities`, and is absent when the kind is private. A score
  may read `actor` for a public kind, and a driver that has the request alone
  must be able to work out the same score.
- **Nothing else.** The request has no state, seat, log, diagnostic, private
  metadata or query, and no agent or subject id except the ids of public
  entities in `entities`, `actor` and `options`. Its lists and their nested
  values are immutable. It has no `scores` or `chooseParams`.
- **`pick`** draws from the deciding seat's own stream and reveals only the
  bounded draw it is asked for. A request is stale once its decision has been
  taken or discarded, and `pick` on a stale one raises
  `RuleError('no-decision')` before it consumes a draw.

A manual, a random and a utility driver play from this same request, and none
keeps evidence between requests. A random driver needs only `options` and
`pick`. The utility driver (`EvidenceUtilitySeat`) works a behavior's scores
and parameter values out from the request alone: it rebuilds the public
entities, the evidence and the public ground the request shows, and scores on
them as the engine does on the pending evidence. A space with no grid has no
`map`, so `space.width` and `space.height` read 0 for such a driver. `Match.step`'s
format 4 counterpart is `stepEvidence`; `SeatChoice` keeps an index and, for a
ranged option, its values. `Match.advance()` still returns the engine's
`Decision`, with the seat and agent ids that route it. Pass the request alone to
a player, including a manual UI.

`Match.experience(agentId)` gives the engine a live agent's current
`{ reports, recall }` without a prompt. An engine that presents transient
reports consumes the delivery events in order, and sends a recipient only its
own report values.

`Match.explain()`, unrestricted expression evaluation, `view`, `agentView`,
`Match.scores`, `Match.chooseParams`, state, the log and snapshots stay
engine-only, and the engine withholds them from an untrusted client. A
player-facing explanation of a strategy uses only the request and its own
profile. When a wizard and a familiar share a seat, a request for one never
holds what only the other was told. The privileged log still names the cause of
a difference that the two requests do not show.

### Vertical space

A square grid may have a third coordinate, `z`, counting whole levels up from
0. A space that does not ask for one is **flat**, and is as
[Space](#space) and [`host.md`](host.md) describe it: its cells are
`{ x, y }`, and nothing below reaches its rules, maps, or logs. Format 3 has
no vertical space; `vertical: true` is refused there.
Why: a creature in the air, a tower's floors, and a board game played on
stacked boards all need two things to share an `x` and a `y`.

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
  It needs `grid: square`.
- `space.levels` fixes the count as `space.width` and `space.height` fix
  theirs, and `size` bounds it with a third number: `min` and `max` are
  `[width, height, levels]`.
- A map gives `rows` as a list of levels, lowest first, each a picture as a
  flat map's `rows` is, all of one size. A map without a picture gives
  `width`, `height`, and `levels`. A scenario's inline `space` does the same.
- A cell in plain data (state, the log, a report, a host call) is
  `{ x, y, z }`. Where a document writes a cell as a list, it is `[x, y, z]`:
  a map's `cells`, a place's `at`, and a `cell` field in a scenario. A `ground`
  write's `at` is a cell.
- A place is `{ at: [x, y, z] }`, and `size: [width, height, levels]` makes it
  a block of cells. Its loaded form carries `z`, and `levels` when it has a
  size. A cell field may name a place, which puts the entity at its corner.
- Expressions gain `cell(x, y, z)`, `c.z`, `c.offset(dx, dy, dz)`, and
  `space.levels`. `c.offset(dx, dy)` stays on the level of `c`, and `c.mid(d)`
  takes the middle of `z` as it does of `x` and `y`. Cells are equal when all
  three coordinates are. `inBounds` and `cellAt` hold a cell to its level.
- Refused at compile time: `vertical: true` with a `grid` other than
  `square`; in a vertical space, `cell(x, y)`; in a flat one, `cell(x, y, z)`,
  `.z`, `offset` with three numbers, `space.levels`, and `levels`. A cell,
  place, or `size` written with the wrong count of numbers for its space is
  refused where it stands, never filled in with a level.

Core gives `z` no meaning beyond position. Gravity, falling, flight, stairs,
and what counts as a floor are the ruleset's, written with layers, gates, and
effects. `neighbors` answers with open air unless `blocksMove` holds there.
Why: a robot in orbit and a knight on a stair disagree about every one of them.
With `corners: closed`, `neighbors` leaves out a step that changes more than
one coordinate when a cell reached by making only some of those changes
blocks movement. On one level that is the rule a flat space has.

Cells are ordered by ascending `z`, then `y`, then `x`, everywhere row order
is used: a map's `cells`, `blocksMove`, and `blocksSight`, and the host's
`adjacent` and `cellsInRange`. The order reaches the log through a seat's
options. A write to one cell recomputes that cell alone, as on a flat map.
How the host answers on a vertical map is in [`host.md`](host.md#vertical-space).

### The staged project

Until the public cutover the ports are built and checked in `staged/`, beside
the shipped format 3 files and apart from them:

```
staged/
├── rulesets/<name>/     ruleset.yaml, extensions/, behaviors/, maps/, scenarios/
└── matches.jsonl        the recorded matches of those rulesets, seeds 1 to 40
```

A staged ruleset is laid out as one under `rulesets/`, in format 4 throughout.
`staged/` holds a ruleset until its port is done; nothing under it ships,
and `rulesets/`, `data/matches.jsonl`, the package's exports, its schemas and
its contents are format 3's, as they were.

- **The gate** ([`scripts/staged.ts`](../scripts/staged.ts), run by `npm run
  check`) compiles every staged ruleset alone and with each extension,
  loads its behaviors, maps and scenarios, plays each scenario over seeds 1
  to 3 and checks that its log folds to the final state, then compares each
  log hash with the staged record. It fails for a ruleset that does not
  compile (a document in another format is refused naming the format it
  received), for a scenario that plays differently from its record or has
  none, and for a staged tree with no ruleset.
- **The drivers** of a staged match are format 4's: `measure4`, which the
  gate and `sim --staged` use, gives each seat an `EvidenceUtilitySeat` for
  the behavior its scenario names (a `RandomSeat` without one) and plays with
  `stepEvidence`, so a behavior scores from the evidence request alone. The
  shipped rulesets keep format 3's `measure` and `bindSeats`.
- **`npm run sim -- --staged`** plays the staged scenarios over seeds 1 to 40
  and writes `staged/matches.jsonl`, as `npm run sim` writes
  `data/matches.jsonl`. Run it and commit the file after an intended change
  in play.
- **The schemas** (`stagedSchemas`) validate each of the six document kinds of
  a staged project, and the helpers below build one.
- **`loadProject4`** is `loadProject` for the staged path: the format 4 kit
  (`kit4`, the standard kit with `format: 4`) and `compileFormat4`.
- **A minimal consumer**, `consume(api, dir, scenario, seed)`, loads a staged
  ruleset, drives a scenario with its AI seats, saves the match as JSON
  partway, restores it, plays on, and replays the log, reporting whether the
  restored log equals an uninterrupted one and whether replay folds to the
  same state. It reaches core only through `api`, with the names the
  package exports (`loadProject`, `Match`, `EvidenceUtilitySeat`, `RandomSeat`, `replay`, `fold`,
  `hashLog`), so the cutover hands it the installed package.
- **A ruleset to start from**: `staged/rulesets/staging-proof` is a small
  ruleset of every document kind: a ruleset with a public map layer and a
  report, an extension, a behavior set, a map and a scenario. It proves the
  staging; a port copies its layout, not its rules.

**Adding a port.** Put the ruleset under `staged/rulesets/<name>/` in format
4, run `npm run sim -- --staged`, and commit the records with it. The port
bumps the ruleset's own version
([`workflow.md`](workflow.md#versioned-surfaces)).

**The cutover.** Moving the staging over the shipped files is three steps,
one commit:

1. Replace `rulesets/` with `staged/rulesets/`, and `data/matches.jsonl`
   with `staged/matches.jsonl`. Delete `staged/rulesets/staging-proof`
   first, since it is not a shipped ruleset.
2. Delete the format 3 path (its dialect, schemas and loaders) and the
   staging's own scaffolding: `loadProject4`, `kit4`, `scripts/staged.ts`,
   the gate's Staged section and `sim --staged`. `consume` stays, given the
   installed package as `api`, as the package check's consumer.
3. Regenerate the validators, the kit, and the records together, and rerun
   `check`.

#### The ports

A port is a staged ruleset that plays the rules of its format 3 original, and
leaves the original as it ships. Each takes its own version bump, and its
behavior set, map and scenarios carry the same version. What a port does
differently is below; what is not there is as in the original.

- **Checkers** (`checkers@0.4.0`). `player` and `piece` are public kinds, with
  every field public, so each offer reads the board directly: a piece's
  `steps`, `jumps` and the forced capture are derived from public fields. The
  piece that must keep jumping is told to the player whose chain it is, as the
  `chain` report (key `'chain'`, the piece's id), delivered when a jump leaves
  another jump to make and withdrawn when the chain ends. The `jump` offer
  reads that report and the `step` gate reads that it is absent, as format 3
  read `game.chain`. The authoritative `game.chain` stays in the world. A
  player with no legal move ends the game at once: the `ifNone` of the prompt
  runs `evaluateEnd: blocked` and the scenario's `blocked` end is labelled
  `at: blocked`, so the other player does not move first. The game of
  forty quiet king moves ends when the move that makes it is done, so
  the log holds that move's position write, which format 3, ending on the
  `quiet` write, leaves out.
- **Junkyard** (`junkyard@0.5.0`). The yard is in the open: `machine`, `part`
  and `pile` are public kinds, the ground layer is public, and what a part is
  `on` (the machine it is bolted to, or the pile it lies in) is a public field,
  where format 3 had the `mounts` and `holds` relations. `mounts`, `holds`,
  `mountedOn` and `heldIn` are derived from it, in the order the parts were put
  there (`since`), as the relations listed them. A part's `drives` stay private.
  A working brain is reported to the machine it is on (`brain`, keyed by the
  part, with its three drives): when the match starts, when a brain is bolted
  on or mended, and withdrawn when it is taken off, broken or burnt, so the
  acting machine's behavior scores from `reports.brain`. Each acting machine is
  told `meltAt` by the `limit` report before it is asked. The pool, slots and
  stacking patterns are written out by hand, since a pattern cannot make a
  public field. Every intent names its `actor` and drops its `bot` param.
  The clock is `game.tick`, which starts at 1 and is advanced at the end of the
  tick, followed by `validate: true` and `evaluateEnd: tick`: the census end is
  labelled `at: tick`, and is evaluated at the end of every tick, even when no
  machine acts.

- **Hold 'em** (`holdem@0.5.0`). Who knows what is written out. `player` is a
  public kind: the seat, chair, chips, `staked`, `committed`, `folded` and
  `acted` are public, so everyone at the table reads each other's stacks and
  bets and whether a hand is folded; `hole` is private. The rules tell each
  player, and no one else, their own two cards (`hole`, key `'hole'`) and the
  reading of the hand (`strength`, key `'strength'`), which the `strength`
  derived value works out from the hole cards and the board, and again each
  time a card joins the board. The `board` is told to every player as it is
  dealt, and the bet the player about to act faces is told to that player
  before the prompt (`bets`: `bet`, `minRaise`), so the offers read
  `reports.bets` where format 3 read `game.bet` and `game.minRaise`. A
  behavior scores from `reports.strength` and `reports.bets`, and from the
  public stacks and `committed` chips: a hand's strength reaches its owner
  alone. The `fold`, `check`, `call`, `raise` and `allIn` intents name their
  `actor` and drop their `player` param. Raise bounds, the chips each call
  pays, side pots, and the odd chip are format 3's, as is the order of play.
  - **A contested showdown** (more than one hand live) tells every player, the
    folded and the live, each live hand (`hands`, one key per player, the
    player's id, with `player` and `cards`). The folded hands are never told.
    The pot is paid in layers as before, and then every player's `hands` are
    withdrawn and forgotten, with no prompt in between, so the cards are face
    up only while the pot is paid. An uncontested hand tells no one a hand.
  - **Separate hands** share keys, and nothing outlives a hand: the next deal
    replaces `hole`, `strength`, `board` and `bets` at their keys, and the end
    of every hand withdraws all five reports from every player and forgets
    `hole`, `board` and `hands` (`strength` and `bets` are `recall: false`),
    so a player who sits a hand out holds and recalls nothing of the last, and
    so does every player at the next hand's first prompt. The keys are not
    per hand because recall would then grow with every hand played.
  - **The match end** is evaluated after the pot is paid and the cards are
    hidden: the hand's last step sets the street to `done`, runs `validate:
    true` and `evaluateEnd: hand`, and the scenario's two ends are labelled
    `at: hand`. The last hand of a freeze-out therefore ends the match with
    no prompt to follow, and its log runs from the cards shown through the
    payout and the withdrawals to the `end`.

- **The 5e slice** (`dnd-5e-2024-slice@0.6.0`, with the `second-wind`
  extension at `0.2.0`). Every creature decides on what it has been told. A
  `creature` is a private kind. `weapon` and `spell` are public kinds with
  every field public, the catalogue each creature can read, and which of them
  a creature wields or knows is its own `known` report, offered in the order the
  catalogue was made, where format 3 offered them in the order they were linked
  (the same in these scenarios). `terrain` is a public
  layer, so every offer and score asks the map about steps (`neighbors`,
  `cellAt`) and sight (`lineOfSight`). The intents name their `actor`, and a
  `target` is a `string` parameter offered as a [contact](#attempts), found
  in the effects with `targets(target)`. A creature knows:
  - **Itself**, from `known` (told once, before play: its side, speed, hit
    point maximum, reach, whether it has Nimble Escape, the ids of its weapons
    and spells, and its own key) and `me` (its position, hit points, budgets,
    Armor Class, conditions, spell slots, and whether it could ward). `me` is
    told again when its turn comes, after each thing it does (an intent ends
    by telling its actor), and before a reaction is asked of it, so that no
    offer is made on a position the rules have since changed.
  - **Whom it can see**, from `contact`: one for each creature in line of
    sight that is not defeated, itself included, keyed by the creature's id
    (what shows from outside: its side, position, hit points, whether it is
    prone, paralyzed, shielded, marked or able). A creature out of sight is
    withdrawn at the next telling. What was last seen is recalled, and
    forgotten when the creature is defeated or its last place is reached with
    nothing there. A behavior goes to the nearest enemy it can see, else to
    where it last saw one, else advances on the middle of the map.
  - **What it has seen at work**, from `resist`: a damage type a creature it
    hurt took half of, told to the one that dealt the damage. A target's
    resistances, its slots and whether it could ward are never told, so the
    behaviors that read them in format 3 (the artillery's value of a fire spell
    against a creature that resists fire, and of darts against one that could
    ward) now read `resist` and nothing for the ward.
  - **What a reaction is about**, from a report told for that decision alone
    and then withdrawn: `leaving` (the key of the creature that is leaving
    reach, before it is asked for an Opportunity Attack), `incoming` (the
    attack roll that hit, or 0 for darts, before it is asked for a ward) and
    `casting` (the key of the caster and the level of the spell, before it is
    asked for a Counterspell). A Counterspell is itself a spell, so the
    creatures it can be answered by are told and asked in the same way, and a
    restore at any of these decisions continues the same way.
  - **Returned values** stand where format 3 made an entity to carry a number.
    `wound.incoming` returns the `amount` that a resistance halves, and
    `spell.cast` returns whether it was `countered`, which the `counterspell`
    intent returns when its saving throw fails. The `wound` and `casting`
    kinds are gone, and with them their `create` and `destroy` entries, and
    the `harm` procedure now says who dealt the damage.
  The `second-wind` extension adds a `wind` report, how many it has left, told
  at the start of each of the creature's turns and after it uses one.
  The scenario's round limit is labelled `at: round` and the flow evaluates it
  at the top of each round, as format 3 did when the round began. The match
  ends when no enemy is left standing, once the action that defeated it has
  settled.
- **Where it differs from format 3.** Over seeds 1 to 40 the records do not
  agree on the outcome: a creature scores from what it can know, so the same
  behavior plays another game. What agrees is the rules. Played in lockstep
  from the same seed, taking the same option at each decision, the two formats
  offer the same moves at every position (compared as sets, since contacts are
  listed in key order and format 3 listed creatures in the order they were
  made), roll the same dice, and write the same to the creatures, the ground
  and the end. Where a behavior scores an option differently, the cause is
  one of five, each of them something a creature could not know or a choice
  that depended on the order of the list:
  - the damage type of a spell is resisted by its target, and the caster has
    not seen it halved (`cast`, `castAt`);
  - the target of darts could ward (`cast`);
  - an enemy is out of sight, so a score that closes on, keeps from or counts
    the enemy reads what is in sight or recalled;
  - an ally is out of sight, so a score that counts or stays with allies reads
    those in sight;
  - a tie in `sortBy` goes to the creature first in key order, where it went
    to the first made (`defender`, `packHunter`).

  The log is larger and slower to play: a creature is told its own state and
  each creature it can see before it decides. Over seeds 1 to 20, a decision takes 1,564 bytes of log
  in `mage-duel` (format 3: 815), 2,665 in `pack-ambush` (772) and 1,463 in
  `worg-vs-scout` (649), and a match takes 2.4 to 3.7 times as long to play.
  Nearly all the added entries are the `observe` entries of these tellings; the
  rest of the log is as before. The time is spent reading them: a `reports`
  list is built, key by key, each time an expression reads it, and a score
  reads it several times for each option.

For checkers, junkyard and hold 'em, the same position gives the same moves
in both formats: a port is compared with its original in lockstep, and over
seeds 1 to 40 the records agree on the outcome, the decisions, the options
offered, the entities made and unmade, the seats' intents and the signals. They
differ in the log's own makeup alone: the `observe`, `withdraw` and `memory`
entries a port adds, the `perceive` entries format 3 writes, the `link`s and
`unlink`s that `on` replaces, the `player` param of an intent that the `actor`
replaces, and the ids that a public kind counts for itself. The 5e slice
differs as its entry says.

#### Tests of a whole project

The test helpers in [`tests/helpers.ts`](../tests/helpers.ts) build a whole
format 4 project: `tinyProject4()` gives a ruleset (with a public layer and a
report), an extension, a behavior set, a map and a scenario;
`compileWith4(base, extensions)` compiles it with `kit4()`. A refusal test of
another format takes its input from `tests/fixtures/format3/`: one small,
self-contained document of each kind (ruleset, extension, kit, behavior set,
map and scenario), each valid format 3 and so refused for its format alone.
`captureDecision` in [`tests/experience.ts`](../tests/experience.ts) copies
every data field of the evidence request (reports, recall, public entities,
the actor, the public map and the options), so a paired run compares all of
what the driver is given.

### Retired keys

The `checkpoint` effect, `end[].immediate`, and `limits.maxCheckpoints` are
refused. Settlement and the two effects below take their place.

### Settlement

A kind's `checks` and the scenario's `end` conditions are not run after each
write. They run when a whole outer action has settled, and where a rule says
so.

A **root action** starts with a choice or a referee ruling taken outside any
unresolved action. The intents, calls, signals and reactions it runs, and the
choices they ask for, are part of that root. It settles when all of that work
has returned and the surrounding flow is about to resume. Each iteration of a
repeating top-level `prompt` is a new root. A match also settles once after
setup, once when the flow runs out, and when a referee's batch commits outside
a root. A match settles at most once at each of these, and never after it has
ended.

Settling:

1. Checks the live entities that changed since the last check, by entity id
   and then by the check's place in its kind. A failed check stops the match
   with `RuleError('invalid-value')` naming each entity and check, such as
   `till1: the till must balance`. The writes made before stay in the log. No
   end condition is evaluated at that settlement. Play does not go on: every
   later `advance`, `author` or `adjudicate` raises the same error, as a failed
   `validate` does.
2. Evaluates the scenario's `end` conditions that have no `at`, in
   declaration order, and ends the match with the first that holds. Only when
   none holds does a flow that ran out end with `{ result: complete }`.

A write, then, may leave an entity unbalanced for as long as the action runs:
a debit and its credit are checked together, after both. A match that is
waiting on a choice inside a root has not settled, so a victory that already
holds waits for it. A referee's batch while a root is suspended is still
validated whole and refused as a whole when any entity fails, but it ends
nothing. Creating an entity, a value's type, a reference, and a write to a
cell stay checked as they happen.

```yaml
- set: { actor.stack: actor.stack - 5 }
- set: { actor.pot: actor.pot + 5 }
- validate: true             # check the till now, with both writes in
- evaluateEnd: payout        # evaluate the ends labelled `payout`
```

`validate: true` runs the checks of step 1 alone, at that place.
`evaluateEnd: label` evaluates just the `end` conditions whose `at` is that
label, in declaration order, and ends the match with the first that holds. A
condition with an `at` runs only there; one without runs only at settlement.
`label` is a literal name. A scenario whose `end[].at` no `evaluateEnd` in the
ruleset names is refused at that `end.<n>.at`, as an unknown schedule label.
Neither effect advances time, delivers evidence, writes to the log, or undoes
a write.

Declaring something no rule runs changes nothing: a procedure that holds
`validate` or `evaluateEnd` and is never called leaves the log, the state, the
observations and every count as they were.

### Suspension and limits

A prompt inside an action, such as a reaction asking a healer to rescue,
suspends the whole outer action: everything it has not yet run waits on the
stack, with its variables, its pending
[returned values](#returned-values) and its cause. Suspending checks
nothing and discloses nothing. Only what already ran before the prompt has
been delivered, so a report made before it is held by its observer and a
report after it is not.

After the choice, the rest of the action runs once, in authored order: the
remaining effects of the reaction, the reactions after it, and the effects of
the outer intent, each under the cause it had, with the response chosen. A restore at that prompt
continues in the same way. A prompt with no legal option records no choice
and runs its `ifNone`, then the action goes on. Ending the match, as an
`evaluateEnd` whose end condition holds does, stops the remaining work,
reports not yet delivered included.

```yaml
reactions:
  - on: damaged
    do:
      - observe: { to: healer, report: injury, key: "'hp'", with: { hp: game.hp } }
      - prompt: { agent: healer, offer: [rescue, decline] }
      - observe: { to: party, report: result, key: "'hp'", with: { hp: game.hp } }
```

Here the healer sees the injury before choosing and the party sees the
result after. If the strike's own effects then call a unit defeated unless it
was rescued, a rescue prevents the defeat, and declining gives exactly one
defeat, after the second report.

Format 3 has the same suspension and the same two bounds. Two bounds stop play that never reaches an end. Neither is an authored end
condition, and a scenario's round or hand limits stay ordinary ends.

- **Step guard.** One call to `advance` runs at most 1,000,000 interpreter
  steps and then throws `RuleError('limit')`. No report, clock change,
  signal, procedure return or empty prompt resets the count, only a
  decision. A reaction that triggers itself without one stops at the same
  step on every run.
- **Decision cap.** A match takes at most `limits.maxDecisions` decisions
  (10,000 when the scenario gives none). Needing another at the cap logs
  `end` with `{ result: limit }` before any driver is asked.

### Returned values

An intent chosen at a prompt can return values to the effects that prompted it,
and the reactions to a signal can change values returned to what emitted it. A
counterspell or a resistance changes a number while it is still being worked
out, with no entity made for it and no entry added to the log. Format 3 has
neither: it refuses the keys below.

```yaml
intents:
  counterspell:
    actor: creature
    returns: { countered: bool }
    effects:
      - let: { countered: "!saved" }

signals:
  wound.incoming:
    params: { target: creature, damageType: damageType }
    returns: { amount: int }

reactions:
  - on: wound.incoming
    when: "damageType in target.resists"
    do:
      - let: { amount: "floorDiv(amount, 2)" }
```

```yaml
# At a prompt:
- prompt:
    agent: foe
    offer: [counterspell, holdReaction]
    as: { wasCountered: countered }     # local name: return name
    default: { countered: false }       # by return name

# At an emit:
- emit: wound.incoming
  with: { target: target, damageType: damageType, amount: "max(0, amount)" }
  as: { dealt: amount }
```

#### Intent returns

- An intent may declare `returns`, a map of names to types. Its `effects` must
  bind each one at their top level, with its declared type: a binding made
  inside an `if`, `each` or `while` ends with that block, so a return bound
  only on some paths is refused (`invalid`, at `intents.<name>.returns.<return>`).
  A return may not share a name with one of the intent's params or with `actor`
  or a reserved variable.
- A `prompt` may give `as`, a map of local names to the return names it takes,
  and `default`, a map of return names to expressions. A local is assigned in
  the prompt's scope: it is declared there, or assigned when already bound.
- Refused: `as` on a `repeat: true` prompt; an `as` naming a return that no
  offered intent declares; offered intents that declare the same return with
  different types; an `as` whose return has no `default`; a `default` that no
  `as` takes, or of another type than the return; a local that is a reserved
  variable.
- When the chosen intent declares the return, its final value is assigned to
  the local. When it does not, or when no option was legal, the default is
  assigned instead. A default is worked out in the prompt's scope before
  anything is asked, so what the chosen intent does cannot change it. When no
  option was legal, `ifNone` runs first and the defaults are assigned after it.
- An intent a referee adjudicates at a pending prompt returns to that prompt in
  the same way. The prompt is still pending afterwards, as for any ruling, so a
  later choice assigns the locals again, and a prompt that then has no legal
  option assigns the defaults.

#### Signal returns

- A signal may declare `returns`, a map of names to types. A return may not
  share a name with a param or with a reserved variable.
- Every `emit` of the signal gives every param and every return in `with`. `as`
  is optional: it maps local names to the return names it takes, which are
  assigned in the emitter's scope once the reactions have finished.
- Reactions run in a fixed order: the base ruleset's, then each extension's in
  the order the extensions were given to `compile`; within one document, in
  declaration order. A kit pattern's reactions stand where it is used.
- A reaction's `when` and `do` see the params as emitted, whatever an earlier
  reaction did to its own copy of them, and the current values of the returns.
  A `let` of a return is checked against its declared type. What a reaction
  leaves in the returns is what the next one starts from.
- A reaction that prompts carries its returns across the decision: they are
  part of the saved match, so a restore at that prompt gives the same result.

#### What the log and the agents see

Returning values adds no entry to the log. A signal's entry names its params
only, and replay reproduces the returned values because it reproduces the
choices and rolls they come from. A returned value belongs to the rules: an
agent learns of it only through a [report](#reports).

### Refusals

A refused document throws `CompileError`, with an issue at the path of each
fault. For a missing or unknown key, that is the path of the key itself
(`ruleset.reports.shot.fields`).

| Fault | Code |
|---|---|
| A `format` that is another number, naming the expected and received versions | `format` |
| A missing, unknown, or retired key, or a value of the wrong shape | `schema` |
| An unknown name: a kind, an enum, a type | `unknown` |
| A type that is not allowed there | `type` |
| Two declarations that conflict | `duplicate` |
| An extension's change to something the base does not mark open | `closed` |

Independent faults are reported together, stage by stage. The kit, the
ruleset, and every extension are checked against their formats and schemas
first; then the layers are merged; then names are resolved and expressions
checked. A stage runs only when the one before it found nothing, so another
format is refused before any name is resolved. A fault found after the merge
is reported at its path in the merged ruleset.

## The log

One entry per event, numbered by `seq`:

| Entry | Records |
|---|---|
| `seed`, `global`, `create`, `set`, `destroy`, `ground`, `link`, `unlink`, `roll`, `checkpoint`, `perceive`, `end` | A write. `fold` applies these. A `global` entry writing one key of a map-typed global carries `field`, `key`, and `value` (whole-map writes omit `key`), matching `set`. A `ground` entry is one layer of one cell: `at`, `layer`, `value`. A `roll` entry produced by a roll override carries `override: true` and leaves `rng` unchanged. A `checkpoint` entry carries `label` and `count` (the new total checkpoint count). A `perceive` entry records per-agent memory updates: `kind: 'lost'` (`agent`, `target`, `whole`, `fields`, `at`), `kind: 'seen'` (`agent`, `target`, `whole`, `fields`, `at`), or `kind: 'action'` (`by`, `actor`, `archetype`, `intent`, `at`). |
| `observe`, `withdraw` | A report delivered, or taken back, in a ruleset of [format 4](#reports). Each has `agent`, `report`, and, except a `withdraw` of a whole type, `key`. An `observe` also has `fields`, `subject` where the report declares one, and `recall: false` for a type declared so. `fold` rebuilds `state.experience` from them alone, at every prefix of the log. |
| `memory` | A [recall edit](#recall). It has `op` (`forget`, `replaceMemory`, `fabricate` or `restoreMemory`), `agent`, `report`, `key` (absent only from a `forget` of a whole type) and, for a replacement or fabrication, `fields`. |
| `intent` | A seat's decision: `seat`, `agent`, `intent`, `params`, optional `ranged` (chosen ranged parameter values), and `of`, how many legal intents it chose among. |
| `signal` | A signal emitted. |

Scenario setup is in the log too, so a log alone rebuilds its match. Entry `0`
(`t: 'seed'`) stamps the seed as it was given along with the environment that
wrote the log: `core` (core's package version), `format` (`FORMAT_VERSION`),
`ruleset` (`{ id, version }`), `extensions` (`{ id, version }[]`), `mapHash`
(`hashMap(scenario.map)`, or `null` when the ruleset has no space), and
`scenarioHash` (`hashScenario(scenario)`). On non-`perceive` entries, `by`
names the referee seat that authored the change or ruling (on `perceive`
`kind: 'action'` entries, `by` is `string[]`, the observing agent ids); when
authored while a decision is pending, the entry also carries `pending: true`
so `replay` advances to that prompt before re-applying it.

**Causes.** An entry carries `cause`: the `seq` of the intent or signal it
ran under. A write made by an intent's effects points at that `intent`; a
write made by a reaction points at the `signal` it reacted to; a signal, or a
decision asked for during resolution, points at whatever emitted or prompted
it. So a log reads as a tree without running a rule: a Counterspell cast at a
Shield cast at an attack nests as the rules nest. Three things have no cause
and sit at the top: setup, the flow's own effects (a round counter, a
`turn.start`, a seat's turn), and a referee's own changes. An `end` has the
cause of the write that brought it about.

**The format 4 log.** A format 4 match's log is the full record of play and
evidence, and it is built from fewer kinds of entry than format 3's:

- Entry `0` stamps `format: 4`, with the same `core`, `ruleset`, `extensions`,
  `mapHash` and `scenarioHash`. `hashScenario` covers the scenario's `end`
  conditions with the schedule label (`at`) each is evaluated at, so a log
  never replays against a scenario that ends elsewhere.
- It holds no `perceive` and no `checkpoint` entry, and `fold` refuses one.
  What an agent was told is `observe`, `withdraw` and `memory` entries. Its
  state has no `memory`, `checkpoints` or `checkpointsByLabel`: what an agent
  holds is `state.experience`.
- An `intent` holds the `seat` and `agent` that chose, the public selection
  (`intent` and `params`, with a ranged parameter's chosen values among them
  and `ranged: true`), `of` (how many options were on offer), `rng` where the
  seat committed a draw, and `cause`.
- `replay` compares every entry it writes with the log's, whole: its fields,
  its evidence, its `cause` and its `seq`, so order too. A difference of any
  one field raises `RuleError('diverged')` naming the first entry that
  differs. A changed receipt (an `observe`) fails at its own entry. What a
  seat chose, the stream position it drew, and what a referee authored are
  the inputs the log supplies, so a change to one that is still legal shows
  at the first entry it changes; one that is not legal is refused at its own
  entry. A malformed entry is an entry that differs. Replay needs no
  behavior set and no driver, and never a driver's reasoning.
- `fold` works on every prefix of the log, the empty one included, from the
  entries alone: no driver, no expression run. The seed's `format` says which
  state it builds, and an empty log is the format 4 start.
- `hashLog` hashes every entry, evidence included. A match record's `byType`
  counts the entry tags, `observe`, `withdraw` and `memory` among them, and
  holds no checkpoint counters.
- `stripPerception` and the `ignorePerception` option are format 3's: a
  format 4 replay refuses `ignorePerception: true`. A format 4 log is
  complete, and a copy cut from it is not replayable.

**Seat streams.** Each seat has its own random stream. When a seat draws
from it to choose, the `intent` entry carries `rng`, where the stream then
stood, and `fold` keeps it in `state.streams`. Between `pick` and `submit`, the
snapshot also holds the pending stream position in `drawn`. Restoring and
calling `advance()` resumes that decision with the next draw. Only submitting
the choice commits the position to the log.
