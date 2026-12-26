// The classes together, with the ruleset's own content: each is built by its preset and put into a fight on a map with
// height, and what two classes give one character is held to what the SRD allows.

import { describe, expect, it } from 'vitest';
import { loadScenario, Match } from '../src/index.ts';
import { built, catalogues, CLASSES, finish, libraryFor, play, PRESETS, reg, scenario, type Cls } from './dnd-party.ts';

describe('each class, built by its preset', () => {
  // One case a level, so that each is timed by itself.
  it.each([1, 5, 20])('at level %i, fights beside the others', (level) => {
    for (let at = 0; at < CLASSES.length; at += 4) {
      const party = CLASSES.slice(at, at + 4);
      const library = libraryFor(party, level);
      const heroes = party.map((cls) => built(library, cls, level));
      expect(play(library, heroes, level, 8)).toBe(8);
    }
  }, 60_000);
});

describe('the spells a preset prepares', () => {
  const book = (cls: Cls, level: number) => {
    const { fields } = built(libraryFor([cls], level), cls, level).entities.find(({ id }) => id === 'hero') as { fields: Record<string, any> };
    return { ids: fields.preparedBy[cls] as string[], fields };
  };

  it('are what the class is known for at its level, not the first of the alphabet', () => {
    expect(book('wizard', 5).ids).toEqual(expect.arrayContaining(['shield', 'fireball', 'counterspell', 'misty-step']));
    const { ids, fields } = book('wizard', 20);
    expect(ids).toEqual(expect.arrayContaining(['shield', 'meteor-swarm', 'wish', 'time-stop', 'disintegrate']));
    expect([fields.signatures, ids.filter((id) => ['animate-dead', 'antimagic-field'].includes(id))]).toEqual([['fireball', 'counterspell'], []]);
    expect(book('cleric', 5).ids).toEqual(expect.arrayContaining(['spirit-guardians', 'spiritual-weapon', 'healing-word']));
  });

  it('change by one a level, for a class that may change no more, and are as many as the level lets it prepare', () => {
    const [before, after] = [book('sorcerer', 16), book('sorcerer', 17)];
    expect(before.ids.filter((id) => !after.ids.includes(id)).length).toBeLessThanOrEqual(1);
    // Six cantrips, and 19 spells beside those that are always prepared.
    expect([after.ids.length, after.ids.includes('meteor-swarm')]).toEqual([25, true]);
    expect(after.fields.sorcererMetamagic.slice(0, 2)).toEqual(['quickened', 'empowered']);
  });
});

describe('a Fighting Style from two classes', () => {
  it('is not one feat taken twice: a Paladin’s preset leaves Defense to the Fighter it had it from', () => {
    const library = libraryFor(['fighter', 'paladin'], 1);
    const doc = scenario({
      build: true, entities: catalogues,
      slots: { hero: { kind: 'creature', fields: { seat: 'player', pos: [0, 0, 0], building: true, xp: 900, ability: { str: 15, dex: 13, con: 14, int: 8, wis: 10, cha: 15 } } } },
    });
    const match = finish(new Match(reg, loadScenario(reg, doc, { content: library, entrants: { hero: built(library, 'fighter', 1) } }), 1), PRESETS.paladin, 2);
    const feats = (match.state.entities.hero.fields as Record<string, any>).ownFeats as string[];
    expect(feats.filter((feat) => feat === 'defense')).toEqual(['defense']);
    expect(feats.length).toBe(new Set(feats).size);
  });
});
