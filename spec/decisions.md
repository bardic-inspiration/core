# Spec: decisions

How the bundled utility driver chooses for an agent and how rules and
drivers query path distance.

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).
This area of [the spec](../SPEC.md#v210--the-build-out) extends the
bundled driver of [format 4](../docs/format.md#driver-requests). Every
expression a behavior set writes is an [evidence
expression](../docs/format.md#evidence-scope): it reads the deciding
agent's `reports` and `recall`, the option's public parameters, public
constants, and the [public map](../docs/format.md#the-public-map), and nothing
else of the state.

## Strategy and evidence

A profile controls how a driver interprets evidence. It can favor a risky
attempt, discount an old sighting or predict a bluff. It cannot change
what an agent perceives, what the game remembers, which options are
offered or how the rules resolve them. A human or another program can
choose without evaluating a profile. Replay requires no behavior set.

The [game model](../docs/architecture.md#fact-event-observation-memory-inference-choice)
separately describes games in which knowledge or forgetting has a
mechanical effect. Neither a prediction nor a zero memory weight changes
such a rule. The [exploratory brief](decisions-brief.md) covers lookahead,
hidden-value inference, reflection and cross-match memory.

## Scoring

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** The driver scores the options the runtime has already enumerated. This is the frame the sections after it fill in.

**Shape.**

| Level | Supplies |
|---|---|
| Runtime | The agent's current reports and recall, ordered options, bounds and the seat's random stream. |
| Bundled driver | Uses core's scoring, prediction, selection and ranged-value calculations to choose from the offer. |
| Ruleset | What it reports and to whom, any clock it reports, and path cost rules. |
| Behavior set | Helpers, considerations, response curves, profiles (preset or derived), prediction priors, ranged-value formulas, and selection modes. |
| Scenario and the current state | Agents, seat bindings, and live inputs. |

- A driver's **considerations** draw on the deciding agent's evidence and the
  driver's own predictions.
- A position is scored as a consideration over a param's value. Core has no
  notion of scoring cells; a cell is one type of param among others.

**Not changing.** What the runtime offers, and that the rules never read a behavior.

**Makes false.** Nothing by itself.

## Precedents and decay

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A **precedent** is an action the deciding agent has evidence of: who appeared
to act, as the key the agent knows them by, which intent it looked like, how
old it is, and the actor's archetype and kind where the ruleset reports them.
Precedents come from the agent's evidence alone. How a ruleset's reports
supply them is an [open question](#open-questions); the rules below take the
list as given, oldest first.

A behavior profile configures how many precedents it reads and how it weighs
them. Neither changes what the agent can recall.

**Shape.**

- `memory.length`: a whole-number evidence expression, clamped to
  `[0, MAX_MEMORY_LENGTH]`. The profile reads only the most recent `length`
  precedents. Default `MAX_MEMORY_LENGTH`.
- `memory.decay`, giving each precedent a `weight` in `[0, 1]` from its `age`:
  - `{ kind: none }` (default): `1`;
  - `{ kind: linear, halfLife: h }`: `max(0, 1 - age / (2 * h))`;
  - `{ kind: exponential, halfLife: h }`: `pow(2, -age / h)`
    ([Deterministic math](#deterministic-math));
  - a numeric evidence expression over `age`, clamped to `[0, 1]`.
  A literal `halfLife` must be greater than 0 (`CompileError`).
- Age is in the units of a clock the ruleset reports. Core supplies none, so
  time an agent was not told of never ages a precedent.

**Not changing.** What the agent holds and recalls, and any rule in which forgetting has a mechanical effect.

**Makes false.** [`docs/format.md`](../docs/format.md#behaviors): a behavior holds scores, `chooseParam`, and goals.

## Prediction

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A **prediction** of another agent is a probability distribution over the
intents it may choose next, worked out from the deciding agent's evidence.
Nothing of the other agent's is played forward.

**Shape.**

- **No peeking:** Prediction reads only the deciding agent's evidence and
  profile — never another agent's fields, behavior, or gates.
- **Priors.** A profile declares `priors`:
  - `default`: pseudo-counts per intent name (each ≥ 0);
  - `byArchetype` and `byKind`: maps from an archetype value or a kind name
    to pseudo-counts that replace `default`'s for the intents they name;
  - `precedentWeight` (`w_mem`, ≥ 0, default `1`) and `archetypeShare` (in
    `[0, 1]`, default `0`).
  For a target `T`, whose archetype and kind are the ones reported to the
  deciding agent, if any, `prior(i)` is `byArchetype[T's archetype][i]`, else
  `byKind[T's kind][i]`, else `default[i]`, else `0`.
- **Counts.** `decayedCount(T, i)` is the sum of `weight` over the
  precedents (as the behavior's `length` cuts them) whose actor is `T` and
  intent is `i`, plus `archetypeShare` times the same sum over precedents
  of other actors whose reported archetype is `T`'s.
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
  `target` is a [contact key](../docs/format.md#recognition) current for the
  deciding agent (`RuleError` otherwise), so two disguises of one agent are
  two targets until a rule connects them. More than
  `MAX_PREDICTION_TARGETS` distinct targets in one decision is a `RuleError`.
- Within a profile, predictions are cached per `(decidingAgent, target)`
  and recomputed only when the deciding agent's evidence changes. Scoring a
  second profile on the same decision gives the same results as scoring it first.

**Not changing.** What an agent perceives (`INV-6`), and every expression outside a behavior set: `predict` and `predictTop` are a behavior's alone.

**Makes false.** If the cache outlives a request, [`docs/decisions.md`](../docs/decisions.md#choose): bundled drivers keep no private state between decisions; and [`docs/format.md`](../docs/format.md#behaviors): a utility seat keeps nothing between requests.

## Helpers, considerations, curves, and profiles

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A behavior is written from small named parts: helper expressions, considerations that each map one input to `[0, 1]`, and profiles that inherit from one another.

**Shape.**

```yaml
format: 4
behaviorSet: { id: default }
ruleset: { id: skirmish, version: 0.1.0 }

helpers:
  hurt:
    params: { mark: string }
    type: number
    value: "reports.contact.filter(r, r.key == mark).map(r, 1.0 - r.fields.health).sum()"

considerations:
  targetHurt:
    params: { mark: string }
    input: "hurt(mark)"
    curve: { kind: linear, slope: 1.0, offset: 0.0 }
  closeThreat:
    params: { mark: string }
    input: "reports.contact.filter(r, r.key == mark).map(r, r.fields.turnsAway).sum()"
    curve: { kind: logistic, k: -6.0, mid: 0.5 }

behaviors:
  reckless:
    extends: hunter                       # optional inheritance
    memory:
      length: 32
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
          - { use: closeThreat, weight: 4.0 }
      endTurn: 1                          # scalar shorthand remains valid
    goals:
      - { name: bloodied, when: "reports.condition.exists(r, r.fields.health <= 0.5)", scale: { attack: 1.4, move: 0.5 } }
```

- **Behavior-local helpers (`helpers`):** Named, typed evidence expressions
  called by name, so a ruleset never has to carry AI-only derived fields (such
  as hold 'em's `strength`).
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
- **Weights:** A term's `weight` is a literal number or a numeric evidence
  expression.
- **Goals:** Applied after combination in declaration order, multiplying the
  score when `when` holds ([`docs/decisions.md`](../docs/decisions.md)).
- **Scalar shorthand:** Bare `scores: { intent: expr }` and scalar
  `intents: { intent: expr }` remain valid alongside structured `terms`.
- **Profiles and inheritance:** A behavior may specify `extends: <parent>` to
  inherit and selectively override terms (by `use` name), goals (by `name`),
  priors (by intent name), memory settings, and selection mode. Circular
  `extends` is refused (`CompileError`, `INV-2`).

**Not changing.** `scores`, scalar `intents`, `chooseParam`, and goals as v2.0.0 reads them.

**Makes false.** [`docs/decisions.md`](../docs/decisions.md#behaviors): a behavior gives one numeric expression per intent, and sets merge by their scores and goals alone; and the same in [`docs/format.md`](../docs/format.md#behaviors).

## Selection

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A behavior says how its scores become a choice: the best option, or a weighted draw.
Why: weighted selection gives varied play from one behavior; whole-number
weights keep the draw the same in every engine (`INV-3`, `INV-5`), and `q`
keeps their total in range however many options are kept.

**Shape.**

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

**Not changing.** The default, and the seat's stream, which stays apart from the rules' dice.

**Makes false.** The utility driver takes the option its behavior scores highest: [`docs/decisions.md`](../docs/decisions.md#choose), [`docs/format.md`](../docs/format.md#behaviors), and [`docs/api.md`](../docs/api.md#drivers).

## Deterministic math

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Core has its own `exp`, `ln`, and `pow`, which give the same bits in every engine.
Why: ECMAScript lets each engine approximate `Math.exp` and its kin, so a
score computed with them can differ in the last bit between engines and
change a choice. Arithmetic ECMAScript defines exactly gives the same log
in every engine without a browser in the gate to prove it.

**Shape.**

- Core computes `exp(x)`, `ln(x)`, and `pow(x, y)` itself, using only `+`,
  `-`, `*`, `/`, comparisons, `Math.floor`, `Math.round`, and `Math.abs`,
  whose results ECMAScript defines exactly. Wherever this spec writes `exp`,
  `ln`, or `pow` — response curves, product combination, decay, and weighted
  selection — it means core's, never `Math.exp`, `Math.log`, `Math.pow`, or
  `**`.
- `pow(x, y)` with `y` a whole number multiplies by repeated squaring; with
  any other `y`, it is `exp(y * ln(x))` for `x > 0`, `0` for `x = 0` and
  `y > 0`, and a `RuleError` for `x < 0`.
- A test pins golden outputs of each function bit for bit, as
  `tests/rng.test.ts` pins the seeded stream, and checks they stay within a
  relative `1e-12` of `Math.exp`, `Math.log`, and `Math.pow` in Node.

**Not changing.** The seeded streams, and the arithmetic an expression already does.

**Makes false.** Nothing found.

## Explaining a choice

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** The match shows how a behavior scores the pending decision's options, term by term.

**Shape.**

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
  [paired tests](../docs/testing.md#paired-runs) require identical terms,
  predictions and parameter suggestions.

**Not changing.** `match.explain()`, which explains the offer, and `match.scores` and `match.chooseParams`.

**Makes false.** [`docs/api.md`](../docs/api.md#driving-a-match): the calls on `Match`; and [Every export](../docs/api.md#every-export).

## Path distance

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Path distance between two cells is the least cost of a route between them,
and the ruleset says what a route costs. Core runs bounded Dijkstra search
and holds no rule of its own about steps, terrain, or diagonals.
Why: a grid's movement rules belong to the ruleset, not the runtime. 5e's
difficult terrain and chess's sliding pieces are both routes the ruleset
prices.

**Shape.**

- A ruleset declares each kind of path once:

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
- **Expression functions**, for effects, derived values, and checks:
  - `pathCost(ruleName, from, to, ...params): int` — minimum cost from `from`
    to `to`, or `-1` if unreachable;
  - `reachable(ruleName, from, budget, ...params): list<cell>` — every cell
    reachable with total cost `<= budget` (`from` included at cost 0), ordered
    by ascending cost, then the space's order (row order on a grid, levels
    included; index order on points);
  - `pathCells(ruleName, from, to, ...params): list<cell>` — shortest path
    from `from` to `to` (excluding `from`, including `to`), ties broken in the
    space's order; empty list if unreachable.
- A path's expressions read the full state, so a rule that lets an agent plan
  a route reports the cells or costs it may know. An evidence expression
  can't call these functions ([Open questions](#open-questions)).
- A path query is computed at most once per state, rule, and arguments. A
  test counts the searches ([cost of a change](../docs/architecture.md#quality-bars)).
- Expanding more than `MAX_PATH_NODES` nodes throws `RuleError`.

**Not changing.** The host contract: a path is core's to search, and a host answers the same four functions. Evidence scope gains no function.

**Makes false.** [`docs/format.md`](../docs/format.md#function-library): the functions an expression may call; and under [Space](../docs/format.md#space), what `space` declares.

## Bounds

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** Limits core enforces for performance and safety (`INV-2` / `RuleError`), each built with the section that needs it.

**Shape.**

| Bound | Value | Built with |
|---|---|---|
| `MAX_MEMORY_LENGTH` | `256` precedents per profile | [Precedents and decay](#precedents-and-decay) |
| `MAX_CONSIDERATIONS` | `32` terms per intent per behavior | [Helpers, considerations, curves, and profiles](#helpers-considerations-curves-and-profiles) |
| `MAX_PREDICTION_TARGETS` | `16` predicted agents per decision | [Prediction](#prediction) |
| `MAX_PREDICTED_INTENTS` | `16` candidate intents per predicted target | [Prediction](#prediction) |
| `MAX_PATH_NODES` | `4096` expanded nodes per path query | [Path distance](#path-distance) |

**Not changing.** The bounds in [`docs/format.md`](../docs/format.md#suspension-and-limits).

**Makes false.** [`docs/architecture.md`](../docs/architecture.md#quality-bars): "Bounds" lists every limit on a match.

## What scoring is held to

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** The aim is a decision model that responds to its configuration, not the
one that wins most. A dull goblin plays like a dull goblin, a brilliant
wizard like a brilliant wizard, a reckless barbarian like a reckless
barbarian.

**Shape.**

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
  - **Evidence improves prediction:** an agent the rules report more to
    achieves strictly lower opponent-prediction Brier score (by ≥ 0.05) than
    one they report less to in the same fixture;
  - **No dominance or ignored-info failure:** no single consideration in a
    multi-term intent holds `> 0.90` score variance share across all
    decisions, and no declared term on an exercised intent holds `0%` variance
    share across the fixture suite.

**Not changing.** What a match record holds: these measures are worked out after play and reach no driver.

**Makes false.** [`docs/api.md`](../docs/api.md#every-export): the list of exports.

## Open questions

Not contract. Resolve one by editing this file, then delete it here.

- **May an evidence expression ask for a path?** Gates and scores may ask
  about the [public map](../docs/format.md#the-public-map) one step at a time. A
  path whose `cost`, `step`, and `passable` read only public layers would
  disclose nothing more, but most paths also price or bar occupied cells,
  which an agent knows only from its reports.
- **How do a ruleset's reports supply precedents?** Core keeps no list of
  perceived actions, and a recalled value carries no age or order. Does a
  behavior set map a declared report's fields to actor, intent, and age, does
  the ruleset mark one report as its record of actions, or does the kit supply
  a pattern for both? Prediction and decay can't be built until this is
  settled. It must work for a ruleset that reports no actors, and it must not
  make core tell an agent what the rules did not.
