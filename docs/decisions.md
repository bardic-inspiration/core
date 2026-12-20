# Decisions

How a seat's decision is asked for, chosen, and recorded, and how scripted
seats choose.

The syntax of prompts and behavior sets is in
[`format.md`](format.md) "Prompts and the flow" and "Behaviors"; the calls
an engine makes are in [`api.md`](api.md) "Driving a match".

Core is genre-neutral (`INV-1`): every mechanism here is one any ruleset can
use, and what is specific to a kind of play, such as tactics on a grid,
lives in a behavior set, never in the runtime.

## Ask, choose, record

Every decision in a match goes through the same three stages.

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
  `step`) are evaluated through the deciding agent's view, with `seat` in
  scope. A candidate whose domain, gate, or range reads something hidden from
  the deciding agent, or whose range has `min > max`, `step <= 0`, or (for
  `int`) a non-whole `min`, `max`, or `step`, is omitted (and `match.explain()` reports hidden
  domains/gates as `hidden`). Legal options with ranged params carry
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
  | `seat` | The deciding seat. |
  | `agent` | The deciding agent's entity id. |
  | `options` | The decision's options. |
  | `state` | The state through the deciding agent's view (`match.agentView(agent)`). |
  | `scores(behavior)` | A behavior's score for each option, evaluated through the deciding agent's view. |
  | `chooseParams(behavior, index)` | A behavior's chosen ranged parameter values for option `index`, clamped and snapped to step. |
  | `pick(count)` | An integer in `[0, count)` drawn from the seat's own stream. |

### Awareness

- Awareness is the part of the current state an agent can perceive: what is
  visible to that agent now under `visible` on kinds, fields, and globals
  ([`format.md`](format.md) "Hidden information").
- One mechanism governs both legality (domains and gates) and scoring. By
  default an agent is aware of its own existence and fields; a ruleset may hide
  an agent's own field with an explicit `fields.<f>.visible` expression.
- A seat's view (`match.view(seat)`) is the union of what its live agents are
  aware of, plus viewer-independent items.

- A driver keeps nothing between decisions. Its only chance is `pick`.
- A seat's stream is keyed by the match seed and the seat, and is apart from
  the rules' dice.
- Two drivers ship. The random driver picks uniformly (and picks uniformly
  across steps for ranged params). The utility driver takes the option its
  behavior scores highest, picks among ties, and evaluates `chooseParam` for
  ranged params (defaulting to `min`).
- A seat is driven by the behavior the run binds to it, else the one its
  scenario names, else at random. Binding an unknown seat or behavior is
  refused.
- A person or an agent fills a seat the same way: `advance()` returns the
  decision, and `submit(index, values?)` takes it. When `options[index].ranges`
  is present, `values` must supply every key in `ranges`, each finite, within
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
- Choosing an index that is not an option is an error and records nothing.
- A replay or a fork restores each seat's stream from the log, so a decision
  chosen again is chosen the same way (`INV-3`, `INV-4`).

## Memory

Memory is past tense: what an agent was aware of, and the intents chosen by
other agents that it perceived as each occurred.

- `state.memory[agentId]` holds, for each live agent:
  - **Last-perceived snapshots (`last`):** for each entity the agent has lost
    awareness of, wholly or a field at a time, `{ whole, at, fields }`:
    `whole` when the agent is no longer aware of the entity at all, `fields`
    the last values it perceived of each field it lost, and `at` the memory
    clock when it last lost any. Regaining awareness of a field removes it
    from `fields`; regaining awareness of the entity sets `whole` to `false`;
    a record with `whole: false` and no fields is removed.
  - **Perceived actions (`actions`):** intents chosen by other agents while
    this agent was aware of the actor, oldest first, each
    `{ actor, archetype, intent, at }`, capped at `MAX_MEMORY_LENGTH` (256),
    dropping the oldest on overflow.
- Links, globals, ground, and intent params are not remembered. Destroying an
  entity clears records for aware agents only; unaware agents keep their
  record. Destroying an agent removes its `state.memory` entry.
- The **memory clock** is `state.checkpoints` when the ruleset declares any
  `checkpoint`, else the count of `intent` entries in the log so far;
  `age = clock - at`.
- Awareness settles only after setup, before decision enumeration, and at
  checkpoints (after kind checks and before end conditions), emitting
  `t: 'perceive'` entries (`kind: 'lost'` and `kind: 'seen'`) ordered by
  agent id then target id. Perceived actions emit one `t: 'perceive'`
  (`kind: 'action'`, `by` in entity-id order) straight after `intent`, omitted
  when no other live agent is aware of the actor.

## Behaviors

- A behavior gives a **score** per intent: a numeric expression over that
  intent's params, `seat`, and `memory`, evaluated through the deciding
  agent's view. An intent it does not score counts as 0.
- `memory` is exposed to behavior expressions only (referencing `memory` in
  rules, gates, domains, derived values, or end conditions fails at compile
  time with `CompileError`, `INV-2`):
  - `memory.actions`: `list` of `{ actor, archetype, intent, at, age }`,
    oldest first;
  - `memory.last.<kind>`: for each declared kind, a `list` of
    `{ id, whole, at, age, fields }`, in id order, where `has(r.fields.f)`
    tests whether field `f` is present.
- A **goal** has a name, a condition, and a factor per intent. While its
  condition holds for an option, that option's score is multiplied by the
  factor. Goals apply in the order declared. A negative factor reverses a
  score.
- Behavior sets given together merge in order: a later set adds behaviors,
  and adds to or replaces the scores and goals of earlier ones, a goal by
  its name.
- A behavior set is compiled against one registry, and scoring with it in a
  match of another is an error.

## Explaining

- `match.explain()` gives, for the pending decision, every candidate binding
  of every offered intent, legal or not, with each gate's result and every
  host call made. Its legal candidates are the decision's options, in order.
- Explaining changes nothing in the match.
