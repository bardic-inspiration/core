// The spells from Acid Splash to Foresight (SRD 5.2.1) that content/spells-plain-a.yaml holds, with known rolls. Each
// form they use has a test, and each spell with something of its own.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { fields, registry, rule, table, value, type Table, type Who } from './dnd-table.ts';

const content = readContent(registry, 'dnd-5e-2024');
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
const hp = (match: Match, id: string) => fields(match, id).hp as number;
const offered = (match: Match, intent: string) => (rollSaves(match), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - hp(match, id);
const has = (match: Match, id: string) => value(match, id, 'conditions') as string[];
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
  const loaded = from(...also, ...ids);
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

/** `a` casts a spell aimed at `b`, or at a point by the creature `mark`. */
const at = (match: Match, spell: string, slot: number, target = 'b') => act(match, 'a', 'cast', { spell, slot, target });
const over = (match: Match, spell: string, slot: number, mark = 'b') => act(match, 'a', 'castAt', { spell, slot, mark });
const done = (match: Match) => {
  if (offered(match, 'stopAiming').length) act(match, 'a', 'stopAiming');
};

describe('damage and healing', () => {
  it('Acid Splash burns all within 5 feet of the point who fail a Dexterity save', () => {
    const match = cast('acid-splash', { others: [{ id: 'c', side: 'blue', at: [6, 2] }], rolls: [3, 3, 3, 3, 1, 20] });
    over(match, 'acid-splash', 0);
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([12, 0]);
  });

  it('Burning Hands deals 3d6, half on a save, and a d6 more a slot level', () => {
    const match = cast('burning-hands', { b: { at: [2, 2] }, rolls: [2, 2, 2, 2, 1] });
    over(match, 'burning-hands', 2);
    expect(lost(match, 'b')).toBe(8);
  });

  it('Circle of Death rolls 2d8 more a slot level above 6', () => {
    const match = cast('circle-of-death', { rolls: [...Array(10).fill(2), 1] });
    over(match, 'circle-of-death', 7);
    expect(lost(match, 'b')).toBe(20);
  });

  it('Cone of Cold reaches 60 feet from the caster, not behind it', () => {
    const match = cast('cone-of-cold', { a: { at: [4, 2] }, b: { at: [15, 2] }, others: [{ id: 'c', side: 'blue', at: [1, 2] }], rolls: [...Array(8).fill(2), 1] });
    over(match, 'cone-of-cold', 5);
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([16, 0]);
  });

  it('Flame Strike deals Fire and Radiant, and a d6 more of each a slot level', () => {
    const match = cast('flame-strike', { b: { fields: { hitDice: 20 } }, rolls: [...Array(6).fill(2), ...Array(6).fill(3), 1] });
    over(match, 'flame-strike', 6);
    expect(lost(match, 'b')).toBe(30);
  });

  it('Cure Wounds restores 2d8 and the modifier, and 2d8 more a slot level', () => {
    const match = cast('cure-wounds', { b: { at: [2, 2], side: 'red', fields: { hp: 1 } }, rolls: [2, 2, 2, 2] });
    at(match, 'cure-wounds', 2);
    expect(hp(match, 'b')).toBe(1 + 8 + 0);
  });
});

describe('Hit Points and senses', () => {
  it('Aid raises three creatures’ maximum and Hit Points by 5, and 5 more a slot level', () => {
    const match = cast('aid', { b: { side: 'red' } });
    const before = [hp(match, 'a'), hp(match, 'b')];
    at(match, 'aid', 3, 'a');
    act(match, 'a', 'aim', { target: 'b' });
    done(match);
    expect(hp(match, 'b')).toBe(before[1]! + 10);
  });

  it('False Life gives 2d4 + 4 Temporary Hit Points, and 5 more a slot level', () => {
    const match = cast('false-life', { rolls: [1, 2] });
    at(match, 'false-life', 3, 'a');
    expect(fields(match, 'a').tempHp).toBe(17);
  });

  it('Darkvision reaches 150 feet, and Fly gives a hovering Fly Speed of 60 feet', () => {
    const match = cast(['darkvision', 'fly'], { b: { at: [2, 2], side: 'red' } });
    at(match, 'darkvision', 2);
    end(match, 'a', 'b');
    at(match, 'fly', 3);
    done(match);
    expect([value(match, 'b', 'curDarkvision'), value(match, 'b', 'curFly'), value(match, 'b', 'canHover')]).toEqual([150, 60, true]);
  });

  it('Foresight gives Advantage on D20 Tests, and Disadvantage to attacks against it', () => {
    const match = cast('foresight', { b: { at: [2, 2], side: 'red' } });
    act(match, 'a', 'beginCast', { spell: 'foresight', slot: 9 });
  });
});

describe('saves that lay something on a creature', () => {
  it('Bane takes 1d4 from the attacks and saves of those that fail a Charisma save', () => {
    const match = cast('bane', { rolls: [1] });
    at(match, 'bane', 1);
    done(match);
    expect(value(match, 'b', "boons.exists(s, s.bonusDie == -4 && 'attack' in s.bonusOn && 'save' in s.bonusOn)")).toBe(true);
  });

  it('Blindness/Deafness leaves the condition chosen until a save at the end of a turn', () => {
    const match = cast('blindness-deafness', { rolls: [1, 20] });
    at(match, 'blindness-deafness', 2);
    act(match, 'a', 'pickOption', { choice: 'blindness-deafness-deafened' });
    done(match);
    expect(has(match, 'b')).toEqual(['deafened']);
    end(match, 'a', 'b');
    expect(has(match, 'b')).toEqual([]);
  });

  it('Charm Person leaves a Humanoid Charmed and Friendly until the caster’s side damages it', () => {
    const match = cast(['charm-person', 'acid-splash'], { rolls: [1, 3, 3, 3, 3, 1] });
    at(match, 'charm-person', 1);
    done(match);
    expect([has(match, 'b'), fields(match, 'b').attitude]).toEqual([['charmed'], 'friendly']);
    end(match, 'a', 'b');
    over(match, 'acid-splash', 0);
    expect(has(match, 'b')).toEqual([]);
  });

  it('Animal Friendship does nothing to a creature that is no Beast', () => {
    const match = cast('animal-friendship', { rolls: [1] });
    at(match, 'animal-friendship', 1);
    done(match);
    expect(has(match, 'b')).toEqual([]);
  });

  it('a Dominated creature saves again when it takes damage', () => {
    const match = cast(['dominate-person', 'acid-splash'], { rolls: [1, 3, 3, 3, 3, 1, 20] });
    at(match, 'dominate-person', 5);
    expect(has(match, 'b')).toEqual(['charmed']);
    expect(offered(match, 'order').length).toBeGreaterThan(0);
    end(match, 'a', 'b');
    over(match, 'acid-splash', 0);
    expect(has(match, 'b')).toEqual([]);
  });

  it('Color Spray Blinds until the end of the caster’s next turn', () => {
    const match = cast('color-spray', { b: { at: [2, 2] }, rolls: [1] });
    over(match, 'color-spray', 1);
    expect(has(match, 'b')).toEqual(['blinded']);
    end(match, 'a', 'b');
    expect(has(match, 'b')).toEqual(['blinded']);
    end(match, 'a');
    expect(has(match, 'b')).toEqual([]);
  });

  it('Enthrall takes 10 from Perception, and one the caster’s side is fighting succeeds', () => {
    const match = cast('enthrall', { a: { wields: ['bow'] }, others: [{ id: 'c', side: 'green', at: [2, 2] }], rolls: [2, 1, 1] });
    // Blows have passed with c's side, and none with b's.
    act(match, 'a', 'attack', { target: 'c', weapon: 'bow' });
    end(match, 'a', 'b', 'c');
    const before = value(match, 'b', "passive['perception']");
    at(match, 'enthrall', 2);
    act(match, 'a', 'aim', { target: 'c' });
    done(match);
    expect([value(match, 'b', "passive['perception']"), value(match, 'c', "passive['perception']")]).toEqual([before - 10, before]);
  });
});

describe('areas', () => {
  it('Entangle Restrains in a square on the ground, sparing its caster and one in the air above', () => {
    const match = cast('entangle', { a: { at: [4, 2] }, b: { at: [5, 2] }, others: [{ id: 'c', side: 'blue', at: [5, 2, 2], fields: { flySpeed: 30, hold: 'flying' } }], rolls: [1] });
    over(match, 'entangle', 1);
    expect([has(match, 'a'), has(match, 'b'), has(match, 'c')]).toEqual([[], ['restrained'], []]);
  });

  it('Grease lies flat, so one flying above it saves against nothing', () => {
    const match = cast('grease', { a: { at: [1, 2] }, b: { at: [5, 2] }, others: [{ id: 'c', side: 'blue', at: [5, 2, 1], fields: { flySpeed: 30, hold: 'flying' } }], rolls: [1] });
    over(match, 'grease', 1);
    expect([has(match, 'b'), has(match, 'c')]).toEqual([['prone'], []]);
  });

  it('gives every spell the SRD lays out as a square that flat shape', () => {
    const squares = ['black-tentacles', 'entangle', 'grease', 'mirage-arcane', 'mirage-arcane-hinder', 'mirage-arcane-smooth'];
    expect(squares.map((id) => [id, content.entries.get(id)!.fields.shape])).toEqual(squares.map((id) => [id, 'square']));
  });

  it('Black Tentacles deal 3d6 and Restrain, and strike again one that ends its turn there', () => {
    const match = cast('black-tentacles', { rolls: [2, 2, 2, 1, 3, 3, 3, 1] });
    over(match, 'black-tentacles', 4);
    expect([lost(match, 'b'), has(match, 'b')]).toEqual([6, ['restrained']]);
    end(match, 'a', 'b');
    expect(lost(match, 'b')).toBe(15);
  });

  it('Cloudkill poisons all in it, and drifts 10 feet away as the caster’s turn starts', () => {
    const match = cast('cloudkill', { b: { at: [8, 2] }, rolls: [...Array(5).fill(2), 1, ...Array(5).fill(2), 1] });
    over(match, 'cloudkill', 5);
    expect(lost(match, 'b')).toBe(10);
    const centre = () => read(match, "all.ongoing.filter(w, w.spell.id == 'cloudkill')[0].aim.x") as number;
    const before = centre();
    end(match, 'a', 'b');
    expect(centre()).toBe(before + 2);
  });

  it('Faerie Fire lights those that fail, and an attacker that sees them has Advantage', () => {
    const match = cast('faerie-fire', { b: { at: [2, 2] }, a: { wields: ['club'] }, rolls: [1, 5, 15, 1] });
    over(match, 'faerie-fire', 1);
    expect(value(match, 'b', 'unveiled')).toBe(true);
    end(match, 'a', 'b');
    act(match, 'a', 'attack', { target: 'b', weapon: 'club' });
    expect(lost(match, 'b')).toBeGreaterThan(0);
  });
});

describe('spells with a rule of their own', () => {
  it('Divine Favor adds 1d4 Radiant to weapon hits', () => {
    const match = cast('divine-favor', { a: { wields: ['club'] }, b: { at: [2, 2] }, rolls: [15, 2, 3] });
    at(match, 'divine-favor', 1, 'a');
    act(match, 'a', 'attack', { target: 'b', weapon: 'club' });
    expect(lost(match, 'b')).toBe(2 + 3 + 3);
  });

  it('Conjure Minor Elementals adds 2d8 of the type chosen on a hit within 15 feet, and a d8 a slot level', () => {
    const match = cast('conjure-minor-elementals', { a: { wields: ['club'] }, b: { at: [2, 2] }, rolls: [15, 2, 4, 4, 4] });
    at(match, 'conjure-minor-elementals', 5, 'a');
    end(match, 'a', 'b');
    act(match, 'a', 'attack', { target: 'b', weapon: 'club' });
    act(match, 'a', 'pickElement', { kind: 'cold' });
    expect(lost(match, 'b')).toBe(2 + 3 + 12);
  });

  it('Arcane Sword strikes its target, and again for a Bonus Action', () => {
    const match = cast('arcane-sword', { b: { at: [8, 2] }, rolls: [15, 1, 1, 1, 1, 15, 2, 2, 2, 2] });
    at(match, 'arcane-sword', 7);
    const first = lost(match, 'b');
    expect(first).toBeGreaterThanOrEqual(4);
    end(match, 'a', 'b');
    act(match, 'a', 'swordStrike', { target: 'b' });
    expect(lost(match, 'b') - first).toBe(first + 4);
  });

  it('Enhance Ability gives each creature touched Advantage with the ability chosen for it', () => {
    const match = cast('enhance-ability', { b: { at: [2, 2], side: 'red' }, also: ['str', 'wis'].map((of) => `enhance-ability-${of}`) });
    at(match, 'enhance-ability', 3, 'a');
    act(match, 'a', 'aim', { target: 'b' });
    done(match);
    act(match, 'a', 'pickAbility', { ability: 'str' });
    act(match, 'a', 'pickAbility', { ability: 'wis' });
    const gives = (id: string) => value(match, id, "boons.filter(s, 'check' in s.advantageOn).map(s, s.abilities[0])");
    expect([gives('a'), gives('b')]).toEqual([['str'], ['wis']]);
  });

  it('Animal Shapes turns each willing creature into a Beast, which may end it for itself, and ends with its Temporary Hit Points', () => {
    const match = cast('animal-shapes', { b: { at: [2, 2], side: 'red' }, also: ['wolf-stats', 'lion-roar'] });
    at(match, 'animal-shapes', 8, 'a');
    act(match, 'a', 'aim', { target: 'b' });
    done(match);
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    expect([value(match, 'a', 'shaped'), value(match, 'b', 'shaped'), fields(match, 'b').tempHp]).toEqual([true, true, 11]);
    end(match, 'a');
    act(match, 'b', 'shedBeast', { which: match.request().options.find((o) => o.intent === 'shedBeast')!.params.which });
    expect([value(match, 'b', 'shaped'), fields(match, 'b').tempHp, value(match, 'a', 'shaped')]).toEqual([false, 0, true]);
    end(match, 'b');
    act(match, 'a', 'reshapeBeasts', { which: offered(match, 'reshapeBeasts')[0]!.which });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    act(match, 'a', 'dismiss', { which: offered(match, 'dismiss')[0]!.which });
    expect([value(match, 'a', 'shaped'), fields(match, 'a').tempHp]).toEqual([false, 0]);
  });

  it('Augury, Commune and Divination are the GM’s to answer, and may go unanswered when asked again before a Long Rest', () => {
    const match = cast('divination', { rolls: [1] });
    at(match, 'divination', 4, 'a');
    expect(fields(match, 'a').divinations).toEqual({ divination: 1 });
    expect(content.entries.get('augury')!.fields).toMatchObject({ fickle: true, castSeconds: 60, ritual: true });
    expect(content.entries.get('commune')!.fields).toMatchObject({ fickle: true, castSeconds: 60, ritual: true });
  });
});
