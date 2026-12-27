// What changing form does (SRD 5.2): what Polymorph, True Polymorph, Shapechange, Animal Shapes and Wild Shape each keep
// of a creature and replace, which forms each offers, and what becomes of a class, a feat, a species and gear. The dice
// are given.

import { describe, expect, it } from 'vitest';
import { exportEntities, loadScenario, Match, type ExportDoc } from '../src/index.ts';
import { choose, read, rollSaves } from './helpers.ts';
import { captureDecision, firstDifference } from './experience.ts';
import { built, catalogues, CLASSES, libraryFor, reg, scenario, type Cls } from './dnd-party.ts';
import { act, used } from './dnd-spells-4.ts';
import { act as deed, end, field, mage } from './dnd-screens.ts';
import { fields, offers, rule, table, value, type Table, type Who } from './dnd-table.ts';

const at = (x: number, y = 2) => ({ x, y, z: 0 });
/** The forms the caster is offered for the creature it aimed at. */
const forms = (match: Match): string[] =>
  match.request().options.filter((option) => option.intent === 'pickShape').map((option) => option.params.form as string).sort();
const onGround = (match: Match) => Object.values(match.state.entities).filter((one) => one.kind === 'loose').map((one) => [(one.fields.weapon as string[])[0], one.fields.pos]);

const SHAPING = ['polymorph', 'true-polymorph', 'shapechange', 'animal-shapes'];
const BROUGHT = ['deer-stats', 'wolf-stats', 'lion-stats', 'giant-crocodile-stats'];
/** `a` knows the spells and goes first, `b` is its enemy, and the stat blocks named are in the match. */
function scene(spells: string[], blocks: string[], { a = {}, b = {}, rolls = [1], formless = [], ...more }: { a?: Partial<Who>; b?: Partial<Who>; formless?: string[] } & Table = {}): Match {
  return table([
    { id: 'a', side: 'red', at: [1, 2], knows: spells, ...a, fields: { castsAs: 20, noMaterial: true, ...a.fields } },
    { id: 'b', side: 'blue', at: [6, 2], ...b },
  ], {
    initiative: [20, 1], rolls, ...more, entities: [...used([...spells, ...blocks, ...formless]), ...(more.entities ?? [])],
    // The scenario has the spell bring the forms, beside those it brings anyway.
    links: [...(more.links ?? []), ...SHAPING.filter((spell) => spells.includes(spell)).flatMap((from) => [...blocks, ...(more.entities ?? []).filter((one) => one.kind === 'statBlock').map((one) => one.id as string)].filter((to) => !BROUGHT.includes(to)).map((to) => ({ rel: 'calls', from, to })))],
  });
}
const circlet = { entities: [{ id: 'circlet', kind: 'item', fields: { name: 'circlet', componentFor: 'shapechange' } }], links: [{ rel: 'holds', from: 'a', to: 'circlet' }] };
const assume = (match: Match, id: string, form: string, keeps: string, temporary = 11) => rule(match, id, 'assumeShape', { form, keeps, temporary, lasts: 0 });

// ── Which forms ──

describe('the forms a spell offers', () => {
  // A Beast of each Challenge Rating from 0 to 5, and a Construct, an Undead, a Fey and a Monstrosity.
  const mannequin = { id: 'mannequin', kind: 'statBlock', fields: { name: 'mannequin', creatureType: 'construct', size: 'medium', cr: '1', hitDice: 6, ac: 18, speed: 25, ability: { str: 14, dex: 11, con: 13, int: 1, wis: 3, cha: 1 } } };
  const BLOCKS = ['familiar-rat', 'wolf-stats', 'lion-stats', 'giant-crocodile-stats', 'skeleton-stats', 'goblin-warrior-stats', 'werewolf-stats'];
  const cast = (spell: string, target: string, more: Parameters<typeof scene>[2] = {}) => {
    const match = scene([spell], BLOCKS, { ...more, entities: [mannequin, ...(more.entities ?? [])] });
    act(match, 'a', 'castShape', { spell, target });
    return match;
  };

  it('are for Polymorph every Beast it brings up to the target’s Challenge Rating, or its level', () => {
    expect(forms(cast('polymorph', 'b'))).toEqual(['deer-stats', 'familiar-rat', 'lion-stats', 'wolf-stats']);
    expect(forms(cast('polymorph', 'b', { b: { fields: { cr: '1/4' } } }))).toEqual(['deer-stats', 'familiar-rat', 'wolf-stats']);
    const leveled = { b: { fields: { cr: '0', ownFighterLevel: 5, classOrder: ['fighter'], hpBase: 40, hitDice: 5 } } };
    expect(forms(cast('polymorph', 'b', leveled))).toEqual(['deer-stats', 'familiar-rat', 'giant-crocodile-stats', 'lion-stats', 'wolf-stats']);
  });

  it('are for True Polymorph any kind of creature, and an object', () => {
    expect(forms(cast('true-polymorph', 'b', { b: { at: [4, 2], fields: { cr: '3' } } })))
      .toEqual(['deer-stats', 'familiar-rat', 'goblin-warrior-stats', 'lion-stats', 'mannequin', 'skeleton-stats', 'true-polymorph-statue', 'werewolf-stats', 'wolf-stats']);
  });

  it('are for Shapechange any but a Construct or an Undead', () => {
    expect(forms(cast('shapechange', 'a', { ...circlet, a: { fields: { cr: '10' } } })))
      .toEqual(['deer-stats', 'familiar-rat', 'giant-crocodile-stats', 'goblin-warrior-stats', 'lion-stats', 'werewolf-stats', 'wolf-stats']);
  });

  it('are for Animal Shapes a Large or smaller Beast of Challenge Rating 4 or lower, whatever the target’s', () => {
    const match = scene(['animal-shapes'], BLOCKS, { a: { fields: { cr: '0' } } });
    act(match, 'a', 'cast', { spell: 'animal-shapes', target: 'a' });
    act(match, 'a', 'stopAiming');
    expect(forms(match)).toEqual(['deer-stats', 'familiar-rat', 'lion-stats', 'wolf-stats']);
  });

  it('leave out what a spell makes, which has no Challenge Rating of its own', () => {
    const match = scene(['polymorph'], ['phantom-steed-stats']);
    act(match, 'a', 'castShape', { spell: 'polymorph', target: 'b' });
    expect(forms(match)).toEqual(['deer-stats', 'lion-stats', 'wolf-stats']);
  });

  /** `a` casts Polymorph on `b`, with a creature of the stat block somewhere in the match, or only the stat block. */
  const beside = (block: string, c?: Partial<Who>, more: Table = {}) => {
    const match = table([
      { id: 'a', side: 'red', at: [1, 2], knows: ['polymorph'], fields: { castsAs: 20, noMaterial: true } }, { id: 'b', side: 'blue', at: [6, 2] },
      ...(c ? [{ id: 'c', side: 'red', at: [2, 3] as [number, number], ...c, fields: { statBlock: [block], ...c.fields } }] : []),
    ], { initiative: [20, 1, 1], rolls: [1], ...more, entities: [...used(['polymorph', block]), ...(more.entities ?? [])] });
    match.advance();
    return match;
  };
  const offer = (match: Match) => { act(match, 'a', 'castShape', { spell: 'polymorph', target: 'b' }); return forms(match); };
  const OWN = ['deer-stats', 'lion-stats', 'wolf-stats'];

  it('take in that of a creature the caster sees, and has seen, but of none it hasn’t', () => {
    expect(offer(beside('familiar-rat'))).toEqual(OWN);
    expect(offer(beside('familiar-rat', { fields: { plane: 'ethereal' } }))).toEqual(OWN);
    expect(offer(beside('familiar-rat', {}))).toEqual([...OWN, 'familiar-rat'].sort());
    const gone = beside('familiar-rat', {});
    gone.adjudicate('referee', 'c', 'hurt', { amount: 50, damageType: 'fire' });
    expect(offer(gone)).toEqual([...OWN, 'familiar-rat'].sort());
  });

  it('say nothing of what an unseen creature is', () => {
    const told = (match: Match) => { offer(match); return [captureDecision(match)]; };
    const hidden = (block: string) => told(beside(block, { fields: { plane: 'ethereal', statBlock: [block] } }));
    expect(firstDifference(hidden('familiar-rat'), hidden('familiar-cat'))).toBeNull();
  });

  it('leave out one with no room where the target stands', () => {
    const hall = { space: { width: 12, height: 1, levels: 4 }, a: { at: [1, 0] as [number, number] }, b: { at: [5, 0] as [number, number] } };
    const match = scene(['polymorph'], BLOCKS, hall);
    act(match, 'a', 'castShape', { spell: 'polymorph', target: 'b' });
    expect(forms(match)).toEqual(['deer-stats', 'familiar-rat', 'wolf-stats']);
  });

  it('are told to the caster while it is asked, and no longer', () => {
    const match = cast('polymorph', 'b');
    expect((match.request().reports as any).shapes[0].fields).toEqual({ creature: 'b', forms: expect.arrayContaining(['familiar-rat', 'lion-stats', 'wolf-stats']) });
    act(match, 'a', 'pickShape', { form: 'lion-stats' });
    expect([value(match, 'b', 'curSpeed'), fields(match, 'b').tempHp, (match.request().reports as any).shapes ?? []]).toEqual([50, 22, []]);
  });
});

// ── Shapechange ──

describe('Shapechange', () => {
  const start = (form: string, more: Parameters<typeof scene>[2] = {}) => {
    // The one die is the save that keeps its Concentration once it is hurt.
    const match = scene(['shapechange', 'fire-bolt'], ['wolf-stats', 'lion-stats', 'familiar-rat'], {
      rolls: [20],
      ...more, a: { ...more.a, fields: { cr: '10', ...more.a?.fields } }, entities: [...circlet.entities, ...(more.entities ?? [])], links: [...circlet.links, ...(more.links ?? [])],
    });
    act(match, 'a', 'castShape', { spell: 'shapechange', target: 'a' });
    act(match, 'a', 'pickShape', { form });
    return match;
  };
  const round = (match: Match) => {
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
  };

  it('takes another form with a Magic action, keeping the Temporary Hit Points of the first', () => {
    const match = start('wolf-stats');
    act(match, 'a', 'reshapeGear');
    // The action went on the spell.
    expect(offers(match)).not.toContain('changeForm');
    round(match);
    rule(match, 'a', 'hurt', { amount: 4, damageType: 'fire' });
    expect(offers(match)).toContain('changeForm');
    // Another than the one it is in.
    expect(match.request().options.filter((option) => option.intent === 'changeForm').map((option) => option.params.form).sort()).toEqual(['deer-stats', 'familiar-rat', 'giant-crocodile-stats', 'lion-stats']);
    act(match, 'a', 'changeForm', { form: 'lion-stats' });
    act(match, 'a', 'reshapeGear');
    expect([value(match, 'a', 'curSpeed'), fields(match, 'a').tempHp, fields(match, 'a').hp, fields(match, 'a').action]).toEqual([50, 7, 22, 0]);
    round(match);
    act(match, 'a', 'dismiss');
    expect([value(match, 'a', 'shaped'), fields(match, 'a').tempHp, offers(match).includes('changeForm')]).toEqual([false, 0, false]);
  });

  it('drops the weapons where the caster is, each copy, and takes off its armor', () => {
    const match = start('wolf-stats', { a: { wields: ['club', 'bow'], fields: { extra: ['club'], stowed: ['club', 'bow'], statedAc: 0, armorTraining: ['light'] } }, entities: [{ from: 'leather' }], links: [{ rel: 'dons', from: 'a', to: 'leather' }] });
    act(match, 'a', 'dropGear');
    expect(onGround(match)).toEqual([['club', at(1)], ['club', at(1)], ['bow', at(1)]]);
    act(match, 'a', 'dismiss');
    expect([value(match, 'a', 'wields'), value(match, 'a', 'suit')]).toEqual([[], []]);
    act(match, 'a', 'pickUp', { item: Object.entries(match.state.entities).find(([, one]) => one.kind === 'loose')![0] });
    expect(value(match, 'a', 'held').length).toBe(1);
  });

  it('has reshaped gear go on working in the form', () => {
    const plate = { id: 'plate', kind: 'armor', fields: { name: 'plate', category: 'heavy', ac: 18 } };
    const match = start('wolf-stats', { a: { wields: ['club'], fields: { statedAc: 0, armorTraining: ['heavy'], ability: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 8 } } }, entities: [plate], links: [{ rel: 'dons', from: 'a', to: 'plate' }] });
    act(match, 'a', 'reshapeGear');
    expect([value(match, 'a', 'armorClass'), onGround(match), value(match, 'a', 'wields').length]).toEqual([18, [], 1]);
  });

  it('takes the class features and keeps the Spellcasting and the proficiencies', () => {
    const wizard = { ability: { str: 8, dex: 14, con: 12, int: 18, wis: 12, cha: 10 }, saves: ['int'], ownWizardLevel: 20, wizardPath: 'evoker', castsAs: 0, classOrder: ['wizard'], hpBase: 60, hitDice: 20, cr: '', statedAc: 0, ownFeats: ['alert'],
      castingAs: { wizard: 'int' }, sourceClass: { wizard: 'wizard' }, learnedBy: { wizard: ['shapechange', 'fire-bolt'] }, preparedBy: { wizard: ['shapechange', 'fire-bolt'] } };
    const match = start('wolf-stats', { a: { fields: wizard } });
    act(match, 'a', 'reshapeGear');
    expect([value(match, 'a', 'wizardLevel'), value(match, 'a', 'feats'), value(match, 'a', 'casterLevel'), value(match, 'a', 'spellDc'), value(match, 'a', "save['int']"), value(match, 'a', 'hpMax')])
      .toEqual([0, [], 20, 18, 10, 80]);
  });
});

// ── Class features ──

describe('a creature in the form Polymorph gives it', () => {
  type Seen = { intents: string[]; reports: string[]; match: Match };
  const FORM_OF_ITS_OWN = /^(hp|hitDice|held|hands|stowed|room|emptied)$/;
  // What is its own still, under the form: Hit Points, Hit Dice, what it carries and what it has learned, which the form
  // gives no use of. The level of each spellcasting class among them, since a slot spent or a spell prepared stays so.
  const STILL_ITS_OWN = new RegExp(`^(${[
    'own\\w+', 'hpMax', 'hpFromDice', 'hitDicePool', 'hitDiceLeftBy', 'leveled', 'characterLevel', 'class\\w+', 'takable', 'abilityCap', 'proficiencyHalves',
    'mastery\\w+', 'attuneMax', 'weaponTrained', 'armorTrained', 'martialWith', 'coins', 'wealth', 'carried', 'heft', 'hands', 'handsBusy', 'held', 'room',
    '\\w*[cC]asterLevel', 'pact\\w+', 'prepare\\w+', 'cantrip(Max|Swaps|Tier)', '(long|short)Swaps', 'keepsBook', 'slot\\w+', 'spell(caster|Attack|Dc)', 'freeCasts', 'castable',
    'hasCasting', 'castingModifier', 'userModifier',
  ].join('|')})$`);

  const passTo = (match: Match) => {
    for (let decision = match.advance(); decision; decision = match.advance()) {
      if (decision.seat === 'player' && decision.options.some((option) => option.intent === 'endTurn')) return decision;
      match.submit(Math.max(0, decision.options.findIndex((option) => ['endTurn', 'holdReaction', 'idle', 'rollSave'].includes(option.intent))));
    }
    throw new Error('the match ended');
  };
  const arena = (extra: Record<string, unknown>) => scenario({
    space: { width: 12, height: 5, levels: 3 }, seats: { player: {}, foe: {}, referee: { referee: true } }, ...extra,
    entities: [...catalogues, { from: 'wolf-stats' }, { id: 'b', from: 'ettin', fields: { seat: 'foe', side: 'foes', pos: [9, 2, 0] } }, ...((extra.entities as unknown[]) ?? [])],
  });
  /** Its turn once it is a Wolf, and the turn after. */
  const asWolf = (match: Match): { now: string[] } & Seen => {
    const intents = (decision: { options: readonly { intent: string }[] }) => [...new Set(decision.options.map((option) => option.intent))].sort();
    passTo(match);
    assume(match, 'hero', 'wolf-stats', 'polymorph');
    const turn = passTo(match);
    const now = intents(turn);
    match.submit(turn.options.findIndex((option) => option.intent === 'endTurn'));
    const later = intents(passTo(match));
    const reports = match.request().reports as Record<string, unknown[]>;
    return { now, intents: later, reports: Object.keys(reports).filter((type) => reports[type].length > 0).sort(), match };
  };
  let library: ReturnType<typeof libraryFor>;
  const enter = (doc: ExportDoc) => new Match(reg, loadScenario(reg, arena({
    slots: { hero: { kind: 'creature', fields: { seat: 'player', side: 'heroes', pos: [3, 2, 0] } } },
  }), { content: library, entrants: { hero: doc } }), 3);
  const derived = [...reg.kinds.get('creature')!.derived.keys()];
  const known = (match: Match, name: string) => JSON.stringify(read(match.registry, match.scenario, match.state, `all.creature.filter(c, c.id == 'hero')[0].${name}`));

  it.each(CLASSES)('is offered, told and given nothing by 20 levels of %s that one without a class is not, and has it all back', (cls: Cls) => {
    library = libraryFor([cls], 20);
    const plain = asWolf(new Match(reg, loadScenario(reg, arena({
      entities: [{ id: 'hero', kind: 'creature', fields: { name: 'commoner', seat: 'player', side: 'heroes', pos: [3, 2, 0], cr: '0', hitDice: 20, speed: 30, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }],
    }), { content: library }), 3));
    const doc = built(library, cls, 20);
    const own = enter(doc);
    passTo(own);
    const before = Object.fromEntries(derived.map((name) => [name, known(own, name)]));
    const one = asWolf(enter(doc));
    expect(one.now).toEqual(plain.now);
    expect(one.intents).toEqual(plain.intents);
    expect(one.reports).toEqual(plain.reports);
    const me = (match: Match) => Object.fromEntries(Object.entries((match.request().reports as any).me[0].fields).filter(([name]) => !FORM_OF_ITS_OWN.test(name)));
    expect(me(one.match)).toEqual(me(plain.match));
    expect(derived.filter((name) => !STILL_ITS_OWN.test(name) && known(one.match, name) !== known(plain.match, name))).toEqual([]);

    // In a fight, a form changes nothing that an import holds a character to.
    const back = enter(exportEntities(one.match, ['hero']));
    passTo(back);
    const mine = Object.keys(before).filter((name) => /Level$|^(feats|species|featureUses|ownAttacksPerAction|save|skillBonus|hpMax|armorClass)$/.test(name));
    expect(Object.fromEntries(mine.map((name) => [name, known(back, name)]))).toEqual(Object.fromEntries(mine.map((name) => [name, before[name]])));

    rule(one.match, 'hero', 'revertShape');
    one.match.submit(passTo(one.match).options.findIndex((option) => option.intent === 'endTurn'));
    passTo(one.match);
    expect(Object.fromEntries(mine.map((name) => [name, known(one.match, name)]))).toEqual(Object.fromEntries(mine.map((name) => [name, before[name]])));
  });
});

// ── What a form's body does ──

describe('a form’s attacks', () => {
  const druid = (level: number, more: Record<string, unknown> = {}) => ({
    ability: { str: 10, dex: 14, con: 14, int: 10, wis: 16, cha: 8 }, hitDice: level, ownDruidLevel: level, classOrder: ['druid'], knownForms: ['wolf-stats'],
    druidPath: 'land', druidLand: 'temperate', hpBase: 8 * level, statedAc: 0, cr: '', ...more,
  });

  it('have the bonus of its stat block, and not its creature’s Proficiency Bonus', () => {
    const match = scene([], ['wolf-stats'], { a: { fields: druid(17) }, b: { at: [2, 2], fields: { statedAc: 14 } }, rolls: [10, 3, 3, 9, 3, 3] });
    act(match, 'a', 'wildShape', { form: 'wolf-stats' });
    // The Wolf's Bite is +4, so a 10 hits an Armor Class of 14 and a 9 doesn't.
    act(match, 'a', 'useAttack', { attack: 'wolf-bite', target: 'b' });
    expect(fields(match, 'b').hp).toBeLessThan(22);
    const missed = scene([], ['wolf-stats'], { a: { fields: druid(17) }, b: { at: [2, 2], fields: { statedAc: 14 } }, rolls: [9, 3, 3] });
    act(missed, 'a', 'wildShape', { form: 'wolf-stats' });
    act(missed, 'a', 'useAttack', { attack: 'wolf-bite', target: 'b' });
    expect(fields(missed, 'b').hp).toBe(22);
  });

  it('are as many as Extra Attack gives in Wild Shape, and one under Polymorph', () => {
    const both = druid(5, { ownFighterLevel: 5, classOrder: ['druid', 'fighter'], hitDice: 10, hpBase: 80 });
    const match = scene([], ['wolf-stats'], { a: { fields: both }, b: { at: [2, 2], fields: { hitDice: 20 } }, rolls: [10, 1, 1, 10, 1, 1] });
    act(match, 'a', 'wildShape', { form: 'wolf-stats' });
    act(match, 'a', 'useAttack', { attack: 'wolf-bite', target: 'b' });
    expect(offers(match)).toContain('useAttack');
    act(match, 'a', 'useAttack', { attack: 'wolf-bite', target: 'b' });
    expect(offers(match)).not.toContain('useAttack');
    const changed = scene([], ['wolf-stats'], { a: { fields: both } });
    assume(changed, 'a', 'wolf-stats', 'polymorph');
    expect(value(changed, 'a', 'curAttacksPerAction')).toBe(1);
  });

  it('come with the features of a class in Wild Shape, but not its species’ traits', () => {
    const match = scene([], ['wolf-stats'], { a: { fields: druid(5, { ownFeats: ['alert'], ownSpecies: 'dwarf' }) } });
    act(match, 'a', 'wildShape', { form: 'wolf-stats' });
    expect([value(match, 'a', 'druidLevel'), value(match, 'a', 'feats'), value(match, 'a', "resisting['poison']"), value(match, 'a', 'hpMax')]).toEqual([5, ['alert'], false, 55]);
  });
});

describe('Wild Shape', () => {
  const druid = { ability: { str: 10, dex: 14, con: 14, int: 10, wis: 16, cha: 8 }, hitDice: 5, ownDruidLevel: 5, classOrder: ['druid'], knownForms: ['wolf-stats', 'riding-horse-stats'], druidPath: 'land', druidLand: 'temperate' };
  const known = (match: Match) => (rollSaves(match), match.request().options.filter((option) => option.intent === 'wildShape').map((option) => option.params.form).sort());

  it('offers no form that has no room, so none is spent on it', () => {
    const blocks = ['wolf-stats', 'riding-horse-stats'];
    expect(known(scene([], blocks, { a: { fields: druid } }))).toEqual(['riding-horse-stats', 'wolf-stats']);
    const hall = scene([], blocks, { a: { at: [1, 0], fields: druid }, b: { at: [8, 0] }, space: { width: 12, height: 1, levels: 4 } });
    expect(known(hall)).toEqual(['wolf-stats']);
    expect([fields(hall, 'a').bonus, fields(hall, 'a').usesSpent]).toEqual([1, {}]);
  });
});

describe('Animal Shapes', () => {
  const start = () => {
    const druid = { ability: { str: 10, dex: 14, con: 14, int: 12, wis: 18, cha: 8 }, saves: ['int', 'wis'], hitDice: 20, ownDruidLevel: 20, classOrder: ['druid'], knownForms: [], druidPath: 'land', druidLand: 'temperate', hpBase: 100, cr: '',
      castingAs: { druid: 'wis' }, sourceClass: { druid: 'druid' }, learnedBy: { druid: ['animal-shapes'] }, preparedBy: { druid: ['animal-shapes'] } };
    const match = scene(['animal-shapes'], ['wolf-stats', 'lion-stats'], { a: { fields: druid } });
    act(match, 'a', 'cast', { spell: 'animal-shapes', target: 'a' });
    act(match, 'a', 'stopAiming');
    act(match, 'a', 'pickShape', { form: 'lion-stats' });
    return match;
  };

  it('keeps the mind and the voice, and neither class features, proficiencies nor spells', () => {
    const match = start();
    expect([value(match, 'a', "curAbility['wis']"), value(match, 'a', "save['wis']"), value(match, 'a', 'canSpeak'), value(match, 'a', 'druidLevel'), value(match, 'a', 'pb'), value(match, 'a', 'formMute')])
      .toEqual([18, 4, true, 0, 2, true]);
  });

  it('lasts while its creature is Incapacitated, and keeps the first form’s Temporary Hit Points in the next', () => {
    const match = start();
    rule(match, 'a', 'hurt', { amount: 5, damageType: 'fire' });
    act(match, 'a', 'endTurn');
    act(match, 'b', 'endTurn');
    const { which } = match.request().options.find((option) => option.intent === 'reshapeBeasts')!.params;
    act(match, 'a', 'reshapeBeasts', { which });
    act(match, 'a', 'pickShape', { form: 'wolf-stats' });
    expect([value(match, 'a', 'curSpeed'), fields(match, 'a').tempHp]).toEqual([40, 17]);
    rule(match, 'a', 'inflict', { condition: 'stunned', by: '', lasts: 0 });
    expect(value(match, 'a', 'shaped')).toBe(true);
  });
});

describe('a monster in another form', () => {
  const special = (match: Match) => [...new Set(match.request().options.map((o) => o.intent).filter((i) => i.startsWith('monster')))];
  /** `k`, a monster that has had a turn, is made a Wolf, and then itself again. */
  const seen = (block: string) => {
    const match = field([mage('a', [1, 2], 'red', ['polymorph']), { id: 'k', side: 'blue', at: [5, 2], fields: { statBlock: [`${block}-stats`] } }],
      { initiative: [1, 20], rolls: Array(60).fill(1), also: [`${block}-stats`] });
    const mine = () => { match.advance(); return special(match); };
    const own = mine();
    end(match, 'k');
    const slot = match.request().options.find((o) => o.params.spell === 'polymorph' && o.params.target === 'k')!.params.slot;
    deed(match, 'a', 'castShape', { spell: 'polymorph', slot, target: 'k' }, false);
    deed(match, 'a', 'pickShape', { form: 'wolf-stats' });
    end(match, 'a');
    const wolf = mine();
    end(match, 'k');
    deed(match, 'a', 'dismiss');
    end(match, 'a');
    return [own, wolf, mine()];
  };

  it.each([['gorgon', 'monsterBreathe'], ['werewolf', 'monsterShift'], ['blink-dog', 'monsterTeleport'], ['troll', 'monsterCharge'], ['magmin', 'monsterKindle']])(
    'does nothing that a %s alone does, and has it back in its own', (block, intent) => {
      expect(seen(block)).toEqual([[intent], [], [intent]]);
    });

  it('leaves a mage no Roar of the Lion it was', () => {
    const match = field([mage('a', [1, 2], 'red', ['polymorph']), { id: 'b', side: 'blue', at: [3, 2], fields: { hitDice: 20 } }], { rolls: Array(60).fill(1) });
    deed(match, 'a', 'castShape', { spell: 'polymorph', slot: 4, target: 'a' }, false);
    deed(match, 'a', 'pickShape', { form: 'lion-stats' });
    end(match, 'a', 'b');
    const lion = special(match);
    deed(match, 'a', 'dismiss');
    expect([lion, special(match)]).toEqual([['monsterTarget'], []]);
  });
});

describe('a rider whose mount is no longer the larger', () => {
  const HORSE = 'riding-horse-stats', RAT = 'familiar-rat';
  /** `a` rides `h`, each of the size said, or in a form of its own; `c` can change either. */
  const riding = ({ a = {}, h = {}, forms = {} }: { a?: Who['fields']; h?: Who['fields']; forms?: Partial<Record<'a' | 'h', string>> } = {}) => {
    const match = field([
      { id: 'a', side: 'red', at: [3, 2], fields: { hitDice: 20, ...a } },
      mage('c', [7, 2], 'red', ['polymorph', 'enlarge-reduce', 'enlarge-reduce-enlarge', 'enlarge-reduce-reduce']),
      mage('f', [12, 4], 'red', ['antimagic-field']),
      { id: 'h', side: 'red', at: [4, 2], fields: { size: 'large', hitDice: 20, speed: 60, mountable: true, trained: true, ...h } },
      { id: 'b', side: 'blue', at: [14, 1] },
    ], { also: [HORSE, RAT, 'lion-stats', 'wolf-stats'], rolls: Array(60).fill(1) });
    for (const [who, form] of Object.entries(forms)) rule(match, who, 'assumeShape', { form, keeps: 'wildShape', temporary: 0, lasts: 600 });
    end(match, 'a', 'c');
    while (match.advance()!.seat !== 'a') end(match, match.advance()!.seat);
    deed(match, 'a', 'mount', { steed: 'h', control: 'controlled' });
    expect(value(match, 'a', 'riding')).toBe(true);
    return match;
  };
  const resize = (match: Match, target: string, way: string) => {
    end(match, 'a');
    deed(match, 'c', 'castResize', { spell: 'enlarge-reduce', option: `enlarge-reduce-${way}`, target });
  };
  const polymorph = (match: Match, target: string, form: string) => {
    end(match, 'a');
    deed(match, 'c', 'castShape', { spell: 'polymorph', slot: 4, target }, false);
    deed(match, 'c', 'pickShape', { form });
  };
  const dismiss = (match: Match) => rule(match, 'c', 'dismiss', { which: read(match.registry, match.scenario, match.state, 'all.ongoing[0].id') });
  /** Whether it rides, and where not, whether it lies Prone beside its mount and was asked for no save. */
  const seat = (match: Match) => {
    const [a, h] = ['a', 'h'].map((id) => ({ ...fields(match, id).pos, side: value(match, id, 'takes') as number }));
    const gap = (one: number, side: number, other: number, its: number) => Math.max(one - (other + its), other - (one + side)) + 1;
    const apart = Math.max(gap(a.x, a.side, h.x, h.side), gap(a.y, a.side, h.y, h.side));
    if (value(match, 'a', 'riding')) return 'rides';
    const saves = match.log.some((e) => e.t === 'signal' && (e as any).signal === 'save.rolled' && (e as any).params?.creature === 'a');
    return [value(match, 'a', 'conditions'), apart, saves];
  };
  const FELL = [['prone'], 1, false];

  it('falls off, Prone within 5 feet and with no save, when the mount shrinks', () => {
    const reduced = riding();
    resize(reduced, 'h', 'reduce');
    const wolf = riding();
    polymorph(wolf, 'h', 'wolf-stats');
    const own = riding();
    rule(own, 'h', 'assumeShape', { form: 'wolf-stats', keeps: 'wildShape', temporary: 0, lasts: 0 });
    expect([reduced, wolf, own].map(seat)).toEqual([FELL, FELL, FELL]);
  });

  it('falls off when it grows itself', () => {
    const grown = riding();
    resize(grown, 'a', 'enlarge');
    const lion = riding();
    polymorph(lion, 'a', 'lion-stats');
    const own = riding();
    rule(own, 'a', 'assumeShape', { form: 'lion-stats', keeps: 'wildShape', temporary: 0, lasts: 0 });
    expect([grown, lion, own].map(seat)).toEqual([FELL, FELL, FELL]);
  });

  it('falls off when what made the mount the larger ends', () => {
    const left = riding({ h: { size: 'medium' }, forms: { h: HORSE } });
    rule(left, 'h', 'revertShape');
    const timed = riding({ h: { size: 'medium' }, forms: { h: HORSE } });
    rule(timed, 'h', 'advanceTime', { seconds: 600 });
    const small = riding({ h: { size: 'medium' }, forms: { a: RAT } });
    rule(small, 'a', 'revertShape');
    // From Medium to Small, which take the same space.
    const enlarged = riding({ a: { size: 'small' } });
    resize(enlarged, 'h', 'reduce');
    expect(seat(enlarged)).toBe('rides');
    const spell = riding({ a: { size: 'small' }, h: { size: 'medium' } });
    resize(spell, 'h', 'reduce');
    const back = riding({ a: { size: 'small' }, h: { size: 'large' } });
    resize(back, 'a', 'enlarge');
    expect(seat(back)).toBe('rides');
    dismiss(back);
    expect(seat(back)).toBe('rides');
    expect([left, timed, small, spell].map(seat)).toEqual([FELL, FELL, FELL, FELL]);
  });

  it('falls off when a spell that kept it small enough ends, or a field stops it', () => {
    const shrunk = () => {
      const match = riding({ h: { size: 'large' } });
      resize(match, 'a', 'reduce');
      end(match, 'c');
      rule(match, 'h', 'assumeShape', { form: 'wolf-stats', keeps: 'wildShape', temporary: 0, lasts: 0 });
      expect(seat(match)).toBe('rides');
      return match;
    };
    const ended = shrunk();
    dismiss(ended);
    const nulled = shrunk();
    while (nulled.advance()!.seat !== 'f') end(nulled, nulled.advance()!.seat);
    nulled.author('referee', [{ set: { id: 'f', field: 'pos', value: { x: 5, y: 3, z: 0 } } }]);
    deed(nulled, 'f', 'cast', { spell: 'antimagic-field', slot: 8, target: 'f' }, false);
    if (offers(nulled).includes('answer')) deed(nulled, 'f', 'answer', { one: 'here' });
    expect([ended, nulled].map(seat)).toEqual([FELL, FELL]);
  });

  it('keeps its seat on a mount that changes and stays large enough', () => {
    const lion = riding();
    polymorph(lion, 'h', 'lion-stats');
    const huge = riding();
    resize(huge, 'h', 'enlarge');
    const less = riding();
    resize(less, 'a', 'reduce');
    expect([value(lion, 'h', 'shaped'), value(huge, 'h', 'curSize'), value(less, 'a', 'curSize')]).toEqual([true, 'huge', 'small']);
    expect([lion, huge, less].map(seat)).toEqual(['rides', 'rides', 'rides']);
  });
});
