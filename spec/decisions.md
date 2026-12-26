# Spec: decisions

What is still open about how the bundled utility driver chooses for an agent. How
it chooses is in [`docs/decisions.md`](../docs/decisions.md#behaviors).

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
- **Property tests**, on the [measures](../docs/decisions.md#measuring), over
  seeds 1 to 40 of each fixture, deterministic like every recorded match:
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

**Not changing.** What a match record holds.

## Open questions

Not contract. Resolve one by editing this file, then delete it here.

- **May an evidence expression ask for a path?** Gates and scores may ask
  about the [public map](../docs/format.md#the-public-map) one step at a time. A
  [path](../docs/format.md#paths) whose `cost`, `step`, and `passable` read only public layers would
  disclose nothing more, but most paths also price or bar occupied cells,
  which an agent knows only from its reports.
