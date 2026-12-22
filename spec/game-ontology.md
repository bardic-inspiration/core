# Game ontology

How an attempt is offered and resolved, how paired tests compare what an agent
is given, and what ends when a block ends.

Release: v2.0.0. Plan: [#103](https://github.com/bardic-inspiration/core/issues/103).

These requirements apply the [perception invariant](../SPEC.md#agent-perception).
See [the format](../docs/format.md#what-an-agent-is-told) for declarations,
types and refusal rules, and the [migration guide](../docs/migration.md). What
happens, what an agent experiences and who chooses are in
[the game model](../docs/architecture.md#fact-event-observation-memory-inference-choice)
and [who is behind a seat](../docs/decisions.md#who-is-behind-a-seat). The
[bundled strategy](decisions.md) is one driver of a game modeled this way.

## An option is permission to try

Consider a wizard targeting an apparent humanoid with a spell that only
affects humanoids. The target is a disguised dragon.

1. **Offer.** The wizard can attempt the spell. Silently removing the
   target would reveal the disguise.
2. **Choice.** The wizard might suspect the disguise and save the spell.
   Suspicion alone does not revoke permission to cast.
3. **Resolution.** The rules spend the action, slot and any components
   consumed by the spell. The dragon is unaffected.
4. **Observation.** The rules can make this look like a successful save.
   The wizard learns no hidden reason from a diagnostic or explanation.

Compare this cast with a cast at an actual humanoid who saves. If the
reported result and visible costs coincide, the wizard cannot distinguish
the cases. A privileged trace distinguishes immunity from a save. Even a
difference in the number of dice rolled must stay private unless disclosed.

Submitting a choice outside the offer or outside its parameter bounds
makes no attempt and spends nothing. A valid attempt that fails in the
world still resolves its declared costs and consequences. Hidden facts
belong in resolution. An author who wants shots at empty cells offers
locations and resolves occupancy after the choice.

A locked door can likewise admit an attempt to open it. A rule can
explicitly require knowledge, such as knowing a destination. The offer
then depends on what the agent knows. A driver remains free to choose a
poor attempt, even deliberately.

## Paired tests

Use two runs with the same rules, public setup, observer and strategy.
Vary one secret. Supply matching choices and seat draws up to the first
authorized difference. Check the authoritative traces independently to
prove the secret actually differs and affects resolution as intended.

Compare everything the observer receives, in order, starting at setup.

- Compare observations, current evidence, recall, apparent identities and
  the presence or absence of messages, prompts and end reports.
- Compare the ordered options, including counts, bound values, references,
  range minima, maxima and steps. For identical queries compare returned
  values, rejections and player-facing explanations. With the same bundled
  profile compare predictions, scores and selected parameters too.
- Include metadata. A gap in event numbers, an allocation counter, a raw
  state hash or a random stream position can betray an unseen action. A
  privileged diagnostic may identify the cause. A player-facing error
  cannot do so unless the rules disclose it.

At a reveal, assert the exact permitted difference. Where the reports
match, continue comparing through the next decision. Where they differ,
test each continuation against its own expected evidence.

| Vary | Before disclosure | At the boundary |
|---|---|---|
| [Battleship](../docs/format.md#the-rulesets), occupied or empty square | Same shot available at the same index | Hit versus miss, with no ship identity |
| Battleship, two different ships under that square | Same target list | Both report only a hit. The next request still matches. |
| Masked stranger, same or different person in the tavern | No identifier links the encounters | Only an explicit recognition can link them, even mistakenly. |
| A hidden creature is created or not | The next public entity gets the same id and place in its list | Only a report or a public write can show it. |

These tests apply equally to closed games and games with a referee. Include
a positive control in which the rules deliberately reveal the secret.
A runtime that hides everything fails that case.

## What ends when a block ends?

The runtime tracks execution order, including a nested reaction that pauses
for a choice and resumes. The ruleset gives that completion meaning in
the game. Returning from a procedure need not advance time, expose
intermediate writes, validate a position or end a match.

Format 4 retires the standalone checkpoint. Authors can attach
different meanings to the same moment or schedule them separately.
Prefer existing blocks, calls and named signals wherever they suffice.
Declaring an unused procedure cannot change any of the answers below.

| Question | Independent rule |
|---|---|
| What runs next? | Blocks and calls establish order and scope. A prompt suspends execution. |
| What happened in play? | A named signal such as `hand.completed` can carry the cause and details of an occurrence. |
| When does an agent observe? | Observe shown cards while they are face up, even if nobody chooses before they are hidden. |
| How much game time passes? | A hand, round or tick advances only the clocks the rules give it. A strategy can age evidence separately. |
| When must state be valid? | A chip transfer can conserve the total across two writes. A check after both writes does not imply rollback. |
| When can play end? | A scenario can evaluate victory after the hand settles. Revealing cards alone need not trigger it. |
| What bounds execution? | Runtime limits still protect play that never reaches a game-defined boundary. |

### Timing tests

- **Transient reveal.** In a contested poker showdown, expose the live
  hands, award the pot and hide the hands without an intervening prompt.
  An observer sees the shown cards while face up, never a folded opponent's
  cards. After concealment the current view excludes them. Test recall
  with default recall and with explicit forgetting. End the match here in one
  run to catch implementations that wait for another decision.
