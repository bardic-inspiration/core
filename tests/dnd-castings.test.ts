// A rule that holds a casting, an effect, an item or an object while something happens: a save, damage or a fall may end
// it, by a caster's Concentration for one, and it is then no longer there to read. This looks through every rule for one
// that would.

import { describe, expect, it } from 'vitest';
import type { Compiled, Fx } from '../src/compile/program.ts';
import type { Registry } from '../src/index.ts';
import { loadRuleset } from '../src/load.ts';
import { withModule } from './dnd-table.ts';

/** The kinds of thing that end in play while a rule still holds them. */
type Ending = 'ongoing' | 'effect' | 'item' | 'thing';
/**
 * What a creature does on being told of itself, as nearly every rule has it be, that ends a casting: one alone, that of
 * a Shillelagh whose club it put away or of a Mage Armor it put armor over. Neither is asked anything while it goes on.
 */
const TOLD = /'shillelagh'|who\.suit\b/;
/**
 * While a casting is ending it is still there, for all that hear of it. A spell whose end may hurt its caster gives up
 * `concentration` first, so that the hurt does not end it again: no expression shows that, and the tests of those
 * spells do.
 */
const ENDING = 'spell.ended';

type Type = { k: string; kind?: string };
const isExpression = (value: object): value is Compiled => 'source' in value && 'run' in value;
/** An expression without what is inside its strings. */
const bare = (source: string): string => source.replace(/'[^']*'|"[^"]*"/g, "''").replace(/\s+/g, ' ');

/** Every read of one of a kind that may no longer be there, by where it is written. */
function lateReads(registry: Registry, kind: Ending): string[] {
  const isHeld = (type: Type): boolean => type.k === 'ref' && type.kind === kind;
  const { blocks, procedures, signals, intents } = registry;
  const nested = (fx: Fx): string[] => [
    ...('do' in fx ? [fx.do] : []), ...(fx.op === 'if' ? [fx.then, fx.else] : []), ...(fx.op === 'prompt' ? [fx.ifNone] : []),
  ].filter((block) => block !== undefined);
  const text = ({ when, do: block }: { when?: Compiled; do: string }): string => [when, ...blocks.get(block)!.map((fx) => ('in' in fx ? fx.in : undefined))].map((part) => part?.source ?? '').join();
  /** What an effect runs, besides its own blocks. */
  const runs = (fx: Fx): string[] =>
    fx.op === 'call' ? [procedures.get(fx.procedure)!.do]
      : fx.op === 'emit' ? signals.get(fx.signal)!.reactions.filter((reaction) => fx.signal !== 'creature.told' || !TOLD.test(text(reaction))).map((reaction) => reaction.do)
        : fx.op === 'prompt' ? fx.offer.map((name) => intents.get(name)!.effects) : [];

  // The blocks that may end one, whoever's it is.
  const destroys = (fx: Fx): fx is Extract<Fx, { op: 'destroy' }> => fx.op === 'destroy' && fx.target.type === `kind.${kind}`;
  const callers = new Map<string, string[]>();
  const ends = new Set<string>();
  for (const [block, effects] of blocks) {
    for (const fx of effects) {
      if (destroys(fx)) ends.add(block);
      for (const run of [...nested(fx), ...runs(fx)]) callers.set(run, [...callers.get(run) ?? [], block]);
    }
  }
  for (const block of ends) for (const caller of callers.get(block) ?? []) ends.add(caller);

  /** The expressions of an effect itself, not of its blocks. */
  const expressions = (value: unknown): Compiled[] => typeof value !== 'object' || value === null ? []
    : isExpression(value) ? [value] : Object.values(value).flatMap(expressions);
  /** Whether an expression reads more of the one held as `name` than its id, which is there to read when nothing else is. */
  const reads = (expression: Compiled, name: string): boolean => {
    // Beside a check that it is still there, which is worked out first.
    const text = bare(expression.source);
    const rest = stillThere(text, name) ? '' : text;
    return expression.reads!.includes(name) && new RegExp(`(?<![.\\w])${name}\\b(?! ?\\. ?id\\b)`).test(rest.replaceAll(new RegExp(`\\[ ?${name} ?\\]`, 'g'), ''));
  };
  const stillThere = (text: string, name: string): boolean => {
    let outer = text;
    for (let before = ''; before !== outer;) outer = (before = outer).replace(/\([^()]*\)/g, '');
    return new RegExp(`(^|&& )all\\.${kind}\\.exists\\((\\w+), \\2\\.id == ${name}\\.id\\b`).test(text) && !outer.includes('||');
  };
  /** Whether a procedure may be handed one that is no longer there. */
  const tolerant = new Map<string, boolean>();
  const tolerates = (procedure: string, param: string): boolean => {
    const key = `${procedure}.${param}`;
    if (!tolerant.has(key)) {
      tolerant.set(key, true);
      const found: string[] = [];
      follow(procedures.get(procedure)!.do, [param], true, found);
      tolerant.set(key, found.length === 0);
    }
    return tolerant.get(key)!;
  };
  /** Whether a list gives one item at most, so that nothing its item does comes before another. */
  const single = ({ source }: Compiled): boolean => /^targets\(\w+\)|^\[[^,]*\]$|\(\w+, \w+\.id == [^&|]+\)$|\(\w+, \w+\.id == [^|]+&&[^|]*\)$/.test(source.replace(/\s+/g, ' '));

  /** Follows a block with these names, all of the same one, `gone` when it may not be there. Gives whether it may be gone after. */
  function follow(block: string, names: string[], gone: boolean, found: string[]): boolean {
    for (const fx of blocks.get(block)!) {
      const late = (own: unknown): void => {
        for (const name of names) for (const expression of expressions(own)) if (reads(expression, name)) found.push(`${expression.path}: ${expression.source.replace(/\s+/g, ' ')}`);
      };
      const { do: _do, then: _then, else: _else, ifNone: _ifNone, ...own } = fx as Record<string, unknown>;
      if (fx.op === 'each') {
        if (names.some((name) => fx.in.source.replace(/\s+/g, '') === `[${name}]`)) {
          // A list of it alone runs only while it is there.
          gone = follow(fx.do, [...names, fx.as], false, found) || gone;
          continue;
        }
        if (gone) late(own);
        const visible = names.filter((name) => name !== fx.as);
        for (let pass = single(fx.in) ? 1 : 0; pass < 2; pass++) gone = follow(fx.do, visible, gone, found) || gone;
      } else if (fx.op === 'while') {
        for (let pass = 0; pass < 2; pass++) {
          if (gone) late(own);
          gone = follow(fx.do, names, gone && !names.some((name) => stillThere(bare(fx.when.source), name)), found) || gone;
        }
      } else if (fx.op === 'if') {
        if (gone) late(own);
        const kept = names.some((name) => stillThere(bare(fx.when.source), name));
        const after = [fx.then, fx.else].map((branch, i) => branch !== undefined && follow(branch, names, gone && !(kept && i === 0), found));
        gone ||= after.some(Boolean);
      } else {
        if (gone) {
          if (fx.op === 'call') late(fx.args.filter(({ name, value }) => !(names.includes(value.source) && tolerates(fx.procedure, name))));
          // To destroy what is gone does nothing.
          else if (!destroys(fx) || !names.includes(fx.target.source)) late(own);
          if (fx.op === 'set') for (const { target, value } of fx.writes) if (names.includes(target.owner)) found.push(`${value.path}: sets ${target.owner}.${target.field}`);
        }
        if (destroys(fx) || runs(fx).some((run) => ends.has(run))) gone = true;
        for (const branch of nested(fx)) follow(branch, names, gone, found);
      }
    }
    return gone;
  }

  const found: string[] = [];
  for (const effects of blocks.values()) for (const fx of effects) if (fx.op === 'each' && isHeld(fx.type)) follow(fx.do, [fx.as], false, found);
  for (const { params, do: block } of procedures.values()) for (const [name, type] of params) if (isHeld(type)) follow(block, [name], false, found);
  for (const { name: signal, params, reactions } of signals.values()) {
    if (kind === 'ongoing' && signal === ENDING) continue;
    for (const [name, type] of params) {
      if (!isHeld(type)) continue;
      let gone = false;
      for (const { when, do: block } of reactions) {
        // Its reactions run one after another, on the same one.
        if (gone && when && reads(when, name)) found.push(`${when.path}: ${when.source.replace(/\s+/g, ' ')}`);
        gone = follow(block, [name], false, found) || gone;
      }
    }
  }
  return [...new Set(found)];
}

describe('what something may have ended', () => {
  it('is read no more by any rule, when it is a casting', () => {
    expect(lateReads(loadRuleset('dnd-5e-2024'), 'ongoing')).toEqual([]);
  });

  it('nor when it is an effect', () => {
    expect(lateReads(loadRuleset('dnd-5e-2024'), 'effect')).toEqual([]);
  });

  it.each(['item', 'thing'] as const)('nor when it is an %s', (kind) => {
    expect(lateReads(loadRuleset('dnd-5e-2024'), kind)).toEqual([]);
  });

  it('is found where a rule reads a casting so', () => {
    const over = (effects: unknown[]) => lateReads(withModule({
      requires: ['core', 'combat', 'magic'],
      reactions: [{ on: 'turn.end', do: [{ each: 'work', in: "all.ongoing.filter(w, w.caster == actor)", do: effects }] }],
    }), 'ongoing').map((read) => read.slice(read.indexOf(': ') + 2));
    const hurt = (amount: string) => ({ call: 'harm', with: { by: 'actor', target: 'actor', amount, damageType: "'fire'" } });
    const mark = { set: { 'work.left': '1' } };
    expect(over([hurt('work.level'), hurt('work.level')])).toEqual(['work.level']);
    expect(over([hurt('1'), mark])).toEqual(['sets work.left']);
    // What comes before the harm, a guard, and what is read first are all sound.
    expect(over([mark, { let: { level: 'work.level' } }, hurt('level'), hurt('level')])).toEqual([]);
    expect(over([hurt('1'), { each: 'still', in: '[work]', do: [{ set: { 'still.left': 'work.level' } }] }])).toEqual([]);
    expect(over([hurt('1'), { if: 'all.ongoing.exists(w, w.id == work.id) && work.level > 1', then: [mark] }])).toEqual([]);
    // A second item comes after the first, and a guard says nothing of what follows an `or`.
    expect(over([{ each: 'n', in: '[1, 2]', do: [hurt('work.level')] }])).toEqual(['work.level']);
    expect(over([hurt('1'), { if: 'all.ongoing.exists(w, w.id == work.id) || work.level > 1', then: [mark] }])).toHaveLength(2);
  }, 60_000);

  it('is found where a rule reads an effect so', () => {
    const over = (effects: unknown[]) => lateReads(withModule({
      requires: ['core', 'combat', 'magic', 'spellcraft'],
      reactions: [{ on: 'turn.end', do: [{ each: 'mark', in: 'actor.effects', do: effects }] }],
    }), 'effect').map((read) => read.slice(read.indexOf(': ') + 2));
    const hurt = { call: 'harm', with: { by: 'actor', target: 'actor', amount: '1', damageType: "'fire'" } };
    expect(over([hurt, { set: { 'mark.made': 'mark.made + 1' } }])).toEqual(['mark.made + 1', 'sets mark.made']);
    expect(over([hurt, { each: 'work', in: 'mark.upheldBy', do: [] }])).toEqual(['mark.upheldBy']);
    // One that is gone may be destroyed again.
    expect(over([hurt, { each: 'still', in: '[mark]', do: [{ set: { 'still.made': 'still.made + 1' } }] }, { destroy: 'mark' }])).toEqual([]);
  }, 60_000);

  it('is found where a rule reads an item or an object so', () => {
    const over = (kind: Ending, all: string, effects: unknown[]) => lateReads(withModule({
      requires: ['core', 'equipment', 'combat', 'magic', 'gear'],
      reactions: [{ on: 'turn.end', do: [{ each: 'one', in: all, do: effects }] }],
    }), kind).map((read) => read.slice(read.indexOf(': ') + 2));
    const burn = (thing: string) => ({ call: 'harmThing', with: { thing, amount: '5', damageType: "'fire'" } });
    expect(over('thing', 'all.thing', [burn('one'), burn('one')])).toEqual(['one']);
    expect(over('thing', 'all.thing', [burn('one'), { each: 'still', in: '[one]', do: [burn('still')] }])).toEqual([]);
    const hurt = { call: 'harm', with: { by: 'actor', target: 'actor', amount: '1', damageType: "'fire'" } };
    expect(over('item', 'actor.holds', [hurt, { set: { 'one.lit': 'false' } }])).toEqual(['sets one.lit']);
    expect(over('item', 'actor.holds', [{ set: { 'one.lit': 'false' } }, hurt])).toEqual([]);
  }, 60_000);
});
