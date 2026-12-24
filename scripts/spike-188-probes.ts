// SPIKE (#188): throwaway. Compiles small documents that probe what format 4 refuses.
//   node --experimental-strip-types --no-warnings scripts/spike-188-probes.ts
import { parse } from 'yaml';
import { compile, CompileError } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
const head = `format: 4
ruleset: { id: probe, version: 0.0.1 }
enums: { damageType: [fire, cold], trait: [agile, deadly] }
space: { grid: square, adjacency: 8, unit: 5 }
`;
const base = `kinds:
  creature:
    agent: { seat: seat }
    fields: { seat: seat, pos: cell, actions: { type: int, default: 3 }, movement: { type: int, default: 0 } }
reports:
  me: { fields: { pos: cell, actions: int, movement: int } }
  contact: { subject: creature, fields: { pos: cell } }
`;
const probes: Record<string, string> = {
  'sparse enum map': head + `kinds:
  creature:
    agent: { seat: seat }
    fields: { seat: seat, resist: { type: "map<damageType,int>", default: { fire: 5 } } }
flow: []
`,
  'intent returns an entity': head + base + `intents:
  pick:
    actor: creature
    returns: { victim: creature }
    params: { target: { type: string, contact: contact } }
    effects:
      - let: { victim: actor }
      - each: v
        in: "targets(target)"
        do:
          - let: { victim: v }
flow:
  - each: c
    in: all.creature
    do:
      - prompt: { agent: c, offer: [pick], as: { who: victim }, default: { victim: c } }
      - set: { who.actions: 0 }
`,
  'map in a report': head + `kinds:
  creature:
    agent: { seat: seat }
    fields: { seat: seat }
reports:
  me: { fields: { conditions: "map<string,int>" } }
flow: []
`,
  'optional contact (a key the report lacks)': head + base + `intents:
  aim:
    actor: creature
    params: { second: { type: string, contact: contact, in: "reports.contact.map(c, c.key) + ['nobody']" } }
    effects: []
flow: []
`,
  'list of contacts as one parameter': head + base + `intents:
  aim:
    actor: creature
    params: { both: { type: "list<string>", contact: contact } }
    effects: []
flow: []
`,
  'activity: a repeating prompt inside an intent': head + base + `intents:
  charge:
    actor: creature
    gate: "reports.me[0].fields.actions >= 2"
    effects:
      - set: { actor.actions: "actor.actions - 2", actor.movement: 50 }
      - prompt: { agent: actor, offer: [pace, halt], repeat: true }
  pace:
    actor: creature
    params: { to: { type: cell, in: "neighbors(reports.me[0].fields.pos)" } }
    gate: "reports.me[0].fields.movement >= 5"
    effects:
      - set: { actor.pos: to, actor.movement: "actor.movement - 5" }
      - observe: { to: actor, report: me, key: "'me'", with: { pos: actor.pos, actions: actor.actions, movement: actor.movement } }
  halt:
    actor: creature
    effects:
      - done: true
flow:
  - each: c
    in: all.creature
    do:
      - prompt: { agent: c, offer: [charge] }
`,
  'the 5-10-5 measure in a gate': head + base + `intents:
  shoot:
    actor: creature
    params: { target: { type: string, contact: contact } }
    gate: >-
      cel.bind(a, reports.me[0].fields.pos, cel.bind(b, reports.contact.filter(c, c.key == target)[0].fields.pos,
        cel.bind(dx, abs(a.x - b.x), cel.bind(dy, abs(a.y - b.y), 5 * (max(dx, dy) + floorDiv(min(dx, dy), 2)) <= 30))))
    effects: []
flow: []
`,
  'a derived value with a parameter': head + `kinds:
  creature:
    agent: { seat: seat }
    fields: { seat: seat, pos: cell }
    derived:
      feetTo: { type: int, params: { other: cell }, value: "5 * max(abs(self.pos.x - other.x), abs(self.pos.y - other.y))" }
flow: []
`,
  'a procedure called from a gate': head + base + `procedures:
  feet:
    params: { a: cell, b: cell }
    returns: { feet: int }
    do:
      - let: { feet: "5 * max(abs(a.x - b.x), abs(a.y - b.y))" }
intents:
  shoot:
    actor: creature
    params: { target: { type: string, contact: contact } }
    gate: "feet(reports.me[0].fields.pos, reports.contact.filter(c, c.key == target)[0].fields.pos) <= 30"
    effects: []
flow: []
`,
  'an enum compared in order': head.replace('trait: [agile, deadly]', 'degree: [criticalFailure, failure, success, criticalSuccess]') + `kinds:
  creature:
    agent: { seat: seat }
    fields: { seat: seat, last: { type: degree, default: failure } }
    derived:
      passed: { type: bool, value: "self.last >= 'success'" }
flow: []
`,
};
for (const [name, text] of Object.entries(probes)) {
  try { compile({ kit: standardKit, base: parse(text) }); console.log(`OK       ${name}`); }
  catch (error) { console.log(`REFUSED  ${name}\n         ${error instanceof CompileError ? error.message.split('\n').slice(0, 4).join('\n         ') : String(error).slice(0, 300)}`); }
}
