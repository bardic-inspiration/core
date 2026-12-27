// What `done` ends: the nearest prompt that repeats, whatever other prompt is still open between them.

import { describe, expect, it } from 'vitest';
import { fork, loadScenario, Match, replay, RuleError, type Registry } from '../src/index.ts';
import { choose, compileWith, refusal } from './helpers.ts';

/** One unit at a repeating prompt. `last` asks again from inside, and stops the turn where nothing is legal. */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'stop', version: '1.0.0' },
    globals: { got: { type: 'int', default: 0 }, after: { type: 'int', default: 0 } },
    kinds: { unit: { agent: { seat: 'owner' }, fields: { owner: 'seat' } } },
    intents: {
      never: { actor: 'unit', gate: 'false', returns: { n: 'int' }, effects: [{ let: { n: '1' } }] },
      take: { actor: 'unit', returns: { n: 'int' }, effects: [{ let: { n: '7' } }] },
      stop: { actor: 'unit', effects: [{ done: true }] },
      last: { actor: 'unit', effects: [{ prompt: { agent: 'actor', offer: ['never'], ifNone: [{ done: true }] } }] },
      lastWithDefault: {
        actor: 'unit',
        effects: [
          { prompt: { agent: 'actor', offer: ['never'], as: { n: 'n' }, default: { n: '5' }, ifNone: [{ done: true }] } },
          { set: { 'game.got': 'n' } },
        ],
      },
    },
    flow: [
      { prompt: { agent: 'all.unit[0]', offer: ['last', 'lastWithDefault', 'stop'], repeat: true } },
      { set: { 'game.after': 'game.after + 1' } },
    ],
  };
  change(doc);
  return doc;
};
const scenarioDoc = {
  format: 4, scenario: { id: 'one' }, ruleset: { id: 'stop', version: '1.0.0' }, seats: { a: {}, ref: { referee: true } },
  entities: [{ id: 'u1', kind: 'unit', fields: { owner: 'a' } }],
  end: [{ when: 'false', outcome: { result: "'never'" } }],
};
const start = (change?: (doc: any) => void): { match: Match; registry: Registry } => {
  const registry = compileWith(ruleset(change));
  return { registry, match: new Match(registry, loadScenario(registry, scenarioDoc), 'seed') };
};

describe('done', () => {
  it.each([['last', 0], ['lastWithDefault', 5]])('ends the repeating prompt from the ifNone of one that does not repeat: %s', (intent, got) => {
    const { match } = start();
    choose(match, 'a', intent);
    expect(match.advance()).toBeNull();
    expect(match.state.game).toEqual({ got, after: 1 });
  });

  it('skips a prompt that chose the intent it is in, once, and lets that intent and the one around it finish', () => {
    const { match } = start((doc) => {
      doc.intents.ask = {
        actor: 'unit',
        effects: [{ prompt: { agent: 'actor', offer: ['stop', 'take'], as: { n: 'n' }, default: { n: '3' } } }, { set: { 'game.got': 'n' } }],
      };
      doc.flow[0].prompt.offer.push('ask');
    });
    choose(match, 'a', 'ask');
    choose(match, 'a', 'take');
    expect(match.advance()!.options.map((option) => option.intent)).toEqual(['last', 'lastWithDefault', 'stop', 'ask']);
    choose(match, 'a', 'ask');
    choose(match, 'a', 'stop');
    expect(match.advance()).toBeNull();
    expect(match.state.game).toEqual({ got: 3, after: 1 });
  });

  it('ends the inner of two repeating prompts and leaves the outer', () => {
    const { match } = start((doc) => {
      doc.intents.dig = { actor: 'unit', effects: [{ prompt: { agent: 'actor', offer: ['last', 'lastWithDefault'], repeat: true } }] };
      doc.flow[0].prompt.offer = ['dig', 'stop'];
    });
    choose(match, 'a', 'dig');
    choose(match, 'a', 'lastWithDefault');
    expect(match.advance()!.options.map((option) => option.intent)).toEqual(['dig', 'stop']);
  });

  it('gives the same on a restore between the prompts, a fork and a replay', () => {
    const { match, registry } = start((doc) => {
      doc.intents.ask = { actor: 'unit', effects: [{ prompt: { agent: 'actor', offer: ['stop', 'take'] } }] };
      doc.flow[0].prompt.offer.push('ask');
    });
    choose(match, 'a', 'ask');
    match.advance();
    const at = match.log.length;
    const restored = Match.restore(registry, match.scenario, JSON.parse(JSON.stringify(match.snapshot())));
    const finish = (each: Match) => {
      choose(each, 'a', 'stop');
      expect(each.advance()).toBeNull();
      return each;
    };
    finish(match);
    expect(match.state.game.after).toBe(1);
    expect(finish(restored).log).toEqual(match.log);
    expect(finish(fork(registry, match.scenario, match.log, at)).log).toEqual(match.log);
    expect(replay(registry, match.scenario, match.log).state).toEqual(match.state);
  });
});

describe('done with no repeating prompt above it', () => {
  const once = { prompt: { agent: 'all.unit[0]', offer: ['stop'] } };
  const why = '"done" in intent "stop" has no repeat: true prompt above it when';

  it.each<[string, (doc: any) => void]>([
    ['the flow', (doc) => { doc.flow.push(once); }],
    ['a block of the flow', (doc) => { doc.flow.push({ if: 'true', then: [{ while: 'false', do: [once] }] }); }],
    ['a procedure the flow calls', (doc) => { doc.procedures = { ask: { do: [once] } }; doc.flow.push({ call: 'ask' }); }],
    ['a reaction to what the flow emits', (doc) => {
      doc.signals = { rung: {} };
      doc.reactions = [{ on: 'rung', do: [once] }];
      doc.flow.push({ emit: 'rung' });
    }],
    ['the ifNone of a repeating prompt', (doc) => { doc.flow[0].prompt.ifNone = [once]; }],
    ['an intent that is itself offered once', (doc) => {
      doc.intents.ask = { actor: 'unit', effects: [{ prompt: { agent: 'actor', offer: ['stop'] } }] };
      doc.flow.push({ prompt: { agent: 'all.unit[0]', offer: ['ask'] } });
    }],
  ])('is refused in an intent offered once by %s', (_where, change) => {
    const message = refusal(() => compileWith(ruleset(change)));
    expect(message).toContain('ruleset.intents.stop.effects.0');
    expect(message).toContain(why);
  });

  it('is refused in the procedure such an intent calls', () => {
    const message = refusal(() => compileWith(ruleset((doc) => {
      doc.procedures = { end: { do: [{ done: true }] } };
      doc.intents.stop.effects = [{ call: 'end' }];
      doc.flow.push(once);
    })));
    expect(message).toContain('ruleset.procedures.end.do.0');
  });

  it('is allowed in a reaction\'s prompt when only what a repeating prompt offers emits the signal', () => {
    const { match } = start((doc) => {
      doc.signals = { rung: {} };
      doc.reactions = [{ on: 'rung', do: [{ prompt: { agent: 'all.unit[0]', offer: ['stop'] } }] }];
      doc.intents.ring = { actor: 'unit', effects: [{ emit: 'rung' }] };
      doc.flow[0].prompt.offer.push('ring');
    });
    choose(match, 'a', 'ring');
    choose(match, 'a', 'stop');
    expect(match.advance()).toBeNull();
  });

  it('is an error that says so when a referee rules such an intent there', () => {
    const { match } = start((doc) => { doc.flow.unshift({ prompt: { agent: 'all.unit[0]', offer: ['take'] } }); });
    match.advance();
    match.adjudicate('ref', 'u1', 'stop', {});
    let error: unknown;
    try { match.advance(); } catch (thrown) { error = thrown; }
    expect(error).toBeInstanceOf(RuleError);
    expect(error).toMatchObject({ code: 'not-allowed', message: expect.stringContaining('intents.stop.effects.0: "done" has no repeat: true prompt above it to end') });
  });
});
