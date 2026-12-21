# Architecture

What core is, the rules every change keeps, the nouns the other docs use,
the components and what each owns, and the surfaces outside code depends on.

## Purpose & non-goals

Authors describe games in core's rules language. Engines run those games
with core's deterministic runtime. A ruleset is an executable program
expressed as structured data. Authors compose typed expressions,
declarations and a closed set of effects. A board game, a tabletop RPG
and an open-ended simulation all use the same operations.

Three questions separate the responsibilities of a game and its players.

| Question | Where to look |
|---|---|
| What is true and what happened? | The ruleset defines the facts and how they change. A scenario supplies the starting position. The runtime resolves effects and chance against the full state and records events in the [log](matches.md#the-log-replay-and-forks). |
| What evidence does an agent have? | The ruleset declares [visibility](format.md#hidden-information). The runtime evaluates an agent's view and tracks [memory](decisions.md#memory) at specific times. |
| Who chooses? | A prompt names an agent. Its seat routes the [decision](decisions.md#ask-choose-record) to a driver. The driver can weigh evidence and make a poor choice. The rules resolve the consequences. |

Two players can see the same bet and draw opposite conclusions. A belief
that someone is bluffing is a driver's inference. To make suspicion affect
play for every driver, an author must model it in the rules, for example
as a field changed by a reaction. The rules never query a behavior's score.

A closed game fixes what can be done and lets the scenario define an end.
An open game can admit referee changes or run without a winner. Either can
hide information. The [specification](../SPEC.md#agent-perception) describes
the broader design for agent experience beyond the current visibility and
memory mechanisms.

**Non-goals:**

- Geometry, rendering, and input. Core declares what is spatially possible;
  the engine answers spatial queries through the host contract.
- The content library and the translator from it. Both are separate
  projects; core only defines what the translator writes into.
- Embedded host-language code and game-specific runtime branches. Authors
  express game concepts such as a betting round in the ruleset or kit.
- A game AI library as a dependency.
  Why: those surveyed take decision logic as code and keep their own agent
  state and randomness, against `INV-1`, `INV-3`, and `INV-5`.

## Invariants

These hold for every change. A change that breaks one is wrong even if CI is
green.

- **`INV-1` — Rules are data.** The runtime has no game-specific code. Every
  ruleset uses the same interpreter. Its executable logic consists of
  declarations, typed expressions and effects defined by the format.
- **`INV-2` — Fail closed.** Invalid rules data — a document, a name, an
  expression, a change to anything a base ruleset keeps closed — is refused
  at compile time, with every reason listed. Nothing invalid is guessed at.
- **`INV-3` — Deterministic.** The same compiled rules, scenario, seed, and
  decisions give the same log.
- **`INV-4` — The log is the record.** Folding a match's log gives its final
  state, and replaying the log's decisions through the rules reproduces the
  log entry for entry.
- **`INV-5` — Host-agnostic.** Nothing reachable from `src/index.ts` or
  `src/kit.ts` imports Node or touches the file system; core runs unchanged in
  a browser or a Web Worker, and writes the same logs there as in Node.

## Concepts

The nouns that span documents. What a ruleset declares — kinds, relations,
globals, enums, tables, intents, menus, signals, reactions, procedures, the
flow, the space — is defined in [`format.md`](format.md) "The model".

| Term | Meaning |
|---|---|
| Ruleset | A document declaring what may exist and what may happen in a game. It carries its own `version`. |
| Extension | A document that changes what its base ruleset leaves `open`, and nothing else. |
| Kit, pattern | The kit holds named templates; a ruleset or extension uses a pattern with arguments, and it expands into ordinary declarations. |
| Registry | A compiled ruleset with its extensions: every declaration resolved, every expression type-checked, every address listed. |
| Entity | An instance of a kind, with an id. |
| State | The facts at a point in play, including entities, links, globals, ground, memory, counters, random streams and any outcome. |
| Event | An occurrence in the match log, such as a write, a roll, a choice or a signal. An event can occur without any player seeing it. |
| Space | A ruleset's declaration of what a map can be, and the two rules the host respects on it. |
| Map | One playing environment for a ruleset: a document of its own, never changed by play. |
| Ground | A map with what a match has written to its mutable layers laid over it. |
| Host | The engine's geometry: four pure functions of one map. |
| Scenario | Who is seated, which entities are in play and where they stand, on which map, and when the match ends. |
| Agent | An instance of an agent kind. It has a perspective and a field naming its seat. |
| Awareness | What is visible to an agent in the current state. |
| Memory | The last values an agent lost sight of and the actions it perceived, subject to [retention rules](decisions.md#memory). |
| Seat | A named place in the scenario that routes decisions for its agents. A referee seat can also author changes and make rulings. |
| Driver | A person or program choosing for a seat. The [driver API](api.md#drivers) calls a software driver a `Seat`. |
| Behavior, behavior set | A utility driver's scoring and parameter choices, and the document that defines them against a registry. |
| Prompt | An effect asking for a decision from a particular agent. |
| Decision | The agent, its seat and its ordered options. |
| Option | An offered intent with discrete parameters bound, gates passed and valid bounds for any ranged parameters. |
| Choice | The selected option and any required ranged values. Resolution determines what happens next. |
| Match | A registry, a scenario, a seed, and the decisions made; it produces a log. |
| Log | The ordered entries of a match: every write, roll, decision, and signal, setup included. |
| Snapshot | A match at a pending decision, as plain data. |
| Record | A summary of a finished match worked out from its log alone, with a hash of the log. |

## Components

```
documents (YAML, parsed to plain data by the caller)
  kit, ruleset, extensions ──compile──────────▶ registry
  behavior sets ─────────────compileBehaviors─▶ behaviors   (against a registry)
  map ───────────────────────loadMap──────────▶ map         (against a registry)
  scenario ──────────────────loadScenario─────▶ scenario    (against a registry and maps)

registry + scenario + seed ──Match──▶ log ──fold──▶ state
                               ▲  │
                     drivers ──┘  └──▶ host   (geometry, built once from the map)
```

| Component | Owns | Never |
|---|---|---|
| Compiler (`src/compile/`) | Schema checks, pattern expansion, merging extensions under `open`, resolving names, type-checking expressions. | Runs a rule. |
| Runtime (`src/runtime/`) | Loading maps and scenarios, running the flow, enumerating decisions, applying effects, the log, fold, replay, forks, snapshots, seat streams, the ground. | Knows a game (`INV-1`); keeps state outside the log and a snapshot. |
| Function library (`src/lib/`) | The functions an expression may call, and the types of the host contract. | |
| Reference host (`src/host/`) | The worked example of the host contract, used when an engine gives none. | Reads the ruleset or the match. |
| Node helpers (`src/node.ts`, `src/worker.ts`), `scripts/` | Reading YAML and projects from disk, worker-thread batch simulation, the gate, play, simulation, browser timing. | Is reachable from `src/index.ts` or `src/kit.ts` (`INV-5`). |
| Data (`kit/`, `rulesets/`, `data/`) | The kit, the shipped rulesets with their behavior sets, maps, and scenarios, and the recorded matches. | Carries code (`INV-1`). |

The rules never read a behavior, a driver, or a host's internals. A behavior
set, a map, and a scenario are each checked against a registry, and can be
changed or swapped without recompiling it.

## Interfaces

Every surface outside code or people depend on, and where it is described.
All but the commands are versioned
([`workflow.md`](workflow.md) "Versioned surfaces").

| Surface | Described in | Version |
|---|---|---|
| The format: ruleset, extension, kit, behavior set, map, scenario | [`format.md`](format.md) | `format:` in each document; core reads format 3 |
| A ruleset's own declarations | The ruleset | `version:` in its `ruleset.yaml` |
| The space host contract | [`host.md`](host.md) | `version` in `package.json` |
| The published package and exported API (`@bardic-inspiration/core`, `./kit`, `./node`, `./schemas/*.json`) | [`api.md`](api.md) | `version` in `package.json` |
| The log | [`format.md`](format.md) "The log" | Every recorded match's `logHash` |
| The match record | [`data/README.md`](../data/README.md) "A record" | With the log |
| The commands | [`AGENTS.md`](../AGENTS.md) "Commands" | Unversioned |

Documents are passed to the API parsed, as plain data; core reads no file.

## Quality bars

- **Platforms.** Node 22 or later for the published `@bardic-inspiration/core`
  package (Node 22.6 or later when running TypeScript source directly in this
  repository), and a Web Worker in current Chromium. A scenario writes the same
  log in both, held by the gate for the scenarios its browser test plays.
- **The gate.** `npm run check` typechecks; verifies the generated document
  validators match [`src/schemas.ts`](../src/schemas.ts) and
  [`src/kit.ts`](../src/kit.ts) matches [`kit/patterns.yaml`](../kit/patterns.yaml);
  compiles every shipped ruleset alone and with each of its extensions;
  compiles every behavior set; loads every map and scenario; plays seeds 1 to
  3 of every scenario to an end other than `limit`, and compares each with its
  recorded match; builds, packs, installs, and verifies `@bardic-inspiration/core`
  outside the repository in plain `node` (confirming every entry point works
  and the browser bundle contains neither `new Function` nor `eval`); builds
  the minified browser worker bundle from `src/index.ts` and checks it fits
  within the size budget; and runs the tests. It modifies no file.
- **Recorded matches.** Every shipped scenario has a record for each of
  seeds 1 to 40 in `data/matches.jsonl`.
- **Dependencies.** Two for the main entry at runtime: a CEL evaluator and
  Immer; neither touches Node. The Node entry (`./node`) adds a YAML parser.
  Document validators are pre-generated ahead of time with Ajv (a dev
  dependency only).
- **Content security policy.** Core calls neither `new Function` nor `eval`,
  so a page with a strict policy (no `unsafe-eval`) runs core with every
  document validated.
- **Cost of a change.** State updates do work proportional to what changed,
  not to the whole match: a ground write touches only the written cell, `set`
  updates only the changed entity's affected derived values and indexes, and
  perception/memory updates only agents that can perceive the event. Held by
  work-counting tests in [`tests/proportional.test.ts`](../tests/proportional.test.ts).
- **Performance targets.** Targets for an ordinary web game on mid-range
  hardware with no backend:
  - worker bundle from `src/index.ts`: ≤ 500 kB minified (≤ 120 kB gzip) —
    **gated** by `check`, which builds the bundle and measures its bytes;
  - ruleset compile time: ≤ 50 ms for small rulesets, ≤ 500 ms for a large
    modular ruleset;
  - scripted decision latency (enumerate + score): mean ≤ 10 ms, p95 ≤ 50 ms;
  - peak match heap: ≤ 50 MB per match.
  The three targets measured in time or memory are **reported, not gated**:
  `npm run bench` measures them in Node for every shipped scenario and prints
  each against its target, and `npm run browser` measures them in a browser
  worker where one is installed.
- **Bounds.** A match takes at most `limits.maxDecisions` decisions, and the
  flow at most a million steps between two decisions.
