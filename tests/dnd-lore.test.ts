// What a creature may learn, prepare, buy or turn into is what a catalogue offers it, or its own already: not whatever
// the match happens to hold, which an enemy it hasn't seen may have brought. Paired runs (docs/testing.md): the two
// differ only in what else the match holds, and a driver is asked the same.

import { describe, expect, it } from 'vitest';
import { loadContent, loadScenario, Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { readProject } from '../src/node.ts';
import { build, type Pick } from './dnd-build.ts';
import { choose, rollSaves } from './helpers.ts';
import { NAME, registry, rule, table, type Table } from './dnd-table.ts';

const documents = Object.values(readProject(`rulesets/${NAME}`).content) as Record<string, any>[];
const shipped = readContent(registry, NAME);
/** An entry of the ruleset's content as a match's entity, with what it links to. */
const real = (id: string): any[] => {
  const entry = shipped.entries.get(id)!;
  const links = documents.flatMap((doc) => doc.entries[id]?.links ?? []) as { rel: string; to: string }[];
  return [{ id, kind: entry.kind, fields: { ...entry.fields } }, ...links.flatMap((link) => real(link.to))];
};
const linksOf = (ids: string[]) => ids.flatMap((id) => documents.flatMap((doc) => doc.entries[id]?.links ?? []).map((link: any) => ({ rel: link.rel, from: id, to: link.to })));

const once = <T extends { id?: string }>(entities: T[]) => [...new Map(entities.map((one) => [one.id, one])).values()];
/** What `a` is given to decide on: its reports and options. */
const given = (match: Match) => {
  rollSaves(match);
  match.advance();
  const { reports, options } = match.request();
  return { reports, options };
};
const act = (match: Match, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, 'a', intent, params);
  match.advance();
  rollSaves(match);
};

describe('a character being built', () => {
  const offered = {
    offersSpells: ['druidcraft', 'produce-flame', 'entangle', 'cure-wounds', 'thunderwave', 'faerie-fire', 'speak-with-animals', 'find-familiar', 'fire-bolt'],
    offersWeapons: ['club', 'dagger', 'sickle', 'quarterstaff', 'longsword'],
    offersArmor: ['leather'],
    offersItems: ['druidic-focus-staff', 'herbalism-kit'],
  };
  const some = {
    format: 4, content: { id: 'lore', version: registry.version, title: 'Some' }, ruleset: { id: NAME, version: registry.version }, extensions: [],
    entries: {
      some: {
        kind: 'catalogue', fields: { name: 'Some' },
        links: Object.entries(offered).flatMap(([rel, ids]) => ids.map((to) => ({ rel, to }))),
      },
    },
  };
  const library = loadContent(registry, [...documents, some]);
  /** Every decision of building a character, with `beside` also in the match, which nothing offers. */
  const asked = (picks: Pick[], beside: string[], level: number) => {
    const scenario = loadScenario(registry, {
      format: 4, scenario: { id: 'creation' }, ruleset: { id: NAME, version: registry.version }, seats: { player: {}, referee: { referee: true } },
      space: { width: 4, height: 4, levels: 2 }, end: [], limits: { maxDecisions: 4000 }, build: true,
      entities: [{ id: 'some', from: 'some' }, { id: 'beasts', from: 'druid-beasts' }, ...beside.map((id) => ({ from: id })),
        { id: 'hero', from: 'new-character', fields: { seat: 'player', side: 'heroes', pos: [0, 0, 0], startLevel: level } }],
    } as never, { content: library });
    const match = new Match(registry, scenario, 1);
    const seen: unknown[] = [];
    const submit = match.submit.bind(match);
    match.submit = (index: number) => {
      const { reports, options } = match.request();
      seen.push({ reports, options });
      submit(index);
    };
    build(match, picks);
    return seen;
  };

  it('chooses the same spells, gear and forms whatever else the match holds', () => {
    const picks: Pick[] = [['takeClass', { cls: 'druid' }], ['druidChooseOrder', { order: 'warden' }], ['druidTakeKit', { kit: 'coins' }]];
    const bare = asked(picks, [], 2);
    const beside = asked(picks, ['boar-stats', 'deer-stats', 'shillelagh', 'ice-knife', 'mace', 'chain-mail', 'crowbar'], 2);
    expect(beside).toEqual(bare);
    expect(JSON.stringify(bare)).toContain('wolf-stats');
  });

  it('unlocks the mastery of the same kinds of weapon', () => {
    const picks: Pick[] = [['takeClass', { cls: 'fighter' }]];
    expect(asked(picks, ['battleaxe', 'mace'], 1)).toEqual(asked(picks, [], 1));
  });
});

describe('a creature in a fight', () => {
  const offers = (ids: string[], rel = 'offersSpells') => ({
    entities: [{ id: 'some', kind: 'catalogue', fields: { name: 'some' } }], links: ids.map((to) => ({ rel, from: 'some', to })),
  });
  const forms = ['wolf-stats', 'familiar-rat'];
  const druid = (more: Table = {}, beside: string[] = []) => table([
    {
      id: 'a', at: [2, 2], fields: {
        ability: { str: 10, dex: 14, con: 14, int: 10, wis: 16, cha: 8 }, hitDice: 2, ownDruidLevel: 2, classOrder: ['druid'], knownForms: forms,
      },
    },
    { id: 'b', at: [9, 2] },
  ], {
    ...more, initiative: [20, 1], entities: once([...forms, ...beside].flatMap(real).concat(more.entities ?? [])),
    links: [...linksOf([...forms, ...beside]), ...(more.links ?? [])],
  });

  it('who is a Druid is told the forms it knows and no other Beast', () => {
    expect(given(druid({}, ['deer-stats', 'boar-stats']))).toEqual(given(druid()));
  });

  it('who is a Druid may call a Wild Companion where Find Familiar is offered, not where another merely has it', () => {
    const bare = given(druid());
    expect(given(druid({}, ['find-familiar']))).toEqual(bare);
    const open = druid(offers(['find-familiar']), ['find-familiar']);
    expect(given(open).options.map((one) => one.params.via)).toContain('wildCompanionShape');
    const variants = [...new Set(given(open).options.map((one) => one.params.variant).filter(Boolean))];
    expect(variants).toContain('familiar-owl');
    expect(given(druid(offers(['find-familiar']), ['find-familiar', 'deer-stats']))).toEqual(given(open));
  });

  const wizard = (beside: string[] = [], offered: string[] = ['shield', 'bless']) => table([
    {
      id: 'a', at: [2, 2], knows: ['wish'], fields: {
        ability: { str: 10, dex: 14, con: 14, int: 20, wis: 10, cha: 10 }, hitDice: 17, castsAs: 17,
      },
    },
    { id: 'b', at: [9, 2] },
  ], {
    initiative: [20, 1], entities: [...['wish', ...offered, ...beside].flatMap(real), ...offers(offered).entities],
    links: [...linksOf(['wish', ...offered, ...beside]), ...offers(offered).links],
  });
  const wishing = (beside: string[]) => {
    const match = wizard(beside);
    match.advance();
    act(match, 'castWish', { spell: 'wish' });
    return given(match);
  };

  it('who casts Wish is offered what a catalogue offers, not what else the match holds', () => {
    const bare = wishing([]);
    expect(bare.options.map((one) => one.params.spell)).toContain('bless');
    expect(wishing(['fireball', 'dispel-magic', 'ice-knife'])).toEqual(bare);
  });

  it('who takes a Long Rest may prepare what a catalogue offers', () => {
    const rested = (beside: string[]) => {
      const match = table([
        {
          id: 'a', at: [2, 2], fields: {
            ability: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 }, hitDice: 5, ownClericLevel: 5, classOrder: ['cleric'],
            castingAs: { cleric: 'wis' }, sourceClass: { cleric: 'cleric' },
          },
        },
        { id: 'b', at: [9, 2] },
      ], {
        initiative: [20, 1], entities: [...['bless', ...beside].flatMap(real), ...offers(['bless']).entities],
        links: offers(['bless']).links,
      });
      match.advance();
      rule(match, 'a', 'longRest');
      return given(match);
    };
    const bare = rested([]);
    expect(JSON.stringify(bare)).toContain('bless');
    expect(rested(['cure-wounds', 'guidance'])).toEqual(bare);
  });
});
