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
| What evidence does an agent have? | The ruleset declares the [reports](format.md#reports) its rules give an agent and what is [public](format.md#public-kinds). The runtime hands a driver that evidence and nothing else ([decisions](decisions.md#evidence)). |
| Who chooses? | A prompt names an agent. Its seat routes the [decision](decisions.md#ask-choose-record) to a driver. The driver can weigh evidence and make a poor choice. The rules resolve the consequences. |

Two players can see the same bet and draw opposite conclusions. A belief
that someone is bluffing is a driver's inference. To make suspicion affect
play for every driver, an author must model it in the rules, for example
as a field changed by a reaction. The rules never query a behavior's score.

A closed game fixes what can be done and lets the scenario define an end.
An open game can admit referee changes or run without a winner. Either can
hide information.

**Non-goals:**

- Geometry, rendering, and input. Core declares what is spatially possible;
  the engine answers spatial queries through the host contract.
- A game's full content library and the translator that writes it. Both are
  separate projects; core defines the
  [content document](format.md#content-documents) the translator writes into.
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
- **`INV-6` — Agents perceive only what the rules convey.** An agent
  experiences play only through the ruleset's reports, recognition and recall.
  At each observation the rules decide who perceives what, which identities each
  observer recognizes, and the apparent result of each action, the observer's
  own included; a game can show the whole position, or give two observers
  different impressions of one event. The runtime resolves actions against the
  authoritative state, and a driver receives evidence and ordered options, never
  that state or the log. An option is permission to try: a hidden cause of
  failure cannot withdraw the offer, a rule can require knowledge to act, and a
  driver's guess cannot grant it. Changing drivers leaves an agent's evidence
  and permissions as they were at the same point in play. **The test for a
  leak:** run two positions that differ in a hidden fact, with the agent's prior
  observations, choices and seat draws held fixed. Until a rule reveals the
  difference, everything the game delivers to that agent is indistinguishable
  (whether a prompt occurs, option order, identifiers, parameter bounds, errors
  and explanations); at a reveal only the declared result and its visible
  consequences differ ([paired runs](testing.md#paired-runs),
  [attempts](format.md#attempts)).

## Concepts

The nouns that span documents. What a ruleset declares — kinds, relations,
globals, enums, tables, functions, intents, menus, signals, reactions,
procedures, the flow, the space — is defined in [`format.md`](format.md) "The model".

| Term | Meaning |
|---|---|
| Ruleset | A document declaring what may exist and what may happen in a game. It carries its own `version`. |
| Module | A document holding part of a ruleset, which names only what it `requires` ([Modules](format.md#modules)). |
| Extension | A document that changes what its base ruleset leaves `open`, and nothing else. |
| Kit, pattern | The kit holds named templates; a ruleset or extension uses a pattern with arguments, and it expands into ordinary declarations. |
| Content document | Named entries, each an instance of a declared kind, that scenarios place. It declares nothing ([Content documents](format.md#content-documents)). |
| Registry | A compiled ruleset, its modules included, with its extensions: every declaration resolved, every expression type-checked, every address listed. |
| Entity | An instance of a kind, with an id. |
| State | The facts at a point in play, including entities, links, globals, ground, each agent's reports, counters, random streams and any outcome. |
| Event | An occurrence in the match log, such as a write, a roll, a choice or a signal. An event can occur without any player seeing it. |
| Space | A ruleset's declaration of what a map can be, and the two rules the host respects on it. |
| Map | One playing environment for a ruleset: a document of its own, never changed by play. |
| Ground | A map with what a match has written to its mutable layers laid over it. |
| Host | The engine's geometry: four pure functions of one map. |
| Scenario | Who is seated, which entities are in play and where they stand, on which map, and when the match ends. |
| Agent | An instance of an agent kind. It has a perspective and a field naming its seat. |
| Report | A record the rules give an agent, with a key and fields, that it holds, recalls or loses ([`format.md`](format.md#reports)). |
| Evidence | What a driver's request carries: the agent's reports, what it recalls, and the public kinds, globals and map. |
| Seat | A named place in the scenario that routes decisions for its agents. A referee seat can also author changes and make rulings. |
| Driver | A person or program choosing for a seat. The [driver API](api.md#drivers) calls a software driver a `Seat`. |
| Behavior, behavior set | A utility driver's scoring and parameter choices, and the document that defines them against a registry. |
| Prompt | An effect asking for a decision from a particular agent. |
| Decision | The agent, its seat and its ordered options. |
| Option | An offered intent with discrete parameters bound, gates passed and valid bounds for any ranged parameters. |
| Choice | The selected option and any required ranged values. Resolution determines what happens next. |
| Export | What a match gives of an entity, for another match to take in. A build is proved by replaying it ([Exports](format.md#exports)). |
| Match | A registry, a scenario, a seed, and the decisions made; it produces a log. |
| Log | The ordered entries of a match: every write, roll, decision, and signal, setup included. |
| Snapshot | A match at a pending decision, as plain data. |
| Record | A summary of a finished match worked out from its log alone, with a hash of the log. |

### Fact, event, observation, memory, inference, choice

Six things differ, and a ruleset varies each without touching the others. A
guard sees a masked stranger take a sword the smith owns; a bystander sees the
same taking and has no idea who owns it.

| Concept | Meaning | Example | Change one thing |
|---|---|---|---|
| Fact | What is true at a point in play. | The smith owns the sword. | The smith sells it without telling the guard. |
| Event | Something that happens, with a place in the execution order and a cause. | The stranger takes possession. | The transfer succeeds unseen. Ownership stays with the smith. |
| Observation | What the rules convey to one agent at one moment. | A masked person took the sword. | A distraction hides the taking from the guard alone. |
| Memory | Evidence the agent recalls now, possibly incomplete or false. | The guard recalls the smith identifying the sword. | The guard forgets the encounter. The earlier observation stands. |
| Inference | A conclusion drawn from evidence and assumptions. | The guard suspects theft. | A trusting guard assumes the stranger has permission, on the same evidence. |
| Choice | An offered attempt a driver selects for an agent. | The guard challenges the stranger. | A different driver follows quietly, on the same evidence. |

Possession and ownership are separate facts, and a taking can change one
without the other. An event gives rise to zero, one or several observations,
and two events can have the same apparent result. A memory or a conclusion can
be mistaken though the observation was accurate. An observation records what the
agent experienced then, and memory what it can recall now. Losing a memory
leaves the observation and the event as they were, and a later change of owner
does not update a remembered owner. A replay reproduces the three even when the
agent never decides again.

A rule can gate testimony on recall. The same transfer, three times:

| Point in play | The guard recalls | Can testify? | What remains true |
|---|---|---|---|
| After the transfer | The smith identified the sword | Yes | The bystander saw the taking too. |
| After forgetting the encounter | The taking alone | No | The earlier encounter still occurred. |
| After restoration | The identification and the taking | Yes | No second transfer or sighting occurred. |

The gate is the same for every driver. Without such a prerequisite, forgetting
can change a driver's preferences while leaving the offer intact. Inference
stays with the driver: a game that models suspicion as a condition has a rule
establish it and define its effects for every driver, and no rule reads a
strategy's confidence or needs the bundled driver to run. A game of digital
poker leaves the recall of a showdown and the reading of a bet to the player. A
game about *people playing poker* can give a character a fallible memory or a
visible tell, and then that is the game being modeled.

[`tests/stolen-sword.test.ts`](../tests/stolen-sword.test.ts) plays the theft
whole and varies each row alone ([Paired runs](testing.md#paired-runs)).

**What belongs in the language.** A distinction can matter to a game without a
keyword of its own: the ruleset names the smith, defines ownership and decides
what counts as theft. The language says who observes a transfer, what evidence
survives and which later rules may use it. To weigh a new primitive, express
two games with it and without it: can the author vary one fact in the table
without changing unrelated rules, and can a reviewer trace the consequences
through a match log? If existing constructs already answer both, the primitive
adds nothing.

**Genre-neutral names.** No concept, effect, type or function of core is named
for a genre or a single game, and a mechanism enters core when at least two
shipped rulesets of different genres can use it. Where one genre is the reason
for a mechanism, its design in the spec names the other ruleset that uses it.
This is a goal of design beside `INV-1`, which binds the runtime.
Why: 5e is the largest ruleset shaping the format, and nothing else stops its
vocabulary from becoming core's.

| Responsibility | Owner |
|---|---|
| Apply rules, resolve chance, record causes and reproduce play from choices | Runtime |
| Define attempts, consequences, observation, communication and any mechanical effects of knowledge | Ruleset |
| Choose among offers, weigh evidence, predict outcomes and explain preferences | Driver |

## Components

```
documents (YAML, parsed to plain data by the caller)
  kit, ruleset, modules, extensions ─compile──▶ registry
  behavior sets ─────────────compileBehaviors─▶ behaviors   (against a registry)
  map ───────────────────────loadMap──────────▶ map         (against a registry)
  content documents ─────────loadContent──────▶ library     (against a registry)
  scenario ──────────────────loadScenario─────▶ scenario    (against a registry and maps)
  exports of entrants ───────loadScenario─────▶ its slots   (proved by replaying their builds)

registry + scenario + seed ──Match──▶ log ──fold──▶ state
                               ▲  │
                     drivers ──┘  └──▶ host   (geometry, built once from the map)
```

| Component | Owns | Never |
|---|---|---|
| Compiler (`src/compile/`) | Schema checks, pattern expansion, merging modules, merging extensions under `open`, resolving names, type-checking expressions. | Runs a rule. |
| Runtime (`src/runtime/`) | Loading maps, content and scenarios, running the flow, enumerating decisions, applying effects, the log, fold, replay, forks, snapshots, seat streams, the ground. | Knows a game (`INV-1`); keeps state outside the log and a snapshot. |
| Function library (`src/lib/`) | The functions an expression may call, [core's `exp`, `ln` and `pow`](#deterministic-math), and the types of the host contract. | |
| Reference host (`src/host/`) | The worked example of the host contract, used when an engine gives none. | Reads the ruleset or the match. |
| Node helpers (`src/node.ts`, `src/worker.ts`), `scripts/` | Reading YAML and projects from disk, worker-thread batch simulation, the gate, play, simulation, batches and their summaries, browser timing. | Is reachable from `src/index.ts` or `src/kit.ts` (`INV-5`). |
| Data (`kit/`, `rulesets/`, `data/`) | The kit, the shipped rulesets with their behavior sets, maps, content, and scenarios, and the recorded matches. | Carries code (`INV-1`). |

The rules never read a behavior, a driver, or a host's internals. A behavior
set, a map, a content document, and a scenario are each checked against a registry, and can be
changed or swapped without recompiling it.

### Deterministic math

ECMAScript lets each engine approximate `Math.exp` and its kin, so a number
computed with them can differ in the last bit between engines and change a
choice. Core has its own `exp`, `ln` and `pow`
([`src/lib/math.ts`](../src/lib/math.ts)), which use only arithmetic,
comparisons, `Math.floor`, `Math.round` and `Math.abs` and so give the same bits
in every engine (`INV-3`). No entry point exports them, and an expression
cannot call them.

- `pow(x, y)` with a whole `y` multiplies by repeated squaring, keeping each
  product's rounding error, so any `x` may take it.
- With any other `y` it is `exp(y * ln(x))` for `x > 0`, `0` for `x = 0` and
  `y > 0`, `Infinity` for `x = 0` and `y < 0`, and a `RuleError` for `x < 0`.
- Outside their domain `exp` and `ln` answer as IEEE arithmetic does:
  `ln(0)` is `-Infinity`, and `ln` of a negative number is `NaN`.
- [`tests/math.test.ts`](../tests/math.test.ts) pins golden outputs bit for bit
  and holds each function within a relative `1e-12` of Node's, down to the
  smallest normal number.

## Interfaces

Every surface outside code or people depend on, and where it is described.
All but the commands are versioned
([`workflow.md`](workflow.md) "Versioned surfaces").

| Surface | Described in | Version |
|---|---|---|
| The format: ruleset, extension, kit, behavior set, map, content, scenario, export | [`format.md`](format.md) | `format: 5` in each document |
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
  compiles every behavior set; loads every content document, map and scenario; plays seeds 1 to
  3 of every scenario to an end other than `limit`, and compares each with its
  recorded match; checks each ruleset's coverage ledger; builds, packs, installs, and verifies `@bardic-inspiration/core`
  outside the repository in plain `node` (confirming every entry point works
  and the browser bundle contains neither `new Function` nor `eval`); builds
  the minified browser worker bundle from `src/index.ts` and checks it fits
  within the size budget; and, beside all that, runs the tests
  ([`ci.md`](ci.md#the-gate-is-one-command)). It modifies no file.
- **Recorded matches.** Every shipped scenario has a record for each of
  seeds 1 to 40 in its ruleset's file under `data/matches/`.
- **Dependencies.** Two for the main entry at runtime: a CEL evaluator and
  Immer; neither touches Node. The Node entry (`./node`) adds a YAML parser.
  Document validators are pre-generated ahead of time with Ajv (a dev
  dependency only).
- **Content security policy.** Core calls neither `new Function` nor `eval`,
  so a page with a strict policy (no `unsafe-eval`) runs core with every
  document validated.
- **Cost of a change.** State updates do work proportional to what changed,
  not to the whole match: a ground write works out only the written cell, `set`
  updates only the changed entity's affected derived values and indexes, and
  report updates only the agents the rules tell. A list of an agent's evidence
  is built again only after a write to that evidence that changes it. A list of
  cells is indexed when an expression asks a second time whether it holds one.
  [`tests/proportional.test.ts`](../tests/proportional.test.ts) counts work
  on entities, evidence and lists of cells.
  A [ground write](host.md#when-play-changes-the-map) copies the index of
  written rows, the written columns in its row and the layers of one cell.
  Filling other rows costs that write nothing extra.
  [`tests/dnd-ground-cost.test.ts`](../tests/dnd-ground-cost.test.ts)
  measures allocations per write and counts the work of spells that change
  hundreds of cells. A write to an entity copies all its fields, and a prompt
  works out every intent it offers.
- **Cost of a question asked again.** What a ruleset's
  [function](format.md#functions) gave is kept and given again for the same
  arguments. A function that reads only its arguments, the tables, and the map
  keeps its answers for as long as the ground stands, across every state and
  every match on that map; a write to the ground starts afresh. One that reads
  more of the state keeps them for that state, and one that reads an agent's
  evidence keeps them for that state and that agent. An answer never outlives
  what it was worked out from, so no log depends on what was kept. Held by "what a function gave before" in
  [`tests/functions.test.ts`](../tests/functions.test.ts). In the same way a
  fact is read from a state once, and what a driver is shown of an entity or
  a report type is made once and shown again until it changes, so a decision
  doesn't cost more for content that nothing touches. A signal, a roll or a
  choice changes no fact a rule can read and drops none of this. A
  [report](format.md#reports) that leaves the agent's experience unchanged
  writes no entry. Held by [`tests/session.test.ts`](../tests/session.test.ts)
  and [`tests/reports.test.ts`](../tests/reports.test.ts).
- **What a match leaves behind: nothing.** Once a match is dropped, no
  compiled ruleset, behavior set or scenario holds any of its state, so one
  process can play matches on one ruleset without end. What is kept lasts as
  long as what it was worked out from, and its owner decides how long that is.
  The answers of functions that read only the map go with the
  [`Scenario`](api.md#driving-a-match), which a caller may keep for its next
  match: at most 16,384 for each function on each ground. A ruleset goes with
  all that was made from it. Held by [`tests/memory.test.ts`](../tests/memory.test.ts).
- **Performance targets.** Targets for an ordinary web game on mid-range
  hardware with no backend:
  - worker bundle from `src/index.ts`: ≤ 1,000 kB minified (≤ 250 kB gzip) —
    **gated** by `check`, which builds the bundle and measures its bytes;
  - ruleset compile time: ≤ 50 ms for small rulesets, ≤ 500 ms for one of more
    than 100 intents;
  - scripted decision latency (enumerate + score): mean ≤ 10 ms, p95 ≤ 50 ms;
  - the heap a match holds, garbage apart: ≤ 50 MB.
  The three targets measured in time or memory are **reported, not gated**:
  `npm run bench` measures them in Node for every shipped scenario and prints
  each against its target, with how long a match took, and `npm run browser`
  measures them in a browser worker where one is installed.
  5e alone misses two: it compiles in about 0.8 s on four cloud cores, and in its
  two largest fights a decision takes 9 to 12 ms. Its compile time is the
  checking of 750 intents and some 6,000 effect lists, about 70% of it, and the validating and
  merging of its documents, with no one part left that is large. To halve it takes
  a compiled form that is saved and loaded, or expressions checked when first run,
  which would refuse a fault later than `INV-2` allows.
  Why: a gate on wall-clock time fails at random.
- **Bounds.** A match takes at most `limits.maxDecisions` decisions, and the
  flow at most a million steps between two decisions. A behavior gives an
  intent at most 32 terms, and reads at most 256
  [precedents](format.md#precedents). It
  [predicts](format.md#prediction) at most 16 agents in one decision, each
  with at most 16 candidate intents. A [path](format.md#paths) query expands
  at most 32,768 nodes in each of its two searches, and reaches at most 8 values of `route` at one cell.
