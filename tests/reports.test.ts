// Reports as logged evidence: `observe` and `withdraw` at their place in an
// effect list, and each agent's evidence rebuilt from the log alone.

import { describe, expect, it } from 'vitest';
import { apply, fold, loadScenario as loadScenarioWith, Match, RuleError, type GameEvent, type Registry } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { choose, refusal, tiny, tiny4, tinyScenario } from './helpers.ts';

const at4 = (doc: any): any => ({ ...structuredClone(doc), format: 4 });
const kit4 = at4(standardKit);

/** The tiny ruleset with three reports, a rock to be about, and `flow` as its flow. */
const ruleset = (flow: any[], change: (doc: any) => void = () => {}): any => {
  const doc = tiny4();
  doc.kinds.rock = { fields: { name: { type: 'string', default: 'rock' } } };
  doc.reports = {
    shot: { fields: { square: 'string', hit: 'bool' } },
    contact: { subject: 'rock', fields: { description: 'string' } },
    seen: { fields: { color: 'color' } },
    moves: { recall: false, fields: { n: 'int' } },
  };
  doc.intents.look = { actor: 'token', effects: [{ observe: { to: 'actor', report: 'shot', key: "'a'", with: { square: "'a'", hit: 'true' } } }] };
  doc.flow = flow;
  change(doc);
  return doc;
};
const scenarioDoc = (): any => {
  const doc = at4(tinyScenario());
  doc.entities.push({ id: 't3', kind: 'token', fields: { owner: 'a', color: 'red' } }, { id: 'r1', kind: 'rock' });
  return doc;
};
const build = (flow: any[], change?: (doc: any) => void): { registry: Registry; match: Match } => {
  const registry = compileFormat4({ kit: kit4, base: ruleset(flow, change), extensions: [] });
  return { registry, match: new Match(registry, loadScenarioWith(registry, scenarioDoc()), 'seed') };
};
const finish = (flow: any[], change?: (doc: any) => void): Match => {
  const { match } = build(flow, change);
  expect(match.advance()).toBeNull();
  return match;
};

const shot = (to: string, key = "'a'", hit = 'true') => ({ observe: { to, report: 'shot', key, with: { square: "'a'", hit } } });
const withdraw = (to: string, report = 'shot', key?: string) => ({ withdraw: { to, report, ...(key === undefined ? {} : { key }) } });
const tags = (match: Match, ...of: string[]): GameEvent[] => match.log.filter((event) => of.includes(event.t));
const code = (run: () => unknown): string | undefined => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    return (error as RuleError).code;
  }
  return undefined;
};

describe('observe', () => {
  it('delivers to one agent, and logs one entry with its fields', () => {
    const match = finish([shot("all.token.filter(t, t.id == 't1')[0]")]);
    expect(tags(match, 'observe')).toMatchObject([{ t: 'observe', agent: 't1', report: 'shot', key: 'a', fields: { square: 'a', hit: true } }]);
    expect(match.state.experience).toEqual({
      t1: { shot: { a: { current: { fields: { square: 'a', hit: true } }, base: { square: 'a', hit: true } } } },
    });
  });

  it('gives nothing to an agent it is not addressed to, even one that shares the seat', () => {
    const match = finish([{ each: 't', in: "all.token.filter(t, t.id == 't1')", do: [shot('t')] }]);
    expect(Object.keys(match.state.experience)).toEqual(['t1']);
    expect(match.state.entities.t3.fields.owner).toBe(match.state.entities.t1.fields.owner);
  });

  it('replaces the current report at its key, and logs a repeated value again', () => {
    const match = finish([{ let: { a: "all.token.filter(t, t.id == 't1')[0]" } }, shot('a'), shot('a'), shot('a', "'a'", 'false'), shot('a', "'b'")]);
    expect(tags(match, 'observe')).toHaveLength(4);
    expect(match.state.experience.t1.shot.a.current?.fields).toEqual({ square: 'a', hit: false });
    expect(Object.keys(match.state.experience.t1.shot)).toEqual(['a', 'b']);
  });

  it('logs the intent it runs under as its cause', () => {
    const { match } = build([{ prompt: { agent: "all.token.filter(t, t.id == 't1')[0]", offer: ['look'] } }]);
    choose(match, 'a', 'look', {});
    expect(match.advance()).toBeNull();
    const [intent] = tags(match, 'intent');
    expect(tags(match, 'observe')).toMatchObject([{ agent: 't1', cause: intent.seq }]);
  });

  it('delivers to each agent in authored order', () => {
    const match = finish([{ each: 't', in: 'all.token', do: [shot('t')] }]);
    expect(tags(match, 'observe').map((event) => (event as any).agent)).toEqual(['t1', 't2', 't3']);
  });

  it('marks an entry of a type with no recall, and keeps nothing to recall', () => {
    const match = finish([{ let: { a: "all.token.filter(t, t.id == 't1')[0]" } }, { observe: { to: 'a', report: 'moves', key: "'turn'", with: { n: '2' } } }]);
    expect(tags(match, 'observe')).toMatchObject([{ report: 'moves', recall: false, fields: { n: 2 } }]);
    expect(match.state.experience.t1.moves.turn).toEqual({ current: { fields: { n: 2 } } });
  });

  it('records the subject with the entry that created it', () => {
    const match = finish([
      { let: { a: "all.token.filter(t, t.id == 't1')[0]", r: "all.rock[0]" } },
      { observe: { to: 'a', report: 'contact', key: "'masked'", subject: 'r', with: { description: "'a mask'" } } },
    ]);
    const created = match.log.find((event) => event.t === 'create' && event.id === 'r1')!.seq;
    expect(tags(match, 'observe')).toMatchObject([{ subject: { id: 'r1', created } }]);
    expect(match.state.experience.t1.contact.masked.current).toEqual({ fields: { description: 'a mask' }, subject: { id: 'r1', created } });
  });
});

describe('what observe refuses', () => {
  const first = "all.token.filter(t, t.id == 't1')[0]";
  const refuses = (flow: any[], change?: (doc: any) => void) => {
    const { match } = build(flow, change);
    expect(code(() => match.advance())).toBe('invalid-value');
    expect(tags(match, 'observe')).toEqual([]);
    expect(match.state.experience).toEqual({});
  };

  it('a dead observer', () => refuses([{ let: { a: first } }, { destroy: 'a' }, shot('a')]));
  it('an empty key', () => refuses([{ let: { a: first } }, shot('a', "''")]));
  it('a field value its type does not hold', () =>
    refuses([{ let: { a: first } }, { observe: { to: 'a', report: 'seen', key: "'k'", with: { color: "'green'" } } }]));
  it('a dead subject', () =>
    refuses([
      { let: { a: first, r: 'all.rock[0]' } }, { destroy: 'r' },
      { observe: { to: 'a', report: 'contact', key: "'k'", subject: 'r', with: { description: "'x'" } } },
    ]));
  it('a delivery that fails after another field was evaluated, with no partial entry', () =>
    refuses([{ let: { a: first } }, { observe: { to: 'a', report: 'seen', key: "'k'", with: { color: "'red' + 'x'" } } }]));
});

describe('what the compiler refuses', () => {
  const refused = (flow: any[]) => refusal(() => compileFormat4({ kit: kit4, base: ruleset(flow), extensions: [] }));
  const all = "all.token[0]";
  it.each([
    ['an unknown report', [{ observe: { to: all, report: 'nope', key: "'k'", with: {} } }], /ruleset\.flow\.0\.observe\.report/],
    ['a missing field', [{ observe: { to: all, report: 'shot', key: "'k'", with: { square: "'a'" } } }], /needs "hit"/],
    ['an unknown field', [{ observe: { to: all, report: 'shot', key: "'k'", with: { square: "'a'", hit: 'true', extra: '1' } } }], /observe\.with\.extra/],
    ['a field of the wrong type', [{ observe: { to: all, report: 'shot', key: "'k'", with: { square: '1', hit: 'true' } } }], /observe\.with\.square/],
    ['a missing subject', [{ observe: { to: all, report: 'contact', key: "'k'", with: { description: "'x'" } } }], /give its subject/],
    ['a subject of another kind', [{ observe: { to: all, report: 'contact', key: "'k'", subject: all, with: { description: "'x'" } } }], /observe\.subject/],
    ['a subject nothing declares', [{ observe: { to: all, report: 'shot', key: "'k'", subject: 'all.rock[0]', with: { square: "'a'", hit: 'true' } } }], /has no subject/],
    ['an observer that is not an agent', [{ observe: { to: 'all.rock[0]', report: 'shot', key: "'k'", with: { square: "'a'", hit: 'true' } } }], /observe\.to/],
    ['a key that is not a string', [shot(all, '1')], /observe\.key/],
    ['a withdraw of an unknown report', [withdraw(all, 'nope')], /withdraw\.report/],
  ])('refuses %s', (_name, flow, message) => {
    expect(refused(flow)).toMatch(message);
  });

  it('refuses the effects in format 3', () => {
    const doc = tiny();
    doc.flow = [{ observe: { to: 'all.token[0]', report: 'shot', key: "'k'", with: {} } }];
    expect(refusal(() => compileFormat4({ kit: standardKit, base: doc, extensions: [] }))).toMatch(/format/);
  });
});

describe('withdraw', () => {
  const first = "all.token.filter(t, t.id == 't1')[0]";
  const held = (match: Match) => match.state.experience.t1?.shot;

  it('removes the report at its key', () => {
    const match = finish([{ let: { a: first } }, shot('a', "'a'"), shot('a', "'b'"), withdraw('a', 'shot', "'a'")]);
    expect(tags(match, 'withdraw')).toMatchObject([{ agent: 't1', report: 'shot', key: 'a' }]);
    expect(held(match)!.a.current).toBeUndefined();
    expect(held(match)!.b.current).toBeDefined();
  });

  it('removes every report of the type without a key, in one entry', () => {
    const match = finish([{ let: { a: first } }, shot('a', "'a'"), shot('a', "'b'"), withdraw('a')]);
    expect(tags(match, 'withdraw')).toHaveLength(1);
    expect(tags(match, 'withdraw')[0]).not.toHaveProperty('key');
    expect(Object.values(held(match)!).every((entry) => entry.current === undefined)).toBe(true);
  });

  it('leaves another type and another agent alone', () => {
    const match = finish([
      { each: 't', in: 'all.token', do: [shot('t')] },
      { let: { a: first } },
      { observe: { to: 'a', report: 'moves', key: "'k'", with: { n: '1' } } },
      withdraw('a'),
    ]);
    expect(match.state.experience.t1.moves.k.current).toBeDefined();
    expect(match.state.experience.t2.shot.a.current).toBeDefined();
  });

  it('writes nothing when nothing is held', () => {
    const match = finish([{ let: { a: first } }, withdraw('a'), withdraw('a', 'shot', "'a'"), shot('a'), withdraw('a', 'shot', "'z'"), withdraw('a', 'moves')]);
    expect(tags(match, 'withdraw')).toEqual([]);
  });

  it('drops the entry of a type with no recall', () => {
    const match = finish([{ let: { a: first } }, { observe: { to: 'a', report: 'moves', key: "'k'", with: { n: '1' } } }, withdraw('a', 'moves')]);
    expect(match.state.experience).toEqual({});
  });

  it('refuses a dead observer', () => {
    const { match } = build([{ let: { a: first } }, { destroy: 'a' }, withdraw('a')]);
    expect(code(() => match.advance())).toBe('invalid-value');
  });
});

describe('evidence rebuilt from the log', () => {
  const first = "all.token.filter(t, t.id == 't1')[0]";

  it('keeps a reveal and a withdrawal with no prompt between them, and folds every prefix', () => {
    const match = finish([{ let: { a: first } }, shot('a'), withdraw('a'), shot('a', "'b'")]);
    const events = tags(match, 'observe', 'withdraw').map((event) => event.t);
    expect(events).toEqual(['observe', 'withdraw', 'observe']);
    const held = match.log.map((_, length) => fold(match.log.slice(0, length + 1)).experience.t1?.shot);
    const seen = (prefix: any) => Object.entries(prefix ?? {}).filter(([, entry]: any) => entry.current).map(([key]) => key);
    const at = (tag: string, n: number) => match.log.findIndex((event, i) => event.t === tag && match.log.slice(0, i + 1).filter((e) => e.t === tag).length === n);
    expect(seen(held[at('observe', 1)])).toEqual(['a']);
    expect(seen(held[at('withdraw', 1)])).toEqual([]);
    expect(seen(held[at('observe', 2)])).toEqual(['b']);
    expect(fold([]).experience).toEqual({});
    expect(fold(match.log)).toEqual(match.state);
  });

  it('drops a destroyed observer and leaves the log, and shares what it does not change', () => {
    const match = finish([{ each: 't', in: 'all.token', do: [shot('t')] }, { destroy: first }]);
    expect(tags(match, 'observe')).toHaveLength(3);
    expect(match.state.experience.t1).toBeUndefined();
    const before = fold(match.log.filter((event) => event.t !== 'destroy'));
    const after = apply(before, { t: 'destroy', id: 't1' });
    expect(after.experience.t2).toBe(before.experience.t2);
    expect(after.experience.t3).toBe(before.experience.t3);
  });

  it.each(['__proto__', 'constructor', 'toString'])('keeps a key named %s as a key of its own, and no object gains it', (name) => {
    const key = `'${name}'`;
    const match = finish([
      { let: { a: first } }, withdraw('a', 'shot', key), shot('a', key), shot('a', key, 'false'),
      { forget: { to: 'a', report: 'shot', key } }, { restoreMemory: { to: 'a', report: 'shot', key } }, withdraw('a', 'shot', key),
    ]);
    expect(tags(match, 'observe', 'withdraw', 'memory').map((event) => event.t)).toEqual(['observe', 'observe', 'memory', 'memory', 'withdraw']);
    const held = match.state.experience.t1.shot;
    expect(Object.keys(held)).toEqual([name]);
    expect(Object.getOwnPropertyDescriptor(held, name)?.value).toEqual({ base: { square: 'a', hit: false } });
    expect(Object.getPrototypeOf(held)).toBe(Object.prototype);
    for (const object of [Object.prototype, Object, Function.prototype, Object.prototype.toString]) {
      expect(Object.hasOwn(object, 'current') || Object.hasOwn(object, 'base') || Object.hasOwn(object, 'edit'), name).toBe(false);
    }
    expect(fold(match.log)).toEqual(match.state);
    expect(Object.keys(fold(match.log).experience.t1.shot)).toEqual([name]);
  });

  it('keeps a report type named for an Object property apart from the property', () => {
    const match = finish([{ let: { a: first } }, { observe: { to: 'a', report: 'constructor', key: "'k'", with: { n: '1' } } }],
      (doc) => { doc.reports.constructor = { fields: { n: 'int' } }; });
    expect(Object.keys(match.state.experience.t1)).toEqual(['constructor']);
    expect(match.state.experience.t1.constructor).toEqual({ k: { current: { fields: { n: 1 } }, base: { n: 1 } } });
    expect(Object.hasOwn(Object, 'k')).toBe(false);
  });

  it('shares the evidence of other agents across a write', () => {
    const match = finish([{ each: 't', in: 'all.token', do: [shot('t')] }]);
    const before = match.state;
    const next = apply(before, { t: 'observe', agent: 't1', report: 'shot', key: 'z', fields: { square: 'z', hit: false } });
    expect(next.experience.t2).toBe(before.experience.t2);
    expect(next.experience.t1).not.toBe(before.experience.t1);
  });
});
