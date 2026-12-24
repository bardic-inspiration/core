# Junkyard

What the shipped ruleset at [`rulesets/junkyard/`](../../rulesets/junkyard/) models and tells its
agents (`junkyard@0.5.1`). Its behavior set, maps and scenarios carry the ruleset's
version. The format is [`format.md`](../format.md).

The yard is in the open: `machine`, `part`
and `pile` are public kinds, the ground layer is public, and what a part is
`on` (the machine it is bolted to, or the pile it lies in) is a public
field. `mounts`, `holds`, `mountedOn` and `heldIn` are derived from it, in
the order the parts were put there (`since`). A part's `drives` stay
private. A working brain is reported to the machine it is on (`brain`, keyed
by the part, with its three drives): when the match starts, when a brain is
bolted on or mended, and withdrawn when it is taken off, broken or burnt, so
the acting machine's behavior scores from `reports.brain`. Each acting
machine is told `meltAt` by the `limit` report before it is asked. Its
`charge` is the pool pattern, with the field [declared public beside
it](../format.md#patterns), and its `armor` is the stacking pattern. What it `mounts` is
written out where the slots pattern would serve, because that pattern makes a
relation, and an agent cannot read one. The clock is `game.tick`, which starts at 1 and is
advanced at the end of the tick, followed by `validate: true` and
`evaluateEnd: tick`: the census end is labelled `at: tick`, and is evaluated
at the end of every tick, even when no machine acts.
