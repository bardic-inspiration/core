# Brief: where drivers could go

Exploratory directions beyond the [decision system](../docs/decisions.md). No plan
builds them. Each needs a spike and a separate design before it becomes
contract.

These experiments concern a driver interpreting the evidence a game
provides. Apply [agent perception](../docs/architecture.md#invariants) (`INV-6`) to every
input. A driver may reason about a hidden card or an opponent's intent.
Checking the guess against the full log belongs to offline analysis.
Only evidence the rules convey can correct the guess during play.

## Self-prediction (lookahead)

- A driver may predict several of its own future choices when weighing an
  option.
- A driver may assume full confidence in known capabilities. A hidden
  condition of its own agent remains hidden in a hypothetical branch.
- A path passing through chance outside the agent's control (such as a skill
  check) carries less confidence, by a blind assessment of the probability.

## Inference about hidden values

- Memory supports inference about hidden state without ever reading another
  agent's hidden data: a creature that hits often against an Armor Class is
  taken to have a high attack bonus; a caster seen to cast Shield is taken to
  have it prepared and likely to hold its reaction for it.
- Where a path reaches something unknown (a roll or a hidden value), weights
  blend a profile default with what memory has taught the agent, as
  [prediction](../docs/format.md#prediction) does for another agent's choice.

## Reflection, dynamic profiles, and campaign memory

- **Prediction accuracy and credit assignment:** scoring predictions against
  perceived outcomes during play ([`analyzeMatch`](../docs/decisions.md#measuring) does it after) and feeding calibration back into model
  trust or prior strength, guarded against runaway feedback, self-fulfilling
  predictions, and baiting.
- **Dynamic profiles:** profile parameters stored as agent fields updated by a
  small closed set of declared update forms, keeping every change in the log.
- **Cross-match memory:** exporting an agent's memory as an input document for
  a subsequent match in a campaign without breaking determinism (`INV-3`).
- **Per-agent log projection and speculative netcode.** Explore sending
  only the agent's observations and reconciling speculative client forks
  against an authoritative server log using marked rolls. The log's
  [evidence entries](../docs/format.md#the-log) carry private
  bindings and positions, so a projection sends their public values only.

## Open questions

- **What does lookahead run?** Does a driver apply effects to a hypothetical
  position constructed from the deciding agent's evidence, or weigh paths
  without running any rule? What bounds the depth and number of paths?
- **How are hidden-value inferences written?** How a pattern of remembered
  events (rolls, hits, casts) updates an inferred parameter in data.
- **What closed set of update forms supports in-match adaptation** without
  breaking determinism between Node and browsers?
- **How does per-agent log projection handle setup and shared public events**
  so a client never receives hidden state?
