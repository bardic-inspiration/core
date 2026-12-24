# CLAUDE.md

@AGENTS.md

In a cloud session, watch a PR with `subscribe_pr_activity` until every check is green. Then unsubscribe, delete any check-in you scheduled for it, and end the session's work on it. A later conflict gets a fresh session. Don't watch a spike's draft PR: it's red by design.

Without that tool (a local session), check before handing back: `gh pr checks <number> --watch`.

When reviewing a build, run `/code-review` beside the `review-build` skill.
