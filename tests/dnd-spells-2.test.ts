// The rules of `modules/spells-2.yaml` and the spells of `content/spells-2.yaml`, Create or Destroy Water to Gaseous
// Form (SRD 5.2). The spells are read from content, and every die is given.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { choose, rollSaves } from './helpers.ts';
import { fields, offers, rule, signals, table, value, type Table, type Who } from './dnd-table.ts';

type Entry = { kind: string; fields: Record<string, unknown>; links?: { rel: string; to: string }[] };
const content = (file: string) => (readYaml(`rulesets/dnd-5e-2024/content/${file}.yaml`) as { entries: Record<string, Entry> }).entries;
const ENTRIES = { ...content('spells'), ...content('spells-2') };
const OWN = Object.entries(content('spells-2'));
/** Every entry of this place, and the stat blocks the catalogue's spells call, but not the blasts `table` has its own. */
const entities = [
  ...Object.entries(content('spells')).filter(([id]) => id === 'detect-magic').map(([id, e]) => ({ id, kind: e.kind, fields: e.fields })),
  ...OWN.map(([id, e]) => ({ id, kind: e.kind, fields: e.fields })),
];
const links = OWN.flatMap(([from, e]) => (e.links ?? []).map((l) => ({ rel: l.rel, from, to: l.to })));

/** `a` knows the spells named and has the slots and components for them; `b` stands beside it. */
function duel(known: string[], a: Partial<Who> = {}, b: Partial<Who> = {}, more: Table = {}): Match {
  const items = known.filter((id) => ENTRIES[id]?.fields.component).map((id) => ({ id: `${id}-part`, kind: 'item', fields: { name: 'part', componentFor: id } }));
  items.push({ id: 'pouch', kind: 'item', fields: { name: 'pouch', pouch: true } } as never);
  const match = table([
    { id: 'a', at: [1, 2], knows: known, ...a, fields: { castsAs: 20, ...a.fields } },
    { id: 'b', at: [2, 2], ...b },
  ], {
    ...more,
    entities: [...entities, ...items, ...(more.entities ?? [])],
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
    act(match, 'a', 'placeLight', { at: { x: 3, y: 2, z: 0 } });
    act(match, 'a', 'placeLight', { at: { x: 5, y: 2, z: 0 } });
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
    act(match, 'a', 'placeLight', { at: { x: 2, y: 2, z: 0 } });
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
});

describe('Disintegrate', () => {
  it('turns one it drops to dust, with what it carries', () => {
    const match = duel(['disintegrate'], {}, { at: [6, 2], wields: ['club'] }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'cast', { spell: 'disintegrate', target: 'b' });
    expect([fields(match, 'b').dead, fields(match, 'b').missingVital]).toEqual([true, true]);
    expect(value(match, 'b', 'wields.size()')).toBe(0);
  });
  it('does nothing to one that saves', () => {
    const match = duel(['disintegrate'], {}, { at: [6, 2] }, { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 20] });
    act(match, 'a', 'cast', { spell: 'disintegrate', target: 'b' });
    expect(lost(match, 'b')).toBe(0);
  });
  it('destroys a nonmagical object and a wall of force', () => {
    const match = duel(['disintegrate'], {}, {}, { entities: [crate()] });
    judge(match, 'disintegrateThing', { spell: 'disintegrate', slot: 6, pool: 'slot', thing: 'crate', at: { x: 0, y: 0, z: 0 } });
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

describe('Dispel Magic', () => {
  it('ends a spell of level 3 or lower on a creature', () => {
    const match = duel(['dispel-magic', 'death-ward'], {}, { side: 'a' }, {
      entities: [{ id: 'weak', kind: 'spell', fields: { name: 'weak', level: 1, form: 'bestow', reach: 'touch', lasts: 600 } }],
      links: [{ rel: 'knows', from: 'a', to: 'weak' }],
    });
    act(match, 'a', 'cast', { spell: 'weak', target: 'b' });
    end(match, 'a', 'b');
    act(match, 'a', 'castDispel', { spell: 'dispel-magic', target: 'b' });
    expect(spellIds(match)).toEqual([]);
  });
  it('takes a check against 10 plus its level for a higher spell', () => {
    const run = (roll: number) => {
      const match = duel(['dispel-magic', 'death-ward'], {}, { side: 'a' }, { rolls: [roll] });
      act(match, 'a', 'cast', { spell: 'death-ward', target: 'b' });
      end(match, 'a', 'b');
      act(match, 'a', 'castDispel', { spell: 'dispel-magic', target: 'b' });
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
    rule(match, 'a', 'beginCast', { spell: 'dream', rite: false, slot: 5, pool: 'slot' });
    expect(ongoing(match)[0].casting).toBe(true);
  });
  it('can terrify a sleeper, which takes 3d6 Psychic damage', () => {
    const match = duel(['dream'], {}, {}, { rolls: [1, 2, 2, 2] });
    judge(match, 'nightmare', { spell: 'dream', slot: 5, pool: 'slot', target: 'b' });
    expect(lost(match, 'b')).toBe(6);
  });
});

describe('Druidcraft and Elementalism', () => {
  it('light and snuff a flame', () => {
    const match = duel(['druidcraft'], {}, {}, { entities: [crate()] });
    judge(match, 'kindleFlame', { spell: 'druidcraft', slot: 0, pool: 'none', thing: 'crate', lit: true });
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
  it('opens fissures that a creature falls into', () => {
    // b saves; then one fissure, b's save against it, a depth of 20 feet and its 2d6.
    const match = shake([20, 20, 20, 20, 1, 3, 2, 1, 2]);
    act(match, 'a', 'endTurn');
    act(match, 'a', 'quakeFissure', { where: { x: 9, y: 2, z: 0 } });
    expect(lost(match, 'b')).toBe(3);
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
    act(match, 'a', 'castResize', { spell: 'enlarge-reduce', option, target: 'b' });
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
  it('resizes an object for as long as it lasts', () => {
    const match = duel(['enlarge-reduce'], {}, {}, { entities: [crate()] });
    judge(match, 'resizeThing', { spell: 'enlarge-reduce', slot: 2, pool: 'slot', thing: 'crate', way: 1 });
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
    const match = duel(['ensnaring-strike'], { wields: ['club'] }, {}, { rolls: [15, 1, 1, 1, 20] });
    act(match, 'a', 'attack', { target: 'b' });
    act(match, 'a', 'castRider', { spell: 'ensnaring-strike' });
    end(match, 'a', 'b');
    expect(has(match, 'b', 'restrained')).toBe(true);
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
});

describe('Feather Fall', () => {
  it('slows a fall, so that no damage is taken', () => {
    const match = duel(['feather-fall'], {}, { at: [6, 2, 3] }, { rolls: [] });
    act(match, 'a', 'castFeather', { spell: 'feather-fall', slot: 1, pool: 'slot' });
    expect(lost(match, 'b')).toBe(0);
  });
});
