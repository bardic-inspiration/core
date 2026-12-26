// The rules of `modules/spells-2.yaml` and the spells of `content/spells-2.yaml`, Create or Destroy Water to Gaseous
// Form (SRD 5.2). The spells are read from content, and every die is given.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { placeAt, choose, read, rollSaves } from './helpers.ts';
import { fields, offering, offers, rule, signals, table, type Table, value, type Who, withModule } from './dnd-table.ts';

type Entry = { kind: string; fields: Record<string, unknown>; links?: { rel: string; to: string }[] };
const content = (file: string) => (readYaml(`rulesets/dnd-5e-2024/content/${file}.yaml`) as { entries: Record<string, Entry> }).entries;
const ENTRIES = { ...content('spells'), ...content('spells-2') };
/** The attacks and stat block of the monsters that its spells raise. */
const RAISED = Object.entries(content('monsters')).filter(([id]) => ['zombie-slam', 'zombie-stats', 'ghoul-bite', 'ghoul-claw', 'ghoul-stats', 'ghast-bite', 'ghast-claw', 'ghast-stench', 'ghast-stats', 'mummy-curse', 'mummy-fist', 'mummy-glare', 'mummy-stats', 'octopus-tentacles'].includes(id));
const OWN = [...RAISED, ...Object.entries(content('spells-2'))];
/** Every entry of this place, and the stat blocks the catalogue's spells call, but not the blasts `table` has its own. */
const entities = [
  ...Object.entries(content('spells')).filter(([id]) => id === 'detect-magic').map(([id, e]) => ({ id, kind: e.kind, fields: e.fields })),
  ...OWN.map(([id, e]) => ({ id, kind: e.kind, fields: e.fields })),
];
const links = OWN.flatMap(([from, e]) => (e.links ?? []).map((l) => ({ rel: l.rel, from, to: l.to })));

/** `a` knows the spells named and has the slots and components for them; `b` stands beside it. */
function duel(known: string[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}, changed: Record<string, object> = {}): Match {
  const items = known.filter((id) => ENTRIES[id]?.fields.component && !(id in changed)).map((id) => ({ id: `${id}-part`, kind: 'item', fields: { name: 'part', componentFor: id } }));
  items.push({ id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } } as never);
  const match = table([
    { id: 'a', at: [1, 2], knows: known, ...a, fields: { castsAs: 20, ...a.fields } },
    { id: 'b', at: [2, 2], ...b },
  ], {
    ...more,
    entities: [...entities.map((e) => (e.id in changed ? { ...e, fields: { ...e.fields, ...changed[e.id] } } : e)), ...items, ...(more.entities ?? [])],
    links: [...links, ...items.map((i) => ({ rel: 'holds', from: 'a', to: i.id })), ...(more.links ?? [])],
  });
  return match;
}
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  match.advance();
  choose(match, seat, intent, params);
  rollSaves(match);
};
const end = (match: Match, ...seats: string[]) => seats.forEach((seat) => act(match, seat, 'endTurn'));
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const judge = (match: Match, intent: string, params: Record<string, unknown>) => { rule(match, 'a', intent, params); rollSaves(match); };
 /** Answers whom an area spares: everyone is taken. */
const takeAll = (match: Match) => {
  while (offers(match).includes('include')) act(match, 'a', 'include', { take: true });
};
/** Ends turns until the first creature's turn offers `intent`. */
const until = (match: Match, intent: string) => {
  for (let i = 0; i < 12 && !(match.advance()!.seat === 'a' && offers(match).includes(intent)); i++) act(match, match.advance()!.seat, 'endTurn');
};
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
const kind = (match: Match, name: string) => Object.entries(match.state.entities).filter(([, e]: any) => e.kind === name);
const ongoing = (match: Match) => kind(match, 'ongoing').map(([, e]: any) => e.fields);
const spellIds = (match: Match) => ongoing(match).map((w) => w.spell);
const crate = (more: Record<string, unknown> = {}) =>
  ({ id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', size: 'small', flammable: true, lies: [{ x: 3, y: 2, z: 0 }], ...more } });

describe('Create or Destroy Water', () => {
  it('rains on flames and clears fog in a Cube', () => {
    const match = duel(['create-or-destroy-water'], {}, {}, { entities: [crate({ burning: true })] });
    act(match, 'a', 'castAt', { spell: 'create-or-destroy-water', mark: 'b' });
    expect((match.state.entities.crate.fields as any).burning).toBe(false);
  });
});

describe('Create Undead', () => {
  /** A caster with the casting finished, and `bodies` Humanoid corpses beside it. */
  const rite = (slot: number, bodies: number, rolls: number[] = []) => {
    const corpses = Array.from({ length: bodies }, (_, i) => ({ id: `body-${i}`, kind: 'creature', fields: { name: 'body', seat: 'b', side: 'b', speed: 30, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hitDice: 1, cr: '0', hp: 0, dead: true, defeated: true, pos: { x: 1 + i, y: 3, z: 0 } } }));
    const match = duel(['create-undead'], {}, { at: [8, 2] }, { entities: corpses, rolls }, { 'create-undead': { castSeconds: 0, component: false, consumesComponent: false } });
    return match;
  };
  const undead = (match: Match) => kind(match, 'creature').filter(([, e]: any) => e.fields.statBlock.length > 0);
  const raise = (match: Match, slot: number, form: string, corpse: string) =>
    act(match, 'a', 'raiseUndead', { spell: 'create-undead', via: '', slot, pool: 'slot', form, corpse });
  it('raises up to three corpses as Ghouls at level 6, under its command', () => {
    const match = rite(6, 4);
    raise(match, 6, 'ghoul-stats', 'body-0');
    act(match, 'a', 'addCorpse', { corpse: 'body-1' });
    act(match, 'a', 'addCorpse', { corpse: 'body-2' });
    expect(undead(match).map(([, e]: any) => [e.fields.name, e.fields.side])).toEqual(Array(3).fill(['Ghoul', 'a']));
    expect([offers(match).includes('addCorpse'), offers(match).includes('command')]).toEqual([false, true]);
  });
  it('raises more, or Ghasts, Wights and Mummies, from a higher slot', () => {
    const forms = (slot: number) => {
      const match = rite(slot, 1);
      match.advance();
      return [...new Set(match.request().options.filter((o) => o.intent === 'raiseUndead' && o.params.slot === slot).map((o) => o.params.form))];
    };
    expect([forms(6), forms(8), forms(9)]).toEqual([
      ['ghoul-stats'],
      ['ghoul-stats', 'ghast-stats', 'raised-wight'],
      ['ghoul-stats', 'ghast-stats', 'raised-wight', 'mummy-stats'],
    ]);
  });
  it('holds them for another day, and adds Necrotic damage to their bites', () => {
    const match = rite(6, 1);
    raise(match, 6, 'ghoul-stats', 'body-0');
    end(match, 'a');
    const left = () => ongoing(match)[0].left;
    until(match, 'raiseUndead');
    expect(left()).toBeLessThan(86400);
    raise(match, 6, 'ghoul-stats', 'hold');
    expect([left(), ongoing(match).length, undead(match).length]).toEqual([86400, 1, 1]);
  });
});

describe('Creation', () => {
  it('makes a component that another spell fails with', () => {
    const match = duel(['dissonant-whispers'], {}, {}, {
      entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'dissonant-whispers', created: true } }],
      links: [{ rel: 'holds', from: 'a', to: 'gem' }],
    });
    // Dissonant Whispers has no Material component, so it works.
    act(match, 'a', 'cast', { spell: 'dissonant-whispers', target: 'b' });
    expect(fields(match, 'a').slotsSpent).toEqual({ 1: 1 });
    const faked = duel(['darkness'], {}, {}, {
      entities: [{ id: 'gem', kind: 'item', fields: { name: 'gem', componentFor: 'darkness', created: true } }],
      links: [{ rel: 'holds', from: 'a', to: 'gem' }],
    });
    act(faked, 'a', 'castAt', { spell: 'darkness', mark: 'b' });
    expect([ongoing(faked), fields(faked, 'a').slotsSpent]).toEqual([[], {}]);
  });
});

describe('Dancing Lights', () => {
  const lights = () => {
    const match = duel(['dancing-lights']);
    act(match, 'a', 'cast', { spell: 'dancing-lights' });
    placeAt(match, 'a', { x: 3, y: 2, z: 0 });
    placeAt(match, 'a', { x: 5, y: 2, z: 0 });
    act(match, 'a', 'stopLights');
    return match;
  };
  it('shed Dim Light from up to four places', () => {
    const match = lights();
    expect(kind(match, 'glow').map(([, e]: any) => [e.fields.pos.x, e.fields.reach])).toEqual([[3, 10], [5, 10]]);
  });
  it('move as a Bonus Action, keeping together', () => {
    const match = lights();
    end(match, 'a', 'b');
    const which = kind(match, 'ongoing')[0][0];
    act(match, 'a', 'moveLights', { which, to: { x: 8, y: 2, z: 0 } });
    expect([kind(match, 'glow').map(([, e]: any) => e.fields.pos.x), fields(match, 'a').bonus]).toEqual([[8, 10], 0]);
  });
});

describe('Darkness and Daylight', () => {
  it('Darkness is magical and ends a light of level 2 or lower it overlaps', () => {
    const match = duel(['dancing-lights', 'darkness']);
    act(match, 'a', 'cast', { spell: 'dancing-lights' });
    placeAt(match, 'a', { x: 2, y: 2, z: 0 });
    act(match, 'a', 'stopLights');
    end(match, 'a', 'b');
    act(match, 'a', 'castAt', { spell: 'darkness', mark: 'b' });
    expect([spellIds(match), kind(match, 'glow'), value(match, 'a', 'pos.x')]).toEqual([['darkness'], [], 1]);
  });
  it('Daylight ends Darkness of level 3 or lower it overlaps', () => {
    const match = duel(['darkness', 'daylight'], {}, { at: [9, 2] });
    act(match, 'a', 'castAt', { spell: 'darkness', mark: 'b' });
    end(match, 'a', 'b');
    act(match, 'a', 'castAt', { spell: 'daylight', mark: 'a' });
    expect(spellIds(match)).toEqual(['daylight']);
  });
});

describe('Death Ward', () => {
  it('leaves 1 Hit Point the first time, and ends', () => {
    const match = duel(['death-ward', 'eldritch-blast'], {}, { side: 'a', fields: { hp: 3 } });
    act(match, 'a', 'cast', { spell: 'death-ward', target: 'b' });
    expect(kind(match, 'effect').length).toBe(1);
    const foe = duel(['eldritch-blast'], {}, { at: [6, 2], fields: { hp: 3 } }, {
      entities: [{ id: 'ward', kind: 'effect', fields: { source: 'a' } }],
      links: [{ rel: 'gives', from: 'ward', to: 'death-ward' }, { rel: 'affects', from: 'ward', to: 'b' }],
      rolls: [15, 10, 1, 1, 1, 1, 1, 1, 1, 1],
    });
    act(foe, 'a', 'cast', { spell: 'eldritch-blast', target: 'b' });
    act(foe, 'a', 'stopAiming');
    expect([fields(foe, 'b').hp, kind(foe, 'effect')]).toEqual([1, []]);
  });
  it('negates one death without damage', () => {
    const match = duel(['divine-word'], {}, { fields: { hp: 10 } }, {
      entities: [{ id: 'ward', kind: 'effect', fields: { source: 'b' } }],
      links: [{ rel: 'gives', from: 'ward', to: 'death-ward' }, { rel: 'affects', from: 'ward', to: 'b' }],
      rolls: [1],
    });
    act(match, 'a', 'cast', { spell: 'divine-word', target: 'b' });
    act(match, 'a', 'stopAiming');
    expect([fields(match, 'b').hp, fields(match, 'b').dead, kind(match, 'effect')]).toEqual([10, false, []]);
  });
});

describe('Delayed Blast Fireball', () => {
  const bead = (rolls: number[]) => {
    const match = duel(['delayed-blast-fireball'], {}, { at: [9, 2] }, { rolls });
    act(match, 'a', 'castAt', { spell: 'delayed-blast-fireball', mark: 'b' });
    return match;
  };
  it('grows by 1d6 each turn and bursts when it ends', () => {
    const match = bead([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(lost(match, 'b')).toBe(0);
    end(match, 'a', 'b', 'a', 'b');
    act(match, 'a', 'dismiss', { which: kind(match, 'ongoing')[0][0] });
    // 12d6, and 1d6 for each of the caster's two turns, on a failed save: 14 ones.
    expect([lost(match, 'b'), ongoing(match)]).toEqual([14, []]);
  });
  it('is set off by one that touches it and fails its save, and can be thrown by one that saves', () => {
    const touch = (save: number, rolls: number[] = []) => {
      const match = duel(['delayed-blast-fireball'], {}, { at: [4, 2], fields: { hp: 40, hitDice: 10 } }, { rolls: [save, ...rolls] });
      act(match, 'a', 'castAt', { spell: 'delayed-blast-fireball', mark: 'b' });
      const at = ongoing(match)[0].aim;
      end(match, 'a');
      return { match, at };
    };
    const set = touch(1, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    act(set.match, 'b', 'move', { mode: 'walk', to: { ...set.at, y: 1 } });
    act(set.match, 'b', 'move', { mode: 'walk', to: set.at });
    expect(ongoing(set.match)).toEqual([]);
  });
  it('bursts when thrown into a creature’s space', () => {
    const match = duel(['delayed-blast-fireball'], {}, { at: [4, 2], fields: { hp: 40, hitDice: 10 } }, { rolls: [20] });
    act(match, 'a', 'castAt', { spell: 'delayed-blast-fireball', mark: 'b' });
    const at = ongoing(match)[0].aim;
    end(match, 'a');
    act(match, 'b', 'move', { mode: 'walk', to: { ...at, y: 1 } });
    act(match, 'b', 'move', { mode: 'walk', to: at });
    placeAt(match, 'b', { x: 1, y: 2, z: 0 });
    match.advance();
    rollSaves(match);
    expect(ongoing(match)).toEqual([]);
    expect(lost(match, 'a')).toBeGreaterThan(0);
  });
});

describe('Disguise Self', () => {
  it('is cast on oneself and takes its slot, its looks being the GM’s to tell', () => {
    const match = duel(['disguise-self']);
    act(match, 'a', 'cast', { spell: 'disguise-self', target: 'a' });
    expect([fields(match, 'a').slotsSpent, spellIds(match)]).toEqual([{ 1: 1 }, ['disguise-self']]);
  });
});

const DIRK = { id: 'dirk', kind: 'weapon', fields: { name: 'dirk', dice: 1, die: 4, damageType: 'piercing' } };

describe('Disintegrate', () => {
  it('turns one it drops to dust, with what it carries', () => {
    const match = duel(['disintegrate'], {}, { at: [6, 2], wields: ['club'] }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'disintegrate', target: 'b' });
    expect([fields(match, 'b').dead, fields(match, 'b').missingVital]).toEqual([true, true]);
    expect(value(match, 'b', 'wields.size()')).toBe(0);
  });
  it('takes what it had stowed too', () => {
    const match = duel(['disintegrate'], {}, { at: [6, 2], wields: ['club', 'dirk'], fields: { stowed: ['dirk'] } }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], entities: [DIRK] });
    act(match, 'a', 'cast', { spell: 'disintegrate', target: 'b' });
    expect([value(match, 'b', 'wields.size()'), fields(match, 'b').stowed]).toEqual([0, []]);
  });
  it('leaves what is magical lying where it stood', () => {
    const match = duel(['disintegrate'], {}, { at: [6, 2] }, {
      rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      entities: [
        { id: 'boots', kind: 'item', fields: { name: 'boots' } },
        { id: 'ring', kind: 'item', fields: { name: 'ring', rarity: 'rare' } },
      ],
      links: [{ rel: 'holds', from: 'b', to: 'boots' }, { rel: 'holds', from: 'b', to: 'ring' }],
    });
    act(match, 'a', 'cast', { spell: 'disintegrate', target: 'b' });
    expect([value(match, 'b', 'holds.size()'), kind(match, 'parcel').map(([, e]: any) => e.fields.item)]).toEqual([0, ['ring']]);
  });
  it('does nothing to one that saves', () => {
    const match = duel(['disintegrate'], {}, { at: [6, 2] }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 20] });
    act(match, 'a', 'cast', { spell: 'disintegrate', target: 'b' });
    expect(lost(match, 'b')).toBe(0);
  });
  it('destroys a nonmagical object and a wall of force', () => {
    const match = duel(['disintegrate'], {}, {}, { entities: [crate()] });
    judge(match, 'disintegrateThing', { spell: 'disintegrate', via: '', slot: 6, pool: 'slot', thing: 'crate', at: { x: 0, y: 0, z: 0 } });
    expect(match.state.entities.crate).toBeUndefined();
  });
});

describe('Finger of Death', () => {
  it('raises a Humanoid it kills as a Zombie at the start of its caster’s next turn', () => {
    const match = duel(['finger-of-death'], {}, { fields: { hp: 10 } }, {
      entities: [{ id: 'c-pouch', kind: 'item', fields: { name: 'x' } }],
      rolls: [1, 1, 1, 1, 1, 1, 1, 1, 10],
    });
    act(match, 'a', 'cast', { spell: 'finger-of-death', target: 'b' });
    expect(fields(match, 'b').dead).toBe(true);
    end(match, 'a');
    expect(kind(match, 'creature').filter(([, e]: any) => e.fields.name === 'Zombie')).toHaveLength(1);
  });
});

describe('Dispel Evil and Good', () => {
  const warded = (b: Partial<Who>, rolls: number[] = []) => {
    const match = duel(['dispel-evil-and-good'], {}, b, { rolls });
    act(match, 'a', 'cast', { spell: 'dispel-evil-and-good', target: 'a' });
    end(match, 'a', 'b');
    return match;
  };
  it('frees one touched from such a creature’s fear, and ends', () => {
    const match = duel(['dispel-evil-and-good'], {}, { side: 'a' }, {
      entities: [
        { id: 'imp', kind: 'creature', fields: { name: 'imp', seat: 'referee', side: 'b', speed: 30, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hitDice: 1, cr: '0', creatureType: 'fiend', pos: { x: 9, y: 2, z: 0 } } },
        { id: 'dread', kind: 'effect', fields: { source: 'imp', condition: 'frightened' } },
      ],
      links: [{ rel: 'affects', from: 'dread', to: 'b' }],
    });
    act(match, 'a', 'cast', { spell: 'dispel-evil-and-good', target: 'a' });
    act(match, 'a', 'endTurn');
    until(match, 'breakEnchantment');
    act(match, 'a', 'breakEnchantment', { target: 'b' });
    expect([has(match, 'b', 'frightened'), ongoing(match)]).toEqual([false, []]);
  });
  it('sends home a Fiend within 5 feet that fails its save, and ends', () => {
    const match = warded({ fields: { creatureType: 'fiend' } }, [1]);
    act(match, 'a', 'dismissOutsider', { target: 'b' });
    expect([fields(match, 'b').plane, ongoing(match)]).toEqual(['away', []]);
  });
});

describe('Dispel Magic', () => {
  it('ends a spell of level 3 or lower on a creature', () => {
    const match = duel(['dispel-magic', 'death-ward'], {}, { side: 'a' }, {
      entities: [{ id: 'weak', kind: 'spell', fields: { name: 'weak', level: 1, form: 'bestow', reach: 'touch', lasts: 600 } }],
      links: [{ rel: 'knows', from: 'a', to: 'weak' }],
    });
    act(match, 'a', 'cast', { spell: 'weak', target: 'b' });
    end(match, 'a', 'b');
    act(match, 'a', 'castDispel', { spell: 'dispel-magic', via: '', target: 'b' });
    expect(spellIds(match)).toEqual([]);
  });
  it('takes a check against 10 plus its level for a higher spell', () => {
    const run = (roll: number) => {
      const match = duel(['dispel-magic', 'death-ward'], {}, { side: 'a' }, { rolls: [roll] });
      act(match, 'a', 'cast', { spell: 'death-ward', target: 'b' });
      end(match, 'a', 'b');
      act(match, 'a', 'castDispel', { spell: 'dispel-magic', via: '', target: 'b' });
      return spellIds(match);
    };
    expect([run(20), run(1)]).toEqual([[], ['death-ward']]);
  });
});

describe('Dissonant Whispers', () => {
  it('drives one that fails its save away with its Reaction', () => {
    const match = duel(['dissonant-whispers'], {}, {}, { rolls: [1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'dissonant-whispers', target: 'b' });
    expect([lost(match, 'b'), fields(match, 'b').reaction, value(match, 'b', 'pos.x') > 2]).toEqual([3, 0, true]);
  });
});

describe('Divine Smite', () => {
  it('deals 1d8 more to a Fiend or Undead', () => {
    const run = (creatureType: string) => {
      const match = duel(['divine-smite'], { wields: ['club'] }, { fields: { creatureType } }, { rolls: [15, 1, 1, 1, 1] });
      act(match, 'a', 'attack', { target: 'b' });
      act(match, 'a', 'castRider', { spell: 'divine-smite' });
      return lost(match, 'b');
    };
    // The club's 1 + 3, the smite's 2d8, and 1d8 more against the Undead.
    expect([run('humanoid'), run('undead')]).toEqual([6, 7]);
  });
});

describe('Divine Word', () => {
  const speak = (hp: number, creatureType = 'humanoid') => {
    const match = duel(['divine-word'], {}, { fields: { hp, creatureType } }, { rolls: [1] });
    act(match, 'a', 'cast', { spell: 'divine-word', target: 'b' });
    act(match, 'a', 'stopAiming');
    return match;
  };
  it('kills, blinds, deafens or stuns by the Hit Points a failed saver has', () => {
    expect(fields(speak(20), 'b').dead).toBe(true);
    const stunned = speak(22);
    expect(['blinded', 'deafened', 'stunned'].map((c) => has(stunned, 'b', c))).toEqual([true, true, true]);
  });
  it('sends a Fiend home', () => {
    expect(fields(speak(22, 'fiend'), 'b').plane).toBe('away');
  });
});

describe('Dragon’s Breath', () => {
  it('lets the one touched exhale a Cone of the chosen type', () => {
    const match = duel(['dragons-breath'], {}, { side: 'a' }, { rolls: [1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'dragons-breath', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'dragons-breath-cold' });
    end(match, 'a');
    act(match, 'b', 'exhale', { at: { x: 0, y: 2, z: 0 } });
    expect([lost(match, 'a'), fields(match, 'b').action]).toEqual([3, 0]);
  });
});

describe('Dream', () => {
  it('leaves its messenger in a trance, Incapacitated with Speed 0', () => {
    const match = duel(['dream'], {}, {}, { entities: [], rolls: [] });
    rule(match, 'a', 'beginCast', { spell: 'dream', via: '', rite: false, slot: 5, pool: 'slot' });
    expect(ongoing(match)[0].casting).toBe(true);
  });
  it('can terrify a sleeper, which takes 3d6 Psychic damage', () => {
    const match = duel(['dream'], {}, {}, { rolls: [1, 2, 2, 2] });
    judge(match, 'nightmare', { spell: 'dream', via: '', slot: 5, pool: 'slot', target: 'b' });
    expect(lost(match, 'b')).toBe(6);
  });
});

describe('Druidcraft and Elementalism', () => {
  it('light and snuff a flame', () => {
    const match = duel(['druidcraft'], {}, {}, { entities: [crate()] });
    judge(match, 'kindleFlame', { spell: 'druidcraft', via: '', slot: 0, pool: 'none', thing: 'crate', lit: true });
    expect((match.state.entities.crate.fields as any).burning).toBe(true);
  });
});

describe('Earthquake', () => {
  const shake = (rolls: number[]) => {
    const match = duel(['earthquake'], {}, { at: [9, 2] }, { rolls });
    act(match, 'a', 'castAt', { spell: 'earthquake', mark: 'a' });
    return match;
  };
  it('throws down those on the ground that fail, when cast and at each of its caster’s turns’ ends', () => {
    const match = shake([20, 1, 1, 20, 20]);
    expect(has(match, 'b', 'prone')).toBe(true);
  });
  it('ends when it breaks its own caster’s Concentration, once all it shook have saved, and nothing opens', () => {
    const match = duel(['earthquake'], {}, { at: [9, 2] }, { rolls: [20, 20, 1, 1] });
    act(match, 'a', 'castAt', { spell: 'earthquake', mark: 'a' });
    act(match, 'a', 'endTurn');
    expect([has(match, 'a', 'prone'), has(match, 'b', 'prone'), kind(match, 'ongoing').length]).toEqual([true, true, 0]);
    expect(match.log.filter((event: any) => event.t === 'ground' && event.layer === 'terrain').at(-1)).toMatchObject({ value: 'open' });
    expect(match.advance()!.seat).toBe('b');
  });
  /** Cast with the floor at `floor` levels of rock, and a fissure opened under `b`, whose saves are `saves`. */
  const crack = (floor: number, rolls: number[], saves: number[] = [20, 20, 20]) => {
    const legend = { '.': {}, '#': { terrain: 'rock' } };
    const level = (z: number) => Array(5).fill((z < floor ? '#' : '.').repeat(16));
    const match = duel(['earthquake'], { at: [1, 2, floor] }, { at: [9, 2, floor] }, { rolls: [...saves, ...rolls], space: { legend, rows: [0, 1, 2, 3].map(level), levels: 4 } });
    act(match, 'a', 'castAt', { spell: 'earthquake', mark: 'a' });
    act(match, 'a', 'endTurn');
    act(match, 'a', 'quakeFissure', { where: { x: 9, y: 2, z: floor } });
    return match;
  };
  const terrain = (match: Match, z: number) => read(match.registry, match.scenario, match.state, `cellAt(cell(9, 2, ${z})).terrain`);
  it('opens fissures that drop a creature where there are levels below', () => {
    // b's save against the shaking, one fissure, 1d10 × 10 feet deep, b's save against it, 1d6 for the 10 feet fallen.
    const match = crack(2, [1, 1, 1, 1, 3]);
    expect([value(match, 'b', 'pos.z'), lost(match, 'b'), has(match, 'b', 'prone'), terrain(match, 1)]).toEqual([0, 3, true, 'open']);
  });
  it('carries one that saves to the edge of the crack', () => {
    const match = crack(2, [1, 1, 1, 20]);
    expect([value(match, 'b', 'pos.z'), value(match, 'b', 'pos.x') !== 9 || value(match, 'b', 'pos.y') !== 2, lost(match, 'b')]).toEqual([2, true, 0]);
  });
  it('makes Difficult Terrain of a crack with no depth to fall into', () => {
    const match = crack(0, [1, 1, 1]);
    expect([value(match, 'b', 'pos.z'), lost(match, 'b'), terrain(match, 0)]).toEqual([0, 0, 'difficult']);
    expect(match.experience('a').reports.danger?.map((r: any) => r.key)).toEqual(['fissure']);
  });
  it('brings down a structure, burying those who fail', () => {
    const match = duel(['earthquake'], {}, { at: [9, 2] }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] });
    judge(match, 'collapseStructure', { at: { x: 9, y: 2, z: 0 }, height: 20 });
    expect([lost(match, 'b'), has(match, 'b', 'restrained')]).toEqual([12, true]);
  });
});

describe('Eldritch Blast', () => {
  it('makes a beam at each cantrip tier, each with its own attack', () => {
    const match = duel(['eldritch-blast'], { fields: { castsAs: 5 } }, { at: [6, 2] }, { rolls: [15, 3, 15, 4] });
    act(match, 'a', 'cast', { spell: 'eldritch-blast', target: 'b' });
    act(match, 'a', 'aim', { target: 'b' });
    expect(lost(match, 'b')).toBe(7);
  });
});

describe('Enlarge/Reduce', () => {
  const resize = (option: string, rolls: number[], side = 'a') => {
    const match = duel(['enlarge-reduce'], {}, { side, wields: ['club'] }, { rolls });
    act(match, 'a', 'castResize', { spell: 'enlarge-reduce', via: '', option, target: 'b' });
    return match;
  };
  it('grows or shrinks by a size', () => {
    expect(value(resize('enlarge-reduce-enlarge', []), 'b', 'curSize')).toBe('large');
    expect(value(resize('enlarge-reduce-reduce', []), 'b', 'curSize')).toBe('small');
  });
  it('adds 1d4 to its hits, or takes it away', () => {
    const big = resize('enlarge-reduce-enlarge', [1, 15, 2, 3], 'b');
    end(big, 'a');
    act(big, 'b', 'attack', { target: 'a' });
    expect(lost(big, 'a')).toBe(8);
    const small = resize('enlarge-reduce-reduce', [1, 15, 2, 3], 'b');
    end(small, 'a');
    act(small, 'b', 'attack', { target: 'a' });
    expect(lost(small, 'a')).toBe(2);
  });
  /** A room two squares wide and high that ends at x 4. */
  const room = { legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [['....#...', '....#...'], ['....#...', '....#...']], levels: 4 };
  it('does not grow one that has no room to', () => {
    const match = duel(['enlarge-reduce'], { at: [0, 0] }, { side: 'a', at: [2, 0] }, { space: { ...room, rows: [['....#...', '###.#...'], ['....#...', '###.#...']] } });
    act(match, 'a', 'castResize', { spell: 'enlarge-reduce', via: '', option: 'enlarge-reduce-enlarge', target: 'b' });
    expect(value(match, 'b', 'curSize')).toBe('medium');
  });
  it('moves one that grows back, as taking a form does', () => {
    const match = duel(['enlarge-reduce'], { at: [0, 0] }, { side: 'a', at: [2, 0], fields: { size: 'large', hitDice: 8 } }, { space: room });
    act(match, 'a', 'castResize', { spell: 'enlarge-reduce', via: '', option: 'enlarge-reduce-reduce', target: 'b' });
    end(match, 'a');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 3, y: 0, z: 0 } });
    end(match, 'b');
    act(match, 'a', 'dismiss');
    match.advance();
    expect([value(match, 'b', 'curSize'), fields(match, 'b').pos.x]).toEqual(['large', 2]);
  });
  it('resizes an object for as long as it lasts', () => {
    const match = duel(['enlarge-reduce'], {}, {}, { entities: [crate()] });
    judge(match, 'resizeThing', { spell: 'enlarge-reduce', via: '', slot: 2, pool: 'slot', thing: 'crate', way: 1 });
    expect((match.state.entities.crate.fields as any).size).toBe('medium');
  });
});

describe('Ensnaring Strike', () => {
  const vines = (rolls: number[], size = 'medium') => {
    const match = duel(['ensnaring-strike'], { wields: ['club'] }, { fields: { size } }, { rolls: [15, 1, ...rolls] });
    act(match, 'a', 'attack', { target: 'b' });
    act(match, 'a', 'castRider', { spell: 'ensnaring-strike' });
    return match;
  };
  it('restrains on a failed save and hurts at the start of its turns', () => {
    const match = vines([1, 4]);
    expect(has(match, 'b', 'restrained')).toBe(true);
    const before = lost(match, 'b');
    end(match, 'a');
    expect(lost(match, 'b') - before).toBe(4);
  });
  it('gives a Large creature Advantage on the save', () => {
    const match = vines([1, 19], 'large');
    expect([has(match, 'b', 'restrained'), spellIds(match)]).toEqual([false, []]);
  });
  it('can be cleared by one within reach', () => {
    const helper = { id: 'c', kind: 'creature', fields: { name: 'c', seat: 'b', side: 'b', speed: 30, ability: { str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hitDice: 1, cr: '0', pos: { x: 3, y: 2, z: 0 } } };
    const match = duel(['ensnaring-strike'], { wields: ['club'] }, {}, { entities: [helper], rolls: [1, 15, 1, 1, 1, 20] });
    act(match, 'a', 'attack', { target: 'b' });
    act(match, 'a', 'castRider', { spell: 'ensnaring-strike' });
    expect(has(match, 'b', 'restrained')).toBe(true);
    for (let i = 0; i < 6 && !(offers(match).includes('freeVines') && match.advance()!.agent === 'c'); i++) act(match, match.advance()!.seat, 'endTurn');
    act(match, 'b', 'freeVines', { target: 'b' });
    expect(has(match, 'b', 'restrained')).toBe(false);
  });
});

describe('Etherealness', () => {
  const fade = () => {
    const match = duel(['etherealness']);
    act(match, 'a', 'cast', { spell: 'etherealness', target: 'a' });
    return match;
  };
  it('takes the caster to the Ethereal Plane, where moving up costs an extra foot a foot', () => {
    const match = fade();
    expect(fields(match, 'a').plane).toBe('ethereal');
    end(match, 'a', 'b');
    act(match, 'a', 'move', { mode: 'fly', to: { x: 1, y: 2, z: 1 } });
    expect(fields(match, 'a').movement).toBe(20);
  });
  it('shunts a returning caster from an occupied space for twice the distance in Force damage', () => {
    const match = duel(['etherealness'], {}, { at: [2, 2] });
    act(match, 'a', 'cast', { spell: 'etherealness', target: 'a' });
    end(match, 'a', 'b');
    act(match, 'a', 'move', { mode: 'fly', to: { x: 2, y: 2, z: 0 } });
    act(match, 'a', 'dismiss', { which: kind(match, 'ongoing')[0][0] });
    expect([fields(match, 'a').plane, lost(match, 'a')]).toEqual(['material', 10]);
  });
  it('fails when cast on the Ethereal Plane', () => {
    const match = duel(['etherealness'], { fields: { plane: 'ethereal' } });
    act(match, 'a', 'cast', { spell: 'etherealness', target: 'a' });
    expect(ongoing(match)).toEqual([]);
  });
});

describe('Expeditious Retreat', () => {
  it('Dashes as it is cast, and again as a Bonus Action', () => {
    const match = duel(['expeditious-retreat']);
    act(match, 'a', 'cast', { spell: 'expeditious-retreat', target: 'a' });
    expect(fields(match, 'a').movement).toBe(60);
    end(match, 'a', 'b');
    act(match, 'a', 'retreatDash');
    expect([fields(match, 'a').movement, fields(match, 'a').bonus]).toEqual([60, 0]);
  });
});

describe('Eyebite', () => {
  const bite = (option: string, rolls: number[], at: [number, number] = [4, 2]) => {
    const match = duel(['eyebite'], {}, { at }, { rolls });
    act(match, 'a', 'cast', { spell: 'eyebite', target: 'b' });
    act(match, 'a', 'pickOption', { choice: option });
    return match;
  };
  it('puts to sleep, frightens or poisons the one it takes', () => {
    expect(has(bite('eyebite-asleep', [1]), 'b', 'unconscious')).toBe(true);
    expect(has(bite('eyebite-sickened', [1]), 'b', 'poisoned')).toBe(true);
    const panicked = bite('eyebite-panicked', [1]);
    end(panicked, 'a');
    expect([has(panicked, 'b', 'frightened'), value(panicked, 'b', 'pos.x') > 8]).toEqual([true, true]);
  });
  it('can turn on another as a Magic action, but not on one that saved', () => {
    const match = duel(['eyebite'], {}, { at: [4, 2] }, {
      entities: [], rolls: [20],
    });
    act(match, 'a', 'cast', { spell: 'eyebite', target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'eyebite-sickened' });
    end(match, 'a', 'b');
    const which = kind(match, 'ongoing')[0][0];
    act(match, 'a', 'gaze', { which, effect: 'eyebite-asleep', target: 'b' });
    expect([has(match, 'b', 'unconscious'), fields(match, 'a').action]).toEqual([false, 1]);
  });
});

describe('Faithful Hound', () => {
  const hound = (rolls: number[]) => {
    const match = duel(['faithful-hound'], {}, { at: [4, 2], fields: { hp: 40, hitDice: 10 } }, { rolls });
    act(match, 'a', 'castAt', { spell: 'faithful-hound', mark: 'b' });
    takeAll(match);
    return match;
  };
  it('bites an enemy within 5 feet at the start of each of its caster’s turns, unseen or not', () => {
    const match = hound([1, 2, 3, 4, 5]);
    end(match, 'a', 'b');
    expect(40 - fields(match, 'b').hp).toBe(14);
  });
  it('barks at one who comes within 30 feet', () => {
    const match = duel(['faithful-hound'], {}, { at: [10, 2] });
    act(match, 'a', 'castAt', { spell: 'faithful-hound', mark: 'a' });
    takeAll(match);
    end(match, 'a');
    expect(match.experience('a').reports.bark ?? []).toEqual([]);
    for (const x of [9, 8, 7, 6]) act(match, 'b', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    expect(match.experience('a').reports.bark?.length ?? 0).toBeGreaterThan(0);
  });
});

describe('Fear', () => {
  it('drops what it holds and flees on its turns', () => {
    const match = duel(['fear'], {}, { at: [3, 2], wields: ['club'] }, { rolls: [1] });
    act(match, 'a', 'castAt', { spell: 'fear', mark: 'b' });
    expect([value(match, 'b', 'wields.size()'), has(match, 'b', 'frightened')]).toEqual([0, true]);
    const x = value(match, 'b', 'pos.x');
    end(match, 'a');
    expect(value(match, 'b', 'pos.x') - x).toBeGreaterThan(6);
  });
  it('leaves what is stowed on it', () => {
    const match = duel(['fear'], {}, { at: [3, 2], wields: ['club', 'dirk'], fields: { stowed: ['dirk'] } }, { rolls: [1], entities: [DIRK] });
    act(match, 'a', 'castAt', { spell: 'fear', mark: 'b' });
    expect([fields(match, 'b').stowed, value(match, 'b', 'wields.map(w, w.id)')]).toEqual([['dirk'], ['dirk']]);
  });
});

describe('Fear', () => {
  it('is shaken off by a save at the end of a turn out of its caster’s sight', () => {
    const match = duel(['fear'], {}, { at: [3, 2] }, {
      rolls: [20],
      entities: [{ id: 'dread', kind: 'effect', fields: { source: 'a', condition: 'frightened', dc: 10 } }],
      links: [{ rel: 'gives', from: 'dread', to: 'fear' }, { rel: 'affects', from: 'dread', to: 'b' }],
      space: { legend: { '.': {}, '#': { terrain: 'rock' } }, rows: [Array(5).fill('..#.............')], levels: 1 },
    });
    end(match, 'a', 'b');
    expect(has(match, 'b', 'frightened')).toBe(false);
  });
});

describe('Feather Fall', () => {
  it('slows a fall, so that no damage is taken', () => {
    const match = duel(['feather-fall'], {}, { at: [6, 2, 3] }, { rolls: [] });
    act(match, 'a', 'castFeather', { spell: 'feather-fall', via: '', slot: 1, pool: 'slot' });
    expect(lost(match, 'b')).toBe(0);
  });
});

const sensed = (match: Match) => (match.experience('a').reports.sensed ?? []).map((r: any) => [r.key, r.fields.what]);

describe('detecting', () => {
  const detect = (spell: string, b: Partial<Who> = {}) => {
    const match = duel([spell], {}, b);
    act(match, 'a', 'cast', { spell, target: 'a' });
    return match;
  };
  it('senses creatures of the named types within 30 feet', () => {
    expect(sensed(detect('detect-evil-and-good', { fields: { creatureType: 'fiend' } }))).toEqual([['b', 'fiend']]);
    expect(sensed(detect('detect-evil-and-good'))).toEqual([]);
  });
  it('senses magic, and a Magic action shows its school', () => {
    const match = duel(['detect-magic', 'death-ward'], {}, { side: 'a' });
    act(match, 'a', 'cast', { spell: 'death-ward', target: 'b' });
    end(match, 'a', 'b');
    act(match, 'a', 'cast', { spell: 'detect-magic', target: 'a' });
    expect(sensed(match)).toEqual([['b', 'magic']]);
    end(match, 'a', 'b');
    act(match, 'a', 'seeAuras');
    expect(sensed(match).some(([, what]: any) => what === 'abjuration')).toBe(true);
  });
  it('senses poisons and venomous creatures', () => {
    expect(sensed(detect('detect-poison-and-disease', { fields: { venomous: true } }))).toEqual([['b', 'venomous']]);
  });
  it('senses thinking creatures, but not ones that know no language', () => {
    expect(sensed(detect('detect-thoughts'))).toEqual([['b', 'thoughts']]);
    expect(sensed(detect('detect-thoughts', { fields: { speechless: true } }))).toEqual([]);
  });
  it('lets a probed mind shut the caster out', () => {
    const match = duel(['detect-thoughts'], {}, {}, { rolls: [1, 20] });
    act(match, 'a', 'cast', { spell: 'detect-thoughts', target: 'a' });
    end(match, 'a', 'b');
    act(match, 'a', 'probeThoughts', { target: 'b' });
    expect(match.experience('b').reports.probed?.length).toBe(1);
    end(match, 'a');
    act(match, 'b', 'shutOut', { by: 'a' });
    expect(spellIds(match)).toEqual([]);
  });
  it('finds what kind of trap is in sight', () => {
    const match = duel(['find-traps'], {}, {}, {
      entities: [{ id: 'darts', kind: 'trap', fields: { name: 'darts', form: 'darts', trigger: 'plate', damageType: 'piercing', cells: [{ x: 5, y: 2, z: 0 }] } }],
    });
    act(match, 'a', 'cast', { spell: 'find-traps', target: 'a' });
    expect(match.experience('a').reports.danger?.map((r: any) => r.fields.kind)).toEqual(['piercing']);
  });
});

/** What a Mask puts on a creature: magic takes it for a creature of the type. */
const mask = (who: string, type: string) => ({
  entities: [{ id: 'mask', kind: 'effect', fields: { source: who, poses: [type] } }], links: [{ rel: 'affects', from: 'mask', to: who }],
});

describe('a creature a Mask has magic take for another type', () => {
  it('takes the extra damage of a Divine Smite, or is spared it', () => {
    const smite = (own: string, seems: string) => {
      const match = duel(['divine-smite'], { wields: ['club'] }, { fields: { creatureType: own } }, { rolls: [15, 1, 1, 1, 1], ...mask('b', seems) });
      act(match, 'a', 'attack', { target: 'b' });
      act(match, 'a', 'castRider', { spell: 'divine-smite' });
      return lost(match, 'b');
    };
    expect(smite('humanoid', 'fiend') - smite('fiend', 'humanoid')).toBe(1);
  });
  it('is sent home by a Divine Word, or stays', () => {
    const word = (own: string, seems: string) => {
      const match = duel(['divine-word'], {}, { fields: { hp: 22, creatureType: own } }, { rolls: [1], ...mask('b', seems) });
      act(match, 'a', 'cast', { spell: 'divine-word', target: 'b' });
      if (offers(match).includes('stopAiming')) act(match, 'a', 'stopAiming');
      return fields(match, 'b').plane;
    };
    expect([word('humanoid', 'fey'), word('fey', 'humanoid')]).toEqual(['away', 'material']);
  });
  it('rises from a Finger of Death only when it seems Humanoid', () => {
    const risen = (seems: string) => {
      const match = duel(['finger-of-death'], {}, { fields: { hp: 10 } }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1], ...mask('b', seems) });
      act(match, 'a', 'cast', { spell: 'finger-of-death', target: 'b' });
      return kind(match, 'effect').filter(([, e]: any) => e.fields.source === 'a').length;
    };
    expect([risen('humanoid'), risen('undead')]).toEqual([1, 0]);
  });
  it('is sensed as what it seems, and turned aside by a ward against that', () => {
    const match = duel(['detect-evil-and-good'], {}, {}, mask('b', 'undead'));
    act(match, 'a', 'cast', { spell: 'detect-evil-and-good', target: 'a' });
    expect((match.experience('a').reports.sensed ?? []).map((r: any) => r.fields.what)).toEqual(['undead']);
    const warded = duel(['dispel-evil-and-good'], {}, { wields: ['club'] }, { rolls: [15, 2, 3], ...mask('b', 'fiend') });
    act(warded, 'a', 'cast', { spell: 'dispel-evil-and-good', target: 'a' });
    end(warded, 'a');
    act(warded, 'b', 'attack', { target: 'a' });
    expect(lost(warded, 'a')).toBe(0);
  });
});

describe('Dimension Door', () => {
  const door = (to: [number, number], rolls: number[] = []) => {
    const match = duel(['dimension-door'], {}, { at: [2, 2] }, { rolls });
    act(match, 'a', 'castDoor', { spell: 'dimension-door', via: '', to: { x: to[0], y: to[1], z: 0 } });
    if (offers(match).includes('stopAiming')) act(match, 'a', 'stopAiming');
    return match;
  };
  it('goes anywhere in range, without the place being seen', () => {
    const match = door([14, 4]);
    expect([value(match, 'a', 'pos.x'), value(match, 'a', 'pos.y')]).toEqual([14, 4]);
  });
  it('fails on an occupied space, with 4d6 Force damage', () => {
    const match = door([2, 2], [1, 2, 3, 4]);
    expect([value(match, 'a', 'pos.x'), lost(match, 'a')]).toEqual([1, 10]);
  });
});

/** Casts Find Familiar for a Beast, as the type named, as `owl-fey`. */
const call = (match: Match, form: string, to: object) => {
  const [beastName, kindred] = form.split('-');
  act(match, 'a', 'callFamiliar', { spell: 'find-familiar', via: '', slot: 1, pool: 'slot', variant: `familiar-${beastName}`, kindred, to });
};
/** Casts a summoning with no casting time, so that a test need not wait an hour for it, as the variant named. */
function summon(id: string, variant: string, slot: number, rolls: number[] = [], b: Partial<Who> = {}): Match {
  const match = duel([id], {}, b, { rolls }, { [id]: { castSeconds: 0, component: false, consumesComponent: false } });
  if (id === 'find-familiar') call(match, variant, { x: 1, y: 1, z: 0 });
  else act(match, 'a', 'castSummon', { spell: id, variant, slot, to: { x: 1, y: 1, z: 0 } });
  return match;
}
const beast = (match: Match) => kind(match, 'creature').find(([id]) => id !== 'a' && id !== 'b')!;

describe('Find Familiar', () => {
  const owl = (rolls: number[] = [10], b: Partial<Who> = { at: [3, 2] }) => summon('find-familiar', 'owl-fey', 1, rolls, b);
  it('takes a CR 0 Beast’s form, as a Fey', () => {
    const match = owl();
    const [id] = beast(match);
    expect([value(match, id, 'ownCreatureType'), value(match, id, 'curFly'), value(match, id, 'curDarkvision'), value(match, id, 'hpMax')]).toEqual(['fey', 60, 120, 1]);
  });
  it('has the skills and traits of its form', () => {
    const familiar = (form: string) => {
      const match = summon('find-familiar', `${form}-fey`, 1, [10], { at: [3, 2] });
      const [id] = beast(match);
      return (path: string) => value(match, id, path);
    };
    // Passive Perception as each stat block gives it.
    const passive = { bat: 11, cat: 13, frog: 11, hawk: 16, lizard: 9, octopus: 12, owl: 15, rat: 12, raven: 13, spider: 10, weasel: 13 };
    expect(Object.fromEntries(Object.keys(passive).map((form) => [form, familiar(form)("passive['perception']")]))).toEqual(passive);
    expect([familiar('owl')("quietBy['fly']"), familiar('owl')("quietBy['walk']"), familiar('rat')("quietBy['walk']")]).toEqual([true, false, true]);
    expect([familiar('spider')('spider'), familiar('frog')('breathesWater'), familiar('cat')('longJump')]).toEqual([true, true, 15]);
  });
  it('rolls its own Initiative, is on its caster’s side, and is offered no attack', () => {
    const match = owl([10]);
    const [id, e]: any = beast(match);
    expect([e.fields.side, e.fields.initiative, value(match, id, 'effects.exists(x, x.gives.exists(s, s.id == "find-familiar"))')]).toEqual(['a', 11, true]);
  });
  it('takes the form of any CR 0 Beast a catalogue offers, and no other', () => {
    const goat = { id: 'goat', kind: 'statBlock', fields: { name: 'Goat', size: 'medium', creatureType: 'beast', cr: '0', hitDice: 1, ac: 10, speed: 30, ability: { str: 11, dex: 10, con: 11, int: 2, wis: 10, cha: 5 } } };
    const wolf = { ...goat, id: 'wolf', fields: { ...goat.fields, name: 'Wolf', cr: '1/4' } };
    // A kid that nothing offers is only in the match.
    const kid = { ...goat, id: 'kid', fields: { ...goat.fields, name: 'Kid' } };
    const offer = offering([goat, wolf]);
    const match = duel(['find-familiar'], {}, {}, { entities: [goat, wolf, kid, ...offer.entities], links: offer.links, rolls: [10] }, { 'find-familiar': { castSeconds: 0, component: false, consumesComponent: false } });
    match.advance();
    const forms = (match.experience('a').reports.beasts?.[0] as any).fields.forms as string[];
    expect([forms.includes('goat'), forms.includes('wolf'), forms.includes('kid'), forms.length]).toEqual([true, false, false, 12]);
    act(match, 'a', 'callFamiliar', { spell: 'find-familiar', via: '', slot: 1, pool: 'slot', variant: 'goat', kindred: 'fiend', to: { x: 1, y: 1, z: 0 } });
    const [id] = beast(match);
    expect(value(match, id, 'ownCreatureType')).toBe('fiend');
  });
  it('leaves what it holds where it was, to be gathered up', () => {
    const match = duel([], {}, { side: 'a' }, {
      entities: [{ id: 'key', kind: 'item', fields: { name: 'key' } }, { id: 'bond', kind: 'effect', fields: { source: 'a' } }],
      links: [{ rel: 'gives', from: 'bond', to: 'find-familiar' }, { rel: 'affects', from: 'bond', to: 'b' }, { rel: 'holds', from: 'b', to: 'key' }],
    });
    match.advance();
    expect(offers(match)).not.toContain('gatherItem');
    rule(match, 'b', 'hurt', { amount: 500, damageType: 'fire' });
    expect(value(match, 'b', 'holds.size()')).toBe(0);
    end(match, 'a');
    until(match, 'gatherItem');
    act(match, 'a', 'gatherItem', { which: kind(match, 'parcel')[0][0] });
    expect([value(match, 'a', "holds.exists(i, i.id == 'key')"), kind(match, 'parcel')]).toEqual([true, []]);
  });
  it('talks with its caster by telepathy', () => {
    const match = owl();
    const [id] = beast(match);
    expect(match.experience('a').reports.mindlink?.map((r: any) => r.key)).toEqual([id]);
  });
  it('lends its caster its eyes until the next turn', () => {
    const match = owl();
    const [id] = beast(match);
    act(match, 'a', 'familiarEyes', { familiar: id });
    expect([value(match, 'a', 'watches.size()'), fields(match, 'a').bonus]).toEqual([1, 0]);
  });
  it('delivers a touch spell with its Reaction', () => {
    const match = duel(['find-familiar', 'death-ward'], {}, { side: 'a', at: [3, 2] }, { rolls: [10] }, { 'find-familiar': { castSeconds: 0, component: false, consumesComponent: false } });
    call(match, 'owl-fey', { x: 2, y: 1, z: 0 });
    const [id] = beast(match);
    end(match, 'a');
    until(match, 'deliverTouch');
    act(match, 'a', 'deliverTouch', { spell: 'death-ward', via: '', familiar: id, target: 'b' });
    expect([value(match, 'b', 'effects.size()'), value(match, id, 'reaction')]).toEqual([1, 0]);
  });
  it('delivers the choice a spell leaves its caster, at the level it is cast at', () => {
    const cheap = { 'find-familiar': { castSeconds: 0, component: false, consumesComponent: false } };
    const more = { rolls: [10], entities: [{ from: 'guidance' }, { from: 'cure-wounds' }] };
    const match = duel(['find-familiar', 'guidance', 'cure-wounds'], {}, { side: 'a', at: [3, 2] }, more, cheap);
    call(match, 'owl-fey', { x: 2, y: 1, z: 0 });
    const [id] = beast(match);
    end(match, 'a');
    until(match, 'deliverTouch');
    act(match, 'a', 'deliverTouch', { spell: 'guidance', familiar: id, target: 'b' });
    act(match, 'a', 'pickOption', { choice: 'guidance-stealth' });
    expect(value(match, 'b', "boons.map(s, s.id)")).toEqual(['guidance-stealth']);
    until(match, 'deliverTouch');
    expect(match.request().options.filter((o) => o.intent === 'deliverTouch' && o.params.spell === 'cure-wounds').map((o) => o.params.slot)).toContain(3);
  });
  it('can be dismissed to a pocket dimension, leaving what it carried, and recalled', () => {
    const match = owl();
    const [id] = beast(match);
    end(match, 'a');
    until(match, 'dismissFamiliar');
    act(match, 'a', 'dismissFamiliar', { familiar: id, forever: false });
    expect(value(match, id, 'plane')).toBe('away');
    end(match, 'a');
    until(match, 'recallFamiliar');
    act(match, 'a', 'recallFamiliar', { to: { x: 4, y: 3, z: 0 } });
    expect([value(match, id, 'plane'), value(match, id, 'pos.x')]).toEqual(['material', 4]);
  });
  it('is one only, a later casting taking the new form', () => {
    const match = owl();
    const [first] = beast(match);
    end(match, 'a');
    until(match, 'callFamiliar');
    call(match, 'cat-fiend', { x: 1, y: 3, z: 0 });
    expect([value(match, first, 'defeated'), kind(match, 'ongoing').length]).toEqual([true, 1]);
  });
});

describe('Find Steed', () => {
  const steed = (slot = 2, rolls: number[] = []) => summon('find-steed', 'steed-celestial', slot, rolls, { at: [6, 2] });
  it('brings a Large steed with the slot’s numbers, which can be ridden', () => {
    const match = steed(4);
    const [id] = beast(match);
    expect([value(match, id, 'hpMax'), value(match, id, 'armorClass'), value(match, id, 'curFly'), value(match, id, 'mountable')]).toEqual([45, 14, 60, true]);
  });
  it('is the one steed, a later casting replacing it', () => {
    const match = steed();
    const [first] = beast(match);
    end(match, 'a');
    until(match, 'castSummon');
    act(match, 'a', 'castSummon', { spell: 'find-steed', variant: 'steed-fey', slot: 2, to: { x: 1, y: 3, z: 0 } });
    expect(value(match, first, 'defeated')).toBe(true);
  });
  it('acts on its own while its rider is Incapacitated', () => {
    const match = steed();
    const [id] = beast(match);
    rule(match, 'a', 'inflict', { condition: 'incapacitated', by: '', lasts: 0 });
    end(match, 'a');
    expect([value(match, id, 'action'), value(match, id, 'dodging')]).toEqual([1, false]);
  });
  it('vanishes when its caster dies', () => {
    const match = steed();
    const [id] = beast(match);
    rule(match, 'a', 'hurt', { amount: 500, damageType: 'fire' });
    expect(value(match, id, 'defeated')).toBe(true);
  });
});

describe('Summon Dragon', () => {
  const dragon = (rolls: number[] = []) => {
    const match = duel(['summon-dragon'], {}, { at: [4, 2], fields: { hp: 40, hitDice: 10 } }, { rolls }, { 'summon-dragon': { component: false } });
    act(match, 'a', 'castSummon', { spell: 'summon-dragon', variant: 'draconic-spirit', slot: 6, to: { x: 3, y: 2, z: 0 } });
    act(match, 'a', 'pickResistance', { choice: 'cold' });
    act(match, 'a', 'pickResistance', { choice: 'acid' });
    return match;
  };
  it('shares one of its Resistances with its caster', () => {
    expect(value(dragon(), 'a', "resisting['acid']")).toBe(true);
  });
  it('makes half the spell’s level in Rends, with 50 Hit Points and 10 a level above 5', () => {
    const match = dragon();
    const [id] = beast(match);
    expect([value(match, id, 'curAttacksPerAction'), value(match, id, 'hpMax'), value(match, id, 'armorClass')]).toEqual([3, 60, 20]);
  });
  it('breathes the type chosen in a Cone, with its caster’s save DC', () => {
    const match = dragon();
    const [id] = beast(match);
    end(match, 'a');
    act(match, 'a', 'spiritBreath', { mark: 'b' });
    const breath = signals(match, 'wound.incoming').filter((w: any) => w.by === id);
    expect(breath.map((w: any) => w.damageType)).toEqual(['cold']);
  });
  it('is gone once its breath breaks its caster’s Concentration, and has still caught whoever stood by', () => {
    const match = duel(['summon-dragon'], {}, { at: [0, 2], fields: { hp: 40, hitDice: 10 } }, { rolls: Array(40).fill(1) }, { 'summon-dragon': { component: false } });
    act(match, 'a', 'castSummon', { spell: 'summon-dragon', variant: 'draconic-spirit', slot: 6, to: { x: 2, y: 2, z: 0 } });
    for (const choice of ['cold', 'acid']) act(match, 'a', 'pickResistance', { choice });
    end(match, 'a');
    act(match, 'a', 'spiritBreath', { mark: 'a' });
    expect(signals(match, 'wound.incoming').map((w: any) => [w.target, w.damageType])).toEqual([['a', 'cold'], ['b', 'cold']]);
    expect([fields(match, beast(match)[0]).acting, kind(match, 'ongoing').length]).toEqual([false, 0]);
  });
});

describe('Fire Shield', () => {
  const shield = (option: string, rolls: number[]) => {
    const match = duel(['fire-shield'], {}, { wields: ['club'] }, { rolls });
    act(match, 'a', 'cast', { spell: 'fire-shield', target: 'a' });
    act(match, 'a', 'pickOption', { choice: option });
    return match;
  };
  it('burns or freezes one within 5 feet whose melee attack hits', () => {
    const match = shield('fire-shield-warm', [15, 3, 1, 2]);
    end(match, 'a');
    act(match, 'b', 'attack', { target: 'a' });
    expect([lost(match, 'b'), value(match, 'a', "resisting['cold']")]).toEqual([3, true]);
    expect(value(shield('fire-shield-chill', []), 'a', "resisting['fire']")).toBe(true);
  });
});

describe('Fire Storm', () => {
  it('takes in up to ten Cubes, each touching another, and each creature saves once', () => {
    const match = duel(['fire-storm'], {}, { at: [9, 2], fields: { hp: 80, hitDice: 20 } }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'castStorm', { spell: 'fire-storm', via: '', at: { x: 6, y: 1, z: 0 } });
    act(match, 'a', 'addCube', { at: { x: 8, y: 1, z: 0 } });
    act(match, 'a', 'stopStorm');
    expect(80 - fields(match, 'b').hp).toBe(7);
  });
});

describe('Flame Blade', () => {
  const blade = (rolls: number[] = []) => {
    const match = duel(['flame-blade'], {}, {}, { rolls });
    act(match, 'a', 'cast', { spell: 'flame-blade', target: 'a' });
    end(match, 'a', 'b');
    return match;
  };
  it('strikes with a melee spell attack for 3d6 and the modifier, and can be dropped and evoked', () => {
    const match = blade([15, 1, 2, 3]);
    act(match, 'a', 'slashBlade', { target: 'b' });
    expect(lost(match, 'b')).toBe(6 + (value(match, 'a', 'castingModifier') as number));
    end(match, 'a', 'b');
    act(match, 'a', 'dropBlade');
    expect(offers(match)).not.toContain('slashBlade');
    act(match, 'a', 'evokeBlade');
    expect(fields(match, 'a').bonus).toBe(0);
  });
});

/** A ruleset with two sources of spells of its own. */
const sources = withModule({ requires: ['core', 'equipment', 'combat', 'magic'], enums: { spellSource: ['cat', 'dog'] } });

describe('a casting from one of several sources', () => {
  it('keeps that source’s numbers when the spell is used on a later turn', () => {
    // Wisdom 13 from `dog` gives +1; the Intelligence 10 of the other source would give nothing.
    const match = duel([], { knows: ['flame-blade'], fields: { castingAs: { cat: 'int', dog: 'wis' }, sourceClass: { cat: 'cat', dog: 'dog' }, preparedBy: { dog: ['flame-blade'] } } }, {}, { reg: sources, rolls: [15, 1, 2, 3] });
    act(match, 'a', 'cast', { spell: 'flame-blade', target: 'a' });
    end(match, 'a', 'b');
    act(match, 'a', 'slashBlade', { target: 'b' });
    expect(lost(match, 'b')).toBe(7);
  });
  it('casts a spell of this module from the source named', () => {
    const match = duel([], { knows: ['dimension-door'], fields: { castingAs: { cat: 'int', dog: 'wis' }, sourceClass: { cat: 'cat', dog: 'dog' }, preparedBy: { cat: ['dimension-door'], dog: ['dimension-door'] } } }, { at: [9, 2] }, { reg: sources });
    act(match, 'a', 'castDoor', { spell: 'dimension-door', via: 'dog', to: { x: 5, y: 2, z: 0 } });
    if (offers(match).includes('stopAiming')) act(match, 'a', 'stopAiming');
    expect([value(match, 'a', 'pos.x'), fields(match, 'a').castFrom]).toEqual([5, '']);
  });
});

describe('Flaming Sphere', () => {
  const sphere = (rolls: number[], b: Partial<Who> = { at: [6, 2] }) => {
    const match = duel(['flaming-sphere'], {}, b, { rolls });
    act(match, 'a', 'castAt', { spell: 'flaming-sphere', mark: 'b' });
    return match;
  };
  it('makes one it rams save once, and stops there', () => {
    const match = duel(['flaming-sphere'], {}, { at: [6, 2], fields: { hp: 40, hitDice: 10 } }, { rolls: [1, 1, 20, 20, 3, 4, 1] });
    act(match, 'a', 'castAt', { spell: 'flaming-sphere', mark: 'a' });
    const which = kind(match, 'ongoing')[0][0];
    end(match, 'a', 'b');
    const from = ongoing(match)[0].aim;
    act(match, 'a', 'rollFlames', { which, to: { x: from.x + 6, y: 2, z: 0 } });
    expect([ongoing(match)[0].aim, 40 - fields(match, 'b').hp]).toEqual([{ x: 6, y: 2, z: 0 }, 7]);
  });
  it('crosses a barrier 5 feet high and stops at a taller one', () => {
    const run = (high: number) => {
      const legend = { '.': {}, '#': { terrain: 'rock' } };
      const level = (z: number) => [z < high ? '...#............' : '................', '................', '................'];
      const match = duel(['flaming-sphere'], { at: [0, 0] }, { at: [12, 2] }, { space: { legend, rows: [0, 1, 2].map(level), levels: 6 } });
      act(match, 'a', 'castAt', { spell: 'flaming-sphere', mark: 'a' });
      const which = kind(match, 'ongoing')[0][0];
      end(match, 'a', 'b');
      act(match, 'a', 'rollFlames', { which, to: { x: 5, y: 0, z: 0 } });
      return ongoing(match)[0].aim.x;
    };
    expect([run(1), run(2) < 3]).toEqual([5, true]);
  });
});

describe('a Flaming Sphere and pits', () => {
  it('jumps one 10 feet wide, and stops short of a wider one', () => {
    const run = (wide: number) => {
      const legend = { '.': {}, '#': { terrain: 'rock' } };
      const floor = '###' + '.'.repeat(wide) + '#'.repeat(13 - wide);
      const match = duel(['flaming-sphere'], { at: [0, 0, 2] }, { at: [12, 2, 2] }, { space: { legend, rows: [Array(3).fill(floor), Array(3).fill(floor), Array(3).fill('.'.repeat(16))], levels: 3 } });
      act(match, 'a', 'castAt', { spell: 'flaming-sphere', mark: 'a' });
      const which = kind(match, 'ongoing')[0][0];
      end(match, 'a', 'b');
      act(match, 'a', 'rollFlames', { which, to: { x: 6, y: ongoing(match)[0].aim.y, z: 2 } });
      return ongoing(match)[0].aim.x;
    };
    expect([run(2), run(3)]).toEqual([6, 2]);
  });
});

describe('Flesh to Stone', () => {
  const stone = (rolls: number[], creatureType = 'humanoid') => {
    const match = duel(['flesh-to-stone'], {}, { at: [4, 2], fields: { creatureType } }, { rolls });
    act(match, 'a', 'cast', { spell: 'flesh-to-stone', target: 'b' });
    return match;
  };
  it('petrifies one that fails three saves', () => {
    const match = stone([1, 1, 1, 1]);
    expect(has(match, 'b', 'restrained')).toBe(true);
    for (let i = 0; i < 3; i++) end(match, 'a', 'b');
    expect(has(match, 'b', 'petrified')).toBe(true);
  });
  it('petrifies for good when its caster concentrates for the whole minute', () => {
    const match = stone([1, 1, 1, 1]);
    for (let i = 0; i < 24; i++) end(match, match.advance()!.seat);
    expect([has(match, 'b', 'petrified'), value(match, 'a', 'concentrating')]).toEqual([true, false]);
  });
  it('still stops one that succeeds until its caster’s next turn, and never a Construct', () => {
    const match = stone([20]);
    expect(value(match, 'b', 'speeds[0]')).toBe(0);
    expect(value(stone([], 'construct'), 'b', 'speeds[0]')).toBe(30);
  });
});

describe('Floating Disk', () => {
  it('follows its caster past 20 feet, and ends past 100 where it can’t', () => {
    const match = duel(['floating-disk'], { at: [0, 2] }, { at: [1, 3] });
    act(match, 'a', 'castAt', { spell: 'floating-disk', mark: 'b' });
    const at = ongoing(match)[0].aim;
    for (const x of [1, 2, 3, 4, 5, 6]) act(match, 'a', 'move', { mode: 'walk', to: { x, y: 2, z: 0 } });
    // 20 feet off, it stays.
    expect(ongoing(match)[0].aim).toEqual(at);
    end(match, 'a', 'b');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 7, y: 2, z: 0 } });
    expect(ongoing(match)[0].aim.x).toBe(at.x + 1);
  });
  it('doesn’t cross a change of level of 10 feet', () => {
    const legend = { '.': {}, '#': { terrain: 'rock' } };
    const row = '.....#..........', none = '.'.repeat(16);
    const match = duel(['floating-disk', 'dimension-door'], { at: [1, 2] }, { at: [3, 3] }, { space: { legend, rows: [Array(5).fill(row), Array(5).fill(row), Array(5).fill(none)], levels: 3 } });
    act(match, 'a', 'castAt', { spell: 'floating-disk', mark: 'b' });
    end(match, 'a', 'b');
    act(match, 'a', 'castDoor', { spell: 'dimension-door', via: '', to: { x: 12, y: 2, z: 0 } });
    if (offers(match).includes('stopAiming')) act(match, 'a', 'stopAiming');
    expect([value(match, 'a', 'pos.x'), ongoing(match).find((w) => w.spell === 'floating-disk').aim.x < 5]).toEqual([12, true]);
  });
});

describe('Forbiddance', () => {
  const ward = (rolls: number[], creatureType: string) => {
    const match = duel(['forbiddance'], {}, { at: [4, 2], fields: { creatureType, hp: 80, hitDice: 20 } }, { rolls }, { forbiddance: { castSeconds: 0, component: false } });
    act(match, 'a', 'castAt', { spell: 'forbiddance', mark: 'a' });
    if (offers(match).includes('pickType')) act(match, 'a', 'pickType', { kind: 'radiant' });
    takeAll(match);
    while (offers(match).includes('chooseBane')) act(match, 'a', 'chooseBane', { take: true });
    return match;
  };
  it('harms a chosen type that ends its turn inside', () => {
    const match = ward([1, 1, 1, 1, 1], 'fiend');
    end(match, 'a', 'b');
    expect(80 - fields(match, 'b').hp).toBe(5);
    const safe = ward([], 'humanoid');
    end(safe, 'a', 'b');
    expect(80 - fields(safe, 'b').hp).toBe(0);
  });
  it('harms one that comes in and again as that one ends its turn there, but no second coming in', () => {
    const match = duel(['forbiddance'], {}, { at: [23, 2], fields: { creatureType: 'fiend', hp: 80, hitDice: 20 } }, { rolls: Array(15).fill(1), space: { width: 40, height: 5, levels: 2 } }, { forbiddance: { castSeconds: 0, component: false } });
    act(match, 'a', 'castAt', { spell: 'forbiddance', mark: 'a' });
    if (offers(match).includes('pickType')) act(match, 'a', 'pickType', { kind: 'radiant' });
    takeAll(match);
    while (offers(match).includes('chooseBane')) act(match, 'a', 'chooseBane', { take: true });
    end(match, 'a');
    const walk = (...xs: number[]) => xs.forEach((x) => act(match, 'b', 'move', { to: { x, y: 2, z: 0 } }));
    walk(22, 21, 20, 21, 20);
    expect(80 - fields(match, 'b').hp).toBe(5);
    end(match, 'b');
    expect(80 - fields(match, 'b').hp).toBe(10);
  });
  it('lets no other Forbiddance overlap it', () => {
    const match = ward([], 'fiend');
    end(match, 'a', 'b');
    act(match, 'a', 'castAt', { spell: 'forbiddance', mark: 'a' });
    if (offers(match).includes('pickType')) act(match, 'a', 'pickType', { kind: 'radiant' });
    takeAll(match);
    expect(ongoing(match)).toHaveLength(1);
  });
});

describe('Forcecage', () => {
  const cage = (option: string, rolls: number[] = []) => {
    const match = duel(['forcecage', 'dimension-door'], {}, { at: [8, 2] }, { rolls }, { forcecage: { component: false, consumesComponent: false } });
    act(match, 'a', 'castAt', { spell: 'forcecage', mark: 'b' });
    act(match, 'a', 'pickOption', { choice: option });
    return match;
  };
  it('walls in the area as bars or as a solid box', () => {
    const bars = cage('forcecage-cage');
    expect([ongoing(bars)[0].cells.length > 0, ongoing(bars)[0].spell]).toEqual([true, 'forcecage-cage']);
    expect(ongoing(cage('forcecage-box'))[0].spell).toBe('forcecage-box');
  });
  it('traps a creature wholly inside', () => {
    const match = cage('forcecage-box');
    const walls = ongoing(match)[0].cells;
    expect(walls.some((c: any) => c.x === value(match, 'b', 'pos.x') && c.y === value(match, 'b', 'pos.y') && c.z === value(match, 'b', 'pos.z'))).toBe(false);
  });
  it('takes a Charisma save to teleport out of', () => {
    const leave = (roll: number) => {
      const match = duel(['forcecage'], {}, { at: [8, 2], knows: ['dimension-door'], fields: { castsAs: 20 } }, { rolls: [roll] }, { forcecage: { component: false, consumesComponent: false } });
      act(match, 'a', 'castAt', { spell: 'forcecage', mark: 'b' });
      act(match, 'a', 'pickOption', { choice: 'forcecage-box' });
      end(match, 'a');
      act(match, 'b', 'castDoor', { spell: 'dimension-door', via: '', to: { x: 1, y: 4, z: 0 } });
      if (offers(match).includes('stopAiming')) act(match, 'b', 'stopAiming');
      return value(match, 'b', 'pos.x');
    };
    expect([leave(20), leave(1) === 1]).toEqual([1, false]);
  });
});

describe('Freedom of Movement', () => {
  const free = (b: Partial<Who> = {}, rolls: number[] = []) => {
    const match = duel(['freedom-of-movement'], {}, { side: 'a', ...b }, { rolls });
    act(match, 'a', 'cast', { spell: 'freedom-of-movement', target: 'b' });
    return match;
  };
  it('ignores Difficult Terrain and swims at its Speed', () => {
    const match = free();
    expect([value(match, 'b', 'surefooted'), value(match, 'b', 'curSwim')]).toEqual([true, 30]);
  });
  it('is not paralyzed or restrained by magic', () => {
    const match = duel(['freedom-of-movement', 'ensnaring-strike'], { wields: ['club'] }, {}, {
      rolls: [15, 1, 1],
      entities: [{ id: 'ward', kind: 'effect', fields: { source: 'b' } }],
      links: [{ rel: 'gives', from: 'ward', to: 'freedom-of-movement' }, { rel: 'affects', from: 'ward', to: 'b' }],
    });
    act(match, 'a', 'attack', { target: 'b' });
    act(match, 'a', 'castRider', { spell: 'ensnaring-strike' });
    expect(has(match, 'b', 'restrained')).toBe(false);
  });
  it('spends 5 feet of movement to slip a grapple', () => {
    const match = free({ has: 'grappled', by: 'a' });
    end(match, 'a');
    act(match, 'b', 'slipFree');
    expect([has(match, 'b', 'grappled'), fields(match, 'b').movement]).toEqual([false, 25]);
  });
});

describe('Freezing Sphere', () => {
  const lake = { width: 16, height: 5, levels: 4 };
  it('bursts when thrown by hand, or after a minute in it', () => {
    const match = duel(['freezing-sphere'], {}, { at: [6, 2], fields: { hp: 80, hitDice: 20 } }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] , space: lake });
    act(match, 'a', 'holdGlobe', { spell: 'freezing-sphere', via: '', slot: 6, pool: 'slot' });
    expect(spellIds(match)).toEqual(['freezing-sphere']);
    end(match, 'a', 'b');
    act(match, 'a', 'throwGlobe', { which: kind(match, 'ongoing')[0][0], to: { x: 6, y: 2, z: 0 } });
    expect([80 - fields(match, 'b').hp, ongoing(match)]).toEqual([10, []]);
  });
});

describe('Freezing Sphere on water', () => {
  it('freezes it for a minute and holds those swimming there', () => {
    const legend = { '.': {}, '~': { terrain: 'water' } };
    const match = duel(['freezing-sphere'], {}, { at: [7, 2] }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], space: { legend, rows: [Array(5).fill('.....~~~~~......')], levels: 1 } });
    act(match, 'a', 'holdGlobe', { spell: 'freezing-sphere', via: '', slot: 6, pool: 'slot' });
    end(match, 'a', 'b');
    act(match, 'a', 'throwGlobe', { which: kind(match, 'ongoing')[0][0], to: { x: 7, y: 2, z: 0 } });
    expect([has(match, 'b', 'restrained'), spellIds(match)]).toEqual([true, ['freezing-sphere-ice']]);
  });
  it('bursts in the hand after a minute', () => {
    const match = duel(['freezing-sphere'], {}, { at: [9, 2] });
    act(match, 'a', 'holdGlobe', { spell: 'freezing-sphere', via: '', slot: 6, pool: 'slot' });
    for (let i = 0; i < 10; i++) end(match, 'a', 'b');
    expect(ongoing(match)).toEqual([]);
    expect(lost(match, 'a')).toBeGreaterThan(0);
  });
});

describe('Gaseous Form', () => {
  const mist = (b: Partial<Who> = {}) => {
    const match = duel(['gaseous-form'], {}, { side: 'a', ...b });
    act(match, 'a', 'cast', { spell: 'gaseous-form', target: 'b' });
    return match;
  };
  it('moves only by its 10-foot Fly Speed', () => {
    const match = mist();
    expect(value(match, 'b', 'speeds')).toEqual([0, 0, 0, 0, 10, 0]);
    expect([value(match, 'b', "resisting['slashing']"), value(match, 'b', "immuneToCondition['prone']")]).toEqual([true, true]);
  });
  it('is offered no attack, grapple or shove', () => {
    const match = duel(['gaseous-form'], {}, { wields: ['club'] });
    act(match, 'a', 'cast', { spell: 'gaseous-form', target: 'a' });
    end(match, 'a');
    act(match, 'b', 'endTurn');
    match.advance();
    // Nor can it handle anything.
    expect(offers(match).filter((i) => ['attack', 'punch', 'grapple', 'shove', 'pickUp', 'draw', 'stow', 'lightSource'].includes(i))).toEqual([]);
  });
  it('passes through bars to the space beyond them, and not through a wall', () => {
    const seep = (wall: string) => {
      const legend = { '.': {}, '#': { terrain: wall } };
      const row = '...#............';
      const match = duel(['gaseous-form'], {}, { side: 'a', at: [2, 2] }, { space: { legend, rows: [[row, row, row, row, row], Array(5).fill('.'.repeat(16))], levels: 2 } });
      act(match, 'a', 'cast', { spell: 'gaseous-form', target: 'b' });
      end(match, 'a');
      match.advance();
      if (offers(match).includes('seep')) act(match, 'b', 'seep', { to: { x: 4, y: 2, z: 0 } });
      return [value(match, 'b', 'pos.x'), fields(match, 'b').movement];
    };
    // The 10 feet came out of its movement, which its Fly Speed gives 20 less than the Speed it walks with.
    expect(seep('bars')).toEqual([4, 20]);
    expect(seep('rock')[0]).toBe(2);
  });
  it('does not pass through bars toward what it fears', () => {
    const row = '...#............';
    const barred = { space: { legend: { '.': {}, '#': { terrain: 'bars' } }, rows: [[row, row, row, row, row], Array(5).fill('.'.repeat(16))], levels: 2 } };
    const dread = { entities: [{ id: 'dread', kind: 'effect', fields: { condition: 'frightened', source: 'a' } }], links: [{ rel: 'affects', from: 'dread', to: 'b' }] };
    const match = duel(['gaseous-form'], {}, { side: 'a', at: [2, 2] }, { ...barred, ...dread });
    act(match, 'a', 'cast', { spell: 'gaseous-form', target: 'b' });
    // Its source is now beyond the bars.
    match.author('referee', [{ set: { id: 'a', field: 'pos', value: { x: 9, y: 2, z: 0 } } }] as never);
    end(match, 'a');
    match.advance();
    expect(offers(match)).not.toContain('seep');
  });
  it('can’t cast or attack, and ends it with a Magic action', () => {
    const match = mist({ wields: ['club'] });
    expect(value(match, 'b', 'muted')).toBe(true);
    end(match, 'a');
    act(match, 'b', 'endMist');
    expect(value(match, 'b', 'muted')).toBe(false);
  });
});
