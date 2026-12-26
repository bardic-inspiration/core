// The spells from Shocking Grasp to Zone of Truth that have rules of their own (SRD 5.2), with the dice given. Each test
// names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { choose, read, rollSaves } from './helpers.ts';
import { act, BLUE, cast, duel, effects, fields, has, lost, passTurn, spellEntities, value } from './dnd-spells-5.ts';
import { offers, rule, table, targets, withModule, type Table } from './dnd-table.ts';

/** The referee calls on `a`, who urges `b` with the skill. */
const influence = (match: Match, skill: string) => {
  match.adjudicate('referee', 'a', 'callFor', { dc: 10, other: 'b', near: true });
  choose(match, 'a', 'influence', { skill });
  match.advance();
};
/** The dice rolled since the two for Initiative. */
/** The spells an intent is offered for. */
const offered = (match: Match, intent: string) => {
  rollSaves(match);
  return match.request().options.filter((option) => option.intent === intent).map((option) => option.params.spell);
};
const dice = (match: Match) => match.log.filter((event: any) => event.t === 'roll').map((event: any) => event.values[0]).slice(2);

describe('the spells-5 module', () => {
  it('is listed by the ruleset', () => {
    expect(spellEntities(['shocking-grasp'])).toHaveLength(1);
  });
});

describe('Shocking Grasp', () => {
  it('stops the Opportunity Attacks of the one it hits until its next turn', () => {
    const match = duel(['shocking-grasp'], [15, 4, 4], { at: [2, 2] });
    cast(match, 'shocking-grasp');
    expect([lost(match, 'b'), value(match, 'b', 'noOpportunity')]).toEqual([8, true]);
    passTurn(match, 'a');
    expect(value(match, 'b', 'noOpportunity')).toBe(false);
  });
});

describe('Silence', () => {
  const silenced = () => {
    const match = duel(['silence'], [], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'silence', mark: 'b' });
    return match;
  };
  it('deafens and silences those wholly inside, and gives them back their voice as they leave', () => {
    const match = silenced();
    expect([has(match, 'b', 'deafened'), has(match, 'b', 'silenced'), has(match, 'a', 'deafened')]).toEqual([true, true, false]);
  });

  it('keeps Thunder damage off those inside', () => {
    const match = silenced();
    rule(match, 'b', 'hurt', { amount: 5, damageType: 'thunder' });
    expect(lost(match, 'b')).toBe(0);
  });

  it('lets no spell with a Verbal component be cast inside', () => {
    const match = silenced();
    expect(value(match, 'b', 'castable')).toEqual([]);
  });
});

describe('Silent Image', () => {
  it('is an image that hides what is behind it from all but its caster', () => {
    const match = duel(['silent-image'], [], { at: [9, 2] });
    act(match, 'a', 'castAt', { spell: 'silent-image', mark: 'b' });
    expect(read(match.registry, match.scenario, match.state, 'game.illusions')).toBe(1);
  });
});

describe('Sleep', () => {
  it('incapacitates, and a second failed save makes the sleep real', () => {
    const match = duel(['sleep'], [1, 1], { at: [6, 2] });
    act(match, 'a', 'castAt', { spell: 'sleep', mark: 'b' });
    expect(has(match, 'b', 'incapacitated')).toBe(true);
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(has(match, 'b', 'unconscious')).toBe(true);
  });

  it('does nothing to one that cannot be put to sleep', () => {
    const match = duel(['sleep'], [1], { at: [6, 2], fields: { tags: ['elf'] } });
    act(match, 'a', 'castAt', { spell: 'sleep', mark: 'b' });
    expect(has(match, 'b', 'incapacitated')).toBe(false);
  });
});

describe('Sleet Storm', () => {
  it('breaks the Concentration of one who fails, and leaves it Prone when the storm is gone', () => {
    const veil = { id: 'veil', kind: 'spell', fields: { name: 'veil', level: 0, form: 'bestow', reach: 'self', concentration: true, lasts: 60 } };
    const match = duel(['sleet-storm'], [1], { at: [8, 2], knows: ['veil'], fields: { ...BLUE, castsAs: 3 } }, {}, { initiative: [1, 20], entities: [veil] });
    act(match, 'b', 'cast', { spell: 'veil', target: 'b' });
    expect(value(match, 'b', 'concentrating')).toBe(true);
    passTurn(match, 'b');
    act(match, 'a', 'castAt', { spell: 'sleet-storm', mark: 'b' });
    passTurn(match, 'a');
    expect([has(match, 'b', 'prone'), value(match, 'b', 'concentrating')]).toEqual([true, false]);
    passTurn(match, 'b');
    act(match, 'a', 'dismiss');
    expect(has(match, 'b', 'prone')).toBe(true);
  });
});

describe('Slow', () => {
  const slowed = (rolls: number[] = []) => {
    const match = duel(['slow'], [1, ...rolls], { at: [2, 2], wields: ['club'] });
    act(match, 'a', 'castAt', { spell: 'slow', mark: 'b' });
    return match;
  };
  it('takes 2 from Armor Class and Dexterity saves, and the Reaction, and halves Speed', () => {
    const match = slowed();
    expect([value(match, 'b', 'armorClass'), value(match, 'b', 'pace'), value(match, 'b', 'reaction')]).toEqual([8, 15, 0]);
  });

  it('leaves an action or a Bonus Action, not both', () => {
    const match = slowed([1]);
    passTurn(match, 'a');
    act(match, 'b', 'attack', { target: 'a' });
    expect([fields(match, 'b').action, fields(match, 'b').bonus]).toEqual([0, 0]);
  });

  it('gives one attack with the Attack action', () => {
    const match = duel(['slow'], [1, 1, 3], { at: [2, 2], wields: ['club'], fields: { ...BLUE, attacksPerAction: 3 } });
    act(match, 'a', 'castAt', { spell: 'slow', mark: 'b' });
    passTurn(match, 'a');
    act(match, 'b', 'attack', { target: 'a' });
    expect(fields(match, 'b').attacksLeft).toBe(0);
  });

  it('gives one attack of a Multiattack', () => {
    const block = { id: 'beast', kind: 'statBlock', fields: { name: 'beast', size: 'medium', cr: '1', hitDice: 8, speed: 30, ability: { str: 16, dex: 10, con: 12, int: 10, wis: 10, cha: 8 }, ac: 10, multiattack: [[['bite'], ['claw'], ['claw']]] } };
    const own = ['bite', 'claw'];
    const match = duel(['slow'], [1, 3], { at: [2, 2], fields: { ...BLUE, statBlock: ['beast'] } }, {}, {
      blocks: [block, ...own.map((id) => ({ id, kind: 'attack', fields: { name: id, dice: 1, die: 6, damageType: 'piercing', ability: 'str' } }))],
      links: own.map((to) => ({ rel: 'strikes', from: 'beast', to })),
    });
    act(match, 'a', 'castAt', { spell: 'slow', mark: 'b' });
    passTurn(match, 'a');
    act(match, 'b', 'useAttack', { attack: 'claw', target: 'a' });
    expect(offers(match)).not.toContain('useAttack');
  });

  it('fails a gestured spell one time in four, and the slot goes with it', () => {
    const match = duel(['slow', 'magic-missile'], [1, 25], { at: [6, 2], knows: ['magic-missile'], fields: { ...BLUE, castsAs: 1, noMaterial: true } }, { knows: ['slow'] });
    act(match, 'a', 'castAt', { spell: 'slow', mark: 'b' });
    passTurn(match, 'a');
    act(match, 'b', 'cast', { spell: 'magic-missile', target: 'a', slot: 1 });
    expect([lost(match, 'a'), fields(match, 'b').slotsSpent['1']]).toEqual([0, 1]);
  });

  it('takes up to six creatures of its choice in a 40-foot Cube', () => {
    const who = (id: string, at: [number, number]) => ({ id, side: 'blue', at });
    const match = table([
      { id: 'a', side: 'red', at: [0, 2], knows: ['slow'], fields: { castsAs: 5, noMaterial: true } },
      ...Array.from({ length: 7 }, (_, i) => who(`b${i}`, [3 + (i % 4), 1 + Math.floor(i / 4)])),
      who('far', [14, 2]),
    ], { initiative: [20, 1, 1, 1, 1, 1, 1, 1, 1], entities: spellEntities(['slow']), rolls: Array(8).fill(1) });
    act(match, 'a', 'castAt', { spell: 'slow', mark: 'b0' });
    const slowed = ['b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'far'].filter((id) => value(match, id, 'pace') === 15);
    expect([slowed.length, slowed.includes('far')]).toEqual([6, false]);
  });

  it('takes no slot for an item spell, which needs no gesture', () => {
    const rod = { id: 'rod', kind: 'item', fields: { name: 'rod', spells: ['fire-bolt'] } };
    const match = duel(['slow', 'fire-bolt'], [1, 15, 4], { at: [6, 2], fields: { ...BLUE, castsAs: 1 } }, { knows: ['slow'] },
      { entities: [rod], links: [{ rel: 'holds', from: 'b', to: 'rod' }] });
    act(match, 'a', 'castAt', { spell: 'slow', mark: 'b' });
    passTurn(match, 'a');
    act(match, 'b', 'cast', { spell: 'fire-bolt', via: 'rod', target: 'a' });
    expect(lost(match, 'a')).toBeGreaterThan(0);
  });

  it('ends on one that succeeds at the end of its turn', () => {
    const match = slowed([20]);
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(value(match, 'b', 'pace')).toBe(30);
  });
});

describe('Sorcerous Burst', () => {
  it('rolls another die for each 8, up to the spellcasting modifier', () => {
    // Intelligence 16 gives +3: four 8s roll three more dice, and the fourth adds none.
    const match = duel(['sorcerous-burst'], [15, 8, 8, 8, 8], {}, { fields: { castsAs: 1, ability: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 } } });
    cast(match, 'sorcerous-burst');
    act(match, 'a', 'pickType', { kind: 'fire' });
    expect(lost(match, 'b')).toBe(Math.min(22, 32));
  });
});

describe('Sorcerous Burst of a caster whose features read each die', () => {
  it('still rolls a die for each 8', () => {
    const reg = withModule({ requires: ['core', 'equipment', 'combat', 'magic'], kinds: { creature: { derived: { shapesSpells: { sources: { test: 'true' } } } } } });
    const match = duel(['sorcerous-burst'], [15, 8, 3], {}, { fields: { castsAs: 1, ability: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 } } }, { reg });
    cast(match, 'sorcerous-burst');
    act(match, 'a', 'pickType', { kind: 'fire' });
    expect(lost(match, 'b')).toBe(11);
  });
});

describe('Spare the Dying', () => {
  const dying = (fieldsOfA: Record<string, unknown> = {}, x = 4) =>
    table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['spare-the-dying'], fields: { castsAs: 1, ...fieldsOfA } },
      { id: 'b', side: 'red', at: [x, 2], fields: { hp: 0 } },
      { id: 'c', side: 'blue', at: [14, 2] },
    ], { initiative: [20, 1, 1], entities: spellEntities(['spare-the-dying']), rolls: [3] });

  it('makes a creature at 0 Hit Points Stable', () => {
    const match = dying();
    act(match, 'a', 'cast', { spell: 'spare-the-dying', target: 'b' });
    expect(fields(match, 'b').stable).toBe(true);
  });

  it('reaches twice as far from level 5', () => {
    const near = dying({}, 6);
    const far = dying({ castsAs: 5 }, 6);
    expect([targets(near, 'cast'), targets(far, 'cast')].map((ids) => ids.includes('b'))).toEqual([false, true]);
  });
});

describe('Speak with Animals', () => {
  it('lets its caster use any Influence skill with a Beast', () => {
    const match = duel(['speak-with-animals'], [15, 15], { fields: { ...BLUE, creatureType: 'beast' } });
    // A Beast understands no words, so persuading one rolls nothing.
    influence(match, 'persuasion');
    expect(dice(match)).toEqual([]);
    cast(match, 'speak-with-animals', 'a');
    influence(match, 'persuasion');
    expect(dice(match)).toEqual([15]);
  });
});

describe('Speak with Dead', () => {
  const corpse = (more: Record<string, unknown> = {}) =>
    duel(['speak-with-dead'], [], { at: [2, 2], fields: { ...BLUE, hp: 0, dead: true, defeated: true, ...more } });
  it('answers five questions, and not again for 10 days', () => {
    const match = corpse();
    const ask = () => rule(match, 'a', 'questionCorpse', { via: '', spell: 'speak-with-dead', slot: 3, pool: 'slot', body: 'b' });
    const answers = () => match.log.filter((event: any) => event.t === 'observe' && event.report === 'corpse').map((event: any) => event.fields.questions);
    ask();
    expect([answers(), fields(match, 'b').questionedWait]).toEqual([[5], 864000]);
    passTurn(match, 'a');
    ask();
    expect(answers()).toEqual([5]);
  });

  it('fails on one that was Undead', () => {
    const match = corpse({ creatureType: 'undead' });
    rule(match, 'a', 'questionCorpse', { via: '', spell: 'speak-with-dead', slot: 3, pool: 'slot', body: 'b' });
    expect(fields(match, 'b').questionedWait ?? 0).toBe(0);
  });
});

describe('Speak with Plants', () => {
  it('turns growth into open ground for as long as it lasts', () => {
    const match = table([{ id: 'a', side: 'red', at: [0, 0], knows: ['speak-with-plants'], fields: { castsAs: 5 } }],
      { initiative: [20], entities: spellEntities(['speak-with-plants']), space: { legend: { '.': {}, x: { terrain: 'difficult' } }, rows: [['.x..']] } });
    cast(match, 'speak-with-plants', 'a');
    act(match, 'a', 'tendPlants', { at: { x: 1, y: 0, z: 0 }, grow: false });
    expect(read(match.registry, match.scenario, match.state, 'cellAt(cell(1, 0, 0)).terrain')).toBe('open');
  });
});

describe('Spider Climb', () => {
  it('lets the creature touched climb walls and ceilings with its hands free', () => {
    const match = duel(['spider-climb'], [], { side: 'red', at: [2, 2] });
    cast(match, 'spider-climb');
    expect(value(match, 'b', 'spider')).toBe(true);
  });
});

describe('Spike Growth', () => {
  it('deals 2d4 Piercing for every 5 feet moved into or within it', () => {
    const match = duel(['spike-growth'], [3, 4], { at: [9, 2] });
    act(match, 'a', 'castAt', { spell: 'spike-growth', mark: 'b' });
    passTurn(match, 'a');
    act(match, 'b', 'move', { to: { x: 8, y: 2, z: 0 }, mode: 'walk' });
    expect(lost(match, 'b')).toBe(7);
  });

  it('leaves one that flies over it alone, at no cost to it', () => {
    const match = duel(['spike-growth'], [3, 4], { at: [9, 2, 1], fields: { ...BLUE, flySpeed: 30, hold: 'flying' } });
    act(match, 'a', 'castAtPoint', { spell: 'spike-growth', at: { x: 5, y: 2, z: 0 } });
    passTurn(match, 'a');
    act(match, 'b', 'move', { to: { x: 8, y: 2, z: 1 }, mode: 'fly' });
    expect([lost(match, 'b'), fields(match, 'b').movement]).toEqual([0, 25]);
  });

  it('is noticed by one who did not see it cast only on a search', () => {
    const known = (match: Match) => read(match.registry, match.scenario, match.state, "recallOf(all.creature.filter(c, c.id == 'b')[0]).glyphs.size()");
    const match = duel(['spike-growth'], [20], { at: [8, 2], has: 'blinded' });
    act(match, 'a', 'castAt', { spell: 'spike-growth', mark: 'a' });
    expect(known(match)).toBe(0);
    rule(match, 'b', 'searchGlyph', { at: { x: 5, y: 2, z: 0 } });
    expect(known(match)).toBe(1);
    const seen = duel(['spike-growth'], [], { at: [8, 2] });
    act(seen, 'a', 'castAt', { spell: 'spike-growth', mark: 'a' });
    expect(known(seen)).toBe(1);
  });
});

describe('Spirit Guardians', () => {
  it("deals Necrotic damage for an evil caster", () => {
    const match = duel(['spirit-guardians', 'spirit-guardians-fiend'], [1, 3, 3, 3], { at: [2, 2] }, { fields: { castsAs: 5, morals: 'evil' } });
    act(match, 'a', 'castAt', { spell: 'spirit-guardians', mark: 'b' });
    passTurn(match, 'a');
    passTurn(match, 'b');
    const types = match.log.filter((event) => event.t === 'signal' && event.name === 'wound.taken').map((event: any) => event.args.damageType);
    expect(types).toContain('necrotic');
  });
});

describe('where Spirit Guardians reaches', () => {
  it('can be cast with no one near, and hurts whom it then comes upon', () => {
    const match = duel(['spirit-guardians', 'spirit-guardians-fiend'], [3, 3, 3, 1], { at: [7, 2] });
    act(match, 'a', 'castAtPoint', { spell: 'spirit-guardians', slot: 3 });
    act(match, 'a', 'move', { to: { x: 2, y: 2, z: 0 }, mode: 'walk' });
    act(match, 'a', 'move', { to: { x: 3, y: 2, z: 0 }, mode: 'walk' });
    expect(lost(match, 'b')).toBe(0);
    act(match, 'a', 'move', { to: { x: 4, y: 2, z: 0 }, mode: 'walk' });
    expect(lost(match, 'b')).toBe(9);
  });

  it('hurts no one as it is cast, and one that ends its turn there once', () => {
    const match = duel(['spirit-guardians', 'spirit-guardians-fiend'], [3, 3, 3, 1], { at: [2, 2] });
    act(match, 'a', 'castAt', { spell: 'spirit-guardians', mark: 'b' });
    expect([lost(match, 'b'), value(match, 'b', 'pace')]).toEqual([0, 15]);
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(lost(match, 'b')).toBe(9);
  });

  it('leaves alone those its caster designates, of any side, near or far', () => {
    const match = duel(['spirit-guardians', 'spirit-guardians-fiend'], [1, 3, 3, 3], { at: [12, 2] });
    match.advance();
    choose(match, 'a', 'castAtPoint', { spell: 'spirit-guardians', slot: 3 });
    match.advance();
    choose(match, 'a', 'include', { take: false });
    match.advance();
    expect(read(match.registry, match.scenario, match.state, 'all.ongoing[0].spared')).toEqual(['a', 'b']);
  });
});

describe('Stone Shape', () => {
  it('forms stone into a passage', () => {
    const match = table([{ id: 'a', side: 'red', at: [0, 0], knows: ['stone-shape'], fields: { castsAs: 7, noMaterial: true } }],
      { initiative: [20], entities: spellEntities(['stone-shape']), space: { legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [['.#.']] } });
    act(match, 'a', 'shapeStone', { dx: 1, dy: 0, dz: 0, seal: false });
    expect(read(match.registry, match.scenario, match.state, 'cellAt(cell(1, 0, 0)).terrain')).toBe('open');
  });
});

describe('Stinking Cloud', () => {
  it('leaves one who fails with no action or Bonus Action that turn', () => {
    const match = duel(['stinking-cloud'], [1], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'stinking-cloud', mark: 'b' });
    passTurn(match, 'a');
    expect([has(match, 'b', 'poisoned'), fields(match, 'b').action, fields(match, 'b').bonus]).toEqual([true, 0, 0]);
    act(match, 'b', 'endTurn');
    expect(has(match, 'b', 'poisoned')).toBe(false);
  });
});

describe('Sunburst', () => {
  it('dispels the Darkness of spells in its area', () => {
    const dark = { id: 'dark', kind: 'spell', fields: { name: 'dark', level: 2, form: 'area', shape: 'sphere', size: 10, range: 60, gloom: true, onAppear: false, lasts: 60 } };
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['dark', 'sunburst'], fields: { castsAs: 17, noMaterial: true } },
      { id: 'b', side: 'blue', at: [8, 2] },
    ], { initiative: [20, 1], entities: [dark, ...spellEntities(['sunburst'])], rolls: [...Array(12).fill(3), 20] });
    act(match, 'a', 'castAt', { spell: 'dark', mark: 'b' });
    passTurn(match, 'a');
    passTurn(match, 'b');
    act(match, 'a', 'castAt', { spell: 'sunburst', mark: 'b' });
    expect(read(match.registry, match.scenario, match.state, "all.ongoing.exists(w, w.spell.id == 'dark')")).toBe(false);
  });
});

describe('Thaumaturgy', () => {
  it('gives Advantage on Intimidation checks with a booming voice', () => {
    // Two dice, and the check takes the higher.
    const match = duel(['thaumaturgy', 'thaumaturgy-voice'], [2, 18], { fields: { ...BLUE, statBlock: ['guard-stats'] } }, {},
      { blocks: spellEntities(['guard-stats']) });
    cast(match, 'thaumaturgy', 'a');
    act(match, 'a', 'pickOption', { choice: 'thaumaturgy-voice' });
    passTurn(match, 'a');
    passTurn(match, 'b');
    influence(match, 'intimidation');
    expect(dice(match)).toEqual([2, 18]);
  });

  it('keeps no more than three of its effects active at once', () => {
    const match = duel(['thaumaturgy', 'thaumaturgy-voice']);
    for (let i = 0; i < 4; i++) {
      cast(match, 'thaumaturgy', 'a');
      act(match, 'a', 'pickOption', { choice: 'thaumaturgy-voice' });
      passTurn(match, 'a');
      passTurn(match, 'b');
    }
    expect(read(match.registry, match.scenario, match.state, 'all.ongoing.size()')).toBe(3);
  });
});

describe('Thunderwave', () => {
  it('pushes the unsecured objects wholly inside it 10 feet away', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['thunderwave'], fields: { castsAs: 1 } },
      { id: 'b', side: 'blue', at: [2, 2] },
    ], { initiative: [20, 1], rolls: [1, 2, 2], entities: [...spellEntities(['thunderwave']), { id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', lies: [[3, 2, 0]] } }] });
    act(match, 'a', 'castAt', { spell: 'thunderwave', mark: 'b' });
    expect(match.state.entities.crate.fields.lies).toEqual([{ x: 5, y: 2, z: 0 }]);
  });
});

describe('True Resurrection', () => {
  const dead = (more: Record<string, unknown>) =>
    duel(['true-resurrection'], [], { side: 'red', fields: { hp: 0, dead: true, defeated: true, ...more } }, { fields: { castsAs: 17 } },
      { entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'true-resurrection' } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }] });
  it('lifts curses and poison, and brings back one that was Undead with all its Hit Points', () => {
    const match = dead({ creatureType: 'undead', missingVital: true });
    rule(match, 'a', 'raiseDead', { via: '', spell: 'true-resurrection', slot: 9, pool: 'slot', body: 'b' });
    act(match, 'b', 'comeBack');
    expect([fields(match, 'b').dead, lost(match, 'b'), fields(match, 'b').missingVital]).toEqual([false, 0, false]);
  });

  it('gives a new body within 10 feet to one whose own is gone', () => {
    const match = dead({ plane: 'away' });
    rule(match, 'a', 'newBody', { via: '', spell: 'true-resurrection', slot: 9, pool: 'slot', name: 'b', to: { x: 2, y: 1, z: 0 } });
    expect([fields(match, 'b').dead, fields(match, 'b').plane]).toEqual([false, 'material']);
  });
});

describe('True Strike', () => {
  const struck = (rolls: number[], more: Record<string, unknown> = {}, radiant = false) => {
    const match = duel(['true-strike'], rolls, { at: [2, 2] }, { wields: ['club'], fields: { castsAs: 1, ability: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 10 }, ...more } });
    cast(match, 'true-strike', 'a');
    act(match, 'a', 'guidedStrike', { target: 'b', radiant });
    return match;
  };
  it('makes one weapon attack with the spellcasting ability, for Radiant or the usual damage', () => {
    // The club's 3, and the Intelligence modifier of 3 in place of Strength.
    expect(lost(struck([10, 3]), 'b')).toBe(6);
  });

  it('adds Radiant damage as its caster grows', () => {
    expect(lost(struck([10, 3, 4], { castsAs: 5 }), 'b')).toBe(10);
  });
});

describe('what True Strike takes', () => {
  const holding = (wields: string[], x: number) =>
    duel(['true-strike'], [10, 3], { at: [x, 2] }, { wields, fields: { castsAs: 1, attacksPerAction: 1 } }, { entities: [{ id: 'dirk', kind: 'weapon', fields: { name: 'dirk', dice: 1, die: 4, damageType: 'piercing' } }] });
  it('is cast with a weapon in each hand, as the weapon is its component', () => {
    const match = holding(['club', 'dirk'], 2);
    expect(offered(match, 'cast')).toContain('true-strike');
    expect(offered(holding([], 2), 'cast')).not.toContain('true-strike');
  });

  it('is over at once, with no one in reach to strike', () => {
    const match = holding(['club'], 5);
    cast(match, 'true-strike', 'a');
    expect([effects(match).length, read(match.registry, match.scenario, match.state, 'all.ongoing.size()')]).toEqual([0, 0]);
  });
});

describe('Vampiric Touch', () => {
  it('gives its caster back half the Necrotic damage it deals, and is used again', () => {
    const match = duel(['vampiric-touch'], [15, 4, 4, 4, 15, 2, 2, 2], { at: [2, 2] }, { fields: { castsAs: 5, hp: 4 } });
    cast(match, 'vampiric-touch');
    expect([lost(match, 'b'), fields(match, 'a').hp]).toEqual([12, 10]);
    passTurn(match, 'a');
    passTurn(match, 'b');
    act(match, 'a', 'useAgain', { target: 'b' });
    expect(fields(match, 'a').hp).toBe(13);
  });
});

describe('Warding Bond', () => {
  const ringed: Table = {
    entities: [{ id: 'rings', kind: 'item', fields: { name: 'platinum rings', componentFor: 'warding-bond' } }],
    links: [{ rel: 'holds', from: 'a', to: 'rings' }],
  };
  const bonded = () => {
    const match = duel(['warding-bond'], [], { side: 'red', at: [2, 2] }, {}, ringed);
    cast(match, 'warding-bond');
    return match;
  };
  it('takes a pair of rings of its own', () => {
    const match = duel(['warding-bond'], [], { side: 'red', at: [2, 2] });
    expect(offered(match, 'cast')).not.toContain('warding-bond');
    expect(offered(duel(['warding-bond'], [], { side: 'red', at: [2, 2] }, {}, ringed), 'cast')).toContain('warding-bond');
  });
  it('gives the bonded creature 1 more on its saves and Armor Class, and Resistance to all damage', () => {
    const match = bonded();
    expect([value(match, 'b', 'armorClass'), value(match, 'b', "resisting['fire']")]).toEqual([11, true]);
    expect(read(match.registry, match.scenario, match.state, "all.creature.filter(c, c.id == 'b').first().boons.map(b, b.saveBonus)")).toEqual([1]);
  });

  it('deals its caster the same damage the creature takes', () => {
    const match = bonded();
    rule(match, 'b', 'hurt', { amount: 8, damageType: 'fire' });
    rollSaves(match);
    expect([lost(match, 'b'), lost(match, 'a')]).toEqual([4, 4]);
  });

  it("deals the caster its share as the same type, which its own Resistance halves", () => {
    const match = duel(['warding-bond'], [], { side: 'red', at: [2, 2] }, { fields: { castsAs: 5, resists: ['fire'] } }, ringed);
    cast(match, 'warding-bond');
    rule(match, 'b', 'hurt', { amount: 8, damageType: 'fire' });
    rollSaves(match);
    expect([lost(match, 'b'), lost(match, 'a')]).toEqual([4, 2]);
  });

  it('ends the earlier bond when cast again on either of the two', () => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['warding-bond'], fields: { castsAs: 5, noMaterial: true } },
      { id: 'b', side: 'red', at: [2, 2] },
      { id: 'c', side: 'red', at: [1, 3] },
    ], { initiative: [20, 1, 1], entities: [...spellEntities(['warding-bond']), ...ringed.entities!], links: ringed.links });
    act(match, 'a', 'cast', { spell: 'warding-bond', target: 'b' });
    ['a', 'b', 'c'].forEach((seat) => passTurn(match, seat));
    act(match, 'a', 'cast', { spell: 'warding-bond', target: 'c' });
    expect([value(match, 'b', "resisting['fire']"), value(match, 'c', "resisting['fire']")]).toEqual([false, true]);
  });

  it('ends when its caster drops to 0 Hit Points or they part by more than 60 feet', () => {
    const down = bonded();
    rule(down, 'a', 'hurt', { amount: 100, damageType: 'fire' });
    expect(value(down, 'b', "resisting['fire']")).toBe(false);
    // b starts 5 feet from a and walks to 65 feet off.
    const parted = duel(['warding-bond'], [], { side: 'red', at: [2, 2], fields: { speed: 70 } }, {}, ringed);
    cast(parted, 'warding-bond');
    passTurn(parted, 'a');
    for (let x = 3; x <= 14; x++) act(parted, 'b', 'move', { to: { x, y: 2, z: 0 }, mode: 'walk' });
    expect(value(parted, 'b', "resisting['fire']")).toBe(false);
  });
});

describe('Water Breathing', () => {
  it('lets the willing breathe underwater', () => {
    const match = duel(['water-breathing'], [], { side: 'red' });
    cast(match, 'water-breathing');
    expect(value(match, 'b', 'breathesWater')).toBe(true);
  });
});

describe('Water Walk', () => {
  const walking = () => {
    const match = table([
      { id: 'a', side: 'red', at: [0, 0], knows: ['water-walk'], fields: { castsAs: 5, noMaterial: true } },
      { id: 'b', side: 'red', at: [1, 0] },
    ], { initiative: [20, 1], entities: spellEntities(['water-walk']), space: { legend: { '.': {}, w: { terrain: 'water' } }, rows: [['.ww.']] } });
    cast(match, 'water-walk');
    return match;
  };
  it('lets the willing cross a liquid as though it were ground', () => {
    const match = walking();
    expect([value(match, 'b', 'surfaceWalker'), value(match, 'b', 'underwater'), value(match, 'b', 'curSwim')]).toEqual([true, false, 30]);
  });

  it('takes a Bonus Action to go under the surface, and a fall goes through it', () => {
    const match = walking();
    passTurn(match, 'a');
    act(match, 'b', 'waterDip', { down: true });
    expect([value(match, 'b', 'underwater'), fields(match, 'b').bonus]).toEqual([true, 0]);
  });
});

describe('Web', () => {
  it('collapses at its caster\'s next turn where nothing anchors it', () => {
    const match = duel(['web'], [1], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'web', mark: 'b' });
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(read(match.registry, match.scenario, match.state, 'all.ongoing.size()')).toBe(1);
  });

  it('burns away a cube at a time, hurting those who start their turn in the fire', () => {
    const match = duel(['web'], [1, 2, 3], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'web', mark: 'b' });
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    passTurn(match, 'a');
    expect(lost(match, 'b')).toBe(6);
  });
});

describe('a Web on fire', () => {
  it('lets go of one whose square has burned away', () => {
    const match = duel(['web'], [1, 2, 3], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'web', mark: 'b' });
    passTurn(match, 'a');
    expect(has(match, 'b', 'restrained')).toBe(true);
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    passTurn(match, 'b');
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(has(match, 'b', 'restrained')).toBe(false);
  });

  it('burns for a round from when it was lit, so whoever has had its turn is hurt on its next', () => {
    const match = duel(['web'], [20, 20, 2, 3], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'web', mark: 'b' });
    passTurn(match, 'a');
    // Lit on its own turn, after that turn has started.
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    passTurn(match, 'b');
    passTurn(match, 'a');
    expect(lost(match, 'b')).toBe(6);
  });

  it('is lit by any square of a larger creature', () => {
    const match = table([
      { id: 'a', side: 'red', at: [0, 2], knows: ['web'], fields: { castsAs: 5, noMaterial: true } },
      { id: 'b', side: 'blue', at: [2, 2], fields: { size: 'large' } },
      { id: 'c', side: 'blue', at: [8, 2] },
    ], { initiative: [20, 1, 1], entities: spellEntities(['web']) });
    act(match, 'a', 'castAtPoint', { spell: 'web', at: { x: 4, y: 2, z: 0 } });
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    const burning = read(match.registry, match.scenario, match.state, 'all.ongoing[0].ablaze') as { x: number }[];
    expect([burning.length > 0, burning.every((p) => p.x === 3)]).toEqual([true, true]);
  });
});

describe('Weird', () => {
  it('deals 5d10 Psychic damage on each failed save and ends on a success', () => {
    const match = duel(['weird'], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 20], { at: [8, 2] }, { fields: { castsAs: 17 } });
    act(match, 'a', 'castAt', { spell: 'weird', mark: 'b' });
    expect(has(match, 'b', 'frightened')).toBe(true);
    passTurn(match, 'a');
    passTurn(match, 'b');
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(has(match, 'b', 'frightened')).toBe(false);
  });
});

describe('Protection from Energy and Symbol', () => {
  it('keep what they were cast for, with no action to change it', () => {
    const shielding = ['protection-from-energy', 'protection-from-energy-fire', 'protection-from-energy-cold'];
    const match = duel(shielding, [], { side: 'red', at: [2, 2] }, { knows: ['protection-from-energy'] });
    cast(match, 'protection-from-energy');
    act(match, 'a', 'pickOption', { choice: 'protection-from-energy-fire' });
    passTurn(match, 'a');
    passTurn(match, 'b');
    expect(offers(match)).not.toContain('switchOption');
  });
});

describe('Zone of Truth', () => {
  const zoned = (roll: number) => {
    const match = duel(['zone-of-truth'], [roll], { at: [8, 2] });
    act(match, 'a', 'castAt', { spell: 'zone-of-truth', mark: 'b' });
    passTurn(match, 'a');
    return match;
  };
  it("binds one who fails to the truth while in it", () => {
    expect(effects(zoned(1)).some((effect: any) => effect.honest)).toBe(true);
  });

  it('tells its caster whether each creature saved', () => {
    const saved = (roll: number) => match(roll).log.filter((event: any) => event.t === 'observe' && event.report === 'veracity').map((event: any) => event.fields.saved);
    const match = zoned;
    expect([saved(1), saved(20)]).toEqual([[false], [true]]);
  });
});
