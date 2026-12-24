// Spike for #190, throwaway. Changing form as an overlay: Wild Shape and Polymorph on one mechanism.
import { describe, expect, it } from 'vitest';
import { Match, replay, type GameEvent } from '../../src/index.ts';
import { readYaml } from '../../src/load.ts';
import { choose, compileWith, loadScenario, read as readState } from '../../tests/helpers.ts';

const ruleset = (): any => readYaml('spike/190/shift.yaml');
const registry = compileWith(ruleset());

// Wolf and Riding Horse as the SRD 5.2.1 prints them (the horse's ability scores are stand-ins).
const scenarioDoc = (druid: Record<string, unknown> = {}): any => ({
  format: 4,
  scenario: { id: 'grove' },
  ruleset: { id: 'spike-shift', version: '0.0.1' },
  seats: { party: {}, foes: {} },
  entities: [
    { id: 'wolf', kind: 'statBlock', fields: { name: 'Wolf', size: 'medium', ac: 12, hp: 11, speed: 40, packTactics: true,
      ability: { str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 }, saves: { str: 2, dex: 2, con: 1, int: -4, wis: 1, cha: -2 } } },
    { id: 'horse', kind: 'statBlock', fields: { name: 'Riding Horse', size: 'large', ac: 11, hp: 13, speed: 60,
      ability: { str: 16, dex: 13, con: 12, int: 2, wis: 11, cha: 7 }, saves: { str: 3, dex: 1, con: 1, int: -4, wis: 0, cha: -2 } } },
    { id: 'bite', kind: 'attack', fields: { name: 'Bite', bonus: 4, dice: 1, die: 6, flat: 2 } },
    { id: 'hooves', kind: 'attack', fields: { name: 'Hooves', bonus: 5, dice: 1, die: 8, flat: 3 } },
    { id: 'druid', kind: 'creature', fields: { name: 'Druid', seat: 'party', side: 'party', hitDice: 4, druid: 4, wildShapes: 2, armor: 3,
      ability: { str: 8, dex: 12, con: 14, int: 10, wis: 16, cha: 10 }, saveProf: ['int', 'wis'], ...druid } },
    { id: 'knight', kind: 'creature', fields: { name: 'Knight', seat: 'foes', side: 'foes', hitDice: 4, armor: 8,
      ability: { str: 16, dex: 10, con: 14, int: 10, wis: 8, cha: 10 }, saveProf: ['str', 'con'] } },
    { id: 'wolf1', kind: 'creature', fields: { name: 'A wolf', seat: 'foes', side: 'foes' } },
  ],
  links: [
    { rel: 'knowsForm', from: 'druid', to: 'wolf' },
    { rel: 'knowsForm', from: 'druid', to: 'horse' },
    { rel: 'block', from: 'wolf1', to: 'wolf' },
    { rel: 'strikes', from: 'wolf', to: 'bite' },
    { rel: 'strikes', from: 'horse', to: 'hooves' },
  ],
});
const scenario = loadScenario(registry, scenarioDoc());

const STATS = ['abilityNow', 'mod', 'saveNow', 'acNow', 'speedNow', 'sizeNow', 'hpMax', 'packTactics', 'canCast', 'looks'];
const sheet = (match: Match, id: string, sc = scenario, reg = registry) =>
  Object.fromEntries(STATS.map((stat) => [stat, readState(reg, sc, match.state, `all.creature.filter(c, c.id == '${id}').first().${stat}`)]));
const stored = (match: Match, id: string) => structuredClone(match.state.entities[id].fields) as Record<string, any>;
const since = (match: Match, seq: number) => match.log.filter((event) => event.seq >= seq);
const writesTo = (events: GameEvent[], id: string) =>
  events.filter((event): event is Extract<GameEvent, { t: 'set' }> => event.t === 'set' && (event as any).id === id).map((event) => (event as any).field);
const offered = (match: Match) => [...new Set(match.advance()!.options.map((option) => option.intent))];
const me = (match: Match, id: string) => match.experience(id).reports.me[0].fields as Record<string, any>;

describe('Wild Shape', () => {
  it('replaces what the SRD says it replaces, keeps the rest, and writes none of it', () => {
    const match = new Match(registry, scenario, 1);
    match.advance();
    const before = sheet(match, 'druid');
    const fieldsBefore = stored(match, 'druid');
    expect(before).toMatchObject({ acNow: 14, speedNow: 30, sizeNow: 'medium', hpMax: 28, canCast: true, packTactics: false });
    expect(offered(match)).toEqual(['wildShape', 'polymorph', 'wait', 'endTurn']);

    const from = match.log.length;
    choose(match, 'party', 'wildShape', { form: 'wolf', gear: 'merged' });
    match.advance();
    const shifted = sheet(match, 'druid');
    // Strength, Dexterity and Constitution are the wolf's; Intelligence, Wisdom and Charisma its own.
    expect(shifted.abilityNow).toEqual({ str: 14, dex: 15, con: 12, int: 10, wis: 16, cha: 10 });
    // Armor merged into the form does nothing: the wolf's 12, not 10 + 2 + 3.
    expect(shifted).toMatchObject({ acNow: 12, speedNow: 40, sizeNow: 'medium', packTactics: true, canCast: false, looks: 'Wolf' });
    // Its own Wisdom save (+3, proficient +2) beats the wolf's +1; the wolf's Dexterity save is the higher.
    expect(shifted.saveNow).toMatchObject({ wis: 5, dex: 2, con: 1, str: 2 });
    // Hit points and their maximum are its own, though the wolf's Constitution is lower.
    expect(shifted.hpMax).toBe(28);
    expect(stored(match, 'druid')).toMatchObject({ hp: 28, tempHp: 4, wildShapes: 1, bonus: 0 });
    expect(match.violations()).toEqual([]);

    // Not one of its own statistics was written.
    const now = stored(match, 'druid');
    for (const field of ['ability', 'size', 'speed', 'armor', 'saveProf', 'pb', 'hitDice', 'hp']) expect(now[field]).toEqual(fieldsBefore[field]);
    expect(writesTo(since(match, from), 'druid').sort()).toEqual(['bonus', 'tempHp', 'wildShapes']);
    expect(since(match, from).filter((event) => ['create', 'link'].includes(event.t)).map((event) => event.t)).toEqual(['create', 'link', 'link']);

    // It cannot cast, and it attacks as the wolf does.
    expect(offered(match)).toEqual(['strike', 'wait', 'endTurn']);
    expect(me(match, 'druid')).toMatchObject({ shifted: true, form: 'wolf', ac: 12, speed: 40, str: 14, wis: 16, canCast: false });
  });

  it('tells no driver a stat block: a form and an attack are picked by key', () => {
    const match = new Match(registry, scenario, 1);
    match.advance();
    const request = match.request()!;
    expect(request.entities).toEqual({});
    expect(request.reports.form).toEqual([
      { key: 'horse', fields: { name: 'Riding Horse', size: 'large', ac: 11, speed: 60 } },
      { key: 'wolf', fields: { name: 'Wolf', size: 'medium', ac: 12, speed: 40 } },
    ]);
    expect(request.options.filter((option) => option.intent === 'wildShape').map((option) => option.params.form)).toEqual(['horse', 'horse', 'wolf', 'wolf']);
    // The knight knows no form, so it is offered none, and cannot polymorph anyone in this spike.
    choose(match, 'party', 'endTurn');
    match.advance();
    expect(match.request()!.reports.form).toEqual([]);
    expect(match.request()!.options.map((option) => option.intent)).toEqual(['wait', 'endTurn']);
  });

  it('is the same creature to itself and to everyone else, and gives everything back by being destroyed', () => {
    const match = new Match(registry, scenario, 1, { rolls: [15, 3, 10, 4] });
    match.advance();
    const before = sheet(match, 'druid');
    choose(match, 'party', 'wildShape', { form: 'wolf', gear: 'merged' });
    // The druid bites the knight: 15 + 4 hits AC 18, for 3 + 2.
    choose(match, 'party', 'strike', { attack: 'bite', target: 'knight' });
    choose(match, 'party', 'endTurn');
    expect(stored(match, 'knight').hp).toBe(23);
    // The knight still holds the druid at the same key, and is told what it looks like now.
    match.advance();
    expect(match.experience('knight').reports.contact.find((c) => c.key === 'druid')!.fields).toMatchObject({ looks: 'Wolf' });
    choose(match, 'foes', 'endTurn');
    // The placed wolf reads the same stat block, and its bite finds the druid behind the key: 10 + 4 hits AC 12, for 4 + 2.
    choose(match, 'foes', 'strike', { attack: 'bite', target: 'druid' });
    choose(match, 'foes', 'endTurn');
    // Temporary hit points go first, and Wild Shape does not end with them.
    expect(stored(match, 'druid')).toMatchObject({ hp: 26, tempHp: 0 });
    expect(sheet(match, 'druid').looks).toBe('Wolf');

    match.advance();
    const from = match.log.length;
    choose(match, 'party', 'revert');
    match.advance();
    expect(sheet(match, 'druid')).toEqual(before);
    expect(writesTo(since(match, from), 'druid')).toEqual(['bonus']);
    expect(since(match, from).filter((event) => event.t === 'destroy')).toHaveLength(1);
    expect(Object.values(match.state.entities).filter((entity) => entity.kind === 'shape')).toEqual([]);
    expect(JSON.stringify(match.state.links)).not.toMatch(/shape#/);
    expect(offered(match)).toContain('polymorph');
    expect(match.violations()).toEqual([]);

    // The log replays, and a restore in the middle goes on the same way.
    expect(replay(registry, scenario, match.log).log).toEqual(match.log);
  });

  it('keeps a class feature that works out Armor Class, read on the form\'s Dexterity', () => {
    const sc = loadScenario(registry, scenarioDoc({ armor: 0, unarmoredDefense: true }));
    const match = new Match(registry, sc, 1);
    match.advance();
    expect(sheet(match, 'druid', sc).acNow).toBe(14);      // 10 + 1 + 3
    choose(match, 'party', 'wildShape', { form: 'wolf', gear: 'merged' });
    match.advance();
    expect(sheet(match, 'druid', sc).acNow).toBe(15);      // 10 + the wolf's 2 + its own 3, over the wolf's 12
  });

  it('keeps armor the form wears', () => {
    const match = new Match(registry, scenario, 1);
    choose(match, 'party', 'wildShape', { form: 'wolf', gear: 'worn' });
    match.advance();
    expect(sheet(match, 'druid').acNow).toBe(15);          // 10 + the wolf's 2 + armor 3
  });

  it('takes another form in place of the first, and ends when its hours run out', () => {
    const match = new Match(registry, scenario, 1);
    choose(match, 'party', 'wildShape', { form: 'wolf', gear: 'merged' });
    choose(match, 'party', 'endTurn');
    choose(match, 'foes', 'endTurn');
    choose(match, 'foes', 'endTurn');
    choose(match, 'party', 'wildShape', { form: 'horse', gear: 'merged' });
    match.advance();
    expect(sheet(match, 'druid')).toMatchObject({ sizeNow: 'large', speedNow: 60, acNow: 11, looks: 'Riding Horse' });
    expect(Object.values(match.state.entities).filter((entity) => entity.kind === 'shape')).toHaveLength(1);
    expect(stored(match, 'druid').wildShapes).toBe(0);
    // A level 4 druid holds a form for two hours.
    choose(match, 'party', 'wait');
    match.advance();
    expect(sheet(match, 'druid').looks).toBe('Riding Horse');
    choose(match, 'party', 'wait');
    match.advance();
    expect(sheet(match, 'druid')).toMatchObject({ sizeNow: 'medium', speedNow: 30, acNow: 14, looks: 'Druid' });
    expect(match.violations()).toEqual([]);
  });

  it('must not work out the hit point maximum from the form: the match stops', () => {
    const doc = ruleset();
    doc.uses[0].with.max = "self.block.size() > 0 ? self.block[0].hp : self.hitDice * (5 + self.mod['con'])";
    const wrong = compileWith(doc);
    const sc = loadScenario(wrong, scenarioDoc());
    const match = new Match(wrong, sc, 1);
    expect(() => { choose(match, 'party', 'wildShape', { form: 'wolf', gear: 'merged' }); match.advance(); })
      .toThrow(/hp must be between 0 and its maximum/);
  });
});

describe('Polymorph', () => {
  const cast = (rolls: number[]) => {
    const match = new Match(registry, scenario, 1, { rolls });
    // The knight rolls 5 - 1 against DC 13 and fails.
    choose(match, 'party', 'polymorph', { form: 'wolf', target: 'knight' });
    choose(match, 'party', 'endTurn');
    return match;
  };

  it('is the same overlay with other numbers: no mind kept, the form\'s hit points as temporary ones', () => {
    const fresh = new Match(registry, scenario, 1);
    fresh.advance();
    const before = sheet(fresh, 'knight');
    const match = cast([5]);
    match.advance();
    const beast = sheet(match, 'knight');
    expect(beast.abilityNow).toEqual({ str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6 });
    // Its gear melds: the wolf's 12, not 18. Its saves are the wolf's, though its own Constitution save was +4.
    expect(beast).toMatchObject({ acNow: 12, speedNow: 40, hpMax: 28, canCast: false, looks: 'Wolf' });
    expect(beast.saveNow).toEqual({ str: 2, dex: 2, con: 1, int: -4, wis: 1, cha: -2 });
    expect(stored(match, 'knight')).toMatchObject({ hp: 28, tempHp: 11 });
    expect(offered(match)).toEqual(['strike', 'wait', 'endTurn']);
    choose(match, 'foes', 'endTurn');
    choose(match, 'foes', 'endTurn');

    // The caster stops concentrating: the temporary hit points vanish and the knight is as it was.
    choose(match, 'party', 'drop');
    match.advance();
    expect(sheet(match, 'knight')).toEqual(before);
    expect(stored(match, 'knight')).toMatchObject({ hp: 28, tempHp: 0 });
    expect(match.violations()).toEqual([]);
  });

  it('ends when the temporary hit points are gone', () => {
    // The placed wolf bites the knight twice: 12 + 4 and 13 + 4 hit AC 12, for 6 + 2 and 5 + 2.
    const match = cast([5, 12, 6, 13, 5]);
    choose(match, 'foes', 'endTurn');
    choose(match, 'foes', 'strike', { attack: 'bite', target: 'knight' });
    choose(match, 'foes', 'endTurn');
    expect(stored(match, 'knight')).toMatchObject({ hp: 28, tempHp: 3 });
    choose(match, 'party', 'endTurn');
    choose(match, 'foes', 'endTurn');
    choose(match, 'foes', 'strike', { attack: 'bite', target: 'knight' });
    match.advance();
    expect(stored(match, 'knight')).toMatchObject({ hp: 24, tempHp: 0 });
    expect(sheet(match, 'knight')).toMatchObject({ acNow: 18, looks: 'Knight' });
    expect(sheet(match, 'druid').canCast).toBe(true);
    const restored = Match.restore(registry, scenario, match.snapshot());
    expect(restored.log).toEqual(match.log);
  });
});
