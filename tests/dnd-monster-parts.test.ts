// What each shipped stat block has beside its numbers, held to the SRD 5.2.1's own list of it
// (tests/fixtures/dnd-monsters/parts.yaml): its skills, and each trait, action and spell, built or named in a unit of the
// ledger that says why not.

import { describe, expect, it } from 'vitest';
import { readYaml } from '../src/load.ts';

type Fields = Record<string, any>;
interface Entry { kind: string; fields: Fields; links?: { rel: string; to: string }[] }
interface Parts { tag?: string; skills?: Record<string, number>; traits?: string[]; actions?: string[]; bonus?: string[]; reactions?: string[]; legendary?: string[]; spells?: Record<string, string[]> }

const PARTS = readYaml('tests/fixtures/dnd-monsters/parts.yaml') as Record<string, Parts>;
const FILES = ['monsters', 'druid', 'warlock', 'weapons', 'spells', 'spells-1', 'spells-2', 'spells-3', 'spells-4', 'spells-5', 'spells-plain-a', 'spells-plain-b'];
const CONTENT: Record<string, Entry> = Object.assign({}, ...FILES.map((file) => (readYaml(`rulesets/dnd-5e-2024/content/${file}.yaml`) as { entries: object }).entries));
const UNITS = new Map((readYaml('rulesets/dnd-5e-2024/ledger.yaml') as { units: { id: string; status: string; reason?: string }[] }).units.map((unit) => [unit.id, unit]));

/** The entry of a block: its own, the form of Pact of the Chain, the familiar, or the undead that Create Undead raises. */
const idOf = (name: string) => [`${name}-stats`, `pact-${name}`, `familiar-${name}`, `raised-${name}`].find((id) => CONTENT[id])!;
const ABILITY: Record<string, string> = {
  acrobatics: 'dex', arcana: 'int', deception: 'cha', history: 'int', insight: 'wis', medicine: 'wis', nature: 'int',
  perception: 'wis', performance: 'cha', persuasion: 'cha', religion: 'int', stealth: 'dex', survival: 'wis',
};
const proficiency = (cr: string) => (cr.includes('/') ? 2 : 2 + Math.floor((Math.max(1, Number(cr)) - 1) / 4));

/** The traits, and the actions that are no attack or action of their own, by what in a block is each of them. */
const BUILT: Record<string, (block: Fields) => unknown> = {
  Multiattack: (b) => b.multiattack, Spellcasting: (b) => b.lendsKnown, 'Pack Tactics': (b) => b.packTactics, 'Nimble Escape': (b) => b.nimbleEscape,
  Regeneration: (b) => b.regenerates, Charge: (b) => b.charger, 'Undead Fortitude': (b) => b.traits.includes('undeadFortitude'),
  'Incorporeal Movement': (b) => b.traits.includes('incorporeal'), 'Sunlight Sensitivity': (b) => b.traits.includes('sunlightSensitivity'),
  Swarm: (b) => b.traits.includes('swarm'), 'Ignited Illumination': (b) => b.snuffs, 'Magic Resistance': (b) => b.traits.includes('magicResistance'),
  'Earth Glide': (b) => b.traits.includes('earthGlide'), 'Siege Monster': (b) => b.traits.includes('siege'), Illumination: (b) => b.sheds,
  'Water Susceptibility': (b) => b.traits.includes('waterlogged'), 'Bloodied Fury': (b) => b.traits.includes('bloodiedFury'), 'Spider Climb': (b) => b.spiderClimb,
  Amphibious: (b) => b.traits.includes('amphibious'), 'Legendary Resistance': (b) => b.legendaryResistance === 3 && b.lairResistance === 1 && b.lairUses === 1,
  Teleport: (b) => b.teleports, 'Standing Leap': (b) => b.standingLeap, Swallow: (b) => b.swallowDice, 'Fire Absorption': (b) => b.absorbs,
  'Immutable Form': (b) => b.immutable, 'Ice Wall': (b) => b.lendsAt['wall-of-ice'] === 8, Flyby: (b) => b.traits.includes('flyby'),
  Agile: (b) => b.traits.includes('agile'), Parry: (b) => b.parry, 'Shape-Shift': (b) => b.forms, Etherealness: (b) => b.lendsKnown.includes('etherealness'),
  'Ethereal Sight': (b) => b.traits.includes('ethereal'), 'Divine Aid': (b) => b.daily.divineAid, 'Misty Step': (b) => b.daily['misty-step'] === 3,
  'Protective Magic': (b) => b.daily['protective-magic'] === 3, 'Vampire Weakness': (b) => b.sunburn, 'Deathless Agility': (b) => b.quick,
  'Hold Breath': (b) => b.holdsBreath, Rampage: (b) => b.rampage, Compression: (b) => b.amorphous, 'Water Breathing': (b) => b.traits.includes('waterBreathing'),
  'Running Leap': (b) => b.longLeap, Leap: (b) => b.leaps, Abduct: (b) => b.traits.includes('abductor'), 'Limited Amphibiousness': (b) => b.traits.includes('amphibious'),
  'Aquatic Charge': (b) => b.swimsAt, Amorphous: (b) => b.amorphous, 'Corrosive Form': (b) => b.traits.includes('corrodesWeapons'),
  Freeze: (b) => b.traits.includes('freezes'), 'Water Form': (b) => b.amorphous && b.traits.includes('fireForm'), 'Air Form': (b) => b.amorphous && b.traits.includes('fireForm'),
  Invisibility: (b) => b.traits?.includes('invisible') || [...(b.lends ?? []), ...(b.lendsKnown ?? [])].includes('imp-invisibility'),
  'Blood Frenzy': (b) => b.parts.some((part: Fields) => part.edgeIf?.includes('hurt')),
};
/** What isn't built, by the unit that says why. */
const LEFT: Record<string, string> = {
  'troll/Loathsome Limbs': 'monster.loathsome-limbs', 'giant-spider/Web Walker': 'monster.trait.web-walker', 'spider/Web Walker': 'monster.trait.web-walker',
  'ice-devil/Diabolical Restoration': 'monster.trait.restoration', 'ghost/Possession': 'monster.possession', 'sea-hag/Coven Magic': 'monster.trait.coven-magic',
  'octopus/Ink Cloud': 'animal.action.ink-cloud', 'sahuagin-warrior/Shark Telepathy': 'monster.shark-telepathy', 'treant/Animate Trees': 'monster.animate-trees',
  'adult-white-dragon/Ice Walk': 'monster.trait.ice-walk-terrain', 'sphinx-of-lore/Inscrutable': 'monster.trait.inscrutable', 'cat/Jumper': 'animal.trait.jumper',
  'raven/Mimicry': 'monster.trait.mimicry', 'sphinx-of-wonder/Burst of Ingenuity': 'monster.burst-of-ingenuity', 'sprite/Heart Sight': 'monster.heart-sight',
};

describe('what each stat block has beside its numbers', () => {
  it('is in the fixture for every block with numbers', () => {
    const numbered = Object.keys(readYaml('tests/fixtures/dnd-monsters/numbers.yaml') as object);
    expect(numbered.filter((name) => !PARTS[name])).toEqual([]);
  });

  it.each(Object.keys(PARTS))('gives the %s its published skills', (name) => {
    const block = CONTENT[idOf(name)].fields;
    const listed = [...new Set([...(block.skills ?? []), ...(block.expertise ?? [])])] as string[];
    const total = (skill: string) => Math.floor((block.ability[ABILITY[skill]] - 10) / 2)
      + proficiency(block.cr) * ((block.expertise ?? []).includes(skill) ? 2 : 1) + (block.skillMore?.[skill] ?? 0);
    expect(Object.fromEntries(listed.map((skill) => [skill, total(skill)]))).toEqual(PARTS[name].skills ?? {});
    if (PARTS[name].tag) expect(block.tags ?? []).toContain(PARTS[name].tag);
  });

  it.each(Object.keys(PARTS))('builds each trait, action and spell of the %s, or names it in the ledger', (name) => {
    const { fields, links = [] } = CONTENT[idOf(name)];
    const creature = CONTENT[name]?.links ?? [];
    const ids = [...links, ...creature].filter((link) => ['strikes', 'wields'].includes(link.rel)).map((link) => link.to);
    const own = [...ids, ...(fields.auras ?? []), ...(fields.lends ?? []), ...(fields.lendsKnown ?? []), ...(fields.legendary ?? [])] as string[];
    const block = { traits: [], lendsKnown: [], lendsAt: {}, daily: {}, ...fields, parts: own.map((id) => CONTENT[id]?.fields ?? {}) };
    const published = PARTS[name];
    const missing: string[] = [];
    for (const full of ['traits', 'actions', 'bonus', 'reactions', 'legendary'].flatMap((list) => published[list as 'traits'] ?? [])) {
      const part = full.replace(/ \(.*\)/, '');
      const recharge = /Recharge (\d)/.exec(full)?.[1];
      const id = own.find((one) => CONTENT[one]?.fields.name === part);
      const unit = LEFT[`${name}/${part}`];
      if (unit) {
        const why = UNITS.get(unit);
        expect([part, why && why.status !== 'modelled' && !!why.reason]).toEqual([part, true]);
      } else if (!(id || BUILT[part]?.(block)) || (id && recharge && (fields.recharge ?? {})[id] !== Number(recharge))) missing.push(full);
    }
    for (const [often, spells] of Object.entries(published.spells ?? {})) for (const spell of spells) {
      const id = own.find((one) => CONTENT[one]?.kind === 'spell' && CONTENT[one].fields.name === spell.replace(/ \(.*\)/, ''));
      const level = /level (\d)/.exec(spell)?.[1];
      if (!id || (level && fields.lendsAt?.[id] !== Number(level)) || (often !== 'atWill' && fields.daily?.[id] !== Number(often[0]))) missing.push(`${spell} (${often})`);
    }
    expect(missing).toEqual([]);
  });
});
