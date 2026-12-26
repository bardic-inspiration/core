# Decisions

How core offers options to an agent, gets a choice from a driver and records it.

The syntax of prompts and behavior sets is in
[`format.md`](format.md) "Prompts and the flow" and "Behaviors"; the calls
an engine makes are in [`api.md`](api.md) "Driving a match".

Core is genre-neutral (`INV-1`): every mechanism here is one any ruleset can
use, and what is specific to a kind of play, such as tactics on a grid,
lives in a behavior set, never in the runtime.

## Ask, choose, record

### A hand you can trace

Run the [four-handed Hold'em scenario](../rulesets/holdem/scenarios/four-handed.yaml)
and find the first `intent` in the full match log.

```bash
npm run play -- holdem four-handed 1
```

| Step | What to check |
|---|---|
| Ask | The first decision names agent `p-west` and seat `west`. Inspect `match.request()` at this prompt to see the options in order (fold, call, raise) and the bounds for a raise (40 to 1000). Only West's own reports are in this request. |
| Choose | West has no default behavior. The random driver chooses to call. A different driver could suspect a bluff and raise to 40 on the same offer. |
| Record | The `intent` names the call and records `of: 3`. The writes that follow it carry the intent's `cause`. The chip writes point back to the choice through `cause`. |

To try the alternative, [fork](api.md#replay-and-forks) at that first
`intent`, call `advance()`, then `submit(2, { to: 40 })`. The new
`intent` records the raise and its amount. The driver's suspicion stays
private. Each branch replays without the driver that chose it.

### Ask

- A `prompt` effect names an `agent` (an expression of a declared agent kind),
  the params it gives (`with`), and the intents or menus on `offer`. At
  runtime the agent must be a live entity and its declared `agent.seat` field
  must name a seat in the scenario; mutating that field takes effect at the
  next decision. A menu stands for its intents, in place; an intent offered
  twice is offered once.
- The runtime enumerates every binding of the offered intents' remaining
  discrete params: intents in the order offered, params in the order declared,
  each param's `in` list in its own order.
- An **option** is a binding whose gates all hold and whose ranged params (if
  any) have valid bounds. Domains, gates, and range bounds (`min`, `max`,
  `step`) are evaluated over the deciding agent's evidence alone
  ([Evidence scope](format.md#evidence-scope)), which has no `seat`; one
  that would read anything hidden is refused when the ruleset compiles. A
  candidate whose range has `min > max`, `step <= 0`, or (for `int`) a
  non-whole `min`, `max`, or `step`, is omitted. Legal options with ranged params carry
  `ranges: Record<string, RangeSpec>`.
- The **decision** is the seat, the deciding `agent` entity id, and its
  options, in enumeration order. The order reaches the log. The runtime
  freezes the decision, its options, and all nested params and ranges. Drivers
  that rank options should retain their original indices for `submit`.
- With no option, no decision is made: `ifNone` runs if this was the
  prompt's first asking, and the prompt ends. A decision with one option is
  still asked.
- With `repeat`, the agent is asked again after each chosen intent resolves,
  until an intent runs `done` or there is no option.

### Choose

- A **driver** is given a request and returns either the index of one option or
  `{ index, values? }` when the chosen option has `ranges`:

  | Field | Holds |
  |---|---|
  | `reports`, `recall` | The deciding agent's reports now held, and what it recalls. |
  | `entities`, `actor`, `game`, `map` | The public kinds' live entities with their public fields, the deciding agent's id when its kind is public, the public globals, and the public map. |
  | `options` | The decision's options. |
  | `pick(count)` | An integer in `[0, count)` drawn from the seat's own stream. |

  The request names no hidden state ([`api.md`](api.md#drivers)).

- Bundled drivers keep no private state between decisions and draw only
  through `pick`. Core cannot make a human or external driver forget
  evidence seen while controlling another agent.
- A seat's stream is keyed by the match seed and the seat, and is apart from
  the rules' dice.
- Two drivers ship. The random driver picks uniformly (and picks uniformly
  across steps for ranged params). The utility driver takes an option by its
  behavior's scores, as the behavior's [`select`](format.md#selection) says
  (the highest, picking among ties, or a weighted draw), and evaluates `chooseParam` for
  ranged params (defaulting to `min`), both over the request's evidence.
- A run can bind a driver or a behavior by name. Unbound seats use their
  scenario's behavior if present and the random driver otherwise. Binding
  an unknown seat or behavior is refused.
- An engine can drive a seat directly for a person or an external program.
  `advance()` returns the decision and `submit(index, values?)` takes it.
  When `options[index].ranges` is present, `values` must supply every key
  in `ranges`, each finite, within
  `[min, max]`, whole for `int`, and aligned to `step`
  (exact `(v - min) % step === 0` for `int`; within floating-point tolerance of
  an integer multiple of `step` from `min` for `number`). Passing `values` when
  `ranges` is absent, or any invalid value, throws `RuleError` (`invalid-value`)
  and records nothing.

### Record

- The choice is one `intent` entry: `seat`, `agent`, `intent`, complete
  concrete `params` (discrete and ranged), `of` (how many discrete options
  there were), `ranged: true` when ranged values were supplied, `cause`, and,
  when the seat drew from its stream, `rng` (where the stream then stood).
- Choosing an index that is not an option is an error and records nothing. So
  is a choice that is not an integer index, such as `"0"` or no choice at all.
- A replay or a fork restores each seat's stream from the log, so a decision
  can be replayed without the original driver (`INV-3`, `INV-4`).
- Two drivers can take different options from one offer. Each branch folds
  and replays from its own log, and neither changes the other. A snapshot
  also keeps a draw made at the pending decision, which a log does not hold
  until the choice is made: a match restored from one draws the next number,
  and a fork draws that one again.
- After the choice, the runtime runs the intent's effects against the full
  state. An offered attack can miss. The `intent` records the attempt even
  when the target takes no damage.

## Evidence

An agent decides on what it was told: the reports it holds, what it recalls
(a report it still holds is in both), and the public kinds, globals and map
([`format.md`](format.md) "Visibility"). One request serves legality
(domains and gates) and scoring alike, and is built for the deciding agent,
even when another agent shares its seat. If only a familiar is told of a
trap, the trap is in the familiar's requests and not in the wizard's. When a
rule gives the familiar to another seat, the reports it holds go with it. A
rule that passes on a warning tells the wizard what the rule writes and no
more.

`match.agentView(agent)` and `match.view(seat)` are for an engine that
inspects a match. Read [Hidden information](matches.md#hidden-information)
before exposing one to a player.

### Who is behind a seat

An agent is the perspective in play, and a seat routes its decision to a
driver: a person, a bundled behavior or external software. Every decision
carries the acting agent's perspective, so a wizard and its familiar can share
a seat and be given different requests. A game with a single player
perspective can give the player one agent that directs many pieces. What the
familiar sees reaches the wizard only through a rule that conveys it, as a
warning does: the wizard is told what the rule writes, and not the familiar's
route. Moving the familiar to another seat before its next prompt moves its
evidence with it and gives the wizard none. If the familiar sends a message, the
recipient learns what the rule conveys, which can differ from the sighting.

The runtime controls what it delivers for each decision, and the bundled driver
keeps one agent's private information apart from another's. An external driver
or a person can remember another decision made through the same seat, and
keeping them from using it takes the controller's cooperation. A referee's
privileged view stays outside player decisions.

A behavior is a replaceable driver and a way to test a model. A missing
observation is a rules question; how much danger a scout tolerates is a
strategy question. Swapping drivers changes the choices and nothing the drivers
are given, and replaying recorded choices needs no behavior set. To test it,
[fork](api.md#replay-and-forks) at a scout's decision and bind a cautious
behavior on one branch and an aggressive one on the other. Give the scout both
cover and a clear shot, so that different choices are possible. Compare the
evidence and the ordered offers before either chooses, measure movement and
attacks as well as wins, and replay each branch's recorded choices without
either behavior set: each reproduces its own log.
[`tests/familiar.test.ts`](../tests/familiar.test.ts) does this.

## Behaviors

- A behavior gives a **score** per intent, evaluated over the deciding agent's
  evidence: a numeric expression over that intent's discrete params, or
  weighted **terms**, each a consideration that maps one input to `[0, 1]`,
  summed or taken as a geometric mean
  ([`format.md`](format.md#considerations)). An intent it does not score
  counts as 0.
- A **goal** has a name, a condition, and a factor per intent. While its
  condition holds for an option, that option's score is multiplied by the
  factor. Goals apply in the order declared. A negative factor reverses a
  score.
- A behavior may `extend` another and override parts of it. Behavior sets
  given together merge in order: a later set adds behaviors, adds to or
  replaces the intents, terms and goals of earlier ones, and replaces their
  helpers and considerations by name
  ([`format.md`](format.md#inheritance-and-merging)).
- A behavior's `select` turns its scores into a choice: the best option, or a
  weighted draw from the seat's stream
  ([`format.md`](format.md#selection)).
- A behavior set is compiled against one registry, and scoring with it in a
  match of another is an error.

## Explaining

- `match.explain()` gives, for the pending decision, every candidate binding
  of every offered intent, legal or not, with each gate's result and every
  host call made. Its legal candidates are the decision's options, in order.
- Explaining changes nothing in the match. It explains the offer. A driver's
  reasons for selecting one option are separate from those gate results.
- [`match.explainChoice(behavior)`](api.md#explaining-a-choice) shows how a
  named behavior scores the pending decision: each option's terms, goals,
  ranged values and the predictions its scoring asked for. It changes nothing
  in the match and draws from no stream. It is that behavior's evaluation of
  the offer: it cannot establish why an external driver chose, or reveal an
  outcome the agent has not observed. With one behavior and identical evidence
  and options, [paired runs](testing.md#paired-runs) give equal explanations.

## Measuring

[`analyzeMatch` and `analyzeMatches`](api.md#analyzing-matches) show whether a
behavior's settings do anything, which is apart from whether they win. They
work after play, from a log and the behaviors: the log is replayed, and at each
decision of a seat bound to a behavior, that behavior scores the offer again.
Nothing they work out reaches a driver.

- **`dominance`** has one entry for each behavior, intent and
  [term](format.md#considerations). A score written as one expression is not a
  term. It counts the decisions that offered the intent:
  - `flipRate`: the fraction where leaving out the term, and its weight,
    changes which options score highest. Ties count, so making or breaking
    one is a change.
  - `varianceShare`: how much of what moves the intent's score is this term,
    from 0 to 1. The shares of an intent's terms add up to 1, or are all 0 when
    none of them ever varies.
    1. For each option of the intent, take the change in its score, active goals
       included, when the term's part is replaced by its mean over all the
       decisions. The part is `weight * value` under `sum`, and
       `pow(value, weight / total)`, the factor it gives, under `product`.
    2. Add up the squares of those changes. Each decision counts once, shared
       equally by its options of the intent. A decision with a score that is not
       a finite number is left out.
    3. Divide by the same sum over all the intent's terms.

    Under `sum`, with no goals, step 2 gives the variance of what the term adds.
    Where a decision offers no other intent, the mean is that decision's own,
    since only differences between its options can decide it. Two options that
    score almost alike don't raise a share, because nothing is divided by the
    variance of one decision's scores. Under `product` a veto counts for the
    score it takes away. A term that never varies has a share of exactly 0,
    whatever its weight. Only an intent with two or more terms can say whether
    one dominates: a lone term that varies always has a share of 1.
- **`ignored`** lists the terms with a `flipRate` of 0 and a `varianceShare`
  under 0.01. A term of an intent never offered is in neither list. A term
  that never varies can still matter, by deciding between its intent and
  another, which its `flipRate` shows.
- **`optionEntropy`** is the mean, over the decisions, of the Shannon entropy,
  in nats, of the draw [`select`](format.md#selection) makes: 0 where `best`
  has one top option.
- **`prediction`** compares what each agent
  [predicted](format.md#prediction) with the next intent its target took,
  for each behavior and agent id. A target is the subject of the last report
  the agent was given under that key ([Recognition](format.md#recognition)),
  else the entity of that id. `brier` is the mean, over predictions, of the
  squared differences between each intent's probability and 1 for the intent
  taken or 0 for any other, from 0 to 2. A target given no chance of anything
  scores 1. `accuracy` is the fraction where the intent taken is the one
  `predictTop` names. A prediction of the agent itself, of a key that stands
  for no entity, or of a target that takes no later intent is not counted.

A match played by the random driver or a person can be measured too: bind a
behavior to the seat, and it is asked what it would have scored.

## What scoring is held to

The aim is a model that responds to its configuration, not the one that wins
most: a dull goblin plays like a dull goblin, and a reckless barbarian like a
reckless barbarian. Two shipped sets are held to it, one of them for a game
with no tactics on a map (`INV-1`): those of
[5e](rulesets/dnd-5e-2024.md#how-its-creatures-play) and
[hold 'em](rulesets/holdem.md#the-players). Each property is tested on
seeds 1 to 40 of its fixtures, with the thresholds in
[`tests/properties.ts`](../tests/properties.ts):

| Property | Holds when |
|---|---|
| **Probability response** | Under `weighted` selection, of two options in the draw with different scores, the higher is chosen more often than the lower by 10 percentage points or more, over every such pair. The second-best score is also chosen more often than the third. |
| **Profile differentiation** | Two profiles in the same seat are at least 0.25 apart, summing over the intents how much their frequencies differ (L1). What each profile's `doc` says it does more or less often than another holds. |
| **Evidence improves prediction** | Of two agents with the same behavior, the one the rules report more to has a [`brier`](#measuring) lower by 0.05 or more. |
| **No term dominates or is ignored** | No term of an intent with several has a [`varianceShare`](#measuring) over 0.9, and no term of an intent that was offered has one of 0. |

- **Intent frequencies say what a profile does, not to whom or where.** Two
  profiles that differ only in the enemy they go for are the same by this
  measure, so a fixture compares profiles that do different things.
- **A term is held to its share over a suite, not over one match.** Where
  nothing it reads ever varies, as in a duel on open ground, its share is 0.
- **`npm run properties`** measures the shipped 5e scenarios, and every pair of
  5e profiles, on the same seeds. It takes too long for `npm run check`.
