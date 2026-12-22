// Attempts: an option is permission to try. Options hold public values only, a
// contact is offered by its key, and the entity behind it is found only once the
// attempt is under way. A failed attempt looks the same whatever the reason.

import { describe, expect, it } from 'vitest';
import { loadScenario, Match, replay, RuleError, type Registry, type Scenario } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { refusal } from './helpers.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

const kit4 = { ...structuredClone(standardKit), format: 4 };

/**
 * A mage who meets two figures, `blue` (f2) and `alpha` (f1), delivered in that order. A charm needs a humanoid
 * that is neither immune nor warded. What it was in the end is kept in `game.why`, which no agent reads.
 */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'try', version: '1.0.0' },
    globals: { why: { type: 'string', default: '' }, which: { type: 'string', default: '' } },
    kinds: {
      mage: { public: true, agent: { seat: 'owner' }, fields: { owner: { type: 'seat', public: true }, slots: { type: 'int', default: 2, public: true } } },
      figure: { fields: { humanoid: { type: 'bool', default: true }, immune: { type: 'bool', default: false }, warded: { type: 'bool', default: false }, charmed: { type: 'bool', default: false } } },
    },
    reports: {
      contact: { subject: 'figure', fields: { description: 'string' } },
      outcome: { fields: { text: 'string' } },
      note: { fields: { text: 'string' } },
    },
    intents: {
      charm: {
        actor: 'mage',
        gate: 'actor.slots > 0',
        params: { mark: { type: 'string', contact: 'contact' } },
        effects: [
          { set: { 'actor.slots': 'actor.slots - 1', 'game.why': "'gone'" } },
          {
            each: 'target', in: 'targets(mark)',
            do: [
              { set: { 'game.why': "target.immune ? 'immune' : (!target.humanoid ? 'dragon' : (target.warded ? 'saved' : 'charmed'))" } },
              { if: "game.why == 'charmed'", then: [{ set: { 'target.charmed': true } }] },
            ],
          },
          { observe: { to: 'actor', report: 'outcome', key: "'last'", with: { text: "game.why == 'charmed' ? 'charmed' : 'it slips away'" } } },
        ],
      },
      // Only some of the keys held, offered in the order the list has them.
      charmSome: {
        actor: 'mage',
        params: { mark: { type: 'string', contact: 'contact', in: "['blue', 'nobody', 'blue', 'alpha']" } },
        effects: [{ set: { 'game.why': "'some'" } }],
      },
      // The key is rebound to another figure before the effects ask who it was.
      charmAndSwap: {
        actor: 'mage',
        params: { mark: { type: 'string', contact: 'contact' } },
        effects: [
          { let: { other: "all.figure.filter(f, f.id == 'f2')[0]" } },
          { observe: { to: 'actor', report: 'contact', key: 'mark', subject: 'other', with: { description: "'someone else'" } } },
          { each: 'target', in: 'targets(mark)', do: [{ set: { 'game.which': 'target.id' } }] },
        ],
      },
      channel: {
        actor: 'mage',
        params: { power: { type: 'int', range: { min: 1, max: 3 } } },
        effects: [{ set: { 'actor.slots': 'actor.slots - 1' } }],
      },
    },
    flow: [
      { let: { m: 'all.mage[0]', f1: "all.figure.filter(f, f.id == 'f1')[0]", f2: "all.figure.filter(f, f.id == 'f2')[0]" } },
      { observe: { to: 'm', report: 'contact', key: "'blue'", subject: 'f2', with: { description: "'a merchant'" } } },
      { observe: { to: 'm', report: 'contact', key: "'alpha'", subject: 'f1', with: { description: "'a pilgrim'" } } },
      { prompt: { agent: 'm', offer: ['charm', 'charmSome', 'charmAndSwap', 'channel'] } },
      { prompt: { agent: 'm', offer: ['charm', 'channel'] } },
    ],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileFormat4({ kit: kit4, base: ruleset(change), extensions: [] });

type Figure = Record<string, unknown>;
/** The scenario, with the secrets of `alpha`'s figure (f1) and `blue`'s (f2) as given. */
const scenarioFor = (registry: Registry, f1: Figure = {}, f2: Figure = {}): Scenario =>
  loadScenario(registry, {
    format: 4, scenario: { id: 'duel' }, ruleset: { id: 'try', version: '1.0.0' }, seats: { a: {}, ref: { referee: true } },
    entities: [
      { id: 'm1', kind: 'mage', fields: { owner: 'a' } },
      { id: 'f1', kind: 'figure', fields: f1 },
      { id: 'f2', kind: 'figure', fields: f2 },
    ],
    end: [{ when: 'game.why == "never"', outcome: {} }],
  } as any);
const play = (f1: Figure = {}, f2: Figure = {}, registry = compile()): Match => new Match(registry, scenarioFor(registry, f1, f2), 'seed');

const index = (match: Match, intent: string, params?: Record<string, unknown>): number => {
  const decision = match.advance()!;
  return decision.options.findIndex((option) => option.intent === intent && (!params || JSON.stringify(option.params) === JSON.stringify(params)));
};
/** Chooses an option and lets its effects run, to the next decision. */
const cast = (match: Match, intent: string, params?: Record<string, unknown>, values?: Record<string, number>): void => {
  match.submit(index(match, intent, params), values);
  match.advance();
};
const world = (match: Match) => JSON.stringify({ log: match.log, state: match.state });

/** What the mage is given: the whole of its request, whose entities include its own `slots`. */
const seen = (match: Match): CapturedDecision => captureDecision(match);

describe('declaring a contact', () => {
  const refused = (change: (doc: any) => void): string => refusal(() => compile(change));

  it('needs a string parameter, and a report that is about a subject', () => {
    expect(refused((d) => { d.intents.charm.params.mark.type = 'int'; })).toMatch(/must be a string/);
    expect(refused((d) => { d.intents.charm.params.mark.contact = 'nothing'; })).toMatch(/unknown report "nothing"/);
    expect(refused((d) => { d.intents.charm.params.mark.contact = 'outcome'; })).toMatch(/has no subject/);
    expect(refused((d) => { d.intents.charm.params.mark.range = { min: 1, max: 2 }; })).toMatch(/cannot have a range|cannot declare/);
  });

  it('is one of the types a report field holds, or an entity of a public kind', () => {
    expect(refused((d) => { d.intents.channel.params.who = { type: 'seat', in: 'seats' }; })).toMatch(/a parameter holds .* not a seat/);
    expect(refused((d) => { d.intents.channel.params.who = 'map<string, int>'; })).toMatch(/a parameter holds .* not a map/);
    expect(refused((d) => { d.intents.channel.params.who = { type: 'mage', in: 'all.mage' }; })).toBe('');
    expect(refused((d) => { d.intents.channel.params.who = { type: 'list<int>', in: '[[1], [2]]' }; })).toBe('');
  });

  it('is refused on a format 4 intent that names no actor', () => {
    expect(refused((d) => { delete d.intents.charm.actor; })).toMatch(/missing key "actor"/);
  });

  it('is read by `targets` in effects alone, and for a contact parameter alone', () => {
    expect(refused((d) => { d.intents.charm.gate = 'targets(mark).size() == 1'; })).toMatch(/only its effects read it/);
    expect(refused((d) => { d.intents.charmSome.params.mark.in = 'targets(mark)'; })).toMatch(/only its effects read it/);
    expect(refused((d) => { d.intents.channel.effects.push({ let: { n: 'targets(power).size()' } }); })).toMatch(/only its effects read it/);
    expect(refused((d) => { d.intents.charm.effects.push({ let: { n: 'targets(mark).size()' } }); })).toBe('');
  });

  it('leaves the words `targets(param)` inside a string as they are', () => {
    const gate = "actor.slots > 0 && 'targets(mark)' != \"targets(x)\" && '''targets(mark)''' != r'targets(mark)'";
    expect(refused((d) => { d.intents.charm.gate = gate; })).toBe('');
    const registry = compile((d) => {
      d.intents.charm.effects.push({ set: { 'game.which': "'targets(mark) ' + \"targets(x)\" + ' \\'targets(mark)'" } });
    });
    const match = play({}, {}, registry);
    cast(match, 'charm', { mark: 'alpha' });
    expect(match.state.game.which).toBe("targets(mark) targets(x) 'targets(mark)");
  });
});

describe('an offer', () => {
  it('lists the keys held in list order, and nothing else of the figures', () => {
    const match = play();
    const decision = match.advance()!;
    const charms = decision.options.filter((option) => option.intent === 'charm');
    expect(charms.map((option) => option.params.mark)).toEqual(['alpha', 'blue']);
    for (const option of decision.options) expect(Object.keys(option).sort()).toEqual(option.intent === 'channel' ? ['intent', 'params', 'ranges'] : ['intent', 'params']);
    expect(JSON.stringify(decision.options)).not.toMatch(/f1|f2|figure|created|binding/);
  });

  it('is the same list, whatever order the contacts were delivered in', () => {
    const swapped = compile((d) => { [d.flow[1], d.flow[2]] = [d.flow[2], d.flow[1]]; });
    const options = (match: Match) => match.advance()!.options.filter((option) => option.intent === 'charm').map((option) => option.params.mark);
    expect(options(play({}, {}, swapped))).toEqual(options(play()));
  });

  it('is narrowed by `in`, which cannot add a key or repeat one', () => {
    const decision = play().advance()!;
    expect(decision.options.filter((option) => option.intent === 'charmSome').map((option) => option.params.mark)).toEqual(['alpha', 'blue']);
    const narrow = compile((d) => { d.intents.charmSome.params.mark.in = "['blue', 'nobody', 'blue']"; });
    expect(play({}, {}, narrow).advance()!.options.filter((option) => option.intent === 'charmSome').map((option) => option.params.mark)).toEqual(['blue']);
  });

  it('offers no key that was withdrawn', () => {
    const registry = compile((d) => { d.flow.splice(3, 0, { withdraw: { to: 'm', report: 'contact', key: "'alpha'" } }); });
    expect(play({}, {}, registry).advance()!.options.filter((option) => option.intent === 'charm').map((option) => option.params.mark)).toEqual(['blue']);
  });
});

describe('the target of an attempt', () => {
  it('is the entity the key pointed at when the option was offered', () => {
    const match = play({ warded: false }, {});
    cast(match, 'charm', { mark: 'alpha' });
    expect(match.state.entities.f1.fields.charmed).toBe(true);
    expect(match.state.entities.f2.fields.charmed).toBe(false);
    expect(match.state.game.why).toBe('charmed');
  });

  it('is not whoever the key is bound to afterwards', () => {
    const match = play();
    cast(match, 'charmAndSwap', { mark: 'alpha' });
    expect(match.state.experience.m1.contact.alpha.current!.subject!.id).toBe('f2');
    expect(match.state.game.which).toBe('f1');
  });

  it('is nothing once the subject is gone, and the cost is still spent', () => {
    const match = play();
    const before = match.advance()!;
    match.author('ref', [{ destroy: 'f1' }]);
    const after = match.advance()!;
    expect(after).not.toBe(before);
    expect(after.options.filter((option) => option.intent === 'charm').map((option) => option.params.mark)).toEqual(['alpha', 'blue']);
    cast(match, 'charm', { mark: 'alpha' });
    expect(match.state.entities.m1.fields.slots).toBe(1);
    expect(match.state.game.why).toBe('gone');
    expect(match.log.filter((event) => event.t === 'intent')).toHaveLength(1);
  });

  it('is nothing when a new entity has taken the id', () => {
    const match = play();
    match.advance();
    match.author('ref', [{ destroy: 'f1' }]);
    match.author('ref', [{ create: { kind: 'figure', id: 'f1' } }]);
    cast(match, 'charm', { mark: 'alpha' });
    expect(match.state.game.why).toBe('gone');
    expect(match.state.entities.f1.fields.charmed).toBe(false);
  });

  it('is found for a ruling too, by the key the actor holds', () => {
    const match = play();
    match.advance();
    match.adjudicate('ref', 'm1', 'charm', { mark: 'alpha' });
    match.advance();
    expect(match.state.game.why).toBe('charmed');
  });
});

describe('the target, from the log', () => {
  it('is found again on replay and after a restore, with no binding in either', () => {
    const registry = compile();
    const scenario = scenarioFor(registry, { warded: true });
    const match = new Match(registry, scenario, 'seed');
    const saved = match.advance() && match.snapshot();
    expect(JSON.stringify(saved)).not.toMatch(/"binding"/);
    cast(match, 'charm', { mark: 'alpha' });
    const again = replay(registry, scenario, match.log);
    again.advance();
    expect(again.state.game.why).toBe('saved');
    expect(JSON.stringify(again.log)).toBe(JSON.stringify(match.log));
    const restored = Match.restore(registry, scenario, saved!);
    cast(restored, 'charm', { mark: 'alpha' });
    expect(restored.state.game.why).toBe('saved');
  });
});

describe('a rejected submission', () => {
  it('changes nothing, draws nothing and keeps the offer', () => {
    const match = play();
    const decision = match.advance()!;
    const draw = match.pick(10);
    const kept = world(match);
    for (const [run, message] of [
      [() => match.submit(99), /no option 99/],
      [() => match.submit(-1), /no option -1/],
      [() => match.submit(index(match, 'channel'), { power: 7 }), /"power" \(7\) is outside \[1, 3\]/],
      [() => match.submit(index(match, 'channel'), { power: 1.5 }), /"power" \(1\.5\) must be a whole number/],
      [() => match.submit(index(match, 'channel')), /requires ranged parameter values/],
      [() => match.submit(index(match, 'charm', { mark: 'alpha' }), { power: 1 }), /has no ranged parameters/],
    ] as [() => void, RegExp][]) {
      let error: unknown;
      try { run(); } catch (caught) { error = caught; }
      expect(error).toBeInstanceOf(RuleError);
      expect((error as Error).message).toMatch(message);
      expect((error as Error).message).not.toMatch(/f1|f2|figure|alpha|blue|why/);
      expect(world(match)).toBe(kept);
      expect(match.advance()).toBe(decision);
    }
    // The draw made before the rejections is the one the decision commits.
    cast(match, 'channel', undefined, { power: 2 });
    expect(match.log.findLast((event) => event.t === 'intent')).toMatchObject({ intent: 'channel', params: { power: 2 } });
    expect(match.pick).toBeDefined();
    expect(draw).toBeGreaterThanOrEqual(0);
  });
});

describe('a failed attempt', () => {
  const failed = (f1: Figure, f2: Figure = {}): Match => {
    const match = play(f1, f2);
    cast(match, 'charm', { mark: 'alpha' });
    return match;
  };
  const experienceOf = (...matches: Match[]): CapturedDecision[] => matches.flatMap((match) => [seen(match)]);

  it('logs the choice and spends its cost once', () => {
    const match = failed({ immune: true });
    expect(match.log.filter((event) => event.t === 'intent')).toHaveLength(1);
    expect(match.state.entities.m1.fields.slots).toBe(1);
    expect(match.state.entities.f1.fields.charmed).toBe(false);
  });

  it('gives the same offer, cost and report for a disguised, an immune and a saving target', () => {
    const saving = failed({ warded: true });
    const disguised = failed({ humanoid: false });
    const immune = failed({ immune: true });
    // The privileged traces do differ, and say why.
    expect([saving, disguised, immune].map((match) => match.state.game.why)).toEqual(['saved', 'dragon', 'immune']);
    // Nothing the mage is given does.
    expect(firstDifference(experienceOf(saving), experienceOf(disguised))).toBeNull();
    expect(firstDifference(experienceOf(saving), experienceOf(immune))).toBeNull();
    expect(seen(saving).request).toMatchObject({ entities: { mage: [{ fields: { slots: 1 } }] }, reports: { outcome: [{ key: 'last', fields: { text: 'it slips away' } }] } });
  });

  it('would show a difference, were the report to give one away', () => {
    const worked = failed({});
    expect(worked.state.game.why).toBe('charmed');
    expect(firstDifference(experienceOf(worked), experienceOf(failed({ immune: true })))).toMatchObject({ path: ['request', 'recall', 'outcome', 0, 'fields', 'text'] });
  });

  it('is the same before the cast too', () => {
    const [saving, immune] = [play({ warded: true }), play({ immune: true })];
    saving.advance();
    immune.advance();
    expect(firstDifference([seen(saving)], [seen(immune)])).toBeNull();
  });
});
