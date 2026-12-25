# Spec: the SRD 5.2 ruleset

The rules of D&D 5e (SRD 5.2) as a modular ruleset (`dnd-5e-2024`), the
document levels it uses, its coverage ledger, and the five-layer testing that
proves it. An area of [`SPEC.md`](../SPEC.md).

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

What is built of it is described in [its page](../docs/rulesets/dnd-5e-2024.md):
four modules, with stat blocks, weapons and spells in content documents.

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
  [size and height](../docs/rulesets/dnd-5e-2024.md#position), [changing form](#stat-blocks-and-forms),
  and [multiclass slots](#spell-slots), need nothing that
  [`SPEC.md`](../SPEC.md) and the format don't have.
- **Its completeness is its own.** How much of the SRD it models is measured
  by its ledger and carried by its `version`; core's quality bars do not
  depend on it ([v2.1.0](../SPEC.md#v210--the-build-out)).
- **Only the SRD 5.2.** A rule from outside it is not in the base ruleset.

**Not changing.** Core. A rule the format cannot express becomes a section of [`SPEC.md`](../SPEC.md) first.

**Makes false.** Nothing.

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

**Not changing.** What the built rules do, except where a module's rules replace them.

**Makes false.** Nothing beyond what the [Goal](#goal) lists.

### The `equipment` module

Requires `[core]`. What is built of it is on [the ruleset's page](../docs/rulesets/dnd-5e-2024.md#equipment).
Left to build:

- item parts, adventuring gear, tools, magic items, crafting, and the travel rules for vehicles and mounts: the units
  of module `equipment` that the ledger lists `unbuilt`.

### The `combat` module

Requires `[core, equipment]`. Owns:

Initiative and surprise, action/bonus/reaction/movement economy, the vertical space of 5-foot cells and a creature's room in it ([Position](../docs/rulesets/dnd-5e-2024.md#position)), moving, climbing, jumping, flying, and falling ([Movement and falling](../docs/rulesets/dnd-5e-2024.md#movement-and-falling)), cover ([Cover](../docs/rulesets/dnd-5e-2024.md#cover)) and areas ([Areas](#areas)), grappling, mounts, light/obscurement/hiding/invisibility (as what each creature is [reported](../docs/format.md#reports) and can [recognize](../docs/format.md#recognition)), opportunity attacks, death saves, combat flow, validation and end schedules for each turn and round, encounter seams.

To `creature` it adds speeds, whether it can hover, position, `hold`, initiative,
and the turn's budgets, and to `statBlock` the speeds and hovering. What is built
of it is on [the ruleset's page](../docs/rulesets/dnd-5e-2024.md).

### The `magic` module

Requires `[core, equipment, combat]`. Owns:

`spell` (`content: shared`), spell forms (attack, save, darts, heal, burst/cone/line/cube/sphere AoE, ward, counter, teleport, terrain, summon, shapeshift), preparation, [spell slots](#spell-slots) and pact magic, rituals, upcasting, concentration, timed durations (`expiresAt` in seconds).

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

**What.** What is left of where a creature stands. The space, a creature's room
in it, squeezing, and growing into a form are [built](../docs/rulesets/dnd-5e-2024.md#position).

**Shape.**

- A trait that lets a creature through a space as narrow as 1 inch, such as
  Amorphous, takes away what moving squeezed costs.
- A creature that grows any other way than by taking a form, as when a form ends
  and it is larger again, keeps its anchor or moves as taking a form does, and
  where there is no room the change does not happen.

**Not changing.** The [format](../docs/format.md#vertical-space) and the [host contract](../docs/host.md#vertical-space).

**Makes false.** Nothing found.

## Areas

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Which cells an area covers, and which points a spell is offered.
[Cover](../docs/rulesets/dnd-5e-2024.md#cover) is built, measured from the origin for an area's saving
throw.

**Shape.**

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

- **A character has no stat block** and holds its own statistics as fields.
  A [monster part](#monsters) attaches to the stat block, so a creature in that
  form has it, and `equipment` and `combat` add to the stat block what they add
  to a creature's statistics.
- **A summon** creates a `creature` that names a stat block.
- **`attack` is a private kind**, as `statBlock` is. No request lists one of either. A form
  and an attack are offered by key, as [contacts](../docs/format.md#attempts) of
  reports whose `subject` is the stat block or the attack.
- **A form is an overlay.** A `shape` entity links the creature to the form's
  stat block, and holds what the form keeps, what becomes of gear, when it ends,
  and whether its temporary hit points vanish. A creature has at most one, and
  taking another ends the first. `core`'s
  [`shape`](../docs/rulesets/dnd-5e-2024.md#changed-forms) is built; `magic` adds the spell form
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
- **Noncombat rules are correct and callable, not self-playing**, as
  [the ruleset's page](../docs/rulesets/dnd-5e-2024.md#noncombat-rules) says.
- **Building a character is played**: simulated matches with random seats
  build legal characters that pass all checks.
- **Seams:** Entering combat (initiative, surprise) and leaving it are
  explicit rules.
- **Diagonals:** SRD 5.2 counts every square on a 5-foot grid as 5 feet (no
  alternating 5/10 rule in the base ruleset; an extension may declare an
  alternating path rule via `space.paths`).

**Not changing.** What a flow, a prompt, or a referee seat is.

**Makes false.** Nothing found.

## Coverage

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Every unit of the ledger is built, or the ledger says why not.

**Shape.** The ledger and what `check` holds it to are [on the ruleset's
page](../docs/rulesets/dnd-5e-2024.md#coverage-ledger). What is left:

- #246 lists the classes and monsters in `ruleset.yaml`, takes them out of the
  ledger's `planned`, and makes `check` fail while any unit is `unbuilt`.

**Not changing.** Core's quality bars.

**Makes false.** Nothing found.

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
