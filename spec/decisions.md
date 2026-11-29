# Spec: decisions

Plan: [#19](https://github.com/bardic-inspiration/core/issues/19).

The v2.0.0 decision foundation: per-agent awareness, bounded separable memory,
opponent prediction, named considerations with response curves and profiles,
declared selection, decisions with large ranges, ruleset-declared path
distance, explaining a choice, and exposed diagnostic measures. An area of
[`SPEC.md`](../SPEC.md). How decisions work today is in
[`docs/decisions.md`](../docs/decisions.md).

Advanced capabilities beyond v2.0.0 — multi-step lookahead (self-prediction),
statistical inference about hidden values, in-match reflection and
calibration, and cross-match campaign memory — live as a brief in
[`spec/decisions-brief.md`](decisions-brief.md) (`Plan: #28`).

## Explaining a choice

- **`match.explainChoice(behavior: BehaviorSpec): ChoiceExplanation`** (and
  its types, exported from `src/index.ts`) returns, for the pending decision
  and `behavior`:
  - `seat`, `agent`, and `selectionMode`;
  - for each legal option (`index`, `intent`, `params`, `ranges?`):
    - `score`: final numeric score;
    - `combine`: `'sum' | 'product' | 'scalar'`;
    - `terms`: `[{ name, input, curved, weight, contribution }]`;
    - `goals`: `[{ name, active, factor }]`;
    - `chosenValues?`: computed ranged parameter values for this behavior;
  - `predictions`: opponent intent distributions queried while scoring.
- Like [`docs/decisions.md`](../docs/decisions.md) "Explaining", it changes
  nothing in the match and never advances any random stream.

## Scoring

Scoring is a multi-step algorithm. Four levels each supply a part of it:

| Level | Supplies |
|---|---|
| Core | The mechanics of awareness, memory, prediction, considerations, curves, selection, ranged parameters, pathfinding, and hard bounds. |
| Ruleset | Visibility rules, checkpoints, path cost rules, and optional agent archetypes. |
| Behavior set | Helpers, considerations, response curves, profiles (preset or derived), prediction priors, ranged-value formulas, and selection modes. |
| Scenario and the current state | Agents, seat bindings, and live inputs. |

- **An agent owns its awareness, its memory, and its profile.** An agent is an
  entity of a kind marked `agent`; a prop never decides and holds no knowledge.
  A seat owns any number of agents and an agent has exactly one seat, so a
  seat playing several entities decides for each from what that one knows
  ([`SPEC.md`](../SPEC.md) "Agents and props").
  Why: knowledge held by the seat made every creature of a seat know what any
  of them perceived, and left a ruleset to split seats to prevent it.
- An agent's awareness, memory, and predictions are updated incrementally only
  for what has changed since they were last worked out
  ([`SPEC.md`](../SPEC.md) "Work in proportion to change").
- An agent's **considerations** are assembled from three sources: its
  awareness, its memory, and its predictions.
- A position is scored as a consideration over a param's value. Core has no
  notion of scoring cells; a cell is one type of param among others.

### Awareness

- Awareness is the part of the current state an agent can perceive. It is
  present tense: what is visible to the agent now.
- **Awareness is per-agent `visible`.** One mechanism governs both legality
  (domains and gates) and scoring ([`SPEC.md`](../SPEC.md) "Per-agent
  visibility and whole-entity hiding").
- An agent is not aware of anything hidden from it. What it knew of a thing
  before that thing was hidden is memory, not awareness.
- By default an agent is aware of everything of its own. A ruleset may hide an
  agent's own field with an explicit `fields.<f>.visible` expression.
- A seat's view is the union of what its live agents are aware of.

### Memory

Memory is past tense: what an agent was aware of, and the intents chosen by
other agents that it perceived as each occurred.

Each live agent owns two bounded memory structures:

1. **Last-perceived snapshots (`memory.last`):** For each entity an agent was
   previously aware of and is no longer aware of, the last field values the
   agent perceived on that entity plus `at` (the checkpoint number when it was
   last seen). When the agent becomes aware of the entity again, the stale
   snapshot is cleared in favor of current awareness.
2. **Perceived action buffer (`memory.actions`):** A bounded FIFO list (up to
   the agent's configured memory length, capped by `MAX_MEMORY_LENGTH`) of
   intents chosen by other agents while the acting agent was visible to this
   agent, each holding `{ actor, archetype, intent, at }`.

- **Age:** `age = state.checkpoints - entry.at` (checkpoints elapsed since
  perception, or events elapsed when the ruleset declares no checkpoints).
- **Length and decay:** Configured in the behavior profile (or derived from
  the deciding agent's fields, clamped to core's bounds):
  - `memory.length`: integer expression over `self`, clamped to
    `[0, MAX_MEMORY_LENGTH]`;
  - `memory.decay`: closed decay mode (`none`, `linear(halfLife)`,
    `exponential(halfLife)`) or numeric expression over `(self, age)` clamped
    to `[0, 1]`.
- **Behaviors only:** Only behavior expressions (helpers, considerations,
  prediction, ranged-value formulas) may read `memory`. Rules, gates, domains,
  derived values, and end conditions cannot reference `memory` (`CompileError`,
  `INV-2`).
  Why: keeping rules independent of memory guarantees that stripping
  perception entries leaves a log whose rules replay identically.

### Where memory lives

- An agent that is deciding does not read the log: it decides from its memory.
  Why: the log holds every event of the match, and an agent remembers only
  what it perceived.
- **Perception is recorded in the log as separable delta entries**
  (`t: 'perceive'`):
  ```ts
  | { t: 'perceive'; seq: number; agent: string; kind: 'seen' | 'lost'; target: string; fields?: Record<string, Value>; at: number; cause?: number }
  | { t: 'perceive'; seq: number; agent: string; kind: 'action'; actor: string; archetype: string; intent: string; at: number; cause?: number }
  ```
- Entries are emitted only on awareness transitions and perceived intents, so
  the log grows with changes in perception rather than events times agents.
- `apply(state, entry)` folds `perceive` entries into `state.memory[agent]`,
  so `fold(log)` and `Snapshot` reproduce every agent's exact memory (`INV-4`).
- `stripPerception(log)` removes all `t: 'perceive'` entries, and
  `replay(registry, scenario, strippedLog, { ignorePerception: true })`
  replays all rule writes, rolls, decisions, and signals entry for entry
  (`INV-3`, `INV-4`).

### Prediction

- A **prediction** of another agent is a probability distribution over the
  intents it may choose next, worked out from what the deciding agent is aware
  of and remembers. Nothing of the other agent's is played forward.
- **No peeking:** Prediction reads only the deciding agent's awareness,
  memory, and profile — never another agent's hidden fields, behavior, or
  gates over hidden values.
- **Dirichlet-smoothed frequency model:**
  - A profile declares `priors`: default pseudo-counts per intent (optionally
    specialized by the other agent's `archetype` or `kind`), `precedentWeight`
    (`w_mem`), and `archetypeShare` in `[0, 1]`.
  - For a target agent `T`, core sums decayed counts of remembered `action`
    entries for `T` plus `archetypeShare` times decayed counts for other
    remembered agents sharing `T`'s `archetype` (defaulting to entity `kind`
    when the ruleset declares no `agent.archetype`).
  - For each candidate intent `i` among the intents visible/discoverable for
    `T` (up to `MAX_PREDICTED_INTENTS`):
    ```
    P(i | T) = (prior(i) + w_mem * decayedCount(T, i))
               / sum_j (prior(j) + w_mem * decayedCount(T, j))
    ```
  - More precedent and more consistent precedent shift probability away from
    the prior toward observed behavior. With no precedent, `P` reduces to the
    normalized profile prior (allowing optimistic, pessimistic, or neutral
    defaults under uncertainty).
- **Expression functions in behaviors:**
  - `predict(target, intentName): number` — predicted probability in `[0, 1]`
    that `target` chooses `intentName` next;
  - `predictTop(target): string` — highest-probability predicted intent name
    (ties broken in declaration order).
- Predictions are cached per `(decidingAgent, target)` and invalidated only
  when awareness of `target` or `memory.actions` changes.

### Helpers, considerations, curves, and profiles

```yaml
format: 3
behaviorSet: { id: default }
ruleset: { id: holdem, version: 0.3.0 }

helpers:
  handStrength:
    params: { player: player }
    type: number
    value: "..."

considerations:
  targetHurt:
    params: { target: creature }
    input: "1.0 - double(target.hp) / double(target.hpMax)"
    curve: { kind: linear, slope: 1.0, offset: 0.0 }
  closeThreat:
    params: { actor: creature, to: cell }
    input: "double(pathCost('walk', actor.pos, to)) / double(max(1, actor.speed))"
    curve: { kind: logistic, k: -6.0, mid: 0.5 }

behaviors:
  reckless:
    extends: hunter                       # optional inheritance
    memory:
      length: "clamp(16 + self.mod['int'] * 4, 4, 64)"
      decay: { kind: exponential, halfLife: 6 }
    priors:
      default: { attack: 2.0, opportunityAttack: 1.5, move: 1.0 }
      precedentWeight: 1.0
      archetypeShare: 0.25
    select: { mode: weighted, top: 3, temperature: 0.25 }
    intents:
      attack:
        combine: sum                      # `sum` (default) or `product`
        terms:
          - { use: targetHurt, weight: 2.5 }
          - { use: expectedDamage, weight: 4.0 }
      endTurn: 1                          # scalar shorthand remains valid
    goals:
      - { name: bloodied, when: "actor.hp * 2 <= actor.hpMax", scale: { attack: 1.4, move: 0.5 } }
```

- **Behavior-local helpers (`helpers`):** Named, typed expressions compiled
  against the registry and evaluated through the deciding agent's view, so a
  ruleset never has to carry AI-only derived fields (such as hold 'em's
  `strength`).
- **Considerations (`considerations`):** Named, reusable terms shared across
  behaviors and merged behavior sets (replaced by name on merge). Each maps
  its numeric `input` expression into `[0, 1]` through a closed set of four
  deterministic response curves (clamped to `[0, 1]`):
  Why: a consideration is small enough to read, reuse, and inspect one at a
  time, where a nested expression is not.

  | Curve | Parameters | Output (clamped to `[0, 1]`) |
  |---|---|---|
  | `linear` | `slope`, `offset` | `slope * x + offset` |
  | `polynomial` | `exponent` (≥ 0), `slope?`, `offset?`, `invert?` | `(invert ? 1 - x : x)^exponent * slope + offset` |
  | `logistic` | `k`, `mid` | `1 / (1 + exp(-k * (x - mid)))`, rounded to `1e-6` so Node and Chromium match bit-for-bit (`INV-3`, `INV-5`) |
  | `step` | `threshold`, `low?` (0), `high?` (1) | `x >= threshold ? high : low` |

- **Combination:**
  - `combine: sum` (default): `sum(weight_i * curved_i)`.
  - `combine: product`: compensated geometric mean
    `(prod(curved_i ^ weight_i)) ^ (1 / sum(weight_i))`, so scores with more
    considerations are not penalized by extra factors.
- **Weights:** A term's `weight` is a literal number or a numeric expression
  reading only what the deciding agent is aware of or remembers (including its
  own fields).
- **Goals:** Applied after combination in declaration order, multiplying the
  score when `when` holds ([`docs/decisions.md`](../docs/decisions.md)).
- **Scalar shorthand:** Bare `scores: { intent: expr }` and scalar
  `intents: { intent: expr }` remain valid alongside structured `terms`.
- **Profiles and inheritance:** A behavior may specify `extends: <parent>` to
  inherit and selectively override terms (by `use` name), goals (by `name`),
  priors (by intent name), memory settings, and selection mode. Circular
  `extends` is refused (`CompileError`, `INV-2`).

### Bounds

Enforced by core for performance and safety (`INV-2` / `RuleError`):

| Bound | Value |
|---|---|
| `MAX_MEMORY_LENGTH` | `256` perceived events per agent |
| `MAX_CONSIDERATIONS` | `32` terms per intent per behavior |
| `MAX_PREDICTION_TARGETS` | `16` predicted agents per decision |
| `MAX_PREDICTED_INTENTS` | `16` candidate intents per predicted target |
| `MAX_PATH_NODES` | `4096` expanded nodes per path query |
| `MAX_STEPS` | `1_000_000` flow steps between decisions |

## What scoring is held to

- **The aim is a decision model that responds to its configuration**, not the
  one that wins most. A dull goblin plays like a dull goblin, a brilliant
  wizard like a brilliant wizard, a reckless barbarian like a reckless
  barbarian.
- The mechanics compile and run under a variety of configurations in more
  rulesets than the 5e one (`INV-1`), including at least one non-tactical
  ruleset (such as seven-card stud, hold 'em, or gin rummy).
- **Exposed measures:** `analyzeMatch(registry, scenario, log, behaviors)`
  (and `analyzeMatches` over a suite of matches, exported from `src/index.ts`)
  reports:
  - `dominance`: per `(behavior, intent, term)`, the fraction of decisions
    where removing that term flips the top choice and its share of score
    variance;
  - `ignored`: declared terms on exercised intents whose removal flips 0% of
    decisions and whose score variance share is `< 0.01`;
  - `optionEntropy`: mean Shannon entropy of chosen option distributions;
  - `prediction`: Brier score and top-1 accuracy of each agent's opponent
    predictions against the opponent's actual next intent.
- **Property test thresholds** (over ≥ 40 seeded matches per fixture):
  - **Probability response:** under `weighted` selection, a strictly
    lower-scored option is chosen strictly less often (paired frequency gap
    ≥ 10 percentage points);
  - **Profile differentiation:** distinct profiles produce distinct
    intent-frequency vectors (L1 distance ≥ 0.25) matching each profile's
    description;
  - **Awareness improves prediction:** a more-aware agent achieves strictly
    lower opponent-prediction Brier score (by ≥ 0.05) than a less-aware agent
    in the same fixture;
  - **No dominance or ignored-info failure:** no single consideration in a
    multi-term intent holds `> 0.90` score variance share across all
    decisions, and no declared term on an exercised intent holds `0%` variance
    share across the fixture suite.

## Decisions with large ranges

- **A decision is hierarchical.** An intent with a wide scalar parameter is
  not listed once per binding; discrete parameters form the decision's option
  list, and ranged scalar parameters are supplied when submitting the choice.
  Why: listing every binding of a wide param is inefficient at best and
  impossible at worst, and cutting the range to a few values changes the game.

```yaml
intents:
  raise:
    params:
      player: player
      to:
        type: int
        range:
          min: "game.bet + game.minRaise"
          max: "player.staked + player.chips"
          step: 1                         # optional; default 1 for int (must be > 0)
    gate:
      - "!player.acted"
```

- A scalar param of type `int` or `number` may declare
  `range: { min: Expr, max: Expr, step?: Expr }` instead of `in: Expr` (giving
  both is a `CompileError`).
- **Pre-offer legality:** Core evaluates `min`, `max`, and `step` in the
  deciding agent's view while enumerating options. When `min > max`,
  `step <= 0`, or (for `int`) no integer `min + k * step <= max` exists, that
  binding is not offered.
- A gate on an intent with a ranged param may not read that ranged param
  (`CompileError`, `INV-2`), so legality is settled before offering without
  enumerating the range.
- **Unified seat surface:**
  ```ts
  export interface RangeSpec {
    type: 'int' | 'number';
    min: number;
    max: number;
    step?: number;
  }
  export interface Option {
    intent: string;
    params: Record<string, Value>;
    ranges?: Record<string, RangeSpec>;
  }
  ```
  - `match.submit(index: number, values?: Record<string, number>, rng?: number)`:
    when `options[index].ranges` is present, `values` must supply every key in
    `ranges`, each finite, within `[min, max]`, integer for `int`, and aligned
    to `step` (`(v - min) % step === 0` for `int`). Any invalid value throws
    `RuleError` and records nothing. Passing `values` when `ranges` is absent
    also throws `RuleError`.
  - `Seat.choose(request)` returns `number | { index: number; values?: Record<string, number> }`.
  - A scripted behavior declares `chooseParam: { <param>: <expr> }` on the
    intent (evaluated over the discrete params, agent view, memory, and
    predictions, clamped and snapped to `[min, max]` by `step`; defaults to
    `min` when omitted).
- **Log and explaining:** The `intent` log entry records the complete concrete
  `params` (discrete and submitted ranged values), `of: decision.options.length`
  (count of discrete options), and `ranged: true` when any ranged param was
  supplied. `match.explain()` includes `ranges` on each legal candidate.
- **Several of many are chosen one at a time**, as a repeating prompt of
  single decisions: six spells of thirty are six decisions.

## Selection

- A behavior declares `select`:
  - `{ mode: best }` (default): picks the highest-scoring option, breaking
    ties uniformly from the seat's stream;
  - `{ mode: weighted, top?: number, temperature?: number }`: sorts options
    deterministically by score descending then index ascending, keeps the top
    `top` (default all), computes fixed-precision weights
    `round(exp((score_i - score_max) / temperature) * 1e6)` (default
    `temperature: 1.0`, must be `> 0`), and draws one index from the seat's
    stream (`INV-3`, `INV-5`).
  Why: weighted selection gives varied play from one behavior and stays
  deterministic across Node and browsers.

## Path distance

- Path distance between two cells is the least cost of a route between them,
  and the ruleset says what a route costs. Core runs bounded Dijkstra search
  and holds no rule of its own about steps, terrain, or diagonals.
  Why: a grid's movement rules belong to the ruleset, not the runtime.
- Rules and behaviors evaluate path cost from the same declaration:

```yaml
space:
  grid: square
  paths:
    walk:
      step: "neighbors(from)"             # optional on a grid (default: neighbors(from)); required without grid
      cost: "tables.squareCost[cellAt(to).terrain]"
      passable: "!all.creature.exists(c, !c.defeated && c.pos == to && c.side != mover.side)"
      params: { mover: creature }
    alternating:
      state: { type: int, init: 0 }       # optional small route state (int or enum, ≤ 8 states/cell)
      cost: "from.x != to.x && from.y != to.y ? (route == 1 ? 10 : 5) : 5"
      nextState: "from.x != to.x && from.y != to.y ? 1 - route : route"
```

- Each entry under `space.paths` (or top-level `paths` for spaces without a
  grid) declares `cost` (must return `> 0` at runtime, else `RuleError`),
  optional `params`, optional `step` (`list<cell>` over `(from, params...)`),
  optional `passable` (`bool` over `(from, to, route?, params...)`), and
  optional `state` + `nextState` carried as variable `route` (at most 8
  distinct values per cell).
- **Expression functions (available in rules, gates, and behaviors):**
  - `pathCost(ruleName, from, to, ...params): int` — minimum cost from `from`
    to `to`, or `-1` if unreachable;
  - `reachable(ruleName, from, budget, ...params): list<cell>` — every cell
    reachable with total cost `<= budget` (`from` included at cost 0), ordered
    by ascending cost then row order;
  - `pathCells(ruleName, from, to, ...params): list<cell>` — shortest path
    from `from` to `to` (excluding `from`, including `to`), ties broken in row
    order; empty list if unreachable.
- Expanding more than `MAX_PATH_NODES` nodes throws `RuleError`.
