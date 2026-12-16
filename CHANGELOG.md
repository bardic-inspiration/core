# Changelog

Notable changes to core, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and version numbers
follow [Semantic Versioning](https://semver.org/) as
[Releases](docs/workflow.md#releases) reads it.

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

[1.1.1]: https://github.com/bardic-inspiration/core/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/bardic-inspiration/core/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/bardic-inspiration/core/releases/tag/v1.0.0
