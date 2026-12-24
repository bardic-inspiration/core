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
  [footprints and height](#position), [changing form](#stat-blocks-and-forms),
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
its own and is checked against them ([The content level](../SPEC.md#the-content-level)).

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

**Makes false.** Nothing beyond what [The content level](../SPEC.md#the-content-level) lists.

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

Initiative and surprise, action/bonus/reaction/movement economy, 5-foot square pathing (every square 5 feet per SRD 5.2; difficult terrain 10 feet), footprints and height ([Position](#position)), cover, grappling, mounts, light/obscurement/hiding/invisibility (as what each creature is [reported](../docs/format.md#reports) and can [recognize](../docs/format.md#recognition)), opportunity attacks, death saves, combat flow, validation and end schedules for each turn and round, encounter seams.

To `creature` it adds speeds, position, `altitude`, initiative, and the turn's
budgets, and to `statBlock` the speeds.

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

**What.** Where a creature stands, how much room it takes, and how high it is.
Why: footprints and height are rules of this ruleset, written as data. The host
contract stays as it is, and every map stays flat.

**Shape.**

- **The footprint.** `pos` is one `cell`, the lowest `x` and `y` the creature
  covers. A table gives the squares on a side by the creature's
  [current](#stat-blocks-and-forms) size: 1 for Tiny, Small, and Medium, 2 for
  Large, 3 for Huge, 4 for Gargantuan. The derived `cells` lists the squares it
  covers.
  "4 per square" for Tiny creatures is `excluded` in the ledger.
- **Height.** `space` is flat. `altitude` is an `int` on the creature, in feet
  above the ground: 0 or more, a multiple of 5, 0 by default. A creature is as
  tall as it is wide, so one at altitude `h` with `n` squares on a side fills
  the levels from `h` to `h + 5 * (n - 1)`. The difference in height of two
  creatures is the least between a level of one and a level of the other.
- **Distance** between two creatures, for range, reach, and every other
  measure, is the greater of the least `distance` between a square of one and a
  square of the other, and their difference in height.
- **Sight.** One creature has a line to another when any square of one has
  `lineOfSight` to any square of the other.
- **Overlap.** Two spaces overlap when they share a square and their difference
  in height is 0. Creatures at different heights may share a square.
- **Moving.** The anchor steps to a neighbour, and every square of the footprint
  must be in bounds there. A diagonal step also needs the whole footprint to fit
  at both squares it passes between. A step costs what the dearest square it
  enters costs. These are the `passable` and `cost` of a
  [path](decisions.md#path-distance) that takes the mover.
- **Other creatures.** A creature may pass through the space of an ally, of an
  Incapacitated or Tiny creature, and of one two or more sizes larger or
  smaller. The space is Difficult Terrain unless that creature is Tiny or an
  ally. No move is offered that ends in a space overlapping one the mover has
  been told of. A creature that ends a turn overlapping another is Prone, unless
  it is Tiny or the larger of the two. So an overlap is not a failed check.
- **No squeezing.** The SRD 5.2 has no rule for it: a creature needs its whole
  space.
- **Growing.** A creature whose size grows keeps its anchor when its new
  footprint is in bounds there. Otherwise the anchor moves to the first cell, in
  the space's order, whose footprint is in bounds and covers every square the
  creature covered. When there is none, the change of size or form does not
  happen, and what it cost is spent.
- **Flying.** An intent raises or lowers `altitude`, for 5 feet of movement each
  5 feet, by a creature with a Fly Speed. A creature above the ground that is
  Incapacitated, Prone, or without a Fly Speed falls at once unless it can
  hover: `altitude` becomes 0, it takes 1d6 Bludgeoning damage for each 10 feet
  it fell, 20d6 at most, and it is Prone unless it took no damage.
- **Areas.** A spell aimed at a point is aimed at a cell on the ground. A Sphere
  catches each creature within its radius of the point by the distance above.
  Other shapes catch a creature when they cover one of its squares and reach one
  of its levels.
- **What an agent is told.** `known` holds the creature's own squares on a side,
  `me` its own altitude, and `contact` both for each creature it reports, so a
  gate works out a footprint and a distance from evidence alone.
- **Written once.** The cells of a footprint, the distance between two spaces,
  and whether one has a line to the other are [functions](../SPEC.md#functions)
  of `combat`, over cells, squares on a side, and altitudes, which the rules,
  the gates, and the behavior set all call. Each rule that measures has a test
  with a creature above the ground.
  Why: a rule that calls `distance` alone ignores height, and nothing fails.
- **Obstacles have no height.** `blocksMove` and `blocksSight` hold for a whole
  cell, so nothing flies or sees over a boulder, and no map has two floors. A
  rule unit that needs either is `referee` in the ledger.

**Not changing.** The [host contract](../docs/host.md), what a map holds, and [vertical space](../docs/format.md#vertical-space), which this ruleset does not use.

**Makes false.** Nothing beyond what the [Goal](#goal) lists.

## Stat blocks and forms

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A creature's published numbers are an entity of their own, and changing form
lays another stat block over the creature without writing to it.
Why: a form that overwrote a statistic would make a character exported in that
form [fail its import](../SPEC.md#entity-export-and-choice-replay-import), and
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
  `exportEntities` and choice-replay import ([`SPEC.md`](../SPEC.md) "Entity
  export and choice-replay import"):
  - whoever calls `exportEntities` chooses the entities that travel; non-shared
    links to entities outside the exported set are dropped on export, and
    required `ref` fields outside it are refused;
  - a scenario declares character `slots` whose `fields` (position, seat,
    side) override the exported values;
  - play state that travels without being rebuilt — hit points, temporary
    hit points, [slots spent and created](#spell-slots), spent uses, exhaustion, experience — is declared
    `carry: true` on its fields; everything else a character holds is
    rebuilt by replay and must match;
  - import works across compatible ruleset versions (`versionSatisfies`) when
    every named extension is loaded, replays the character's build steps
    (creation and each level-up) through the rules, overlays its `carry`
    fields, and refuses any choice the rules do not allow (`INV-2`).
  Why: a kind's checks alone cannot tell every character the intents could not
  have built, because legality depended on the order of choices.

**Not changing.** What `exportEntities` and an import do, which [`SPEC.md`](../SPEC.md#entity-export-and-choice-replay-import) defines.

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
