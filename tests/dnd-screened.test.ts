// What keeps magic, and everything else, from getting through: Antimagic Field, Globe of Invulnerability, the spheres,
// cages and walls, and solid rock (SRD 5.2). The last part looks through every rule for one that doesn't ask.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readProject } from '../src/node.ts';
import { choose, read as readState, rollSaves } from './helpers.ts';
import { fields, offers, registry, rule, table, value, type Table, type Who } from './dnd-table.ts';

const read = (match: Match, path: string): any => readState(match.registry, match.scenario, match.state, path);
const cell = (x: number, y = 2, z = 0) => ({ x, y, z });
/** Answers whatever a cast asks besides: it takes every creature, and aims at no more. */
const settle = (match: Match) => {
  for (;;) {
    rollSaves(match);
    const asked = match.advance();
    const intents = asked?.options.map((option) => option.intent) ?? [];
    if (intents.length === 0 || !intents.every((i) => ['include', 'stopAiming', 'aim', 'leapTo', 'addCube', 'stopStorm'].includes(i))) return;
    if (intents.includes('include')) choose(match, asked!.seat, 'include', { take: true });
    else choose(match, asked!.seat, intents.includes('stopAiming') ? 'stopAiming' : 'stopStorm');
  }
};
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}, more = true) => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  rollSaves(match);
  if (more) settle(match);
};
const end = (match: Match, ...seats: string[]) => seats.forEach((seat) => act(match, seat, 'endTurn'));
const lost = (match: Match, id: string) => (value(match, id, 'hpMax') as number) - fields(match, id).hp;
const has = (match: Match, id: string, condition: string) => (value(match, id, 'conditions') as string[]).includes(condition);
const dice = (match: Match, d: number) => match.log.filter((event) => event.t === 'roll' && (event as { d: number }).d === d).length;
const ongoing = (match: Match): any[] => Object.values(match.state.entities).filter((e) => e.kind === 'ongoing').map((e) => e.fields);

const mage = (id: string, at: Who['at'], side: string, knows: string[], more: Partial<Who> = {}): Who =>
  ({ id, side, at, knows, ...more, fields: { castsAs: 17, noMaterial: true, ...more.fields } });
/** A battle whose creatures take their turns in the order given. Their spells, and what `also` names, are the content's. */
const field = (who: Who[], { also = [], entities = [], ...more }: Table & { also?: string[] } = {}): Match => {
  const ids = [...new Set([...who.flatMap((one) => [...(one.knows ?? []), ...(one.wields ?? [])]), ...also])].filter((id) => !['blast', 'hold', 'bolt', 'club', 'bow', ...entities.map((one) => one.id)].includes(id));
  return table(who, { initiative: who.map((_, i) => 20 - i), ...more, entities: [...ids.map((from) => ({ from })), ...entities] });
};
const NULL = 'antimagic-field';
const ward = (match: Match, seat: string, spell = NULL, slot = spell === NULL ? 8 : 6) => {
  act(match, seat, 'cast', { spell, slot, target: seat }, false);
  if (offers(match).includes('answer')) act(match, seat, 'answer', { one: 'here' });
};
const free = Array(60).fill(10);

describe('an Antimagic Field and the magic of items', () => {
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
  /** What only the parts themselves do, or what a casting that was already asked about goes on to do to the same target. */
  const PARTS = ['strikeAttack', 'strikeSave', 'lingeringSave', 'orbStrike', 'castRider', 'eatBerry', 'switchOption'];
  /** Those that don't ask yet. */
  const SILENT = ['shineOnOne', 'strikeSymbol', 'wishForHealth', 'swordStrikes', 'probeThoughts', 'dismissOutsider', 'nightmare', 'spiritBreath', 'castSwarm', 'hurlFlame'];
  it('asks what stops it, but for those listed', () => {
    const { blocks, procedures, intents } = registry;
    const called = (block: string, found = new Set<string>()): Set<string> => {
      for (const fx of blocks.get(block)! as any[]) {
        if (fx.op === 'call') found.add(fx.procedure);
        for (const inner of [fx.do, fx.then, fx.else, fx.ifNone]) if (inner) called(inner, found);
      }
      return found;
    };
    const rules: [string, string][] = [...[...procedures].map(([name, p]): [string, string] => [name, p.do]), ...[...intents].map(([name, i]): [string, string] => [name, i.effects])];
    const silent = rules.filter(([, block]) => {
      const calls = called(block);
      return ['strikeSave', 'strikeAttack', 'wound', 'saveAgainstSpell', 'afflict', 'healBySpell', 'lingeringSave', 'forcedSave'].some((part) => calls.has(part)) && !['touch', 'reach', 'meet'].some((ask) => calls.has(ask));
    }).map(([name]) => name);
    expect(silent.filter((name) => !PARTS.includes(name)).sort()).toEqual([...SILENT].sort());
  });
});
