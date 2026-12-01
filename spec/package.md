# Spec: core as a package

Release: v1.1.0.

How a game in another repository installs core, imports it, and uses it to
test its rulesets in batches: the published package, its entry points, the
batch simulator, and what tests need from core's API. An area of
[`SPEC.md`](../SPEC.md). What core exports today is in
[`docs/api.md`](../docs/api.md).

The testing goals — what counts as balanced, varied, or fun — are the
game's. Core supplies the data and the capabilities: playing many matches,
verifying them, and handing back records and logs as plain data.

Everything here adds to v1.0.0's API and changes nothing it exports, so it
is a minor version.

## The published package

- Core is published to npm as **`@bardic-inspiration/core`**, public, one
  version per release tag. A game installs it by version range
  (`"@bardic-inspiration/core": "^1.1.0"`).
  Why: a git dependency on TypeScript source makes every consumer bundle
  core on install (semantic-dungeon-crawler's `engine/vendor.mjs`), and a
  pinned commit can't take a compatible fix.
- `package.json` drops `"private": true` and takes that name. Its `engines`
  is `node >= 22`, because the published code needs no type stripping.
- The package holds:
  - `dist/`: core's source compiled to unbundled ES2022 modules, with a
    `.d.ts` beside each; relative imports end in `.js`;
  - `schemas/`: a JSON Schema per document type;
  - `docs/`, `README.md`, `CHANGELOG.md`, and `LICENSE`, so a consumer and
    its agents read the docs for the version they installed.
  It holds no TypeScript source, tests, scripts, rulesets, or recorded
  matches.
- Unbundled modules let a game's bundler leave out what the game doesn't
  import. Development in this repository keeps running TypeScript directly;
  `npm run build` writes `dist/` and `schemas/`, which are not committed.

### Entry points

`package.json` declares `exports`; nothing outside it can be imported.

| Entry | Holds | Runs in |
|---|---|---|
| `@bardic-inspiration/core` | Everything [`docs/api.md`](../docs/api.md) "Every export" lists, plus what this file adds to it. | Node, a browser, a Web Worker |
| `@bardic-inspiration/core/kit` | `standardKit`: the pattern kit of [`kit/patterns.yaml`](../kit/patterns.yaml), as parsed data, for `compile({ kit: standardKit, ... })`. | Anywhere |
| `@bardic-inspiration/core/node` | Reading documents from disk, and simulation in worker threads ([Reading a project from disk](#reading-a-project-from-disk), [Simulating in parallel](#simulating-in-parallel)). | Node |
| `@bardic-inspiration/core/schemas/<type>.json` | The JSON Schema of each document type: `ruleset`, `extension`, `kit`, `behaviorSet`, `map`, `scenario`. An editor's YAML support can validate a game's documents with them. | Data |

- Core's semver covers its exports ([`AGENTS.md`](../AGENTS.md)
  "Versioning"), so closing off paths that were never exported breaks no
  contract.
- Nothing reachable from the main entry or `./kit` imports Node (`INV-5`).

### Validators without `new Function`

- Core's document validators are generated ahead of time from the schemas
  (Ajv's standalone code), into a module under `src/` that is committed.
  Core never compiles a validator at runtime.
- `check` fails when the committed validators differ from what the schemas
  generate, as it fails when recorded matches are stale.
- Neither the main entry nor anything it imports calls `new Function` or
  `eval`, so a page with a strict content security policy (no
  `unsafe-eval`) runs core with every document validated.
  Why: a consumer otherwise ships a build with validation stubbed out for
  the browser (semantic-dungeon-crawler's `core.browser.mjs`).

### Releases publish

- When the owner publishes the GitHub release for a tag, a workflow runs
  `check`, builds the package, and publishes it to npm with provenance,
  through npm's trusted publishing (no stored token).
- The workflow refuses to publish when the tag, the `version` in
  `package.json`, and the release's changelog section don't name the same
  version.

### The gate checks the package

`check` builds the package, packs it (`npm pack`), installs the tarball into
a temporary directory outside the repository, and there, with plain `node`
(no type stripping, no bundler):

- imports every entry point and compiles and plays one shipped scenario
  through them;
- confirms the main entry's bundled code contains neither `new Function`
  nor `eval`.

It writes nothing inside the repository.

## Simulating a batch

In the main entry, so it runs anywhere core does:

```ts
for (const result of simulate({
  registry,
  scenarios: [expedition, vault],                       // loaded Scenarios
  drivers: { scholar: 'scholar', random: 'random', duel: { p1: 'scholar', p2: myDriver } },
  behaviors,
  seeds: 40,                                            // 1..40, or a list
})) {
  // result: { scenario, driver, seed, record?, log, match?, failures, error? }
}
```

- `simulate(options: SimulateOptions): Generator<SimResult>` plays every
  scenario, with every driver, on every seed: scenarios in the order given,
  then drivers in key order, then seeds in order.
- `seeds` is a count `n` (seeds `1` to `n`) or a list of seeds.
- A **driver** is one of:
  - `'random'`, a `RandomSeat` for every seat that is not a referee;
  - a behavior's name, a `UtilitySeat` with that behavior (looked up in
    `behaviors`) for every seat that is not a referee;
  - a `Seat`, for every seat that is not a referee;
  - an object binding seats by name, as `bindSeats`'s `bind` does, with the
    seats it leaves out bound as `bindSeats` binds them;
  - a function from the `Scenario` to such an object.
  An unknown behavior name, or a seat a binding names that the scenario
  lacks, throws `CompileError` before any match is played.
- Each match is played as `playMatch` plays it, and yields a `SimResult`:
  - `scenario` (its id), `driver` (its key), `seed`;
  - `record`: the `MatchRecord`, when the match ended;
  - `log`: the event log, always;
  - `match`: the `Match`, only with `keepMatch: true`;
  - `failures`: with `verify` (default `true`), a string for each kind check
    `match.violations()` reports at the end, and `'fold'` when folding the
    log does not give the final state; empty otherwise;
  - `error`: `{ code, message }` when play threw a `RuleError`
    ([Error codes](#error-codes)), and then no `record`.
- A match's failure or error never stops the batch: the next match is
  played. The game decides what a failure means.
- `aggregate(results: Iterable<SimResult>): BatchSummary[]` gives one
  summary per scenario and driver, in the order they were played:
  - `scenario`, `driver`, `matches`, `failed` (matches with failures or an
    error);
  - `outcomes`: count per outcome label — the outcome's `result` and
    `winner`, where present, joined by `': '`, else `'unknown'`;
  - `decisions` (mean), `options` (`{ mean, max }`), `intents` (count of
    each intent over every seat);
  - `outcomeMeans`: the mean of each numeric outcome field other than
    `result` and `winner`, over the matches that report it.
  Presentation — tables, percentages, rounding — is the game's.
- `simulate` and `aggregate` read no clock; a `SimResult` holds nothing that
  varies between runs (`INV-3`). Timing is the caller's to measure.

### Simulating in parallel

```ts
import { simulateInWorkers } from '@bardic-inspiration/core/node';

for await (const result of simulateInWorkers({ setup: new URL('./setup.mjs', import.meta.url), seeds: 400 })) { ... }
```

- `simulateInWorkers({ setup, seeds, workers? })` plays the same matrix as
  `simulate` across Node worker threads. `setup` is a module whose default
  export returns (or resolves to) the `SimulateOptions` without `seeds`;
  each worker imports it, so engine code — a host, a custom `Seat` — is
  built where it runs.
- `workers` defaults to one less than `os.availableParallelism()`, and at
  least 1.
- Results arrive in the order `simulate` yields them, each equal to what
  `simulate` gives for the same match except that it carries no `match`.
  Why: the matches are deterministic, so the split between workers can't
  change a result, and a consumer can compare a parallel run with a serial
  one.

## Choosing by intent

Tests name what to do, not where it sits in the options.

- `findOptions(decision: Decision, query: OptionQuery): number[]` returns
  the indexes of the options whose `intent` equals `query.intent` and whose
  `params` equal every key `query.params` gives (deep equality on `Value`s),
  in option order. `OptionQuery` is `{ intent: string; params?: Record<string, Value> }`.
- `match.choose(query: OptionQuery)` submits the one option that matches.
  It throws `RuleError` with code `no-option` when none matches, and
  `ambiguous-option` when more than one does, and then records nothing.
  Why: semantic-dungeon-crawler's `act(intent, params)` and `play(slot)`
  each search the options this way.

## Error codes

- Every `RuleError` carries `code: string`, and every issue of a
  `CompileError` carries `code` beside `path` and `message`. Messages stay
  free to change; codes are part of the API, and a test asserts on them.
  Why: tests otherwise match on wording (`/does not mark "flow" open/`).
- `RuleError` codes:

  | Code | When |
  |---|---|
  | `hidden` | Reading something hidden from the viewer. |
  | `missing` | An entity, address, or driver that does not exist. |
  | `invalid-value` | A value of the wrong type, out of range, or failing a kind check. |
  | `not-allowed` | A write or ruling the rules do not allow: an immutable layer, a non-referee seat, a `done` outside a prompt. |
  | `no-option` | Choosing an option that is not offered. |
  | `ambiguous-option` | `match.choose` matched more than one option. |
  | `no-decision` | A call that needs a pending decision when there is none, or after the match has ended. |
  | `cycle` | A derived value that depends on itself. |
  | `limit` | A bound reached, such as the flow's step bound. |
  | `diverged` | `replay` or `fork` found the rules and the log disagree, or the log is malformed. |
  | `expression` | An expression failed while being evaluated. |
  | `no-space` | A space function where the ruleset or match has no space, or a cell off the map. |
  | `wrong-registry` | A behavior or expression compiled against another registry. |

- `CompileError` issue codes:

  | Code | When |
  |---|---|
  | `schema` | The document does not match its JSON Schema. |
  | `format` | The `format` is not one core reads. |
  | `version` | A ruleset or extension id or version does not match. |
  | `unknown` | A name that is not declared. |
  | `duplicate` | A name declared twice. |
  | `type` | An expression or value of the wrong type. |
  | `closed` | A change to what the base ruleset keeps closed. |
  | `cycle` | A cycle the compiler refuses. |
  | `invalid` | Any other rule the compiler checks. |

- The tables are closed: a test asserts that every `RuleError` and every
  issue core produces has one of these codes. A new code is added to the
  table in [`docs/api.md`](../docs/api.md) in the PR that adds it.

## Tables as data

`registry.tables` is documented as part of the `Registry`: the ruleset's
tables after extensions, by name, as plain `Value`s. A game reads a table
without compiling an expression.

## Reading a project from disk

In `@bardic-inspiration/core/node`:

- `readYaml(path: string): unknown` parses one YAML file.
- `readProject(dir: string): ProjectDocs` reads a ruleset directory laid out
  as core's own `rulesets/<name>/` are — `ruleset.yaml`, and the optional
  `extensions/`, `behaviors/`, `maps/`, and `scenarios/` — from any path.
  Each is parsed data, by file name without `.yaml`, files in name order.
- `loadProject(dir: string, options?): Project` compiles what
  `readProject` reads:
  - `options.kit` (default `standardKit`), `options.extensions` (names of
    extension files to compile with; default none), `options.host` (passed
    to `loadScenario`);
  - `options.behaviorSets` (default: `default` first if present, then the
    rest in name order), merged in that order;
  - returns `{ registry, behaviors, maps, scenarios }`, with `scenarios` the
    loaded `Scenario`s by scenario id.
- A game whose documents are laid out otherwise, or are written by code,
  passes plain data to `compile` and `loadScenario` as before; `simulate`
  takes loaded objects, not directories.
- Core's own scripts read `rulesets/` through these functions, and
  `src/load.ts` keeps nothing they don't cover.
