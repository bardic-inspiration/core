# Spec: decisions

How agents decide. v2.0.0 builds per-agent awareness, memory recorded in the
log, and decisions with large ranges: the parts that change the log and the
decision a seat is shown. v2.1.0 builds on them, adding to the behavior
format and the exported API only: remembering with decay, opponent
prediction, named considerations with response curves and profiles, declared
selection, deterministic math, explaining a choice, ruleset-declared path
distance, and exposed measures. An area of [`SPEC.md`](../SPEC.md). How
decisions work today is in [`docs/decisions.md`](../docs/decisions.md).

Capabilities beyond v2.1.0 — multi-step lookahead, statistical inference
about hidden values, in-match reflection and calibration, and cross-match
campaign memory — live as a brief in
[`spec/decisions-brief.md`](decisions-brief.md) (`Plan: #28`).

## Scoring

Scoring is a multi-step algorithm. Four levels each supply a part of it:

| Level | Supplies |
|---|---|
| Core | The mechanics of awareness, memory, prediction, considerations, curves, selection, ranged parameters, pathfinding, and hard bounds. |
| Ruleset | Visibility rules, checkpoints, path cost rules, and optional agent archetypes. |
| Behavior set | Helpers, considerations, response curves, profiles (preset or derived), prediction priors, ranged-value formulas, and selection modes. |
| Scenario and the current state | Agents, seat bindings, and live inputs. |

- **An agent owns its awareness and its memory; a behavior reads them.** An
  agent is an entity of a kind marked `agent`; a prop never decides and
  holds no knowledge. A seat owns any number of agents and an agent has
  exactly one seat, so a seat playing several entities decides for each from
  what that one knows ([`SPEC.md`](../SPEC.md) "Agents and props").
  Why: knowledge held by the seat made every creature of a seat know what any
  of them perceived, and left a ruleset to split seats to prevent it.
- What an agent's memory holds is fixed by the rules and the log alone. How
  much of it a behavior reads, and how it weighs it, is the behavior's
  ([Remembering with decay](#remembering-with-decay)).
  Why: the log and `fold` cannot depend on which behavior was bound to a
  seat, or on whether a person filled it (`INV-4`).
- An agent's **considerations** are assembled from three sources: its
  awareness, its memory, and its predictions.
- A position is scored as a consideration over a param's value. Core has no
  notion of scoring cells; a cell is one type of param among others.

## Awareness

Release: v2.0.0.

- Awareness is the part of the current state an agent can perceive. It is
  present tense: what is visible to the agent now.
- **Awareness is per-agent `visible`.** One mechanism governs both legality
  (domains and gates) and scoring ([`SPEC.md`](../SPEC.md) "Per-agent
  visibility and whole-entity hiding").
- An agent is not aware of anything hidden from it. What it knew of a thing
  before that thing was hidden is memory, not awareness.
- By default an agent is aware of everything of its own. A ruleset may hide an
  agent's own field with an explicit `fields.<f>.visible` expression.
- A seat's view is made from what its live agents are aware of
  ([`SPEC.md`](../SPEC.md) "Per-agent visibility and whole-entity hiding").

## Memory

Release: v2.0.0.

Memory is past tense: what an agent was aware of, and the intents chosen by
other agents that it perceived as each occurred.

### What memory holds

`state.memory[agentId]`, for each live agent:

1. **Last-perceived snapshots (`last`):** for each entity the agent has lost
   awareness of, wholly or a field at a time, a record
   `{ whole: boolean, at: number, fields: Record<string, Value> }`: `whole`
   when the agent is no longer aware of the entity at all, `fields` the last
   values it perceived of each field it lost, and `at` the memory clock when
   it last lost any. When the agent perceives a field again, that field
   leaves `fields`; when it is aware of the entity again, `whole` becomes
   `false`; a record with `whole: false` and no fields is removed.
2. **Perceived actions (`actions`):** the intents chosen by other agents
   while this agent was aware of the actor, oldest first, each
   `{ actor, archetype, intent, at }`. When a perceived action would make
   the list longer than `MAX_MEMORY_LENGTH`, the oldest is dropped.

- Memory covers entities and their fields. Links, globals, and the ground
  are not remembered.
- Params of a perceived action are not recorded.
  Why: params can name what a perceiver is not aware of, which would make
  one action's record differ between perceivers; prediction works over
  intent names ([Prediction](#prediction)).
- When an entity is destroyed, the agents aware of it keep no record of it,
  and an agent not aware of it keeps the record it has. When an agent is
  destroyed, its memory is removed from `state.memory`.

### The memory clock and age

- The **memory clock** is `state.checkpoints` when the ruleset declares any
  `checkpoint` ([`SPEC.md`](../SPEC.md) "Checkpoints, end conditions, and
  kind checks"), else the number of `intent` entries in the log so far.
- An entry's `at` is the clock when it was recorded, and its
  `age = clock - at`.

### When perception settles

Awareness is compared with what each agent was last aware of at a **settle
point**, and only there:

- after setup;
- when a decision is asked, before its options are enumerated;
- at every checkpoint, after kind checks and before end conditions.

Between settle points, a thing that comes into view and leaves it again is
not perceived.
Why: rules change state many writes at a time, and perceiving each write
would record states no agent could have acted on.

A perceived action is recorded when its `intent` entry is logged (chosen or
adjudicated), for every live agent other than the actor that is aware of the
actor at that moment.

### Where memory lives

- An agent that is deciding does not read the log: it decides from its memory.
  Why: the log holds every event of the match, and an agent remembers only
  what it perceived.
- **Perception is recorded in the log as separable entries**
  (`t: 'perceive'`):
  ```ts
  | { t: 'perceive'; seq: number; kind: 'lost'; agent: string; target: string; whole: boolean; fields: Record<string, Value>; at: number; cause?: number }
  | { t: 'perceive'; seq: number; kind: 'seen'; agent: string; target: string; whole: boolean; fields: string[]; at: number; cause?: number }
  | { t: 'perceive'; seq: number; kind: 'action'; by: string[]; actor: string; archetype: string; intent: string; at: number; cause?: number }
  ```
  - `lost`: at a settle point, `agent` lost awareness of `target` (`whole`)
    or of the listed fields; `fields` holds the last values it perceived of
    what it lost.
  - `seen`: at a settle point, `agent` became aware again of `target`
    (`whole`) or of the listed fields, which it remembered.
  - `action`: one entry per perceived intent, listing every perceiving
    agent in `by`, in entity-id order. It is written straight after the
    `intent` entry it records, and not at all when no agent perceived it.
- Within one settle point, entries are ordered by agent id, then target id.
- `apply(state, entry)` folds `perceive` entries into `state.memory`, so
  `fold(log)` and `Snapshot` reproduce every agent's exact memory (`INV-4`).
- `stripPerception(log)` removes all `t: 'perceive'` entries, and
  `replay(registry, scenario, strippedLog, { ignorePerception: true })`
  replays all rule writes, rolls, decisions, and signals entry for entry
  (`INV-3`, `INV-4`).
- The log grows with changes in what agents perceive: a `seen` or `lost`
  entry for each change of awareness, and one `action` entry per perceived
  intent, however many agents perceived it.

### Reading memory

- **Behaviors only:** Only behavior expressions (scores, goals, and the
  expressions v2.1.0 adds: helpers, considerations, priors, ranged-value
  formulas) may read `memory`. Rules, gates, domains, derived values, and
  end conditions cannot reference `memory` (`CompileError`, `INV-2`).
  Why: keeping rules independent of memory guarantees that stripping
  perception entries leaves a log whose rules replay identically.
- In a behavior, `memory` is the deciding agent's:
  - `memory.actions`: `list` of `{ actor: string, archetype: string,
    intent: string, at: int, age: int }`, oldest first;
  - `memory.last.<kind>`: for each declared kind, a `list` of
    `{ id: string, whole: bool, at: int, age: int, fields: <the kind's
    fields> }`, in id order. A field absent from the record is tested with
    `has(r.fields.f)`.
  Why: typing `last` by kind keeps each field's type known (CEL refuses
  `dyn`).

## Decisions with large ranges

Release: v2.0.0.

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
          step: 1                         # optional
    gate:
      - "!player.acted"
```

- A scalar param of type `int` or `number` may declare
  `range: { min: Expr, max: Expr, step?: Expr }` instead of `in: Expr` (giving
  both is a `CompileError`). `min`, `max`, and `step` read only the intent's
  discrete params, `seat`, and the state.
- **Steps.** For `int`, `step` defaults to `1` and must be a whole number.
  For `number`, an omitted `step` means any finite value in `[min, max]`.
- **Pre-offer legality:** Core evaluates `min`, `max`, and `step` in the
  deciding agent's view while enumerating options. When `min > max`,
  `step <= 0`, or (for `int`) `step` is not a whole number, that binding is
  not offered.
- A gate on an intent with a ranged param may not read that ranged param
  (`CompileError`, `INV-2`), so legality is settled before offering without
  enumerating the range. A legal set that is not one range (all-in for less
  than a minimum raise) is a separate intent.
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
    when `options[index].ranges` is present, `values` must supply every key
    in `ranges`, each finite and within `[min, max]`, and, when `step` is
    given, aligned to it: `v === min + Math.round((v - min) / step) * step`,
    which is exact for whole numbers and the same in every engine. An `int`
    value must be a whole number. Any invalid value throws `RuleError` and
    records nothing. Passing `values` when `ranges` is absent also throws
    `RuleError`.
  - `Seat.choose(request)` returns `number | { index: number; values?: Record<string, number> }`.
  - `match.choose(query, values?)` ([`docs/api.md`](../docs/api.md)
    "Choosing by intent") passes `values` on as `submit` does.
  - A scripted behavior declares `chooseParam: { <param>: <expr> }` on the
    intent, a numeric expression in the behavior's scope over the option's
    discrete params. Its value is clamped to `[min, max]` and, with a
    `step`, moved to the nearest aligned value (ties toward `min`) that is
    not above `max`. Without `chooseParam`, the value is `min`.
- **Log and explaining:** The `intent` log entry records the complete concrete
  `params` (discrete and submitted ranged values), `of: decision.options.length`
  (count of discrete options), and `ranged: true` when any ranged param was
  supplied. `match.explain()` includes `ranges` on each legal candidate.
- **Several of many are chosen one at a time**, as a repeating prompt of
  single decisions: six spells of thirty are six decisions.

## Remembering with decay

Release: v2.1.0.

A behavior profile configures how much of the deciding agent's memory it
reads and how it weighs it. Neither changes what memory holds
([Memory](#memory)).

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
- Predictions are cached per `(decidingAgent, target)` and worked out again
  only when the deciding agent's memory, or its awareness of `target`, has
  changed.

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
  arguments; a test counts the searches ([`SPEC.md`](../SPEC.md) "Work in
  proportion to change").
- Expanding more than `MAX_PATH_NODES` nodes throws `RuleError`.

## Bounds

Enforced by core for performance and safety (`INV-2` / `RuleError`), beside
the bounds in [`docs/matches.md`](../docs/matches.md):

| Bound | Value | Release |
|---|---|---|
| `MAX_MEMORY_LENGTH` | `256` perceived actions per agent | v2.0.0 |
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
    predictions against the opponent's actual next intent.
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
