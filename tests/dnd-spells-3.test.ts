// The spells from Gate to Meld into Stone (SRD 5.2): `modules/spells-3*.yaml` and `content/spells-3.yaml`.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, offers, rule, table, targets, value, type Table, type Who } from './dnd-table.ts';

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
    entities.push({ id, kind: entry.kind, fields: entry.fields });
    for (const option of entry.fields.options ?? []) add(option);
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
  it('gives an extra action for one attack, a Dash, Disengage, Hide or Utilize', () => {
    const match = hasted();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'quickAction', { what: 'dash' });
    expect([fields(match, 'a').movement, fields(match, 'a').action, offers(match).includes('quickAction')]).toEqual([120, 1, false]);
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
    act(match, 'a', 'cast', { spell: 'magic-missile', target: 'b', slot: 1 });
    while (offers(match).includes('aim')) act(match, 'a', 'aim', { target: 'b' });
    expect(has(match, 'b', 'incapacitated')).toBe(false);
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
    const match = duel(['jump'], {}, { at: [9, 0] });
    act(match, 'a', 'cast', { spell: 'jump', target: 'a' });
    act(match, 'a', 'leap', { to: cell(6, 2) });
    expect([fields(match, 'a').pos, fields(match, 'a').movement, offers(match).includes('leap')]).toEqual([cell(6, 2), 20, false]);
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
    pick(match, '21');
    pick(match, 'a');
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
    const { match, id } = insect('giant-spider', [15, 1]);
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
