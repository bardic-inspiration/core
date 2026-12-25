# Spec: the SRD 5.2 ruleset

The rules of D&D 5e (SRD 5.2) as a modular ruleset (`dnd-5e-2024`), the
document levels it uses, its coverage ledger, and the five-layer testing that
proves it. An area of [`SPEC.md`](../SPEC.md).

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

The starting point is the [5e slice](../rulesets/dnd-5e-2024-slice/ruleset.yaml):
initiative, turns, grid movement, weapon attacks, opportunity attacks, saving
throws, damage types, four conditions, and spellcasting with slots, reactions,
and concentration, with stat blocks and spells written inline in each
scenario.

## Goal

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A modular ruleset (`id: dnd-5e-2024`, under `rulesets/dnd-5e-2024/`) that
models the rules of the SRD 5.2, with enough content to exercise each rule and
a gate-checked measure of how much of the SRD it covers.

**Shape.**

- **Combat is modelled in full.** Every combat rule unit is modelled, stubbed,
  left to the referee, or excluded with a reason in the ledger
  ([Coverage](#coverage)). Combat spans every rule that can occur during or
  directly bound an encounter: d20 tests, advantage and disadvantage,
  proficiency, damage and healing, all fifteen conditions, exhaustion, light,
  vision, obscurement, hiding, invisibility, movement, multi-square position,
  cover, grappling, mounts, action economy, initiative and surprise, death
  saves, short and long rests, equipment (weapons, weapon mastery, armor,
  shields, attunement, carrying), spellcasting (preparation, slots, pact
  magic, rituals, upcasting, areas, concentration, timed durations), all
  twelve classes and SRD subclasses, feats, species traits, and monster parts.
- **Noncombat rules are modelled by example.** Representative ability checks,
  skill proficiency and expertise, passive scores, contested checks, Help, and
  time/rest advancement are callable procedures and intents. Open-ended
  narrative, social, and exploration rules are marked `referee` or `excluded`
  in the ledger.
- **The rules are the success condition; exhaustive content is not.** Content
  ships enough monsters, spells, weapons, armor, and items to exercise every
  modelled rule unit and part; full catalogs follow v2.1.0.
- **All twelve classes are in**, levels 1 to 20, each with its SRD 5.2
  subclass, along with SRD feats and species traits, and a character is built
  by play ([Characters](#characters)).
  Why: a class feature changes how something resolves, so it is a rule, and
  the classes are the largest part of the SRD's rules.
- **Classes are modelled for combat first.** A noncombat feature that the
  tests cannot exercise is stubbed: present in the ruleset with no combat
  effect, and listed as `stubbed` in the ledger.
- **The ruleset is the format's proof.** A rule the format cannot express is a
  gap in the format, never code in the ruleset (`INV-1`). The hard cases,
  [size and height](#position), [changing form](#stat-blocks-and-forms),
  and [multiclass slots](#spell-slots), need nothing that
  [`SPEC.md`](../SPEC.md) and the format don't have.
- **Its completeness is its own.** How much of the SRD it models is measured
  by its ledger and carried by its `version`; core's quality bars do not
  depend on it ([v2.1.0](../SPEC.md#v210--the-build-out)).
- **Only the SRD 5.2.** A rule from outside it is not in the base ruleset.
- **The 5e slice grows into `dnd-5e-2024`.** There is one 5e ruleset, not a
  slice and a full one side by side.

**Not changing.** Core. A rule the format cannot express becomes a section of [`SPEC.md`](../SPEC.md) first.

**Makes false.** Every statement about the 5e slice, which this ruleset replaces:

- [`docs/format.md`](../docs/format.md#the-format): its row in the opening table, and the examples written for `dnd-5e-2024-slice`.
- [Its page](../docs/README.md#shipped-rulesets), [`docs/testing.md`](../docs/testing.md#worked-example-the-five-shipped-rulesets), [`docs/batches.md`](../docs/batches.md), [`docs/documentation.md`](../docs/documentation.md#code), and `README.md`: the slice's name and path.

## The hierarchy of documents

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Six levels, in strict dependency order. A document refers only to levels above
its own and is checked against them ([Content documents](../docs/format.md#content-documents)).

**Shape.**

| Level | Holds |
|---|---|
| System | Core itself: format 4, the runtime, the function library, the kit. |
| Ruleset | `dnd-5e-2024` manifest and modules: kinds, relations, intents, procedures, signals, reactions, paths, the flow, the space. |
| Extension | Changes to what `dnd-5e-2024` leaves `open`. |
| Content | `content` documents: `shared` read-only definitions (stat blocks and their attacks, spells, base item definitions) and `template` instances (creatures linked to a stat block, items, character exports). |
| Scenario | Content placements (`from`), character `slots`, map reference, seats, scheduled end conditions, limits. |
| Match | A scenario, a seed, seat bindings, and decisions; its log. |

- **Content is a level of its own.** No shipped scenario writes a stat block
  or a spell inline.
- **Content never declares.** Something is content when it can be written as
  an instance of a declared kind with no new rule. Fire Bolt is content (a
  `shared` spell of the `attack` form); Counterspell is a rule.
  Why: the test pushes the ruleset to generalize until most of the SRD is
  data, letting the remaining catalog be filled in afterwards.
- **Behavior sets sit beside content**, compiled against the ruleset and its
  extensions and named by scenarios.
- **Scenarios place content by reference.** One `shared` stat block stands
  behind many creatures, each placed from a `template` that links to it, with
  its own id, position, seat, and mutable state
  ([Stat blocks and forms](#stat-blocks-and-forms)).
- **A catalogue brings in what no placement uses yet.** A `shared` entry is in a
  match only when a placement reaches it. The forms a creature may take and the
  spells it may prepare are reached through a placed `catalogue`, a private
  `template` kind of `core` that links to stat blocks, and to which `magic` adds
  a link to spells.

**Not changing.** What a map or a behavior set is, and what each is checked against.

**Makes false.** Nothing found.

## Modules

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** The ruleset is divided into modules under `rulesets/dnd-5e-2024/modules/` and
listed in `ruleset.yaml`, subject to core's direct-dependency rules
([Modules](../docs/format.md#modules)).
Why: twelve classes to level 20 in one file cannot be read, tested, or changed
a part at a time; direct `requires` and signal-based hooks keep classes
isolated from each other and from lower-layer procedure bodies.

**Shape.** One heading per module, below.

**Not changing.** What the slice's rules do, except where a module's rules replace them.

**Makes false.** Nothing beyond what the [Goal](#goal) lists.

### The `core` module

Requires `[]`. Owns:

The `creature` agent kind, with its seat, side, size, abilities, hit points, conditions, saves, and resistances; `statBlock`, `shape`, and what links them to a creature ([Stat blocks and forms](#stat-blocks-and-forms)); `catalogue`; abilities, skills, sizes, damage types, d20 tests, rolls-in-flight signals (`d20.prepare`, `d20.rolled`), `wound.incoming`, 15 conditions, exhaustion, HP and temporary HP, resistance/vulnerability/immunity, `game.time` (seconds), rest procedures.

### The `equipment` module

Requires `[core]`. Owns:

Armor and shields (proficiency; `ac` as a composed derived value with `combine: max`, which armor, natural armor, Unarmored Defense, and spells add sources to), a creature's reach, the `attack` kind and the link from a stat block to its attacks, weapons, weapon properties and mastery, attunement, carrying capacity, item parts.

### The `combat` module

Requires `[core, equipment]`. Owns:

Initiative and surprise, action/bonus/reaction/movement economy, the vertical space of 5-foot cells and a creature's room in it ([Position](#position)), moving, climbing, jumping, flying, and falling ([Movement and falling](#movement-and-falling)), cover and areas ([Cover and areas](#cover-and-areas)), grappling, mounts, light/obscurement/hiding/invisibility (as what each creature is [reported](../docs/format.md#reports) and can [recognize](../docs/format.md#recognition)), opportunity attacks, death saves, combat flow, validation and end schedules for each turn and round, encounter seams.

To `creature` it adds speeds, whether it can hover, position, `hold`, initiative,
and the turn's budgets, and to `statBlock` the speeds and hovering.

It owns the reports a creature is told of itself and of others (`me`, `known`,
`contact`) and the procedure that tells them, which emits
`creature.told: { who: creature }` when it is done. A module above it that has
more to tell declares a report of its own, and tells it in a reaction to that
signal.
Why: an `observe` gives exactly the fields its report declares, so a field
added by another module would break the one that tells it.

### The `magic` module

Requires `[core, equipment, combat]`. Owns:

`spell` (`content: shared`), spell forms (attack, save, darts, heal, burst/cone/line/cube/sphere AoE, ward, counter, teleport, terrain, summon, shapeshift), preparation, [spell slots](#spell-slots) and pact magic, rituals, upcasting, concentration, timed durations (`expiresAt` in seconds).

The lower modules name nothing of its own: a ward against an attack, ending
concentration on damage, and the one slot a turn are its reactions to their
signals.

### The `characters` module

Requires `[core, equipment, combat, magic]`. Owns:

Play-based character creation and level-up intents (levels 1–20), species traits, backgrounds, feats, ability score improvements, spell-preparation and class-configuration presets.

### Class modules

Twelve modules, one per class: `barbarian`, `bard`, `cleric`, `druid`, `fighter`, `monk`, `paladin`, `ranger`, `rogue`, `sorcerer`, `warlock`, `wizard`. Each requires `[core, combat, characters]` (+ `magic` / `equipment` as needed).

Each class's level, an `int` field it adds to `creature`, and its features and SRD 5.2 subclass (levels 1–20). **No class module requires another class module.** Class features hook into lower layers solely via reactions to lower-layer signals, new intents, menu entries, kind fields, and sources added to composed derived values ([`docs/format.md`](../docs/format.md#composed-derived-values)).

### The `monsters` module

Requires `[core, equipment, combat, magic]`. Owns:

Reusable monster trait and action parts.

## Position

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Where a creature stands, how much room it takes, what holds it up, and how high the obstacles around it are.
Why: reach, sight, cover, flight, and falls all depend on height. In a [vertical
space](../docs/format.md#vertical-space) the host measures it, so no rule can
forget it.

**Shape.**

- **The space** is vertical, and a cell is a 5-foot cube:

  ```yaml
  enums:
    terrain: [open, difficult, stairs, ladder, water, bars, earth, rock]
    grip: [none, poor, good]
  space:
    grid: square
    adjacency: 8
    corners: closed
    unit: 5
    increment: 5
    vertical: true
    layers:
      terrain: { type: terrain, default: open, mutable: true, public: true }
      low: { type: int, default: 0, mutable: true, public: true }     # feet high, for an obstacle lower than the cell
      cover: { type: int, default: 0, mutable: true, public: true }   # quarters covered of what is behind the cell
      grip: { type: grip, default: good, mutable: true, public: true }   # how a filled cell is climbed
    blocksMove: "cell.terrain in ['rock', 'bars']"
    blocksSight: "cell.terrain in ['rock', 'earth']"
    checks:
      - { that: "cell.low >= 0 && cell.low <= 4", message: an obstacle 5 feet high or more fills its cell }
      - { that: "cell.cover >= 0 && cell.cover <= 3", message: what covers everything behind it is rock }
  ```

- **An obstacle is as tall as the cells it fills.** A cell is *filled* when its
  terrain is `bars`, `earth`, or `rock`, or it is off the map.

  | `terrain` | Stands for | Entered | A line passes |
  |---|---|---|---|
  | `open` | Air | Yes | Yes |
  | `difficult` | Rubble, undergrowth, shallow water | As Difficult Terrain | Yes |
  | `stairs` | Stairs, or a slope of 20 degrees or more | As Difficult Terrain, and it leads [up a level](#movement-and-falling) | Yes |
  | `ladder` | A ladder, a rope, a net | Yes, and it can be climbed | Yes |
  | `water` | Water too deep to stand in | By swimming | Yes |
  | `bars` | A portcullis, an arrow slit, a grating, with the `cover` it gives | No | Yes |
  | `earth` | Sand, earth, mud, ice | By burrowing | No |
  | `rock` | Stone, a wall, a floor, a large tree | No | No |

- **An obstacle lower than 5 feet** is `low`, its height in feet, in a cell that
  a creature can enter: a low wall is `low: 3`, and any wall a person can see
  over is `low`. The cell is Difficult Terrain, and the obstacle gives
  [cover](#cover-and-areas). An obstacle narrower than its cell, such as a tree
  trunk, is `cover: 3` for three quarters.
- **A creature's space.** `pos` is one `cell`, the lowest `x`, `y`, and `z` the
  creature covers. A table gives the squares on a side by the creature's
  [current](#stat-blocks-and-forms) size: 1 for Tiny, Small, and Medium, 2 for
  Large, 3 for Huge, 4 for Gargantuan. A creature is as tall as it is wide, so
  its space is a cube of 1, 8, 27, or 64 cells, listed by the derived `cells`.
  Being Prone doesn't change it.
  "4 per square" for Tiny creatures is `excluded` in the ledger.
- **Fitting.** A space fits where none of its cells is filled. For a creature with
  a Burrow Speed, `earth` counts as open here, so it is never squeezed by earth.
- **Squeezing.** Where a creature's whole space doesn't fit at its `pos`, and the
  space of a creature one size smaller does, the creature is *squeezed*: that
  smaller space, a cube one cell less on every side from the same `pos`, is its
  space. A Large creature takes 1 cell, a Huge one 8, and a Gargantuan one 27.
  - **The opening** may be narrow in width, in height, or in both: a door, a low
    tunnel, or a hole in a floor. A Large creature goes through one of 1 cell, a
    Huge one needs 2 by 2, and a Gargantuan one 3 by 3. Smaller creatures take
    one cell whatever their size, so they never squeeze.
  - Only filled cells squeeze a creature. It can't squeeze between two others.
  - **Moving squeezed is Difficult Terrain**: a [step](#movement-and-falling)
    that ends squeezed costs 5 feet more, once, whatever else is in the cell.
    A trait that lets a creature through a space as narrow as 1 inch, such as
    Amorphous, takes that cost away.
  - **A creature may stop, act, and end its turn squeezed.** It has its whole
    space again as soon as that fits, which costs nothing.
  - Everything measured from a creature's space (distance, reach, sight, cover,
    areas, overlap, what holds it up) uses the smaller one. Its size is the same,
    and its attack rolls and saving throws don't change.
    Why: the SRD 5.2 lists "a narrow opening sized for a creature one size
    smaller than you" as Difficult Terrain and says no more. The penalties to
    attacks and Dexterity saves are an earlier edition's.
  - Only its own movement takes a creature with its whole space into a place where
    it is squeezed. One that grows, is pushed or pulled, or arrives by magic needs
    its whole space. A scenario may place a creature squeezed.

  Why: being squeezed is worked out from `pos` and the map, never stored, so the
  two can't disagree. It also means a Large creature may stand in the last cell
  before a wall, squeezed, which is how it lines up with a door.
- **Distance** between two creatures, for range, reach, and every other measure,
  is the least `distance` between a cell of one and a cell of the other. A
  creature 10 feet up is out of a 5-foot reach.
- **Sight.** One creature has a line to another when any cell of one has
  `lineOfSight` to any cell of the other, so a tall creature may see over what a
  small one can't.
- **Overlap.** Two spaces overlap when they share a cell. Creatures at different
  heights may share a square.
- **What holds a creature up** is `heldUp`, a [composed derived
  value](../docs/format.md#composed-derived-values) of `combat` with
  `combine: any`. Its sources are:
  - **ground:** the cell under one of its lowest cells is filled. The bottom of
    the map is ground, so a creature stands on the lowest level, on any
    obstacle, on a floor, and with part of its space over an edge.
  - **water:** one of its lowest cells is `water`.
  - **climbing:** `hold` is `climbing`, it is in a [place to
    hold](#movement-and-falling), and it isn't Incapacitated.
  - **flying:** `hold` is `flying`, and either it can hover, or it has a Fly
    Speed above 0 and is neither Incapacitated nor Prone.
  - **jumping:** `hold` is `jumping`.

  `magic` adds a source for a spell such as Levitate. `hold` is a field of the
  creature, `ground` by default, that each step sets. A creature that nothing
  holds up [falls](#movement-and-falling).
- **Growing.** A creature whose size grows keeps its anchor when its new whole
  space fits there. Otherwise the anchor moves to the first cell, in the space's
  order, where the new space fits and covers every cell the creature covered.
  When there is none, as under a low ceiling, the change of size or form does
  not happen, and what it cost is spent.
- **Riding.** While it rides, a rider's space is its mount's, and the two don't
  count as overlapping. Reach, range, and lines to and from the rider are
  measured from that space, and it falls when its mount does.
- **What an agent is told.** `known` holds the squares on a side of the creature's
  own size and its speeds, `me` its own `hold`, and `contact` the `hold` of each
  creature it reports and the squares on a side it takes up there, squeezed or
  not. With `pos`, a gate works out a space, a distance, and whether something
  stands or flies from evidence alone. Every layer is public.
- **The map answers what the SRD leaves to the GM**: how much an object covers,
  whether a surface is hard to climb, and how high an obstacle to jump is. So no
  rule unit about position is `referee` in the ledger.
- **Written once.** These are [functions](../docs/format.md#functions) of `combat`,
  over cells and squares on a side, which the rules, the gates, and the behavior
  set all call:

  | Function | Gives |
  |---|---|
  | `filled(c: cell): bool` | Whether the cell is filled |
  | `spaceAt(at: cell, side: int): list<cell>` | The cells of a space |
  | `fits(at: cell, side: int, digs: bool): bool` | Whether a space fits there. `digs` is whether the creature has a Burrow Speed |
  | `roomAt(at: cell, side: int, digs: bool): int` | The squares on a side that a creature of `side` takes up there: `side` where that fits, `side - 1` where it is squeezed, and 0 where it can't be |
  | `rests(at: cell, side: int): bool` | Whether the ground holds it up there |
  | `feetBetween(a: cell, sideA: int, b: cell, sideB: int): int` | The distance between two spaces |
  | `clearLine(a: cell, sideA: int, b: cell, sideB: int): bool` | Whether one has a line to the other |
  | `lineCells(a: cell, b: cell): list<cell>` | The cells strictly between two, on the line the [reference host](../docs/host.md#vertical-space) walks |
  | `coverFrom(a: cell, sideA: int, b: cell, sideB: int, screens: list<cell>): int` | The [cover](#cover-and-areas) `b` has from `a`: 0 none, 1 Half, 2 Three-Quarters, 3 Total. `screens` are the cells of other creatures |

  In the other functions a creature's `side` is what `roomAt` gave, so one that is
  squeezed is measured by the space it has. `feetBetween` asks the host once, for the nearest
  cell of each space.
  Why: comparing every pair takes 4,096 questions for two Gargantuan creatures.

**Writing a map.**

- **Most maps are one picture.** A legend entry says [how many levels its cell
  fills](../docs/format.md#heights-in-a-legend), and what is left above is air:

  ```yaml
  levels: 8
  legend:
    ' ': {}                              # nothing: here, a pit 5 feet deep
    '.': { terrain: rock }               # the ground
    '^': { terrain: rock, levels: 2 }    # a ledge 5 feet above it
    '#': { terrain: rock, levels: 4 }    # a wall 15 feet high
  rows:
    - ['..........', '.####...^^', '.....  .^^', '..........']
  ```

- **A second picture** adds what stands on something else or hangs over it, such
  as a low wall on this ground, a floor, a window, or the top of a door. Its empty
  cells keep what the first one put there. This house has two storeys:

  ```yaml
  levels: 7
  legend:
    '.': {}
    '#': { terrain: rock, levels: 5 }    # an outer wall
    '2': { terrain: rock, levels: 2 }    # what the third stair stands on
    '=': { terrain: rock }
    'w': { low: 3 }
    '/': { terrain: stairs }
  rows:
    - ['########', '#/=2...#', '#....w.#', '########']   # the lower room, its first stairs, and a low wall
    - ['........', '../.....', '........', '........']
    - ['........', '.../===.', '.======.', '........']   # the floor between, open over the stairs
  ```

- **A wall or a floor fills a whole cell**, so each is 5 feet thick. Two storeys
  with 10-foot rooms are 5 levels: two of room, one of floor, two of room.
  Why: a thin one stands between two cells, and the format blocks movement and
  sight only in a cell. v2.1.0 leaves thin ones out.
- **A pit** is drawn below the ground, which then stands a level or more above
  the bottom of the map. A trapdoor is a filled cell that a rule opens, and what
  stood on it falls.
- **The map's top is the ceiling.** Nothing flies above it, so a map has as many
  levels of air as its flyers should have.

**Not changing.** The [format](../docs/format.md#vertical-space) and the [host contract](../docs/host.md#vertical-space).

**Makes false.** Nothing beyond what the [Goal](#goal) lists.

## Movement and falling

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** How a creature gets from one space to another, on the ground and off it, and what happens when nothing holds it up.

**Shape.**

- **One step at a time.** A creature moves by the intent `move`, whose params
  are a `mode` and `to`, a cell one step from its `pos`. Each step is a decision
  of its own, so a creature may act between two.
  Why: a Fly Speed of 60 feet reaches 15,625 cells in open air. A step offers at
  most 26 for each mode.
- **A step** must fit where it ends, whole or [squeezed](#position). A step that
  changes more than one coordinate must also fit, with as many squares on a side
  as it ends with, at every place reached by making only some of those changes,
  which is the grid's Corners rule for a whole space. Stairs are the exception.
- **Modes.** Each uses its own speed. What is left of a speed is that speed,
  with what Dash added, less every foot moved this turn in any mode.

  | `mode` | Speed | Extra cost for each foot | Steps |
  |---|---|---|---|
  | `walk` | Speed | None | To the same level, and by stairs |
  | `crawl` | Speed | 1 | As `walk`. The only mode of a Prone creature |
  | `climb` | Climb Speed, or Speed | 1 without a Climb Speed | To a place to hold, or from one to where the ground holds it up. One of the two is off the ground |
  | `swim` | Swim Speed, or Speed | 1 without a Swim Speed | Into, through, and out of `water` |
  | `fly` | Fly Speed | None | Any |
  | `burrow` | Burrow Speed | None | Into, through, and out of `earth`, which only this mode enters |

- **Cost.** A step costs 5 feet, 5 more when its mode costs extra, and 5 more
  when it ends [squeezed](#position) or a cell it enters is Difficult Terrain:
  one whose terrain is `difficult` or `stairs`, that has a `low` obstacle, or
  that is in the space of a creature that is neither Tiny nor an ally. The
  dearest cell sets the cost, and Difficult Terrain counts once.
- **Paths.** The same functions are the `step`, `passable`, and `cost` of a
  [path](../docs/format.md#paths), `way`, that takes the mover and the mode,
  so a way costs what its steps cost. No rule asks `reachable` for a flyer: the
  search would pass the [node limit](../docs/format.md#paths). `pathCost` and
  `pathCells` for a flyer are for near targets, with a farthest cost: a far
  target passes the limit too.
- **Stairs.** From a space with a lowest cell in `stairs`, a creature may walk
  to the level above, over any side or corner, when it fits there and, with the
  same squares on a side, directly above where it stands. It walks back down the
  same way. No other step of `walk` changes level.
- **Climbing.** A place to hold is a space with a cell of `ladder`, or with a
  cell that has a filled cell of the map among the eight around it, on its own
  level or the level below. The level below is what lets a creature climb over
  an edge.
  - The filled cell's `grip` says how. `good` needs no check. `poor` needs a DC
    15 Strength (Athletics) check on the first such step of a turn, and a
    failure spends the step's cost and leaves the creature where it was. `none`
    needs a Climb Speed.
  - The Spider Climb trait and spell need no check, and also hold to a filled
    cell above.
- **Jumping** is an intent of its own, `jump`, whose `to` is where the jump
  ends. The creature passes each place on the way as a step does: it must fit
  there, pays 5 feet of Speed for it, or 10 where it is squeezed, and may provoke
  an Opportunity Attack. To land squeezed is to land in Difficult Terrain. A
  jump's feet are halved unless the creature has just walked 10 feet, and count
  in whole squares.
  - **A Long Jump** covers up to the Strength score, on one level and in one of
    eight directions. It takes as many steps as the squares it covers and the
    creature's squares on a side, so 10 feet clears a pit two squares wide.
  - **A High Jump** rises up to 3 plus the Strength modifier, straight up, and
    may end with one step to the side where the ground holds the creature up,
    such as a ledge. One that ends in the air sets `hold` to `jumping`, so the
    creature may act there, until its next step or the end of its turn.
  - Landing in Difficult Terrain needs a DC 10 Dexterity (Acrobatics) check, or
    the creature is Prone. Passing over a `low` obstacle needs a DC 10 Strength
    (Athletics) check, and the obstacle may be no taller than a quarter of the
    jump. Otherwise the jump ends before the obstacle.
- **Other creatures.** A creature may pass through the space of an ally, of an
  Incapacitated or Tiny creature, and of one two or more sizes larger or
  smaller. A step that ends overlapping a creature the mover has been told of is
  offered only through such a space, and only when what is left of the mode's
  speed reaches a free space, counting every step to it as Difficult Terrain.
  Until the mover is in a free space, its only options are steps, while it has
  any. A creature that ends a turn overlapping another is Prone, unless it is
  Tiny or the larger of the two. So an overlap is not a failed check.
- **Falling.** A creature that nothing holds up falls at once, before anything
  else is decided: when it walks off an edge, is pushed over one, loses what it
  stood on, stops flying, or lets go.
  - It drops straight down to the first level where the ground or water holds it
    up. It takes 1d6 Bludgeoning damage for each 10 feet it fell, 20d6 at most,
    and is Prone unless it took no damage. A drop of 5 feet does nothing else.
  - A creature that falls into water may use its Reaction for a DC 15 Strength
    (Athletics) or Dexterity (Acrobatics) check to halve the damage.
  - A fall is one procedure of `combat`, and provokes no Opportunity Attack.
    Before the creature drops it emits `creature.falling: { who: creature, feet:
    int }`, which returns `slowed: bool` and `less: int`. A slowed creature, as
    by Feather Fall, sinks 60 feet at once and again on each of its turns, held
    up between by a source of `heldUp`, and takes no damage. `less` comes off
    the damage, as by Slow Fall.
  - It may land in the space of another creature, and then the rule for ending a
    turn there applies.
- **Being moved.** A push or a pull goes along the level unless its text says
  otherwise, stops at the first place where the space it has doesn't fit, and
  sets `hold` to `ground` unless the creature is flying.
- **In a scenario** a creature may be placed in the air with `hold: flying`. Any
  other with nothing under it falls before the first decision.

**Not changing.** A path's search and bounds.

**Makes false.** Nothing beyond what the [Goal](#goal) lists.

## Cover and areas

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** What an obstacle hides of a target, which cells an area covers, and which points a spell is offered.

**Shape.**

- **Cover** is how much of the target's space is covered, seen from a cell of
  the attacker. It is 0 to 4 quarters for each cell of the target, the most that
  anything on the way to it gives:

  | On the way to the target's cell | Quarters |
  |---|---|
  | No `lineOfSight` | 4 |
  | A cell with `low` or `cover` | `4 * low / 5`, rounded down, or `cover`, whichever is more |
  | A cell of another creature's space | 2 |

  On the way are the [`lineCells`](#position), so what shares a cell with the
  attacker or the target covers nothing, and neither does a mount for its rider.
  Half Cover is at least half of all the target's quarters, Three-Quarters Cover
  at least three quarters, and Total Cover all of them. An attacker with several
  cells uses the one that leaves the target least cover.
  - A 3-foot wall gives a Medium creature behind it Half Cover, a 4-foot one
    Three-Quarters, and a Large creature none.
  - From high enough, the line passes over the wall, and the target has no cover
    from it.
- **Areas** are sets of cells, measured from a point of origin that is a cell. A
  cell is in the area only when the origin has `lineOfSight` to it, and a
  creature is caught when any cell of its space is in. Cover against an area's
  saving throw is measured from the origin.

  | Shape | Its cells |
  |---|---|
  | Sphere | Within the radius of the origin, by `distance` |
  | Emanation | Within the distance of the creature's space, outside it, with a line from any of its cells |
  | Cylinder | Within the radius on the level, from the origin's level up through the height, or down when the origin is its top |
  | Cube | A block of cells. One aimed at a point stands on it, the origin in the middle of its lowest level, or next to the middle toward lower `x` and `y`. One that comes from a creature touches its space with a face, anywhere along it, and the origin is the creature's cell nearest the block |
  | Cone | Within the length by `distance`, and off the axis by no more than half the distance along it. The origin is left out |
  | Line | Within the length by `distance`, and off the axis by no more than half of 5 feet. The origin is left out. A wider Line adds rows beside it, lower `x`, then `y`, first |

  For a cell `d` from the origin and an axis `v`, with `s = d·v`, a Cone holds
  it when `s > 0` and `4 (d·d)(v·v) <= 5 s²`, and a Line when `s > 0` and `4
  ((d·d)(v·v) - s²) <= v·v`. Both are whole numbers.
- **Any point may be aimed at**, on the ground or in the air, that is in range,
  isn't filled, and has a line from the caster's space. What differs is how it
  is offered:

  - **An area that is over at once** (Fireball, a Cone, a Line) is offered one
    point for each different set of creatures it would catch, among those the
    caster recalls, itself and its allies included. The point is the one whose
    farthest catch is nearest, then the first in the space's order.
    Why: two points that catch the same creatures are the same choice. In open
    air they are hundreds of options, and as sets a few.
  - It has two params: `mark`, a key of `recall.contact`, and `at`, the points
    whose first catch is `mark`, in key order. `at` looks only within the area's
    size of `mark`. The slot level comes after both, so the points are worked
    out once.
  - A shape that comes from the caster is offered the same way, over directions
    in place of points: to each cell 15 feet away, 218 in open air, and to each
    creature the caster recalls. A Cube is offered over the blocks that touch
    the caster.
  - **What stays, or arrives** (a cloud, a wall, a summoned creature, a
    teleport) is offered each cell in range that the ground holds up, as a flat
    map would offer each square, with a [ranged](../docs/format.md#intents)
    `up`: the feet above that cell, in steps of 5, to the first filled cell or
    the end of the range. `up` is 0 for a spell whose text puts it on the
    ground. A cell is offered when the caster has a line to it, or to a cell
    above it that `up` can reach. A wall is aimed at its middle, and a prompt
    then asks which of four ways it runs.
  - An area put at a point with no line to it comes into being at the last cell
    the line reaches, as the SRD says of an unseen point. A creature that would
    arrive at one, or where its whole space doesn't fit, appears in the nearest
    free space that the caster has a line to.
- A test compares the sets offered with those of every point in range, worked
  out one by one.

**Not changing.** What a ranged param is, and that a gate can't read one.

**Makes false.** Nothing beyond what the [Goal](#goal) lists.

## Stat blocks and forms

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A creature's published numbers are an entity of their own, and changing form
lays another stat block over the creature without writing to it.
Why: a form that overwrote a statistic would make a character exported in that
form [fail its import](../docs/format.md#exports), and
everything it replaced would have to be copied back.

**Shape.**

- **`statBlock` is a kind of its own, `content: shared`.** A monster in play is a
  `creature` linked to one. A character has none and holds its own statistics as
  fields. `equipment` and `combat` add to the stat block what they add to a
  creature's statistics, and a [monster part](#monsters) attaches to the stat
  block, so a creature in that form has it.
- **A summon** creates a `creature` and links it to a stat block.
- **`statBlock` and `attack` are private kinds.** No request lists one. A form
  and an attack are offered by key, as [contacts](../docs/format.md#attempts) of
  reports whose `subject` is the stat block or the attack.
- **A form is an overlay.** A `shape` entity links the creature to the form's
  stat block, and holds what the form keeps, what becomes of gear, when it ends,
  and whether its temporary hit points vanish. A creature has at most one, and
  taking another ends the first. `core` owns the `shape`, `magic` the spell form
  that makes one, and `druid` the Wild Shape intents.
- **Each statistic has two values.** A creature's *own* comes from its fields, or
  from the stat block it was placed with. Its *current* one is the form's while
  it is in a form, as the table says, and its own otherwise. Each derived value
  reads one or the other. The hit point maximum reads its own Constitution.
  Every value that reads its own has a test in a form that differs.
- **What changes and what stays:**

  | | Wild Shape | Polymorph |
  |---|---|---|
  | Read from the form | Size, speeds, Strength, Dexterity, Constitution, Armor Class, senses, attacks, traits | The same, and Intelligence, Wisdom, Charisma, and every proficiency |
  | Skills and saves | The higher of its own modifier, with its own proficiencies and Proficiency Bonus, and the stat block's | The stat block's |
  | Stays | The entity: its seat, evidence, recall, position, and the keys others know it by. Hit points and their maximum, Hit Point Dice, creature type, conditions, lasting effects, concentration, spent slots and uses. Also Intelligence, Wisdom, Charisma, class features, feats, languages | The entity, and the same down to spent slots and uses |
  | Can't | Cast a spell | Cast a spell, speak, or use a class feature |
  | Gear | Dropped, merged, or worn, as the druid chooses. Merged gear has no effect | Merged |
  | Temporary hit points gained | The Druid level | The form's hit points |
  | Ends | After half the Druid level in hours, on another Wild Shape, when Incapacitated, on death, or as a Bonus Action | With concentration, after an hour, at no temporary hit points, or on death |
  | When it ends | Every statistic is its own again. The temporary hit points stay | Every statistic is its own again. The temporary hit points vanish |

  Whether a form can wear a piece of equipment is `referee` in the ledger.
- **Armor Class** in a form is the same composed value: the current stat block's
  is one source, armor counts only while the form wears it, and Unarmored
  Defense reads the current abilities.
- **Every way a form ends goes through one procedure of `core`, `endShape`.** It
  clears the temporary hit points when the `shape` says so, and destroys the
  `shape`, whose links go with it. Nothing else destroys one.
  Why: `destroy` emits no signal, so a second way to end a form would leave the
  temporary hit points behind.

**Not changing.** What a `shared` kind is, which [`docs/format.md`](../docs/format.md#kinds) defines.

**Makes false.** Nothing beyond what the [Goal](#goal) lists.

## Spell slots

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** One table gives the slots of every caster, of one class or several, with Pact
Magic beside it.

**Shape.**

- **Caster level** is `casterLevel`, a [composed derived
  value](../docs/format.md#composed-derived-values) of `magic` with `combine: sum`. The
  Bard, Cleric, Druid, Sorcerer, and Wizard modules each add their class's level
  as a source. The Paladin and Ranger modules add theirs to a second one,
  `halfCasterLevel`, whose own source is 0, and `magic`'s own source of
  `casterLevel` is half of that, rounded up. A Paladin 1 / Ranger 1 has caster level 1, and a Ranger 4 /
  Sorcerer 3 has 5.
  Why: the SRD halves "your levels in the Paladin and Ranger classes", so they
  are added before they are halved.
- **The Multiclass Spellcaster table** gives the slots at each level for that
  caster level. It matches every single class's own table, so there is no
  single-class case.
- **What is stored is what was spent and what was created**, by slot level, each
  a `carry` field. What is left is the table's number, and those created, less
  those spent, never below 0. Created slots are those a feature such as Font of
  Magic makes, which may be of a level the table does not give. A long rest
  clears both.
  Why: a level gained with slots spent then follows the table.
- **Pact Magic is a second pool**, with a count and one slot level from the
  Warlock level, and its own `carry` field for slots spent. A short rest or a
  long rest clears it.
- **Casting** chooses the slot level, then the pool, whose domain depends on the
  level. A Warlock 3 / Wizard 3 is offered level 2 from either.

**Not changing.** Which spells a character may prepare, which each class works out alone.

**Makes false.** Nothing found.

## Characters

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A character is made and levelled up in play, and travels between matches as an export.

**Shape.**

- **Building a character is play.** Creating one and levelling it up from 1 to
  20 are gated intents in character-building scenarios, which declare
  `build: true`, so a legal character is one the rules allowed to be built.
- **A choice of several is made one at a time**
  through a [prompt](../docs/decisions.md#ask). The ruleset also offers
  preset intents for configuring a class and for
  preparing spells, that make standard sets of choices at once.
- **Every character built by play passes `kind.checks`**, verified by
  simulated character-building matches with random seats across all twelve
  classes.
- **Export and import:** Characters outlive their match through core's
  [exports](../docs/format.md#exports), which an import proves by replaying the
  build:
  - whoever calls `exportEntities` chooses the entities that travel; non-shared
    links to entities outside the exported set are dropped on export, and
    required `ref` fields outside it are refused;
  - a scenario declares character `slots` whose `fields` (position, seat,
    side) override the exported values;
  - play state that travels without being rebuilt — hit points, temporary
    hit points, [slots spent and created](#spell-slots), spent uses, exhaustion, experience — and what a slot sets are declared
    `carry: true` on their fields, and so are the relations whose links play makes
    and breaks, such as what a creature carries and wields; everything else a
    character holds, the spells it knows among it, is rebuilt by replay and must match;
  - import works across compatible ruleset versions (`versionSatisfies`) when
    every named extension is loaded, replays the character's build steps
    (creation and each level-up) through the rules, overlays its `carry`
    fields and links, and refuses any choice the rules do not allow (`INV-2`).
  Why: a kind's checks alone cannot tell every character the intents could not
  have built, because legality depended on the order of choices.

**Not changing.** What `exportEntities` and an import do, which [Exports](../docs/format.md#exports) defines.

**Makes false.** Nothing found.

## Monsters

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Monsters, spells, and magic items are content filled into parts the ruleset declares once.

**Shape.**

- **Monsters, spells, and magic items are content built from parts.** The
  ruleset declares each recurring trait, action, spell form, and item
  mechanism once as a **part** in `monsters`, `magic`, or `equipment` with its
  numbers left open, and content documents fill parts in as data.
- A part is a declaration in the ruleset — not a pattern of the kit
  ([`docs/format.md`](../docs/format.md) "Patterns"), though a part may be
  written with one.
- A trait or an action of a monster attaches to its
  [stat block](#stat-blocks-and-forms), not to the creature.
- **Each part is a rule unit**: it has its own rule tests and at least one
  shipped content entry that uses it.
- **Unique single-stat-block mechanics and flavor/open-ended rules** (such as
  the open-ended use of Wish) are `excluded` in the ledger with a reason until
  examined.
  Why: a part written for one stat block is a rule nothing else tests, and
  unique cases are where a wrong generalization is most likely.

**Not changing.** The kit: a part is not a kit pattern.

**Makes false.** Nothing found.

## Two modes of play

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Combat plays itself; noncombat rules are there to be called.

**Shape.**

- **Combat is played.** It has a scheduler (`flow`), scheduled end conditions, seats with
  real choices, and an end, so it is tested by simulated matches as well as by
  rule tests.
- **Noncombat rules are correct and callable, not self-playing.** Each is an
  intent or procedure exercised by scripted decisions and the referee seat.
  Nothing schedules a noncombat session.
  The referee supplies the context for calling each rule.
- **Building a character is played**: simulated matches with random seats
  build legal characters that pass all checks.
- **Seams and timekeeping:** Entering combat (initiative, surprise), leaving
  it, and resting between fights are explicit rules. `game.time` counts whole
  seconds: each combat round advances it by `6`; outside combat,
  `advanceTime(seconds)`, `shortRest` (`3600`), and `longRest` (`28800`)
  advance `game.time` and expire any lasting effect with
  `expiresAt <= game.time`.
- **Diagonals:** SRD 5.2 counts every square on a 5-foot grid as 5 feet (no
  alternating 5/10 rule in the base ruleset; an extension may declare an
  alternating path rule via `space.paths`).

**Not changing.** What a flow, a prompt, or a referee seat is.

**Makes false.** Nothing found.

## Coverage

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A ledger says, for every SRD 5.2 rule unit, whether the ruleset models it, and `check` holds the ledger to its word.

**Shape.**

- The ledger lives at `rulesets/dnd-5e-2024/ledger.yaml` and lists every SRD
  5.2 rule unit (one independently testable rule clause, mapped to its SRD
  chapter, `mode: combat | noncombat`, and owning `module`).
  ```yaml
  format: 4
  ruleset: { id: dnd-5e-2024 }
  units:
    - id: combat.opportunity-attack
      chapter: Playing the Game
      mode: combat
      module: combat
      status: modelled
      tests: [tests/dnd-combat.test.ts::opportunity attack provokes on leaving reach]
  ```
- Each unit has one status:
  - `modelled`: must list one or more existing tests in `tests/`;
  - `stubbed`: present in the ruleset with no combat effect;
  - `referee`: calls for a ruling no data can make;
  - `excluded`: out of scope, with an explicit `reason`.
- `npm run check` fails when a unit has no valid status, a `modelled` unit
  lists no test or names a test that does not exist, an `excluded` unit has no
  `reason`, or a `module` does not exist in `ruleset.yaml`.
- Coverage is the share of units modelled, reported per chapter and per mode.
  It is the ruleset's measure, checked by `check` as above; it is not one of
  core's quality bars.

**Not changing.** Core's quality bars.

**Makes false.** [`docs/architecture.md`](../docs/architecture.md#quality-bars) and [`docs/ci.md`](../docs/ci.md): what `npm run check` runs.

## Testing

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Five layers, each catching what the others cannot.

**Shape.**

| Layer | Holds |
|---|---|
| Rule tests | One or more per `modelled` unit: scripted decisions and known `rolls` overrides ([`docs/api.md`](../docs/api.md) "Roll overrides"; no seed-searching), asserting on the log and the state. |
| Content conformance | Every shipped stat block's derived numbers (HP, AC, PB, saves, attack bonuses, spell DCs, passive Perception) equal the published SRD 5.2 values in self-contained conformance fixtures inside this repo (no cross-repo CI dependency on `ttrpg-library`, while preserving field compatibility). |
| State properties | Every `kind.checks` holds at every [settlement](../docs/format.md#settlement) and after every simulated match, character-building matches included. |
| Rule coverage | Core's `CoverageTracker` ([`docs/api.md`](../docs/api.md) "Rule coverage") runs across the test suite and reports any unexercised intent, procedure, reaction, or branch. |
| Recorded matches | Regression in `data/matches/dnd-5e-2024.jsonl` (seeds 1 to 40) over scenarios chosen to span the ledger's combat units. |

For rules involving concealment, check both the full result and the deciding
creature's evidence. Give two creatures on one seat different lines of sight.
Verify that each creature's offer and behavior scores come from its own
reports, even when the seat controls both. Resolve the same attempt with a
scripted choice and a utility driver making that choice. The effects agree
with matching dice.
The [disguised dragon](../docs/format.md#attempts)
illustrates the general model and makes no ruling about a particular SRD
spell.

**Not changing.** How a test is written ([`docs/testing.md`](../docs/testing.md)), and what a recorded match holds.

**Makes false.** Nothing found.
