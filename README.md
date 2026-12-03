# core

[![CI](https://github.com/bardic-inspiration/core/actions/workflows/ci.yml/badge.svg)](https://github.com/bardic-inspiration/core/actions/workflows/ci.yml)

A ludematic core: a data format that expresses a game's ruleset as pure data,
and one generic runtime that plays any ruleset written in it. Tabletop RPGs,
board games, card games, and open-ended simulations are all written in the
same format and played by the same runtime, with no game-specific code.

**Package:** `@bardic-inspiration/core` on npm (Node 22+, browser, or Web
Worker). What each release changed is in [`CHANGELOG.md`](CHANGELOG.md).

## Features

- **Rulesets as data.** Kinds, intents, effects, reactions, and the turn
  flow are declared in YAML, with typed [CEL](https://cel.dev) expressions.
  Extensions change only what a ruleset leaves open.
- **Fail closed.** Every document is schema-checked and type-checked when it
  compiles, and refused with every reason listed.
- **Deterministic and replayable.** The same rules, scenario, seed, and
  decisions give the same log. A log folds to the match's state, replays
  entry for entry, and forks at any decision.
- **Hidden information and referees.** Fields can be hidden per seat, and a
  referee seat can author changes and rulings during play.
- **Scripted seats.** Behavior sets score a seat's options, and every
  decision can be explained, gate by gate.
- **Engine-agnostic space.** Core holds the rules of space and asks the
  engine's host for geometry. A reference grid host is included.
- **Runs anywhere.** Core's main entry and `./kit` import nothing from Node
  and call neither `new Function` nor `eval`, so they run unchanged in a
  strict-CSP browser or Web Worker, writing the same logs as Node.

## Example rulesets

| Ruleset | Shows |
|---|---|
| [checkers](rulesets/checkers/ruleset.yaml) | A closed game with a forced move and chained moves. |
| [Texas Hold 'Em](rulesets/holdem/ruleset.yaml) | Hidden information, and a scheduler that is neither rounds nor ticks. |
| [D&D 5e combat slice](rulesets/dnd-5e-2024-slice/ruleset.yaml) | Dice, derived stats, reactions, spells, and conditions on a grid. |
| [junkyard](rulesets/junkyard/ruleset.yaml) | An open game: machines built from parts, with no winner. |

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
npm run play -- dnd-5e-2024-slice mage-duel 3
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
| `npm run browser` | Times every scenario in a browser worker against Node. |

## Project layout

```
src/        core: the compiler, the runtime, the function library, the reference host
kit/        reusable patterns for rulesets
rulesets/   the example rulesets, with their behaviors, maps, and scenarios
data/       recorded matches, checked by the gate
scripts/    play, sim, browser timing, and the check
tests/      the test suites
docs/       what core does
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

[MIT](LICENSE). The D&D 5e slice includes material from the System Reference
Document 5.2 by Wizards of the Coast LLC, licensed under
[CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).
