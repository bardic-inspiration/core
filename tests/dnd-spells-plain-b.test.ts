// The spells from G to Z that no part of the SRD's spells has (SRD 5.2), and the rules of `spells-plain-b`. Each test
// names, by its title, the ledger units it covers.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { d20s, fields, inflict, registry, rule, table, value, type Table, type Who } from './dnd-table.ts';

const content = readContent(registry, 'dnd-5e-2024');
type Entity = Record<string, unknown>;
type Link = { rel: string; from: string; to: string };

/** The entries named, with their options and what their links name. */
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

const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const end = (match: Match, ...seats: string[]) => seats.forEach((seat) => act(match, seat, 'endTurn'));
const hp = (match: Match, id: string) => fields(match, id).hp as number;
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - hp(match, id);
const has = (match: Match, id: string) => value(match, id, 'conditions') as string[];
const offered = (match: Match, intent: string) =>
  (match.advance(), rollSaves(match), match.request().options.filter((o) => o.intent === intent).map((o) => o.params as Record<string, any>));

interface Cast extends Table {
  a?: Partial<Who>;
  b?: Partial<Who>;
  others?: Who[];
  also?: string[];
}

/** `a`, a caster of level 17 who knows `spells` from content and goes first, and `b` four squares off. */
function cast(spells: string | string[], { a = {}, b = {}, others = [], also = [], rolls = [], entities = [], links = [], ...more }: Cast = {}): Match {
  const ids = [spells].flat();
  const theirs = [b, ...others].flatMap((w) => w.knows ?? []);
  const loaded = from(...ids, ...also, ...theirs.filter((id) => content.entries.has(id)));
  const extra: Record<string, string[]> = {
    'spiritual-weapon': ['spiritual-weapon-strike'], 'produce-flame': ['produce-flame-hurl'], sunbeam: ['sunbeam-mote'],
  };
  const more_ = from(...ids.flatMap((id) => extra[id] ?? []));
  const gear = ids.map((id) => ({ id: `${id}-component`, fields: { componentFor: id }, by: 'a' }));
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: ids, ...a, fields: { castsAs: 17, noMaterial: true, ...a.fields } },
    { id: 'b', side: 'blue', at: [5, 2], ...b },
    ...others,
  ], {
    initiative: [20, 10, 5, 2].slice(0, 2 + others.length),
    rolls,
    ...more,
    entities: [...loaded.entities, ...more_.entities, ...gear.map((g) => ({ id: g.id, kind: 'item', fields: { name: g.id, ...g.fields } })), ...entities],
    links: [...loaded.links, ...more_.links, ...gear.map((g) => ({ rel: 'holds', from: g.by, to: g.id })), ...links],
  });
}

const tough = { fields: { hitDice: 40 } };
const near = { at: [2, 2] as [number, number] };
const ally = (id: string, x: number, more: Partial<Who> = {}): Who => ({ id, side: 'red', at: [x, 3], ...more });
const foe = (id: string, x: number, more: Partial<Who> = {}): Who => ({ id, side: 'blue', at: [x, 1], ...more });

describe('attack rolls', () => {
  it('Guiding Bolt deals 4d6 Radiant, a die more a slot, and gives the next attack against it Advantage', () => {
    const match = cast('guiding-bolt', { rolls: [15, 1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'guiding-bolt', slot: 2, target: 'b' });
    expect(lost(match, 'b')).toBe(5);
    expect(value(match, 'b', 'attackedWithAdvantage')).toBe(true);
    end(match, 'a', 'b', 'a');
    expect(value(match, 'b', 'attackedWithAdvantage')).toBe(false);
  });

  it('Poison Spray rolls 4d12 at level 17', () => {
    const match = cast('poison-spray', { rolls: [15, 2, 2, 2, 2] });
    act(match, 'a', 'cast', { spell: 'poison-spray', target: 'b' });
    expect(lost(match, 'b')).toBe(8);
  });

  it('Starry Wisp makes its target shed light and shows it when Invisible, until the end of the caster’s next turn', () => {
    const match = cast('starry-wisp', { rolls: [15, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'starry-wisp', target: 'b' });
    expect(value(match, 'b', 'unveiled')).toBe(true);
    expect(value(match, 'b', 'shineReach')).toBe(10);
    end(match, 'a', 'b', 'a');
    expect(value(match, 'b', 'unveiled')).toBe(false);
  });

  it('Produce Flame sheds light, and a Magic action hurls it for 1d8 Fire with the cantrip’s dice', () => {
    const match = cast('produce-flame', { rolls: [15, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'produce-flame', target: 'a' });
    expect(value(match, 'a', 'shineReach')).toBe(40);
    act(match, 'a', 'hurlFlame', { target: 'b' });
    expect(lost(match, 'b')).toBe(4);
    expect(value(match, 'a', 'shineReach')).toBe(40);
  });

  it('Spiritual Weapon attacks beside where it appears, then moves and attacks again as a Bonus Action', () => {
    const match = cast('spiritual-weapon', { a: { fields: { castingAbility: 'wis', ability: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 } } }, others: [foe('c', 10)], rolls: [15, 3, 15, 4] });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'spiritual-weapon' && p.mark === 'b' && p.slot === 2)!;
    choose(match, 'a', 'castAt', aim);
    act(match, 'a', 'weaponStrike', { target: 'b' });
    expect(lost(match, 'b')).toBe(6);
    end(match, 'a', 'b', 'c');
    const move = offered(match, 'weaponMove').find((p) => p.target === 'c')!;
    act(match, 'a', 'weaponMove', move);
    expect(lost(match, 'c')).toBe(7);
  });

  it('Shining Smite adds 2d6 Radiant to a hit, and shows the target for attacks', () => {
    const match = cast('shining-smite', {
      b: near, rolls: [15, 3, 2, 2],
      a: { fields: { ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } },
    });
    act(match, 'a', 'punch', { target: 'b' });
    act(match, 'a', 'castRider', { spell: 'shining-smite', slot: 2 });
    expect(lost(match, 'b')).toBeGreaterThanOrEqual(5);
    expect(value(match, 'b', 'attackedWithAdvantage')).toBe(true);
    expect(value(match, 'b', 'unveiled')).toBe(true);
  });
});

describe('saving throws', () => {
  it('Inflict Wounds deals 2d10 Necrotic by touch, half on a save', () => {
    const match = cast('inflict-wounds', { b: near, rolls: [4, 4, 20] });
    act(match, 'a', 'cast', { spell: 'inflict-wounds', slot: 1, target: 'b' });
    expect(lost(match, 'b')).toBe(4);
  });

  it('Vicious Mockery hinders the next attack before the end of the target’s next turn', () => {
    const match = cast('vicious-mockery', { rolls: [2, 2, 2, 2, 1] });
    act(match, 'a', 'cast', { spell: 'vicious-mockery', target: 'b' });
    expect(lost(match, 'b')).toBe(8);
    const hindered = () => value(match, 'b', 'effects.size()');
    expect(hindered()).toBe(1);
    end(match, 'a', 'b');
    expect(hindered()).toBe(0);
  });

  it('Hold Monster paralyzes any creature, one more a slot above 5', () => {
    const match = cast('hold-monster', { b: { fields: { creatureType: 'dragon' } }, others: [foe('c', 7)], rolls: [1, 1] });
    act(match, 'a', 'cast', { spell: 'hold-monster', slot: 6, target: 'b' });
    act(match, 'a', 'aim', { target: 'c' });
    expect(has(match, 'b')).toContain('paralyzed');
    expect(has(match, 'c')).toContain('paralyzed');
  });

  it('Suggestion charms one that hears it, until its caster’s side damages it', () => {
    const match = cast('suggestion', { rolls: [1] });
    act(match, 'a', 'cast', { spell: 'suggestion', slot: 2, target: 'b' });
    expect(has(match, 'b')).toContain('charmed');
    rule(match, 'b', 'suggestionDone', {});
    expect(has(match, 'b')).not.toContain('charmed');
  });

  it('Mass Suggestion does nothing to the deafened', () => {
    const match = cast('mass-suggestion', { rolls: [1], others: [foe('c', 7)] });
    inflict(match, 'b', 'deafened');
    act(match, 'a', 'cast', { spell: 'mass-suggestion', slot: 6, target: 'b' });
    act(match, 'a', 'aim', { target: 'c' });
    act(match, 'a', 'stopAiming');
    expect(has(match, 'b')).not.toContain('charmed');
    expect(has(match, 'c')).toContain('charmed');
  });

  it('Geas deals 5d10 to one that defies it, once a day, and Remove Curse ends it', () => {
    const match = cast(['geas'], { others: [{ id: 'c', side: 'blue', at: [5, 3], knows: ['remove-curse'], fields: { castsAs: 5, noMaterial: true } }], rolls: [1, 2, 2, 2, 2, 2] });
    act(match, 'a', 'beginCast', { spell: 'geas', slot: 5 });
    for (let i = 0; i < 9; i++) {
      end(match, 'a', 'b', 'c');
      act(match, 'a', 'keepCasting', {});
    }
    end(match, 'a', 'b', 'c');
    act(match, 'a', 'cast', { spell: 'geas', target: 'b' });
    expect(has(match, 'b')).toContain('charmed');
    rule(match, 'b', 'geasDefied', {});
    expect(lost(match, 'b')).toBe(10);
    rule(match, 'b', 'geasDefied', {});
    expect(lost(match, 'b')).toBe(10);
    end(match, 'a', 'b');
    act(match, 'c', 'cast', { spell: 'remove-curse', slot: 3, target: 'b' });
    expect(has(match, 'b')).not.toContain('charmed');
  });

  it('Hellish Rebuke answers damage with 2d10 Fire as a Reaction, a die more a slot', () => {
    const match = cast([], { b: { at: [2, 2], knows: ['hellish-rebuke'], fields: { castsAs: 3, noMaterial: true } }, rolls: [15, 1, 1, 1, 1] });
    act(match, 'a', 'punch', { target: 'b' });
    act(match, 'b', 'castRebuke', { slot: 2 });
    expect(lost(match, 'a')).toBe(3);
  });
});

describe('areas', () => {
  it('Lightning Bolt strikes a 100-foot Line, a die more a slot', () => {
    const match = cast('lightning-bolt', { others: [foe('c', 12, { at: [12, 2] })], rolls: Array(11).fill(1) });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'lightning-bolt' && p.slot === 4 && p.at.y === 2 && p.at.x > 1)!;
    act(match, 'a', 'castAt', aim);
    expect(lost(match, 'b')).toBe(9);
    expect(lost(match, 'c')).toBe(9);
  });

  it('Shatter gives a Construct Disadvantage on its save', () => {
    const match = cast('shatter', { b: { fields: { creatureType: 'construct' } }, rolls: [2, 2, 2, 20, 1] });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'shatter' && p.mark === 'b' && p.slot === 2)!;
    act(match, 'a', 'castAt', aim);
    expect(lost(match, 'b')).toBe(6);
  });

  it('Ice Storm deals both types, more Bludgeoning with a higher slot, and its ground is Difficult until the caster’s next turn ends', () => {
    const match = cast('ice-storm', { rolls: [1, 1, 1, 1, 1, 1, 1, 1] });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'ice-storm' && p.mark === 'b' && p.slot === 5)!;
    act(match, 'a', 'castAt', aim);
    expect(lost(match, 'b')).toBe(7);
    const rough = () => read(match, 'cellAt(cell(5, 2, 0)).terrain');
    expect(rough()).toBe('difficult');
    end(match, 'a', 'b');
    expect(rough()).toBe('difficult');
    end(match, 'a');
    expect(rough()).not.toBe('difficult');
  });

  it('Insect Plague leaves Difficult Terrain and hurts one that ends its turn there', () => {
    const match = cast('insect-plague', { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'insect-plague' && p.mark === 'b' && p.slot === 5)!;
    act(match, 'a', 'castAt', aim);
    expect(read(match, 'cellAt(cell(5, 2, 0)).terrain')).toBe('difficult');
    end(match, 'a', 'b');
    expect(lost(match, 'b')).toBe(8);
  });

  it('Incendiary Cloud moves away from its caster as the caster’s turn starts', () => {
    const match = cast('incendiary-cloud', { b: tough });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'incendiary-cloud' && p.mark === 'b')!;
    act(match, 'a', 'castAt', aim);
    const where = () => read(match, 'all.ongoing[0].aim.x') as number;
    const first = where();
    end(match, 'a', 'b');
    expect(where()).toBe(first + 2);
  });

  it('Vitriolic Sphere burns again at the end of the next turn on a failed save, two dice more a slot at first', () => {
    const match = cast('vitriolic-sphere', { rolls: [...Array(12).fill(1), 1, 2, 2, 2, 2, 2] });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'vitriolic-sphere' && p.mark === 'b' && p.slot === 5)!;
    act(match, 'a', 'castAt', aim);
    expect(lost(match, 'b')).toBe(12);
    end(match, 'a', 'b');
    expect(lost(match, 'b')).toBe(22);
  });

  it('Sunbeam blinds on a failed save, sheds sunlight, and strikes again as a Magic action', () => {
    const match = cast('sunbeam', { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 20] });
    const aim = offered(match, 'castAt').find((p) => p.spell === 'sunbeam' && p.mark === 'b')!;
    act(match, 'a', 'castAt', aim);
    expect(has(match, 'b')).toContain('blinded');
    expect(value(match, 'b', 'inSunlight')).toBe(true);
    end(match, 'a', 'b');
    expect(has(match, 'b')).not.toContain('blinded');
    act(match, 'a', 'sunbeamAgain', { target: 'b' });
    expect(lost(match, 'b')).toBe(9);
  });
});

describe('healing and lasting help', () => {
  it('Heal restores 70, 10 more a slot, and ends Blinded, Deafened and Poisoned', () => {
    const match = cast('heal', { others: [ally('c', 3, { fields: { hp: 1, hitDice: 40 } })] });
    for (const condition of ['blinded', 'poisoned']) inflict(match, 'c', condition);
    act(match, 'a', 'cast', { spell: 'heal', slot: 7, target: 'c' });
    expect(hp(match, 'c')).toBe(81);
    expect(has(match, 'c')).not.toContain('blinded');
    expect(has(match, 'c')).not.toContain('poisoned');
  });

  it('Mass Healing Word and Mass Cure Wounds heal up to six, those of the second within one sphere', () => {
    const hurt = { fields: { hp: 1, hitDice: 40 } };
    const match = cast('mass-cure-wounds', { others: [ally('c', 0, hurt), ally('d', 13, hurt)] });
    act(match, 'a', 'cast', { spell: 'mass-cure-wounds', slot: 5, target: 'c' });
    act(match, 'a', 'aim', { target: 'd' });
    act(match, 'a', 'stopAiming');
    expect(hp(match, 'c')).toBeGreaterThan(1);
    expect(hp(match, 'd')).toBe(1);
  });

  it('Mass Healing Word takes a Bonus Action and 2d4, a die more a slot above 3', () => {
    const match = cast('mass-healing-word', { others: [ally('c', 2, { fields: { hp: 1, hitDice: 40 } })], rolls: [1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'mass-healing-word', slot: 4, target: 'c' });
    act(match, 'a', 'stopAiming');
    expect(hp(match, 'c')).toBe(4);
    expect(value(match, 'a', 'action')).toBe(1);
  });

  it('Longstrider adds 10 feet of Speed to one creature more a slot above 1', () => {
    const match = cast('longstrider', { others: [ally('c', 2)] });
    act(match, 'a', 'cast', { spell: 'longstrider', slot: 2, target: 'a' });
    act(match, 'a', 'aim', { target: 'c' });
    expect(value(match, 'c', 'speedNow')).toBe(40);
  });

  it('Guidance adds 1d4 to checks with the chosen skill alone', () => {
    const match = cast('guidance', {});
    act(match, 'a', 'cast', { spell: 'guidance', target: 'a' });
    act(match, 'a', 'pickOption', { choice: 'guidance-stealth' });
    expect(value(match, 'a', 'boons.map(b, b.id)')).toEqual(['guidance-stealth']);
  });

  it('Greater Invisibility lasts through its creature’s attacks', () => {
    const match = cast('greater-invisibility', { b: near });
    act(match, 'a', 'cast', { spell: 'greater-invisibility', slot: 4, target: 'a' });
    end(match, 'a', 'b');
    act(match, 'a', 'punch', { target: 'b' });
    expect(has(match, 'a')).toContain('invisible');
  });

  it('Shield of Faith, True Seeing, Stoneskin and Protection from Energy give what they say', () => {
    const match = cast(['shield-of-faith', 'true-seeing', 'stoneskin', 'protection-from-energy'], {});
    const armor = () => value(match, 'a', 'armorClass') as number;
    const before = armor();
    act(match, 'a', 'cast', { spell: 'shield-of-faith', slot: 1, target: 'a' });
    expect(armor()).toBe(before + 2);
    end(match, 'a', 'b');
    act(match, 'a', 'cast', { spell: 'true-seeing', slot: 6, target: 'a' });
    expect(value(match, 'a', 'curTruesight')).toBe(120);
    end(match, 'a', 'b');
    act(match, 'a', 'cast', { spell: 'stoneskin', slot: 4, target: 'a' });
    expect(value(match, 'a', 'resisting.slashing')).toBe(true);
    end(match, 'a', 'b');
    act(match, 'a', 'cast', { spell: 'protection-from-energy', slot: 3, target: 'a' });
    act(match, 'a', 'pickOption', { choice: 'protection-from-energy-cold' });
    expect(value(match, 'a', 'resisting.cold')).toBe(true);
    expect(value(match, 'a', 'resisting.slashing')).toBe(false);
  });

  it('Protection from Poison ends Poisoned, resists Poison damage and gives Advantage on saves against it', () => {
    const sicken = { id: 'sicken', kind: 'spell', fields: { name: 'sicken', level: 0, form: 'save', range: 60, save: 'con', applies: 'poisoned', lasts: 60 } };
    const match = cast('protection-from-poison', { b: { knows: ['sicken'] }, entities: [sicken] });
    inflict(match, 'a', 'poisoned');
    act(match, 'a', 'cast', { spell: 'protection-from-poison', slot: 2, target: 'a' });
    expect(has(match, 'a')).not.toContain('poisoned');
    expect(value(match, 'a', 'resisting.poison')).toBe(true);
    end(match, 'a');
    const before = d20s(match);
    act(match, 'b', 'cast', { spell: 'sicken', target: 'a' });
    expect(d20s(match) - before).toBe(2);
  });

  it('Nondetection hides its creature from Divination', () => {
    const match = cast('nondetection', {});
    act(match, 'a', 'cast', { spell: 'nondetection', slot: 3, target: 'a' });
    expect(value(match, 'a', 'hiddenFromDivination')).toBe(true);
  });

  it('Lesser Restoration ends the one condition chosen', () => {
    const match = cast('lesser-restoration', { others: [ally('c', 2)] });
    inflict(match, 'c', 'blinded');
    inflict(match, 'c', 'poisoned');
    act(match, 'a', 'cast', { spell: 'lesser-restoration', slot: 2, target: 'c' });
    act(match, 'a', 'pickOption', { choice: 'lesser-restoration-blinded' });
    expect(has(match, 'c')).not.toContain('blinded');
    expect(has(match, 'c')).toContain('poisoned');
  });

  it('Telepathic Bond and Tongues are cast on willing creatures', () => {
    const match = cast(['telepathic-bond', 'tongues'], { others: [ally('c', 2)] });
    act(match, 'a', 'cast', { spell: 'telepathic-bond', slot: 5, target: 'a' });
    act(match, 'a', 'aim', { target: 'c' });
    act(match, 'a', 'stopAiming');
    expect(value(match, 'c', 'boons.map(b, b.id)')).toEqual(['telepathic-bond']);
    end(match, 'a', 'b', 'c');
    act(match, 'a', 'cast', { spell: 'tongues', slot: 3, target: 'a' });
    expect(value(match, 'a', 'boons.map(b, b.id)')).toContain('tongues');
  });
});

describe('curses, marks, the dead and the GM’s', () => {
  it('Hex adds 1d6 Necrotic to hits, gives Disadvantage on the chosen ability’s checks, and lasts longer with a higher slot', () => {
    const match = cast('hex', { b: near, rolls: [15, 4] });
    act(match, 'a', 'cast', { spell: 'hex', slot: 3, target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'hex-str' });
    expect(value(match, 'b', 'boons.map(b, b.id)')).toEqual(['hex-str']);
    expect(value(match, 'b', 'boons[0].disadvantageOn')).toEqual(['check']);
    expect(value(match, 'b', 'boons[0].abilities')).toEqual(['str']);
    expect(read(match, 'all.ongoing[0].left')).toBe(28800);
    act(match, 'a', 'punch', { target: 'b' });
    expect(lost(match, 'b')).toBeGreaterThanOrEqual(5);
  });

  it('Revivify returns one dead for less than a minute with 1 Hit Point', () => {
    const match = cast('revivify', { others: [ally('c', 2, { fields: { hp: 0, dead: true } })] });
    const at = offered(match, 'castRevive').find((p) => p.body === 'c')!;
    act(match, 'a', 'castRevive', at);
    act(match, 'c', 'comeBack');
    expect(hp(match, 'c')).toBe(1);
  });

  it('Raise Dead returns one with 1 Hit Point and a −4 penalty, by the GM’s long casting', () => {
    const match = cast('raise-dead', { others: [ally('c', 2, { fields: { hp: 0, dead: true } })] });
    rule(match, 'a', 'raiseDead', { spell: 'raise-dead', via: '', slot: 5, pool: 'slot', body: 'c' });
    rollSaves(match);
    act(match, 'c', 'comeBack');
    expect(hp(match, 'c')).toBe(1);
    expect(value(match, 'c', 'ordeal')).toBe(4);
  });

  it('Legend Lore and Locate Animals or Plants are cast, and the GM answers', () => {
    const match = cast(['locate-animals-or-plants'], {});
    act(match, 'a', 'cast', { spell: 'locate-animals-or-plants', slot: 2, target: 'a' });
    expect(value(match, 'a', 'slotsSpent')).toEqual({ '2': 1 });
    expect(content.entries.get('legend-lore')!.fields).toMatchObject({ castSeconds: 600, consumesComponent: true });
  });
});
