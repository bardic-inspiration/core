// The Wizard and its Evoker (`modules/wizard.yaml`): the rules in a fight and a rest with known rolls, and characters
// built with it.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { readProject } from '../src/node.ts';
import { readYaml } from '../src/load.ts';
import { build, classRegistry, hero, links, random, type Pick } from './dnd-build.ts';
import { choose, read, rollSaves } from './helpers.ts';
import { fields, NAME, offering, registry, rule, signals, table, type Table, value, type Who } from './dnd-table.ts';

const spell = (id: string, more: Record<string, unknown> = {}) => ({
  id, kind: 'spell',
  fields: { name: id, classes: ['wizard'], school: 'evocation', level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', ...more },
});
const bolt = spell('spark', { level: 0, form: 'attack', dice: 1, die: 10 });
const splash = spell('splash', { level: 0, dice: 1 });
const burst = spell('burst', { half: true });
const ball = spell('ball', { level: 3, form: 'area', shape: 'sphere', size: 20, range: 150, half: true, dice: 8 });

/** `a`, a Wizard with Intelligence 16, who has `spells` prepared and faces `b` four squares off. */
function duel(level: number, spells: Record<string, any>[], rolls: number[] = [], { a = {}, b = {}, others = [], more = {} }: { a?: Partial<Who>; b?: Partial<Who>; others?: Who[]; more?: Table } = {}): Match {
  const ids = spells.map((one) => one.id as string);
  return table([
    {
      id: 'a', at: [1, 2], knows: ids, ...a,
      fields: {
        ability: { str: 8, dex: 14, con: 12, int: 16, wis: 12, cha: 10 }, hitDice: 20, ownWizardLevel: level, wizardPath: level >= 3 ? 'evoker' : 'none',
        castingAs: { wizard: 'int' }, sourceClass: { wizard: 'wizard' }, preparedBy: { wizard: ids }, ...a.fields,
      },
    },
    { id: 'b', at: [5, 2], ...b, fields: { hitDice: 20, ...b.fields } }, ...others,
  ], { ...more, entities: [...spells, ...(more.entities ?? [])], rolls });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const ruled = (match: Match, intent: string, params: Record<string, unknown> = {}) => rule(match, 'a', intent, params);
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const pending = (match: Match) => (rollSaves(match), match.request().options);
const asked = (match: Match) => [...new Set(pending(match).map((one) => one.intent))];
const offered = (match: Match, id: string) => pending(match).filter((one) => one.intent === 'cast' && one.params.spell === id);
const slots = (match: Match) => value(match, 'a', 'slotsLeft') as number[];
const d12s = (match: Match) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === 12).reduce((sum, event) => sum + (event as { n: number }).n, 0);
const item = (id: string, more: Record<string, unknown>) => ({ id, kind: 'item', fields: { name: id, ...more } });
const book = item('book', { spellbook: true, focusFor: ['wizard'] });

describe('Potent Cantrip', () => {
  it('deals half on a miss or a successful save, from level 3', () => {
    const miss = (level: number) => {
      const match = duel(level, [bolt], [2, 7]);
      act(match, 'a', 'cast', { spell: 'spark' });
      return lost(match, 'b');
    };
    const saved = (level: number) => {
      const match = duel(level, [splash], [5, 20]);
      act(match, 'a', 'cast', { spell: 'splash' });
      return lost(match, 'b');
    };
    expect([miss(3), saved(3)]).toEqual([3, 2]);
    expect([miss(2), saved(2)]).toEqual([0, 0]);
  });
});

describe('Sculpt Spells', () => {
  const ally = (id: string, at: [number, number]): Who => ({ id, at, side: 'a', fields: { hitDice: 20 } });
  const cast = (level: number, params: Record<string, unknown> = {}) => {
    const match = duel(level, [ball], [1, 1, 1, 1, 1, 1, 1, 1], { others: [ally('c', [6, 2]), ally('d', [4, 2])] });
    choose(match, 'a', 'castAt', { spell: 'ball', mark: 'b', ...params });
    match.advance();
    return match;
  };

  it('spares creatures it sees, one and the level of the spell, which take nothing', () => {
    const match = cast(6);
    for (const target of ['b', 'c', 'd']) expect(pending(match).map((one) => one.params.target)).toContain(target);
    act(match, 'a', 'singleOut', { target: 'c' });
    act(match, 'a', 'singleOut', { target: 'd' });
    act(match, 'a', 'singleNoMore');
    expect([lost(match, 'c'), lost(match, 'd'), lost(match, 'b') > 0]).toEqual([0, 0, true]);
  });

  it('is not had before level 6, nor for another school', () => {
    expect(asked(cast(5))).not.toContain('singleOut');
    const fog = spell('fog', { ...ball.fields, name: 'fog', school: 'conjuration' });
    const match = duel(6, [fog], [1, 1, 1, 1, 1, 1, 1, 1], { others: [ally('c', [6, 2])] });
    act(match, 'a', 'castAt', { spell: 'fog', mark: 'b' });
    expect(lost(match, 'c')).toBeGreaterThan(0);
  });

  it('asks nothing for an evocation that calls for no saving throw', () => {
    const zap = spell('zap', { form: 'attack', level: 1, dice: 1, die: 10 });
    const match = duel(6, [zap], [15, 1], { others: [ally('c', [6, 2])] });
    choose(match, 'a', 'cast', { spell: 'zap' });
    match.advance();
    expect(asked(match)).not.toContain('singleOut');
  });

  it('counts the level of the slot spent', () => {
    const others = ['c', 'd', 'e', 'f', 'g'].map((id, i) => ally(id, [4 + (i % 3), 1 + 2 * Math.floor(i / 3)]));
    const match = duel(9, [ball], Array(20).fill(1), { others });
    choose(match, 'a', 'castAt', { spell: 'ball', mark: 'b', slot: 4 });
    let spared = 0;
    for (match.advance(); asked(match).includes('singleOut'); match.advance(), spared += 1) choose(match, 'a', 'singleOut', { target: pending(match).find((one) => one.intent === 'singleOut')!.params.target });
    expect(spared).toBe(5);
  });
});

describe('Empowered Evocation', () => {
  const run = (level: number, one = burst, rolls = [2, 2, 1]) => {
    const match = duel(level, [one], rolls, {});
    act(match, 'a', 'cast', { spell: one.id });
    return lost(match, 'b');
  };

  it('adds Intelligence to the damage of an evocation from level 10', () => {
    // Sculpt Spells has no one to spare but the foe, which it is asked about.
    const sculpted = (level: number) => {
      const match = duel(level, [burst], [2, 2, 1]);
      choose(match, 'a', 'cast', { spell: 'burst' });
      act(match, 'a', 'singleNoMore');
      return lost(match, 'b');
    };
    expect([sculpted(10), sculpted(9)]).toEqual([7, 4]);
  });

  it('adds nothing to another school', () => {
    const other = spell('burn', { school: 'conjuration' });
    const match = duel(10, [other], [2, 2, 1]);
    act(match, 'a', 'cast', { spell: 'burn' });
    expect(lost(match, 'b')).toBe(4);
  });

  it('adds it to one damage roll of a casting that has several', () => {
    const rays = spell('rays', { form: 'attack', level: 2, count: 3, dice: 1, die: 6 });
    const match = duel(10, [rays], [15, 1, 15, 1, 15, 1]);
    choose(match, 'a', 'cast', { spell: 'rays' });
    while (asked(match).includes('aim')) choose(match, 'a', 'aim', { target: 'b' });
    // Three rays of 1 each, and 3 once.
    expect([lost(match, 'b'), fields(match, 'a').empowered]).toEqual([6, false]);
  });

  it('is not a level 9 Wizard’s', () => {
    const match = duel(9, [burst], [2, 2, 1]);
    choose(match, 'a', 'cast', { spell: 'burst' });
    act(match, 'a', 'singleNoMore');
    expect(lost(match, 'b')).toBe(4);
    expect(run(2)).toBe(4);
  });
});

describe('Overchannel', () => {
  const burn = spell('burn', { school: 'conjuration', dice: 2, die: 6, level: 1 });
  const once = (match: Match, params: Record<string, unknown>, pick = 'overchannelSpell') => {
    choose(match, 'a', 'cast', params);
    match.advance();
    act(match, 'a', pick);
  };

  it('deals the most the dice could, free the first time and hurting past Immunity after', () => {
    const match = duel(14, [burn], [1, 1, 20, 1, 1, 20, 3, 4, 1, 1, 20, 5, 5, 5], { a: { fields: { immune: ['necrotic'] } } });
    once(match, { spell: 'burn', slot: 1 });
    expect([lost(match, 'b'), lost(match, 'a'), d12s(match)]).toEqual([0, 0, 0]);
    // It saved against a spell without `half`; this one does not save.
    expect(fields(match, 'a').overchanneled).toBe(1);
  });

  it('maximizes a failed save and prices each use after the first at a die more a slot level', () => {
    const match = duel(14, [burn], [1, 1, 1, 2, 2, 1, 3, 4, 3, 3, 1, 5, 5, 5, 5, 5, 5], { a: { fields: { immune: ['necrotic'], resists: ['necrotic'] } } });
    once(match, { spell: 'burn', slot: 1 });
    expect([lost(match, 'b'), lost(match, 'a')]).toEqual([12, 0]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    once(match, { spell: 'burn', slot: 1 });
    // 2d12 for the level 1 slot: 3 and 4.
    expect([lost(match, 'b'), lost(match, 'a'), d12s(match)]).toEqual([24, 7, 2]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    once(match, { spell: 'burn', slot: 2 });
    // 3d12 a level for a level 2 slot.
    expect(d12s(match)).toBe(8);
    ruled(match, 'longRest');
    expect(fields(match, 'a').overchanneled).toBe(0);
  });

  it('may be held back, and is not offered for a cantrip, a slot of level 6, or before level 14', () => {
    const match = duel(14, [burn], [1, 1, 1]);
    once(match, { spell: 'burn', slot: 1 }, 'holdBack');
    expect([lost(match, 'b'), fields(match, 'a').overchanneled, fields(match, 'a').overchannel]).toEqual([2, 0, 'ask']);
    const high = duel(14, [burn], [1, 1, 1]);
    act(high, 'a', 'cast', { spell: 'burn', slot: 6 });
    expect(asked(high)).not.toContain('overchannelSpell');
    const cantrip = duel(14, [splash], [1, 1, 1]);
    act(cantrip, 'a', 'cast', { spell: 'splash' });
    expect(asked(cantrip)).not.toContain('overchannelSpell');
    const early = duel(13, [burn], [1, 1, 1]);
    act(early, 'a', 'cast', { spell: 'burn', slot: 1 });
    expect(asked(early)).not.toContain('overchannelSpell');
  });
});

describe('Arcane Recovery', () => {
  const spent = (level: number, used: Record<string, number>, more: Record<string, unknown> = {}) => {
    const match = duel(level, [], [], { a: { fields: { slotsSpent: used, ...more } } });
    ruled(match, 'shortRest');
    while (asked(match).includes('keepHitDice')) choose(match, 'a', 'keepHitDice');
    return match;
  };

  it('takes back slots of up to half the level, rounded up, after a Short Rest', () => {
    const match = spent(5, { '1': 4, '2': 3, '3': 2 });
    expect([asked(match), pending(match).map((one) => one.params.level).filter(Boolean)]).toEqual([['recoverSlot', 'stopRecovering'], [1, 2, 3]]);
    act(match, 'a', 'recoverSlot', { level: 2 });
    expect(pending(match).map((one) => one.params.level).filter(Boolean)).toEqual([1]);
    act(match, 'a', 'recoverSlot', { level: 1 });
    expect([slots(match).slice(1, 4), value(match, 'a', "usesSpent['arcaneRecovery']")]).toEqual([[1, 1, 0], 1]);
  });

  it('works once a Long Rest, and not at all if declined', () => {
    const match = spent(5, { '1': 4 });
    act(match, 'a', 'recoverSlot', { level: 1 });
    act(match, 'a', 'stopRecovering');
    ruled(match, 'shortRest');
    while (asked(match).includes('keepHitDice')) choose(match, 'a', 'keepHitDice');
    expect(asked(match)).not.toContain('recoverSlot');
    const kept = spent(5, { '1': 4 });
    act(kept, 'a', 'stopRecovering');
    expect(value(kept, 'a', 'usesSpent.size()')).toBe(0);
  });

  it('takes back no slot of level 6 or higher', () => {
    const match = spent(20, { '6': 1, '5': 1 });
    expect(pending(match).map((one) => one.params.level).filter(Boolean)).toEqual([5]);
  });

  it('is nothing to a creature with no Wizard level', () => {
    const match = spent(0, { '1': 1 }, { castsAs: 5 });
    expect(asked(match)).not.toContain('recoverSlot');
  });
});

describe('Ritual Adept', () => {
  const rite = spell('sense', { school: 'divination', ritual: true });
  const holding = (holds: boolean) => duel(1, [], [], {
    a: { fields: { learnedBy: { wizard: ['sense'] } } },
    more: {
      entities: [rite, book], links: [{ rel: 'learned', from: 'a', to: 'sense' }, ...(holds ? [{ rel: 'holds', from: 'a', to: 'book' }] : [])],
    },
  });

  it('casts a Ritual in its book unprepared, and only with the book in hand', () => {
    expect(value(holding(true), 'a', "ritesFrom['wizard']")).toBe(true);
    expect(value(holding(false), 'a', "ritesFrom['wizard']")).toBe(false);
    const ways = (match: Match) => pending(match).filter((one) => one.params.spell === 'sense').map((one) => [one.intent, one.params.rite]);
    expect(ways(holding(true))).toEqual([['beginCast', true]]);
    expect(ways(holding(false))).toEqual([]);
  });
});

describe('a Spellcasting Focus', () => {
  it('may be the spellbook', () => {
    const dust = spell('dust', { material: true });
    const ways = (holds: boolean) => offered(duel(1, [dust], [], { more: { entities: [book], links: holds ? [{ rel: 'holds', from: 'a', to: 'book' }] : [] } }), 'dust').length;
    expect([ways(true) > 0, ways(false)]).toEqual([true, 0]);
  });
});

describe('changing what is prepared', () => {
  const [one, two] = [spell('one'), spell('two')];
  const wizard = (level: number) => duel(level, [one], [], {
    a: { fields: { learnedBy: { wizard: ['one', 'two'] }, preparedBy: { wizard: ['one'] } } },
    more: { entities: [two], links: [{ rel: 'learned', from: 'a', to: 'one' }, { rel: 'learned', from: 'a', to: 'two' }] },
  });
  const rest = (match: Match, kind: 'shortRest' | 'longRest') => {
    ruled(match, kind);
    while (asked(match).includes('keepHitDice') || asked(match).includes('stopRecovering')) choose(match, 'a', asked(match).includes('keepHitDice') ? 'keepHitDice' : 'stopRecovering');
  };

  it('replaces any number after a Long Rest, from the book', () => {
    const match = wizard(1);
    rest(match, 'longRest');
    act(match, 'a', 'unprepareSpell', { spell: 'one' });
    act(match, 'a', 'prepareSpell', { spell: 'two' });
    expect(fields(match, 'a').preparedBy.wizard).toEqual(['two']);
  });

  it('replaces one cantrip after a Long Rest', () => {
    const flick = spell('flick', { level: 0, dice: 1 });
    const match = duel(1, [splash], [], { more: { entities: [flick, ...offering([flick]).entities], links: offering([flick]).links } });
    rest(match, 'longRest');
    act(match, 'a', 'unprepareSpell', { spell: 'splash' });
    act(match, 'a', 'prepareSpell', { spell: 'flick' });
    expect(fields(match, 'a').preparedBy.wizard).toEqual(['flick']);
    expect(asked(match)).not.toContain('unprepareSpell');
  });

  it('gives back every slot after a Long Rest', () => {
    const match = duel(5, [], [], { a: { fields: { slotsSpent: { '1': 4, '3': 2 } } } });
    rest(match, 'longRest');
    expect(slots(match).slice(1, 4)).toEqual([4, 3, 2]);
  });

  it('is Memorize Spell after a Short Rest, from level 5 and one spell only', () => {
    const match = wizard(5);
    rest(match, 'shortRest');
    act(match, 'a', 'unprepareSpell', { spell: 'one' });
    act(match, 'a', 'prepareSpell', { spell: 'two' });
    expect(fields(match, 'a').preparedBy.wizard).toEqual(['two']);
    expect(asked(match)).not.toContain('unprepareSpell');
    const early = wizard(4);
    rest(early, 'shortRest');
    expect(asked(early)).not.toContain('unprepareSpell');
  });
});

describe('Spell Mastery', () => {
  const [first, second, other, slow] = [spell('first'), spell('second', { level: 2 }), spell('other'), spell('slow', { time: 'bonus' })];
  const master = (level: number, rolls: number[] = []) => duel(level, [first, second], rolls, {
    a: {
      fields: {
        castingAs: { wizard: 'int', wizardMastery: 'int' }, sourceClass: { wizard: 'wizard', wizardMastery: 'wizard' },
        learnedBy: { wizard: ['first', 'second', 'other'], wizardMastery: ['first', 'second', 'other'] },
        preparedBy: { wizardMastery: ['first', 'second'] },
      },
    },
    more: {
      entities: [other, slow],
      links: ['first', 'second', 'other'].map((to) => ({ rel: 'learned', from: 'a', to })),
    },
  });
  const vias = (match: Match, id: string) => offered(match, id).map((one) => `${one.params.via ?? ''}:${one.params.pool}:${one.params.slot}`);

  it('casts its two spells with no slot at their own level, and with a slot above it', () => {
    const match = master(18, [2, 2, 1]);
    expect(vias(match, 'first')).toContain('spellMastery:item:1');
    expect(vias(match, 'first').filter((way) => way.startsWith('spellMastery'))).toEqual(['spellMastery:item:1']);
    expect(vias(match, 'second')).toContain('spellMastery:item:2');
    const before = slots(match);
    choose(match, 'a', 'cast', { spell: 'first', via: 'spellMastery' });
    act(match, 'a', 'singleNoMore');
    expect([slots(match), lost(match, 'b') > 0]).toEqual([before, true]);
  });

  it('is not had before level 18', () => {
    expect(vias(master(17), 'first').some((way) => way.startsWith('spellMastery'))).toBe(false);
  });

  it('may be swapped for one of the same level after a Long Rest', () => {
    const match = master(18);
    ruled(match, 'longRest');
    while (!asked(match).includes('masterSpell')) choose(match, 'a', ['holdPrepared', 'keepHitDice', 'stopRecovering'].find((one) => asked(match).includes(one))!);
    expect(pending(match).filter((one) => one.intent === 'masterSpell').map((one) => one.params.spell)).toEqual(['other']);
    act(match, 'a', 'masterSpell', { spell: 'other' });
    expect(fields(match, 'a').preparedBy.wizardMastery).toEqual(['second', 'other']);
    // One change a Long Rest: its level 2 spell is not asked about.
    expect(asked(match)).not.toContain('keepMastery');
  });
});

describe('Spell Mastery’s second level', () => {
  it('is asked about when the first is kept', () => {
    const [first, second, other] = [spell('first'), spell('second', { level: 2 }), spell('other', { level: 2 })];
    const match = duel(18, [first, second], [], {
      a: { fields: { castingAs: { wizard: 'int', wizardMastery: 'int' }, sourceClass: { wizard: 'wizard', wizardMastery: 'wizard' },
        learnedBy: { wizard: ['first', 'second', 'other'], wizardMastery: ['first', 'second', 'other'] }, preparedBy: { wizardMastery: ['first', 'second'] } } },
      more: { entities: [other], links: ['first', 'second', 'other'].map((to) => ({ rel: 'learned', from: 'a', to })) },
    });
    ruled(match, 'longRest');
    while (!asked(match).includes('masterSpell')) choose(match, 'a', ['holdPrepared', 'keepHitDice', 'stopRecovering'].find((one) => asked(match).includes(one))!);
    act(match, 'a', 'masterSpell', { spell: 'other' });
    expect(fields(match, 'a').preparedBy.wizardMastery).toEqual(['first', 'other']);
  });
});

describe('Signature Spells', () => {
  const [ray, wave] = [spell('ray', { level: 3, half: true }), spell('wave', { level: 3, half: true })];
  const signed = (rolls: number[] = []) => duel(20, [], rolls, {
    a: { fields: { alwaysBy: { wizard: ['ray', 'wave'] }, signatures: ['ray', 'wave'], classOrder: ['wizard'] } },
    more: { entities: [ray, wave], links: [{ rel: 'always', from: 'a', to: 'ray' }, { rel: 'always', from: 'a', to: 'wave' }] },
  });
  const free = (match: Match, id: string) => offered(match, id).some((one) => String(one.params.via).startsWith('signature'));

  it('casts each once at level 3 with no slot, until a Short Rest', () => {
    const match = signed([2, 2, 1, 2, 2, 1]);
    expect([free(match, 'ray'), free(match, 'wave')]).toEqual([true, true]);
    const before = slots(match);
    act(match, 'a', 'cast', { spell: 'ray', via: 'signatureFirst' });
    while (asked(match).some((intent) => ['singleNoMore', 'overchannelSpell'].includes(intent))) choose(match, 'a', asked(match).includes('singleNoMore') ? 'singleNoMore' : 'holdBack');
    expect(slots(match)).toEqual(before);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([free(match, 'ray'), free(match, 'wave')]).toEqual([false, true]);
    ruled(match, 'shortRest');
    while (asked(match).includes('keepHitDice') || asked(match).includes('stopRecovering')) choose(match, 'a', asked(match)[0]);
    expect(value(match, 'a', "usesSpent['signatureFirst']")).toBe(0);
  });
});

// Characters built with the class. The library is the ruleset's own content, with a catalogue of every spell.
const project = readProject(`rulesets/${NAME}`);
const documents = Object.values(project.content) as Record<string, any>[];
const spellIds = documents.flatMap((doc) => Object.entries(doc.entries ?? {}).filter(([, one]) => (one as any).kind === 'spell').map(([id]) => id));
const itemIds = documents.flatMap((doc) => Object.entries(doc.entries ?? {}).filter(([, one]) => (one as any).kind === 'item').map(([id]) => id));
const weaponIds = documents.flatMap((doc) => Object.entries(doc.entries ?? {}).filter(([, one]) => (one as any).kind === 'weapon').map(([id]) => id));
/** Evocations of levels 1 to 3 that the ruleset's content has too few of. */
const EVOCATIONS = Object.fromEntries([1, 1, 2, 2, 3, 3, 3].map((level, i) => [`evocation-${i}`, { kind: 'spell', fields: spell(`evocation-${i}`, { level }).fields }]));
const catalogue = {
  format: 4, content: { id: 'wizard-tests', version: registry.version, title: 'Wizard tests' }, ruleset: { id: NAME, version: registry.version },
  extensions: [],
  entries: {
    ...EVOCATIONS,
    everything: {
      kind: 'catalogue', fields: { name: 'Everything' },
      links: [
        ...weaponIds.map((to) => ({ rel: 'offersWeapons', to })), ...itemIds.map((to) => ({ rel: 'offersItems', to })),
        ...[...spellIds, ...Object.keys(EVOCATIONS)].map((to) => ({ rel: 'offersSpells', to })),
      ],
    },
  },
};
const content = loadContent(registry, [...documents, catalogue]);
const scenario = (id: string, entities: Record<string, unknown>[], more: Record<string, unknown> = {}) => loadScenario(registry, {
  format: 4, scenario: { id }, ruleset: { id: NAME, version: registry.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, entities: [{ id: 'all', from: 'everything' }, ...entities], ...more,
} as never, { content });
const made = (level: number, picks: Pick[] = [], otherwise?: (count: number) => number, seed = 1): Match => build(new Match(registry, scenario('creation', [
  { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } },
], { build: true }), seed), picks, otherwise);
const sheet = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
const exported = (match: Match): ExportDoc => exportEntities(match, ['hero']);

/** What the preset makes of each level, after a sage whose class preset it is. */
const PRESET: Pick[] = [['takeClass', { cls: 'wizard' }], ['quickSage'], ...Array.from({ length: 19 }, (): Pick => ['quickEvoker'])];

describe('a built Wizard', () => {
  const low = made(5, [['quickEvoker'], ['quickSage'], ['quickEvoker'], ['quickEvoker'], ['quickEvoker'], ['quickEvoker']]);

  it('has the Core Wizard Traits', () => {
    expect([sheet(low, "classHitDie['wizard']"), sheet(low, 'saves'), sheet(low, 'weaponTraining'), sheet(low, 'armorTraining')])
      .toEqual([6, ['int', 'wis'], ['simple'], []]);
    expect(hero(low).skills).toEqual(expect.arrayContaining(['arcana', 'investigation']));
    expect([sheet(low, "classPrimary['wizard']"), links(low, 'holds').some((id) => id.endsWith('wizard-spellbook'))]).toEqual([true, true]);
    expect(links(low, 'wields').map((id) => id.split('/').at(-1)).sort()).toEqual(expect.arrayContaining(['dagger', 'quarterstaff']));
  });

  it('casts with Intelligence from a spellbook, with the table’s cantrips, prepared spells and slots', () => {
    expect([sheet(low, "castingAs['wizard']"), sheet(low, "cantripMax['wizard']"), sheet(low, "prepareMax['wizard']"), sheet(low, "prepareLevel['wizard']")]).toEqual(['int', 4, 9, 3]);
    expect(sheet(low, 'slotsTotal').slice(1, 4)).toEqual([4, 3, 2]);
    // The wizard's own: the species may give a cantrip beside them.
    const ids = sheet(low, 'knows.map(s, s.id)') as string[];
    const prepared = (sheet(low, 'knows.map(s, s.level)') as number[]).filter((_, i) => hero(low).preparedBy.wizard.includes(ids[i]));
    expect([prepared.filter((l) => l === 0).length, prepared.filter((l) => l > 0).length]).toEqual([4, 9]);
  });

  it('writes six spells at level 1 and two a level, and two more and one a slot level for an Evoker', () => {
    // 6 + 4 × 2, two at level 3, and one for the slots of level 3 at level 5.
    expect(hero(low).learnedBy.wizard).toHaveLength(6 + 8 + 2 + 1);
    expect(hero(low).learnedBy.wizard.every((id: string) => sheet(low, `learned.filter(s, s.id == '${id}')[0].level`) <= 3)).toBe(true);
  });

  it('has Expertise from Scholar, and the Evoker subclass', () => {
    expect([hero(low).expertise, hero(low).wizardPath]).toEqual([['arcana'], 'evoker']);
  });

  it('is offered its subclass and features by hand too', () => {
    // A level of Wizard three times, as other classes are offered beside it.
    const match = made(3, Array.from({ length: 3 }, (): Pick => ['takeClass', { cls: 'wizard' }]), (count) => 0);
    expect(hero(match).ownWizardLevel).toBe(3);
    expect(hero(match).wizardPath).toBe('evoker');
  });

  it('gains only the Hit Die and level 1 features when multiclassing', () => {
    const reg = classRegistry(['adept']);
    const fixture = readYaml('tests/fixtures/dnd-classes/adept-content.yaml') as object;
    const both = loadContent(reg, [...documents, catalogue, { ...fixture, ruleset: { id: NAME, version: reg.version } }]);
    const match = build(new Match(reg, loadScenario(reg, {
      format: 4, scenario: { id: 'creation' }, ruleset: { id: NAME, version: reg.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, build: true,
      entities: [{ id: 'all', from: 'everything' }, { id: 'spellbook', from: 'spellbook' },
        { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 2 } }],
    } as never, { content: both }), 1), [
      ['takeClass', { cls: 'adept' }], ['buildOrigin'],
      ...['str', 'int', 'wis', 'dex', 'con', 'cha'].map((to): Pick => ['assignScore', { to }]), ['chooseBackground', { background: 'criminal' }],
      ['chooseSpread', { spread: 'twoAndOne' }], ['raiseScore', { of: 'int' }], ['raiseScore', { of: 'con' }], ['takeClass', { cls: 'wizard' }],
    ]);
    const of = (path: string) => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
    expect([of("classHitDie['wizard']"), hero(match).ownWizardLevel, hero(match).saves.includes('int'), of("cantripMax['wizard']")]).toEqual([6, 1, false, 3]);
    expect(hero(match).weaponTraining).toEqual(['simple', 'martial']);
    expect(hero(match).learnedBy.wizard).toHaveLength(6);
  });

  const top = made(20, PRESET);

  it('gets Ability Score Improvements at 4, 8, 12 and 16, and an Epic Boon at 19', () => {
    expect(signals(top, 'feat.due').filter((one) => one.category === 'any')).toHaveLength(5);
    expect(sheet(top, "cantripMax['wizard']")).toBe(5);
  });

  it('masters a spell of level 1 and of level 2, and signs two of level 3, at levels 18 and 20', () => {
    const mastered = sheet(top, "knows.filter(s, s.id in all.creature.filter(c, c.id == 'hero')[0].preparedBy['wizardMastery']).map(s, string(s.level) + string(s.time))");
    expect((mastered as string[]).sort()).toEqual(['1action', '2action']);
    expect(hero(top).signatures).toHaveLength(2);
    expect(hero(top).signatures.every((id: string) => sheet(top, `always.filter(s, s.id == '${id}')[0].level`) === 3)).toBe(true);
    // Neither counts among those prepared.
    expect(sheet(top, "knows.filter(s, s.level > 0 && s.id in all.creature.filter(c, c.id == 'hero')[0].preparedBy['wizard']).size()")).toBe(25);
  });

  it('passes every check, and exports and imports', () => {
    const doc = exported(top);
    const loaded = loadScenario(registry, {
      format: 4, scenario: { id: 'playing' }, ruleset: { id: NAME, version: registry.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 100 }, entities: [{ id: 'all', from: 'everything' }],
      slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    } as never, { content, entrants: { hero: doc } });
    const match = new Match(registry, loaded, 1);
    match.advance();
    expect(hero(match).ownWizardLevel).toBe(20);
  });

  it.each([2, 3, 5, 7])('is built by a seat choosing at random, to level 20 (seed %i)', (seed) => {
    const match = made(20, [['takeClass', { cls: 'wizard' }], ...Array.from({ length: 19 }, (): Pick => ['takeClass', { cls: 'wizard' }])], random(seed), seed);
    expect(hero(match).ownWizardLevel).toBe(20);
    expect(() => exported(match)).not.toThrow();
  });
});
