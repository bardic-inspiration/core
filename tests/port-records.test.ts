// A port plays the same games as the format 3 ruleset it came from, over seeds 1 to 40: what the records hold of
// the match (outcome, decisions, options, entities, seats, signals) is the same, and only the log's own makeup
// differs (docs/format.md "The staged project").

import { describe, expect, it } from 'vitest';
import { readRecords, stagedRecords } from '../scripts/staged.ts';

const shipped = readRecords(new URL('../data/matches.jsonl', import.meta.url).pathname);
const staged = readRecords(stagedRecords());

describe.each(['checkers', 'holdem', 'junkyard'])('%s, as recorded', (ruleset) => {
  const seeds = [...shipped.values()].filter((record) => record.ruleset === ruleset);

  it('has a staged record for every shipped one', () => {
    expect(seeds).toHaveLength(40);
    for (const record of seeds) expect(staged.has(`${record.ruleset}/${record.scenario}/${record.seed}`)).toBe(true);
  });

  it('ends every match the same way, after the same decisions, offering the same number of moves', () => {
    for (const was of seeds) {
      const now = staged.get(`${was.ruleset}/${was.scenario}/${was.seed}`)!;
      expect(now.outcome).toEqual(was.outcome);
      for (const field of ['decisions', 'forced', 'options', 'entities', 'seats', 'signals'] as const) expect(now[field]).toEqual(was[field]);
      expect(now.byType.roll).toEqual(was.byType.roll);
      expect(now.byType.intent).toEqual(was.byType.intent);
    }
  });
});
