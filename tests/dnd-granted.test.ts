// What items grant (SRD 5.2 "Magic Items"): an item's `grants` name spells whose lasting fields reach its bearer.
// Each test names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { registry, rule, table, value, withModule, type Who } from './dnd-table.ts';

const power = (id: string, fields: Record<string, unknown>) =>
  ({ id, kind: 'spell', fields: { name: id, level: 0, form: 'special', ...fields } });
const item = (id: string, fields: Record<string, unknown>) => ({ id, kind: 'item', fields: { name: id, ...fields } });

function bearer(items: ReturnType<typeof item>[], powers: ReturnType<typeof power>[], who: Partial<Who> = {}, reg = registry) {
  return table([{ id: 'a', side: 'red', at: [1, 2], ...who }, { id: 'b', side: 'blue' }], {
    reg, initiative: [20, 1],
    entities: [...powers, ...items],
    links: items.map((one) => ({ rel: 'holds', from: 'a', to: one.id })),
  });
}

describe('what an item grants', () => {
  it('gives a Fly Speed, Swim Speed, Climb Speed and hovering', () => {
    const match = bearer(
      [item('wings-item', { grants: ['wings'] })],
      [power('wings', { grantsFly: 60, grantsSwim: 30, grantsClimb: 30, grantsHover: true, grantsSpiderClimb: true })],
    );
    match.advance();
    expect(['curFly', 'curSwim', 'curClimb', 'canHover', 'spider'].map((path) => value(match, 'a', path))).toEqual([60, 30, 30, true, true]);
  });

  it('gives a sense, added to Darkvision where it says, and ignores Difficult Terrain', () => {
    const match = bearer(
      [item('goggles-item', { grants: ['goggles', 'boots'] })],
      [power('goggles', { grantsDarkvision: 60, grantsTruesight: 30 }), power('boots', { ignoresDifficult: true })],
    );
    match.advance();
    expect(['curDarkvision', 'curTruesight', 'surefooted'].map((path) => value(match, 'a', path))).toEqual([60, 30, true]);
  });

  it.each([[0, 60], [60, 120], [120, 180]])('lengthens Darkvision of %i feet to %i', (own, seen) => {
    const match = bearer([item('goggles-item', { grants: ['goggles'] })], [power('goggles', { grantsDarkvision: 60, addsDarkvision: 60 })], { fields: { darkvision: own } });
    match.advance();
    expect(value(match, 'a', 'curDarkvision')).toBe(seen);
  });

  it('halves the flight of one carrying more than the item bears', () => {
    const flight = [power('broom', { grantsFly: 50 })];
    const broom = item('broom-item', { grants: ['broom'], liftSlows: 200 });
    for (const [weight, fly] of [[150, 50], [250, 25]]) {
      const match = bearer([broom], flight, { fields: { weight } });
      match.advance();
      expect(value(match, 'a', 'curFly')).toBe(fly);
    }
  });

  it('adds to the spell attack rolls of its bearer', () => {
    const base = bearer([], [], { fields: { castsAs: 3 } });
    const wand = bearer([item('wand-item', { spellBonus: 1 })], [], { fields: { castsAs: 3 } });
    base.advance();
    wand.advance();
    expect(value(wand, 'a', 'spellAttack')).toBe((value(base, 'a', 'spellAttack') as number) + 1);
  });
});

describe('what an item calls', () => {
  const call = (more: Record<string, unknown> = {}) =>
    power('call', { level: 1, form: 'summon', variants: ['hound'], range: 30, lasts: 60, ...more });
  const hound = { id: 'hound', kind: 'statBlock', fields: { name: 'hound', size: 'medium', cr: '1/8', hitDice: 2, speed: 30, ac: 12, ability: { str: 12, dex: 14, con: 12, int: 3, wis: 12, cha: 6 } } };
  const figurine = item('figurine', { spells: ['call'], spellLevel: { call: 1 } });

  function summoned(more: Record<string, unknown> = {}) {
    const match = table([{ id: 'a', side: 'red', at: [1, 2] }, { id: 'b', side: 'blue' }], {
      blocks: [hound],
      entities: [call(more), figurine],
      links: [{ rel: 'holds', from: 'a', to: 'figurine' }, { rel: 'calls', from: 'call', to: 'hound' }],
    });
    match.advance();
    choose(match, 'a', 'castSummon', { spell: 'call', via: 'figurine' });
    match.advance();
    choose(match, 'a', 'placeAt', { up: 0 });
    match.advance();
    return match;
  }

  it('brings a creature on its side, gone when the time is up', () => {
    const match = summoned();
    const side = () => readState(match.registry, match.scenario, match.state, "all.creature.filter(c, c.id != 'a' && c.id != 'b').map(c, c.side)");
    expect(side()).toEqual(['red']);
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(readState(match.registry, match.scenario, match.state, 'all.creature.filter(c, c.dead).size()')).toBe(1);
  });

  it('may bring one that is under no one', () => {
    const match = summoned({ hostile: true });
    expect(readState(match.registry, match.scenario, match.state, "all.creature.filter(c, c.id != 'a' && c.id != 'b').map(c, c.side)")).toEqual(['uncontrolled']);
  });
});

describe('what an item does that no one casts', () => {
  it('rolls on its table to choose the effect', () => {
    const wild = power('wild', { options: ['first', 'second'], randomly: true, range: 30, form: 'special' });
    const match = table([{ id: 'a', side: 'red', at: [1, 2] }, { id: 'b', side: 'blue' }], {
      entities: [wild, power('first', { applies: 'prone' }), power('second', { applies: 'blinded' }), item('wild-item', { spells: ['wild'] })],
      links: [{ rel: 'holds', from: 'a', to: 'wild-item' }],
      rolls: [2],
    });
    match.advance();
    choose(match, 'a', 'cast', { spell: 'wild', via: 'wild-item', target: 'b' });
    match.advance();
    expect(value(match, 'b', 'conditions')).toEqual(['blinded']);
  });

  it('asks no Concentration where it says so', () => {
    const veil = power('veil', { level: 1, form: 'bestow', range: 30, concentration: true, lasts: 60, applies: 'invisible' });
    const run = (unheld: string[]) => {
      const match = table([{ id: 'a', side: 'red', at: [1, 2] }, { id: 'b', side: 'blue' }], {
        entities: [veil, item('ring-item', { spells: ['veil'], unheld })],
        links: [{ rel: 'holds', from: 'a', to: 'ring-item' }],
      });
      match.advance();
      choose(match, 'a', 'cast', { spell: 'veil', via: 'ring-item', target: 'a' });
      match.advance();
      return value(match, 'a', 'concentrating');
    };
    expect([run([]), run(['veil'])]).toEqual([true, false]);
  });
});

describe('what an item gives and takes back', () => {
  it('leaves one it held aloft to fall', () => {
    const reg = withModule({
      intents: { strip: { actor: 'creature', effects: [{ each: 'it', in: 'actor.holds', do: [{ unlink: { rel: 'holds', from: 'actor', to: 'it' } }] }] } },
      requires: ['core', 'equipment'],
    });
    const wings = [power('wings', { grantsFly: 60 })];
    const match = bearer([item('wings-item', { grants: ['wings'] })], wings, { at: [1, 2, 3], fields: { hold: 'flying' } }, reg);
    match.advance();
    expect(value(match, 'a', 'pos.z')).toBe(3);
    rule(match, 'a', 'strip', {});
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    match.advance();
    expect(value(match, 'a', 'pos.z')).toBe(0);
  });
});

describe('an item whose effect is no one’s spell', () => {
  const held = (one: ReturnType<typeof power>, rolls: number[] = []) => table([{ id: 'a', side: 'red', at: [1, 2] }, { id: 'b', side: 'blue', at: [6, 2] }], {
    initiative: [20, 1], rolls, entities: [one, item('it-item', { spells: [one.id] })], links: [{ rel: 'holds', from: 'a', to: 'it-item' }],
  });
  const at = (match: ReturnType<typeof held>, intent: string, params: Record<string, unknown>) => {
    match.advance();
    choose(match, 'a', intent, { via: 'it-item', ...params });
    match.advance();
    rollSaves(match);
  };

  it('fills an area with a cloud that a strong wind disperses', () => {
    const match = held(power('smoke', { form: 'area', shape: 'sphere', size: 10, range: 60, shroud: 'heavy', disperses: true, lasts: 600, onAppear: false }));
    at(match, 'castAt', { mark: 'b' });
    expect(readState(match.registry, match.scenario, match.state, 'cellAt(cell(6, 2, 0)).obscure')).toBe('heavy');
    rule(match, 'a', 'blowAway', { at: { x: 6, y: 2, z: 0 } });
    expect(readState(match.registry, match.scenario, match.state, 'cellAt(cell(6, 2, 0)).obscure')).toBe('none');
  });

  it('makes creatures in a shape save, or one target, for damage or a condition', () => {
    const blast = held(power('blast-power', { form: 'area', shape: 'sphere', size: 10, range: 60, save: 'dex', dice: 1, die: 8 }), [8, 1]);
    at(blast, 'castAt', { mark: 'b' });
    expect(value(blast, 'b', 'hp')).toBe(14);
    const gaze = held(power('gaze', { form: 'save', range: 60, save: 'wis', applies: 'frightened' }), [1]);
    at(gaze, 'cast', { target: 'b' });
    expect(value(gaze, 'b', 'conditions')).toContain('frightened');
  });

  it('ends its invisibility when the bearer attacks', () => {
    const match = held(power('unseen', { form: 'bestow', reach: 'self', applies: 'invisible', endsOn: ['offensiveAct'] }));
    at(match, 'cast', { target: 'a' });
    expect(value(match, 'a', 'conditions')).toContain('invisible');
    choose(match, 'a', 'endTurn');
    choose(match, 'b', 'endTurn');
    for (let x = 2; x <= 5; x++) choose(match, 'a', 'move', { to: { x, y: 2, z: 0 }, mode: 'walk' });
    choose(match, 'a', 'punch', { target: 'b' });
    match.advance();
    expect(value(match, 'a', 'conditions')).not.toContain('invisible');
  });
});

describe('what an item summons, on its turns', () => {
  it('acts right after its user, who can dismiss it', () => {
    const hound = { id: 'hound', kind: 'statBlock', fields: { name: 'hound', size: 'medium', cr: '1/8', hitDice: 2, speed: 30, ac: 12, ability: { str: 12, dex: 14, con: 12, int: 3, wis: 12, cha: 6 } } };
    const match = table([{ id: 'a', side: 'red', at: [1, 2] }, { id: 'b', side: 'blue' }], {
      initiative: [20, 1], blocks: [hound],
      entities: [power('call', { level: 1, form: 'summon', variants: ['hound'], range: 30, lasts: 60 }), item('figurine', { spells: ['call'], spellLevel: { call: 1 } })],
      links: [{ rel: 'holds', from: 'a', to: 'figurine' }, { rel: 'calls', from: 'call', to: 'hound' }],
    });
    const read = (path: string) => readState(match.registry, match.scenario, match.state, path) as unknown[];
    match.advance();
    choose(match, 'a', 'castSummon', { spell: 'call', via: 'figurine' });
    match.advance();
    choose(match, 'a', 'placeAt', { up: 0 });
    match.advance();
    expect(read("all.creature.filter(c, c.id != 'a' && c.id != 'b').map(c, c.initiative)")).toEqual([value(match, 'a', 'initiative')]);
    const [work] = read('all.ongoing.map(w, w.id)');
    choose(match, 'a', 'dismiss', { which: work });
    match.advance();
    expect(read('all.creature.filter(c, c.dead).map(c, c.side)')).toEqual(['red']);
  });
});
