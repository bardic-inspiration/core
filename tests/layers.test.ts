// Layers: the pattern kit, a base ruleset, and extensions that may change
// only what the base marks open.

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { compile, compileBehaviors, loadScenario, Match, UtilitySeat, fold } from '../src/index.ts';
import { loadRuleset, loadScenarioFile, readYaml } from '../src/load.ts';
import { behaviorsFor, compileWith, fixture, play, read, refusal, tiny, tinyScenario } from './helpers.ts';

const base = () => readYaml('rulesets/dnd-5e-2024-slice/ruleset.yaml');
const extension = (body: Record<string, unknown>, wants = '0.7.0') => ({
  format: 4, extension: { id: 'test', version: '0.1.0' }, extends: { id: 'dnd-5e-2024-slice', version: wants }, ...body,
});

describe('extensions', () => {
  it('adds what the base marks open, and the addition plays', () => {
    const registry = loadRuleset('dnd-5e-2024-slice', ['second-wind']);
    expect(registry.layers.map((layer) => layer.id)).toEqual(['dnd-5e-2024-slice', 'second-wind']);
    expect(registry.addresses.has('creature.secondWinds')).toBe(true);
    // The scores that make the AI use it are a behavior set of their own, laid over the default.
    expect(behaviorsFor(registry).sets).toEqual(['default', 'second-wind']);
    const scenario = loadScenarioFile(registry, 'dnd-5e-2024-slice', 'worg-vs-scout');
    const used = [1, 2, 3, 4, 5, 6].some((seed) => {
      const { log, state } = play(registry, scenario, seed);
      expect(fold(log)).toEqual(state);
      return log.some((event) => event.t === 'intent' && event.intent === 'secondWind');
    });
    expect(used).toBe(true);
  });

  it('leaves the base untouched when no extension is loaded', () => {
    expect(loadRuleset('dnd-5e-2024-slice').addresses.has('creature.secondWinds')).toBe(false);
  });

  const closed: [string, Record<string, unknown>, RegExp][] = [
    ['replaces a derived value', { kinds: { creature: { derived: { mod: { value: '5' } } } } }, /replaces this.*kinds\.creature\.derived\.mod\.value/],
    ['replaces an intent\'s gate', { intents: { dash: { gate: 'true' } } }, /replaces this.*intents\.dash\.gate/],
    ['appends to an existing intent\'s effects', { intents: { endTurn: { effects: [{ done: true }] } } }, /appends to this.*intents\.endTurn\.effects/],
    ['adds to a closed enum', { enums: { ability: ['luck'] } }, /appends to this.*enums\.ability/],
    ['rewrites the flow', { flow: [{ set: { 'game.round': 99 } }] }, /appends to this.*"flow"/],
    ['replaces a table entry', { tables: { hitDie: { large: 100 } } }, /replaces this.*tables\.hitDie\.large/],
    ['changes the space', { space: { unit: 10 } }, /replaces this.*space\.unit/],
  ];
  it.each(closed)('refuses an extension that %s', (_name, body, reason) => {
    expect(refusal(() => compileWith(base(), [extension(body)]))).toMatch(reason);
  });

  it('allows additions to an open enum and new tables', () => {
    const registry = compileWith(base(), [extension({ enums: { damageType: ['poison'] }, tables: { poisonDc: { weak: 10, strong: 15 } } })]);
    expect(registry.enums.get('damageType')).toContain('poison');
    expect(registry.addresses.has('tables.poisonDc')).toBe(true);
  });

  it('still type-checks what an extension adds', () => {
    const body = { intents: { howl: { actor: 'creature', effects: [{ set: { 'actor.courage': 1 } }] } } };
    expect(refusal(() => compileWith(base(), [extension(body)]))).toMatch(/no such address "actor\.courage"/);
  });

  it('refuses an extension written for another ruleset or an incompatible version', () => {
    expect(refusal(() => compileWith(base(), [extension({}, '0.8.0')]))).toMatch(/extends dnd-5e-2024-slice@0\.8\.0/);
    expect(refusal(() => compileWith(tiny(), [extension({})]))).toMatch(/but the base is tiny@1\.0\.0/);
  });

  it('refuses an extension that tries to open the base itself', () => {
    expect(refusal(() => compileWith(base(), [extension({ open: ['flow'] })]))).toMatch(/unknown key "open"/);
  });
});

describe('patterns', () => {
  it('expand to ordinary declarations', () => {
    const doc = tiny();
    doc.uses = [{ pattern: 'pool', with: { kind: 'token', name: 'charge', max: 'self.value * 3' } }];
    const registry = compileWith(doc);
    expect(registry.addresses.get('token.charge')).toEqual({ of: 'field', type: 'int' });
    expect(registry.addresses.get('token.chargeMax')).toEqual({ of: 'derived', type: 'int' });
    expect([...registry.signals.keys()]).toEqual(expect.arrayContaining(['charge.lose', 'charge.gain', 'charge.empty']));
    expect(registry.doc.kinds!.token.fields!.charge).toEqual({ type: 'int', init: 'self.chargeMax' });
    expect('uses' in registry.doc).toBe(false);
  });

  it('emit a field a layer can make public by declaring it again', () => {
    const using = (field?: Record<string, unknown>): any => {
      const doc = tiny();
      doc.uses = [{ pattern: 'pool', with: { kind: 'token', name: 'charge', max: '6' } }];
      doc.kinds.token.public = true;
      if (field) doc.kinds.token.fields.charge = field;
      doc.intents.bump.gate = 'actor.charge < actor.chargeMax';
      return doc;
    };
    expect(refusal(() => compileWith(using()))).toMatch(/the field token\.charge is private/);
    const registry = compileWith(using({ type: 'int', public: true }));
    expect(registry.doc.kinds!.token.fields!.charge).toEqual({ type: 'int', init: 'self.chargeMax', public: true });
    expect(refusal(() => compileWith(using({ type: 'number', public: true })))).toMatch(/declared twice with different values/);
  });

  it('are type-checked after substitution, like anything else', () => {
    const doc = tiny();
    doc.uses = [{ pattern: 'pool', with: { kind: 'token', name: 'charge', max: 'self.color' } }];
    expect(refusal(() => compileWith(doc))).toMatch(/derived\.chargeMax\.value: is string, but int is needed/);
  });

  it('conflict loudly when two declarations disagree', () => {
    const doc = tiny();
    doc.uses = [{ pattern: 'budget', with: { kind: 'token', name: 'value', amount: 2, signal: 'bumped', who: 'token' } }];
    expect(refusal(() => compileWith(doc))).toMatch(/kinds\.token\.fields\.value\.default: declared twice/);
  });
});

describe('a tick-driven sandbox (fixture)', () => {
  const registry = compileWith(fixture('ticker'));
  const builder = () => new UtilitySeat(compileBehaviors(registry, fixture('ticker.behaviors')).byName.get('builder')!);
  const scenario = loadScenario(registry, {
    format: 4,
    scenario: { id: 'yard' },
    ruleset: { id: 'ticker', version: '0.1.0' },
    seats: { yard: { behavior: 'builder' } },
    entities: [{ id: 'first', kind: 'bot', fields: { seat: 'yard' } }, { id: 'heap', kind: 'heap' }],
    end: [{ when: 'game.tick >= 8', outcome: { bots: 'all.bot.size()', power: 'all.bot.map(b, b.power).sum()' } }],
  });

  it('grows state during play: bots salvage parts and split into new bots', () => {
    const match = new Match(registry, scenario, 7);
    const { outcome, state, log } = match.run({ yard: builder() });
    expect(outcome.bots).toBe(4);
    expect(Object.values(state.entities).filter((entity) => entity.kind === 'part')).toHaveLength(6);
    expect(state.entities.heap.fields.scrap).toBe(0);
    expect(match.violations()).toEqual([]);
    expect(fold(log)).toEqual(state);
  });

  it('stacks part bonuses by the declared rule', () => {
    const match = new Match(registry, scenario, 7);
    match.run({ yard: builder() });
    const mounted = (match.state.links.mounts ?? []).filter(([from]) => from === 'first').map(([, to]) => match.state.entities[to].fields);
    expect(mounted.length).toBeGreaterThan(0);
    // Power sums over the base of 1; armor counts only the best part.
    const first = "all.bot.filter(b, b.id == 'first').first()";
    expect(read(registry, scenario, match.state, `${first}.power`)).toBe(1 + mounted.reduce((sum, part) => sum + (part.power as number), 0));
    expect(read(registry, scenario, match.state, `${first}.armor`)).toBe(Math.max(...mounted.map((part) => part.armor as number)));
  });

  it('refuses a link that overfills the slots', () => {
    const doc = structuredClone(scenario.doc) as any;
    doc.entities.push(...[1, 2, 3].map((n) => ({ id: `p${n}`, kind: 'part', fields: { power: 1, armor: 1 } })));
    doc.links = [1, 2, 3].map((n) => ({ rel: 'mounts', from: 'first', to: `p${n}` }));
    expect(refusal(() => loadScenario(registry, doc))).toMatch(/mounts holds at most self\.sockets/);
  });
});

describe('a key named __proto__', () => {
  const doc = (text: string): any => parse(`format: 4\nextension: { id: x, version: 1.0.0 }\nextends: { id: tiny, version: 1.0.0 }\n${text}`);
  /** A kit whose one pattern names a kind, and a field of it, by its param. */
  const naming = { format: 4, kit: { id: 'k', version: '1.0.0' }, patterns: { put: { params: { name: {} }, emits: { kinds: { '${name}': { fields: { polluted: 'int' } } } } } } };
  /** Whether running this left every object as it was. */
  const clean = (run: () => string): string => {
    const before = Reflect.ownKeys(Object.prototype);
    try {
      return run();
    } finally {
      const added = Reflect.ownKeys(Object.prototype).filter((key) => !before.includes(key));
      for (const key of added) delete (Object.prototype as any)[key];
      expect(added).toEqual([]);
    }
  };

  it.each([
    ['in an extension of a closed base', [], 'kinds: { __proto__: { polluted: 1 } }', 'extensions.0.kinds.__proto__: adds this'],
    ['in an extension of an open base', ['kinds'], 'kinds: { __proto__: { polluted: 1 } }', 'ruleset.kinds.__proto__: "__proto__" is not a valid name'],
    ['in an extension that also uses a pattern', [], 'uses:\n  - { pattern: pool, with: { kind: token, name: hp, max: "10" } }\nkinds: { __proto__: { polluted: 1 } }', 'extensions.0.kinds.__proto__: adds this'],
    ['deeper in something the base has', ['kinds'], 'kinds: { token: { fields: { __proto__: { type: int } } } }', 'ruleset.kinds.token.fields.__proto__: "__proto__" is not a valid name'],
    ['in a list item', ['reactions'], 'reactions: [{ on: bumped, do: [{ let: { __proto__: "1" } }] }]', 'ruleset.reactions.1.do.0.let.__proto__: "__proto__" is not a valid name'],
  ])('is refused at its path %s, and changes no object', (_where, open, text, message) => {
    expect(clean(() => refusal(() => compileWith({ ...tiny(), open }, [doc(text)])))).toContain(message);
  });

  it('is refused at its path in a base, and where a pattern puts it', () => {
    const using = (name: string) => ({ ...tiny(), uses: [{ pattern: 'put', with: { name } }, { pattern: 'put', with: { name } }] });
    expect(clean(() => refusal(() => compile({ kit: naming, base: using('x') })))).toBe('');
    expect(clean(() => refusal(() => compile({ kit: naming, base: using('__proto__') })))).toContain('ruleset.kinds.__proto__: "__proto__" is not a valid name');
    expect(clean(() => refusal(() => compile({ kit: naming, base: tiny(), extensions: [{ ...doc(''), uses: using('__proto__').uses }] })))).toContain('extensions.0.kinds.__proto__: adds this');
  });

  it('is an entry like any other in data: a table, and the default of a map', () => {
    const base = { ...tiny(), open: ['tables', 'globals'] };
    base.tables = parse('limits: { a: 1 }');
    base.globals.note = parse('{ type: "map<string,int>", default: { a: 1 } }');
    const registry = compileWith(base, [doc('tables: { limits: { __proto__: 2 } }\nglobals: { note: { default: { __proto__: 3 } } }')]);
    const scenario = loadScenario(registry, tinyScenario());
    const { state } = new Match(registry, scenario, 1);
    expect(read(registry, scenario, state, "[tables.limits['a'], tables.limits['__proto__'], game.note['a'], game.note['__proto__']]")).toEqual([1, 2, 1, 3]);
  });

  it('reads no pattern and no param that an object only inherits', () => {
    const using = (use: any) => refusal(() => compile({ kit: naming, base: { ...tiny(), uses: [use] } }));
    expect(using({ pattern: 'toString', with: {} })).toMatch(/unknown pattern "toString"/);
    expect(using({ pattern: 'put', with: { name: 'x', toString: 1 } })).toMatch(/has no param "toString"/);
    const inherits = structuredClone(naming) as any;
    inherits.patterns.put.emits.kinds['${toString}'] = {};
    expect(refusal(() => compile({ kit: inherits, base: { ...tiny(), uses: [{ pattern: 'put', with: { name: 'x' } }] } }))).toMatch(/\$\{toString\}, which is not one of its params/);
    const needs = structuredClone(naming) as any;
    needs.patterns.put.params.valueOf = {};
    expect(refusal(() => compile({ kit: needs, base: { ...tiny(), uses: [{ pattern: 'put', with: { name: 'x' } }] } }))).toMatch(/needs "valueOf"/);
  });
});
