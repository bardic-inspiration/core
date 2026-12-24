# Spec: decisions

How the bundled utility driver chooses for an agent.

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
  did](../docs/format.md#patterns). Hold 'em's `acted` is the one report that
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
  [path](../docs/format.md#paths) whose `cost`, `step`, and `passable` read only public layers would
  disclose nothing more, but most paths also price or bar occupied cells,
  which an agent knows only from its reports.
