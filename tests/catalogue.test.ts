// A public kind of shared content is a catalogue: anyone who hears of an entry knows what it is, and which entries a
// match holds is told to nobody (INV-6). Most tests are paired runs (docs/testing.md "Paired runs").

import { describe, expect, it } from 'vitest';
import {
  compile as compileRuleset, compileBehaviors, loadScenario, Match, type BehaviorSpec, type Registry,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { publicEntities, publicGlobals, scoreRequest } from '../src/runtime/request.ts';
import { toldEntries } from '../src/runtime/told.ts';
import { captureDecision, firstDifference } from './experience.ts';

/**
 * Two fighters, each told of the blades it carries. A blade is a catalogue kind: `twin` is a public field that names
 * another, `forms` links one to those it can become, `base` is text, and `secret` a private field. A stall is a public
 * kind of the ordinary sort.
 */
const ruleset = (change: (doc: any) => void = () => {}): any => {
  const doc: any = {
    format: 5,
    ruleset: { id: 'blades', version: '1.0.0' },
    enums: { mood: ['calm', 'saber'] },
    globals: { prize: { type: 'string', default: '', public: true }, hoard: { type: 'string', default: '' } },
    kinds: {
      fighter: { agent: { seat: 'owner' }, fields: { owner: 'seat', mood: { type: 'mood', default: 'calm' } } },
      blade: {
        content: 'shared', public: true,
        fields: {
          edge: { type: 'int', default: 1, public: true },
          base: { type: 'string', default: '', public: true },
          twin: { type: 'list<blade>', default: [], public: true },
          secret: { type: 'int', default: 0 },
        },
        derived: { rivals: { type: 'int', value: 'all.blade.filter(b, b.edge >= self.edge).size()' } },
      },
      stall: { public: true, fields: { sells: { type: 'string', default: '', public: true } } },
    },
    relations: {
      carries: { from: 'fighter', to: 'blade', inverse: 'carriers' },
      forms: { from: 'blade', to: 'blade', inverse: 'formOf' },
    },
    reports: {
      mine: { fields: { blades: 'list<string>', mood: 'mood' } },
      heard: { fields: { of: 'list<string>' } },
    },
    procedures: {
      tell: {
        params: { who: 'fighter' },
        do: [{ observe: { to: 'who', report: 'mine', key: "'mine'", with: { blades: 'who.carries.map(b, b.id)', mood: 'who.mood' } } }],
      },
    },
    intents: {
      wait: { actor: 'fighter', effects: [] },
      swing: {
        actor: 'fighter',
        params: { blade: { type: 'blade', in: "all.blade.filter(b, reports.mine.exists(m, b.id in m.fields.blades))" } },
        effects: [],
      },
      bow: { actor: 'fighter', effects: [{ forget: { to: 'actor', report: 'mine' } }, { withdraw: { to: 'actor', report: 'mine' } }] },
      show: {
        actor: 'fighter',
        effects: [{ each: 'other', in: 'all.fighter.filter(f, f != actor)', do: [
          { observe: { to: 'other', report: 'heard', key: "'seen'", with: { of: '[actor.carries[0].id]' } } },
        ] }],
      },
    },
    flow: [
      { each: 'f', in: 'all.fighter', do: [{ call: 'tell', with: { who: 'f' } }] },
      { while: 'true', do: [{ each: 'f', in: 'all.fighter', do: [{ prompt: { agent: 'f', offer: ['wait', 'swing', 'bow', 'show'] } }] }] },
    ],
  };
  change(doc);
  return doc;
};
const compile = (change?: (doc: any) => void): Registry => compileRuleset({ kit: standardKit, base: ruleset(change), extensions: [] });

const BLADES: Record<string, any> = {
  knife: { base: 'saber' },
  saber: { edge: 3, secret: 7 },
  cane: { twin: ['needle'] },
  needle: { edge: 2 },
  wolf: { edge: 5 },
};
/** `a` carries `mine` and `b` carries `theirs`. The match holds only what somebody carries, and what that names. */
const match = (registry: Registry, mine: string[], theirs: string[], more: any = {}): Match => {
  const { entities = [], links = [], hold = [], mood, ...rest } = more;
  const held = new Set([...mine, ...theirs, ...hold]);
  for (const id of held) for (const twin of BLADES[id].twin ?? []) held.add(twin);
  const blades = Object.keys(BLADES).filter((id) => held.has(id)).sort((x, y) => (BLADES[x].twin ? 1 : 0) - (BLADES[y].twin ? 1 : 0));
  return new Match(registry, loadScenario(registry, {
    format: 5, scenario: { id: 'duel' }, ruleset: { id: 'blades', version: '1.0.0' }, seats: { a: {}, b: {}, ref: { referee: true } },
    entities: [
      ...blades.map((id) => ({ id, kind: 'blade', fields: BLADES[id] })),
      { id: 'a', kind: 'fighter', fields: { owner: 'a', ...(mood && { mood }) } },
      { id: 'b', kind: 'fighter', fields: { owner: 'b' } },
      ...entities,
    ],
    links: [
      ...mine.map((to) => ({ rel: 'carries', from: 'a', to })), ...theirs.map((to) => ({ rel: 'carries', from: 'b', to })), ...links,
    ],
    end: [{ when: 'false', outcome: {} }],
    ...rest,
  } as any), 'seed');
};
const start = (...given: Parameters<typeof match>): Match => {
  const played = match(...given);
  played.advance();
  return played;
};
const blades = (played: Match): string[] => { played.advance(); return played.request().entities.blade.map(({ id }) => id); };
const does = (played: Match, intent: string): Match => { played.advance(); played.choose({ intent }); played.advance(); return played; };

const behavior = (registry: Registry, set: any): BehaviorSpec =>
  compileBehaviors(registry, { format: 5, behaviorSet: { id: 'test' }, ruleset: { id: 'blades', version: '1.0.0' }, ...set }).byName.get('one')!;
/** Reads the catalogue every way that evidence scope has: the list, a helper over it, and a derived value that walks it. */
const NOSY = {
  helpers: { sharpest: { params: {}, type: 'int', value: 'all.blade.map(b, b.edge).sum()' } },
  behaviors: {
    one: { intents: { wait: 'all.blade.size()', swing: 'blade.rivals', bow: 'sharpest()', show: "all.blade.exists(b, b.id == 'wolf') ? 1 : 0" } },
  },
};

describe('a match that holds what an unseen enemy carries', () => {
  const registry = compile();
  const nosy = behavior(registry, NOSY);
  const all = (played: Match) => {
    const decision = captureDecision(played, nosy);
    return {
      ...decision,
      asked: scoreRequest(nosy, played.request()),
      view: played.view('a').entities, links: played.view('a').links, agentView: played.agentView('a').entities, agentLinks: played.agentView('a').links,
      choice: played.explainChoice(nosy), why: played.explain(),
    };
  };

  it('gives the same request, scores, views and explanations whatever that is', () => {
    const bare = all(start(registry, ['knife'], []));
    for (const theirs of [['wolf'], ['saber'], ['cane'], ['wolf', 'saber', 'cane']]) {
      const armed = start(registry, ['knife'], theirs);
      expect(armed.state.entities[theirs[0]], theirs.join()).toBeDefined();
      const given = all(armed);
      expect(firstDifference([given as any], [bare as any]), theirs.join()).toBeNull();
      expect(JSON.stringify(given.request)).toBe(JSON.stringify(bare.request));
    }
    expect(captureDecision(start(registry, ['knife'], ['knife'])).request).toEqual(bare.request);
  });

  it('keeps untold entries out of scores with and without personal evidence', () => {
    for (const theirs of [['knife'], ['wolf']]) {
      const played = start(registry, ['knife'], theirs);
      const options = [{ intent: 'wait', params: {} }];
      const told = toldEntries(registry, played.state, [], options);
      const anonymous = scoreRequest(nosy, {
        options, reports: {}, recall: {}, game: publicGlobals(registry, played.state),
        entities: publicEntities(registry, played.state, told), pick: () => 0,
      });
      expect(anonymous).toEqual([0]);
      const checkWait = (seat: string, score: number) => {
        const choice = played.explainChoice(nosy);
        expect(choice.seat).toBe(seat);
        const wait = choice.options.find((option) => option.intent === 'wait')!;
        expect(wait.score).toBe(score);
        expect(scoreRequest(nosy, played.request())[wait.index]).toBe(score);
      };
      checkWait('a', 1);
      // b forgets its own blade and withdraws the report. Its next turn has only public evidence.
      does(does(does(played, 'wait'), 'bow'), 'wait');
      checkWait('b', anonymous[0]);
    }
  });

  it('scores a request as the match does', () => {
    const played = start(registry, ['cane'], ['wolf']);
    const scores = played.explainChoice(nosy).options.map(({ score }) => score);
    expect(scoreRequest(nosy, played.request())).toEqual(scores);
    expect(scores[0]).toBe(2);
  });

  it('keeps everything for the rules, and for a referee', () => {
    const played = start(registry, ['knife'], ['wolf']);
    expect(Object.keys(played.view('ref').entities)).toContain('wolf');
    expect(Object.keys(played.view('b').entities)).toContain('wolf');
    expect(Object.keys(played.view('a').entities)).toEqual(['knife', 'a', 'b']);
  });
});

describe('what tells an agent of an entry', () => {
  const registry = compile();

  it('is a report that names it, in a field or as its key', () => {
    expect(blades(start(registry, ['knife'], ['wolf']))).toEqual(['knife']);
    const shown = does(does(start(registry, ['knife'], ['wolf']), 'wait'), 'show');
    expect(blades(shown)).toEqual(['knife', 'wolf']);
    const keyed = compile((d) => { d.procedures.tell.do[0].observe.key = 'who.carries[0].id'; d.procedures.tell.do[0].observe.with.blades = '[]'; });
    expect(blades(start(keyed, ['knife'], ['wolf']))).toEqual(['knife']);
  });

  it('is what it recalls, until it forgets it', () => {
    const kept = compile((d) => { d.intents.bow.effects.shift(); });
    expect(blades(does(does(start(kept, ['knife'], ['wolf']), 'bow'), 'wait'))).toEqual(['knife']);
    expect(blades(does(does(start(registry, ['knife'], ['wolf']), 'bow'), 'wait'))).toEqual([]);
  });

  it('is an option that names it, which the entry then comes with', () => {
    const all = compile((d) => { d.intents.swing.params.blade.in = 'all.blade'; });
    expect(blades(start(all, ['knife'], ['wolf']))).toEqual(['knife', 'wolf']);
    const text = compile((d) => { d.intents.swing.params.blade = { type: 'string', in: "['wolf']" }; });
    expect(blades(start(text, ['knife'], ['wolf']))).toEqual(['knife', 'wolf']);
  });

  it('is another that it is told of, by a field that holds it or a link between them', () => {
    const played = start(registry, ['cane'], ['wolf'], { hold: ['saber'], links: [{ rel: 'forms', from: 'needle', to: 'saber' }] });
    expect(blades(played)).toEqual(['saber', 'needle', 'cane']);
    expect(played.request().entities.blade[1]).toEqual({ id: 'needle', fields: { edge: 2, base: '', twin: [] } });
  });

  it('is a fact that every agent knows: a public global, or an entity of an ordinary public kind', () => {
    expect(blades(start(registry, ['knife'], ['wolf'], { game: { prize: 'wolf' } }))).toEqual(['knife', 'wolf']);
    expect(blades(start(registry, ['knife'], ['wolf'], { game: { hoard: 'wolf' } }))).toEqual(['knife']);
    const stalls = start(registry, ['knife'], ['wolf'], { entities: [{ id: 'stall', kind: 'stall', fields: { sells: 'wolf' } }] });
    expect(blades(stalls)).toEqual(['knife', 'wolf']);
    expect(stalls.request().entities.stall).toEqual([{ id: 'stall', fields: { sells: 'wolf' } }]);
  });

  it('is not the text of an entry, nor an enum value that reads like an id', () => {
    // `knife` says its base is `saber`, and `a` is in the mood `saber`: neither says that anyone here has one.
    expect(blades(start(registry, ['knife'], ['saber'], { mood: 'saber' }))).toEqual(['knife']);
  });
});

describe('an id that core gives a private entity', () => {
  it('is the same whatever an unseen enemy carries, and is told as a report\'s key', () => {
    const marking = compile((d) => {
      d.kinds.mark = { fields: { by: 'string' } };
      d.intents.bow.effects = [{ create: { kind: 'mark', as: 'mark', fields: { by: 'actor.id' } } }, { observe: { to: 'actor', report: 'heard', key: 'mark.id', with: { of: '[]' } } }];
    });
    const [bare, armed] = [[], ['wolf', 'cane']].map((theirs) => {
      const played = does(does(does(start(marking, ['knife'], theirs), 'bow'), 'wait'), 'bow');
      return does(played, 'wait');
    });
    expect(armed.request().reports.heard.map(({ key }) => key)).toEqual(['mark#1', 'mark#2']);
    expect(firstDifference([captureDecision(armed)], [captureDecision(bare)])).toBeNull();
  });
});

describe('an explanation', () => {
  it('leaves out what was not offered of an entry the agent was not told of', () => {
    const gated = compile((d) => {
      d.intents.swing.params = { blade: { type: 'blade', in: 'all.blade' }, times: { type: 'int', in: '[1, 2]' } };
      d.intents.swing.gate = 'reports.mine[0].fields.blades.exists(id, id == blade.id) && times == 1';
    });
    const swing = (theirs: string[]) => start(gated, ['knife'], theirs).explain().intents.find(({ intent }) => intent === 'swing')!;
    expect(swing(['wolf'])).toEqual(swing(['knife']));
    expect(swing(['wolf']).domains.map(({ param, size }) => [param, size])).toEqual([['blade', 1], ['times', 2]]);
    expect(swing(['wolf']).candidates.map(({ legal, option }) => [legal, option])).toEqual([[true, 1], [false, undefined]]);
  });
});

describe('a public kind of the ordinary sort', () => {
  it('has no hidden members, as before', () => {
    const open = compile((d) => { delete d.kinds.blade.content; });
    expect(blades(start(open, ['knife'], ['wolf']))).toEqual(['knife', 'wolf']);
  });
});
