// Whom a 5e creature may aim at: anyone it knows of and can reach, whatever its side (docs/rulesets/dnd-5e-2024.md "Whom
// it may aim at"), and whom the shipped behaviors do aim at.

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { loadRuleset, readContent, readMaps, readYaml } from '../src/load.ts';
import { loadScenario, Match as Play } from '../src/index.ts';
import { behaviorsFor, aiSeats, choose, rollSaves } from './helpers.ts';
import { fields, offers, registry, signals, table, targets, value, type Table, type Who } from './dnd-table.ts';

const shipped = readContent(registry, 'dnd-5e-2024');
const real = (id: string) => ({ id, kind: shipped.entries.get(id)!.kind, fields: { ...shipped.entries.get(id)!.fields } });
const SPELLS = ['cure-wounds', 'sacred-flame', 'fly', 'aid', 'magic-missile', 'chain-lightning', 'mass-heal'];
const AXE = { id: 'axe', kind: 'weapon', fields: { name: 'axe', dice: 1, die: 12, damageType: 'slashing', mastery: 'cleave', properties: ['heavy'] } };

/** `a` stands between a friend, `b`, and a stranger, `c`. */
const three = (a: Partial<Who> = {}, more: Table = {}, others: Who[] = []): Match => table([
  { id: 'a', side: 'red', at: [5, 2], wields: ['club'], knows: SPELLS, ...a, fields: { castsAs: 20, noMaterial: true, ...a.fields } },
  { id: 'b', side: 'red', at: [4, 2] },
  { id: 'c', side: 'blue', at: [6, 2] },
  ...others,
], { initiative: [20, 1, 1, ...others.flatMap((one) => (one.has ? [1, 1] : [1]))], entities: [...SPELLS.map(real), AXE], ...more });
const act = (match: Match, intent: string, params: Record<string, unknown> = {}, seat = 'a') => {
  match.advance();
  rollSaves(match);
  choose(match, seat, intent, params);
  match.advance();
  rollSaves(match);
};
const at = (match: Match, spell: string) => {
  rollSaves(match);
  return [...new Set(match.request().options.filter((o) => o.intent === 'cast' && o.params.spell === spell).map((o) => o.params.target))];
};
const lost = (match: Match, id: string) => value(match, id, 'hpMax') - fields(match, id).hp;

describe('anyone in reach', () => {
  it('may be attacked, of its own side or another, but not itself', () => {
    const match = three();
    match.advance();
    for (const intent of ['attack', 'punch', 'grapple', 'shove', 'helpAttack']) expect(targets(match, intent), intent).toEqual(['b', 'c']);
    const struck = three({}, { rolls: [15, 4] });
    act(struck, 'attack', { weapon: 'club', target: 'b' });
    expect([lost(struck, 'b'), lost(struck, 'c')]).toEqual([7, 0]);
  });

  it('may be harmed by a spell, and helped by one, whatever its side', () => {
    const match = three();
    match.advance();
    expect(at(match, 'sacred-flame')).toEqual(['b', 'c']);
    expect(at(match, 'magic-missile')).toEqual(['b', 'c']);
    expect(at(match, 'cure-wounds')).toEqual(['a', 'b', 'c']);
    const healed = three({}, { rolls: [2, 2] }, [{ id: 'd', side: 'green', at: [5, 3], fields: { hp: 1 } }]);
    act(healed, 'cast', { spell: 'cure-wounds', slot: 1, target: 'd' });
    expect(fields(healed, 'd').hp).toBeGreaterThan(1);
  });

  it('is offered for each further ray, dart or target', () => {
    const match = three();
    act(match, 'cast', { spell: 'magic-missile', slot: 1, target: 'b' });
    expect(targets(match, 'aim')).toEqual(['b', 'c']);
    const chain = three();
    act(chain, 'cast', { spell: 'chain-lightning', target: 'c' });
    expect(targets(chain, 'leapTo')).toEqual(['b']);
    const heal = three();
    act(heal, 'cast', { spell: 'mass-heal', target: 'b' });
    expect(heal.request().options.map((o) => o.params.choice)).toEqual(['a', 'b', 'c', '']);
  });

  it('must be willing for a spell that asks it, so of the same side', () => {
    const match = three();
    match.advance();
    expect(at(match, 'fly')).toEqual(['a', 'b']);
    expect(at(match, 'aid')).toEqual(['a', 'b', 'c']);
  });

  it('may be stabilized or shaken awake', () => {
    const down = three({}, {}, [{ id: 'd', side: 'blue', at: [5, 3], has: 'unconscious', fields: { hp: 0 } }]);
    down.advance();
    expect(targets(down, 'firstAid')).toEqual(['d']);
    const asleep = three({}, {}, [{ id: 'd', side: 'blue', at: [5, 3], has: 'incapacitated' }]);
    asleep.advance();
    expect(targets(asleep, 'shake')).toEqual(['d']);
  });

  it('may take the second blow of a Cleave', () => {
    const match = three({ wields: ['axe'], fields: { mastered: ['axe'] } }, { rolls: [15, 1] }, [{ id: 'd', side: 'red', at: [6, 3] }]);
    act(match, 'attack', { weapon: 'axe', target: 'c' });
    expect(targets(match, 'cleaveAttack')).toEqual(['d']);
  });

  it('may be named among those a Paladin abjures', () => {
    const match = table([
      { id: 'a', side: 'red', at: [5, 2], fields: { ownPaladinLevel: 9, classOrder: ['paladin'], hpBase: 60, ability: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 } } },
      { id: 'b', side: 'red', at: [4, 2] },
      { id: 'c', side: 'blue', at: [6, 2] },
    ], { initiative: [20, 1, 1] });
    act(match, 'abjureFoes');
    expect(targets(match, 'abjure')).toEqual(['b', 'c']);
  });

  it('is not the one that charms it, whom it may still heal', () => {
    const match = table([
      { id: 'a', side: 'red', at: [5, 2], wields: ['club'], knows: SPELLS, has: 'charmed', by: 'c', fields: { castsAs: 20, noMaterial: true } },
      { id: 'b', side: 'red', at: [4, 2] },
      { id: 'c', side: 'blue', at: [6, 2] },
    ], { initiative: [20, 1, 1], entities: SPELLS.map(real) });
    match.advance();
    expect([targets(match, 'attack'), at(match, 'sacred-flame'), at(match, 'cure-wounds')]).toEqual([['b'], ['b'], ['a', 'b', 'c']]);
  });

  it('is not asked about when a friend walks out of reach', () => {
    const match = table([
      { id: 'a', side: 'red', at: [5, 2] },
      { id: 'b', side: 'red', at: [4, 2], wields: ['club'] },
      { id: 'c', side: 'blue', at: [4, 3], wields: ['club'] },
    ], { initiative: [20, 1, 1] });
    act(match, 'move', { mode: 'walk', to: { x: 6, y: 2, z: 0 } });
    expect([match.advance()!.agent, offers(match).includes('opportunityAttack')]).toEqual(['c', true]);
    act(match, 'holdReaction', {}, 'c');
    expect(match.advance()!.agent).toBe('a');
  });
});

describe('the shipped behaviors', () => {
  const HARM = ['attack', 'useAttack', 'offHandAttack', 'punch', 'grapple', 'shove', 'helpAttack', 'cleaveAttack', 'leapTo'];
  // `company` is what the others share, and nobody plays it.
  const profiles = [...behaviorsFor(registry).byName].filter(([name]) => name !== 'company');

  it('never prefer to strike a friend or to help a foe', () => {
    const start = (hurt: Record<string, unknown>, has?: string) => {
      const match = table([
        { id: 'a', side: 'red', at: [5, 2], wields: ['club'], knows: SPELLS, fields: { castsAs: 20, noMaterial: true } },
        { id: 'b', side: 'red', at: [4, 2], fields: hurt, has },
        { id: 'c', side: 'blue', at: [6, 2], fields: hurt, has },
      ], { initiative: [20, 1, 1, 1, 1], entities: SPELLS.map(real) });
      match.advance();
      return match;
    };
    const darts = start({});
    act(darts, 'cast', { spell: 'magic-missile', slot: 1, target: 'c' });
    const bless = start({});
    act(bless, 'cast', { spell: 'aid', slot: 2, target: 'b' });
    const chain = start({});
    act(chain, 'cast', { spell: 'chain-lightning', target: 'c' });
    const asked = { darts: 'magic-missile', bless: 'aid', chain: '' };
    for (const [state, match] of Object.entries({ well: start({}), hurt: start({ hp: 3 }), down: start({ hp: 0 }, 'unconscious'), darts, bless, chain })) {
      const { options } = match.advance()!;
      for (const [name, profile] of profiles) {
        const scores = match.explainChoice(profile).options.map(({ score }) => score);
        const best = Math.max(...scores);
        options.forEach((option, i) => {
          const { target, spell = asked[state as 'darts'] } = option.params as { target?: string; spell?: string };
          const helps = ['cure-wounds', 'fly', 'aid', 'mass-heal'].includes(spell);
          const wrong = option.intent === 'firstAid' ? target === 'c'
            : option.intent === 'cast' || option.intent === 'aim' ? helps === (target === 'c')
            : HARM.includes(option.intent) && target === 'b';
          if (wrong) expect(scores[i], `${name}, ${state}: ${option.intent} ${spell ?? ''} at ${target}`).toBeLessThan(best);
        });
      }
    }
  });

  it('share what Preserve Life restores among the Bloodied of their side', () => {
    const match = table([
      { id: 'a', side: 'red', at: [5, 2], fields: { ownClericLevel: 6, classOrder: ['cleric'], hpBase: 60 } },
      { id: 'b', side: 'red', at: [4, 2], fields: { hp: 2 } },
      { id: 'd', side: 'red', at: [4, 3], fields: { hp: 9 } },
      { id: 'c', side: 'blue', at: [6, 2], fields: { hp: 2 } },
    ], { initiative: [20, 1, 1, 1] });
    act(match, 'preserveLife');
    const given: unknown[] = [];
    while (match.advance()!.options.some((option) => option.intent === 'restoreLife')) {
      const { options } = match.advance()!;
      const scores = match.explainChoice(behaviorsFor(registry).byName.get('medic')!).options.map(({ score }) => score);
      const { intent, params } = options[scores.indexOf(Math.max(...scores))];
      given.push([intent, params]);
      act(match, intent, params);
    }
    expect(given).toEqual([['restoreLife', { target: 'b', amount: 15 }], ['restoreLife', { target: 'd', amount: 15 }]]);
    expect(['b', 'd', 'c'].map((id) => fields(match, id).hp)).toEqual([11, 11, 2]);
  });

  it('strike no friend in a match', () => {
    const reg = loadRuleset('dnd-5e-2024');
    const doc = readYaml('rulesets/dnd-5e-2024/scenarios/pack-ambush.yaml');
    const scenario = loadScenario(reg, doc as never, { maps: readMaps('dnd-5e-2024') as never, content: readContent(reg, 'dnd-5e-2024') });
    const match = new Play(reg, scenario, 1);
    match.run(aiSeats(scenario, behaviorsFor(reg)));
    const side = (one: { id: string } | string) => fields(match, typeof one === 'string' ? one : one.id).side;
    const blows = [...signals(match, 'attack.hit'), ...signals(match, 'attack.miss')];
    expect(blows.length).toBeGreaterThan(10);
    expect(blows.filter((blow) => side(blow.attacker) === side(blow.target))).toEqual([]);
  });
});
