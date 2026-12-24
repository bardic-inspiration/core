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
  gap in the format, never code in the ruleset (`INV-1`).
- **Its completeness is its own.** How much of the SRD it models is measured
  by its ledger and carried by its `version`; core's quality bars do not
  depend on it ([v2.1.0](../SPEC.md#v210--the-build-out)).
- **Only the SRD 5.2.** A rule from outside it is not in the base ruleset.
- **The 5e slice grows into `dnd-5e-2024`.** There is one 5e ruleset, not a
  slice and a full one side by side.

**Not changing.** Core. A rule the format cannot express becomes a section of [`SPEC.md`](../SPEC.md) first.

**Makes false.** Every statement about the 5e slice, which this ruleset replaces:

- [`docs/format.md`](../docs/format.md#the-rulesets): its entry, its row in the opening table, and the examples written for `dnd-5e-2024-slice`.
- [`docs/testing.md`](../docs/testing.md#worked-example-the-five-shipped-rulesets), [`docs/batches.md`](../docs/batches.md), [`docs/documentation.md`](../docs/documentation.md#code), and `README.md`: the slice's name and path.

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
| Content | `content` documents: `shared` read-only definitions (spells, base item definitions) and `template` instances (monster stat blocks, items, character exports). |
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
- **Scenarios place content by reference.** One `template` stat block stands
  for many creatures, each with its own id, position, seat, and mutable state.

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

Abilities, skills, sizes, damage types, d20 tests, rolls-in-flight signals (`d20.prepare`, `d20.rolled`), `wound.incoming`, 15 conditions, exhaustion, HP and temporary HP, resistance/vulnerability/immunity, `game.time` (seconds), rest procedures.

### The `equipment` module

Requires `[core]`. Owns:

Armor and shields (proficiency; `ac` as a composed derived value with `combine: max`, which armor, natural armor, Unarmored Defense, and spells add sources to), weapons, weapon properties and mastery, attunement, carrying capacity, item parts.

### The `combat` module

Requires `[core, equipment]`. Owns:

`creature` agent kind, initiative and surprise, action/bonus/reaction/movement economy, 5-foot square pathing (every square 5 feet per SRD 5.2; difficult terrain 10 feet), multi-square footprints, cover, grappling, mounts, light/obscurement/hiding/invisibility (as what each creature is [reported](../docs/format.md#reports) and can [recognize](../docs/format.md#recognition)), opportunity attacks, death saves, combat flow, validation and end schedules for each turn and round, encounter seams.

### The `magic` module

Requires `[core, combat]`. Owns:

`spell` (`content: shared`), spell forms (attack, save, darts, heal, burst/cone/line/cube/sphere AoE, ward, counter, teleport, terrain, summon, shapeshift), preparation, single- and multiclass slot tables, pact magic, rituals, upcasting, concentration, timed durations (`expiresAt` in seconds).

### The `characters` module

Requires `[core, equipment, combat, magic]`. Owns:

Play-based character creation and level-up intents (levels 1–20), species traits, backgrounds, feats, ability score improvements, spell-preparation and class-configuration presets.

### Class modules

Twelve modules, one per class: `barbarian`, `bard`, `cleric`, `druid`, `fighter`, `monk`, `paladin`, `ranger`, `rogue`, `sorcerer`, `warlock`, `wizard`. Each requires `[core, combat, characters]` (+ `magic` / `equipment` as needed).

Each class's features and SRD 5.2 subclass (levels 1–20). **No class module requires another class module.** Class features hook into lower layers solely via reactions to lower-layer signals, new intents, menu entries, kind fields, and sources added to composed derived values ([`docs/format.md`](../docs/format.md#composed-derived-values)).

### The `monsters` module

Requires `[core, equipment, combat, magic]`. Owns:

Reusable monster trait and action parts.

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
    hit points, spent slots and uses, exhaustion, experience — is declared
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

## Open questions

Not contract. Resolve one by editing this file, then delete it here.

- **Which additional format changes do the hard cases need?** Beyond the
  primitives already specified in [`SPEC.md`](../SPEC.md) (agents, returned
  values, reports, settlement, modules, composed derived values, content, path costs,
  ranged parameters), spikes for multi-square footprints, changing form / Wild Shape, and
  multiclass slot aggregation may surface format gaps; each is specified in
  `SPEC.md` before building the rules that depend on it.
- **Which module owns the `creature` kind?** [`combat`](#the-combat-module)
  does, but `core` keeps hit points and conditions, and `equipment` adds `ac`,
  on a creature, and neither requires `combat`. Core's [Modules](../docs/format.md#modules)
  let a module add only to a kind it requires. Settle it before the `core`
  module.
- **Does `dnd-5e-2024` use [vertical space](../docs/format.md#vertical-space)?** SRD
  5.2 has flying, falling, and climbing. A vertical space models them as
  position, at the cost of a level in every map and offer. A flat space keeps
  height as a field on the creature. Settle it before the `combat` module,
  which owns position.
