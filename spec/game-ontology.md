# Game ontology

Release: not yet assigned. This brief separates what happens in a game
from what each participant experiences and decides.

The [perception invariant](../SPEC.md#agent-perception) applies throughout.
The format and API remain open. The [decision system](decisions.md) keeps
its own release contract.

## Who took the sword?

A guard sees a masked stranger take a sword. A bystander sees the same
thing. The guard remembers that the sword belongs to the smith. The
bystander has no idea who owns it. Only the guard has grounds to suspect
theft. The smith might even have given the stranger permission.

| Question | Answer in this scene | What can vary independently? |
|---|---|---|
| What is true? | The smith owns the sword. | Ownership can change without the guard learning of it. |
| What happened? | The stranger took the sword. | The transfer can succeed even if nobody sees it. |
| What did the guard perceive? | Someone in a mask took it. | A successful sleight of hand can hide the taking. |
| What does the guard remember? | The taking and an earlier encounter with the owner. | Either memory can be missing or mistaken. |
| What does the guard infer? | The stranger may be a thief. | The inference can be wrong even if both memories are accurate. |
| What does the guard do? | Challenge the stranger. | Another guard with the same evidence might follow quietly. |

The runtime records state and events. The ruleset determines how each
observer experiences them. A decision draws on that experience. Each
distinction above earns its place by allowing two games, or two agents in
the same game, to differ in one respect while agreeing on the others.

### What belongs in the language?

A distinction can matter to a game without needing its own keyword. The
ruleset names the smith, defines ownership and decides what counts as
theft. The language lets the author say who observes a transfer, what
evidence survives and which later rules may use it. The same distinctions
let a robot in a junkyard lose a sensor reading before transmitting it.

A useful test for a proposed primitive is to express both games. Can the
author vary one fact in the table without changing unrelated rules? Can
a reviewer trace the consequences through a recorded match? If the
existing constructs already answer both questions, what does a new one
make possible?

## Experience belongs to an agent

The ruleset can give an agent a faithful picture of the entire game.
It can also omit the taking, show a disguised face or make two strangers
look alike. In each case the agent receives only what the ruleset conveys.
This applies to the result of the agent's own action, too.

Recognition is information. If the guard later meets the unmasked stranger
in a tavern, a shared entity identifier in the two observations would
solve the disguise for free. The ruleset determines when the guard can
connect the encounters. A mistaken recognition can connect the wrong two.

### What survives the encounter?

An observation records what the guard experienced then. Memory describes
what the guard can recall now. Losing a memory leaves the original
experience and the actual taking intact. A replay must reproduce all three
even if the guard never makes another decision.

One candidate representation starts with the agent's own observations.
Rules can exclude an impression, supply a replacement or add a fabricated
memory. Lifting an exclusion can restore access. This lets ordinary recall
reuse observations without requiring every game to simulate a mind.
Filtering the world log alone cannot represent a convincing false memory.

**A fact in memory has no effect by itself.** A rule can make recognizing
the smith a prerequisite for giving testimony. That rule applies to a
human and a bot alike. A cautious profile can independently weigh the
same recognition when choosing whether to confront the stranger. The
same distinction applies to inference and forgetting.

In digital poker the rules determine which cards are shown and to whom.
A player's ability to recall the showdown and interpret a bet belongs to
the player or its strategy. A game about *people playing poker* might
give a character a fallible memory or a visible tell. That changes the
game being modeled.

## A seat supplies intelligence. An agent supplies perspective.

A seat routes a decision to a human, a bundled behavior or an external
driver. Each decision carries the acting agent's perspective. A wizard
and a familiar can share a seat. What the familiar sees reaches the
wizard only through a rule that conveys it. A game with a single player
perspective can give the player an agent that directs many pieces.

The runtime controls what it delivers for each decision. The bundled
driver keeps private information separate across agents. An external
driver or a human can remember another decision made through the same
seat. Preventing that use of outside knowledge requires cooperation from
the controller. A referee's privileged view stays outside player decisions.

| Responsibility | Owner |
|---|---|
| Apply rules, resolve chance, record causes and reproduce play from choices | Runtime |
| Define attempts, consequences, observation, communication and any mechanical effects of knowledge | Ruleset |
| Choose among offers, weigh evidence, predict outcomes and explain preferences | Driver |

The deterministic AI is a replaceable driver and a way to test a model.
An author can ask whether the information available to a scout supports
a convincing retreat. A missing observation is a rules question. How
much danger the scout tolerates is a strategy question. Swapping drivers
can change the choices. Replaying recorded choices requires no strategy.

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

A locked door can likewise admit an attempt to open it. A rule can
explicitly require knowledge, such as knowing a destination. The offer
then depends on what the agent knows. A driver remains free to choose a
poor attempt, even deliberately.

Hidden information and open play are independent. In a closed game of
[Battleship](../SPEC.md#fixture-rulesets-and-kit-patterns) the shooter
can have a precisely bounded set of shots and still be uncertain of the
result. Compare the entire decision input across hidden placements, then
compare what the shooter learns after firing.

## What ends when a block ends?

The runtime knows when a sequence finishes, including a nested reaction
that pauses for a choice and resumes. The ruleset gives that completion
meaning in the game. Returning from a procedure need not advance time,
expose intermediate writes, validate a position or end a match.

The design direction is to retire the standalone checkpoint. Preserve
each useful distinction independently, using existing structure and
named signals wherever they suffice.

| Question | Independent rule |
|---|---|
| What runs next? | Blocks and calls establish order and scope. A prompt suspends execution. |
| What happened in play? | A named signal such as `hand.completed` can carry the cause and details of an occurrence. |
| When does an agent observe? | Observe shown cards while they are face up, even if nobody chooses before they are hidden. |
| How much game time passes? | A hand, round or tick advances only the clocks the rules give it. A strategy can age evidence separately. |
| When must state be valid? | A chip transfer can conserve the total across two writes. A check after both writes does not imply rollback. |
| When can play end? | A scenario can evaluate victory after the hand settles. Revealing cards alone need not trigger it. |
| What bounds execution? | Runtime limits still protect play that never reaches a game-defined boundary. |

Adding an uncalled procedure cannot change any of these answers. A game
can observe a reveal without advancing a clock, and advance a clock
without disclosing anything. Grouping effects alone promises neither
atomicity nor a new observation.

## Open questions

- A damage signal triggers a rescue that asks for a choice. Which
  observers see the injury immediately, which see the settled result,
  and when can the scenario declare defeat?
- Which checks run by default, which can wait for a group to finish, and
  what happens to earlier writes on failure? What bounds runaway reactions?
- How are subjective identities, corrections, lost memories and restored
  memories represented across snapshots and forks?
- How can existing [checkpoint semantics](../docs/matches.md) and records
  retain their meaning as these responsibilities separate? Which cases,
  if any, require a new language construct?
