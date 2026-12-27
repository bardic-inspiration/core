// The rules of the `spells-1` modules, for the spells from Acid Arrow to Create Food and Water (SRD 5.2). Each test
// names, by its title, the ledger units it covers.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent, readYaml } from '../src/load.ts';
import { placeAt, choose, read as readState, rollSaves } from './helpers.ts';
import { fields, inflict, registry, rule, table, value, withModule, type Table, type Who } from './dnd-table.ts';

const content = readContent(registry, 'dnd-5e-2024');
/** What a referee does that no intent does: dispels, carries a creature off and takes what it holds. */
const referee = withModule({
  requires: ['core', 'combat', 'equipment', 'magic', 'spellcraft'],
  intents: {
    testPerch: { actor: 'creature', params: { at: { type: 'cell', in: 'cellsWithin(reports.me[0].fields.pos, 200)' } }, effects: [{ set: { 'actor.pos': 'at' } }] },
    testDispel: { actor: 'creature', effects: [{ each: 'work', in: 'all.ongoing', do: [{ call: 'dispelWork', with: { work: 'work' } }] }] },
    testCarry: { actor: 'creature', params: { to: { type: 'cell', in: '[cell(39, 2, 0)]' } }, effects: [{ set: { 'actor.pos': 'to' } }] },
    testEnter: { actor: 'creature', params: { to: { type: 'cell', in: '[cell(9, 2, 0)]' } }, effects: [{ let: { from: 'actor.pos' } }, { set: { 'actor.pos': 'to' } }, { emit: 'creature.entered', with: { creature: 'actor', from: 'from' } }] },
    testHurl: { actor: 'creature', params: { to: { type: 'cell', in: 'cellsWithin(reports.me[0].fields.pos, 200)' } }, effects: [{ let: { from: 'actor.pos' } }, { set: { 'actor.pos': 'to' } }, { emit: 'creature.entered', with: { creature: 'actor', from: 'from' } }] },
    testSleep: { actor: 'creature', effects: [{ create: { kind: 'effect', as: 'nap', fields: { condition: "'unconscious'", source: 'actor', asleep: 'true' } } }, { link: { rel: 'affects', from: 'nap', to: 'actor' } }] },
    testReady: { actor: 'creature', effects: [{ set: { 'actor.action': '1' } }, { call: 'refresh', with: { who: 'actor' } }] },
    testTake: { actor: 'creature', effects: [{ each: 'thing', in: 'actor.holds', do: [{ unlink: { rel: 'holds', from: 'actor', to: 'thing' } }] }] },
  },
});
type Entity = Record<string, unknown>;
type Link = { rel: string; from: string; to: string };

/** The entries named, and whatever their links name, as entities and links. */
function from(...ids: string[]): { entities: Entity[]; links: Link[] } {
  const entities: Entity[] = [];
  const links: Link[] = [];
  const seen = new Set<string>();
  const add = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const entry = content.entries.get(id)!;
    entities.push({ id, kind: entry.kind, fields: structuredClone(entry.fields) });
    for (const link of entry.links ?? []) {
      links.push({ rel: link.rel, from: id, to: link.to as string });
      add(link.to as string);
    }
    for (const other of (entry.fields.options as string[] | undefined) ?? []) add(other);
  };
  ids.forEach(add);
  return { entities, links };
}

const cell = (x: number, y: number, z = 0) => ({ x, y, z });
const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const end = (match: Match, ...seats: string[]) => seats.forEach((seat) => act(match, seat, 'endTurn'));
const pass = (match: Match, seconds: number) => {
  rule(match, 'a', 'advanceTime', { seconds });
  rollSaves(match);
};
const hp = (match: Match, id: string) => fields(match, id).hp as number;
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - hp(match, id);
const has = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const offered = (match: Match, intent: string) => (rollSaves(match), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const reports = (match: Match, seat: string, report: string) =>
  match.log.filter((e: any) => e.t === 'observe' && e.report === report && e.agent === seat).map((e: any) => e.fields);

interface Cast extends Table {
  a?: Partial<Who>;
  b?: Partial<Who>;
  others?: Who[];
  /** Content entries besides the spells. */
  also?: string[];
  items?: { id: string; fields: Record<string, unknown>; by?: string }[];
}

/** `a`, a caster of level 17 who knows `spells` from content and goes first, and `b` four squares off. */
function cast(spells: string | string[], { a = {}, b = {}, others = [], also = [], items = [], rolls = [], entities = [], links = [], ...more }: Cast = {}): Match {
  const ids = [spells].flat();
  const loaded = from(...ids, ...also);
  const gear = [...ids.map((id) => ({ id: `${id}-component`, fields: { componentFor: id }, by: 'a' })), ...items];
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: ids, ...a, fields: { castsAs: 17, noMaterial: true, ...a.fields } },
    { id: 'b', side: 'blue', at: [5, 2], ...b },
    ...others,
  ], {
    rolls,
    ...more,
    entities: [...loaded.entities, ...gear.map((g) => ({ id: g.id, kind: 'item', fields: { name: g.id, ...g.fields } })), ...entities],
    links: [...loaded.links, ...gear.map((g) => ({ rel: 'holds', from: g.by ?? 'a', to: g.id })), ...links],
  });
}

describe('attacks', () => {
  it('a missed Acid Arrow still splashes for half its first damage', () => {
    const match = cast('acid-arrow', { rolls: [2, 3, 3, 3, 3] });
    act(match, 'a', 'cast', { spell: 'acid-arrow', slot: 2, target: 'b' });
    expect(lost(match, 'b')).toBe(6);
  });

  it('an Acid Arrow that hits burns again at the end of the target’s next turn', () => {
    const match = cast('acid-arrow', { rolls: [15, 1, 1, 1, 1, 2, 2] });
    act(match, 'a', 'cast', { spell: 'acid-arrow', slot: 2, target: 'b' });
    expect(lost(match, 'b')).toBe(4);
    end(match, 'a', 'b');
    expect(lost(match, 'b')).toBe(8);
  });

  it('Chill Touch stops healing until the end of the caster’s next turn', () => {
    const match = cast('chill-touch', { b: { at: [2, 2] }, rolls: [15, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'chill-touch', target: 'b' });
    const hurt = hp(match, 'b');
    rule(match, 'b', 'mend', { amount: 3 });
    expect(hp(match, 'b')).toBe(hurt);
    end(match, 'a', 'b', 'a');
    rule(match, 'b', 'mend', { amount: 3 });
    expect(hp(match, 'b')).toBeGreaterThan(hurt);
  });

  it('Chromatic Orb leaps to another creature when two of its d8s match', () => {
    const match = cast('chromatic-orb', { others: [{ id: 'c', side: 'blue', at: [7, 2] }], rolls: [15, 3, 3, 5, 15, 2, 4, 6] });
    act(match, 'a', 'cast', { spell: 'chromatic-orb', slot: 1, target: 'b' });
    act(match, 'a', 'orbType', { kind: 'cold' });
    act(match, 'a', 'leapTo', { target: 'c' });
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([11, 12]);
  });

  it('an orb’s damage takes what a feature adds to a spell’s roll, once a casting', () => {
    const acid = { fields: { ownSorcererLevel: 6, sorcererElement: 'acid', ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 } } };
    const match = cast('chromatic-orb', { a: acid, others: [{ id: 'c', side: 'blue', at: [7, 2] }], rolls: [15, 3, 3, 5, 15, 2, 4, 6] });
    act(match, 'a', 'cast', { spell: 'chromatic-orb', slot: 1, target: 'b' });
    act(match, 'a', 'orbType', { kind: 'acid' });
    act(match, 'a', 'leapTo', { target: 'c' });
    // Charisma's 3, to the first roll alone.
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([11 + 3, 12]);
  });

  it('an orb leaps no more times than its slot level and hits each creature once', () => {
    const match = cast('chromatic-orb', { others: [{ id: 'c', side: 'blue', at: [7, 2] }, { id: 'd', side: 'blue', at: [9, 2] }], rolls: [15, 3, 3, 5, 15, 4, 4, 6] });
    act(match, 'a', 'cast', { spell: 'chromatic-orb', slot: 1, target: 'b' });
    act(match, 'a', 'orbType', { kind: 'fire' });
    expect(offered(match, 'leapTo').map((o) => o.target).sort()).toEqual(['c', 'd']);
    act(match, 'a', 'leapTo', { target: 'c' });
    expect([offered(match, 'leapTo'), lost(match, 'd')]).toEqual([[], 0]);
  });

  it('Chain Lightning leaps from its first target to others within 30 feet, a bolt each', () => {
    const match = cast('chain-lightning', {
      others: [{ id: 'c', side: 'blue', at: [7, 2] }, { id: 'd', side: 'blue', at: [15, 2] }],
      rolls: Array(10).fill(2).concat([1, 1]),
    });
    act(match, 'a', 'cast', { spell: 'chain-lightning', slot: 6, target: 'b' });
    expect(offered(match, 'leapTo').map((o) => o.target)).toEqual(['c']);
    act(match, 'a', 'leapTo', { target: 'c' });
    expect([lost(match, 'b'), lost(match, 'c'), lost(match, 'd')]).toEqual([20, 20, 0]);
  });

  it('Call Lightning strikes the creatures within 5 feet of the point, and again with a Magic action', () => {
    const match = cast('call-lightning', { b: { at: [8, 2] }, others: [{ id: 'c', side: 'blue', at: [9, 2] }], rolls: [3, 3, 3, 1, 1, 2, 2, 2, 1, 1] });
    act(match, 'a', 'castAt', { spell: 'call-lightning', slot: 3, mark: 'b', at: cell(8, 1) });
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([9, 9]);
    end(match, 'a', 'b', 'c');
    act(match, 'a', 'callBolt', { target: 'b' });
    expect(lost(match, 'b')).toBe(15);
  });

  it('Call Lightning cast under a storm takes it over and deals a d10 more', () => {
    const match = cast('call-lightning', { also: ['call-lightning-storm'], rolls: [3, 3, 3, 3, 1] });
    rule(match, 'a', 'stormGathers', { up: true });
    act(match, 'a', 'castAt', { spell: 'call-lightning', slot: 3, mark: 'b' });
    expect(lost(match, 'b')).toBe(12);
  });
});

describe('curses and commands', () => {
  const cursed = (option: string, rolls: number[] = [], more: Cast = {}) => {
    const match = cast('bestow-curse', { b: { at: [2, 2] }, ...more, rolls: [1, ...rolls] });
    act(match, 'a', 'cast', { spell: 'bestow-curse', slot: 3, target: 'b' });
    act(match, 'a', 'pickOption', { choice: option });
    return match;
  };

  it('a curse on an ability gives Disadvantage on its checks and saves', () => {
    const match = cursed('bestow-curse-wis');
    expect(value(match, 'b', "boons.exists(s, 'check' in s.disadvantageOn && 'save' in s.disadvantageOn && s.abilities == ['wis'])")).toBe(true);
  });

  it('the curse on attacks gives Disadvantage on attack rolls against the caster', () => {
    const match = cursed('bestow-curse-attacks', [], { b: { at: [2, 2], wields: ['club'] } });
    end(match, 'a');
    const before = match.log.length;
    act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
    const rolled = match.log.slice(before).filter((e: any) => e.t === 'roll') as any[];
    expect(rolled.findIndex((e) => e.d !== 20)).toBe(2);
  });

  it('the cursed one saves at the start of each turn or must Dodge', () => {
    const match = cursed('bestow-curse-dodge', [1]);
    end(match, 'a');
    rollSaves(match);
    expect([fields(match, 'b').dodging, fields(match, 'b').action]).toEqual([true, 0]);
  });

  it('the caster’s attacks and spells deal 1d8 Necrotic more to the cursed', () => {
    const match = cast(['bestow-curse', 'chill-touch'], { b: { at: [2, 2] }, rolls: [1, 15, 2, 2, 2, 2, 5] });
    act(match, 'a', 'cast', { spell: 'bestow-curse', slot: 3, target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'bestow-curse-damage' });
    end(match, 'a', 'b');
    act(match, 'a', 'cast', { spell: 'chill-touch', target: 'b' });
    expect(lost(match, 'b')).toBe(4 * 2 + 5);
  });

  const ordered = (word: string, more: Cast = {}) => {
    const match = cast('command', { ...more, rolls: [1] });
    act(match, 'a', 'cast', { spell: 'command', slot: 1, target: 'b' });
    act(match, 'a', 'pickOption', { choice: `command-${word}` });
    if (offered(match, 'stopAiming').length) act(match, 'a', 'stopAiming');
    end(match, 'a');
    rollSaves(match);
    return match;
  };

  it('Command: Approach moves the target toward the caster and ends its turn within 5 feet', () => {
    const match = ordered('approach');
    expect([fields(match, 'b').pos.x, fields(match, 'b').action]).toEqual([2, 0]);
  });

  it('Command: Drop makes the target let go of its weapon and end its turn', () => {
    const match = ordered('drop', { b: { wields: ['club'] } });
    expect([value(match, 'b', 'held.size()'), fields(match, 'b').action]).toEqual([0, 0]);
  });

  it('Command: Flee spends the turn moving away as fast as it can', () => {
    const match = ordered('flee');
    expect([fields(match, 'b').pos.x > 9, fields(match, 'b').action, fields(match, 'b').movement]).toEqual([true, 0, 0]);
  });

  it('Command: Grovel leaves the target Prone with its turn over', () => {
    const match = ordered('grovel');
    expect([has(match, 'b'), fields(match, 'b').action]).toEqual([['prone'], 0]);
  });

  it('Command: Halt stops it moving or taking an action or Bonus Action', () => {
    const match = ordered('halt');
    expect([fields(match, 'b').movement, fields(match, 'b').action, fields(match, 'b').bonus]).toEqual([0, 0, 0]);
  });

  it('Compulsion sends each charmed target the way the caster says, and it saves again after', () => {
    const match = cast('compulsion', { rolls: [1, 20] });
    act(match, 'a', 'cast', { spell: 'compulsion', slot: 4, target: 'b' });
    if (offered(match, 'stopAiming').length) act(match, 'a', 'stopAiming');
    act(match, 'a', 'compelDirection', { way: 'east' });
    end(match, 'a');
    rollSaves(match);
    expect([fields(match, 'b').pos.x, has(match, 'b')]).toEqual([11, []]);
  });

  it('a confused creature has no Bonus Action or Reaction', () => {
    const match = cast('confusion', { rolls: [1, 9] });
    act(match, 'a', 'castAt', { spell: 'confusion', slot: 4, mark: 'b' });
    end(match, 'a');
    rollSaves(match);
    expect([fields(match, 'b').bonus, fields(match, 'b').reaction]).toEqual([0, 0]);
  });

  it('the d10 of Confusion decides whether it wanders, idles, lashes out or acts freely', () => {
    const turn = (rolls: number[], more: Cast = {}) => {
      const match = cast('confusion', { ...more, rolls: [1, ...rolls] });
      act(match, 'a', 'castAt', { spell: 'confusion', slot: 4, mark: 'b' });
      end(match, 'a');
      rollSaves(match);
      return match;
    };
    const wanders = turn([1, 2]);
    expect([fields(wanders, 'b').pos.x, fields(wanders, 'b').action]).toEqual([11, 0]);
    const idles = turn([4]);
    expect([fields(idles, 'b').movement, fields(idles, 'b').action]).toEqual([0, 0]);
    const lashes = turn([8, 1, 15], { b: { at: [2, 2] } });
    expect(lost(lashes, 'a')).toBeGreaterThan(0);
    const free = turn([10]);
    expect([fields(free, 'b').movement, fields(free, 'b').action]).toEqual([30, 1]);
  });

  it('Contagion poisons, deals Necrotic damage and hampers saves with the chosen ability', () => {
    const match = cast('contagion', { b: { at: [2, 2] }, rolls: [1, ...Array(11).fill(1)] });
    act(match, 'a', 'cast', { spell: 'contagion', slot: 5, target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'contagion-dex' });
    expect([lost(match, 'b'), has(match, 'b'), value(match, 'b', "boons.exists(s, 'save' in s.disadvantageOn && 'dex' in s.abilities)")]).toEqual([11, ['poisoned'], true]);
  });

  it('what would end Contagion’s poison needs a Constitution save first', () => {
    const cure = { id: 'cure', kind: 'spell', fields: { name: 'cure', level: 2, form: 'bestow', reach: 'touch', friendly: true, removes: ['poisoned'] } };
    const run = (roll: number) => {
      const match = cast('contagion', {
        b: { at: [2, 2] }, others: [{ id: 'c', side: 'blue', at: [2, 3], knows: ['cure'], fields: { castsAs: 5 } }],
        entities: [cure], rolls: [1, ...Array(11).fill(1), 1, roll],
      });
      act(match, 'a', 'cast', { spell: 'contagion', slot: 5, target: 'b' });
      act(match, 'a', 'pickOption', { choice: 'contagion-dex' });
      end(match, 'a', 'b');
      act(match, 'c', 'cast', { spell: 'cure', target: 'b' });
      return has(match, 'b');
    };
    expect([run(1), run(20)]).toEqual([['poisoned'], []]);
  });
});

describe('minds', () => {
  it('Calm Emotions suppresses the charm and fear on a creature', () => {
    const match = cast('calm-emotions', { rolls: [1] });
    inflict(match, 'b', 'frightened');
    act(match, 'a', 'castAt', { spell: 'calm-emotions', slot: 2, mark: 'b' });
    act(match, 'a', 'calmWay', { way: 'immunity' });
    expect(has(match, 'b')).toEqual([]);
  });

  it('Calm Emotions may make a hostile creature Indifferent until it is harmed', () => {
    const match = cast('calm-emotions', { b: { fields: { attitude: 'hostile' } }, rolls: [1] });
    act(match, 'a', 'castAt', { spell: 'calm-emotions', slot: 2, mark: 'b' });
    act(match, 'a', 'calmWay', { way: 'indifference' });
    expect(fields(match, 'b').attitude).toBe('indifferent');
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect(fields(match, 'b').attitude).toBe('hostile');
  });

  it('a creature charmed by Charm Monster is Friendly to the caster', () => {
    const match = cast('charm-monster', { rolls: [1] });
    act(match, 'a', 'cast', { spell: 'charm-monster', slot: 4, target: 'b' });
    expect([has(match, 'b'), fields(match, 'b').attitude]).toEqual([['charmed'], 'friendly']);
  });

  it('the end of Charm Monster gives back the attitude from before it', () => {
    const match = cast('charm-monster', { b: { fields: { attitude: 'hostile' } }, rolls: [1] });
    act(match, 'a', 'cast', { spell: 'charm-monster', slot: 4, target: 'b' });
    pass(match, 3600);
    expect(fields(match, 'b').attitude).toBe('hostile');
  });

  it('it knows it was charmed when the spell ends', () => {
    const match = cast('charm-monster', { rolls: [1] });
    act(match, 'a', 'cast', { spell: 'charm-monster', slot: 4, target: 'b' });
    pass(match, 3600);
    expect(reports(match, 'b', 'charmedBy')).toEqual([{ by: 'a' }]);
  });

  it('Befuddlement’s victim can’t cast or take the Magic action', () => {
    const match = cast('befuddlement', { b: { fields: { castsAs: 5 } }, rolls: [1, ...Array(10).fill(1)] });
    act(match, 'a', 'cast', { spell: 'befuddlement', slot: 8, target: 'b' });
    expect([lost(match, 'b'), value(match, 'b', 'muted')]).toEqual([10, true]);
  });

  it('Befuddlement lets its victim save again every 30 days', () => {
    const match = cast('befuddlement', { rolls: [1, ...Array(10).fill(1), 20] });
    act(match, 'a', 'cast', { spell: 'befuddlement', slot: 8, target: 'b' });
    pass(match, 2591999);
    expect(value(match, 'b', 'muted')).toBe(true);
    pass(match, 1);
    expect(value(match, 'b', 'muted')).toBe(false);
  });

  it('a failed save on Contact Other Plane deals 6d6 Psychic damage and Incapacitates until a Long Rest', () => {
    const match = cast('contact-other-plane', { rolls: [1, 1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'beginCast', { spell: 'contact-other-plane', slot: 5, rite: false });
    pass(match, 60);
    act(match, 'a', 'cast', { spell: 'contact-other-plane', slot: 5, target: 'a' });
    expect([lost(match, 'a'), has(match, 'a')]).toEqual([6, ['incapacitated']]);
    rule(match, 'a', 'startRest', { kind: 'long' });
    pass(match, 28800);
    expect(has(match, 'a')).not.toContain('incapacitated');
  });
});

describe('what is on a creature', () => {
  const bestowed = (spell: string, slot: number, more: Cast = {}, target = 'a') => {
    const match = cast(spell, more);
    act(match, 'a', 'cast', { spell, slot, target });
    return match;
  };

  it('Barkskin keeps Armor Class at 17 while it would be lower', () => {
    const match = bestowed('barkskin', 2);
    expect(value(match, 'a', 'armorClass')).toBe(17);
    expect(value(bestowed('barkskin', 2, { a: { fields: { statedAc: 19 } } }), 'a', 'armorClass')).toBe(19);
  });

  it('one under Beacon of Hope regains the most Hit Points any healing could', () => {
    const match = cast(['beacon-of-hope'], {
      others: [{ id: 'c', side: 'red', at: [2, 2], knows: ['mendit'], fields: { castsAs: 5 } }],
      entities: [{ id: 'mendit', kind: 'spell', fields: { name: 'mendit', level: 1, form: 'heal', reach: 'touch', dice: 2, die: 8 } }],
      a: { fields: { hp: 1 } },
    });
    act(match, 'a', 'cast', { spell: 'beacon-of-hope', slot: 3, target: 'a' });
    if (offered(match, 'stopAiming').length) act(match, 'a', 'stopAiming');
    end(match, 'a', 'b');
    act(match, 'c', 'cast', { spell: 'mendit', target: 'a' });
    expect(hp(match, 'a')).toBe(17);
  });

  it('Blur gives attackers Disadvantage, but not one with Blindsight or Truesight', () => {
    const dice = (truesight: number) => {
      const match = bestowed('blur', 2, { b: { at: [2, 2], wields: ['club'], fields: { truesight } }, rolls: [10, 1] });
      end(match, 'a');
      const before = match.log.length;
      act(match, 'b', 'attack', { target: 'a', weapon: 'club' });
      const rolled = match.log.slice(before).filter((e: any) => e.t === 'roll') as any[];
      return rolled.findIndex((e) => e.d !== 20) < 0 ? rolled.length : rolled.findIndex((e) => e.d !== 20);
    };
    expect([dice(0), dice(60)]).toEqual([2, 1]);
  });

  it('Alter Self’s gills give water to breathe and a Swim Speed equal to Speed', () => {
    const match = bestowed('alter-self', 2);
    act(match, 'a', 'pickOption', { choice: 'alter-self-aquatic' });
    expect([value(match, 'a', 'curSwim'), value(match, 'a', 'breathesWater')]).toEqual([30, true]);
  });

  it('Alter Self’s natural weapons deal 1d6 with the spellcasting ability', () => {
    const match = cast('alter-self', { b: { at: [2, 2] }, a: { fields: { ability: { str: 8, dex: 10, con: 10, int: 18, wis: 10, cha: 10 } } }, rolls: [15, 6] });
    act(match, 'a', 'cast', { spell: 'alter-self', slot: 2, target: 'a' });
    act(match, 'a', 'pickOption', { choice: 'alter-self-claws' });
    end(match, 'a', 'b');
    act(match, 'a', 'punch', { target: 'b' });
    expect(lost(match, 'b')).toBe(10);
  });

  it('Blink sends the caster to the Ethereal Plane on a 4 or higher', () => {
    const run = (face: number) => {
      const match = bestowed('blink', 3, { rolls: [face] });
      end(match, 'a');
      return fields(match, 'a').plane;
    };
    expect([run(3), run(4)]).toEqual(['material', 'ethereal']);
  });

  it('a Blinking caster returns at its next turn within 10 feet of where it left', () => {
    const match = bestowed('blink', 3, { rolls: [6] });
    end(match, 'a', 'b');
    rollSaves(match);
    const spots = offered(match, 'blinkTo').map((o) => o.to);
    expect(spots.every((p: any) => Math.max(Math.abs(p.x - 1), Math.abs(p.y - 2)) <= 2)).toBe(true);
    act(match, 'a', 'blinkTo', { to: cell(3, 2) });
    expect([fields(match, 'a').plane, fields(match, 'a').pos]).toEqual(['material', cell(3, 2)]);
  });

  it('the Mask of Arcanist’s Magic Aura has magic take a creature for another type', () => {
    const match = bestowed('arcanists-magic-aura', 2, { a: { at: [1, 2] } });
    act(match, 'a', 'maskAs', { kind: 'undead' });
    expect(value(match, 'a', 'magicType')).toBe('undead');
  });

  it('Animal Messenger takes a Tiny Beast of Challenge Rating 0 that fails its save', () => {
    const tiny = { b: { fields: { size: 'tiny', cr: '0', creatureType: 'beast' } }, rolls: [1] };
    const match = bestowed('animal-messenger', 2, tiny, 'b');
    expect(fields(match, 'b').messageFrom).toBe('a');
    expect(fields(bestowed('animal-messenger', 2, { b: { fields: { creatureType: 'beast' } }, rolls: [1] }, 'b'), 'b').messageFrom).toBe('');
  });

  it('a messenger covers 25 miles a day, 50 flying, and a late message is lost', () => {
    const sent = (flySpeed: number, miles: number, days: number) => {
      const match = bestowed('animal-messenger', 2, { b: { fields: { size: 'tiny', cr: '0', creatureType: 'beast', flySpeed } }, rolls: [1] }, 'b');
      rule(match, 'b', 'dispatch', { miles });
      for (let day = 0; day < days; day++) pass(match, 86400);
      return reports(match, 'a', 's1Message').map((r: any) => r.delivered);
    };
    expect([sent(0, 25, 1), sent(30, 50, 1), sent(0, 50, 1)]).toEqual([[true], [true], [false]]);
  });

  it('Awaken gives a Beast of Intelligence 3 or less Intelligence 10, a language and a friend', () => {
    const match = cast('awaken', { b: { at: [2, 2], side: 'red', fields: { creatureType: 'beast', speechless: true, ability: { str: 10, dex: 10, con: 10, int: 2, wis: 10, cha: 10 } } } });
    act(match, 'a', 'beginCast', { spell: 'awaken' });
    pass(match, 28800);
    act(match, 'a', 'cast', { spell: 'awaken', target: 'b' });
    expect([value(match, 'b', "curAbility['int']"), fields(match, 'b').speechless, has(match, 'b')]).toEqual([10, false, ['charmed']]);
  });
});

describe('places', () => {
  it('Antilife Shell keeps out creatures but Constructs and Undead', () => {
    const steps = (creatureType: string) => {
      const match = cast('antilife-shell', { b: { at: [4, 2], fields: { creatureType } } });
      act(match, 'a', 'cast', { spell: 'antilife-shell', slot: 5, target: 'a' });
      end(match, 'a');
      return offered(match, 'move').some((o) => o.to.x === 3 && o.to.y === 2);
    };
    const tried = (creatureType: string) => {
      const match = cast('antilife-shell', { b: { at: [4, 2], fields: { creatureType } } });
      act(match, 'a', 'cast', { spell: 'antilife-shell', slot: 5, target: 'a' });
      end(match, 'a');
      act(match, 'b', 'move', { to: cell(3, 2) });
      return fields(match, 'b').pos.x;
    };
    expect(steps('humanoid')).toBe(true);
    expect([tried('humanoid'), tried('undead')]).toEqual([4, 3]);
  });

  it('the shell ends if it is carried so that a barred creature would pass through', () => {
    const match = cast('antilife-shell', { b: { at: [5, 2] } });
    act(match, 'a', 'cast', { spell: 'antilife-shell', slot: 5, target: 'a' });
    act(match, 'a', 'move', { to: cell(2, 2) });
    expect(read(match, 'all.ongoing.size()')).toBe(1);
    act(match, 'a', 'move', { to: cell(3, 2) });
    expect(read(match, 'all.ongoing.size()')).toBe(0);
  });

  const field = (more: Cast = {}) => {
    const match = cast('antimagic-field', more);
    act(match, 'a', 'cast', { spell: 'antimagic-field', slot: 8, target: 'a' });
    return match;
  };

  it('no one casts or takes a Magic action in an Antimagic Field', () => {
    const match = field({ b: { at: [2, 2], fields: { castsAs: 5 } } });
    expect([value(match, 'a', 'muted'), value(match, 'b', 'muted')]).toEqual([true, true]);
    expect(value(field({ b: { at: [6, 2] } }), 'b', 'muted')).toBe(false);
  });

  it('magic from outside can’t target or affect what is inside the field', () => {
    const match = field({
      others: [{ id: 'c', side: 'blue', at: [10, 2], knows: ['zap'], fields: { castsAs: 5 } }],
      entities: [{ id: 'zap', kind: 'spell', fields: { name: 'zap', level: 0, form: 'save', range: 120, save: 'dex', dice: 1, die: 8 } }],
      rolls: [1, 5],
    });
    end(match, 'a', 'b');
    act(match, 'c', 'cast', { spell: 'zap', target: 'a' });
    expect(lost(match, 'a')).toBe(0);
  });

  it('magic items’ properties don’t work inside the field', () => {
    const ring = { id: 'ring', fields: { category: 'ring', rarity: 'rare', acBonus: 1 }, by: 'a' };
    const relic = { id: 'relic', fields: { category: 'wondrous', rarity: 'artifact' }, by: 'a' };
    const match = field({ items: [ring, relic] });
    const working = value(match, 'a', 'activeItems.map(i, i.id)') as string[];
    expect([working.includes('ring'), working.includes('relic')]).toEqual([false, true]);
  });

  it('ongoing spells are suppressed inside the field while their time runs', () => {
    const match = cast(['antimagic-field'], {
      others: [{ id: 'c', side: 'red', at: [2, 2], knows: ['barkskin'], fields: { castsAs: 5, noMaterial: true } }],
      also: ['barkskin'], b: { at: [12, 2] },
    });
    end(match, 'a', 'b');
    act(match, 'c', 'cast', { spell: 'barkskin', slot: 2, target: 'c' });
    end(match, 'c');
    act(match, 'a', 'cast', { spell: 'antimagic-field', slot: 8, target: 'a' });
    const left = () => read(match, "all.ongoing.filter(w, w.spell.id == 'barkskin').first().left");
    expect(value(match, 'c', 'armorClass')).toBe(10);
    const before = left() as number;
    pass(match, 60);
    expect(left()).toBe(before - 60);
    act(match, 'a', 'dismiss');
    expect(value(match, 'c', 'armorClass')).toBe(17);
  });

  it('dispelling does not end the field, and one field leaves another be', () => {
    const match = field({
      reg: referee, b: { at: [2, 2], fields: { castsAs: 17, noMaterial: true } },
      links: [{ rel: 'knows', from: 'b', to: 'antimagic-field' }],
    });
    rule(match, 'a', 'testDispel', {});
    expect(read(match, 'all.ongoing.size()')).toBe(1);
    end(match, 'a');
    // The other is in the field, and can't cast its own there.
    expect(offered(match, 'cast')).toEqual([]);
  });

  it('allies in an Aura of Life can’t have their Hit Point maximum reduced', () => {
    const match = cast('aura-of-life', { others: [{ id: 'c', side: 'red', at: [2, 2] }] });
    act(match, 'a', 'cast', { spell: 'aura-of-life', slot: 4, target: 'a' });
    expect([value(match, 'c', 'drainProof'), value(match, 'b', 'drainProof'), value(match, 'c', "resisting['necrotic']")]).toEqual([true, true, true].map((v, i) => i !== 1));
  });

  it('an ally at 0 Hit Points that starts its turn in the Aura of Life regains 1', () => {
    const match = cast('aura-of-life', { others: [{ id: 'c', side: 'red', at: [2, 2], fields: { hp: 0, fallsAtZero: true } }] });
    act(match, 'a', 'cast', { spell: 'aura-of-life', slot: 4, target: 'a' });
    end(match, 'a', 'b');
    expect(hp(match, 'c')).toBe(1);
  });

  it('Blade Barrier’s wall gives Three-Quarters Cover, and harms what is in it', () => {
    const shot = (walled: boolean) => {
      // 9 + 4 hits Armor Class 10, and not 15.
      const match = cast('blade-barrier', { b: { at: [9, 2], wields: ['bow'] }, rolls: [9, 1] });
      if (walled) {
        act(match, 'a', 'castWall', { spell: 'blade-barrier', slot: 6, at: cell(5, 2), up: 0 });
        act(match, 'a', 'runWall', { run: 'south' });
      }
      end(match, 'a');
      act(match, 'b', 'attack', { target: 'a', weapon: 'bow' });
      return (match.log.find((e: any) => e.t === 'signal' && e.name === 'attack.rolled') as any).args.hit;
    };
    expect([shot(false), shot(true)]).toEqual([true, false]);
    const inside = cast('blade-barrier', { b: { at: [5, 2] }, rolls: [2, 2, 2, 2, 2, 2, 1] });
    act(inside, 'a', 'castWall', { spell: 'blade-barrier', slot: 6, at: cell(5, 2), up: 0 });
    act(inside, 'a', 'runWall', { run: 'south' });
    expect(lost(inside, 'b')).toBe(12);
  });

  it('a creature named for Antipathy saves as it comes within 120 feet, and then flees or is drawn', () => {
    const made = (way: 'antipathy' | 'sympathy', roll: number) => {
      const match = cast('antipathy-sympathy', { b: { at: [5, 2], fields: { creatureType: 'dragon' } }, rolls: [roll] });
      act(match, 'a', 'beginCast', { spell: 'antipathy-sympathy' });
      pass(match, 3600);
      act(match, 'a', 'cast', { spell: 'antipathy-sympathy', target: 'a' });
      act(match, 'a', 'pickOption', { choice: way });
      act(match, 'a', 'nameKind', { kind: 'dragon' });
      return match;
    };
    expect([has(made('antipathy', 1), 'b'), has(made('sympathy', 1), 'b'), has(made('sympathy', 20), 'b')]).toEqual([['frightened'], ['charmed'], []]);
  });

  const drawn = (rolls: number[], at: [number, number] = [2, 2]) => {
    const match = cast('antipathy-sympathy', { reg: referee, b: { at, fields: { creatureType: 'dragon' } }, rolls: [1, ...rolls], space: { width: 40, height: 5, levels: 2 } });
    act(match, 'a', 'beginCast', { spell: 'antipathy-sympathy' });
    pass(match, 3600);
    act(match, 'a', 'cast', { spell: 'antipathy-sympathy', target: 'a' });
    act(match, 'a', 'pickOption', { choice: 'sympathy' });
    act(match, 'a', 'nameKind', { kind: 'dragon' });
    return match;
  };

  it('one drawn within 5 feet can’t willingly move away', () => {
    const match = drawn([]);
    end(match, 'a');
    act(match, 'b', 'move', { to: cell(3, 2) });
    expect(fields(match, 'b').pos.x).toBe(2);
  });

  it('harm from the target lets the one drawn save again', () => {
    const match = drawn([20]);
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect(has(match, 'b')).toEqual(['charmed']);
  });

  it('ending a turn over 120 feet away allows a save that ends it', () => {
    const match = drawn([20], [5, 2]);
    rule(match, 'b', 'testCarry', { to: cell(39, 2) });
    end(match, 'a', 'b');
    expect(has(match, 'b')).toEqual([]);
  });

  it('a success makes the creature proof against it for a minute', () => {
    const match = cast('antipathy-sympathy', { b: { fields: { creatureType: 'dragon' } }, rolls: [20, 1] });
    act(match, 'a', 'beginCast', { spell: 'antipathy-sympathy' });
    pass(match, 3600);
    act(match, 'a', 'cast', { spell: 'antipathy-sympathy', target: 'a' });
    act(match, 'a', 'pickOption', { choice: 'antipathy' });
    act(match, 'a', 'nameKind', { kind: 'dragon' });
    end(match, 'a', 'b');
    expect(has(match, 'b')).toEqual([]);
    pass(match, 60);
    end(match, 'a');
    expect(has(match, 'b')).toEqual(['frightened']);
  });

  it('a creature of another plane banished for the full minute does not return', () => {
    const gone = (creatureType: string) => {
      const match = cast('banishment', { b: { fields: { creatureType } }, rolls: [1] });
      act(match, 'a', 'cast', { spell: 'banishment', slot: 4, target: 'b' });
      if (offered(match, 'stopAiming').length) act(match, 'a', 'stopAiming');
      pass(match, 60);
      return fields(match, 'b').plane;
    };
    expect([gone('fiend'), gone('humanoid')]).toEqual(['away', 'material']);
  });

  it('a Contingency stores a spell of level 5 or lower that targets its caster, spending both slots', () => {
    const match = cast(['contingency', 'blur'], {});
    act(match, 'a', 'beginCast', { spell: 'contingency', slot: 6 });
    pass(match, 600);
    act(match, 'a', 'cast', { spell: 'contingency', target: 'a' });
    act(match, 'a', 'storeSpellFor', { spell: 'blur' });
    expect([fields(match, 'a').contingent, value(match, 'a', 'armorClass'), value(match, 'a', 'slotsLeft[2]'), value(match, 'a', 'slotsLeft[6]')]).toEqual(['blur', 10, 2, 0]);
  });

  const stored = () => {
    const match = cast(['contingency', 'blur'], { reg: referee });
    act(match, 'a', 'beginCast', { spell: 'contingency', slot: 6 });
    pass(match, 600);
    act(match, 'a', 'cast', { spell: 'contingency', target: 'a' });
    act(match, 'a', 'storeSpellFor', { spell: 'blur' });
    return match;
  };

  it('the stored spell takes effect on the caster at the trigger, and the Contingency ends', () => {
    const match = stored();
    rule(match, 'a', 'triggerContingency', {});
    expect([value(match, 'a', 'boons.map(s, s.id)'), fields(match, 'a').contingent, read(match, "all.ongoing.map(w, w.spell.id)")]).toEqual([['blur'], '', ['blur']]);
  });

  it('a Contingency ends when its statuette is not on the caster', () => {
    const match = stored();
    rule(match, 'a', 'testTake', {});
    end(match, 'a', 'b');
    expect([fields(match, 'a').contingent, read(match, 'all.ongoing.size()')]).toEqual(['', 0]);
  });
});

describe('conjured things', () => {
  const conjured = (spell: string, slot: number, more: Cast = {}, at: { x: number; y: number; z: number } | null = null) => {
    const match = cast(spell, more);
    act(match, 'a', 'castAt', { spell, slot, mark: 'b', ...(at ? { at } : {}) });
    return match;
  };

  it('the caster has Advantage on Strength saves within 5 feet of its pack', () => {
    const trip = { id: 'trip', kind: 'spell', fields: { name: 'trip', level: 0, form: 'save', range: 60, save: 'str', dice: 1, die: 4 } };
    const dice = (at: [number, number]) => {
      const match = cast('conjure-animals', { b: { knows: ['trip'], fields: { castsAs: 1 } }, entities: [trip], a: { at }, rolls: [1, 10, 10] });
      act(match, 'a', 'castAt', { spell: 'conjure-animals', slot: 3, mark: 'a' });
      end(match, 'a');
      const before = match.log.length;
      act(match, 'b', 'cast', { spell: 'trip', target: 'a' });
      const rolled = match.log.slice(before).filter((e: any) => e.t === 'roll') as any[];
      return rolled.filter((e) => e.d === 20).length;
    };
    expect(dice([1, 2])).toBeGreaterThan(1);
  });

  it('a creature may be forced to save as the pack moves to it, ends a turn by it or enters', () => {
    const match = conjured('conjure-animals', 3, { rolls: [5, 5, 5, 1] });
    end(match, 'a', 'b');
    expect(lost(match, 'b')).toBe(15);
  });

  it('a Conjure Celestial pillar heals or sears each creature in it, as the caster chooses', () => {
    const match = conjured('conjure-celestial', 7, { b: { fields: { hp: 5 } }, rolls: [1, 1, 1, 1] });
    act(match, 'a', 'nameKind', { kind: 'healing' });
    expect(hp(match, 'b')).toBe(5 + 4);
    const seared = conjured('conjure-celestial', 7, { also: ['conjure-celestial-light'], rolls: [2, 2, 2, 2, 2, 2, 1] });
    act(seared, 'a', 'nameKind', { kind: 'searing' });
    expect(lost(seared, 'b')).toBe(12);
  });

  it('a Conjure Elemental spirit that holds no one may Restrain a creature by it', () => {
    const match = conjured('conjure-elemental', 5, { rolls: [1, ...Array(8).fill(1)] });
    act(match, 'a', 'pickType', { kind: 'fire' });
    end(match, 'a');
    act(match, 'a', 'include', { take: true });
    expect([lost(match, 'b'), has(match, 'b')]).toEqual([8, ['restrained']]);
  });

  it('what the spirit holds saves each turn, taking damage on a failure and freed on a success', () => {
    const match = conjured('conjure-elemental', 5, { rolls: [1, ...Array(8).fill(1), 1, 1, 2, 2, 2, 2, 20, 20] });
    act(match, 'a', 'pickType', { kind: 'cold' });
    end(match, 'a');
    act(match, 'a', 'include', { take: true });
    end(match, 'b', 'a');
    rollSaves(match);
    expect([lost(match, 'b'), has(match, 'b')]).toEqual([16, ['restrained']]);
    end(match, 'b', 'a');
    rollSaves(match);
    expect(has(match, 'b')).toEqual([]);
  });

  it('the Conjure Fey spirit’s hit frightens until the caster’s next turn', () => {
    const match = conjured('conjure-fey', 6, { rolls: [15, 2, 2, 2] });
    act(match, 'a', 'feyStrike', { target: 'b' });
    expect([lost(match, 'b') > 0, has(match, 'b')]).toEqual([true, ['frightened']]);
    end(match, 'a', 'b');
    rollSaves(match);
    expect(has(match, 'b')).toEqual([]);
  });

  it('a Bonus Action teleports the Fey spirit and it attacks again', () => {
    const match = conjured('conjure-fey', 6, { others: [{ id: 'c', side: 'blue', at: [9, 2] }], rolls: [1, 15, 2, 2, 2] });
    act(match, 'a', 'feyStrike', { target: 'b' });
    end(match, 'a', 'b', 'c');
    act(match, 'a', 'feySpiritStep', { target: 'c' });
    expect([lost(match, 'c') > 0, fields(match, 'a').bonus]).toEqual([true, 0]);
  });

  it('a Conjure Woodland Beings aura hurts only the creature whose turn ends in it', () => {
    const match = cast('conjure-woodland-beings', { b: { at: [3, 2] }, others: [{ id: 'c', side: 'blue', at: [2, 3] }], rolls: [1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'conjure-woodland-beings', slot: 4, target: 'a' });
    end(match, 'a');
    act(match, 'b', 'endTurn', {});
    while (match.advance()!.options.some((o) => o.intent === 'include')) act(match, 'a', 'include', { take: true });
    expect([lost(match, 'b') > 0, lost(match, 'c')]).toEqual([true, 0]);
  });

  it('the caster of Conjure Woodland Beings can Disengage as a Bonus Action', () => {
    const match = cast('conjure-woodland-beings', {});
    act(match, 'a', 'cast', { spell: 'conjure-woodland-beings', slot: 4, target: 'a' });
    end(match, 'a', 'b');
    act(match, 'a', 'beingsDisengage', {});
    expect([fields(match, 'a').disengaged, fields(match, 'a').bonus]).toEqual([true, 0]);
  });

  const handed = (deed: string, rolls: number[], more: Cast = {}, to = cell(4, 2)) => {
    const match = cast('arcane-hand', { ...more, rolls });
    act(match, 'a', 'cast', { spell: 'arcane-hand', slot: 5, target: 'a' });
    act(match, 'a', 'handBegin', { to, deed, target: deed === 'interposing' ? 'a' : 'b' });
    return match;
  };

  it('the Arcane Hand has AC 20 and its caster’s Hit Point maximum and takes no space', () => {
    const match = handed('fist', [1], {}, cell(5, 2));
    const made = read(match, "all.thing.filter(t, t.handOf != '').map(t, [t.armorClass, t.hp])") as number[][];
    expect(made[0]).toEqual([20, value(match, 'a', 'hpMax')]);
    // It is where the creature it struck stands.
    expect([read(match, "all.thing.filter(t, t.handOf != '').first().lies[0]"), fields(match, 'b').pos]).toEqual([cell(5, 2), cell(5, 2)]);
  });

  it('Clenched Fist is a melee spell attack dealing 5d8 Force damage', () => {
    const match = handed('fist', [15, 2, 2, 2, 2, 2]);
    expect(lost(match, 'b')).toBe(10);
  });

  it('Forceful Hand pushes a creature that fails a Strength save and moves along', () => {
    const match = handed('forceful', [1]);
    expect(fields(match, 'b').pos.x).toBeGreaterThan(5);
    expect(read(match, "all.thing.filter(t, t.handOf != '').first().lies[0].x")).toBe(fields(match, 'b').pos.x);
  });

  it('Grasping Hand grapples with the spell save DC to escape', () => {
    const match = handed('grasping', [1]);
    expect([has(match, 'b'), read(match, "all.effect.filter(e, e.s1Tag == 'grasped').first().escapeDc")]).toEqual([['grappled'], value(match, 'a', 'spellDc')]);
  });

  it('a Bonus Action has the hand crush what it grapples', () => {
    const match = handed('grasping', [1, 2, 2, 2, 2]);
    end(match, 'a', 'b');
    const before = hp(match, 'b');
    act(match, 'a', 'handAct', { to: cell(4, 2), deed: 'crush', target: 'b' });
    expect(before - hp(match, 'b')).toBe(8 + (value(match, 'a', 'castingModifier') as number));
  });

  it('an Interposing Hand gives the caster Half Cover from what passes through its space', () => {
    // 7 + 4 hits Armor Class 10, and not 12.
    const match = handed('interposing', [7, 1, 20], { b: { at: [5, 2], wields: ['bow'] } }, cell(2, 2));
    end(match, 'a');
    act(match, 'b', 'attack', { target: 'a', weapon: 'bow' });
    expect((match.log.find((e: any) => e.t === 'signal' && e.name === 'attack.rolled') as any).args.hit).toBe(false);
  });

  // A creature stands between the caster and the target, and not between the hand and the target.
  const between = { id: 'c', side: 'blue', at: [3, 2] as [number, number] };

  it('the Arcane Hand’s attack measures cover from the hand', () => {
    const match = cast('arcane-hand', { others: [between], rolls: [9, 2, 2, 2, 2, 2] });
    act(match, 'a', 'cast', { spell: 'arcane-hand', slot: 5, target: 'a' });
    // 9 + 2 hits Armor Class 10, and not the 12 of Half Cover.
    expect(value(match, 'a', 'spellAttack')).toBe(2);
    act(match, 'a', 'handBegin', { to: cell(5, 1), deed: 'fist', target: 'b' });
    expect(lost(match, 'b')).toBe(10);
  });

  it('and has the Advantage of being beside a Prone target', () => {
    const match = cast('arcane-hand', { rolls: [1, 15, 2, 2, 2, 2, 2] });
    act(match, 'a', 'cast', { spell: 'arcane-hand', slot: 5, target: 'a' });
    inflict(match, 'b', 'prone');
    act(match, 'a', 'handBegin', { to: cell(5, 1), deed: 'fist', target: 'b' });
    expect(lost(match, 'b')).toBe(10);
  });

  it('the Fey spirit’s attack measures reach and cover from the spirit', () => {
    const match = conjured('conjure-fey', 6, { rolls: [1, 15, 2, 2, 2] });
    inflict(match, 'b', 'prone');
    act(match, 'a', 'feyStrike', { target: 'b' });
    expect(lost(match, 'b')).toBeGreaterThan(0);
  });

  it('a creature a spell brought winks out in an Antimagic Field, and comes back when the field is gone', () => {
    const match = cast(['animate-objects', 'antimagic-field'], {
      entities: [crate('small', 'small', 9)],
      others: [{ id: 'c', side: 'red', at: [10, 1], knows: ['antimagic-field'], fields: { castsAs: 17, noMaterial: true } }],
      items: [{ id: 'c-component', fields: { componentFor: 'antimagic-field' }, by: 'c' }],
      a: { fields: { ability: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 }, castingAbility: 'int' } },
    });
    act(match, 'a', 'cast', { spell: 'animate-objects', slot: 5, target: 'a' });
    act(match, 'a', 'pickThing', { thing: 'small' });
    const beast = Object.keys(match.state.entities).find((id) => (match.state.entities[id].fields as any).animatedFrom === 'small')!;
    end(match, 'a', 'a', 'b');
    act(match, 'c', 'cast', { spell: 'antimagic-field', slot: 8, target: 'c' });
    expect([fields(match, beast).plane, value(match, beast, 'able')]).toEqual(['away', false]);
    act(match, 'c', 'dismiss');
    expect([fields(match, beast).plane, value(match, beast, 'able')]).toEqual(['material', true]);
  });

  it('the hand’s space is Difficult Terrain for the caster’s enemies', () => {
    const match = handed('interposing', [], { b: { at: [5, 2] } }, cell(4, 2));
    end(match, 'a');
    act(match, 'b', 'move', { to: cell(4, 2) });
    expect(fields(match, 'b').movement).toBe(20);
  });

  const crate = (id: string, size: string, x: number) => ({ id, kind: 'thing', fields: { name: id, material: 'wood', size, lies: [[x, 1, 0]] } });
  const animated = (things: Record<string, unknown>[], picks: string[], more: Cast = {}) => {
    const match = cast('animate-objects', {
      entities: things, ...more,
      a: { fields: { ability: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 }, castingAbility: 'int' } },
    });
    act(match, 'a', 'cast', { spell: 'animate-objects', slot: 5, target: 'a' });
    for (const thing of picks) act(match, 'a', 'pickThing', { thing });
    return match;
  };

  it('animates unworn objects up to the spellcasting modifier in number, a Large one counting two', () => {
    const match = animated([crate('big', 'large', 8), crate('small', 'small', 9), crate('spare', 'small', 10)], ['big', 'small']);
    expect([read(match, "all.creature.filter(c, c.animatedFrom != '').map(c, c.animatedFrom)"), read(match, "all.creature.filter(c, c.animatedFrom != '').map(c, c.hp)")]).toEqual([['big', 'small'], [20, 10]]);
    expect(offered(match, 'pickThing')).toEqual([]);
  });

  it('an animated object at 0 Hit Points is an object again, which takes the damage left over', () => {
    const match = animated([crate('small', 'small', 9)], ['small']);
    const beast = Object.keys(match.state.entities).find((id) => (match.state.entities[id].fields as any).animatedFrom === 'small')!;
    rule(match, beast, 'hurt', { amount: 13, damageType: 'bludgeoning' });
    expect([read(match, "all.thing.filter(t, !t.held).map(t, t.id)"), read(match, "all.thing.filter(t, t.id == 'small').map(t, t.hp)")]).toEqual([['small'], [7]]);
  });
});

describe('away from a fight', () => {
  const thing = (id: string, at: number[], more: Record<string, unknown> = {}) => ({ id, kind: 'thing', fields: { name: id, material: 'wood', size: 'medium', lies: [at], ...more } });
  const later = (spell: string, slot: number, seconds: number, more: Cast = {}, rite = false) => {
    const match = cast(spell, { reg: referee, ...more });
    act(match, 'a', 'beginCast', rite ? { spell, slot, rite: false } : { spell, slot });
    pass(match, seconds);
    return match;
  };

  /** `a` wards the place the enemy `b` stands in, and `b` steps out and in again. */
  const alarmed = (way: 'audible' | 'mental', seconds = 60) => {
    const match = later('alarm', 1, seconds, { b: { at: [9, 2] }, others: [{ id: 'c', side: 'blue', at: [30, 2] }], space: { width: 40, height: 5, levels: 2 } }, true);
    act(match, 'a', 'castAt', { spell: 'alarm', slot: 1, mark: 'b' });
    act(match, 'a', 'pickOption', { choice: `alarm-${way}` });
    while (offered(match, 'include').length) act(match, 'a', 'include', { take: true });
    end(match, 'a');
    return match;
  };
  const enter = (match: Match) => {
    rule(match, 'b', 'testCarry', { to: cell(20, 2) });
    rule(match, 'b', 'testEnter', { to: cell(9, 2) });
  };
  const told = (match: Match) => ['a', 'b', 'c'].map((id) => reports(match, id, 'alerted').length);

  it('Alarm alerts when an undesignated creature enters its Cube of up to 20 feet', () => {
    const match = alarmed('mental');
    expect([read(match, 'all.ongoing.map(w, [w.spell.shape == \'cube\', w.spell.size == 20])'), told(match)]).toEqual([[[true, true]], [0, 0, 0]]);
    enter(match);
    expect(told(match)[0]).toBe(1);
  });

  it('an audible Alarm rings for those within 60 feet', () => {
    const match = alarmed('audible');
    enter(match);
    expect(told(match)).toEqual([1, 1, 0]);
  });

  it('a mental Alarm alerts its caster within a mile and wakes them', () => {
    const match = alarmed('mental');
    rule(match, 'a', 'testSleep', {});
    expect(has(match, 'a')).toContain('unconscious');
    enter(match);
    expect([told(match), has(match, 'a').includes('unconscious')]).toEqual([[1, 0, 0], false]);
  });

  it('the Arcane Eye sees from where it is and a Bonus Action moves it through bars but not walls', () => {
    const space = { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' }, B: { terrain: 'bars' } }, rows: [['......W.....', '......B.....', '......W.....', '......W.....', '......W.....']] };
    const match = cast('arcane-eye', { space, b: { at: [4, 1] }, others: [{ id: 'c', side: 'blue', at: [8, 1] }] });
    act(match, 'a', 'castAt', { spell: 'arcane-eye', slot: 4, mark: 'b' });
    end(match, 'a', 'b', 'c');
    choose(match, 'a', 'moveEye');
    const spots = offered(match, 'placeAt').map((o) => o.at as { x: number; y: number });
    expect([spots.some((p) => p.x === 7 && p.y === 1), spots.some((p) => p.x === 6 && p.y === 3)]).toEqual([true, false]);
    placeAt(match, 'a', cell(7, 1));
    match.advance();
    expect([fields(match, 'a').sensors, fields(match, 'a').bonus]).toEqual([[cell(7, 1)], 0]);
  });

  it('the Arcane Eye strikes nobody, and is not there to move once it has ended', () => {
    const match = cast('arcane-eye', { b: { at: [4, 1] } });
    act(match, 'a', 'castAt', { spell: 'arcane-eye', slot: 4, mark: 'b' });
    end(match, 'a', 'b');
    const eye = () => match.advance()!.options.map((o) => o.intent).filter((i) => ['moveEye', 'feySpiritStep'].includes(i));
    expect([...new Set(eye())]).toEqual(['moveEye']);
    act(match, 'a', 'dismiss');
    expect(eye()).toEqual([]);
  });

  it('Animate Dead raises a Skeleton from bones or a Zombie from a corpse under the caster’s control', () => {
    const match = later('animate-dead', 3, 60, { also: ['skeleton-stats', 'zombie-stats'] });
    act(match, 'a', 'castSummon', { spell: 'animate-dead', variant: 'zombie-stats', to: cell(2, 1) });
    expect([read(match, "all.creature.filter(c, c.statBlock.size() > 0).map(c, c.statBlock[0].name)"), read(match, "all.creature.filter(c, c.statBlock.size() > 0).map(c, c.side)")]).toEqual([['Zombie'], ['red']]);
  });

  it('Blight withers a nonmagical plant that is not a creature', () => {
    const match = cast('blight', { reg: referee, entities: [thing('shrub', [3, 2, 0], { plant: true }), thing('crate', [3, 3, 0])] });
    rule(match, 'a', 'witherPlant', { spell: 'blight', via: '', slot: 4, pool: 'slot', thing: 'shrub' });
    expect(read(match, 'all.thing.map(t, t.id)')).toContain('crate');
    expect(read(match, 'all.thing.map(t, t.id)')).not.toContain('shrub');
  });

  it('the Arcane Eye sees in Darkness no farther than 30 feet', () => {
    const dark = { legend: { '.': { terrain: 'open', light: 'dark' } }, rows: [Array(5).fill('.'.repeat(45))] };
    const match = cast('arcane-eye', { reg: referee, b: { at: [4, 2] }, space: dark });
    act(match, 'a', 'castAt', { spell: 'arcane-eye', slot: 4, mark: 'b' });
    const seen = () => read(match, "sees(all.creature.filter(c, c.id == 'a').first(), all.creature.filter(c, c.id == 'b').first())");
    expect(seen()).toBe(true);
    rule(match, 'b', 'testCarry', { to: cell(39, 2) });
    expect(seen()).toBe(false);
  });

  it('Arcane Lock holds an object shut against all but those it lets through', () => {
    const match = cast('arcane-lock', { reg: referee, entities: [thing('door', [2, 2, 0])] });
    act(match, 'a', 'cast', { spell: 'arcane-lock', slot: 2, target: 'a' });
    act(match, 'a', 'pickThing', { thing: 'door' });
    expect(read(match, "all.thing.filter(t, t.arcaneLocked).map(t, t.opensFor)")).toEqual([['a']]);
  });

  const chest = (by: string, more: Record<string, unknown> = {}) => ({ id: 'chest', fields: { category: 'wondrous', rarity: 'common', holdsWeight: 30, ...more }, by });
  const coin = { id: 'coin', fields: { category: 'wondrous', rarity: 'common' }, by: 'a' };
  const inside = (match: Match) => read(match, "all.item.filter(i, i.id == 'chest').first().contains.map(i, i.id)");

  it('Arcane Lock locks a container its caster holds', () => {
    const match = cast('arcane-lock', { reg: referee, items: [chest('a')] });
    act(match, 'a', 'cast', { spell: 'arcane-lock', slot: 2, target: 'a' });
    act(match, 'a', 'pickThing', { thing: 'chest' });
    expect(read(match, "all.item.filter(i, i.arcaneLocked).map(i, i.opensFor)")).toEqual([['a']]);
  });

  it('nothing goes into or out of a locked container for one it does not let through', () => {
    const through = (opensFor: string[]) => {
      const match = cast('arcane-lock', { reg: referee, items: [chest('a', { arcaneLocked: true, opensFor }), coin] });
      rule(match, 'a', 'stash', { item: 'coin', container: 'chest' });
      return { match, holds: inside(match) };
    };
    expect(through(['b']).holds).toEqual([]);
    const { match, holds } = through(['a']);
    expect(holds).toEqual(['coin']);
    rule(match, 'a', 'retrieve', { item: 'coin' });
    expect(inside(match)).toEqual([]);
  });

  it('a password spoken within 5 feet unlocks it for a minute', () => {
    const match = cast('arcane-lock', { reg: referee, entities: [thing('door', [2, 2, 0])] });
    act(match, 'a', 'cast', { spell: 'arcane-lock', slot: 2, target: 'a' });
    act(match, 'a', 'pickThing', { thing: 'door' });
    const shut = () => read(match, "all.thing.filter(t, t.id == 'door').first().arcaneLocked");
    rule(match, 'a', 'lockPassword', { thing: 'door', word: 'mellon' });
    rule(match, 'a', 'speakPassword', { thing: 'door', word: 'mellon' });
    expect(shut()).toBe(false);
    pass(match, 60);
    expect(shut()).toBe(true);
  });

  const projected = () => {
    const match = later('astral-projection', 9, 3600, { b: { at: [12, 2] }, others: [{ id: 'c', side: 'red', at: [2, 2] }] });
    act(match, 'a', 'cast', { spell: 'astral-projection', slot: 9, target: 'c' });
    if (offered(match, 'stopAiming').length) act(match, 'a', 'stopAiming');
    const body = Object.keys(match.state.entities).find((id) => (match.state.entities[id].fields as any).bodyOf === 'c')!;
    return { match, body };
  };

  it('takes nobody that is bound to its plane, as by Dimensional Shackles', () => {
    const match = later('astral-projection', 9, 3600, {
      b: { at: [12, 2] }, others: [{ id: 'c', side: 'red', at: [2, 2] }],
      entities: [{ id: 'tie', kind: 'effect', fields: { source: 'a', bond: true, bindsPlanes: true } }], links: [{ rel: 'affects', from: 'tie', to: 'c' }],
    });
    act(match, 'a', 'cast', { spell: 'astral-projection', slot: 9, target: 'c' });
    if (offered(match, 'stopAiming').length) act(match, 'a', 'stopAiming');
    expect([fields(match, 'c').plane, Object.values(match.state.entities).some((e) => (e.fields as any).bodyOf === 'c')]).toEqual(['material', false]);
  });

  it('the body stays behind Unconscious while the astral form travels', () => {
    const { match, body } = projected();
    expect([fields(match, 'c').plane, value(match, body, 'unconscious'), fields(match, body).pos]).toEqual(['away', true, cell(2, 2)]);
  });

  it('leaving the Astral Plane moves body and possessions to the new place', () => {
    const { match, body } = projected();
    rule(match, 'c', 'leaveAstral', { to: cell(8, 2) });
    expect([fields(match, 'c').plane, fields(match, 'c').pos, fields(match, body).defeated]).toEqual(['material', cell(8, 2), true]);
  });

  it('harm to the body or the astral form leaves the other unhurt', () => {
    const { match, body } = projected();
    rule(match, 'c', 'hurt', { amount: 5, damageType: 'fire' });
    expect([lost(match, 'c'), lost(match, body)]).toEqual([5, 0]);
  });

  it('at 0 Hit Points in body or astral form the spell ends for that target', () => {
    const { match, body } = projected();
    rule(match, 'c', 'hurt', { amount: 22, damageType: 'fire' });
    expect([fields(match, 'c').plane, hp(match, 'c'), fields(match, body).defeated]).toEqual(['material', 22, true]);
    const other = projected();
    rule(other.match, other.body, 'hurt', { amount: 22, damageType: 'fire' });
    expect([fields(other.match, 'c').plane, hp(other.match, 'c')]).toEqual(['material', 0]);
  });

  it('a Magic action ends the projection and returns all to their bodies', () => {
    const { match, body } = projected();
    rule(match, 'a', 'testReady', {});
    act(match, 'a', 'endProjection', {});
    expect([fields(match, 'c').plane, fields(match, body).defeated, fields(match, 'a').action]).toEqual(['material', true, 0]);
  });

  it('a clone grows 120 days and takes the soul of one who dies', () => {
    const match = later('clone', 8, 3600, { a: { wields: ['club'] } });
    act(match, 'a', 'cast', { spell: 'clone', slot: 8, target: 'a' });
    pass(match, 10367999);
    expect(fields(match, 'a').cloneReady).toBe(1);
    pass(match, 1);
    rule(match, 'a', 'hurt', { amount: 500, damageType: 'fire' });
    expect(fields(match, 'a').dead).toBe(true);
    act(match, 'a', 'comeBack', {});
    expect([fields(match, 'a').dead, lost(match, 'a'), value(match, 'a', 'wields.size()')]).toEqual([false, 0, 0]);
  });

  const scry = () => {
    const match = later('clairvoyance', 3, 600, {});
    act(match, 'a', 'castAt', { spell: 'clairvoyance', slot: 3, mark: 'b' });
    return match;
  };

  it('an invisible sensor sits within a mile for its caster to see from', () => {
    expect([(value(scry(), 'a', 'sensors') as unknown[]).length, content.entries.get('clairvoyance')!.fields.range]).toEqual([1, 5280]);
  });

  it('a Bonus Action switches the sensor between seeing and hearing', () => {
    const match = scry();
    end(match, 'a', 'b');
    act(match, 'a', 'switchSense', {});
    expect(value(match, 'a', 'sensors')).toEqual([]);
    end(match, 'a', 'b');
    act(match, 'a', 'switchSense', {});
    expect((value(match, 'a', 'sensors') as unknown[]).length).toBe(1);
  });

  it('one that sees the invisible sees the sensor as a luminous orb', () => {
    const match = later('clairvoyance', 3, 600, { b: { fields: { truesight: 60 } } });
    act(match, 'a', 'castAt', { spell: 'clairvoyance', slot: 3, mark: 'b' });
    end(match, 'a');
    expect(reports(match, 'b', 'sensorOrb').length).toBeGreaterThan(0);
  });

  it('Commune with Nature reaches 3 miles outdoors, 300 feet underground and nowhere amid construction', () => {
    const match = cast('commune-with-nature', { reg: referee });
    for (const setting of ['outdoors', 'underground', 'construction']) rule(match, 'a', 'natureSpeaks', { setting });
    expect(reports(match, 'a', 'natureReach').map((r: any) => r.feet)).toEqual([15840, 300, 0]);
  });

  it('a Continual Flame sheds light, burns nothing and can be covered but not quenched', () => {
    const match = cast('continual-flame', { entities: [thing('torch', [2, 2, 0], { flammable: true })] });
    act(match, 'a', 'cast', { spell: 'continual-flame', slot: 2, target: 'a' });
    act(match, 'a', 'pickThing', { thing: 'torch' });
    const lit = () => read(match, 'all.glow.map(g, g.reach)');
    expect([lit(), read(match, "all.thing.filter(t, t.burning).size()")]).toEqual([[40], 0]);
    rule(match, 'a', 'coverFlame', { thing: 'torch', shut: true });
    expect(lit()).toEqual([]);
    rule(match, 'a', 'coverFlame', { thing: 'torch', shut: false });
    expect(lit()).toEqual([40]);
  });

  const pool = { legend: { '.': { terrain: 'open' }, '~': { terrain: 'water' } }, rows: [['~~~~~~~~~~~~', '~~~~~~~~~~~~', '~~~~~~~~~~~~'], ['............', '............', '............']] };
  const water = (effect: string, more: Cast = {}) => {
    const match = cast('control-water', { reg: referee, space: pool, a: { at: [1, 1, 0] }, b: { at: [5, 1, 0] }, ...more });
    act(match, 'a', 'castAt', { spell: 'control-water', slot: 4, mark: 'b' });
    act(match, 'a', 'pickOption', { choice: `control-water-${effect}` });
    return match;
  };
  const wet = (match: Match, z: number) => read(match, `cellAt(cell(5, 1, ${z})).terrain`);

  it('Flood raises standing water by up to 20 feet', () => {
    const match = water('flood');
    expect(wet(match, 1)).toBe('water');
    act(match, 'a', 'dismiss');
    expect(wet(match, 1)).toBe('open');
  });

  it('puts back what one effect did to the water before it does another', () => {
    const match = water('flood');
    end(match, 'a', 'b');
    act(match, 'a', 'switchOption', { option: 'control-water-part' });
    expect([wet(match, 1), wet(match, 0)]).toEqual(['open', 'open']);
  });

  it('a Flood ends once, though its caster falls as the water goes and loses Concentration', () => {
    const match = water('flood', { space: { ...pool, rows: [...pool.rows, ...Array(6).fill(pool.rows[1])] }, rolls: Array(20).fill(1) });
    rule(match, 'a', 'testPerch', { at: cell(6, 1, 4) });
    act(match, 'a', 'dismiss');
    act(match, 'a', 'holdReaction');
    expect([lost(match, 'a'), read(match, 'all.ongoing.size()'), read(match, 'game.ongoings')]).toEqual([2, 0, 0]);
    expect(match.log.filter((e: any) => e.t === 'signal' && e.name === 'spell.ended')).toHaveLength(1);
  });

  it('a flood’s wave capsizes a vehicle on a 1 in 4', () => {
    const match = cast('control-water', { reg: referee, rolls: [1] });
    rule(match, 'a', 'capsize', {});
    expect(reports(match, 'a', 'capsized')).toEqual([{ over: true }]);
  });

  it('Part Water cuts a trench that fills over the round after it ends', () => {
    const match = water('part');
    expect(wet(match, 0)).toBe('open');
    act(match, 'a', 'dismiss');
    expect(wet(match, 0)).toBe('open');
    end(match, 'a', 'b');
    rollSaves(match);
    expect(wet(match, 0)).toBe('water');
  });

  it('a whirlpool harms those in it on a failed Strength save', () => {
    const match = water('whirlpool', { rolls: [1, 3, 3] });
    end(match, 'a', 'b');
    expect(lost(match, 'b')).toBeGreaterThan(0);
  });

  it('a whirlpool harms one that comes into it only the first time on a turn', () => {
    const match = water('whirlpool', { rolls: Array(12).fill(1) });
    const { x, y, z } = fields(match, 'b').pos;
    const before = match.log.filter((e: any) => e.t === 'signal' && e.name === 'save.rolled').length;
    for (const to of [cell(x + 6, y, z), cell(x, y, z), cell(x + 6, y, z), cell(x, y, z)]) {
      rule(match, 'b', 'testHurl', { to });
      rollSaves(match);
    }
    expect(match.log.filter((e: any) => e.t === 'signal' && e.name === 'save.rolled').length - before).toBe(1);
  });

  it('swimming out of a whirlpool takes an action and an Athletics check', () => {
    const match = water('whirlpool', { rolls: [20, 3, 3, 20, 20] });
    end(match, 'a');
    const { x, y, z } = fields(match, 'b').pos;
    act(match, 'b', 'move', { to: cell(x - 1, y, z) });
    expect(fields(match, 'b').pos.x).toBe(x);
    act(match, 'b', 'swimFree', {});
    expect([fields(match, 'b').action, value(match, 'b', "effects.exists(e, e.s1Tag == 'pulledAway')")]).toEqual([0, true]);
  });

  const weather = () => {
    const match = later('control-weather', 8, 600, { rolls: [2] });
    act(match, 'a', 'cast', { spell: 'control-weather', slot: 8, target: 'a' });
    return match;
  };

  it('the weather changes 1d4 x 10 minutes after it is called, and the spell ends if the caster goes indoors', () => {
    const match = weather();
    rule(match, 'a', 'clearTheAir', { to: 'storm' });
    const storm = () => read(match, 'game.storm');
    pass(match, 1199);
    expect(storm()).toBe(false);
    pass(match, 1);
    expect(storm()).toBe(true);
    rule(match, 'a', 'goIndoors', {});
    expect(read(match, 'all.ongoing.size()')).toBe(0);
  });

  it('Create Food and Water makes 45 pounds of food that spoils in a day and 30 gallons of water', () => {
    const match = cast('create-food-and-water', {});
    act(match, 'a', 'cast', { spell: 'create-food-and-water', slot: 3, target: 'a' });
    const larder = (what: string) => read(match, `all.thing.filter(t, t.name == 'Created food and water').map(t, t.${what})`);
    expect([larder('food'), larder('drink')]).toEqual([[720], [120]]);
    pass(match, 86400);
    expect([larder('food'), larder('drink')]).toEqual([[0], [120]]);
  });
});
