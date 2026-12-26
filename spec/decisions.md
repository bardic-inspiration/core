# Spec: decisions

How the bundled utility driver chooses for an agent.

Plan: [#182](https://github.com/bardic-inspiration/core/issues/182).
This area of [the spec](../SPEC.md#v210--the-build-out) extends the
bundled driver of [format 4](../docs/format.md#driver-requests). Every
expression a behavior set writes is an [evidence
expression](../docs/format.md#evidence-scope): it reads the deciding
agent's `reports` and `recall`, the option's public parameters, public
constants, [public kinds](../docs/format.md#public-kinds) and
[globals](../docs/format.md#public-globals), and the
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

## Open questions

Not contract. Resolve one by editing this file, then delete it here.

- **May an evidence expression ask for a path?** Gates and scores may ask
  about the [public map](../docs/format.md#the-public-map) one step at a time. A
  [path](../docs/format.md#paths) whose `cost`, `step`, and `passable` read only public layers would
  disclose nothing more, but most paths also price or bar occupied cells,
  which an agent knows only from its reports.
