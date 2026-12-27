// What keeps magic, and everything else, from getting through: Antimagic Field, Globe of Invulnerability, the spheres,
// cages and walls, and solid rock (SRD 5.2). The last part looks through every rule for one that doesn't ask.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readProject } from '../src/node.ts';
import { choose, rollSaves } from './helpers.ts';
import { act, cell, dice, end, field, free, has, lost, mage, NULL, ongoing, read, settle, ward } from './dnd-screens.ts';
import { fields, offers, rule, value, type Who } from './dnd-table.ts';

describe('an Antimagic Field and the magic of items', () => {
  it('asks of magic that needs Attunement both that it has it and that no field is on it', () => {
    const items = (attuned: boolean, nulled: boolean) => {
      const match = field([mage('a', [1, 2], 'red', nulled ? [NULL] : [], { wields: ['keen'], fields: { statedAc: 0, armorTraining: ['heavy'], attuned: attuned ? ['keen', 'bright'] : [] } }), { id: 'b', side: 'blue', at: [2, 2] }], {
        rolls: [15, 4],
        entities: [
          { id: 'keen', kind: 'weapon', fields: { name: 'keen', attunement: true, magical: true, bonus: 2, dice: 1, die: 8, damageType: 'slashing' } },
          { id: 'bright', kind: 'armor', fields: { name: 'bright', attunement: true, category: 'heavy', ac: 16, bonus: 1 } },
        ],
        links: [{ rel: 'dons', from: 'a', to: 'bright' }],
      });
      if (nulled) { ward(match, 'a'); end(match, 'a', 'b'); }
      const ac = value(match, 'a', 'armorClass');
      act(match, 'a', 'attack', { weapon: 'keen', target: 'b' });
      return [ac, lost(match, 'b')];
    };
    // A die of 4 and Strength 3, and the weapon's 2 where its magic works.
    expect([items(true, false), items(false, false), items(true, true)]).toEqual([[17, 9], [16, 7], [16, 7]]);
  });

  it('leaves a magic weapon the plain weapon it is one of', () => {
    const strike = (nulled: boolean, inside: 'a' | 'b' = 'a') => {
      const match = field([mage('a', [1, 2], 'red', nulled && inside === 'a' ? [NULL] : [], { wields: ['flame-tongue'], fields: { attuned: ['flame-tongue'], ablaze: ['flame-tongue'] } }), { id: 'b', side: 'blue', at: [2, 2] }], { rolls: [15, 4, 3, 3] });
      if (nulled) { ward(match, 'a'); end(match, 'a', 'b'); }
      act(match, 'a', 'attack', { weapon: 'flame-tongue', target: 'b' });
      return lost(match, 'b');
    };
    expect([strike(false), strike(true)]).toEqual([13, 7]);
  });

  it('nor does its magic work on one inside when it is wielded from outside', () => {
    const match = field([mage('b', [1, 2], 'blue', [NULL]), { id: 'a', side: 'red', at: [4, 2], wields: ['lance-1'] }], {
      rolls: [15, 4], entities: [{ id: 'lance-1', kind: 'weapon', fields: { name: 'Lance +1', magical: true, bonus: 1, reach: 15, dice: 1, die: 8, damageType: 'piercing' } }],
    });
    ward(match, 'b');
    end(match, 'b');
    expect(value(match, 'a', 'inNull')).toBe(false);
    act(match, 'a', 'attack', { weapon: 'lance-1', target: 'b' });
    expect(lost(match, 'b')).toBe(7);
  });

  it('leaves magic armor the armor it is', () => {
    const match = field([mage('a', [1, 2], 'red', [NULL], { fields: { statedAc: 0, armorTraining: ['heavy', 'shield'] } })], {
      entities: [{ id: 'mail-1', kind: 'armor', fields: { name: 'Mail +1', category: 'heavy', ac: 16, bonus: 1 } }, { id: 'ward-1', kind: 'armor', fields: { name: 'Shield +1', category: 'shield', bonus: 1 } }],
      links: ['mail-1', 'ward-1'].map((to) => ({ rel: 'dons', from: 'a', to })),
    });
    const before = value(match, 'a', 'armorClass');
    ward(match, 'a');
    expect(before - value(match, 'a', 'armorClass')).toBe(value(match, 'a', "armorTrained['shield']") ? 2 : 1);
  });

  it('keeps a potion from healing', () => {
    const drink = (nulled: boolean) => {
      const match = field([mage('a', [1, 2], 'red', [NULL], { fields: { hp: 5 } })], { rolls: [2, 2], entities: [{ id: 'brew', from: 'potion-of-healing' }], links: [{ rel: 'holds', from: 'a', to: 'brew' }] });
      if (nulled) ward(match, 'a');
      if (offers(match).includes('use')) act(match, 'a', 'use', { item: 'brew', target: 'a' });
      return fields(match, 'a').hp;
    };
    expect(drink(true)).toBe(5);
    expect(drink(false)).toBeGreaterThan(5);
  });

  describe('and a ring that moves its wearer through rock', () => {
    const RING = 'ring-of-elemental-command-earth';
    /** `f` stands at the west end of the last row, and its field, or none, takes in the open squares within 10 feet. */
    const wearer = (nulled: boolean, rows: string[], x: number, more: Record<string, unknown> = {}) => {
      const match = field([mage('f', [0, rows.length - 1, 1], 'blue', [NULL]), { id: 'a', side: 'red', at: [x, 0, 1], fields: { attuned: [RING], ...more } }], {
        entities: [{ id: RING, from: RING }], links: [{ rel: 'holds', from: 'a', to: RING }],
        space: { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 3, rows: [rows.map((row) => '#'.repeat(row.length)), rows, rows] },
      });
      if (nulled) ward(match, 'f');
      end(match, 'f');
      return match;
    };
    const burrows = (match: Match) => match.request().options.filter((o) => o.intent === 'move' && o.params.mode === 'burrow').length > 0;
    it('leaves its wearer no way into the rock beside it', () => {
      expect([false, true].map((nulled) => burrows(wearer(nulled, ['..#.....'], 1)))).toEqual([true, false]);
    });

    it('stops a Large one half in rock at the field, from where it is shunted out', () => {
      const run = (nulled: boolean) => {
        const match = wearer(nulled, ['.##.....', '........'], 3, { size: 'large' });
        act(match, 'a', 'move', { mode: 'burrow', to: cell(2, 0, 1) });
        const onward = burrows(match);
        end(match, 'a');
        match.advance();
        return [onward, fields(match, 'a').pos.x];
      };
      expect([run(false), run(true)]).toEqual([[true, 3], [false, 3]]);
    });
  });
});

describe('an Antimagic Field and what spells go on doing', () => {
  it('stops Confusion from having its victim roll, and gives it back outside', () => {
    const match = field([mage('a', [1, 2], 'red', ['confusion']), mage('f', [8, 2], 'red', [NULL]), { id: 'b', side: 'blue', at: [9, 2] }], { rolls: [20, ...Array(20).fill(1)] });
    act(match, 'a', 'castAt', { spell: 'confusion', slot: 4, mark: 'b' });
    end(match, 'a');
    const held = read(match, "all.effect.exists(e, e.gives.exists(s, s.id == 'confusion'))");
    ward(match, 'f');
    const before = dice(match, 10);
    end(match, 'f');
    expect([held, dice(match, 10) - before]).toEqual([true, 0]);
  });

  it('stops Death Ward from saving its bearer', () => {
    const run = (nulled: boolean) => {
      const match = field([mage('a', [1, 2], 'red', ['death-ward', NULL]), { id: 'b', side: 'red', at: [2, 2] }]);
      act(match, 'a', 'cast', { spell: 'death-ward', slot: 4, target: 'b' });
      end(match, 'a', 'b');
      if (nulled) ward(match, 'a');
      rule(match, 'b', 'hurt', { amount: 25, damageType: 'fire' });
      return fields(match, 'b').hp;
    };
    expect([run(false), run(true)]).toEqual([1, 0]);
  });

  it("offers no Dragon's Breath", () => {
    const run = (nulled: boolean) => {
      const match = field([mage('a', [1, 2], 'red', ['dragons-breath', NULL]), { id: 'b', side: 'red', at: [2, 2] }]);
      act(match, 'a', 'cast', { spell: 'dragons-breath', slot: 2, target: 'b' }, false);
      while (!offers(match).includes('endTurn')) match.advance(), choose(match, 'a', match.advance()!.options[0].intent, match.advance()!.options[0].params as any);
      end(match, 'a', 'b');
      if (nulled) ward(match, 'a');
      end(match, 'a');
      return offers(match).includes('exhale');
    };
    expect([run(false), run(true)]).toEqual([true, false]);
  });

  it('stops Conjure Minor Elementals from adding to its caster’s hits', () => {
    const run = (nulled: boolean) => {
      const match = field([mage('a', [1, 2], 'red', ['conjure-minor-elementals']), mage('f', [1, 3], 'red', nulled ? [NULL] : []), { id: 'b', side: 'blue', at: [2, 2] }], { rolls: [15, ...Array(8).fill(4)] });
      act(match, 'a', 'cast', { spell: 'conjure-minor-elementals', slot: 4, target: 'a' });
      end(match, 'a');
      if (nulled) ward(match, 'f');
      end(match, 'f', 'b');
      act(match, 'a', 'punch', { target: 'b' });
      return offers(match).includes('pickElement');
    };
    expect([run(false), run(true)]).toEqual([true, false]);
  });

  it('does nothing to one that stands there on another plane', () => {
    const run = (plane: string) => {
      const match = field([mage('a', [1, 2], 'red', ['gift']), mage('f', [3, 2], 'red', [NULL]), { id: 'b', side: 'red', at: [2, 2] }], {
        entities: [{ id: 'gift', kind: 'spell', fields: { name: 'gift', level: 1, form: 'bestow', range: 30, acBonus: 2, lasts: 600 } }],
      });
      act(match, 'a', 'cast', { spell: 'gift', slot: 1, target: 'b' });
      end(match, 'a');
      if (plane !== 'material') match.author('referee', [{ set: { id: 'b', field: 'plane', value: plane } }] as never);
      ward(match, 'f');
      return [value(match, 'b', 'inNull'), value(match, 'b', 'inForce.size()')];
    };
    expect(run('material')).toEqual([true, 0]);
    expect(run('ethereal')).toEqual([false, 1]);
  });

  it('has what it held off run out in its time', () => {
    const match = field([mage('a', [1, 2], 'red', ['bless-1', NULL]), { id: 'b', side: 'red', at: [2, 2] }], {
      entities: [{ id: 'bless-1', kind: 'spell', fields: { name: 'bless-1', level: 1, form: 'bestow', range: 30, acBonus: 2, lasts: 60 } }],
    });
    act(match, 'a', 'cast', { spell: 'bless-1', slot: 1, target: 'b' });
    end(match, 'a', 'b');
    const with_ = value(match, 'b', 'armorClass');
    ward(match, 'a');
    const without = value(match, 'b', 'armorClass');
    rule(match, 'a', 'advanceTime', { seconds: 120 });
    act(match, 'a', 'dismiss');
    expect([with_ - without, value(match, 'b', 'armorClass') - without, value(match, 'b', 'stilled.size()')]).toEqual([2, 0, 0]);
  });

  it('is cut out of the areas of other spells, and fills in as it goes', () => {
    const match = field([mage('a', [1, 2], 'red', ['fog-cloud']), mage('f', [8, 2], 'red', [NULL])]);
    act(match, 'a', 'castAt', { spell: 'fog-cloud', slot: 1, mark: 'f' });
    end(match, 'a');
    const thick = () => read(match, 'cellAt(cell(8, 2, 0)).obscure');
    const before = thick();
    ward(match, 'f');
    const during = thick();
    act(match, 'f', 'dismiss');
    expect([before, during, thick()]).toEqual(['heavy', 'none', 'heavy']);
  });
});

describe('one that comes back from another plane into an Antimagic Field', () => {
  it('is out of the form a spell gave it from the moment it is back', () => {
    const match = field([
      mage('a', [1, 2], 'red', ['polymorph']), mage('k', [12, 4], 'red', ['banishment']), mage('f', [7, 4], 'red', [NULL]),
      { id: 'b', side: 'blue', at: [6, 2], fields: { hitDice: 20 } },
    ], { rolls: Array(60).fill(1) });
    act(match, 'a', 'castShape', { spell: 'polymorph', slot: 4, target: 'b' }, false);
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    end(match, 'a');
    act(match, 'k', 'cast', { spell: 'banishment', slot: 4, target: 'b' });
    end(match, 'k');
    ward(match, 'f');
    const dismiss = (id: string, spell: string) => rule(match, id, 'dismiss', { which: read(match, `all.ongoing.filter(w, w.spell.id == '${spell}')[0].id`) });
    const seen = () => [fields(match, 'b').plane, value(match, 'b', 'inNull'), value(match, 'b', 'shaped'), fields(match, 'b').tempHp];
    expect(seen()).toEqual(['away', false, true, 11]);
    dismiss('k', 'banishment');
    expect(seen()).toEqual(['material', true, false, 0]);
    dismiss('f', NULL);
    expect(seen()).toEqual(['material', false, true, 11]);
  });
});

describe('the Magic action where it is barred', () => {
  const storm = (more: string[]) => [mage('a', [1, 2], 'red', ['call-lightning', ...more]), mage('f', [2, 2], 'red', [NULL]), { id: 'b', side: 'blue', at: [9, 2] } as Who];
  it('is not taken inside an Antimagic Field, to call lightning on somebody outside', () => {
    const run = (nulled: boolean) => {
      const match = field(storm([]), { rolls: free });
      act(match, 'a', 'castAt', { spell: 'call-lightning', slot: 3, mark: 'b' });
      end(match, 'a');
      if (nulled) ward(match, 'f');
      end(match, 'f', 'b');
      return offers(match).includes('callBolt');
    };
    expect([run(false), run(true)]).toEqual([true, false]);
  });

  it('is not taken by the victim of Befuddlement', () => {
    const match = field([mage('a', [1, 2], 'red', ['call-lightning']), mage('b', [9, 2], 'blue', ['befuddlement'])], { rolls: Array(60).fill(1) });
    act(match, 'a', 'castAt', { spell: 'call-lightning', slot: 3, mark: 'b' });
    end(match, 'a');
    act(match, 'b', 'cast', { spell: 'befuddlement', slot: 8, target: 'a' });
    expect([value(match, 'a', 'barsMagic'), value(match, 'a', 'muted')]).toEqual([true, true]);
  });

  it('is asked about by every rule that says it takes one', () => {
    // A compiled intent keeps no `doc`, so this reads the modules as they are written.
    const intents = Object.values(readProject('rulesets/dnd-5e-2024').modules as Record<string, { intents?: Record<string, { doc?: string }> }>)
      .flatMap((module) => Object.entries(module.intents ?? {})).filter(([, intent]) => /\bMagic action\b/.test(intent.doc ?? ''));
    expect(intents.length).toBeGreaterThan(30);
    const silent = intents.filter(([, intent]) => !/\b(me|fields)\.magic\b|barsMagic/.test(JSON.stringify(intent))).map(([name]) => name);
    // Two only name it. The third starts a casting, which is barred where every other is.
    expect(silent.sort()).toEqual(['actionSurge', 'beginCast', 'blinkStep']);
  });
});

describe('the undead of an Instantaneous spell', () => {
  const raised = (knows: string[]) => field([mage('a', [1, 2], 'red', knows), { id: 'z', side: 'blue', at: [2, 2], fields: { creatureType: 'undead' } }], {
    also: ['animate-dead'], entities: [{ id: 'work', kind: 'ongoing', fields: { spell: 'animate-dead', caster: 'z', level: 3, left: 86400 } }], links: [{ rel: 'raises', from: 'work', to: 'z' }],
  });
  it('stay in an Antimagic Field, which has no ongoing spell to suppress', () => {
    const match = raised([NULL]);
    ward(match, 'a');
    expect([value(match, 'z', 'inNull'), value(match, 'z', 'plane')]).toEqual([true, 'material']);
  });
  it('are not freed by Dispel Magic', () => {
    const match = raised(['dispel-magic']);
    act(match, 'a', 'castDispel', { spell: 'dispel-magic', slot: 3, target: 'z' });
    expect(ongoing(match)).toHaveLength(1);
  });
});

describe('a Globe of Invulnerability', () => {
  const GLOBE = 'globe-of-invulnerability';
  /** `b` stands in a globe of its own at the far end, and `a` casts at it afterwards. */
  const globed = (knows: string[], slot = 6, far = 9, more: Partial<Who> = {}, others: Who[] = [], rolls = Array(40).fill(1)) => {
    const match = field([mage('b', [far, 2], 'blue', [GLOBE, ...(more.knows ?? [])], { fields: { ...more.fields } }), mage('a', [1, 2], 'red', knows), ...others], { rolls });
    ward(match, 'b', GLOBE, slot);
    end(match, 'b');
    return match;
  };
  it('keeps out an area that was up before it', () => {
    const run = (up: boolean) => {
      const match = field([mage('a', [1, 2], 'red', ['moonbeam']), mage('b', [9, 2], 'blue', [GLOBE], { fields: { hp: 60, hitDice: 20 } })], { rolls: Array(40).fill(1) });
      act(match, 'a', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
      end(match, 'a');
      if (up) ward(match, 'b', GLOBE);
      const before = fields(match, 'b').hp;
      end(match, 'b');
      return before - fields(match, 'b').hp;
    };
    expect([run(false) > 0, run(true)]).toEqual([true, 0]);
  });

  it('keeps out Enlarge/Reduce', () => {
    const match = globed(['enlarge-reduce'], 6, 6);
    act(match, 'a', 'castResize', { spell: 'enlarge-reduce', slot: 2, option: 'enlarge-reduce-reduce', target: 'b' });
    expect(value(match, 'b', 'curSize')).toBe('medium');
  });

  it('keeps out Dispel Magic from a creature inside', () => {
    const match = field([mage('b', [9, 2], 'blue', [GLOBE, 'death-ward']), mage('a', [1, 2], 'red', ['dispel-magic'])], { rolls: Array(10).fill(20) });
    act(match, 'b', 'cast', { spell: 'death-ward', slot: 4, target: 'b' });
    end(match, 'b', 'a');
    ward(match, 'b', GLOBE);
    end(match, 'b');
    act(match, 'a', 'castDispel', { spell: 'dispel-magic', slot: 3, target: 'b' });
    expect(ongoing(match).map((w) => w.spell)).toContain('death-ward');
  });

  it('keeps out a Fire Storm of its level', () => {
    const match = globed(['fire-storm'], 8);
    act(match, 'a', 'castStorm', { spell: 'fire-storm', slot: 7, at: cell(9) });
    expect(lost(match, 'b')).toBe(0);
  });

  it.each([[GLOBE, 7], [NULL, 8]])('keeps a later bolt of Chain Lightning from one in the %s', (shelter, slot) => {
    const match = field([mage('b', [12, 2], 'blue', [shelter]), mage('a', [1, 2], 'red', ['chain-lightning']), { id: 'c', side: 'blue', at: [8, 2], fields: { hitDice: 20 } }], { rolls: Array(60).fill(1) });
    ward(match, 'b', shelter, slot);
    end(match, 'b');
    act(match, 'a', 'cast', { spell: 'chain-lightning', slot: 6, target: 'c' }, false);
    if (offers(match).includes('leapTo')) act(match, 'a', 'leapTo', { target: 'b' }, false);
    settle(match);
    expect([lost(match, 'c') > 0, lost(match, 'b') > 0]).toEqual([true, false]);
  });

  it('and an Antimagic Field keep out the burst of a Delayed Blast Fireball', () => {
    const run = (nulled: boolean) => {
      const match = field([mage('a', [1, 2], 'red', ['delayed-blast-fireball']), mage('b', [10, 2], 'blue', [NULL], { fields: { hitDice: 60 } })], { rolls: Array(80).fill(1) });
      act(match, 'a', 'castAt', { spell: 'delayed-blast-fireball', slot: 7, mark: 'b' });
      end(match, 'a');
      if (nulled) ward(match, 'b');
      end(match, 'b');
      act(match, 'a', 'dismiss');
      return lost(match, 'b') > 0;
    };
    expect([run(false), run(true)]).toEqual([true, false]);
  });
});

/** What a creature may move to on its own turn, by the cell. */
const steps = (match: Match) => (rollSaves(match), match.request().options.filter((o) => o.intent === 'move').map((o) => (o.params as any).to));

describe('a Resilient Sphere', () => {
  const enclosed = (b: Partial<Who> = {}, knows: string[] = []) => {
    const match = field([mage('a', [1, 2], 'red', ['resilient-sphere', ...knows]), { id: 'c', side: 'red', at: [7, 2] }, { id: 'b', side: 'blue', at: [6, 2], ...b }], { rolls: Array(30).fill(1) });
    act(match, 'a', 'cast', { spell: 'resilient-sphere', slot: 4, target: 'b' });
    return match;
  };
  const shut = (match: Match) => read(match, 'all.effect.exists(e, e.enclosed)');

  it('is not walked out of', () => {
    const match = enclosed();
    end(match, 'a', 'c');
    if (steps(match).length > 0) act(match, 'b', 'move', { to: cell(6, 3) });
    expect([shut(match), fields(match, 'b').pos]).toEqual([true, cell(6)]);
  });
  it('lets no condition through from outside', () => {
    const match = enclosed();
    rule(match, 'b', 'inflict', { condition: 'charmed', by: 'c', lasts: 0 });
    expect(has(match, 'b', 'charmed')).toBe(false);
  });
  it('lets nobody outside be grappled, and parts those who were', () => {
    const match = enclosed();
    end(match, 'a', 'c');
    if (offers(match).includes('grapple')) { act(match, 'b', 'grapple', { target: 'c' }); if (offers(match).includes('braceStr')) act(match, 'c', 'braceStr'); }
    expect(has(match, 'c', 'grappled')).toBe(false);
  });
  it('encloses nothing larger than Large', () => {
    expect([shut(enclosed({ fields: { size: 'large' } })), shut(enclosed({ fields: { size: 'gargantuan' } }))]).toEqual([true, false]);
  });
});

/** Has `b` fly straight up as far as it can get, trying each step whatever is there. */
const climb = (match: Match) => {
  for (let i = 0; i < 6; i++) {
    const { x, y, z } = fields(match, 'b').pos;
    if (!steps(match).some((p) => p.x === x && p.y === y && p.z === z + 1)) return;
    act(match, 'b', 'move', { mode: 'fly', to: cell(x, y, z + 1) });
  }
};

describe('cages and domes of force', () => {
  const flyer = { fields: { flySpeed: 60, hitDice: 20 } };
  const high = { width: 20, height: 12, levels: 8 };
  it.each(['forcecage-cage', 'forcecage-box'])('leaves a flyer no way over the top of a %s', (option) => {
    const match = field([mage('a', [1, 5], 'red', ['forcecage'], { fields: { noMaterial: true } }), { id: 'b', side: 'blue', at: [8, 5], ...flyer }], {
      space: high, entities: [{ id: 'dust', kind: 'item', fields: { name: 'dust', componentFor: 'forcecage' } }], links: [{ rel: 'holds', from: 'a', to: 'dust' }],
    });
    act(match, 'a', 'castAt', { spell: 'forcecage', mark: 'b' }, false);
    act(match, 'a', 'pickOption', { choice: option });
    end(match, 'a');
    climb(match);
    expect(fields(match, 'b').pos.z).toBe(option === 'forcecage-box' ? 1 : 3);
  });

  it.each(['wall-of-force', 'wall-of-ice'])('makes of a %s a dome with a roof', (spell) => {
    const match = field([mage('a', [1, 5], 'red', [spell]), { id: 'b', side: 'blue', at: [8, 5], ...flyer }], { space: high });
    act(match, 'a', 'castWall', { spell, at: cell(9, 5), up: 0 }, false);
    act(match, 'a', 'runWall', { run: 'dome', side: 1 });
    const cells: any[] = ongoing(match)[0].cells;
    end(match, 'a');
    expect([cells.some((p) => p.x === 9 && p.y === 5 && p.z === 2), cells.some((p) => p.x === 9 && p.y === 5 && p.z < 2)]).toEqual([true, false]);
    climb(match);
    expect(fields(match, 'b').pos.z).toBe(1);
  });
});

describe('what a wall lies in the way of', () => {
  it('a Prismatic Wall stops a spell by its indigo layer, whatever has become of the orange', () => {
    const run = (gone: number) => {
      const match = field([mage('a', [1, 2], 'red', ['prismatic-wall']), mage('b', [12, 2], 'blue', ['blast'])], { rolls: Array(60).fill(1), space: { width: 30, height: 12, levels: 8 } });
      act(match, 'a', 'castWall', { spell: 'prismatic-wall', at: cell(8), up: 0 }, false);
      act(match, 'a', 'runWall', { run: 'south', side: 1 });
      ['cold', 'wind', 'force', 'passage', 'fire', 'daylight'].slice(0, gone).forEach((means) => rule(match, 'a', 'breakLayer', { means }));
      return [ongoing(match)[0].layers.includes('orange'), read(match, "all.ongoing.exists(w, prismBars(w, cell(12, 2, 0), cell(1, 2, 0)))")];
    };
    expect([run(0), run(2), run(6)]).toEqual([[true, true], [false, true], [false, false]]);
  });

  it('Telekinesis pulls nobody through a wall', () => {
    const rows = ['..........', '..........', '....#.....', '..........', '..........'];
    const match = field([mage('a', [6, 4], 'red', ['telekinesis']), { id: 'b', side: 'blue', at: [6, 2] }], { rolls: Array(9).fill(1), space: { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 3, rows: [rows] } });
    act(match, 'a', 'cast', { spell: 'telekinesis', slot: 5, target: 'b' }, false);
    act(match, 'a', 'heave', { dx: -3, dy: 0, dz: 0 });
    expect(fields(match, 'b').pos).toEqual(cell(5));
  });

  it('an attack from somewhere else is stopped by force between it and its target, not by force before its caster', () => {
    const run = (x: number) => {
      const match = field([mage('a', [1, 2], 'red', ['spiritual-weapon']), mage('c', [2, 3], 'red', ['wall-of-force']), { id: 'b', side: 'blue', at: [9, 2], fields: { hitDice: 20 } }], { rolls: Array(30).fill(15).map((n, i) => (i % 2 ? 4 : n)) });
      act(match, 'a', 'castAt', { spell: 'spiritual-weapon', slot: 2, mark: 'b' }, false);
      act(match, 'a', 'weaponStrike', { target: 'b' });
      end(match, 'a');
      act(match, 'c', 'castWall', { spell: 'wall-of-force', at: cell(x), up: 0 }, false);
      act(match, 'c', 'runWall', { run: 'south', side: 1 });
      end(match, 'c', 'b');
      const before = lost(match, 'b');
      const options = match.request().options.filter((o) => o.intent === 'weaponMove').map((o) => o.params as any);
      act(match, 'a', 'weaponMove', options.find((o) => o.target === 'b' && o.to.x > x)!);
      return lost(match, 'b') > before;
    };
    expect(run(4)).toBe(true);
  });
});

describe('an aura or a burst of a monster', () => {
  /** A room of open ground, with a full wall of rock between the two halves or none. */
  const room = (wall: boolean) => ({ legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 3, rows: [0, 1, 2].map(() => Array(5).fill(wall ? '...#......' : '..........')) });
  it.each(['turnEnd', 'death'])('at %s stops at solid rock', (when) => {
    const run = (wall: boolean) => {
      const from = when === 'turnEnd' ? 'fire-elemental-stats' : 'magmin-stats';
      const match = field([{ id: 'm', side: 'blue', at: when === 'turnEnd' ? [1, 1] : [2, 1], fields: { statBlock: [from], hp: 5 } }, { id: 'b', side: 'red', at: [4, 1], fields: { hitDice: 20 } }], {
        rolls: Array(30).fill(1), space: room(wall), blocks: [{ from }],
      });
      if (when === 'turnEnd') end(match, 'm');
      else { rule(match, 'm', 'hurt', { amount: 50, damageType: 'cold' }); rollSaves(match); }
      return lost(match, 'b') > 0;
    };
    expect([run(false), run(true)]).toEqual([true, false]);
  });
});

describe('every rule by which a spell affects a creature', () => {
  // The rules as they are written, for a compiled reaction has no name of its own. One is named here by its module, its
  // kind and its name, or the signal and the condition it reacts to.
  const PARTS = ['strikeSave', 'strikeAttack', 'wound', 'saveAgainstSpell', 'afflict', 'healBySpell', 'lingeringSave', 'forcedSave', 'savingThrow', 'harm', 'harmStill', 'attackRoll', 'rollAttack', 'impose', 'heal', 'thrust', 'spellBlow'];
  const ASKS = /"call":"(touch|reach|meet)"|\b(takesIn|keptOff|flows|parted|lends|sealedIn|itemsNulled|empowered)\b/;
  const SPELLS = /^(magic|lasting|zones|walls|wards|summons|readied|granted|ice-knife|wonders|item-|spell)/;
  /** Why each of these needs not ask. */
  const SPARED: Record<string, string[]> = {
    'a part, asked about by what calls it': [
      'magic saveAgainstSpell', 'magic healBySpell', 'magic wound', 'magic spellBlow', 'magic strikeAttack', 'magic strikeSave', 'spells-1-conjure shineOnOne', 'spells-1-conjure elementalSeize',
      'spells-1-craft churn', 'spells-1 obey', 'spells-1 orbStrike', 'spells-2 lingeringSave', 'spells-2 forcedSave', 'spells-2 shakeGround', 'spells-4-places fallUp', 'spells-4 strikeRay',
      'spells-plain-a swordBlow', 'spellcraft switchOption', 'spells-3 eatBerry',
    ],
    'what a spell goes on to do to the target it has reached': [
      'spell-move spell.aimed hit && spell.push != 0', "spells-1 spell.aimed spell.id == 'acid-arrow'", 'spells-1 spell.hurt !target.defeated',
      "spells-2 spell.riding spell.id == 'divine-smite'", "spells-2 spell.aimed hit && spell.id == 'divine-word'", "spells-2 spell.aimed spell.id == 'ensnaring-strike'",
      "spells-2 spell.area all.ongoing.exists(w, w.id == work.id) && work.spell.id == 'forbiddance'", 'spells-3-wards spell.area all.ongoing.exists(w, w.id == work.id) && work.spell.gusts',
      "spells-4-places spell.area all.ongoing.exists(w, w.id == work.id) && work.spell.id == 'reverse-gravity'",
      'spells-3 spell.aimed hit && spell.laughs', 'spells-3 spell.aimed spell.healPool', "spells-4-beings spell.aimed spell.id == 'prayer-of-healing'",
      "spells-4 spell.aimed spell.id == 'ray-of-enfeeblement'", "spells-4 spell.aimed spell.id == 'power-word-heal'", "spells-4 spell.aimed spell.id == 'power-word-kill'",
      'spells-5 spell.area all.ongoing.exists(w, w.id == work.id) && work.spell.truth', "spells-plain-a spell.aimed spell.id == 'enhance-ability'",
    ],
    'an effect on the creature, which is not on it where it is suppressed': [
      'spell-rules blow.landed target.effects', 'spellcraft turn.start actor.effects', 'spellcraft turn.end !actor.defeated && actor.effects', 'spells-1-areas shakeOff',
      "spells-1 turn.end actor.effects.exists(e, e.s1Tag == 'acid'", 'spells-1 turn.start actor.effects.size()',
      'spells-1 blow.landed target.effects', 'spells-1 time.passed game.ongoings', "spells-1 turn.start actor.effects.exists(e, e.s1Tag == 'compelled')", 'spells-2 turn.start actor.effects',
      'spells-2 creature.entered creature.effects', 'spells-3 collectSelf', 'spells-3 damage.landed target.effects', 'spells-4 turn.start game.ongoings', 'spells-4 turn.end !actor.defeated && actor.effects',
      "spells-4 turn.start actor.effects.size() > 0 && afflictedBy(actor, 'searing-smite')", "spells-4 turn.start actor.effects.size() > 0 && afflictedBy(actor, 'regenerate')",
      'spells-4 turn.start game.lingering', 'spells-4 challengeSanctuary', 'spells-5 turn.end !actor.defeated && actor.effects', 'spells-5 damage.landed target.effects', 'spells-plain-b geasDefied',
      'spells-3-prisons hostDies', 'spells-3-prisons breakStone', "spells-1 condition.lifting condition == 'poisoned'",
    ],
    'the caster itself, or a save the caster of none makes': [
      'magic damage.landed !target.defeated && target.concentrating', "spells-1 spell.aimed spell.id == 'contact-other-plane'", 'spells-2 castDoor', 'spells-5-travel teleport', 'spells-5 spell.wounded spell.drains',
      'item-powers scorch', 'spells-4-beings hp.gain game.lifeBond',
    ],
    'the blow of a creature that a spell brought, enlarged or animated, which is its own': [
      "spells-1-conjure blow.landed attacker.animatedFrom", "spells-2 blow.landed game.swinging", 'spells-2 blow.landed attacker.effects', 'spells-3 blow.landed attacker.raisedBy',
    ],
    'a wall or a ward that a creature comes up against where it stands': [
      'spells-2 creature.entered game.ongoings', 'spells-2 spell.arriving game.ongoings', 'spells-3-wards spell.arriving game.wardings', 'spells-4-places dazzle',
      "spells-4-places spell.area all.ongoing.exists(w, w.id == work.id) && work.spell.id == 'prismatic-wall'", 'spells-5-walls spell.placed spell.encloses',
    ],
    'no magic by then: falling masonry, and an hour at a workbench': ['spells-2 collapseStructure', 'spells-5-wish repairSimulacrum'],
    'what turns a spell back, which is itself asked for': ['item-powers spell.reaching only && !stopped'],
  };
  it('asks what stops it, or needs not to', () => {
    const calls = (part: unknown, found = new Set<string>()): Set<string> => {
      if (Array.isArray(part)) part.forEach((one) => calls(one, found));
      else if (part && typeof part === 'object') {
        if (typeof (part as any).call === 'string') found.add((part as any).call);
        Object.values(part).forEach((one) => calls(one, found));
      }
      return found;
    };
    const modules = readProject('rulesets/dnd-5e-2024').modules as Record<string, any>;
    const rules = Object.entries(modules).filter(([module]) => SPELLS.test(module)).flatMap(([module, { procedures = {}, intents = {}, reactions = [] }]): [string, unknown][] => [
      ...Object.entries({ ...procedures, ...intents }).map(([name, made]): [string, unknown] => [`${module} ${name}`, made]),
      ...reactions.map((made: any): [string, unknown] => [`${module} ${made.on} ${String(made.when ?? '').trim()}`, made]),
    ]);
    const silent = rules.filter(([, made]) => PARTS.some((part) => calls(made).has(part)) && !ASKS.test(JSON.stringify(made))).map(([name]) => name);
    const spared = Object.values(SPARED).flat();
    const covers = (name: string, rule: string) => (/ .* /.test(name) ? rule.startsWith(name) : rule === name);
    expect(silent.length).toBeGreaterThan(60);
    expect({ silent: silent.filter((name) => !spared.some((one) => covers(one, name))), idle: spared.filter((one) => !silent.some((name) => covers(one, name))) }).toEqual({ silent: [], idle: [] });
  });
});

describe('two castings of one spell, where something keeps one of them off', () => {
  const GLOBE = 'globe-of-invulnerability';
  const HARDY = { hp: 60, hitDice: 20 };
  it('leave the weaker to work in a Globe that holds the stronger off', () => {
    const run = (globe: boolean) => {
      const match = field([
        mage('a', [1, 2], 'red', ['moonbeam']), mage('f', [9, 3], 'blue', [GLOBE], { fields: HARDY }),
        mage('c', [9, 4], 'red', ['moonbeam'], { fields: HARDY }), { id: 'b', side: 'blue', at: [9, 2], fields: HARDY },
      ], { rolls: Array(60).fill(1) });
      act(match, 'a', 'castAt', { spell: 'moonbeam', slot: 3, mark: 'b' });
      end(match, 'a');
      if (globe) ward(match, 'f', GLOBE);
      end(match, 'f');
      const before = lost(match, 'b');
      act(match, 'c', 'castAt', { spell: 'moonbeam', slot: 2, mark: 'b' });
      const appeared = lost(match, 'b') - before;
      end(match, 'c', 'b');
      return [appeared, lost(match, 'b') - before - appeared];
    };
    // Dice of 1: three of the stronger beam's, two of the weaker's.
    expect([run(false), run(true)]).toEqual([[0, 3], [2, 2]]);
  });

  it('stop together in an Antimagic Field, and the stronger alone is in force again after it', () => {
    const match = field([mage('a', [1, 2], 'red', ['gift']), mage('c', [1, 4], 'red', ['gift']), mage('f', [3, 2], 'red', [NULL]), { id: 'b', side: 'red', at: [2, 2] }], {
      entities: [{ id: 'gift', kind: 'spell', fields: { name: 'gift', level: 1, form: 'bestow', range: 30, acBonus: 2, lasts: 600 } }],
    });
    const force = () => [value(match, 'b', 'inForce.map(e, e.source.id)'), value(match, 'b', 'effects.size()'), value(match, 'b', 'stilled.size()')];
    act(match, 'a', 'cast', { spell: 'gift', slot: 2, target: 'b' });
    end(match, 'a');
    act(match, 'c', 'cast', { spell: 'gift', slot: 1, target: 'b' });
    end(match, 'c');
    const before = force();
    ward(match, 'f');
    const during = force();
    act(match, 'f', 'dismiss');
    expect([before, during, force()]).toEqual([[['a'], 2, 0], [[], 0, 2], [['a'], 2, 0]]);
  });

  it('leave the one cast later of two alike, in whatever order they came back', () => {
    const match = field([mage('a', [1, 2], 'red', ['gift']), mage('c', [1, 4], 'red', ['gift']), { id: 'b', side: 'red', at: [2, 2] }], {
      entities: [{ id: 'gift', kind: 'spell', fields: { name: 'gift', level: 1, form: 'bestow', range: 30, acBonus: 2, lasts: 600 } }],
    });
    act(match, 'a', 'cast', { spell: 'gift', slot: 1, target: 'b' });
    end(match, 'a');
    act(match, 'c', 'cast', { spell: 'gift', slot: 1, target: 'b' });
    const held = value(match, 'b', 'effects.map(e, e.id)') as string[];
    const force = () => value(match, 'b', 'inForce.map(e, e.source.id)');
    const before = force();
    match.author('referee', [{ unlink: { rel: 'affects', from: held[0], to: 'b' } }, { link: { rel: 'affects', from: held[0], to: 'b' } }] as never);
    expect(value(match, 'b', 'effects.map(e, e.id)')).toEqual([held[1], held[0]]);
    expect([before, force()]).toEqual([['c'], ['c']]);
  });
});
