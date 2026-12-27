# Recorded matches

[`matches/`](matches/) holds one file per ruleset, `<ruleset>.jsonl`, with one
record per match: every scenario of that ruleset, played by its AI seats over
seeds 1 to 40. `npm run sim` writes every file and removes that of a ruleset
no longer shipped.

```bash
npm run sim
```

```bash
npm run sim -- --seeds 200 --only holdem/four-handed --logs
```

`--only` plays one scenario and prints its summary without touching the files.
`--logs` also writes each match's full event log to `data/logs/`, which is
not committed.

A record is worked out from a match's log alone (`summarize` in
[`src/record.ts`](../src/record.ts)), so anything that has a log can make
one. It holds nothing that changes between runs of the same seed: no clock
and no machine. So the files are also a regression check. If a rule, a
behavior, or the runtime changes how a match plays, that match's `logHash`
changes, and `npm run check` fails until the files are regenerated and the
difference is committed with the change that caused it.

```bash
npm run sim:diff -- origin/main
```

This prints how the records differ from those the branch started from, as
Markdown for the pull request: how many records changed in each scenario, how
many in more than their version and hash, and the outcomes before and after
where play changed. It plays nothing. Name another base for a branch that
didn't start from `main`.

## A record

| Field | Holds |
|---|---|
| `ruleset`, `version`, `scenario`, `seed` | What was played. The seed is a string, as the log's first entry holds it. |
| `outcome` | What the scenario's end condition reported. |
| `decisions` | How many times a seat chose. |
| `forced` | Decisions with only one legal intent. |
| `options` | Legal intents on offer per decision: `mean` and `max`. |
| `events` | Entries in the event log. |
| `byType` | Log entries by type (`set`, `roll`, `intent`, ...). |
| `signals` | Signals emitted, by name. |
| `entities` | How many existed at the `start` and the `end`, and how many were `created` and `destroyed` in play. |
| `seats` | For each seat that is not a referee: its `driver` (a behavior, or `random`), its `decisions`, and how often it chose each intent. |
| `logHash` | A hash of the whole event log, leaving out only the version of core that the first entry names. |
| `overriddenRolls` | How many rolls were [overridden](../docs/api.md#roll-overrides). Absent when none were. |
