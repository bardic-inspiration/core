// A literal in a rule that is no value of the enum it is given to is refused when the ruleset compiles (INV-2), not when
// the rule runs. What only play can tell is left to play.

import { describe, expect, it } from 'vitest';
import { compileWith, refusal, tiny } from './helpers.ts';

const COLOR = '"trun" is not a color';
/** The tiny ruleset, whose tokens have a `color`, with an effect of `bump`, and what one may name. */
const compile = (effects: unknown[], change: (doc: any) => void = () => {}) => {
  const doc = tiny();
  doc.globals = { ...doc.globals, paint: { type: 'color', default: 'red' }, palette: { type: 'list<color>', default: [] }, tally: { type: 'map<string,color>', default: {} } };
  doc.kinds.pot = { fields: { color: 'color', by: { type: 'map<color,color>', default: { red: 'red', blue: 'blue' } } } };
  doc.reports = { ...doc.reports, seen: { fields: { color: 'color', all: 'list<color>' } } };
  doc.signals = { ...doc.signals, dyed: { params: { color: 'color' }, returns: { next: 'color' } } };
  doc.procedures = { ...doc.procedures, dye: { params: { color: 'color' }, do: [] } };
  doc.intents.bump.effects = effects;
  change(doc);
  return compileWith(doc);
};
const said = (effects: unknown[], change?: (doc: any) => void): string => refusal(() => compile(effects, change));
const seen = (color: string, all = '[]') => ({ observe: { to: 'actor', report: 'seen', key: "'k'", with: { color, all } } });

describe('a literal that is no value of its enum', () => {
  it.each([
    ['a write to a global', [{ set: { 'game.paint': "'trun'" } }], 'set.game.paint'],
    ['a write to a field', [{ set: { 'actor.color': "'trun'" } }], 'set.actor.color'],
    ['a write to a map', [{ set: { "game.tally['x']": "'trun'" } }], "set.game.tally['x']"],
    ['a branch', [{ set: { 'game.paint': "actor.value > 1 ? 'red' : 'trun'" } }], 'set.game.paint'],
    ['a list', [{ set: { 'game.palette': "['red', 'trun']" } }], 'set.game.palette'],
    ['a list added to', [{ set: { 'game.palette': "game.palette + ['trun']" } }], 'set.game.palette'],
    ['a list made of another', [{ set: { 'game.palette': "[1, 2].map(i, i > 1 ? 'red' : 'trun')" } }], 'set.game.palette'],
    ['what a bind gives', [{ set: { 'game.paint': "cel.bind(x, 1, 'trun')" } }], 'set.game.paint'],
    ['the field of what is made', [{ create: { kind: 'pot', fields: { color: "'trun'" } } }], 'create.fields.color'],
    ['a value of a map', [{ create: { kind: 'pot', fields: { color: "'red'", by: "{'red': 'trun', 'blue': 'blue'}" } } }], 'create.fields.by'],
    ['a key of a map', [{ create: { kind: 'pot', fields: { color: "'red'", by: "{'red': 'red', 'trun': 'blue'}" } } }], 'create.fields.by'],
    ['a report', [seen("'trun'")], 'observe.with.color'],
    ['a list in a report', [seen("'red'", "['trun']")], 'observe.with.all'],
    ['a signal', [{ emit: 'dyed', with: { color: "'trun'", next: "'red'" } }], 'with.color'],
    ['a procedure', [{ call: 'dye', with: { color: "'trun'" } }], 'with.color'],
  ])('is refused in %s', (_name, effects, at) => {
    const message = said(effects);
    expect(message).toContain(COLOR);
    expect(message).toContain(`ruleset.intents.bump.effects.${effects.length - 1}.${at}: `);
    expect(message.split('\n')).toHaveLength(2);
  });

  it('is refused where it is worked out by a declaration', () => {
    expect(said([], (d) => { d.kinds.pot.fields.other = { type: 'color', init: "'trun'" }; })).toContain(`kinds.pot.fields.other.init: ${COLOR}`);
    expect(said([], (d) => { d.kinds.pot.derived = { hue: { type: 'color', value: "self.color == 'red' ? 'blue' : 'trun'" } }; })).toContain(`kinds.pot.derived.hue.value: ${COLOR}`);
    expect(said([], (d) => { d.intents.bump.params = { c: { type: 'color', in: "['red', 'trun']" } }; })).toContain(`intents.bump.params.c.in: ${COLOR}`);
  });

  it('is refused in a local that holds one: a param, or what a reaction returns', () => {
    expect(said([], (d) => { d.procedures.dye.do = [{ let: { color: "'trun'" } }]; })).toContain(`procedures.dye.do.0.let.color: ${COLOR}`);
    expect(said([], (d) => { d.reactions = [{ on: 'dyed', do: [{ let: { next: "'trun'" } }] }]; })).toContain(`reactions.0.do.0.let.next: ${COLOR}`);
  });

  it('is refused for a seat, where the ruleset says which there are', () => {
    const owner = (d: any) => { d.seats = ['a', 'b']; };
    expect(said([{ set: { 'actor.owner': "'c'" } }], owner)).toContain('"c" is not a seat');
    expect(said([{ set: { 'actor.owner': "'a'" } }], owner)).toBe('');
    expect(said([{ set: { 'actor.owner': "'c'" } }])).toBe('');
  });

  it('is not looked for where a string is compared, or is worked out in play', () => {
    for (const value of ["'trun' == 'x' ? 'red' : 'blue'", "['trun', 'red'].filter(c, c != 'trun')[0]", "game.palette.size() > 0 ? game.palette[0] : 'red'", "'re' + 'd'", "{'trun': 'red'}['trun']"]) {
      expect(said([{ set: { 'game.paint': value } }]), value).toBe('');
    }
  });
});
