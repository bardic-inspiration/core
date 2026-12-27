// What a creature has its spells from (SRD 5.2 page 26, "Spellcasting" of a multiclass character): each spell cast with
// the ability of its source, each class's own list, and what an import proves of them.

import { describe, expect, it } from 'vitest';
import { CompileError, exportEntities, Match, type ExportDoc } from '../src/index.ts';
import { build, catalogues, CLASSES, classRegistry, creation, hero, levelUp, links, load, playing, random, type Pick } from './dnd-build.ts';
import { BASE, fields, rule, signals, table, value, withModule, type Table, type Who } from './dnd-table.ts';
import { choose, read, rollSaves } from './helpers.ts';

// --- A creature written out, with sources of its own -------------------------------------------------------------

/** `cat` casts with Strength (+3) here, `dog` and `hen` with Dexterity (+2). Proficiency is +2. */
const sources = withModule({ requires: ['core', 'equipment', 'combat', 'magic'], enums: { spellSource: ['cat', 'dog', 'hen'] } });
const spell = (id: string, more: Record<string, unknown> = {}) =>
  ({ id, kind: 'spell', fields: { name: id, level: 1, form: 'save', range: 60, save: 'dex', dice: 1, die: 6, damageType: 'fire', ...more } });

/** `a` casts from the sources `from` gives spells to. The enemy `b` is four squares off, and `a` goes first. */
function mage(spells: Record<string, unknown>[], from: Record<string, string[]>, a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}): Match {
  const known = [...new Set(Object.values(from).flat())];
  return table([
    {
      id: 'a', at: [1, 2], knows: known, ...a,
      fields: { castsAs: 5, castingAs: Object.fromEntries(Object.keys(from).map((k) => [k, k === 'cat' ? 'str' : 'dex'])), preparedBy: from, ...a.fields },
    },
    { id: 'b', at: [5, 2], ...b },
  ], { reg: sources, rolls: [3, 3, 3, 3, 3, 3], ...more, entities: [...spells, ...(more.entities ?? [])] });
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const offered = (match: Match, intent = 'cast') => (match.advance(), match.request().options.filter((o) => o.intent === intent).map((o) => o.params));
/** The DC of each saving throw made against `a`'s spells so far. */
const dcs = (match: Match) => signals(match, 'd20.prepare').filter((args) => args.test === 'save').map((args) => args.dc);
/** Whose numbers `a` has once a casting is over: none. */
const idle = (match: Match) => ['castFrom', 'castDc', 'castMod'].map((name) => fields(match, 'a')[name]);

describe('a spell had from a source', () => {
  it('is cast with that source’s ability: its save DC, attack bonus and modifier', () => {
    const match = mage([spell('s'), spell('t')], { cat: ['s'], dog: ['t'] });
    act(match, 'a', 'cast', { spell: 's' });
    expect([dcs(match), idle(match)]).toEqual([[13], ['', 0, -99]]);
    const other = mage([spell('s'), spell('t')], { cat: ['s'], dog: ['t'] });
    act(other, 'a', 'cast', { spell: 't' });
    expect(dcs(other)).toEqual([12]);
    // A roll of 7 hits Armor Class 12 with +5, and misses it with +4.
    const hits = (from: Record<string, string[]>) => {
      const ray = mage([spell('ray', { form: 'attack' })], from, {}, { fields: { statedAc: 12 } }, { rolls: [7, 4] });
      act(ray, 'a', 'cast', { spell: 'ray' });
      return fields(ray, 'b').hp < 22;
    };
    expect([hits({ cat: ['ray'], dog: [] }), hits({ cat: [], dog: ['ray'] })]).toEqual([true, false]);
    const healed = (from: Record<string, string[]>) => {
      const cure = mage([spell('cure', { form: 'heal', addsModifier: true })], from, { fields: { hp: 1 } }, {}, { rolls: [4] });
      act(cure, 'a', 'cast', { spell: 'cure', target: 'a' });
      return fields(cure, 'a').hp - 1;
    };
    expect([healed({ cat: ['cure'], dog: [] }), healed({ cat: [], dog: ['cure'] })]).toEqual([7, 6]);
  });

  it('is offered from each source that has it, where they would differ', () => {
    const both = mage([spell('s')], { cat: ['s'], dog: ['s'] });
    expect(offered(both).filter((o) => o.slot === 1).map((o) => o.via)).toEqual(['cat', 'dog']);
    act(both, 'a', 'cast', { spell: 's', via: 'dog', slot: 1 });
    expect([dcs(both), fields(both, 'a').slotsSpent]).toEqual([[12], { 1: 1 }]);
    // `dog` and `hen` cast with the same ability, so there is nothing to choose.
    const alike = mage([spell('s')], { dog: ['s'], hen: ['s'] });
    expect(offered(alike).filter((o) => o.slot === 1).map((o) => o.via)).toEqual(['']);
  });

  it('is offered apart where a feature changes what one source casts, and with its DC', () => {
    const fierce = withModule({
      requires: ['core', 'equipment', 'combat', 'magic'], enums: { spellSource: ['cat', 'dog', 'hen'] },
      kinds: { creature: { derived: {
        spellDcBonus: { sources: { hen: "s == 'hen' && self.tieRank < 5000 ? 1 : 0" } },
        spellsApart: { sources: { dog: "s == 'dog' && self.speed == 40" } },
      } } },
    });
    const match = mage([spell('s')], { dog: ['s'], hen: ['s'] }, {}, {}, { reg: fierce });
    expect(offered(match).filter((o) => o.slot === 1).map((o) => o.via)).toEqual(['dog', 'hen']);
    act(match, 'a', 'cast', { spell: 's', via: 'hen', slot: 1 });
    expect(dcs(match)).toEqual([13]);
  });

  it('takes the cast a day of its own source, with that source’s ability', () => {
    const free = { fields: { perDay: { 'dog/s': 1 } } };
    const match = mage([spell('s')], { cat: ['s'], dog: ['s'] }, free);
    const pools = () => offered(match).filter((o) => o.slot === 1).map((o) => [o.via, o.pool]);
    expect(pools()).toEqual([['cat', 'slot'], ['dog', 'slot'], ['dog', 'free']]);
    act(match, 'a', 'cast', { spell: 's', via: 'dog', pool: 'free' });
    expect([dcs(match), fields(match, 'a').usesSpent, fields(match, 'a').slotsSpent]).toEqual([[12], { 'dog/s': 1 }, {}]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(pools()).toEqual([['cat', 'slot'], ['dog', 'slot']]);
    // Of two alike, the one with a cast left stands for both.
    const alike = mage([spell('s')], { dog: ['s'], hen: ['s'] }, { fields: { perDay: { 'hen/s': 1 } } });
    expect(offered(alike).filter((o) => o.slot === 1).map((o) => [o.via, o.pool])).toEqual([['', 'slot'], ['', 'free']]);
    act(alike, 'a', 'cast', { spell: 's', pool: 'free' });
    expect(fields(alike, 'a').usesSpent).toEqual({ 'hen/s': 1 });
  });

  it('takes a focus of its own class, or a Component Pouch', () => {
    const reg = classRegistry();
    const lists = (item: Record<string, unknown>) => {
      const match = table([
        { id: 'a', at: [1, 2], knows: ['s', 't'], fields: { castsAs: 5, castingAs: { adept: 'wis', binder: 'cha' }, sourceClass: { adept: 'adept', binder: 'binder' }, preparedBy: { adept: ['s'], binder: ['t'] } } },
        { id: 'b', at: [5, 2] },
      ], {
        reg, entities: [spell('s', { material: true }), spell('t', { material: true }), { id: 'thing', kind: 'item', fields: { name: 'thing', ...item } }],
        links: [{ rel: 'holds', from: 'a', to: 'thing' }],
      });
      return value(match, 'a', 'castable');
    };
    expect([lists({ focusFor: ['adept'] }), lists({ focusFor: ['binder'] }), lists({ pouch: true }), lists({})]).toEqual([['s'], ['t'], ['s', 't'], []]);
  });

  it('keeps its numbers while it lasts, is readied, or takes long to cast', () => {
    const both = { cat: ['s'], dog: ['s'] };
    // The save at the end of each turn is against the DC it was cast with.
    const hold = mage([spell('s', { applies: 'restrained', ends: 'saveAtTurnEnd', lasts: 60, dice: 0 })], both, {}, {}, { rolls: [1, 1] });
    act(hold, 'a', 'cast', { spell: 's', via: 'dog', slot: 1 });
    expect([read(hold.registry, hold.scenario, hold.state, 'all.ongoing.map(w, w.spellDc)'), read(hold.registry, hold.scenario, hold.state, 'all.ongoing.map(w, w.spellAttack)')]).toEqual([[12], [4]]);
    act(hold, 'a', 'endTurn');
    act(hold, 'b', 'endTurn');
    expect(dcs(hold)).toEqual([12, 12]);

    // Used again on a later turn, it is still what it was cast from.
    const ray = mage([spell('s', { lasts: 60, again: 'action' })], both);
    act(ray, 'a', 'cast', { spell: 's', via: 'dog', slot: 1 });
    act(ray, 'a', 'endTurn');
    act(ray, 'b', 'endTurn');
    act(ray, 'a', 'useAgain', { target: 'b' });
    expect([dcs(ray), idle(ray)]).toEqual([[12, 12], ['', 0, -99]]);

    const held = mage([spell('s', { range: 120 })], both);
    act(held, 'a', 'readySpell', { spell: 's', via: 'dog', slot: 1, trigger: 'approach' });
    act(held, 'a', 'endTurn');
    for (const x of [4, 3, 2]) act(held, 'b', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    act(held, 'a', 'releaseSpell', { target: 'b' });
    expect([dcs(held), idle(held)]).toEqual([[12], ['', 0, -99]]);

    const slow = mage([spell('s', { castSeconds: 60 })], both);
    expect(offered(slow, 'beginCast').filter((o) => o.slot === 1).map((o) => o.via)).toEqual(['cat', 'dog']);
    act(slow, 'a', 'beginCast', { spell: 's', via: 'dog', slot: 1 });
    // Ten rounds of 6 seconds, with the Magic action in each.
    while (!offered(slow).length) {
      const { seat } = slow.advance()!;
      if (offered(slow, 'keepCasting').length) act(slow, seat, 'keepCasting');
      act(slow, seat, 'endTurn');
    }
    expect(offered(slow).map((o) => [o.via, o.slot])).toEqual([['dog', 1]]);
    act(slow, 'a', 'cast', { spell: 's' });
    expect(dcs(slow)).toEqual([12]);
  });

  it('keeps its numbers through a casting made within it', () => {
    // `a` casts with Dexterity, `b` counters, and `a` counters that with Strength, by a cast a day: its slot this turn is spent.
    const counter = spell('no', { level: 3, form: 'counter', time: 'reaction', save: 'con', dice: 0 });
    const match = mage([spell('s'), counter], { cat: ['no'], dog: ['s'] }, { fields: { perDay: { 'cat/no': 1 } } }, { knows: ['no'], fields: { castsAs: 5 } }, { rolls: [1, 1, 1] });
    act(match, 'a', 'cast', { spell: 's', slot: 1 });
    act(match, 'b', 'counterspell', { spell: 'no' });
    act(match, 'a', 'counterspell', { spell: 'no' });
    expect([dcs(match), idle(match)]).toEqual([[13, 12], ['', 0, -99]]);
  });

  it('gives an item that uses its user’s ability the best of them', () => {
    const wand = { id: 'wand', kind: 'item', fields: { name: 'wand', category: 'wand', spells: ['s'], chargesMax: 7, charges: 7 } };
    const match = mage([spell('s')], { dog: [], cat: [] }, {}, {}, { entities: [wand], links: [{ rel: 'holds', from: 'a', to: 'wand' }] });
    act(match, 'a', 'cast', { spell: 's', via: 'wand' });
    expect(dcs(match)).toEqual([13]);
  });
});

// --- Characters of several classes, built --------------------------------------------------------------------------

/**
 * `gift` stands for a feat such as Magic Initiate: at level 3 a character has Quill from it, cast with Charisma, always
 * prepared, and once a day with no slot.
 */
const gift = {
  format: 4, module: { id: 'gift', title: 'Gift' }, requires: ['core', 'combat', 'magic', 'characters'],
  enums: { spellSource: ['gift'] },
  reactions: [{
    on: 'class.gained', when: 'creature.characterLevel == 3',
    do: [
      { call: 'grantCasting', with: { creature: 'creature', source: "'gift'", ability: "'cha'", cls: "''" } },
      { call: 'learnSpell', with: { creature: 'creature', source: "'gift'", id: "'quill'", how: "'always'" } },
      { call: 'grantFreeCast', with: { creature: 'creature', source: "'gift'", id: "'quill'", uses: 1 } },
    ],
  }],
};
const reg = classRegistry([...CLASSES, 'scribe'], [gift]);
const classes = (...names: string[]): Pick[] => names.map((cls) => ['takeClass', { cls }]);
const scores = (...to: string[]): Pick[] => to.map((ability) => ['assignScore', { to: ability }]);
const spells = (...ids: string[]): Pick[] => ids.map((id) => ['pickSpell', { spell: id }]);
/** A background that raises one score by 2 and another by 1. */
const raised = (background: string, two: string, one: string, ...more: Pick[]): Pick[] => [
  ['chooseBackground', { background }], ...more, ['chooseSpread', { spread: 'twoAndOne' }], ['raiseScore', { of: two }], ['raiseScore', { of: one }],
];
/** Int 17 (+3), Str 14, Wis 13 (+1), Dex 12, Con 11, Cha 8 (-1): enough for the Adept and the Scribe. */
const LEARNED: Pick[] = [...scores('int', 'str', 'wis', 'dex', 'con', 'cha'), ...raised('criminal', 'int', 'con')];
/** Str 15, Dex 14, Wis 13, Cha 16, Con 10, Int 9: enough for the others. A background of its own, with no spells. */
const ABLE: Pick[] = [...scores('str', 'dex', 'wis', 'cha', 'con', 'int'),
  ...raised('custom', 'cha', 'int', ['raiseScore', { of: 'cha' }], ['raiseScore', { of: 'int' }], ['raiseScore', { of: 'wis' }]),
  ['pickFeat', { feat: 'savageAttacker' }]];

const made = (names: string[], picks: Pick[] = [], start = 1): Match =>
  build(new Match(reg, load(creation({ startLevel: names.length }, reg), undefined, reg), start), [...classes(...names), ...picks]);
const exported = (match: Match, ids = ['hero']): ExportDoc => exportEntities(match, ids);
/** As an export travels: as JSON, so nothing in it is shared. */
const copy = (doc: ExportDoc): ExportDoc => JSON.parse(JSON.stringify(doc));
const issues = (doc: ExportDoc): string => {
  try {
    load(playing(reg), { hero: doc }, reg);
  } catch (error) {
    if (error instanceof CompileError) return error.issues.map((issue) => issue.message).join('\n');
    throw error;
  }
  return '';
};
const of = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);

/** A character in a match with an enemy four squares off, going first. `rolls` follow Initiative. */
function afield(doc: ExportDoc, rolls: number[] = [], entities: Record<string, unknown>[] = [], hand: Record<string, unknown> = {}): Match {
  const scenario = {
    format: 4, scenario: { id: 'afield' }, ruleset: { id: reg.id, version: reg.version }, seats: { player: {}, foe: {}, referee: { referee: true } },
    space: { width: 12, height: 5, levels: 2 }, end: [], limits: { maxDecisions: 200 },
    entities: [...catalogues(reg), { id: 'b', kind: 'creature', fields: { ...BASE, name: 'b', seat: 'foe', side: 'foes', pos: [5, 2, 0] } }, ...entities],
    slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [1, 2, 0], doffed: [], ...hand } } },
  };
  const match = new Match(reg, load(scenario, { hero: doc }, reg), 1, { rolls: [1, 20, ...rolls] });
  match.advance();
  return match;
}
const ruled = (match: Match, intent: string, params: Record<string, unknown> = {}) => (match.adjudicate('referee', 'hero', intent, params), match.advance());
const asked = (match: Match): Record<string, any> => match.experience('hero').reports.studying?.[0]?.fields as Record<string, any>;

/** An Adept 1 / Scribe 2 / Adept 2 (the gift comes at level 3), which has Burn from both classes. */
const TWO = ['adept', 'scribe', 'adept', 'scribe'];
const PICKS: Pick[] = [
  ...LEARNED, ['adeptKit', { kit: 'coins' }],
  ['pickSpell', { spell: 'adept-spark' }], ['pickSpell', { spell: 'adept-glow' }], ...spells('burn', 'mend'),
  // The Scribe's book, and what is prepared from it.
  ...spells('burn', 'quill', 'page'), ...spells('ink', 'burn', 'quill'),
  ...spells('adept-1a'), ...spells('rune', 'page'),
];
const two = made(TWO, PICKS);
const twoDoc = exported(two);

describe('a character of two casting classes', () => {
  it('prepares from each class alone, as many as its level there gives and of the levels it would have slots for', () => {
    expect(hero(two).preparedBy).toEqual({ adept: ['adept-spark', 'adept-glow', 'burn', 'mend', 'adept-1a'], scribe: ['ink', 'burn', 'quill', 'page'] });
    expect(hero(two).learnedBy.scribe.filter((id: string) => !hero(two).preparedBy.scribe.includes(id))).toEqual(['rune']);
    expect([hero(two).castingAs, hero(two).alwaysBy]).toEqual([{ adept: 'wis', gift: 'cha', scribe: 'int' }, { gift: ['quill'] }]);
    // Together they are a caster of level 4, with slots of level 2, but neither prepares a spell of that level.
    expect([of(two, 'slotLevels'), of(two, "prepareLevel['scribe']"), of(two, "prepareMax['adept']"), of(two, "prepareMax['scribe']")]).toEqual([[1, 2], 1, 3, 3]);
  });

  it('casts each class’s spells with that class’s ability, and one of both from either', () => {
    // Its Proficiency Bonus is +2, with Wisdom +1, Intelligence +3 and Charisma -1.
    const dc = (params: Record<string, unknown>) => {
      const match = afield(twoDoc, [1, 1, 1]);
      act(match, 'player', 'cast', { target: 'b', ...params });
      return dcs(match);
    };
    expect([dc({ spell: 'adept-glow' }), dc({ spell: 'ink' })]).toEqual([[11], [13]]);
    const ways = (id: string) => [...new Set(offered(afield(twoDoc)).filter((o) => o.spell === id).map((o) => `${o.via}:${o.pool}`))];
    expect([ways('burn'), ways('adept-glow')]).toEqual([['adept:slot', 'scribe:slot'], [':none']]);
    expect([dc({ spell: 'burn', via: 'adept' }), dc({ spell: 'burn', via: 'scribe' })]).toEqual([[11], [13]]);
    // The gift's Quill is cast with Charisma, once with no slot.
    expect([ways('quill'), dc({ spell: 'quill', via: 'gift', pool: 'free' })]).toEqual([['scribe:slot', 'gift:slot', 'gift:free'], [9]]);
  });

  it('changes each class’s spells apart on a Long Rest, within that class’s number and list', () => {
    const match = afield(twoDoc);
    ruled(match, 'longRest');
    const first = asked(match);
    expect([first.source, first.held, first.room, first.loose]).toEqual(['adept', hero(two).preparedBy.adept, 0, ['burn', 'mend', 'adept-1a']]);
    expect(first.spells).toEqual(expect.arrayContaining(['adept-1b', 'adept-1c', 'burn', 'mend']));
    expect(first.spells.some((id: string) => ['adept-2a', 'quill', 'rune'].includes(id))).toBe(false);
    act(match, 'player', 'unprepareSpell', { spell: 'burn' });
    expect(asked(match).room).toBe(1);
    act(match, 'player', 'prepareSpell', { spell: 'adept-1b' });
    // Burn is still prepared, as a Scribe's.
    expect([hero(match).preparedBy.adept, links(match, 'knows').includes('burn')]).toEqual([['adept-spark', 'adept-glow', 'mend', 'adept-1a', 'adept-1b'], true]);
    act(match, 'player', 'holdPrepared');
    const second = asked(match);
    // The book, and the cantrips of its class.
    expect([second.source, [...second.spells].sort(), second.room, second.cantrips]).toEqual(['scribe', ['blot', 'burn', 'ink', 'page', 'quill', 'rune'], 0, 0]);
    act(match, 'player', 'unprepareSpell', { spell: 'burn' });
    act(match, 'player', 'prepareSpell', { spell: 'rune' });
    expect([links(match, 'knows').includes('burn'), hero(match).preparedBy.scribe]).toEqual([false, ['ink', 'quill', 'page', 'rune']]);
    act(match, 'player', 'holdPrepared');
    expect(asked(match)).toBeUndefined();
  });

  it('replaces one cantrip of a class that may, once a Long Rest', () => {
    const match = afield(twoDoc);
    ruled(match, 'longRest');
    act(match, 'player', 'holdPrepared');
    act(match, 'player', 'unprepareSpell', { spell: 'ink' });
    expect(asked(match).loose).toEqual(['burn', 'quill', 'page']);
    act(match, 'player', 'prepareSpell', { spell: 'blot' });
    expect(asked(match).loose).toEqual(['burn', 'quill', 'page']);
    act(match, 'player', 'holdPrepared');
    expect(hero(match).preparedBy.scribe).toEqual(['burn', 'quill', 'page', 'blot']);
    expect(issues(exported(match))).toBe('');
  });

  it('gives a level only to the class it is in', () => {
    const before = made(TWO.slice(0, 3), PICKS.slice(0, -2));
    expect([hero(before).preparedBy.scribe, hero(two).preparedBy.adept]).toEqual([['ink', 'burn', 'quill'], hero(before).preparedBy.adept]);
  });
});

describe('a class whose rests change less', () => {
  it('replaces one spell a Long Rest, or none, and one a Short Rest where it says so', () => {
    const half = afield(exported(made(['sentry', 'sentry', 'binder'], [...ABLE, ...spells('mend', 'watch', 'guard', 'hush', 'oath', 'pact')])));
    ruled(half, 'longRest');
    act(half, 'player', 'unprepareSpell', { spell: 'watch' });
    expect([asked(half).source, asked(half).loose, offered(half, 'unprepareSpell')]).toEqual(['sentry', [], []]);
    act(half, 'player', 'prepareSpell', { spell: 'post' });
    // It has nothing more to change, and no rest changes the Binder's.
    expect([asked(half), hero(half).preparedBy]).toEqual([undefined, { binder: ['hush', 'oath', 'pact'], sentry: ['mend', 'guard', 'post'] }]);

    const five = afield(exported(made(Array(5).fill('scribe'), LEARNED)));
    ruled(five, 'shortRest');
    while (five.advance()!.options.some((o) => o.intent === 'keepHitDice')) act(five, 'player', 'keepHitDice');
    // Its book holds six spells, all prepared, and a Short Rest replaces no cantrip.
    expect(asked(five)?.loose.includes('ink') ?? false).toBe(false);
  });

  it('replaces a spell on gaining a level, for one of the same class', () => {
    const start: Pick[] = [...ABLE, ...spells('hush', 'oath', 'pact')];
    const kept = made(['binder', 'binder'], start);
    expect(hero(kept).preparedBy.binder.slice(0, 3)).toEqual(['hush', 'oath', 'pact']);
    const swapped = made(['binder', 'binder'], [...start, ['forgetSpell', { spell: 'oath' }], ...spells('debt', 'vow')]);
    expect([hero(swapped).preparedBy.binder, hero(swapped).learnedBy.binder, links(swapped, 'learned')])
      .toEqual([['hush', 'pact', 'debt', 'vow'], ['hush', 'pact', 'debt', 'vow'], ['hush', 'pact', 'debt', 'vow']]);
  });

  it('makes room for another when a spell it counted becomes always prepared', () => {
    const always = {
      format: 4, module: { id: 'oathbound', title: 'Oathbound' }, requires: ['core', 'combat', 'magic', 'characters', 'binder'],
      reactions: [{ on: 'class.gained', when: "cls == 'binder' && level == 2", do: [{ call: 'learnSpell', with: { creature: 'creature', source: "'binder'", id: "'oath'", how: "'always'" } }] }],
    };
    const strict = classRegistry([...CLASSES, 'scribe'], [always]);
    const match = build(new Match(strict, load(creation({ startLevel: 2 }, strict), undefined, strict), 1), [...classes('binder', 'binder'), ...ABLE, ...spells('hush', 'oath', 'pact')]);
    expect([hero(match).alwaysBy.binder, hero(match).preparedBy.binder.includes('oath'), of(match, 'prepared.map(s, s.id)').filter((id: string) => id === 'oath').length]).toEqual([['oath'], false, 1]);
  });
});

describe('a feature whose rests change what it always has prepared', () => {
  // As a Druid's circle of the land: it has Watch, or after a Long Rest Guard, uncounted and as the Adept's.
  const grove = {
    format: 4, module: { id: 'grove', title: 'Grove' }, requires: ['core', 'combat', 'magic', 'characters', 'adept'],
    enums: { spellSource: ['grove'] },
    kinds: { creature: { derived: { prepareMax: { sources: { grove: "s == 'grove' ? 1 : 0" } } } } },
    reactions: [
      {
        on: 'class.gained', when: "cls == 'adept' && level == 1",
        do: [
          { call: 'grantCasting', with: { creature: 'creature', source: "'grove'", ability: "'wis'", cls: "'adept'" } },
          { call: 'learnSpells', with: { creature: 'creature', source: "'grove'", ids: "['watch', 'guard']", how: "'spellbook'" } },
          { call: 'learnSpell', with: { creature: 'creature', source: "'grove'", id: "'watch'", how: "'known'" } },
        ],
      },
      {
        on: 'rest.finished', when: "long && 'grove' in creature.castingAs",
        do: [
          { each: 'old', in: "creature.knows.filter(s, s.id in creature.preparedBy['grove'])", do: [{ call: 'unprepare', with: { who: 'creature', source: "'grove'", spell: 'old' } }] },
          { each: 'next', in: "creature.learned.filter(s, s.id == 'guard')", do: [{ call: 'prepare', with: { who: 'creature', source: "'grove'", spell: 'next' } }] },
        ],
      },
    ],
  };

  it('is a source of its own, whose spells an import holds to what it learned', () => {
    const strict = classRegistry([...CLASSES, 'scribe'], [grove]);
    const take = (doc: ExportDoc) => new Match(strict, load(playing(strict), { hero: doc }, strict), 1);
    const match = take(exported(build(new Match(strict, load(creation({}, strict), undefined, strict), 1), classes('adept'))));
    match.advance();
    ruled(match, 'longRest');
    // The Adept's own list is asked about first.
    act(match, 'player', 'holdPrepared');
    expect([hero(match).preparedBy.grove, hero(match).preparedBy.adept.length, links(match, 'knows').includes('watch')]).toEqual([['guard'], 4, false]);
    const doc = copy(exported(match));
    expect(take(doc).state.entities.hero.fields).toMatchObject({ preparedBy: { grove: ['guard'] } });
    doc.links.push({ rel: 'knows', from: 'hero', to: 'post' });
    (doc.entities[0].fields.preparedBy as Record<string, string[]>).grove = ['post'];
    expect(() => take(doc)).toThrow(CompileError);
  });
});

describe('slots', () => {
  it('of Pact Magic and of Spellcasting each cast either class’s spells', () => {
    const match = afield(exported(made(['adept', 'binder'], [...ABLE, ['adeptKit', { kit: 'coins' }], ...spells('adept-spark', 'adept-glow', 'burn', 'mend', 'hush', 'oath', 'pact')])), [1, 1, 1, 1]);
    const pools = (id: string) => [...new Set(offered(match).filter((o) => o.spell === id).map((o) => o.pool))];
    expect([pools('burn'), pools('oath')]).toEqual([['slot', 'pact'], ['slot', 'pact']]);
    act(match, 'player', 'cast', { spell: 'burn', pool: 'pact' });
    // The Adept's Wisdom +1, though the slot is the Binder's.
    expect([dcs(match), hero(match).pactSpent, hero(match).slotsSpent]).toEqual([[11], 1, {}]);
  });
});

describe('an import', () => {
  const forge = (change: (doc: ExportDoc, hero: Record<string, any>) => void): string => {
    const doc = copy(twoDoc);
    change(doc, doc.entities[0].fields);
    return issues(doc);
  };
  const REFUSED = /has prepared from each class only what that class lets it prepare/;
  const link = (doc: ExportDoc, rel: string, to: string) => doc.links.push({ rel, from: 'hero', to });

  it('takes what its build gave', () => {
    expect(issues(twoDoc)).toBe('');
  });

  it('refuses a spell added by hand', () => {
    // As something it knows, in its book, always prepared, or prepared from a class that could not.
    expect(forge((doc) => link(doc, 'knows', 'tome'))).toMatch(REFUSED);
    expect(forge((doc, it) => { link(doc, 'knows', 'tome'); it.preparedBy.scribe[1] = 'tome'; })).toMatch(REFUSED);
    expect(forge((doc, it) => { link(doc, 'knows', 'vow'); it.preparedBy.adept[2] = 'vow'; })).toMatch(REFUSED);
    expect(forge((doc) => link(doc, 'learned', 'chain'))).toMatch(/no build step left the link/);
    expect(forge((_, it) => { it.learnedBy.scribe.push('chain'); })).toMatch(/was built with/);
    expect(forge((doc) => link(doc, 'always', 'chain'))).toMatch(/no build step left the link/);
    expect(forge((_, it) => { it.alwaysBy.gift.push('chain'); })).toMatch(/was built with/);
  });

  it('refuses more prepared than a class allows, or another ability', () => {
    expect(forge((doc, it) => { link(doc, 'knows', 'rune'); it.preparedBy.scribe.push('rune'); })).toMatch(REFUSED);
    expect(forge((doc, it) => { link(doc, 'knows', 'blot'); it.preparedBy.scribe.push('blot'); })).toMatch(REFUSED);
    expect(forge((_, it) => { it.castingAs.adept = 'int'; })).toMatch(/was built with/);
    expect(forge((_, it) => { it.preparedBy.own = ['burn']; })).toMatch(REFUSED);
  });

  it('takes what play changed, which a class could have prepared', () => {
    const match = afield(twoDoc);
    ruled(match, 'longRest');
    act(match, 'player', 'unprepareSpell', { spell: 'burn' });
    act(match, 'player', 'prepareSpell', { spell: 'adept-1b' });
    act(match, 'player', 'holdPrepared');
    act(match, 'player', 'holdPrepared');
    const again = afield(exported(match));
    expect(hero(again).preparedBy).toEqual(hero(match).preparedBy);
  });
});

describe('a spellbook', () => {
  const scroll = (id: string) => ({ id: `${id}-scroll`, kind: 'item', fields: { name: id, category: 'scroll', consumable: true, scrollSpell: id } });
  /** What a character came back from a match with: Spell Scrolls, and 60 GP. */
  const found = (doc: ExportDoc, ...ids: string[]) => {
    const match = afield(doc, [], ids.map(scroll), { purse: { cp: 0, sp: 0, ep: 0, gp: 60, pp: 0 } });
    match.author('referee', ids.map((id) => ({ link: { rel: 'holds', from: 'hero', to: `${id}-scroll` } })) as never);
    return match;
  };
  const between = (doc: ExportDoc, picks: Pick[], rolls?: number[]) => build(new Match(reg, load(levelUp({}, reg), { hero: doc }, reg), 1, rolls ? { rolls } : {}), picks);

  it('gains the spell of a scroll found in play, copied in a build that proves it', () => {
    const doc = exported(found(twoDoc, 'chain', 'tome', 'vow'), ['hero', 'chain-scroll', 'tome-scroll', 'vow-scroll']);
    const match = new Match(reg, load(levelUp({}, reg), { hero: doc }, reg), 1);
    match.advance();
    // Tome is of a level it can't prepare, and Vow no Scribe's.
    expect(offered(match, 'copyPage').map((o) => o.item)).toEqual(['chain-scroll']);
    build(match, [['copyPage', { item: 'chain-scroll' }]]);
    const copied = links(match, 'learned').includes('chain');
    // The same build with each roll of the Arcana check, Intelligence +3 against DC 11: an 8 copies it, a 7 does not.
    const at = (roll: number) => between(doc, [['copyPage', { item: 'chain-scroll' }]], [roll]);
    const [good, bad] = [at(8), at(7)];
    for (const [one, learned] of [[good, true], [bad, false]] as const) {
      expect([links(one, 'learned').includes('chain'), hero(one).learnedBy.scribe.includes('chain'), 'chain-scroll' in one.state.entities, of(one, 'wealth')]).toEqual([learned, learned, false, 1000]);
    }
    // What the build left goes on, whichever way its own die fell, and only that.
    const next = exported(match);
    expect([issues(next), next.build.steps.length]).toEqual(['', 2]);
    const forged = copy(next);
    if (copied) forged.links = forged.links.filter((l) => !(l.rel === 'learned' && l.to === 'chain'));
    else forged.links.push({ rel: 'learned', from: 'hero', to: 'chain' });
    expect(issues(forged)).toMatch(/build step left the link/);
  });

  it('is not written in by a character during play', () => {
    const match = found(twoDoc, 'chain');
    ruled(match, 'copyScroll', { item: 'chain-scroll' });
    expect([links(match, 'learned').includes('chain'), 'chain-scroll' in match.state.entities]).toEqual([false, true]);
  });

  it('is not copied into without the money', () => {
    const match = found(twoDoc, 'chain');
    match.author('referee', [{ set: { id: 'hero', field: 'purse', value: { cp: 0, sp: 0, ep: 0, gp: 49, pp: 0 } } }] as never);
    const later = new Match(reg, load(levelUp({}, reg), { hero: exported(match, ['hero', 'chain-scroll']) }, reg), 1);
    // Nothing is asked, and the build ends.
    expect([later.advance(), hero(later).building]).toEqual([null, false]);
  });
});

describe('random seats', () => {
  it('build casters of several classes to level 20 whose exports are taken back', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const match = build(new Match(reg, load(creation({ startLevel: 20 }, reg), undefined, reg), seed), [], random(seed));
      expect(match.outcome?.result).toBe('complete');
      expect(issues(exported(match))).toBe('');
    }
  });
});
