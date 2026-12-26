// What is no longer on offer: what ended took its choices with it, what has merged into a form is out of reach, and
// nothing is offered that could do nothing (docs/rulesets/dnd-5e-2024.md "What a creature is told").

import { describe, expect, it } from 'vitest';
import type { Match } from '../src/index.ts';
import { rollSaves } from './helpers.ts';
import { act, cell, end, field, mage, read, ward } from './dnd-screens.ts';
import { fields, inflict, offers, registry, rule, value, type Table, type Who } from './dnd-table.ts';

/** Those of the intents that are on offer. */
const among = (match: Match, ...intents: string[]) => intents.filter((intent) => offers(match).includes(intent));
const chosen = (match: Match, intent: string, param: string) => {
  rollSaves(match);
  return [...new Set(match.request().options.filter((o) => o.intent === intent).map((o) => o.params[param]))];
};
const foe = (more: Partial<Who> = {}): Who => ({ id: 'b', side: 'blue', at: [4, 2], ...more, fields: { hitDice: 20, ...more.fields } });
/** `a` with items on it and weapons in hand, attuned to them all, beside `b`. */
const bearer = (items: string[], weapons: string[] = [], a: Partial<Who> = {}, more: Table = {}) =>
  field([{ id: 'a', side: 'red', at: [3, 2], wields: weapons, ...a, fields: { hitDice: 20, attuned: [...items, ...weapons], ...a.fields } }, foe()], {
    entities: items.map((id) => ({ id, from: id })), links: items.map((to) => ({ rel: 'holds', from: 'a', to })), ...more, also: ['wolf-stats'],
  });
const casts = (spells: string[], b: Partial<Who> = {}, more: Parameters<typeof field>[1] = {}) =>
  field([mage('a', [3, 2], 'red', spells, { fields: { hitDice: 20 } }), foe(b)], { rolls: Array(60).fill(1), ...more });
const wolf = (match: Match) => rule(match, 'a', 'assumeShape', { form: 'wolf-stats', keeps: 'wildShape', temporary: 0, lasts: 0 });
const die = (match: Match, id: string) => { rule(match, id, 'hurt', { amount: 2000, damageType: 'force' }); rollSaves(match); };

describe('what a spell let one do', () => {
  it('is over with Flame Blade, though nothing else is on its caster', () => {
    const match = casts(['flame-blade']);
    act(match, 'a', 'cast', { spell: 'flame-blade', target: 'a' });
    end(match, 'a', 'b');
    expect(among(match, 'slashBlade', 'dropBlade')).toEqual(['slashBlade', 'dropBlade']);
    act(match, 'a', 'dismiss');
    expect(among(match, 'slashBlade', 'dropBlade', 'evokeBlade')).toEqual([]);
  });

  it('is over with Detect Thoughts for the mind that was probed', () => {
    const probed = (dismissed: boolean) => {
      const match = casts(['detect-thoughts']);
      act(match, 'a', 'cast', { spell: 'detect-thoughts', target: 'a' });
      end(match, 'a', 'b');
      act(match, 'a', 'probeThoughts', { target: 'b' });
      if (dismissed) act(match, 'a', 'dismiss');
      end(match, 'a');
      return among(match, 'shutOut');
    };
    expect([probed(false), probed(true)]).toEqual([['shutOut'], []]);
  });

  it('is not asked of a dead caster of Speak with Plants', () => {
    const match = casts(['speak-with-plants']);
    act(match, 'a', 'cast', { spell: 'speak-with-plants', target: 'a' });
    expect(among(match, 'tendPlants')).toEqual(['tendPlants']);
    die(match, 'a');
    expect(among(match, 'tendPlants')).toEqual([]);
  });

  it('is not asked of a dead caster of Tiny Hut, nor of one still raising it', () => {
    const raising = casts(['tiny-hut']);
    act(raising, 'a', 'beginCast', { spell: 'tiny-hut', rite: false });
    expect(among(raising, 'hutLight')).toEqual([]);
    const match = casts(['tiny-hut'], { at: [12, 2] });
    act(match, 'a', 'beginCast', { spell: 'tiny-hut', rite: false });
    for (let i = 0; i < 9; i++) { end(match, 'a', 'b'); act(match, 'a', 'keepCasting'); }
    end(match, 'a', 'b');
    act(match, 'a', 'raiseHut', { spell: 'tiny-hut' });
    expect(among(match, 'hutLight')).toEqual(['hutLight']);
    die(match, 'a');
    expect(among(match, 'hutLight')).toEqual([]);
  });

  it('ends a spell once whose caster falls as it ends, and loses its Concentration on it', () => {
    const match = casts(['spike-growth'], { at: [12, 2] }, { rolls: Array(60).fill(1), space: { width: 16, height: 5, levels: 6 } });
    act(match, 'a', 'castAt', { spell: 'spike-growth', mark: 'b' });
    // It hangs in the air until something has it fall.
    match.author('referee', [{ set: { id: 'a', field: 'pos', value: { x: 3, y: 2, z: 5 } } }]);
    act(match, 'a', 'dismiss');
    expect([fields(match, 'a').pos.z, read(match, 'all.ongoing.size()'), read(match, 'game.ongoings')]).toEqual([0, 0, 0]);
  });

  it('ends a globe that falls with its caster as Reverse Gravity gives way to it', () => {
    const match = field([
      mage('a', [6, 2], 'red', ['antimagic-field'], { fields: { hitDice: 20 } }), mage('k', [16, 2], 'blue', ['reverse-gravity'], { fields: { hitDice: 20 } }),
    ], { initiative: [1, 20], rolls: Array(200).fill(1), space: { width: 24, height: 5, levels: 8 } });
    act(match, 'k', 'castAt', { spell: 'reverse-gravity', mark: 'a' });
    end(match, 'k');
    expect(fields(match, 'a').pos.z).toBe(7);
    ward(match, 'a');
    expect([fields(match, 'a').pos.z, read(match, 'game.nulls')]).toEqual([0, 0]);
  });
});

describe('what a creature has on it, while it is in another form', () => {
  /** What of these intents it is offered in its own form, as a Wolf, and back. */
  const asWolf = (match: Match, ...intents: string[]) => {
    const own = among(match, ...intents);
    wolf(match);
    const formed = among(match, ...intents);
    rule(match, 'a', 'revertShape');
    end(match, 'a', 'b');
    return [own, formed, among(match, ...intents)];
  };

  it('gives it no gear to use, and is told again when it is back', () => {
    expect(asWolf(bearer(['potion-of-healing', 'candle', 'tinderbox']), 'use', 'light', 'giveItem')).toEqual([['use', 'light', 'giveItem'], [], ['use', 'light', 'giveItem']]);
  });

  it.each([
    ['a Flame Tongue', () => bearer([], ['flame-tongue']), 'commandWeapon'],
    ['a Scimitar of Speed', () => bearer([], ['scimitar-of-speed']), 'swiftStrike'],
    ['a Dagger of Venom', () => bearer([], ['dagger-of-venom']), 'coatVenom'],
  ])('leaves it nothing to do with %s', (_what, made, intent) => {
    expect(asWolf(made(), intent)).toEqual([[intent], [], [intent]]);
  });

  it('leaves it no Sun Blade to widen', () => {
    const match = bearer([], ['sun-blade']);
    act(match, 'a', 'commandWeapon', { weapon: 'sun-blade' });
    expect(among(match, 'tuneBlade')).toEqual(['tuneBlade']);
    wolf(match);
    expect(among(match, 'tuneBlade')).toEqual([]);
  });
});

describe('the dead', () => {
  it('are offered nothing in a turn, each choice asking whether they are, but for what soon runs out', () => {
    const { intents, menus } = registry.doc as unknown as { intents: Record<string, { gate?: string; params?: unknown }>; menus: { turn: string[] } };
    const asks = (id: string) => /\bable\b|defeated|mayCast/.test(JSON.stringify([intents[id].gate, intents[id].params]));
    // Each of these spends what it needs, or is a soul's, whose own body may be dead.
    expect(menus.turn.filter((id) => !asks(id)).sort()).toEqual(['fellGlare', 'feyStep', 'jarLeave', 'jarPossess', 'monsterDetach', 'shedBeast', 'slipFree']);
  });
});

describe('an item that no longer works', () => {
  const thing = (id: string, more: Record<string, unknown>) => ({ id, kind: 'item', fields: { name: id, ...more } });
  /** Whether the intent is on offer before a ruling and after it, a round later. */
  const around = (item: Record<string, any>, intent: string, ruling: (match: Match, id: string) => void) => {
    const id = item.id ?? item.from;
    const match = bearer([], [], { knows: ['magic-missile'], fields: { castsAs: 5, noMaterial: true, attuned: [id], slotsSpent: { 1: 1 } } },
      { entities: [{ id, ...item }], links: [{ rel: 'holds', from: 'a', to: id }] });
    const before = among(match, intent);
    ruling(match, id);
    end(match, 'a', 'b');
    return [before, among(match, intent)];
  };
  const unattuned = (match: Match) => match.author('referee', [{ set: { id: 'a', field: 'attuned', value: [] } }]);

  it('gives nothing back from a Pearl of Power once a rest has brought back the slots', () => {
    expect(around({ from: 'pearl-of-power' }, 'drawPearl', (match) => rule(match, 'a', 'longRest'))).toEqual([['drawPearl'], []]);
  });
  it('stores no spell once the Attunement to it is over', () => {
    expect(around(thing('ring', { stores: 5, attunement: true, slot: 'ring' }), 'storeSpell', unattuned)).toEqual([['storeSpell'], []]);
  });
  it('isn’t broken for its power once the Attunement to it is over', () => {
    expect(around(thing('staff', { retributive: 4, chargesMax: 5, charges: 2, attunement: true }), 'breakStaff', unattuned)).toEqual([['breakStaff'], []]);
  });
  it('opens no fissure with a talisman whose charges are spent', () => {
    expect(around(thing('charm', { talisman: true, opposes: 'evil', chargesMax: 7, charges: 1 }), 'openFissure',
      (match, id) => match.author('referee', [{ set: { id, field: 'charges', value: 0 } }]))).toEqual([['openFissure'], []]);
  });
});

describe('what could do nothing', () => {
  it('leaves out lighting a candle with nothing to light it', () => {
    expect([among(bearer(['candle']), 'light'), among(bearer(['candle', 'tinderbox']), 'light')]).toEqual([[], ['light']]);
  });

  it('leaves out dropping Prone for one that can’t be Prone', () => {
    const lies = (more: Record<string, unknown>) => among(bearer([], [], { fields: more }), 'dropProne');
    expect([lies({}), lies({ conditionImmunities: ['prone'] })]).toEqual([['dropProne'], []]);
  });

  it('leaves out ending an item’s effect that isn’t there, or without the Bonus Action it takes', () => {
    const match = bearer(['boots-of-speed']);
    expect(among(match, 'endEffect')).toEqual([]);
    act(match, 'a', 'use', { item: 'boots-of-speed', target: 'a' });
    expect([fields(match, 'a').bonus, among(match, 'endEffect')]).toEqual([0, []]);
    end(match, 'a', 'b');
    expect(among(match, 'endEffect')).toEqual(['endEffect']);
  });

  it('leaves out climbing a rope that is out of reach', () => {
    const at = (x: number) => {
      const match = casts(['rope-trick'], { side: 'red', at: [x, 2] });
      act(match, 'a', 'cast', { spell: 'rope-trick', target: 'a' });
      end(match, 'a');
      return among(match, 'climbRope');
    };
    expect([at(4), at(9)]).toEqual([['climbRope'], []]);
  });

  it('leaves out slipping free of nothing', () => {
    const match = casts(['freedom-of-movement'], { side: 'red' });
    act(match, 'a', 'cast', { spell: 'freedom-of-movement', target: 'b' });
    end(match, 'a');
    expect(among(match, 'slipFree')).toEqual([]);
    end(match, 'b');
    inflict(match, 'b', 'grappled', 'a');
    end(match, 'a');
    expect(among(match, 'slipFree')).toEqual(['slipFree']);
  });

  it('leaves out giving a spell the option it has', () => {
    const options = ['aquatic', 'appearance', 'claws', 'fangs', 'hooves'].map((one) => `alter-self-${one}`);
    const match = casts(['alter-self'], {}, { also: options });
    act(match, 'a', 'cast', { spell: 'alter-self', target: 'a' }, false);
    const first = match.request().options.filter((o) => o.intent === 'pickOption').map((o) => o.params.choice as string);
    act(match, 'a', 'pickOption', { choice: first[0] });
    end(match, 'a', 'b');
    expect(chosen(match, 'switchOption', 'option')).toEqual(first.slice(1));
  });

  it('leaves out Passwall where there is no wall', () => {
    const rows = Array(5).fill('......#.........');
    const match = casts(['passwall'], {}, { space: { legend: { '.': {}, '#': { terrain: 'rock' } }, levels: 1, rows: [rows] } });
    expect(chosen(match, 'castPasswall', 'way')).toEqual(['east']);
    expect(among(casts(['passwall']), 'castPasswall')).toEqual([]);
  });

  it('leaves out shifting what Levitate holds, with nothing to pay for it', () => {
    const lifted = (target: string) => {
      const match = casts(['levitate', 'levitate-willing'], { side: 'red' });
      act(match, 'a', 'cast', { spell: target === 'a' ? 'levitate-willing' : 'levitate', target });
      const now = among(match, 'shiftHeight');
      end(match, 'a', 'b');
      const then = chosen(match, 'shiftHeight', 'by');
      act(match, 'a', 'dash');
      return [now, then, chosen(match, 'shiftHeight', 'by')];
    };
    // Another takes a Magic action, and itself its own movement. There is no room above.
    expect(lifted('b')).toEqual([[], [20, 10, -10, -20], []]);
    expect(lifted('a')).toEqual([['shiftHeight'], [-10, -20], [-10, -20]]);
  });

  it('leaves out orders to those its spell doesn’t hold', () => {
    const match = field([mage('a', [3, 2], 'red', ['dominate-person'], { fields: { hitDice: 20 } }), foe({ fields: { creatureType: 'humanoid' } }), { id: 'c', side: 'blue', at: [6, 3] }], { rolls: Array(60).fill(1) });
    expect(among(match, 'order')).toEqual([]);
    act(match, 'a', 'cast', { spell: 'dominate-person', target: 'b' });
    expect([chosen(match, 'order', 'target'), chosen(match, 'commandReaction', 'puppet')]).toEqual([['b'], ['b']]);
    act(match, 'a', 'dismiss');
    expect(among(match, 'order', 'commandReaction')).toEqual([]);
  });
});
