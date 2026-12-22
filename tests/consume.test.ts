// The minimal consumer (scripts/consume.ts): it reaches core only through the names the package exports, loads a ruleset
// directory, drives a scenario, saves the match as JSON partway, restores it, and replays the log. The gate hands it the
// installed package (scripts/package-check.ts); here it is handed the sources.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bindSeats, fold, hashLog, Match, replay } from '../src/index.ts';
import { loadProject } from '../src/node.ts';
import { consume, type CoreApi } from '../scripts/consume.ts';
import { measure, RULESETS_DIR } from '../scripts/measure.ts';

const api: CoreApi = { loadProject, Match, bindSeats, replay, fold, hashLog };
const checkers = join(RULESETS_DIR, 'checkers');

describe('the minimal consumer', () => {
  it('loads, drives, saves, restores and replays a game', () => {
    const result = consume(api, checkers, 'standard', 1);
    expect(result).toMatchObject({ restored: true, replayed: true });
    expect(result.decisions).toBeGreaterThan(3);
  });

  it('gives the same log hash as the gate\'s record', () => {
    const { registry, scenarios, behaviors } = loadProject(checkers, { behaviorSets: ['default'] });
    const { record } = measure(registry, scenarios.standard, behaviors, 2);
    expect(consume(api, checkers, 'standard', 2).logHash).toBe(record.logHash);
  });

  it('refuses a scenario the directory does not hold', () => {
    expect(() => consume(api, checkers, 'nowhere', 1)).toThrow(/no scenario "nowhere"/);
  });
});
