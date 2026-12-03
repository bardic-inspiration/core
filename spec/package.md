# Spec: core as a package

Release: v1.1.0.

How a game in another repository installs core and imports its entry points:
the published npm package, its `exports` map, the release publishing workflow,
and the gate check on the packed tarball. An area of [`SPEC.md`](../SPEC.md).
What core exports today — including batch simulation, `standardKit`, and the
Node helpers — is in [`docs/api.md`](../docs/api.md).

Everything here adds to v1.0.0's API and changes nothing it exports, so it
is a minor version.

## The published package

- Core is published to npm as **`@bardic-inspiration/core`**, public, one
  version per release tag. A game installs it by version range
  (`"@bardic-inspiration/core": "^1.1.0"`).
  Why: a git dependency on TypeScript source makes every consumer bundle
  core on install (semantic-dungeon-crawler's `engine/vendor.mjs`), and a
  pinned commit can't take a compatible fix.
- `package.json` drops `"private": true` and takes that name. Its `engines`
  is `node >= 22`, because the published code needs no type stripping.
- The package holds:
  - `dist/`: core's source compiled to unbundled ES2022 modules, with a
    `.d.ts` beside each; relative imports end in `.js`;
  - `schemas/`: a JSON Schema per document type;
  - `docs/`, `README.md`, `CHANGELOG.md`, and `LICENSE`, so a consumer and
    its agents read the docs for the version they installed.
  It holds no TypeScript source, tests, scripts, rulesets, or recorded
  matches.
- Unbundled modules let a game's bundler leave out what the game doesn't
  import. Development in this repository keeps running TypeScript directly;
  `npm run build` writes `dist/` and `schemas/`, which are not committed.

### Entry points

`package.json` declares `exports`; nothing outside it can be imported.

| Entry | Holds | Runs in |
|---|---|---|
| `@bardic-inspiration/core` | Everything [`docs/api.md`](../docs/api.md) "Every export" lists. | Node, a browser, a Web Worker |
| `@bardic-inspiration/core/kit` | `standardKit` ([`docs/api.md`](../docs/api.md) "Standard kit"). | Anywhere |
| `@bardic-inspiration/core/node` | Reading documents from disk and simulation in worker threads ([`docs/api.md`](../docs/api.md) "Node helpers"). | Node |
| `@bardic-inspiration/core/schemas/<type>.json` | The JSON Schema of each document type: `ruleset`, `extension`, `kit`, `behaviorSet`, `map`, `scenario`. An editor's YAML support can validate a game's documents with them. | Data |

- Core's semver covers its exports ([`AGENTS.md`](../AGENTS.md)
  "Versioning"), so closing off paths that were never exported breaks no
  contract.
- Nothing reachable from the main entry or `./kit` imports Node (`INV-5`).

### Releases publish

- When the owner publishes the GitHub release for a tag, a workflow runs
  `check`, builds the package, and publishes it to npm with provenance,
  through npm's trusted publishing (no stored token).
- The workflow refuses to publish when the tag, the `version` in
  `package.json`, and the release's changelog section don't name the same
  version.

### The gate checks the package

`check` builds the package, packs it (`npm pack`), installs the tarball into
a temporary directory outside the repository, and there, with plain `node`
(no type stripping, no bundler):

- imports every entry point and compiles and plays one shipped scenario
  through them;
- confirms the main entry's bundled code contains neither `new Function`
  nor `eval`.

It writes nothing inside the repository.
