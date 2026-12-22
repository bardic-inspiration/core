// Recognition: an observer's private binding of a report key to an entity.
// What the observer is given names no entity, so meeting the same masked
// stranger twice looks like meeting two; only a report that reuses a key says
// otherwise. Binding, resolving and the view live in src/runtime/recognition.ts.

import { describe, expect, it } from 'vitest';
import { fold, loadScenario, Match, type GameEvent } from '../src/index.ts';
import { compileFormat4 } from '../src/format4.ts';
import { standardKit } from '../src/kit.ts';
import { captureBinding, contactsOf, resolveBinding } from '../src/runtime/recognition.ts';
import { firstDifference, type CapturedDecision } from './experience.ts';
import { tiny, tiny4, tinyScenario } from './helpers.ts';

const at4 = (doc: any): any => ({ ...structuredClone(doc), format: 4 });

/** The tiny ruleset with a `contact` report about a rock, and two rocks to meet. */
const play = (flow: any[]): Match => {
  const doc = tiny4();
  doc.kinds.rock = { fields: { name: { type: 'string', default: 'rock' } } };
  doc.reports = { contact: { subject: 'rock', fields: { description: 'string' } } };
  doc.flow = [{ let: { a: "all.token.filter(t, t.id == 't1')[0]", b: "all.token.filter(t, t.id == 't3')[0]", r1: "all.rock.filter(r, r.id == 'r1')[0]", r2: "all.rock.filter(r, r.id == 'r2')[0]" } }, ...flow];
  const scenario = at4(tinyScenario());
  scenario.entities.push({ id: 't3', kind: 'token', fields: { owner: 'a', color: 'red' } }, { id: 'r1', kind: 'rock' }, { id: 'r2', kind: 'rock' });
  const registry = compileFormat4({ kit: at4(standardKit), base: doc, extensions: [] });
  const match = new Match(registry, loadScenario(registry, scenario), 'seed');
  expect(match.advance()).toBeNull();
  return match;
};

const meet = (to: string, key: string, subject: string) => ({
  observe: { to, report: 'contact', key: `'${key}'`, subject, with: { description: "'a person in a mask'" } },
});
const seen = (match: Match, agent: string): CapturedDecision => ({ request: { contacts: contactsOf(match.state, agent) } });

describe('what an observer is given', () => {
  it('names the key and the fields, and no entity', () => {
    const match = play([meet('a', 'masked', 'r1')]);
    expect(contactsOf(match.state, 't1')).toEqual([{ report: 'contact', key: 'masked', fields: { description: 'a person in a mask' } }]);
    expect(JSON.stringify(contactsOf(match.state, 't1'))).not.toMatch(/r1|created|subject/);
  });

  it('is equal whether two masked encounters are one person or two', () => {
    const same = play([meet('a', 'masked', 'r1'), meet('a', 'guest', 'r1')]);
    const different = play([meet('a', 'masked', 'r1'), meet('a', 'guest', 'r2')]);
    // The control: the runs really differ, in the private binding the observer is never given.
    expect(same.state.experience.t1.contact.guest.current!.subject).not.toEqual(different.state.experience.t1.contact.guest.current!.subject);
    expect(firstDifference([seen(same, 't1')], [seen(different, 't1')])).toBeNull();
  });

  it('differs once a report reuses a key, because that asserts recognition', () => {
    const recognized = play([meet('a', 'masked', 'r1'), { withdraw: { to: 'a', report: 'contact' } }, meet('a', 'masked', 'r1')]);
    const strangers = play([meet('a', 'masked', 'r1'), { withdraw: { to: 'a', report: 'contact' } }, meet('a', 'guest', 'r1')]);
    expect(firstDifference([seen(recognized, 't1')], [seen(strangers, 't1')])).toMatchObject({ path: ['request', 'contacts', 0, 'key'] });
  });

  it('lists contacts in UTF-16 key order, whatever order they were delivered in', () => {
    const keys = (match: Match) => contactsOf(match.state, 't1').map((contact) => contact.key);
    const ahead = play([meet('a', 'masked', 'r1'), meet('a', 'guest', 'r2'), meet('a', '10', 'r1'), meet('a', '9', 'r2')]);
    const behind = play([meet('a', '9', 'r2'), meet('a', 'guest', 'r2'), meet('a', 'masked', 'r1'), meet('a', '10', 'r1')]);
    expect(keys(ahead)).toEqual(['10', '9', 'guest', 'masked']);
    expect(firstDifference([seen(ahead, 't1')], [seen(behind, 't1')])).toBeNull();
    // A key withdrawn and delivered again keeps its place.
    expect(keys(play([meet('a', 'masked', 'r1'), meet('a', 'guest', 'r2'), { withdraw: { to: 'a', report: 'contact', key: "'guest'" } }, meet('a', 'guest', 'r2')])))
      .toEqual(['guest', 'masked']);
  });

  it('leaves out reports with no subject', () => {
    expect(contactsOf(fold([]), 't1')).toEqual([]);
  });

});

describe('bindings', () => {
  it('belong to one observer: another agent, even on the same seat, holds its own', () => {
    const match = play([meet('a', 'masked', 'r1'), meet('b', 'masked', 'r2')]);
    expect(captureBinding(match.state, 't1', 'contact', 'masked')?.id).toBe('r1');
    expect(captureBinding(match.state, 't3', 'contact', 'masked')?.id).toBe('r2');
    expect(captureBinding(match.state, 't2', 'contact', 'masked')).toBeUndefined();
    expect(match.state.entities.t1.fields.owner).toBe(match.state.entities.t3.fields.owner);
  });

  it('are copies: rebinding a key leaves an earlier capture alone', () => {
    const early = play([meet('a', 'masked', 'r1')]);
    const before = captureBinding(early.state, 't1', 'contact', 'masked')!;
    const later = play([meet('a', 'masked', 'r1'), meet('a', 'masked', 'r2')]);
    expect(captureBinding(later.state, 't1', 'contact', 'masked')?.id).toBe('r2');
    expect(before.id).toBe('r1');
    expect(Object.isFrozen(before)).toBe(true);
    expect(resolveBinding(later.state, later.log, before)).toBe('r1');
  });

  it('cannot be taken from a withdrawn key', () => {
    const match = play([meet('a', 'masked', 'r1'), { withdraw: { to: 'a', report: 'contact', key: "'masked'" } }]);
    expect(captureBinding(match.state, 't1', 'contact', 'masked')).toBeUndefined();
    expect(contactsOf(match.state, 't1')).toEqual([]);
  });

  it('stay current after the subject is destroyed, and then resolve to nothing', () => {
    const match = play([meet('a', 'masked', 'r1')]);
    const binding = captureBinding(match.state, 't1', 'contact', 'masked')!;
    expect(resolveBinding(match.state, match.log, binding)).toBe('r1');
    const gone = play([meet('a', 'masked', 'r1'), { destroy: 'r1' }]);
    expect(contactsOf(gone.state, 't1')).toHaveLength(1);
    expect(captureBinding(gone.state, 't1', 'contact', 'masked')).toEqual(binding);
    expect(resolveBinding(gone.state, gone.log, binding)).toBeNull();
  });

  it('do not reach a new entity that reuses the id', () => {
    const log: GameEvent[] = [
      { t: 'create', id: 't1', kind: 'token', fields: {} },
      { t: 'create', id: 'r1', kind: 'rock', fields: {} },
      { t: 'observe', agent: 't1', report: 'contact', key: 'masked', fields: {}, subject: { id: 'r1', created: 1 } },
      { t: 'destroy', id: 'r1' },
      { t: 'create', id: 'r1', kind: 'rock', fields: {} },
    ].map((event, seq) => ({ ...event, seq }) as GameEvent);
    const state = fold(log);
    const binding = captureBinding(state, 't1', 'contact', 'masked')!;
    expect(state.entities.r1).toBeDefined();
    expect(resolveBinding(state, log, binding)).toBeNull();
    expect(resolveBinding(fold(log.slice(0, 3)), log.slice(0, 3), binding)).toBe('r1');
  });

  it('are not kept in what is recalled', () => {
    const match = play([meet('a', 'masked', 'r1')]);
    expect(match.state.experience.t1.contact.masked.base).toEqual({ description: 'a person in a mask' });
  });
});
