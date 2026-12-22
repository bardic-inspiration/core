// An option is permission to try (spec/game-ontology.md "An option is permission to try"). A wizard casts a charm
// across a whole match at a stranger who is a disguised dragon, and again at a humanoid who saves. The rules spend
// the slot and roll a die either way, and tell the wizard the same thing, so the wizard's requests are the same all
// the way to the end. The privileged log says which it was.

import { describe, expect, it } from 'vitest';
import { bindSeats, compile, compileBehaviors, loadScenario, Match, type GameEvent, type Registry } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

/**
 * A wizard with three slots and a stranger it was told of by key. A charm costs a slot and rolls a die for the target
 * whatever the target is. It works only on a humanoid that is neither immune nor warded. What it was in the end is
 * kept in `game.why`, which no agent reads, and the wizard is told only whether it worked.
 */
const ruleset = (): any => ({
  format: 4,
  ruleset: { id: 'charm', version: '1.0.0' },
  globals: { why: { type: 'list<string>', default: [] } },
  kinds: {
    wizard: { public: true, agent: { seat: 'owner' }, fields: { owner: { type: 'seat', public: true }, slots: { type: 'int', default: 3, public: true } } },
    stranger: { fields: { humanoid: { type: 'bool', default: true }, immune: { type: 'bool', default: false }, warded: { type: 'bool', default: false }, charmed: { type: 'bool', default: false } } },
  },
  reports: {
    contact: { subject: 'stranger', fields: { description: 'string' } },
    outcome: { fields: { text: 'string' } },
  },
  intents: {
    charm: {
      actor: 'wizard',
      gate: 'actor.slots > 0',
      params: { mark: { type: 'string', contact: 'contact' } },
      effects: [
        { set: { 'actor.slots': 'actor.slots - 1' } },
        // The same die is rolled for every target, so that the number of dice says nothing.
        { roll: { as: 'save', n: 1, d: 20 } },
        { let: { reason: "'gone'" } },
        {
          each: 'target', in: 'targets(mark)',
          do: [
            { let: { reason: "target.immune ? 'immune' : (!target.humanoid ? 'dragon' : (target.warded ? 'saved' : 'charmed'))" } },
            { if: "reason == 'charmed'", then: [{ set: { 'target.charmed': true } }] },
          ],
        },
        { set: { 'game.why': 'game.why + [reason]' } },
        { observe: { to: 'actor', report: 'outcome', key: "'last'", with: { text: "reason == 'charmed' ? 'charmed' : 'it slips away'" } } },
      ],
    },
    wait: { actor: 'wizard', effects: [] },
  },
  flow: [
    { let: { w: 'all.wizard[0]', s: 'all.stranger[0]' } },
    { observe: { to: 'w', report: 'contact', key: "'stranger'", subject: 's', with: { description: "'a traveller in a hood'" } } },
    { while: 'true', do: [{ prompt: { agent: 'w', offer: ['charm', 'wait'] } }] },
  ],
});

const behaviors = {
  format: 4, behaviorSet: { id: 'default' }, ruleset: { id: 'charm', version: '1.0.0' },
  behaviors: { caster: { scores: { charm: 5, wait: 1 } } },
};

const registry: Registry = compile({ kit: standardKit, base: ruleset(), extensions: [] });
const scenarioFor = (stranger: Record<string, unknown>) => loadScenario(registry, {
  format: 4, scenario: { id: 'duel' }, ruleset: { id: 'charm', version: '1.0.0' },
  seats: { wizard: { behavior: 'caster' } },
  entities: [{ id: 'w1', kind: 'wizard', fields: { owner: 'wizard' } }, { id: 's1', kind: 'stranger', fields: stranger }],
  // The match ends when the last slot is spent.
  end: [{ when: 'all.wizard.all(w, w.slots == 0)', outcome: { result: "'spent'" } }],
} as any);

/** A whole match, with every decision as its driver was given it and the scores of the behavior it plays. */
function match(stranger: Record<string, unknown>) {
  const scenario = scenarioFor(stranger);
  const set = compileBehaviors(registry, [behaviors as never]);
  const seats = bindSeats(scenario, set);
  const game = new Match(registry, scenario, 7);
  const seen: CapturedDecision[] = [];
  while (game.advance()) {
    seen.push(captureDecision(game, set.byName.get('caster')));
    game.step(seats);
  }
  return { game, seen };
}
/** What the privileged log says each cast turned out to be. */
const why = (log: GameEvent[]): unknown =>
  log.filter((entry): entry is Extract<GameEvent, { t: 'global' }> => entry.t === 'global' && entry.field === 'why').at(-1)?.value;

describe('a charm that cannot work', () => {
  const dragon = match({ humanoid: false });
  const saver = match({ warded: true });

  it('gives the wizard the same offer, cost, report and next request in a whole match', () => {
    // The privileged trace names the immunity and the save.
    expect(why(dragon.game.log)).toEqual(['dragon', 'dragon', 'dragon']);
    expect(why(saver.game.log)).toEqual(['saved', 'saved', 'saved']);
    // Three casts, each offered the same two options, and the match ends when the last slot is spent.
    expect(dragon.seen).toHaveLength(3);
    expect(dragon.seen[0].request.options).toEqual([{ intent: 'charm', params: { mark: 'stranger' } }, { intent: 'wait', params: {} }]);
    expect(dragon.game.state.ended).toEqual({ result: 'spent' });
    // Nothing the wizard is given differs: requests, scores, the cost in slots, the report and what follows it.
    expect(firstDifference(dragon.seen, saver.seen)).toBeNull();
    expect(dragon.seen.map((decision) => (decision.request.entities as any).wizard[0].fields.slots)).toEqual([3, 2, 1]);
    expect(dragon.seen[2].request.reports).toMatchObject({ outcome: [{ key: 'last', fields: { text: 'it slips away' } }] });
    // The same number of dice was rolled, and the same ones.
    const rolls = (log: GameEvent[]) => log.filter((entry) => entry.t === 'roll');
    expect(rolls(dragon.game.log)).toHaveLength(3);
    expect(rolls(dragon.game.log)).toEqual(rolls(saver.game.log));
    expect(dragon.game.experience('w1')).toEqual(saver.game.experience('w1'));
  });

  it('would differ at the first cast, were the rules to let a charm that works look the same', () => {
    // The control: a humanoid with no defence is charmed, and the wizard is told so at the first report.
    const charmed = match({});
    expect(why(charmed.game.log)).toEqual(['charmed', 'charmed', 'charmed']);
    const found = firstDifference(dragon.seen, charmed.seen);
    expect(found?.index).toBe(1);
    expect(found?.path.slice(0, 4)).toEqual(['request', 'recall', 'outcome', 0]);
  });
});
