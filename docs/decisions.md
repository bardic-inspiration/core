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
| Ask | The first decision names agent `p-west` and seat `west`. Inspect `match.request()` at this prompt to see the options in order (fold, call, raise) and the bounds for a raise (40 to 1000). Only West's hole cards are in this view. |
| Choose | West has no default behavior. The random driver chooses to call. A different driver could suspect a bluff and raise to 40 on the same offer. |
| Record | The `intent` names the call and records `of: 3`. A `perceive` entry names the other three agents that saw the action. The chip writes point back to the choice through `cause`. |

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

- Bundled drivers keep no private state between decisions and draw only
  through `pick`. Core cannot make a human or external driver forget
  evidence seen while controlling another agent.
- A seat's stream is keyed by the match seed and the seat, and is apart from
  the rules' dice.
- Two drivers ship. The random driver picks uniformly (and picks uniformly
  across steps for ranged params). The utility driver takes the option its
  behavior scores highest, picks among ties, and evaluates `chooseParam` for
  ranged params (defaulting to `min`).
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
- Choosing an index that is not an option is an error and records nothing.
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

## Awareness

- Awareness is the part of the current state an agent can perceive: what is
  visible to that agent now under `visible` on kinds, fields, and globals
  ([`format.md`](format.md) "Hidden information").
- One mechanism governs both legality (domains and gates) and scoring. By
  default an agent is aware of its own existence and fields; a ruleset may hide
  an agent's own field with an explicit `fields.<f>.visible` expression.
- For a non-referee, `match.view(seat)` combines the awareness of all live
  agents on that seat with viewer-independent items.

The driver request uses the deciding agent's view, even when another agent
shares its seat. If only a familiar sees a trap, the trap is in the seat's
view and in the familiar's requests, and moving it changes nothing in the
wizard's. When a rule gives the familiar to another seat, its awareness and
memory go with it, and the old seat's view loses the trap. A rule that
passes on a warning tells the wizard what the rule writes and no more.

Read [Hidden information](matches.md#hidden-information)
before exposing a view to a player.

## Memory

Core retains two kinds of evidence for behavior expressions. A `perceive`
entry records an update to this memory. It does not describe everything an
agent saw.

- The first update creates `state.memory[agentId]` with two collections.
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

For example, [Hold'em](../rulesets/holdem/ruleset.yaml) reveals the hole cards of
opponents who have stayed in at showdown. The flow sets the street to
`done` before another prompt, with no intervening checkpoint. The field
can therefore become visible and hidden again without leaving a `lost`
entry. The [timing tests](../spec/game-ontology.md#timing-tests) describe
the stronger observation guarantee under design.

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
- Explaining changes nothing in the match. It explains the offer. A driver's
  reasons for selecting one option are separate from those gate results.
