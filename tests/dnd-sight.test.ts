// Sight, light, obscurement, the senses, unseen attackers and targets, and hiding, one unit of the coverage ledger at a
// time (rulesets/dnd-5e-2024/ledger.yaml).

import { describe, expect, it } from 'vitest';
import { compileBehaviors, UtilitySeat, type Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { d20s, fields, offers, registry, rule, table, value, type Table, type Who } from './dnd-table.ts';

const LEGEND = {
  '.': {}, '#': { terrain: 'rock' }, d: { light: 'dark' }, m: { light: 'dim' }, f: { obscure: 'heavy' }, g: { obscure: 'light' }, W: { low: 4 },
};
const row = (cells: string) => ({ legend: LEGEND, rows: [[cells]], levels: 3 });
/** `a` and `b` on one row of squares, drawn by `cells`, `a` first to act. */
const two = (cells: string, a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}) =>
  table([{ id: 'a', at: [0, 0, 0], wields: ['club'], ...a }, { id: 'b', at: [1, 0, 0], wields: ['club'], ...b }], { space: row(cells), ...options });
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const holds = (who: string, ...to: string[]) => to.map((id) => ({ rel: 'holds', from: who, to: id }));
const sees = (match: Match, a: string, b: string): boolean =>
  readState(match.registry, match.scenario, match.state, `sees(all.creature.filter(c, c.id == '${a}').first(), all.creature.filter(c, c.id == '${b}').first())`) as boolean;
const level = (match: Match, x: number) => readState(match.registry, match.scenario, match.state, `lightOn(cell(${x}, 0, 0))`);
/** What `a`, whose turn it is, has been told of another. */
const told = (match: Match, other = 'b') => (rollSaves(match), match.request().reports.contact.find((r) => r.key === other)?.fields as any);
const conditions = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const hit = (match: Match) => { act(match, 'a', 'attack', { weapon: 'club', target: 'b' }); return d20s(match); };

describe('light and obscurement', () => {
  it('leave Bright Light to see by', () => {
    const match = two('......');
    expect([sees(match, 'a', 'b'), told(match).seen]).toEqual([true, true]);
  });

  it('make Darkness heavily obscure what is in it, so that a creature there is only heard', () => {
    const match = two('.d....');
    expect([sees(match, 'a', 'b'), sees(match, 'b', 'a'), told(match)]).toMatchObject([false, true, { seen: false, bloodied: false }]);
  });

  it('make Dim Light lightly obscure, which hampers Perception and not attacks', () => {
    const match = two('.m....', {}, {}, { rolls: [2] });
    expect([sees(match, 'a', 'b'), hit(match)]).toEqual([true, 3]);
  });

  it('give a Perception check into Light Obscurement Disadvantage', () => {
    for (const cells of ['fm....', 'fg....']) {
      // a hides in fog and steps out into it. b rolls two dice and keeps the 2.
      const match = two(cells, {}, { at: [4, 0, 0] }, { rolls: [13, 18, 2] });
      act(match, 'a', 'hide');
      act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 0, z: 0 } });
      act(match, 'a', 'endTurn');
      act(match, 'b', 'seek');
      expect([cells, d20s(match), conditions(match, 'a').includes('invisible')]).toEqual([cells, 5, true]);
    }
  });

  it('blind one looking into or through Heavy Obscurement', () => {
    for (const cells of ['.f....', '.f.....', 'f.....']) {
      const match = two(cells, {}, { at: [2, 0, 0] });
      expect([cells, sees(match, 'a', 'b')]).toEqual([cells, false]);
    }
  });

  it('shed Bright Light from a lamp and Dim Light beyond it', () => {
    const match = two('d'.repeat(16), { at: [0, 0, 0] }, { at: [15, 0, 0] }, {
      entities: [{ id: 't', from: 'torch-light', fields: { lit: true } }], links: [...holds('a', 't'), { rel: 'wields', from: 'a', to: 'torch-as-weapon' }],
    });
    expect([level(match, 4), level(match, 5), level(match, 8), level(match, 9)]).toEqual([2, 1, 1, 0]);
  });

  it('shed a Bullseye Lantern’s light in a Cone, which its bearer points', () => {
    const space = { legend: LEGEND, rows: [Array(5).fill('d'.repeat(8))], levels: 3 };
    const match = table([{ id: 'a', at: [0, 2, 0] }, { id: 'b', at: [7, 0, 0] }], {
      space, entities: [{ id: 'l', from: 'bullseye-lantern', fields: { lit: true } }], links: holds('a', 'l'),
    });
    const at = (x: number, y: number) => readState(match.registry, match.scenario, match.state, `lightOn(cell(${x}, ${y}, 0))`);
    expect([at(4, 2), at(3, 0), at(0, 4)]).toEqual([2, 0, 0]);
    act(match, 'a', 'aimLantern', { way: { x: 0, y: 3, z: 0 } });
    expect([at(4, 2), at(0, 4)]).toEqual([0, 2]);
  });

  it('lower a Hooded Lantern to Dim Light in 5 feet, and raise it, as a Bonus Action', () => {
    const match = two('d'.repeat(16), {}, { at: [15, 0, 0] }, {
      entities: [{ id: 'h', from: 'hooded-lantern', fields: { lit: true } }], links: holds('a', 'h'),
    });
    act(match, 'a', 'hood', { item: 'h' });
    expect([level(match, 1), level(match, 2), fields(match, 'a').bonus]).toEqual([1, 0, 0]);
  });
});

describe('the senses', () => {
  const dark = (b: Record<string, unknown>) => two('.d....', {}, { fields: b });

  it('let Darkvision see Darkness as Dim Light within its range', () => {
    const near = two('.d....', { fields: { darkvision: 60 } });
    expect(sees(near, 'a', 'b')).toBe(true);
    const far = two('.'.repeat(4) + 'd', { fields: { darkvision: 15 } }, { at: [4, 0, 0] });
    expect(sees(far, 'a', 'b')).toBe(false);
  });

  it('let Blindsight see all not behind Total Cover, Blinded, in Darkness or Invisible', () => {
    const match = two('.d....', { fields: { blindsight: 10 }, has: 'blinded' }, { has: 'invisible' });
    expect(sees(match, 'a', 'b')).toBe(true);
    const walled = two('.#....', { fields: { blindsight: 10 } }, { at: [2, 0, 0] });
    expect(sees(walled, 'a', 'b')).toBe(false);
  });

  it('let Tremorsense place what shares a surface, which is not sight', () => {
    const match = two('.f....', { fields: { tremorsense: 30 } }, {}, {});
    expect([sees(match, 'a', 'b'), told(match).seen]).toEqual([false, false]);
  });

  it('do not let Tremorsense find what is in the air', () => {
    // Deafened and too far to touch, it knows of one on the ground by Tremorsense alone, and of a flyer not at all.
    for (const [z, hold, found] of [[0, 'ground', true], [2, 'flying', false]] as const) {
      const match = table([{ id: 'a', at: [0, 0, 0], fields: { tremorsense: 30 }, has: 'deafened' }, { id: 'b', at: [3, 0, z], fields: { hold, flySpeed: 30 } }], {
        space: row('......'),
      });
      expect(readState(match.registry, match.scenario, match.state, "located(all.creature.filter(c, c.id == 'a').first(), all.creature.filter(c, c.id == 'b').first())")).toBe(found);
    }
  });

  it('let Truesight see in Darkness, and see the Invisible', () => {
    expect(sees(two('.d....', { fields: { truesight: 30 } }), 'a', 'b')).toBe(true);
    expect(sees(two('......', { fields: { truesight: 30 } }, { has: 'invisible' }), 'a', 'b')).toBe(true);
    expect(sees(dark({}), 'a', 'b')).toBe(false);
  });
});

describe('unseen attackers and targets', () => {
  it('attack a target they cannot see with Disadvantage, and one that cannot see them with Advantage', () => {
    // b stands in the dark: a attacks into it with Disadvantage, and b, seeing a, has Advantage back.
    const match = two('.d....', {}, {}, { rolls: [18, 2, 2, 18, 3] });
    expect(hit(match)).toBe(4);
    expect(fields(match, 'b').hp).toBe(22);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
    expect(fields(match, 'a').hp).toBeLessThan(22);
  });

  it('are struck at only where one has been lost track of', () => {
    // No one it has lost track of, so there is no place to strike at.
    expect(offers(two('......', {}, { at: [2, 0, 0] }))).not.toContain('attackSpot');
  });
});

describe('a creature that cannot see', () => {
  it('is told where others are by ear, and nothing that takes eyes', () => {
    const match = two('......', { has: 'blinded' });
    expect(told(match)).toMatchObject({ seen: false, bloodied: false, pos: { x: 1, y: 0, z: 0 } });
  });

  it('knows only what it touches when it can’t hear either', () => {
    const match = two('......', { has: 'blinded', fields: {} }, { at: [3, 0, 0] });
    rule(match, 'a', 'inflict', { condition: 'deafened', by: '', lasts: 0 });
    act(match, 'a', 'dropProne');
    expect(told(match)).toBeUndefined();
  });
});

describe('hiding', () => {
  /** `a` behind a wall from `b`, three squares on. */
  const walled = (rolls: number[] = [], a: Partial<Who> = {}, b: Partial<Who> = {}, options: Table = {}) =>
    table([{ id: 'a', at: [0, 0, 0], wields: ['club'], ...a }, { id: 'b', at: [4, 0, 0], wields: ['club'], ...b }], {
      space: { legend: LEGEND, rows: [['..#...', '......']], levels: 3 }, rolls, ...options,
    });

  it('needs Heavy Obscurement or cover, and no enemy that sees', () => {
    expect(offers(two('......'))).not.toContain('hide');
    expect(offers(walled())).toContain('hide');
    expect(offers(two('f.....', {}, { at: [3, 0, 0] }))).toContain('hide');
  });

  it('takes a DC 15 Stealth check, and gives the Invisible condition while hidden', () => {
    for (const [roll, hidden] of [[13, true], [12, false]] as const) {
      const match = walled([roll]);
      act(match, 'a', 'hide');
      expect([fields(match, 'a').action, conditions(match, 'a').includes('invisible')]).toEqual([0, hidden]);
    }
  });

  it('is found by a Wisdom (Perception) check against the hider’s total', () => {
    for (const [roll, found] of [[14, true], [13, false]] as const) {
      // a's Stealth total is 2 more than its 13, and b's Perception adds 1 to its roll. a hides in fog.
      const match = two('f.....', {}, { at: [4, 0, 0] }, { rolls: [13, roll] });
      act(match, 'a', 'hide');
      act(match, 'a', 'endTurn');
      expect(match.request().reports.contact.some((r) => r.key === 'a')).toBe(false);
      act(match, 'b', 'seek');
      expect(conditions(match, 'a').includes('invisible')).toBe(!found);
    }
  });

  it('is perceived with Disadvantage in a Cloak of Elvenkind', () => {
    const cloak = { id: 'cloak', from: 'cloak-of-elvenkind' };
    const worn = { entities: [cloak], links: [{ rel: 'holds', from: 'a', to: 'cloak' }] };
    for (const [attuned, found] of [[[], true], [['cloak'], false]] as const) {
      // a's total is 15, and b's Passive Perception 15, which the cloak takes 5 from.
      const match = walled([13], { fields: { attuned: [...attuned] } }, { fields: { ability: { str: 10, dex: 10, con: 10, int: 10, wis: 20, cha: 10 } } }, worn);
      act(match, 'a', 'hide');
      act(match, 'a', 'endTurn');
      for (const x of [3, 2, 1]) act(match, 'b', 'move', { mode: 'walk', to: { x, y: 1, z: 0 } });
      expect(conditions(match, 'a').includes('invisible')).toBe(!found);
    }
  });

  it('is found by an enemy whose Passive Perception meets the total and who comes to a plain view', () => {
    for (const [wis, found] of [[20, true], [10, false]] as const) {
      const match = walled([13], {}, { fields: { ability: { str: 10, dex: 10, con: 10, int: 10, wis, cha: 10 } } });
      act(match, 'a', 'hide');
      act(match, 'a', 'endTurn');
      rule(match, 'b', 'hurt', { amount: 1, damageType: 'slashing' });
      for (const x of [3, 2, 1]) act(match, 'b', 'move', { mode: 'walk', to: { x, y: 1, z: 0 } });
      expect(conditions(match, 'a').includes('invisible')).toBe(!found);
    }
  });

  it('ends on an attack roll, hit or miss, which has Advantage', () => {
    const match = walled([13, 2, 3], { at: [1, 0, 0] }, { at: [3, 0, 0] });
    act(match, 'a', 'hide');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 1, z: 0 } });
    act(match, 'a', 'move', { mode: 'walk', to: { x: 2, y: 1, z: 0 } });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect([conditions(match, 'a').includes('invisible'), d20s(match)]).toEqual([false, 5]);
  });

  it('ends on a noise, and on casting a spell with a Verbal component', () => {
    const noisy = walled([13]);
    act(noisy, 'a', 'hide');
    rule(noisy, 'a', 'makeNoise');
    expect(conditions(noisy, 'a')).not.toContain('invisible');
    const spell = { id: 'mend', kind: 'spell', fields: { name: 'mend', level: 0, form: 'heal', range: 60, dice: 1, die: 4 } };
    const caster = table([{ id: 'a', at: [0, 0, 0], knows: ['mend'], fields: { nimbleEscape: true } }, { id: 'b', at: [4, 0, 0] }], {
      space: { legend: LEGEND, rows: [['..#...', '......']], levels: 3 }, entities: [spell], rolls: [13, 2],
    });
    act(caster, 'a', 'nimbleHide');
    expect(conditions(caster, 'a')).toContain('invisible');
    act(caster, 'a', 'cast', { spell: 'mend', slot: 0, target: 'a' });
    expect(conditions(caster, 'a')).not.toContain('invisible');
  });

  it('is a Bonus Action with Nimble Escape', () => {
    const match = walled([13], { fields: { nimbleEscape: true } });
    act(match, 'a', 'nimbleHide');
    expect([fields(match, 'a').bonus, fields(match, 'a').action]).toEqual([0, 1]);
  });

  it('leaves an attacker to strike where it was last known to be, where the hider no longer is', () => {
    const match = table([{ id: 'a', at: [0, 1, 0] }, { id: 'b', at: [4, 1, 0], wields: ['bow'] }], {
      space: { legend: LEGEND, rows: [['..#...', '......']], levels: 3 }, initiative: [1, 20], rolls: [13],
    });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 0, y: 0, z: 0 } });
    act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 0, z: 0 } });
    act(match, 'a', 'hide');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attackSpot', { weapon: 'bow', at: { x: 0, y: 1, z: 0 } });
    expect([fields(match, 'b').action, fields(match, 'b').ammo.arrow ?? fields(match, 'a').hp, fields(match, 'a').hp]).toEqual([0, expect.any(Number), 22]);
  });
});

describe('what each creature is reported', () => {
  const behaviors = compileBehaviors(registry, [readYaml('rulesets/dnd-5e-2024/behaviors/default.yaml') as never]);
  const behavior = behaviors.byName.get('packHunter')!;

  it('gives two creatures on one seat, with different lines of sight, different offers and scores', () => {
    // A wall stands between b and the foe. a, a row down, has it in plain view. One seat plays both.
    const match = table([
      { id: 'a', at: [3, 1, 0], side: 'x', wields: ['club'], fields: { seat: 'p' } },
      { id: 'b', at: [1, 0, 0], side: 'x', wields: ['club'], fields: { seat: 'p' } },
      { id: 'z', at: [4, 0, 0], side: 'y' },
    ], { space: { legend: LEGEND, rows: [['..#..', '.....']], levels: 3 } });
    const asked = () => {
      const decision = match.advance()!;
      const scores = match.scores(behavior, decision.seat, decision.options, decision.agent);
      const toward = decision.options.findIndex((o) => o.intent === 'move' && o.params.mode === 'walk' && JSON.stringify(o.params.to) === JSON.stringify({ x: decision.agent === 'a' ? 4 : 1, y: 1, z: 0 }));
      return { agent: decision.agent, foe: match.request().reports.contact.some((r) => r.key === 'z'), attacks: decision.options.some((o) => o.intent === 'attack'), score: scores[toward] };
    };
    const first = asked();
    choose(match, 'p', 'endTurn');
    const second = asked();
    expect([first.agent, first.foe, first.attacks]).toEqual(['a', true, true]);
    expect([second.agent, second.foe, second.attacks]).toEqual(['b', false, false]);
    expect(first.score).not.toBe(second.score);
  });

  it('gives one attempt chosen by a script and by a behavior the same effects with the same dice', () => {
    const play = () => two('.d....', {}, {}, { rolls: [18, 17, 4] });
    const driven = play();
    const request = driven.request();
    const chosen = new UtilitySeat(behavior).choose(request) as number;
    const { intent, params } = request.options[chosen];
    expect(intent).toBe('attack');
    driven.submit(chosen);
    driven.advance();
    const scripted = play();
    choose(scripted, 'a', intent, params);
    scripted.advance();
    expect(scripted.log).toEqual(driven.log);
  });
});
