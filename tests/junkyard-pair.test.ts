// The sandbox under a paired run: a rival's brain is a hidden fact, and only its own seat is told
// (docs/testing.md "Paired runs"). The control is the owner's own request, where the rules do disclose it.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, Match } from '../src/index.ts';
import { loadProject } from '../src/node.ts';
import { RULESETS_DIR } from '../scripts/measure.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

const { registry } = loadProject(join(RULESETS_DIR, 'junkyard'));

type Drives = { hoard: number; build: number; fight: number };
const part = (id: string, flow: string, role: string, on: string, fields: Record<string, unknown> = {}) =>
  ({ id, kind: 'part', fields: { flow, role, on, ...fields } });
const robot = (id: string, seat: string, pos: [number, number], drives: Drives) => [
  { id, kind: 'machine', fields: { seat, pos, gauge: 2 } },
  part(`${id}-eye`, 'signal', 'sensor', id), part(`${id}-brain`, 'signal', 'gate', id, { drives }),
  part(`${id}-legs`, 'motion', 'source', id, { rate: 2 }), part(`${id}-grip`, 'matter', 'gate', id),
  part(`${id}-panel`, 'energy', 'source', id),
];
/** Rust's brain wants the same in both runs; chrome's is the secret that varies. */
const yard = (chrome: Drives) => loadScenario(registry, {
  format: 4, scenario: { id: 'pair' }, ruleset: { id: 'junkyard', version: '0.5.0' },
  seats: { rust: {}, chrome: {}, yardmaster: { referee: true } },
  space: { width: 6, height: 6 }, game: { dropEvery: 0 },
  entities: [...robot('a', 'rust', [1, 1], { hoard: 1, build: 2, fight: 3 }), ...robot('c', 'chrome', [4, 4], chrome)],
  end: [{ at: 'tick', when: 'game.tick > 3', outcome: { result: "'census'" } }],
});

/** Plays every decision as idle, and keeps what each seat was given. */
const play = (chrome: Drives) => {
  const match = new Match(registry, yard(chrome), 1);
  const seen: Record<string, CapturedDecision[]> = { rust: [], chrome: [] };
  for (let decision = match.advance(); decision; decision = match.advance()) {
    seen[decision.seat].push(captureDecision(match));
    match.submit(decision.options.findIndex((option) => option.intent === 'idle'));
  }
  return { match, seen };
};

describe('INV-6: a rival\'s brain, which only its machine is told', () => {
  const calm = play({ hoard: 0, build: 0, fight: 3 });
  const eager = play({ hoard: 3, build: 3, fight: 0 });

  it('really differs in the world and in the log, and in nothing the other seat has seen', () => {
    expect(calm.match.state.entities['c-brain']!.fields.drives).not.toEqual(eager.match.state.entities['c-brain']!.fields.drives);
    expect(JSON.stringify(calm.match.log)).not.toEqual(JSON.stringify(eager.match.log));
    expect(calm.seen.rust.length).toBeGreaterThan(2);
    expect(firstDifference(calm.seen.rust, eager.seen.rust)).toBeNull();
    expect(JSON.stringify(eager.seen.rust)).not.toMatch(/hoard":3/);
  });

  it('is told to its owner, which a runtime that hides everything would fail: the pair is caught at the first report', () => {
    const found = firstDifference(calm.seen.chrome, eager.seen.chrome)!;
    expect(found.index).toBe(0);
    // Recall sorts before reports, so the brain's recall is the first path found; the report itself differs too.
    expect(found.path.slice(0, 3)).toEqual(['request', 'recall', 'brain']);
    expect(calm.seen.chrome[0].request.reports).toMatchObject({ brain: [{ key: 'c-brain', fields: { fight: 3 } }] });
    expect(eager.seen.chrome[0].request.reports).toMatchObject({ brain: [{ key: 'c-brain', fields: { hoard: 3 } }] });
  });
});
