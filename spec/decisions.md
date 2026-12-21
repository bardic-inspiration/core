# Spec: decisions

How the bundled utility driver chooses for an agent and how rules and
drivers query path distance.

Release: v2.1.0. Plan: [#35](https://github.com/bardic-inspiration/core/issues/35).
This area of [the specification](../SPEC.md#v210--the-build-out) extends
the [existing decision contract](../docs/decisions.md). It uses the
format 3 visibility, memory and checkpoint rules. For format 4,
[driver requests](game-contract.md#driver-requests) and
[evidence expressions](game-contract.md#evidence-expressions) govern
which inputs a strategy can use.

## Strategy and evidence

A profile controls how a driver interprets evidence. It can favor a risky
attempt, discount an old sighting or predict a bluff. It cannot change
what an agent perceives, what the game remembers, which options are
offered or how the rules resolve them. A human or another program can
choose without evaluating a profile. Replay requires no behavior set.

The [game ontology](game-ontology.md#what-survives-the-encounter)
separately specifies games in which knowledge or forgetting has a
mechanical effect. Neither a prediction nor a zero memory weight changes
such a rule. The [exploratory brief](decisions-brief.md) covers lookahead,
hidden-value inference, reflection and cross-match memory.

## Scoring

The driver scores the options the runtime has already enumerated.

| Level | Supplies |
|---|---|
| Runtime | The agent's view, remembered evidence, ordered options, bounds, path queries and the seat's random stream. |
| Bundled driver | Uses core's scoring, prediction, selection and ranged-value calculations to choose from the offer. |
| Ruleset | Visibility rules, checkpoints, path cost rules, and optional agent archetypes. |
| Behavior set | Helpers, considerations, response curves, profiles (preset or derived), prediction priors, ranged-value formulas, and selection modes. |
| Scenario and the current state | Agents, seat bindings, and live inputs. |

- A driver's **considerations** draw on the deciding agent's awareness and
  memory and the driver's own predictions.
- A position is scored as a consideration over a param's value. Core has no
  notion of scoring cells; a cell is one type of param among others.

## Remembering with decay

Release: v2.1.0.

A behavior profile configures how much of the deciding agent's memory it
reads and how it weighs it. Neither changes what memory holds
([`docs/decisions.md`](../docs/decisions.md)).

- `memory.length`: a whole-number expression over `self`, clamped to
  `[0, MAX_MEMORY_LENGTH]`. `memory.actions` then holds only the most recent
  `length` entries. Default `MAX_MEMORY_LENGTH`.
- `memory.decay`, giving each perceived action a `weight` in `[0, 1]`:
  - `{ kind: none }` (default): `1`;
  - `{ kind: linear, halfLife: h }`: `max(0, 1 - age / (2 * h))`;
  - `{ kind: exponential, halfLife: h }`: `pow(2, -age / h)`
    ([Deterministic math](#deterministic-math));
  - a numeric expression over `self` and `age`, clamped to `[0, 1]`.
  A literal `halfLife` must be greater than 0 (`CompileError`).
- Each entry of `memory.actions` gains `weight: number`.

## Prediction

Release: v2.1.0.

- A **prediction** of another agent is a probability distribution over the
  intents it may choose next, worked out from what the deciding agent is
  aware of and remembers. Nothing of the other agent's is played forward.
- **No peeking:** Prediction reads only the deciding agent's awareness,
  memory, and profile — never another agent's hidden fields, behavior, or
  gates.
- **Priors.** A profile declares `priors`:
  - `default`: pseudo-counts per intent name (each ≥ 0);
  - `byArchetype` and `byKind`: maps from an archetype value or a kind name
    to pseudo-counts that replace `default`'s for the intents they name;
  - `precedentWeight` (`w_mem`, ≥ 0, default `1`) and `archetypeShare` (in
    `[0, 1]`, default `0`).
  For a target `T`, `prior(i)` is `byArchetype[T's archetype][i]`, else
  `byKind[T's kind][i]`, else `default[i]`, else `0`.
- **Counts.** `decayedCount(T, i)` is the sum of `weight` over the entries of
  `memory.actions` (as the behavior's `length` cuts it) whose actor is `T`
  and intent is `i`, plus `archetypeShare` times the same sum over entries
  of other actors whose `archetype` is `T`'s.
- **Candidates.** The intents with `prior(i) + w_mem * decayedCount(T, i) > 0`,
  at most `MAX_PREDICTED_INTENTS` of them: when there are more, those with
  the greatest value, ties broken by the registry's declaration order.
- **Probability.** For a candidate `i`:
  ```
  P(i | T) = (prior(i) + w_mem * decayedCount(T, i))
             / sum over candidates j of (prior(j) + w_mem * decayedCount(T, j))
  ```
  Any other intent has probability `0`. With no precedent, `P` reduces to the
  normalized prior (allowing optimistic, pessimistic, or neutral defaults
  under uncertainty); more and more consistent precedent shifts it toward
  observed behavior.
- **Expression functions in behaviors:**
  - `predict(target, intentName): number` — `P(intentName | target)`;
  - `predictTop(target): string` — the candidate with the highest
    probability, ties broken by declaration order, or `''` when there is no
    candidate.
  `target` is a handle to an agent the deciding agent is aware of
  (`RuleError` otherwise). More than `MAX_PREDICTION_TARGETS` distinct
  targets in one decision is a `RuleError`.
- Within a profile, predictions are cached per `(decidingAgent, target)`
  and recomputed only when the deciding agent's memory (including the
  ages used for decay) or awareness of `target` changes. Scoring a second
  profile on the same decision gives the same results as scoring it first.

## Helpers, considerations, curves, and profiles

Release: v2.1.0.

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
  deterministic response curves. An `input` that is not finite is a
  `RuleError`.
  Why: a consideration is small enough to read, reuse, and inspect one at a
  time, where a nested expression is not.

  | Curve | Parameters | Output (clamped to `[0, 1]`) |
  |---|---|---|
  | `linear` | `slope`, `offset` | `slope * x + offset` |
  | `polynomial` | `exponent` (≥ 0), `slope?` (1), `offset?` (0), `invert?` (false) | `pow(b, exponent) * slope + offset`, where `b` is `invert ? 1 - x : x` clamped to `[0, 1]` |
  | `logistic` | `k`, `mid` | `1 / (1 + exp(-k * (x - mid)))` |
  | `step` | `threshold`, `low?` (0), `high?` (1) | `x >= threshold ? high : low` |

  `exp` and `pow` are core's ([Deterministic math](#deterministic-math)).
- **Combination:**
  - `combine: sum` (default): `sum(weight_i * curved_i)`. Weights may be
    negative.
  - `combine: product`: compensated geometric mean
    `pow(prod(pow(curved_i, weight_i)), 1 / sum(weight_i))`, so scores with
    more considerations are not penalized by extra factors. Every weight is
    `≥ 0` (a negative literal is a `CompileError`, a negative computed weight
    a `RuleError`); `pow(0, 0)` is `1`, so a term of weight 0 has no effect;
    when every weight is 0 the score is 0.
    Why: under `product`, a curved value of 0 vetoes the option, which is the
    point of choosing it; a negative weight would turn that veto into
    infinity.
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

## Selection

Release: v2.1.0.

- A behavior declares `select`:
  - `{ mode: best }` (default): picks the highest-scoring option, breaking
    ties uniformly from the seat's stream, as today;
  - `{ mode: weighted, top?: number, temperature?: number }`:
    1. sorts options by score descending, then index ascending, and keeps
       the first `top` (default all), `n` of them;
    2. gives each kept option the whole-number weight
       `Math.round(exp((score_i - score_max) / temperature) * q)`, where
       `q = min(1_000_000, Math.floor((2 ** 31 - 1) / n))` and `temperature`
       (default `1.0`) must be `> 0`;
    3. draws `r = pick(total)` from the seat's stream and chooses the first
       kept option whose running total of weights exceeds `r`.
  `temperature` is in the units of the behavior's scores.
  Why: weighted selection gives varied play from one behavior; whole-number
  weights keep the draw the same in every engine (`INV-3`, `INV-5`), and `q`
  keeps their total in range however many options are kept.

## Deterministic math

Release: v2.1.0.

- Core computes `exp(x)`, `ln(x)`, and `pow(x, y)` itself, using only `+`,
  `-`, `*`, `/`, comparisons, `Math.floor`, `Math.round`, and `Math.abs`,
  whose results ECMAScript defines exactly. Wherever this spec writes `exp`,
  `ln`, or `pow` — response curves, product combination, decay, and weighted
  selection — it means core's, never `Math.exp`, `Math.log`, `Math.pow`, or
  `**`.
  Why: ECMAScript lets each engine approximate `Math.exp` and its kin, so a
  score computed with them can differ in the last bit between engines and
  change a choice. Arithmetic ECMAScript defines exactly gives the same log
  in every engine without a browser in the gate to prove it.
- `pow(x, y)` with `y` a whole number multiplies by repeated squaring; with
  any other `y`, it is `exp(y * ln(x))` for `x > 0`, `0` for `x = 0` and
  `y > 0`, and a `RuleError` for `x < 0`.
- A test pins golden outputs of each function bit for bit, as
  `tests/rng.test.ts` pins the seeded stream, and checks they stay within a
  relative `1e-12` of `Math.exp`, `Math.log`, and `Math.pow` in Node.

## Explaining a choice

Release: v2.1.0.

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
  - `predictions`: `[{ target, intent, p }]` for every prediction queried
    while scoring.
- Like [`docs/decisions.md`](../docs/decisions.md) "Explaining", it changes
  nothing in the match and never advances any random stream.
- The explanation gives the named behavior's evaluation of an offer. It
  cannot establish why an external driver chose or reveal an unobserved
  outcome. With a fixed profile and identical evidence and options, the
  [paired tests](game-ontology.md#paired-tests) require identical terms,
  predictions and parameter suggestions.

## Path distance

Release: v2.1.0.

- Path distance between two cells is the least cost of a route between them,
  and the ruleset says what a route costs. Core runs bounded Dijkstra search
  and holds no rule of its own about steps, terrain, or diagonals.
  Why: a grid's movement rules belong to the ruleset, not the runtime. 5e's
  difficult terrain and chess's sliding pieces are both routes the ruleset
  prices.
- Rules and behaviors evaluate path cost from the same declaration:

```yaml
space:
  grid: square
  paths:
    walk:
      step: "neighbors(from)"             # optional where `neighbors` is available
      cost: "tables.squareCost[cellAt(to).terrain]"
      passable: "!all.creature.exists(c, !c.defeated && c.pos == to && c.side != mover.side)"
      params: { mover: creature }
    alternating:
      state: { type: int, init: 0 }       # optional small route state (int or enum)
      cost: "from.x != to.x && from.y != to.y ? (route == 1 ? 10 : 5) : 5"
      nextState: "from.x != to.x && from.y != to.y ? 1 - route : route"
```

- Each entry under `space.paths` declares `cost` (an `int` expression that
  must be `> 0` at runtime, else `RuleError`), optional `params`, optional
  `step` (`list<cell>` over `(from, params...)`; defaults to `neighbors(from)`
  where the space has `neighbors`, and is required where it does not),
  optional `passable` (`bool` over `(from, to, route?, params...)`), and
  optional `state` + `nextState` carried as variable `route`. A search that
  reaches more than 8 distinct `route` values at one cell is a `RuleError`.
- **Expression functions (available in rules, gates, and behaviors):**
  - `pathCost(ruleName, from, to, ...params): int` — minimum cost from `from`
    to `to`, or `-1` if unreachable;
  - `reachable(ruleName, from, budget, ...params): list<cell>` — every cell
    reachable with total cost `<= budget` (`from` included at cost 0), ordered
    by ascending cost, then the space's order (row order on a grid, index
    order on points);
  - `pathCells(ruleName, from, to, ...params): list<cell>` — shortest path
    from `from` to `to` (excluding `from`, including `to`), ties broken in the
    space's order; empty list if unreachable.
- A path's expressions are evaluated in the scope of the call: through the
  deciding agent's view in gates and behaviors, so a route plans around only
  what the agent is aware of, and against the unfiltered state in effects.
- A path query is computed at most once per state, view, rule, and
  arguments. A test counts the searches ([cost of a change](../docs/architecture.md#quality-bars)).
- Expanding more than `MAX_PATH_NODES` nodes throws `RuleError`.

## Bounds

Enforced by core for performance and safety (`INV-2` / `RuleError`), beside
the bounds in [`docs/matches.md`](../docs/matches.md):

| Bound | Value | Release |
|---|---|---|
| `MAX_CONSIDERATIONS` | `32` terms per intent per behavior | v2.1.0 |
| `MAX_PREDICTION_TARGETS` | `16` predicted agents per decision | v2.1.0 |
| `MAX_PREDICTED_INTENTS` | `16` candidate intents per predicted target | v2.1.0 |
| `MAX_PATH_NODES` | `4096` expanded nodes per path query | v2.1.0 |

## What scoring is held to

Release: v2.1.0.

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
    where removing that term (and its weight) flips the top choice, and its
    share of score variance: the variance of the term's contribution across
    a decision's options over the variance of their scores, averaged over
    decisions. Under `product`, a term's contribution is
    `weight_i * ln(max(curved_i, 1e-6)) / sum(weight)`;
  - `ignored`: declared terms on exercised intents whose removal flips 0% of
    decisions and whose score variance share is `< 0.01`;
  - `optionEntropy`: mean Shannon entropy of chosen option distributions;
  - `prediction`: Brier score and top-1 accuracy of each agent's opponent
    predictions against the opponent's actual next intent. This comparison
    uses the full log after play. It supplies no evidence to a driver
    during the match.
- **Property tests** over seeds 1 to 40 of each fixture, deterministic like
  every recorded match:
  - **Probability response:** under `weighted` selection, a strictly
    lower-scored option is chosen strictly less often (paired frequency gap
    ≥ 10 percentage points);
  - **Profile differentiation:** distinct profiles produce distinct
    intent-frequency vectors (L1 distance ≥ 0.25), and each fixture states
    its profiles' descriptions as inequalities between intent frequencies
    (`reckless` attacks more often than `cautious`) that hold;
  - **Awareness improves prediction:** a more-aware agent achieves strictly
    lower opponent-prediction Brier score (by ≥ 0.05) than a less-aware agent
    in the same fixture;
  - **No dominance or ignored-info failure:** no single consideration in a
    multi-term intent holds `> 0.90` score variance share across all
    decisions, and no declared term on an exercised intent holds `0%` variance
    share across the fixture suite.
