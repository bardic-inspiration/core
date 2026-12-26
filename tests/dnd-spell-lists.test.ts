// Content against every spell of the SRD 5.2.1: none missing, and each of its level, school and class lists.

import { describe, expect, it } from 'vitest';
import { readContent, readYaml } from '../src/load.ts';
import { registry } from './dnd-table.ts';

interface Spell {
  name: string;
  level: number;
  school: string;
  classes: string[];
}

const srd = readYaml('tests/fixtures/dnd-spell-lists.yaml') as Spell[];
const content = [...readContent(registry, 'dnd-5e-2024').entries.values()].filter((entry) => entry.kind === 'spell').map((entry) => entry.fields as unknown as Spell);
/** The entries on a class's list. A spell's choices and bursts are entries on none. */
const listed = content.filter((spell) => spell.classes?.length);
/** A spell that works one of several ways may list each, named for it: `Levitate (object)`. */
const nameOf = (spell: Spell) => spell.name.replace(/ \([^)]*\)$/, '');

/** The spells no content has yet: those from G to Z, and Hunter's Mark, which comes with the Ranger (#402). */
const TO_COME = [
  'Geas', 'Greater Invisibility', 'Guidance', 'Guiding Bolt', 'Heal', 'Hellish Rebuke', 'Hex', 'Hold Monster', "Hunter's Mark", 'Ice Storm',
  'Incendiary Cloud', 'Inflict Wounds', 'Insect Plague', 'Legend Lore', 'Lesser Restoration', 'Lightning Bolt', 'Locate Animals or Plants',
  'Longstrider', 'Mass Cure Wounds', 'Mass Healing Word', 'Mass Suggestion', 'Nondetection', 'Poison Spray', 'Produce Flame',
  'Protection from Energy', 'Protection from Poison', 'Raise Dead', 'Revivify', 'Shatter', 'Shield of Faith', 'Shining Smite',
  'Spiritual Weapon', 'Starry Wisp', 'Stoneskin', 'Suggestion', 'Sunbeam', 'Telepathic Bond', 'Tongues', 'True Seeing', 'Vicious Mockery',
  'Vitriolic Sphere',
];

describe('the SRD’s spell lists', () => {
  it('has all 339 spells in the fixture', () => {
    expect([srd.length, new Set(srd.map((spell) => spell.name)).size]).toEqual([339, 339]);
  });

  it('content has every spell of the SRD', () => {
    const has = new Set(listed.map(nameOf));
    expect(srd.map((spell) => spell.name).filter((name) => !has.has(name))).toEqual(TO_COME);
  });

  it('each is of its level and school, and on the lists the SRD puts it on and no other', () => {
    const wrong = listed.flatMap((spell) => {
      const is = srd.find((one) => one.name === nameOf(spell));
      const told = `${spell.level} ${spell.school} ${[...spell.classes].sort()}`;
      const due = is && `${is.level} ${is.school} ${is.classes}`;
      return told === due ? [] : [`${spell.name}: ${told}, not ${due}`];
    });
    expect(wrong).toEqual([]);
  });
});
