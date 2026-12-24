# Changelog

Notable changes to core, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and version numbers
follow [Semantic Versioning](https://semver.org/) as
[Releases](docs/workflow.md#releases) reads it.

## [2.0.0] - 2026-12-24

Rules now say what each agent is told, and an agent's options, a behavior's
scores and a driver read that and public facts, never the world. Documents move
to format 4, and nothing written for v1.1.1 (format 2) loads unchanged:
[Moving from v1.1.1 to v2.0.0](docs/migration.md) goes through the changes for
an author, an engine and a host.

### Added

- Reports: `observe` and `withdraw` tell an agent something and take it back,
  and `forget`, `replaceMemory`, `fabricate` and `restoreMemory` edit what it
  recalls. The log holds each one, and `match.experience(agentId)` reads what an
  agent holds and recalls (#169).
- Public kinds, fields and map layers, which every agent knows, and contacts: a
  param offers what an agent knows of a private entity by its key, and
  `targets(param)` finds the entity in the effects (#169).
- Agent kinds (`kinds.<k>.agent`), visibility for each agent and for whole
  entities, `aware()`, and `match.agentView(agentId)` (#82).
- Returned values: a `prompt` and an `emit` take values back with `as` (#169).
- Ranged parameters (`range: { min, max, step? }`), offered as one option with
  bounds, and `chooseParam` for a behavior to pick a value (#82).
- `validate`, `evaluateEnd` and `end[].at`, to check the state or evaluate an
  end before the outer action settles (#169).
- Vertical space: maps with `levels`, and cells with a `z` (#169).
- Log metadata: the seed entry names the core, format, ruleset, extensions, map
  and scenario, and `replay` and `fork` refuse a log that does not match, before
  running a rule. `hashMap` and `hashScenario` are exported (#82).
- `createCoverage`, which counts the rules that matches ran, and
  `new Match(..., { rolls })`, which sets the dice for a test (#82).
- Compile-time refusal of derived-value cycles, a misplaced `done`, and
  unconditional recursion (#82, #99).
- The Battleship ruleset (#169).

### Changed

- **Breaking:** core reads format 4 alone. Documents, logs and snapshots of
  another format are refused, naming both formats (#169).
- **Breaking:** every intent declares its `actor`, and a prompt names an `agent`
  where it named a `seat` (#82, #169).
- **Breaking:** offers, gates and behavior scores read the acting agent's
  reports and recall, public kinds and the public map. One that reads anything
  else is refused when it compiles (#169).
- **Breaking:** an `end` condition without an `at` is evaluated when a whole
  outer action has settled, not after each write. Kind checks run then too, and
  one that fails stops the match (#169).
- **Breaking:** a `SeatRequest` holds evidence, public facts and options, with
  no `seat`, `state` or `scores`. A `Decision` names its `agent` and is frozen,
  and a driver answers with an index or `{ index, values }` (#101, #169).
- **Breaking:** `submit` takes `values` second and the stream position third,
  `adjudicate` takes an agent's id in place of a seat, and `new Match` takes
  options in place of a snapshot, which `Match.restore` alone restores (#82).
- **Breaking:** a space host answers four questions of geometry: `distance`,
  `adjacent`, `cellsInRange` and `lineOfSight(a, b, isBlocked)`. Core applies
  what blocks movement and sight (#82).
- **Breaking:** seats without a declared order are in UTF-16 order, so the order
  of keys in a scenario never changes play (#101).
- **Breaking:** a name every JavaScript object already has, such as
  `constructor`, is refused as a name or a scenario's entity id, and so is a
  literal map key outside the map's enum or the ruleset's fixed seats (#181).
- `hashLog` hashes canonical JSON without core's version, so every log hash is
  new, and releasing core does not change one (#82, #99).
- A `submit` with anything but an integer index is refused as `no-option`, and
  records nothing (#181).
- The runtime dependency `@marcbachmann/cel-js` is pinned to `8.0.0` (#181).
- `checkers`, `holdem`, `junkyard` and `dnd-5e-2024-slice` are ported to
  format 4 as new versions (#169, #180).
- A write redoes only the derived values, checks and end conditions that depend
  on it (#82).

### Fixed

- A match restored from a snapshot keeps a seat's uncommitted draw, and a
  referee's changes at a pending decision replay where they were made (#92,
  #101).
- A referee's batch is checked whole against its final state, so a later change
  can repair an earlier one (#101).
- A map-typed value keeps an entry under any key, `__proto__` included (#178).

### Security

- An extension or a pattern with a `__proto__` key no longer changes
  `Object.prototype` for the whole process, which it did even when `compile`
  refused it (#181).

## [1.1.1] - 2026-12-15

### Changed

- Updated runtime dependency `immer` to `^11.2.14` (#51).

## [1.1.0] - 2026-12-15

Core as a public npm package (`@bardic-inspiration/core`), with browser-safe
document validation, closed error codes, intent-based choice helpers, and
built-in batch simulation.

### Added

- Public npm package `@bardic-inspiration/core` (`engines: node >= 22`) with
  unbundled ES2022 modules and `.d.ts` declarations in `dist/`, a closed
  `exports` map (`.`, `./kit`, `./node`, `./schemas/*.json`), and document
  JSON Schemas for `ruleset`, `extension`, `kit`, `behaviorSet`, `map`, and
  `scenario` (#49).
- Closed error codes on every `RuleError` (`RuleErrorCode`) and every
  `CompileError` issue (`CompileIssue` with `CompileErrorCode`), exported from
  `@bardic-inspiration/core` (#39).
- `findOptions(decision, query)` and `match.choose(query)` to select options
  by intent name and parameter match, throwing `no-decision`, `no-option`, or
  `ambiguous-option` without mutating state or the log (#40).
- `registry.tables` exposed as plain `Value`s reflecting the compiled ruleset
  after extensions (#40).
- Deterministic, browser-safe batch simulation with `simulate(options)` and
  `aggregate(results)` in `@bardic-inspiration/core`, supporting verification,
  `keepMatch`, and non-stopping `RuleError` capture (#42).
- `@bardic-inspiration/core/kit` exporting `standardKit` with no Node
  dependencies (#42).
- `@bardic-inspiration/core/node` exporting `readYaml`, `readProject`,
  `loadProject`, and multi-threaded `simulateInWorkers` (#42).

### Changed

- Replaced runtime Ajv schema compilation with ahead-of-time standalone
  validators so `@bardic-inspiration/core` calls neither `new Function` nor
  `eval` (runs in strict-CSP browsers and Web Workers) and no longer depends
  on `ajv` at runtime (#41, #46, #49).

### Fixed

- Sorted keys in `aggregate` and `summarize` by UTF-16 code unit rather than
  `localeCompare`, so output key order is identical across locales (#48).

## [1.0.0] - 2026-11-22

The first release: an internal pre-release.

### Added

- The ruleset format, format 2: kinds, relations, globals, enums, tables,
  intents, menus, signals, reactions, procedures, and the flow, written in
  YAML with typed CEL expressions, and checked against a JSON Schema
  (#1, #4).
- A compiler that expands patterns from the kit, layers extensions over what
  a ruleset leaves `open`, type-checks every expression, and refuses invalid
  documents with every reason listed (#1).
- One runtime that plays any compiled ruleset, logging every write, roll,
  decision, and signal, with each entry's cause (#1, #4).
- Folding, replay, forks, and snapshots of a match, with each seat's random
  stream kept in the state, so a match restored or forked plays on exactly
  as the original would have (#1, #4).
- Hidden information: fields and globals visible only to some seats, with a
  seat's options and scores worked out through its view (#2).
- Referee seats that author changes and make rulings during play (#4).
- Behavior sets as documents of their own, compiled against a ruleset and
  bound to seats by the scenario or the run, with random and utility
  drivers (#4).
- `Match.explain`, giving every candidate at a decision with each gate's
  result and the host calls it made, and `compileExpression` for
  expressions of an engine's own (#4).
- Space: maps as documents checked against the ruleset's space, cell
  layers that play may write, places, planes with no grid, the space host
  contract with a reference grid host, and `compareHosts` to check an
  engine's host against it (#4, #5).
- Core runs unchanged in a browser or a Web Worker, and writes the same
  logs there as in Node (#4).
- Four example rulesets: checkers, no-limit Texas Hold 'Em, a D&D 5e
  (SRD 5.2) combat slice with an extension, and junkyard, an open game of
  machines built from parts (#1, #2, #15).
- Recorded matches for seeds 1 to 40 of every scenario, and `npm run check`,
  the gate that compiles, loads, and plays everything against them (#2, #7).
- Documentation of the format, the API, the space host, and how a match
  runs (#25).

[2.0.0]: https://github.com/bardic-inspiration/core/compare/v1.1.1...v2.0.0
[1.1.1]: https://github.com/bardic-inspiration/core/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/bardic-inspiration/core/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/bardic-inspiration/core/releases/tag/v1.0.0
