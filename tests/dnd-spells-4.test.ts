// The spells from Mending to Shillelagh that matter in a fight (SRD 5.2), from content. Each test names the rule units
// it covers in the ledger by its title.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { readYaml } from '../src/load.ts';
import { act, at, duel, has, used } from './dnd-spells-4.ts';
import { fields, rule, signals, table, value } from './dnd-table.ts';
import { read } from './helpers.ts';

describe('the spells-4 modules', () => {
  it('are listed by the ruleset', () => {
    const { modules } = readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] };
    expect(modules).toEqual(expect.arrayContaining(['spells-4', 'spells-4-places', 'spells-4-beings']));
  });
});

describe('a Death Ward', () => {
  it('stops Power Word Kill, and is used up', () => {
    const match = duel(['power-word-kill'], [], { knows: ['death-ward'], fields: { hp: 10, castsAs: 9 } });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'cast', { spell: 'death-ward', target: 'b' });
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 'power-word-kill', target: 'b' });
    expect([fields(match, 'b').hp, fields(match, 'b').dead, Object.values(match.state.entities).filter((e) => e.kind === 'effect').length]).toEqual([10, false, 0]);
  });
});

/** A field of each effect that has one set. */
const marks = (match: Match, field: string) => Object.values(match.state.entities).map((e: any) => e.fields?.[field]).filter(Boolean);

/** `b` casts nothing and hits `a` with a club from beside it. */
const melee = (match: Match) => {
  act(match, 'a', 'endTurn');
  act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
};

describe('Mirror Image', () => {
  const cast = (rolls: number[], b = {}) => {
    const match = duel(['mirror-image'], rolls, { at: [2, 2], wields: ['club'], ...b });
    act(match, 'a', 'cast', { spell: 'mirror-image', target: 'a' });
    return match;
  };

  it('shifts a hit to a duplicate on a 3 or higher, and ends with the last', () => {
    const match = cast([15, 1, 2, 3]);
    melee(match);
    expect(value(match, 'a', 'hp')).toBe(22);
    expect(marks(match, 'images')).toEqual([2]);
  });

  it('lets the hit through when every die is under 3', () => {
    const match = cast([15, 1, 2, 1, 4]);
    melee(match);
    expect(value(match, 'a', 'hp')).toBeLessThan(22);
  });

  it('ends when the third duplicate is destroyed', () => {
    const match = cast([15, 6, 6, 6, 15, 6, 6, 15, 6]);
    for (let i = 0; i < 3; i++) {
      act(match, 'a', 'endTurn');
      act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
      act(match, 'b', 'endTurn');
    }
    expect(value(match, 'a', 'hp')).toBe(22);
    expect(value(match, 'a', 'effects')).toEqual([]);
  });

  it('does nothing against a creature that is Blinded or has Truesight', () => {
    const match = cast([15, 4], { fields: { truesight: 30 } });
    melee(match);
    expect(value(match, 'a', 'hp')).toBeLessThan(22);
  });
});

const creature = (id: string) => `all.creature.filter(c, c.id == '${id}')[0]`;
const sight = (match: Match) => read(match.registry, match.scenario, match.state, `sees(${creature('a')}, ${creature('b')})`);

describe('Mind Spike', () => {
  const cast = (rolls: number[], b = {}) => {
    const match = duel(['mind-spike'], rolls, b);
    act(match, 'a', 'cast', { spell: 'mind-spike', target: 'b' });
    return match;
  };

  it('keeps the target from hiding from the caster or gaining from Invisible against it', () => {
    const match = cast([1, 1, 1, 1]);
    expect(fields(match, 'b').exposedTo).toEqual(['a']);
    expect(value(match, 'b', 'hp')).toBe(19);
    rule(match, 'b', 'inflict', { condition: 'invisible', by: '', lasts: 0 });
    expect(sight(match)).toBe(true);
  });

  it('tells the caster where the target is', () => {
    const match = cast([1, 1, 1, 1]);
    act(match, 'a', 'endTurn');
    expect(match.log.some((e: any) => e.t === 'observe' && e.report === 'quarry')).toBe(true);
  });

  it('ends on a successful save', () => {
    const match = cast([4, 4, 4, 20]);
    expect(fields(match, 'b').exposedTo).toEqual([]);
    expect(value(match, 'a', 'concentrating')).toBe(false);
  });
});

describe('Phantasmal Force', () => {
  const cast = (rolls: number[]) => {
    const match = duel(['phantasmal-force'], rolls);
    act(match, 'a', 'cast', { spell: 'phantasmal-force', target: 'b' });
    return match;
  };

  it('leaves a failed saver alone to perceive the phantasm', () => {
    const match = cast([1]);
    act(match, 'a', 'endTurn');
    // It takes it for something real, so nothing it is told says that it is not.
    const seen = match.log.filter((e: any) => e.t === 'observe' && e.report === 'solid') as any[];
    expect([...new Set(seen.map((e) => e.agent))]).toEqual(['b']);
  });

  it('deals 2d8 Psychic on each of the caster’s turns while the target is by the phantasm', () => {
    const match = cast([1, 4, 5]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(13);
  });

  it('ends when a Study action sees through it', () => {
    const match = cast([1, 20]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'studyIllusion');
    expect(value(match, 'a', 'concentrating')).toBe(false);
  });
});

describe('Phantasmal Killer', () => {
  it('deals the damage again at the end of each turn the save fails', () => {
    const match = duel(['phantasmal-killer'], [1, 1, 1, 1, 1, 1, 2, 2, 2, 2]);
    act(match, 'a', 'cast', { spell: 'phantasmal-killer', target: 'b' });
    expect(value(match, 'b', 'hp')).toBe(18);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(value(match, 'b', 'hp')).toBe(10);
  });
});

describe('Modify Memory', () => {
  const cast = (rolls: number[] = [1]) => {
    const match = duel(['modify-memory', 'fire-bolt'], rolls);
    act(match, 'a', 'cast', { spell: 'modify-memory', target: 'b' });
    return match;
  };

  it('leaves the target Charmed, Incapacitated and in a trance that damage ends', () => {
    const match = cast();
    expect(has(match)).toEqual(expect.arrayContaining(['charmed', 'incapacitated']));
    rule(match, 'b', 'hurt', { amount: 1, damageType: 'fire' });
    expect(has(match)).toEqual([]);
  });

  it('ends when another spell targets the creature', () => {
    const match = cast([1, 15, 1, 1, 1, 1]);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'cast', { spell: 'fire-bolt', target: 'b' });
    expect(has(match)).toEqual([]);
  });
});

describe('Ray of Enfeeblement', () => {
  it('has a failed saver subtract 1d8 from its damage', () => {
    const match = duel(['ray-of-enfeeblement'], [1, 15, 15, 6, 4], { at: [2, 2], wields: ['club'] });
    act(match, 'a', 'cast', { spell: 'ray-of-enfeeblement', target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'attack', { weapon: 'club', target: 'a' });
    // 6 on the club, plus 3 Strength, less a 4.
    expect(value(match, 'a', 'hp')).toBe(17);
  });
});

describe('Ray of Sickness', () => {
  it('poisons the target until the end of the caster’s next turn', () => {
    const match = duel(['ray-of-sickness'], [15, 1, 1]);
    act(match, 'a', 'cast', { spell: 'ray-of-sickness', target: 'b' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(has(match)).toContain('poisoned');
    act(match, 'a', 'endTurn');
    expect(has(match)).not.toContain('poisoned');
  });
});

describe('Resistance', () => {
  it('takes 1d4 from damage of the chosen type once a turn', () => {
    const match = duel(['resistance'], [3]);
    act(match, 'a', 'cast', { spell: 'resistance', target: 'a' });
    act(match, 'a', 'pickWard', { choice: 'fire' });
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    expect(value(match, 'a', 'hp')).toBe(20);
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    expect(value(match, 'a', 'hp')).toBe(15);
  });
});

describe('Sanctuary', () => {
  it('loses the attack of one that fails a Wisdom save', () => {
    const match = duel(['sanctuary'], [15, 1], { at: [2, 2], wields: ['club'] });
    act(match, 'a', 'cast', { spell: 'sanctuary', target: 'a' });
    melee(match);
    expect(value(match, 'a', 'hp')).toBe(22);
  });

  it('does not ward against an area', () => {
    const match = duel(['sanctuary'], Array(9).fill(1), { knows: ['blast'], fields: { castsAs: 5 } });
    act(match, 'a', 'cast', { spell: 'sanctuary', target: 'a' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'castAt', { spell: 'blast', mark: 'a' });
    expect(value(match, 'a', 'hp')).toBeLessThan(22);
  });
});

describe('Searing Smite', () => {
  it('ends on a successful save after a burn', () => {
    const match = duel(['searing-smite'], [15, 4, 3, 2, 20], { at: [2, 2] }, { wields: ['club'] });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    act(match, 'a', 'castRider', { spell: 'searing-smite' });
    act(match, 'a', 'endTurn');
    expect(value(match, 'b', 'effects')).toEqual([]);
  });
});

describe('Shillelagh', () => {
  const held = () => duel(['shillelagh'], [15, 5], { at: [2, 2] }, { wields: ['club'], fields: { castsAs: 1, castingAbility: 'wis', ability: { str: 8, dex: 14, con: 12, int: 10, wis: 18, cha: 8 } } });

  it('uses the spellcasting ability and a d8 for a held Club', () => {
    const match = held();
    act(match, 'a', 'cast', { spell: 'shillelagh', target: 'a' });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    const rolls = match.log.filter((e: any) => e.t === 'roll').slice(-1) as any[];
    expect(rolls[0].d).toBe(8);
    expect(value(match, 'b', 'hp')).toBe(22 - 9);
  });

  it('rolls a larger die as the caster grows', () => {
    const die = (castsAs: number) => {
      const match = duel(['shillelagh'], [15, 1, 1], { at: [2, 2] }, { wields: ['club'], fields: { castsAs } });
      act(match, 'a', 'cast', { spell: 'shillelagh', target: 'a' });
      act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
      const roll = match.log.filter((e: any) => e.t === 'roll').slice(-1)[0] as any;
      return [roll.n, roll.d];
    };
    expect([die(5), die(11), die(17)]).toEqual([[1, 10], [1, 12], [2, 6]]);
  });

  it('ends if the caster lets go of the weapon', () => {
    const match = held();
    act(match, 'a', 'cast', { spell: 'shillelagh', target: 'a' });
    act(match, 'a', 'stow', { weapon: 'club' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    act(match, 'a', 'draw', { weapon: 'club' });
    act(match, 'a', 'attack', { weapon: 'club', target: 'b' });
    expect((match.log.filter((e: any) => e.t === 'roll').slice(-1) as any[])[0].d).toBe(6);
  });
});

describe('Protection from Evil and Good, on one already charmed', () => {
  it('gives Advantage on new saves against it', () => {
    const match = table(
      [{ id: 'a', side: 'red', at: [1, 2], knows: ['protection-from-evil-and-good'], fields: { castsAs: 3 } }, { id: 'b', side: 'blue', at: at(6), fields: { creatureType: 'fiend' } }],
      { initiative: [20, 1], entities: [...used(['protection-from-evil-and-good']), { id: 'water', kind: 'item', fields: { name: 'water', componentFor: 'protection-from-evil-and-good' } }, { id: 'spellbound', kind: 'effect', fields: { condition: 'charmed', source: 'b', ends: 'saveAtTurnEnd', save: 'wis', dc: 15 } }],
        links: [{ rel: 'holds', from: 'a', to: 'water' }, { rel: 'affects', from: 'spellbound', to: 'a' }] },
    );
    act(match, 'a', 'cast', { spell: 'protection-from-evil-and-good', target: 'a' });
    expect(fields(match, 'spellbound').saveEdge).toBe(1);
  });
});

describe('Protection from Evil and Good', () => {
  it('keeps the named types from charming or frightening the target', () => {
    const match = table(
      [{ id: 'a', side: 'red', at: [1, 2], knows: ['protection-from-evil-and-good'], fields: { castsAs: 3 } }, { id: 'b', side: 'blue', at: at(6), fields: { creatureType: 'fiend' } }],
      { initiative: [20, 1], entities: [...used(['protection-from-evil-and-good']), { id: 'water', kind: 'item', fields: { name: 'water', componentFor: 'protection-from-evil-and-good' } }],
        links: [{ rel: 'holds', from: 'a', to: 'water' }] },
    );
    act(match, 'a', 'cast', { spell: 'protection-from-evil-and-good', target: 'a' });
    rule(match, 'a', 'inflict', { condition: 'frightened', by: 'b', lasts: 0 });
    expect(value(match, 'a', 'conditions')).toEqual([]);
  });
});

describe('Mind Blank', () => {
  it('leaves nothing to read, charm or harm the mind of the target', () => {
    const match = duel(['mind-blank']);
    act(match, 'a', 'cast', { spell: 'mind-blank', target: 'a' });
    rule(match, 'a', 'inflict', { condition: 'charmed', by: 'b', lasts: 0 });
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'psychic' });
    expect(value(match, 'a', 'hp')).toBe(22);
    expect(value(match, 'a', 'conditions')).toEqual([]);
    expect(value(match, 'a', 'hiddenFromDivination')).toBe(true);
  });
});

describe('the power words', () => {
  it('restores all Hit Points and lets a Prone target stand with its Reaction', () => {
    const match = duel(['power-word-heal'], [], { side: 'red' });
    rule(match, 'b', 'hurt', { amount: 15, damageType: 'fire' });
    rule(match, 'b', 'inflict', { condition: 'prone', by: '', lasts: 0 });
    act(match, 'a', 'cast', { spell: 'power-word-heal', target: 'b' });
    act(match, 'b', 'riseFree');
    expect(value(match, 'b', 'hp')).toBe(22);
    expect(has(match)).toEqual([]);
  });

  it('kills a target with 100 Hit Points or fewer', () => {
    const match = duel(['power-word-kill']);
    act(match, 'a', 'cast', { spell: 'power-word-kill', target: 'b' });
    expect(value(match, 'b', 'dead')).toBe(true);
  });

  it('stuns a target with 150 Hit Points or fewer', () => {
    const match = duel(['power-word-stun']);
    act(match, 'a', 'cast', { spell: 'power-word-stun', target: 'b' });
    expect(has(match)).toContain('stunned');
  });
});

describe('Regenerate', () => {
  it('restores 1 Hit Point at the start of each of the target’s turns, and regrows parts after 2 minutes', () => {
    const match = duel(['regenerate'], [1, 1, 1, 1]);
    rule(match, 'a', 'hurt', { amount: 21, damageType: 'fire' });
    // It takes a minute to cast.
    act(match, 'a', 'beginCast', { spell: 'regenerate' });
    rule(match, 'a', 'advanceTime', { seconds: 60 });
    act(match, 'a', 'cast', { spell: 'regenerate', target: 'a' });
    expect(value(match, 'a', 'hp')).toBe(20);
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(value(match, 'a', 'hp')).toBe(21);
    rule(match, 'a', 'advanceTime', { seconds: 120 });
    expect(value(match, 'a', 'missingParts')).toBe(false);
  });
});

describe('Prismatic Spray', () => {
  const spray = (rolls: number[]) => {
    const match = duel(['prismatic-spray'], rolls, {}, { fields: { slots: { '7': 1 }, castsAs: 0 } });
    act(match, 'a', 'castAt', { spell: 'prismatic-spray', mark: 'b' });
    return match;
  };

  it('rolls a d8 for each creature, and a ray from 1 to 5 deals 12d6 of one type', () => {
    const match = spray([20, 4, ...Array(12).fill(1)]);
    expect(value(match, 'b', 'hp')).toBe(22 - 6);
    expect(signals(match, 'spell.aimed')).toHaveLength(1);
  });

  it('a ray’s damage takes what a feature adds to a spell’s roll', () => {
    const poison = { ownSorcererLevel: 6, sorcererElement: 'poison', ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 } };
    const match = duel(['prismatic-spray'], [20, 4, ...Array(12).fill(1)], {}, { fields: { slots: { '7': 1 }, castsAs: 0, ...poison } });
    act(match, 'a', 'castAt', { spell: 'prismatic-spray', mark: 'b' });
    // Half of 12 and Charisma's 3.
    expect(value(match, 'b', 'hp')).toBe(22 - 7);
  });

  it('strikes with two rays on an 8', () => {
    const match = spray([1, 8, 1, 2, ...Array(24).fill(1)]);
    expect(value(match, 'b', 'hp')).toBe(0);
  });

  it('turns a creature that fails the indigo save three times to stone', () => {
    const match = spray([1, 6, 1, 1, 1]);
    expect(has(match)).toContain('restrained');
    for (let i = 0; i < 3; i++) {
      act(match, 'a', 'endTurn');
      act(match, 'b', 'endTurn');
    }
    expect(has(match)).toContain('petrified');
  });

  it('sends a creature that fails both violet saves to another plane', () => {
    const match = spray([1, 7, 1]);
    expect(has(match)).toContain('blinded');
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    expect(value(match, 'b', 'plane')).toBe('away');
  });
});

describe('Meteor Swarm', () => {
  it('affects a creature in several Spheres once', () => {
    const match = table(
      [{ id: 'a', side: 'red', at: [1, 2], knows: ['meteor-swarm'], fields: { slots: { '9': 1 }, noMaterial: true } }, { id: 'b', side: 'blue', at: at(6) }],
      { rolls: [...Array(20).fill(1), ...Array(20).fill(1), 1, 1], initiative: [20, 1], space: { width: 40, height: 5, levels: 4 }, entities: used(['meteor-swarm']) },
    );
    act(match, 'a', 'castSwarm', { target: 'b' });
    act(match, 'a', 'stopAiming');
    expect(signals(match, 'spell.aimed').map((s) => s.target.id ?? s.target)).toEqual(['a', 'b']);
  });

  it('destroys an object with its fire, and has nothing left of it to crush', () => {
    const crate = { id: 'crate', kind: 'thing', fields: { name: 'crate', material: 'wood', size: 'small', lies: [{ x: 25, y: 3, z: 0 }] } };
    const match = table(
      [{ id: 'a', side: 'red', at: [1, 2], knows: ['meteor-swarm'], fields: { slots: { '9': 1 }, noMaterial: true } }, { id: 'b', side: 'blue', at: [25, 2] }],
      { rolls: Array(60).fill(6), initiative: [20, 1], space: { width: 40, height: 5, levels: 4 }, entities: [...used(['meteor-swarm']), crate] },
    );
    act(match, 'a', 'castSwarm', { target: 'b' });
    act(match, 'a', 'stopAiming');
    expect(match.state.entities.crate).toBeUndefined();
  });
});
