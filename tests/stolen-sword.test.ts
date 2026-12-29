// Follow the stolen sword (docs/architecture.md "Fact, event, observation, memory, inference, choice"): a
// guard, a smith and a bystander in a test-only ruleset, played whole, with one thing varied at a time. What each
// agent knows is its own: the same transfer is a fact, an event, an observation, a memory or a choice, and each is
// varied alone. Every comparison has a control that shows the changed thing really differs (INV-6).
//
// Builds on tests/evidence.test.ts "testimony" (an offer gated on recall), tests/recall-edits.test.ts (the four
// edits) and tests/experience.ts (paired runs). The warning, the change of seat and the scouts are in
// tests/familiar.test.ts.

import { describe, expect, it } from 'vitest';
import {
  bindSeats, compile, compileBehaviors, loadScenario, Match, RuleError, replay, fork, type Registry, type Seat,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { entriesOf } from './helpers.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

/**
 * The smith owns a sword and the guard is told so (`identification`). A stranger takes it (`holder`), and the bystander
 * and the guard are told of the taking (`taking`), unless the script hides it. Three prompts follow, each asking the
 * guard what to do. The script is a private kind that only the flow reads: it decides which things happen.
 *
 * - `mode`: the stranger takes the sword in sight (`seen`), without anyone seeing (`unseen`), or not at all (`none`).
 * - `sold`: the smith sells the sword to the stranger, after the guard was told it was his.
 * - `distracted`: the taking is hidden from the guard alone.
 * - `announce`: the rules tell the guard of the sale. Only a control uses it.
 * - `forget` and `restore`: the guard forgets the identification before the second prompt, and recalls it again
 *   before the third.
 */
const ruleset = (): any => ({
  format: 5,
  ruleset: { id: 'sword', version: '1.0.0' },
  globals: { stance: { type: 'string', default: 'none' }, testified: { type: 'int', default: 0 } },
  kinds: {
    person: { agent: { seat: 'owner' }, fields: { owner: 'seat' } },
    sword: { fields: { owner: 'string', holder: 'string' } },
    script: {
      fields: {
        mode: 'string', sold: { type: 'bool', default: false }, distracted: { type: 'bool', default: false },
        announce: { type: 'bool', default: false }, forget: { type: 'bool', default: false }, restore: { type: 'bool', default: false },
      },
    },
  },
  reports: {
    identification: { fields: { owner: 'string' } },
    taking: { fields: { who: 'string' } },
    sale: { fields: { to: 'string' } },
  },
  intents: {
    wait: { actor: 'person', effects: [] },
    // Testimony needs the owner to be recalled, whatever is held now.
    testify: {
      actor: 'person',
      gate: "recall.identification.exists(r, r.key == 'sword')",
      effects: [{ set: { 'game.testified': 'game.testified + 1' } }],
    },
    challenge: { actor: 'person', gate: "recall.taking.exists(r, r.key == 'taking')", effects: [{ set: { 'game.stance': "'challenged'" } }] },
    follow: { actor: 'person', gate: "recall.taking.exists(r, r.key == 'taking')", effects: [{ set: { 'game.stance': "'followed'" } }] },
    // The rules put right what the guard recalls: the owner is now what it is.
    correct: {
      actor: 'person',
      gate: "recall.identification.exists(r, r.key == 'sword')",
      effects: [{ replaceMemory: { to: 'actor', report: 'identification', key: "'sword'", with: { owner: 'all.sword[0].owner' } } }],
    },
  },
  flow: [
    { let: { guard: "all.person.filter(p, p.id == 'guard')[0]", bystander: "all.person.filter(p, p.id == 'bystander')[0]", sword: 'all.sword[0]', script: 'all.script[0]' } },
    { observe: { to: 'guard', report: 'identification', key: "'sword'", with: { owner: 'sword.owner' } } },
    { if: 'script.sold', then: [{ set: { 'sword.owner': "'stranger'" } }] },
    { if: 'script.sold && script.announce', then: [{ observe: { to: 'guard', report: 'sale', key: "'sale'", with: { to: "'stranger'" } } }] },
    { if: "script.mode != 'none'", then: [{ set: { 'sword.holder': "'stranger'" } }] },
    {
      if: "script.mode == 'seen'",
      then: [
        { observe: { to: 'bystander', report: 'taking', key: "'taking'", with: { who: "'a masked person'" } } },
        { if: '!script.distracted', then: [{ observe: { to: 'guard', report: 'taking', key: "'taking'", with: { who: "'a masked person'" } } }] },
      ],
    },
    { prompt: { agent: 'guard', offer: ['wait', 'testify', 'challenge', 'follow', 'correct'] } },
    { if: 'script.forget', then: [{ forget: { to: 'guard', report: 'identification', key: "'sword'" } }] },
    { prompt: { agent: 'guard', offer: ['wait', 'testify', 'challenge', 'follow', 'correct'] } },
    { if: 'script.restore', then: [{ restoreMemory: { to: 'guard', report: 'identification', key: "'sword'" } }] },
    { prompt: { agent: 'guard', offer: ['wait', 'testify', 'challenge', 'follow', 'correct'] } },
  ],
});

const behaviorsDoc = {
  format: 5, behaviorSet: { id: 'default' }, ruleset: { id: 'sword', version: '1.0.0' },
  behaviors: {
    // The drivers: each takes its favorite of what is offered, and none can take what is not.
    idler: { intents: { wait: 1 } },
    witness: { intents: { testify: 5, wait: 1 } },
    confronting: { intents: { challenge: 5, wait: 1 } },
    shadowing: { intents: { follow: 5, wait: 1 } },
    corrector: { intents: { correct: 5, wait: 1 } },
  },
};

const registry: Registry = compile({ kit: standardKit, base: ruleset(), extensions: [] });
const behaviors = compileBehaviors(registry, [behaviorsDoc as never]);

interface Script { mode: string; sold: boolean; distracted: boolean; announce: boolean; forget: boolean; restore: boolean }
const base: Script = { mode: 'seen', sold: false, distracted: false, announce: false, forget: false, restore: false };

const scenarioFor = (script: Partial<Script>) => loadScenario(registry, {
  format: 5, scenario: { id: 'theft' }, ruleset: { id: 'sword', version: '1.0.0' },
  seats: { g: {}, s: {}, c: {} },
  entities: [
    { id: 'guard', kind: 'person', fields: { owner: 'g' } },
    { id: 'smith', kind: 'person', fields: { owner: 's' } },
    { id: 'bystander', kind: 'person', fields: { owner: 'c' } },
    { id: 'sword', kind: 'sword', fields: { owner: 'smith', holder: 'smith' } },
    { id: 'script', kind: 'script', fields: { ...base, ...script } },
  ],
  end: [],
} as any);

interface Run { match: Match; seen: CapturedDecision[]; seats: Record<string, Seat>; scenario: ReturnType<typeof scenarioFor> }

/** Plays one whole theft with the guard driven by `driver`, capturing each prompt as its driver was given it. */
function theft(script: Partial<Script> = {}, driver = 'idler'): Run {
  const scenario = scenarioFor(script);
  const seats = bindSeats(scenario, behaviors, { g: driver });
  const match = new Match(registry, scenario, 7);
  const seen: CapturedDecision[] = [];
  while (match.advance()) {
    seen.push(captureDecision(match));
    match.step(seats);
  }
  return { match, seen, seats, scenario };
}

const world = (run: Run) => (run.match.state.entities.sword as any).fields as { owner: string; holder: string };
const guard = (run: Run) => run.match.experience('guard');
const bystander = (run: Run) => run.match.experience('bystander');
const options = (decision: CapturedDecision): string[] => (decision.request.options as { intent: string }[]).map((option) => option.intent);
/** The writes play made to the world, without setup and without who was told what. */
const writes = (run: Run) => ['global', 'set', 'destroy', 'link', 'unlink', 'ground'].flatMap((type) => entriesOf(run.match.log, type));
const without = (evidence: Record<string, unknown>, ...types: string[]) =>
  Object.fromEntries(Object.entries(evidence).filter(([type]) => !types.includes(type)));
const code = (run: () => unknown): string | undefined => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    return (error as RuleError).code;
  }
  return undefined;
};

describe('the table of "Who took the sword?", one thing at a time', () => {
  const seenRun = theft();

  it('plays the theft: the smith is recalled as the owner, and the guard and the bystander saw the taking', () => {
    expect(world(seenRun)).toEqual({ owner: 'smith', holder: 'stranger' });
    expect(guard(seenRun).recall.identification).toEqual([{ key: 'sword', fields: { owner: 'smith' } }]);
    expect(guard(seenRun).reports.taking).toEqual([{ key: 'taking', fields: { who: 'a masked person' } }]);
    expect(bystander(seenRun).reports.taking).toEqual([{ key: 'taking', fields: { who: 'a masked person' } }]);
    // The bystander has no idea who owns it.
    expect(bystander(seenRun).reports.identification).toEqual([]);
    expect(bystander(seenRun).recall.identification).toEqual([]);
    expect(seenRun.seen).toHaveLength(3);
  });

  it('fact: the smith sells it without telling the guard, and the guard is told nothing different', () => {
    const sold = theft({ sold: true });
    // The control: the world differs, and so do the writes that made it so.
    expect(world(sold)).toEqual({ owner: 'stranger', holder: 'stranger' });
    expect(writes(sold)).not.toEqual(writes(seenRun));
    // Nothing any agent is given differs, so the guard still recalls the smith.
    expect(firstDifference(sold.seen, seenRun.seen)).toBeNull();
    expect(guard(sold)).toEqual(guard(seenRun));
    expect(bystander(sold)).toEqual(bystander(seenRun));
    expect(guard(sold).recall.identification[0].fields).toEqual({ owner: 'smith' });
    // Another control: a rule that tells the guard of the sale is caught at the first prompt.
    const told = theft({ sold: true, announce: true });
    expect(firstDifference(told.seen, seenRun.seen)).toMatchObject({ index: 0 });
    expect(guard(told).reports.sale).toEqual([{ key: 'sale', fields: { to: 'stranger' } }]);
  });

  it('event: a transfer that succeeds unseen leaves ownership with the smith, and the guard none the wiser', () => {
    const unseen = theft({ mode: 'unseen' });
    const none = theft({ mode: 'none' });
    expect(world(unseen)).toEqual({ owner: 'smith', holder: 'stranger' });
    expect(world(none)).toEqual({ owner: 'smith', holder: 'smith' });
    // The control: the taking happened in one and not in the other, in the log.
    expect(writes(unseen)).not.toEqual(writes(none));
    expect(firstDifference(unseen.seen, none.seen)).toBeNull();
    expect(guard(unseen)).toEqual(guard(none));
    expect(bystander(unseen)).toEqual(bystander(none));
    // Seen, the same event is an observation to those who saw it.
    expect(firstDifference(unseen.seen, seenRun.seen)).toMatchObject({ index: 0 });
    expect(writes(unseen)).toEqual(writes(seenRun));
  });

  it('observation: a distraction hides the taking from the guard alone', () => {
    const distracted = theft({ distracted: true });
    // The same world, the same writes, the same bystander.
    expect(world(distracted)).toEqual(world(seenRun));
    expect(writes(distracted)).toEqual(writes(seenRun));
    expect(bystander(distracted)).toEqual(bystander(seenRun));
    // The guard is told everything it was, but the taking. Its offer follows from that.
    expect(guard(distracted).reports.taking).toEqual([]);
    expect(guard(distracted).recall.taking).toEqual([]);
    expect(without(guard(distracted).reports, 'taking')).toEqual(without(guard(seenRun).reports, 'taking'));
    expect(without(guard(distracted).recall, 'taking')).toEqual(without(guard(seenRun).recall, 'taking'));
    expect(options(distracted.seen[0])).toEqual(['wait', 'testify', 'correct']);
    expect(options(seenRun.seen[0])).toEqual(['wait', 'testify', 'challenge', 'follow', 'correct']);
    // The control: the guard who saw it has the report, and the difference is at the first prompt.
    expect(firstDifference(distracted.seen, seenRun.seen)).toMatchObject({ index: 0 });
  });

  it('memory: the guard forgets the encounter, and the observation stands', () => {
    const forgot = theft({ forget: true });
    expect(world(forgot)).toEqual(world(seenRun));
    expect(writes(forgot)).toEqual(writes(seenRun));
    expect(entriesOf(forgot.match.log, 'observe')).toEqual(entriesOf(seenRun.match.log, 'observe'));
    // The first prompt is before the forgetting, so it is equal. The control: the second differs, in recall alone.
    expect(firstDifference(forgot.seen, seenRun.seen)).toMatchObject({ index: 1, path: ['request', 'options', 1, 'intent'] });
    expect(guard(forgot).recall.identification).toEqual([]);
    expect(guard(forgot).reports.identification).toEqual(guard(seenRun).reports.identification);
    expect(without(guard(forgot).recall, 'identification')).toEqual(without(guard(seenRun).recall, 'identification'));
    expect(entriesOf(forgot.match.log, 'memory')).toHaveLength(1);
    expect(entriesOf(seenRun.match.log, 'memory')).toHaveLength(0);
  });

  it('choice: a different driver follows quietly on the same evidence', () => {
    const challenging = theft({}, 'confronting');
    const following = theft({}, 'shadowing');
    // Every prompt is given the same request, and the worlds begin the same.
    expect(firstDifference(challenging.seen, following.seen)).toBeNull();
    expect(guard(challenging)).toEqual(guard(following));
    // The control: the choices differ, and so does what follows from them.
    expect(challenging.match.state.game.stance).toBe('challenged');
    expect(following.match.state.game.stance).toBe('followed');
    const chosen = (run: Run) => entriesOf(run.match.log, 'intent').map((entry) => (entry as any).intent);
    expect(chosen(challenging)[0]).toBe('challenge');
    expect(chosen(following)[0]).toBe('follow');
    // A private inference leaves no trace in the evidence: a trusting guard that only waits is given the same.
    expect(firstDifference(theft({}, 'idler').seen, challenging.seen)).toBeNull();
  });
});

describe('testimony', () => {
  const drivers = ['idler', 'witness', 'confronting', 'shadowing', 'corrector'];
  const whole = { forget: true, restore: true };

  it('is offered after the identification, not after forgetting it, and again once restored, for every driver', () => {
    const runs = drivers.map((driver) => theft(whole, driver));
    for (const run of runs) {
      expect(run.seen.map((decision) => options(decision).includes('testify'))).toEqual([true, false, true]);
    }
    // The same prompts, in the same order, whoever drives.
    for (const run of runs) expect(firstDifference(run.seen, runs[0].seen)).toBeNull();
    // A random seat is no exception.
    const scenario = scenarioFor(whole);
    const random = new Match(registry, scenario, 3);
    const offered: boolean[] = [];
    for (let decision = random.advance(); decision; decision = random.advance()) {
      offered.push(decision.options.some((option) => option.intent === 'testify'));
      random.submit(random.pick(decision.options.length));
    }
    expect(offered).toEqual([true, false, true]);
  });

  it('refuses a testimony the gate does not offer, and writes nothing', () => {
    const scenario = scenarioFor(whole);
    const match = new Match(registry, scenario, 7);
    match.advance();
    match.choose({ intent: 'wait' });
    expect(match.advance()!.options.map((option) => option.intent)).not.toContain('testify');
    const length = match.log.length;
    expect(code(() => match.choose({ intent: 'testify' }))).toBe('no-option');
    expect(code(() => match.submit(99))).toBe('no-option');
    expect(match.log).toHaveLength(length);
    expect(match.state.game.testified).toBe(0);
  });

  it('needs no second transfer or sighting to come back: the log has one of each', () => {
    const run = theft(whole, 'witness');
    expect(run.match.state.game.testified).toBe(2);
    const holders = entriesOf(run.match.log, 'set').filter((entry) => (entry as any).field === 'holder');
    expect(holders).toHaveLength(1);
    const sightings = entriesOf(run.match.log, 'observe').filter((entry) => (entry as any).report === 'taking');
    expect(sightings).toHaveLength(2); // the bystander's and the guard's
    expect(entriesOf(run.match.log, 'observe').filter((entry) => (entry as any).report === 'identification')).toHaveLength(1);
    expect(entriesOf(run.match.log, 'memory').map((entry) => (entry as any).op)).toEqual(['forget', 'restoreMemory']);
    // The control: without the forgetting, the same match offers testimony at every prompt.
    expect(theft({}, 'witness').seen.map((decision) => options(decision).includes('testify'))).toEqual([true, true, true]);
    // And it replays from the choices alone.
    const again = replay(registry, run.scenario, run.match.log);
    expect(again.log).toEqual(run.match.log);
    expect(again.state.experience).toEqual(run.match.state.experience);
  });
});

describe('a correction', () => {
  /** The first prompt's decision in the log, where a fork is made. */
  const forkAt = (run: Run): number => run.match.log.findIndex((entry) => entry.t === 'intent');

  /** A branch of `run` at its first prompt, where the guard takes `first`, and then waits to the end. */
  const branch = (run: Run, first: string): Match => {
    const match = fork(registry, run.scenario, run.match.log, forkAt(run));
    match.advance();
    match.choose({ intent: first });
    for (let decision = match.advance(); decision; decision = match.advance()) match.choose({ intent: 'wait' });
    return match;
  };

  it('is kept by the fork that made it, and the other fork keeps what it had; each replays to its own log', () => {
    // The smith has sold the sword, so the guard's recollection of the owner is out of date.
    const source = theft({ sold: true });
    const corrected = branch(source, 'correct');
    const kept = branch(source, 'wait');
    const owner = (match: Match) => match.experience('guard').recall.identification[0].fields.owner;
    expect(owner(corrected)).toBe('stranger');
    expect(owner(kept)).toBe('smith');
    // The control: the observation is the same in both, and the world is too. Only the recall differs.
    expect(entriesOf(corrected.log, 'observe')).toEqual(entriesOf(kept.log, 'observe'));
    expect(corrected.experience('guard').reports).toEqual(kept.experience('guard').reports);
    expect(corrected.state.entities).toEqual(kept.state.entities);
    expect(entriesOf(corrected.log, 'memory')).toHaveLength(1);
    expect(entriesOf(kept.log, 'memory')).toHaveLength(0);
    // A later change of owner does not update a memory, and a correction does not edit the past.
    expect(source.match.experience('guard').recall.identification[0].fields.owner).toBe('smith');
    // Each branch replays from its own choices, with no behavior set.
    for (const match of [corrected, kept]) {
      const again = replay(registry, source.scenario, match.log);
      expect(again.log).toEqual(match.log);
      expect(again.state.experience).toEqual(match.state.experience);
      expect(again.experience('guard')).toEqual(match.experience('guard'));
    }
    expect(replay(registry, source.scenario, corrected.log).experience('guard')).not.toEqual(kept.experience('guard'));
  });

  it('shares nothing between the branches: correcting one leaves a branch taken later as it was', () => {
    const source = theft({ sold: true });
    const first = branch(source, 'correct');
    const second = branch(source, 'wait');
    const third = branch(source, 'correct');
    expect(first.log).toEqual(third.log);
    expect(second.experience('guard').recall.identification[0].fields.owner).toBe('smith');
    expect(first.log).not.toEqual(second.log);
  });
});
