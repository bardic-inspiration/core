// Public globals: a fact of the match that every agent knows, read by offers and scores as `game.<name>`.

import { describe, expect, it } from 'vitest';
import {
  bindSeats, compile as compileRuleset, compileBehaviors, loadScenario, Match, replay, type Behaviors, type Registry, type Scenario,
} from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { standardKit } from '../src/kit.ts';
import { requestPrecedents, scoreRequest } from '../src/runtime/request.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { formOffers, loadScenario as loadShipped, refusal, refusalInEveryForm } from './helpers.ts';

/** Two players take turns: `lead` names a suit when none is led, `follow` plays on it, `peek` writes a private global. */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 4,
    ruleset: { id: 'pg', version: '1.0.0' },
    globals: {
      led: { type: 'int', default: -1, public: true },
      deck: { type: 'list<int>', default: [], visible: false },
      limit: { type: 'int', default: 3, public: true },
      quiet: { type: 'int', default: 0, public: false },
      top: { type: 'list<piece>', default: [], public: true },
      plain: 'int',
    },
    kinds: {
      player: { public: true, agent: { seat: 'owner' }, fields: { owner: { type: 'seat', public: true } } },
      piece: {
        public: true,
        fields: { weight: { type: 'int', default: 2, public: true } },
        derived: {
          fits: { type: 'bool', value: 'self.weight <= game.limit' },
          fitsAgain: { type: 'bool', value: 'self.fits' },
          stacked: { type: 'bool', value: 'game.deck.size() > 0' },
        },
      },
      ghost: {},
    },
    intents: {
      lead: {
        actor: 'player',
        params: { suit: { type: 'int', in: 'range(game.limit)' } },
        gate: 'game.led < 0',
        effects: [{ set: { 'game.led': 'suit', 'game.top': 'all.piece' } }],
      },
      follow: { actor: 'player', gate: 'game.led >= 0', effects: [{ set: { 'game.led': '-1' } }] },
      peek: { actor: 'player', effects: [{ set: { 'game.quiet': 'game.quiet + 1' } }] },
    },
    flow: [{ while: 'true', do: [{ each: 'p', in: 'all.player', do: [{ prompt: { agent: 'p', offer: ['lead', 'follow', 'peek'] } }] }] }],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change) });
const load = (registry: Registry, game: Record<string, unknown> = {}): Scenario => loadScenario(registry, {
  format: 4, scenario: { id: 'pair' }, ruleset: { id: 'pg', version: '1.0.0' }, seats: { a: {}, b: {} },
  game: { plain: 7, ...game },
  entities: [{ kind: 'player', fields: { owner: 'a' } }, { kind: 'player', fields: { owner: 'b' } }, { kind: 'piece' }],
});
const play = (registry = compile(), game?: Record<string, unknown>): Match => new Match(registry, load(registry, game), 'seed');
const intents = (match: Match): string[] => match.advance()!.options.map((option) => option.intent);

const behaviors = (registry: Registry, doc: Record<string, unknown>): Behaviors => compileBehaviors(registry, {
  format: 4, behaviorSet: { id: 'b' }, ruleset: { id: 'pg', version: '1.0.0' }, ...doc,
});

describe('declaring a public global', () => {
  it('says in the compiled registry which globals are public, and leaves the rest private', () => {
    expect([...compile().globals].map(([name, spec]) => `${name}:${spec.public}`))
      .toEqual(['led:true', 'deck:false', 'limit:true', 'quiet:false', 'top:true', 'plain:false']);
  });

  it('refuses one that also says visible (INV-2)', () => {
    for (const visible of [true, false, 'viewer.owner == "a"']) {
      expect(refusal(() => compile((d) => { d.globals.led.visible = visible; }))).toMatch(/globals\.led\.public: global "led" cannot be public and also say visible/);
    }
  });

  it('refuses one whose type names a private kind, at any depth (INV-2)', () => {
    for (const type of ['ghost', 'list<ghost>', 'map<string, ghost>', 'list<map<string, list<ghost>>>']) {
      expect(refusal(() => compile((d) => { d.globals.haunt = { type, public: true }; })), type)
        .toMatch(/globals\.haunt\.public: global "haunt" cannot be public: its type names the private kind "ghost"/);
      expect(refusal(() => compile((d) => { d.globals.haunt = { type }; })), type).toBe('');
    }
  });

  it('refuses a `public` that is not a boolean (INV-2)', () => {
    expect(refusal(() => compile((d) => { d.globals.led.public = 'yes'; }))).toMatch(/globals.*led.*public/);
  });
});

describe('what an offer reads of the globals', () => {
  const refused = (gate: string): string => refusalInEveryForm((form) => compile((d) => { d.intents.peek.gate = gate; formOffers(d, form); }));

  it('reads a public one by name, in each expression of evidence scope, with its declared type', () => {
    for (const gate of [
      'game.led + 1 > 0', "game['led'] < 0", 'game.top.exists(p, p.weight > 1)', 'has(game.led)', '[game].exists(g, g.led < 0)', 'cel.bind(g, game, g.led < 0)',
      'all.piece.exists(p, p.fits && p.fitsAgain)',
    ]) expect(refused(gate), gate).toBe('');
    expect(refused("game.led == 'spades'")).toMatch(/no such overload/);
    expect(refused('game.top.exists(p, p.nothing)')).toMatch(/No such key: nothing/);
    expect(refusal(() => compile((d) => {
      d.intents.bid = { actor: 'player', params: { floor: 'int', n: { type: 'int', range: { min: 'game.led', max: 'game.limit', step: 'game.limit' } } }, effects: [] };
      Object.assign(d.flow[0].do[0].do[0].prompt, { offer: ['bid'], with: { floor: 'game.limit' } });
    }))).toBe('');
  });

  it('refuses a private one, naming it (INV-2)', () => {
    for (const gate of ['game.quiet > 0', "game['quiet'] > 0", 'has(game.quiet)', '[game].exists(g, g.quiet > 0)', 'cel.bind(g, game, g.quiet > 0)', 'all.piece.exists(p, game.quiet > 0)']) {
      expect(refused(gate), gate).toMatch(/intents\.peek\.gate\.0: the global "quiet" is private: an agent cannot read it/);
    }
    expect(refused('game.deck.size() > 0')).toMatch(/the global "deck" is private/);
    expect(refused('game.nothing > 0')).toMatch(/No such key: nothing/);
    expect(refusal(() => compile((d) => { d.intents.peek.params = { n: 'int' }; Object.assign(d.flow[0].do[0].do[0].prompt, { with: { n: 'game.quiet' } }); })))
      .toMatch(/prompt\.with\.n: the global "quiet" is private/);
  });

  it('refuses a private one, naming it, where the ruleset declares no public one (INV-2)', () => {
    expect(refusal(() => compile((d) => {
      for (const spec of Object.values<any>(d.globals)) if (typeof spec !== 'string') delete spec.public;
      d.intents = { peek: { actor: 'player', gate: 'game.quiet > 0', effects: [] } };
      d.flow = [];
    }))).toMatch(/intents\.peek\.gate\.0: "game" is outside the agent's evidence.*game\.quiet/);
  });

  it('refuses one that is computed, not named, and `game` held where its type is lost (INV-2)', () => {
    expect(refused("game['l' + 'ed'] == 1")).toMatch(/a global must be named/);
    for (const gate of ['dyn(game).led == 1', 'dyn(game).quiet == 1', '[dyn(game)].exists(g, g.quiet == 1)', '(true ? game : dyn(1)).quiet == 1', 'cel.bind(g, dyn(game), g.quiet == 1)', "{'a': dyn(game)}['a'].quiet == 1"]) {
      expect(refused(gate), gate).toMatch(/a global must be named, and here its type is lost/);
    }
  });

  it('refuses a derived value that reads a private one (INV-2)', () => {
    expect(refused('all.piece.exists(p, p.stacked)')).toMatch(/the derived value piece\.stacked cannot be read: the global "deck" is private/);
  });

  it('leaves the rules reading and writing every global', () => {
    const match = play();
    match.advance();
    match.choose({ intent: 'peek' });
    match.advance();
    expect(match.state.game.quiet).toBe(1);
  });
});

describe('what a score reads of the globals', () => {
  it('reads a public one in every expression of a behavior set, and no private one (INV-2)', () => {
    const registry = compile((d) => { d.intents.bid = { actor: 'player', params: { n: { type: 'int', range: { min: '0', max: '9' } } }, effects: [] }; });
    const set = (read: string) => ({
      helpers: { high: { type: 'int', value: read } },
      considerations: { push: { input: read, curve: { kind: 'linear', slope: 1, offset: 0 } } },
      behaviors: { eager: {
        intents: { lead: { terms: [{ use: 'push', weight: read }] }, follow: read, peek: 'high()' },
        chooseParam: { bid: { n: read } },
        goals: [{ name: 'g', when: `${read} > 0`, scale: { lead: 2 } }],
      } },
    });
    expect(refusal(() => behaviors(registry, set('game.limit')))).toBe('');
    const message = refusal(() => behaviors(registry, set('game.quiet')));
    for (const at of ['helpers.high.value', 'considerations.push.input', 'intents.lead.terms.0.weight', 'intents.follow', 'chooseParam.bid.n', 'goals.0.when']) {
      expect(message).toMatch(new RegExp(`${at.replaceAll('.', '\\.')}: the global "quiet" is private`));
    }
  });

  it('works out the same scores from the request alone as the engine does', () => {
    const registry = compile();
    const set = behaviors(registry, { behaviors: { eager: { scores: { lead: 'suit * game.limit', follow: 'game.led + 10', peek: 'game.top.map(p, p.weight).sum()' } } } });
    const eager = set.byName.get('eager')!;
    const match = play(registry);
    const scored = (want: number[]) => {
      const decision = match.advance()!;
      expect(scoreRequest(eager, match.request())).toEqual(want);
      expect(match.scores(eager, decision.seat, decision.options, decision.agent)).toEqual(want);
    };
    scored([0, 3, 6, 0]);
    match.choose({ intent: 'lead', params: { suit: 2 } });
    scored([12, 2]);
    match.step(bindSeats(load(registry), set, { a: 'eager', b: 'eager' }));
    expect(match.log.filter((entry) => entry.t === 'intent').at(-1)).toMatchObject({ intent: 'follow' });
  });
});

describe('writing a global', () => {
  it('discloses a public one to every agent at that write, with no observe, live and replayed', () => {
    const registry = compile();
    const match = play(registry);
    expect(intents(match)).toEqual(['lead', 'lead', 'lead', 'peek']);
    match.submit(1);
    expect(intents(match)).toEqual(['follow', 'peek']);
    expect(match.request().game).toMatchObject({ led: 1 });
    expect(match.log.some((entry) => entry.t === 'observe')).toBe(false);
    expect(match.log.filter((entry) => entry.t === 'global' && entry.field === 'led')).toHaveLength(2);
    match.choose({ intent: 'peek' });
    // The agent that led is told as the other is, at its own next decision.
    expect(intents(match)).toEqual(['follow', 'peek']);

    const again = replay(registry, load(registry), match.log);
    expect(again.advance()!.options).toEqual(match.advance()!.options);
    expect(again.request().game).toEqual(match.request().game);
    expect(again.log).toEqual(match.log);
  });

  it('changes nothing an agent is given when it is private', () => {
    const registry = compile();
    const runs = [0, 5].map((quiet) => play(registry, { quiet, deck: Array(quiet).fill(1) }));
    expect(runs[0].state.game).not.toEqual(runs[1].state.game);
    const captured = runs.map((match) => [0, 1, 2].map(() => {
      match.advance();
      const decision = captureDecision(match);
      match.choose({ intent: 'peek' });
      return decision;
    }));
    expect(firstDifference(captured[0], captured[1])).toBeNull();
    // The control: a public one is caught at once.
    const told = [3, 4].map((limit) => { const match = play(registry, { limit }); match.advance(); return [captureDecision(match)]; });
    expect(firstDifference(told[0], told[1])).toMatchObject({ index: 0, path: ['request', 'game', 'limit'], left: 3, right: 4 });
  });

  it('knows the value a scenario gives from the start', () => {
    expect(intents(play(compile(), { led: 2 }))).toEqual(['follow', 'peek']);
    expect(intents(play(compile(), { limit: 1 }))).toEqual(['lead', 'peek']);
  });
});

describe('what a driver is given', () => {
  it('holds every public global in the order declared, an entity as its id, and mentions no private one', () => {
    const match = play();
    match.advance();
    match.submit(0);
    match.advance();
    const request = match.request();
    expect(JSON.stringify(request.game)).toBe('{"led":0,"limit":3,"top":["piece#1"]}');
    const said = JSON.stringify(request);
    for (const name of ['deck', 'quiet', 'plain']) expect(said).not.toContain(name);
  });

  it('is immutable', () => {
    const match = play();
    match.advance();
    const { game } = match.request() as { game: any };
    expect(() => { game.led = 4; }).toThrow(TypeError);
    expect(() => { game.top.push('piece#9'); }).toThrow(TypeError);
  });

  it('has no such key when the ruleset declares no public global', () => {
    const registry = compile((d) => {
      for (const spec of Object.values<any>(d.globals)) if (typeof spec !== 'string') delete spec.public;
      Object.assign(d.intents.lead, { params: {}, gate: 'true', effects: [] });
      delete d.intents.follow.gate;
      delete d.kinds.piece.derived;
    });
    const match = play(registry);
    match.advance();
    expect(Object.keys(match.request())).toEqual(['reports', 'recall', 'entities', 'actor', 'options', 'pick']);
  });
});

describe("hold 'em's precedents, aged by a public global", () => {
  const holdem = (): Registry => {
    const doc = readYaml('rulesets/holdem/ruleset.yaml') as any;
    doc.uses = [...(doc.uses ?? []), { pattern: 'witness', with: { kind: 'player', report: 'acted', intent: 'deed' } }];
    doc.enums.deed = ['fold', 'call', 'raise'];
    doc.globals.hand.public = true;
    // The intents told of are the betting round's, so the telling goes into the pattern, ahead of what each does.
    const kit = structuredClone(standardKit) as any;
    for (const intent of doc.enums.deed) {
      kit.patterns.bettingRound.emits.intents[intent].effects.unshift({ each: 'watcher', in: 'all.player.filter(p, p.id != actor.id)', do: [
        { call: 'actedTo', with: { to: 'watcher', who: 'actor.id', did: `'${intent}'`, at: 'game.hand' } },
      ] });
    }
    return compileRuleset({ kit, base: doc });
  };

  it('compiles, and reads each action as old as the hands dealt since', () => {
    const registry = holdem();
    const set = compileBehaviors(registry, {
      format: 4, behaviorSet: { id: 'reader' }, ruleset: { id: 'holdem', version: registry.version },
      precedents: { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: 'r.fields.did', age: 'game.hand - r.fields.at' },
      actors: [{ each: 'p', in: 'all.player', key: 'p.id', kind: "'player'" }],
      behaviors: { reader: { scores: { fold: 1 }, memory: { decay: { kind: 'linear', halfLife: 1 } } } },
    });
    const match = new Match(registry, loadShipped(registry, readYaml('rulesets/holdem/scenarios/four-handed.yaml')), 1);
    while (match.advance() && Number(match.state.game.hand) < 3) match.submit(0);
    const read = requestPrecedents(set.byName.get('reader')!, match.request());
    expect(read.length).toBeGreaterThan(0);
    expect(new Set(read.map((precedent) => precedent.age))).toEqual(new Set([1, 2]));
    expect(read.every((precedent) => precedent.kind === 'player' && precedent.weight === Math.max(0, 1 - precedent.age / 2))).toBe(true);
  });
});
