# The format

How a ruleset, a module, an extension, a kit, a behavior set, a map, a content
document, and a scenario are written. Every document says `format: 5`. Core
refuses any other `format` value, naming the one it received
([Older inputs](#older-inputs)). Each ruleset carries its own `version`.

Every document is YAML, checked against a JSON Schema
([`src/schemas.ts`](../src/schemas.ts), one file per document type under
[`src/schemas/`](../src/schemas/)) and then resolved. Unknown keys (with
the offending key named), unknown names, and ill-typed expressions are all
refused. A minor release of core can add keys to format 5 without changing
its number. An older core refuses any key it does not know. The shipped
rulesets are the worked examples below.

| Ruleset | Shows |
|---|---|
| [checkers](../rulesets/checkers/ruleset.yaml) | A closed game: fixed seats, a forced move, a chained move. |
| [D&D 5e](../rulesets/dnd-5e-2024/ruleset.yaml) | A ruleset in modules: dice, derived stats, relations, reactions during resolution, spells, lasting effects. |
| [hold 'em](../rulesets/holdem/ruleset.yaml) | Hidden information told to one player at a time, and a scheduler that is neither rounds nor ticks. |
| [junkyard](../rulesets/junkyard/ruleset.yaml) | An open game: ticks, state that grows and shrinks, no winner. What an entity can do is looked up from its parts in a table, and one behavior is weighted by data the acting entity reports. |
| [battleship](../rulesets/battleship/ruleset.yaml) | A hidden placement. A shooter is told whether each shot hit, and which ship went down when one does. |
| [chess](../rulesets/chess/ruleset.yaml) | Legality as a derived value that looks one move ahead, a draw offered and answered, repetition. |
| [international draughts](../rulesets/international-draughts/ruleset.yaml) | A mandatory longest capture, searched by the rules and told to the player before the prompt. |
| [gin rummy](../rulesets/gin-rummy/ruleset.yaml) | Melds worked out by functions, and cards laid off on another player's. |
| [Spades](../rulesets/spades/ruleset.yaml) | Trick-taking in partnerships: bidding, following suit and an exchange of cards. |
| [seven-card stud](../rulesets/seven-card-stud/ruleset.yaml) | Cards dealt face up and face down, and a fixed betting limit. |
| [Pathfinder 2e slice](../rulesets/pathfinder-2e-slice/ruleset.yaml) | A second role-playing game: actions as a cost, degrees of success, conditions with values. |

Each has [a page](README.md#shipped-rulesets) that says who is told what.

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
| Function | `functions` | A named expression with parameters, which other expressions call ([Functions](#functions)). |
| Intent | `intents` | An action an agent of one kind can attempt, with parameters, gates and effects. |
| Menu | `menus` | A named list of intents a prompt can offer. |
| Signal, reaction | `signals`, `reactions` | A named moment, and effects that run when it is emitted. |
| Report | `reports` | One thing the rules can tell one observer ([Reports](#reports)). |
| Procedure | `procedures` | A reusable effect list with params and returns. |
| Flow | `flow` | The scheduler: the effect list the match runs from the start. |
| Space | `space` | What is spatially possible, and what each cell holds: the kind of map the ruleset is played on. |

A map, the playing environment itself, is not part of a ruleset either. The
ruleset's `space` says what a map is made of, and a map is a document that
fills one in ([Maps](#maps)).

A driver is given the evidence of the agent it chooses for and the options
([Driver requests](#driver-requests)); a utility driver scores them with a
behavior. Behavior sets are separate documents compiled against the ruleset
([Behaviors](#behaviors)).

### Types

`int`, `number`, `bool`, `string`, `seat`, `cell`, any enum name, any kind
name (a reference to an entity), `list<T>`, and `map<K,V>` with a string,
seat, or enum key. A map keyed by an enum must hold every key.

### Names

What an author names (a kind, field, seat, parameter, local and so on) starts
with a lowercase letter and goes on in letters, digits and `_`; a signal's name
may join several with dots, and a scenario may give an entity an id in letters,
digits, `_` and `-`. A name every JavaScript object already has is refused:
`constructor`, `hasOwnProperty`, `isPrototypeOf`, `propertyIsEnumerable`,
`toLocaleString`, `toString` and `valueOf`. An enum's values, and the keys of
reports, maps and tables, are data and not names, so these are allowed there.

### Addresses

Every fact has an address: `creature.hp`, `creature.ability.str`,
`creature.mod.dex`, `creature.wields`, `game.round`, `tables.hitDie`. The
compiled registry lists them all (`registry.addresses`), with a key's own
address only where the map is keyed by an enum. A name that no declaration has
is refused at compile time, and so is a literal key read or written straight
from a fact (`actor.ability.str`, `game.score['a']`) that its map cannot hold:
one that is not in the enum, or not one of the seats the ruleset fixes. Any
other key is checked when it is used: a computed one, one of a map held in a
local, and a seat where the scenario names the seats. Writing one the map cannot
hold, or reading one it does not hold, stops the match with an error.

So is a literal value that isn't in the enum it is given to, or isn't one of the
seats the ruleset fixes, such as `'trun'` in
`set: { game.street: "'trun'" }`. It is looked for in every value an effect writes, makes, tells or passes, a
param's `in`, an `init` and a derived value, through both branches of `? :`,
lists, maps, `map` and `cel.bind`. A string worked out in any other way is
checked when it is written.

## Expressions

Expressions are [CEL](https://github.com/google/cel-spec). They are typed and
cannot loop. Each is checked at compile time against the variables in scope.

Always in scope in the rules. An offer or a score has fewer of them
([Evidence scope](#evidence-scope)), and a [space](#space)'s rules and checks
have `tables` alone:

| Variable | Holds |
|---|---|
| `game` | The globals. |
| `all` | Every live entity by kind: `all.creature` is a list. |
| `tables` | The tables. |
| `seats` | The match's seat ids in the ruleset's declared order, or in UTF-16 code unit order if the ruleset leaves seats open. The order of keys in the scenario has no effect. |
| `space` | `width`, `height`, `unit`, and `levels` in a [vertical space](#vertical-space). |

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
| Space | `inBounds(cell)` `distance(a, b)` `neighbors(cell)` `cellsWithin(cell, range)` `lineOfSight(a, b)` `cellAt(cell)` |
| [Paths](#paths) | `pathCost(path, from, to, ...)` `pathCells(path, from, to, ...)` `reachable(path, from, budget, ...)` |

A ruleset adds its own under [`functions`](#functions).

For the space functions, the engine's **host** answers the geometry and core
applies what the map holds and blocks. `distance` and `range` are in the
ruleset's units (`space.unit` per cell). What each answers, exactly, is in
[`host.md`](host.md).

### Functions

A ruleset may name an expression, give it typed parameters, and call it from
any expression in which its body would compile.
Why: a derived value takes no argument, so a rule that depends on two things at
once, such as the range between two cells, would have to be written out in each
gate, effect, and score that asks it.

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
- A param and the `type` may be any [type](#types), a kind included. Arguments
  and the value are type-checked as every expression is.
- The value sees its params and the names always in scope where it is called.
  It sees nothing else of the caller's: `self`, `actor`, `seat`, `viewer`,
  `cell`, and a local reach it only as arguments.
- **A call gives what its body would give written in its place**, with each
  argument worked out once, in order, before the body. So it reads the state as
  it stands, is hidden in a view when anything it reads is, shows its host calls
  in [`match.explain()`](api.md#explaining-a-decision), and writes no log
  entry. An error in the body names `functions.<name>.value`.
- **A question about the map is worked out once.** When a body, with all it
  calls, reads only its params, the tables, `space` and the map, and takes no
  entity, what it gives is kept until the ground is written to. So write a
  question about the ground as a function of cells and numbers, such as
  `fits(at, side)`, and call it with what the entity holds: asked again for
  the same cell, by another creature or on another turn, it costs next to nothing.
- **A call compiles where its body would**, through any number of functions and
  derived values:

  | The body reads, beside its params | It may be called from |
  |---|---|
  | Tables, or nothing | Every expression, the space's rules and checks included |
  | What every agent knows: `space`, [public kinds](#public-kinds), [public globals](#public-globals), the [public map](#the-public-map) | The rules, and [evidence scope](#evidence-scope) |
  | Anything else of the state | The rules: effects, reactions, derived values, checks, `visible`, a scenario's `end`, and [`compileExpression`](api.md#expressions-of-your-own) |
  | `reports` or `recall` | Evidence scope, where they are the deciding agent's |

  A call from anywhere else is refused at the calling expression, naming the
  function and what it reads that the caller may not. A derived value that calls
  a function can be read in evidence scope when the function can be called there.
  A space's rule or check may not call a function that calls any space function,
  `distance` included: they are worked out before there is a map to ask about.
- A [behavior set](#behaviors)'s expressions, its helpers included, may call
  every function that evidence scope may. A function can't call a helper, and a
  helper that takes a function's name is refused.
- Refused at compile time (`INV-2`):
  - a `value` that compiles neither in the rules nor in evidence scope, whether
    or not anything calls the function. The reasons given are evidence scope's
    when it reads `reports` or `recall`, and the rules' otherwise;
  - functions that call one another in a circle, or one that calls itself
    (`cycle`, naming the path);
  - a name that expressions can already call, `targets`, `predict` and
    `predictTop` included;
  - a name or a param that CEL reserves, and a param with a name a
    [helper's](#considerations) param may not have;
  - `targets(...)` in a `value`, which has no contact parameter to name.
- A circle of derived values that passes through a function is stopped in play
  by the cycle guard, as one that passes through another entity is.
- An extension adds a function where the base [opens](#layers) `functions.+`,
  and replaces one where it opens that function. The `params` it gives replace
  the base's whole, since a call gives arguments by position: params that differ
  from the base's, in order too, are refused as `closed` where they aren't open. So it is with a
  [path](#paths)'s, and with the `min` and `max` of the space's [`size`](#space), which are lists by
  position too. Within one layer, a pattern and the document that uses it give each of these the same
  list, in order too, or it is a `duplicate`. A function belongs
  to the [module](#modules) that declares it: another module calls it only when
  it `requires` that module, and can't declare it again.

## Kinds

```yaml
kinds:
  creature:
    agent:
      seat: seat                          # required: a declared field of type `seat` on this kind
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

A kind that declares `agent: { seat }` is an **agent kind**: its instances can
be prompted to decide, and its `seat` field (which must be a declared field of
type `seat`) names the owning seat. A ruleset with a `prompt` effect must
declare at least one agent kind.

A kind's `content` says what a match makes of a
[content entry](#content-documents) of it, and is `template` when unsaid:

- `template`: each placement is an entity of its own.
- `shared`: an entry is one entity of a match, which every placement refers to,
  such as a spell's definition. A [public kind](#public-kinds) that says
  `shared` is a [catalogue](#catalogues). So that no user of it can change it for
  another, `compile` refuses a `create` or `destroy` of a `shared` kind, a
  `set` on a field of one, and a `link` or `unlink` from one, and a referee's
  like change throws `RuleError` (`INV-2`). A link *to* one is made and broken
  as any other. A `destroy` of an ordinary entity removes its links with a
  shared one in both directions. Content and a scenario's starting
  state are what give a shared entity its fields and links.

A field takes the value its creator gives, or its `default`, or what its
`init` works out from `self`, once, when the entity is made. An `init` may read any
field of the entity, given or not, and any derived value: one that reads a field whose own `init` has not
been worked out waits for it, whichever is written first. A circle of `init`s, each
read by the last or by itself, straight or through derived values, is refused at compile
time (`cycle`), whoever might give one of them a value. One that the compiler cannot see, as
through `all.<kind>`, stops the creation with a `RuleError` (`cycle`) that names the fields.

A derived value is never stored. With `each`, the expression is evaluated
once per key of the map's enum, with the key bound to that name. Checks run
when an instance is created (by a scenario, a `create` effect, or a referee),
at every [settlement](#settlement) and `validate` effect, and
`Match.violations()` runs them over the whole state.

### Composed derived values

A derived value may instead be composed from named sources, which other
[modules](#modules), and [extensions](#layers) where the base leaves it open,
add to. A feature that changes how a number is worked out then adds a source in
place of overwriting a declaration it does not own.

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

A composed value has `combine` and `sources` (name to expression) in place of
`value`. Each source type-checks as the value's type. `combine` says how their
values make one:

| `combine` | `type` |
|---|---|
| `sum`, `max`, `min` | `int`, `number` |
| `any`, `all` | `bool` |

It may have `each`, given by the document that declares it: every source then
gives one key's value and sees the key under that name, and `combine` applies
key by key.

Every source is worked out each time the value is. They are taken in order: the
owning document's, then each other document's in the order they merge (the
ruleset document, the modules in [module order](#modules), then the extensions
as given to `compile`), and within one document as declared. `sum` of `number`
values adds in that order, and an `int` sum that overflows is an error, as `+`
is.

A cycle through a source is refused as any
[derived-value cycle](#static-checks) is. In a view, the value is hidden
whenever any source reads something hidden.

Refused at compile time (`INV-2`): a composed value with no source in the
document that declares it; another document giving it a `value`, another `type`,
`combine` or `each`, or a source under a name that is taken; a source added to a value
that is not composed; and an extension adding a source that the base's `open`
does not list.

### Visibility

A kind, a field, or a global may declare `visible` to say which agents see it, for an engine that inspects a match (below):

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
  view shows the item, a private kind or field included: being private keeps
  it out of an agent's evidence, not out of a view. A field that is a secret
  says `visible` too when an engine shows views to players. The rules
  themselves always see everything.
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

`visible` grants a driver no access to state. What a driver chooses from is
the agent's evidence alone ([Driver requests](#driver-requests)), and an offer
or a score that would read a hidden item is refused when the ruleset compiles
([Evidence scope](#evidence-scope)). What the rules choose to tell an agent is
a [report](#reports). `visible` is for an engine that holds a match and wants
to inspect it:

- `Match.agentView(agentId)` returns the state as that agent sees it, and
  `Match.view(seat)` the union of the seat's live agents' views plus
  viewer-independent items (a referee seat sees all of it).
- `compileExpression(...).evaluate(state, scenario, { viewer })` reads through
  an agent's view, where reading something hidden throws `RuleError` (code
  `hidden`) unless guarded by `aware`.
- [`Match.explainChoice(behavior)`](api.md#explaining-a-choice) scores each
  pending option and chooses its ranged values on the deciding agent's
  evidence, as the bundled driver does.

The event log is not filtered.

## Relations

```yaml
relations:
  wields: { from: creature, to: weapon, inverse: wielders }
```

`creature.wields` lists the weapons; `weapon.wielders` lists the creatures.
A reference field is always required, so an optional association is a
relation. A relation may say `carry: true`, as a field may: an [import](#exports)
then takes its links as they were exported.

## Intents

```yaml
intents:
  attack:
    actor: creature                                  # the kind of agent that acts it
    params:
      weapon: { type: weapon, in: "all.weapon.filter(w, w.id in reports.known[0].fields.weapons)" }   # enumerated, from public weapons
      target:
        type: string
        contact: contact                             # a key of a report about a creature
        in: "reports.contact.filter(c, c.fields.side != reports.known[0].fields.side).map(c, c.key)"
    gate:
      - "reports.me[0].fields.action > 0 && lineOfSight(reports.me[0].fields.pos, reports.contact.filter(c, c.key == target)[0].fields.pos)"
    effects: [...]
```

`actor` names the kind of agent that acts the intent, and its effects bind
that agent as `actor` (and the deciding seat as `seat`). A param with `in` is
enumerated over that list. It may read the params the prompt gives and those
chosen before it, contacts included, and reading one written after it is refused. A scalar
param of type `int` or `number` may instead declare `range: { min, max, step? }`
(declaring both `in` and `range` is refused): `min`, `max`, and `step` read only
discrete params and evidence. A `step` must be finite and above 0. For `int`,
`min`, `max`, and `step` (defaulting to `1`) must be whole numbers. For `number`,
an omitted `step` allows any finite value in `[min, max]`. An invalid `step`
written as a number is refused at compile time (`invalid` at
`intents.<intent>.params.<param>.range.step`). An expression that gives an
invalid step stops play with `RuleError` (`invalid-value`).

Gates may not read ranged params. A string param may
say `contact: <report>`, and is then offered as the keys of that report the
actor holds ([Attempts](#attempts)). The legal intents are every discrete
binding for which all gates hold and all ranges are valid. An intent may say
what it `returns` to the prompt that offered it ([Returned values](#returned-values)).

Offers, gates, domains and ranges are written over the acting agent's
evidence ([Evidence scope](#evidence-scope)), so they read reports, recall,
public kinds and globals, the public map, tables and the size of the space, and
nothing else.

**Where to put a condition.** A gate decides whether to offer the action.
An effect decides what the action does once chosen. For a shot that can
miss, enumerate the targets the shooter has been told of and test for a hit in
the effects. What the shooter knows of the target is what the rules told it
([Reports](#reports)). Scoring the shot belongs in a [behavior](#behaviors) if
the utility driver plays.

## Effects

The closed set. Each effect is one of these.

| Effect | Does |
|---|---|
| `set: { actor.hp: expr, game.round: expr }` | Writes fields, in order. A map entry is `actor.ability.str`, or `actor.slots[expr]` when the key is computed. |
| `at: cell`, `set: { layer: expr }` | Writes layers of one cell of the map. Each layer must be declared `mutable`. |
| `create: { kind, as, fields }` | Makes an instance and binds it. |
| `destroy: expr` | Removes an entity and its links. |
| `link` / `unlink: { rel, from, to }` | Joins or separates two entities. A link that exists is not made again. |
| `roll: { as, n, d }` | Rolls `n` dice (1 when left out) of `d` sides from the seeded stream and binds the sum. |
| `let: { name: expr }` | Binds a variable, or assigns one already bound. |
| `if: expr`, `then`, `else` | Branches. |
| `each: name`, `in`, `do` | Runs once per item. An entity destroyed meanwhile is skipped. |
| `while: expr`, `do` | Loops. |
| `prompt: { agent, with, offer, repeat, ifNone, as, default }` | Asks an agent (and its owning seat) to choose among the offered intents; `as` takes what the chosen intent returns ([Returned values](#returned-values)). |
| `done: true` | Ends the nearest prompt that repeats, once the current intent finishes. A prompt that does not repeat is passed over. |
| `emit: signal`, `with`, `as` | Emits a signal; its reactions run in declaration order; `as` takes what they return. |
| `call: procedure`, `with`, `as` | Runs a procedure; `as` maps local names to its returns. |
| `observe`, `withdraw` | Tell one agent a report, or take it back ([Reports](#reports)). |
| `forget`, `replaceMemory`, `fabricate`, `restoreMemory` | Edit what one agent recalls ([Recall](#recall)). |
| `validate: true` | Checks the entities that may have changed, and nothing else ([Settlement](#settlement)). |
| `evaluateEnd: label` | Evaluates the scenario's ends that carry the label ([Settlement](#settlement)). |

See [the log](#the-log) for how writes, rolls, signals and choices are
recorded. A prompt with no options records no choice.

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
          - prompt: { agent: actor, offer: [turn], repeat: true }
```

`offer` lists intents or menus. With `repeat`, the seat is asked again after
each intent resolves, until an intent runs `done` or nothing is legal.
`ifNone` runs when nothing was legal the first time. `with` gives a value, in
[evidence scope](#evidence-scope), for each param of the offered intents that
has no `in`, `range` or `contact` to choose it from.

The flow is the scheduler, and the shipped rulesets write three kinds. Rounds
of turns are the loop above. Ticks are the same shape with one prompt per
entity per pass ([junkyard](../rulesets/junkyard/ruleset.yaml)). A betting
round is a `while` over a condition, "someone still owes a decision", that
picks who is next each time round
([hold 'em](../rulesets/holdem/ruleset.yaml)).

### Things in flight

When a reaction must change something that is still being resolved, the
signal returns it: the 5e ruleset's `wound.incoming` carries the damage in
flight, a reaction such as an item that reduces damage lowers it, and the
procedure that emitted it takes the result with `as`; `spell.cast` carries
whether a spell was countered. No entity is made to carry a number. See
[Returned values](#returned-values). Because the reaction hangs on a signal,
an extension can add one without touching the procedure. A reaction is told
what it needs by a report: the Shield reaction is told the attack roll it would
have to beat.

### Static checks

In addition to schema, name, and type checking, the compiler runs four
syntactic static checks on a ruleset:

- **Static derived-value cycles.** Any cycle in the graph of `self.<derived>`
  reads on the same kind is refused with `CompileError` (`cycle`) naming the
  cycle path. A derived value may read itself on another entity, in a
  comprehension or through a function too, and gives the same whatever was read
  before it. Where that comes round to where it began, the runtime's cycle guard
  stops it.
- **Function cycles.** Any cycle of [functions](#functions) that call one
  another is refused with `CompileError` (`cycle`) naming the cycle path.
- **Misplaced `done`.** `done: true` is refused with `CompileError` (`invalid`)
  directly in `flow`, in `reactions`, in an intent never offered by any
  `repeat: true` prompt, and in a procedure reachable from `flow`, a reaction,
  or an intent never offered by a `repeat: true` prompt without passing through
  such an intent. It is also refused where the flow leads to it, by calls, signals
  and prompts that do not repeat, with no `repeat: true` prompt on the way: an
  intent offered both ways may not hold it unless each prompt that asks once is
  itself inside a repeating one. So an intent that runs `done`, offered by a
  repeating prompt and also by a one-off prompt in the `flow`, is refused. A referee can still rule such an intent where
  nothing repeats, and the `done` is then a `RuleError` (`not-allowed`).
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
format: 5
behaviorSet: { id: default }
ruleset: { id: dnd-5e-2024, version: 0.22.1 }
behaviors:
  skirmisher:
    intents:
      attack: "weapon.maxRange > 5 ? 100 : 80"   # sees the intent's params
      endTurn: 1
    goals:
      - { name: stand and fight, when: "reports.me[0].fields.hp * 2 <= reports.known[0].fields.hpMax", scale: { move: 0 } }
```

Under `intents`, each intent takes a scoring expression or a set of
[terms](#considerations). The expression sees the intent's discrete params
(ranged params are excluded) and `actor` when the actor's kind is public.
It reads only the agent's [evidence](#evidence-scope).

`compileBehaviors(registry, sets)` checks the set against a compiled ruleset
and type-checks each expression. Because the ruleset never reads a behavior,
a set can be changed, swapped, or varied without recompiling the rules.

A utility seat takes the highest-scoring legal option and breaks ties with its
own seeded stream, unless the behavior's [`select`](#selection) says otherwise.
An intent the behavior does not score counts as 0. For
intents with ranged parameters, a behavior may declare
`chooseParam: { <intent>: { <param>: <expr> } }` over the intent's discrete
params and the evidence; the result is clamped to `[min, max]` and snapped
to the nearest aligned step (ties toward `min`, never above `max`), defaulting
to `min` when omitted. A goal multiplies the scores it names while its
condition holds; its condition sees the same discrete params as the scores it
scales, and a negative factor turns a score around (`move: -1` makes "towards
the prey" into "away from it").

Every score must be finite, both before and after each goal scales it. A
score of `NaN`, `Infinity` or `-Infinity` stops play with a `RuleError`
(`invalid-value`) naming `behaviors.<name>.intents.<intent>` and the value.

A set may also say how to read what the agent was told others did
([Precedents](#precedents)), and a behavior how many of those it reads and how
much each counts.

A seat gets its behavior by name. The scenario names a default
(`seats: { wild: { behavior: hunter } }`), and a run may bind any seat to
another: `bindSeats(scenario, behaviors, { wild: 'packHunter' })`. A seat
with neither plays at random. A utility seat works the scores out from the
request it is given ([Driver requests](#driver-requests)) and keeps nothing
between requests.

Two behaviors can share a score with a YAML anchor (`cast: &spellValue ...`
and `cast: *spellValue`). YAML merge keys (`<<`) are not read.

### Considerations

A behavior can be written from small named parts. A **helper** is an
expression called by name. A **consideration** maps one input to `[0, 1]`. A
**term** weighs a consideration for one intent.

```yaml
format: 5
behaviorSet: { id: default }
ruleset: { id: hunt, version: 1.0.0 }
helpers:
  hurt:
    params: { mark: string }
    type: number
    value: "reports.contact.filter(r, r.key == mark).map(r, 1.0 - r.fields.health).sum()"
considerations:
  targetHurt:
    params: { mark: string }
    input: "hurt(mark)"
    curve: { kind: linear, slope: 1.0, offset: 0.0 }
  nerve:
    params: { actor: scout }
    input: "actor.nerve"
    curve: { kind: logistic, k: 2.0, mid: 2.0 }
behaviors:
  hunter:
    intents:
      attack:
        combine: sum                      # `sum` (default) or `product`
        terms:
          - { use: targetHurt, weight: 2.5 }
          - { use: nerve, weight: "actor.nerve" }
      wait: 1
  reckless:
    extends: hunter
    intents:
      attack:
        terms:
          - { use: nerve, weight: 4.0 }
```

**Helpers.** A helper declares a `type`, a `value`, and the `params` it takes,
in the order a call gives them. Its value is in [evidence
scope](#evidence-scope) and sees its params and no others: `actor` is one only
when a param is named so. Scores, weights, inputs, `chooseParam`, goals and
other helpers call it; the ruleset cannot. Each of these may also call the
ruleset's [functions](#functions) that evidence scope may. A helper may not call
itself, directly or through others, and may not take the name of a function
expressions already have, the ruleset's included. Within one decision, a helper is worked out once for
each list of arguments. A param or a `type` names no private kind, and a
param is not named `reports`, `recall`, `space`, `tables`, `all`, `game`,
`seats`, `seat`, `self`, `viewer` or `cel`.

**Considerations.** An `input` is an `int` or `number` expression in evidence
scope over the consideration's `params`. Each param is filled from the scored
intent's param of the same name, or `actor`, and a term on an intent that has
no such param of that type is refused. An input that is not a finite number is
a `RuleError`. The curve turns the input `x` into a value, clamped to
`[0, 1]`:

| `curve.kind` | Parameters (literal numbers) | Value before clamping |
|---|---|---|
| `linear` | `slope`, `offset` | `slope * x + offset` |
| `polynomial` | `exponent` (≥ 0), `slope?` (1), `offset?` (0), `invert?` (false) | `pow(b, exponent) * slope + offset`, where `b` is `invert ? 1 - x : x` clamped to `[0, 1]` |
| `logistic` | `k`, `mid` | `1 / (1 + exp(-k * (x - mid)))` |
| `step` | `threshold`, `low?` (0), `high?` (1) | `x >= threshold ? high : low` |

`exp` and `pow` are core's ([Deterministic
math](architecture.md#deterministic-math)).

**Terms.** A term's `weight` is a finite number, or a numeric expression in the
scope of the intent. An intent's terms make one score, in the order written:

- `combine: sum` adds `weight * value`. Weights may be negative.
- `combine: product` takes the weighted geometric mean, the product of
  `pow(value, weight / total)` where `total` adds the weights, so more terms
  cost a score nothing. A value of 0 with a weight above 0 makes the score 0.
  A term of weight 0 has no effect, and when every weight is 0 the score is 0.
  A weight below 0 is refused: a literal when the set compiles, a computed one
  with a `RuleError`.

An intent takes at most 32 terms in one behavior, inherited ones counted. Goals
multiply the combined score.

### Selection

`select` says how a behavior's scores become a choice.

```yaml
behaviors:
  hunter:
    intents: { attack: 3, wait: 1 }
    select: { mode: weighted, top: 3, temperature: 0.5 }
```

- `{ mode: best }`, the default, takes the highest-scoring option, breaking
  ties uniformly.
- `{ mode: weighted, top?, temperature? }` draws an option:
  1. it sorts the options by score, highest first, then by index, and keeps the
     first `top` of them (a whole number of at least 1; default all), `n` in
     number;
  2. it gives each kept option the whole-number weight
     `Math.round(exp((score - highest) / temperature) * q)`, where
     `q = min(1_000_000, floor((2^31 - 1) / n))`;
  3. it draws `r = pick(total)` from the seat's stream and takes the first kept
     option whose running total of weights exceeds `r`.

`temperature` (default 1) is a number above 0, in the units of the behavior's
scores: the lower it is, the more the higher scores are favoured. `exp` is
core's ([Deterministic math](architecture.md#deterministic-math)). A weighted
selection draws at every decision, even one with a single option kept.

In either mode the draw is from the seat's own stream, so the rules' dice are
untouched.

### Inheritance and merging

`extends` names a behavior to inherit from. A child's `select` replaces the
parent's whole. Its `intents` and `chooseParam` replace the parent's by name,
and its goals by their `name`. It overrides the parent's `memory` settings one
by one, and its [`priors`](#prediction) by intent name (`precedentWeight` and
`archetypeShare` by themselves).
Where both give an intent terms, a term replaces the parent's term with the
same `use`, new ones follow, and `combine` stays the parent's unless the child
says. A child drops a term by giving it weight 0. A cycle of `extends`, or a
parent no set defines, is refused.

Several sets given together merge in order, by the same rules: a later set adds
behaviors, and adds to or replaces the intents, terms and goals of earlier
ones. It replaces a helper or a consideration of the same name, and
`precedents` and `actors` whole. That is how a
variant overlays the default without editing it, and how an extension's intents
get scored: a set lists the `extensions` it needs
([example](../rulesets/dnd-5e-2024/behaviors/rally.yaml)).
`extends` is read after the sets merge, so a child inherits what a later set
changed in its parent.

### Precedents

A **precedent** is an action the deciding agent has evidence of: who appeared to
act, as the key the agent knows them by, which intent it looked like, how old
it is, and the actor's archetype and kind where the agent knows them. The rules
tell each witness what it saw, as a [report](#reports), which the
[`witness`](#patterns) pattern keeps. That a report means "this agent chose
that intent" is an inference, so the behavior set says how to read it, in two
sections beside `helpers` and `considerations`:

```yaml
precedents:                       # one precedent for each item of `in`
  each: r
  in: recall.acted
  actor: r.fields.who
  intent: r.fields.did
  age: "reports.clock[0].fields.round - r.fields.at"      # or a public global: "game.hand - r.fields.at"
actors:                           # the agents this one can tell apart
  - { each: c, in: recall.contact, key: c.key, archetype: c.fields.looks, kind: "'creature'" }
```

`in` is a list, and `each` names its item in the expressions beside it. Each is
in [evidence scope](#evidence-scope) and may call the set's helpers. They read
for the agent and not for an intent, so `actor` is not in scope.

| Part | Comes from | When the evidence lacks it |
|---|---|---|
| Actor | `precedents.actor`, a string: the key the rules told the witness | Required. An expression can supply what the report does not: in a game with one opponent, `"'opponent'"`. |
| Intent | `precedents.intent`: a field declared as an enum of intent names, or the name of one intent | Required. A report that always means one intent is given its name: `"'fire'"`. |
| Age | `precedents.age`, a number. Below 0 it counts as 0. | Left out, every age is 0. |
| Archetype | `archetype`, a string, in the entry of `actors` whose `key` equals the actor | Left out, or `''`: the actor has none. |
| Kind | `kind`, a string, in the same entry | Left out, or `''`: the actor has none. |

- Entries of `actors` are read in the order written, and each entry's items in
  the order of its `in`. The first whose `key` equals the actor describes it. An
  actor that no entry lists is still a precedent's actor.
- Precedents run from the greatest age to the least, and those of equal age in
  the order `in` gives them. The last is the most recent. Recall is in key
  order, so actions told with one time are not in the order they were taken. A
  ruleset that wants the exact order tells a finer time.
- Age is in the units of a clock the agent can read, such as a reported time or
  a [public global](#public-globals).
  Core supplies none, so time an agent was not told of never ages a precedent.
  An age that is not a finite number is a `RuleError`.
- With `in: recall.<name>`, the effects that [edit recall](#recall) change
  precedents with no further rule, and a fabricated one reads like any other.
- A ruleset that reports no actors has behavior sets that write neither section.

**Weighing.** A behavior's `memory` says how many precedents it reads and how
much each counts. Neither changes what the agent holds or recalls.

```yaml
behaviors:
  veteran:
    memory:
      length: 64                                    # the most recent 64
      decay: { kind: exponential, halfLife: 3 }
```

- `length` is a whole-number evidence expression, clamped to `[0, 256]`. The
  default is 256.
- `decay` gives each precedent a `weight` in `[0, 1]` from its `age`:

  | `decay` | Weight |
  |---|---|
  | `{ kind: none }`, the default | `1` |
  | `{ kind: linear, halfLife: h }` | `max(0, 1 - age / (2 * h))` |
  | `{ kind: exponential, halfLife: h }` | `pow(2, -age / h)` ([Deterministic math](architecture.md#deterministic-math)) |
  | A numeric evidence expression over `age` | Its value, clamped to `[0, 1]`. A value that is not a number is a `RuleError`. |

  `h` is a number or an evidence expression. A literal of 0 or less is refused,
  and a computed one is a `RuleError`.

Refused when the set compiles (`INV-2`), on the sets as merged and each
behavior with all it inherits (what [a prediction](#prediction) adds is listed there):

- `precedents` without `each`, `in`, `actor` or `intent`, or an entry of
  `actors` without `each`, `in` or `key`;
- an expression outside evidence scope, or an `each` that takes a name a
  helper's param may not take, or `actor`;
- an `in` that is not a list, an `actor`, `key`, `archetype` or `kind` that is
  not a string, or an `age` that is not an `int` or a `number`;
- an `intent` that is neither a string literal naming an intent of the ruleset
  nor a direct read of one field of the item (`r.fields.did`, or `e.did` for a
  public entity) declared as an enum whose every value names an intent. An
  extension whose own intent is told adds it to that enum, which the base
  opens (`enums.deed.+`);
- `memory` in a set with no `precedents`, and a `memory.decay` other than `none`
  when `precedents` gives no `age`.

### Prediction

A **prediction** of another agent is a probability distribution over the intents
it may choose next, worked out from the deciding agent's
[precedents](#precedents) and the behavior's `priors`. It reads nothing else of
the other agent: none of its fields, behavior or gates, and nothing is played
forward.

```yaml
behaviors:
  wary:
    priors:
      default: { attack: 1, wait: 1 }
      byKind: { beast: { attack: 3 } }
      byArchetype: { brute: { attack: 5, flee: 0.5 } }
      precedentWeight: 2
      archetypeShare: 0.25
    intents:
      brace: "predict('opponent', 'attack')"
      wait: "predictTop('opponent') == 'flee' ? 1 : 0"
```

`priors` gives pseudo-counts by intent name, each 0 or more, in `default`,
`byArchetype` and `byKind`. For a target `T`, whose archetype and kind are
those `actors` gives, if any, `prior(i)` is `byArchetype[T's archetype][i]`,
else `byKind[T's kind][i]`, else `default[i]`, else 0.

`decayedCount(T, i)` is the sum of `weight` over the precedents (as `memory`
cuts and weighs them) whose actor is `T` and intent is `i`, plus
`archetypeShare` (in `[0, 1]`, default 0) times the same sum over precedents of
other actors whose archetype is `T`'s. A target with no archetype has no such
share.

With `w` for `precedentWeight` (0 or more, default 1), the **candidates** are
the intents with `prior(i) + w * decayedCount(T, i) > 0`, at most 16 of them
(`MAX_PREDICTED_INTENTS`): when there are more, those with the greatest value,
ties going to the intent the ruleset declares first. A candidate's probability
is its value over the sum of the candidates' values, and any other intent has
probability 0. With no precedent that is the normalized prior.

| Function | Gives |
|---|---|
| `predict(target, intentName)` | The probability, a `number`, that `target` chooses the intent. |
| `predictTop(target)` | The candidate with the highest probability, ties going to the one declared first, or `''` when there is no candidate. |

Helpers, considerations' inputs, scores, weights, `chooseParam` and goals may
call them. `target` is a key that [`actors`](#precedents) lists for the
deciding agent, a public entity's id or a contact's key, so two disguises of one
agent are two targets until a rule connects them. A target with no precedent of
its own is predicted all the same. A key `actors` does not list is a
`RuleError`, and so is a 17th target under one behavior in one decision
(`MAX_PREDICTION_TARGETS`).

Refused when the set compiles (`INV-2`):

- in `priors`, an intent the ruleset does not declare, a member of `byKind`
  that names none of its kinds, and a count or weight that is not a finite
  number of 0 or more;
- `priors`, `predict` or `predictTop` in a set with no `precedents`, and
  `predict` or `predictTop` in one with no `actors`;
- `priors.byArchetype`, or a `priors.archetypeShare` above 0, when no entry of
  `actors` gives an `archetype`, and `priors.byKind` when none gives a `kind`;
- `predict` or `predictTop` in `precedents`, `actors` or `memory`, directly or
  through a helper, since a prediction is worked out from them;
- a helper named `predict` or `predictTop`.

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

`space` says what a map of this ruleset can be, and what blocks movement and
sight on it. Positions are ordinary `cell` fields, and geometry is the
[host](host.md)'s. A ruleset may fix `width` and `height`; otherwise the map
gives them. `increment` is the distance a mover goes at a time, in units. It is
there for the engine to read, and core makes no use of it.

A space need not have a grid. With `grid: none` it is a plane: it has a
`unit`, and may have a `size`, `places`, and a standard `map`, and declares
nothing about cells. Its maps hold a size and places, and no rule can ask a
spatial question of it. Hold 'em's table is one. A ruleset with no `space`
at all has no map.

`adjacency` says whether a diagonal step is a step (8, the default) or not (4). With
`corners: closed`, a diagonal step may not pass the corner of a cell that
blocks movement: it is not among `neighbors`. The default is `open`.

`layers` declares what every cell holds: a typed attribute (`int`, `number`,
`bool`, `string`, or an enum) with the value of a cell the map says
nothing about. A rule reads a cell with `cellAt(c)`: `cellAt(to).cover`. The
layers are its members, so a misspelt layer or a wrongly typed comparison
fails the build. `cellAt` of a cell off the map is an error.

`blocksMove` and `blocksSight` are the two blocking rules. Each is a
bool expression over `cell`, one cell's layer values (and `tables`); it
cannot read the match. Core works them out for every cell when a map
loads, and again for a cell play writes to, so the host evaluates no rule.
A cell that blocks movement is not `inBounds`, and `neighbors` and
`cellsWithin` leave it out. Core does not check where an entity stands: a
rule that must keep one out of such a cell asks `inBounds`. A cell that blocks
sight breaks a `lineOfSight` that crosses it.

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

### Paths

The distance along a path is the least cost of a route between two cells, and
the ruleset says what a route costs. Core searches and holds no rule about
steps, terrain, or diagonals.

```yaml
space:
  grid: square
  paths:
    walk:
      params: { mover: creature }
      cost: "tables.squareCost[cellAt(to).terrain]"
      passable: "!all.creature.exists(c, c.pos == to && c.side != mover.side)"
    alternating:                      # every second diagonal costs double
      state: { type: int, init: 0 }
      cost: "from.x != to.x && from.y != to.y && route == 1 ? 10 : 5"
      nextState: "from.x != to.x && from.y != to.y ? 1 - route : route"
```

Each entry of `space.paths` is one kind of route. Its expressions read the whole
state, as an effect does, and its params.

| Key | Holds | Over |
|---|---|---|
| `params` | What a call gives after its cells, by name and type, in the order written. None may be named `from`, `to`, or `route`. | |
| `step` | `list<cell>`: where a step from `from` may end. `neighbors(from)` when absent. A listed cell that is not `inBounds` is left out. | `from`, params |
| `cost` | `int`: what the step costs. More than 0 when it runs. | `from`, `to`, `route`, params |
| `least` | A whole number above 0: the least a step costs for each cell it covers, which makes [a far target](#how-far-a-search-sees) quick to find. | |
| `passable` | `bool`: whether the step may be taken. | the same |
| `state` | `{ type, init }`: a small state a route carries, an int or an enum, read as `route`. | |
| `nextState` | `route` after the step. Given with `state`, and never without it. | as `cost` |

Three functions search a path, which each call names with a string literal:

| Function | Gives |
|---|---|
| `pathCost(path, from, to, ...params[, farthest]): int` | The least cost from `from` to `to`, 0 when they are one cell, and -1 when no route reaches `to`. |
| `pathCells(path, from, to, ...params[, farthest]): list<cell>` | A cheapest route, without `from` and with `to`. Empty when there is none, or `from` is `to`. |
| `reachable(path, from, budget, ...params): list<cell>` | Every cell whose least cost is `budget` or less, `from` among them at 0, by cost and then the [space's order](#vertical-space). Empty when `budget` is below 0. |

A call may give a farthest cost, such as what is left of a creature's movement,
so that the search looks no farther. `pathCost` and `pathCells` take it as one
more `int` after the path's params, and `reachable`'s `budget` is its farthest
cost. A route that costs exactly that much counts. A cell whose least cost is
more has no route: `pathCost` gives -1, `pathCells` an empty list, and
`reachable` leaves the cell out.

```cel
pathCost('walk', actor.pos, target, actor, actor.movement)     // -1 when out of reach this turn
```

For `pathCost` and `pathCells` a farthest cost is 0 or more. A negative number
written in the call is refused at compile time, and one worked out in a match
is a `RuleError` (`invalid-value`). `reachable` with a `budget` below 0 gives an
empty list.

Where routes cost the same, `pathCells` takes the one that, read back from `to`,
comes through the first cell in the space's order, and then the first value of
`route` (an enum's in the order declared). So the same state gives the same
route.

A node of a search is a cell, or a cell with a value of `route`. A search stops
the match with a `RuleError` when a step costs 0 or less (`invalid-value`), when
it reaches a ninth value of `route` at one cell, or would expand more than 32,768
nodes in one search (`limit`), when a step costs less than `least` for a cell it covers
(`invalid-value`), and when it asks for itself (`cycle`). A `from` off the map is
an error, as for `cellAt`.

#### How far a search sees

A search is made at most once per state, path, start, and params, and serves
all three functions, whatever farthest cost each gives: it goes on only as far
as each call needs, and expands no node at or past the farthest cost. It spreads
evenly, so it sees every node cheaper than the answer. In open air on a vertical
map those are many: the cells within 12 of one, in every direction, number 15,625.

So once it has expanded 1,024 nodes without reaching what `pathCost` or
`pathCells` asks for, a second search heads for that one cell, and passes over
each node through which no route could be as cheap as the answer. What is left
of a route costs at least `least` for each cell of the distance. A path that
steps to `neighbors(from)` and says no `least` counts 1 for each cell, and a path
with a `step` of its own and no `least` has the first search alone. The second
search gives the same answer as the first would, the route included.

```yaml
paths:
  fly:
    cost: "cellAt(to).thick ? 10 : 5"
    least: 5          # 60 feet through open air: some 1,700 nodes, and 7,900 without it
```

A route that isn't there is known to be missing only once every node that could
be on one is expanded, so give a farthest cost where there is one, such as the
movement a creature has left. Where a search would pass its limit, the query is
refused and not answered -1.

[Evidence
scope](#evidence-scope) has none of the three.

## Maps

A map is one playing environment for a ruleset. In the model it is a bounded
plane, and a grid is one set of rules a ruleset may lay over it: the grid
divides the plane into cells, and a cell is an address for a patch of it.
The square grid is the only grid there is, and a map on it is a size in cells
and a value for every cell. Cells, layers, and the picture below belong to the
grid, not to the map as such.

A map is a document of its own, so several scenarios can be played on one
map, and a map can be drawn, changed, or swapped without touching who stands
on it.

```yaml
format: 5
map: { id: scrub-pass, title: Scrub pass }
ruleset: { id: pathfinder-2e-slice, version: 0.1.0 }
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
character. In a [vertical space](#vertical-space) `rows` is a list of such
pictures, one for each level, a cell has a third number, and an entry may also
say [how many levels its symbol fills](#heights-in-a-legend). `cells` lists single cells, as `{ at: [x, y], <layer>: <value> }`,
and wins over the picture. A map without a picture gives `width`, `height`,
and `cells`.

```yaml
places:
  gate: { at: [9, 0] }                  # a cell
  camp: { at: [2, 1], size: [2, 2] }    # an area, from that corner
```

`places` names points and areas on the map. A scenario may stand an entity
at one by name: a `cell` field given as `gate` is that place's cell. On a
grid a place is given in whole cells. For a ruleset with no grid, a map is
`width`, `height`, and `places` in game units, and has no cells.

`loadMap(registry, doc)` checks a map against a compiled ruleset and returns
it as the plain data a host is given ([`host.md`](host.md#the-map)). Refused:
rows of different widths, a symbol not in the legend, a size that disagrees
with the picture (a [vertical](#vertical-space) map's `levels` may be more) or
with what the ruleset allows, a cell off the map or given twice, an undeclared layer, a value of the wrong type, a cell that
fails a check, a place off the map, and a missing place the ruleset needs. A
legend entry is held to all this whether or not a picture draws it.

What a cell's values mean is the ruleset's. The 5e ruleset gives each cell a
`terrain`, among other layers; its `space` says rock blocks movement and sight,
and its `move` intent charges what the function `stepCost` says a step costs.

## Patterns

The kit ([`kit/patterns.yaml`](../kit/patterns.yaml)) holds named templates. A
mechanic that two or more shipped rulesets share is a pattern here, not a copy
in each. A layer uses one with arguments:

```yaml
uses:
  - { pattern: budget, with: { kind: creature, name: movement, amount: self.speed, signal: turn.start, who: actor } }
```

The compiler substitutes `${param}` in the pattern's `emits` and merges the
result into the layer. A placeholder that is the whole of a value takes the
argument as it is, so an argument may be a map. The output is ordinary
declarations, checked like any other. Two declarations that disagree are a
conflict.

| Pattern | What it makes | Shipped rulesets that use it |
|---|---|---|
| `pool` | A resource, such as hit points: the field, its maximum as the derived value `<name>Max`, a check that it stays from 0 to that, and the signals `<name>.lose` and `<name>.gain` (`target`, `amount`), which keep it there. A loss that leaves it at 0 emits `<name>.empty`. | D&D 5e, Pathfinder 2e, junkyard |
| `budget` | What an entity may spend each turn: the field, a full budget as `<name>Max`, and a reaction that refills it when `signal` fires for the entity in its param `who`. It starts at 0. | D&D 5e, Pathfinder 2e |
| `check` | A die test: a procedure (`bonus`, `mode`) that returns the `natural` roll and the `total`. It rolls twice and keeps the higher when `mode` is positive, the lower when it is negative. | Pathfinder 2e |
| `duration` | A marker on an entity that ends with a signal: a kind with a `source`, the relation `<name>On` to its target, and a reaction that destroys it when `signal` fires for its source. | D&D 5e |
| `stacking` | A derived int: `base`, plus the `sum`, `max` or `min` (`rule`) of a list of modifiers. | D&D 5e, Pathfinder 2e, junkyard |
| `witness` | A record of the actions an agent was told of. | D&D 5e, hold 'em |
| `contacts` | What an agent is told of the others it knows of: told when new or changed, taken back when not. | D&D 5e, Pathfinder 2e |
| `deck` | A deck of numbered cards. | hold 'em, seven-card stud, gin rummy, Spades |
| `chairs` | Players in chairs round a table. | hold 'em, seven-card stud, gin rummy, Spades |
| `bettingRound`, `pokerHand`, `pots`, `showdown` | Poker: the betting, the ranking of hands, the payout and the cards shown. | hold 'em, seven-card stud |
| `seats` | One player for each seat. | checkers, chess, international draughts |
| `onePerSquare` | Pieces that stand one to a square. | checkers, chess, international draughts, junkyard |
| `advance`, `quietCount`, `blocked` | Which way a piece moves, the count of quiet moves, and a player who cannot move. | checkers, chess, international draughts |
| `repetition` | How often each position has stood. | checkers, chess, international draughts |

From `witness` down, each is described below.

A layer may also add to what a pattern emits by declaring it again: maps merge
key by key, and a key both give must agree. That is how a pattern's field
becomes [public](#public-kinds), since the pattern itself does not say:

```yaml
uses:
  - { pattern: pool, with: { kind: machine, name: charge, max: "10" } }
kinds:
  machine:
    fields:
      charge: { type: int, public: true }   # the pool's field, and its `init`
```

A derived value a pattern emits needs nothing: an agent can read it when it can
read everything the value is worked out from. A relation cannot be public.

A layer adds effects to an intent a pattern emits the same way, naming its
`actor` again. They run after the pattern's:

```yaml
intents:
  raise:
    actor: player
    effects:
      - set: { game.raiser: actor.chair }   # a global of the ruleset's own
```

`deck` is a deck of numbered cards: the global that holds the cards not yet
dealt (`visible: false`), a procedure that makes it full again (`shuffle`) and
one that draws a card at random (`draw`). Its params are the global's `name`
(`deck`), the `cards` of a full deck (`range(52)`), and the names of the two
procedures, `fill` and `draw`. There is no order to hide. Two things a ruleset
relies on are not params:

- **A card is one number.** `draw` takes every copy of it out of the deck, so a
  deck holds each card once. The shipped numbering of 52 cards is rank
  `c / 4 + 2` (2 to the ace at 14) and suit `c % 4` (clubs, diamonds, hearts,
  spades).
- **The count left** is `game.<name>.size()`, which the rules may read and an
  offer may not.

`bettingRound` is a round of betting among the agents of a `kind`, seated by
`chairs`: their `chips`, `staked`, `committed`, `folded` and `acted`, the globals
`bet`, `minRaise` and `last`, the intents `fold`, `check`, `call`, `raise` and
`allIn`, and the report `bets` (`bet`, `minRaise`), told to the player about to
act. A ruleset posts a forced bet with `pay`, opens a later round with
`newRound` (the smallest raise, and the chair before the one who opens) and
runs it with `bettingRound`. The global `raises` counts the bets and raises
made with `raise` in the round. It is private until a ruleset with a cap declares
it again with `public: true`. What a raise may be is five expressions, which an
offer reads, so they are over `actor`, `reports.bets` and public facts such as
a [public global](#public-globals). `tell` says who is told of a betting action:
a procedure that each of the five intents calls last, with `by` (who acted),
`did` (the intent's name) and `at` (the param `at`, the time it is told as).
The default tells no one; [`witness`](#patterns)'s `<report>ToOthers` tells the
whole table.

| Param | What it is | Default |
|---|---|---|
| `min` | The lowest stake a full bet or raise may make. | none: it must be given |
| `max` | The highest. No player stakes more than they hold. | all of the player's chips |
| `step` | The step between the two. | `1` |
| `canRaise` | Whether the round still allows a raise, `allIn` included. | `true` |
| `reopens` | How far above their stake the bet must be for a player who has acted to raise again. | the last full raise, `minRaise` |

```yaml
uses:
  - { pattern: deck }
  - { pattern: bettingRound, with: { kind: player, min: "reports.bets[0].fields.bet + reports.bets[0].fields.minRaise" } }
```

That is no-limit. A raise of at least `minRaise` reopens the betting, so `min`
is never below the bet plus `minRaise`. An all-in for less doesn't, but what a
player faces since they last acted adds up: two that come to a full raise do.
A fixed limit gives `max` as well, half a bet as `reopens`, and a cap on raises
as `canRaise`.

`pokerHand` ranks the best five-card poker hand in a list of cards numbered as
`deck` numbers them. It emits derived values of a `kind`, among them
`category`, an index into the table `category` it also emits, and `hand`, one
number that is higher for a better hand and equal for a tie. Its params are the
`kind`, the `cards` (an expression over `self`) and `of`, a suffix on every
derived value, so that one kind can rank two lists (`hand` and `handUp`). A
value of it can be read wherever its `cards` can.

`pots` pays what the players of a `bettingRound` have committed, a layer at a
time from the smallest amount a player still in put in, so that each layer is
the main pot or a side pot. It emits the procedure `awardPots` and the signal
`pot.win` (`player`, `amount`). Its params are the `kind`, the `score` of a
player `p` that wins when it is higher, and `odd`, which orders tied winners
for the odd chips (over `p`, and `n`, the number of players). A player alone in
a layer takes it, and `score` is not worked out.

```yaml
uses:
  - { pattern: pokerHand, with: { kind: player, cards: "self.hole + game.board" } }
  - { pattern: pots, with: { kind: player, score: "p.hand", odd: "(p.chair - game.button - 1 + n) % n" } }
```

`showdown` keeps private cards until a contested showdown. It emits the list of
cards (`cards` names it), which an engine's view shows to its owner and, for a
hand still in at the showdown, to everyone; the report `hands` (`player`,
`cards`); `showHands`, which, when more than one hand is in, sets the street to
`showdown` and tells every player each live hand; and `takeHands`, which withdraws and forgets what one `watcher` was
told. It reads the `folded` of `bettingRound`, and the ruleset declares an enum
global for the street with a `showdown` value (`street` names it).

`seats` makes one player for each seat: a public agent `kind` (`player`) with
its `seat`, and `seatPlayers`, which the flow calls. A game whose scenario
places its players declares their kind itself. `chairs` seats a `kind` round a
table: the public field `chair`, numbered from 0, and the checks on it.

Five patterns serve games of pieces on a board. `onePerSquare` gives a `kind`
its public `pos`, a check of `where` it may stand (on the board) and a check
that no two of the kind share a square, with the messages `off` and `shared`.
`advance` gives the pieces their `owner`, `forward` (the row step toward the
other side) and `farRow`, for two seats of which `up` moves toward higher rows.
`quietCount` emits the global `quiet` and `countQuiet`, which adds one for a
quiet move and starts again for any other. `blocked` emits the global `blocked`
and `block` (`who`), which records a seat with no legal move and asks the end
conditions at `blocked`.

```yaml
uses:
  - { pattern: seats }
  - { pattern: advance, with: { kind: piece, up: white } }
  - { pattern: onePerSquare, with: { kind: piece, off: a piece stands on the board, shared: two pieces cannot share a square } }
  - { pattern: quietCount }
  - { pattern: blocked }
flow:
  - call: seatPlayers
```

`repetition`, the fifth, counts how often each position has stood, in the global `seen`.
`countPosition` (`next`, the seat to move) builds a string from `head`, an
expression over `next`, then `text`, an expression over a piece `q`, for each
piece of the `kind` in board order, and returns how often it has now stood.
What counts as the same position is what the two expressions write.

A pattern's global takes a layer's additions as a field does: `quiet: { type:
int, public: true }` makes it public.

`witness` keeps, for each agent, a bounded record of the actions it was told
of, for behaviors to read as [precedents](#precedents). Its params are the
agent `kind` that is told, the `report`'s name, the enum of the `intent`s that
can be told, and `slots`, how many actions an agent recalls (32). The ruleset
says who witnesses what, and calls `<report>To` for each witness of each action
it chooses to show:

```yaml
uses:
  - { pattern: witness, with: { kind: creature, report: acted, intent: deed, slots: 32 } }
enums:
  deed: [attack, cast, dash]                     # every value names an intent
procedures:
  tell:
    params: { by: creature, did: deed }
    do:
      - each: watcher
        in: "all.creature.filter(c, c.id != by.id && lineOfSight(c.pos, by.pos))"
        do:
          - call: actedTo
            with: { to: watcher, who: by.id, did: did, at: game.round }
```

The report has the fields `who`, `did` and `at`. `who` is the key by which the
witness knows the actor: the id of a public entity, or the key of the witness's
own [contact](#recognition), the same `key` that a behavior set's `actors`
gives. Keys come round after `slots` actions, so an older action is replaced.
The count is private, and each witness has its own: the keys of a count shared
by all would show a witness that something acted out of its sight (`INV-6`).

Where every one of the kind sees what any other does, as at a card table,
`<report>ToOthers` (`by`, `did`, `at`) tells them all, and `who` is the actor's
id. Hold 'em gives it to `bettingRound` as its `tell`:

```yaml
uses:
  - { pattern: witness, with: { kind: player, report: acted, intent: action, slots: 64 } }
  - { pattern: bettingRound, with: { kind: player, min: "...", tell: actedToOthers, at: game.hand } }
```

`contacts` tells an agent of the others of its `kind` that it knows of now, by
sight or however the rules say. It emits the procedure `<report>To`, which
tells one agent, `who`, and which the ruleset calls whenever that agent may
have something to learn: before it decides, and after what it does. For each
`c` of the kind, itself included:

- If `who` knows of `c`, the procedure calls [`observe`](#reports) with the
  fields in `shows` and links them by the `relation`. A report that changes
  nothing writes nothing.
- Otherwise it withdraws the report and ends the link. It forgets what
  `who` recalls of `c` where `gone` says so.

The ruleset declares the `report`, with the kind as its `subject`, and the
`relation`, which is how a rule reads whom an agent knows of now: what an agent
recalls cannot say so, since one out of sight is recalled too. A rule that
withdraws a contact itself also unlinks it to keep the relation accurate.
The key of a contact is the id of the one it is about.

| Param | What it is | Default |
|---|---|---|
| `facts` | Values over `who` and `c`, worked out once and in order for the params below to name. They are worked out for one that `who` doesn't know of, too. | none |
| `knows` | Whether `who` knows of `c`. | none: it must be given |
| `shows` | An expression for each of the report's fields. It must say no more than `who` can know (`INV-6`). | none: it must be given |
| `gone` | Whether `r`, what `who` recalls of `c`, is forgotten once `who` no longer knows of `c`. | `true` |

```yaml
uses:
  - pattern: contacts
    with:
      kind: scout
      report: contact
      relation: knowsOf
      facts: { seen: "lineOfSight(who.pos, c.pos)" }
      knows: "seen || distance(who.pos, c.pos) <= 2"         # heard, when it isn't seen
      shows: { pos: c.pos, armed: "seen && c.armed" }
      gone: "distance(who.pos, r.fields.pos) <= 1"           # it isn't where it was
relations:
  knowsOf: { from: scout, to: scout, inverse: knownBy }
reports:
  contact: { subject: scout, fields: { pos: cell, armed: bool } }
```

The report must allow [recall](#recall). The procedure reads what `who`
recalls to decide what to forget, even with the default `gone`.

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
Everything else is closed. The path of an entry, less a `+` at its end, names
something the base declares, `*` standing for any key that leads on, or is a
section's name alone, which opens adding that section; one that names nothing is
refused (`unknown`). An extension names the base and version it
extends, and holds the same sections as a ruleset
([example](../rulesets/dnd-5e-2024/extensions/rally.yaml)).
A version a document names is **compatible** with the one that is loaded when
that one is not older and has the same major number, and the same minor number
too while the major is 0. Every document but a module may name any compatible
version.
Adding a source to a [composed derived value](#composed-derived-values) is an
addition under its `sources`, which `kinds.creature.derived.ac.sources` opens.

## Modules

One base ruleset may be split across modules that compile together into one
`Registry`. The ruleset document lists them, and each is a document of its own
that says what it requires:

```yaml
# ruleset.yaml
format: 5
ruleset: { id: dnd-5e-2024, version: 0.1.0, title: D&D 5e (SRD 5.2) }
modules: [core, equipment, combat, magic, characters, fighter, monsters]
open: []
```

```yaml
# modules/fighter.yaml
format: 5
module: { id: fighter, title: Fighter }
ruleset: { id: dnd-5e-2024, version: 0.1.0 }
requires: [core, combat, characters]
```

A module holds the same sections as a ruleset, `uses` included, and has no
`open`. Modules are parts of the base, and together with the ruleset document
they are what extensions change, under the `open` list that the document alone
gives. [`compile`](api.md#driving-a-match) takes the documents as parsed data,
in any order.

**Module order** is each module after everything it `requires`, ties going to
the earlier in the ruleset's `modules`. The documents merge in that order, the
ruleset document first, so it orders declarations and the reactions to one
signal ([Signal returns](#signal-returns)).

**Adding.** A document may add to what another declares:

- fields, derived values and checks to a kind;
- sources to a [composed derived value](#composed-derived-values);
- values to an enum, and entries to a menu;
- reactions to a signal.

It may declare nothing that another has declared: a field, a derived value, a
procedure, an intent, a report, a signal, a relation, a global, a table or a
function has one declaration, even where a second would say the same. `seats`, `space` and
`flow` are each declared by one document. What a kind itself says (`agent`,
`public`, `visible`, `content`, `doc`) is said by one document: the ruleset document, or
else the first module in module order to name the kind.

**Reach.** A module names only what it declares, what a module in its
`requires` declares, and what the ruleset document declares. A module that is
required only through another does not count. This covers every name written in
its types, expressions, effects, reports, relations, `uses`, menus and
reactions, the [path](#paths) that a path function names, and the addition of anything to another module's kind, enum or menu.

- A kind or enum is reached as what the first module to name it declares, and
  by every module when the ruleset document names it.
- A prompt reaches the names in its `offer`. What other modules add to an
  offered menu is offered with it, and is not reached by the prompt.
- An expression may not compute the name of a member of `game`, `all`,
  `tables` or an entity, nor hold one of these where its type is lost, as in
  `dyn(self)`, since what it names could not be checked.
- A string that happens to be an enum value, as in `self.color == 'red'`, is a
  string: what is reached is the enum, by the type that names it.

The ruleset document reaches every module, and what an extension writes is not
held to any module's `requires`.

Refused with every reason found (`INV-2`): a listed module that is not given,
a module that is given and not listed, two modules with one `id`, a module
written for another `id` or `version` than the ruleset's exactly, a `requires`
that is not listed, a circular `requires` (with the path of the cycle), a second
declaration, and a name out of reach.

## Content documents

A content document holds named entries, each an instance of a declared
[kind](#kinds), written apart from the scenarios that [place](#placing-content) them.

```yaml
format: 5
content: { id: monsters, version: 0.1.0, title: Monsters }
ruleset: { id: dnd-5e-2024, version: 0.1.0 }
extensions: []                     # those whose declarations the entries use
entries:
  worg:
    kind: creature                 # template
    fields: { name: Worg }
    links:
      - { rel: block, to: worgBlock }
  worgBlock:
    kind: statBlock                # shared
    fields: { name: Worg, ac: 13, speed: 50 }
    links:
      - { rel: strikes, to: worgBite }
  worgBite:
    kind: attack                   # shared
    fields: { name: Bite, dice: 1, die: 8 }
```

It declares no kind, field, rule or behavior. An entry id is written as an
entity id is, and is unique across the documents loaded together.
[`loadContent`](api.md#every-export) refuses them with a `CompileError` listing
every reason:

- the `format`, the `ruleset` it is written for, and each of its `extensions`
  being loaded;
- each entry's kind, field names, and the type of every value given;
- each link's relation, the kind it joins from, and `to`, the id of an entry of
  the kind it joins to, in any of the documents.

A `shared` entry is whole: it gives every field that has no `default` or
`init`, every [check](#kinds) of its kind holds, and it links only to `shared`
entries, since a template has no one copy to link to. A check sees the shared
entries, their links, and the globals' defaults; there is no map.

A `template` entry may leave out any field, for its placement to give, and its
checks are not run.

A value of an entity type names a `shared` entry of that kind; in a `shared`
entry, one written before it. A cell is given as coordinates, not as a place's
name.

## Scenarios

```yaml
format: 5
scenario: { id: worg-vs-scout }
ruleset: { id: dnd-5e-2024, version: 0.15.0 }
seats:
  wild: { behavior: hunter }
  referee: { referee: true }
map: rocky-pass                           # a map document, by id
entities:
  - { id: worg, kind: creature, fields: { ..., pos: [2, 6, 0] } }   # x, y and level: 5e's space is vertical
links:
  - { rel: wields, from: worg, to: bite }
end:
  - when: "!all.creature.exists(c, !c.defeated)"
    outcome: { result: "'draw'" }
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
with its outcome. An end that gives no `at` is evaluated when the match starts
and each time an outer action [settles](#settlement); an end that gives
`at: <label>` is evaluated only where an `evaluateEnd: <label>` effect asks
for that label. A label no `evaluateEnd` of the ruleset names is refused when
the scenario is loaded. A match also ends as `complete` when the flow runs out, or
`limit` at `limits.maxDecisions`.

An outcome need not name a winner: the junkyard's is a census. One that does must
find one whenever its `when` holds. One spell may fell the last of both sides at
once, and `first()` of an empty list stops the match with an error, so a fight
says first how it ends with nobody left.

### Placing content

An entity is written out with its `kind`, or placed `from` an entry of the
[content documents](#content-documents) given to
[`loadScenario`](api.md#every-export). `loadProject` gives the content it loads
to every scenario.

```yaml
entities:
  - { id: worg1, from: worg, fields: { seat: wild, side: monsters, pos: [2, 6, 0] } }
  - { id: worg2, from: worg, fields: { seat: wild, side: monsters, pos: [4, 6, 0] } }
```

- A placed entity takes the entry's `kind`, so it gives none, and its `fields`
  are laid over the entry's, field by field.
- A link to a `template` entry reaches a copy made for this placement, with the
  id `<placementId>/<entryId>`: one copy of an entry per placement, however many
  links reach it. A link back to the placed entry reaches the placed entity.
- Every `shared` entry reached by a placement or by what fills a slot, by `from`,
  links or `ref` fields, is created once, with its content id as its entity id. A scenario entity with that
  id is refused. Placing a `shared` entry creates that one entity, so it gives no
  `id` and no `fields`.

The starting writes come in this order, so the same documents give the same log:

1. the globals;
2. the shared entries, in the order of the content documents and their entries,
   then their links;
3. the scenario's entities, in its order. A placement creates its entity, then
   its copies in the order of the content documents, then the links of each in
   that same order;
4. what fills the [slots](#exports);
5. the scenario's `links`.

A link that exists is not made again, whether content gives it twice or a scenario repeats one.

A `ref` or a scenario link may name a copy or a shared entry by its id.

### Slots

`slots` names the places that entrants fill, each entrant an entity that comes
from an earlier match, with what it brings:

```yaml
slots:
  hero1:
    kind: creature                        # not a shared kind
    fields: { seat: party, pos: start }   # set on whatever fills it
```

Each is filled by an [export](#exports), given to
[`loadScenario`](api.md#every-export) as `entrants`, by slot name. The export's
first entity fills the slot, so it is of the slot's `kind`, and the slot's
`fields` are laid over its own. A declared slot with no entrant, and an
entrant for no declared slot, are refused. `loadProject` lists a scenario with
slots [apart](api.md#node-helpers), since it has no entrants to give.

### Exports

An entity outlives its match as an export, which `exportEntities(match, ids)`
gives and a [slot](#slots) takes. It is plain data:

```ts
{
  format: 5,
  export: { ruleset: { id, version }, extensions },   // extensions by id
  entities: [{ id, kind, fields, built }],            // whole, in the order of `ids`
  links: [{ rel, from, to }],
  build: { steps: [{ scenario, entrants, log }] },  // how they were built
}
```

- An entity's `built` is `{ step, id }`: which step last held it, by index, and
  the id it had there. One that no step built has none.
- A step's `entrants` is what filled each slot of its scenario, by slot name, as
  `{ entities, links }` in the form above. Their `built` names earlier steps of the
  same list. A step whose scenario has no slots has none.

- A link is kept when it joins two of the entities, or one of them to an entity
  of a [`shared` kind](#kinds). Any other is dropped. An import refuses a link
  that the export gives twice.
- A field that names any other entity, in a list or a map too, is a `RuleError`,
  as is an id that is not live, is given twice, or is of a shared kind.
- What an agent holds and recalls is not exported.

**Builds.** A scenario that says `build: true` builds what its matches export: an
export from one adds that match as a step, after the steps of the entrants in
its slots, each step once. A match on any other scenario adds none. A build is
exported once it has ended, and never with
[overridden rolls](api.md#roll-overrides) or a referee's changes or rulings
(`author`, `adjudicate`): replay puts those back as they were, so it proves none
of them. A build scenario may have a referee seat, as long as it changes nothing.

A kind's field may say `carry: true`: play may change it after the build, and an
export takes it along (hit points, spent slots, experience). A relation may say it
too: play may make and break its links (an item picked up, a weapon drawn).
Whatever play outside a build writes, and whatever a slot sets, is declared
`carry`, or the next import refuses the entrant.

```yaml
kinds:
  creature:
    fields:
      level: { type: int, default: 1 }                    # must be as it was built
      hp: { type: int, init: self.hpMax, carry: true }    # taken as exported
      pos: { type: cell, carry: true }                    # each slot sets it
relations:
  knows: { from: creature, to: spell }                    # must be as they were built
  carries: { from: creature, to: item, carry: true }      # taken as exported
```

**An import proves the build.** `loadScenario` refuses the scenario with a
`CompileError` (`INV-2`) unless all of this holds:

1. The export is of this `format` and ruleset, at a compatible version, and each of
   its extensions is loaded.
2. Every step [replays](api.md#replay-and-forks), in order, under the ruleset as
   it is now. A refusal names the step and the log entry. A step's scenario says
   `build: true`, its log is complete, and it holds no overridden roll and nothing
   a referee did (no entry with `by`). Its slots
   are filled by what the steps before it built.
3. Each entity that says it was `built` is one that its step left, of the same kind,
   and has every field. Those that don't `carry` are as that step left them.
4. An entity of a step goes on once, into one later step or the export. So one sword
   is not two, and what a step left of an entrant is not replaced by what an
   earlier one did.
5. The entity that fills the slot is one a step built. Any other may be one that no
   step did (an item picked up in play), and is taken as data.
6. The links of a relation that doesn't `carry` are those that the steps left, of
   what the export holds: between two entities of one step, or from one to a
   `shared` entity. A refusal of a link added, dropped or changed names the relation
   and the two entities. So a link to an entity that no step built needs a relation
   that carries.
7. Every field is of its type, every link and every field that names an entity
   reaches one in the export or a `shared` one of the new match, no id is given
   twice, no link is given twice, and every check holds.

A step is replayed with the `maps`, `content` and `host` given for the new
scenario. A step whose scenario names a map needs that map document among them,
unchanged: another map under the same id is refused by its hash. The shared
entries a build used must be unchanged too, since its log holds them. A build
scenario that writes its `space` inline needs no map kept.

A carried field, a link of a relation that carries, the order of links, and an
entity that no step built are held to their types and the kinds' checks alone.

**What an engine that takes exports from strangers must do itself**, since an
import proves only that the steps follow the rules:

- **Accept the build scenarios.** Core does not judge a step's scenario: one that
  starts with a level 20 creature proves one. Compare `build.steps[].scenario`
  with those it accepts.
- **Issue the seed of every build, and keep it from the player until the build
  is in.** Compare `build.steps[].log[0].seed` with the seed it issued. A player
  who picks their own can try seeds until the dice are good, and one who knows
  the seed can play the build several ways over the same dice and send the best.
  An engine that can't keep it from them plays the build itself.
- **Take an item with no `built` as data.** An item that a step built is held to
  what it was built as only while the export says so: with its `built` removed, it
  gets in with any fields its types and checks allow. What is proved is the entity
  that fills the slot, each entity that says it was `built`, and the links that
  don't `carry`.
- **Expect that something left out isn't noticed.** A curse that is an entity of
  its own, and its links, can be dropped from an export.

**In the new match** the writes are part of the match's own start, so its log replays
without the export (`INV-4`): after the scenario's entities come the entrants, by
slot name in UTF-16 order, then what each brought, then their links.

**An entity keeps its id unless it is taken**, by the scenario, by content, or by
what arrived before it. Then it gets the id core would give it if play created it at
that point, `<kind>#<n>`. That passes over the ids of everything still to arrive, so
the same scenario and entrants give the same ids (`INV-3`). An id that core gives
later in play passes over those taken.

- Links, `ref` fields and lists and maps of refs follow the entity to its new id, so
  each entrant's reach its own items. An id in an export always means the entity
  that the export holds by it, before a shared one.
- **An id held as text stays as it was written**: a `string` field, or the key of a
  map. It may then name nothing in the new match, or another entity. A rule that
  must find an entity again holds a reference or a link. The keys of
  [reports](#reports) and of what is [recalled](#recall) are text too, and none is
  exported: an agent starts a match having been told nothing.
- An entrant given a new id exports as any other does: `built` says which entity of
  its steps it is.
- One export may fill two slots. Each is an entrant of its own from there on, with
  its own copy of the steps.

## What an agent is told

A ruleset decides who knows what, and says so in `reports`. This part of the
format is how: reports and what an agent recalls of them, which kinds, fields,
globals and layers every agent knows, what an offer or a score may read, what a driver
is given, and when the rules settle.

A signal triggers reactions in the world, and a report tells one observer
something. Neither implies the other. A `visible` expression can guide what an
author chooses to report, and stays available to engine inspection; it grants a
driver no access to state.

Every document says `format: 5`: ruleset, module, extension, kit, behavior set,
map, content document, scenario, and export.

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
runs once at its place in an effect list, with no prompt or turn
change needed: a ruleset can report in the opening flow before its first
prompt, and report again before the effect that ends play. An agent that is
never prompted is told what the rules tell it all the same.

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

A delivery replaces the report the observer holds at `(report, key)` and,
for a type it recalls, what it recalls there. Only the named agent receives
it, even when another agent shares the seat.

The log gets one `observe` entry, under the cause of the intent or signal it
ran under, only if this changes `state.experience`. That happens when the agent
holds no report there (including after a `withdraw`), a field or the subject
differs, or the delivery changes what the agent recalls or clears a
[recall edit](#recall). For a type with `recall: false`, only the report held
matters. To record two identical deliveries as separate events, give them
distinct keys or withdraw the first before the second.

Fields compare as canonical JSON. What an agent holds and recalls, including
edits, uses `0` for both `0` and `-0`, even inside a list. Rules and drivers
see the same zero before and after a JSON save.

`withdraw: { to, report, key? }` removes the report held at that key. Without
`key` it removes every report of that type from that agent, as one entry.
Withdrawing what is not held writes nothing. What the agent can recall stays.

The report an agent holds, and what it last observed, are in `state.experience`,
by agent id, report name, and key. Each entry has `current` (`fields`, and the
`subject` as `{ id, created }`, the id with the `seq` of the entry that
created the entity), `base` (the observed `fields`), and `edit`, the active
[recall edit](#recall), if any. A report type declared
`recall: false` has no `base`, and its `observe` entries in the log say `recall: false`. Destroying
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

[`src/runtime/recognition.ts`](../src/runtime/recognition.ts) has no export from
the package. `contactsOf(state, agent)` lists the observer's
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

A rule can gate testimony on what is recalled, such as
`recall.identification.exists(r, r.key == 'sword')` when the ruleset declares an
`identification` report. A driver's strategy cannot change that gate, and an agent
a driver takes over receives no other agent's history by taking its seat.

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
| `all.<kind>`, and the entities of a [public kind](#public-kinds) | Only for a public kind, and only what that section allows. In a behavior set, `all.<catalogue>` holds only [the entries the agent has been told of](#catalogues). |
| `game.<name>` | Only a [public global](#public-globals). |
| `actor` | The acting agent, when its kind is public. |
| `recall.<name>` | What the agent recalls of that type, the same shape. A type declared `recall: false` has no member, and naming it fails compilation. |
| `tables`, enum values, `space` | Immutable public constants, and the space's `width`, `height`, `unit` and `levels`. |
| The public map | [Below](#the-public-map). |
| Earlier parameters | In a parameter's `in`: those the prompt gives, and those written before it. In a range or a gate: every parameter of the intent without a range. |
| Pure operations | Arithmetic, comparison, the function library that reads no state, `distance`, and the ruleset's own [functions](#functions) whose bodies compile here. No [path](#paths) function: a path reads the whole state. |

Both lists are in UTF-16 key order, never by entity id, and are empty when the
agent holds nothing of that type. Each is built once, however many expressions
read it, until something is written to what that agent holds of that type.

These compile in evidence scope: `prompt.with`, a parameter's `in` and
`range` bounds, gates, and every expression of a behavior set: its helpers,
consideration inputs, scores, weights, `chooseParam`, goals, `precedents`,
`actors` and `memory`. A behavior set's own functions, its helpers and
[`predict` and `predictTop`](#prediction), are in none of the ruleset's.
`self`, `seat`, `seats`, `viewer`, `memory`, effect locals, other observers, private
globals, private layers and random streams are not in the scope, and `all` and
an entity are in it only as [public kinds](#public-kinds) allow. A read of one, directly or through a value built from it, fails compilation at
the expression, so `with: { secret: game.secret }` is refused at the binding.
So does an expression with a part whose type the compiler cannot determine: it
cannot say what that part reads.
A private value reaches an agent only through a report. That includes the
agent's own seat, unless its kind is public and holds the seat in a public
field. Rules outside evidence scope (effects, reactions, derived values,
scenario `end`) read the whole world.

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
rules under [Intents](#intents). A parameter holds a bool, int, number, string, enum or cell,
a list of one of these, or an entity of a [public kind](#public-kinds), whose
value in the option is its id. A seat, a map and an entity of a private kind are
refused, so that a driver's value never identifies one.

A parameter offers a contact by its key with `contact: <report>`, on a
`string` parameter and a report that declares a [`subject`](#recognition):

```yaml
intents:
  charm:
    actor: creature
    gate: "reports.me[0].fields.slots > 0"      # what the rules told it of itself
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

A wizard charms what looks like a humanoid, and it is a disguised dragon:

1. **Offer.** The wizard may attempt the charm. Leaving the dragon out of the
   offer would reveal the disguise.
2. **Choice.** The wizard's driver may suspect the disguise and save the slot,
   but a suspicion withdraws nothing, and a driver may choose a poor attempt,
   even on purpose.
3. **Resolution.** The rules spend the action, the slot and whatever the charm
   consumes, and the dragon is unaffected.
4. **Observation.** The rules can make it look like a save. No message or
   explanation the wizard is given says why.

What is hidden belongs in the resolution: a game that lets a player shoot at
empty water offers the squares and works out what is there after the choice,
as [Battleship](rulesets/battleship.md) does. A rule can still require knowledge to act,
such as knowing a destination to open a door to it, and then the offer depends
on what the agent has been told, never on what its driver guesses.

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

A kind that says `public: true` has no hidden members, unless it is a
[catalogue](#catalogues), whose entries an agent learns of one by one. Of every
other public kind, every agent knows, at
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
  is refused; such an entity is reached through a contact
  ([Attempts](#attempts)). A list or map of entities is refused too: a rule
  that needs several asks for them one prompt at a time.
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
  says. The state keeps the count of each kind (`kindIds`).
- An id that core assigns to any other entity counts the ids core assigned to
  its kind: `loose#1`, `loose#2`, whatever a scenario names itself and whatever
  is of another kind, and never reused (`givenIds`). A rule may give an agent
  such an id, as a report's key, and what an unseen enemy carries doesn't show
  in it. That something of the same kind was created unseen does, so a rule that
  must hide that gives a key of its own.

A creature that can hide, or pass for another, belongs to a private kind. One
kind cannot be public for some of its entities.
Why: an entity missing from a public list would be news in itself.

#### Catalogues

A public kind that also says `content: shared` is a **catalogue**, such as the
spells or weapons of a role-playing game. Everyone who hears of an entry knows
what it is. A match holds only the entries that somebody in it uses, so which
ones it holds is news, and no agent is given an entry it has not been told of.

```yaml
kinds:
  spell:
    public: true
    content: shared           # an enemy's Fireball is in the match, and nobody is told so
    fields:
      name: { type: string, public: true }
```

An agent has been **told of** an entry when its id is:

- in a `string` field of a report it holds, or of one it recalls, or is that report's key;
- the value of a parameter of an option it is offered, as an entity or a `string`;
- in a public global, or in a public field of an entity of a public kind that is
  no catalogue, since everyone knows those;
- in a public field of an entity type of an entry it has been told of, or
  linked to that entry by a relation between catalogues, and so on from there.

What is not told of is left out of the [request](#driver-requests), of what a
behavior set's expressions read (`all.<kind>`, a helper or a derived value that
walks it), of `match.view`, `match.agentView` and `match.explain()`, and of the scores
and values that `match.explainChoice` gives. The rules, a referee's view and
the log have every entry.

- **To tell everyone of an entry from the start,** name it in a public global.
  A kind whose entities everyone sees, as chess pieces and the machines of a
  yard, doesn't say `content: shared`.
- **The text of an entry tells nothing.** A Longsword +1 whose `base` is the
  text `longsword` doesn't say that anyone here has a plain one. A field of an
  entity type or a link does no harm, since what it leads to is in every match
  that holds the entry.
- **A report tells of an entry only when the match holds it.** So a report that
  lists the ids of entries whoever has them, such as every weapon a creature is
  trained in, tells which of them somebody carries. Report what the agent
  itself has. An enum's value never names an entry, so a list of words is an
  enum where a word could be an id: a way to move named `fly`, beside a spell
  of that id.
- **An offer is a rule, and reads the whole catalogue:** a parameter's `in`, a
  range, a gate and `prompt.with`. One over all of it, as when a character
  picks any spell the match holds, tells the agent what the match holds. One
  over what the agent carries starts from a report:
  `all.spell.filter(s, s.id in reports.book[0].fields.spells)`.

### Public globals

A global that says `public: true` is known to every agent at every moment, and
an offer or a score may read it. One that says `public: false`, or nothing, is
private. The compiled global says which it is (`public`).
Why: a fact of the match that everyone at the table knows otherwise needs a
report to each agent at each change, or a public kind with one entity.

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

- In [evidence scope](#evidence-scope), `prompt.with` included, `game.<name>`
  is allowed when that global is public, and has its declared type. A derived
  value that reads one can be read there when all else it reads can. Refused at
  the expression: a private global, naming it; a global that is computed, not
  named (`game[name]`); and `game` held where its type is lost (`dyn(game)`).
- Refused at compile time (`INV-2`): `public: true` on a global that also says
  `visible`, and on one whose type names a private kind, at any depth.
- Writing a public global is a disclosure to every agent at that write, whether
  or not it saw the cause. The write's own `global` entry is the record, and no
  `observe` is added: the next offer differs for every agent, live and replayed.
  A write to a private global changes no agent's evidence.
- The value a scenario gives under `game` is known from the start, so a gate or
  a score may read a house rule that a scenario sets.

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

A driver, a person or a program, is given one request for the pending
decision, built from the deciding agent's evidence alone. `Match.request()`
returns it for the pending decision, `Seat.choose(request)` takes it, and
`src/index.ts` exports its types.

```ts
type Report = { readonly key: string, readonly fields: Readonly<Record<string, Value>> }
type Evidence = Readonly<Record<string, readonly Report[]>>
type PublicMap = PublicGrid | PublicPlane
type PublicPlane = {                        // a space with no grid
  readonly grid: 'none'
  readonly unit: number
  readonly width: number
  readonly height: number
}
type PublicGrid = {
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
  readonly game: Readonly<Record<string, Value>>    // public globals only
  readonly map?: PublicMap                 // absent when the ruleset declares no space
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
  know. On a plane with no grid it is `{ grid: 'none', unit, width, height }`
  and nothing else.
- **`entities`** has one list for each [public kind](#public-kinds), empty when
  none is live, in the order `all.<kind>` gives. A [catalogue](#catalogues)'s
  holds only the entries the agent has been told of. Each entry has the public
  fields alone. A private kind or field is not mentioned.
- **`actor`** is the deciding agent's id when its kind is public, so it always
  names an entry of `entities`, and is absent when the kind is private. A score
  may read `actor` for a public kind, and a driver that has the request alone
  must be able to work out the same score.
- **`game`** holds every [public global](#public-globals) as it stands, in the
  order declared, with an entity of a public kind given as its id. A private
  global is not mentioned. When the ruleset declares no public global, `game`
  is `{}`.
- **Nothing else.** The request has no state, seat, log, diagnostic, private
  metadata or query, and no agent or subject id except the ids of public
  entities in `entities`, `actor`, `game` and `options`. Its lists and their nested
  values are immutable. It has no `scores` or `chooseParams`.
- **`pick`** draws from the deciding seat's own stream and reveals only the
  bounded draw it is asked for. A request is stale once its decision has been
  taken or discarded, and `pick` on a stale one raises
  `RuleError('no-decision')` before it consumes a draw.

A manual, a random and a utility driver play from this same request, and none
keeps evidence between requests. A random driver needs only `options` and
`pick`. The utility driver (`UtilitySeat`) works a behavior's scores
and parameter values out from the request alone: it rebuilds the public
entities and globals, the evidence and the public ground the request shows, and scores on
them as the engine does on the pending evidence. It measures with the engine's
own [host](host.md) when it is given one, built from the map the request shows.
`Match.step(seats)` hands each seat's driver its request and takes the
choice; `SeatChoice` is an index and, for a ranged option, its values. `Match.advance()` still returns the engine's
`Decision`, with the seat and agent ids that route it. Pass the request alone to
a player, including a manual UI.

`Match.experience(agentId)` gives the engine a live agent's current
`{ reports, recall }` without a prompt. To present transient reports, an
engine [applies the log entries in order](api.md#state-and-randomness),
keeping the state across prompts. For each `observe`, compare the fields
held at that agent's `(report, key)` before and after the entry as canonical
JSON. Send only the recipient the report name, key and fields, and only
when the report is new or its fields changed. Applying a `withdraw` makes
the next delivery there new again.

Even the number of `observe` entries can disclose a private [rebinding](#recognition).
A change of subject alone sends nothing. A change to recall alone affects
only the recall shown to the agent. To signal a deliberate repeat, give
it a distinct key or withdraw the first report before sending it again.

`Match.explain()`, `Match.explainChoice(behavior)`, unrestricted expression
evaluation, `view`, `agentView`, state, the log and snapshots stay
engine-only, and the engine withholds them from an untrusted client. So is the
message of an error a rule raises in play, which can name what is hidden: only
the message of a refused submission is written for a player. A
player-facing explanation of a strategy uses only the request and its own
profile. When a wizard and a familiar share a seat, a request for one never
holds what only the other was told. The privileged log still names the cause of
a difference that the two requests do not show.

### Vertical space

A square grid may have a third coordinate, `z`, counting whole levels up from
0. A space that does not ask for one is **flat**, and is as
[Space](#space) and [`host.md`](host.md) describe it: its cells are
`{ x, y }`, and nothing below reaches its rules, maps, or logs.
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
format: 5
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
- A map gives `rows` as a list of levels, lowest first and none skipped, each a
  picture as a flat map's `rows` is, all of one size. Its `levels` may be more
  than the pictures it draws, and is their number when left out. A map without a
  picture gives `width`, `height`, and `levels`. A scenario's inline `space` does the same.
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

#### Heights in a legend

In a vertical space, a legend entry may say how many levels its symbol fills.
Why: a wall, a ledge, or a pit is the same from its foot to its top, so one
picture says it for every level.

```yaml
format: 5
map: { id: keep }
ruleset: { id: siege, version: 0.1.0 }
levels: 6
legend:
  ".": {}
  "#": { solid: true, levels: 4 }     # a wall, on levels 0 to 3
  "=": { solid: true }                # a floor, on its own level
  "o": { solid: false }               # an opening
rows:
  - ["####", "#..#", "####"]          # level 0
  - ["....", "o...", "...."]          # level 1: a window in the wall
  - ["....", ".==.", "...."]          # level 2: a floor between the walls
```

- `levels` in a legend entry is a whole number, 1 or more, and 1 when left out.
  A symbol drawn on level `z` reaches the levels `z` to `z + levels - 1` of its
  column, the cells with its `x` and `y`.
- **A cell holds what the highest symbol that reaches it says.** Of the symbols
  drawn in its column, on its own level or below, that reach it, the one drawn
  highest gives all its layers, those the entry doesn't name at their defaults.
  So the window above is open on level 1, and the wall goes on above it.
- **An empty entry, `{}`, says nothing**, so a cell drawn with it holds what
  reaches it from below. To open a cell that a lower symbol reaches, an entry
  names a layer, as `o` does.
- A cell that nothing reaches holds every layer's default, on a level that is
  drawn or above the pictures.
- `cells` wins over the pictures and over what reaches a cell from below, in that
  one cell. An entry of `cells` is one cell high.
- A map loads as the same data as the map that draws every level, so its hash,
  its log, what a host is given, and what a driver sees are the same.
- Refused by `loadMap` (`INV-2`): a symbol whose levels reach above the top of
  the map, naming the row, whatever a higher symbol or `cells` says; a `levels`
  that is not a whole number of 1 or more, and one in an entry that names no
  layer, naming the entry; and a map's `levels` that is fewer than its pictures.
  An entry that no picture draws is held to the same, but for how high it reaches.
- A vertical space reserves `levels` for the height of a symbol. Declaring a
  [layer](#space) by that name is refused at compile time (`invalid` at
  `space.layers.levels`). In a flat space, `levels` is an ordinary layer name
  and must be declared before use.

### Tests of a whole project

The test helpers in [`tests/helpers.ts`](../tests/helpers.ts) build a whole
project: `tinyProject()` gives a ruleset (with a public layer and a report), an
extension, a behavior set, a map and a scenario; `compileWith(base,
extensions)` compiles it with the standard kit. A test of an older format takes
its input from `tests/fixtures/format3/`: one small, self-contained document of
each kind (ruleset, extension, kit, behavior set, map and scenario), and a log
and a snapshot that an unreleased format 3 build wrote (its seed entry says
`core: 1.1.1`, though core v1.1.1 itself reads format 2 and puts no format in
its log). `captureDecision` in
[`tests/experience.ts`](../tests/experience.ts) copies every data field of the
request (reports, recall, public entities, the actor, the public map and the
options), so a paired run compares all of what the driver is given.

The minimal consumer, [`scripts/consume.ts`](../scripts/consume.ts), loads a
ruleset directory, drives a scenario with its AI seats, saves the match as JSON
partway, restores it, plays on, and replays the log. It reaches core only
through the names the package exports (`loadProject`, `Match`, `bindSeats`,
`replay`, `fold`, `hashLog`), and the gate hands it the installed package.

### Retired keys

Core refuses a document marked `format: 5` that keeps the `checkpoint` effect,
`end[].immediate`, or `limits.maxCheckpoints`. It names the retired format 3
key. Settlement and the two effects below take their place. The
[migration guide](migration.md) covers the format 3 keys.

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

Time is what a rule writes: a game clock or a named signal. A driver ages
evidence only from information made available to it.

#### Independent boundaries

Finishing a block means only that the block has run. Whether time passes,
writes are checked, an agent observes or the match ends is each a separate
choice the ruleset makes, and a rule that makes one changes none of the
others. The runtime tracks execution order, including a nested reaction that
pauses for a choice and resumes; the ruleset gives that completion its meaning
in the game. Prefer blocks, calls and named signals wherever they suffice.

| Question | Independent rule |
|---|---|
| What runs next? | Blocks and calls establish order and scope. A prompt suspends execution ([Suspension and limits](#suspension-and-limits)). |
| What happened in play? | A named signal such as `hand.completed` carries the cause and details of an occurrence. |
| When does an agent observe? | An `observe` delivers a report while it holds, even if nobody chooses before a `withdraw` hides it again. |
| How much game time passes? | A hand, round or tick advances only the clocks the rules give it. A strategy can age evidence separately. |
| When must state be valid? | A transfer can conserve a total across two writes; `validate` or settlement checks after both, and a failure stops the match without rolling back. |
| When can play end? | A scenario's end can be evaluated after a hand settles (`evaluateEnd`). Revealing cards alone triggers nothing. |
| What bounds execution? | `limits` protect play that never reaches a game-defined boundary ([Suspension and limits](#suspension-and-limits)). |

A showdown is the case that shows the independence: it reveals the live hands,
awards the pot and hides the hands with no prompt between. An observer sees
the cards shown while they were face up and never a folded opponent's; after
the `withdraw` the current view excludes them, and recall keeps them unless a
`forget` removes them. An end labelled for the showdown ends the match there,
on the last hand too, without waiting for another decision.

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
Neither effect advances time, delivers evidence, or undoes a write, and
neither writes to the log, except the `end` entry of a match that `evaluateEnd`
ends.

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

Two bounds stop play that never reaches an end. Neither is an authored end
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
out, with no entity made for it and no entry added to the log.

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
- **A ruling's value stands in for the default.** A referee may adjudicate an
  intent the pending prompt offers, for the agent it asks. What that intent
  returns then replaces the default of each return it declares. The prompt is
  still pending afterwards, as for any ruling, and asks again: a choice that
  returns a value of its own then wins, as does another ruling, and a choice that returns nothing,
  or a prompt with no legal option left, assigns what the ruling returned. A
  ruling for another agent, or of an intent the prompt does not offer, returns
  nothing to it.

#### Signal returns

- A signal may declare `returns`, a map of names to types. A return may not
  share a name with a param or with a reserved variable.
- Every `emit` of the signal gives every param and every return in `with`. `as`
  is optional: it maps local names to the return names it takes, which are
  assigned in the emitter's scope once the reactions have finished.
- Reactions run in a fixed order: the base ruleset's, then each extension's in
  the order the extensions were given to `compile`. Within the base, the ruleset
  document's come first, then each module's in [module order](#modules). Within
  one document, those of the kit patterns it uses come first, in the order of its
  `uses`, then its own in declaration order.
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
| A `format` that is another number, naming the format expected and the one received | `format` |
| A missing, unknown, or retired key, or a value of the wrong shape | `schema` |
| An unknown name: a kind, an enum, a type, a report, a pattern or its param | `unknown` |
| A type that is not allowed there, or a value or expression of the wrong type | `type` |
| Two declarations that conflict, or a name already bound | `duplicate` |
| Declarations that are well formed and known, and may not stand together or there: a reserved name, a private value read in [evidence scope](#evidence-scope), a needed argument left out | `invalid` |
| A module that is missing or unlisted, or a `requires` that is not listed | `unknown` |
| A module, or any other document, written for another ruleset or version | `version` |
| A circular `requires`, derived values or functions that need themselves, and recursion that nothing stops | `cycle` |
| A module's naming of what its `requires` does not cover ([Modules](#modules)) | `closed` |
| An extension's change to something the base does not mark open | `closed` |

Independent faults are reported together, stage by stage. The kit, the
ruleset, every module, and every extension are checked against their formats
and schemas first; then the modules and layers are merged; then names are resolved and expressions
checked. A stage runs only when the one before it found nothing, so another
format is refused before any name is resolved. A fault found after the merge
is reported at its path in the merged ruleset.

## The log

One entry per event, numbered by `seq`:

| Entry | Records |
|---|---|
| `seed`, `global`, `create`, `set`, `destroy`, `ground`, `link`, `unlink`, `roll`, `end` | A write. `fold` applies these. `seed` is described below. `global` has `field` and `value`, and `set` those and the entity's `id`; either has `key` as well when it writes one key of a map. `create` has `id`, `kind` and `fields`, `destroy` has `id`, `link` and `unlink` have `rel`, `from` and `to`, and `end` has `outcome`. `roll` has the count `n`, the sides `d`, the `values`, and `rng`, where the match's stream then stood. A `ground` entry is one layer of one cell: `at`, `layer`, `value`. A `roll` entry produced by a roll override carries `override: true` and leaves `rng` unchanged. |
| `observe`, `withdraw` | A report delivered, or taken back ([Reports](#reports)). Each has `agent`, `report`, and, except a `withdraw` of a whole type, `key`. An `observe` also has `fields`, `subject` where the report declares one, and `recall: false` for a type declared so. `fold` rebuilds `state.experience` from these, the `memory` entries, and the `destroy` of an observer. |
| `memory` | A [recall edit](#recall). It has `op` (`forget`, `replaceMemory`, `fabricate` or `restoreMemory`), `agent`, `report`, `key` (absent only from a `forget` of a whole type) and, for a replacement or fabrication, `fields`. |
| `intent` | A seat's decision: `seat`, `agent`, `intent`, `params`, and `of`, how many legal intents it chose among. `ranged: true` says that `params` also holds the values chosen for ranged parameters, and `rng` where the seat's stream stood when it drew. A referee's ruling is an `intent` too, for the agent ruled on, with no `of` and no `rng`. |
| `signal` | A signal emitted: its `name` and `args`, the params it was emitted with. |

Scenario setup is in the log too, so a log alone rebuilds its match. Entry `0`
(`t: 'seed'`) stamps the `seed` as it was given, as a string, and `rng`, where the
match's stream starts, along with the environment that
wrote the log: `core` (core's package version), `format` (`FORMAT_VERSION`),
`ruleset` (`{ id, version }`), `extensions` (`{ id, version }[]`), `mapHash`
(`hashMap(scenario.map)`, or `null` when the ruleset has no space), and
`scenarioHash` (`hashScenario(scenario)`). `by` names the referee seat that
authored the change or ruling. A ruling made while a decision is pending also
carries `pending: true`, and so does the first entry of the changes made in one
`author` call then; the call's other entries do not. `replay` advances to that
prompt before re-applying them, so it makes each batch at its own prompt even
when nothing is logged between two.

**Causes.** An entry carries `cause`: the `seq` of the intent or signal it
ran under. A write made by an intent's effects points at that `intent`; a
write made by a reaction points at the `signal` it reacted to; a signal, or a
decision asked for during resolution, points at whatever emitted or prompted
it. So a log reads as a tree without running a rule: a Counterspell cast at a
Shield cast at an attack nests as the rules nest. Three things have no cause
and sit at the top: setup, the flow's own effects (a round counter, a
`turn.start`, a seat's turn), and a referee's own changes and rulings. An `end` found
at settlement has the root action's `intent` as its cause, one found by an
`evaluateEnd` has that effect's, and one found outside any action has none.

**What the log holds.** A match's log is the full record of play and evidence:

- `hashScenario` covers the scenario's `end`
  conditions with the schedule label (`at`) each is evaluated at, so a log
  never replays against a scenario that ends elsewhere.
- What an agent was told is `observe`, `withdraw` and `memory` entries, and
  what an agent holds is `state.experience`. An entry of a kind the format has
  not, such as a `checkpoint` or a `perceive` entry of a log written for format
  3, is refused by `fold`.
- `replay` compares every entry it writes with the log's, whole: its fields,
  its evidence, its `cause` and its `seq`, so order too. A difference of any
  one field raises `RuleError('diverged')` naming the first entry that
  differs. Only the versions in the seed entry may differ, while they are
  [compatible](api.md#replay-and-forks). A changed receipt (an `observe`) fails at its own entry. What a
  seat chose, the stream position it drew, and what a referee authored are
  the inputs the log supplies, so a change to one that is still legal shows
  at the first entry it changes; one that is not legal is refused at its own
  entry. A malformed entry is an entry that differs. Replay needs no
  behavior set and no driver, and never a driver's reasoning.
- `fold` works on every prefix of the log, the empty one included, from the
  entries alone: no driver, no expression run.
- `hashLog` hashes every entry, evidence included, and leaves out only the seed
  entry's `core`. A match record's `byType`
  counts the entry tags, `observe`, `withdraw` and `memory` among them.
- A change to a ruleset's declared report types is a change to the ruleset's
  `version`.
- A log is complete, and a copy cut from it is not replayable: the log keeps
  every entry, because a log stripped of what agents were told still holds
  world secrets.

**Seat streams.** Each seat has its own random stream. When a seat draws
from it to choose, the `intent` entry carries `rng`, where the stream then
stood, and `fold` keeps it in `state.streams`. Between `pick` and `submit`, the
snapshot also holds the pending stream position in `drawn`. Restoring and
calling `advance()` resumes that decision with the next draw. Only submitting
the choice commits the position to the log.

### Older inputs

Input written for an earlier format is refused at every public entry point,
and input of this format is read normally:

| Input | Result |
|---|---|
| A ruleset, module, extension, behavior set, kit, scenario, map, content document or export that says another `format` | `CompileError` at document validation, naming the format received (`expected format 5, received format 4`). Nothing in it is resolved first. |
| A log of another format, in `replay`, `fork`, a nonempty `fold` or `summarize` | `RuleError('diverged')` at entry 0, the seed, before any later entry is processed. |
| A snapshot of another format, or one that says none, to `Match.restore` or as `from` | `RuleError('diverged')` before a frame is executed or a draw applied. |
| Current input | Loads, folds, replays, and resumes. |

There is no conversion, no fallback and no play that mixes formats. Documents
and logs written for core v1.1.1 play on v1.1.1, which stays on npm;
[`migration.md`](migration.md) takes an author, an engine and a host from it.
