# Game ontology

How to distinguish what happens from what an agent experiences and chooses.

Release: not yet assigned. These are behavioral requirements for the
[perception invariant](../SPEC.md#agent-perception). They do not prescribe
YAML keys, log entries or API types. See [open questions](#open-questions)
before choosing a representation. The [decision system](decisions.md)
retains its own scope.

## Who took the sword?

A guard sees a masked stranger take a sword. A bystander sees the same
thing. The guard remembers that the sword belongs to the smith. The
bystander has no idea who owns it. Only the guard has grounds to suspect
theft. The smith might even have given the stranger permission.

| Concept | Meaning | Example | Change one thing |
|---|---|---|---|
| Fact | What is true at a given point in the game. | The smith owns the sword. | The smith sells it without telling the guard. |
| Event | Something that happens, with a place in the execution order and a cause. | The stranger takes possession. | The transfer succeeds unseen. Ownership stays with the smith. |
| Observation | What the rules convey to a particular agent at a particular moment. | A masked person took the sword. | A distraction hides the taking from the guard alone. |
| Memory | Evidence the agent can recall now, possibly incomplete or false. | The guard recalls the smith identifying the sword. | The guard forgets the encounter. The earlier observation stands. |
| Inference | A conclusion drawn from evidence and assumptions. | The guard suspects theft. | A trusting guard assumes the stranger has permission on the same evidence. |
| Choice | An offered attempt selected by a driver for an agent. | The guard challenges the stranger. | A different driver follows quietly on the same evidence. |

Possession and ownership are separate facts. The taking can change one
without changing the other. An event can produce zero, one or several
observations. Two events can give rise to the same apparent result.
A memory or conclusion can be mistaken even when the observation is accurate.

### What belongs in the language?

A distinction can matter to a game without needing its own keyword. The
ruleset names the smith, defines ownership and decides what counts as
theft. The language lets the author say who observes a transfer, what
evidence survives and which later rules may use it. The same distinctions
let a robot in a junkyard lose a sensor reading before transmitting it.

A useful test for a proposed primitive is to express both games. Can the
author vary one fact in the table without changing unrelated rules? Can
a reviewer trace the consequences through a match log? If the
existing constructs already answer both questions, what does a new one
make possible?

## Experience belongs to an agent

The ruleset can give an agent a faithful picture of the entire game.
It can also omit the taking, show a disguised face or make two strangers
look alike. In each case the agent receives only what the ruleset conveys.
This applies to the result of the agent's own action, too.

At each observation boundary the ruleset maps the available facts and
events to recipients, reports and recognizable identities. A report
can convey a result without identifying its cause. Later changes to the
world cannot rewrite that history.
An agent can receive evidence during setup, between decisions or after
its last choice. An agent need never be prompted to be an observer.

**Recognition is information.** If the guard later meets the unmasked stranger
in a tavern, a shared entity identifier in the two observations would
solve the disguise for free. The ruleset determines when the guard can
connect the encounters. A mistaken recognition can connect the wrong two.

### What survives the encounter?

An observation records what the guard experienced then. Memory describes
what the guard can recall now. Losing a memory leaves the original
experience and the actual taking intact. A replay must reproduce all three
even if the guard never makes another decision.

When the game models recall, rules can withhold an impression, restore
access, correct a mistake or supply a fabricated memory. A false memory
need have no corresponding event. A correction changes what can be recalled
from that point forward. Neither operation edits past observations. A later
change of owner does not silently update a remembered owner.

Consider a rule that allows testimony only while the witness recalls the
owner. Use the same transfer in each case.

| Point in play | Guard can recall | Can testify? | What remains true |
|---|---|---|---|
| After the transfer | The smith identified the sword | Yes | The bystander saw the taking too. |
| After forgetting the encounter | The taking alone | No | The earlier encounter still occurred. |
| After restoration | The identification and taking | Yes | No second transfer or new sighting occurred. |

If the game has no such prerequisite, forgetting can change the driver's
preferences while leaving the offer intact.

A private inference stays with the driver. If the game models suspicion
as a condition, a rule must establish it and define its effects for every
driver. The rule cannot inspect a strategy's confidence or require the
bundled AI to run.

In digital poker the rules determine which cards are shown and to whom.
A player's ability to recall the showdown and interpret a bet belongs to
the player or its strategy. A game about *people playing poker* might
give a character a fallible memory or a visible tell. That changes the
game being modeled.

## Control

An **agent** is the perspective in play. A **seat** routes its decision
to a **driver**, which can be a person, a bundled strategy or external
software. Each decision carries the acting agent's perspective. A wizard
and a familiar can share a seat. What the familiar sees reaches the
wizard only through a rule that conveys it. A game with a single player
perspective can give the player an agent that directs many pieces.

Move control of the familiar to a different seat before its next prompt.
Its evidence follows the familiar. A change of control gives the wizard
no new evidence. If the familiar sends a message, the recipient
learns the contents the rule conveys, which may differ from the original
sighting.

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

**Driver substitution test.** Fork at a scout's decision. Bind a cautious
strategy on one branch and an aggressive one on the other. Compare the
evidence and ordered offers before either chooses. Give the scout both
cover and a clear shot so different choices are possible. Measure movement
and attacks as well as wins. For each branch, replay the recorded choices
without either behavior set. Each branch reproduces its own log.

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
| [Battleship](../SPEC.md#fixture-rulesets-and-kit-patterns), occupied or empty square | Same shot available at the same index | Hit versus miss, with no ship identity |
| Battleship, two different ships under that square | Same target list | Both report only a hit. The next request still matches. |
| Masked stranger, same or different person in the tavern | No identifier links the encounters | Only an explicit recognition can link them, even mistakenly. |
| Familiar sees a trap or sees nothing | Wizard's evidence is identical | A warning may reveal the trap without revealing the familiar's route. |

These tests apply equally to closed games and games with a referee. Include
a positive control in which the rules deliberately reveal the secret.
A runtime that hides everything fails that case.

## What ends when a block ends?

The runtime tracks execution order, including a nested reaction that pauses
for a choice and resumes. The ruleset gives that completion meaning in
the game. Returning from a procedure need not advance time, expose
intermediate writes, validate a position or end a match.

The goal is to retire the standalone checkpoint. Authors can attach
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

- **Unused declaration.** A one-turn scenario checks victory on the winning
  write. Add an uncalled procedure containing a boundary, such as the
  only checkpoint in a document. Both runs must produce the win on
  that write, with identical observation history, clock
  values, checks and limit counts. Falling through to generic completion
  fails the test.
- **Transient reveal.** In a contested poker showdown, expose the live
  hands, award the pot and hide the hands without an intervening prompt.
  An observer sees the shown cards while face up, never a folded opponent's
  cards. After concealment the current view excludes them. Test recall
  separately with and without a retention rule. End the match here in one
  run to catch implementations that wait for another decision.
- **Independent clocks.** Observe the reveal without advancing game time.
  Then advance a clock in private with no observation. Neither operation
  implicitly advances the other. An age reported to an agent is itself
  information subject to the [paired tests](#paired-tests).
- **Settlement.** Debit a stack and credit a pot. A conservation check
  explicitly scheduled after both writes sees their combined effect.
  A scenario that checks victory after payout cannot end on the intermediate
  zero balance. A missing credit fails the check. Grouping alone promises
  neither rollback nor disclosure.
- **Suspension.** A damage signal prompts a rescuer. On resumption, run
  the remaining effects once, retaining the cause and the chosen response.
  A restore at that prompt gives the same continuation. The placement of
  observation and defeat checks in this case remains open.
- **Runaway execution.** A reaction that repeatedly triggers itself
  without a decision, time advance or observation still reaches a finite
  runtime bound. Repeating the run stops at the same point.

## Replay and forks

Given the same rules, scenario, seed, choices, stream positions, roll
overrides and referee inputs, replay reproduces events, observations and
rule-governed memory in order. A reviewer with privileged access can
trace a report to its rule, cause, recipient and point in play, including
why two agents received different reports. A player sees only the evidence
the rules convey. Replay never requires a driver's private reasoning.

Check a prefix before and after each change of evidence. Folding the log
recovers the corresponding state. Restoring a pending decision preserves
its offers, apparent identities, recall and suspended work. Fork before a
correction and apply it on one branch only. The other branch retains its
own evidence. Repeating the original choices and draws reproduces the
original continuation, including observations made after the last prompt.

## Open questions

These choices are outside the contract. Resolve each before implementing
the behavior that depends on it.

- **Representation.** How do declarations express recipients, subjective
  identities and recognition across encounters? How do log entries and
  snapshots encode loss, correction, fabrication and restoration? One
  candidate derives recall from observations with exclusions and
  replacements. Filtering the world log alone cannot create false memories.
- **Nested reactions.** When damage triggers a rescue prompt, who sees
  the injury before the choice, who sees only the settled result and when
  may the scenario declare defeat? How do signals and block returns express
  these schedules?
- **Validation and limits.** Which checks are immediate by default, which
  may wait and what happens to prior writes on failure? Which units and
  failure reports bound runaway reactions?
- **Compatibility.** How do [checkpoint rules](../docs/matches.md#playing),
  memory ages, scenario labels and limits, snapshots, stripped logs and
  recorded matches retain their meaning? Which cases require a new
  construct or a breaking change? The [additive build-out](../SPEC.md#v210--the-build-out)
  cannot silently reinterpret an existing document or record.
