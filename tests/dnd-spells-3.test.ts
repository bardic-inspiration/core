// The spells from Gate to Meld into Stone (SRD 5.2): `modules/spells-3*.yaml` and `content/spells-3.yaml`.

import { describe, expect, it } from 'vitest';
import { bindSeats, type Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { behaviorsFor, choose, read, rollSaves } from './helpers.ts';
import { d20s, fields, offers, registry, rule, signals, table, targets, value, withModule, type Table, type Who } from './dnd-table.ts';

const CONTENT = (readYaml('rulesets/dnd-5e-2024/content/spells-3.yaml') as { entries: Record<string, any> }).entries;
const SHARED = (readYaml('rulesets/dnd-5e-2024/content/spells.yaml') as { entries: Record<string, any> }).entries;
const ALL: Record<string, any> = { ...SHARED, ...CONTENT };

/** The entries named, with everything they call, strike with or offer, as entities and links. */
function content(ids: string[]) {
  const seen = new Set<string>(), links: Record<string, unknown>[] = [], entities: Record<string, unknown>[] = [];
  const add = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const entry = ALL[id];
    if (!entry) return;
    // A casting of minutes or hours is made at once here: beginCast and keepCasting have their own tests.
    const { castSeconds: _long, ...fields } = entry.fields;
    entities.push({ id, kind: entry.kind, fields: id === 'heroes-feast' ? entry.fields : fields });
    for (const option of entry.fields.options ?? []) add(option);
    if (entry.fields.bursts) add(entry.fields.bursts);
    for (const link of entry.links ?? []) { add(link.to); links.push({ ...link, from: id }); }
  };
  ids.forEach(add);
  return { entities, links };
}

/** `a` casts at level 9 what it is given; `b` is an enemy beside it. */
function duel(spells: string[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}, others: Who[] = []): Match {
  const { entities, links } = content([...spells, ...(a.knows ?? []), ...(b.knows ?? [])]);
  return table([
    { id: 'a', at: [1, 2], knows: spells, ...a, fields: { castsAs: 17, noMaterial: false, ...a.fields } },
    { id: 'b', at: [2, 2], ...b },
    ...others,
  ], { ...more, entities: [...entities, ...MATERIALS, ...(more.entities ?? [])], links: [...links, ...holdsMaterials, ...(more.links ?? [])] });
}
/** A diamond-priced component for each spell that takes one. */
const MATERIALS = Object.entries(CONTENT).filter(([, e]) => e.fields.component).map(([id]) => ({ id: `${id}-gem`, kind: 'item', fields: { name: `${id} gem`, componentFor: id } }));
const holdsMaterials = [...MATERIALS.map((m) => ({ rel: 'holds', from: 'a', to: m.id })), { rel: 'holds', from: 'a', to: 'pouch' }];
MATERIALS.push({ id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } as any });

const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const hp = (match: Match, id: string) => fields(match, id).hp as number;
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - hp(match, id);
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
const pick = (match: Match, option: string, seat = 'a') => act(match, seat, 'choosePart', { choice: option });
/** Each creature passes until `seat` is to act. */
const until = (match: Match, seat: string) => {
  for (let i = 0; i < 40; i++) {
    const decision = rollSaves(match)!;
    if (decision.seat === seat && decision.options.some((o) => o.intent === 'endTurn')) return;
    const pass = decision.options.findIndex((o) => ['endTurn', 'holdReaction'].includes(o.intent));
    match.submit(Math.max(0, pass));
  }
  throw new Error(`no turn for ${seat}`);
};

describe('the spells-3 modules', () => {
  it('has every behavior score each intent they add to a turn', () => {
    const added = ['spells-3', 'spells-3-wards', 'spells-3-prisons', 'spells-3-objects'].flatMap((id) =>
      (readYaml(`rulesets/dnd-5e-2024/modules/${id}.yaml`) as { menus: { turn: string[] } }).menus.turn);
    for (const [name, behavior] of behaviorsFor(registry).byName) {
      // What the others share, which nobody plays.
      if (name === 'company') continue;
      expect([name, [...added, 'choosePart'].filter((intent) => !behavior.scores.has(intent))]).toEqual([name, []]);
    }
  });
  it('are listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('spells-3');
  });
});

describe('Haste', () => {
  const hasted = (rolls: number[] = []) => {
    const match = duel(['haste'], { wields: ['club'] }, { at: [3, 2] }, { rolls });
    act(match, 'a', 'cast', { spell: 'haste', target: 'a' });
    return match;
  };
  it('gives an additional action for one attack, a Dash, Disengage, Hide or Utilize', () => {
    const match = hasted();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(fields(match, 'a').extraKinds).toEqual([['attack', 'dash', 'disengage', 'hide', 'utilize']]);
    expect(fields(match, 'a').extraAttacks).toEqual([1]);
    act(match, 'a', 'dash');
    expect([fields(match, 'a').movement, fields(match, 'a').action, fields(match, 'a').extras]).toEqual([120, 1, []]);
  });

  it('holds what it quickened in lethargy until the end of its next turn', () => {
    const match = hasted();
    rule(match, 'a', 'dismiss', { which: Object.keys(match.state.entities).find((k) => match.state.entities[k].kind === 'ongoing')! });
    expect([has(match, 'a', 'incapacitated'), value(match, 'a', 'movement') === 0 || value(match, 'a', 'pace') === 0]).toEqual([true, true]);
    until(match, 'b');
    until(match, 'a');
    act(match, 'a', 'endTurn');
    expect(has(match, 'a', 'incapacitated')).toBe(false);
  });
});

const works = (match: Match) => Object.values(match.state.entities).filter((e: any) => e.kind === 'ongoing').map((e: any) => e.fields);
const cell = (x: number, y: number, z = 0) => ({ x, y, z });
const endTurn = (match: Match, seat: string) => act(match, seat, 'endTurn');

describe('Heroism', () => {
  it('gives Temporary Hit Points equal to the caster’s modifier at the start of each turn', () => {
    const match = duel(['heroism'], { fields: { castingAbility: 'cha', ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 } } }, { side: 'a' });
    act(match, 'a', 'cast', { spell: 'heroism', target: 'b' });
    endTurn(match, 'a');
    expect([fields(match, 'b').tempHp, value(match, 'b', 'immuneToCondition').frightened]).toEqual([3, true]);
  });
});

describe('Hideous Laughter', () => {
  const laughing = (rolls: number[] = [1]) => {
    const match = duel(['hideous-laughter'], { wields: ['club'] }, {}, { rolls });
    act(match, 'a', 'cast', { spell: 'hideous-laughter', target: 'b' });
    return match;
  };
  it('knocks a failed saver Prone and Incapacitated, and it can’t stand up', () => {
    const match = laughing();
    expect([has(match, 'b', 'prone'), has(match, 'b', 'incapacitated')]).toEqual([true, true]);
    endTurn(match, 'a');
    expect(offers(match)).not.toContain('standUp');
  });

  it('gives Advantage on the save that damage brings, and ends on a success', () => {
    const match = duel(['hideous-laughter', 'magic-missile'], {}, {}, { rolls: [1, 1, 1, 1, 1, 20] });
    act(match, 'a', 'cast', { spell: 'hideous-laughter', target: 'b' });
    expect(has(match, 'b', 'incapacitated')).toBe(true);
    endTurn(match, 'a');
    endTurn(match, 'b');
    const before = d20s(match);
    act(match, 'a', 'cast', { spell: 'magic-missile', target: 'b', slot: 1 });
    while (offers(match).includes('aim')) act(match, 'a', 'aim', { target: 'b' });
    expect([d20s(match) - before, has(match, 'b', 'incapacitated')]).toEqual([2, false]);
  });
});

describe('Holy Aura', () => {
  const up = (b: Partial<Who> = {}, rolls: number[] = []) => {
    const match = duel(['holy-aura'], {}, b, { rolls });
    act(match, 'a', 'cast', { spell: 'holy-aura', target: 'a' });
    return match;
  };
  it('has a Fiend or Undead that hits a guarded creature in melee save or be Blinded', () => {
    const match = up({ wields: ['club'], fields: { creatureType: 'fiend' } }, [19, 15, 3, 1]);
    endTurn(match, 'a');
    act(match, 'b', 'attack', { target: 'a' });
    expect([value(match, 'a', 'attackedWithDisadvantage'), has(match, 'b', 'blinded')]).toEqual([true, true]);
  });
});

describe('Hypnotic Pattern', () => {
  it('takes only those who can see it, Charmed, Incapacitated and unmoving, until hurt', () => {
    const match = duel(['hypnotic-pattern', 'magic-missile'], {}, { at: [7, 2] }, { rolls: [1, 2] }, [{ id: 'c', at: [8, 2], side: 'b', has: 'blinded' }]);
    act(match, 'a', 'castAt', { spell: 'hypnotic-pattern', mark: 'b' });
    expect([has(match, 'b', 'charmed'), has(match, 'b', 'incapacitated'), value(match, 'b', 'pace'), has(match, 'c', 'charmed')]).toEqual([true, true, 0, false]);
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect([has(match, 'b', 'charmed'), has(match, 'b', 'incapacitated')]).toEqual([false, false]);
  });
});

describe('Irresistible Dance', () => {
  const dance = (rolls: number[]) => {
    const match = duel(['irresistible-dance'], {}, {}, { rolls });
    act(match, 'a', 'cast', { spell: 'irresistible-dance', target: 'b' });
    return match;
  };
  it('dances in place on a success until the end of its next turn', () => {
    const match = dance([20]);
    expect(value(match, 'b', 'pace')).toBe(0);
    endTurn(match, 'a');
    endTurn(match, 'b');
    expect(value(match, 'b', 'pace')).toBe(30);
  });

  it('on a failure can’t move, and may take an action to collect itself', () => {
    const match = dance([1, 20]);
    expect([value(match, 'b', 'pace'), has(match, 'b', 'charmed'), value(match, 'b', 'attackedWithAdvantage')]).toEqual([0, true, true]);
    endTurn(match, 'a');
    act(match, 'b', 'collectSelf');
    expect([value(match, 'b', 'pace'), has(match, 'b', 'charmed'), fields(match, 'b').action]).toEqual([30, false, 0]);
  });
});

describe('Jump', () => {
  it('lets the target jump 30 feet once a turn for 10 feet of movement', () => {
    const match = duel(['jump'], {}, { at: [12, 2] });
    act(match, 'a', 'cast', { spell: 'jump', target: 'a' });
    act(match, 'a', 'leap');
    act(match, 'a', 'jump', { to: cell(7, 2) });
    expect([fields(match, 'a').pos, fields(match, 'a').movement, offers(match).includes('leap')]).toEqual([cell(7, 2), 20, false]);
  });
  it('has an AI seat that closes on an enemy take the jump', () => {
    const match = duel(['jump'], {}, { at: [12, 2] });
    act(match, 'a', 'cast', { spell: 'jump', target: 'a' });
    const seats = bindSeats(match.scenario, behaviorsFor(registry), { a: 'hunter' });
    for (let i = 0; i < 2; i++) match.step(seats);
    match.advance();
    expect([fields(match, 'a').pos.x, fields(match, 'a').movement]).toEqual([7, 20]);
  });
});

describe('a jump against what guards a place', () => {
  /** `a` lays a Magic Circle against Fiends about itself, and `b`, a Fiend outside it, is to act. */
  const circled = (b: Partial<Who> = {}, space: Record<string, unknown> = { width: 30, height: 9, levels: 2 }) => {
    const match = duel(['magic-circle'], { at: [4, 2] }, { at: [9, 2], fields: { creatureType: 'fiend', castsAs: 17, noMaterial: true }, knows: ['jump'], ...b }, { space });
    act(match, 'a', 'cast', { spell: 'magic-circle', target: 'a' });
    act(match, 'a', 'pickOption', { choice: 'magic-circle-keeping-out' });
    for (const option of ['here', 'fiend', '']) act(match, 'a', 'choosePart', { choice: option });
    act(match, 'a', 'endTurn');
    return match;
  };
  it('stops a leap from Jump into a ward, spending nothing', () => {
    const match = circled();
    const jumps = () => match.request().options.filter((o) => o.intent === 'jump').map((o) => o.params.to);
    act(match, 'b', 'cast', { spell: 'jump', target: 'b' });
    act(match, 'b', 'leap');
    act(match, 'b', 'jump', { to: { x: 6, y: 2, z: 0 } });
    expect([fields(match, 'b').pos, fields(match, 'b').movement]).toEqual([{ x: 9, y: 2, z: 0 }, 30]);
    act(match, 'b', 'leap');
    expect(jumps()).not.toContainEqual({ x: 6, y: 2, z: 0 });
    act(match, 'b', 'jump', { to: { x: 7, y: 2, z: 0 } });
    expect(fields(match, 'b').pos).toEqual({ x: 7, y: 2, z: 0 });
  });
  it('doesn’t offer a step it barred again until the next turn, so that no seat tries it forever', () => {
    const match = circled({ at: [7, 2] });
    const offered = () => match.request().options.filter((o) => o.intent === 'move').map((o) => o.params.to);
    act(match, 'b', 'move', { mode: 'walk', to: { x: 6, y: 2, z: 0 } });
    expect(offered()).not.toContainEqual({ x: 6, y: 2, z: 0 });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'endTurn');
    expect(offered()).toContainEqual({ x: 6, y: 2, z: 0 });
  });
  it('stops an ordinary Long Jump into a ward too', () => {
    // Rough ground at x = 6 makes the jump over it worth offering.
    const row = '......D.........';
    const strong = { creatureType: 'fiend', ability: { str: 20, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } };
    const match = circled({ at: [7, 2], fields: strong }, { legend: { '.': { terrain: 'open' }, D: { terrain: 'difficult' } }, rows: [[row, row, row, row, row]] });
    act(match, 'b', 'jump', { to: { x: 5, y: 2, z: 0 } });
    expect([fields(match, 'b').pos, fields(match, 'b').movement]).toEqual([{ x: 7, y: 2, z: 0 }, 30]);
  });
  it('stops a leap into the space of a Guardian of Faith', () => {
    const match = duel(['guardian-of-faith'], { at: [2, 2] }, { at: [8, 2], knows: ['jump'], fields: { castsAs: 17, noMaterial: true } }, { space: { width: 30, height: 9, levels: 2 }, rolls: [20] });
    act(match, 'a', 'castAt', { spell: 'guardian-of-faith', mark: 'b' });
    const guard = (Object.values(match.state.entities).find((e: any) => e.kind === 'ongoing') as any).fields.aim;
    act(match, 'a', 'endTurn');
    act(match, 'b', 'cast', { spell: 'jump', target: 'b' });
    act(match, 'b', 'leap');
    const into = match.request().options.filter((o) => o.intent === 'jump').map((o) => o.params.to as any)
      .find((to) => to.x >= guard.x && to.x <= guard.x + 1 && to.y >= guard.y && to.y <= guard.y + 1);
    expect(into).toBeDefined();
    act(match, 'b', 'jump', { to: into });
    expect(fields(match, 'b').pos).toEqual({ x: 8, y: 2, z: 0 });
  });
});

describe('a creature shoved', () => {
  const shove = { id: 'shove', kind: 'spell', fields: { name: 'shove', level: 1, form: 'save', save: 'str', range: 120, push: 10 } };
  const room = { space: { width: 30, height: 9, levels: 2 } };
  const circled = (option: string, at: [number, number]) => {
    const match = duel(['magic-circle'], { at: [4, 2], knows: ['magic-circle', 'shove'] }, { at, fields: { creatureType: 'fiend' } }, { ...room, rolls: [1], entities: [shove] });
    act(match, 'a', 'cast', { spell: 'magic-circle', target: 'a' });
    act(match, 'a', 'pickOption', { choice: option });
    for (const answer of ['here', 'fiend', '']) act(match, 'a', 'choosePart', { choice: answer });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 'shove', target: 'b' });
    return match;
  };
  it('isn’t pushed out of a Magic Circle that keeps it in', () => {
    expect(fields(circled('magic-circle-keeping-in', [6, 2]), 'b').pos).toEqual({ x: 6, y: 2, z: 0 });
  });
  it('is pushed past a ward that only stops it going in willingly', () => {
    expect(fields(circled('magic-circle-keeping-out', [7, 2]), 'b').pos).toEqual({ x: 9, y: 2, z: 0 });
  });
  it('stops at the space of a Guardian of Faith', () => {
    const match = duel(['guardian-of-faith'], { knows: ['guardian-of-faith', 'shove'] }, { at: [4, 2] }, { ...room, rolls: [20, 1], entities: [{ ...shove, fields: { ...shove.fields, push: 30 } }] }, [{ id: 'c', at: [7, 3], side: 'c' }]);
    act(match, 'a', 'castAt', { spell: 'guardian-of-faith', mark: 'c' });
    const guard = (Object.values(match.state.entities).find((e: any) => e.kind === 'ongoing') as any).fields.aim;
    for (const seat of ['a', 'b', 'c']) act(match, seat, 'endTurn');
    act(match, 'a', 'cast', { spell: 'shove', target: 'b' });
    expect([guard.y <= 2 && guard.y >= 1, fields(match, 'b').pos.x]).toEqual([true, guard.x - 1]);
  });
});

describe('Mage Armor', () => {
  it('makes an unarmored creature’s base Armor Class 13 plus Dexterity, and ends if it dons armor', () => {
    const match = duel(['mage-armor']);
    act(match, 'a', 'cast', { spell: 'mage-armor', target: 'a' });
    expect(value(match, 'a', 'curAc')).toBe(15);
    const armored = duel(['mage-armor'], {}, { side: 'a' }, {
      initiative: [20, 1, 1],
      entities: [{ id: 'mail', kind: 'armor', fields: { name: 'Chain Mail', category: 'heavy', ac: 16 } }],
      links: [{ rel: 'dons', from: 'b', to: 'mail' }],
    });
    act(armored, 'a', 'cast', { spell: 'mage-armor', target: 'b' });
    expect(Object.values(armored.state.entities).filter((e: any) => e.kind === 'effect')).toHaveLength(0);
  });
});

describe('Magic Weapon', () => {
  const enchant = (slot: number) => {
    const match = duel(['magic-weapon'], { wields: ['club'] }, {}, { rolls: [10, 1] });
    act(match, 'a', 'cast', { spell: 'magic-weapon', target: 'a', slot });
    pick(match, 'club');
    act(match, 'a', 'attack', { target: 'b' });
    return lost(match, 'b');
  };
  it('adds +1 to attack and damage, +2 with a level 3 to 5 slot and +3 above', () => {
    // A die of 1, Strength +3 and the bonus.
    expect([enchant(2), enchant(3), enchant(6)]).toEqual([5, 6, 7]);
  });
});

describe('Harm', () => {
  it('lowers the Hit Point maximum by the Necrotic damage a failed save takes, not below 1', () => {
    const match = duel(['harm'], {}, { fields: { hitDice: 30 } }, { rolls: [...Array(14).fill(3), 1] });
    act(match, 'a', 'cast', { spell: 'harm', target: 'b' });
    expect([fields(match, 'b').hpDrain, fields(match, 'b').hp]).toEqual([42, value(match, 'b', 'hpMax')]);
    const frail = duel(['harm'], {}, {}, { rolls: [...Array(14).fill(6), 1] });
    act(frail, 'a', 'cast', { spell: 'harm', target: 'b' });
    expect(value(frail, 'b', 'hpMax')).toBeGreaterThanOrEqual(1);
  });
});

describe('Greater Restoration', () => {
  const restore = (option: string, b: Partial<Who>, then: (match: Match) => void = () => {}) => {
    const match = duel(['greater-restoration'], {}, { side: 'a', ...b });
    act(match, 'a', 'cast', { spell: 'greater-restoration', target: 'b' });
    act(match, 'a', 'pickOption', { choice: option });
    then(match);
    return match;
  };
  it('takes away one Exhaustion level', () => {
    expect(fields(restore('restore-exhaustion', { fields: { exhaustion: 3 } }), 'b').exhaustion).toBe(2);
  });
  it('ends Charmed or Petrified', () => {
    expect(has(restore('restore-petrified', { has: 'petrified' }), 'b', 'petrified')).toBe(false);
    expect(has(restore('restore-charmed', { has: 'charmed', by: 'a' }), 'b', 'charmed')).toBe(false);
  });
  it('ends a curse, with the Attunement to a cursed item', () => {
    const match = duel(['greater-restoration'], {}, { side: 'a', fields: { attuned: ['ring'] } }, {
      entities: [{ id: 'ring', kind: 'item', fields: { name: 'ring', cursed: true, attunement: true } }],
      links: [{ rel: 'holds', from: 'b', to: 'ring' }],
    });
    act(match, 'a', 'cast', { spell: 'greater-restoration', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'restore-curse' });
    expect(fields(match, 'b').attuned).toEqual([]);
  });
  it('undoes a reduction to an ability score or to the Hit Point maximum', () => {
    const drained = restore('restore-ability', { fields: { abilityDrain: { str: 4, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } } }, (match) => pick(match, 'str'));
    expect(fields(drained, 'b').abilityDrain.str).toBe(0);
    expect(fields(restore('restore-maximum', { fields: { hpDrain: 5 } }), 'b').hpDrain).toBe(0);
  });
});

describe('Heat Metal', () => {
  const heat = (b: Partial<Who>, rolls: number[], more: Table = {}) => {
    const match = duel(['heat-metal'], {}, b, { rolls, ...more });
    act(match, 'a', 'cast', { spell: 'heat-metal', target: 'b', slot: 2 });
    return match;
  };
  const mail = { entities: [{ id: 'mail', kind: 'armor', fields: { name: 'Chain Mail', category: 'heavy', ac: 16 } }], links: [{ rel: 'dons', from: 'b', to: 'mail' }] };

  it('deals Fire damage to whoever touches the object, who drops it on a failed save', () => {
    const match = heat({ wields: ['dagger'] }, [3, 4, 1], { entities: [{ id: 'dagger', kind: 'weapon', fields: { name: 'dagger', die: 4, damageType: 'piercing' } }] });
    pick(match, 'dagger');
    expect([lost(match, 'b'), value(match, 'b', 'wields').length]).toEqual([7, 0]);
  });

  it('gives one who keeps it Disadvantage on attacks and checks', () => {
    const match = heat({}, [3, 4, 20], { ...mail, initiative: [20, 1, 1] });
    pick(match, 'mail');
    expect([lost(match, 'b'), Object.values(match.state.entities).some((e: any) => e.kind === 'effect' && e.fields.scalded)]).toEqual([7, true]);
  });

  it('takes only what is made of metal', () => {
    const match = heat({ wields: ['stake'], knows: [] }, [], {
      entities: [
        { id: 'stake', kind: 'weapon', fields: { name: 'stake', die: 4, damageType: 'piercing', metal: false } },
        { id: 'scale', kind: 'armor', fields: { name: 'Bone Scales', category: 'medium', ac: 14, metal: false } },
      ],
      links: [{ rel: 'dons', from: 'b', to: 'scale' }],
    });
    expect([offers(match).includes('choosePart'), lost(match, 'b')]).toEqual([false, 0]);
  });

  it('isn’t dropped by one that has it sheathed, who has Disadvantage instead', () => {
    const match = duel(['heat-metal'], {}, { wields: ['dagger'] }, {
      rolls: [3, 4, 1], initiative: [1, 20],
      entities: [{ id: 'dagger', kind: 'weapon', fields: { name: 'dagger', die: 4, damageType: 'piercing' } }],
    });
    act(match, 'b', 'stow', { weapon: 'dagger' });
    endTurn(match, 'b');
    act(match, 'a', 'cast', { spell: 'heat-metal', target: 'b', slot: 2 });
    pick(match, 'dagger');
    expect([value(match, 'b', 'wields').length, Object.values(match.state.entities).some((e: any) => e.kind === 'effect' && e.fields.scalded)]).toEqual([1, true]);
  });

  it('deals it again as a Bonus Action on a later turn', () => {
    const match = heat({}, [3, 4, 20, 2, 2, 20], { ...mail, initiative: [20, 1, 1] });
    pick(match, 'mail');
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'useAgain', { which: Object.keys(match.state.entities).find((k) => match.state.entities[k].kind === 'ongoing')!, target: 'b' });
    expect([lost(match, 'b'), fields(match, 'a').bonus]).toEqual([11, 0]);
  });
});

describe('Mass Heal', () => {
  it('divides 700 Hit Points among creatures in sight, ending Blinded, Deafened and Poisoned', () => {
    const match = duel(['mass-heal'], { fields: { hp: 2 } }, { side: 'a', fields: { hp: 1 }, has: 'poisoned' });
    act(match, 'a', 'cast', { spell: 'mass-heal', target: 'b' });
    pick(match, 'b');
    // An even share for the two that are Bloodied comes first. What `b` can't regain is spent all the same.
    expect(match.request().options[0].params.choice).toBe('350');
    pick(match, '690');
    pick(match, 'a');
    expect(match.request().options.map((option) => option.params.choice)).toEqual(['10']);
    pick(match, '10');
    expect([hp(match, 'b'), hp(match, 'a'), has(match, 'b', 'poisoned')]).toEqual([22, 12, false]);
  });
});

describe('Heroes’ Feast', () => {
  it('after the feast gives up to twelve 2d10 more Hit Points, Poison Resistance and Immunity to fear and poison for 24 hours', () => {
    const match = duel(['heroes-feast'], {}, { side: 'a' }, { rolls: [4, 5] });
    act(match, 'a', 'beginCast', { spell: 'heroes-feast', rite: false });
    rule(match, 'a', 'advanceTime', { seconds: 4200 });
    until(match, 'a');
    act(match, 'a', 'cast', { spell: 'heroes-feast', target: 'b' });
    while (offers(match).includes('aim')) act(match, 'a', 'stopAiming');
    expect([value(match, 'b', 'hpMax'), hp(match, 'b'), value(match, 'b', 'resisting').poison, value(match, 'b', 'immuneToCondition').poisoned, works(match)[0].left])
      .toEqual([31, 31, true, true, 86400]);
  });
});

describe('Goodberry', () => {
  const berries = () => {
    const match = duel(['goodberry'], { fields: { hp: 5, daysUnfed: 2 } });
    act(match, 'a', 'cast', { spell: 'goodberry', target: 'a' });
    return match;
  };
  it('gives ten berries, each eaten as a Bonus Action to regain 1 Hit Point', () => {
    const match = berries();
    const which = Object.keys(match.state.entities).find((k) => match.state.entities[k].kind === 'ongoing')!;
    act(match, 'a', 'eatBerry', { which });
    expect([hp(match, 'a'), works(match)[0].berries, fields(match, 'a').bonus]).toEqual([6, 9, 0]);
  });
  it('feeds a creature for a day, and the uneaten vanish with the spell', () => {
    const match = berries();
    const which = Object.keys(match.state.entities).find((k) => match.state.entities[k].kind === 'ongoing')!;
    act(match, 'a', 'eatBerry', { which });
    expect(fields(match, 'a').daysUnfed).toBe(0);
    rule(match, 'a', 'advanceTime', { seconds: 86400 });
    expect(works(match)).toEqual([]);
  });
});

describe('the Giant Insect', () => {
  const insect = (variant: string, rolls: number[] = [], slot = 4) => {
    const match = duel(['giant-insect'], {}, { at: [5, 2] }, { rolls });
    act(match, 'a', 'castSummon', { spell: 'giant-insect', variant, to: cell(2, 1), slot });
    const id = Object.entries(match.state.entities).find(([, e]: any) => e.kind === 'creature' && e.fields.name.startsWith('Giant'))![0];
    return { match, id };
  };

  it('attacks half the spell’s level times, rounded down', () => {
    expect([4, 5, 6].map((slot) => { const { match, id } = insect('giant-wasp', [], slot); return value(match, id, 'curAttacksPerAction'); })).toEqual([2, 2, 3]);
  });

  it('webs what its Web Bolt hits, so it can’t move until the insect’s next turn', () => {
    // Attack roll, 1d10.
    const { match, id } = insect('insect-spider', [15, 1]);
    endTurn(match, 'a');
    rollSaves(match);
    match.submit(match.request().options.findIndex((o) => o.intent === 'useAttack' && o.params.attack === 'insect-web-bolt' && o.params.target === 'b'));
    rollSaves(match);
    expect(value(match, 'b', 'pace')).toBe(0);
  });

  it('can spew venom as a Bonus Action, Poisoning a failed saver until its next turn', () => {
    const { match } = insect('giant-centipede', [1]);
    endTurn(match, 'a');
    rollSaves(match);
    act(match, 'a', 'spew', { target: 'b' });
    expect(has(match, 'b', 'poisoned')).toBe(true);
  });
});

const work = (match: Match) => Object.keys(match.state.entities).find((k) => match.state.entities[k].kind === 'ongoing')!;
/** The first decision after `a` answers the questions of a spell just cast. */
const picks = (match: Match, ...options: string[]) => { for (const option of options) pick(match, option); };
const zone = { space: { width: 30, height: 9, levels: 2 } };

describe('Globe of Invulnerability', () => {
  const run = (slot: number, level: number) => {
    const match = duel(['globe-of-invulnerability'], {}, { at: [9, 2], knows: ['magic-missile'], fields: { castsAs: 17 } }, { ...zone, rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'globe-of-invulnerability', slot, target: 'a' });
    return match;
  };
  it('screens spells cast from outside of level 5 or lower, and a level higher for each slot level above 6', () => {
    const screened = (slot: number, missile: number) => {
      const match = run(slot, missile);
      endTurn(match, 'a');
      act(match, 'b', 'cast', { spell: 'magic-missile', target: 'a', slot: missile });
      while (offers(match).includes('aim')) act(match, 'b', 'stopAiming');
      return lost(match, 'a') === 0;
    };
    expect([screened(6, 5), screened(6, 6), screened(8, 7)]).toEqual([true, false, true]);
  });
});

describe('areas measured as Emanations', () => {
  it('has a Large caster’s Globe of Invulnerability reach 10 feet from every side of it', () => {
    const match = duel(['globe-of-invulnerability'], { at: [2, 2], fields: { size: 'large' } }, { at: [12, 2], knows: ['magic-missile'], fields: { castsAs: 17 } },
      { space: { width: 30, height: 9, levels: 3 }, rolls: [1, 1, 1] }, [{ id: 'c', at: [5, 2], side: 'a' }]);
    act(match, 'a', 'cast', { spell: 'globe-of-invulnerability', slot: 6, target: 'a' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'cast', { spell: 'magic-missile', target: 'c', slot: 1 });
    while (offers(match).includes('aim')) act(match, 'b', 'stopAiming');
    expect(lost(match, 'c')).toBe(0);
  });
  it('gives nothing of a Holy Aura to one behind Total Cover', () => {
    const match = duel(['holy-aura'], { at: [0, 0] }, { at: [8, 2] }, { space: { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows: [['.W.......', '.........', '.........']] } },
      [{ id: 'c', at: [2, 0], side: 'a' }, { id: 'd', at: [0, 2], side: 'a' }]);
    act(match, 'a', 'cast', { spell: 'holy-aura', target: 'a' });
    expect([value(match, 'c', 'attackedWithDisadvantage'), value(match, 'd', 'attackedWithDisadvantage')]).toEqual([false, true]);
  });
});

/** `a` casts an area spell at the cell of creature `mark`, answering its questions with `options`. */
const lay = (match: Match, spell: string, option: string, mark: string, ...options: string[]) => {
  act(match, 'a', 'cast', { spell, target: 'a' });
  if (option) act(match, 'a', 'pickOption', { choice: option });
  // Where it is drawn, and then its own questions.
  if (spell === 'magic-circle') pick(match, 'here');
  picks(match, ...options);
};
/** Moves creature `id` a step to `x`, on its turn. */
const step = (match: Match, seat: string, x: number, y = 2) => act(match, seat, 'move', { mode: 'walk', to: cell(x, y) });
const canStep = (match: Match, x: number, y = 2) => offers(match).includes('move') && match.request().options.some((o) => o.intent === 'move' && (o.params.to as any).x === x && (o.params.to as any).y === y);

describe('Magic Circle', () => {
  const circle = (option: string, b: Partial<Who>, at: [number, number] = [9, 2], rolls: number[] = []) => {
    const match = duel(['magic-circle'], { at: [4, 2] }, { at, fields: { creatureType: 'fiend' }, wields: ['club'], ...b }, { ...zone, rolls });
    lay(match, 'magic-circle', option, 'a', 'fiend', '');
    return match;
  };
  it('keeps a warded creature from walking in, at 5 feet of movement', () => {
    const match = circle('magic-circle-keeping-out', {}, [7, 2]);
    endTurn(match, 'a');
    step(match, 'b', 6);
    expect([fields(match, 'b').pos, fields(match, 'b').movement]).toEqual([cell(7, 2), 25]);
  });
  it.each<[string, Partial<Who>, Table]>([
    ['one that a Mask has magic take for a warded type', { fields: { creatureType: 'humanoid' } },
      { entities: [{ id: 'mask', kind: 'effect', fields: { source: 'b', poses: ['fiend'] } }], links: [{ rel: 'affects', from: 'mask', to: 'b' }] }],
    ['one whose stat block says it is of a warded type', { fields: { statBlock: ['imp-block'] }, wields: [] },
      { blocks: [{ id: 'imp-block', kind: 'statBlock', fields: { name: 'Imp', creatureType: 'fiend', size: 'medium', cr: '1', hitDice: 4, ac: 12, speed: 30, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }] }],
  ])('keeps out %s', (_, b, more) => {
    const match = duel(['magic-circle'], { at: [4, 2] }, { at: [7, 2], ...b }, { ...zone, ...more });
    lay(match, 'magic-circle', 'magic-circle-keeping-out', 'a', 'fiend', '');
    endTurn(match, 'a');
    step(match, 'b', 6);
    expect(fields(match, 'b').pos).toEqual(cell(7, 2));
  });
  it('keeps it in and protects those outside, cast in reverse', () => {
    const match = circle('magic-circle-keeping-in', {}, [6, 2]);
    endTurn(match, 'a');
    step(match, 'b', 7);
    expect(fields(match, 'b').pos).toEqual(cell(6, 2));
  });
  it('asks a Charisma save of a warded creature that teleports in', () => {
    const port = (roll: number) => {
      const match = circle('magic-circle-keeping-out', { wields: [], knows: ['misty-step'], fields: { creatureType: 'fiend', castsAs: 17 } }, [8, 2], [roll]);
      endTurn(match, 'a');
      act(match, 'b', 'castStep', { spell: 'misty-step', to: cell(5, 2) });
      return fields(match, 'b').pos;
    };
    expect([port(1), port(20)]).toEqual([cell(8, 2), cell(5, 2)]);
  });
  it('keeps those inside from being Charmed or Frightened by it', () => {
    const match = circle('magic-circle-keeping-out', {});
    rule(match, 'a', 'inflict', { condition: 'frightened', by: 'b', lasts: 0 });
    expect(has(match, 'a', 'frightened')).toBe(false);
  });
  it('lasts an hour longer for each slot level above 3', () => {
    const match = duel(['magic-circle'], { at: [4, 2] }, { at: [9, 2] }, zone);
    act(match, 'a', 'cast', { spell: 'magic-circle', target: 'a', slot: 5 });
    act(match, 'a', 'pickOption', { choice: 'magic-circle-keeping-out' });
    picks(match, 'here', 'fiend', '');
    expect(works(match)[0].left).toBe(10800);
  });
});

describe('Hallow', () => {
  const hallow = (option: string, b: Partial<Who> = {}, options: string[] = [], rolls: number[] = [], others: Who[] = []) => {
    const match = duel(['hallow'], { at: [4, 2] }, { at: [9, 2], fields: { creatureType: 'fiend' }, ...b }, {
      space: { width: 50, height: 5, levels: 2 }, rolls,
      // A second casting's incense.
      entities: [{ id: 'incense', kind: 'item', fields: { name: 'incense', componentFor: 'hallow' } }],
      links: [{ rel: 'holds', from: 'a', to: 'incense' }],
    }, others);
    lay(match, 'hallow', option, 'a', 'fiend', '', ...options);
    return match;
  };
  it('fails where it would take in ground already hallowed', () => {
    const match = hallow('hallow-peaceful-rest');
    endTurn(match, 'a');
    endTurn(match, 'b');
    lay(match, 'hallow', 'hallow-peaceful-rest', 'a');
    expect(works(match)).toHaveLength(1);
  });
  it('keeps a warded creature out, and its fear of one inside holds nothing', () => {
    const match = hallow('hallow-peaceful-rest', { at: [20, 2] });
    rule(match, 'a', 'inflict', { condition: 'charmed', by: 'b', lasts: 0 });
    expect(has(match, 'a', 'charmed')).toBe(false);
    endTurn(match, 'a');
    // The nearest cells of the 60-foot Sphere about (4, 2) are 12 squares off.
    for (const x of [19, 18, 17, 16]) if (canStep(match, x)) step(match, 'b', x);
    expect(fields(match, 'b').pos.x).toBeGreaterThan(16);
  });
  it('gives courage to one that is Frightened, whose size it asks', () => {
    const match = duel(['hallow'], { at: [4, 2] }, { at: [9, 2], fields: { creatureType: 'fiend' }, has: 'frightened', by: 'a' }, { space: { width: 50, height: 5, levels: 2 } });
    lay(match, 'hallow', 'hallow-courage', 'a', 'fiend', '', 'fiend', '');
    expect([value(match, 'b', 'takes'), has(match, 'b', 'frightened')]).toEqual([1, false]);
  });
  it('lays dark over its area, which light can’t end', () => {
    const match = hallow('hallow-darkness', { at: [9, 2] });
    expect(value(match, 'a', 'sees').some((c: any) => c.id === 'b')).toBe(false);
  });
  it('fills its area with daylight that lower magical darkness can’t put out', () => {
    const dark = { id: 'dark', kind: 'spell', fields: { name: 'dark', level: 2, form: 'area', shape: 'sphere', size: 15, range: 60, darkens: true, gloom: true, lasts: 60, onAppear: false } };
    const match = duel(['hallow'], { at: [4, 2] }, { at: [9, 2], knows: ['dark'], fields: { castsAs: 5 } }, { space: { width: 50, height: 5, levels: 2 }, entities: [dark] });
    lay(match, 'hallow', 'hallow-daylight', 'a', '');
    endTurn(match, 'a');
    const under = () => read(match.registry, match.scenario, match.state, 'cellAt(cell(4, 2, 0)).underLight');
    const before = under();
    act(match, 'b', 'castAt', { spell: 'dark', mark: 'a' });
    expect(read(match.registry, match.scenario, match.state, 'cellAt(cell(4, 2, 0)).light')).toBe('bright');
    expect(read(match.registry, match.scenario, match.state, 'cellAt(cell(4, 2, 0)).gloom')).toBe(false);
    // Held off by the casting itself, so nothing is written under the areas.
    expect(under()).toEqual(before);
  });
  it('keeps those buried in it from being raised as Undead', () => {
    const match = hallow('hallow-peaceful-rest');
    expect([value(match, 'b', 'noUndead'), value(match, 'a', 'noUndead')]).toEqual([true, true]);
  });
  it('frightens the chosen types inside it', () => {
    const match = hallow('hallow-fear', {}, ['fiend', '']);
    expect([has(match, 'b', 'frightened'), has(match, 'a', 'frightened')]).toEqual([true, false]);
  });
  it('lets no sound pass, so no spell with words is cast inside', () => {
    const match = hallow('hallow-silence');
    expect([has(match, 'a', 'silenced'), has(match, 'b', 'deafened')]).toEqual([true, true]);
  });
  it('makes chosen types Vulnerable to a damage type', () => {
    const match = hallow('hallow-vulnerability', {}, ['fiend', '', 'fire']);
    rule(match, 'b', 'hurt', { amount: 4, damageType: 'fire' });
    expect(lost(match, 'b')).toBe(8);
  });
});

describe('Guardian of Faith', () => {
  const guard = (rolls: number[], at: [number, number] = [9, 2], b: Partial<Who> = {}) => {
    const match = duel(['guardian-of-faith'], { at: [2, 2] }, { at, ...b }, { ...zone, rolls });
    act(match, 'a', 'castAt', { spell: 'guardian-of-faith', mark: 'b' });
    return match;
  };
  it('takes a free space, strikes an enemy that starts its turn near it, and no one enters its space', () => {
    const match = guard([1]);
    const at = works(match)[0].aim;
    expect([at, fields(match, 'b').pos]).not.toEqual([cell(9, 2), cell(9, 2)]);
    expect(at).not.toEqual(fields(match, 'b').pos);
    endTurn(match, 'a');
    expect([lost(match, 'b'), works(match)[0].dealt]).toEqual([20, 20]);
    expect(match.request().options.filter((o) => o.intent === 'move').map((o) => o.params.to)).not.toContainEqual(at);
  });
  it('takes 5 feet of movement from one that steps at its space', () => {
    const match = guard([1]);
    const at = works(match)[0].aim;
    endTurn(match, 'a');
    const beside = fields(match, 'b').pos as { x: number; y: number };
    // The nearest square of the guardian's space, which is two squares a side.
    const near = (from: number, low: number) => Math.min(Math.max(from, low), low + 1);
    const into = cell(near(beside.x, at.x), near(beside.y, at.y));
    expect(Math.max(Math.abs(into.x - beside.x), Math.abs(into.y - beside.y))).toBe(1);
    act(match, 'b', 'move', { mode: 'walk', to: into });
    expect([fields(match, 'b').pos, fields(match, 'b').movement]).toEqual([beside, 25]);
  });
  it('deals half on a successful save', () => {
    const match = guard([20]);
    endTurn(match, 'a');
    expect([lost(match, 'b'), works(match)[0].dealt]).toEqual([10, 10]);
  });
  it('is gone once it has dealt 60 damage', () => {
    const match = guard([1, 1, 1], [9, 2], { fields: { hitDice: 30 } });
    for (const _ of [1, 2, 3]) {
      endTurn(match, 'a');
      if (works(match).length > 0) endTurn(match, 'b');
    }
    expect([lost(match, 'b'), works(match)]).toEqual([60, []]);
  });
});

describe('Gust of Wind', () => {
  const gust = (rolls: number[], more: Table = {}, b: Partial<Who> = {}) => {
    const match = duel(['gust-of-wind'], {}, { at: [4, 2], ...b }, { ...zone, ...more, rolls });
    act(match, 'a', 'castAt', { spell: 'gust-of-wind', mark: 'b' });
    return match;
  };
  it('puts out an unprotected flame, and a protected one half the time', () => {
    const lamps = {
      entities: [
        { id: 'torch', kind: 'item', fields: { name: 'Torch', lit: true, brightRadius: 20 } },
        { id: 'lantern', kind: 'item', fields: { name: 'Hooded Lantern', lit: true, hoods: true, brightRadius: 30 } },
      ],
      links: [{ rel: 'holds', from: 'b', to: 'torch' }, { rel: 'holds', from: 'b', to: 'lantern' }],
    };
    const match = gust([2, 20], lamps);
    expect([fields(match, 'torch').lit, fields(match, 'lantern').lit]).toEqual([false, true]);
  });
  it('offers no turning of a wind that is only readied', () => {
    const match = duel(['gust-of-wind'], {}, { at: [4, 2] }, zone);
    act(match, 'a', 'readySpell', { spell: 'gust-of-wind', slot: 2, trigger: 'appear' });
    expect(offers(match)).not.toContain('turnWind');
  });
  it('can be turned with a Bonus Action on a later turn', () => {
    const match = gust([20]);
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'turnWind', { which: work(match), to: cell(1, 4) });
    expect([works(match)[0].aim, fields(match, 'a').bonus]).toEqual([cell(1, 4), 0]);
  });
});

describe('Glyph of Warding', () => {
  const draw = (option: string, knows: string[] = [], rolls: number[] = [], stored = '', level = 3) => {
    const match = duel(['glyph-of-warding', ...knows], { at: [1, 2] }, { at: [6, 2], fields: { hitDice: 30 } }, { ...zone, rolls });
    act(match, 'a', 'cast', { spell: 'glyph-of-warding', target: 'a', slot: level });
    act(match, 'a', 'pickOption', { choice: option });
    if (option === 'glyph-explosive-rune') act(match, 'a', 'pickType', { kind: 'fire' });
    pick(match, 'here');
    while (offers(match).includes('include')) act(match, 'a', 'include', { take: true });
    if (stored) pick(match, stored);
    return match;
  };
  const trip = (match: Match) => {
    endTurn(match, 'a');
    for (const x of [5, 4, 3, 2]) if (works(match).length > 0 && canStep(match, x)) step(match, 'b', x);
  };
  it('bursts in a 20-foot Sphere when set off, and is gone', () => {
    const match = draw('glyph-explosive-rune', [], [1, 1, 1, 1, 1, 1]);
    trip(match);
    expect([lost(match, 'b'), works(match)]).toEqual([5, []]);
  });
  it('stores a single-target or area spell of level 3 or the slot’s level', () => {
    const match = draw('glyph-spell', ['hideous-laughter'], [], 'hideous-laughter');
    expect([works(match)[0].stored, fields(match, 'a').slotsSpent]).toEqual(['hideous-laughter', { 1: 1, 3: 1 }]);
  });
  it('casts the stored spell at the one that set it off, lasting its full duration without Concentration', () => {
    const match = draw('glyph-spell', ['hideous-laughter'], [1], 'hideous-laughter');
    trip(match);
    expect([has(match, 'b', 'prone'), works(match).map((w) => [w.spell, w.concentration])]).toEqual([true, [['hideous-laughter', false]]]);
  });
  it('brings stored summons near the intruder, to attack it', () => {
    const match = draw('glyph-spell', ['giant-insect'], [], 'giant-insect', 4);
    trip(match);
    const insect = Object.values(match.state.entities).find((e: any) => e.kind === 'creature' && e.fields.name.startsWith('Giant')) as any;
    expect(insect.fields.side).toBe('a');
  });
});

const open = { space: { width: 30, height: 9, levels: 8 } };

describe('Maze', () => {
  const lost_ = (rolls: number[]) => {
    const match = duel(['maze'], {}, { at: [4, 2] }, { ...open, rolls });
    act(match, 'a', 'cast', { spell: 'maze', target: 'b' });
    return match;
  };
  it('banishes a creature until it escapes with a Study action and a DC 20 Investigation check', () => {
    const match = lost_([20]);
    expect(fields(match, 'b').plane).toBe('away');
    endTurn(match, 'a');
    act(match, 'b', 'seekExit');
    expect([fields(match, 'b').plane, works(match)]).toEqual(['material', []]);
  });
});

describe('Imprisonment', () => {
  const prison = (option: string, rolls: number[] = [1], b: Partial<Who> = {}) => {
    const match = duel(['imprisonment'], { fields: { slots: { '9': 3 } } }, { at: [4, 2], ...b }, { ...open, rolls });
    act(match, 'a', 'cast', { spell: 'imprisonment', target: 'b' });
    act(match, 'a', 'pickOption', { choice: option });
    return match;
  };
  it('leaves one that saves unaffected and immune to it for 24 hours', () => {
    const match = prison('imprison-slumber', [20]);
    expect(has(match, 'b', 'unconscious')).toBe(false);
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'cast', { spell: 'imprisonment', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'imprison-slumber' });
    expect(has(match, 'b', 'unconscious')).toBe(false);
  });
  it('keeps the prisoner from being divined', () => {
    const match = prison('imprison-chaining');
    expect(value(match, 'b', 'hiddenFromDivination')).toBe(true);
  });
  it('keeps the prisoner from teleporting', () => {
    const match = prison('imprison-chaining', [1], { knows: ['misty-step'], fields: { castsAs: 17 } });
    endTurn(match, 'a');
    act(match, 'b', 'castStep', { spell: 'misty-step', to: cell(8, 2) });
    expect(fields(match, 'b').pos).toEqual(cell(4, 2));
  });
  it('buries it in a globe nothing passes', () => {
    const match = prison('imprison-burial');
    expect([fields(match, 'b').plane, value(match, 'b', 'pace')]).toEqual(['away', 0]);
  });
  it('chains it Restrained where it stands', () => {
    const match = prison('imprison-chaining');
    expect([has(match, 'b', 'restrained'), fields(match, 'b').plane]).toEqual([true, 'material']);
    expect(fields(match, 'b').pos).toEqual(cell(4, 2));
  });
  it('holds it in a demiplane, or shrinks it into a gem', () => {
    for (const option of ['imprison-hedged', 'imprison-containment']) expect(fields(prison(option), 'b').plane).toBe('away');
  });
  it('puts it into a slumber it can’t be woken from', () => {
    const match = prison('imprison-slumber');
    rule(match, 'a', 'hurt', { amount: 1, damageType: 'fire' });
    expect(has(match, 'b', 'unconscious')).toBe(true);
  });
  it('can be dispelled only once a level 9 Dispel Magic is cast', () => {
    const dispel = { id: 'dispel-magic', kind: 'spell', fields: { name: 'Dispel Magic', level: 3, form: 'special', range: 120 } };
    // What a Dispel Magic does to each lasting spell it meets.
    const reg = withModule({
      requires: ['core', 'magic', 'spellcraft'],
      intents: { dispelThem: { actor: 'creature', effects: [{ each: 'work', in: 'all.ongoing', do: [{ call: 'dispelWork', with: { work: 'work' } }] }] } },
    });
    const match = duel(['imprisonment'], { fields: { slots: { '8': 1, '9': 3 } } }, { at: [4, 2] }, { ...open, reg, rolls: [1], entities: [dispel], links: [{ rel: 'knows', from: 'a', to: 'dispel-magic' }] });
    act(match, 'a', 'cast', { spell: 'imprisonment', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'imprison-chaining' });
    const next = () => { endTurn(match, 'a'); endTurn(match, 'b'); };
    const meet = (slot: number) => {
      next();
      act(match, 'a', 'cast', { spell: 'dispel-magic', target: 'b', slot });
      rule(match, 'a', 'dispelThem');
      return works(match).length;
    };
    expect([meet(8), meet(9), has(match, 'b', 'restrained')]).toEqual([1, 0, false]);
  });
});

describe('Meld into Stone', () => {
  const stone = { space: { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows: [['...W.....', '.........', '.........']] } };
  const meld = () => {
    const match = duel(['meld-into-stone'], { at: [2, 0], fields: { hitDice: 30 } }, { at: [8, 2] }, { ...stone });
    act(match, 'a', 'cast', { spell: 'meld-into-stone', target: 'a' });
    return match;
  };
  it('merges the caster into stone it touches, where nothing finds it', () => {
    const match = meld();
    endTurn(match, 'a');
    expect([fields(match, 'a').plane, targets(match, 'attack')]).toEqual(['away', []]);
  });
  it('lets it out for 5 feet of movement, which ends the spell', () => {
    const match = meld();
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'leaveStone');
    expect([fields(match, 'a').plane, works(match), fields(match, 'a').movement]).toEqual(['material', [], 25]);
  });
  it('gives it Disadvantage to hear what is outside', () => {
    const match = meld();
    const before = d20s(match);
    rule(match, 'a', 'skillCheck', { skill: 'perception', ability: 'wis' });
    rollSaves(match);
    expect(d20s(match) - before).toBe(2);
  });
  it('lets it cast a spell on itself in there', () => {
    const match = duel(['meld-into-stone', 'mage-armor'], { at: [2, 0] }, { at: [8, 2] }, { ...stone });
    act(match, 'a', 'cast', { spell: 'meld-into-stone', target: 'a' });
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'cast', { spell: 'mage-armor', target: 'a' });
    expect(value(match, 'a', 'curAc')).toBe(15);
  });
  it('expels it Prone for 6d6 damage when the stone is partly destroyed, 50 when wholly', () => {
    const partly = duel(['meld-into-stone'], { at: [2, 0], fields: { hitDice: 30 } }, { at: [8, 2] }, { ...stone, rolls: [2, 2, 2, 2, 2, 2] });
    act(partly, 'a', 'cast', { spell: 'meld-into-stone', target: 'a' });
    rule(partly, 'a', 'breakStone', { wholly: false });
    expect([lost(partly, 'a'), has(partly, 'a', 'prone'), fields(partly, 'a').plane]).toEqual([12, true, 'material']);
    const wholly = meld();
    rule(wholly, 'a', 'breakStone', { wholly: true });
    expect(lost(wholly, 'a')).toBe(50);
  });
});

describe('Levitate', () => {
  const lift = (spell = 'levitate', b: Partial<Who> = {}, rolls: number[] = [1]) => {
    const match = duel([spell], {}, { at: [4, 2], ...b }, { ...open, rolls });
    act(match, 'a', 'cast', { spell, target: spell === 'levitate' ? 'b' : 'a' });
    return match;
  };
  const who = 'b';
  it('raises a creature 20 feet to hang there, unless it saves', () => {
    expect(fields(lift(), who).pos).toEqual(cell(4, 2, 4));
    expect(fields(lift('levitate', {}, [20]), who).pos).toEqual(cell(4, 2, 0));
    expect(fields(lift('levitate-willing'), 'a').pos).toEqual(cell(1, 2, 4));
  });
  it('ends once, though its caster floats down into what hurts it and loses Concentration', () => {
    const reg = withModule({
      requires: ['core', 'combat'],
      reactions: [{ on: 'creature.entered', when: 'creature.pos.z == 0', do: [{ call: 'harm', with: { by: 'creature', target: 'creature', amount: '1', damageType: "'fire'" } }] }],
    });
    const match = duel(['levitate-willing'], {}, { at: [4, 2] }, { ...open, reg, rolls: [1, 1] });
    act(match, 'a', 'cast', { spell: 'levitate-willing', target: 'a' });
    rule(match, 'a', 'dismiss', { which: Object.keys(match.state.entities).find((id) => match.state.entities[id].kind === 'ongoing')! });
    rollSaves(match);
    expect([fields(match, 'a').pos.z, works(match), signals(match, 'spell.ended').length, match.state.game.ongoings]).toEqual([0, [], 1, 0]);
  });
  it('takes 5 feet of movement for a step it tries through the air', () => {
    const match = lift();
    endTurn(match, 'a');
    act(match, 'b', 'move', { mode: 'walk', to: cell(5, 2, 4) });
    expect([fields(match, 'b').pos, fields(match, 'b').movement]).toEqual([cell(4, 2, 4), 25]);
  });
  it('lets it move only by pushing off a surface within reach', () => {
    const match = lift();
    endTurn(match, 'a');
    expect(offers(match)).not.toContain('haulAlong');
  });
  it('offers no push off a surface to one that only flies, or that the spell has let go', () => {
    const rows = Array(5).fill(['.....W......', '............', '.....W......', '............', '............']);
    const walled = { space: { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows }, rolls: [1] };
    const flier = duel(['levitate'], {}, { at: [4, 2, 1], fields: { flySpeed: 30 } }, walled);
    endTurn(flier, 'a');
    expect(offers(flier)).not.toContain('haulAlong');
    const freed = duel(['levitate'], {}, { at: [4, 2], fields: { flySpeed: 30 } }, walled);
    act(freed, 'a', 'cast', { spell: 'levitate', target: 'b' });
    act(freed, 'a', 'dismiss');
    endTurn(freed, 'a');
    expect(offers(freed)).not.toContain('haulAlong');
  });
  it('lets it pull itself along a wall within reach, as when climbing', () => {
    const rows = Array(5).fill(['.....W......', '............', '.....W......', '............', '............']);
    const match = duel(['levitate'], {}, { at: [4, 2] }, { space: { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows }, rolls: [1] });
    act(match, 'a', 'cast', { spell: 'levitate', target: 'b' });
    endTurn(match, 'a');
    act(match, 'b', 'haulAlong', { to: cell(4, 1, 4) });
    expect([fields(match, 'b').pos, fields(match, 'b').movement]).toEqual([cell(4, 1, 4), 20]);
  });
  it('does not let it pull itself closer to what it fears', () => {
    const rows = Array(5).fill(['.....W......', '............', '.....W......', '............', '............']);
    const dread = { entities: [{ id: 'dread', kind: 'effect', fields: { condition: 'frightened', source: 'a' } }], links: [{ rel: 'affects', from: 'dread', to: 'b' }] };
    const match = duel(['levitate'], { fields: { flySpeed: 30 } }, { at: [4, 2] }, { space: { legend: { '.': { terrain: 'open' }, W: { terrain: 'rock' } }, rows }, rolls: [1], ...dread });
    act(match, 'a', 'cast', { spell: 'levitate', target: 'b' });
    // Its source now flies beside it, at its height.
    match.author('referee', [{ set: { id: 'a', field: 'hold', value: 'flying' } }, { set: { id: 'a', field: 'pos', value: cell(4, 0, 4) } }] as never);
    endTurn(match, 'a');
    match.advance();
    const steps = match.request().options.filter((o) => o.intent === 'haulAlong').map((o) => (o.params as { to: unknown }).to);
    expect([steps.length > 0, steps.some((to) => JSON.stringify(to) === JSON.stringify(cell(4, 1, 4)))]).toEqual([true, false]);
  });
  it('has the caster change its height by 20 feet on its turn, with a Magic action for another', () => {
    const match = lift();
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'shiftHeight', { which: work(match), by: -10 });
    expect([fields(match, who).pos, fields(match, 'a').action]).toEqual([cell(4, 2, 2), 0]);
  });
  it('lifts a creature of any size, as its weight limit is an object’s', () => {
    expect(fields(lift('levitate', { fields: { size: 'huge' } }), 'b').pos.z).toBe(4);
  });
  it('lifts a loose object of up to 500 pounds, moved by the caster’s Magic action, and lets it down', () => {
    const match = duel(['levitate-object'], {}, { at: [8, 2] }, { ...open, entities: [crate('cask', { weight: 500 }), crate('rock', { weight: 501 }), crate('door', { fixed: true })] });
    cast_(match, 'levitate-object');
    const choices = match.request().options.filter((o) => o.intent === 'choosePart').map((o) => o.params.choice);
    pick(match, 'cask');
    expect([choices, fields(match, 'cask').lies]).toEqual([['cask'], [cell(2, 2, 4)]]);
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'shiftHeight', { which: work(match), by: 10 });
    expect([fields(match, 'cask').lies, fields(match, 'a').action]).toEqual([[cell(2, 2, 6)], 0]);
    rule(match, 'a', 'dismiss', { which: work(match) });
    expect(fields(match, 'cask').lies).toEqual([cell(2, 2, 0)]);
  });
  it('lets it float to the ground, unhurt, when it ends', () => {
    const match = lift();
    rule(match, 'a', 'dismiss', { which: work(match) });
    expect([fields(match, who).pos, lost(match, who)]).toEqual([cell(4, 2, 0), 0]);
  });
});

describe('Gate', () => {
  it('opens a one-sided portal that takes whatever enters its front to another plane', () => {
    const match = duel(['gate'], {}, { at: [6, 2] }, open);
    act(match, 'a', 'cast', { spell: 'gate', target: 'a' });
    picks(match, 'east', '15', '10', 'east');
    endTurn(match, 'a');
    step(match, 'b', 5);
    step(match, 'b', 4);
    expect([fields(match, 'b').plane, fields(match, 'b').departed]).toEqual(['away', true]);
  });
  it('lets what comes from behind pass', () => {
    const match = duel(['gate'], {}, { at: [6, 2] }, open);
    act(match, 'a', 'cast', { spell: 'gate', target: 'a' });
    picks(match, 'east', '15', '10', 'west');
    endTurn(match, 'a');
    step(match, 'b', 5);
    step(match, 'b', 4);
    expect(fields(match, 'b').plane).toBe('material');
  });
});

describe('Magic Jar', () => {
  const jar = (rolls: number[] = []) => {
    const match = duel(['magic-jar'], { fields: { ability: { str: 8, dex: 10, con: 10, int: 18, wis: 14, cha: 12 } } }, { at: [4, 2], wields: ['club'] }, { ...open, rolls });
    act(match, 'a', 'cast', { spell: 'magic-jar', target: 'a' });
    return match;
  };
  const inside = (rolls: number[] = [1]) => {
    const match = jar(rolls);
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'jarPossess', { target: 'b' });
    return match;
  };
  it('leaves the caster’s body catatonic, with no movement, action or Reaction', () => {
    const match = jar();
    endTurn(match, 'a');
    endTurn(match, 'b');
    expect([fields(match, 'a').action, fields(match, 'a').reaction, offers(match).includes('jarPossess')]).toEqual([0, 0, true]);
    step(match, 'a', 2);
    expect(fields(match, 'a').pos).toEqual(cell(1, 2));
  });
  it('possesses a Humanoid within 100 feet that fails a Charisma save', () => {
    const match = inside([1]);
    expect([fields(match, 'b').side, fields(match, 'b').seat]).toEqual(['a', 'a']);
  });
  it('can’t try one that saved again for 24 hours', () => {
    const match = inside([20]);
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'jarPossess', { target: 'b' });
    expect(fields(match, 'b').side).toBe('b');
  });
  it('spends the soul’s action to try, leaving no second try or return that turn', () => {
    const match = inside([20]);
    expect([offers(match).includes('jarPossess'), offers(match).includes('jarLeave')]).toEqual([false, false]);
  });
  it('can’t possess one a Magic Circle protects', () => {
    const match = duel(['magic-jar', 'magic-circle'], { at: [1, 2] }, { at: [3, 2] }, { ...open, rolls: [1] });
    act(match, 'a', 'cast', { spell: 'magic-circle', target: 'a' });
    act(match, 'a', 'pickOption', { choice: 'magic-circle-keeping-out' });
    picks(match, 'here', 'fiend', '');
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'cast', { spell: 'magic-jar', target: 'a' });
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'jarPossess', { target: 'b' });
    expect(fields(match, 'b').side).toBe('b');
  });
  it('has its soul in one body at a time', () => {
    const match = inside([1]);
    endTurn(match, 'a');
    until(match, 'a');
    // Two turns of `a`'s seat: the host's, where it may return, and its own body's, where nothing is left to do.
    const turns = [1, 2].map(() => {
      const offered = offers(match);
      endTurn(match, 'a');
      until(match, 'a');
      return [offered.includes('jarReturn'), offered.includes('jarPossess')];
    });
    expect(turns.sort()).toEqual([[false, false], [true, false]]);
  });
  it('gives the possessor the body’s physical statistics, keeping its own mind', () => {
    const match = inside();
    expect([value(match, 'b', 'curAbility').str, value(match, 'b', 'curAbility').int]).toEqual([16, 18]);
  });
  it('leaves the body’s soul in the container, with no body to act with', () => {
    const match = inside();
    const asked = [1, 2, 3, 4].map(() => {
      const seat = rollSaves(match)!.seat;
      endTurn(match, seat);
      return seat;
    });
    expect([...new Set(asked)]).toEqual(['a']);
  });
  it('returns the soul to the container as a Magic action, and the body to its own', () => {
    const match = inside();
    endTurn(match, 'a');
    until(match, 'a');
    act(match, 'a', 'jarReturn');
    expect([fields(match, 'b').side, value(match, 'b', 'curAbility').int]).toEqual(['b', 10]);
  });
  it('asks a Charisma save of a soul whose host dies, to reach the container or die', () => {
    const match = inside([1, 1]);
    rule(match, 'b', 'hurt', { amount: 200, damageType: 'fire' });
    rollSaves(match);
    expect([fields(match, 'a').dead, fields(match, 'b').side]).toEqual([true, 'b']);
  });
  it('kills one whose own body is more than 100 feet from the host it left', () => {
    const match = duel(['magic-jar'], {}, { at: [21, 2] }, { ...open, rolls: [1] });
    act(match, 'a', 'cast', { spell: 'magic-jar', target: 'a' });
    endTurn(match, 'a');
    endTurn(match, 'b');
    act(match, 'a', 'jarPossess', { target: 'b' });
    while (fields(match, 'b').pos.x < 23) {
      const offered = offers(match);
      if (offered.includes('jarReturn') && offered.includes('move')) act(match, 'a', 'move', { mode: 'walk', to: cell(fields(match, 'b').pos.x + 1, 2) });
      else endTurn(match, 'a');
    }
    rule(match, 'a', 'breakJar', {});
    expect([fields(match, 'a').dead, fields(match, 'b').side]).toEqual([true, 'b']);
  });
  it('sends every soul back to a living body in reach when the container breaks', () => {
    const match = inside();
    rule(match, 'a', 'breakJar', {});
    expect([fields(match, 'b').side, match.state.entities.a.fields.dead]).toEqual(['b', false]);
  });
});

const crate = (id: string, more: Record<string, unknown> = {}, at: [number, number] = [2, 2]) =>
  ({ id, kind: 'thing', fields: { name: id, material: 'wood', size: 'small', lies: [{ x: at[0], y: at[1], z: 0 }], ...more } });
const cast_ = (match: Match, spell: string, target = 'a', more: Record<string, unknown> = {}) => act(match, 'a', 'cast', { spell, target, ...more });
const item = (id: string, fields: Record<string, unknown>, by = 'a') =>
  ({ entities: [{ id, kind: 'item', fields: { name: id, ...fields } }], links: [{ rel: 'holds', from: by, to: id }] });

describe('Magic Missile', () => {
  it('strikes with three darts of 1d4 + 1 Force, with no roll, all at once', () => {
    const match = duel(['magic-missile'], {}, {}, { rolls: [1, 2, 3] });
    cast_(match, 'magic-missile', 'b', { slot: 1 });
    while (offers(match).includes('aim')) act(match, 'a', 'aim', { target: 'b' });
    expect(lost(match, 'b')).toBe(9);
  });
});

describe('Knock', () => {
  const knock = (more: Record<string, unknown>) => {
    const match = duel(['knock'], {}, { at: [8, 2] }, { ...open, entities: [crate('door', more)] });
    cast_(match, 'knock');
    pick(match, 'door');
    return match;
  };
  const door = (match: Match) => fields(match, 'door');
  it('opens one mundane lock, stuck or barred closure', () => {
    expect(door(knock({ barred: true, locks: 1 }))).toMatchObject({ barred: false, locks: 1 });
    expect(door(knock({ stuck: true })).stuck).toBe(false);
    expect(door(knock({ locks: 2 })).locks).toBe(1);
  });
  it('suppresses an Arcane Lock for 10 minutes', () => {
    const match = knock({ arcaneLocked: true });
    expect(door(match).arcaneLocked).toBe(false);
    rule(match, 'a', 'advanceTime', { seconds: 600 });
    expect(door(match).arcaneLocked).toBe(true);
  });
  it('gives a knock heard 300 feet away', () => {
    const match = knock({ stuck: true });
    expect(match.experience('b').reports.knocking?.[0]?.fields).toEqual({ x: 2, y: 2, z: 0 });
  });
});

describe('Light on an object', () => {
  const lit = () => {
    const match = duel(['light-object'], {}, { at: [8, 2] }, { ...open, entities: [crate('stone')] });
    cast_(match, 'light-object');
    pick(match, 'stone');
    return match;
  };
  const glows = (match: Match) => Object.values(match.state.entities).filter((e: any) => e.kind === 'glow').map((e: any) => e.fields.bright);
  it('makes an unworn object shine, and an opaque cover block it', () => {
    const match = lit();
    expect(glows(match)).toEqual([20]);
    rule(match, 'a', 'coverLight', { shut: true });
    expect(glows(match)).toEqual([]);
    rule(match, 'a', 'coverLight', { shut: false });
    expect(glows(match)).toEqual([20]);
    rule(match, 'a', 'dismiss', { which: work(match) });
    expect(glows(match)).toEqual([]);
  });
  const shineAt = (match: Match) => Object.values(match.state.entities).filter((e: any) => e.kind === 'glow').map((e: any) => e.fields.pos);
  it('keeps shining as time passes', () => {
    const match = lit();
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    expect(glows(match)).toEqual([20]);
  });
  it('goes where the object goes', () => {
    const match = duel(['light-object', 'mage-hand'], {}, { at: [12, 2] }, { ...open, entities: [crate('stone', { weight: 1 })] });
    cast_(match, 'light-object');
    pick(match, 'stone');
    const next = () => { endTurn(match, 'a'); endTurn(match, 'b'); };
    const which = () => Object.entries(match.state.entities).find(([, e]: any) => e.kind === 'ongoing' && e.fields.spell === 'mage-hand')![0];
    next();
    cast_(match, 'mage-hand');
    next();
    act(match, 'a', 'moveHand', { which: which(), to: cell(2, 2) });
    pick(match, 'take:stone');
    next();
    act(match, 'a', 'moveHand', { which: which(), to: cell(7, 2) });
    pick(match, '');
    expect(shineAt(match)).toEqual([cell(7, 2)]);
  });
});

describe('Gentle Repose', () => {
  const laid = () => {
    const match = duel(['gentle-repose'], {}, { side: 'a', fields: { dead: true, defeated: true, hp: 0 } });
    cast_(match, 'gentle-repose');
    pick(match, 'b');
    return match;
  };
  it('keeps remains from decaying or becoming Undead', () => {
    expect(value(laid(), 'b', 'noUndead')).toBe(true);
  });
  it('doesn’t count its days against the time to raise the dead', () => {
    const match = laid();
    rule(match, 'a', 'advanceTime', { seconds: 86400 });
    expect(fields(match, 'b').deadFor).toBe(0);
  });
});

describe('Glibness', () => {
  it('replaces a low die of a Charisma check with 15', () => {
    const match = duel(['glibness'], {}, {}, { rolls: [2, 2] });
    cast_(match, 'glibness');
    rule(match, 'a', 'abilityCheck', { ability: 'cha' });
    rollSaves(match);
    rule(match, 'a', 'abilityCheck', { ability: 'wis' });
    rollSaves(match);
    expect(signals(match, 'check.rolled').map((s) => s.total)).toEqual([15 - 1, 2 + 1]);
  });
});

describe('Identify', () => {
  it('reveals a magic item’s properties, and the spells affecting a creature', () => {
    const match = duel(['identify'], {}, { side: 'a' }, item('wand', { attunement: true, chargesMax: 7, charges: 5, spells: ['fire-bolt'] }, 'b'));
    cast_(match, 'identify', 'b');
    expect(match.experience('a').reports.appraised?.map((r) => r.fields)).toEqual([{ item: 'wand', name: 'wand', attunement: true, charges: 5, spells: ['fire-bolt'] }]);
    const spelled = duel(['identify', 'mage-armor'], {}, { side: 'a' });
    cast_(spelled, 'mage-armor', 'b');
    endTurn(spelled, 'a');
    endTurn(spelled, 'b');
    cast_(spelled, 'identify', 'b');
    expect(spelled.experience('a').reports.identified?.map((r) => r.fields.spell)).toEqual(['mage-armor']);
  });
});

describe('Instant Summons', () => {
  const marked = () => {
    const match = duel(['instant-summons'], {}, { at: [8, 2] }, { ...open, ...item('ring', { weight: 1 }) });
    cast_(match, 'instant-summons');
    pick(match, 'ring');
    return match;
  };
  const holder = (match: Match) => ['a', 'b'].find((id) => JSON.stringify(value(match, id, 'holds')).includes('ring'));
  const next = (match: Match) => { endTurn(match, 'a'); endTurn(match, 'b'); };
  it('marks an object of 10 pounds or less and binds it to a sapphire', () => {
    expect(works(marked())[0].thing).toBe('ring');
  });
  it('tells who holds it and where, when another does', () => {
    const reg = withModule({
      requires: ['core', 'equipment'],
      intents: { take: { actor: 'creature', effects: [{ each: 'it', in: "all.item.filter(i, i.id == 'ring')", do: [
        { each: 'was', in: "all.creature.filter(c, c.holds.exists(h, h.id == 'ring'))", do: [{ unlink: { rel: 'holds', from: 'was', to: 'it' } }] },
        { link: { rel: 'holds', from: 'actor', to: 'it' } },
      ] }] } },
    });
    const match = duel(['instant-summons'], {}, { at: [8, 2] }, { ...open, ...item('ring', { weight: 1 }), reg });
    cast_(match, 'instant-summons');
    pick(match, 'ring');
    rule(match, 'b', 'take');
    next(match);
    act(match, 'a', 'crushSapphire');
    expect(match.experience('a').reports.located?.map((r) => r.fields)).toEqual([{ holder: 'b', x: 8, y: 2, z: 0 }]);
    expect(holder(match)).toBe('b');
  });
  it('brings it to hand when the sapphire is crushed', () => {
    const match = marked();
    next(match);
    act(match, 'a', 'crushSapphire');
    expect([holder(match), works(match)]).toEqual(['a', []]);
  });
});

describe('Locate Creature and Object', () => {
  const seek = (spell: string, name: string, b: Partial<Who> = {}, more: Table = {}) => {
    const match = duel([spell], {}, { at: [4, 2], ...b }, { ...open, ...more });
    cast_(match, spell);
    pick(match, name);
    return match;
  };
  const bearing = (match: Match) => match.experience('a').reports.bearing?.[0]?.fields;
  it('tells the direction to what was seen up close, and as it moves', () => {
    const match = seek('locate-creature', 'b');
    expect(bearing(match)).toMatchObject({ x: 1, y: 0, feet: 15 });
    endTurn(match, 'a');
    step(match, 'b', 5);
    endTurn(match, 'b');
    expect(bearing(match)?.feet).toBe(20);
  });
  it('fails on a transformed creature, or through lead', () => {
    const match = seek('locate-creature', 'b');
    rule(match, 'a', 'leadBetween', { there: true });
    expect(bearing(match)).toBeUndefined();
    const hound = { id: 'hound', kind: 'statBlock', fields: { name: 'Hound', size: 'medium', cr: '1/4', hitDice: 2, ac: 12, speed: 40, creatureType: 'beast', ability: { str: 14, dex: 14, con: 12, int: 3, wis: 12, cha: 6 } } };
    const shaped = seek('locate-creature', 'b', {}, {
      entities: [hound, { id: 'form', kind: 'shape', fields: { keeps: 'polymorph', form: 'hound' } }],
      links: [{ rel: 'wears', from: 'b', to: 'form' }],
    });
    expect(bearing(shaped)).toBeUndefined();
  });
  it('can’t find what it has not seen within 30 feet', () => {
    const match = duel(['locate-creature'], {}, { at: [20, 2] }, { space: { width: 30, height: 9, levels: 2 } });
    cast_(match, 'locate-creature');
    expect(match.request().options.filter((o) => o.intent === 'choosePart')).toEqual([]);
  });
  const known = { fields: { identified: ['ring'] } };
  /** `a` casts Locate Object, with `b` as said 15 feet away, and what it may name. */
  const names = (b: Partial<Who>, more: Table = {}, a: Partial<Who> = {}) => {
    const match = duel(['locate-object'], a, { at: [4, 2], ...b }, { ...open, ...more });
    cast_(match, 'locate-object');
    const its = [...MATERIALS.map(({ id }) => id), 'pouch'];
    return match.request().options.filter((o) => o.intent === 'choosePart').map((o) => o.params.choice as string).filter((id) => !its.includes(id));
  };
  const lute = (fields: Record<string, unknown> = {}) => item('ring', fields, 'b');
  it('can’t find an object through lead', () => {
    const match = duel(['locate-object'], known, { at: [4, 2] }, { ...open, ...lute() });
    cast_(match, 'locate-object');
    pick(match, 'ring');
    rule(match, 'a', 'leadBetween', { there: true });
    expect(bearing(match)).toBeUndefined();
  });
  it('finds an object another holds that it knows', () => {
    const match = duel(['locate-object'], known, { at: [4, 2] }, { ...open, ...lute({ rarity: 'rare' }) });
    cast_(match, 'locate-object');
    pick(match, 'ring');
    expect(bearing(match)).toMatchObject({ of: 'ring', feet: 15 });
  });
  it('names nothing that another carries and nothing has shown (INV-6)', () => {
    expect([names({}, lute()), names({}, lute({ rarity: 'rare' })), names({}, lute({ rarity: 'rare' }), known)]).toEqual([[], [], ['ring']]);
  });
  it('names an ordinary weapon in a hand and armor that is worn, and no magic one until it has been used', () => {
    const sword = [{ from: 'flame-tongue' }, { from: 'chain-mail' }, { from: 'chain-mail-plus-1' }];
    const dons = (to: string) => ({ entities: sword, links: [{ rel: 'dons', from: 'b', to }] });
    expect(names({ wields: ['club'] }, dons('chain-mail'))).toEqual(['club', 'chain-mail']);
    expect(names({ wields: ['club'], fields: { stowed: ['club'] } })).toEqual([]);
    expect(names({ wields: ['flame-tongue'] }, dons('chain-mail-plus-1'))).toEqual([]);
    const match = duel(['locate-object'], { fields: { hitDice: 20 } }, { wields: ['flame-tongue'] }, { ...open, entities: sword });
    endTurn(match, 'a');
    act(match, 'b', 'attack', { weapon: 'flame-tongue', target: 'a' });
    until(match, 'a');
    cast_(match, 'locate-object');
    pick(match, 'flame-tongue');
    expect(bearing(match)).toMatchObject({ of: 'flame-tongue', feet: 5 });
  });
  it('names what was held out to it, and what lies on a body beside it', () => {
    const match = duel(['locate-object'], {}, { side: 'a' }, { ...open, ...lute() });
    endTurn(match, 'a');
    act(match, 'b', 'giveItem', { item: 'ring', target: 'a' });
    act(match, 'a', 'declineItem');
    until(match, 'a');
    cast_(match, 'locate-object');
    pick(match, 'ring');
    expect(bearing(match)).toMatchObject({ of: 'ring', feet: 5 });
    expect(names({ at: [2, 2], has: 'unconscious' }, { ...lute(), initiative: [20, 1, 1] })).toEqual(['ring']);
    expect(names({ at: [2, 2], has: 'unconscious' }, { ...lute({ rarity: 'rare' }), initiative: [20, 1, 1] })).toEqual([]);
  });
  it('gives its caster the same requests whatever magic item an enemy carries, through the choice and after it (INV-6)', () => {
    const told = (more: Table) => {
      const match = duel(['locate-object'], { wields: ['club'] }, { at: [4, 2] }, { ...open, ...more });
      const seen = [captureDecision(match)];
      cast_(match, 'locate-object');
      seen.push(captureDecision(match));
      pick(match, 'club');
      seen.push(captureDecision(match));
      return seen;
    };
    const bracers = (from: string) => ({ entities: [{ id: 'bracers', from: 'bracers-of-defense' }], links: [{ rel: 'holds', from, to: 'bracers' }] });
    expect(firstDifference(told({}), told(bracers('b')))).toBeNull();
    // The control: what it holds itself is another matter.
    expect(firstDifference(told({}), told(bracers('a')))).not.toBeNull();
  });
});

describe('Mage Hand', () => {
  const hand = (things: Record<string, unknown>[]) => {
    const match = duel(['mage-hand'], {}, { at: [12, 2] }, { ...open, entities: things });
    cast_(match, 'mage-hand');
    endTurn(match, 'a');
    endTurn(match, 'b');
    return match;
  };
  const move = (match: Match, to: number, deed: string) => {
    act(match, 'a', 'moveHand', { which: work(match), to: cell(to, 2) });
    pick(match, deed);
  };
  it('carries an object 30 feet and opens what is unlocked', () => {
    const match = hand([crate('cup', { weight: 1 }), crate('box', { shut: true }, [6, 2])]);
    move(match, 2, 'take:cup');
    endTurn(match, 'a');
    endTurn(match, 'b');
    move(match, 6, 'drop');
    expect(fields(match, 'cup').lies).toEqual([cell(6, 2)]);
    endTurn(match, 'a');
    endTurn(match, 'b');
    move(match, 6, 'open:box');
    expect(fields(match, 'box').shut).toBe(false);
  });
  it('can’t carry over 10 pounds or handle a magic item', () => {
    const match = hand([crate('anvil', { weight: 50 }), crate('orb', { magical: true })]);
    act(match, 'a', 'moveHand', { which: work(match), to: cell(2, 2) });
    const options = match.request().options.filter((o) => o.intent === 'choosePart').map((o) => o.params.choice);
    expect(options).not.toContain('take:anvil');
    expect(options).not.toContain('take:orb');
  });
});

describe('Magnificent Mansion', () => {
  const built = (...guests: string[]) => {
    const match = duel(['magnificent-mansion'], {}, { at: [1, 0] }, open, [{ id: 'c', at: [0, 1], side: 'a' }]);
    cast_(match, 'magnificent-mansion');
    pick(match, 'north');
    for (const guest of guests) pick(match, guest);
    if (offers(match).includes('choosePart')) pick(match, '');
    return match;
  };
  it('has a door the caster and whom it names pass, out of this plane', () => {
    const match = built('b');
    act(match, 'a', 'enterDoor', { which: work(match) });
    expect(fields(match, 'a').plane).toBe('away');
    endTurn(match, 'a');
    act(match, 'b', 'enterDoor', { which: work(match) });
    expect(fields(match, 'b').plane).toBe('away');
    endTurn(match, 'b');
    expect(offers(match)).not.toContain('enterDoor');
  });
  it('expels what is inside by the entrance when it ends', () => {
    const match = built();
    act(match, 'a', 'enterDoor', { which: work(match) });
    rule(match, 'a', 'advanceTime', { seconds: 86400 });
    expect([fields(match, 'a').plane, fields(match, 'a').pos]).toEqual(['material', cell(1, 1)]);
  });
});

describe('Major Image', () => {
  it('lays an image up to a 20-foot Cube that does no damage, until dispelled from a level 4 slot', () => {
    const match = duel(['major-image'], {}, { at: [6, 2] }, open);
    act(match, 'a', 'castAt', { spell: 'major-image', mark: 'b', slot: 4 });
    expect([lost(match, 'b'), works(match)[0].concentration, works(match)[0].imaged.length > 0]).toEqual([0, false, true]);
  });
});
