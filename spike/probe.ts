// SPIKE (#183): small documents that show what the compiler refuses.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { compile, CompileError } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';

const base = () => parse(readFileSync(new URL('./chess/ruleset.yaml', import.meta.url), 'utf8'));
const attempt = (name: string, change: (doc: any) => void) => {
  const doc = base();
  change(doc);
  try { compile({ kit: standardKit, base: doc }); console.log(`accepted: ${name}`); }
  catch (error) {
    if (!(error instanceof CompileError)) throw error;
    console.log(`refused:  ${name}\n            ${error.issues.slice(0, 2).map((i) => `${i.path}: ${i.message}`).join('\n            ')}`);
  }
};

attempt('a gate that reads a global', (d) => { d.intents.move.gate = ["game.quiet < 100"]; });
attempt('a public global', (d) => { d.globals.quiet.public = true; });
attempt('an empty list literal in a typed branch', (d) => { d.kinds.piece.derived.tries.value = "self.aim + (self.type == 'pawn' ? [self.pos.offset(0, self.forward)] : [])"; });
attempt('a parameter named `as`', (d) => { d.intents.move.params.as = d.intents.move.params.becomes; delete d.intents.move.params.becomes; d.intents.move.effects = []; });
attempt('a derived value that takes a parameter', (d) => { d.kinds.piece.derived.clear = { type: 'bool', params: { to: 'cell' }, value: 'to != self.pos' }; });
attempt('a derived map keyed by cell', (d) => { d.kinds.piece.derived.clear = { type: 'map<cell,bool>', each: 'c', value: 'c != self.pos' }; });
attempt('a list of lists in a global', (d) => { d.globals.grid = { type: 'list<list<int>>', default: [] }; });
attempt('string() of an int and a seat in an effect', (d) => { d.intents.move.effects.push({ let: { key: "string(to.x) + string(game.turn)" } }); });
attempt('a list of entities as a parameter', (d) => { d.intents.move.params.others = { type: 'list<piece>', in: '[all.piece]' }; });
attempt('a procedure called from a derived value', (d) => { d.procedures = { ...d.procedures, f: { params: { a: 'cell' }, returns: { b: 'bool' }, do: [{ let: { b: 'true' } }] } }; d.kinds.piece.derived.clear = { type: 'bool', value: 'f(self.pos)' }; });
attempt('emptying a map global with {}', (d) => { d.intents.move.effects.push({ set: { 'game.seen': '{}' } }); });
attempt('emptying a list global with []', (d) => { d.globals.hist = { type: 'list<string>', default: [] }; d.intents.move.effects.push({ set: { 'game.hist': '[]' } }); });
attempt('a local that starts as []', (d) => { d.intents.move.effects.push({ let: { xs: '[]' } }, { let: { xs: 'xs + [to]' } }); });
