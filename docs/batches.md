# Batches

How to play a scenario many times, with and without changes, and summarize
what happened: the experiment file, `npm run batch`, the rows it writes, and
`npm run stats`.

The two commands compile data. What it means is for whoever reads it. They are
scripts of this repository, not part of the published package, and are built on
[batch simulation](api.md#batch-simulation), which an engine can call itself.

## An experiment

```yaml
ruleset: rulesets/dnd-5e-2024-slice
scenario: worg-vs-scout
seeds: 100
variants:
  control: {}
  tougher: { worg: { hitDice: 5 } }
  slower: { worg: { speed: 30 } }
measures:
  scoutHp: "all.creature.filter(c, c.name == 'Scout').map(c, c.hp).sum()"
```

| Key | Holds | Without it |
|---|---|---|
| `ruleset` | The ruleset's directory. | Refused |
| `extensions` | A list of the ruleset's extensions to play with, by file name without `.yaml`. | None: the ruleset alone |
| `scenario` | One of the ruleset's scenarios, by name, or a path ending in `.yaml`. | Refused |
| `seeds` | A count `n` (seeds `1` to `n`), or a list of seeds. | Refused |
| `variants` | What to compare, by name. | One, `base`: the scenario as written |
| `drivers` | Who plays, by name. | One, `asWritten`: the scenario's own behaviors |
| `measures` | Numbers to read from each match's final state, by name. | None |

- **Paths** are read from the directory the command runs in, which is this
  repository's root under `npm run`. An absolute path can point anywhere.
- **Extensions** are loaded in the order listed, for every variant, with the
  behavior sets written for them. To compare play with and without one, run two
  experiments.
- **A variant** is one of two things:
  - entity fields to replace, by entity id. A field is replaced whole: to
    change one ability score, give all six. An empty variant changes nothing.
  - another scenario to play instead, by name or path, for a bigger change such
    as a new creature with its own weapons.
- **A driver** is a behavior's name or `random`, for every seat that is not a
  referee, or a mapping of seats to behaviors, where a seat it leaves out plays
  as the scenario says. Every variant is played by every driver.
- **A measure** is an [expression](format.md#expressions) that sees everything
  the rules do. It is a number, or a bool, which counts as 1 or 0, so that its
  mean is how often it held.

An experiment with an unknown key, name, or path, or a variant the ruleset
refuses, is refused with every reason found, before any match is played.

## Playing it

```bash
npm run batch -- <experiment.yaml> [--out <file>]
```

This plays every variant, with every driver, on every seed, across worker
threads, and writes one line of JSON per match. Without `--out`, the file is
`data/batches/<experiment>.jsonl`, which is not committed. It replaces what was
there. The same experiment on the same core writes the same bytes.

| Field | Holds |
|---|---|
| `variant`, `driver`, `seed` | Which match it is. |
| `record` | Its [match record](../data/README.md#a-record). Absent when an error stopped the match. |
| `measures` | Each measure's value. Absent when the experiment has none, or there is no `record`. |
| `failures` | What `simulate` found wrong at the end, and each measure that could not be read, which is then left out of `measures`. |
| `error` | The `code` and `message` of the error that stopped the match, if one did. |

A match that fails never stops the batch.

## Summarizing it

```bash
npm run stats -- <rows.jsonl> [--json]
```

This prints a Markdown table with a column for each variant, or for each
variant and driver when there are several drivers. `--json` prints the same as
a list with one object for each; use `npm run -s stats` to pipe it, so that
npm's own lines are left out.

| In JSON | In the table | Holds |
|---|---|---|
| `matches`, `failed`, `failures` | the same, and `failure: <message>` | Matches played, those with a failure or an error, and how many had each. |
| `outcomes` | `outcome: <label>` | How often each outcome came up: its `result` and `winner`, where present. |
| `winners` | `winner: <name>` | How often each winner won, whatever the `result`. |
| `decisions` | the same | Decisions per match. |
| `outcomeFields` | `outcome.<field>` | Each numeric field of the outcome other than `result` and `winner`. |
| `measures` | `measures.<name>` | Each measure. |
| `seats` | `<seat>: <intent>` | Each seat's driver, and its decisions and intents added up over the matches. |

- **A share** (`outcomes`, `winners`) is `count`, `share`, and `low` to `high`,
  its 95% interval (Wilson's). The table shows `39% (34–45)`. It is a share of
  the matches that have a `record`. An outcome or winner that only another
  variant had counts as 0; one that no match had isn't listed.
- **A number** (`decisions`, `outcomeFields`, `measures`) is `mean`, `median`,
  `sd` (the sample standard deviation, null for one match), `min`, and `max`,
  over the `n` matches that have it.
