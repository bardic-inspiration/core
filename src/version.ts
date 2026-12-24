// Core's package version, kept as a browser-safe constant so nothing reachable
// from `src/index.ts` touches Node (`INV-5`). `scripts/check.ts` verifies this
// matches `package.json`.

export const CORE_VERSION = '2.0.0';
