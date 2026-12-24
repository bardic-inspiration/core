# Spec: decisions

How the bundled utility driver chooses for an agent and how rules and
drivers query path distance.

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).
This area of [the spec](../SPEC.md#v210--the-build-out) extends the
bundled driver of [format 4](../docs/format.md#driver-requests). Every
expression a behavior set writes is an [evidence
expression](../docs/format.md#evidence-scope): it reads the deciding
agent's `reports` and `recall`, the option's public parameters, public
constants, [public kinds](../docs/format.md#public-kinds) and
[globals](../SPEC.md#public-globals), and the
[public map](../docs/format.md#the-public-map), and nothing else of the state.

Wherever this spec writes `exp`, `ln` or `pow`, it means
[core's](../docs/architecture.md#deterministic-math).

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

## Precedents and decay

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A **precedent** is an action the deciding agent has evidence of: who appeared
to act, as the key the agent knows them by, which intent it looked like, how
old it is, and the actor's archetype and kind where the agent knows them.
The rules tell each witness what it saw, as a [report](../docs/format.md#reports).
A behavior set says how to read those reports as precedents, in two sections
beside `helpers` and `considerations`: `precedents` and `actors`.

Why: that a report means "this agent chose that intent" is an inference, and
inference is the strategy's ([Strategy and evidence](#strategy-and-evidence)).
A mark on the report would have the ruleset name a concept that only the
bundled driver has.

A behavior profile configures how many precedents it reads and how it weighs
them. Neither changes what the agent can recall.

**Shape.** The three parts below: how a set [reads precedents](#reading-precedents),
how a profile [weighs them](#weighing-precedents), and the kit pattern by which
a ruleset [tells what others did](#telling-what-others-did).

**Not changing.** What the agent holds and recalls, and any rule in which forgetting has a mechanical effect. The ruleset format: a report declares nothing about precedents, and a ruleset that tells no one what others did needs no change.

**Makes false.**

- [`docs/format.md`](../docs/format.md#behaviors): a behavior holds scores, terms, `chooseParam`, and goals; and under [Inheritance and merging](../docs/format.md#inheritance-and-merging), what a later set adds to or replaces.
- [`docs/format.md`](../docs/format.md#evidence-scope): the list of a behavior set's expressions.
- [`docs/format.md`](../docs/format.md#patterns): the patterns the kit holds.

### Reading precedents

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** `precedents` turns each item of one list into a precedent. `actors` lists the
agents that the deciding agent can tell apart, and what it knows each to be.

**Shape.**

```yaml
# hold 'em: players are public entities, and `game.hand` is a public global
precedents:
  each: r
  in: recall.acted
  actor: r.fields.who
  intent: r.fields.did
  age: "game.hand - r.fields.at"
actors:
  - { each: p, in: all.player, key: p.id, kind: "'player'" }
```

```yaml
# 5e: creatures are contacts, and the round is reported
precedents:
  each: r
  in: recall.acted
  actor: r.fields.who
  intent: r.fields.did
  age: "reports.clock[0].fields.round - r.fields.at"
actors:
  - { each: c, in: recall.contact, key: c.key, archetype: c.fields.looks, kind: "'creature'" }
```

- `precedents` is one mapping, and `actors` a list of entries. `in` is a list,
  and `each` names its item in the expressions beside it. Each is an evidence
  expression and may call the set's helpers. They read for the agent, not for
  an intent, so `actor` is not in scope.
- Where each part of a precedent comes from:

  | Part | Comes from | When the evidence lacks it |
  |---|---|---|
  | Actor | `precedents.actor`, a string: the key the rules told the witness | Required. An expression can supply what the report does not: in a game with one opponent, `"'opponent'"`. |
  | Intent | `precedents.intent`: a field declared as an enum of intent names, or the name of one intent | Required. A report that always means one intent is given its name: `"'fire'"`. |
  | Age | `precedents.age`, a number. Below 0 it counts as 0. | Left out, every age is 0. |
  | Archetype | `archetype`, a string, in the entry of `actors` whose `key` equals the actor | Left out, or `''`: the actor has none. |
  | Kind | `kind`, a string, in the same entry | Left out, or `''`: the actor has none. |

- **Several entries.** Entries are read in the order written, and each entry's
  items in the order of its `in`. The first whose `key` equals the actor
  describes it. An actor that no entry lists is still a precedent's actor, with
  no archetype and no kind.
- **Order.** Precedents run from the greatest age to the least, and those of
  equal age in the order `in` gives them. The last is the most recent.
  Recall is in key order, so actions told with one time are not in the order
  they were taken. That matters only where `memory.length` cuts between them, and
  a ruleset that wants the exact order tells a finer time.
- **Age is in the units of a clock the agent can read:** a reported time or a
  [public global](../SPEC.md#public-globals). Core supplies none, so time an agent was not told of never
  ages a precedent. An age that is not a finite number is a `RuleError`.
- **`recall` or `reports`** is the author's choice in `in`. From `recall`, the
  effects that [edit it](../docs/format.md#recall) change precedents with no
  further rule, and a fabricated precedent reads like any other.
- A later set replaces `precedents` whole, and `actors` whole.
- **A ruleset that reports no actors.** Its behavior sets write neither section,
  and compile and score as they do without this feature. Battleship tells the
  defender nothing of a shot, so it has no precedents.
- Refused at compile time (`INV-2`), on the sets as merged and the behaviors
  with all they inherit:
  - an expression outside evidence scope, or an `each` that takes a name a
    helper's param may not take, or `actor`;
  - `precedents` without `each`, `in`, `actor` or `intent`, or an entry of
    `actors` without `each`, `in` or `key`;
  - an `in` that is not a list, an `actor`, `key`, `archetype` or `kind` that
    is not a string, or an `age` that is not an `int` or a `number`;
  - an `intent` that is neither a string literal naming an intent of the ruleset
    nor a direct read of one field of the item (`r.fields.did`, or `e.did` for a
    public entity) whose declared type is an enum whose every value names an
    intent;
  - `memory`, `priors`, `predict` or `predictTop` in a set with no
    `precedents`, and `predict` or `predictTop` in one with no `actors`;
  - a `memory.decay` other than `none` when `precedents` gives no `age`;
  - `priors.byArchetype`, or a `priors.archetypeShare` above 0, when no entry of
    `actors` gives an `archetype`, and `priors.byKind` when none gives a `kind`;
  - `predict` or `predictTop` in `precedents`, `actors` or `memory`, directly or
    through a helper: a prediction is worked out from them.

  Why the direct read: to an expression an enum's value is a string, so only the
  field's declaration says which values it can hold. An extension whose own
  intent is told adds it to that enum, which the base opens (`enums.deed.+`).
  Why refuse settings with nothing to read: they are a mistake in the set, and
  ignoring them would hide it.

### Weighing precedents

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** A behavior's `memory` says how many precedents it reads and how much each counts.

**Shape.**

- `memory.length`: a whole-number evidence expression, clamped to
  `[0, MAX_MEMORY_LENGTH]`. The profile reads only the most recent `length`
  precedents. Default `MAX_MEMORY_LENGTH`.
- `memory.decay`, giving each precedent a `weight` in `[0, 1]` from its `age`:
  - `{ kind: none }` (default): `1`;
  - `{ kind: linear, halfLife: h }`: `max(0, 1 - age / (2 * h))`;
  - `{ kind: exponential, halfLife: h }`: `pow(2, -age / h)`
    ([Deterministic math](../docs/architecture.md#deterministic-math));
  - a numeric evidence expression over `age`, clamped to `[0, 1]`.
  A literal `halfLife` must be greater than 0 (`CompileError`).
- [`extends`](../docs/format.md#inheritance-and-merging) inherits `memory`,
  and a child overrides its settings one by one.

**Not changing.** What an agent recalls: a profile that reads fewer precedents forgets none.

**Makes false.** [`docs/format.md`](../docs/format.md#behaviors): a behavior holds scores, terms, `chooseParam`, and goals.

### Telling what others did

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).

**What.** The kit's `witness` pattern keeps, for each agent, a bounded record of the actions
it was told of. The ruleset still says who witnesses what.
Why: a delivery replaces what is held at its key, so a record needs one key
an action, and recall never shrinks by itself, so the keys must come round
again. A card game and a tactical one need the same bookkeeping.

**Shape.**

```yaml
# kit/patterns.yaml
witness:
  params:
    kind: { doc: The agent kind that is told. }
    report: { doc: The report's name. }
    intent: { doc: The enum of the intents that can be told. }
    slots: { doc: How many actions an agent recalls., default: 32 }
  emits:
    kinds:
      ${kind}:
        fields:
          ${report}Count: { type: int, default: 0 }
    reports:
      ${report}:
        fields: { who: string, did: "${intent}", at: int }
    procedures:
      ${report}To:
        params: { to: "${kind}", who: string, did: "${intent}", at: int }
        do:
          - set: { "to.${report}Count": "to.${report}Count + 1" }
          - observe:
              to: to
              report: ${report}
              key: "string(to.${report}Count % ${slots})"
              with: { who: who, did: did, at: at }
```

A ruleset uses it, and calls the procedure for each witness of each action it
chooses to show:

```yaml
# hold 'em: every other player sees each action
uses:
  - { pattern: witness, with: { kind: player, report: acted, intent: action, slots: 64 } }
enums:
  action: [fold, check, call, raise, allIn]      # every value names an intent
procedures:
  tell:
    params: { by: player, did: action }
    do:
      - each: watcher
        in: "all.player.filter(p, p.id != by.id)"
        do:
          - call: actedTo
            with: { to: watcher, who: by.id, did: did, at: game.hand }
# the last effect of `raise`, and so for each intent:
#   - call: tell
#     with: { by: actor, did: "'raise'" }
```

5e writes the same with creatures, at the start of each intent it shows, and
tells only those in sight:

```yaml
uses:
  - { pattern: witness, with: { kind: creature, report: acted, intent: deed, slots: 32 } }
enums:
  deed: [attack, cast, dash]                     # and each other intent it shows
reports:
  clock: { recall: false, fields: { round: int } }   # told with the creature's own state
  contact:
    subject: creature
    fields: { looks: string }                    # what it appears to be, beside its other fields
procedures:
  tell:
    params: { by: creature, did: deed }
    do:
      - each: watcher
        in: "all.creature.filter(c, c.id != by.id && !c.defeated && lineOfSight(c.pos, by.pos))"
        do:
          - call: actedTo
            with: { to: watcher, who: by.id, did: did, at: game.round }
```

- `who` is the key by which the witness knows the actor: the id of a public
  entity, or the key of the witness's own [contact](../docs/format.md#recognition).
  It equals the `key` that the behavior set's `actors` gives.
- An agent recalls its last `slots` actions, and an older one is replaced.
  `memory.length` cuts within them.
- The count is private, and each witness has its own.
  Why: the keys of a count shared by all would show a witness that something
  acted out of its sight (`INV-6`).

**Not changing.** The runtime: the pattern expands to a field, a report and a procedure that a ruleset could write by hand (`INV-1`), and a ruleset may tell its actions another way.

**Makes false.** [`docs/format.md`](../docs/format.md#patterns): the patterns the kit holds.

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
  For a target `T`, whose archetype and kind are the ones that
  [`actors`](#reading-precedents) gives, if any, `prior(i)` is
  `byArchetype[T's archetype][i]`, else `byKind[T's kind][i]`, else
  `default[i]`, else `0`.
  Refused at compile time (`INV-2`): an intent name the ruleset does not
  declare, and a member of `byKind` that names none of its kinds.
- [`extends`](../docs/format.md#inheritance-and-merging) inherits `priors`,
  and a child overrides them by intent name.
- **Counts.** `decayedCount(T, i)` is the sum of `weight` over the
  precedents (as the behavior's `length` cuts them) whose actor is `T` and
  intent is `i`, plus `archetypeShare` times the same sum over precedents
  of other actors whose archetype is `T`'s. A target with no archetype has no
  such share: two actors with none are not alike.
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
  `target` is a key that [`actors`](#reading-precedents) lists for the deciding
  agent (`RuleError` otherwise): a public entity's id, or a contact's key, so
  two disguises of one agent are two targets until a rule connects them. A
  target with no precedent of its own is predicted all the same. More than
  `MAX_PREDICTION_TARGETS` distinct targets in one decision is a `RuleError`.
- Within a profile, predictions are cached per `(decidingAgent, target)`
  and recomputed only when the deciding agent's evidence changes. Scoring a
  second profile on the same decision gives the same results as scoring it first.

**Not changing.** What an agent perceives (`INV-6`), and every expression outside a behavior set: `predict` and `predictTop` are a behavior's alone.

**Makes false.** If the cache outlives a request, [`docs/decisions.md`](../docs/decisions.md#choose): bundled drivers keep no private state between decisions; and [`docs/format.md`](../docs/format.md#behaviors): a utility seat keeps nothing between requests.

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
- [`extends`](../docs/format.md#inheritance-and-merging) inherits `select`,
  and a child overrides it.

**Not changing.** The default, and the seat's stream, which stays apart from the rules' dice.

**Makes false.** The utility driver takes the option its behavior scores highest: [`docs/decisions.md`](../docs/decisions.md#choose), [`docs/format.md`](../docs/format.md#behaviors), and [`docs/api.md`](../docs/api.md#drivers).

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
- The rulesets it is measured on, 5e and hold 'em, [tell what others
  did](#telling-what-others-did). Hold 'em's `acted` is the one report that
  outlives a hand: a player's record of the others builds up over the match.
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

**Makes false.**

- [`docs/api.md`](../docs/api.md#every-export): the list of exports.
- [`docs/rulesets/holdem.md`](../docs/rulesets/holdem.md): nothing outlives a hand, and the end of a hand withdraws every report.

## Open questions

Not contract. Resolve one by editing this file, then delete it here.

- **May an evidence expression ask for a path?** Gates and scores may ask
  about the [public map](../docs/format.md#the-public-map) one step at a time. A
  path whose `cost`, `step`, and `passable` read only public layers would
  disclose nothing more, but most paths also price or bar occupied cells,
  which an agent knows only from its reports.
