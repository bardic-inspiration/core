// The rules of `modules/monsters.yaml`: each recurring trait and action of SRD 5.2's monsters, on a stat block that has
// it (content/monsters.yaml), and the published numbers of every block there.

import { describe, expect, it } from 'vitest';
import { Match } from '../src/index.ts';
import { readContent, readYaml } from '../src/load.ts';
import { loadScenario, choose, read as readState, rollSaves } from './helpers.ts';
import { fields, registry, rule, signals, table, value, type Who } from './dnd-table.ts';
import { act as cast, at, used } from './dnd-spells-4.ts';

interface Numbers {
  hp: number; ac: number; pb: number; saves: number[]; passive: number; initiative: number;
  hits: Record<string, number>; dcs?: Record<string, number>;
}
const NUMBERS = readYaml('tests/fixtures/dnd-monsters/numbers.yaml') as Record<string, Numbers>;
/** The melee attacks of the SRD's blocks that reach farther than 5 feet. */
const REACH: Record<string, number> = Object.fromEntries([
  'adult-copper-rend', 'adult-gold-rend', 'behir-bite', 'black-rend', 'bugbear-grab', 'bugbear-hammer', 'croc-tail', 'earth-slam', 'green-rend',
  'ice-tail', 'infernal-glaive', 'iron-golem-blade', 'troll-rend', 'white-rend',
].map((id) => [id, 10]));
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

interface One {
  id: string;
  /** The content creature it is. */
  from: string;
  side?: string;
  at?: [number, number] | [number, number, number];
  fields?: Record<string, unknown>;
}

/** A match of content creatures, in which the first takes its turn first. `rolls` follow Initiative. */
function battle(who: One[], { rolls = [] as number[], space = { width: 20, height: 9, levels: 5 } as Record<string, unknown>, entities = [] as unknown[], links = [] as unknown[], initiative = undefined as number[] | undefined, decisions = 300 } = {}): Match {
  const scenario = loadScenario(registry, {
    format: 4, scenario: { id: 'test' }, ruleset: { id: registry.id, version: registry.version },
    seats: { ...Object.fromEntries([...who, ...(entities as { fields?: { seat?: string } }[]).filter((e) => e.fields?.seat).map((e) => ({ id: e.fields!.seat! }))].map((one) => [one.id, {}])), referee: { referee: true } },
    ...('rows' in space ? { map: 'drawn' } : { space }),
    entities: [
      ...who.map((one, i) => ({
        id: one.id, from: one.from,
        fields: { seat: one.id, side: one.side ?? one.id, pos: one.at?.length === 3 ? one.at : [...(one.at ?? [1 + i * 3, 4]), 0], ...one.fields },
      })),
      ...entities,
    ],
    links,
    end: [{ when: 'false', outcome: { result: "'win'" } }],
    limits: { maxDecisions: decisions },
  } as never, 'rows' in space ? { maps: { drawn: { format: 4, map: { id: 'drawn' }, ruleset: { id: registry.id, version: registry.version }, ...space } as never } } : {});
  const match = new Match(registry, scenario, 1, { rolls: [...(initiative ?? who.map((_, i) => (i === 0 ? 20 : 1))), ...rolls] });
  match.advance();
  return match;
}

const hurt = (match: Match, id: string, amount: number, damageType = 'force') => {
  rule(match, id, 'hurt', { amount, damageType });
  rollSaves(match);
};
const act = (match: Match, seat: string, intent: string, params: Record<string, unknown> = {}) => {
  rollSaves(match);
  choose(match, seat, intent, params);
  rollSaves(match);
};
const d20Saves = (match: Match) => signals(match, 'save.rolled').length;
const hp = (match: Match, id: string) => fields(match, id).hp as number;
const full = (match: Match, id: string) => value(match, id, 'hpMax') as number;
const offered = (match: Match, intent: string) => (rollSaves(match), match.request().options.filter((o) => o.intent === intent).length);
const has = (match: Match, id: string) => value(match, id, 'conditions') as string[];

describe('the monsters module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('monsters');
  });
});

describe('the numbers of each stat block', () => {
  it('has a fixture for each creature of the content', () => {
    const creatures = Object.entries((readYaml('rulesets/dnd-5e-2024/content/monsters.yaml') as any).entries as Record<string, any>)
      .filter(([id, entry]) => entry.kind === 'creature' && !id.startsWith('patrol-') && !['ember', 'rime'].includes(id))
      .map(([id]) => id);
    expect(creatures.sort()).toEqual(Object.keys(NUMBERS).sort());
  });

  it.each(Object.keys(NUMBERS))('are the published ones for the %s', (name) => {
    const published = NUMBERS[name];
    const match = battle([{ id: 'a', from: name }], { space: { width: 12, height: 12, levels: 5 } });
    const read = (path: string) => value(match, 'a', path);
    expect([read('hpMax'), read('armorClass'), read('pb'), ABILITIES.map((a) => read(`save['${a}']`)), read("passive['perception']")])
      .toEqual([published.hp, published.ac, published.pb, published.saves, published.passive]);
    const block = match.state.entities[match.state.entities.a.fields.statBlock![0 as never] as never]?.fields as any
      ?? match.state.entities[(match.state.entities.a.fields.statBlock as string[])[0]].fields;
    const initiative = (block.initiative ?? -100) > -100 ? block.initiative : read("mod['dex']");
    expect(initiative).toBe(published.initiative);
    for (const [attack, bonus] of Object.entries(published.hits)) {
      const own = match.state.entities[attack].fields as any;
      const ability = own.ability ?? (own.ranged || (own.properties ?? []).includes('finesse') ? undefined : 'str');
      const uses = ability ?? ((own.properties ?? []).includes('finesse') && read("mod['str']") > read("mod['dex']") ? 'str' : 'dex');
      expect([attack, read(`mod['${uses}']`) + read('pb')]).toEqual([attack, bonus]);
    }
    for (const [from, dc] of Object.entries(published.dcs ?? {})) {
      expect([from, block.lentDc?.[from] ?? match.state.entities[from].fields.saveDc ?? match.state.entities[from].fields.dc]).toEqual([from, dc]);
    }
  });
});

describe('a Multiattack and an Initiative modifier', () => {
  it('mixes the named attacks of an Earth Elemental in any combination', () => {
    const match = pair('earth-elemental', 'guard', [2, 2]);
    act(match, 'a', 'useAttack', { attack: 'earth-rock-launch', target: 'b' });
    act(match, 'a', 'useAttack', { attack: 'earth-slam', target: 'b' });
    expect([signals(match, 'attack.rolled').length, offered(match, 'useAttack')]).toEqual([2, 0]);
  });

  it("adds the stat block's Initiative modifier in place of Dexterity's", () => {
    const match = battle([{ id: 'a', from: 'adult-black-dragon' }, { id: 'b', from: 'guard', at: [8, 4] }]);
    expect(fields(match, 'a').initiative).toBe(20 + 12);
  });
});

/** `a` next to `b`, `a` to act, with the `rolls` after Initiative. */
const pair = (a: string, b: string, rolls: number[] = [], more: Parameters<typeof battle>[1] = {}) =>
  battle([{ id: 'a', from: a, at: [3, 4] }, { id: 'b', from: b, at: [a === 'troll' || a === 'adult-black-dragon' || a === 'earth-elemental' || a === 'fire-elemental' || a === 'giant-spider' || a === 'ice-devil' ? 6 : 4, 4] }], { rolls, ...more });

describe("what a hit does", () => {
  it("paralyzes until the end of the target's next turn, on a failed save against a Ghoul's Claw", () => {
    const match = pair('ghoul', 'guard', [15, 2, 3]);
    act(match, 'a', 'useAttack', { attack: 'ghoul-claw', target: 'b' });
    expect(has(match, 'b')).toContain('paralyzed');
  });

  it('spares the Undead and an elf the save', () => {
    const match = pair('ghoul', 'zombie', [15, 3]);
    act(match, 'a', 'useAttack', { attack: 'ghoul-claw', target: 'b' });
    expect(has(match, 'b')).not.toContain('paralyzed');
  });

  it('pushes a Medium or smaller target 10 feet, as a Satyr does', () => {
    const match = pair('satyr', 'guard', [15, 2]);
    act(match, 'a', 'useAttack', { attack: 'satyr-hooves', target: 'b' });
    expect(fields(match, 'b').pos).toEqual({ x: 6, y: 4, z: 0 });
  });

  it("lowers the Hit Point maximum by the damage a Specter's Life Drain deals", () => {
    const match = pair('specter', 'guard', [15, 3, 4]);
    act(match, 'a', 'useAttack', { attack: 'specter-life-drain', target: 'b' });
    expect([full(match, 'b'), hp(match, 'b')]).toEqual([4, 4]);
  });

  it('sets the target burning, as a Magmin does', () => {
    const match = pair('magmin', 'guard', [15, 1, 1]);
    act(match, 'a', 'useAttack', { attack: 'magmin-touch', target: 'b' });
    expect(value(match, 'b', 'burning')).toBe(true);
  });

  it('deals a second type of damage, as a Ghast Bite does', () => {
    const match = pair('ghast', 'earth-elemental', [19, 4, 5, 6]);
    act(match, 'a', 'useAttack', { attack: 'ghast-bite', target: 'b' });
    expect(full(match, 'b') - hp(match, 'b')).toBe(4 + 3 + 5 + 6);
  });

  it('rolls fewer dice for a Bloodied Swarm of Rats', () => {
    const match = pair('swarm-of-rats', 'guard', [15, 4, 4, 3], {});
    hurt(match, 'a', 8, 'force');
    act(match, 'a', 'useAttack', { attack: 'rat-bites', target: 'b' });
    expect(full(match, 'b') - hp(match, 'b')).toBe(3);
  });
});

describe('a grapple', () => {
  it("holds a creature a Giant Crab's Claw hits, with the escape DC of the block, and with no hand", () => {
    const match = pair('giant-crab', 'guard', [15, 2]);
    act(match, 'a', 'useAttack', { attack: 'giant-crab-claw', target: 'b' });
    expect([has(match, 'b').includes('grappled'), value(match, 'a', 'handsBusy'), value(match, 'a', 'freeHand'), value(match, 'b', 'effects.map(e, e.dc)')]).toEqual([true, 0, true, [11]]);
  });
});

describe("a Troll's attacks and its Charge", () => {
  it('makes three Rend attacks as one Attack action, each at the one target it is aimed at', () => {
    const match = pair('troll', 'guard', [2, 2, 2]);
    for (let i = 0; i < 3; i++) act(match, 'a', 'useAttack', { attack: 'troll-rend', target: 'b' });
    expect([signals(match, 'attack.rolled').length, offered(match, 'useAttack')]).toEqual([3, 0]);
  });

  it('moves up to half its Speed straight at an enemy as a Bonus Action', () => {
    const match = battle([{ id: 'a', from: 'troll', at: [1, 4] }, { id: 'b', from: 'guard', at: [12, 4] }]);
    act(match, 'a', 'monsterCharge', { target: 'b' });
    for (let i = 0; i < 3; i++) act(match, 'a', 'move', { mode: 'walk', to: { x: 2 + i, y: 4, z: 0 } });
    act(match, 'a', 'endReadied');
    expect([fields(match, 'a').bonus, fields(match, 'a').movement, offered(match, 'monsterCharge')]).toEqual([0, 30, 0]);
  });

  it('spends the Bonus Action, once, where its Speed is 0', () => {
    const match = battle([{ id: 'a', from: 'troll', at: [1, 4] }, { id: 'b', from: 'guard', at: [12, 4] }]);
    rule(match, 'a', 'inflict', { condition: 'restrained', by: '', lasts: 0 });
    act(match, 'a', 'monsterCharge', { target: 'b' });
    expect([fields(match, 'a').bonus, offered(match, 'monsterCharge')]).toEqual([0, 0]);
  });
});

describe('a charge', () => {
  const run = (from: [number, number], steps: [number, number][], rolls: number[]) => {
    const match = battle([{ id: 'a', from: 'boar', at: from }, { id: 'b', from: 'guard', at: [8, 4] }], { rolls });
    for (const [x, y] of steps) act(match, 'a', 'move', { mode: 'walk', to: { x, y, z: 0 } });
    act(match, 'a', 'useAttack', { attack: 'boar-gore', target: 'b' });
    return match;
  };

  it('adds its dice and knocks Prone after 20 feet straight at the target', () => {
    const match = run([3, 4], [[4, 4], [5, 4], [6, 4], [7, 4]], [15, 2, 4]);
    expect([full(match, 'b') - hp(match, 'b'), has(match, 'b').includes('prone')]).toEqual([2 + 1 + 4, true]);
  });

  it('does neither where the walk turned', () => {
    const match = run([4, 2], [[5, 3], [6, 3], [7, 3], [7, 4]], [15, 2]);
    expect([full(match, 'b') - hp(match, 'b'), has(match, 'b').includes('prone')]).toEqual([3, false]);
  });

  it('gives a Bloodied Boar Advantage', () => {
    const match = pair('boar', 'guard', [2, 15, 3]);
    hurt(match, 'a', 8, 'force');
    act(match, 'a', 'useAttack', { attack: 'boar-gore', target: 'b' });
    expect(signals(match, 'attack.rolled')[0]).toMatchObject({ edge: 1, hit: true });
  });
});

describe('what keeps a monster up', () => {
  it('lets a Zombie drop to 1 Hit Point on a Constitution save of 5 plus the damage', () => {
    const match = pair('guard', 'zombie', [20 - 5, 6, 18]);
    hurt(match, 'b', 14, 'force');
    act(match, 'a', 'attack', { weapon: 'spear', target: 'b' });
    expect([hp(match, 'b'), fields(match, 'b').dead ?? false]).toEqual([1, false]);
  });

  it('gives a Zombie no save against Radiant damage', () => {
    const match = pair('guard', 'zombie');
    hurt(match, 'b', 15, 'radiant');
    match.advance();
    expect(fields(match, 'b').dead).toBe(true);
  });

  const turns = (match: Match, seats: string[]) => { for (const seat of seats) act(match, seat, 'endTurn'); };

  it('regains a Troll 15 Hit Points as its turn starts, but not after Fire', () => {
    const after = (damageType: string) => {
      const match = pair('guard', 'troll');
      hurt(match, 'b', 20, damageType);
      turns(match, ['a']);
      return full(match, 'b') - hp(match, 'b');
    };
    expect([after('force'), after('fire')]).toEqual([5, 20]);
  });

  it('lets a Troll die at 0 only if its turn starts and it does not regenerate', () => {
    for (const [damageType, dead] of [['force', false], ['acid', true]] as const) {
      const match = pair('guard', 'troll');
      hurt(match, 'b', 94, damageType);
      match.advance();
      expect(fields(match, 'b').dead ?? false).toBe(false);
      turns(match, ['a']);
      expect(fields(match, 'b').dead ?? false).toBe(dead);
    }
  });
});

describe('auras and bursts', () => {
  it('stops an aura while its monster is Incapacitated', () => {
    const match = pair('ghast', 'guard');
    rule(match, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect(has(match, 'b')).not.toContain('poisoned');
    expect(d20Saves(match)).toBe(0);
  });

  it('takes half of a burst on a success', () => {
    const match = pair('guard', 'magmin', [18, 3, 4]);
    hurt(match, 'b', 13);
    expect(full(match, 'a') - hp(match, 'a')).toBe(3);
  });

  it("poisons who starts its turn by a Ghast and fails, and spares who saved for a day", () => {
    const failed = pair('ghast', 'guard', [2]);
    act(failed, 'a', 'endTurn');
    expect(has(failed, 'b')).toContain('poisoned');
    const saved = pair('ghast', 'guard', [18]);
    act(saved, 'a', 'endTurn');
    expect([has(saved, 'b').includes('poisoned'), value(saved, 'b', 'effects.map(e, e.provenTo)')]).toEqual([false, ['a/ghast-stench']]);
  });

  it("burns those around a Fire Elemental as its turn ends", () => {
    const match = pair('fire-elemental', 'guard', [5, 2]);
    act(match, 'a', 'endTurn');
    // 1d10 from the aura, then 1d4 as the guard's turn starts with it burning.
    expect([full(match, 'b') - hp(match, 'b'), value(match, 'b', 'burning')]).toEqual([5 + 2, true]);
  });

  it('bursts a Magmin as it dies, half damage on a success', () => {
    const match = pair('guard', 'magmin', [3, 2, 1]);
    hurt(match, 'b', 13, 'force');
    match.advance();
    expect(full(match, 'a') - hp(match, 'a')).toBe(3);
  });
});

describe('traits', () => {
  it("gives a Satyr Advantage on saves against magic", () => {
    const match = pair('guard', 'satyr');
    expect(value(match, 'b', 'magicResistant')).toBe(true);
  });

  it('gives a Kobold Disadvantage on attacks in sunlight', () => {
    const rows = { legend: { s: { sunlit: true } }, rows: [Array(5).fill('s'.repeat(10))], levels: 1 };
    const match = battle([{ id: 'a', from: 'kobold-warrior', at: [1, 2] }, { id: 'b', from: 'guard', at: [2, 2] }], { rolls: [15, 2], space: rows, initiative: [20, 20, 1] });
    act(match, 'a', 'useAttack', { attack: 'kobold-dagger', target: 'b' });
    expect(signals(match, 'attack.rolled')[0]).toMatchObject({ edge: -1 });
  });

  it('lets a Specter pass through creatures, a Swarm share a space and take no healing', () => {
    const match = battle([{ id: 'a', from: 'specter' }, { id: 'b', from: 'swarm-of-rats' }]);
    expect([value(match, 'a', 'passesCreatures'), value(match, 'a', 'passesObjects'), value(match, 'b', 'sharesSpace'), value(match, 'a', 'sharesSpace')])
      .toEqual([true, true, true, false]);
    hurt(match, 'b', 5, 'force');
    rule(match, 'b', 'mend', { amount: 5 });
    expect(full(match, 'b') - hp(match, 'b')).toBe(5);
  });

  it('lets a Swarm squeeze through an opening at no cost', () => {
    const match = battle([{ id: 'a', from: 'swarm-of-rats' }, { id: 'b', from: 'specter' }]);
    expect([value(match, 'a', 'squeezesFreely'), value(match, 'b', 'squeezesFreely')]).toEqual([true, false]);
  });

  it('has a Giant Spider climb without a check, ceilings too', () => {
    const match = battle([{ id: 'a', from: 'giant-spider' }]);
    expect(value(match, 'a', 'spider')).toBe(true);
  });

  it('lets an Earth Elemental burrow through rock', () => {
    const match = battle([{ id: 'a', from: 'earth-elemental' }]);
    expect(value(match, 'a', 'passesRock')).toBe(true);
  });

  it('sheds light from a Magmin and a Fire Elemental', () => {
    const match = battle([{ id: 'a', from: 'magmin' }, { id: 'b', from: 'fire-elemental', at: [6, 4] }]);
    expect([value(match, 'a', 'shineBright'), value(match, 'a', 'shineReach'), value(match, 'b', 'shineReach')]).toEqual([10, 20, 60]);
  });
});

describe('recharge and uses', () => {
  it("spends a Giant Spider's Web until a d6 of 5 or more at the start of its turn", () => {
    for (const [die, back] of [[4, false], [5, true]] as const) {
      const match = pair('giant-spider', 'guard', [2, die]);
      act(match, 'a', 'cast', { spell: 'giant-spider-web', target: 'b' });
      expect(has(match, 'b')).toContain('restrained');
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
      match.advance();
      expect(match.request().options.some((o) => o.intent === 'cast' && o.params.spell === 'giant-spider-web')).toBe(back);
    }
  });

  it("lends a Priest Acolyte one use of Divine Aid a day, whichever spell takes it", () => {
    const match = pair('priest-acolyte', 'guard');
    hurt(match, 'a', 3, 'force');
    const lent = () => (match.advance(), match.request().options.filter((o) => ['bless', 'healing-word', 'sanctuary'].includes(o.params.spell as string)).length);
    expect(lent()).toBeGreaterThan(0);
    act(match, 'a', 'cast', { spell: 'healing-word', target: 'a' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(lent()).toBe(0);
  });
});

describe('what the numbers leave out', () => {
  const entries = (readYaml('rulesets/dnd-5e-2024/content/monsters.yaml') as any).entries as Record<string, any>;

  it('gives each melee attack the reach of its block, which is 5 feet unless listed', () => {
    const long = Object.entries(entries).filter(([, entry]) => entry.kind === 'attack' && (entry.fields.reach ?? 5) !== 5)
      .map(([id, entry]) => [id, entry.fields.reach]).sort();
    expect(Object.fromEntries(long)).toEqual(REACH);
  });

  it('gives a Brass Dragon Wyrmling no Rend beside its Sleep Breath', () => {
    expect(entries['brass-sleep-breath'].fields.multiattack).toBeUndefined();
  });

  it('halves the damage of Whelm on a success', () => {
    const match = battle([{ id: 'a', from: 'water-elemental', at: [3, 3] }, { id: 'b', from: 'guard', at: [3, 3] }], { rolls: [20, 1, 1, 1, 1] });
    act(match, 'a', 'monsterBurst', { deed: 'water-whelm' });
    expect(full(match, 'b') - hp(match, 'b')).toBe(4);
  });

  it('keeps an Invisible Stalker Invisible, whatever it does', () => {
    const match = battle([{ id: 'a', from: 'invisible-stalker', at: [3, 3] }, { id: 'b', from: 'guard', at: [5, 3] }], { initiative: [20, 20, 1], rolls: [1, 1] });
    act(match, 'a', 'useAttack', { attack: 'stalker-swipe', target: 'b' });
    expect([has(match, 'a'), signals(match, 'attack.rolled')[0].edge]).toEqual([['invisible'], 1]);
  });
});

describe('Legendary Resistance', () => {
  it('turns a failed save into a success, three times a day', () => {
    const match = pair('guard', 'adult-black-dragon', [1, 1, 1, 1]);
    const saves = Array.from({ length: 4 }, () => {
      rule(match, 'b', 'askSave', { ability: 'wis', dc: 15 });
      rollSaves(match);
      if (match.advance()!.options.some((o) => o.intent === 'keepSave')) choose(match, 'b', 'keepSave');
      rollSaves(match);
      return signals(match, 'save.rolled').at(-1)!.saved;
    });
    expect(saves).toEqual([true, true, true, false]);
  });

  it('works while the monster is Incapacitated, as it takes no action', () => {
    const match = pair('guard', 'adult-black-dragon', [1]);
    rule(match, 'b', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    rule(match, 'b', 'askSave', { ability: 'wis', dc: 15 });
    rollSaves(match);
    expect(match.request().options.map((o) => o.intent)).toContain('keepSave');
  });
});

describe('Legendary Actions', () => {
  it('gives none to a dragon that is Incapacitated', () => {
    const match = battle([{ id: 'a', from: 'guard', at: [3, 4] }, { id: 'b', from: 'adult-black-dragon', at: [5, 4] }]);
    rule(match, 'b', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    act(match, 'a', 'endTurn');
    expect(offered(match, 'legendaryAct')).toBe(0);
  });

  it("lets a dragon act as another creature's turn ends, and gives its uses back as its own starts", () => {
    const match = battle([{ id: 'a', from: 'guard', at: [3, 4] }, { id: 'b', from: 'adult-black-dragon', at: [5, 4] }], { rolls: [15, 1, 1, 1] });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'legendaryAct', { action: 'black-pounce' });
    act(match, 'b', 'endReadied');
    act(match, 'b', 'useAttack', { attack: 'black-rend', target: 'a' });
    // The dragon's own turn has come, so its uses are back.
    expect([hp(match, 'a') < full(match, 'a'), fields(match, 'b').legendsUsed]).toEqual([true, 0]);
  });

  const gold = () => battle([{ id: 'a', from: 'guard', at: [3, 4], side: 'x' }, { id: 'c', from: 'guard', at: [3, 6], side: 'x' }, { id: 'b', from: 'adult-gold-dragon', at: [8, 4] }], { rolls: [2, 4, 4, 4, 4] });

  it('casts with one, and not that one again before its turn', () => {
    const match = gold();
    act(match, 'a', 'endTurn');
    act(match, 'b', 'legendaryAct', { action: 'gold-guiding-light' });
    act(match, 'b', 'cast', { spell: 'guiding-bolt', target: 'a' });
    expect([fields(match, 'b').legendsUsed, signals(match, 'attack.rolled').length]).toEqual([1, 1]);
  });

  it('uses an action of its stat block on one creature with one, at no other cost', () => {
    const match = battle([{ id: 'a', from: 'troll', at: [3, 4], side: 'x' }, { id: 'c', from: 'guard', at: [3, 6], side: 'x' }, { id: 'b', from: 'adult-black-dragon', at: [6, 4] }],
      { rolls: [2, 4, 4, 4, 4], initiative: [20, 15, 1] });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'legendaryAct', { action: 'black-cloud' });
    act(match, 'b', 'monsterTarget', { deed: 'black-cloud-of-insects', target: 'a' });
    expect([full(match, 'a') - hp(match, 'a'), fields(match, 'b').legendsTaken, value(match, 'a', 'effects.exists(e, e.shaky)')]).toEqual([16, ['black-cloud'], true]);
    act(match, 'c', 'endTurn');
    match.advance();
    expect(match.request().options.filter((o) => o.intent === 'legendaryAct').map((o) => o.params.action)).toEqual(['black-presence', 'black-pounce']);
  });
});

describe('a sapping blow', () => {
  it("gives the Ettin's Morningstar's target Disadvantage on its next attack", () => {
    const match = battle([{ id: 'a', from: 'ettin', at: [3, 4] }, { id: 'b', from: 'troll', at: [5, 4] }], { rolls: [18, 1, 1] });
    act(match, 'a', 'useAttack', { attack: 'ettin-morningstar', target: 'b' });
    const saps = Object.values(match.state.entities).filter((e: any) => e.fields.sapped);
    expect(saps.length).toBe(1);
  });
});

describe('Teleport', () => {
  it('moves a Blink Dog up to 40 feet as a Bonus Action, and is spent until it recharges', () => {
    const match = battle([{ id: 'a', from: 'blink-dog', at: [1, 4] }, { id: 'b', from: 'guard', at: [2, 4] }], { rolls: [1] });
    act(match, 'a', 'monsterTeleport', { to: { x: 9, y: 4, z: 0 } });
    expect(fields(match, 'a').pos).toEqual({ x: 9, y: 4, z: 0 });
    expect(offered(match, 'monsterTeleport')).toBe(0);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(offered(match, 'monsterTeleport')).toBe(0);
  });
});

describe('Swallow', () => {
  const swallowed = (from: string, rolls: number[]) => {
    const match = battle([{ id: 'a', from, at: [3, 4] }, { id: 'b', from: 'goblin-warrior', at: [from === 'giant-frog' ? 4 : 5, 4] }], { rolls });
    act(match, 'a', 'useAttack', { attack: `${from}-bite`, target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'monsterSwallow', { target: 'b' });
    return match;
  };

  it('takes a creature it grapples inside, Blinded and Restrained, out of reach of others', () => {
    const match = swallowed('giant-toad', [18, 1, 1, 1, 1, 1, 1]);
    expect(has(match, 'b')).toEqual(expect.arrayContaining(['blinded', 'restrained']));
    expect(has(match, 'b')).not.toContain('grappled');
    expect(fields(match, 'b').pos).toEqual(fields(match, 'a').pos);
  });

  it('does its damage as each of its turns ends, and frees the swallowed Prone when it dies', () => {
    const match = swallowed('giant-toad', [18, 1, 1, 1, 1, 1, 1]);
    const before = hp(match, 'b');
    act(match, 'a', 'endTurn');
    expect(before - hp(match, 'b')).toBeGreaterThan(0);
    hurt(match, 'a', 100);
    expect([fields(match, 'b').swallowedBy, has(match, 'b').includes('restrained'), has(match, 'b').includes('prone')]).toEqual(['', false, true]);
  });

  it("disgorges a Giant Frog's after its next turn", () => {
    const match = swallowed('giant-frog', [18, 1, 1, 1, 1]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(fields(match, 'b').swallowedBy).toBe('a');
    act(match, 'a', 'endTurn');
    expect([fields(match, 'b').swallowedBy, has(match, 'b').includes('prone')]).toEqual(['', true]);
    expect(fields(match, 'b').pos).not.toEqual(fields(match, 'a').pos);
  });

  it('has Total Cover from attacks and effects outside', () => {
    const match = swallowed('giant-toad', [18, 1, 1, 1, 1, 1, 1]);
    const before = hp(match, 'b');
    rule(match, 'b', 'hurt', { amount: 5, damageType: 'fire' });
    expect(hp(match, 'b')).toBe(before);
  });

  it('holds one creature at a time, and cannot Bite meanwhile', () => {
    const match = swallowed('giant-toad', [18, 1, 1, 1, 1, 1, 1]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([offered(match, 'useAttack'), offered(match, 'monsterSwallow')]).toEqual([0, 0]);
  });
});

/** A caster of `spells` at [1, 2], and the others. */
const party = (spells: string[], others: Who[], { rolls = [] as number[] } = {}) => table(
  [{ id: 'a', side: 'red', at: [1, 2], knows: spells, fields: { castsAs: 20, noMaterial: true } }, ...others],
  { initiative: [20, ...others.map(() => 1)], rolls, entities: used([...spells, 'wolf-stats', 'iron-golem-stats', 'iron-golem-blade', 'iron-golem-bolt', 'iron-golem-poison-breath']) },
);

describe('Damage Absorption and Immutable Form', () => {
  const golem = () => pair('iron-golem', 'guard');

  it('heals an Iron Golem by the Fire damage it would take', () => {
    const match = golem();
    hurt(match, 'a', 30, 'force');
    hurt(match, 'a', 12, 'fire');
    expect(full(match, 'a') - hp(match, 'a')).toBe(18);
  });

  it("can't be shape-shifted", () => {
    const match = party(['polymorph'], [{ id: 'b', side: 'blue', at: at(6), fields: { statBlock: ['iron-golem-stats'] } }], { rolls: [1] });
    cast(match, 'a', 'castShape', { spell: 'polymorph', target: 'b' });
    expect([signals(match, 'save.rolled').length, value(match, 'b', 'shaped')]).toEqual([1, false]);
  });
});

describe("what a hit leaves", () => {
  const beard = () => {
    const match = pair('bearded-devil', 'guard', [15, 1]);
    act(match, 'a', 'useAttack', { attack: 'devil-beard', target: 'b' });
    return match;
  };
  const glaive = (rolls: number[] = []) => {
    const match = pair('bearded-devil', 'guard', [15, 1, 1, ...rolls]);
    act(match, 'a', 'useAttack', { attack: 'infernal-glaive', target: 'b' });
    return match;
  };
  const lost = (match: Match) => full(match, 'b') - hp(match, 'b');

  it("poisons with a Bearded Devil's Beard until the devil's next turn, and bars healing while it lasts", () => {
    const match = beard();
    const before = lost(match);
    rule(match, 'b', 'mend', { amount: 3 });
    expect([has(match, 'b').includes('poisoned'), lost(match)]).toEqual([true, before]);
    act(match, 'a', 'endTurn');
    expect(has(match, 'b')).toContain('poisoned');
    act(match, 'b', 'endTurn');
    rule(match, 'b', 'mend', { amount: 3 });
    expect([has(match, 'b').includes('poisoned'), lost(match)]).toEqual([false, before - 3]);
  });

  it("takes an infernal wound's Hit Points as its bearer's turn starts", () => {
    const match = glaive([2]);
    const before = lost(match);
    act(match, 'a', 'endTurn');
    expect(lost(match) - before).toBe(2);
  });

  it("does not wound a creature that already has an infernal wound", () => {
    const match = glaive([1, 15, 1]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'useAttack', { attack: 'infernal-glaive', target: 'b' });
    expect(value(match, 'b', 'effects.filter(e, e.woundDice > 0).size()')).toBe(1);
  });

  it("closes an infernal wound that a Medicine check stanches, as an action", () => {
    const match = glaive([1, 20]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'monsterStanch', { target: 'b' });
    expect([value(match, 'b', 'effects.filter(e, e.woundDice > 0).size()'), fields(match, 'b').action]).toEqual([0, 0]);
  });

  it("closes an infernal wound after a minute", () => {
    const match = glaive();
    rule(match, 'b', 'advanceTime', { seconds: 60 });
    expect(value(match, 'b', 'effects.filter(e, e.woundDice > 0).size()')).toBe(0);
  });

  it("cuts Speed, Bonus Actions and Reactions with an Ice Devil's Ice Spear until the target's next turn ends", () => {
    const match = pair('ice-devil', 'guard', [15, 1, 1, 1, 1, 1]);
    act(match, 'a', 'useAttack', { attack: 'ice-spear', target: 'b' });
    expect([fields(match, 'b').reaction, value(match, 'b', 'speedNow')]).toEqual([0, 20]);
    act(match, 'a', 'endTurn');
    expect([fields(match, 'b').reaction, fields(match, 'b').bonus, value(match, 'b', 'oneDeed')]).toEqual([0, 0, true]);
    act(match, 'b', 'endTurn');
    expect([fields(match, 'b').reaction, value(match, 'b', 'speedNow')]).toEqual([1, 30]);
  });
});

describe("the rest of a stat block's attacks and actions", () => {
  it("offers a monster the actions any creature has beside its own", () => {
    const match = pair('troll', 'guard');
    expect([offered(match, 'dash'), offered(match, 'dodge'), offered(match, 'useAttack') > 0]).toEqual([1, 1, true]);
  });

  it("adds a flourish to an item's damage, as a Priest Acolyte's Mace does", () => {
    const match = pair('priest-acolyte', 'guard', [15, 2, 3]);
    act(match, 'a', 'useAttack', { attack: 'acolyte-mace', target: 'b' });
    expect(full(match, 'b') - hp(match, 'b')).toBe(2 + 2 + 3);
  });

  it("makes an Ice Spear in melee or at range, and keeps the spear", () => {
    const match = battle([{ id: 'a', from: 'ice-devil', at: [1, 4] }, { id: 'b', from: 'iron-golem', at: [8, 4] }], { rolls: [2] });
    act(match, 'a', 'useAttack', { attack: 'ice-spear', target: 'b' });
    expect([signals(match, 'attack.rolled').length, offered(match, 'useAttack') > 0]).toEqual([1, true]);
  });

  it("lets an Ice Devil make a Tail attack in place of one of its Ice Spears", () => {
    const match = pair('ice-devil', 'iron-golem', [2, 2, 2]);
    for (const attack of ['ice-spear', 'ice-spear', 'ice-tail']) act(match, 'a', 'useAttack', { attack, target: 'b' });
    expect([signals(match, 'attack.rolled').length, offered(match, 'useAttack')]).toEqual([3, 0]);
  });
});

describe('the limits of the parts', () => {
  it("spares an elf by its tag, though it is no Undead", () => {
    const elf = { id: 'b', kind: 'creature', fields: { name: 'elf', tags: ['elf'], seat: 'b', side: 'b', speed: 30, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, hitDice: 2, cr: '0', pos: { x: 4, y: 4, z: 0 } } };
    const match = battle([{ id: 'a', from: 'ghoul', at: [3, 4] }], { rolls: [15, 2], entities: [elf], initiative: [20, 1] });
    act(match, 'a', 'useAttack', { attack: 'ghoul-claw', target: 'b' });
    expect([has(match, 'b').includes('paralyzed'), d20Saves(match)]).toEqual([false, 0]);
  });

  it("holds no more creatures than a Giant Crab has claws", () => {
    const match = battle([{ id: 'a', from: 'giant-crab', at: [3, 4] }, { id: 'b', from: 'guard', at: [4, 4] }, { id: 'c', from: 'guard', at: [2, 4] }, { id: 'd', from: 'guard', at: [3, 5] }],
      { rolls: [15, 1, 15, 1, 15, 1] });
    for (const target of ['b', 'c', 'd']) {
      act(match, 'a', 'useAttack', { attack: 'giant-crab-claw', target });
      for (const seat of ['a', 'b', 'c', 'd']) act(match, seat, 'endTurn');
    }
    expect(['b', 'c', 'd'].map((id) => has(match, id).includes('grappled'))).toEqual([true, true, false]);
  });

  it("leaves a creature larger than a hit's limit unhurt by its other effects", () => {
    const match = pair('giant-crab', 'troll', [18, 1]);
    act(match, 'a', 'useAttack', { attack: 'giant-crab-claw', target: 'b' });
    expect([full(match, 'b') - hp(match, 'b') > 0, has(match, 'b').includes('grappled')]).toEqual([true, false]);
  });

  it("returns what recharges when the monster finishes a rest", () => {
    const match = pair('giant-spider', 'guard', [2]);
    act(match, 'a', 'cast', { spell: 'giant-spider-web', target: 'b' });
    expect(fields(match, 'a').spentParts).toEqual(['giant-spider-web']);
    rule(match, 'a', 'shortRest');
    expect(fields(match, 'a').spentParts).toEqual([]);
  });

  it("adds an Initiative modifier to the score the GM uses in place of a roll", () => {
    const match = battle([{ id: 'a', from: 'guard' }, { id: 'b', from: 'adult-black-dragon', at: [8, 4], fields: { fixedInitiative: true } }]);
    expect(fields(match, 'b').initiative).toBe(10 + 12);
  });
});

describe('moving without provoking', () => {
  /** Whether a Guard beside `from` is asked anything as it leaves by `mode`. */
  const leaves = (from: string, mode: string) => {
    const match = battle([{ id: 'a', from, at: [5, 4] }, { id: 'b', from: 'guard', at: [4, 4] }]);
    act(match, 'a', 'move', { mode, to: { x: 6, y: 4, z: 0 } });
    return match.advance()!.seat === 'b';
  };

  it('gives no Opportunity Attack on a Hippogriff that flies out of reach, and one on it walking', () => {
    expect([leaves('hippogriff', 'fly'), leaves('hippogriff', 'walk')]).toEqual([false, true]);
  });

  it('gives no Opportunity Attack on a Deer that walks out of reach', () => {
    expect(leaves('deer', 'walk')).toBe(false);
  });

  it('gives a Swarm no Temporary Hit Points', () => {
    const match = pair('swarm-of-rats', 'guard');
    rule(match, 'a', 'grantTempHp', { amount: 5 });
    expect(fields(match, 'a').tempHp).toBe(0);
  });
});

describe('Parry', () => {
  it('adds 2 to a Noble\'s AC against a melee hit, and misses with it', () => {
    const match = pair('guard', 'noble', [13, 3]);
    act(match, 'a', 'attack', { weapon: 'spear', target: 'b' });
    act(match, 'b', 'parry');
    expect([full(match, 'b') - hp(match, 'b'), fields(match, 'b').reaction]).toEqual([0, 0]);
  });
});

describe('Shape-Shift', () => {
  const alone = (from: string) => battle([{ id: 'a', from, at: [3, 4] }, { id: 'b', from: 'guard', at: [4, 4] }]);
  const shape = (match: Match, path: string) => value(match, 'a', path);

  it('turns an Imp into a rat with a Speed of 20 and no Fly Speed, keeping its statistics', () => {
    const match = alone('imp');
    const before = [hp(match, 'a'), shape(match, 'armorClass')];
    act(match, 'a', 'monsterShift', { into: 'imp-rat' });
    expect([shape(match, 'curSpeed'), shape(match, 'curFly'), shape(match, 'curSize'), fields(match, 'a').action]).toEqual([20, 0, 'tiny', 0]);
    expect([hp(match, 'a'), shape(match, 'armorClass')]).toEqual(before);
  });

  it('keeps the form while Stunned', () => {
    const match = alone('imp');
    act(match, 'a', 'monsterShift', { into: 'imp-raven' });
    rule(match, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect(shape(match, 'curFly')).toBe(60);
  });

  it('returns an Imp to its true form', () => {
    const match = alone('imp');
    act(match, 'a', 'monsterShift', { into: 'imp-spider' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'monsterRevert');
    expect([shape(match, 'curFly'), shape(match, 'curClimb')]).toEqual([40, 0]);
  });

  it('gives a Werewolf its Bite only as a wolf or a hybrid, and its Longbow only as a humanoid or a hybrid', () => {
    const match = alone('werewolf');
    const attacks = () => (match.advance(), [...new Set(match.request().options.filter((o) => o.intent === 'useAttack').map((o) => o.params.attack))].sort());
    expect(attacks()).toEqual(['werewolf-longbow', 'werewolf-scratch']);
    act(match, 'a', 'monsterShift', { into: 'werewolf-wolf' });
    expect([attacks(), shape(match, 'curSpeed'), fields(match, 'a').bonus]).toEqual([['werewolf-bite', 'werewolf-scratch'], 40, 0]);
  });

  it('keeps what it carries in its new form', () => {
    const match = battle([{ id: 'a', from: 'werewolf' }], { entities: [{ id: 'coin', kind: 'item', fields: { name: 'coin' } }], links: [{ rel: 'holds', from: 'a', to: 'coin' }] });
    act(match, 'a', 'monsterShift', { into: 'werewolf-hybrid' });
    expect([shape(match, 'curSize'), value(match, 'a', 'holds.map(i, i.id)')]).toEqual(['large', ['coin']]);
  });
});

describe('the actions a stat block has beside its attacks', () => {
  const breathe = (match: Match, deed: string) => {
    const option = (rollSaves(match), match.request().options.find((o) => o.intent === 'monsterBreathe' && o.params.deed === deed && o.params.mark === 'b'))!;
    act(match, 'a', 'monsterBreathe', option.params as Record<string, unknown>);
  };
  const glare = (rolls: number[]) => {
    const match = pair('mummy', 'guard', rolls);
    act(match, 'a', 'monsterTarget', { deed: 'mummy-glare', target: 'b' });
    return match;
  };

  it("frightens with a Mummy's Dreadful Glare, which its Multiattack makes beside two Rotting Fists", () => {
    const match = glare([1]);
    expect(has(match, 'b')).toContain('frightened');
    expect([offered(match, 'monsterTarget'), offered(match, 'useAttack') > 0]).toEqual([0, true]);
  });

  it('spares for a day who saves against the Glare', () => {
    const match = glare([20]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'monsterTarget', { deed: 'mummy-glare', target: 'b' });
    expect([has(match, 'b').includes('frightened'), d20Saves(match)]).toEqual([false, 1]);
  });

  it("puts a creature to sleep with a Brass Dragon's Sleep Breath on the second failed save", () => {
    const match = pair('brass-dragon-wyrmling', 'guard', [1, 1]);
    breathe(match, 'brass-sleep-breath');
    expect([has(match, 'b').includes('incapacitated'), has(match, 'b').includes('unconscious')]).toEqual([true, false]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(has(match, 'b')).toContain('unconscious');
    hurt(match, 'b', 1);
    expect(has(match, 'b')).not.toContain('unconscious');
  });

  it('ends the Incapacitated condition of the Sleep Breath on a repeated save', () => {
    const match = pair('brass-dragon-wyrmling', 'guard', [1, 20]);
    breathe(match, 'brass-sleep-breath');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([has(match, 'b').includes('incapacitated'), has(match, 'b').includes('unconscious')]).toEqual([false, false]);
  });

  it('lets a creature beside the sleeper wake it with an action', () => {
    const match = battle([{ id: 'a', from: 'brass-dragon-wyrmling', at: [3, 4] }, { id: 'b', from: 'guard', at: [4, 4] }, { id: 'c', from: 'guard', side: 'b', at: [4, 5] }], { rolls: [1, 1] });
    breathe(match, 'brass-sleep-breath');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'c', 'monsterRouse', { target: 'b' });
    expect(has(match, 'b')).not.toContain('unconscious');
  });

  it("slows with a Copper Dragon's Slowing Breath until the target's next turn ends", () => {
    const match = pair('copper-dragon-wyrmling', 'guard', [1]);
    breathe(match, 'copper-slowing-breath');
    expect([value(match, 'b', 'speedNow'), fields(match, 'b').reaction, value(match, 'b', 'effects.exists(e, e.eitherAct)')]).toEqual([15, 0, true]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect([value(match, 'b', 'speedNow'), fields(match, 'b').reaction]).toEqual([30, 1]);
  });

  it("saps Strength and damage with a Gold Dragon's Weakening Breath, once on a creature at a time", () => {
    const match = pair('gold-dragon-wyrmling', 'guard', [1, 15, 15, 2, 3]);
    breathe(match, 'gold-weakening-breath');
    expect(value(match, 'b', 'effects.filter(e, e.strengthSapped).size()')).toBe(1);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { weapon: 'spear', target: 'a' });
    expect(match.log.filter((e) => e.t === 'roll' && (e as { d: number }).d === 4).length).toBe(1);
    expect(match.log.filter((e) => e.t === 'roll' && (e as { d: number }).d === 20).length).toBeGreaterThanOrEqual(3);
  });

  it("burns a Cone with a Gold Dragon's Fire Breath, half on a success, and spends it until it recharges", () => {
    const match = pair('gold-dragon-wyrmling', 'guard', [20, 1, 1, 1, 1, 1]);
    breathe(match, 'gold-fire-breath');
    expect(full(match, 'b') - hp(match, 'b')).toBe(2);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    const deeds = (rollSaves(match), match.request().options.filter((o) => o.intent === 'monsterBreathe').map((o) => o.params.deed));
    expect([...new Set(deeds)]).toEqual(['gold-weakening-breath']);
  });
});

describe('what an action of a stat block asks of its target', () => {
  const breathe = (match: Match, deed: string) => {
    const option = (rollSaves(match), match.request().options.find((o) => o.intent === 'monsterBreathe' && o.params.deed === deed && o.params.mark === 'b'))!;
    act(match, 'a', 'monsterBreathe', option.params as Record<string, unknown>);
  };
  const around = (match: Match) => {
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
  };

  it('turns to stone who fails the repeat of a Gorgon\'s Petrifying Breath', () => {
    const match = battle([{ id: 'a', from: 'gorgon', at: [3, 4] }, { id: 'b', from: 'guard', at: [6, 4] }], { rolls: [1, 1] });
    breathe(match, 'gorgon-petrifying-breath');
    expect(has(match, 'b')).toContain('restrained');
    around(match);
    expect([has(match, 'b').includes('petrified'), has(match, 'b').includes('restrained')]).toEqual([true, false]);
  });

  it('passes over a creature still under the breath', () => {
    const match = pair('gold-dragon-wyrmling', 'guard', [1, 1, 6]);
    breathe(match, 'gold-weakening-breath');
    around(match);
    breathe(match, 'gold-weakening-breath');
    expect(value(match, 'b', 'effects.filter(e, e.strengthSapped).size()')).toBe(1);
  });

  it('lets a creature shake off the Weakening Breath after a minute', () => {
    const match = pair('gold-dragon-wyrmling', 'guard', [1]);
    breathe(match, 'gold-weakening-breath');
    rule(match, 'b', 'advanceTime', { seconds: 60 });
    expect(value(match, 'b', 'effects.filter(e, e.strengthSapped).size()')).toBe(0);
  });

  it('gives a Gorgon its Trample only against a Prone creature', () => {
    const match = battle([{ id: 'a', from: 'gorgon', at: [3, 4] }, { id: 'b', from: 'guard', at: [5, 4] }], { rolls: [1, 3, 3] });
    expect(offered(match, 'monsterTarget')).toBe(0);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'dropProne');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'monsterTarget', { deed: 'gorgon-trample', target: 'b' });
    expect([full(match, 'b') - hp(match, 'b'), fields(match, 'a').bonus]).toEqual([11, 0]);
  });

  it("frightens those who see a Ghost's Horrific Visage, and spares the Undead", () => {
    const match = pair('ghost', 'guard', [1, 1, 2]);
    breathe(match, 'ghost-visage');
    expect([has(match, 'b').includes('frightened'), full(match, 'b') - hp(match, 'b')]).toEqual([true, 6]);
    const dead = pair('ghost', 'skeleton', []);
    breathe(dead, 'ghost-visage');
    expect([has(dead, 'b').includes('frightened'), d20Saves(dead)]).toEqual([false, 0]);
  });

  it("leaves a creature that can't see a Ghost out of its Horrific Visage", () => {
    const match = pair('ghost', 'guard', []);
    rule(match, 'b', 'inflict', { condition: 'blinded', by: '', lasts: 0 });
    breathe(match, 'ghost-visage');
    expect([has(match, 'b').includes('frightened'), d20Saves(match)]).toEqual([false, 0]);
  });

  it.each([['guard', 0, 0], ['troll', 82, 94]])("gives a Sea Hag's Death Glare a Frightened %s, and drops one of 20 Hit Points or fewer", (who, left) => {
    const match = battle([{ id: 'a', from: 'sea-hag', at: [3, 4] }, { id: 'b', from: who as string, at: [6, 4] }], { rolls: [1, 4, 4, 4] });
    act(match, 'a', 'endTurn');
    rule(match, 'b', 'inflict', { condition: 'frightened', by: 'a', lasts: 0 });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'monsterTarget', { deed: 'hag-death-glare', target: 'b' });
    expect(hp(match, 'b')).toBe(left);
  });

  it("pulls a creature toward a Merrow with its Harpoon", () => {
    const match = battle([{ id: 'a', from: 'merrow', at: [3, 4] }, { id: 'b', from: 'guard', at: [8, 4] }], { rolls: [19, 1, 1] });
    act(match, 'a', 'useAttack', { attack: 'merrow-harpoon', target: 'b' });
    expect(fields(match, 'b').pos).toEqual({ x: 5, y: 4, z: 0 });
  });
});

describe("a stat block's spellcasting", () => {
  const mage = (who = 'guard', rolls: number[] = []) => battle([{ id: 'a', from: 'mage', at: [3, 4] }, { id: 'b', from: who, at: [12, 4] }], { rolls, space: { width: 30, height: 9, levels: 5 } });
  const levels = (match: Match, spell: string) =>
    (rollSaves(match), [...new Set(match.request().options.filter((o) => o.params.spell === spell).map((o) => o.params.slot ?? o.params.level))]);
  const spells = (match: Match) => (rollSaves(match), [...new Set(match.request().options.map((o) => o.params.spell).filter(Boolean))]);

  it('casts each spell at its own level, and at the listed one where it has a level version', () => {
    const match = mage();
    expect([levels(match, 'invisibility'), levels(match, 'fireball')]).toEqual([[2], [4]]);
  });

  it('casts an At Will spell any number of times, and keeps count of each N/Day Each spell apart', () => {
    const match = mage();
    rule(match, 'a', 'hurt', { amount: 0, damageType: 'force' });
    const uses = (spell: string) => (fields(match, 'a').usesSpent as Record<string, number>)[spell] ?? 0;
    expect([spells(match).includes('light'), spells(match).includes('fireball'), uses('fireball'), uses('invisibility')]).toEqual([true, true, 0, 0]);
  });

  const take = (match: Match, spell: string) => {
    const option = (rollSaves(match), match.request().options.find((o) => o.params.spell === spell)!);
    act(match, 'a', option.intent, option.params as Record<string, unknown>);
  };
  const turn = (match: Match) => {
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
  };

  it('spends each N/Day Each spell on its own, and an At Will spell never', () => {
    const match = mage();
    take(match, 'light');
    turn(match);
    take(match, 'fireball');
    turn(match);
    take(match, 'fireball');
    turn(match);
    expect([spells(match).includes('light'), spells(match).includes('fireball'), spells(match).includes('invisibility')]).toEqual([true, false, true]);
  });

  it('needs no Material component, and casts no spell with a Verbal one while silenced', () => {
    const match = mage();
    expect([value(match, 'a', 'wields.size()'), spells(match).includes('fireball')]).toEqual([0, true]);
    const hushed = mage();
    rule(hushed, 'a', 'inflict', { condition: 'silenced', by: '', lasts: 0 });
    turn(hushed);
    expect([spells(hushed).includes('fireball'), spells(hushed).includes('invisibility')]).toEqual([false, false]);
  });

  it('casts Shield with a reaction, on the spell’s own trigger', () => {
    const match = battle([{ id: 'b', from: 'guard', at: [3, 4] }, { id: 'a', from: 'mage', at: [4, 4] }], { rolls: [15, 1] });
    act(match, 'b', 'attack', { weapon: 'spear', target: 'a' });
    expect(match.request().options.map((o) => o.params.spell)).toContain('shield');
  });

  it("casts an Imp's Invisibility on itself alone, as its stat block restricts it", () => {
    const match = pair('imp', 'guard');
    const targets = (rollSaves(match), match.request().options.filter((o) => o.params.spell === 'imp-invisibility'));
    expect([targets.length > 0, targets.some((o) => JSON.stringify(o.params).includes('"b"'))]).toEqual([true, false]);
  });
});

describe('what any creature can do, and a monster does too', () => {
  it('makes either of the two routines of a Medusa’s Multiattack, and not both', () => {
    const match = pair('medusa', 'guard', [1]);
    act(match, 'a', 'useAttack', { attack: 'medusa-ray', target: 'b' });
    expect((rollSaves(match), [...new Set(match.request().options.filter((o) => o.intent === 'useAttack').map((o) => o.params.attack))])).toEqual(['medusa-ray']);
  });

  it('brings back a thrown weapon after a miss as after a hit, and needs no ammunition', () => {
    const match = battle([{ id: 'a', from: 'ice-devil', at: [3, 4] }, { id: 'b', from: 'guard', at: [12, 4] }], { rolls: [1, 1, 1, 1], space: { width: 20, height: 9, levels: 5 } });
    act(match, 'a', 'useAttack', { attack: 'ice-spear', target: 'b' });
    act(match, 'a', 'useAttack', { attack: 'ice-spear', target: 'b' });
    expect([signals(match, 'attack.rolled').length, hp(match, 'b'), value(match, 'a', 'wields.size()')]).toEqual([2, 11, 0]);
  });
});

const turn = (match: Match, ...seats: string[]) => { for (const seat of seats) act(match, seat, 'endTurn'); };
const beside = (a: string, b: string, rolls: number[] = [], gap = 1) =>
  battle([{ id: 'a', from: a, at: [3, 4] }, { id: 'b', from: b, at: [3 + gap, 4] }], { rolls, space: { width: 30, height: 9, levels: 5 } });
const lost = (match: Match, id: string) => full(match, id) - hp(match, id);

describe('a Legendary Action that calls for a save', () => {
  const legend = (dragon: string, action: string, deed: string, rolls: number[]) => {
    const match = battle([{ id: 'b', from: 'guard', at: [3, 4] }, { id: 'a', from: dragon, at: [8, 4] }, { id: 'c', from: 'guard', at: [20, 1], side: 'b' }], { rolls, initiative: [20, 1, 10], space: { width: 30, height: 9, levels: 5 } });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'legendaryAct', { action });
    act(match, 'a', 'monsterTarget', { deed, target: 'b' });
    return match;
  };

  it("makes a White Dragon's Freezing Burst stop a creature", () => {
    const match = legend('adult-white-dragon', 'white-burst', 'white-freeze', [1, 1, 1]);
    expect([(value(match, 'b', 'speedNow') as number) <= 0, lost(match, 'b')]).toEqual([true, 2]);
  });

  it("takes 2 from the AC of one a Green Dragon's Noxious Miasma catches", () => {
    const match = legend('adult-green-dragon', 'green-noxious', 'green-miasma', [1, 1, 1]);
    expect(value(match, 'b', 'armorClass')).toBe(14);
  });

  it('gives a level of Exhaustion with a Sphinx of Lore\'s Weight of Years', () => {
    const match = legend('sphinx-of-lore', 'lore-weight', 'lore-years', [1]);
    expect(fields(match, 'b').exhaustion).toBe(1);
  });

  it("sends a creature away until a Gold Dragon's next turn", () => {
    const match = legend('adult-gold-dragon', 'gold-banishment', 'gold-banish', [1, 1, 1, 1]);
    expect([fields(match, 'b').plane, has(match, 'b').includes('incapacitated')]).toEqual(['away', true]);
    act(match, 'c', 'endTurn');
    act(match, 'a', 'holdReaction');
    match.advance();
    expect([fields(match, 'b').plane, has(match, 'b').includes('incapacitated')]).toEqual(['material', false]);
  });

  it('brings back whom a Gold Dragon sent away when the dragon dies', () => {
    const match = legend('adult-gold-dragon', 'gold-banishment', 'gold-banish', [1, 1, 1, 1]);
    hurt(match, 'a', 1000);
    expect([fields(match, 'a').dead, fields(match, 'b').plane, has(match, 'b').includes('incapacitated')]).toEqual([true, 'material', false]);
  });

  it('has more uses in its lair', () => {
    const match = battle([{ id: 'b', from: 'guard', at: [3, 4] }, { id: 'a', from: 'adult-white-dragon', at: [8, 4], fields: { inLair: true, legendsUsed: 3 } }], { space: { width: 30, height: 9, levels: 5 } });
    act(match, 'b', 'endTurn');
    expect(offered(match, 'legendaryAct')).toBeGreaterThan(0);
  });
});

describe("a Sphinx's roar", () => {
  it('reaches its enemies alone', () => {
    const match = battle([{ id: 'a', from: 'sphinx-of-lore', at: [3, 4], side: 'x' }, { id: 'b', from: 'guard', at: [5, 4], side: 'x' }, { id: 'c', from: 'guard', at: [6, 4] }], { rolls: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] });
    act(match, 'a', 'monsterBurst', { deed: 'lore-roar' });
    expect([lost(match, 'b'), lost(match, 'c')]).toEqual([0, 10]);
  });
});

describe('what an attack asks of its target', () => {
  it("gives a Sahuagin Advantage only against a creature that isn't whole", () => {
    const whole = beside('sahuagin-warrior', 'guard', [10, 2]);
    act(whole, 'a', 'useAttack', { attack: 'sahuagin-claw', target: 'b' });
    expect(signals(whole, 'attack.rolled')[0]).toMatchObject({ edge: 0 });
    const hurtOne = beside('sahuagin-warrior', 'guard', [10, 11, 2]);
    hurt(hurtOne, 'b', 1);
    act(hurtOne, 'a', 'useAttack', { attack: 'sahuagin-claw', target: 'b' });
    expect(signals(hurtOne, 'attack.rolled')[0]).toMatchObject({ edge: 1 });
  });

  it('kills with a Mummy\'s Rotting Fist who it leaves at 0, and curses who it does not', () => {
    const felled = beside('mummy', 'patrol-guard', [19, 10, 6, 6, 6]);
    act(felled, 'a', 'useAttack', { attack: 'mummy-fist', target: 'b' });
    act(felled, 'a', 'finishOff');
    felled.advance();
    expect(fields(felled, 'b').dead).toBe(true);
    const cursed = beside('mummy', 'troll', [19, 1, 1, 1, 1]);
    act(cursed, 'a', 'useAttack', { attack: 'mummy-fist', target: 'b' });
    expect([value(cursed, 'b', 'noRestRecovery'), value(cursed, 'b', 'unhealable') as number > 0]).toEqual([true, true]);
  });
});

describe('a Vampire Spawn', () => {
  it('bites only a creature it holds, lowers its maximum and regains as much', () => {
    const match = beside('vampire-spawn', 'troll', [1, 2, 2, 2, 2]);
    rule(match, 'b', 'inflict', { condition: 'restrained', by: '', lasts: 0 });
    hurt(match, 'a', 30);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    const before = hp(match, 'a');
    act(match, 'a', 'monsterTarget', { deed: 'spawn-bite', target: 'b' });
    expect([fields(match, 'b').hpDrain, hp(match, 'a') - before]).toEqual([6, 6]);
  });

  it('takes 20 Radiant damage as its turn starts in sunlight', () => {
    const rows = { legend: { s: { sunlit: true } }, rows: [Array(5).fill('s'.repeat(10))], levels: 1 };
    const match = battle([{ id: 'a', from: 'vampire-spawn', at: [1, 2] }, { id: 'b', from: 'guard', at: [6, 2] }], { space: rows, initiative: [20, 20, 1] });
    expect(lost(match, 'a')).toBe(20);
  });

  it('Dashes as a Bonus Action', () => {
    const match = beside('vampire-spawn', 'guard');
    act(match, 'a', 'monsterQuick', { deed: 'dash' });
    expect([fields(match, 'a').bonus, fields(match, 'a').movement]).toEqual([0, 60]);
  });
});

describe('a grapple that does more', () => {
  it("restrains in a Giant Crocodile's Bite, and keeps its Tail off who it holds", () => {
    const match = beside('giant-crocodile', 'troll', [15, 1, 1, 1, 15], 3);
    act(match, 'a', 'useAttack', { attack: 'croc-bite', target: 'b' });
    expect([has(match, 'b').includes('grappled'), has(match, 'b').includes('restrained')]).toEqual([true, true]);
    const before = hp(match, 'b');
    act(match, 'a', 'useAttack', { attack: 'croc-tail', target: 'b' });
    expect(hp(match, 'b')).toBe(before);
  });

  it('grabs nobody once it is dead, though its turn goes on', () => {
    const strike = beside('giant-crocodile', 'troll', [20, ...Array(20).fill(1)], 3);
    hurt(strike, 'a', 1000);
    act(strike, 'a', 'useAttack', { attack: 'croc-bite', target: 'b' });
    const aura = beside('behir', 'troll', Array(20).fill(1), 3);
    hurt(aura, 'a', 1000);
    act(aura, 'a', 'monsterTarget', { deed: 'behir-constrict', target: 'b' });
    expect([has(strike, 'b'), has(aura, 'b')]).toEqual([[], []]);
  });
  it("lets go of a Giant Crocodile's Restraint the moment its grapple is broken", () => {
    const match = beside('giant-crocodile', 'troll', [15, 1, 1, 1, 20], 3);
    act(match, 'a', 'useAttack', { attack: 'croc-bite', target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'breakGrapple', { grappler: 'a', skill: 'athletics' });
    expect([has(match, 'b').includes('grappled'), has(match, 'b').includes('restrained')]).toEqual([false, false]);
  });

  it('gags, restrains, drowns and crushes in a Water Elemental, until one beside it pulls the creature out', () => {
    const match = battle([{ id: 'a', from: 'water-elemental', at: [3, 4] }, { id: 'b', from: 'guard', at: [3, 4] }, { id: 'c', from: 'guard', at: [5, 4], side: 'b' }],
      { rolls: [1, 1, 1, 1, 20] });
    act(match, 'a', 'monsterBurst', { deed: 'water-whelm' });
    expect([has(match, 'b').includes('restrained'), fields(match, 'b').choking]).toEqual([true, true]);
    const before = hp(match, 'b');
    turn(match, 'a', 'b');
    act(match, 'c', 'monsterPry', { target: 'b' });
    expect([has(match, 'b').includes('grappled'), has(match, 'b').includes('restrained'), fields(match, 'b').choking, before >= hp(match, 'b')]).toEqual([false, false, false, true]);
  });

  it("lets an Invisible Stalker's Vortex take a creature's voice and hurt it as the stalker's turns start", () => {
    const match = battle([{ id: 'a', from: 'invisible-stalker', at: [3, 4] }, { id: 'b', from: 'guard', at: [3, 4] }], { initiative: [20, 20, 1], rolls: [1, 1, 3, 3] });
    act(match, 'a', 'monsterTarget', { deed: 'stalker-vortex', target: 'b' });
    expect(has(match, 'b')).toContain('silenced');
    const before = hp(match, 'b');
    turn(match, 'a', 'b');
    expect(before - hp(match, 'b')).toBe(6);
  });

  it('takes no hold of one that its blow sends down a cliff, out of its reach', () => {
    const cliff = { legend: { c: { terrain: 'rock', levels: 4 }, f: {} }, rows: [Array(5).fill('ccccffffff')], levels: 8 };
    const match = battle([{ id: 'a', from: 'bugbear-warrior', at: [3, 2, 4] }, { id: 'b', from: 'guard', at: [4, 2, 3], fields: { fallsAtZero: true, spiderClimb: true, hold: 'climbing', hp: 1 } }], { space: cliff, initiative: [20, 1], rolls: [19, 1, 1] });
    act(match, 'a', 'useAttack', { attack: 'bugbear-grab', target: 'b' });
    act(match, 'a', 'finishOff');
    expect([hp(match, 'b'), fields(match, 'b').pos.z]).toEqual([0, 0]);
    expect(value(match, 'b', "effects.exists(e, e.condition == 'grappled')")).toBe(false);
  });

  it('costs a Bugbear no extra movement to drag who it holds, and gives its Hammer Advantage', () => {
    const match = beside('bugbear-warrior', 'guard', [15, 1, 1, 10, 11, 1]);
    act(match, 'a', 'useAttack', { attack: 'bugbear-grab', target: 'b' });
    expect(value(match, 'a', 'haulsFreely')).toBe(true);
    turn(match, 'a', 'b');
    act(match, 'a', 'move', { mode: 'walk', to: { x: 2, y: 4, z: 0 } });
    act(match, 'b', 'holdReaction');
    expect([fields(match, 'a').movement, fields(match, 'b').pos]).toEqual([25, { x: 3, y: 4, z: 0 }]);
    act(match, 'a', 'useAttack', { attack: 'bugbear-hammer', target: 'b' });
    expect(signals(match, 'attack.rolled').at(-1)).toMatchObject({ edge: 1 });
  });
});

describe('a Darkmantle', () => {
  const stuck = (rolls: number[]) => {
    const match = beside('darkmantle', 'guard', rolls);
    act(match, 'a', 'useAttack', { attack: 'darkmantle-crush', target: 'b' });
    return match;
  };

  it('attaches on a hit, stops, and moves with its target', () => {
    const match = stuck([15, 2]);
    expect([fields(match, 'a').attachedTo, (value(match, 'a', 'speedNow') as number) <= 0, has(match, 'b').includes('blinded')]).toEqual(['b', true, false]);
    turn(match, 'a');
    act(match, 'b', 'move', { mode: 'walk', to: { x: 5, y: 4, z: 0 } });
    expect(fields(match, 'a').pos).toEqual({ x: 5, y: 4, z: 0 });
  });

  it('comes off by its own movement', () => {
    const match = stuck([15, 2]);
    turn(match, 'a', 'b');
    act(match, 'a', 'monsterDetach');
    expect(fields(match, 'a').attachedTo).toBe('');
  });

  it('is pulled off with an Athletics check, by the one it is on', () => {
    const match = stuck([15, 2, 20]);
    turn(match, 'a');
    act(match, 'b', 'monsterPry', { target: 'a' });
    expect(fields(match, 'a').attachedTo).toBe('');
  });

  it('fills its Emanation with magical darkness for as long as it concentrates', () => {
    const match = beside('darkmantle', 'guard', [], 6);
    const option = (rollSaves(match), match.request().options.find((o) => o.params.spell === 'darkmantle-darkness'))!;
    act(match, 'a', option.intent, option.params as Record<string, unknown>);
    expect(value(match, 'a', 'concentrating')).toBe(true);
  });
});

describe('a swallow that comes back up', () => {
  it('takes a Bonus Action of a Behir, which brings up who deals it 30 damage in a turn and fails its save', () => {
    const match = beside('behir', 'earth-elemental', Array(20).fill(1), 3);
    act(match, 'a', 'monsterTarget', { deed: 'behir-constrict', target: 'b' });
    turn(match, 'a', 'b');
    act(match, 'a', 'monsterSwallow', { target: 'b' });
    turn(match, 'a');
    expect([fields(match, 'b').swallowedBy, fields(match, 'a').bonus]).toEqual(['a', 0]);
    // 40 damage from inside in one turn, then a failed Constitution save of 14.
    hurt(match, 'a', 40);
    turn(match, 'b');
    expect([fields(match, 'b').swallowedBy, has(match, 'b').includes('prone'), fields(match, 'a').taken]).toEqual(['', true, 0]);
  });
});

describe('leaps, lions, and a hyena', () => {
  it('jumps 30 feet for 10 of movement, as a Lamia does', () => {
    const match = beside('lamia', 'guard', [], 10);
    act(match, 'a', 'monsterLeap');
    act(match, 'a', 'jump', { to: { x: 9, y: 4, z: 0 } });
    expect([fields(match, 'a').movement, fields(match, 'a').bonus]).toEqual([30, 0]);
  });

  it.each([['giant-frog', 20, 20], ['giant-toad', 20, 20], ['lion', 25, 8]])('gives a %s its Long Jump', (who, run, standing) => {
    const match = beside(who, 'guard', [], 10);
    expect([value(match, 'a', 'longJump'), value(match, 'a', 'longStanding')]).toEqual([run, standing]);
  });

  it('lets a Giant Hyena run on and bite again after it hurts a Bloodied creature, once a day', () => {
    const match = beside('giant-hyena', 'troll', [15, 1, 1, 15, 1, 1], 2);
    hurt(match, 'b', 60);
    expect(offered(match, 'monsterRampage')).toBe(0);
    act(match, 'a', 'useAttack', { attack: 'hyena-bite', target: 'b' });
    act(match, 'a', 'monsterRampage', { target: 'b' });
    act(match, 'a', 'endReadied');
    act(match, 'a', 'useAttack', { attack: 'hyena-bite', target: 'b' });
    expect([signals(match, 'attack.rolled').length, offered(match, 'monsterRampage')]).toEqual([2, 0]);
  });
});

describe('breath, stone and siege', () => {
  it('holds a Giant Crocodile\'s breath for an hour', () => {
    expect(value(beside('giant-crocodile', 'guard'), 'a', 'breathSeconds')).toBe(3600);
  });

  it.each(['sea-hag', 'giant-frog', 'adult-black-dragon'])('lets a %s breathe under water, as it does above', (who) => {
    const match = beside(who, 'guard', [], 5);
    rule(match, 'a', 'submerge', {});
    expect([value(match, 'a', 'breathesWater'), fields(match, 'a').breathLeft]).toEqual([true, -1]);
  });

  it.each([['imp', true], ['bearded-devil', true], ['ghast', false]])('lets a %s see through magical Darkness: %s', (who, sees) => {
    const rows = { legend: { f: {}, g: { gloom: true, light: 'dark' } }, rows: [['fffffffff', 'fffffffff', 'fffggffff', 'fffffffff']], levels: 1 };
    const match = battle([{ id: 'a', from: who, at: [1, 2] }, { id: 'b', from: 'guard', at: [4, 2] }], { space: rows });
    expect(readState(match.registry, match.scenario, { ...match.state, game: { ...match.state.game, glooms: 1 } },
      "all.creature.exists(a, a.id == 'a' && all.creature.exists(b, b.id == 'b' && sees(a, b)))")).toBe(sees);
  });

  it('makes an Octopus out of water hold its breath', () => {
    const match = beside('octopus', 'guard', [], 5);
    expect(fields(match, 'a').breathLeft).toBeGreaterThan(0);
  });

  it('hurts an incorporeal creature that ends its turn inside an object', () => {
    const rows = { legend: { f: {}, w: { terrain: 'rock' } }, rows: [['ffffffffff', 'ffffffffff', 'fwffffffff', 'ffffffffff', 'ffffffffff']], levels: 1 };
    const match = battle([{ id: 'a', from: 'ghost', at: [1, 2] }, { id: 'b', from: 'guard', at: [6, 2] }], { space: rows, rolls: [7] });
    turn(match, 'a');
    expect(lost(match, 'a')).toBeGreaterThan(0);
  });

  it("lets a Ghost cast Etherealness", () => {
    const match = beside('ghost', 'guard');
    expect((rollSaves(match), match.request().options.some((o) => o.params.spell === 'etherealness'))).toBe(true);
  });

  it("doubles a Treant's damage to an object", () => {
    expect(value(beside('treant', 'guard'), 'a', 'traits')).toContain('siege');
  });

  it("burns a creature whose space a Fire Elemental enters, once a turn", () => {
    const match = beside('fire-elemental', 'troll', [4, 2], 2);
    act(match, 'a', 'move', { mode: 'walk', to: { x: 4, y: 4, z: 0 } });
    act(match, 'a', 'move', { mode: 'walk', to: { x: 5, y: 4, z: 0 } });
    expect([value(match, 'b', 'burning'), signals(match, 'hp.damage').length <= 1]).toEqual([true, true]);
  });
});

describe('corrosion', () => {
  it("takes 1 from a weapon that hurts a Gray Ooze", () => {
    const match = beside('guard', 'gray-ooze', [15, 1, 15, 1]);
    act(match, 'a', 'attack', { weapon: 'spear', target: 'b' });
    expect(fields(match, 'a').corroded).toEqual({ spear: 1 });
  });

  it("takes 1 from the AC of armor a Gray Ooze's Pseudopod hits", () => {
    const match = battle([{ id: 'a', from: 'gray-ooze', at: [3, 4] }, { id: 'b', from: 'guard', at: [4, 4] }],
      { rolls: [19, 1, 1], entities: [{ from: 'chain-shirt' }], links: [{ rel: 'dons', from: 'b', to: 'chain-shirt' }] });
    const before = value(match, 'b', 'armorClass') as number;
    act(match, 'a', 'useAttack', { attack: 'gray-pseudopod', target: 'b' });
    expect(before - (value(match, 'b', 'armorClass') as number)).toBe(1);
  });
});

describe('attunement', () => {
  it('lets a monster given a magic item attune to it', () => {
    const match = battle([{ id: 'a', from: 'mage', at: [3, 4], fields: { attuned: ['ring-of-protection'] } }, { id: 'b', from: 'guard', at: [8, 4] }],
      { entities: [{ id: 'ring-of-protection', from: 'ring-of-protection', fields: {} }], links: [{ rel: 'holds', from: 'a', to: 'ring-of-protection' }] });
    expect(value(match, 'a', 'armorClass')).toBe(16);
  });
});

describe('what else these parts do', () => {
  it("takes a d6 from the checks and attacks of one a Copper Dragon's Giggling Magic catches", () => {
    const match = battle([{ id: 'b', from: 'troll', at: [3, 4] }, { id: 'a', from: 'adult-copper-dragon', at: [8, 4] }, { id: 'c', from: 'guard', at: [20, 1], side: 'b' }],
      { rolls: [2, 1, 1, 1, 1, 1, 1, 1], initiative: [20, 1, 10], space: { width: 30, height: 9, levels: 5 } });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'legendaryAct', { action: 'copper-laughter' });
    act(match, 'a', 'monsterTarget', { deed: 'copper-giggle', target: 'b' });
    expect(value(match, 'b', 'effects.map(e, e.testsLess)')).toEqual([6]);
  });

  it("doubles the damage a Treant deals an object", () => {
    const struck = (who: string) => {
      const match = battle([{ id: 'a', from: who, at: [3, 4] }, { id: 'b', from: 'guard', at: [12, 4] }],
        { rolls: [19, 19, 2, 2, 2], entities: [{ id: 'crate', kind: 'thing', fields: { name: 'Crate', material: 'wood', size: 'large' } }], links: who === 'treant' ? [{ rel: 'wields', from: 'a', to: 'spear' }] : [] });
      const before = () => readState(match.registry, match.scenario, match.state, 'all.thing.first().hp') as number;
      rule(match, 'a', 'attackThing', { thing: 'crate', amount: 1, damageType: 'bludgeoning' });
      const whole = before() as number;
      rule(match, 'a', 'strikeThing', { weapon: 'spear', thing: 'crate' });
      return whole - before();
    };
    expect(struck('treant')).toBeGreaterThan(struck('guard'));
  });

  it('destroys the ammunition that hurts a Gray Ooze, so none of it is recovered', () => {
    const spent = (target: string) => {
      const match = beside('scout', target, [15, 2], 6);
      act(match, 'a', 'attack', { weapon: 'longbow', target: 'b' });
      return (fields(match, 'a').ammoSpent as Record<string, number>).arrow;
    };
    expect([spent('gray-ooze'), spent('guard')]).toEqual([0, 1]);
  });
});

describe('the speeds, immunities, senses and damage of each stat block', () => {
  const BLOCKS = readYaml('tests/fixtures/dnd-monsters/blocks.yaml') as Record<string, Record<string, any>>;

  it('has one for each creature with numbers', () => {
    expect(Object.keys(BLOCKS).sort()).toEqual(Object.keys(NUMBERS).sort());
  });

  it.each(Object.keys(BLOCKS))('are the published ones for the %s', (name) => {
    const published = BLOCKS[name];
    const match = battle([{ id: 'a', from: name }], { space: { width: 12, height: 12, levels: 5 } });
    const of = (id: string) => match.state.entities[id].fields as Record<string, any>;
    const block = of((of('a').statBlock as string[])[0]);
    const speeds = Object.fromEntries([['walk', block.speed], ...['burrow', 'climb', 'fly', 'swim'].filter((m) => block[m]).map((m) => [m, block[m]])]);
    expect([speeds, !!block.hover]).toEqual([published.speeds, published.hover ?? false]);
    for (const list of ['immune', 'resists', 'vulnerable', 'conditionImmunities']) expect([list, [...(block[list] ?? [])].sort()]).toEqual([list, published[list] ?? []]);
    const senses = Object.fromEntries(['blindsight', 'darkvision', 'tremorsense', 'truesight'].filter((s) => block[s]).map((s) => [s, block[s]]));
    expect(senses).toEqual(published.senses ?? {});
    for (const [attack, damage] of Object.entries(published.damage ?? {})) {
      const own = of(attack);
      const ability = own.ability ?? (own.ranged || (own.properties ?? []).includes('finesse') ? 'dex' : 'str');
      const dice = own.dice ?? 1;
      // An attack that rolls no die deals its fixed amount alone.
      const flat = (own.flat ?? 0) + (dice ? (value(match, 'a', `mod['${ability}']`) as number) : 0);
      const got = `${dice ? `${dice}d${own.die}` : ''}${flat ? (flat > 0 ? '+' : '') + flat : ''} ${own.damageType}${own.moreDice ? ` + ${own.moreDice}d${own.moreDie ?? 6} ${own.moreType}` : ''}`;
      expect([attack, got]).toEqual([attack, damage]);
    }
  });
});

describe('the stat blocks of the catalogue', () => {
  it('each have actions and Legendary Actions of their own, and no other block\'s', () => {
    const holders = new Map<string, string[]>();
    for (const [id, one] of readContent(registry, 'dnd-5e-2024').entries as unknown as Map<string, { kind: string; fields: Record<string, any> }>) if (one.kind === 'statBlock') for (const part of [...(one.fields.auras ?? []), ...(one.fields.legendary ?? [])]) holders.set(part, [...(holders.get(part) ?? []), id]);
    expect(holders.size).toBeGreaterThan(20);
    expect([...holders].filter(([, of]) => of.length > 1)).toEqual([]);
  });
});

describe('a Multiattack that names an action, and what an action may be aimed at', () => {
  it('lets a Vampire Spawn make two Claws and then Bite who it has caught, and offers no Bite before', () => {
    const match = battle([{ id: 'a', from: 'vampire-spawn', at: [3, 4] }, { id: 'b', from: 'troll', at: [4, 4] }, { id: 'c', from: 'guard', at: [3, 5] }], { rolls: [19, 1, 1, 19, 1, 1, 1, 1, 1, 1, 1], initiative: [20, 1, 1] });
    expect(offered(match, 'monsterTarget')).toBe(0);
    act(match, 'a', 'useAttack', { attack: 'spawn-claw', target: 'c' });
    expect(match.request().options.filter((o) => o.intent === 'monsterTarget').map((o) => o.params.target)).toEqual(['c']);
  });

  it('lets a Behir constrict and swallow in one turn, but not a Huge creature', () => {
    const match = battle([{ id: 'a', from: 'behir', at: [3, 4] }, { id: 'b', from: 'troll', at: [6, 4] }, { id: 'c', from: 'treant', at: [3, 1] }], { rolls: [1, 1, 1, 1, 1, 1, 1], initiative: [20, 1, 1] });
    expect(match.request().options.filter((o) => o.intent === 'monsterTarget').map((o) => o.params.target)).toEqual(['b']);
    act(match, 'a', 'monsterTarget', { deed: 'behir-constrict', target: 'b' });
    act(match, 'a', 'monsterSwallow', { target: 'b' });
    expect(fields(match, 'b').swallowedBy).toBe('a');
  });

  it('gives a Lion one Rend and its Roar, and not two Rends beside it', () => {
    const match = battle([{ id: 'a', from: 'lion', at: [3, 4] }, { id: 'b', from: 'troll', at: [5, 4] }], { rolls: [15, 1, 1], initiative: [20, 1] });
    act(match, 'a', 'useAttack', { attack: 'lion-rend', target: 'b' });
    act(match, 'a', 'monsterTarget', { deed: 'lion-roar', target: 'b' });
    expect(offered(match, 'useAttack')).toBe(0);
  });

  it('petrifies with a Medusa’s Gaze as a Bonus Action, on a second failure', () => {
    const match = battle([{ id: 'a', from: 'medusa', at: [3, 4] }, { id: 'b', from: 'guard', at: [6, 4] }], { rolls: [1, 1], initiative: [20, 1] });
    act(match, 'a', 'monsterBreathe', { deed: 'medusa-gaze', mark: 'b' });
    expect([has(match, 'b').includes('restrained'), fields(match, 'a').action, fields(match, 'a').bonus]).toEqual([true, 1, 0]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(has(match, 'b')).toContain('petrified');
  });
});

describe('what a breath and a day do', () => {
  it('rolls a breath’s damage once for all it takes in', () => {
    const match = battle([{ id: 'a', from: 'gold-dragon-wyrmling', at: [3, 4] }, { id: 'b', from: 'satyr', at: [5, 4] }, { id: 'c', from: 'satyr', at: [6, 4] }], { rolls: [1, 5, 5, 5, 5, 1, 9, 9, 9, 9], initiative: [20, 1, 1] });
    act(match, 'a', 'monsterBreathe', { deed: 'gold-fire-breath', mark: 'b' });
    expect(['b', 'c'].map((id) => full(match, id) - hp(match, id))).toEqual([20, 20]);
  });

  it('forgets a success against a Ghast’s Stench after 24 hours', () => {
    const match = pair('ghast', 'guard', [18]);
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', "effects.exists(e, e.provenTo == 'a/ghast-stench' && e.timeLeft > 86000)")).toBe(true);
  });

  it('burns a creature again on a later turn whose space a Fire Elemental enters', () => {
    const match = battle([{ id: 'a', from: 'fire-elemental', at: [1, 4] }, { id: 'b', from: 'troll', at: [4, 4] }], { rolls: Array(20).fill(1), initiative: [20, 1] });
    act(match, 'a', 'move', { to: { x: 2, y: 4, z: 0 } });
    act(match, 'a', 'move', { to: { x: 3, y: 4, z: 0 } });
    expect(fields(match, 'a').deedsDone).toEqual(['b/fire-form']);
    act(match, 'a', 'endTurn');
    expect(fields(match, 'a').deedsDone).toEqual([]);
  });
});

describe('out of a swallower, and what a part takes', () => {
  const swallowed = () => {
    const match = battle([{ id: 'a', from: 'behir', at: [3, 4] }, { id: 'b', from: 'troll', at: [6, 4] }], { rolls: Array(30).fill(1), initiative: [20, 1] });
    act(match, 'a', 'monsterTarget', { deed: 'behir-constrict', target: 'b' });
    act(match, 'a', 'monsterSwallow', { target: 'b' });
    return match;
  };

  it("brings its prey up beside the Behir, and not into its space", () => {
    const match = swallowed();
    turn(match, 'a');
    hurt(match, 'a', 40);
    turn(match, 'b');
    const at = (id: string) => fields(match, id).pos as { x: number; y: number };
    const [a, b] = [at('a'), at('b')];
    expect([fields(match, 'b').swallowedBy, b.x >= a.x && b.x < a.x + 3 && b.y >= a.y && b.y < a.y + 3]).toEqual(['', false]);
  });

  it('frees one that teleports out of it', () => {
    const match = battle([{ id: 'a', from: 'behir', at: [3, 4] }, { id: 'b', from: 'troll', at: [6, 4], fields: { castsAs: 17, noMaterial: true } }],
      { rolls: Array(30).fill(1), initiative: [20, 1], entities: used(['dimension-door']), links: [{ rel: 'knows', from: 'b', to: 'dimension-door' }] });
    act(match, 'a', 'monsterTarget', { deed: 'behir-constrict', target: 'b' });
    act(match, 'a', 'monsterSwallow', { target: 'b' });
    turn(match, 'a');
    cast(match, 'b', 'castDoor', { spell: 'dimension-door', via: '', to: { x: 14, y: 4, z: 0 } });
    if (offered(match, 'stopAiming') > 0) act(match, 'b', 'stopAiming');
    expect([fields(match, 'b').swallowedBy, fields(match, 'b').pos, has(match, 'b').includes('blinded')]).toEqual(['', { x: 14, y: 4, z: 0 }, false]);
  });

  const whelmed = (who: One[]) => {
    const match = battle([{ id: 'a', from: 'water-elemental', at: [3, 4] }, ...who], { rolls: Array(30).fill(1), initiative: [20, ...who.map(() => 1)] });
    act(match, 'a', 'monsterBurst', { deed: 'water-whelm' });
    return who.map((one) => has(match, one.id).includes('grappled'));
  };

  it('Whelms two Medium creatures and not a third, or one Large and no other, and never a Huge one', () => {
    expect(whelmed([{ id: 'b', from: 'guard', at: [3, 4] }, { id: 'c', from: 'guard', at: [4, 4] }, { id: 'd', from: 'guard', at: [3, 5] }])).toEqual([true, true, false]);
    expect(whelmed([{ id: 'b', from: 'ettin', at: [3, 4] }, { id: 'c', from: 'guard', at: [4, 5] }])).toEqual([true, false]);
    expect(whelmed([{ id: 'b', from: 'guard', at: [3, 4] }, { id: 'c', from: 'ettin', at: [3, 4] }])).toEqual([true, false]);
    expect(whelmed([{ id: 'b', from: 'treant', at: [3, 4] }])).toEqual([false]);
  });

  it('offers its Vortex on a Large creature in its space, and not on a Huge one', () => {
    const match = battle([{ id: 'a', from: 'invisible-stalker', at: [3, 4] }, { id: 'b', from: 'ettin', at: [3, 4] }, { id: 'c', from: 'treant', at: [4, 4] }, { id: 'd', from: 'guard', at: [5, 4] }], { initiative: [20, 1, 1, 1] });
    expect(match.request().options.filter((o) => o.intent === 'monsterTarget').map((o) => o.params.target)).toEqual(['b']);
  });

  it('attaches a Darkmantle to a Large creature, which it does not cover', () => {
    const match = battle([{ id: 'a', from: 'darkmantle', at: [3, 4] }, { id: 'b', from: 'ettin', at: [4, 4] }], { rolls: [15, 15, 1], initiative: [20, 1] });
    rule(match, 'b', 'inflict', { condition: 'prone', by: '', lasts: 0 });
    act(match, 'a', 'useAttack', { attack: 'darkmantle-crush', target: 'b' });
    expect([fields(match, 'a').attachedTo, signals(match, 'attack.rolled')[0].edge, has(match, 'b').includes('blinded')]).toEqual(['b', 1, false]);
  });

  it("casts a Priest Acolyte's Divine Aid as a Bonus Action, and keeps the action", () => {
    const match = beside('priest-acolyte', 'guard');
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'force' });
    act(match, 'a', 'cast', { spell: 'healing-word', target: 'a' });
    expect([fields(match, 'a').action, fields(match, 'a').bonus]).toEqual([1, 0]);
  });
});

describe('what reaches past the usual guards', () => {
  it('leaves magic armor whole when a Gray Ooze hits it', () => {
    const match = battle([{ id: 'a', from: 'gray-ooze', at: [3, 4] }, { id: 'b', from: 'guard', at: [4, 4] }], {
      rolls: [19, 1, 1], initiative: [20, 1],
      entities: [{ id: 'mail', kind: 'armor', fields: { name: 'mail', category: 'heavy', ac: 16, magical: true } }],
      links: [{ rel: 'dons', from: 'b', to: 'mail' }],
    });
    const before = value(match, 'b', 'armorClass');
    act(match, 'a', 'useAttack', { attack: 'gray-pseudopod', target: 'b' });
    expect([before, value(match, 'b', 'armorClass'), lost(match, 'b') > 0]).toEqual([before, before, true]);
  });

  it('gives an amorphous creature the run of a narrow opening', () => {
    for (const who of ['gray-ooze', 'water-elemental', 'invisible-stalker', 'fire-elemental']) {
      expect([who, value(beside(who, 'guard', [], 6), 'a', 'squeezesFreely')]).toEqual([who, true]);
    }
  });
});

describe('what stands before a breath', () => {
  const breathe = (more: One[] = [], fieldsOfB: Record<string, unknown> = {}, extra: Parameters<typeof battle>[1] = {}, rolls = [1, ...Array(12).fill(6)], mark = 'b') => {
    const match = battle([{ id: 'a', from: 'gold-dragon-wyrmling', at: [3, 4] }, { id: 'b', from: 'satyr', at: [5, 4], fields: fieldsOfB }, ...more], { rolls, initiative: [20, 1, ...more.map(() => 1)], ...extra });
    act(match, 'a', 'monsterBreathe', { deed: 'gold-fire-breath', mark });
    return match;
  };

  it('gives cover to one behind a creature, and takes none who is on another plane', () => {
    const rows = { legend: { f: {}, t: { cover: 2 } }, rows: [['fffffffff', 'fffffffff', 'fffffffff', 'fffffffff', 'ffftfffff', 'fffffffff', 'fffffffff']], levels: 1 };
    // A 9 fails the Satyr's Dexterity save of DC 13, and does not with the 2 of Half Cover from a creature between.
    const saved = (more: One[]) => signals(breathe(more, {}, {}, [9, 9, ...Array(12).fill(6)]), 'save.rolled').find((one) => one.creature === 'b')!.saved;
    expect([saved([]), saved([{ id: 'c', from: 'guard', at: [4, 4] }])]).toEqual([false, true]);
    const across = breathe([{ id: 'c', from: 'guard', at: [5, 5] }], { plane: 'ethereal' }, {}, undefined, 'c');
    expect([lost(across, 'b'), lost(across, 'c') > 0]).toEqual([0, true]);
  });

  it('spares a creature with Evasion that saves', () => {
    const rogue = { ownRogueLevel: 7, rogueSubclass: 'thief' };
    expect([lost(breathe([], rogue, {}, [20, ...Array(12).fill(1)]), 'b')]).toEqual([0]);
  });

  it('stops at a Wall of Force', () => {
    const match = battle([{ id: 'c', from: 'guard', at: [3, 6], side: 'c', fields: { castsAs: 17, noMaterial: true } }, { id: 'a', from: 'gold-dragon-wyrmling', at: [3, 4] }, { id: 'b', from: 'satyr', at: [6, 4] }],
      { rolls: [1, ...Array(12).fill(6)], initiative: [20, 10, 1], entities: used(['wall-of-force']), links: [{ rel: 'knows', from: 'c', to: 'wall-of-force' }] });
    act(match, 'c', 'castWall', { spell: 'wall-of-force', at: { x: 5, y: 2, z: 0 }, up: 0 });
    act(match, 'c', 'runWall', { run: 'south' });
    act(match, 'c', 'endTurn');
    act(match, 'a', 'monsterBreathe', { deed: 'gold-fire-breath', mark: 'b' });
    expect(lost(match, 'b')).toBe(0);
  });
});

describe('what curses and wounds, and what guards against death', () => {
  const cursed = () => {
    const match = battle([{ id: 'a', from: 'mummy', at: [3, 4] }, { id: 'b', from: 'troll', at: [4, 4] }, { id: 'c', from: 'troll', at: [6, 4], side: 'b', fields: { castsAs: 17, noMaterial: true } }],
      { rolls: [15, 1, 1, 1, 1], initiative: [20, 1], entities: used(['remove-curse']), links: [{ rel: 'knows', from: 'c', to: 'remove-curse' }] });
    act(match, 'a', 'useAttack', { attack: 'mummy-fist', target: 'b' });
    return match;
  };

  it('withers one under the Mummy’s curse each day, and a Long Rest gives nothing back', () => {
    const match = cursed();
    const before = full(match, 'b');
    expect([value(match, 'b', 'noRestRecovery'), value(match, 'b', 'unhealable') > 0]).toEqual([true, true]);
    rule(match, 'b', 'advanceTime', { seconds: 172800 });
    expect(before - full(match, 'b')).toBeGreaterThanOrEqual(6);
    const withered = full(match, 'b');
    rule(match, 'b', 'longRest');
    expect(full(match, 'b')).toBeLessThanOrEqual(withered);
  });

  it('frees it with Remove Curse', () => {
    const match = cursed();
    turn(match, 'a', 'b');
    act(match, 'c', 'cast', { spell: 'remove-curse', target: 'b' });
    expect(value(match, 'b', 'unhealable')).toBe(0);
  });

  /** An effect on `b`: Death Ward's, or a fright `a` gave. */
  const on = (ward: boolean, frightened: boolean) => ({
    entities: [...(ward ? [...used(['death-ward']), { id: 'ward', kind: 'effect', fields: { source: 'b' } }] : []), ...(frightened ? [{ id: 'scare', kind: 'effect', fields: { condition: 'frightened', source: 'a' } }] : [])],
    links: [...(ward ? [{ rel: 'gives', from: 'ward', to: 'death-ward' }, { rel: 'affects', from: 'ward', to: 'b' }] : []), ...(frightened ? [{ rel: 'affects', from: 'scare', to: 'b' }] : [])],
  });

  it.each(['relentless', 'ward'])('leaves 1 Hit Point to one that Death Glare would drop, by %s', (by) => {
    const match = battle([{ id: 'a', from: 'sea-hag', at: [3, 4] }, { id: 'b', from: 'guard', at: [4, 4], fields: { hp: 8, ...(by === 'ward' ? {} : { ownSpecies: 'orc' }) } }],
      { rolls: [1, 1], initiative: [20, 1, 1], ...on(by === 'ward', true) });
    act(match, 'a', 'monsterTarget', { deed: 'hag-death-glare', target: 'b' });
    if (by !== 'ward') act(match, 'b', 'endure');
    expect(hp(match, 'b')).toBe(1);
  });

  it.each(['relentless', 'ward'])('leaves 1 Hit Point to one an infernal wound would drop, by %s', (by) => {
    const match = battle([{ id: 'a', from: 'bearded-devil', at: [3, 4] }, { id: 'b', from: 'ettin', at: [4, 4], fields: { hp: 30, ...(by === 'ward' ? {} : { ownSpecies: 'orc' }) } }],
      { rolls: [15, 1, 1, 5, ...Array(4).fill(1)], initiative: [20, 1], ...on(by === 'ward', false) });
    act(match, 'a', 'useAttack', { attack: 'infernal-glaive', target: 'b' });
    rule(match, 'b', 'hurt', { amount: hp(match, 'b') - 1, damageType: 'force' });
    act(match, 'a', 'endTurn');
    if (by !== 'ward') act(match, 'b', 'endure');
    expect(hp(match, 'b')).toBeGreaterThanOrEqual(1);
    expect(has(match, 'b')).not.toContain('unconscious');
  });
});

/** `a` three squares off `b`, on a wide space, with `b` to act first. */
const after = (dragon: string, rolls: number[] = []) => {
  const match = battle([{ id: 'b', from: 'troll', at: [3, 4] }, { id: 'a', from: dragon, at: [8, 4] }], { rolls, initiative: [20, 1], space: { width: 30, height: 9, levels: 5 } });
  act(match, 'b', 'endTurn');
  return match;
};
const casts = (match: Match) => signals(match, 'spell.cast').map((one) => one.spell);
const intents = (match: Match) => (rollSaves(match), [...new Set(match.request().options.map((o) => (o.intent.startsWith('cast') || o.intent === 'beginCast' ? `${o.intent}:${o.params.spell}` : o.intent)))]);
const spellOptions = (match: Match, spell: string) => (rollSaves(match), match.request().options.filter((o) => o.params.spell === spell));

describe('the parts played', () => {
  it.each([['adult-black-dragon', 'black-rend', 'acid-arrow'], ['adult-green-dragon', 'green-rend', 'mind-spike'], ['adult-gold-dragon', 'adult-gold-rend', 'guiding-bolt']])(
    'lets the %s cast a spell in place of one attack of its Multiattack', (dragon, rend, spell) => {
      const match = battle([{ id: 'a', from: dragon, at: [3, 4] }, { id: 'b', from: 'troll', at: [6, 4] }], { rolls: Array(30).fill(2), initiative: [20, 1], space: { width: 30, height: 9, levels: 5 } });
      act(match, 'a', 'useAttack', { attack: rend, target: 'b' });
      const option = spellOptions(match, spell)[0];
      expect(option).toBeDefined();
      act(match, 'a', option.intent, option.params);
      expect(casts(match)).toEqual([spell]);
      expect(spellOptions(match, spell)).toEqual([]);
      act(match, 'a', 'useAttack', { attack: rend, target: 'b' });
      // Two Rends beside the spell, which makes an attack roll of its own where it is one.
      expect([offered(match, 'useAttack'), signals(match, 'attack.rolled').length]).toEqual([0, spell === 'mind-spike' ? 2 : 3]);
    });

  it.each([['adult-black-dragon', 'black-presence', 'fear'], ['adult-white-dragon', 'white-presence', 'fear'], ['adult-green-dragon', 'green-invasion', 'mind-spike'], ['adult-copper-dragon', 'copper-jolt', 'mind-spike'], ['adult-gold-dragon', 'gold-guiding-light', 'guiding-bolt']])(
    'lets the %s cast by a Legendary Action: %s', (dragon, action, spell) => {
      const match = after(dragon, Array(30).fill(2));
      act(match, 'a', 'legendaryAct', { action });
      const option = spellOptions(match, spell)[0];
      expect(option).toBeDefined();
      act(match, 'a', option.intent, option.params);
      expect(casts(match)).toEqual([spell]);
    });

  it('prowls a Sphinx of Lore 30 feet away to make a Claw', () => {
    const match = after('sphinx-of-lore', Array(30).fill(2));
    act(match, 'a', 'legendaryAct', { action: 'lore-prowl' });
    act(match, 'a', 'placeAt', { at: { x: 5, y: 4, z: 0 }, up: 0 });
    act(match, 'a', 'useAttack', { attack: 'lore-claw', target: 'b' });
    expect([fields(match, 'a').pos, signals(match, 'attack.rolled').length]).toEqual([{ x: 5, y: 4, z: 0 }, 1]);
  });

  it('raises an Ice Wall with no component, and waits for a 6 before the next', () => {
    const match = battle([{ id: 'a', from: 'ice-devil', at: [3, 4] }, { id: 'b', from: 'troll', at: [9, 4] }], { rolls: Array(60).fill(2), initiative: [20, 1], space: { width: 30, height: 9, levels: 6 } });
    const option = spellOptions(match, 'wall-of-ice')[0];
    expect(option).toBeDefined();
    act(match, 'a', option.intent, option.params);
    act(match, 'a', 'placeAt', { at: { x: 7, y: 2, z: 0 }, up: 0 });
    act(match, 'a', 'runWall', { run: 'south' });
    expect(casts(match)).toEqual(['wall-of-ice']);
    turn(match, 'a', 'b');
    expect(spellOptions(match, 'wall-of-ice')).toEqual([]);
  });

  it.each([['adult-gold-dragon', 'gold-shapechange'], ['adult-copper-dragon', 'copper-shapechange']])('shapes a %s into a Beast or a Humanoid with no Concentration and no Temporary Hit Points', (dragon, spell) => {
    const match = beside(dragon, 'guard', [], 8);
    const [option] = spellOptions(match, spell);
    const before = hp(match, 'a');
    act(match, 'a', option.intent, option.params);
    const forms = match.request().options.filter((o) => o.intent === 'pickShape').map((o) => o.params.form);
    // The four that the spell brings, and the Guard it sees.
    expect(forms.sort()).toEqual(['guard-stats', 'lion-stats', 'mage-stats', 'noble-stats', 'wolf-stats']);
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    expect([value(match, 'a', 'shaped'), fields(match, 'a').tempHp ?? 0, hp(match, 'a'), fields(match, 'a').concentrating ?? false]).toEqual([true, 0, before, false]);
  });

  it.each([['lamia', 'geas', 10], ['adult-green-dragon', 'geas', 10]])('begins a %s’s %s, a casting of %i turns', (who, spell, turns) => {
    const match = battle([{ id: 'a', from: who, at: [3, 4] }, { id: 'b', from: 'guard', at: [9, 4] }], { space: { width: 30, height: 9, levels: 5 }, decisions: 2000 });
    // Its Legendary Actions are asked about as each of the Guard's turns ends.
    const pass = () => {
      turn(match, 'a', 'b');
      if (offered(match, 'legendaryAct') > 0) act(match, 'a', 'holdReaction');
    };
    act(match, 'a', 'beginCast', { spell });
    for (let i = 1; i < turns; i++) {
      pass();
      act(match, 'a', 'keepCasting');
    }
    pass();
    expect(intents(match).filter((one) => one.endsWith(`:${spell}`))).not.toEqual([]);
  });

  it('begins a Lamia’s Scrying, which the GM rules when its ten minutes are up', () => {
    const match = beside('lamia', 'guard', [], 6);
    act(match, 'a', 'beginCast', { spell: 'scrying' });
    turn(match, 'a', 'b');
    expect(offered(match, 'keepCasting')).toBe(1);
  });

  it('frees what a Giant Spider’s web holds once the web is cut down, and offers no check to escape it', () => {
    const match = battle([{ id: 'a', from: 'giant-spider', at: [3, 4] }, { id: 'b', from: 'troll', at: [7, 4] }], { rolls: [1, 19, ...Array(10).fill(6)], initiative: [20, 1] });
    const web = spellOptions(match, 'giant-spider-web')[0];
    act(match, 'a', web.intent, web.params);
    expect(has(match, 'b')).toContain('restrained');
    turn(match, 'a');
    expect(intents(match)).not.toContain('escape');
    act(match, 'b', 'monsterSever', { target: 'b', with: 'troll-rend' });
    expect(has(match, 'b')).not.toContain('restrained');
  });

  it('swims a Sahuagin straight at an enemy as a Bonus Action, in water alone', () => {
    const sea = (terrain: string) => battle([{ id: 'a', from: 'sahuagin-warrior', at: [0, 1] }, { id: 'b', from: 'guard', at: [8, 1] }],
      { space: { legend: { f: { terrain } }, rows: [Array(3).fill('f'.repeat(10))], levels: 1 } });
    expect(offered(sea('open'), 'monsterCharge')).toBe(0);
    const match = sea('water');
    act(match, 'a', 'monsterCharge', { target: 'b' });
    for (let x = 1; x <= 7; x++) act(match, 'a', 'move', { mode: 'swim', to: { x, y: 1, z: 0 } });
    expect([fields(match, 'a').bonus, (fields(match, 'a').pos as { x: number }).x]).toEqual([0, 7]);
  });

  it('puts out a Magmin’s light and kindles it again, as a Bonus Action', () => {
    const match = beside('magmin', 'guard', [], 6);
    const light = () => [value(match, 'a', 'shineBright'), value(match, 'a', 'shineReach')];
    expect(light()).toEqual([10, 20]);
    act(match, 'a', 'monsterKindle');
    expect([...light(), fields(match, 'a').bonus]).toEqual([0, 0, 0]);
    turn(match, 'a', 'b');
    act(match, 'a', 'monsterKindle');
    expect(light()).toEqual([10, 20]);
  });

  it('hurts a Fire Elemental 1d6 for each 5 feet it goes through water', () => {
    const match = battle([{ id: 'a', from: 'fire-elemental', at: [0, 1] }, { id: 'b', from: 'guard', at: [9, 1] }],
      { rolls: [4, 5], space: { legend: { f: {}, w: { terrain: 'water' } }, rows: [Array(3).fill('ffwwffffff')], levels: 1 } });
    act(match, 'a', 'move', { mode: 'walk', to: { x: 1, y: 1, z: 0 } });
    act(match, 'a', 'move', { mode: 'swim', to: { x: 2, y: 1, z: 0 } });
    expect(lost(match, 'a')).toBeGreaterThan(0);
  });

  it('slows a Water Elemental by 20 feet that takes Cold damage, until its next turn ends', () => {
    const match = beside('water-elemental', 'guard', [], 6);
    hurt(match, 'a', 5, 'cold');
    const slowed = value(match, 'a', 'pace');
    // It took the damage on its own turn, so the next one is slowed as well.
    turn(match, 'a', 'b');
    const next = value(match, 'a', 'pace');
    turn(match, 'a');
    expect([slowed, next, value(match, 'a', 'pace')]).toEqual([10, 10, 30]);
  });

  it('curses a Humanoid a Werewolf bites on a failed save, until the curse is removed', () => {
    const match = beside('werewolf', 'guard', [15, 1, 1, 2]);
    act(match, 'a', 'monsterShift', { into: 'werewolf-wolf' });
    act(match, 'a', 'useAttack', { attack: 'werewolf-bite', target: 'b' });
    expect(value(match, 'b', "effects.exists(e, e.curse != 'none')")).toBe(true);
  });

  it('hides a Sea Hag’s Vile Appearance while she keeps her Illusory Appearance up', () => {
    const frightened = (disguised: boolean) => {
      const match = battle([{ id: 'a', from: 'sea-hag', at: [3, 4] }, { id: 'b', from: 'guard', at: [7, 4] }], { rolls: [1, 1, 1], initiative: [20, 1] });
      if (disguised) act(match, 'a', 'cast', { spell: 'hag-illusory-appearance' });
      turn(match, 'a');
      return has(match, 'b').includes('frightened');
    };
    expect([frightened(false), frightened(true)]).toEqual([true, false]);
  });

  /** A creature of a stat block that ships alone, three squares off `b`. */
  const raised = (block: string, _: string, gap: number, rolls: number[]) =>
    table([{ id: 'a', at: [3, 4], fields: { statBlock: [block] } }, { id: 'b', at: [3 + gap, 4] }],
      { rolls, initiative: [20, 1], blocks: [{ from: block }], space: { width: 30, height: 9, levels: 5 } });

  it('lets a Wight drain a life in place of one of its two attacks', () => {
    const match = raised('raised-wight', 'b', 1, [1, 5]);
    act(match, 'a', 'monsterTarget', { deed: 'wight-drain', target: 'b' });
    expect([full(match, 'b'), lost(match, 'b'), offered(match, 'useAttack') > 0]).toEqual([22 - 7, 0, true]);
    act(match, 'a', 'useAttack', { attack: 'wight-sword', target: 'b' });
    expect(offered(match, 'useAttack')).toBe(0);
  });

  it('frightens with a Quasit’s Scare once a day, saved against again at the end of each turn', () => {
    const match = raised('pact-quasit', 'b', 3, [1, 19]);
    act(match, 'a', 'monsterTarget', { deed: 'quasit-scare', target: 'b' });
    expect([has(match, 'b').includes('frightened'), offered(match, 'monsterTarget')]).toEqual([true, 0]);
    turn(match, 'a', 'b');
    expect(has(match, 'b')).not.toContain('frightened');
  });

  it.each([['copper-dragon-wyrmling', 'copper-wyrmling-acid-breath'], ['behir', 'behir-lightning-breath']])('breathes a %s’s Line', (who, deed) => {
    const match = battle([{ id: 'a', from: who, at: [3, 4] }, { id: 'b', from: 'troll', at: [7, 4] }], { rolls: [1, ...Array(20).fill(4)], initiative: [20, 1], space: { width: 30, height: 9, levels: 5 } });
    act(match, 'a', 'monsterBreathe', { deed, mark: 'b' });
    expect([lost(match, 'b') > 0, offered(match, 'monsterBreathe')]).toEqual([true, 0]);
  });

  it('hurls a Treant’s Hail of Bark from afar', () => {
    const match = beside('treant', 'troll', [19, 1, 1, 1, 1], 12);
    act(match, 'a', 'useAttack', { attack: 'treant-hail', target: 'b' });
    expect(lost(match, 'b')).toBe(4 + 6);
  });

  it('leaves one a Lamia’s Corrupting Touch curses Charmed and Poisoned, until the curse is removed', () => {
    const match = beside('lamia', 'troll', [1, 2, 2, 2], 1);
    act(match, 'a', 'monsterTarget', { deed: 'lamia-touch', target: 'b' });
    expect([lost(match, 'b'), ['charmed', 'poisoned'].every((one) => has(match, 'b').includes(one)), value(match, 'b', "effects.exists(e, e.curse != 'none')")]).toEqual([6, true, true]);
    rule(match, 'b', 'advanceTime', { seconds: 3600 });
    expect(has(match, 'b')).not.toContain('charmed');
  });

  it('gives an adult dragon one more Legendary Resistance and action in its lair', () => {
    for (const who of ['adult-black-dragon', 'adult-white-dragon', 'adult-green-dragon', 'adult-gold-dragon', 'adult-copper-dragon', 'sphinx-of-lore']) {
      const match = beside(who, 'guard', [], 8);
      expect([who, value(match, 'a', 'monster[0].lairUses'), value(match, 'a', 'monster[0].lairResistance')]).toEqual([who, 1, 1]);
    }
  });
});

describe('what is told of the conditions of those a creature sees (INV-6)', () => {
  // `acts.open` lists to a monster whom it may aim at by their conditions, so every creature is told those of a contact,
  // a player's character of a monster as a monster of a character.
  it.each(['frightened', 'grappled', 'restrained'])('tells a monster and a character alike that the other is %s', (condition) => {
    const match = table([{ id: 'a', at: [3, 2] }, { id: 'b', at: [6, 2], fields: { statBlock: ['guard-stats'] } }], { blocks: [{ from: 'guard-stats' }] });
    const told = (who: string, of: string) => (match.experience(who).reports.contact as any[]).find((one) => one.key === of).fields[condition];
    rule(match, 'a', 'inflict', { condition, by: 'b', lasts: 0 });
    rule(match, 'b', 'inflict', { condition, by: 'a', lasts: 0 });
    turn(match, 'a', 'b');
    expect([told('a', 'b'), told('b', 'a')]).toEqual([true, true]);
  });
});

describe('what only one block has', () => {
  it('covers a Medium creature a Darkmantle hits with Advantage, which is Blinded while it is attached', () => {
    const match = battle([{ id: 'a', from: 'darkmantle', at: [3, 4] }, { id: 'b', from: 'guard', at: [4, 4] }], { rolls: [15, 15, 1], initiative: [20, 1] });
    rule(match, 'b', 'inflict', { condition: 'prone', by: '', lasts: 0 });
    act(match, 'a', 'useAttack', { attack: 'darkmantle-crush', target: 'b' });
    expect([has(match, 'b').includes('blinded'), fields(match, 'b').breathLeft]).toEqual([true, 0]);
  });

  it('drops a Frightened creature of 20 Hit Points or fewer by Death Glare, and takes 3d8 from one with more', () => {
    const glare = (hpOf: number) => {
      const match = battle([{ id: 'a', from: 'sea-hag', at: [3, 4] }, { id: 'b', from: 'troll', at: [6, 4], fields: { hp: hpOf } }], {
        rolls: [1, 4, 4, 4], initiative: [20, 1, 1], entities: [{ id: 'had', kind: 'effect', fields: { condition: 'frightened', source: 'a' } }], links: [{ rel: 'affects', from: 'had', to: 'b' }],
      });
      act(match, 'a', 'monsterTarget', { deed: 'hag-death-glare', target: 'b' });
      return hp(match, 'b');
    };
    expect([glare(20), glare(30)]).toEqual([0, 18]);
  });

  it('lets a Ghost see into the Ethereal Plane, and be seen from the other side once it casts Etherealness', () => {
    const match = beside('ghost', 'guard', [], 6);
    const sighted = () => ['a', 'b'].map((who) => (match.experience(who).reports.contact as any[]).find((one) => one.key !== who)?.fields.seen ?? false);
    expect(value(match, 'a', 'seesEthereal')).toBe(true);
    const option = (rollSaves(match), match.request().options.find((o) => o.params.spell === 'etherealness'))!;
    act(match, 'a', option.intent, option.params as Record<string, unknown>);
    turn(match, 'a', 'b');
    expect([fields(match, 'a').plane, sighted()]).toEqual(['ethereal', [true, true]]);
    // Neither can affect the other from where it is.
    expect((rollSaves(match), match.request().options.some((o) => o.intent === 'useAttack'))).toBe(false);
  });
});

describe('an Ice Spear', () => {
  it('lets the creature it hits move or act on its turn, not both', () => {
    const match = pair('ice-devil', 'troll', [15, 1, 1, 1, 1, 1]);
    act(match, 'a', 'useAttack', { attack: 'ice-spear', target: 'b' });
    act(match, 'a', 'endTurn');
    expect([offered(match, 'move') > 0, offered(match, 'useAttack') > 0]).toEqual([true, true]);
    act(match, 'b', 'useAttack', { attack: 'troll-rend', target: 'a' });
    expect(offered(match, 'move')).toBe(0);
  });
});

describe('a golem that goes berserk', () => {
  const STATS = { id: 'madness', kind: 'statBlock', fields: { name: 'golem', size: 'large', cr: '16', hitDice: 24, ac: 20, speed: 30, ability: { str: 24, dex: 9, con: 20, int: 3, wis: 11, cha: 1 }, traits: ['berserk'] } };
  const golem = (hp: number | undefined, rolls: number[]) =>
    table([{ id: 'a', at: [3, 2], fields: { statBlock: ['madness'], ...(hp ? { hp } : {}) } }, { id: 'b', at: [8, 2] }], { rolls, blocks: [STATS] });
  const at = (match: Match) => (fields(match, 'a').pos as { x: number }).x;

  it('attacks the nearest creature from a turn it starts Bloodied, on a 6, and is played no more once it is whole', () => {
    const match = golem(20, [6, 2, 1, 1, 1, 1, 1, 1]);
    expect([at(match), signals(match, 'attack.rolled').length, fields(match, 'a').movement]).toEqual([6, 1, 0]);
    rule(match, 'a', 'mend', { amount: 500 });
    turn(match, 'a', 'b');
    expect([fields(match, 'a').maddened, fields(match, 'a').movement]).toEqual([false, 30]);
  });

  it('keeps its own turn on any other roll, or while it is not Bloodied', () => {
    expect([at(golem(20, [5])), at(golem(undefined, []))]).toEqual([3, 3]);
  });
});
