// Editing what an agent recalls: forget, replace, fabricate and restore, with what was observed left in the log.

import { describe, expect, it } from 'vitest';
import { compileExpression, fold, loadScenario as loadScenarioWith, Match, RuleError, type GameEvent, type Registry } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { refusal, tiny, tiny4, tinyScenario } from './helpers.ts';

const at4 = (doc: any): any => ({ ...structuredClone(doc), format: 4 });
const kit4 = at4(standardKit);

const ruleset = (flow: any[]): any => {
  const doc = tiny4();
  doc.reports = {
    shot: { fields: { square: 'string', hit: 'bool' } },
    moves: { recall: false, fields: { n: 'int' } },
  };
  doc.flow = flow;
  return doc;
};
const scenarioDoc = (): any => at4(tinyScenario());
const build = (flow: any[]): { registry: Registry; match: Match } => {
  const registry = compileFormat4({ kit: kit4, base: ruleset(flow), extensions: [] });
  return { registry, match: new Match(registry, loadScenarioWith(registry, scenarioDoc()), 'seed') };
};

const A = "all.token.filter(t, t.id == 't1')[0]";
const shot = (key: string, hit = 'true') => ({ observe: { to: 'a', report: 'shot', key: `'${key}'`, with: { square: `'${key}'`, hit } } });
const forget = (key?: string) => ({ forget: { to: 'a', report: 'shot', ...(key === undefined ? {} : { key: `'${key}'` }) } });
const replace = (key: string, hit = 'false') => ({ replaceMemory: { to: 'a', report: 'shot', key: `'${key}'`, with: { square: "'z'", hit } } });
const fabricate = (key: string, hit = 'true') => ({ fabricate: { to: 'a', report: 'shot', key: `'${key}'`, with: { square: "'f'", hit } } });
const restore = (key: string) => ({ restoreMemory: { to: 'a', report: 'shot', key: `'${key}'` } });
const run = (...flow: any[]): Match => {
  const { match } = build([{ let: { a: A } }, ...flow]);
  expect(match.advance()).toBeNull();
  return match;
};
const code = (run: () => unknown): string | undefined => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    return (error as RuleError).code;
  }
  return undefined;
};
const recall = (match: Match, registry: Registry, source = 'recallOf(all.token[0]).shot.map(r, r.key + "=" + r.fields.square + ":" + string(r.fields.hit))'): unknown =>
  compileExpression(registry, source).evaluate(match.state, loadScenarioWith(registry, scenarioDoc()), {});
const recalled = (match: Match): unknown => {
  const held = match.state.experience.t1?.shot ?? {};
  return Object.fromEntries(Object.entries(held).flatMap(([key, entry]) => {
    const fields = entry.edit ? entry.edit.fields : entry.base;
    return fields ? [[key, fields.hit]] : [];
  }));
};

describe('editing recall', () => {
  it('forgets, replaces, fabricates and restores in sequence, and every prefix folds to the same recall', () => {
    const match = run(shot('a'), forget('a'), replace('a'), fabricate('b'), restore('a'), restore('b'));
    const memory = match.log.filter((event) => event.t === 'memory').map((event) => (event as any).op);
    expect(memory).toEqual(['forget', 'replaceMemory', 'fabricate', 'restoreMemory', 'restoreMemory']);
    // Every prefix folds to the recall its last edit left.
    const at = (op: number): unknown => recalled({ state: fold(match.log.slice(0, match.log.findIndex((event, i) => (event as any).t === 'memory' && match.log.slice(0, i + 1).filter((e) => e.t === 'memory').length === op) + 1)) } as Match);
    expect(at(1)).toEqual({});
    expect(at(2)).toEqual({ a: false });
    expect(at(3)).toEqual({ a: false, b: true });
    expect(at(4)).toEqual({ a: true, b: true });
    expect(at(5)).toEqual({ a: true });
    expect(match.state.experience.t1.shot.a.base).toEqual({ square: 'a', hit: true });
  });

  it('leaves the observation in the log unchanged, and needs no world event', () => {
    const match = run(shot('a'), replace('a'), fabricate('b'));
    const observed = match.log.filter((event) => event.t === 'observe');
    expect(observed).toHaveLength(1);
    expect(observed[0]).toMatchObject({ key: 'a', fields: { square: 'a', hit: true } });
    const world = (of: Match) => of.log.filter((event) => ['global', 'set', 'create', 'destroy', 'link', 'unlink', 'ground'].includes(event.t));
    expect(world(match)).toEqual(world(run(shot('a'))));
  });

  it('clears the edit when the key is observed again', () => {
    const match = run(shot('a'), replace('a'), shot('a', 'false'));
    expect(match.state.experience.t1.shot.a).toEqual({ current: { fields: { square: 'a', hit: false } }, base: { square: 'a', hit: false } });
  });

  it('a new edit supersedes the active one', () => {
    const match = run(shot('a'), replace('a'), fabricate('a', 'true'), forget('a'));
    expect(match.state.experience.t1.shot.a.edit).toEqual({});
    expect(recalled(match)).toEqual({});
  });

  it('forget without a key hides every recalled value in one entry, and does nothing when there are none', () => {
    const none = run(forget());
    expect(none.log.filter((event) => event.t === 'memory')).toEqual([]);
    const match = run(shot('a'), shot('b'), fabricate('c'), forget());
    const entries = match.log.filter((event) => event.t === 'memory') as any[];
    expect(entries.filter((event) => event.op === 'forget')).toHaveLength(1);
    expect(entries.find((event) => event.op === 'forget').key).toBeUndefined();
    expect(recalled(match)).toEqual({});
    expect(match.state.experience.t1.shot.a.current).toBeDefined();
  });

  it('removes a fabrication on restore, leaving nothing behind', () => {
    const match = run(fabricate('b'), restore('b'));
    expect(match.state.experience).toEqual({});
  });

  it('keeps what an agent holds apart from what it recalls when the report is withdrawn', () => {
    const match = run(shot('a'), fabricate('a', 'false'), { withdraw: { to: 'a', report: 'shot' } });
    expect(match.state.experience.t1.shot.a).toEqual({ base: { square: 'a', hit: true }, edit: { fields: { square: 'f', hit: false } } });
  });
});

describe('what an edit refuses, before writing', () => {
  const refuses = (...flow: any[]) => {
    const { match } = build([{ let: { a: A } }, ...flow]);
    expect(code(() => match.advance())).toBe('invalid-value');
    // Only the edits before the refused one were written.
    const edits = flow.filter((effect) => ['forget', 'replaceMemory', 'fabricate', 'restoreMemory'].some((op) => op in effect));
    expect(match.log.filter((event) => event.t === 'memory')).toHaveLength(edits.length - 1);
  };
  it('forgetting a key with nothing recalled', () => refuses(forget('a')));
  it('forgetting a key already forgotten', () => refuses(shot('a'), forget('a'), forget('a')));
  it('replacing a key with no observation', () => refuses(replace('a')));
  it('replacing a fabrication', () => refuses(fabricate('a'), replace('a')));
  it('restoring a key with no edit', () => refuses(shot('a'), restore('a')));
  it('an empty key', () => refuses(fabricate('')));
  it('a dead agent', () => refuses({ destroy: 'a' }, fabricate('a')));
});

describe('recallOf', () => {
  it('lists typed entries in UTF-16 key order, whatever the order they were made in', () => {
    const { match, registry } = build([{ let: { a: A } }, shot('b'), shot('a'), fabricate('é'), shot('B'), replace('a'), forget('b')]);
    expect(match.advance()).toBeNull();
    expect(recall(match, registry)).toEqual(['B=B:true', 'a=z:false', 'é=f:true']);
  });

  it('exposes a fabricated value the same as an observed one', () => {
    const { match, registry } = build([{ let: { a: A } }, shot('a'), fabricate('b', 'true')]);
    expect(match.advance()).toBeNull();
    expect(recall(match, registry, 'recallOf(all.token[0]).shot.map(r, r.fields.hit)')).toEqual([true, true]);
    expect(recall(match, registry, 'recallOf(all.token[1]).shot.size()')).toBe(0);
  });

  it('keeps every key, however many an agent holds', () => {
    const keys = Array.from({ length: 300 }, (_, i) => `k${i}`);
    const { match, registry } = build([{ let: { a: A } }, ...keys.map((key) => shot(key))]);
    expect(match.advance()).toBeNull();
    expect(recall(match, registry, 'recallOf(all.token[0]).shot.size()')).toBe(300);
  });
});

describe('a rule that reads recall', () => {
  const doc = (change: (doc: any) => void, flow: any[]): any => {
    const base = ruleset([{ let: { a: A } }, ...flow]);
    base.globals.seen = { type: 'list<int>', default: [] };
    change(base);
    return base;
  };
  const note = { set: { 'game.seen': 'game.seen + [a.recalls]' } };

  it('sees each edit in a derived value read before and after it', () => {
    const base = doc((d) => { d.kinds.token.derived.recalls = { type: 'int', value: 'recallOf(self).shot.size()' }; },
      [note, shot('k'), note, forget('k'), note, restore('k'), note, fabricate('f'), note, { withdraw: { to: 'a', report: 'shot', key: "'k'" } }, note]);
    const registry = compileFormat4({ kit: kit4, base, extensions: [] });
    const match = new Match(registry, loadScenarioWith(registry, scenarioDoc()), 'seed');
    expect(match.advance()).toBeNull();
    expect(match.state.game.seen).toEqual([0, 1, 0, 1, 2, 2]);
  });

  it('ends play once what is recalled meets an end condition', () => {
    const registry = compileFormat4({ kit: kit4, base: doc(() => {}, [{ set: { 'game.turns': '1' } }, shot('k'), { evaluateEnd: 'recalled' }, { set: { 'game.turns': '2' } }]), extensions: [] });
    const scenario = scenarioDoc();
    scenario.end = [{ at: 'recalled', when: 'recallOf(all.token[0]).shot.size() > 0', outcome: { turns: 'game.turns' } }];
    const match = new Match(registry, loadScenarioWith(registry, scenario), 'seed');
    expect(match.advance()).toBeNull();
    expect(match.outcome).toEqual({ turns: 1 });
  });
});

describe('a type with no recall', () => {
  const refused = (op: string) => refusal(() => compileFormat4({
    kit: kit4,
    base: ruleset([{ let: { a: A } }, { [op]: { to: 'a', report: 'moves', key: "'k'", ...(op === 'replaceMemory' || op === 'fabricate' ? { with: { n: '1' } } : {}) } }]),
    extensions: [],
  }));
  it.each(['forget', 'replaceMemory', 'fabricate', 'restoreMemory'])('refuses %s', (op) => {
    expect(refused(op)).toMatch(/current evidence only/);
  });
  it('has no member in recallOf', () => {
    const { registry } = build([]);
    expect(() => compileExpression(registry, 'recallOf(all.token[0]).moves')).toThrow();
  });
});
