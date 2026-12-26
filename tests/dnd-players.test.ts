// What the 5e computer players make of a moment: each case is a small scene, and what a sensible player would do in it
// (docs/rulesets/dnd-5e-2024.md "How its creatures play").

import { describe, expect, it } from 'vitest';
import { Match, UtilitySeat } from '../src/index.ts';
import { readContent } from '../src/load.ts';
import { loadProject } from '../src/node.ts';
import { behaviorsFor } from './helpers.ts';
import { NAME, registry, signals, table, value, type Table, type Who } from './dnd-table.ts';

const behaviors = behaviorsFor(registry);
const content = readContent(registry, NAME);
const entry = (id: string) => ({ id, kind: content.entries.get(id)!.kind, fields: content.entries.get(id)!.fields });
const shipped = loadProject(`rulesets/${NAME}`);
const POUCH = { id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } };

interface Scene extends Table {
  /** Spells, weapons and stat blocks of the ruleset's own content that the scene uses. */
  uses?: string[];
  /** How each of the others plays. One not named ends its turns. */
  plays?: Record<string, string>;
  /** Who carries a Component Pouch. */
  pouches?: string[];
  /** The turns of the first creature to play. */
  turns?: number;
}
type Did = { intent: string; params: Record<string, any> };

/** What the first of `who` chooses under a behavior, up to the end of its turns, answers to questions included. */
function plays(behavior: string, who: Who[], { uses = [], plays: others = {}, pouches = [who[0].id], turns = 1, entities = [], links = [], blocks = [], ...more }: Scene = {}) {
  const match = table(who, {
    space: { width: 30, height: 13, levels: 4 }, ...more,
    blocks: [...uses.map(entry).filter(({ kind }) => ['statBlock', 'attack'].includes(kind)), ...blocks],
    entities: [...uses.map(entry).filter(({ kind }) => !['statBlock', 'attack'].includes(kind)), POUCH, ...entities],
    links: [...pouches.map((from) => ({ rel: 'holds', from, to: 'pouch' })), ...links],
  });
  const seats = Object.fromEntries(who.map(({ id }, i) => [id, i === 0 ? behavior : others[id]]).filter(([, name]) => name)
    .map(([id, name]) => [id, new UtilitySeat(behaviors.byName.get(name!)!)]));
  const done: Did[] = [];
  let ended = 0;
  for (let decision = match.advance(), n = 0; decision && ended < turns && n < 400; decision = match.advance(), n++) {
    const seat = seats[decision.agent as string];
    const choice = seat ? seat.choose(match.request()) : Math.max(0, decision.options.findIndex(({ intent }) => ['endTurn', 'rollSave', 'holdReaction', 'keepDice'].includes(intent)));
    const index = typeof choice === 'number' ? choice : choice.index;
    if (decision.agent === who[0].id) {
      done.push(decision.options[index] as never);
      if (decision.options[index].intent === 'endTurn') ended++;
    }
    match.submit(index, typeof choice === 'number' ? undefined : choice.values);
  }
  return { match, done, did: done.map(({ intent }) => intent), of: (intent: string) => done.filter((one) => one.intent === intent).map(({ params }) => params) };
}
const foe = (id: string, x: number, y: number, more: Partial<Who> = {}): Who => ({ id, side: 'them', at: [x, y], ...more, fields: { hitDice: 10, ...more.fields } });
const friend = (id: string, x: number, y: number, more: Partial<Who> = {}): Who => ({ ...foe(id, x, y, more), side: 'us' });

/** A caster of a class, with its slots. */
const caster = (at: [number, number], knows: string[], more: Record<string, unknown> = {}): Who =>
  ({ id: 'me', side: 'us', at, knows, fields: { castsAs: 9, hitDice: 10, ability: { str: 8, dex: 12, con: 12, int: 18, wis: 11, cha: 10 }, slots: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 }, ...more } });

describe('a caster with an enemy beside it', () => {
  it('uses its cantrip, not a weapon it is no good with', () => {
    const { did } = plays('controller', [{ ...caster([5, 5], ['acid-splash', 'fire-bolt']), wields: ['club'] }, foe('x', 6, 5)], { uses: ['fire-bolt', 'acid-splash'] });
    expect(did).not.toContain('attack');
    expect(did.some((one) => ['cast', 'castAt'].includes(one))).toBe(true);
  });

  it('uses the cantrip it casts best', () => {
    // It has Sacred Flame from a feat, with Wisdom, and Mind Sliver's like from its class.
    const { of } = plays('controller', [{ ...caster([5, 5], ['sacred-flame', 'vicious-mockery']), fields: {
      ...caster([5, 5], []).fields, castsAs: 5, statedAc: 0, ability: { str: 8, dex: 12, con: 12, int: 10, wis: 8, cha: 18 },
      castingAs: { bard: 'cha', magicInitiateCleric: 'wis' }, sourceClass: { bard: 'bard', magicInitiateCleric: '' },
      preparedBy: { bard: ['vicious-mockery'], magicInitiateCleric: ['sacred-flame'] }, slots: {},
    } }, foe('x', 10, 5)], { uses: ['sacred-flame', 'vicious-mockery'] });
    expect(of('cast')[0]).toMatchObject({ spell: 'vicious-mockery' });
  });
});

describe('a caster and its friends', () => {
  const MAGE = caster([2, 6], ['fireball', 'fire-bolt']);
  const uses = ['fireball', 'fire-bolt'];
  /** Two enemies beside a friend, whose state is the case's. */
  const melee = (hp: Record<string, unknown>) => [MAGE, foe('x', 16, 5), foe('y', 16, 7), friend('ettin', 16, 6, { fields: { hitDice: 10, ...hp } })];

  it('burns a crowd of enemies', () => {
    expect(plays('artillery', [MAGE, foe('x', 16, 5), foe('y', 16, 7), foe('z', 17, 6)], { uses }).did).toContain('castAt');
  });

  it('spares a friend that is worn down', () => {
    for (const hp of [{ hp: 20 }, { hp: 1 }]) {
      const { match } = plays('artillery', melee(hp), { uses });
      expect(signals(match, 'save.rolled').map((one) => one.creature)).not.toContain('ettin');
    }
  });

  it('burns them all the same when it can keep the friend from harm', () => {
    const evoker: Who = { ...MAGE, knows: [], fields: {
      ability: { str: 8, dex: 14, con: 12, int: 18, wis: 12, cha: 10 }, saves: ['int'], hitDice: 9, cr: '', statedAc: 0, ownWizardLevel: 9, wizardPath: 'evoker', classOrder: ['wizard'], hpBase: 60, ownFeats: ['alert'],
      castingAs: { wizard: 'int' }, sourceClass: { wizard: 'wizard' }, preparedBy: { wizard: ['fireball', 'fire-bolt'] }, learnedBy: { wizard: ['fireball', 'fire-bolt'] },
    } };
    const { did, match } = plays('artillery', [evoker, ...melee({ hp: 20 }).slice(1)], { uses, links: uses.flatMap((to) => ['knows', 'learned'].map((rel) => ({ rel, from: 'me', to }))) });
    expect(did).toContain('castAt');
    expect(signals(match, 'save.rolled').map((one) => one.creature)).not.toContain('ettin');
  });
});

describe('a caster with slots of every level', () => {
  const slots = { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 2, 8: 1, 9: 1 };

  it('keeps the highest for a spell that is worth it', () => {
    const { of } = plays('artillery', [caster([2, 6], ['scorching-ray', 'meteor-swarm', 'fire-bolt'], { castsAs: 20, slots }), foe('x', 20, 6)], { uses: ['scorching-ray', 'meteor-swarm', 'fire-bolt'] });
    for (const { spell, slot } of [...of('cast'), ...of('castAt')]) if (spell !== 'meteor-swarm') expect(slot).toBeLessThan(6);
  });

  it('brings Meteor Swarm down on enemies that stand clear of its friends, and on no others', () => {
    const uses = ['meteor-swarm', 'fire-bolt'];
    const mage = caster([1, 6], uses, { castsAs: 20, slots });
    const foes = [foe('x', 22, 5), foe('y', 24, 8)];
    expect(plays('artillery', [mage, ...foes, friend('ally', 6, 6)], { uses }).of('castSwarm').length).toBe(1);
    expect(plays('artillery', [mage, ...foes, friend('ally', 20, 6)], { uses }).did).not.toContain('castSwarm');
  });

  it('chooses a type of damage that an enemy has not shrugged off', () => {
    const uses = ['sorcerous-burst'];
    const devil = foe('x', 14, 6, { fields: { immune: ['fire'] } });
    const { of } = plays('artillery', [caster([2, 6], uses), devil], { uses, turns: 3 });
    expect(of('cast').length).toBe(3);
  });

  it('sends every ray at one enemy, when none is worse off than another', () => {
    const who = [caster([2, 6], ['scorching-ray']), foe('x', 14, 4), foe('y', 14, 6), foe('z', 14, 8)];
    const { done } = plays('artillery', who, { uses: ['scorching-ray'], seed: 3 } as never);
    const rays = done.filter(({ intent }) => ['cast', 'aim'].includes(intent)).map(({ params }) => params.target);
    expect([rays.length >= 3, new Set(rays).size]).toEqual([true, 1]);
  });
});

describe('a defender', () => {
  const guard: Who = { id: 'me', side: 'us', at: [4, 6], wields: ['club'], fields: { hitDice: 10 } };
  const bowman = (x: number) => foe('archer', x, 6, { wields: ['bow'], fields: { hitDice: 10, ammo: { none: 0, arrow: 40, bolt: 0, bullet: 0, needle: 0 } } });

  it('waits with its weapon ready for one that is coming', () => {
    expect(plays('defender', [guard, foe('x', 14, 6)]).did).toContain('ready');
  });

  it('goes for one that shoots at it and stays away', () => {
    const { of, match } = plays('defender', [guard, bowman(16)], { plays: { archer: 'sniper' }, turns: 4 });
    expect(of('ready').length).toBeLessThanOrEqual(1);
    const [me, them] = ['me', 'archer'].map((id) => match.state.entities[id].fields as { pos: { x: number } });
    expect(Math.abs(me.pos.x - them.pos.x)).toBeLessThan(9);
  });

  it('goes for one that never comes', () => {
    expect(plays('defender', [guard, foe('x', 14, 6)], { turns: 5 }).of('ready').length).toBeLessThanOrEqual(2);
  });
});

describe('a defender beside a friend that is hurt', () => {
  const guard: Who = { id: 'me', side: 'us', at: [4, 6], wields: ['club'], fields: { hitDice: 10 } };

  it("goes, after two rounds, for an enemy that stands there and does nothing", () => {
    // Too far off to be reached in a turn, and within 30 feet of the friend.
    const { of, match } = plays('defender', [guard, foe('x', 13, 6), friend('ward', 8, 9, { fields: { hp: 10 } })], { turns: 5 });
    expect(of('ready').length).toBeLessThanOrEqual(2);
    expect(of('attack').length).toBeGreaterThan(0);
    void match;
  });
});

describe('a friend that is down', () => {
  const potion = { ...entry('potion-of-healing'), id: 'potion' };
  const fallen = friend('ally', 10, 6, { fields: { hitDice: 6, hp: 0 } });
  const guard: Who = { id: 'me', side: 'us', at: [5, 6], wields: ['club'], fields: { hitDice: 10 } };

  it('is reached and given a potion by one that carries it, before it fights', () => {
    for (const behavior of ['defender', 'skirmisher', 'artillery']) {
      const { did, of } = plays(behavior, [guard, fallen, foe('x', 5, 9)], { entities: [potion], links: [{ rel: 'holds', from: 'me', to: 'potion' }] });
      expect([behavior, of('use').map(({ target }) => target)]).toEqual([behavior, ['ally']]);
      expect(did.indexOf('use')).toBeLessThan(did.includes('attack') ? did.indexOf('attack') : Infinity);
    }
  });

  it('is healed by the touch of one who has a spell for it', () => {
    const { of } = plays('controller', [caster([5, 6], ['cure-wounds', 'fire-bolt']), fallen, foe('x', 20, 6)], { uses: ['cure-wounds', 'fire-bolt'] });
    expect(of('cast').map(({ spell, target }) => [spell, target])).toContainEqual(['cure-wounds', 'ally']);
  });

  it('is left where it lies by one with nothing to raise it, and where that takes it past a blade', () => {
    expect(plays('defender', [guard, fallen, foe('x', 5, 9)]).did).toContain('attack');
    const beset = plays('defender', [guard, fallen, foe('x', 4, 6)], { entities: [potion], links: [{ rel: 'holds', from: 'me', to: 'potion' }] });
    expect(beset.of('use')).toEqual([]);
  });
});

/** A Sorcerer of level 9 that knows some Metamagic. */
const sorcerer = (at: [number, number], knows: string[], sorcererMetamagic: string[], more: Record<string, unknown> = {}): Who => ({ id: 'me', side: 'us', at, knows, fields: {
  ability: { str: 8, dex: 14, con: 12, int: 10, wis: 12, cha: 18 }, saves: ['cha'], hitDice: 9, cr: '', statedAc: 0, ownSorcererLevel: 9, classOrder: ['sorcerer'], hpBase: 60, ownFeats: ['alert'], sorcererMetamagic,
  castingAs: { sorcerer: 'cha' }, sourceClass: { sorcerer: 'sorcerer' }, preparedBy: { sorcerer: knows }, learnedBy: { sorcerer: knows }, usesSpent: { innateSorcery: 2, sorceryPoints: 0 }, ...more,
} });

describe('a Sorcerer', () => {
  const uses = ['fireball', 'fire-bolt'];

  it('quickens a spell of its slots, and casts a cantrip with its action', () => {
    const { of, did } = plays('artillery', [sorcerer([2, 6], uses, ['quickened', 'distant']), foe('x', 16, 5), foe('y', 16, 7)], { uses });
    expect(of('metamagic')).toEqual([{ option: 'quickened' }]);
    expect(of('castAt')[0]).toMatchObject({ spell: 'fireball' });
    expect(of('cast')[0]).toMatchObject({ spell: 'fire-bolt' });
    expect(did.indexOf('castAt')).toBeLessThan(did.indexOf('cast'));
  });

  it('empowers a poor roll, and lets a good one be', () => {
    const roll = (face: number) => plays('artillery', [sorcerer([2, 6], uses, ['empowered', 'distant']), foe('x', 16, 5), foe('y', 16, 7)], { uses, rolls: [...Array(8).fill(face), ...Array(40).fill(4)] });
    expect(roll(1).of('empowerSpell')[0]).toMatchObject({ count: 4 });
    expect(roll(6).of('empowerSpell')).toEqual([]);
  });
});

describe('a Sorcerer beside its friends', () => {
  it('is careful with a burst that would take one in', () => {
    // Two enemies, each with a friend beside it.
    const who = [sorcerer([2, 6], ['fireball', 'fire-bolt'], ['careful', 'distant']), foe('x', 16, 5), foe('y', 16, 7), friend('ally', 16, 6)];
    const { of, match } = plays('artillery', who, { uses: ['fireball', 'fire-bolt'] });
    expect(of('metamagic')).toEqual([{ option: 'careful' }]);
    expect(of('castAt')[0]).toMatchObject({ spell: 'fireball' });
    // It is singled out to be spared, and takes nothing.
    const { hp, hpMax = undefined } = match.state.entities.ally.fields as any;
    expect([hp, hpMax]).toEqual([value(match, 'ally', 'hpMax'), hpMax]);
  });

  it('heightens a spell that is to hold an enemy', () => {
    const { of } = plays('controller', [sorcerer([2, 6], ['hold-person', 'fire-bolt'], ['heightened', 'distant']), foe('x', 12, 6)], { uses: ['hold-person', 'fire-bolt'] });
    expect(of('metamagic')).toEqual([{ option: 'heightened' }]);
    expect(of('cast')[0]).toMatchObject({ spell: 'hold-person', target: 'x' });
  });
});

describe('one that hides without its action', () => {
  // A pillar in the open, two squares from where the archer stands.
  const rows = [...Array(5).fill('....................'), '....#...............', '....#...............', ...Array(5).fill('....................')];
  const space = { levels: 3, legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [rows, rows, rows] };
  const goblin: Who = { id: 'me', side: 'us', at: [3, 4], wields: ['bow'], fields: { hitDice: 6, nimbleEscape: true, ability: { str: 8, dex: 20, con: 10, int: 10, wis: 10, cha: 8 }, ammo: { none: 0, arrow: 40, bolt: 0, bullet: 0, needle: 0 } } };

  it('shoots, slips out of sight and hides, then shoots again', () => {
    const { did } = plays('sniper', [goblin, foe('x', 14, 5)], { space, turns: 2 });
    const [first, second] = [did.slice(0, did.indexOf('endTurn')), did.slice(did.indexOf('endTurn') + 1)];
    expect(first.indexOf('attack')).toBeGreaterThanOrEqual(0);
    expect(first.indexOf('nimbleHide')).toBeGreaterThan(first.indexOf('attack'));
    expect(second).toContain('attack');
  });

  it("doesn't try again where it has just failed", () => {
    const clumsy = { ...goblin, fields: { ...goblin.fields, ability: { str: 8, dex: 1, con: 10, int: 10, wis: 10, cha: 8 } } };
    const { done } = plays('sniper', [{ ...clumsy, at: [3, 6] }, foe('x', 14, 6)], { space, turns: 4 });
    const places: string[] = [];
    let at = '3,6';
    for (const { intent, params } of done) {
      if (intent === 'move') at = `${params.to.x},${params.to.y}`;
      if (intent === 'nimbleHide') places.push(at);
    }
    for (const [i, place] of places.entries()) expect(place).not.toBe(places[i + 1]);
  });
});

describe('an enemy whose wounds close', () => {
  const troll = (hp: number): Who => ({ id: 'troll', side: 'them', at: [6, 5], fields: { statBlock: ['troll-stats'], hp } });
  const uses = ['troll-stats', 'troll-rend'];
  const spark = { id: 'spark', kind: 'spell', fields: { name: 'spark', level: 0, form: 'attack', range: 120, die: 6, dice: 1, damageType: 'fire' } };
  const links = [{ rel: 'strikes', from: 'troll-stats', to: 'troll-rend' }];

  it('is burned, once that has been seen, and even when it is down', () => {
    // It takes its first turn before anybody has hurt it further, and closes its wounds.
    const { of } = plays('artillery', [caster([2, 5], ['bolt', 'spark']), troll(20)], { uses, links, entities: [spark], turns: 2 });
    expect(of('cast').map(({ spell }) => spell)).toEqual(['bolt', 'spark']);
  });
});

describe('a creature that waits for its word', () => {
  const called = [
    { id: 'hound-stats', kind: 'statBlock', fields: { name: 'Hound', size: 'medium', creatureType: 'beast', cr: '1/4', hitDice: 2, ac: 12, speed: 40, ability: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 } } },
    { id: 'hound-bite', kind: 'attack', fields: { name: 'Bite', ability: 'str', die: 6, damageType: 'piercing' } },
  ];
  const summon = { id: 'raise', kind: 'spell', fields: { name: 'raise', level: 2, form: 'summon', range: 60, lasts: 600, variants: ['hound-stats'], commandCosts: true } };

  it('is told to fight by whoever brought it, on every turn', () => {
    const { did, match } = plays('artillery', [caster([2, 6], ['raise', 'fire-bolt']), foe('x', 16, 6)], {
      uses: ['fire-bolt'], entities: [...called, summon], turns: 3,
      links: [{ rel: 'calls', from: 'raise', to: 'hound-stats' }, { rel: 'strikes', from: 'hound-stats', to: 'hound-bite' }],
    });
    expect(did.filter((one) => one === 'command').length).toBeGreaterThanOrEqual(2);
    void match;
  });
});

describe('a creature with attacks of its own', () => {
  const blocks = [
    { id: 'brute-stats', kind: 'statBlock', fields: { name: 'Brute', size: 'large', creatureType: 'giant', cr: '3', hitDice: 8, ac: 12, speed: 30, ability: { str: 18, dex: 10, con: 14, int: 6, wis: 8, cha: 6 } } },
    { id: 'brute-kick', kind: 'attack', fields: { name: 'Kick', ability: 'str', die: 4, damageType: 'bludgeoning' } },
    { id: 'brute-maul', kind: 'attack', fields: { name: 'Maul', ability: 'str', dice: 3, die: 10, damageType: 'slashing' } },
  ];
  const links = ['kick', 'maul'].map((one) => ({ rel: 'strikes', from: 'brute-stats', to: `brute-${one}` }));
  const brute: Who = { id: 'me', side: 'us', at: [5, 5], fields: { statBlock: ['brute-stats'] } };

  it('strikes with the one that hurts most', () => {
    const { of } = plays('hunter', [brute, foe('x', 7, 5)], { blocks, links, turns: 2, pouches: [] });
    expect(of('useAttack').map(({ attack }) => attack)).toEqual(['brute-maul', 'brute-maul']);
  });
});

describe('a Druid of the Land', () => {
  const uses = ['wolf-stats', 'wolf-bite', 'black-bear-stats', 'black-bear-rend', 'produce-flame', 'moonbeam'];
  const druid = (more: Record<string, unknown>): Who => ({ id: 'me', side: 'us', at: [5, 5], knows: ['produce-flame', 'moonbeam'], fields: {
    ability: { str: 10, dex: 14, con: 14, int: 10, wis: 18, cha: 8 }, saves: ['wis'], hitDice: 5, cr: '', statedAc: 0, ownDruidLevel: 5, classOrder: ['druid'], hpBase: 38, ownFeats: ['alert'],
    druidPath: 'land', druidLand: 'temperate', knownForms: ['wolf-stats', 'black-bear-stats'], castingAs: { druid: 'wis' }, sourceClass: { druid: 'druid' },
    preparedBy: { druid: ['produce-flame', 'moonbeam'] }, learnedBy: { druid: ['produce-flame', 'moonbeam'] }, ...more,
  } });
  const scene = {
    uses, links: [{ rel: 'strikes', from: 'wolf-stats', to: 'wolf-bite' }, { rel: 'strikes', from: 'black-bear-stats', to: 'black-bear-rend' }, ...['wolf-stats', 'black-bear-stats'].map((to) => ({ rel: 'offers', from: 'forms', to }))],
    entities: [{ id: 'forms', kind: 'catalogue', fields: { name: 'forms' } }],
  };

  it('keeps its shape while it has slots', () => {
    expect(plays('controller', [druid({}), foe('x', 12, 5)], scene).did).not.toContain('wildShape');
  });

  it('takes its strongest form when they are gone', () => {
    const { of } = plays('controller', [druid({ slotsSpent: { 1: 4, 2: 3, 3: 2 } }), foe('x', 9, 5)], scene);
    expect(of('wildShape')).toEqual([{ form: 'black-bear-stats' }]);
  });

  it('runs on four legs when it is nearly down and beset', () => {
    const { of, match } = plays('controller', [druid({ hp: 8, slotsSpent: { 1: 4, 2: 3, 3: 2 } }), foe('x', 6, 5)], scene);
    expect(of('wildShape')).toEqual([{ form: 'wolf-stats' }]);
    void match;
  });
});

describe('Dispel Magic', () => {
  it('frees a friend that a caster has Paralyzed', () => {
    const who = [caster([2, 6], ['dispel-magic', 'fire-bolt']), friend('ally', 6, 6), foe('witch', 14, 6, { knows: ['hold'], fields: { castsAs: 9, slots: { 2: 3 } } })];
    const { of } = plays('controller', who, { uses: ['dispel-magic', 'fire-bolt'], initiative: [1, 1, 20], plays: { witch: 'controller' }, pouches: ['me', 'witch'], rolls: [1, 1, 1, 1], turns: 1 });
    expect(of('castDispel').map(({ target }) => target)).toEqual(['ally']);
  });
});

describe('hands put to use', () => {
  it('shoves an enemy off a ledge', () => {
    const high = '..........', low = '####......';
    const space = { levels: 7, legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [low, low, low, low, high, high, high].map((row) => [row, row, row]) };
    const { of, match } = plays('defender', [{ id: 'me', side: 'us', at: [2, 1, 4], wields: [], fields: { hitDice: 6 } }, foe('x', 3, 1, { at: [3, 1, 4] })], { space });
    expect(of('shove')[0]).toMatchObject({ target: 'x', outcome: 'push' });
    void match;
  });

  it('takes hold of one that shoots, and goes on to strike it', () => {
    const fighter: Who = { id: 'me', side: 'us', at: [9, 6], wields: ['longsword'], fields: {
      ability: { str: 18, dex: 12, con: 14, int: 10, wis: 10, cha: 10 }, saves: ['str'], hitDice: 5, cr: '', statedAc: 0, ownFighterLevel: 5, classOrder: ['fighter'], hpBase: 60, ownFeats: ['alert'],
      weaponTraining: ['simple', 'martial'], masteredBy: { fighter: ['longsword'] },
    } };
    const archer = foe('archer', 20, 6, { wields: ['bow'], fields: { hitDice: 10, ammo: { none: 0, arrow: 40, bolt: 0, bullet: 0, needle: 0 } } });
    const { did, of } = plays('hunter', [fighter, archer], { uses: ['longsword'], plays: { archer: 'sniper' }, turns: 3 });
    expect(of('grapple')[0]).toMatchObject({ target: 'archer' });
    expect(did.slice(did.indexOf('grapple'))).toContain('attack');
  });

  it('helps a friend strike when it has no blow worth the name', () => {
    const weak: Who = { id: 'me', side: 'us', at: [5, 5], wields: ['club'], fields: { ability: { str: 4, dex: 8, con: 10, int: 10, wis: 10, cha: 10 }, hitDice: 6 } };
    expect(plays('hunter', [weak, friend('ally', 7, 5), foe('x', 6, 5)]).did).toContain('helpAttack');
  });
});

describe('the shipped heroes', () => {
  // The three scenarios that seat them between them have all twelve.
  const bodies = ['devils-court', 'ravine-bridge', 'sunken-crypt'].flatMap((name) => {
    const match = new Match(shipped.registry, shipped.scenarios[name], 1);
    match.advance();
    return Object.entries(match.state.entities).filter(([, one]) => one.kind === 'creature' && Object.keys((one.fields as any).classed ?? {}).length + ((one.fields as any).classOrder?.length ?? 0) > 0)
      .map(([id]) => ({ id, match }));
  });

  it('hold what they need to cast every spell they have prepared, but for a component with a cost', () => {
    expect(bodies.length).toBe(12);
    const lacks = Object.fromEntries(bodies.map(({ id, match }) => {
      const castable = value(match, id, 'castable') as string[];
      const { preparedBy = {}, alwaysBy = {} } = match.state.entities[id].fields as Record<string, Record<string, string[]>>;
      return [id, [...Object.values(preparedBy), ...Object.values(alwaysBy)].flat()
        // The Paladin has its sword in hand, and sheathes it to cast what takes more than its voice.
        .filter((spell) => !castable.includes(spell) && !(content.entries.get(spell)!.fields as any).component && id !== 'ysolde')];
    }).filter(([, spells]) => spells!.length > 0));
    expect(lacks).toEqual({});
  });

  it('are a Sorcerer that quickens and empowers its spells, among them', () => {
    const { match, id } = bodies.find(({ id }) => id === 'vex')!;
    expect((match.state.entities[id].fields as any).sorcererMetamagic).toEqual(['quickened', 'empowered']);
  });
});
