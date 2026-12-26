// What a class or a stat block may change of a casting before it is offered (SRD 5.2). Each hook is used from a module of
// its own, as the class it is named after would use it: the creature with that class's tag has the feature.

import { describe, expect, it } from 'vitest';
import type { Match, Registry } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, inflict, offering, registry, rule, signals, table, type Table, value, type Who, withModule } from './dnd-table.ts';

/** A spell as content ships it. */
const shipped = (id: string) => {
  const { kind, fields } = readContent(registry, 'dnd-5e-2024').entries.get(id)!;
  return { id, kind, fields: { ...fields } };
};
const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', ...more } });
const is = (name: string) => `'${name}' in self.tags`;

// --- The features ------------------------------------------------------------------------------------------------

/** What lends a creature with `tag` the spell `id`, as Armor of Shadows does. */
const lends = (tag: string, id: string, more: Record<string, string> = {}, when = `'${tag}' in who.ownTags`) => ({
  on: 'spell.lending', when,
  do: [{
    each: 'one', in: `all.spell.filter(s, s.id == '${id}')`,
    do: [{
      call: 'offerSpell',
      with: { who: 'who', via: `'${tag}'`, from: "'warlock'", spell: 'one', levels: '[one.level]', time: 'one.time', alone: false, needs: "'all'", told: 'told', ...more },
      as: { told: 'keys' },
    }],
  }],
});

/** A Sorcerer's Metamagic: an option is picked before the spell, and its Sorcery Points go when the spell is cast. */
const metamagic = {
  fields: {
    primed: { type: 'string', default: '' },
    using: { type: 'string', default: '' },
    points: { type: 'int', default: 5 },
    castBig: { type: 'bool', default: false },
    quickened: { type: 'bool', default: false },
  },
  creature: {
    fitsSpells: "self.primed in ['distant', 'quickened', 'twinned']",
    castsFar: "self.primed == 'distant'",
    castsQuick: "self.primed == 'quickened'",
    castsHigher: "self.primed == 'twinned' ? 1 : 0",
    castsBare: "self.primed == 'subtle'",
    barsLeveled: "self.quickened || (self.primed == 'quickened' && self.castBig)",
  },
  ongoing: { eased: "self.long" },
  ongoingFields: { long: { type: 'bool', default: false } },
  intents: {
    prime: {
      actor: 'creature', params: { option: { type: 'string', in: "['distant', 'quickened', 'twinned', 'subtle', 'extended']" } },
      effects: [{ set: { 'actor.primed': 'option' } }, { call: 'refresh', with: { who: 'actor' } }],
    },
  },
  reactions: [
    {
      on: 'spell.cast', when: "'sorcerer' in caster.tags",
      do: [
        { if: "caster.primed != ''", then: [{ set: { 'caster.points': 'caster.points - 1' } }] },
        { if: "caster.primed == 'quickened'", then: [{ set: { 'caster.quickened': true } }] },
        { set: { 'caster.using': 'caster.primed', 'caster.primed': "''", 'caster.castBig': 'caster.castBig || level > 0' } },
      ],
    },
    { on: 'turn.start', when: "'sorcerer' in actor.tags", do: [{ set: { 'actor.castBig': false, 'actor.quickened': false } }] },
    {
      on: 'spell.lasting', when: "caster.using == 'extended' && work.left >= 60",
      do: [{ set: { 'work.left': 'min(86400, 2 * work.left)', 'work.long': true } }],
    },
  ],
};

const FEATURES: Record<string, any>[] = [
  metamagic,
  // For the tests: more of a turn, and a long casting's time gone by.
  {
    intents: {
      refill: {
        actor: 'creature', params: { action: { type: 'int', in: '[0, 1]' }, bonus: { type: 'int', in: '[0, 1]' } },
        effects: [{ set: { 'actor.action': 'action', 'actor.bonus': 'bonus' } }, { call: 'refresh', with: { who: 'actor' } }],
      },
      ...Object.fromEntries([['burnSlot', 'spendSlot'], ['mendSlot', 'regainSlot']].map(([id, call]) => [id, {
        actor: 'creature', params: { pool: { type: 'slotPool', in: "['slot', 'pact']" }, level: { type: 'int', in: '[1]' } },
        effects: [{ call, with: { who: 'actor', pool: 'pool', level: 'level' } }],
      }])),
      hurry: { actor: 'creature', effects: [{ each: 'work', in: 'all.ongoing.filter(w, w.casting)', do: [{ set: { 'work.pending': 0 } }] }] },
    },
  },
  // Eldritch Spear, and a Druid's Improved Elemental Fury.
  { creature: { fitsSpells: `${is('spear')} || ${is('fury')}`, cantripsReach: `s == 'druid' && ${is('fury')} ? 300 : 0` } },
  // Beast Spells: in a Wild Shape form alone.
  { creature: { castsShaped: `${is('beastly')} && self.wears.exists(f, f.keeps == 'wildShape')` } },
  // Gaze of Two Minds casts from the space of the creature it is joined to.
  {
    creature: { fitsSpells: "self.castSpace != ''" },
    intents: {
      standThere: {
        actor: 'creature', params: { whose: { type: 'string', in: "[''] + reports.contact.map(c, c.key)" } },
        effects: [{ set: { 'actor.castSpace': 'whose' } }, { call: 'refresh', with: { who: 'actor' } }],
      },
    },
  },
  // Armor of Shadows, Fiendish Vigor, and Gift of the Depths, once until a Long Rest.
  {
    fields: { vigor: { type: 'bool', default: false }, depths: { type: 'bool', default: false } },
    creature: { isLent: `${is('shadows')} || ${is('vigor')} || ${is('depths')}`, shapesSpells: is('vigor') },
    reactions: [
      lends('shadows', 'armor', { alone: 'true' }), lends('vigor', 'false-life', { alone: 'true' }),
      lends('depths', 'breathing', {}, "'depths' in who.tags && !who.depths"),
      { on: 'spell.sourced', when: "via == 'vigor'", do: [{ set: { 'caster.vigor': true } }] },
      { on: 'spell.done', when: 'caster.vigor', do: [{ set: { 'caster.vigor': false } }] },
      { on: 'spell.rolled', when: 'caster.vigor', do: [{ let: { dice: 'dice.map(d, spell.die)' } }] },
      { on: 'spell.drawn', when: "via == 'depths' && !countered", do: [{ set: { 'caster.depths': true } }] },
      { on: 'rest.finished', when: "long && creature.depths", do: [{ set: { 'creature.depths': false } }] },
    ],
  },
  // Divine Intervention: a Magic action, then any Cleric spell of level 5 or lower that isn't a Reaction.
  {
    creature: { isLent: is('intervenes') },
    intents: {
      intervene: {
        actor: 'creature', gate: "reports.me[0].fields.action > 0",
        effects: [
          { set: { 'actor.action': 'actor.action - 1' } },
          { call: 'castNow', with: { who: 'actor', via: "'intervention'" }, as: { did: 'cast' } },
          { if: '!did', then: [{ set: { 'actor.action': 'actor.action + 1' } }, { call: 'refresh', with: { who: 'actor' } }] },
        ],
      },
    },
    reactions: [{
      on: 'spell.lending', when: "who.castsOnly == 'intervention'",
      do: [{
        each: 'one', in: "all.spell.filter(s, 'cleric' in s.classes && s.level <= 5 && s.time != 'reaction')",
        do: [{
          call: 'offerSpell',
          with: { who: 'who', via: "'intervention'", from: "'cleric'", spell: 'one', levels: '[one.level]', time: "'free'", alone: false, needs: "'immaterial'", told: 'told' },
          as: { told: 'keys' },
        }],
      }],
    }],
  },
  // A stat block's Spellcasting: at will, one a day at a higher level, and one more as a Legendary Action.
  {
    fields: { castToday: { type: 'list<string>', default: [] }, legends: { type: 'int', default: 1 } },
    creature: { isLent: "'lich' in self.ownTags" },
    reactions: [
      lends('lich', 'dart', { from: "''", needs: "'immaterial'" }),
      lends('lich', 'blast', { from: "''", needs: "'immaterial'", levels: '[5]' }, "'lich' in who.tags && !('blast' in who.castToday)"),
      { on: 'spell.drawn', when: "via == 'lich' && spell.id == 'blast'", do: [{ set: { 'caster.castToday': "caster.castToday + ['blast']" } }] },
      { ...lends('legend', 'bolt', { from: "''", needs: "'immaterial'", time: "'free'" }), when: "who.castsOnly == 'legend'" },
      {
        on: 'turn.end',
        do: [{
          each: 'lich', in: "all.creature.filter(c, 'lich' in c.tags && c.id != actor.id && c.legends > 0 && c.able)",
          do: [
            { call: 'castNow', with: { who: 'lich', via: "'legend'" }, as: { did: 'cast' } },
            { if: 'did', then: [{ set: { 'lich.legends': 'lich.legends - 1' } }] },
          ],
        }],
      },
    ],
  },
  // A Multiattack that gives up one attack for a spell.
  {
    creature: { isLent: is('mage') },
    reactions: [
      lends('mage', 'dart', { from: "''", time: "'free'" }, "'mage' in who.tags && who.attacksLeft > 0"),
      { on: 'spell.drawn', when: "via == 'mage'", do: [{ set: { 'caster.attacksLeft': 'caster.attacksLeft - 1' } }] },
    ],
  },
  // Ritual Adept.
  { creature: { ritesFrom: `s == 'wizard' && ${is('adept')}` } },
];

let compiled: Registry | undefined;
/** The ruleset with every feature, compiled once. */
function reg(): Registry {
  const sources = (part: 'creature' | 'ongoing') => {
    const derived: Record<string, { sources: Record<string, string> }> = {};
    FEATURES.forEach((one, i) => { for (const [name, source] of Object.entries(one[part] ?? {})) (derived[name] ??= { sources: {} }).sources[`f${i}`] = source as string; });
    return derived;
  };
  const merged = (part: string) => Object.assign({}, ...FEATURES.map((one) => one[part] ?? {}));
  return compiled ??= withModule({
    requires: ['core', 'equipment', 'combat', 'magic', 'item-spells'],
    enums: { spellSource: ['druid', 'warlock', 'cleric', 'wizard'] },
    kinds: { creature: { fields: merged('fields'), derived: sources('creature') }, ongoing: { fields: merged('ongoingFields'), derived: sources('ongoing') } },
    intents: merged('intents'),
    reactions: FEATURES.flatMap((one) => one.reactions ?? []),
    menus: { turn: ['prime', 'standThere', 'intervene'] },
  });
}

// --- The table ---------------------------------------------------------------------------------------------------

/** `a`, with the feature `tag`, knows `spells`, and is `b`'s foe `far` squares off. */
function duel(tag: string, spells: Record<string, unknown>[], { rolls = [], far = 4, a = {}, b = {}, others = [], ...more }:
  Table & { far?: number; a?: Partial<Who>; b?: Partial<Who>; others?: Who[] } = {}): Match {
  return table([
    { id: 'a', at: [1, 2], knows: spells.map((one) => one.id as string), ...a, fields: { castsAs: 9, tags: [tag], hitDice: 20, ...a.fields } },
    { id: 'b', at: [1 + far, 2], ...b, fields: { hitDice: 20, ...b.fields } }, ...others,
  ], { reg: reg(), space: { width: 60, height: 5, levels: 4 }, ...more, entities: [...spells, ...(more.entities ?? [])], rolls });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const offered = (match: Match, id?: string, intent = 'cast') => {
  match.advance();
  return match.request().options.filter((one) => one.intent === intent && (!id || one.params.spell === id)).map((one) => one.params);
};
const asked = (match: Match) => (match.advance(), [...new Set(match.request().options.map((one) => one.intent))]);
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const conditions = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const wolf = { id: 'wolf', kind: 'statBlock', fields: { name: 'wolf', cr: '1/4', size: 'medium', ac: 12, hitDice: 2, speed: 40, ability: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 } } };
/** What each source gives a creature written out with sources, all of them on Dexterity but `str`. */
const from = (lists: Record<string, string[]>, str?: string) =>
  ({ castingAs: Object.fromEntries(Object.keys(lists).map((k) => [k, k === str ? 'str' : 'dex'])), sourceClass: Object.fromEntries(Object.keys(lists).map((k) => [k, k])), preparedBy: lists });

// --- Range -------------------------------------------------------------------------------------------------------

describe('Distant Spell, for the Sorcerer', () => {
  const primed = (one: Record<string, unknown>, far: number, more = {}) => {
    const match = duel('sorcerer', [one], { far, ...more });
    const ways = () => [...offered(match), ...offered(match, undefined, 'castAt').filter((one) => one.mark === 'b')].length;
    const before = ways();
    act(match, 'a', 'prime', { option: 'distant' });
    return [before, ways() > 0, match] as const;
  };

  it('doubles a range, and gives a spell of touch 30 feet', () => {
    expect(primed(spell('s'), 24).slice(0, 2)).toEqual([0, true]);
    expect(primed(spell('s'), 25).slice(0, 2)).toEqual([0, false]);
    expect(primed(spell('s', { reach: 'touch' }), 6).slice(0, 2)).toEqual([0, true]);
    expect(primed(spell('s', { reach: 'touch' }), 7).slice(0, 2)).toEqual([0, false]);
    // The area of a sphere of 5 feet reaches a creature a square past its range.
    expect(primed(spell('s', { form: 'area', shape: 'sphere', size: 5 }), 25).slice(0, 2)).toEqual([0, true]);
  });

  it('is used up by the spell cast, and an attack at its longer range has no Disadvantage', () => {
    const [, , match] = primed(spell('ray', { form: 'attack' }), 20, { rolls: [15, 3, 3] });
    act(match, 'a', 'cast', { spell: 'ray' });
    expect([lost(match, 'b'), fields(match, 'a').points, fields(match, 'a').primed, fields(match, 'a').castRange]).toEqual([6, 4, '', -1]);
    expect(offered(match)).toEqual([]);
  });

  it('lasts for every ray and target of that spell', () => {
    const [, , match] = primed(spell('rays', { form: 'attack', count: 2 }), 20, { rolls: [15, 3, 3, 15, 2, 2] });
    act(match, 'a', 'cast', { spell: 'rays' });
    expect(asked(match)).toContain('aim');
    act(match, 'a', 'aim', { target: 'b' });
    expect(lost(match, 'b')).toBe(10);
  });

  it('answers a spell farther off with a Counterspell', () => {
    const counter = spell('counter', { form: 'counter', level: 3, time: 'reaction', save: 'con' });
    const reaction = (option?: string) => {
      const match = duel('sorcerer', [counter], { far: 20, b: { knows: ['zap'], fields: { castsAs: 5 } }, entities: [spell('zap', { range: 200 })] });
      if (option) act(match, 'a', 'prime', { option });
      act(match, 'a', 'endTurn');
      act(match, 'b', 'cast', { spell: 'zap' });
      return asked(match).includes('counterspell');
    };
    expect([reaction(), reaction('distant')]).toEqual([false, true]);
  });
});

describe('a longer range for some spells', () => {
  const ray = spell('ray', { form: 'attack', level: 0 });
  it('is Eldritch Spear’s for the cantrip chosen', () => {
    const at = (far: number, tag = 'spear') => offered(duel(tag, [ray, spell('s')], { far, a: { fields: { farther: { ray: 150 } } } }), 'ray').length;
    expect([at(42), at(43), at(42, 'other')]).toEqual([1, 0, 0]);
  });

  it('is Improved Elemental Fury’s for each Druid cantrip that reaches 10 feet', () => {
    const at = (source: string, one: Record<string, unknown>) => {
      const lists = { druid: [] as string[], warlock: [] as string[] };
      lists[source as 'druid'].push(one.id as string);
      return offered(duel('fury', [one], { far: 50, a: { fields: from(lists) } })).length;
    };
    expect(at('druid', ray)).toBe(1);
    expect([at('warlock', ray), at('druid', spell('s')), at('druid', spell('near', { level: 0, reach: 'touch' }))]).toEqual([0, 0, 0]);
  });
});

// --- Casting time, level, duration and components -----------------------------------------------------------------

describe('Quickened Spell, for the Sorcerer', () => {
  const s = spell('s'), c = spell('c', { level: 0 });
  it('takes a Bonus Action for a spell of an action, and leaves the action', () => {
    const match = duel('sorcerer', [s, c], { rolls: [3, 3, 1, 3, 3, 1] });
    act(match, 'a', 'prime', { option: 'quickened' });
    act(match, 'a', 'cast', { spell: 's' });
    expect([fields(match, 'a').action, fields(match, 'a').bonus]).toEqual([1, 0]);
    // No other spell of level 1 or higher may follow on this turn, and a cantrip may.
    expect(offered(match).map((one) => one.spell)).toEqual(['c']);
  });

  it('can’t follow a spell of level 1 or higher', () => {
    const match = duel('sorcerer', [s, c], { rolls: [3, 3, 1] });
    act(match, 'a', 'cast', { spell: 's' });
    act(match, 'a', 'prime', { option: 'quickened' });
    expect(offered(match).map((one) => one.spell)).toEqual(['c']);
  });

  it('doesn’t reach a spell of another casting time', () => {
    const match = duel('sorcerer', [spell('swift', { time: 'bonus' }), spell('slow', { castSeconds: 60 })]);
    act(match, 'a', 'prime', { option: 'quickened' });
    expect([...new Set(offered(match).map((one) => one.spell))]).toEqual(['swift']);
    rule(match, 'a', 'refill', { action: 1, bonus: 0 });
    expect(offered(match)).toEqual([]);
  });
});

it('Twinned Spell casts a spell that takes more targets with a higher slot one level higher, at the cost of its own slot', () => {
  const charm = spell('charm', { targetsPerLevel: 1, applies: 'charmed', lasts: 600, dice: 0 });
  const match = duel('sorcerer', [charm, spell('s')], { rolls: [1, 1], others: [{ id: 'c', side: 'b', at: [5, 3] }] });
  act(match, 'a', 'prime', { option: 'twinned' });
  act(match, 'a', 'cast', { spell: 'charm', slot: 1, target: 'b' });
  expect(asked(match)).toContain('aim');
  act(match, 'a', 'aim', { target: 'c' });
  expect([conditions(match, 'b'), conditions(match, 'c')]).toEqual([['charmed'], ['charmed']]);
  expect(fields(match, 'a').slotsSpent).toEqual({ 1: 1 });
  expect(signals(match, 'spell.cast')[0].level).toBe(2);
  // A spell that takes no more targets with a higher slot is cast as it is.
  const other = duel('sorcerer', [spell('s', { dicePerLevel: 1 })], { rolls: [3, 3, 1] });
  act(other, 'a', 'prime', { option: 'twinned' });
  act(other, 'a', 'cast', { spell: 's', slot: 1 });
  expect([signals(other, 'spell.cast')[0].level, lost(other, 'b')]).toEqual([1, 6]);
});

it('Extended Spell doubles a duration of a minute or longer, up to a day', () => {
  const left = (lasts: number) => {
    const match = duel('sorcerer', [spell('s', { form: 'special', reach: 'self', lasts, concentration: true })]);
    act(match, 'a', 'prime', { option: 'extended' });
    act(match, 'a', 'cast', { spell: 's' });
    const work = Object.values(match.state.entities).find((one) => one.kind === 'ongoing')!;
    return (work.fields as Record<string, unknown>).left;
  };
  expect([left(30), left(60), left(80000)]).toEqual([30, 120, 86400]);
});

describe('Subtle Spell, for the Sorcerer', () => {
  it('needs no voice, hand or focus, and shows nothing to counter', () => {
    const counter = spell('counter', { form: 'counter', level: 3, time: 'reaction' });
    const match = duel('sorcerer', [spell('s', { material: true })], { rolls: [3, 3, 1], a: { has: 'silenced', wields: ['club', 'bow'] }, b: { knows: ['counter'], fields: { castsAs: 9 } }, entities: [counter] });
    expect(offered(match)).toEqual([]);
    act(match, 'a', 'prime', { option: 'subtle' });
    act(match, 'a', 'cast', { spell: 's' });
    expect(lost(match, 'b')).toBe(6);
    expect(signals(match, 'spell.cast')[0]).toMatchObject({ heard: false, shown: false });
  });

  it('needs no costly component for a spell that a feature waives it for, with a slot too, as Dragon Companion', () => {
    const dear = (id: string) => spell(id, { material: true, component: true, consumesComponent: true, somatic: false, verbal: false });
    const ruby = { id: 'ruby', kind: 'item', fields: { name: 'ruby', componentFor: 's' } };
    const cast = (immaterial: string[], held: boolean) => {
      const match = duel('spear', [dear('s'), dear('other')], { rolls: [3, 3, 1], a: { fields: { immaterial } }, entities: [ruby], links: held ? [{ rel: 'holds', from: 'a', to: 'ruby' }] : [] });
      const found = [offered(match, 's').length > 0, offered(match, 'other').length > 0];
      if (found[0]) {
        choose(match, 'a', 'cast', { spell: 's', target: 'b' });
        rollSaves(match);
      }
      return [...found, 'ruby' in match.state.entities, signals(match, 'spell.cast').map((s) => s.shown)];
    };
    expect(cast([], false)).toEqual([false, false, true, []]);
    expect(cast(['s'], false)).toEqual([true, false, true, [false]]);
    // It spends nothing it holds.
    expect(cast(['s'], true)).toEqual([true, false, true, [false]]);
    expect(cast([], true)).toEqual([true, false, false, [true]]);
  });

  it('still takes a component with a cost, and it shows', () => {
    const ruby = { id: 'ruby', kind: 'item', fields: { name: 'ruby', componentFor: 's' } };
    const cast = (held: boolean) => {
      const match = duel('sorcerer', [spell('s', { material: true, component: true, consumesComponent: true })], { rolls: [3, 3, 1], a: { has: 'silenced' }, entities: [ruby], links: held ? [{ rel: 'holds', from: 'a', to: 'ruby' }] : [] });
      act(match, 'a', 'prime', { option: 'subtle' });
      return match;
    };
    expect(offered(cast(false))).toEqual([]);
    const match = cast(true);
    act(match, 'a', 'cast', { spell: 's' });
    expect([signals(match, 'spell.cast')[0].shown, match.state.entities.ruby]).toEqual([true, undefined]);
  });
});

// --- A form, another space, and a second target --------------------------------------------------------------------

describe('Beast Spells, for the Druid', () => {
  const plain = spell('plain', { material: true }), dear = spell('dear', { material: true, component: true });
  const ruby = { id: 'ruby', kind: 'item', fields: { name: 'ruby', componentFor: 'dear' } };
  const shaped = (tag: string, keeps = 'wildShape', more = {}) => {
    const match = duel(tag, [plain, dear, spell('wall', { form: 'area', shape: 'sphere', size: 5 })], { blocks: [wolf], entities: [ruby], links: [{ rel: 'holds', from: 'a', to: 'ruby' }], ...more });
    rule(match, 'a', 'assumeShape', { form: 'wolf', keeps, temporary: 0, lasts: 600 });
    act(match, 'a', 'dropProne');
    return match;
  };

  it('casts in a Wild Shape form without a focus, but no spell whose component has a cost', () => {
    const match = shaped('beastly');
    expect([...new Set(offered(match).map((one) => one.spell))]).toEqual(['plain']);
    expect(offered(match, 'wall', 'castAt').length).toBeGreaterThan(0);
  });

  it('casts nothing in another’s form, without the feature, or with no voice', () => {
    expect(offered(shaped('other'))).toEqual([]);
    expect(offered(shaped('beastly', 'polymorph'))).toEqual([]);
    expect(offered(shaped('beastly', 'wildShape', { a: { has: 'silenced' } }))).toEqual([]);
  });
});

describe('Gaze of Two Minds, for the Warlock', () => {
  const ray = spell('ray', { form: 'attack' });
  const pal: Who = { id: 'pal', side: 'a', at: [18, 2] };
  it('casts from the other creature’s space', () => {
    const match = duel('gaze', [ray], { far: 20, others: [pal], rolls: [15, 3, 3] });
    expect(offered(match)).toEqual([]);
    act(match, 'a', 'standThere', { whose: 'pal' });
    act(match, 'a', 'cast', { spell: 'ray' });
    expect(lost(match, 'b')).toBe(6);
  });

  it('has the Disadvantage of a foe beside that space, and not of one beside its own', () => {
    // It throws unless the attack takes just so many d20s.
    const dice = (n: number, foe: [number, number], whose: string) => {
      const match = duel('gaze', [ray], { far: 9, others: [{ ...pal, at: [6, 2] }, { id: 'c', side: 'b', at: foe }], rolls: [...Array(n).fill(15), 3, 3] });
      act(match, 'a', 'standThere', { whose });
      act(match, 'a', 'cast', { spell: 'ray', target: 'b' });
      return lost(match, 'b');
    };
    expect([dice(2, [6, 3], 'pal'), dice(1, [1, 3], 'pal'), dice(1, [6, 3], ''), dice(2, [1, 3], '')]).toEqual([6, 6, 6, 6]);
  });

  it('spreads a cone from that space', () => {
    const match = duel('gaze', [spell('cone', { form: 'area', reach: 'self', shape: 'cone', size: 15 })], { far: 20, others: [pal], rolls: [3, 3, 1] });
    expect(offered(match, 'cone', 'castAt').filter((one) => one.mark === 'b')).toEqual([]);
    act(match, 'a', 'standThere', { whose: 'pal' });
    act(match, 'a', 'castAt', { spell: 'cone', mark: 'b' });
    expect(lost(match, 'b')).toBe(6);
  });
});

it('Words of Creation takes a second target within 10 feet of the first', () => {
  const word = spell('word', { form: 'save', dice: 2 });
  const match = duel('bard', [word], { rolls: [3, 3, 1, 1], a: { fields: { twoTargets: ['word'] } }, others: [{ id: 'c', side: 'b', at: [7, 2] }, { id: 'd', side: 'b', at: [8, 2] }] });
  act(match, 'a', 'cast', { spell: 'word', target: 'b' });
  match.advance();
  expect(match.request().options.filter((one) => one.intent === 'aim').map((one) => one.params.target)).toEqual(['c']);
  act(match, 'a', 'aim', { target: 'c' });
  expect(['b', 'c', 'd'].map((id) => lost(match, id))).toEqual([6, 6, 0]);
  expect(match.state.experience.a?.stretch?.stretch?.current ?? null).toBeNull();
});

// --- Spells that are lent ------------------------------------------------------------------------------------------

describe('an Eldritch Invocation', () => {
  const armor = spell('armor', { form: 'bestow', reach: 'touch', lasts: 600, dice: 0 });
  const lists = { fields: from({ warlock: [], cleric: [] }, 'warlock') };
  it('casts a spell at will on its caster alone, with no slot and with the Warlock’s numbers', () => {
    const match = duel('shadows', [], { a: { ...lists }, entities: [armor], others: [{ id: 'c', side: 'a', at: [2, 2] }] });
    expect(offered(match)).toEqual([{ spell: 'armor', via: 'shadows', slot: 1, pool: 'item', target: 'a' }]);
    act(match, 'a', 'cast', { spell: 'armor' });
    const work = Object.values(match.state.entities).find((one) => one.kind === 'ongoing')!.fields as Record<string, unknown>;
    expect([work.castFrom, fields(match, 'a').slotsSpent, fields(match, 'a').action, fields(match, 'a').castFrom]).toEqual(['warlock', {}, 0, '']);
  });

  it('takes the spell’s components', () => {
    expect(offered(duel('shadows', [], { a: { ...lists, has: 'silenced' }, entities: [armor] }))).toEqual([]);
    const seen = duel('shadows', [], { a: lists, entities: [armor] });
    act(seen, 'a', 'cast', { spell: 'armor' });
    expect(signals(seen, 'spell.cast')[0]).toMatchObject({ heard: true, shown: true });
  });

  it('is told once, whatever else its caster holds', () => {
    const rope = { id: 'rope', kind: 'item', fields: { name: 'rope' } };
    const match = duel('shadows', [], { a: lists, entities: [armor, rope], links: [{ rel: 'holds', from: 'a', to: 'rope' }] });
    act(match, 'a', 'dash');
    expect(match.log.filter((one) => one.t === 'withdraw' && (one as unknown as { report: string }).report === 'itemSpell')).toEqual([]);
    // It is taken back once it can't be cast, and returns.
    inflict(match, 'a', 'silenced');
    act(match, 'a', 'dropProne');
    expect(fields(match, 'a').lent).toEqual([]);
  });

  it('knows its own casting, so Fiendish Vigor has the most on the die', () => {
    const match = duel('vigor', [], { a: { ...lists, fields: { ...lists.fields, noMaterial: true } }, entities: [shipped('false-life')], rolls: [1, 1] });
    act(match, 'a', 'cast', { spell: 'false-life' });
    expect([fields(match, 'a').tempHp, fields(match, 'a').vigor]).toEqual([12, false]);
  });

  it('casts once a Long Rest where the module keeps count', () => {
    const match = duel('depths', [], { a: lists, entities: [spell('breathing', { form: 'bestow', lasts: 600, dice: 0 })] });
    act(match, 'a', 'cast', { spell: 'breathing' });
    rule(match, 'a', 'refill', { action: 1, bonus: 1 });
    expect([offered(match), fields(match, 'a').depths]).toEqual([[], true]);
  });

  it('is read aloud from a scroll, which spares the Material component alone', () => {
    const page = (one: Record<string, unknown>, has?: string) => offered(duel('', [], {
      a: { ...(has ? { has } : {}), fields: { spellLists: ['wizard'] } }, entities: [spell('s', { classes: ['wizard'], ...one }), { id: 'page', kind: 'item', fields: { name: 'page', scrollSpell: 's' } }],
      links: [{ rel: 'holds', from: 'a', to: 'page' }],
    })).length;
    expect([page({ material: true, component: true }), page({}, 'silenced'), page({ verbal: false }, 'silenced')]).toEqual([1, 0, 1]);
  });

  it('takes none of its caster’s own component when it needs none', () => {
    const wand = { id: 'wand', kind: 'item', fields: { name: 'wand', spells: ['dear'], chargesMax: 3, charges: 3 } };
    const match = duel('', [], {
      rolls: [3, 3, 1], entities: [spell('dear', { material: true, component: true, consumesComponent: true }), wand, { id: 'ruby', kind: 'item', fields: { name: 'ruby', componentFor: 'dear' } }],
      links: ['wand', 'ruby'].map((to) => ({ rel: 'holds', from: 'a', to })),
    });
    act(match, 'a', 'cast', { spell: 'dear', via: 'wand' });
    expect([lost(match, 'b'), match.state.entities.ruby !== undefined]).toEqual([6, true]);
  });
});

describe('Divine Intervention, for the Cleric', () => {
  const classes = ['cleric'];
  const long = spell('long', { classes, level: 5, form: 'special', reach: 'self', castSeconds: 3600, material: true, component: true, lasts: 60, dice: 0 });
  const start = (more = {}) => duel('intervenes', [spell('own')], {
    entities: [long, spell('flame', { classes, level: 3 }), spell('great', { classes, level: 6 }), spell('swift', { classes, time: 'reaction' })],
    a: { fields: from({ cleric: ['own'] }) }, ...more,
  });

  it('casts any Cleric spell of level 5 or lower in its Magic action, however long it takes', () => {
    const match = start();
    act(match, 'a', 'intervene');
    expect([...new Set(offered(match).map((one) => `${one.spell} ${one.slot}`))].sort()).toEqual(['flame 3', 'long 5']);
    act(match, 'a', 'cast', { spell: 'long' });
    expect([value(match, 'a', 'concentrating'), fields(match, 'a').action, fields(match, 'a').slotsSpent]).toEqual([false, 0, {}]);
    expect(signals(match, 'spell.lasting')).toHaveLength(1);
    // Its own spells are offered again once that is done.
    rule(match, 'a', 'refill', { action: 1, bonus: 1 });
    expect(offered(match).map((one) => one.spell)).toContain('own');
  });

  it('may be let go, and says so', () => {
    const match = start();
    act(match, 'a', 'intervene');
    expect(asked(match)).toEqual(['cast', 'holdCasting']);
    act(match, 'a', 'holdCasting');
    expect([fields(match, 'a').action, fields(match, 'a').castsOnly, signals(match, 'spell.cast')]).toEqual([1, '', []]);
  });
});

describe('a stat block’s Spellcasting', () => {
  const lich = { id: 'lich', kind: 'statBlock', fields: { ...wolf.fields, name: 'lich', cr: '21', tags: ['lich'], castingAbility: 'int', ability: { ...wolf.fields.ability, int: 20 } } };
  const dart = spell('dart', { level: 1 });
  const start = (more: Record<string, unknown> = {}) => duel('lich', [], { entities: [dart], rolls: [...Array(10).fill(1), 20, 3, 3, 1], a: { fields: { castingAbility: 'int', hitDice: 20, ...more } } });

  it('casts at will at the spell’s own level, and one a day at a higher', () => {
    const match = start();
    expect(offered(match, 'dart').map((one) => [one.slot, one.pool])).toEqual([[1, 'item']]);
    expect([...new Set(offered(match, 'blast', 'castAt').map((one) => one.slot))]).toEqual([5]);
    act(match, 'a', 'castAt', { spell: 'blast', mark: 'b' });
    expect(signals(match, 'spell.cast')[0]).toMatchObject({ level: 5, heard: true, shown: true });
    rule(match, 'a', 'refill', { action: 1, bonus: 1 });
    expect([offered(match, 'blast', 'castAt'), offered(match, 'dart').length]).toEqual([[], 1]);
  });

  it('uses the stat block’s numbers', () => {
    const match = table([{ id: 'a', at: [1, 2], fields: { statBlock: ['lich'] } }, { id: 'b', at: [5, 2] }], { reg: reg(), blocks: [lich], entities: [dart], rolls: [3, 3, 1] });
    expect(offered(match).map((one) => one.via)).toEqual(['lich']);
    act(match, 'a', 'cast', { spell: 'dart' });
    // 8, +7 for its Challenge Rating and +5 for Intelligence.
    expect(signals(match, 'd20.prepare').find((one) => one.test === 'save')?.dc).toBe(20);
  });

  it('casts as a Legendary Action after another’s turn, with nothing of its own turn’s offered', () => {
    const match = start();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(asked(match)).toEqual(['cast', 'holdCasting']);
    expect(offered(match).map((one) => [one.spell, one.via])).toEqual([['bolt', 'legend']]);
    const before = fields(match, 'a').action;
    act(match, 'a', 'cast', { spell: 'bolt' });
    expect([fields(match, 'a').legends, fields(match, 'a').action - before >= 0, signals(match, 'spell.cast').length]).toEqual([0, true, 1]);
  });

  it('casts in place of one of its attacks', () => {
    const match = duel('mage', [], { entities: [dart], a: { wields: ['club'], fields: { attacksPerAction: 2 } }, far: 1, rolls: [1, 3, 3, 1] });
    expect(offered(match, 'dart')).toEqual([]);
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect(offered(match, 'dart')).toHaveLength(1);
    act(match, 'a', 'cast', { spell: 'dart' });
    expect([lost(match, 'b'), fields(match, 'a').attacksLeft, asked(match).includes('attack')]).toEqual([6, 0, false]);
  });
});

describe('every way to cast', () => {
  const docs = readProject('rulesets/dnd-5e-2024');
  const modules = [docs.ruleset, ...Object.values(docs.modules)] as { intents?: Record<string, unknown>; menus?: { casting?: string[]; turn?: string[] } }[];
  const turn = new Set(modules.flatMap((one) => one.menus?.turn ?? []));
  const casts = modules.flatMap((one) => Object.entries(one.intents ?? {})).filter(([, one]) => JSON.stringify(one).includes('"call":"source"'));
  const intents = casts.filter(([id, one]) => turn.has(id) && JSON.stringify(one).includes('castWays(')).map(([id]) => id);
  it('pays its casting time where a feature can change it', () => {
    // These two take the action whatever the spell's own time is.
    expect(casts.filter(([, one]) => /actor\.action - 1/.test(JSON.stringify(one))).map(([id]) => id).sort()).toEqual(['beginCast', 'readySpell']);
  });
  it('is one `castNow` offers', () => {
    expect(intents).toContain('castWall');
    expect(modules.flatMap((one) => one.menus?.casting ?? []).sort()).toEqual([...intents].sort());
  });

  const wall = spell('wall', { form: 'wall', length: 20, tall: 10, lasts: 60, dice: 0, range: 30 });
  const beast = spell('beast', { form: 'summon', variants: ['wolf'], lasts: 60, dice: 0, range: 30 });
  it('reaches farther for walls and summons', () => {
    const reach = (one: Record<string, unknown>, intent: string, primed: boolean) => {
      const match = duel('sorcerer', [one], { far: 9, blocks: [wolf], links: one === beast ? [{ rel: 'calls', from: 'beast', to: 'wolf' }] : [], space: { width: 30, height: 1, levels: 4 }, a: { at: [0, 0] }, b: { at: [9, 0] } });
      if (primed) act(match, 'a', 'prime', { option: 'distant' });
      act(match, 'a', intent);
      return Math.max(...offered(match, undefined, 'placeAt').map((o) => (o.at as { x: number }).x));
    };
    expect([reach(wall, 'castWall', false), reach(wall, 'castWall', true)]).toEqual([6, 12]);
    expect([reach(beast, 'castSummon', false), reach(beast, 'castSummon', true)]).toEqual([1, 10]);
  });

  it('reaches farther for a spell that takes its caster through a door, from the space it is cast from', () => {
    const door = spell('door', { form: 'door', dice: 0, range: 30, companions: 0 });
    const reach = (primed: boolean) => {
      const match = duel('sorcerer', [door], { far: 9, space: { width: 30, height: 1, levels: 4 }, a: { at: [0, 0] }, b: { at: [9, 0] } });
      if (primed) act(match, 'a', 'prime', { option: 'distant' });
      act(match, 'a', 'castDoor');
      return Math.max(...offered(match, undefined, 'placeAt').map((o) => (o.at as { x: number }).x));
    };
    expect([reach(false), reach(true)]).toEqual([6, 12]);
  });

  it('is doubled by Distant Spell on top of a cantrip’s own growth', () => {
    const spare = spell('spare', { level: 0, form: 'special', range: 15, rangeByTier: true });
    const at = (far: number, option?: string) => {
      const match = duel('sorcerer', [spare], { far });
      if (option) act(match, 'a', 'prime', { option });
      return offered(match).length;
    };
    // `a` casts at level 9, so it reaches 30 feet.
    expect([at(6), at(7), at(12, 'distant'), at(13, 'distant')]).toEqual([1, 0, 1, 0]);
  });

  it('may be lent a spell with an intent of its own', () => {
    const match = duel('intervenes', [], {
      entities: ['stone-shape', 'speak-with-dead'].map((id) => spell(id, { classes: ['cleric'], level: 4, form: 'special', dice: 0, material: true, component: true })), a: { fields: from({ cleric: [] }) },
    });
    act(match, 'a', 'intervene');
    act(match, 'a', 'shapeStone', { via: 'intervention', seal: true, dx: 1, dy: 0, dz: 0 });
    expect(signals(match, 'spell.cast')).toMatchObject([{ level: 4, pool: 'item' }]);
    expect(fields(match, 'a').action).toBe(0);
  });

  it('casts Wish as Greater Divine Intervention does, and holds the spell it copies to that spell’s range', () => {
    const rays = spell('rays', { form: 'attack', count: 2, range: 120 });
    const match = duel('sorcerer', [spell('wish', { level: 9, form: 'special', reach: 'self', dice: 0 })], {
      a: { fields: { castsAs: 17 } }, far: 20, rolls: [15, 3, 3, 15, 2, 2], entities: [rays, ...offering([rays]).entities], links: offering([rays]).links,
    });
    act(match, 'a', 'prime', { option: 'quickened' });
    act(match, 'a', 'castWish');
    act(match, 'a', 'wishSpell', { spell: 'rays' });
    act(match, 'a', 'wishAt', { target: 'b' });
    act(match, 'a', 'aim', { target: 'b' });
    expect([lost(match, 'b'), fields(match, 'a').action, fields(match, 'a').bonus]).toEqual([10, 1, 0]);
  });

  it('holds a readied spell for its longer range', () => {
    const match = duel('sorcerer', [spell('s')], { far: 20 });
    act(match, 'a', 'prime', { option: 'distant' });
    act(match, 'a', 'readySpell', { spell: 's', trigger: 'approach' });
    expect(match.state.experience.a.holding.holding.current?.fields).toMatchObject({ range: 120 });
  });

  it('brings back the dead with a spell that takes an hour, where it is lent', () => {
    const raise = spell('raise', { classes: ['cleric'], level: 5, form: 'revive', reach: 'touch', longCast: true, deadWithin: 86400, dice: 0, material: true, component: true });
    const match = duel('intervenes', [], { entities: [raise], far: 9, others: [{ id: 'd', side: 'a', at: [2, 2], fields: { hp: 0, dead: true, defeated: true } }], a: { fields: from({ cleric: [] }) } });
    act(match, 'a', 'intervene');
    expect(offered(match, 'raise', 'castRevive')).toMatchObject([{ via: 'intervention', slot: 5, body: 'd' }]);
  });
});

it('a feature may spend a slot, or give one back', () => {
  const match = duel('', []);
  const slots = (intent: string, pool: string) => { rule(match, 'a', intent, { pool, level: 1 }); return [fields(match, 'a').slotsSpent[1] ?? 0, fields(match, 'a').pactSpent]; };
  expect([slots('burnSlot', 'slot'), slots('burnSlot', 'pact'), slots('mendSlot', 'slot'), slots('mendSlot', 'slot'), slots('mendSlot', 'pact'), slots('mendSlot', 'pact')])
    .toEqual([[1, 0], [1, 1], [0, 1], [0, 1], [0, 0], [0, 0]]);
});

// --- Rituals and slots ---------------------------------------------------------------------------------------------

describe('a Ritual from a spellbook, for the Wizard', () => {
  const alarm = spell('alarm', { form: 'special', reach: 'self', ritual: true, lasts: 600, dice: 0 });
  const slow = spell('slow', { form: 'special', reach: 'self', ritual: true, castSeconds: 60, lasts: 600, dice: 0 });
  const book = (tag: string, prepared: string[] = [], more = {}) => duel(tag, [alarm, slow, spell('s')].filter((one) => prepared.includes(one.id)), {
    a: { fields: { ...from({ wizard: prepared }), learnedBy: { wizard: ['alarm', 'slow', 's'] } }, ...more },
    entities: [alarm, slow, spell('s')].filter((one) => !prepared.includes(one.id)),
    links: ['alarm', 'slow', 's'].map((to) => ({ rel: 'learned', from: 'a', to })),
  });
  const begun = (match: Match) => offered(match, undefined, 'beginCast').map((one) => [one.spell, one.via, one.rite, one.pool]);

  it('is begun unprepared, as a Ritual alone', () => {
    expect(begun(book('adept'))).toEqual([['alarm', 'wizard', true, 'none'], ['slow', 'wizard', true, 'none']]);
    expect(offered(book('adept'))).toEqual([]);
    expect(begun(book('other'))).toEqual([]);
    expect(begun(book('adept', [], { has: 'silenced' }))).toEqual([]);
  });

  it('is begun either way once prepared', () => {
    const match = book('adept', ['slow']);
    expect(begun(match).filter((one) => one[0] === 'slow' && one[2])).toEqual([['slow', '', true, 'none']]);
    expect(begun(match).some((one) => one[0] === 'slow' && !one[2])).toBe(true);
  });

  it('is released once its casting is finished, with no slot, and never with one', () => {
    const match = book('adept');
    act(match, 'a', 'beginCast', { spell: 'alarm' });
    const work = Object.values(match.state.entities).find((one) => one.kind === 'ongoing')!.fields as Record<string, unknown>;
    expect([work.pending, work.castFrom]).toEqual([600, 'wizard']);
    rule(match, 'a', 'hurry');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(offered(match).map((one) => [one.spell, one.via, one.pool])).toEqual([['alarm', 'wizard', 'none']]);
    expect(asked(match)).not.toContain('readySpell');
    act(match, 'a', 'cast', { spell: 'alarm' });
    expect([fields(match, 'a').slotsSpent, fields(match, 'a').action, signals(match, 'spell.lasting').length]).toEqual([{}, 1, 1]);
    rule(match, 'a', 'refill', { action: 1, bonus: 1 });
    expect(offered(match)).toEqual([]);
  });
});

it('a match without any of it has none of its reports', () => {
  const match = table([{ id: 'a', at: [1, 2], knows: ['bolt'], fields: { castsAs: 5 } }, { id: 'b', at: [5, 2] }], { reg: registry });
  act(match, 'a', 'dash');
  const told = new Set(match.log.filter((one) => one.t === 'observe').map((one) => (one as unknown as { report: string }).report));
  expect(['fitted', 'rites', 'stretch', 'itemSpell'].filter((name) => told.has(name))).toEqual([]);
});
