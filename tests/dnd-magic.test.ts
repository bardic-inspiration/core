// The 5e spell rules (SRD 5.2): casting and its components, slots and preparation, and the parts a spell is made of,
// areas among them.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { BASE, d20s, fields, offers, registry, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';

type At = [number, number] | [number, number, number];
const cell = (x: number, y: number, z = 0) => ({ x, y, z });
const content = readContent(registry, 'dnd-5e-2024');

const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', ...more } });
/** Stands in for a Paladin and a Warlock, whose classes add their levels to the composed values these do. */
const classed = withModule({
  requires: ['core', 'magic'],
  kinds: {
    creature: {
      fields: { halfLevels: { type: 'int', default: 0 }, pactLevels: { type: 'int', default: 0 } },
      derived: { halfCasterLevel: { sources: { test: 'self.halfLevels' } }, pactLevel: { sources: { test: 'self.pactLevels' } } },
    },
  },
});
const item = (id: string, more: Record<string, unknown> = {}) => ({ id, kind: 'item', fields: { name: id, ...more } });
const holds = (from: string, to: string) => ({ rel: 'holds', from, to });

/** `a`, who knows `spells`, and `b` four squares off. `a` goes first and `rolls` follow Initiative. */
function duel(spells: Record<string, unknown>[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table & { rolls?: number[] } = {}): Match {
  return table([
    { id: 'a', at: [1, 2], knows: spells.map((one) => one.id as string), fields: { castsAs: 5 }, ...a },
    { id: 'b', at: [5, 2], ...b },
  ], { ...more, entities: [...spells, ...(more.entities ?? [])] });
}

const options = (match: Match, intent = 'cast') => (rollSaves(match), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const left = (match: Match, id = 'a') => (value(match, id, 'slotsLeft') as number[]).slice(1, 6);
const condition = (match: Match, id: string, name: string) => (value(match, id, 'conditions') as string[]).includes(name);

describe('components', () => {
  const casts = (spellFields: Record<string, unknown>, a: Partial<Who> = {}, more: Table = {}) =>
    offers(duel([spell('s', spellFields)], a, {}, more)).includes('cast');

  it('takes a voice for a Verbal component', () => {
    expect(casts({})).toBe(true);
    expect(casts({}, { has: 'silenced' })).toBe(false);
    expect(casts({ verbal: false }, { has: 'silenced' })).toBe(true);
  });

  it('takes a free hand for a Somatic component', () => {
    const full = { wields: ['club', 'bow'] };
    expect(casts({}, { wields: ['club'] })).toBe(true);
    expect(casts({}, full)).toBe(false);
    expect(casts({ somatic: false }, full)).toBe(true);
  });

  it('takes a free hand and the item, a pouch or a focus for a Material component', () => {
    const material = { material: true, somatic: false };
    const carrying = (thing: Record<string, unknown>, a: Partial<Who> = {}) => casts(material, a, { entities: [thing], links: [holds('a', thing.id as string)] });
    expect(casts(material)).toBe(false);
    expect(carrying(item('p', { pouch: true }))).toBe(true);
    expect(carrying(item('p', { pouch: true }), { wields: ['club', 'bow'] })).toBe(false);
    expect(casts(material, { fields: { castsAs: 5, noMaterial: true } })).toBe(true);
    expect(carrying(item('own', { componentFor: 's' }))).toBe(true);
  });

  it('takes a Spellcasting Focus only from the classes it names', () => {
    // A class module adds the source; this one takes the class from a tag.
    const reg = withModule({ requires: ['core', 'equipment'], kinds: { creature: { derived: { classed: { sources: { tagged: 'c in self.tags' } } } } } });
    const focus = item('f', { focusFor: ['wizard'] });
    const as = (tag: string) => casts({ material: true }, { fields: { castsAs: 5, tags: [tag] } }, { reg, entities: [focus], links: [holds('a', 'f')] });
    expect([as('wizard'), as('cleric')]).toEqual([true, false]);
  });

  it('needs the component itself when it has a cost, and consumes it only when the spell says so', () => {
    const run = (consumes: boolean) => {
      const thing = item('gem', { componentFor: 's' });
      const match = duel([spell('s', { material: true, component: true, consumesComponent: consumes })], {}, {}, { entities: [thing], links: [holds('a', 'gem')] });
      act(match, 'a', 'cast', { spell: 's' });
      return 'gem' in match.state.entities;
    };
    expect([run(false), run(true)]).toEqual([true, false]);
    expect(casts({ material: true, component: true }, {}, { entities: [item('p', { pouch: true })], links: [holds('a', 'p')] })).toBe(false);
  });
});

describe('range and targets', () => {
  it('reaches as far as its range, 5 feet by touch, and the caster alone for one of Self', () => {
    const reaches = (more: Record<string, unknown>, at: At = [5, 2]) =>
      [...new Set(options(duel([spell('s', more)], {}, { at })).map((o) => o.target))];
    expect([reaches({ range: 20 }), reaches({ range: 15 })]).toEqual([['b'], []]);
    expect([reaches({ reach: 'touch' }, [2, 2]), reaches({ reach: 'touch' }, [3, 2])]).toEqual([['b'], []]);
    expect(reaches({ reach: 'self', form: 'temporary' })).toEqual(['a']);
  });

  it('takes no target behind Total Cover', () => {
    const match = duel([spell('s')], { at: [0, 0] }, { at: [4, 0] }, { space: { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows: [['..W.....']] } });
    expect(options(match)).toEqual([]);
  });

  it('takes up to its number of different creatures, and more with a higher slot', () => {
    const three = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { slots: { 2: 1 } } }, { id: 'b', at: [4, 2], side: 'x' }, { id: 'c', at: [5, 2], side: 'x' }],
      { entities: [spell('s', { targetsPerLevel: 1, dice: 1 })], rolls: [4, 1, 1] });
    act(three, 'a', 'cast', { spell: 's', target: 'b' });
    expect(options(three, 'aim').map((o) => o.target)).toEqual(['c']);
    act(three, 'a', 'aim', { target: 'c' });
    expect([lost(three, 'b'), lost(three, 'c')]).toEqual([4, 4]);
  });

  it('rolls its damage once for all the creatures that save against it', () => {
    // The damage, 4, then b's failure and c's success.
    const both = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { slots: { 1: 1 } } }, { id: 'b', at: [4, 2], side: 'x' }, { id: 'c', at: [5, 2], side: 'x' }],
      { entities: [spell('s', { targets: 2, dice: 1, half: true, moreDice: 1, moreDie: 4 })], rolls: [4, 2, 1, 20] });
    act(both, 'a', 'cast', { spell: 's', target: 'b' });
    act(both, 'a', 'aim', { target: 'c' });
    expect([lost(both, 'b'), lost(both, 'c'), both.log.filter((e) => e.t === 'roll' && (e as { d: number }).d < 20).length]).toEqual([6, 3, 2]);
  });

  it('does nothing to a creature of a type it does not take, and still spends the slot', () => {
    const run = (form: string) => {
      const match = duel([spell('s', { form, types: ['humanoid'], applies: 'paralyzed' })], { fields: { slots: { 1: 1 } } }, { fields: { creatureType: 'beast' } });
      act(match, 'a', 'cast', { spell: 's' });
      return match;
    };
    const saved = run('save');
    expect([lost(saved, 'b'), left(saved)[0], condition(saved, 'b', 'paralyzed'), d20s(saved)]).toEqual([0, 0, false, 2]);
    // The caster of a spell with no save perceives that nothing happened.
    expect(saved.experience('a').reports.nothing ?? []).toEqual([]);
    expect(run('special').experience('a').reports.nothing).toHaveLength(1);
  });
});

describe('spell slots', () => {
  it('come from the Multiclass Spellcaster table by caster level', () => {
    const at = (more: Record<string, unknown>) => left(table([{ id: 'a', fields: more }, { id: 'b' }]));
    expect(at({ castsAs: 1 })).toEqual([2, 0, 0, 0, 0]);
    expect(at({ castsAs: 9 })).toEqual([4, 3, 3, 3, 1]);
  });

  it('count half of the Paladin and Ranger levels together, rounded up', () => {
    const level = (full: number, half: number) => value(table([{ id: 'a', fields: { castsAs: full, halfLevels: half } }, { id: 'b' }], { reg: classed }), 'a', 'casterLevel');
    expect([level(0, 2), level(3, 4), level(0, 1)]).toEqual([1, 5, 1]);
  });

  it('are offered from Pact Magic and from Spellcasting at the same level', () => {
    const match = duel([spell('s')], { fields: { castsAs: 3, pactLevels: 3 } }, {}, { reg: classed });
    expect(options(match).map((o) => `${o.slot}/${o.pool}`)).toEqual(['1/slot', '2/slot', '2/pact']);
  });

  it('give back Pact Magic slots on a Short Rest, and every slot on a Long one', () => {
    const match = duel([spell('s')], { fields: { castsAs: 1, pactLevels: 2, slotsSpent: { 1: 2 }, pactSpent: 2 } }, {}, { reg: classed });
    rule(match, 'a', 'shortRest');
    expect([left(match)[0], value(match, 'a', 'pactLeft')]).toEqual([0, 2]);
    rule(match, 'a', 'longRest');
    expect(left(match)[0]).toBe(2);
  });

  it('are not spent by a cast a day of the spell, which a Long Rest returns', () => {
    const match = duel([spell('s')], { fields: { slots: {}, perDay: { s: 1 } } });
    expect(options(match).map((o) => o.pool)).toEqual(['free']);
    act(match, 'a', 'cast', { spell: 's' });
    expect([value(match, 'a', 'freeCasts'), fields(match, 'a').slotSpent]).toEqual([[], false]);
    rule(match, 'a', 'longRest');
    expect(value(match, 'a', 'freeCasts')).toEqual(['s']);
  });

  it('make a spell of the slot’s level, with a stronger effect where it says so', () => {
    const match = duel([spell('s', { dicePerLevel: 1 })], {}, {}, { rolls: [1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 's', slot: 3 });
    expect(signals(match, 'spell.cast')).toMatchObject([{ level: 3 }]);
    expect([lost(match, 'b'), left(match)]).toEqual([4, [4, 3, 1, 0, 0]]);
  });

  it('are not spent by a cantrip, whose damage grows at levels 5, 11 and 17', () => {
    const dice = (level: number) => {
      const match = duel([spell('s', { level: 0, dice: 1 })], { fields: { castsAs: level } }, {}, { rolls: [1, 1, 1, 1, 1] });
      act(match, 'a', 'cast', { spell: 's', slot: 0 });
      return lost(match, 'b');
    };
    expect([dice(4), dice(5), dice(11), dice(17)]).toEqual([1, 2, 3, 4]);
  });
});

describe('preparation', () => {
  const known = () => [spell('x'), spell('y'), spell('z'), spell('c', { level: 0 })];
  const caster = () => table([{ id: 'a', knows: ['x'], fields: { castsAs: 1, preparedMax: 1 } }, { id: 'b', at: [3, 2] }], {
    entities: known(),
    links: [...['x', 'y', 'z', 'c'].map((to) => ({ rel: 'learned', from: 'a', to })), { rel: 'always', from: 'a', to: 'z' }],
  });

  it('lets a creature cast only what it has prepared, or always has', () => {
    expect([...new Set(options(caster()).map((o) => o.spell))].sort()).toEqual(['x', 'z']);
  });

  it('is changed after a rest, within the number allowed, which neither cantrips nor always prepared spells count against', () => {
    const match = caster();
    rule(match, 'a', 'longRest');
    const offered = () => options(match, 'prepareSpell').map((o) => o.spell).sort();
    // It is full, so only the cantrip can be added.
    expect(offered()).toEqual(['c']);
    act(match, 'a', 'unprepareSpell', { spell: 'x' });
    expect(offered()).toEqual(['c', 'x', 'y']);
    act(match, 'a', 'prepareSpell', { spell: 'y' });
    act(match, 'a', 'holdPrepared');
    expect((readState(match.registry, match.scenario, match.state, "all.creature.filter(c, c.id == 'a')[0].prepared.map(s, s.id)") as string[]).sort()).toEqual(['y', 'z']);
  });
});

describe('the parts of a spell', () => {
  it('asks where each further ray goes, one at a time', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 3 } }, { id: 'b', at: [4, 2] }, { id: 'c', at: [5, 2] }],
      { entities: [spell('s', { form: 'attack', count: 2, dice: 1 })], rolls: [15, 3, 15, 4] });
    act(match, 'a', 'cast', { spell: 's', slot: 1, target: 'b' });
    act(match, 'a', 'aim', { target: 'c' });
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([3, 4]);
  });

  it('strikes together the darts sent at one creature', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 1 } }, { id: 'b', at: [4, 2] }, { id: 'c', at: [5, 2] }],
      { entities: [spell('s', { form: 'darts', count: 3, dice: 1, die: 4, flat: 1 })], rolls: [1, 1, 4] });
    act(match, 'a', 'cast', { spell: 's', target: 'b' });
    act(match, 'a', 'aim', { target: 'c' });
    act(match, 'a', 'aim', { target: 'b' });
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([4, 5]);
  });

  it('gives Temporary Hit Points', () => {
    const match = duel([spell('s', { form: 'temporary', reach: 'self', flat: 4 })], {}, {}, { rolls: [1, 1] });
    act(match, 'a', 'cast', { spell: 's' });
    expect(fields(match, 'a').tempHp).toBe(6);
  });

  it('deals two damage types at once, each against its own Resistance', () => {
    const match = duel([spell('s', { moreDice: 2, moreType: 'cold' })], {}, { fields: { resists: ['cold'] } }, { rolls: [2, 2, 3, 3, 1] });
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    expect(lost(match, 'b')).toBe(4 + 3);
  });

  it('lets the caster choose its damage type from the ones it lists', () => {
    const match = duel([spell('s', { damageTypes: ['acid', 'cold'] })], {}, { fields: { immune: ['acid'] } }, { rolls: [2, 2, 1] });
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    expect(options(match, 'pickType').map((o) => o.kind)).toEqual(['acid', 'cold']);
    act(match, 'a', 'pickType', { kind: 'cold' });
    expect(lost(match, 'b')).toBe(4);
  });
});

describe('a spell’s saving throw', () => {
  const run = (more: Record<string, unknown>, b: Partial<Who> = {}, rolls: number[] = [1, 1, 1]) => {
    const match = duel([spell('s', more)], {}, b, { rolls });
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    return match;
  };

  it('is made or failed outright by the creature types the spell names', () => {
    const beast = { fields: { creatureType: 'beast' } };
    const made = run({ autoSaves: ['beast'] }, beast, [3, 3]);
    const failed = run({ autoFails: ['beast'] }, beast, [3, 3]);
    expect([lost(made, 'b'), lost(failed, 'b'), d20s(made), d20s(failed)]).toEqual([0, 6, 2, 2]);
  });

  it('has Disadvantage for the types named, and Advantage while the caster’s side fights the target', () => {
    expect(d20s(run({ disadvantaged: ['humanoid'] }))).toBe(4);
    expect(d20s(run({ advantageInFight: true }))).toBe(3);
    // Near is not in a fight: one is, once blows have passed.
    const near = duel([spell('s', { advantageInFight: true })], {}, { at: [2, 2] }, { rolls: [1, 1, 1, 1] });
    act(near, 'a', 'cast', { spell: 's', slot: 1 });
    expect(d20s(near)).toBe(3);
    const match = duel([spell('s', { advantageInFight: true })], { wields: ['bow'] }, {}, { rolls: [2, 1, 1, 1, 1] });
    act(match, 'a', 'attack', { target: 'b', weapon: 'bow' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    expect(d20s(match)).toBe(5);
  });

  it('gets nothing from cover where the spell says so', () => {
    const space = { legend: { '.': { terrain: 'open' }, w: { cover: 3 } }, rows: [['...w....']] };
    const saved = (noCover: boolean) => {
      const match = duel([spell('s', { noCover })], { at: [0, 0] }, { at: [4, 0] }, { space, rolls: [6, 3, 3] });
      act(match, 'a', 'cast', { spell: 's', slot: 1 });
      return signals(match, 'save.rolled')[0].saved;
    };
    expect([saved(false), saved(true)]).toEqual([true, false]);
  });
});

/** The cells of a 12 by 12 by 6 space that an area holds, from `o` given `aim`. */
function cells(shape: string, o: number[], aim: number[], size: number, extra = 1, space: Record<string, unknown> = { width: 12, height: 12, levels: 6 }) {
  const match = table([{ id: 'a', at: [0, 0] }, { id: 'b', at: [1, 0] }], { space });
  const at = (p: number[]) => `cell(${p[0]}, ${p[1]}, ${p[2] ?? 0})`;
  const found = readState(match.registry, match.scenario, match.state,
    `range(space.width * space.height * space.levels).map(i, cell(i % space.width, floorDiv(i, space.width) % space.height, floorDiv(i, space.width * space.height)))
      .filter(c, areaCell('${shape}', ${at(o)}, ${at(aim)}, ${size}, ${extra}, c))`) as { x: number; y: number; z: number }[];
  const has = (...p: number[]) => found.some((c) => c.x === p[0] && c.y === p[1] && c.z === (p[2] ?? 0));
  return { found, has };
}

describe('areas of effect', () => {
  it('extends a Sphere its radius in all directions, the origin included', () => {
    const { found, has } = cells('sphere', [0, 0], [5, 5, 2], 10);
    expect([found.length, has(5, 5, 2), has(7, 7, 4), has(8, 5, 2)]).toEqual([5 * 5 * 5, true, true, false]);
  });

  it('raises a Cylinder its height from the centre of its base', () => {
    const { has } = cells('cylinder', [0, 0], [5, 5, 1], 5, 15);
    expect([has(6, 6, 1), has(5, 5, 3), has(5, 5, 4), has(5, 5, 0), has(7, 5, 1)]).toEqual([true, true, false, false, false]);
  });

  it('stands a Cube on the point it is aimed at', () => {
    const odd = cells('cube', [0, 0], [5, 5], 15);
    expect([odd.found.length, odd.has(4, 4), odd.has(6, 6, 2), odd.has(5, 5, 3)]).toEqual([27, true, true, false]);
    const even = cells('cube', [0, 0], [5, 5], 10);
    expect([even.found.length, even.has(5, 5), even.has(6, 6), even.has(4, 5)]).toEqual([8, true, true, false]);
  });

  it('touches a Cube from a creature to it with a face, anywhere along it, the creature left out', () => {
    const match = table([{ id: 'a', at: [5, 5] }, { id: 'b', at: [1, 1] }], { space: { width: 12, height: 12, levels: 6 } });
    const blocks = readState(match.registry, match.scenario, match.state, 'blocksAbout(cell(5, 5, 0), 1, 3)') as { x: number; y: number; z: number }[];
    expect(blocks).toHaveLength(6 * 9);
    for (const low of blocks) expect(low.x <= 5 && 5 <= low.x + 2 && low.y <= 5 && 5 <= low.y + 2 && low.z <= 0 && 0 <= low.z + 2).toBe(false);
    const { has } = cells('block', [5, 5], [6, 4], 15);
    expect([has(6, 4), has(8, 6, 2), has(5, 5)]).toEqual([true, true, false]);
  });

  it('widens a Cone as it goes, each point as wide as it is far, without its origin', () => {
    const { has } = cells('cone', [0, 5], [3, 5], 30);
    // 4 squares out it is 4 squares wide.
    expect([has(0, 5), has(4, 7), has(4, 3), has(4, 8), has(6, 5), has(7, 5)]).toEqual([false, true, true, false, true, false]);
  });

  it('runs a Line straight, as wide as it says, without its origin', () => {
    const thin = cells('line', [0, 5], [3, 5], 30, 5);
    expect([thin.has(0, 5), thin.has(1, 5), thin.has(6, 5), thin.has(7, 5), thin.has(3, 4), thin.has(3, 6)]).toEqual([false, true, true, false, false, false]);
    const wide = cells('line', [0, 5], [3, 5], 30, 10);
    expect([wide.has(3, 5), wide.has(3, 4) !== wide.has(3, 6)]).toEqual([true, true]);
  });

  it('spreads an Emanation every way from a creature, whose own space it leaves out', () => {
    const { found, has } = cells('emanation', [5, 5, 1], [5, 5, 1], 5, 2);
    expect([found.length, has(5, 5, 1), has(4, 4, 0), has(7, 7, 3), has(8, 5, 1)]).toEqual([4 * 4 * 4 - 8, false, true, true, false]);
  });

  it('leaves out what has no line to its origin', () => {
    const space = { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows: [['...W....']] };
    const { has } = cells('sphere', [0, 0], [1, 0], 20, 1, space);
    expect([has(2, 0), has(4, 0)]).toEqual([true, false]);
  });

  /** Who of `places` each offered point catches, for a Sphere of 10 feet, on open ground. */
  it('offers one point for each set of creatures that any point in range would catch', () => {
    const places: [number, number][] = [[1, 1], [6, 2], [8, 3], [9, 7], [6, 6], [3, 8]];
    const match = table(places.map((at, i) => ({ id: `c${i}`, at, knows: i === 0 ? ['s'] : [], fields: i === 0 ? { castsAs: 5 } : {} })),
      { space: { width: 12, height: 10, levels: 1 }, entities: [spell('s', { form: 'area', shape: 'sphere', size: 10, range: 40 })] });
    const caught = (x: number, y: number) => places.map((p, i) => (Math.max(Math.abs(p[0] - x), Math.abs(p[1] - y)) <= 2 ? i : '')).join('');
    const every = new Set<string>();
    for (let x = 0; x < 12; x++) for (let y = 0; y < 10; y++) if (Math.max(Math.abs(x - 1), Math.abs(y - 1)) <= 8 && caught(x, y)) every.add(caught(x, y));
    const offered = options(match, 'castAt').filter((o) => o.slot === 1).map((o) => caught(o.at.x, o.at.y));
    expect(offered.sort()).toEqual([...every].sort());
  });

  /** The sets of creatures a shape from `from` catches toward any cell within its size, on open ground and in cells. */
  const everyDirection = (shape: 'cone' | 'line', from: number[], size: number, places: number[][], levels: number) => {
    const every = new Set<string>();
    for (let x = -size; x <= size; x++) for (let y = -size; y <= size; y++) for (let z = -size; z <= size; z++) {
      if (from[0] + x < 0 || from[0] + x >= 14 || from[1] + y < 0 || from[1] + y >= 12 || from[2] + z < 0 || from[2] + z >= levels) continue;
      const v = x * x + y * y + z * z;
      const set = places.map((p, i) => {
        const [a, b, c] = [p[0] - from[0], p[1] - from[1], p[2] - from[2]];
        const d = a * a + b * b + c * c;
        const s = a * x + b * y + c * z;
        const within = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) <= size;
        return within && s > 0 && (shape === 'cone' ? 4 * d * v <= 5 * s * s : 4 * (d * v - s * s) <= v) ? `${i},` : '';
      }).join('');
      if (set) every.add(set);
    }
    return every;
  };

  it.each(['cone', 'line'] as const)('offers one direction for each set of creatures that any cell within a %s’s length would catch', (shape) => {
    const places = [[2, 2, 0], [6, 3, 0], [9, 4, 1], [10, 9, 0], [5, 9, 2], [2, 8, 0], [8, 6, 0]];
    const size = 6;
    const match = table(places.map((at, i) => ({ id: `c${i}`, at: at as At, knows: i === 0 ? ['s'] : [], fields: i === 0 ? { castsAs: 5 } : {} })),
      { space: { width: 14, height: 12, levels: 3 }, entities: [spell('s', { form: 'area', shape, size: size * 5, reach: 'self' })] });
    const from = places[0];
    const caught = (aim: { x: number; y: number; z: number }) =>
      (readState(match.registry, match.scenario, match.state,
        `range(all.creature.size()).filter(i, catches('${shape}', cell(2, 2, 0), cell(${aim.x}, ${aim.y}, ${aim.z}), ${size * 5}, ${shape === 'line' ? 5 : 1}, all.creature[i].pos, 1))`) as number[])
        .map((i) => `${i},`).join('');
    const offered = options(match, 'castAt').filter((o) => o.slot === 1).map((o) => caught(o.at));
    const every = everyDirection(shape, from, size, places, 3);
    expect(offered.sort()).toEqual([...every].sort());
  });

  it.each([['east', [9, 6]], ['west', [2, 6]], ['south', [6, 9]], ['north', [6, 2]]])(
    'starts a Line from any side of a Large caster’s space, here the %s, and leaves the caster out', (_, at) => {
      const match = table([{ id: 'a', at: [5, 5], knows: ['s'], fields: { castsAs: 5, size: 'large' } }, { id: 'b', at: at as At }],
        { space: { width: 14, height: 14, levels: 3 }, rolls: [1, 1, 1], entities: [spell('s', { form: 'area', shape: 'line', size: 15, reach: 'self' })] });
      // Straight out from the far column or row, which no line from the space's first cell runs along.
      const straight = { x: at[0] === 6 ? 6 : at[0], y: at[1] === 6 ? 6 : at[1], z: 0 };
      expect(options(match, 'castAt').some((o) => o.slot === 1 && o.mark === 'b')).toBe(true);
      const found = readState(match.registry, match.scenario, match.state,
        `catches('line', beamFrom('line', cell(5, 5, 0), 2, cell(${straight.x}, ${straight.y}, 0)), cell(${straight.x}, ${straight.y}, 0), 15, 5, cell(${at[0]}, ${at[1]}, 0), 1)`);
      expect(found).toBe(true);
      act(match, 'a', 'castAt', options(match, 'castAt').find((o) => o.slot === 1 && o.mark === 'b')!);
      expect(signals(match, 'save.rolled').map((s) => s.creature)).toEqual(['b']);
    });

  it('offers an area where more than 48 creatures are recalled', () => {
    const match = table([{ id: 'a', at: [0, 0] }, { id: 'b', at: [1, 0] }]);
    const aims = readState(match.registry, match.scenario, match.state,
      `areaAims('sphere', cell(0, 0, 0), 1, 200, 5, 1, range(50).map(i, cell(i % 16, floorDiv(i, 16), 0)), range(50).map(i, 1), 49)`) as unknown[];
    expect(aims.length).toBeGreaterThan(0);
  });

  it('refuses a shape from the caster on a spell that does not come from it', () => {
    for (const shape of ['cone', 'line', 'emanation', 'block']) {
      expect(() => duel([spell('s', { form: 'area', shape, size: 15 })]), shape).toThrow(/self/);
    }
  });

  it('does not name to the caster a creature it does not know of, and still catches it', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 1 }, has: 'blinded' }, { id: 'b', at: [3, 2] }, { id: 'c', at: [2, 2] }], {
      rolls: [1, 1, 1, 1],
      entities: [spell('s', { form: 'area', shape: 'emanation', size: 10, reach: 'self', chooses: true }), { id: 'deaf', kind: 'effect', fields: { condition: 'deafened', source: 'a' } }],
      links: [{ rel: 'affects', from: 'deaf', to: 'a' }],
    });
    act(match, 'a', 'castAt', { spell: 's', slot: 1 });
    expect(value(match, 'a', 'conditions')).toEqual(['blinded', 'deafened']);
    act(match, 'a', 'include', { take: false });
    expect([offers(match).includes('include'), signals(match, 'save.rolled').map((one) => one.creature)]).toEqual([false, ['b']]);
  });

  it('spares whom the caster chooses, where the spell lets it', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 1 } }, { id: 'b', at: [2, 2] }],
      { entities: [spell('s', { form: 'area', shape: 'emanation', size: 10, reach: 'self', chooses: true })] });
    act(match, 'a', 'castAt', { spell: 's' });
    act(match, 'a', 'include', { take: false });
    expect([lost(match, 'b'), signals(match, 'save.rolled')]).toEqual([0, []]);
  });
});

describe('teleporting', () => {
  const step = spell('s', { form: 'step', range: 30 });

  it('puts a creature in the nearest free space when another it could not see is there', () => {
    const space = { legend: { '.': { terrain: 'open' }, f: { obscure: 'heavy' } }, rows: [['.....f..']] };
    const match = table([{ id: 'a', at: [0, 0], knows: ['s'], fields: { castsAs: 1 } }, { id: 'b', at: [5, 0], has: 'invisible' }],
      { space, entities: [step, { id: 'deaf', kind: 'effect', fields: { condition: 'deafened', source: 'a' } }], links: [{ rel: 'affects', from: 'deaf', to: 'a' }] });
    act(match, 'a', 'castStep', { to: cell(5, 0) });
    expect([4, 6]).toContain(fields(match, 'a').pos.x);
  });

  it('leaves a grapple behind and takes what the creature carries', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 1 }, wields: ['club'] }, { id: 'b', at: [2, 2] }],
      { entities: [step, { id: 'grip', kind: 'effect', fields: { condition: 'grappled', source: 'b', dc: 13 } }], links: [{ rel: 'affects', from: 'grip', to: 'a' }] });
    act(match, 'a', 'castStep', { to: cell(6, 2) });
    expect([condition(match, 'a', 'grappled'), (value(match, 'a', 'wields') as unknown[]).length]).toEqual([false, 1]);
  });
});

describe('a spell with a rule of its own', () => {
  const knife = ['ice-knife', 'ice-knife-burst'].map((id) => { const { kind, fields } = content.entries.get(id)!; return { id, kind, fields: { ...fields } }; });

  it('builds on the parts in a module of its own: Ice Knife bursts whether it hits or not', () => {
    for (const [attack, piercing] of [[15, 5], [2, 0]]) {
      const match = table([{ id: 'a', at: [1, 2], knows: ['ice-knife'], fields: { castsAs: 3, noMaterial: true } }, { id: 'b', at: [5, 2] }, { id: 'c', at: [6, 2] }],
        { entities: knife, rolls: attack > 10 ? [attack, piercing, 1, 1, 1, 1, 1] : [attack, 1, 1, 1, 1, 1] });
      act(match, 'a', 'cast', { spell: 'ice-knife', slot: 2, target: 'b' });
      expect([lost(match, 'b'), lost(match, 'c')]).toEqual([piercing + 3, 3]);
    }
  });
});

describe('a casting', () => {
  it('takes the action, or the Bonus Action, its spell says', () => {
    const after = (time: string) => {
      const match = duel([spell('s', { time })], {}, {}, { rolls: [1, 1, 1] });
      act(match, 'a', 'cast', { spell: 's', slot: 1 });
      return [fields(match, 'a').action, fields(match, 'a').bonus];
    };
    expect([after('action'), after('bonus')]).toEqual([[0, 1], [1, 0]]);
  });

  it('leaves no ongoing magic when its spell is over at once', () => {
    const match = duel([spell('s')], {}, {}, { rolls: [3, 3, 1] });
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    expect(Object.values(match.state.entities).filter((entity) => entity.kind === 'effect')).toEqual([]);
  });

  it('is of a spell with a school, which rules can read', () => {
    const match = duel([spell('s', { school: 'evocation' })]);
    expect(readState(match.registry, match.scenario, match.state, 'all.spell.filter(s, s.id == "s").map(s, string(s.school))')).toEqual(['evocation']);
  });

  it('forms its area on the near side when the point is out of sight', () => {
    const space = { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows: [['...W....']] };
    const match = table([{ id: 'a', at: [0, 0] }, { id: 'b', at: [1, 0] }], { space });
    expect(readState(match.registry, match.scenario, match.state, 'originAt(cell(0, 0, 0), cell(6, 0, 0))')).toEqual(cell(2, 0));
  });

  it('enlarges its area with a higher slot where it says so', () => {
    const match = table([{ id: 'a', at: [0, 2], knows: ['s'], fields: { castsAs: 3 } }, { id: 'b', at: [6, 2] }, { id: 'c', at: [9, 2] }],
      { entities: [spell('s', { form: 'area', shape: 'sphere', size: 5, sizePerLevel: 5, range: 60 })] });
    const both = (slot: number) => options(match, 'castAt').some((o) => o.slot === slot && o.mark === 'b'
      && [6, 9].every((x) => Math.abs(o.at.x - x) <= slot));
    expect([both(1), both(2)]).toEqual([false, true]);
  });
});

describe('a casting, its reactions and its targets', () => {
  const hidden = { entities: [] as Record<string, unknown>[], links: [{ rel: 'affects', from: 'cloak', to: 'a' }] };
  const cloak = { id: 'cloak', kind: 'effect', fields: { condition: 'invisible', source: 'a', hiding: true, dc: 20 } };

  it('gives a hidden caster away only by a Verbal component', () => {
    const still = (verbal: boolean) => {
      const match = duel([spell('s', { verbal })], {}, {}, { ...hidden, entities: [cloak], rolls: [1, 1, 1] });
      act(match, 'a', 'cast', { spell: 's', slot: 1 });
      return 'cloak' in match.state.entities;
    };
    expect([still(true), still(false)]).toEqual([false, true]);
  });

  it('counters with a cast a day after a slot has been spent that turn', () => {
    const counter = spell('c', { level: 3, form: 'counter', time: 'reaction', save: 'con' });
    const match = duel([spell('s'), counter], { fields: { castsAs: 5, perDay: { c: 1 } } }, { knows: ['c'], fields: { castsAs: 5 } }, { rolls: [1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    act(match, 'b', 'counterspell', { spell: 'c', caster: 'a' });
    expect(options(match, 'counterspell').map((o) => o.pool)).toEqual(['free']);
  });

  it('has the casts a day its stat block gives it', () => {
    const block = { id: 'sb', kind: 'statBlock', fields: { name: 'sb', size: 'medium', cr: '1', hitDice: 4, ac: 10, speed: 30, ability: BASE.ability, perDay: { s: 1 } } };
    const match = duel([spell('s')], { fields: { statBlock: ['sb'] } }, {}, { blocks: [block] });
    expect(options(match).map((o) => o.pool)).toEqual(['free']);
  });

  it('aims a further ray by what the last one did', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 3 } }, { id: 'b', at: [4, 2], fields: { hp: 1 } }, { id: 'c', at: [5, 2] }],
      { entities: [spell('s', { form: 'attack', count: 2, dice: 1 })], rolls: [15, 3] });
    act(match, 'a', 'cast', { spell: 's', slot: 1, target: 'b' });
    expect((match.experience('a').reports.contact as { key: string; fields: { down: boolean } }[]).find((one) => one.key === 'b')!.fields.down).toBe(true);
  });

  it('deals two damage types as one blow to a creature it drops', () => {
    const match = duel([spell('s', { form: 'attack', moreDice: 1, moreType: 'cold' })], {}, { fields: { hp: 2 } }, { rolls: [15, 3, 3] });
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    expect([fields(match, 'b').hp, fields(match, 'b').failures]).toEqual([0, 0]);
  });

  it('asks for no more targets once the caster stops', () => {
    const match = table([{ id: 'a', at: [1, 2], knows: ['s'], fields: { castsAs: 3 } }, { id: 'b', at: [4, 2] }, { id: 'c', at: [5, 2] }],
      { entities: [spell('s', { form: 'attack', count: 3, dice: 1 })], rolls: [15, 3, 15, 3, 15, 3] });
    act(match, 'a', 'cast', { spell: 's', slot: 1, target: 'b' });
    act(match, 'a', 'stopAiming');
    expect([offers(match).includes('aim'), lost(match, 'b')]).toEqual([false, 9]);
  });
});

describe('the shipped spells that differ from a simpler version', () => {
  const from = (id: string) => ({ from: id });
  const knows = (spellId: string, more: Table & { rolls?: number[] } = {}) =>
    table([{ id: 'a', at: [1, 2], knows: [spellId], fields: { castsAs: 5, noMaterial: true } }, { id: 'b', at: [5, 2] }], { ...more, entities: [from(spellId), ...(more.entities ?? [])] });
  const throwsSaves = (match: Match) => signals(match, 'save.rolled');

  it('Grease makes a 10-foot square Difficult Terrain for a minute, and whoever is in it saves or falls Prone', () => {
    const match = knows('grease', { rolls: [1] });
    const aim = options(match, 'castAt').find((o) => o.mark === 'b')!;
    act(match, 'a', 'castAt', aim);
    expect(condition(match, 'b', 'prone')).toBe(true);
    const slick = () => readState(match.registry, match.scenario, match.state, "range(16).map(x, range(5).filter(y, cellAt(cell(x, y, 0)).terrain == 'difficult').size()).sum()");
    expect(slick()).toBe(4);
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(slick()).toBe(0);
  });

  it('Grease catches one that ends its turn in it', () => {
    const match = knows('grease', { rolls: [20, 1] });
    act(match, 'a', 'castAt', options(match, 'castAt').find((o) => o.mark === 'b')!);
    expect(condition(match, 'b', 'prone')).toBe(false);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(condition(match, 'b', 'prone')).toBe(true);
  });

  it('Grease catches one each time it comes into it, and again as it ends its turn there', () => {
    // b saves as it appears, then coming back in, coming back in again, and at the end of the turn, which fails.
    const match = knows('grease', { rolls: [20, 20, 20, 1] });
    act(match, 'a', 'castAt', options(match, 'castAt').find((o) => o.mark === 'b')!);
    act(match, 'a', 'endTurn');
    const walk = (x: number) => act(match, 'b', 'move', { to: { x, y: 2, z: 0 } });
    walk(4);
    walk(5);
    walk(4);
    walk(5);
    expect([throwsSaves(match).length, condition(match, 'b', 'prone')]).toEqual([3, false]);
    act(match, 'b', 'endTurn');
    expect(condition(match, 'b', 'prone')).toBe(true);
  });

  it('Sacred Flame takes no help from cover', () => {
    const total = (more: Who[]) => {
      const match = table([{ id: 'a', at: [1, 2], knows: ['sacred-flame'], fields: { castsAs: 5, noMaterial: true } }, { id: 'b', at: [5, 2] }, ...more], { entities: [from('sacred-flame')], rolls: [4, 4] });
      act(match, 'a', 'cast', { spell: 'sacred-flame', slot: 0, target: 'b' });
      return throwsSaves(match).at(-1)!.total;
    };
    expect(total([{ id: 'c', at: [3, 2], side: 'a' }])).toBe(total([]));
  });

  it('Shield is offered against a natural 20, which still hits, and lasts the round', () => {
    const match = table([{ id: 'a', at: [1, 2], wields: ['club'] }, { id: 'b', at: [2, 2], knows: ['shield'], fields: { castsAs: 1 } }],
      { entities: [from('shield')], rolls: [20, 1, 1] });
    act(match, 'a', 'attack', { target: 'b' });
    act(match, 'b', 'castWard', { spell: 'shield' });
    expect([value(match, 'b', 'hp') < (value(match, 'b', 'hpMax') as number), value(match, 'b', 'shielded')]).toEqual([true, true]);
  });

  it('Spirit Guardians halves the Speed of others in it, and of no ally', () => {
    const match = table(
      [{ id: 'a', at: [1, 2], knows: ['spirit-guardians'], fields: { castsAs: 5, noMaterial: true } }, { id: 'b', at: [3, 2] }, { id: 'c', at: [2, 2], side: 'a' }],
      { entities: [from('spirit-guardians')] });
    act(match, 'a', 'castAt', { spell: 'spirit-guardians', slot: 3 });
    while (offers(match).includes('include')) {
      const about = match.request().reports.aiming[0].fields.chosen as string[];
      act(match, 'a', 'include', { take: about[0] === 'b' });
    }
    expect([value(match, 'b', 'pace'), value(match, 'c', 'pace'), value(match, 'a', 'pace')]).toEqual([15, 30, 30]);
    act(match, 'a', 'endTurn');
    for (const x of [4, 5]) act(match, 'b', 'move', { mode: 'walk', to: cell(x, 2) });
    expect(value(match, 'b', 'pace')).toBe(30);
  });

  it('Fireball sets a flammable object in it burning', () => {
    const hay = { id: 'hay', kind: 'thing', fields: { name: 'Hay', material: 'wood', size: 'small', flammable: true, lies: [cell(5, 3)] } };
    const match = knows('fireball', { entities: [hay] });
    act(match, 'a', 'castAt', options(match, 'castAt').find((o) => o.mark === 'b')!);
    expect(fields(match, 'hay').burning).toBe(true);
  });

  it('Fire Bolt aimed at a flammable object sets it burning, as the GM rules', () => {
    const hay = { id: 'hay', kind: 'thing', fields: { name: 'Hay', material: 'wood', size: 'small', flammable: true, statedAc: 5, toughness: 100, lies: [cell(5, 3)] } };
    const match = knows('fire-bolt', { entities: [hay], rolls: [15, 6, 6] });
    rule(match, 'a', 'spellThing', { spell: 'fire-bolt', thing: 'hay' });
    expect(fields(match, 'hay').burning).toBe(true);
  });
});
