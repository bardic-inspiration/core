# Spec: decisions

What is still open about how the bundled utility driver chooses for an agent. How
it chooses is in [`docs/decisions.md`](../docs/decisions.md#behaviors).

## Open questions

Not contract. Resolve one by editing this file, then delete it here.

- **May an evidence expression ask for a path?** Gates and scores may ask
  about the [public map](../docs/format.md#the-public-map) one step at a time. A
  [path](../docs/format.md#paths) whose `cost`, `step`, and `passable` read only public layers would
  disclose nothing more, but most paths also price or bar occupied cells,
  which an agent knows only from its reports.
