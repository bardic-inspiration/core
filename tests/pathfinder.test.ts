// The Pathfinder 2e encounter slice: three actions a turn, the multiple attack
// penalty, the four degrees of success, conditions with values, the reactions,
// the spells, and what each creature is told. Dice are given to the match.

import { describe, expect, it } from 'vitest';
import { compileExpression, Match } from '../src/index.ts';
import { loadRuleset, readYaml } from '../src/load.ts';
import { behaviorsFor, choose, loadScenario } from './helpers.ts';
import { captureDecision, firstDifference, type CapturedDecision } from './experience.ts';

const registry = loadRuleset('pathfinder-2e-slice');

type Cell = [number, number];
type Creature = Record<string, unknown> & { pos: Cell };

/** The shipped scenario with only these creatures, each where it is put and changed as given. */
function setup(creatures: Record<string, Creature>): any {
  const doc = readYaml('rulesets/pathfinder-2e-slice/scenarios/roadside.yaml') as any;
  doc.entities = doc.entities
    .filter((e: any) => e.kind !== 'creature' || e.id in creatures)
    .map((e: any) => (e.kind === 'creature' ? { ...e, fields: { ...e.fields, ...creatures[e.id] } } : e));
  doc.links = doc.links.filter((l: any) => l.from in creatures);
  return doc;
}

/** A match given these dice. Initiative takes the first one for each creature, in the scenario's order. */
function begin(doc: any, rolls: number[]) {
  const scenario = loadScenario(registry, doc);
  const match = new Match(registry, scenario, 1, { rolls });
  match.advance();
  // A submitted choice plays out as the match advances to the next one.
  const settled = () => (match.advance(), match.state);
  const read = (source: string): any => compileExpression(registry, source).evaluate(settled(), scenario);
  return {
    match,
    read,
    /** A creature's fields. */
    of: (id: string) => settled().entities[id].fields as Record<string, any>,
    /** The value of a condition on a creature. */
    cond: (id: string, condition: string) =>
      read(`all.creature.map(c, c.cond['${condition}'])`)[read('all.creature.map(c, c.id)').indexOf(id)] as number,
  };
}

const options = (match: Match) => match.advance()!.options;
const intents = (match: Match) => [...new Set(options(match).map((o) => o.intent))];
const asked = (match: Match) => match.advance()!.agent;
const end = (match: Match, seat: string) => choose(match, seat, 'endTurn');

/** The fighter, first to act, beside a goblin that can take it. */
const melee = (goblin: Partial<Creature> = {}, fighter: Partial<Creature> = {}) =>
  setup({ fighter: { pos: [5, 5], ...fighter }, goblin1: { pos: [6, 5], hpFull: 200, ...goblin } });
const sword = { weapon: 'longsword', target: 'goblin1' };
const slicer = { weapon: 'dogslicer', target: 'fighter' };

describe('three actions a turn', () => {
  it('gives three, spends one a Strike, and then offers nothing but ending the turn', () => {
    const { match, of } = begin(melee(), [20, 1, 2, 2, 2]);
    expect(of('fighter').actions).toBe(3);
    choose(match, 'heroes', 'strike', sword);
    expect(of('fighter').actions).toBe(2);
    choose(match, 'heroes', 'strike', sword);
    choose(match, 'heroes', 'strike', sword);
    expect(of('fighter').actions).toBe(0);
    expect(intents(match)).toEqual(['endTurn']);
  });

  it('charges two for a two-action spell, and asks two of Heal at 30 feet', () => {
    const { match, of } = begin(setup({ cleric: { pos: [5, 5] }, goblin1: { pos: [9, 5] } }), [20, 1, 10]);
    choose(match, 'heroes', 'cast', { spell: 'fear', target: 'goblin1' });
    expect(of('cleric').actions).toBe(1);
    expect(intents(match)).not.toContain('cast');
  });
});

describe('the multiple attack penalty', () => {
  /** Whether a Strike with this die lands, on each of a turn's three. The fighter hits AC 16 with +9. */
  const lands = (dice: number[]) => {
    const { match, of } = begin(melee(), [20, 1, ...dice.flatMap((d) => (d > 0 ? [d, 1] : [-d]))]);
    return dice.map(() => {
      const before = of('goblin1').hp;
      choose(match, 'heroes', 'strike', sword);
      return of('goblin1').hp < before;
    });
  };

  it('takes 5 from the second attack and 10 from the third', () => {
    // A die of 7 makes 16, then 12 needs 12, then 17 needs 17. A negative die is a miss, with no damage rolled.
    expect(lands([7, 12, 17])).toEqual([true, true, true]);
    expect(lands([-6, -11, -16])).toEqual([false, false, false]);
  });

  it('takes 4 and 8 with an agile weapon', () => {
    const attack = (second: number, hit: boolean) => {
      // The goblin, +7 against AC 18, goes first.
      const { match, of } = begin(melee(), [1, 20, 2, second, ...(hit ? [3] : [])]);
      choose(match, 'goblins', 'strike', slicer);
      choose(match, 'goblins', 'strike', slicer);
      return of('fighter').hp;
    };
    expect(attack(15, true)).toBeLessThan(20);
    expect(attack(14, false)).toBe(20);
  });

  it('counts Trip as an attack', () => {
    const { match, of } = begin(melee({}, { freeHand: true }), [20, 1, 2, 11]);
    choose(match, 'heroes', 'trip', { target: 'goblin1' });
    // Without the penalty an 11 and +9 would beat AC 16 less 2 for prone by enough; with it, 15 against 14 lands.
    choose(match, 'heroes', 'strike', sword);
    expect(of('fighter').attacks).toBe(2);
    expect(of('goblin1').hp).toBe(200);
  });
});

describe('the four degrees of success', () => {
  /** What Demoralize, +3 against Will DC 13, leaves the goblin with. */
  const demoralize = (die: number, will = 3) => {
    const base = { perception: 2, fortitude: 5, reflex: 7, will, athletics: 2, intimidation: 1, melee: 7, ranged: 7, spell: 0 };
    const { match, cond } = begin(melee({ base }), [20, 1, die]);
    choose(match, 'heroes', 'demoralize', { target: 'goblin1' });
    return cond('goblin1', 'frightened');
  };

  it('gives a critical success at 10 over the DC, and a success at the DC', () => {
    expect([demoralize(9), demoralize(10), demoralize(19)]).toEqual([0, 1, 1]);
    expect(demoralize(10, -7)).toBe(2);
  });

  it('makes a natural 20 one degree better and a natural 1 one worse', () => {
    // Against DC 30 a 20 fails by the total and succeeds by the die; against DC 3 a 1 succeeds by the total and fails.
    expect(demoralize(20, 20)).toBe(1);
    expect(demoralize(1, -7)).toBe(0);
  });

  it('doubles the damage of a critical hit, and adds the deadly die after', () => {
    const bow = setup({ fighter: { pos: [2, 5] }, goblin1: { pos: [8, 5] } });
    const { match, of } = begin(bow, [1, 20, 20, 3, 7]);
    choose(match, 'goblins', 'strike', { weapon: 'shortbow', target: 'fighter' });
    expect(of('fighter').hp).toBe(20 - (3 * 2 + 7));
  });

  it('takes half on a saved basic save, all on a failure and double on a critical failure', () => {
    // Electric Arc, 2d4, against the goblin's Reflex +7 and the cleric's DC 17.
    const arc = (die: number) => {
      const { match, of } = begin(setup({ cleric: { pos: [5, 5] }, goblin1: { pos: [9, 5], hpFull: 200 } }), [20, 1, 3, 4, die]);
      choose(match, 'heroes', 'cast', { spell: 'electricArc', target: 'goblin1' });
      choose(match, 'heroes', 'pass');
      return 200 - of('goblin1').hp;
    };
    expect([arc(20), arc(10), arc(9), arc(1)]).toEqual([0, 3, 7, 14]);
  });
});

describe('conditions with values', () => {
  it('takes the value of frightened from checks and DCs, and 1 off it at the end of each turn', () => {
    const { match, read, cond } = begin(melee(), [1, 20, 17]);
    choose(match, 'goblins', 'demoralize', { target: 'fighter' });
    expect(cond('fighter', 'frightened')).toBe(1);
    expect(read("all.creature.map(c, [c.modifier['melee'], c.dc['will'], c.armorClass])")[0]).toEqual([8, 12, 17]);
    end(match, 'goblins');
    end(match, 'heroes');
    match.advance();
    expect(cond('fighter', 'frightened')).toBe(0);
  });

  it('leaves a hero brought to 0 Hit Points dying and prone, and anything else dead', () => {
    const hero = begin(melee({}, { hpFull: 1 }), [1, 20, 11, 1]);
    choose(hero.match, 'goblins', 'strike', slicer);
    expect(hero.of('fighter')).toMatchObject({ hp: 0, defeated: false });
    expect([hero.cond('fighter', 'dying'), hero.cond('fighter', 'prone')]).toEqual([1, 1]);

    const foe = begin(melee({ hpFull: 1 }), [20, 1, 10, 1]);
    choose(foe.match, 'heroes', 'strike', sword);
    expect(foe.of('goblin1').defeated).toBe(true);
  });

  /** A fighter the goblin drops, with a cleric far off to keep the match going; then these dice. */
  const dropped = (die: number, then: number[], extra: Partial<Creature> = {}) => {
    const doc = setup({ fighter: { pos: [5, 5], hpFull: 1 }, cleric: { pos: [0, 0], ...extra }, goblin1: { pos: [6, 5] } });
    const played = begin(doc, [5, 1, 20, die, 1, ...then]);
    choose(played.match, 'goblins', 'strike', slicer);
    return played;
  };

  it('is dying 2 from a critical hit, and worse for each recovery check failed', () => {
    const { match, cond, of } = dropped(20, [5]);
    expect(cond('fighter', 'dying')).toBe(2);
    end(match, 'goblins');
    // The fighter's recovery check, DC 12, fails on a 5.
    match.advance();
    expect(cond('fighter', 'dying')).toBe(3);
    expect(of('fighter').defeated).toBe(false);
  });

  it('dies at dying 4', () => {
    const { match, of } = dropped(20, [1]);
    end(match, 'goblins');
    match.advance();
    expect(of('fighter').defeated).toBe(true);
  });

  it('is wounded once it stops dying, and starts that much higher the next time', () => {
    // Recovery: 20 against DC 11 takes dying 1 to 0, and the fighter stays at 0 Hit Points.
    const { match, cond } = dropped(11, [20]);
    end(match, 'goblins');
    match.advance();
    expect([cond('fighter', 'dying'), cond('fighter', 'wounded')]).toEqual([0, 1]);
  });

  it('starts a wounded creature that much higher the next time it is dying', () => {
    const doc = setup({ fighter: { pos: [2, 5], hpFull: 1 }, cleric: { pos: [1, 5] }, goblin1: { pos: [6, 5] } });
    // Shot down, healed by the cleric, and shot down again.
    const { match, cond } = begin(doc, [2, 1, 20, 11, 1, 4, 11, 1]);
    choose(match, 'goblins', 'strike', { weapon: 'shortbow', target: 'fighter' });
    end(match, 'goblins');
    choose(match, 'heroes', 'heal', { actions: 2, target: 'fighter' });
    end(match, 'heroes');
    end(match, 'heroes');
    choose(match, 'goblins', 'strike', { weapon: 'shortbow', target: 'fighter' });
    expect([cond('fighter', 'dying'), cond('fighter', 'wounded')]).toEqual([2, 1]);
  });

  it('wakes a dying creature that is healed, prone and wounded, and able to stand', () => {
    const doc = setup({ fighter: { pos: [2, 5], hpFull: 1 }, cleric: { pos: [1, 5] }, goblin1: { pos: [6, 5] } });
    // The goblin shoots the fighter down; the cleric heals with two actions: 1d8 + 8.
    const { match, of, cond } = begin(doc, [2, 1, 20, 11, 1, 4]);
    choose(match, 'goblins', 'strike', { weapon: 'shortbow', target: 'fighter' });
    end(match, 'goblins');
    choose(match, 'heroes', 'heal', { actions: 2, target: 'fighter' });
    expect(of('fighter').hp).toBe(1);
    expect(of('cleric').font).toBe(3);
    expect([cond('fighter', 'dying'), cond('fighter', 'wounded'), cond('fighter', 'prone')]).toEqual([0, 1, 1]);
  });
});

describe('movement and range', () => {
  it('counts every second diagonal of a turn as 10 feet, across Strides', () => {
    const { match, of } = begin(setup({ fighter: { pos: [1, 1] }, goblin1: { pos: [12, 9] } }), [20, 1]);
    const stride = (x: number, y: number) => choose(match, 'heroes', 'stride', { to: { x, y } });
    stride(2, 2);
    stride(3, 3);
    stride(4, 4);
    expect(of('fighter')).toMatchObject({ actions: 2, movement: 5 });
    // The fourth diagonal costs 10, more than the 5 left, so it starts another Stride.
    stride(5, 5);
    expect(of('fighter')).toMatchObject({ actions: 1, movement: 15, diagonals: 4 });
  });

  it('cannot Step diagonally when that diagonal would cost 10 feet', () => {
    const { match } = begin(setup({ fighter: { pos: [1, 1] }, goblin1: { pos: [12, 9] } }), [20, 1]);
    choose(match, 'heroes', 'step', { to: { x: 2, y: 2 } });
    const steps = options(match).filter((o) => o.intent === 'step').map((o) => o.params.to as { x: number; y: number });
    expect(steps.filter((to) => to.x !== 2 && to.y !== 2)).toEqual([]);
  });

  it('reaches 30 feet by the same measure', () => {
    const demoralizable = (pos: Cell) =>
      intents(begin(setup({ fighter: { pos: [1, 1] }, goblin1: { pos } }), [20, 1]).match).includes('demoralize');
    // Four squares across and four down are 30 feet; five and four are 35.
    expect(demoralizable([5, 5])).toBe(true);
    expect(demoralizable([6, 5])).toBe(false);
  });
});

describe('reactions', () => {
  it('gives a Reactive Strike at a creature that moves out of reach, but not at a Step', () => {
    const doc = melee();
    const moved = begin(doc, [1, 20, 2]);
    choose(moved.match, 'goblins', 'stride', { to: { x: 7, y: 5 } });
    expect(asked(moved.match)).toBe('fighter');
    choose(moved.match, 'heroes', 'reactiveStrike');
    expect(moved.of('fighter')).toMatchObject({ reaction: 0, attacks: 0 });

    const stepped = begin(doc, [1, 20]);
    choose(stepped.match, 'goblins', 'step', { to: { x: 7, y: 5 } });
    expect(asked(stepped.match)).toBe('goblin1');
  });

  it('strikes at a creature that Stands once it is up, so with no bonus against it', () => {
    // The fighter trips the goblin, then a total of 14 against AC 16: a hit only if the goblin were still off-guard.
    const base = { perception: 5, fortitude: 7, reflex: 6, will: 3, athletics: 17, intimidation: 3, melee: 9, ranged: 6, spell: 0 };
    const { match, of, cond } = begin(melee({}, { freeHand: true, base }), [20, 1, 5, 5]);
    choose(match, 'heroes', 'trip', { target: 'goblin1' });
    expect(cond('goblin1', 'prone')).toBe(1);
    end(match, 'heroes');
    choose(match, 'goblins', 'stand');
    expect(asked(match)).toBe('fighter');
    expect(cond('goblin1', 'prone')).toBe(0);
    choose(match, 'heroes', 'reactiveStrike');
    expect(of('goblin1').hp).toBe(200);
  });

  it('disrupts a spell with a critical Reactive Strike, and still spends its slot', () => {
    const doc = setup({ cleric: { pos: [6, 5] }, goblin1: { pos: [5, 5], reactiveStrike: true } });
    const { match, of } = begin(doc, [20, 1, 20, 1]);
    choose(match, 'heroes', 'cast', { spell: 'fear', target: 'goblin1' });
    choose(match, 'goblins', 'reactiveStrike');
    expect(of('cleric')).toMatchObject({ slots: 1, actions: 1 });
    expect(asked(match)).toBe('cleric');
    expect((match.log as any[]).filter((e) => e.t === 'roll')).toHaveLength(4);
  });

  it('blocks its Hardness of physical damage with a raised shield, for a reaction', () => {
    const { match, of } = begin(melee({}, { hpFull: 20 }), [20, 1, 15, 6]);
    choose(match, 'heroes', 'raiseShield');
    end(match, 'heroes');
    choose(match, 'goblins', 'strike', slicer);
    choose(match, 'heroes', 'shieldBlock');
    expect(of('fighter')).toMatchObject({ hp: 19, reaction: 0 });
  });

  it('adds weakness to damage and takes resistance from it', () => {
    const hurt = (extra: Partial<Creature>) => {
      const { match, of } = begin(melee(extra), [20, 1, 10, 5]);
      choose(match, 'heroes', 'strike', sword);
      return 200 - of('goblin1').hp;
    };
    expect([hurt({}), hurt({ weak: { slashing: 3 } }), hurt({ resist: { slashing: 3 } })]).toEqual([9, 12, 6]);
  });
});

describe('spells', () => {
  it('aims Electric Arc at a second creature and rolls its damage once', () => {
    const doc = setup({ cleric: { pos: [5, 5] }, goblin1: { pos: [9, 5] }, goblin2: { pos: [9, 6] } });
    const { match, of } = begin(doc, [20, 1, 1, 1, 1, 9, 9]);
    choose(match, 'heroes', 'cast', { spell: 'electricArc', target: 'goblin1' });
    choose(match, 'heroes', 'alsoAim', { target: 'goblin2' });
    expect([of('goblin1').hp, of('goblin2').hp]).toEqual([4, 4]);
  });

  it('runs out of Fear after two casts, and keeps its cantrip', () => {
    const doc = setup({ cleric: { pos: [5, 5], slots: 0 }, goblin1: { pos: [9, 5] } });
    const spells = options(begin(doc, [20, 1]).match).filter((o) => o.intent === 'cast').map((o) => o.params.spell);
    expect([...new Set(spells)]).toEqual(['electricArc']);
  });

  it('heals every creature within 30 feet with three actions, friend and foe', () => {
    const doc = setup({ fighter: { pos: [2, 5], hp: 10 }, cleric: { pos: [1, 5] }, goblin1: { pos: [4, 5], hpFull: 20, hp: 2 } });
    const { match, of } = begin(doc, [2, 20, 1, 5]);
    choose(match, 'heroes', 'heal', { actions: 3 });
    expect([of('fighter').hp, of('goblin1').hp, of('cleric').actions]).toEqual([15, 7, 0]);
    expect(of('cleric').font).toBe(3);
  });
});

describe('what a creature is told (INV-6)', () => {
  const behavior = behaviorsFor(registry).byName.get('skirmisher')!;

  /** What the goblins' driver is given over its first turn, with the fighter as given. */
  function turn(fighter: Partial<Creature>): CapturedDecision[] {
    const { match } = begin(melee({}, fighter), [1, 20, 2, 2]);
    const capture = () => (match.advance(), captureDecision(match, behavior));
    const given = [capture()];
    choose(match, 'goblins', 'demoralize', { target: 'fighter' });
    given.push(capture());
    return given;
  }

  it("does not give away a foe's Hit Points, its Reactive Strike or its shield's Hardness", () => {
    const plain = turn({});
    expect(firstDifference(plain, turn({ hpFull: 90 }))).toBeNull();
    expect(firstDifference(plain, turn({ reactiveStrike: false }))).toBeNull();
    expect(firstDifference(plain, turn({ shieldHardness: 9 }))).toBeNull();
  });

  it('does give away where a foe stands, which anyone can see (control)', () => {
    expect(firstDifference(turn({}), turn({ pos: [6, 6] }))).not.toBeNull();
  });

  it.each([['goblin1', 'contact', 'goblin1', 'goblins'], ['fighter', 'known', 'known', 'heroes']])(
    'tells the fighter when only the side of %s changes', (id, report, key, side) => {
      const doc = melee();
      doc.seats.referee = { referee: true };
      const { match } = begin(doc, [20, 1]);
      match.author('referee', [{ set: { id, field: 'side', value: 'third' } }]);
      choose(match, 'heroes', 'raiseShield');
      match.advance();
      const told = match.log.filter((e) => e.t === 'observe' && e.agent === 'fighter' && e.report === report && e.key === key);
      expect(told).toMatchObject([{ fields: { side } }, { fields: { side: 'third' } }]);
    },
  );

  it('does not say whether a foe has spent its reaction', () => {
    const contacts = (reaction: boolean) => {
      const { match } = begin(melee(), [1, 20, 2]);
      choose(match, 'goblins', 'stride', { to: { x: 6, y: 6 } });
      choose(match, 'heroes', reaction ? 'reactiveStrike' : 'pass');
      match.advance();
      return captureDecision(match, behavior);
    };
    expect(contacts(true)).toEqual(contacts(false));
  });

  it("keeps another creature's numbers out of an engine's view of it, and shows its own", () => {
    const { match } = begin(melee(), [20, 1]);
    choose(match, 'heroes', 'raiseShield');
    match.advance();
    const seen = (viewer: string, of: string) => Object.keys((match.agentView(viewer).entities[of] as any).fields).sort();
    expect(seen('goblin1', 'fighter')).toEqual(['defeated', 'hero', 'name', 'pos', 'seat', 'side']);
    expect(seen('fighter', 'fighter')).toEqual(expect.arrayContaining(['hp', 'ac', 'base', 'reaction', 'reactiveStrike', 'shieldHardness', 'font']));
    const shields = Object.values(match.agentView('goblin1').entities).filter((e: any) => e.kind === 'effect') as any[];
    expect(shields.map((e) => [e.fields.condition, 'acBonus' in e.fields])).toEqual([['shieldRaised', false]]);
  });
});

describe('the cleric of `vanguard`', () => {
  const vanguard = behaviorsFor(registry).byName.get('vanguard')!;
  /** What it does first, with the fighter beside it at these Hit Points of 20 and a goblin far off. */
  const does = (hp: number) => {
    const { match } = begin(setup({ cleric: { pos: [2, 5] }, fighter: { pos: [1, 5], hp }, goblin1: { pos: [14, 5] } }), [1, 20, 2]);
    expect(asked(match)).toBe('cleric');
    expect(intents(match)).toContain('heal');
    const { options: open } = match.request();
    const scores = match.explainChoice(vanguard).options.map(({ score }) => score);
    return open[scores.indexOf(Math.max(...scores))];
  };

  it('leaves a scratch, and heals a friend that is down to half', () => {
    for (const hp of [19, 15, 11]) expect(does(hp).intent, `${hp} of 20`).not.toBe('heal');
    for (const hp of [10, 3]) expect(does(hp), `${hp} of 20`).toMatchObject({ intent: 'heal', params: { target: 'fighter', actions: 2 } });
  });
});
