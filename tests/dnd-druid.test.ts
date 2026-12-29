// The Druid and its Circle of the Land (`modules/druid.yaml`): the rules in a fight and a rest with known rolls, and
// characters built with it.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { build, classRegistry, hero, links, random, type Pick } from './dnd-build.ts';
import { choose, read, rollSaves } from './helpers.ts';
import { fields, NAME, offering, registry, rule, signals, table, type Table, value, type Who } from './dnd-table.ts';

const content = (name: string) => readYaml(`rulesets/${NAME}/content/${name}.yaml`) as { entries: Record<string, any> };
const ENTRIES = { ...content('monsters').entries, ...content('spells-2').entries, ...content('druid').entries };
/** The beasts of content as a match's entities, with the attacks each strikes with. */
const FORMS = ['familiar-rat', 'familiar-owl', 'wolf-stats', 'riding-horse-stats', 'black-bear-stats', 'brown-bear-stats', 'dire-wolf-stats'];
const blocks = FORMS.flatMap((id) => [
  { id, kind: 'statBlock', fields: ENTRIES[id].fields },
  ...(ENTRIES[id].links ?? []).map((link: any) => ({ id: link.to, kind: 'attack', fields: ENTRIES[link.to].fields })),
]);
const strikes = FORMS.flatMap((id) => (ENTRIES[id].links ?? []).map((link: any) => ({ rel: link.rel, from: id, to: link.to })));
const familiar = { id: 'find-familiar', kind: 'spell', fields: ENTRIES['find-familiar'].fields };
const spell = (id: string, more: Record<string, unknown> = {}) => ({
  id, kind: 'spell',
  fields: { name: id, classes: ['druid'], level: 0, form: 'attack', range: 60, dice: 1, die: 8, damageType: 'fire', ...more },
});
const flame = spell('flame');

/** `a`, a Druid with Wisdom 16 and Constitution 14, faces `b` next to it unless told otherwise. */
function duel(level: number, rolls: number[] = [], { a = {}, b = {}, others = [], more = {}, spells = [] }: { a?: Partial<Who>; b?: Partial<Who>; others?: Who[]; more?: Table; spells?: Record<string, any>[] } = {}): Match {
  const ids = spells.map((one) => one.id as string);
  return table([
    {
      id: 'a', at: [2, 2], knows: ids, ...a,
      fields: {
        ability: { str: 10, dex: 14, con: 14, int: 10, wis: 16, cha: 8 }, hitDice: level, ownDruidLevel: level, classOrder: ['druid'],
        knownForms: level >= 4 ? ['wolf-stats', 'black-bear-stats', 'familiar-rat'] : level >= 2 ? ['wolf-stats', 'familiar-rat'] : [], druidPath: level >= 3 ? 'land' : 'none', druidLand: level >= 3 ? 'temperate' : 'none',
        learnedBy: { druid: ids }, castingAs: { druid: 'wis', druidLand: 'wis' }, sourceClass: { druid: 'druid', druidLand: 'druid' }, preparedBy: { druid: ids }, ...a.fields,
      },
    },
    { id: 'b', at: [3, 2], ...b, fields: { hitDice: 20, ...b.fields } }, ...others,
  ], {
    blocks, ...more, rolls,
    // A catalogue offers the forms and Find Familiar, which Wild Companion lends.
    entities: [...spells, familiar, ...(more.entities ?? []), ...offering([...blocks, familiar]).entities],
    links: [...(more.links ?? strikes), ...offering([...blocks, familiar]).links],
  });
}
const act = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => {
  match.advance();
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const pending = (match: Match) => (rollSaves(match), match.request().options);
const asked = (match: Match) => [...new Set(pending(match).map((one) => one.intent))];
const offeredParams = (match: Match, intent: string, param: string) => pending(match).filter((one) => one.intent === intent).map((one) => one.params[param]);
const hurt = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const spent = (match: Match, feature = 'wildShape') => (fields(match, 'a').usesSpent?.[feature] ?? 0) as number;
const shape = (match: Match, form = 'wolf-stats') => act(match, 'wildShape', { form });
const dice = (match: Match, d: number) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === d).reduce((sum, event) => sum + (event as { n: number }).n, 0);

describe('Wild Shape', () => {
  it('has whoever sees the Druid take it for the Beast it looks to be', () => {
    const match = duel(5);
    shape(match);
    act(match, 'endTurn');
    expect((match.request().reports as any).contact.find((one: { key: string }) => one.key === 'a').fields.creatureType).toBe('beast');
  });

  it('is a Bonus Action that spends a use, gives Temporary Hit Points and the Beast’s numbers', () => {
    const match = duel(5);
    expect(value(match, 'a', "featureUses['wildShape']")).toBe(2);
    shape(match);
    expect([fields(match, 'a').tempHp, spent(match), value(match, 'a', 'curSpeed'), value(match, 'a', "curAbility['str']"), value(match, 'a', "curAbility['wis']"), fields(match, 'a').bonus])
      .toEqual([5, 1, 40, 14, 16, 0]);
  });

  it('is not had before level 2, and has more uses at levels 6 and 17', () => {
    expect(asked(duel(1, [], { a: { fields: { knownForms: [] } } }))).not.toContain('wildShape');
    expect([2, 6, 17].map((level) => value(duel(level), 'a', "featureUses['wildShape']"))).toEqual([2, 3, 4]);
    expect(value(duel(5), 'a', "shortRestUses['wildShape']")).toBe(1);
  });

  it('can be left, and a new form ends the old', () => {
    const match = duel(5);
    shape(match);
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    shape(match, 'black-bear-stats');
    act(match, 'keepTemporary');
    expect([value(match, 'a', 'curSpeed'), spent(match)]).toEqual([30, 2]);
    act(match, 'endTurn');
    act(match, 'endTurn', {}, 'b');
    act(match, 'leaveShape');
    expect(value(match, 'a', 'curSpeed')).toBe(30);
    expect(value(match, 'a', 'shaped')).toBe(false);
  });

  it('ends when the druid is Incapacitated', () => {
    const match = duel(5);
    shape(match);
    rule(match, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect(value(match, 'a', 'shaped')).toBe(false);
  });

  it('attacks with the form’s attacks, and casts nothing until Beast Spells', () => {
    const match = duel(5, [], { spells: [flame] });
    shape(match, 'black-bear-stats');
    expect(asked(match)).toContain('useAttack');
    expect(offeredParams(match, 'cast', 'spell')).toEqual([]);
    const beast = duel(18, [], { spells: [flame] });
    shape(beast);
    expect(offeredParams(beast, 'cast', 'spell')).toContain('flame');
  });
});

describe('Wild Resurgence', () => {
  it('turns a slot into a use when none is left, once a turn, from level 5', () => {
    const match = duel(5, [], { a: { fields: { usesSpent: { wildShape: 2 } } } });
    expect(offeredParams(match, 'wildResurgence', 'level')).toContain(1);
    act(match, 'wildResurgence', { level: 1 });
    expect([spent(match), fields(match, 'a').slotsSpent['1']]).toEqual([1, 1]);
    expect(asked(match)).not.toContain('wildResurgence');
    expect(asked(duel(4, [], { a: { fields: { usesSpent: { wildShape: 2 } } } }))).not.toContain('wildResurgence');
    expect(asked(duel(5, [], { a: { fields: { usesSpent: { wildShape: 1 } } } }))).not.toContain('wildResurgence');
  });

  it('turns a use into a level 1 slot, once a Long Rest', () => {
    const match = duel(5);
    act(match, 'resurgenceSlot');
    expect([spent(match), value(match, 'a', 'slotsLeft')[1], fields(match, 'a').slotsMade['1']]).toEqual([1, 5, 1]);
    expect(asked(match)).not.toContain('resurgenceSlot');
  });
});

describe('Archdruid', () => {
  it('makes one slot of two levels a use, once a Long Rest', () => {
    const match = duel(20);
    act(match, 'natureMagician', { uses: 2 });
    expect([spent(match), fields(match, 'a').slotsMade['4']]).toEqual([2, 1]);
    expect(asked(match)).not.toContain('natureMagician');
    expect(asked(duel(19))).not.toContain('natureMagician');
  });

  it('regains a use on rolling Initiative with none left', () => {
    expect(spent(duel(20, [], { a: { fields: { usesSpent: { wildShape: 4 } } } }))).toBe(3);
    expect(spent(duel(19, [], { a: { fields: { usesSpent: { wildShape: 4 } } } }))).toBe(4);
  });
});

describe('Elemental Fury', () => {
  const potent = (level: number, more: Record<string, unknown> = {}) =>
    ({ a: { fields: { druidFury: 'spellcasting', ...more } }, spells: [flame] });

  it('adds Wisdom to a Druid cantrip’s damage with Potent Spellcasting', () => {
    const run = (fury: string) => {
      const match = duel(7, [15, 15, 4, 4], { a: { fields: { druidFury: fury } }, spells: [flame] });
      act(match, 'cast', { spell: 'flame' });
      return hurt(match, 'b');
    };
    expect([run('spellcasting'), run('strike')]).toEqual([11, 8]);
  });

  it('reaches 300 feet farther from level 15', () => {
    const far = (level: number) => offeredParams(duel(level, [], { ...potent(level), b: { at: [13, 2] }, more: { space: { width: 30, height: 5, levels: 4 } } }), 'cast', 'target');
    const distant = (level: number) => offeredParams(duel(level, [], { ...potent(level), b: { at: [28, 2] }, more: { space: { width: 30, height: 5, levels: 4 } } }), 'cast', 'target');
    expect([far(7).length > 0, distant(7).length, distant(15).length > 0]).toEqual([true, 0, true]);
  });

  it('adds 1d8, or 2d8 from level 15, to one weapon or Beast hit a turn with Primal Strike', () => {
    const strike = (level: number) => {
      const match = duel(level, [15, 4, 4, 4], { a: { fields: { druidFury: 'strike' } } });
      shape(match);
      act(match, 'useAttack', { target: 'b' });
      act(match, 'primalStrike', { damage: 'cold' });
      return [hurt(match, 'b'), dice(match, 8)];
    };
    expect(strike(7)[1]).toBe(1);
    expect(strike(15)[1]).toBe(2);
  });
});

describe('Primal Order', () => {
  it('adds Wisdom to the Magician’s Arcana and Nature checks', () => {
    const bonus = (order: string, skill: string) => {
      const match = duel(1, [10], { a: { fields: { druidOrder: order, knownForms: [] } } });
      rule(match, 'a', 'skillCheck', { skill, ability: 'int' });
      return signals(match, 'd20.rolled').at(-1)?.total;
    };
    expect([bonus('magician', 'nature'), bonus('warden', 'nature'), bonus('magician', 'history')]).toEqual([13, 10, 10]);
  });
});

describe('Circle of the Land', () => {
  const friends: Who[] = [{ id: 'c', side: 'a', at: [4, 2], fields: { hitDice: 20, hp: 10 } }];

  it('Land’s Aid hurts those chosen on a failed save and heals one, with one roll each', () => {
    const match = duel(5, [3, 3, 2, 5, 2], { others: [{ ...friends[0]! }] });
    act(match, 'landsAid', { mark: 'b' });
    act(match, 'aidHarm', { target: 'b' });
    act(match, 'aidNoMore');
    act(match, 'aidHeal', { target: 'c' });
    // b takes 3 + 3 and fails its save with a 2, and c regains 5 + 2.
    expect([hurt(match, 'b'), fields(match, 'c').hp, spent(match)]).toEqual([6, 17, 1]);
  });

  it('grows to 3d6 at level 10 and 4d6 at level 14, and takes half on a success', () => {
    const run = (level: number) => {
      const match = duel(level, [...Array(level >= 14 ? 4 : level >= 10 ? 3 : 2).fill(6), 20]);
      act(match, 'landsAid', { mark: 'b' });
      act(match, 'aidHarm', { target: 'b' });
      act(match, 'aidNoMore');
      act(match, 'aidNoMore');
      return hurt(match, 'b');
    };
    expect([run(5), run(10), run(14)]).toEqual([6, 9, 12]);
  });

  it('Nature’s Ward stops Poisoned and resists the land’s type from level 10', () => {
    const ward = (land: string, type: string, level = 10) => value(duel(level, [], { a: { fields: { druidLand: land } } }), 'a', `resisting['${type}']`);
    expect([ward('arid', 'fire'), ward('polar', 'cold'), ward('temperate', 'lightning'), ward('tropical', 'poison'), ward('arid', 'cold'), ward('arid', 'fire', 9)])
      .toEqual([true, true, true, true, false, false]);
    expect(value(duel(10), 'a', "immuneToCondition['poisoned']")).toBe(true);
  });

  it('Nature’s Sanctuary gives Half Cover and the Ward’s Resistance to the druid’s side in the Cube', () => {
    const match = duel(14, [], { others: [{ ...friends[0]! }] });
    act(match, 'natureSanctuary', { mark: 'c' });
    expect([value(match, 'a', "resisting['lightning']"), value(match, 'c', "resisting['lightning']"), value(match, 'b', "resisting['lightning']"), spent(match)])
      .toEqual([true, true, false, 1]);
    rule(match, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect(value(match, 'c', "resisting['lightning']")).toBe(false);
  });

  it('gives Half Cover to attacks on those in the Cube', () => {
    const struck = (raise: boolean) => {
      const match = duel(14, [5, 1], { others: [{ ...friends[0]! }] });
      if (raise) act(match, 'natureSanctuary', { mark: 'c' });
      act(match, 'endTurn');
      act(match, 'punch', { target: 'c' }, 'b');
      return signals(match, 'attack.rolled').at(-1)!.hit;
    };
    expect([struck(false), struck(true)]).toEqual([true, false]);
  });
});

describe('Wild Companion', () => {
  it('calls a familiar that is Fey with a use of Wild Shape or a slot, without components', () => {
    const match = duel(2);
    const ways = offeredParams(match, 'callFamiliar', 'via');
    expect([...new Set(ways)]).toEqual(['wildCompanionShape', 'wildCompanionSlot']);
  });
});

/** The referee rules a rest for `a`, and each question it asks of `a` takes the pick given, or else the first. */
function rest(match: Match, kind: 'shortRest' | 'longRest', picks: [string, Record<string, unknown>?][] = []): void {
  rule(match, 'a', kind);
  const left = [...picks];
  const asks = ['holdPrepared', 'druidPickLand', 'druidLearnForm', 'druidForgetForm', 'druidKeepForms', 'druidRecover', 'druidStopRecovering'];
  for (let n = 0; n < 20; n += 1) {
    const options = pending(match);
    if (!options.some((one) => asks.includes(one.intent))) break;
    if (options.some((one) => one.intent === 'holdPrepared')) { act(match, 'holdPrepared'); continue; }
    const at = left.findIndex(([intent]) => options.some((one) => one.intent === intent));
    const [intent, params] = at >= 0 ? left.splice(at, 1)[0]! : [options[0]!.intent, options[0]!.params];
    act(match, intent, params);
  }
  expect(left).toEqual([]);
}
const landSpells = ['misty-step', 'sleep', 'blur', 'fireball', 'fire-bolt'];
const catalogued = landSpells.map((id) => spell(id, { level: id === 'fire-bolt' ? 0 : id === 'fireball' ? 3 : id === 'sleep' ? 1 : 2 }));
const circle = (level: number, more: Record<string, unknown> = {}, rolls: number[] = []) => duel(level, rolls, {
  more: { entities: catalogued },
  a: {
    knows: ['misty-step', 'sleep'],
    fields: { learnedBy: { druidLand: landSpells }, preparedBy: { druidLand: ['misty-step', 'sleep'] }, ...more },
  },
});
const prepared = (match: Match) => [...(fields(match, 'a').preparedBy.druidLand as string[])].sort();

describe('Rests', () => {
  it('lets the land be chosen after a Long Rest, and its spells come with it', () => {
    const match = circle(5);
    rest(match, 'longRest', [['druidPickLand', { which: 'arid' }]]);
    expect([fields(match, 'a').druidLand, prepared(match)]).toEqual(['arid', ['blur', 'fire-bolt', 'fireball']]);
  });

  it('learns a circle spell that no catalogue had where the Druid was built', () => {
    const match = circle(5, { learnedBy: { druidLand: landSpells.filter((id) => id !== 'fireball') } });
    rest(match, 'longRest', [['druidPickLand', { which: 'arid' }]]);
    expect([prepared(match), fields(match, 'a').learnedBy.druidLand.length]).toEqual([['blur', 'fire-bolt', 'fireball'], 5]);
  });

  it('lets one known form be replaced after a Long Rest', () => {
    const match = duel(5);
    rest(match, 'longRest', [['druidPickLand', { which: 'temperate' }], ['druidForgetForm', { form: 'familiar-rat' }], ['druidLearnForm', { form: 'riding-horse-stats' }]]);
    expect(fields(match, 'a').knownForms).toEqual(['wolf-stats', 'black-bear-stats', 'riding-horse-stats']);
  });

  it('restores one Wild Shape use on a Short Rest and all on a Long Rest', () => {
    const match = duel(5, [], { a: { fields: { usesSpent: { wildShape: 2 } } } });
    rest(match, 'shortRest');
    expect(spent(match)).toBe(1);
    rest(match, 'longRest');
    expect(spent(match)).toBe(0);
  });

  it('gets slots back with Natural Recovery up to half the level, none of level 6, once a Long Rest', () => {
    const match = duel(6, [], { a: { fields: { slotsSpent: { '1': 2, '3': 1 } } } });
    rest(match, 'shortRest', [['druidRecover', { level: 1 }], ['druidRecover', { level: 1 }]]);
    expect(fields(match, 'a').slotsSpent).toEqual({ '1': 0, '3': 1 });
    expect(spent(match, 'naturalRecoverySlots')).toBe(1);
  });

  it('casts one circle spell with no slot with Natural Recovery', () => {
    const match = circle(6);
    expect(offeredParams(match, 'cast', 'via')).toContain('naturalRecovery');
    expect(offeredParams(circle(5), 'cast', 'via')).not.toContain('naturalRecovery');
  });
});

describe('the Wild Companion’s familiar', () => {
  const called = (via: string) => {
    const match = duel(2, [10]);
    const option = pending(match).find((one) => one.intent === 'callFamiliar' && one.params.via === via)!;
    act(match, 'callFamiliar', option.params);
    act(match, 'placeAt', { up: 0 });
    const familiarId = Object.keys(match.state.entities).find((id) => match.state.entities[id].fields.druidBound)!;
    return { match, familiarId };
  };

  it('is offered as Fey alone, with the lowest slot that can pay', () => {
    const match = duel(5, [10]);
    for (const via of ['wildCompanionShape', 'wildCompanionSlot']) {
      const options = pending(match).filter((one) => one.intent === 'callFamiliar' && one.params.via === via);
      expect([via, [...new Set(options.map((one) => one.params.kindred))], [...new Set(options.map((one) => one.params.slot))]])
        .toEqual([via, ['fey'], [1]]);
    }
  });

  it('is Fey, costs a use or a slot, and is gone after a Long Rest', () => {
    const used = called('wildCompanionShape');
    expect([value(used.match, used.familiarId, 'ownCreatureType'), spent(used.match)]).toEqual(['fey', 1]);
    const slotted = called('wildCompanionSlot');
    expect([spent(slotted.match), Object.values(fields(slotted.match, 'a').slotsSpent)]).toEqual([0, [1]]);
    rule(used.match, 'a', 'longRest');
    expect(value(used.match, used.familiarId, 'defeated')).toBe(true);
  });
});

describe('Wild Shape’s limits', () => {
  it('breaks no Concentration', () => {
    const grip = spell('grip', { level: 2, form: 'save', save: 'wis', applies: 'paralyzed', concentration: true, lasts: 60 });
    const match = duel(5, [1], { spells: [grip] });
    act(match, 'cast', { spell: 'grip' });
    shape(match);
    expect(Object.values(match.state.entities).some((one) => one.fields.casting === false)).toBe(true);
    expect(value(match, 'a', 'shaped')).toBe(true);
  });

  it('lasts half the level in hours', () => {
    const match = duel(9);
    shape(match);
    const form = Object.values(match.state.entities).find((one) => one.fields.keeps === 'wildShape')!;
    expect(form.fields.timeLeft).toBe(9 * 1800);
  });

  it('allows no Challenge Rating above its level’s, and no Fly Speed before level 8', () => {
    const knows = (level: number, form: string) => () => duel(level, [], { a: { fields: { knownForms: [form] } } });
    expect(knows(2, 'black-bear-stats')).toThrow(/Challenge Rating/);
    expect(knows(7, 'familiar-owl')).toThrow(/Fly Speed/);
    expect(knows(7, 'brown-bear-stats')).toThrow(/Challenge Rating/);
    expect(() => { knows(8, 'familiar-owl')(); knows(8, 'brown-bear-stats')(); knows(4, 'black-bear-stats')(); }).not.toThrow();
  });

  it('keeps the druid’s Hit Points, Intelligence, Wisdom and Charisma', () => {
    const match = duel(5);
    const before = ['hpMax', "curAbility['int']", "curAbility['cha']", 'pb'].map((path) => value(match, 'a', path));
    shape(match, 'black-bear-stats');
    expect(['hpMax', "curAbility['int']", "curAbility['cha']", 'pb'].map((path) => value(match, 'a', path))).toEqual(before);
  });
});

describe('the Sanctuary’s Cube', () => {
  const ally: Who = { id: 'c', side: 'a', at: [4, 2], fields: { hitDice: 20 } };
  const raised = () => {
    const match = duel(14, [], { others: [{ ...ally }] });
    act(match, 'natureSanctuary', { mark: 'c' });
    return match;
  };

  it('moves as a Bonus Action', () => {
    const match = raised();
    act(match, 'moveSanctuary', { mark: 'a' });
    expect(fields(match, 'a').druidGrove[0]).toMatchObject({ x: 2, y: 2 });
  });

  it('is offered no move to where it stands', () => {
    const match = raised();
    match.advance();
    const marks = () => (match.advance(), match.request().options.filter((o) => o.intent === 'moveSanctuary').map((o) => o.params.mark).sort());
    expect(marks()).toEqual(['a', 'b']);
    act(match, 'moveSanctuary', { mark: 'a' });
    match.author('referee', [{ set: { id: 'a', field: 'bonus', value: 1 } }]);
    act(match, 'dropProne');
    expect(marks()).toEqual(['b', 'c']);
  });

  it('lasts a minute', () => {
    const match = raised();
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(value(match, 'c', "resisting['lightning']")).toBe(false);
  });

  it('gives its allies the cover against a Dexterity save', () => {
    const saved = (inside: boolean) => {
      const match = duel(14, [10], { others: [{ ...ally }] });
      if (inside) act(match, 'natureSanctuary', { mark: 'c' });
      rule(match, 'c', 'askSave', { ability: 'dex', dc: 10 });
      rollSaves(match);
      return signals(match, 'd20.rolled').at(-1)!.total;
    };
    expect(saved(true) - saved(false)).toBe(2);
  });
});

// Characters built with the class: the ruleset's own content, with a catalogue of all of it that a Druid takes.
const project = readProject(`rulesets/${NAME}`);
const documents = Object.values(project.content) as Record<string, any>[];
const ofKind = (kind: string) => documents.flatMap((doc) => Object.entries(doc.entries ?? {}).filter(([, one]) => (one as any).kind === kind).map(([id]) => id));
const everything = {
  format: 5, content: { id: 'druid-tests', version: registry.version, title: 'Druid tests' }, ruleset: { id: NAME, version: registry.version },
  extensions: [],
  entries: {
    everything: {
      kind: 'catalogue', fields: { name: 'Everything' },
      links: [
        ...ofKind('weapon').map((to) => ({ rel: 'offersWeapons', to })), ...ofKind('armor').map((to) => ({ rel: 'offersArmor', to })),
        ...ofKind('item').map((to) => ({ rel: 'offersItems', to })), ...ofKind('spell').map((to) => ({ rel: 'offersSpells', to })),
      ],
    },
  },
};
const library = loadContent(registry, [...documents, everything]);
const creating = (level: number) => loadScenario(registry, {
  format: 5, scenario: { id: 'creation' }, ruleset: { id: NAME, version: registry.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, build: true,
  entities: [{ id: 'all', from: 'everything' }, { id: 'beasts', from: 'druid-beasts' },
    { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
} as never, { content: library });
const made = (level: number, picks: Pick[] = [], otherwise?: (count: number) => number, seed = 1) =>
  build(new Match(registry, creating(level), seed), picks, otherwise);

describe('building a Druid', () => {
  const PRESET: Pick[] = [['takeClass', { cls: 'druid' }], ['quickSage'], ['druidChooseOrder', { order: 'warden' }], ...Array.from({ length: 19 }, (): Pick => ['quickDruid'])];
  const top = made(20, PRESET);
  const low = made(1, [['takeClass', { cls: 'druid' }], ['quickSage'], ['druidChooseOrder', { order: 'warden' }]]);

  it('has the Core Druid Traits and the Warden’s', () => {
    const at = (path: string) => read(low.registry, low.scenario, low.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
    expect([at("classHitDie['druid']"), at('saves'), at('weaponTraining'), at('armorTraining'), at("cantripMax['druid']"), at("prepareMax['druid']")])
      .toEqual([8, ['int', 'wis'], ['martial', 'simple'], ['medium', 'light', 'shield'], 2, 4]);
    expect(hero(low).languages).toContain('druidic');
    expect(links(low, 'always')).toContain('speak-with-animals');
  });

  it('takes level after level with the preset, to the Circle of the Land', () => {
    const built = hero(top);
    expect([built.ownDruidLevel, built.druidPath, built.druidFury, built.druidLand, built.knownForms.length]).toEqual([20, 'land', 'strike', 'temperate', 8]);
    expect(built.preparedBy.druidLand).toEqual(expect.arrayContaining(['misty-step', 'shocking-grasp', 'sleep', 'freedom-of-movement', 'tree-stride']));
  });

  const at = (match: Match, path: string) => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);

  it('chooses two Druid skills and has the Herbalism Kit, its starting equipment and Wisdom for spells', () => {
    expect(hero(low).skills.filter((skill: string) => ['animalHandling', 'arcana', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'].includes(skill)).length).toBeGreaterThanOrEqual(2);
    expect(hero(low).toolTraining).toContain('herbalism');
    expect(links(low, 'wields').map((id) => id.split('/').at(-1))).toEqual(expect.arrayContaining(['sickle', 'quarterstaff']));
    expect(links(low, 'holds').map((id) => id.split('/').at(-1))).toEqual(expect.arrayContaining(['druidic-focus-staff', 'herbalism-kit']));
    expect([hero(low).castingAs.druid, hero(low).sourceClass.druid]).toEqual(['wis', 'druid']);
  });

  it('takes coins in place of the equipment', () => {
    const match = made(1, [['takeClass', { cls: 'druid' }], ['quickSage'], ['druidTakeKit', { kit: 'coins' }]]);
    expect(links(match, 'wields').map((id) => id.split('/').at(-1))).not.toContain('sickle');
  });

  it('gives a Magician one more cantrip', () => {
    const match = made(1, [['takeClass', { cls: 'druid' }], ['quickSage'], ['druidChooseOrder', { order: 'magician' }]]);
    expect([at(match, "cantripMax['druid']"), hero(match).weaponTraining]).toEqual([3, ['simple']]);
  });

  it('has the table’s cantrips and prepared spells, and Ability Score Improvements and an Epic Boon', () => {
    expect([at(top, "cantripMax['druid']"), at(top, "prepareMax['druid']"), at(top, "prepareLevel['druid']")]).toEqual([4, 22, 9]);
    expect(signals(top, 'feat.due').filter((one) => one.category === 'any')).toHaveLength(5);
  });

  it('gives a multiclass Druid Light armor and Shields but no saves, weapons or equipment', () => {
    const reg = classRegistry(['adept']);
    const fixture = readYaml('tests/fixtures/dnd-classes/adept-content.yaml') as object;
    const both = loadContent(reg, [...documents, everything, { ...fixture, ruleset: { id: NAME, version: reg.version } }]);
    const scenario = loadScenario(reg, {
      format: 5, scenario: { id: 'creation' }, ruleset: { id: NAME, version: reg.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, build: true,
      entities: [{ id: 'all', from: 'everything' }, { id: 'spellbook', from: 'spellbook' }, { id: 'beasts', from: 'druid-beasts' },
        { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 2 } }],
    } as never, { content: both });
    const match = build(new Match(reg, scenario, 1), [
      ['takeClass', { cls: 'adept' }], ['buildOrigin'],
      ...['str', 'int', 'wis', 'dex', 'con', 'cha'].map((to): Pick => ['assignScore', { to }]), ['chooseBackground', { background: 'criminal' }],
      ['chooseSpread', { spread: 'twoAndOne' }], ['raiseScore', { of: 'int' }], ['raiseScore', { of: 'con' }], ['takeClass', { cls: 'druid' }],
    ]);
    expect(hero(match).ownDruidLevel).toBe(1);
    expect(hero(match).saves).not.toContain('int');
    expect(hero(match).armorTraining).toEqual(expect.arrayContaining(['light', 'shield']));
    expect(links(match, 'wields').map((id) => id.split('/').at(-1))).not.toContain('sickle');
  });

  it('learns forms of its level only', () => {
    const two = made(2, [['takeClass', { cls: 'druid' }], ['quickSage'], ['quickDruid']]);
    expect(hero(two).knownForms).toEqual(['wolf-stats', 'familiar-rat', 'familiar-spider', 'riding-horse-stats']);
  });

  it('is built by random seats to level 20 and passes every check, and one exports and imports', () => {
    for (const seed of [1, 2, 3]) {
      const match = made(20, [['takeClass', { cls: 'druid' }]], random(seed), seed);
      expect([at(match, 'characterLevel'), hero(match).ownDruidLevel > 0]).toEqual([20, true]);
      if (seed === 1) {
        const playing = {
          format: 5, scenario: { id: 'playing' }, ruleset: { id: NAME, version: registry.version }, seats: { player: {}, referee: { referee: true } },
          space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 10 },
          entities: [{ id: 'all', from: 'everything' }, { id: 'beasts', from: 'druid-beasts' }],
          slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
        };
        const back = loadScenario(registry, playing as never, { content: library, entrants: { hero: exportEntities(match, ['hero']) } });
        expect(new Match(registry, back, 1).state.entities.hero.fields).toMatchObject({ ownDruidLevel: hero(match).ownDruidLevel, knownForms: hero(match).knownForms });
      }
    }
  });
});
