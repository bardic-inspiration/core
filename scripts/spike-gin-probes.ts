// SPIKE (#187): the smallest documents that show what gin rummy could not say directly.
import { compile, compileBehaviors, loadScenario, Match, RandomSeat, CompileError } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { parse } from 'yaml';

const head = `
format: 4
ruleset: { id: probe, version: 0.1.0 }
`;
const player = `
kinds:
  player:
    public: true
    agent: { seat: seat }
    fields:
      seat: { type: seat, public: true }
      hand: { type: list<int>, default: [] }
`;
const probes: Record<string, string> = {
  'A. a parameter that is a whole meld (list<int> chosen from a list of lists)': head + player + `
reports:
  hand: { recall: false, fields: { cards: "list<int>" } }
intents:
  lay:
    actor: player
    params:
      meld:
        type: list<int>
        in: "range(13).filter(r, reports.hand[0].fields.cards.filter(c, c / 4 == r).size() >= 3).map(r, reports.hand[0].fields.cards.filter(c, c / 4 == r))"
    effects:
      - set: { actor.hand: "actor.hand.filter(c, !(c in meld))" }
flow:
  - each: p
    in: all.player
    do:
      - observe: { to: p, report: hand, key: "'hand'", with: { cards: p.hand } }
      - prompt: { agent: p, offer: [lay] }
`,
  'B. a report that lists melds (a list of lists)': head + player + `
reports:
  melds: { recall: false, fields: { groups: "list<list<int>>" } }
flow: []
`,
  'C. a gate on a derived value of the private hand': head + player.replace('hand: { type: list<int>, default: [] }', `hand: { type: list<int>, default: [] }
    derived:
      deadwood: { type: int, value: "self.hand.map(c, min(10, c / 4 + 1)).sum()" }`) + `
intents:
  knock:
    actor: player
    gate: "actor.deadwood <= 10"
    effects: []
flow:
  - each: p
    in: all.player
    do:
      - prompt: { agent: p, offer: [knock] }
`,
  'D. a global every player knows (the top of the pile)': head + player + `
globals:
  top: { type: int, default: -1, public: true }
flow: []
`,
  'E. a gate that reads a plain global (the top of the pile)': head + player + `
globals:
  top: { type: int, default: -1 }
intents:
  take:
    actor: player
    gate: "game.top >= 0"
    effects: []
flow:
  - each: p
    in: all.player
    do:
      - prompt: { agent: p, offer: [take] }
`,
  'F. a named expression with a parameter (deadwood of any list of cards)': head + player + `
functions:
  pips: { params: { cards: "list<int>" }, type: int, value: "cards.map(c, min(10, c / 4 + 1)).sum()" }
flow: []
`,
  'G. flatten: a list of melds built rank by rank': head + player.replace('hand: { type: list<int>, default: [] }', `hand: { type: list<int>, default: [] }
    derived:
      sets: { type: "list<list<int>>", value: "range(13).map(r, self.hand.filter(c, c / 4 == r)).filter(g, g.size() >= 3)" }
      threes: { type: "list<list<int>>", value: "self.sets.map(g, range(4).map(s, g.filter(c, c % 4 != s))).flatten()" }`) + `
flow: []
`,
  'H. a derived value typed as a list of lists (works)': head + player.replace('hand: { type: list<int>, default: [] }', `hand: { type: list<int>, default: [] }
    derived:
      sets: { type: "list<list<int>>", value: "range(13).map(r, self.hand.filter(c, c / 4 == r)).filter(g, g.size() >= 3)" }`) + `
flow: []
`,
};

const scenarioDoc = {
  format: 4, scenario: { id: s }, ruleset: { id: 'probe', version: '0.1.0' }, seats: { a: {} },
  entities: [{ id: 'p', kind: 'player', fields: { seat: 'a', hand: [0, 1, 2, 4, 5, 6, 7, 9] } }], end: [],
} as any;
function s() {}
scenarioDoc.scenario.id = 's';

for (const [label, text] of Object.entries(probes)) {
  try {
    const registry = compile({ kit: standardKit, base: parse(text) });
    let note = 'compiles';
    if (label.startsWith('A')) {
      const scenario = loadScenario(registry, scenarioDoc);
      const match = new Match(registry, scenario, 1);
      const decision = match.advance();
      note += `; offers ${JSON.stringify(match.request().options)}`;
      match.run({ a: new RandomSeat() } as any);
      note += `; hand after ${JSON.stringify((match.state.entities.p as any).fields.hand)}`;
    }
    console.log(`${label}\n   -> ${note}`);
  } catch (error) {
    if (!(error instanceof CompileError)) { console.log(`${label}\n   -> threw ${(error as Error).message.split('\n')[0]}`); continue; }
    console.log(`${label}\n   -> refused: ${error.issues.map((i) => `[${i.code}] ${i.path}: ${i.message}`).join(' | ').slice(0, 400)}`);
  }
}
