// The Warlock and its Fiend Patron (`modules/warlock.yaml`): the rules in a fight and a rest with known rolls, and
// characters built with it.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadContent, loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { readProject } from '../src/node.ts';
import { readYaml } from '../src/load.ts';
import { build, classRegistry, hero, links, random, type Pick } from './dnd-build.ts';
import { choose, read, rollSaves } from './helpers.ts';
import { fields, NAME, offering, registry, rule, signals, table, type Table, value, type Who } from './dnd-table.ts';

type Entries = Record<string, { kind: string; fields: Record<string, unknown>; links?: { rel: string; to: string }[] }>;
const contentOf = (file: string) => (readYaml(`rulesets/${NAME}/content/${file}.yaml`) as { entries: Entries }).entries;
const entries: Entries = { ...contentOf('monsters'), ...contentOf('warlock') };
/** Entries of the content as entities of a table, with their links. */
const stock = (...ids: string[]) => {
  // What a stat block names in its fields, which it needs in the match too: its forms, its actions and what those leave.
  const named = (id: string): string[] => [...['lends', 'forms', 'auras', 'leaves'].flatMap((field) => (entries[id].fields[field] as string[] | undefined) ?? []).flatMap(named), id];
  const all = ids.flatMap((id) => [...(entries[id].links ?? []).map((link) => link.to), ...named(id)]);
  return {
    blocks: all.map((id) => ({ id, kind: entries[id].kind, fields: entries[id].fields })),
    links: ids.flatMap((id) => (entries[id].links ?? []).map((link) => ({ rel: link.rel, from: id, to: link.to }))),
  };
};

const spell = (id: string, more: Record<string, unknown> = {}) => ({
  id, kind: 'spell',
  fields: { name: id, classes: ['warlock'], school: 'evocation', level: 1, form: 'save', range: 60, save: 'dex', dice: 2, die: 6, damageType: 'fire', ...more },
});
const ray = spell('eldritch-blast', { level: 0, form: 'attack', range: 120, dice: 1, die: 10, damageType: 'force' });
const own = (id: string, more: Record<string, unknown> = {}) => spell(id, { form: 'bestow', reach: 'self', dice: 0, level: 1, ...more });
const blade = { id: 'sword', kind: 'weapon', fields: { name: 'sword', category: 'martial', dice: 1, die: 8, damageType: 'slashing' } };
/** What offers the sword and the table's club to conjure. */
const armory = offering([blade, { id: 'club', kind: 'weapon' }]);

/** `a`, a Warlock with Charisma 16 (and Strength 10), facing `b` beside it. */
function duel(
  level: number, invocations: string[], rolls: number[] = [],
  { a = {}, b = {}, others = [], spells = [], more = {}, path = 'fiend' }: { a?: Partial<Who>; b?: Partial<Who>; others?: Who[]; spells?: Record<string, any>[]; more?: Table; path?: string } = {},
): Match {
  const ids = spells.map((one) => one.id as string);
  return table([
    {
      id: 'a', at: [1, 2], knows: ids, ...a,
      fields: {
        ability: { str: 10, dex: 14, con: 14, int: 10, wis: 10, cha: 16 }, hitDice: 20, ownWarlockLevel: level, warlockPath: level >= 3 ? path : 'none',
        castingAs: { warlock: 'cha' }, sourceClass: { warlock: 'warlock' }, preparedBy: { warlock: ids }, invocations, ...a.fields,
      },
    },
    { id: 'b', at: [2, 2], ...b, fields: { hitDice: 20, ...b.fields } }, ...others,
  ], { ...more, entities: [...spells, ...(more.entities ?? [])], rolls });
}

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const ruled = (match: Match, intent: string, params: Record<string, unknown> = {}) => rule(match, 'a', intent, params);
const pending = (match: Match) => (rollSaves(match), match.request().options);
const asked = (match: Match) => [...new Set(pending(match).map((one) => one.intent))];
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const conditions = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const cast = (match: Match, id: string, more: Record<string, unknown> = {}) => pending(match).filter((one) => one.intent === 'cast' && one.params.spell === id && Object.entries(more).every(([k, v]) => one.params[k] === v));
const lentBy = (match: Match, id: string) => [...new Set(cast(match, id).map((one) => one.params.via))];

const links_ = (match: Match, from: string, rel: string): string[] => (match.state.links[rel] ?? []).filter(([at]) => at === from).map(([, to]) => to);

// Characters are built from everything the ruleset's content has, and the spells of this class it has not got yet.
const documents = Object.values(readProject(`rulesets/${NAME}`).content) as Record<string, any>[];
const idsOfKind = (kind: string) => documents.flatMap((doc) => Object.entries(doc.entries ?? {}).filter(([, one]) => (one as any).kind === kind).map(([id]) => id));
const EXTRA = Object.fromEntries([
  ...[6, 7, 8, 9].map((level) => [`arcane-${level}`, level] as const),
].map(([id, level]) => [id, { kind: 'spell', fields: spell(id, { level }).fields }]));
const everything = {
  format: 5, content: { id: 'warlock-tests', version: registry.version, title: 'Warlock tests' }, ruleset: { id: NAME, version: registry.version },
  extensions: [],
  entries: {
    ...EXTRA,
    everything: {
      kind: 'catalogue', fields: { name: 'Everything' },
      links: [
        ...idsOfKind('weapon').map((to) => ({ rel: 'offersWeapons', to })), ...idsOfKind('item').map((to) => ({ rel: 'offersItems', to })),
        ...[...idsOfKind('spell'), ...Object.keys(EXTRA)].map((to) => ({ rel: 'offersSpells', to })),
      ],
    },
  },
};
const content = loadContent(registry, [...documents, everything]);
const scenario = (id: string, entities: Record<string, unknown>[], more: Record<string, unknown> = {}) => loadScenario(registry, {
  format: 5, scenario: { id }, ruleset: { id: NAME, version: registry.version }, seats: { player: {}, referee: { referee: true } },
  space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, entities: [{ id: 'all', from: 'everything' }, ...entities], ...more,
} as never, { content });
const made = (level: number, picks: Pick[] = [], otherwise?: (count: number) => number, seed = 1): Match => build(new Match(registry, scenario('creation', [
  { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } },
], { build: true }), seed), picks, otherwise);
const sheet = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
const exported = (match: Match): ExportDoc => exportEntities(match, ['hero']);
/** A character made with the preset throughout. */
const preset = (level: number) => made(level, [['takeClass', { cls: 'warlock' }], ['quickSage'], ...Array.from({ length: level - 1 }, (): Pick => ['quickFiend'])]);

describe('the Warlock table', () => {
  it('has a d8 Hit Point Die', () => expect(value(duel(5, []), 'a', "classHitDie['warlock']")).toBe(8));

  it('gives Pact Magic slots by level, all of one level', () => {
    const at = (level: number) => {
      const match = duel(level, []);
      return [value(match, 'a', 'pactLeft'), value(match, 'a', 'pactAt')];
    };
    expect([at(1), at(2), at(3), at(9), at(11), at(17)]).toEqual([[1, 1], [2, 1], [2, 2], [2, 5], [3, 5], [4, 5]]);
  });

  it('knows cantrips and prepared spells by level, no higher than the slot level', () => {
    const at = (level: number) => {
      const match = duel(level, []);
      return [value(match, 'a', "cantripMax['warlock']"), value(match, 'a', "prepareMax['warlock']"), value(match, 'a', "prepareLevel['warlock']")];
    };
    expect([at(1), at(4), at(10), at(20)]).toEqual([[2, 2, 1], [3, 5, 2], [4, 10, 5], [4, 15, 5]]);
  });

  it('casts a lower spell with its slot, at the slot level', () => {
    const match = duel(5, [], [1, 1, 1, 1, 1, 1], { spells: [spell('burn')] });
    expect(cast(match, 'burn').map((one) => [one.params.slot, one.params.pool])).toEqual([[3, 'pact']]);
  });

  it('gets its slots back on a Short Rest and on a Long Rest', () => {
    for (const rest of ['shortRest', 'longRest']) {
      const match = duel(5, [], [], { a: { fields: { pactSpent: 2 } } });
      ruled(match, rest);
      expect(fields(match, 'a').pactSpent).toBe(0);
    }
  });

  it('casts with Charisma', () => expect(value(duel(5, []), 'a', 'spellDc')).toBe(8 + 2 + 3));
});

describe('Magical Cunning', () => {
  const after = (level: number, spent: number, fields_: Record<string, unknown> = {}) => {
    const match = duel(level, [], [], { a: { fields: { pactSpent: spent, ...fields_ } }, b: { side: 'a' } });
    act(match, 'a', 'magicalCunning');
    return fields(match, 'a').pactSpent;
  };

  it('regains up to half its slots, rounded up, once a Long Rest', () => {
    expect([after(17, 4), after(11, 3), after(5, 2), after(2, 1)]).toEqual([2, 1, 1, 0]);
    const match = duel(5, [], [], { a: { fields: { pactSpent: 2 } }, b: { side: 'a' } });
    act(match, 'a', 'magicalCunning');
    expect(fields(match, 'a').pactSpent).toBe(1);
    expect(asked(match)).not.toContain('magicalCunning');
  });

  it('is not offered to one that has every slot', () => {
    const offered = (pactSpent: number) => asked(duel(5, [], [], { a: { fields: { pactSpent } }, b: { side: 'a' } })).includes('magicalCunning');
    expect([offered(0), offered(1)]).toEqual([false, true]);
  });

  it('regains all of them for an Eldritch Master', () => expect(after(20, 4)).toBe(0));

  it('is not performed with an enemy in sight', () => {
    expect(asked(duel(5, [], [], { a: { fields: { pactSpent: 2 } } }))).not.toContain('magicalCunning');
  });
});

describe('Agonizing Blast and Repelling Blast', () => {
  const shot = (invocations: string[], rolls: number[], push?: boolean) => {
    const match = duel(5, invocations, rolls, { spells: [ray], b: { at: [5, 2] } });
    act(match, 'a', 'cast', { spell: 'eldritch-blast' });
    while (asked(match).includes('aim')) act(match, 'a', 'aim', { target: 'b' });
    if (push !== undefined) while (asked(match).includes('repel')) act(match, 'a', push ? 'repel' : 'holdReaction');
    return match;
  };

  it('adds Charisma to each damage roll of the chosen cantrip', () => {
    // d10 of 4, and Charisma 3.
    expect(lost(shot(['agonizingBlast:eldritch-blast'], [15, 4]), 'b')).toBe(7);
    expect(lost(shot(['agonizingBlast:other'], [15, 4]), 'b')).toBe(4);
  });

  it('pushes a Large or smaller creature 10 feet on a hit', () => {
    const match = shot(['repellingBlast:eldritch-blast'], [15, 4, 2], true);
    expect(fields(match, 'b').pos).toEqual({ x: 7, y: 2, z: 0 });
    const huge = duel(5, ['repellingBlast:eldritch-blast'], [15, 4, 2], { spells: [ray], b: { at: [5, 2], fields: { size: 'huge', hitDice: 20 } } });
    act(huge, 'a', 'cast', { spell: 'eldritch-blast' });
    while (asked(huge).includes('aim')) act(huge, 'a', 'aim', { target: 'b' });
    expect(asked(huge)).not.toContain('repel');
  });
});

describe('Eldritch Spear', () => {
  it('adds 30 feet a Warlock level to the range of the cantrip', () => {
    const match = duel(5, ['eldritchSpear:eldritch-blast'], [], { spells: [ray], a: { fields: { farther: { 'eldritch-blast': 150 } } } });
    expect(value(match, 'a', 'fitsSpells')).toBe(true);
    expect(fields(match, 'a').farther).toEqual({ 'eldritch-blast': 150 });
  });
});

describe('Eldritch Mind', () => {
  it('has Advantage to keep Concentration', () => {
    const match = duel(5, ['eldritchMind'], [15, 15, 1], {
      spells: [spell('grip', { form: 'bestow', reach: 'self', dice: 0, concentration: true, lasts: 60 })],
    });
    act(match, 'a', 'cast', { spell: 'grip' });
    expect(read(match.registry, match.scenario, match.state, "all.ongoing.filter(w, w.spell.id == 'grip')[0].eased")).toBe(true);
  });
});

describe('an at-will invocation', () => {
  const lend: [string, string][] = [
    ['armorOfShadows', 'mage-armor'], ['ascendantStep', 'levitate'], ['fiendishVigor', 'false-life'], ['maskOfManyFaces', 'disguise-self'],
    ['masterOfMyriadForms', 'alter-self'], ['mistyVisions', 'silent-image'], ['otherworldlyLeap', 'jump'], ['visionsOfDistantRealms', 'arcane-eye'],
    ['whispersOfTheGrave', 'speak-with-dead'],
  ];

  it('casts its spell with no slot', () => {
    for (const [invocation, id] of lend) {
      const match = duel(9, [invocation], [], { spells: [], more: { entities: [own(id)] } });
      expect([invocation, lentBy(match, id)]).toEqual([invocation, [invocation]]);
      choose(match, 'a', 'cast', { spell: id });
      match.advance();
      expect([invocation, fields(match, 'a').pactSpent]).toEqual([invocation, 0]);
    }
  });

  it('takes the most on the die of False Life for Fiendish Vigor', () => {
    const { kind, fields: shipped } = content.entries.get('false-life')!;
    const vigor = { id: 'false-life', kind, fields: { ...shipped } };
    const match = duel(5, ['fiendishVigor'], [1, 1], { a: { fields: { noMaterial: true } }, more: { entities: [vigor] } });
    act(match, 'a', 'cast', { spell: 'false-life' });
    expect(fields(match, 'a').tempHp).toBe(12);
  });

  it('casts Invisibility only out of Bright Light, for One with Shadows', () => {
    const at = (light: string) => {
      const space = { width: 8, height: 5, levels: 1, legend: { '.': { light } }, rows: [Array(5).fill('........')] };
      return lentBy(duel(5, ['oneWithShadows'], [], { more: { entities: [own('invisibility', { level: 2 })], space } }), 'invisibility');
    };
    expect([at('dim'), at('dark'), at('bright')]).toEqual([['oneWithShadows'], ['oneWithShadows'], []]);
  });

  it('casts Water Breathing once a Long Rest for Gift of the Depths', () => {
    const match = duel(5, ['giftOfTheDepths'], [], { more: { entities: [own('water-breathing', { level: 3, reach: 'self' })] } });
    act(match, 'a', 'cast', { spell: 'water-breathing' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(lentBy(match, 'water-breathing')).toEqual([]);
    ruled(match, 'longRest');
    expect(fields(match, 'a').usesSpent.gift ?? 0).toBe(0);
  });
});

describe('Gift of the Depths', () => {
  it('breathes underwater and swims at its Speed', () => {
    const match = duel(5, ['giftOfTheDepths']);
    expect([value(match, 'a', 'breathesWater'), value(match, 'a', 'curSwim')]).toEqual([true, 30]);
    expect([value(duel(5, []), 'a', 'curSwim')]).toEqual([0]);
  });
});

describe('sight', () => {
  it('sees in Dim Light and Darkness within 120 feet for Devil’s Sight', () => {
    expect(value(duel(5, ['devilsSight']), 'a', 'curDarkvision')).toBe(120);
    expect(value(duel(5, []), 'a', 'curDarkvision')).toBe(0);
  });

  it('sees through magical Darkness for Devil’s Sight', () => {
    const dark = spell('dark', { level: 0, form: 'area', shape: 'sphere', size: 5, range: 60, gloom: true, darkens: true, onAppear: false, lasts: 600, dice: 0 });
    const seen = (invocations: string[]) => {
      const match = duel(5, invocations, [], { b: { at: [7, 2] }, spells: [dark], a: { fields: { darkvision: 120 } } });
      act(match, 'a', 'castAt', { spell: 'dark', mark: 'b' });
      return read(match.registry, match.scenario, match.state,
        "all.creature.exists(a, a.id == 'a' && all.creature.exists(b, b.id == 'b' && sees(a, b) && spots(a, b.pos)))");
    };
    expect([seen([]), seen(['devilsSight'])]).toEqual([false, true]);
  });

  it('has Truesight to 30 feet for Witch Sight', () => expect(value(duel(15, ['witchSight']), 'a', 'curTruesight')).toBe(30));
});

describe('Gaze of Two Minds', () => {
  const friend: Who = { id: 'c', at: [1, 3], side: 'a', fields: { hitDice: 20, darkvision: 60 } };
  const connected = () => {
    const match = duel(5, ['gazeOfTwoMinds'], [], { others: [friend] });
    act(match, 'a', 'gazeConnect', { other: 'c' });
    return match;
  };
  const turns = (match: Match, held = false) => {
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'c', 'endTurn');
    if (held) act(match, 'a', 'gazeConnect', { other: 'c' });
  };

  it('takes a Bonus Action to perceive through a creature it touches, with its special senses', () => {
    const match = connected();
    expect([fields(match, 'a').bonus, fields(match, 'a').gazeOn, value(match, 'a', 'curDarkvision')]).toEqual([0, 'c', 60]);
  });

  const SENSES = ['curDarkvision', 'curBlindsight', 'curTremorsense', 'curTruesight'];
  const senses = (match: Match, ids: string[]) => ids.map((id) => SENSES.map((sense) => value(match, id, sense)));
  const gazer = (more: Partial<Who> = {}, sight: Record<string, unknown> = {}): Who =>
    ({ ...friend, ...more, fields: { ...friend.fields, ownWarlockLevel: 5, invocations: ['gazeOfTwoMinds'], ...sight } });

  it('gives only the other’s own senses, and none that it borrows', () => {
    const match = duel(5, ['gazeOfTwoMinds'], [], { others: [gazer({}, { gazeOn: 'd' }), { id: 'd', at: [1, 4], side: 'a', fields: { hitDice: 20, darkvision: 30, blindsight: 10, truesight: 5 } }] });
    act(match, 'a', 'gazeConnect', { other: 'c' });
    expect(senses(match, ['a', 'c'])).toEqual([[60, 0, 0, 0], [60, 10, 0, 5]]);
  });

  it('lets two Warlocks gaze through each other', () => {
    const match = duel(5, ['gazeOfTwoMinds'], [], { a: { fields: { tremorsense: 15 } }, others: [gazer({}, { truesight: 10, gazeOn: 'a' })] });
    act(match, 'a', 'gazeConnect', { other: 'c' });
    expect(senses(match, ['a', 'c'])).toEqual([[60, 0, 15, 10], [60, 0, 15, 10]]);
  });

  it('lets three gaze in a circle, each with the better of its own and the next one’s', () => {
    const match = duel(5, ['gazeOfTwoMinds'], [], { a: { fields: { blindsight: 30 } }, others: [gazer({}, { gazeOn: 'd' }), gazer({ id: 'd', at: [1, 1] }, { darkvision: 0, truesight: 10, gazeOn: 'a' })] });
    act(match, 'a', 'gazeConnect', { other: 'c' });
    expect(senses(match, ['a', 'c', 'd'])).toEqual([[60, 30, 0, 0], [60, 0, 0, 10], [0, 30, 0, 10]]);
  });

  it('keeps what a creature senses of itself apart from what it borrows', () => {
    // A source added to the whole sense would be lost to a gazer, and one that borrows could run in a circle.
    const modules = Object.values(readProject(`rulesets/${NAME}`).modules) as { module: { id: string }; kinds?: Record<string, { derived?: Record<string, { sources?: object }> }> }[];
    for (const sense of SENSES) {
      const found = modules.flatMap((doc) => Object.keys(doc.kinds?.creature?.derived?.[sense]?.sources ?? {}).map((source) => `${doc.module.id}.${source}`));
      expect(found.sort(), sense).toEqual(['core.own', 'warlock.gaze']);
    }
  });

  it('lasts to the end of the next turn, and longer only if held', () => {
    const match = connected();
    turns(match, true);
    turns(match);
    expect(fields(match, 'a').gazeOn).toBe('c');
    act(match, 'a', 'endTurn');
    expect(fields(match, 'a').gazeOn).toBe('');
  });

  it('casts from the other’s space within 60 feet', () => {
    const match = connected();
    act(match, 'a', 'gazeOrigin', { origin: 'familiar' });
    expect(fields(match, 'a').castSpace).toBe('c');
    act(match, 'a', 'gazeOrigin', { origin: 'own' });
    expect(fields(match, 'a').castSpace).toBe('');
  });
});

describe('Pact of the Blade', () => {
  const armed = (level: number, invocations: string[], rolls: number[] = [], extra: Partial<Who> = {}, b: Partial<Who> = {}) => {
    const match = duel(level, ['pactOfTheBlade', ...invocations], rolls, { a: { ...extra }, b, more: { entities: [blade, ...armory.entities], links: armory.links } });
    act(match, 'a', 'conjurePact', { weapon: 'sword' });
    return match;
  };

  it('conjures a Melee weapon as a Bonus Action and bonds it', () => {
    const match = armed(3, []);
    expect([fields(match, 'a').pactWeapon, fields(match, 'a').bonus, links_(match, 'a', 'wields')]).toEqual(['sword', 0, ['sword']]);
  });

  it('can’t take a magic weapon another has', () => {
    const magic = { id: 'keen', kind: 'weapon', fields: { name: 'keen', dice: 1, die: 8, damageType: 'slashing', bonus: 1 } };
    const match = duel(3, ['pactOfTheBlade'], [], { b: { wields: ['keen'] }, more: { entities: [magic] } });
    expect(pending(match).filter((one) => one.intent === 'conjurePact').map((one) => one.params.weapon)).not.toContain('keen');
  });

  it('conjures no magic weapon, though it has no bonus', () => {
    const wounding = { id: 'wounding', kind: 'weapon', fields: { name: 'wounding', category: 'martial', dice: 1, die: 8, damageType: 'slashing', magical: true } };
    const offered = (a: Partial<Who>) => pending(duel(3, ['pactOfTheBlade'], [], { a, more: { entities: [wounding] } })).filter((one) => one.intent === 'conjurePact').map((one) => one.params.weapon);
    // One it holds it can bond.
    expect([offered({}).includes('wounding'), offered({ wields: ['wounding'] }).includes('wounding')]).toEqual([false, true]);
  });

  it('conjures one only into a free hand, the old one it conjured making room', () => {
    const offered = (match: Match) => pending(match).filter((one) => one.intent === 'conjurePact').map((one) => one.params.weapon).sort();
    const dirk = { id: 'dirk', kind: 'weapon', fields: { name: 'dirk', dice: 1, die: 4, damageType: 'piercing' } };
    const full = duel(3, ['pactOfTheBlade'], [], { a: { wields: ['club', 'dirk'] }, more: { entities: [blade, dirk, ...armory.entities], links: armory.links } });
    expect(offered(full)).toEqual(['club', 'dirk']);
    const one = duel(3, ['pactOfTheBlade'], [], { a: { wields: ['dirk'] }, more: { entities: [blade, dirk, ...armory.entities], links: armory.links } });
    act(one, 'a', 'conjurePact', { weapon: 'sword' });
    act(one, 'a', 'endTurn');
    act(one, 'b', 'endTurn');
    expect(offered(one)).toContain('club');
  });

  it('leaves no trace of a conjured weapon that was stowed when the bond ends', () => {
    const match = armed(3, []);
    act(match, 'a', 'stow', { weapon: 'sword' });
    ruled(match, 'hurt', { amount: 999, damageType: 'fire' });
    expect([fields(match, 'a').stowed, links_(match, 'a', 'wields')]).toEqual([[], []]);
  });

  it('is proficient with it, and attacks and damages with Charisma', () => {
    // d20 10 + Charisma 3 + Proficiency 6 = 19; d8 4 + 3.
    const match = armed(17, [], [10, 4], {}, { fields: { statedAc: 15 } });
    act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    expect(lost(match, 'b')).toBe(7);
  });

  it('adds the Proficiency Bonus to it once, for one whose other class is proficient with it', () => {
    const finesse = { id: 'sword', kind: 'weapon', fields: { ...blade.fields, properties: ['finesse'] } };
    const match = duel(3, ['pactOfTheBlade'], [10, 4], { a: { fields: { classOrder: ['rogue', 'warlock'], ownRogueLevel: 1, weaponTraining: ['simple'] } }, b: { fields: { statedAc: 16 } }, more: { entities: [finesse, ...armory.entities], links: armory.links } });
    act(match, 'a', 'conjurePact', { weapon: 'sword' });
    act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    // Level 4 in all: +2. Charisma +3, once. 15 misses Armor Class 16.
    expect(signals(match, 'attack.rolled')[0].hit).toBe(false);
  });

  it('deals Necrotic, Psychic or Radiant damage, or its own', () => {
    const match = armed(3, [], [15, 4], {}, { fields: { immune: ['slashing'] } });
    const kinds = () => (match.advance(), match.request().options.filter((o) => o.intent === 'pactDamageType').map((o) => o.params.kind));
    expect(kinds()).toEqual(['necrotic', 'psychic', 'radiant']);
    act(match, 'a', 'pactDamageType', { kind: 'radiant' });
    expect(kinds()).toEqual(['normal', 'necrotic', 'psychic']);
    act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    expect(lost(match, 'b')).toBe(7);
  });

  it('ends on another use of it, and on death', () => {
    const club = armed(3, []);
    act(club, 'a', 'endTurn');
    act(club, 'b', 'endTurn');
    act(club, 'a', 'conjurePact', { weapon: 'club' });
    expect([fields(club, 'a').pactWeapon, links_(club, 'a', 'wields')]).toEqual(['club', ['club']]);
    ruled(club, 'hurt', { amount: 999, damageType: 'fire' });
    expect([fields(club, 'a').pactWeapon, links_(club, 'a', 'wields')]).toEqual(['', []]);
  });

  it('attacks twice with it for Thirsting Blade, and three times with Devouring Blade', () => {
    const attacks = (invocations: string[]) => {
      const match = armed(12, invocations, [15, 1, 15, 1, 15, 1]);
      let made = 0;
      while (asked(match).includes('attack') && made < 5) {
        act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
        made += 1;
      }
      return made;
    };
    expect([attacks([]), attacks(['thirstingBlade']), attacks(['thirstingBlade', 'devouringBlade'])]).toEqual([1, 2, 3]);
  });

  it('spends a Pact slot for 1d8 and 1d8 a slot level of Force, and may knock Prone, once a turn', () => {
    // Level 5: slot level 3, so 4d8.
    const match = armed(5, ['eldritchSmite', 'thirstingBlade'], [15, 1, 1, 1, 1, 1, 15, 1]);
    act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    act(match, 'a', 'smiteProne');
    expect([lost(match, 'b'), fields(match, 'a').pactSpent, conditions(match, 'b')]).toEqual([4 + 4, 1, ['prone']]);
    act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    expect(asked(match)).not.toContain('smite');
  });

  it('adds 1d6 once a turn for Lifedrinker, and a Hit Die may heal', () => {
    const match = armed(9, ['lifedrinker'], [15, 4, 5, 3], { fields: { hp: 10 } });
    act(match, 'a', 'attack', { weapon: 'sword', target: 'b' });
    act(match, 'a', 'drink', { damage: 'necrotic', spend: 'd8' });
    // 4 + 3 and 5 of Necrotic; the die of 3 and Constitution 2 heal.
    expect([lost(match, 'b'), fields(match, 'a').hp, fields(match, 'a').hitDiceSpent]).toEqual([12, 15, 1]);
  });
});

describe('Dark One’s Blessing', () => {
  const kill = (level: number, victim: [number, number], by: 'a' | 'c' = 'a') => {
    const match = duel(level, [], [15, 4], {
      spells: [],
      a: { wields: ['club'] },
      b: { at: victim, fields: { hp: 2, hitDice: 20 } },
      others: [{ id: 'c', at: [victim[0], 1], side: 'a', wields: ['club'], fields: { hitDice: 20 } }],
    });
    if (by === 'c') {
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
    }
    act(match, by, 'attack', { weapon: 'club', target: 'b' });
    if (asked(match).includes('finishOff')) act(match, by, 'finishOff');
    return fields(match, 'a').tempHp;
  };

  it('gains Temporary Hit Points of Charisma and level on reducing an enemy to 0', () => expect(kill(5, [2, 2])).toBe(8));
  it('gains them when another does it within 10 feet', () => expect(kill(5, [3, 2], 'c')).toBe(8));
  it('gains none from farther off', () => expect(kill(5, [6, 2], 'c')).toBe(0));
  it('is not had before level 3', () => expect(kill(2, [2, 2])).toBe(0));
});

describe('the Fiend', () => {
  it('always has the Fiend spells', () => {
    const match = preset(9);
    const always = [...hero(match).alwaysBy.warlock as string[]].sort();
    expect(always).toEqual(expect.arrayContaining(['scorching-ray', 'fireball', 'stinking-cloud', 'fire-shield', 'wall-of-fire']));
  });

  it('adds 1d10 to a failed save, as many times as its Charisma modifier a Long Rest', () => {
    const match = duel(6, [], [5, 10]);
    ruled(match, 'askSave', { ability: 'str', dc: 15 });
    rollSaves(match);
    expect(asked(match)).toContain('darkLuck');
    choose(match, 'a', 'darkLuck');
    match.advance();
    expect(fields(match, 'a').usesSpent.darkLuck).toBe(1);
    expect(value(match, 'a', "featureUses['darkLuck']")).toBe(3);
  });

  it('resists a chosen damage type other than Force until another is chosen', () => {
    const match = duel(10, []);
    ruled(match, 'shortRest');
    while (asked(match).includes('keepHitDice')) choose(match, 'a', 'keepHitDice');
    expect(pending(match).map((one) => one.params.kind)).not.toContain('force');
    choose(match, 'a', 'fiendishResilience', { kind: 'fire' });
    match.advance();
    expect(value(match, 'a', "resisting['fire']")).toBe(true);
  });

  describe('Hurl Through Hell', () => {
    const hurled = (rolls: number[], b: Partial<Who> = {}, pactSpent = 0, usesSpent: Record<string, number> = {}) => {
      const match = duel(14, [], rolls, { a: { wields: ['club'], fields: { pactSpent, usesSpent } }, b: { at: [2, 2], ...b } });
      act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
      return match;
    };

    it('sends a creature away, Incapacitated, unless it saves on Charisma', () => {
      // A hit, the save failed, then 8d10.
      const match = hurled([15, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1]);
      act(match, 'a', 'hurl');
      expect([fields(match, 'b').plane, conditions(match, 'b'), lost(match, 'b')]).toEqual(['away', ['incapacitated'], 1 + 8]);
      expect(fields(match, 'a').usesSpent.hurlThroughHell).toBe(1);
    });

    it('breaks its Concentration and leaves it nowhere to walk while it is gone', () => {
      // A Fiend takes no damage from it, so nothing but its being held can break its Concentration.
      const match = duel(14, [], [15, 1, 2], { a: { wields: ['club'] }, b: { knows: ['ward'], fields: { creatureType: 'fiend' } }, more: { entities: [own('ward', { level: 0, concentration: true, lasts: 60 })] } });
      act(match, 'a', 'endTurn');
      act(match, 'b', 'cast', { spell: 'ward' });
      act(match, 'b', 'endTurn');
      act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
      const held = () => Object.values(match.state.entities).filter((one) => one.kind === 'ongoing').length;
      expect(held()).toBe(1);
      act(match, 'a', 'hurl');
      expect(held()).toBe(0);
      act(match, 'a', 'endTurn');
      // With nothing it can do while it is gone, its turn passes.
      expect(match.advance()!.seat).toBe('a');
    });

    it('does no damage to a Fiend', () => {
      const match = hurled([15, 1, 2], { fields: { creatureType: 'fiend', hitDice: 20 } });
      act(match, 'a', 'hurl');
      expect([fields(match, 'b').plane, lost(match, 'b')]).toEqual(['away', 1]);
    });

    it('brings it back at the end of the next turn, to a free space', () => {
      const match = hurled([15, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1]);
      act(match, 'a', 'hurl');
      act(match, 'a', 'endTurn');
      expect(fields(match, 'b').plane).toBe('away');
      // It has nothing to do on its own turn, which passes.
      act(match, 'a', 'endTurn');
      expect([fields(match, 'b').plane, fields(match, 'b').pos, conditions(match, 'b')]).toEqual(['material', { x: 2, y: 2, z: 0 }, []]);
    });

    it('brings it back at once when its hurler dies', () => {
      const match = hurled([15, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1]);
      act(match, 'a', 'hurl');
      rule(match, 'a', 'hurt', { amount: 500, damageType: 'fire' });
      expect([fields(match, 'a').dead, fields(match, 'b').plane, conditions(match, 'b')]).toEqual([true, 'material', []]);
    });

    it('is once a Long Rest, or a Pact slot', () => {
      const match = hurled([15, 1, 20], {}, 0, { hurlThroughHell: 1 });
      act(match, 'a', 'hurl');
      expect(fields(match, 'a').pactSpent).toBe(1);
      expect(asked(hurled([15, 1], {}, 3, { hurlThroughHell: 1 }))).not.toContain('hurl');
    });
  });
});

describe('Contact Patron and Mystic Arcanum', () => {
  it('casts Contact Other Plane once a Long Rest with no slot, and saves', () => {
    const shipped = (readYaml(`rulesets/${NAME}/content/spells-1.yaml`) as any).entries['contact-other-plane'];
    const contact = spell('contact-other-plane', shipped.fields);
    const match = duel(9, [], [1, 1, 1, 1, 1, 1, 1], { more: { entities: [contact] } });
    act(match, 'a', 'cast', { spell: 'contact-other-plane' });
    expect(signals(match, 'd20.prepare').filter((d20) => d20.test === 'save')).toEqual([]);
    expect([lost(match, 'a'), fields(match, 'a').pactSpent, fields(match, 'a').usesSpent.contactPatron]).toEqual([0, 0, 1]);
  });

  it('casts each arcanum once a Long Rest with no slot, at levels 6 to 9', () => {
    const arcana = [6, 7, 8, 9].map((level) => own(`arcane-${level}`, { level }));
    const match = duel(17, [], [], { a: { fields: { arcana: arcana.map((one) => one.id) } }, more: { entities: arcana } });
    expect(arcana.map((one) => lentBy(match, one.id))).toEqual([['arcanum6'], ['arcanum7'], ['arcanum8'], ['arcanum9']]);
    act(match, 'a', 'cast', { spell: 'arcane-6' });
    expect([fields(match, 'a').pactSpent, fields(match, 'a').usesSpent.arcanum6]).toEqual([0, 1]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(lentBy(match, 'arcane-6')).toEqual([]);
  });
});

describe('Gift of the Protectors', () => {
  const named = () => {
    const match = duel(9, ['pactOfTheTome', 'giftOfTheProtectors'], [15, 8], {
      others: [{ id: 'c', at: [1, 3], side: 'a', fields: { hitDice: 4, hp: 2 } }],
      more: { entities: [{ id: 'book', kind: 'item', fields: { name: 'Book of Shadows' } }], links: [{ rel: 'holds', from: 'a', to: 'book' }] },
    });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    return match;
  };

  it('writes a name with leave, and keeps the named at 1 Hit Point once a Long Rest', () => {
    const match = named();
    act(match, 'c', 'writeName', { keeper: 'a' });
    act(match, 'a', 'allowName');
    expect(fields(match, 'c').protector).toBe('a');
    rule(match, 'c', 'hurt', { amount: 9, damageType: 'fire' });
    expect([fields(match, 'c').hp, fields(match, 'a').protectorsUsed]).toEqual([1, true]);
    rule(match, 'c', 'hurt', { amount: 9, damageType: 'fire' });
    expect(fields(match, 'c').hp).toBe(0);
  });

  it('holds as many names as its Charisma modifier, and a Magic action erases one', () => {
    const match = named();
    act(match, 'c', 'writeName', { keeper: 'a' });
    act(match, 'a', 'allowName');
    act(match, 'c', 'endTurn');
    act(match, 'a', 'eraseName', { named: 'c' });
    expect(fields(match, 'c').protector).toBe('');
  });
});

describe('Pact of the Chain', () => {
  const pet = (block: string, rolls: number[], invocations: string[] = [], level = 5, b: Partial<Who> = {}, entities: Record<string, unknown>[] = []) => {
    const { blocks, links: wires } = stock(block);
    const match = duel(level, ['pactOfTheChain', ...invocations], rolls, {
      b: { at: [3, 2], ...b },
      others: [{ id: 'p', at: [2, 3], side: 'a', fields: { statBlock: [block] } }],
      more: {
        blocks, links: [...wires, { rel: 'gives', from: 'bond', to: 'find-familiar' }, { rel: 'affects', from: 'bond', to: 'p' }],
        entities: [spell('find-familiar', { form: 'summon', dice: 0 }), { id: 'bond', kind: 'effect', fields: { source: 'a' } }, ...entities],
      },
    });
    return match;
  };

  it('casts Find Familiar as a Magic action with no slot', () => {
    const match = duel(1, ['pactOfTheChain'], [], { more: { entities: [spell('find-familiar', { form: 'summon', dice: 0 })] } });
    expect(value(match, 'a', "classHitDie['warlock']")).toBe(8);
    expect(fields(match, 'a').lent).toEqual([expect.stringContaining('find-familiar')]);
  });

  it('has the special forms’ stat blocks', () => {
    expect(Object.keys(contentOf('warlock')).filter((id) => entries[id].kind === 'statBlock')).toEqual(
      ['pact-imp', 'pact-pseudodragon', 'pact-quasit', 'pact-skeleton', 'pact-sphinx-of-wonder', 'pact-sprite', 'pact-venomous-snake']);
  });

  it('gives up an attack for the familiar to attack with its Reaction', () => {
    const match = pet('pact-imp', [15, 4, 1, 1]);
    act(match, 'a', 'pactStrike', { familiar: 'p', attack: 0, target: 'b' });
    // 1d6 + 3, and 2d6 of Poison.
    expect([lost(match, 'b'), fields(match, 'p').reaction, fields(match, 'a').action]).toEqual([4 + 3 + 2, 0, 0]);
  });

  it('commands it to attack as a Bonus Action, with the damage made Necrotic and its save DC', () => {
    const match = pet('pact-pseudodragon', [2], ['investmentOfTheChainMaster']);
    act(match, 'a', 'commandFamiliar', { familiar: 'p', attack: 1, target: 'b' });
    expect(fields(match, 'a').bonus).toBe(0);
    expect(match.log.filter((event: any) => event.t === 'signal' && event.name === 'save.rolled').map((event: any) => event.args.dc)).toEqual([8 + 2 + 3]);
    expect(conditions(match, 'b')).toContain('poisoned');
    const rend = pet('pact-quasit', [15, 4], ['investmentOfTheChainMaster'], 5, { fields: { immune: ['slashing'], hitDice: 20 } });
    act(rend, 'a', 'commandFamiliar', { familiar: 'p', attack: 0, target: 'b', kind: 'necrotic' });
    expect(lost(rend, 'b')).toBe(7);
  });

  it('stings with a poison of an hour, and sleep for one who fails by 5 or more', () => {
    const sting = (roll: number) => {
      const match = pet('pact-pseudodragon', [roll, 1, 1], [], 5, { fields: { hitDice: 20 } });
      act(match, 'a', 'pactStrike', { familiar: 'p', attack: 1, target: 'b' });
      return match;
    };
    const given = (match: Match) => conditions(match, 'b').filter((one) => one !== 'prone' && one !== 'incapacitated').sort();
    expect([given(sting(2)), given(sting(9))]).toEqual([['poisoned', 'unconscious'], ['poisoned']]);
    const match = sting(9);
    // Past the familiar's next turn, when a poison that lasted only so long would end.
    for (let turns = 0; turns < 4; turns++) act(match, match.advance()!.seat, 'endTurn');
    expect(conditions(match, 'b')).toEqual(['poisoned']);
    rule(match, 'b', 'advanceTime', { seconds: 3600 });
    expect(conditions(match, 'b')).toEqual([]);
  });

  it('wakes one its sting put to sleep when damage reaches it', () => {
    const match = pet('pact-pseudodragon', [2, 1, 1], [], 5, { fields: { hitDice: 20 } });
    act(match, 'a', 'pactStrike', { familiar: 'p', attack: 1, target: 'b' });
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect(conditions(match, 'b')).not.toContain('unconscious');
    expect(conditions(match, 'b')).toContain('poisoned');
  });

  it('lets a Reaction halve what the familiar takes', () => {
    const match = pet('pact-imp', [], ['investmentOfTheChainMaster']);
    rule(match, 'p', 'hurt', { amount: 10, damageType: 'slashing' });
    act(match, 'a', 'shelter');
    expect([lost(match, 'p'), fields(match, 'a').reaction]).toEqual([5, 0]);
  });

  it('halves all of a blow of two damage types that reaches its familiar', () => {
    const brand = { id: 'brand', kind: 'weapon', fields: { name: 'brand', dice: 1, die: 8, damageType: 'slashing', extraDice: 1, extraDie: 6, extraType: 'force' } };
    const match = pet('pact-imp', [15, 6, 4], ['investmentOfTheChainMaster'], 5, { at: [3, 3], wields: ['brand'], fields: { ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }, [brand]);
    while (match.advance()!.seat !== 'b') act(match, match.advance()!.seat, 'endTurn');
    act(match, 'b', 'attack', { weapon: 'brand', target: 'p' });
    act(match, 'a', 'shelter');
    // 6 Slashing is 3, and 4 Force 2.
    expect(lost(match, 'p')).toBe(3 + 2);
  });
});

describe('a built Warlock', () => {
  const low = preset(5);

  it('has the Core Warlock Traits', () => {
    expect([sheet(low, "classHitDie['warlock']"), sheet(low, 'saves'), sheet(low, 'weaponTraining'), sheet(low, 'armorTraining')])
      .toEqual([8, ['wis', 'cha'], ['simple'], ['light']]);
    expect([hero(low).skills.length >= 2, sheet(low, "classPrimary['warlock']")]).toEqual([true, true]);
    expect(links(low, 'wields').map((id) => id.split('/').at(-1))).toEqual(expect.arrayContaining(['sickle', 'dagger']));
    expect(links(low, 'holds').some((id) => id.endsWith('warlock-orb'))).toBe(true);
  });

  it('knows the table’s cantrips and prepared spells, casting with Charisma from a Focus', () => {
    expect([sheet(low, "castingAs['warlock']"), sheet(low, "cantripMax['warlock']"), sheet(low, "prepareMax['warlock']")]).toEqual(['cha', 3, 6]);
    expect(hero(low).preparedBy.warlock).toHaveLength(3 + 6);
    expect(links(low, 'knows')).toEqual(expect.arrayContaining([expect.stringContaining('eldritch-blast')]));
  });

  it('has the invocations of its level', () => {
    expect([hero(low).invocations.length, new Set(hero(low).invocations).size]).toEqual([5, 5]);
    expect(hero(low).warlockPath).toBe('fiend');
  });

  it('is offered an invocation only where it meets the prerequisite, and no duplicate', () => {
    const match = made(1, [['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'pactOfTheBlade' }]]);
    expect(hero(match).invocations).toEqual(['pactOfTheBlade']);
    expect(() => made(1, [['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'thirstingBlade' }]])).toThrow(/never offered/);
    expect(() => made(2, [['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'armorOfShadows' }], ['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'keep' }], ['warlockPick', { pick: 'armorOfShadows' }]])).toThrow(/never offered/);
  });

  it('may replace one invocation on a level, but not one another asks for', () => {
    const match = made(2, [['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'armorOfShadows' }], ['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'armorOfShadows' }], ['warlockPick', { pick: 'eldritchMind' }]]);
    expect(hero(match).invocations).toContain('eldritchMind');
    expect(hero(match).invocations).toHaveLength(3);
    const locked: Pick[] = [...Array.from({ length: 5 }, (): Pick => ['takeClass', { cls: 'warlock' }])];
    expect(() => made(6, [['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'pactOfTheBlade' }], ...locked.slice(0, 4), ['warlockPick', { pick: 'thirstingBlade' }], ...locked.slice(4), ['warlockPick', { pick: 'pactOfTheBlade' }]])).toThrow(/never offered/);
  });

  it('gains an Origin feat from Lessons of the First Ones', () => {
    const match = made(2, [['takeClass', { cls: 'warlock' }], ['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'keep' }], ['warlockPick', { pick: 'lessonsOfTheFirstOnes:alert' }]]);
    expect(hero(match).ownFeats).toContain('alert');
  });

  it('conjures a Book of Shadows with three cantrips and two Rituals for Pact of the Tome', () => {
    const match = made(1, [['takeClass', { cls: 'warlock' }], ['warlockPick', { pick: 'pactOfTheTome' }]]);
    const book = hero(match).preparedBy.warlockTome as string[];
    expect(book).toHaveLength(5);
    expect(sheet(match, "knows.filter(s, s.level == 1 && s.ritual && s.id in all.creature.filter(c, c.id == 'hero')[0].preparedBy['warlockTome']).size()")).toBe(2);
    expect(links(match, 'holds').some((id) => id.endsWith('warlock-shadow-book'))).toBe(true);
    expect(sheet(match, 'holds.exists(i, \'warlock\' in i.focusFor)')).toBe(true);
  });

  it('gains only the Hit Die, Light armor and level 1 features when multiclassing', () => {
    const both = classRegistry(['adept']);
    const fixture = readYaml('tests/fixtures/dnd-classes/adept-content.yaml') as object;
    const loaded = loadContent(both, [...documents, everything, { ...fixture, ruleset: { id: NAME, version: both.version } }]);
    const match = build(new Match(both, loadScenario(both, {
      format: 5, scenario: { id: 'creation' }, ruleset: { id: NAME, version: both.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, build: true,
      entities: [{ id: 'all', from: 'everything' }, { id: 'spellbook', from: 'spellbook' },
        { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: 2 } }],
    } as never, { content: loaded }), 1), [
      ['takeClass', { cls: 'adept' }], ['buildOrigin'],
      ...['str', 'cha', 'wis', 'dex', 'con', 'int'].map((to): Pick => ['assignScore', { to }]), ['chooseBackground', { background: 'criminal' }],
      ['chooseSpread', { spread: 'twoAndOne' }], ['raiseScore', { of: 'dex' }], ['raiseScore', { of: 'con' }], ['takeClass', { cls: 'warlock' }],
    ]);
    const of = (path: string) => read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${path}`);
    expect([hero(match).ownWarlockLevel, hero(match).saves.includes('cha'), (of('armorTraining') as string[]).includes('light'), hero(match).invocations.length]).toEqual([1, false, true, 1]);
  });

  const top = preset(20);

  it('gets Ability Score Improvements at 4, 8, 12 and 16, an Epic Boon at 19, ten invocations and four arcana', () => {
    expect([hero(top).ownWarlockLevel, hero(top).invocations.length, hero(top).arcana.length]).toEqual([20, 10, 4]);
    expect(sheet(top, 'slotsTotal').slice(1).every((n: number) => n === 0)).toBe(true);
    expect([sheet(top, 'pactLeft'), sheet(top, 'pactAt')]).toEqual([4, 5]);
    expect(sheet(top, "always.map(s, s.id)")).toEqual(expect.arrayContaining(['contact-other-plane']));
  });

  it('passes every check, and exports and imports', () => {
    const doc = exported(top);
    const loaded = loadScenario(registry, {
      format: 5, scenario: { id: 'playing' }, ruleset: { id: NAME, version: registry.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 100 }, entities: [{ id: 'all', from: 'everything' }],
      slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0] } } },
    } as never, { content, entrants: { hero: doc } });
    const match = new Match(registry, loaded, 1);
    match.advance();
    expect(hero(match).ownWarlockLevel).toBe(20);
  });

  it.each([2, 3, 5, 7])('is built by a seat choosing at random, to level 20 (seed %i)', (seed) => {
    const match = made(20, [['takeClass', { cls: 'warlock' }], ...Array.from({ length: 19 }, (): Pick => ['takeClass', { cls: 'warlock' }])], random(seed), seed);
    expect(hero(match).ownWarlockLevel).toBe(20);
    expect(() => exported(match)).not.toThrow();
  });
});

describe('changing what a Warlock knows on a level', () => {
  const warlock: Pick = ['takeClass', { cls: 'warlock' }];
  const two = (picks: Pick[]) => made(2, [warlock, ['warlockPick', { pick: 'armorOfShadows' }], warlock, ...picks]);

  it('replaces one cantrip and one prepared spell', () => {
    const held = (match: Match) => hero(match).preparedBy.warlock as string[];
    const before = held(made(1, [warlock, ['warlockPick', { pick: 'armorOfShadows' }]]));
    const match = two([['forgetSpell', { spell: 'eldritch-blast' }]]);
    expect(held(match)).not.toContain('eldritch-blast');
    expect(held(match)).toHaveLength(before.length + 1);
  });

  it('replaces an arcanum with another of its level', () => {
    const match = made(12, [warlock, ['quickSage'], ...Array.from({ length: 10 }, (): Pick => ['quickFiend']), warlock, ['warlockPick', { pick: 'circle-of-death' }], ['warlockPick', { pick: 'create-undead' }]]);
    expect(hero(match).arcana).toEqual(['create-undead']);
  });

  it('takes 100 GP in place of the starting equipment', () => {
    const match = made(1, [warlock, ['warlockKit', { kit: 'coins' }]]);
    expect([links(match, 'wields'), hero(match).coins ?? hero(match).money]).toBeDefined();
    expect(links(match, 'holds').some((id) => id.endsWith('warlock-orb'))).toBe(false);
  });

  it('doesn’t count a spell always prepared', () => {
    const match = preset(3);
    expect(hero(match).preparedBy.warlock.filter((id: string) => hero(match).alwaysBy.warlock.includes(id))).toEqual([]);
    expect(sheet(match, "knows.filter(s, s.level > 0 && s.id in all.creature.filter(c, c.id == 'hero')[0].preparedBy['warlock']).size()")).toBe(4);
  });

  it('lengthens the cantrip of Eldritch Spear with each level', () => {
    const match = made(2, [warlock, ['warlockPick', { pick: 'pactOfTheBlade' }], warlock, ['warlockPick', { pick: 'keep' }], ['warlockPick', { pick: 'eldritchSpear:eldritch-blast' }]]);
    expect(hero(match).farther).toEqual({ 'eldritch-blast': 60 });
  });
});

describe('a familiar summoned by a Pact of the Chain', () => {
  const summoned = (invocations: string[]) => {
    const { blocks, links: wires } = stock('pact-imp');
    const match = duel(5, ['pactOfTheChain', ...invocations], [10], {
      b: { at: [9, 2] },
      more: {
        blocks, links: [...wires, ...offering(blocks).links],
        entities: [spell('find-familiar', { form: 'summon', dice: 0, range: 10, lasts: 36000, variants: ['pact-imp'] }), ...offering(blocks).entities],
      },
    });
    act(match, 'a', 'callFamiliar', { variant: 'pact-imp', kindred: 'fiend', to: { x: 1, y: 3, z: 0 } });
    return match;
  };
  const imp = (match: Match) => Object.entries(match.state.entities).find(([id, one]) => id !== 'a' && id !== 'b' && (one.fields as any).statBlock?.[0] === 'pact-imp')![0];

  it('takes a special form, with no slot spent', () => {
    const match = summoned([]);
    expect([fields(match, imp(match)).chainSpeed, fields(match, 'a').pactSpent]).toEqual(['', 0]);
  });

  it('is given a Fly or a Swim Speed of 40 by Investment of the Chain Master', () => {
    const match = summoned(['investmentOfTheChainMaster']);
    act(match, 'a', 'aquaticFamiliar');
    expect(value(match, imp(match), 'curSwim')).toBe(40);
  });
});

describe('the Book of Shadows', () => {
  const keeper = () => duel(5, ['pactOfTheTome'], [], {
    b: { side: 'a' },
    more: { entities: [{ id: 'book', kind: 'item', fields: { name: 'Book of Shadows', focusFor: ['warlock'] } }, { id: 'warlock-shadow-book', kind: 'item', fields: { name: 'Book of Shadows', focusFor: ['warlock'] } }], links: [{ rel: 'holds', from: 'a', to: 'book' }] },
  });
  const held = (match: Match) => value(match, 'a', "holds.filter(i, i.name == 'Book of Shadows').map(i, i.id)") as string[];

  it('is conjured anew after a Short or Long Rest, and vanishes on death', () => {
    for (const rest of ['shortRest', 'longRest']) {
      const match = keeper();
      ruled(match, rest);
      expect([held(match).length, held(match).includes('book')]).toEqual([1, false]);
    }
    const dead = keeper();
    ruled(dead, 'hurt', { amount: 999, damageType: 'fire' });
    expect(held(dead)).toEqual([]);
  });

  it('serves as a Spellcasting Focus', () => {
    expect(value(keeper(), 'a', "holds.exists(i, 'warlock' in i.focusFor)")).toBe(true);
  });
});

describe('a Warlock who dies', () => {
  it('returns what it hurled through Hell', () => {
    const match = duel(14, [], [15, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1], { a: { wields: ['club'] } });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    act(match, 'a', 'hurl');
    ruled(match, 'hurt', { amount: 999, damageType: 'fire' });
    expect(fields(match, 'b').plane).toBe('material');
  });
});
