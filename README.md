# core

[![CI](https://github.com/bardic-inspiration/core/actions/workflows/ci.yml/badge.svg)](https://github.com/bardic-inspiration/core/actions/workflows/ci.yml)

Core is a language for writing games and a deterministic runtime for
playing them. A ruleset is an executable program written as structured
data. The same runtime plays a hand of poker, resolves a spell and runs
a simulation of machines built from scrap.

The npm package `@bardic-inspiration/core` runs in Node 22+, browsers and
Web Workers. See the [changelog](CHANGELOG.md) for release details.

## One hand, three questions

Consider a raise in [Texas Hold'em](rulesets/holdem/ruleset.yaml).
You can [trace a hand](docs/decisions.md#a-hand-you-can-trace) in the repository.

1. **What happened?** The rules move chips and change the bet. The full
   match log records the deal, the choice and its effects.
2. **What can each player see?** Everyone can see the bet. During betting,
   each player sees only their own hole cards. The cards are facts of the
   match even when an opponent can't see them.
3. **Who decides what to do?** The next player's **agent** supplies the
   perspective for the decision. Its **seat** routes the offer to a
   **driver**. A person, a bot or an external program can call a suspected
   bluff. The rules settle the hand regardless of who chose.

The bundled AI lets authors play out a game and ask whether the evidence
available to a player supports a convincing strategy. Replay needs only
the recorded inputs and the game, so you can inspect a hand without the
strategy that played it.

The [language design](docs/testing.md#evaluating-the-language) aims to make
unfamiliar rules easy for AI authors to express accurately and easy for
people to review. One practical test is whether a reader can predict what
each player learns, then verify that prediction against a match trace.

See the [architecture](docs/architecture.md) for how this works today.
Moving from v1.1.1? Read the [migration guide](docs/migration.md).

## Features

- **Rulesets as data.** Declare kinds, intents, effects, reactions and turn
  flow in YAML with typed [CEL](https://cel.dev) expressions. The runtime
  contains no game-specific code. Extensions change only what a ruleset
  leaves open.
- **Fail closed.** Every document is schema-checked and type-checked when it
  compiles, and refused with every reason listed.
- **Modules and content.** A large ruleset is split into modules, and its
  monsters, spells and gear are content documents that scenarios place.
- **Characters that travel.** An entity is exported from one match and taken
  into another, where replaying its build proves that the rules allow it.
- **Deterministic and replayable.** The same rules, scenario, seed, and
  decisions give the same log. A log folds to the match's state, replays
  entry for entry, and forks at any decision.
- **Hidden information and referees.** Rules can hide entities, fields and
  globals per agent. A referee seat can author changes and make rulings.
- **Decisions.** Inspect which gates passed, score options with a behavior
  set that remembers, predicts and explains itself, or supply your own driver.
  Several agents can share a seat.
- **Engine-agnostic space.** Core holds the rules of space and asks the
  engine's host for geometry. A reference grid host is included.
- **Runs anywhere.** Core's main entry and `./kit` import nothing from Node
  and call neither `new Function` nor `eval`, so they run unchanged in a
  strict-CSP browser or Web Worker, writing the same logs as Node.

## Example rulesets

| Ruleset | Shows |
|---|---|
| [checkers](rulesets/checkers/ruleset.yaml) | A closed game with a forced move and chained moves. |
| [Texas Hold 'Em](rulesets/holdem/ruleset.yaml) | Private cards, public bets and a choice of how much to raise. |
| [D&D 5e](rulesets/dnd-5e-2024/ruleset.yaml) | The SRD 5.2 in modules: combat in a vertical space, twelve classes to level 20, spells, monsters and characters built by play. |
| [junkyard](rulesets/junkyard/ruleset.yaml) | An open game: machines built from parts, with no winner. |
| [battleship](rulesets/battleship/ruleset.yaml) | Hidden placement: a shooter learns hit or miss, and which ship it has sunk. |
| [chess](rulesets/chess/ruleset.yaml) | The moves and draws of the laws of chess, but for [what its page leaves out](docs/rulesets/chess.md#what-it-leaves-out). |
| [international draughts](rulesets/international-draughts/ruleset.yaml) | Flying kings and a mandatory longest capture. |
| [gin rummy](rulesets/gin-rummy/ruleset.yaml) | Melds, knocking and laying off. |
| [Spades](rulesets/spades/ruleset.yaml) | Partnership trick-taking with bidding. |
| [seven-card stud](rulesets/seven-card-stud/ruleset.yaml) | Cards face up and face down, at a fixed limit. |
| [Pathfinder 2e slice](rulesets/pathfinder-2e-slice/ruleset.yaml) | An encounter in another role-playing game. |

## Usage

Install `@bardic-inspiration/core` (requires Node 22 or later):

```bash
npm install @bardic-inspiration/core
```

An engine passes parsed documents to core and drives the match (runs in plain
`node`, a browser, or a Web Worker):

```ts
import { compile, compileBehaviors, loadScenario, Match, bindSeats } from '@bardic-inspiration/core';
import { standardKit } from '@bardic-inspiration/core/kit';

const registry = compile({ kit: standardKit, base: ruleset, extensions: [] });
const behaviors = compileBehaviors(registry, [behaviorSet]);
const scenario = loadScenario(registry, scenarioDoc, { maps });
const match = new Match(registry, scenario, 'seed-1');

const { outcome, log } = match.run(bindSeats(scenario, behaviors));
```

For [interactive play](docs/api.md#driving-a-match), use `match.advance()`
and `match.submit()` to take one decision at a time. The [driver request](docs/api.md#drivers)
holds the deciding agent's evidence alone. Keep the full log and referee view with
the engine because they [include secrets](docs/matches.md#hidden-information).

Node helpers (`readYaml`, `readProject`, `loadProject`, `simulateInWorkers`)
live at `@bardic-inspiration/core/node`, and the document JSON Schemas live at
`@bardic-inspiration/core/schemas/<type>.json`. The full API is in
[`docs/api.md`](docs/api.md).

## Developing in this repository

Requires Node 22.6 or later. TypeScript runs directly in development; there is
no build step until packaging.

```bash
git clone https://github.com/bardic-inspiration/core
cd core && npm install
```

Play a match and print its event log, by ruleset, scenario, and seed:

```bash
npm run play -- dnd-5e-2024 mage-duel 3
```

Run the full check: the typecheck, every ruleset compiled and played against
its recorded matches, the packaged tarball verified in plain `node`, and the
tests:

```bash
npm run check
```

One test plays matches in headless Chromium. Install it once with
`npx playwright install chromium`.

| Command | Does |
|---|---|
| `npm run check` | The gate CI runs. |
| `npm run build` | Builds `dist/` and `schemas/` for publishing. |
| `npm run play -- <ruleset> <scenario> <seed>` | Plays one match and prints its log. |
| `npm run sim` | Regenerates the recorded matches in `data/`. |
| `npm run sim:diff` | Prints how they differ from `main`'s, for a pull request. |
| `npm run batch -- <experiment.yaml>` | Plays a scenario and its variants over many seeds ([`docs/batches.md`](docs/batches.md)). |
| `npm run stats -- <rows.jsonl>` | Summarizes what a batch played. |
| `npm run bench` | Times every scenario in Node against the performance targets. |
| `npm run properties` | Measures the shipped 5e scenarios against [what scoring is held to](docs/decisions.md#what-scoring-is-held-to). |
| `npm run wild`, `npm run ended` | Look for a choice in 5e that stops a match ([`docs/testing.md`](docs/testing.md#random-matches-of-5e)). |
| `npm run browser` | Times every scenario in a browser worker against Node. |

## Project layout

```
src/        core: the compiler, the runtime, the function library, the reference host
kit/        reusable patterns for rulesets
rulesets/   the example rulesets, with their behaviors, maps, and scenarios
data/       recorded matches, checked by the gate
scripts/    play, sim, batch, stats, timing, and the check
tests/      the test suites
docs/       what core does
spec/       what SPEC.md links to
```

## Documentation

- [`docs/`](docs/README.md): the format, the API, the space host, and how a
  match runs.
- [`SPEC.md`](SPEC.md): design not built yet.
- [`AGENTS.md`](AGENTS.md): how work is done in this repo, by people and AI
  agents.

## Contributing

Every change is a pull request with a green check, reviewed and merged by a
person. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) to get set up, and
[`AGENTS.md`](AGENTS.md) before starting.

## License

[MIT](LICENSE), except the material below. [`NOTICE.md`](NOTICE.md) has the notices in full.

- `rulesets/pathfinder-2e-slice/` and `docs/rulesets/pathfinder-2e-slice.md` are under the ORC License.
- The D&D 5e ruleset and its pages:

  > This work includes material from the System Reference Document 5.2.1 (“SRD
  > 5.2.1”) by Wizards of the Coast LLC, available at
  > https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the
  > Creative Commons Attribution 4.0 International License, available at
  > https://creativecommons.org/licenses/by/4.0/legalcode.
