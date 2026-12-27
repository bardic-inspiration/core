// The spells from Mending to Shillelagh that bring, bind, raise and change creatures, or carry word (SRD 5.2). Each test
// names the rule units it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match, Registry } from '../src/index.ts';
import { read, rollSaves } from './helpers.ts';
import { act, at, duel, has, used } from './dnd-spells-4.ts';
import { ward } from './dnd-screens.ts';
import { fields, offers, rule, signals, table, value, withModule, type Who, type Table } from './dnd-table.ts';

const cell = (x: number, y = 2) => ({ x, y, z: 0 });
const ask = (match: Match, path: string): any => read(match.registry, match.scenario, match.state, path);
const referee = (match: Match, id: string, intent: string, params: Record<string, unknown> = {}) => {
  rule(match, id, intent, params);
  rollSaves(match);
};
const ongoing = (match: Match) => Object.entries(match.state.entities).filter(([id]) => id.startsWith('ongoing')).map(([, e]: any) => e.fields);

/** `a` knows `spells` and goes first; `others` follow. */
function party(spells: string[], others: Who[], more: Table = {}, a: Partial<Who> = {}): Match {
  const stats = others.flatMap((one) => (one.fields?.statBlock as string[] | undefined) ?? []);
  return table(
    [{ id: 'a', side: 'red', at: [1, 2], knows: spells, ...a, fields: { castsAs: 20, noMaterial: true, ...a.fields } }, ...others],
    { initiative: [20, ...others.map((one) => (one.id === 's' ? 10 : 1))], ...more, entities: [...used([...spells.filter((id) => id !== 'disintegrate' && id !== 'call'), ...stats]), ...(more.entities ?? [])] },
  );
}
const foe = (more: Partial<Who> = {}): Who => ({ id: 'b', side: 'blue', at: at(6), ...more });
const steed = (kind: string, more: Partial<Who> = {}): Who => ({ id: 's', side: 'red', at: [2, 2], fields: { statBlock: [`steed-${kind}`], seat: 'a' }, ...more });

describe('the Otherworldly Steed', () => {
  const turnTo = (match: Match) => act(match, 'a', 'endTurn');

  it('has 25 Hit Points from a level 2 slot', () => {
    const match = party([], [steed('fey'), foe()]);
    expect(value(match, 's', 'hpMax')).toBe(25);
  });

  it('frightens one that fails a Wisdom save, a Fiend’s Bonus Action once a Long Rest', () => {
    const symbol = { id: 'symbol', kind: 'item', fields: { name: 'symbol', holySymbol: true, price: 500 } };
    const match = party(['bless'], [steed('fiend'), foe()], { rolls: [1], entities: [symbol], links: [{ rel: 'holds', from: 'a', to: 'symbol' }] });
    turnTo(match);
    act(match, 'a', 'fellGlare', { target: 'b' });
    expect(has(match)).toContain('frightened');
    expect(offers(match)).not.toContain('fellGlare');
  });

  it('glares at none it can’t see, or farther off than 60 feet', () => {
    for (const b of [foe({ has: 'invisible' }), foe({ at: at(20) })]) {
      const match = party([], [steed('fiend'), b], { space: { width: 30, height: 5, levels: 1 } });
      turnTo(match);
      expect(match.request().options.some((o) => o.intent === 'fellGlare' && o.params.target === 'b')).toBe(false);
    }
  });

  it('teleports with its rider up to 60 feet, a Fey’s Bonus Action', () => {
    const match = party([], [steed('fey'), foe()]);
    turnTo(match);
    act(match, 'a', 'feyStep', { to: cell(12) });
    expect(value(match, 's', 'pos').x).toBe(12);
  });

  it('heals a creature within 5 feet, a Celestial’s Bonus Action', () => {
    const match = party([], [steed('celestial'), foe()], { rolls: [4, 4] });
    rule(match, 'a', 'hurt', { amount: 15, damageType: 'fire' });
    turnTo(match);
    act(match, 'a', 'healingTouch', { target: 'a' });
    expect(value(match, 'a', 'hp')).toBe(17);
  });

  it('touches nobody out of its reach, and pays for a touch that an Antimagic Field stops', () => {
    const match = party(['antimagic-field'], [steed('celestial'), foe({ at: at(12) }), { id: 'c', side: 'red', at: at(4) }], {}, { at: [6, 2] });
    ward(match, 'a');
    turnTo(match);
    expect([...new Set(match.advance()!.options.filter((o) => o.intent === 'healingTouch').map((o) => o.params.target))].sort()).toEqual(['c', 's']);
    act(match, 'a', 'healingTouch', { target: 'c' });
    expect([fields(match, 's').bonus, fields(match, 's').giftSpent]).toEqual([0, false]);
  });

  it('regains what its rider regains from a level 1+ spell within 5 feet', () => {
    const match = party(['healing-word'], [steed('fey'), foe()], { rolls: [3, 3] });
    rule(match, 'a', 'hurt', { amount: 15, damageType: 'fire' });
    rule(match, 's', 'hurt', { amount: 15, damageType: 'fire' });
    act(match, 'a', 'cast', { spell: 'healing-word', target: 'a' });
    const gained = value(match, 'a', 'hp') - 7;
    expect(gained).toBeGreaterThan(0);
    expect(value(match, 's', 'hp')).toBe(10 + gained);
  });

  it('has a Fly Speed only when a level 4 slot or higher calls it', () => {
    const call = {
      id: 'call', kind: 'spell', fields: { name: 'call', level: 2, form: 'summon', range: 30, variants: ['steed-fey'], lasts: 600 },
    };
    const fly = (slot: number) => {
      const match = party(['call'], [foe()], {
        entities: [...used(['steed-fey']), call], links: [{ rel: 'calls', from: 'call', to: 'steed-fey' }],
      });
      act(match, 'a', 'castSummon', { spell: 'call', variant: 'steed-fey', slot, to: cell(2) });
      return value(match, ask(match, 'all.creature.filter(c, c.steed).map(c, c.id)')[0], 'curFly');
    };
    expect([fly(2), fly(4)]).toEqual([0, 60]);
  });
});

describe('Phantom Steed', () => {
  const cast = () => {
    const match = party(['phantom-steed'], [foe()]);
    act(match, 'a', 'beginCast', { spell: 'phantom-steed', rite: false });
    referee(match, 'a', 'advanceTime', { seconds: 60 });
    act(match, 'a', 'castSummon', { spell: 'phantom-steed', variant: 'phantom-steed-stats', to: cell(2) });
    return match;
  };
  const horse = (match: Match) => ask(match, `all.creature.filter(c, c.statBlock.size() > 0 && c.statBlock[0].id == 'phantom-steed-stats').map(c, c.id)`)[0] as string;

  it('is a Riding Horse with a Speed of 100 feet', () => {
    const match = cast();
    expect(value(match, horse(match), 'curSpeed')).toBe(100);
  });

  it('fades over a minute when it ends, as it does on any damage', () => {
    const match = cast();
    const id = horse(match);
    referee(match, id, 'hurt', { amount: 1, damageType: 'fire' });
    expect(ongoing(match)).toEqual([]);
    expect(value(match, id, 'dead')).toBe(false);
    referee(match, 'a', 'advanceTime', { seconds: 60 });
    expect(value(match, id, 'dead')).toBe(true);
  });
});

describe('Planar Binding', () => {
  const bind = (rolls: number[], more: Partial<Who> = {}) => {
    const match = party(['planar-binding'], [foe({ fields: { creatureType: 'fiend' }, ...more })], { rolls, entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'planar-binding' } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }] });
    act(match, 'a', 'beginCast', { spell: 'planar-binding' });
    referee(match, 'a', 'advanceTime', { seconds: 3600 });
    act(match, 'a', 'cast', { spell: 'planar-binding', target: 'b' });
    return match;
  };

  it('binds a Celestial, Elemental, Fey or Fiend that fails a Charisma save to serve', () => {
    const match = bind([1]);
    expect(value(match, 'b', 'side')).toBe('red');
    referee(match, 'a', 'advanceTime', { seconds: 86400 });
    expect(value(match, 'b', 'side')).toBe('blue');
  });

  it('extends a summoning spell to match', () => {
    const match = party(['planar-binding'], [foe({ fields: { creatureType: 'fiend' } })], {
      rolls: [1],
      entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'planar-binding' } }, { id: 'call', kind: 'spell', fields: { name: 'call', level: 3, form: 'special', lasts: 600 } }, { id: 'summons', kind: 'ongoing', fields: { spell: 'call', caster: 'a', level: 3, left: 100000 } }],
      links: [{ rel: 'holds', from: 'a', to: 'gem' }, { rel: 'raises', from: 'summons', to: 'b' }],
    });
    act(match, 'a', 'beginCast', { spell: 'planar-binding' });
    referee(match, 'a', 'advanceTime', { seconds: 3600 });
    act(match, 'a', 'cast', { spell: 'planar-binding', target: 'b' });
    expect(fields(match, 'summons').left).toBe(86400);
  });
});

describe('Polymorph', () => {
  it('works on one that stands in another spell\'s area', () => {
    const match = party(['polymorph'], [foe({ knows: ['web'], at: at(12), fields: { cr: '1', castsAs: 9, noMaterial: true } })],
      { rolls: [1, 1, 1], entities: used(['web']), space: { width: 24, height: 5, levels: 4 } });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'castAt', { spell: 'web', mark: 'b' });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'castShape', { spell: 'polymorph', target: 'b' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    expect(value(match, 'b', 'shaped')).toBe(true);
  });

  const cast = () => {
    const match = party(['polymorph'], [foe({ fields: { cr: '1' } })], { rolls: [1] });
    act(match, 'a', 'castShape', { spell: 'polymorph', target: 'b' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    return match;
  };

  it('makes a Beast of a creature that fails a Wisdom save, which keeps its type and Hit Points', () => {
    const match = cast();
    expect(value(match, 'b', 'shaped')).toBe(true);
    expect(value(match, 'b', 'creatureType')).toBe('humanoid');
    expect(value(match, 'b', 'hp')).toBe(22);
  });

  it('ends on a target with no Temporary Hit Points left', () => {
    const match = cast();
    referee(match, 'b', 'hurt', { amount: 11, damageType: 'fire' });
    expect(value(match, 'b', 'shaped')).toBe(false);
  });
});

describe('Shapechange', () => {
  const circlet: Required<Pick<Table, 'entities' | 'links'>> = { entities: [{ id: 'circlet', kind: 'item', fields: { name: 'circlet', componentFor: 'shapechange' } }], links: [{ rel: 'holds', from: 'a', to: 'circlet' }] };
  const shaped = () => {
    const match = party(['shapechange', 'fire-bolt'], [foe()], circlet, { fields: { cr: '10', ability: { str: 10, dex: 10, con: 10, int: 18, wis: 16, cha: 14 } } });
    act(match, 'a', 'castShape', { spell: 'shapechange', target: 'a' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    act(match, 'a', 'reshapeGear');
    return match;
  };

  it('keeps its mental scores, Hit Points and Spellcasting', () => {
    const match = shaped();
    expect(value(match, 'a', 'shaped')).toBe(true);
    expect(value(match, 'a', 'curAbility.int')).toBe(18);
    expect(value(match, 'a', 'hp')).toBe(18);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(offers(match)).toContain('cast');
  });

  it('takes no Construct or Undead form', () => {
    const golem = { id: 'golem', kind: 'statBlock', fields: { name: 'golem', creatureType: 'construct', size: 'huge', cr: '1', hitDice: 3, ac: 10, speed: 30, ability: { str: 10, dex: 10, con: 10, int: 3, wis: 10, cha: 1 } } };
    const match = party(['shapechange'], [foe()], { entities: [...circlet.entities!, golem], links: [...circlet.links!, { rel: 'calls', from: 'shapechange', to: 'golem' }] }, { fields: { cr: '10' } });
    act(match, 'a', 'castShape', { spell: 'shapechange', target: 'a' });
    expect(match.request().options.map((option) => option.params.form)).toEqual(['wolf-stats', 'deer-stats', 'giant-crocodile-stats', 'lion-stats']);
  });

  it('lets the caster choose whether what it holds drops or reshapes', () => {
    const match = party(['shapechange'], [foe()], circlet, { wields: ['club'], fields: { cr: '10' } });
    act(match, 'a', 'castShape', { spell: 'shapechange', target: 'a' });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    act(match, 'a', 'dropGear');
    expect(value(match, 'a', 'wields')).toEqual([]);
  });
});

describe('Prayer of Healing', () => {
  const cast = (reg?: Registry, amount = 15) => {
    const match = party(['prayer-of-healing'], [{ id: 'c', side: 'red', at: [2, 2] }, foe()], { rolls: [3, 3], ...(reg ? { reg } : {}) });
    referee(match, 'c', 'hurt', { amount, damageType: 'fire' });
    act(match, 'a', 'beginCast', { spell: 'prayer-of-healing' });
    referee(match, 'a', 'advanceTime', { seconds: 600 });
    act(match, 'a', 'cast', { spell: 'prayer-of-healing', target: 'c' });
    act(match, 'a', 'stopAiming');
    return match;
  };

  it('gives the benefits of a Short Rest and heals', () => {
    const match = cast();
    if (offers(match).includes('spendHitDie')) act(match, 'c', 'keepHitDice');
    expect(value(match, 'c', 'hp')).toBe(13);
  });

  const LIFE = {
    requires: ['core', 'magic'],
    kinds: { creature: { derived: { shapesSpells: { sources: { life: "self.id == 'a'" } } } } },
    reactions: [
      { on: 'spell.rolled', when: 'heals', do: [{ let: { dice: 'dice.map(d, spell.die)' } }] },
      { on: 'spell.healing', do: [{ let: { amount: 'amount + 2 + level' } }] },
    ],
  };

  it('heals by what a feature makes of a healing spell, as Supreme Healing and Disciple of Life do', () => {
    const match = cast(withModule(LIFE), 21);
    if (offers(match).includes('spendHitDie')) act(match, 'c', 'keepHitDice');
    // Two 8s and 2 + 2 more, on the 1 it had.
    expect(value(match, 'c', 'hp')).toBe(21);
  });

  it('tells a feature of what Power Word Heal restores too', () => {
    const match = party(['power-word-heal'], [{ id: 'c', side: 'red', at: [2, 2] }, foe()], { reg: withModule(LIFE) });
    referee(match, 'c', 'hurt', { amount: 21, damageType: 'fire' });
    act(match, 'a', 'cast', { spell: 'power-word-heal', target: 'c' });
    expect([value(match, 'c', 'hp'), signals(match, 'spell.healing').map((s) => s.target)]).toEqual([22, ['c']]);
  });

  it('helps a creature once until a Long Rest', () => {
    const match = cast();
    expect(fields(match, 'c').prayedFor).toBe(true);
    referee(match, 'c', 'longRest');
    expect(fields(match, 'c').prayedFor).toBe(false);
  });
});

describe('bringing back the dead', () => {
  const body = (spell: string, rolls: number[], wait: number, fields: Record<string, unknown> = {}) => {
    const match = party([spell], [{ id: 'c', side: 'red', at: [2, 2], fields }, foe()], { rolls, entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: spell } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }] });
    referee(match, 'c', 'hurt', { amount: 99, damageType: 'fire' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    referee(match, 'a', 'advanceTime', { seconds: wait });
    referee(match, 'a', 'raiseDead', { spell, slot: spell === 'resurrection' ? 7 : 5, pool: 'slot', body: 'c', via: '' });
    act(match, 'c', 'comeBack');
    return match;
  };

  it('makes a new body of a rolled species for Reincarnate, rerolling a 1', () => {
    const match = body('reincarnate', [1, 7], 0);
    expect(value(match, 'c', 'dead')).toBe(false);
    expect(value(match, 'c', 'species')).toBe('halfling');
  });

  it('swaps the traits of its old species for those of the new', () => {
    // A 3 is a Dwarf, whose Speed is 30 feet and whose Darkvision is 120.
    const match = body('reincarnate', [3], 0, { ownSpecies: 'halfling', size: 'small' });
    expect([value(match, 'c', 'curSize'), value(match, 'c', 'curDarkvision')]).toEqual(['medium', 120]);
    expect(value(match, 'c', 'resisting.poison')).toBe(true);
  });

  it('taxes the caster of Resurrection for one dead a year or more', () => {
    const match = body('resurrection', [], 31536000);
    expect(value(match, 'a', 'muted')).toBe(true);
    referee(match, 'a', 'longRest');
    expect(value(match, 'a', 'muted')).toBe(false);
  });
});

describe('Sequester', () => {
  const cast = () => {
    const match = party(['sequester'], [{ id: 'c', side: 'red', at: [2, 2] }, foe()], { entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'sequester' } }], links: [{ rel: 'holds', from: 'a', to: 'gem' }] }, { fields: { noMaterial: false } });
    act(match, 'a', 'cast', { spell: 'sequester', target: 'c' });
    return match;
  };

  it('makes the target Invisible and undetectable by magic', () => {
    const match = cast();
    expect(has(match, 'c')).toContain('invisible');
    expect(value(match, 'c', 'hiddenFromDivination')).toBe(true);
  });

  it('leaves a creature Unconscious in stasis, which damage ends', () => {
    const match = cast();
    expect(has(match, 'c')).toContain('unconscious');
    referee(match, 'c', 'hurt', { amount: 1, damageType: 'fire' });
    expect(has(match, 'c')).not.toContain('unconscious');
  });
});

describe('Resilient Sphere', () => {
  const cast = () => {
    const match = party(['resilient-sphere'], [foe({ knows: ['blast'], fields: { castsAs: 5 } })], { rolls: [1] });
    act(match, 'a', 'cast', { spell: 'resilient-sphere', target: 'b' });
    return match;
  };

  it('lets no damage pass its wall, in or out', () => {
    const match = cast();
    referee(match, 'b', 'hurt', { amount: 5, damageType: 'fire' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'castAt', { spell: 'blast', mark: 'b' });
    expect(value(match, 'a', 'hp')).toBe(22);
  });

  it('can be rolled by the one inside at up to half its Speed', () => {
    const match = cast();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'rollSphere', { to: cell(9) });
    expect(value(match, 'b', 'pos').x).toBe(9);
  });

  it('is not rolled closer to what the one inside fears', () => {
    const match = cast();
    match.author('referee', [{ create: { id: 'dread', kind: 'effect', fields: { condition: 'frightened', source: 'a' } } }, { link: { rel: 'affects', from: 'dread', to: 'b' } }] as never);
    act(match, 'a', 'endTurn');
    match.advance();
    const gap = (to: { x: number; y: number }) => Math.max(Math.abs(to.x - (value(match, 'a', 'pos') as { x: number }).x), Math.abs(to.y - (value(match, 'a', 'pos') as { y: number }).y));
    const now = gap(value(match, 'b', 'pos') as { x: number; y: number });
    const rolls = match.request().options.filter((o) => o.intent === 'rollSphere').map((o) => gap((o.params as { to: { x: number; y: number } }).to));
    expect([rolls.length > 0, rolls.every((feet) => feet >= now)]).toEqual([true, true]);
  });

  it('is destroyed by Disintegrate without harm to what is inside', () => {
    const match = party(['resilient-sphere', 'disintegrate'], [foe()], {
      rolls: [1], entities: [{ id: 'disintegrate', kind: 'spell', fields: { name: 'disintegrate', level: 6, form: 'save', range: 60, save: 'dex', dice: 10, die: 6, damageType: 'force' } }],
    });
    act(match, 'a', 'cast', { spell: 'resilient-sphere', target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 'disintegrate', target: 'b' });
    expect(value(match, 'b', 'hp')).toBe(22);
    expect(ongoing(match)).toEqual([]);
  });
});

describe('Prestidigitation', () => {
  it('lights or snuffs a small fire', () => {
    const match = party(['prestidigitation'], [foe()], { entities: [{ id: 'torch', kind: 'thing', fields: { name: 'torch', material: 'wood', flammable: true, lies: [[2, 2, 0]] } }] });
    referee(match, 'a', 'prestidigitate', { thing: 'torch', way: 'light' });
    expect(fields(match, 'torch').burning).toBe(true);
    referee(match, 'a', 'prestidigitate', { thing: 'torch', way: 'snuff' });
    expect(fields(match, 'torch').burning).toBe(false);
  });
});

describe('Purify Food and Drink', () => {
  it('takes the poison from food within 10 feet', () => {
    const match = party(['purify-food-and-drink'], [foe()], {
      entities: [{ id: 'venom', kind: 'poison', fields: { name: 'venom', form: 'ingested', dc: 10 } }, { id: 'stew', kind: 'item', fields: { name: 'stew', toxin: ['venom'] } }],
      links: [{ rel: 'holds', from: 'a', to: 'stew' }],
    });
    referee(match, 'a', 'purify', { via: '', dose: 'stew' });
    expect([fields(match, 'stew').toxin, value(match, 'a', 'action')]).toEqual([[], 0]);
  });
});

describe('a spell that reaches either side', () => {
  const ally: Who = { id: 'c', side: 'red', at: [2, 2] };
  const reached = (spell: string) => {
    const match = party([spell], [ally, foe({ at: [3, 2] })]);
    match.advance();
    return match.request().options.filter((o) => o.intent === 'cast' && o.params.spell === spell).map((o) => o.params.target);
  };

  it.each(['message', 'seeming'])('offers %s to allies and enemies', (spell) => {
    expect(reached(spell)).toEqual(expect.arrayContaining(['b', 'c']));
  });
});

describe('Sending', () => {
  const send = (rolls: number[] = [], plane = 'material') => {
    const match = party(['sending'], [foe({ fields: { plane } })], { rolls });
    referee(match, 'a', 'send', { via: '', target: 'b' });
    return match;
  };
  const told = (match: Match, report: string) => match.log.some((e: any) => e.t === 'observe' && e.report === report);

  it('takes an action', () => {
    expect(value(send(), 'a', 'action')).toBe(0);
  });

  it('fails 5 times in 100 across planes, which the caster learns', () => {
    expect(told(send([5], 'ethereal'), 'undelivered')).toBe(true);
    expect(told(send([6], 'ethereal'), 'summons')).toBe(true);
  });

  it('can be blocked by the recipient for 8 hours', () => {
    const match = send();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'blockSender', { from: 'a' });
    expect(fields(match, 'b').blockedSenders).toEqual({ a: 28800 });
  });
});

describe('spells with rules already shared', () => {
  const item = { id: 'ring', kind: 'item', fields: { name: 'ring', cursed: true, attunement: true } };
  const cure = (b: Partial<Who>) => {
    const match = party(['remove-curse'], [foe({ side: 'red', at: [2, 2], ...b })], {
      entities: [item, { id: 'hex', kind: 'effect', fields: { curse: 'demonic', source: 'b' } }],
      links: [{ rel: 'holds', from: 'b', to: 'ring' }, { rel: 'affects', from: 'hex', to: 'b' }],
    });
    act(match, 'a', 'cast', { spell: 'remove-curse', target: 'b' });
    return match;
  };

  it('ends all curses on a creature', () => {
    expect(value(cure({}), 'b', 'effects')).toEqual([]);
  });

  it('breaks Attunement to a cursed item, which stays cursed', () => {
    const match = cure({ fields: { attuned: ['ring'] } });
    expect(fields(match, 'b').attuned).toEqual([]);
    expect(fields(match, 'ring').cursed).toBe(true);
  });

  it('makes three Scorching Ray attacks, at one target or several', () => {
    const match = party(['scorching-ray'], [foe()], { rolls: [1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'scorching-ray', target: 'b' });
    act(match, 'a', 'stopAiming');
    expect(match.log.filter((e: any) => e.t === 'roll' && e.d === 20 && e.override).length).toBeGreaterThanOrEqual(3);
  });
});

describe('Pass without Trace', () => {
  it('is an aura whose bonus follows its caster', () => {
    const match = party(['pass-without-trace'], [{ id: 'c', side: 'red', at: [2, 2] }, foe()]);
    const bonus = (id: string) => value(match, id, 'skillExtra["stealth"]');
    act(match, 'a', 'cast', { spell: 'pass-without-trace', target: 'a' });
    expect([bonus('a'), bonus('c'), bonus('b')]).toEqual([10, 10, 0]);
    act(match, 'a', 'dismiss');
    expect([bonus('a'), bonus('c')]).toEqual([0, 0]);
  });

  it('leaves one more than 30 feet away', () => {
    const match = party(['pass-without-trace'], [{ id: 'c', side: 'red', at: [9, 2] }, foe({ at: [3, 2] })]);
    act(match, 'a', 'cast', { spell: 'pass-without-trace', target: 'a' });
    expect(value(match, 'c', 'skillExtra["stealth"]')).toBe(0);
  });
});
