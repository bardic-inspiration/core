// What a behavior reads of what others did: precedents, the agents it can tell
// apart, how many it reads and how much each counts, and the kit's `witness`
// pattern that tells them (docs/format.md "Precedents").

import { describe, expect, it } from 'vitest';
import {
  CompileError, compile, compileBehaviors, loadScenario, Match, RuleError,
  type BehaviorSpec, type Registry, type SeatRequest,
} from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { pow } from '../src/lib/math.ts';
import { MAX_MEMORY_LENGTH } from '../src/runtime/precedents.ts';
import { requestPrecedents } from '../src/runtime/request.ts';

/** One action told to the scout of `index`: who, what, and when. */
type Told = [index: number, who: string, did: string, at: number];

/**
 * Two scouts of one seat watch others. Each is told only what `told` gives it, and `now` is the round it is reported,
 * the one clock here.
 */
const ruleset = (told: readonly Told[], now: number, slots?: number) => ({
  format: 4,
  ruleset: { id: 'watch', version: '1.0.0' },
  seats: ['a'],
  uses: [{ pattern: 'witness', with: { kind: 'scout', report: 'acted', intent: 'deed', ...(slots ? { slots } : {}) } }],
  enums: { deed: ['fire', 'hide'], mood: ['calm', 'fire'] },
  kinds: { scout: { public: true, agent: { seat: 'owner' }, fields: { owner: 'seat' } } },
  reports: {
    clock: { recall: false, fields: { now: 'int' } },
    seen: { fields: { looks: 'string', mood: 'mood' } },
  },
  intents: {
    fire: { actor: 'scout', effects: [] },
    hide: { actor: 'scout', effects: [] },
  },
  flow: [
    ...told.map(([index, who, did, at]) => ({ call: 'actedTo', with: { to: `all.scout[${index}]`, who: `'${who}'`, did: `'${did}'`, at: String(at) } })),
    { observe: { to: 'all.scout[0]', report: 'seen', key: "'orc'", with: { looks: "'brute'", mood: "'calm'" } } },
    { observe: { to: 'all.scout[0]', report: 'clock', key: "'now'", with: { now: String(now) } } },
    { observe: { to: 'all.scout[1]', report: 'clock', key: "'now'", with: { now: String(now) } } },
    { prompt: { agent: 'all.scout[0]', offer: ['fire', 'hide'] } },
    { prompt: { agent: 'all.scout[1]', offer: ['fire', 'hide'] } },
  ],
});

const compiled = (told: readonly Told[] = [], now = 10, slots?: number): Registry =>
  compile({ kit: standardKit, base: ruleset(told, now, slots) });

const reading = { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: 'r.fields.did', age: 'reports.clock[0].fields.now - r.fields.at' };

const set = (parts: Record<string, unknown> = {}, id = 'default') => ({
  format: 4, behaviorSet: { id }, ruleset: { id: 'watch', version: '1.0.0' }, precedents: reading, behaviors: { one: {} }, ...parts,
});

const scenario = (registry: Registry) => loadScenario(registry, {
  format: 4, scenario: { id: 's' }, ruleset: { id: 'watch', version: '1.0.0' }, seats: { a: {} },
  entities: [{ id: 's1', kind: 'scout', fields: { owner: 'a' } }, { id: 's2', kind: 'scout', fields: { owner: 'a' } }],
});

const playing = (registry: Registry): Match => {
  const match = new Match(registry, scenario(registry), 1);
  match.advance();
  return match;
};

const behaviorOf = (registry: Registry, parts: Record<string, unknown> | Record<string, unknown>[], name = 'one'): BehaviorSpec =>
  compileBehaviors(registry, Array.isArray(parts) ? parts : set(parts)).byName.get(name)!;

const TOLD: Told[] = [[0, 'orc', 'fire', 2], [0, 'rat', 'hide', 8], [0, 'orc', 'hide', 6]];

/** What the first scout reads under a behavior with this `memory`. */
const read = (memory?: Record<string, unknown>, told: readonly Told[] = TOLD, now = 10, parts: Record<string, unknown> = {}) => {
  const registry = compiled(told, now);
  const behavior = behaviorOf(registry, { behaviors: { one: memory ? { memory } : {} }, ...parts });
  return requestPrecedents(behavior, playing(registry).request());
};

const weights = (decay: unknown) => read({ decay }).map(({ age, weight }) => [age, weight]);

const refusal = (parts: Record<string, unknown> | Record<string, unknown>[]): CompileError => {
  try {
    compileBehaviors(compiled(), Array.isArray(parts) ? parts : set(parts));
  } catch (error) {
    if (error instanceof CompileError) return error;
    throw error;
  }
  throw new Error('the set compiled');
};

const refusedAt = (parts: Record<string, unknown>): string[] => refusal(parts).issues.map((issue) => issue.path);

describe('reading precedents', () => {
  it('reads who, what and how old, from the oldest to the most recent', () => {
    expect(read()).toEqual([
      { actor: 'orc', intent: 'fire', age: 8, weight: 1 },
      { actor: 'orc', intent: 'hide', age: 4, weight: 1 },
      { actor: 'rat', intent: 'hide', age: 2, weight: 1 },
    ]);
  });

  it('keeps precedents of one age in the order `in` gives them, and counts an age below 0 as 0', () => {
    const told: Told[] = [[0, 'b', 'fire', 9], [0, 'a', 'fire', 12], [0, 'c', 'fire', 11]];
    expect(read(undefined, told).map(({ actor, age }) => [actor, age])).toEqual([['b', 1], ['a', 0], ['c', 0]]);
  });

  it('takes one intent by name, and an age of 0 when none is given', () => {
    const registry = compiled(TOLD);
    const behavior = behaviorOf(registry, { precedents: { each: 'r', in: 'recall.acted', actor: "'opponent'", intent: "'fire'" } });
    expect(requestPrecedents(behavior, playing(registry).request())).toEqual(
      Array.from({ length: 3 }, () => ({ actor: 'opponent', intent: 'fire', age: 0, weight: 1 })),
    );
  });

  it('describes an actor by the first entry of `actors` with its key, and leaves out what is empty', () => {
    const actors = [
      { each: 'c', in: 'recall.seen', key: 'c.key', archetype: 'c.fields.looks', kind: "''" },
      { each: 'c', in: 'recall.seen', key: 'c.key', kind: "'creature'" },
      { each: 'p', in: 'all.scout', key: "'rat'", kind: "'scout'" },
    ];
    const found = read(undefined, TOLD, 10, { actors });
    expect(found[0]).toEqual({ actor: 'orc', intent: 'fire', age: 8, archetype: 'brute', weight: 1 });
    expect(found[2]).toEqual({ actor: 'rat', intent: 'hide', age: 2, kind: 'scout', weight: 1 });
  });

  it('calls the set\'s helpers, and reads nothing when the set has no `precedents`', () => {
    const registry = compiled(TOLD);
    const helpers = { now: { type: 'int', value: 'reports.clock[0].fields.now' } };
    const behavior = behaviorOf(registry, { helpers, precedents: { ...reading, age: 'now() - r.fields.at' } });
    expect(requestPrecedents(behavior, playing(registry).request()).map((p) => p.age)).toEqual([8, 4, 2]);
    const none = behaviorOf(registry, { precedents: undefined });
    expect(requestPrecedents(none, playing(registry).request())).toEqual([]);
  });

  it('replaces `precedents` and `actors` whole with a later set\'s', () => {
    const registry = compiled(TOLD);
    const behavior = behaviorOf(registry, [
      set({ actors: [{ each: 'c', in: 'recall.seen', key: 'c.key', kind: "'creature'" }] }),
      set({ precedents: { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: "'hide'" }, actors: [] }, 'over'),
    ]);
    expect(requestPrecedents(behavior, playing(registry).request())[0]).toEqual({ actor: 'orc', intent: 'hide', age: 0, weight: 1 });
  });

  it('raises a RuleError for an age that is not a finite number', () => {
    expect(() => read(undefined, TOLD, 10, { precedents: { ...reading, age: '1.0 / 0.0' } })).toThrow(RuleError);
  });
});

describe('weighing precedents', () => {
  it('gives every precedent 1 without decay, and under `none`', () => {
    expect(weights(undefined)).toEqual([[8, 1], [4, 1], [2, 1]]);
    expect(weights({ kind: 'none' })).toEqual([[8, 1], [4, 1], [2, 1]]);
  });

  it('falls by a straight line to 0 at twice the half-life', () => {
    expect(weights({ kind: 'linear', halfLife: 4 })).toEqual([[8, 0], [4, 0.5], [2, 0.75]]);
    expect(weights({ kind: 'linear', halfLife: 2 })).toEqual([[8, 0], [4, 0], [2, 0.5]]);
  });

  it('halves with each half-life under `exponential`', () => {
    expect(weights({ kind: 'exponential', halfLife: 4 })).toEqual([[8, 0.25], [4, 0.5], [2, pow(2, -0.5)]]);
  });

  it('takes an expression over `age`, clamped to [0, 1]', () => {
    expect(weights('1.5 - age / 4.0')).toEqual([[8, 0], [4, 0.5], [2, 1]]);
    expect(weights(2)).toEqual([[8, 1], [4, 1], [2, 1]]);
    expect(() => weights('0.0 / 0.0')).toThrow(RuleError);
  });

  it('refuses a literal `halfLife` of 0 or less (INV-2)', () => {
    for (const kind of ['linear', 'exponential']) {
      for (const halfLife of [0, -1, '0', '-2.5', Infinity]) {
        expect(refusedAt({ behaviors: { one: { memory: { decay: { kind, halfLife } } } } }), `${kind} ${halfLife}`)
          .toEqual(['behaviors.one.memory.decay.halfLife']);
      }
    }
  });

  it('raises a RuleError for a computed `halfLife` of 0 or less', () => {
    expect(weights({ kind: 'linear', halfLife: 'reports.clock[0].fields.now - 6' })[1]).toEqual([4, 0.5]);
    expect(() => weights({ kind: 'linear', halfLife: 'reports.clock[0].fields.now - 10' })).toThrow(RuleError);
  });

  it('refuses a decay it does not know, and a `halfLife` missing or out of place', () => {
    for (const decay of [{ kind: 'sine' }, { kind: 'linear' }, { kind: 'none', halfLife: 1 }, {}]) {
      expect(() => compileBehaviors(compiled(), set({ behaviors: { one: { memory: { decay } } } })), JSON.stringify(decay)).toThrow(CompileError);
    }
  });

  it('keeps the most recent `length` precedents', () => {
    expect(read({ length: 2 }).map((p) => p.age)).toEqual([4, 2]);
    expect(read({ length: 'reports.clock[0].fields.now - 9' }).map((p) => p.age)).toEqual([2]);
  });

  it('clamps `length` to [0, MAX_MEMORY_LENGTH], which is the default', () => {
    expect(read({ length: -3 })).toEqual([]);
    expect(read({ length: 0 })).toEqual([]);
    expect(read({ length: 9999 })).toHaveLength(3);
    expect(MAX_MEMORY_LENGTH).toBe(256);
    const many: Told[] = Array.from({ length: 260 }, (_, at) => [0, 'orc', 'fire', at]);
    const registry = compiled(many, 260, 300);
    const request = playing(registry).request();
    for (const memory of [{}, { length: 9999 }]) {
      const found = requestPrecedents(behaviorOf(registry, { behaviors: { one: { memory } } }), request);
      expect(found).toHaveLength(256);
      expect([found[0].age, found[255].age]).toEqual([256, 1]);
    }
  });

  it('inherits `memory`, and a child overrides its settings one by one', () => {
    const registry = compiled(TOLD);
    const behaviors = {
      base: { memory: { length: 2, decay: { kind: 'linear', halfLife: 4 } } },
      short: { extends: 'base', memory: { length: 1 } },
      sharp: { extends: 'base', memory: { decay: { kind: 'none' } } },
    };
    const request = playing(registry).request();
    const got = (name: string) => requestPrecedents(behaviorOf(registry, { behaviors }, name), request).map((p) => [p.age, p.weight]);
    expect(got('short')).toEqual([[2, 0.75]]);
    expect(got('sharp')).toEqual([[4, 1], [2, 1]]);
  });

  it('ages a precedent only as a clock the ruleset reports moves', () => {
    const ages = (now: number) => read(undefined, TOLD, now).map((p) => p.age);
    expect(ages(10)).toEqual([8, 4, 2]);
    expect(ages(13)).toEqual([11, 7, 5]);
  });
});

describe('what an agent has seen is its own (INV-6)', () => {
  it('gives two agents on one seat with different evidence different lists', () => {
    const registry = compiled([...TOLD, [1, 'orc', 'hide', 3]]);
    const behavior = behaviorOf(registry, {});
    const match = playing(registry);
    const first: SeatRequest = match.request();
    match.choose({ intent: 'hide' });
    match.advance();
    const second = match.request();
    expect(first.actor).not.toBe(second.actor);
    expect(requestPrecedents(behavior, first).map((p) => p.age)).toEqual([8, 4, 2]);
    expect(requestPrecedents(behavior, second)).toEqual([{ actor: 'orc', intent: 'hide', age: 7, weight: 1 }]);
  });

  it('changes nothing the agent recalls, whatever the profile says', () => {
    const registry = compiled(TOLD);
    const match = playing(registry);
    const before = JSON.stringify([match.request().recall, match.state, match.log]);
    for (const memory of [{ length: 0 }, { length: 1 }, { decay: '0' }]) {
      requestPrecedents(behaviorOf(registry, { behaviors: { one: { memory } } }), match.request());
    }
    expect(JSON.stringify([match.request().recall, match.state, match.log])).toBe(before);
    expect(match.request().recall.acted).toHaveLength(3);
  });
});

describe('the kit\'s `witness` pattern', () => {
  const recalled = (told: readonly Told[], slots?: number, index = 0) => {
    const match = playing(compiled(told, 10, slots));
    if (index === 1) {
      match.choose({ intent: 'hide' });
      match.advance();
    }
    return match.request().recall.acted.map(({ key, fields }) => [key, fields.who, fields.did, fields.at]);
  };

  it('tells one witness of one action, at the next key of its own ring', () => {
    expect(recalled([[0, 'orc', 'fire', 1], [1, 'rat', 'hide', 2]])).toEqual([['1', 'orc', 'fire', 1]]);
    // The count is each witness's own: what the other was told moves nothing here.
    expect(recalled([[0, 'orc', 'fire', 1], [1, 'rat', 'hide', 2]], undefined, 1)).toEqual([['1', 'rat', 'hide', 2]]);
  });

  it('replaces the oldest once `slots` are full, 32 by default', () => {
    const told: Told[] = Array.from({ length: 34 }, (_, at) => [0, 'orc', 'fire', at]);
    expect(recalled(told)).toHaveLength(32);
    expect(recalled(told.slice(0, 3), 2).map(([, , , at]) => at)).toEqual([1, 2]);
  });
});

describe('what is refused when the set compiles (INV-2)', () => {
  it('refuses `precedents` or an entry of `actors` missing what it needs', () => {
    for (const member of ['each', 'in', 'actor', 'intent']) {
      expect(() => compileBehaviors(compiled(), set({ precedents: { ...reading, [member]: undefined } })), member).toThrow(CompileError);
    }
    const entry = { each: 'c', in: 'recall.seen', key: 'c.key' };
    for (const member of ['each', 'in', 'key']) {
      const lacking = Object.fromEntries(Object.entries(entry).filter(([name]) => name !== member));
      expect(() => compileBehaviors(compiled(), set({ actors: [lacking] })), member).toThrow(CompileError);
    }
  });

  it('refuses an expression outside evidence scope, and a reserved `each`', () => {
    expect(refusedAt({ precedents: { ...reading, age: 'game.round' } })).toEqual(['precedents.age']);
    for (const each of ['actor', 'recall', 'all']) {
      expect(refusedAt({ precedents: { ...reading, each } }), each).toEqual(['precedents.each']);
      expect(refusedAt({ actors: [{ each, in: 'recall.seen', key: "'x'" }] }), each).toEqual(['actors.0.each']);
    }
  });

  it('refuses a value of the wrong type', () => {
    expect(refusedAt({ precedents: { ...reading, in: '1' } })).toEqual(['precedents.in']);
    expect(refusedAt({ precedents: { ...reading, actor: 'r.fields.at' } })).toEqual(['precedents.actor']);
    expect(refusedAt({ precedents: { ...reading, age: "'old'" } })).toEqual(['precedents.age']);
    for (const member of ['key', 'archetype', 'kind']) {
      expect(refusedAt({ actors: [{ each: 'c', in: 'recall.seen', key: 'c.key', [member]: '1' }] }), member).toEqual([`actors.0.${member}`]);
    }
    expect(refusedAt({ behaviors: { one: { memory: { length: 1.5 } } } })).toEqual(['behaviors.one.memory.length']);
    expect(refusedAt({ behaviors: { one: { memory: { decay: "'slow'" } } } })).toEqual(['behaviors.one.memory.decay']);
  });

  it('refuses an `intent` that may name no intent', () => {
    for (const intent of [
      "'leap'", 'r.key', 'r.fields.who', "r.fields.did + ''", "true ? r.fields.did : 'leap'", 'recall.seen[0].fields.mood',
    ]) {
      expect(refusedAt({ precedents: { ...reading, intent } }), intent).toEqual(['precedents.intent']);
    }
    // `mood` is an enum, but one of its values names no intent.
    expect(refusedAt({ precedents: { ...reading, in: 'recall.seen', actor: 'r.key', intent: 'r.fields.mood', age: '0' } }))
      .toEqual(['precedents.intent']);
  });

  it('refuses settings with nothing to read', () => {
    expect(refusedAt({ precedents: undefined, behaviors: { one: { memory: { length: 1 } } } })).toEqual(['behaviors.one.memory']);
    const ageless = { each: 'r', in: 'recall.acted', actor: 'r.fields.who', intent: 'r.fields.did' };
    expect(refusedAt({ precedents: ageless, behaviors: { one: { memory: { decay: { kind: 'linear', halfLife: 1 } } } } }))
      .toEqual(['behaviors.one.memory.decay']);
    compileBehaviors(compiled(), set({ precedents: ageless, behaviors: { one: { memory: { decay: { kind: 'none' } } } } }));
  });
});
