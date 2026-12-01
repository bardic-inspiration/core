# Brief: decisions beyond v2.1.0

Plan: [#28](https://github.com/bardic-inspiration/core/issues/28).

Design directions for the decision system that sit outside the contract of
v2.0.0 and v2.1.0 in [`spec/decisions.md`](decisions.md). **Not contract**: each item here
requires spikes and its own spec PR before anything builds against it.

## Self-prediction (lookahead)

- An agent may predict its own actions to weigh a path of its own decisions,
  not only the next one.
- By default an agent is fully aware of its own capabilities and fully
  confident in them.
- A path passing through chance outside the agent's control (such as a skill
  check) carries less confidence, by a blind assessment of the probability.

## Inference about hidden values

- Memory supports inference about hidden state without ever reading another
  agent's hidden data: a creature that hits often against an Armor Class is
  taken to have a high attack bonus; a caster seen to cast Shield is taken to
  have it prepared and likely to hold its reaction for it.
- Where a path reaches something unknown (a roll, another agent's decision, a
  hidden value), weights blend a profile default with what memory has taught
  the agent.

## Reflection, dynamic profiles, and campaign memory

- **Prediction accuracy and credit assignment:** scoring predictions against
  perceived outcomes (Brier, log loss) and feeding calibration back into model
  trust or prior strength, guarded against runaway feedback, self-fulfilling
  predictions, and baiting.
- **Dynamic profiles:** profile parameters stored as agent fields updated by a
  small closed set of declared update forms, keeping every change in the log.
- **Cross-match memory:** exporting an agent's memory as an input document for
  a subsequent match in a campaign without breaking determinism (`INV-3`).
- **Per-agent log projection and speculative netcode:** projecting the log to
  an agent's perceived events using `perceive` entries, and reconciling
  speculative client forks against an authoritative server log using marked
  rolls.

## Open questions

- **What does lookahead run?** Whether a seat's own intents are applied
  through the rules' effects on a copy of what it is aware of, or paths are
  weighed without running any rule; where a path ends, in what unit, and how
  many paths it may weigh.
- **How are hidden-value inferences written?** How a pattern of remembered
  events (rolls, hits, casts) updates an inferred parameter in data.
- **What closed set of update forms supports in-match adaptation** without
  breaking determinism between Node and browsers?
- **How does per-agent log projection handle setup and shared public events**
  so a client never receives hidden state?
