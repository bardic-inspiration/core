# CI

What CI does for this repo, whatever the language.
[`ci.yml`](../.github/workflows/ci.yml) runs the gate,
[`kit.yml`](../.github/workflows/kit.yml) checks each PR against the policy,
[`housekeeping.yml`](../.github/workflows/housekeeping.yml) closes issues and
deletes old branches,
[`release.yml`](../.github/workflows/release.yml) publishes releases to npm,
and [`dependabot.yml`](../.github/dependabot.yml) keeps the Actions and npm
dependencies up to date.

The policy is [`.agents/kit.json`](../.agents/kit.json): the kinds of PR, how
each merges, the title form, and which paths are docs. It holds only what
differs from
[agent-kit's defaults](https://github.com/bardic-inspiration/agent-kit/blob/main/docs/policy.md).
The `classify`, `kit / pr` and housekeeping jobs run agent-kit's workflows at
`@main`.

## The gate is one command

`check` ([`AGENTS.md`](../AGENTS.md) "Commands") runs everything a change must
pass — lint, format check, typecheck, tests, build, whatever the stack has —
and never modifies files. You, agents, and CI all run the same command, so
there is one definition of green and nothing to keep in sync.

The stack defines `check` in its native task runner — an npm script, a
Makefile target, a `just` recipe — and prints each stage's name as it runs,
so a failure points at one stage. Adding a check means adding it to `check`,
not to the workflow.

Here it is [`scripts/gate.ts`](../scripts/gate.ts). The typecheck runs first,
and nothing else runs on code that fails it. Then
[`scripts/check.ts`](../scripts/check.ts) and the tests run side by side,
because the first keeps one core busy and the tests would otherwise wait for
it. The output of the tests is held until the checks have printed theirs. Both
run to the end, so one run shows every failure, and the last line names the
stages that failed.

A run can't be shorter than its longest test file.
[`testing.md`](testing.md#what-a-run-costs) says what keeps it short.

## Shares

On GitHub the check is split over four `share` jobs, side by side, because one
machine takes too long for it. `npm run check -- --shard=<share>/<count>` runs
one share anywhere: it typechecks and runs that share of the test files, and
the first share runs `scripts/check.ts` too. The files are dealt out by time,
longest first, each to the share with the least to do
([`tests/sequencer.ts`](../tests/sequencer.ts)), so every file is in exactly
one share whether or not its time is listed. Within a share they run as they do
in a whole run.

`gate` is the required check. It runs whatever happened before it, since GitHub
counts a skipped job as passed, and passes only when `classify` succeeded and
either every share succeeded or the change is docs alone. A share that failed,
was cancelled, timed out or never started turns it red.

The number of shares is the length of the `matrix.share` list in `ci.yml`,
which the jobs read as `strategy.job-total`. To change it, change the list.
[`tests/gate.test.ts`](../tests/gate.test.ts) holds the shares to every test
file, the list to `1` through its length, and `gate` to these results.

## What CI must do

1. **Run on every PR and every push to `main`**, plus on manual dispatch.
2. **Run `check`, and nothing the local `check` doesn't.** No CI-only checks
   on code — the PR check is about metadata and paths, not code.
   One test plays matches in [headless Chromium](#headless-chromium). Nothing
   more in `check` may need a browser: one that has to be set up fails for
   reasons unrelated to the change. Core's own
   [math](architecture.md#deterministic-math) is what makes the logs the same
   in every engine.
3. **Be the merge gate.** `gate` and `kit / pr` are required status checks;
   red is never merged, and no test is skipped, disabled, or marked
   `continue-on-error` to get green.
4. **Take the docs-only fast path.** A docs-only PR skips the shares, and with
   them setup and `check`, but `gate` still runs and reports green. The `classify` job decides from
   the policy's `docs` paths, rather than GitHub's `paths-ignore`, because a
   workflow skipped by a path filter never reports, and a required check waits
   for it forever. A Markdown file that a test reads is excepted in the policy.
   A push to `main` always runs `check`.
5. **Be reproducible.** Pin the toolchain version, install from the lockfile,
   and keep tests deterministic ([`testing.md`](testing.md)).
6. **Use least privilege.** `permissions: contents: read`; the gate needs no
   secrets; PR-controlled text (titles, branch names) reaches a script only
   through `env`, never interpolated into it.
7. **Stay fast and bounded.** Every job has a timeout, superseded runs on the
   same branch are cancelled, and dependencies are cached. If the gate gets
   slow, parallelize inside `check` or split jobs — don't drop checks.

## PR check

A PR's title and description become its commit on
`main` ([`workflow.md`](workflow.md) "Commits"). `kit / pr` fails a title that
isn't a Conventional Commits subject, ends with a period, or is over 65
characters, and a description that lacks a section of the template, keeps a
guidance comment, or marks `!` without a `BREAKING CHANGE:` line. GitHub's own
`Revert "…"` titles and dependency updates pass as they are. It re-runs when
the title or description is edited.

The same check **blocks spikes**: it fails any PR whose branch starts with
`spike/` or whose title starts with `spike:` ([`workflow.md`](workflow.md)
"Spikes"). The title marker exists because agent platforms often assign the
branch name. `gate` still runs on a spike, which is useful to see — but
`kit / pr` is what keeps it from merging.

## Cloud sessions

agent-kit's session hook runs the policy's `setup` when a cloud session
starts, so that `check` can run. It uses `npm install --no-save`: a
container's npm may write the lockfile in another format than the one that
committed it.

## Enforcing project rules

An invariant ([`architecture.md`](architecture.md) "Invariants") that a machine can check belongs in
`check` — as a lint rule or a test — not in reviewers' memories. Patterns that
have worked:

- A **boundary lint rule**: "the client never imports the engine," failing at
  the cheapest stage.
- A **doc-sync check**: a developer doc that maps the code is verified against
  it, so drift fails CI instead of waiting for an audit.
- A **forbidden-capability scan**: "no network calls," "no unseeded
  randomness in core logic."

Each names the invariant ID it enforces, so `grep INV-n` finds every check for
a rule ([`testing.md`](testing.md)).

[`scripts/check.ts`](../scripts/check.ts) also verifies that committed
generated artifacts match their sources without modifying files:

- **Generated validators:** [`src/validators.ts`](../src/validators.ts) and
  one module per document type under [`src/validators/`](../src/validators/)
  must match what [`scripts/validators.ts`](../scripts/validators.ts) generates
  from [`src/schemas.ts`](../src/schemas.ts); a failure names each module that
  is stale. Run `npm run validators` and commit the result after changing a
  schema.
- **Generated standard kit:** [`src/kit.ts`](../src/kit.ts) must match
  [`kit/patterns.yaml`](../kit/patterns.yaml); run `npm run kit` and commit it
  after changing the kit.
- **Recorded matches:** the files under [`data/matches/`](../data/matches/)
  must match current play and contain no record with `overriddenRolls`; run
  `npm run sim` and commit them after an intended change in play.
- **Coverage ledgers:** a ruleset's `ledger.yaml` must name only statuses,
  modules and tests that hold ([`rulesets/dnd-5e-2024.md`](rulesets/dnd-5e-2024.md#coverage-ledger)).
  Its coverage is printed, never gated.
- **Published package:** [`scripts/package-check.ts`](../scripts/package-check.ts)
  builds, packs (`npm pack`), and installs `@bardic-inspiration/core` into a
  temporary directory outside the repository without writing anything inside
  the repo; verifies the tarball contents, and that each page of licensed text
  has its notice ([`NOTICE.md`](../NOTICE.md)); imports every entry point in plain
  `node` (no type stripping, no bundler) to play a shipped scenario and run
  `simulateInWorkers`; plays a shipped scenario through the `consume` example
  ([`scripts/consume.ts`](../scripts/consume.ts)), restoring and replaying it
  and matching the recorded log hash; bundles the installed main entry and `./kit` for the
  browser to confirm neither `new Function` nor `eval` appears (`INV-5`); and
  typechecks a downstream TypeScript consumer against the emitted declarations.
- **Worker bundle size:** [`scripts/check.ts`](../scripts/check.ts) builds the
  minified browser worker bundle from `src/index.ts` and fails if it exceeds
  1,000 kB minified or 250 kB gzip. Performance targets measured in time or
  memory are reported by `npm run bench` (and `npm run browser` where Chromium
  is installed), never gated.

## Release publishing

[`release.yml`](../.github/workflows/release.yml) runs when a GitHub release is
published (`on: release: types: [published]`), with `permissions: contents: read`
and `id-token: write` (no stored npm token):

1. [`scripts/release-check.ts`](../scripts/release-check.ts) refuses to publish
   when the release tag, `package.json` `version`, and top
   [`CHANGELOG.md`](../CHANGELOG.md) section do not name the same version.
2. Runs `npm run check`.
3. Builds the package (`npm run build`).
4. Publishes `@bardic-inspiration/core` publicly to npm with provenance
   (`npm publish --provenance --access public`) through npm trusted publishing.

## Headless Chromium

[`tests/browser.test.ts`](../tests/browser.test.ts) launches Playwright's
pinned Chromium by default (which CI installs and caches per Playwright
version). When that pinned build is absent — for example in a cloud container
whose preinstalled Chromium is older than the bumped Playwright package and
cannot reach `cdn.playwright.dev` — [`openBrowser`](../scripts/browser/harness.ts)
falls back to any preinstalled Playwright Chromium build in
`PLAYWRIGHT_BROWSERS_PATH`, `/opt/pw-browsers`, `/opt/ms-playwright`, or the
standard user cache. If a Playwright update is ever incompatible with the
preinstalled build, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a compatible
Chromium binary or run `npx playwright install chromium` where network access
allows.

## Runtime matrix

If the project supports more than one runtime version, test each — typically
the current and previous long-term-support releases — with
`fail-fast: false`. A matrix renames the check (`gate (22)`), so update the
required checks to match.

## Changing CI

- A change to `.github/workflows/` or to `check` is a code change, never
  docs-only.
- **Weakening a check** — removing a stage, loosening a threshold, adding
  `continue-on-error`, excluding files — needs its own issue saying why. It
  never rides along in an unrelated PR.

## Not covered yet

Candidates for later modules: code and secret scanning, and coverage thresholds.
