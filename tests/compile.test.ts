// Sign of success 1: invalid rules data is refused at compile time.

import { describe, expect, it } from 'vitest';
import { CompileError } from '../src/index.ts';
import { loadRuleset, loadScenarioFile } from '../src/load.ts';
import { compileWith, loadScenario, refusal, tiny, tinyScenario } from './helpers.ts';

describe('compile', () => {
  it('accepts the minimal ruleset and its scenario', () => {
    const registry = compileWith(tiny());
    expect(() => loadScenario(registry, tinyScenario())).not.toThrow();
  });

  it('accepts both shipped rulesets and their scenarios', () => {
    const checkers = loadRuleset('checkers');
    expect(() => loadScenarioFile(checkers, 'checkers', 'standard')).not.toThrow();
    const dnd = loadRuleset('dnd-5e-2024');
    expect(() => loadScenarioFile(dnd, 'dnd-5e-2024', 'worg-vs-scout')).not.toThrow();
  });

  it('gives every declared fact an address', () => {
    const { addresses } = loadRuleset('dnd-5e-2024');
    expect(addresses.get('creature.ability.str')).toEqual({ of: 'key', type: 'int' });
    expect(addresses.get('creature.mod.dex')).toEqual({ of: 'key', type: 'int' });
    expect(addresses.get('creature.hpMax')).toEqual({ of: 'derived', type: 'int' });
    expect(addresses.get('creature.wields')).toEqual({ of: 'relation', type: 'list<weapon>' });
    expect(addresses.get('game.round')).toEqual({ of: 'global', type: 'int' });
    expect(addresses.has('creature.mana')).toBe(false);
  });

  // Each case breaks the minimal ruleset one way and names the reason it must be refused for.
  const refusals: [string, (doc: any) => void, RegExp][] = [
    ['an unknown top-level key', (d) => { d.rules = {}; }, /unknown key "rules"/],
    ['an unsupported format version', (d) => { d.format = 1; }, /expected format 4, received format 1/],
    ['an unknown effect', (d) => { d.intents.bump.effects.push({ teleport: 'token' }); }, /intents\.bump\.effects/],
    ['an unknown field type', (d) => { d.kinds.token.fields.value = 'integer'; }, /unknown type "integer"/],
    ['a reserved kind name', (d) => { d.kinds.string = {}; }, /reserved type name/],
    ['a default of the wrong type', (d) => { d.kinds.token.fields.value.default = 'one'; }, /"one" is not a valid int/],
    ['an address that does not exist', (d) => { d.kinds.token.derived.double.value = 'self.valeu * 2'; }, /No such key: valeu/],
    ['a derived value of the wrong type', (d) => { d.kinds.token.derived.double.value = '"two"'; }, /is string, but int is needed/],
    ['a syntax error in an expression', (d) => { d.intents.bump.gate = '1 <'; }, /intents\.bump\.gate/],
    ['a gate that is not a bool', (d) => { d.intents.bump.gate = '1 + 1'; }, /is int, but bool is needed/],
    ['an unknown function', (d) => { d.intents.bump.gate = 'lucky(1)'; }, /intents\.bump\.gate/],
    ['a gate that reads outside the agent\'s evidence', (d) => { d.intents.bump.gate = 'other.value < 3'; }, /"other" is outside the agent's evidence/],
    ['a write of the wrong type', (d) => { d.intents.bump.effects[0].set['actor.value'] = '"more"'; }, /is string, but int is needed/],
    ['a write to an undeclared address', (d) => { d.intents.bump.effects[0] = { set: { 'actor.weight': 1 } }; }, /no such address "actor\.weight"/],
    ['a write to a derived value', (d) => { d.intents.bump.effects[0] = { set: { 'actor.double': 4 } }; }, /"double" is derived/],
    ['a write to an undeclared global', (d) => { d.reactions[0].do[0] = { set: { 'game.score': 1 } }; }, /no such address "game\.score"/],
    ['an unknown signal', (d) => { d.intents.bump.effects[1].emit = 'bounced'; }, /unknown signal "bounced"/],
    ['a missing signal argument', (d) => { delete d.intents.bump.effects[1].with; }, /signal "bumped" needs "token"/],
    ['an extra signal argument', (d) => { d.intents.bump.effects[1].with.force = 2; }, /takes no "force"/],
    ['a reaction to an unknown signal', (d) => { d.reactions[0].on = 'bounced'; }, /unknown signal "bounced"/],
    ['a prompt offering an unknown intent', (d) => { d.flow[0].do[0].do[0].prompt.offer = ['pass']; }, /unknown intent "pass"/],
    ['a prompt agent that is not an agent kind', (d) => { d.flow[0].do[0].do[0].prompt.agent = 'game.turns'; }, /must evaluate to a declared agent kind/],
    ['a prompt that does not give a needed param', (d) => { d.intents.bump.params = { amount: 'int' }; }, /needs "amount" given/],
    ['a create that leaves out a required field', (d) => { d.reactions[0].do.push({ create: { kind: 'token', fields: { owner: 'token.owner' } } }); }, /token needs "color"/],
    ['a create of an unknown kind', (d) => { d.reactions[0].do.push({ create: { kind: 'coin' } }); }, /unknown kind "coin"/],
    ['an unknown relation', (d) => { d.reactions[0].do.push({ link: { rel: 'holds', from: 'token', to: 'token' } }); }, /unknown relation "holds"/],
    ['a rebinding of a reserved name', (d) => { d.reactions[0].do.unshift({ let: { game: '1' } }); }, /"game" is a reserved name/],
    ['a variable assigned a different type', (d) => { d.reactions[0].do.unshift({ let: { n: '1' } }, { let: { n: '"x"' } }); }, /"n" is int; it cannot take a string/],
    ['an unknown pattern', (d) => { d.uses = [{ pattern: 'mana' }]; }, /unknown pattern "mana"/],
    ['a pattern missing a param', (d) => { d.uses = [{ pattern: 'pool', with: { kind: 'token', name: 'hp' } }]; }, /pattern "pool" needs "max"/],
    ['a pattern given an unknown param', (d) => { d.uses = [{ pattern: 'check', with: { name: 'test', dice: 3 } }]; }, /has no param "dice"/],
    ['a relation to an unknown kind', (d) => { d.relations = { holds: { from: 'token', to: 'bag' } }; }, /unknown kind "bag"/],
    ['a mixed-type table', (d) => { d.tables = { odd: { a: 1, b: 'two' } }; }, /table entries must share one type/],
  ];

  it.each(refusals)('refuses %s', (_name, breakIt, reason) => {
    const doc = tiny();
    breakIt(doc);
    expect(refusal(() => compileWith(doc))).toMatch(reason);
  });

  it('reports every problem at once, each with its path', () => {
    const doc = tiny();
    doc.kinds.token.derived.double.value = 'self.valeu * 2';
    doc.intents.bump.gate = '1 + 1';
    const message = refusal(() => compileWith(doc));
    expect(message).toMatch(/ruleset\.kinds\.token\.derived\.double\.value/);
    expect(message).toMatch(/ruleset\.intents\.bump\.gate\.0/);
  });
});

describe('compile-time static checks', () => {
  function compileIssues(doc: any) {
    try {
      compileWith(doc);
    } catch (error) {
      expect(error).toBeInstanceOf(CompileError);
      return (error as CompileError).issues;
    }
    throw new Error('expected CompileError');
  }

  describe('static derived-value cycles', () => {
    it('refuses a direct self-cycle on a derived value', () => {
      const doc = tiny();
      doc.kinds.token.derived.a = { type: 'int', value: 'self.a + 1' };
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/a\s*->\s*a/),
      }));
    });

    it('refuses a multi-hop derived cycle on the same kind', () => {
      const doc = tiny();
      doc.kinds.token.derived.a = { type: 'int', value: 'self.b + 1' };
      doc.kinds.token.derived.b = { type: 'int', value: 'self.c + 1' };
      doc.kinds.token.derived.c = { type: 'int', value: 'self.a + 1' };
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/a\s*->\s*b\s*->\s*c\s*->\s*a/),
      }));
    });

    it('refuses derived cycles using cel.bind or bracket indexing on self', () => {
      const doc1 = tiny();
      doc1.kinds.token.derived.a = { type: 'int', value: 'cel.bind(me, self, me.a + 1)' };
      expect(compileIssues(doc1)).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/a\s*->\s*a/),
      }));

      const doc2 = tiny();
      doc2.kinds.token.derived.a = { type: 'int', value: "self['a'] + 1" };
      expect(compileIssues(doc2)).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/a\s*->\s*a/),
      }));

      const doc3 = tiny();
      doc3.kinds.token.derived.a = { type: 'int', value: "cel.bind(me, self, cel.bind(alias, me, alias['b'] + 1))" };
      doc3.kinds.token.derived.b = { type: 'int', value: "self['a'] + 1" };
      expect(compileIssues(doc3)).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/a\s*->\s*b\s*->\s*a/),
      }));
    });

    it('allows acyclic derived chains and cross-entity reads of the same derived name', () => {
      const doc = tiny();
      doc.kinds.token.derived.a = { type: 'int', value: 'self.double + 1' };
      doc.kinds.token.derived.b = { type: 'int', value: 'self.a + 1' };
      doc.kinds.token.derived.cross = { type: 'int', value: 'all.token.filter(t, t != self).size() > 0 ? all.token.filter(t, t != self).first().cross : 0' };
      expect(() => compileWith(doc)).not.toThrow();
    });
  });

  describe('misplaced done', () => {
    it('refuses done directly in flow', () => {
      const doc = tiny();
      doc.flow = [{ done: true }];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({ code: 'invalid' }));
    });

    it('refuses done nested inside flow', () => {
      const doc = tiny();
      doc.flow = [{ if: 'true', then: [{ done: true }] }];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({ code: 'invalid' }));
    });

    it('refuses done in a reaction', () => {
      const doc = tiny();
      Object.assign(doc.signals, { ping: { params: {} } });
      doc.reactions = [{ on: 'ping', do: [{ done: true }] }];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({ code: 'invalid' }));
    });

    it('refuses done in an intent never offered by a repeat: true prompt', () => {
      const doc = tiny();
      doc.intents.bump.effects.push({ done: true });
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({ code: 'invalid' }));
    });

    it('refuses done in a procedure reachable from flow without passing through a repeat: true intent', () => {
      const doc = tiny();
      doc.procedures = {
        stop: { params: {}, do: [{ done: true }] },
        wrapper: { params: {}, do: [{ call: 'stop' }] },
      };
      doc.flow = [{ call: 'wrapper' }];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({ code: 'invalid' }));
    });

    it('refuses done in a procedure reachable from a reaction without passing through a repeat: true intent', () => {
      const doc = tiny();
      Object.assign(doc.signals, { ping: { params: {} } });
      doc.procedures = {
        stop: { params: {}, do: [{ done: true }] },
      };
      doc.reactions = [{ on: 'ping', do: [{ call: 'stop' }] }];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({ code: 'invalid' }));
    });

    it('refuses done in a procedure called only from a non-repeating or unoffered intent', () => {
      const doc1 = tiny();
      doc1.procedures = {
        stop: { params: {}, do: [{ done: true }] },
      };
      doc1.intents.bump.effects.push({ call: 'stop' });
      expect(compileIssues(doc1)).toContainEqual(expect.objectContaining({ code: 'invalid' }));

      const doc2 = tiny();
      doc2.procedures = {
        stop: { params: {}, do: [{ done: true }] },
        wrapper: { params: {}, do: [{ call: 'stop' }] },
      };
      doc2.intents.bump.effects.push({ call: 'wrapper' });
      doc2.flow = [{ prompt: { agent: 'all.token.first()', offer: ['bump'], repeat: false } }];
      expect(compileIssues(doc2)).toContainEqual(expect.objectContaining({ code: 'invalid' }));
    });

    it('allows done in an intent offered by a repeat: true prompt and in procedures only called from it', () => {
      const doc = tiny();
      doc.procedures = {
        finish: { params: {}, do: [{ done: true }] },
      };
      doc.intents.pass = { actor: 'token', params: {}, effects: [{ call: 'finish' }] };
      doc.intents.bump.effects.push({ done: true });
      doc.flow = [{ prompt: { agent: 'all.token.first()', offer: ['bump', 'pass'], repeat: true } }];
      expect(() => compileWith(doc)).not.toThrow();
    });
  });

  describe('unconditional recursion', () => {
    it('refuses a direct unconditional procedure self-call', () => {
      const doc = tiny();
      doc.procedures = {
        loop: { params: {}, do: [{ call: 'loop' }] },
      };
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/loop\s*->\s*loop/),
      }));
    });

    it('refuses a multi-hop unconditional procedure cycle', () => {
      const doc = tiny();
      doc.procedures = {
        p1: { params: {}, do: [{ call: 'p2' }] },
        p2: { params: {}, do: [{ call: 'p3' }] },
        p3: { params: {}, do: [{ call: 'p1' }] },
      };
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/p1\s*->\s*p2\s*->\s*p3\s*->\s*p1/),
      }));
    });

    it('allows a procedure cycle guarded by if, while, or each', () => {
      const doc = tiny();
      doc.procedures = {
        guardedIf: { params: {}, do: [{ if: 'true', then: [{ call: 'guardedIf' }] }] },
        guardedWhile: { params: {}, do: [{ while: 'true', do: [{ call: 'guardedWhile' }] }] },
        guardedEach: { params: {}, do: [{ each: 't', in: 'all.token', do: [{ call: 'guardedEach' }] }] },
      };
      expect(() => compileWith(doc)).not.toThrow();
    });

    it('refuses a direct unconditional signal reaction cycle', () => {
      const doc = tiny();
      Object.assign(doc.signals, { ping: { params: {} } });
      doc.reactions = [{ on: 'ping', do: [{ emit: 'ping' }] }];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/ping\s*->\s*ping/),
      }));
    });

    it('refuses a multi-hop unconditional signal reaction cycle', () => {
      const doc = tiny();
      Object.assign(doc.signals, {
        s1: { params: {} },
        s2: { params: {} },
        s3: { params: {} },
      });
      doc.reactions = [
        { on: 's1', do: [{ emit: 's2' }] },
        { on: 's2', do: [{ emit: 's3' }] },
        { on: 's3', do: [{ emit: 's1' }] },
      ];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/s1\s*->\s*s2\s*->\s*s3\s*->\s*s1/),
      }));
    });

    it('allows a signal reaction cycle guarded by reaction when or if/while/each', () => {
      const doc = tiny();
      Object.assign(doc.signals, {
        a: { params: {} },
        b: { params: {} },
      });
      doc.reactions = [
        { on: 'a', when: 'true', do: [{ emit: 'b' }] },
        { on: 'b', do: [{ emit: 'a' }] },
      ];
      expect(() => compileWith(doc)).not.toThrow();

      const doc2 = tiny();
      Object.assign(doc2.signals, { a: { params: {} } });
      doc2.reactions = [{ on: 'a', do: [{ if: 'true', then: [{ emit: 'a' }] }] }];
      expect(() => compileWith(doc2)).not.toThrow();
    });

    it('refuses a cross-mechanism procedure <-> signal unconditional cycle', () => {
      const doc = tiny();
      Object.assign(doc.signals, { ping: { params: {} } });
      doc.procedures = {
        bounce: { params: {}, do: [{ emit: 'ping' }] },
      };
      doc.reactions = [{ on: 'ping', do: [{ call: 'bounce' }] }];
      const issues = compileIssues(doc);
      expect(issues).toContainEqual(expect.objectContaining({
        code: 'cycle',
        message: expect.stringMatching(/bounce.*ping.*bounce|ping.*bounce.*ping/),
      }));
    });

    it('allows a cross-mechanism procedure <-> signal cycle guarded by when or if', () => {
      const doc1 = tiny();
      Object.assign(doc1.signals, { ping: { params: {} } });
      doc1.procedures = {
        bounce: { params: {}, do: [{ emit: 'ping' }] },
      };
      doc1.reactions = [{ on: 'ping', when: 'true', do: [{ call: 'bounce' }] }];
      expect(() => compileWith(doc1)).not.toThrow();

      const doc2 = tiny();
      Object.assign(doc2.signals, { ping: { params: {} } });
      doc2.procedures = {
        bounce: { params: {}, do: [{ if: 'true', then: [{ emit: 'ping' }] }] },
      };
      doc2.reactions = [{ on: 'ping', do: [{ call: 'bounce' }] }];
      expect(() => compileWith(doc2)).not.toThrow();
    });
  });
});

describe('what a field starts with', () => {
  /** The minimal ruleset, whose `token` has `fields` and `derived` beside its own. */
  const starting = (fields: Record<string, unknown>, derived: Record<string, unknown> = {}) => {
    const doc = tiny() as any;
    Object.assign(doc.kinds.token.fields, fields);
    doc.kinds.token.derived = { ...doc.kinds.token.derived, ...derived };
    return doc;
  };
  const five = { type: 'int', init: '5' };

  it.each<[string, Record<string, unknown>, Record<string, unknown>?]>([
    ['itself', { a: { type: 'int', init: 'self.a + 1' } }],
    ['a later one', { a: { type: 'int', init: 'self.b + 1' }, b: five }],
    ['a later one through a derived value', { a: { type: 'int', init: 'self.twice' }, b: five }, { twice: { type: 'int', value: 'self.once * 2' }, once: { type: 'int', value: 'self.b' } }],
    ['a later one through a source', { a: { type: 'int', init: 'self.sum' }, b: five }, { sum: { type: 'int', combine: 'sum', sources: { one: '1', two: 'self.b' } } }],
  ])('is refused when it is worked out from %s, with its path (INV-2)', (_what, fields, derived) => {
    expect(refusal(() => compileWith(starting(fields, derived)))).toMatch(/ruleset\.kinds\.token\.fields\.a\.init: /);
  });

  it('may be worked out from an earlier one, a default and a derived value of those', () => {
    const registry = compileWith(starting(
      { b: five, a: { type: 'int', init: 'self.b + self.next + self.late' }, late: { type: 'int', default: 100 } }, { next: { type: 'int', value: 'self.b + 1' } },
    ));
    const scenario = loadScenario(registry, tinyScenario());
    const made = scenario.setup.find((event) => event.t === 'create' && event.kind === 'token') as { fields: Record<string, unknown> };
    expect(made.fields).toMatchObject({ b: 5, a: 111, late: 100 });
  });
});

describe('scenario', () => {
  const registry = compileWith(tiny());
  const scenarioRefusals: [string, (doc: any) => void, RegExp][] = [
    ['an unknown key', (d) => { d.board = {}; }, /unknown key "board"/],
    ['another ruleset', (d) => { d.ruleset.id = 'chess'; }, /written for chess/],
    ['a newer ruleset version than the one loaded', (d) => { d.ruleset.version = '1.1.0'; }, /written for tiny@1\.1\.0/],
    ['an instance of an undeclared kind', (d) => { d.entities.push({ kind: 'coin' }); }, /declares no kind "coin"/],
    ['an undeclared field', (d) => { d.entities[0].fields.weight = 2; }, /token has no field "weight"/],
    ['a missing required field', (d) => { delete d.entities[0].fields.color; }, /token needs "color"/],
    ['a value outside its enum', (d) => { d.entities[0].fields.color = 'green'; }, /"green" is not a valid color/],
    ['a non-integer in an int field', (d) => { d.entities[0].fields.value = 1.5; }, /1\.5 is not a valid int/],
    ['a seat that is not in the match', (d) => { d.entities[0].fields.owner = 'c'; }, /"c" is not a seat/],
    ['an instance that fails a kind check', (d) => { d.entities[0].fields.value = -1; }, /value cannot be negative/],
    ['a duplicate id', (d) => { d.entities[1].id = 't1'; }, /"t1" already exists/],
    ['an undeclared global', (d) => { d.game = { score: 1 }; }, /declares no such global/],
    ['a space the ruleset does not have', (d) => { d.space = { width: 3, height: 3 }; }, /declares no space/],
    ['an end condition with a bad address', (d) => { d.end[0].when = 'game.turn > 3'; }, /No such key: turn/],
    ['an end condition that is not a bool', (d) => { d.end[0].when = 'game.turns'; }, /is int, but bool is needed/],
  ];

  it.each(scenarioRefusals)('refuses %s', (_name, breakIt, reason) => {
    const doc = tinyScenario();
    breakIt(doc);
    expect(refusal(() => loadScenario(registry, doc))).toMatch(reason);
  });

  it('holds a ruleset with fixed seats to exactly those seats', () => {
    const checkers = loadRuleset('checkers');
    const doc = { format: 4, scenario: { id: 'x' }, ruleset: { id: 'checkers', version: '0.4.0' }, seats: { red: {}, green: {} } };
    expect(refusal(() => loadScenario(checkers, doc))).toMatch(/fixes the seats as red, black/);
  });
});
