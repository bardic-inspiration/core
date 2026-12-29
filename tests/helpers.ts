import { readFileSync } from 'node:fs';
import { parse as parseCel } from '@marcbachmann/cel-js';
import { parse } from 'yaml';
import { existsSync, readdirSync } from 'node:fs';
import {
  bindSeats, compile, compileBehaviors, compileExpression, loadScenario as loadScenarioWith, Match,
  type Behaviors, type BehaviorSetDoc, type GameEvent, type Registry, type Scenario, type Seat, type State,
} from '../src/index.ts';
import { loadKit, readMaps, readContent, readYaml } from '../src/load.ts';
import { standardKit } from '../src/kit.ts';

export const fixture = (name: string): any => parse(readFileSync(new URL(`./fixtures/${name}.yaml`, import.meta.url), 'utf8'));

/** A minimal valid ruleset to mutate in refusal tests: a token acts as `actor`, and its offers read evidence alone. */
export const tiny = (): any => ({
  format: 5,
  ruleset: { id: 'tiny', version: '1.0.0' },
  enums: { color: ['red', 'blue'] },
  globals: { turns: { type: 'int', default: 0 } },
  kinds: {
    token: {
      agent: { seat: 'owner' },
      fields: { owner: 'seat', color: 'color', value: { type: 'int', default: 1 } },
      derived: { double: { type: 'int', value: 'self.value * 2' } },
      checks: [{ that: 'self.value >= 0', message: 'value cannot be negative' }],
    },
  },
  signals: { bumped: { params: { token: 'token' } } },
  reactions: [{ on: 'bumped', do: [{ set: { 'game.turns': 'game.turns + 1' } }] }],
  intents: {
    bump: {
      actor: 'token',
      effects: [{ set: { 'actor.value': 'actor.value + 1' } }, { emit: 'bumped', with: { token: 'actor' } }],
    },
  },
  flow: [{ while: 'true', do: [{ each: 't', in: 'all.token', do: [{ prompt: { agent: 't', offer: ['bump'] } }] }] }],
});

/** A behavior set for the tiny ruleset. */
export const tinyBehaviors = (behaviors: Record<string, unknown> = { eager: { intents: { bump: 1 } } }): any => ({
  format: 5, behaviorSet: { id: 'tiny' }, ruleset: { id: 'tiny', version: '1.0.0' }, behaviors,
});

export const tinyScenario = (): any => ({
  format: 5,
  scenario: { id: 'pair' },
  ruleset: { id: 'tiny', version: '1.0.0' },
  seats: { a: {}, b: {} },
  entities: [
    { id: 't1', kind: 'token', fields: { owner: 'a', color: 'red' } },
    { id: 't2', kind: 'token', fields: { owner: 'b', color: 'blue' } },
  ],
  end: [{ when: 'all.token.all(t, t.value >= 3)', outcome: { result: "'done'", turns: 'game.turns' } }],
});

/** The standard pattern kit, as a copy to change. */
export const kit = (): any => structuredClone(standardKit);

export const compileWith = (base: unknown, extensions: unknown[] = []): Registry => compile({ kit: loadKit(), base, extensions });

const loaded = new WeakMap<Registry, Behaviors>();

/**
 * The behaviors that ship for a registry's ruleset: its default set, with
 * every other set whose extensions are all loaded laid over it.
 */
export function behaviorsFor(registry: Registry): Behaviors {
  let behaviors = loaded.get(registry);
  if (!behaviors) {
    const dir = `rulesets/${registry.id}/behaviors`;
    const path = new URL(`../${dir}`, import.meta.url);
    const files = existsSync(path) ? readdirSync(path).sort().map((file) => readYaml(`${dir}/${file}`) as BehaviorSetDoc) : [];
    const fits = (set: BehaviorSetDoc) => (set.extensions ?? []).every((id) => registry.layers.some((layer) => layer.id === id));
    const first = (set: BehaviorSetDoc) => (set.behaviorSet.id === 'default' ? 0 : 1);
    behaviors = compileBehaviors(registry, files.filter(fits).sort((a, b) => first(a) - first(b)));
    loaded.set(registry, behaviors);
  }
  return behaviors;
}

/** The seats a scenario names, each driven by its behavior, or at random without one. */
export const aiSeats = (scenario: Scenario, behaviors: Behaviors): Record<string, Seat> => bindSeats(scenario, behaviors);

export const play = (registry: Registry, scenario: Scenario, seed: string | number, behaviors = behaviorsFor(registry)) => {
  const match = new Match(registry, scenario, seed);
  return { match, ...match.run(bindSeats(scenario, behaviors)) };
};

/** The CompileError message of a refused input, or '' when it was accepted. */
export function refusal(run: () => unknown): string {
  try {
    run();
    return '';
  } catch (error) {
    if ((error as Error).name !== 'CompileError') throw error;
    return (error as Error).message;
  }
}

/** `source` with every receiver (what a member, an index or a method is read from) written as `wrap` gives it. */
export function rewriteReceivers(source: string, wrap: (receiver: string) => string): string {
  type Node = { op: string; args: any };
  const list = (nodes: Node[], w = wrap): string => nodes.map((node) => show(node, w)).join(', ');
  const show = ({ op, args }: Node, w = wrap): string => {
    switch (op) {
      case 'value': return typeof args === 'string' ? JSON.stringify(args) : typeof args === 'number' && Number.isInteger(args) ? `${args}.0` : String(args);
      case 'id': return args;
      case '.': return `${w(show(args[0], w))}.${args[1]}`;
      case '[]': return `${w(show(args[0], w))}[${show(args[1], w)}]`;
      // `has` takes a chain of names, which parentheses leave as it is and nothing else does.
      case 'call': return `${args[0]}(${list(args[1], args[0] === 'has' ? (receiver) => `(${receiver})` : w)})`;
      case 'rcall': return `${args[1].op === 'id' && args[1].args === 'cel' ? '(cel)' : w(show(args[1], w))}.${args[0]}(${list(args[2], w)})`;
      case 'list': return `[${list(args, w)}]`;
      case 'map': return `{${args.map(([key, value]: [Node, Node]) => `${show(key, w)}: ${show(value, w)}`).join(', ')}}`;
      case '?:': return `((${show(args[0], w)}) ? (${show(args[1], w)}) : (${show(args[2], w)}))`;
      case '!_': case '-_': return `${op[0]}(${show(args, w)})`;
      default: return `((${show(args[0], w)}) ${op} (${show(args[1], w)}))`;
    }
  };
  return show(parseCel(source).ast as unknown as Node);
}

/** Ways to write the same receiver: they change how an expression reads, and never what it reads. */
const RECEIVERS: ((receiver: string) => string)[] = [
  (receiver) => `(${receiver})`,
  (receiver) => `(  ( ${receiver} )\t)`,
  (receiver) => `(${receiver} // a comment (with a parenthesis, and \u00e9\u{1f600}\n)`,
  (receiver) => `(true ? ${receiver} : ${receiver})`,
];

/**
 * The refusal of `run`, or '' when it is accepted. `run` passes each expression through what it is given, and every
 * way to write the receivers must be refused for the same reasons, or accepted as the plain one is.
 */
export function refusalInEveryForm(run: (form: (source: any) => any) => unknown): string {
  const plain = refusal(() => run((source) => source));
  const bare = (message: string) => message.replace(/ \(in `[^`]*`\)/g, '');
  for (const wrap of RECEIVERS) {
    const other = refusal(() => run((source) => (typeof source === 'string' ? rewriteReceivers(source, wrap) : source)));
    if (bare(other) !== bare(plain)) throw new Error(`written ${wrap('x')}, it is refused with\n${other || '(nothing)'}\nand plainly with\n${plain || '(nothing)'}`);
  }
  return plain;
}

/** Passes every expression of a ruleset that is compiled in evidence scope, and every derived value one may read, through `form`. */
export function formOffers(doc: any, form: (source: any) => any): void {
  const each = (holder: any, keys = Object.keys(holder ?? {})) => { for (const key of keys) if (holder[key] !== undefined) holder[key] = form(holder[key]); };
  for (const kind of Object.values<any>(doc.kinds ?? {})) for (const derived of Object.values<any>(kind.derived ?? {})) each(derived, ['value']);
  for (const intent of Object.values<any>(doc.intents ?? {})) {
    each(intent, ['gate']);
    for (const param of Object.values<any>(intent.params ?? {})) if (typeof param !== 'string') { each(param, ['in']); each(param.range); }
  }
  const effects = (list: any[]): void => { for (const fx of list ?? []) { each(fx.prompt?.with); effects(fx.do); } };
  effects(doc.flow);
}

/** Loads a scenario with the maps that ship for its ruleset on hand, unless others are given. */
export const loadScenario = (registry: Registry, doc: unknown, options: Parameters<typeof loadScenarioWith>[2] = {}): Scenario =>
  loadScenarioWith(registry, doc, { maps: readMaps(registry.id), content: readContent(registry, registry.id), ...options });

/** Advances, rolling each 5e saving throw that is asked about, and gives what is asked next. */
export function rollSaves(match: Match) {
  for (let decision = match.advance(); ; decision = match.advance()) {
    const roll = decision?.options.findIndex((option) => option.intent === 'rollSave') ?? -1;
    if (roll < 0) return decision;
    match.submit(roll);
  }
}

/** The 5e intents that ask for a place once they are chosen, and what a test calls that place. */
const PLACED: Record<string, 'at' | 'to'> = {
  castWall: 'at', castStep: 'to', castDoor: 'to', castDispelArea: 'at', castStorm: 'at', castSummon: 'to', callFamiliar: 'to', recallFamiliar: 'to',
  monsterTeleport: 'to', blinkStep: 'to', cloudJaunt: 'to', moveEye: 'to', moveLights: 'to', moveHand: 'to', throwGlobe: 'to', tendPlants: 'at', wishPlace: 'at',
};

/** Points at a cell of the space, `up` feet above it, in answer to a 5e `placeAt`. */
export function placeAt(match: Match, seat: string, cell: { x: number; y: number; z: number }, up = 0): void {
  const decision = match.advance();
  const z = cell.z + up / 5;
  const index = decision?.seat !== seat ? -1 : decision.options.findIndex((option) => {
    const at = option.params.at as { x: number; y: number; z: number };
    return option.intent === 'placeAt' && at.x === cell.x && at.y === cell.y && at.z <= z && z <= at.z + option.ranges!.up.max / 5;
  });
  if (index < 0) throw new Error(`${seat} cannot place it at ${JSON.stringify(cell)}, ${up} feet up; legal: ${JSON.stringify(decision?.options)}`);
  match.submit(index, { up: 5 * (z - (decision!.options[index].params.at as { z: number }).z) });
}

/** Advances to the next decision and takes the first option matching `want`; fails if none does. */
export function choose(match: Match, seat: string, intent: string, want: Record<string, unknown> = {}): void {
  // What is asked in two steps is chosen in both.
  const place = PLACED[intent];
  if (place && place in want) {
    const { [place]: cell, up, ...rest } = want;
    choose(match, seat, intent, rest);
    match.advance();
    return placeAt(match, seat, cell as { x: number; y: number; z: number }, up as number | undefined);
  }
  if (intent === 'readySpell' && 'trigger' in want) {
    const { slot, pool, trigger, ...rest } = want;
    choose(match, seat, intent, rest);
    match.advance();
    return choose(match, seat, 'readyAt', { trigger, ...(slot === undefined ? {} : { slot }), ...(pool === undefined ? {} : { pool }) });
  }
  // A 5e creature asked to make a saving throw rolls it, unless the test is about that choice.
  if (intent !== 'rollSave' && intent !== 'failSave') rollSaves(match);
  const decision = match.advance();
  if (!decision) throw new Error(`the match ended before ${seat} could ${intent}`);
  if (decision.seat !== seat) throw new Error(`expected ${seat} to decide, but it is ${decision.seat}'s decision`);
  const index = decision.options.findIndex((option) =>
    option.intent === intent && Object.entries(want).every(([name, value]) =>
      (option.ranges && name in option.ranges) || JSON.stringify(option.params[name]) === JSON.stringify(value)));
  if (index < 0) throw new Error(`${seat} cannot ${intent} ${JSON.stringify(want)}; legal: ${JSON.stringify(decision.options)}`);
  const option = decision.options[index];
  if (option.ranges) {
    const values = Object.fromEntries(Object.keys(option.ranges).map((name) => [name, want[name] as number]));
    match.submit(index, values);
  } else {
    match.submit(index);
  }
}

/** Evaluates a global-scope expression over a state, as a stored value. */
export function read(registry: Registry, scenario: Scenario, state: State, source: string): unknown {
  return compileExpression(registry, source).evaluate(state, scenario);
}

/** Ends turns and declines reactions until `seat` is asked to choose `intent` (or anything, when no intent is named). */
export function until(match: Match, seat: string, intent?: string): void {
  for (let decision = match.advance(); decision; decision = match.advance()) {
    if (decision.seat === seat && (!intent || decision.options.some((option) => option.intent === intent))) return;
    const pass = decision.options.findIndex((option) => ['endTurn', 'holdReaction', 'idle', 'check', 'fold', 'rollSave', 'finishOff'].includes(option.intent));
    if (pass < 0) throw new Error(`${decision.seat} has no way to pass: ${JSON.stringify(decision.options)}`);
    match.submit(pass);
  }
  throw new Error(`the match ended before ${seat} was asked`);
}

// ── A whole project ────────────────────────────────────────────────────────

/** The tiny ruleset on a three by three grid whose terrain is public, with a report type to extend. */
export const tinyRuleset = (): any => ({
  ...tiny(),
  open: ['reports.+'],
  space: { grid: 'square', width: 3, height: 3, layers: { terrain: { type: 'string', default: 'open', public: true } } },
  reports: { seen: { fields: { value: 'int' } } },
});

/** An extension for the tiny ruleset. */
export const tinyExtension = (): any => ({
  format: 5, extension: { id: 'noted', version: '1.0.0' }, extends: { id: 'tiny', version: '1.0.0' },
  reports: { note: { fields: { text: 'string' } } },
});

/** A map for the tiny ruleset. */
export const tinyMap = (): any => ({
  format: 5, map: { id: 'yard' }, ruleset: { id: 'tiny', version: '1.0.0' },
  legend: { '.': {}, '#': { terrain: 'rock' } }, rows: ['...', '.#.', '...'],
});

/** A scenario for the tiny ruleset on its map. */
export const tinyMapScenario = (): any => ({ ...tinyScenario(), map: 'yard' });

/** Every document of a project, as `readProject` reads a ruleset directory. */
export const tinyProject = () => ({
  ruleset: tinyRuleset(),
  extensions: { noted: tinyExtension() },
  behaviors: { default: tinyBehaviors() },
  maps: { yard: tinyMap() },
  scenarios: { pair: tinyMapScenario() },
});

/** A small, self-contained input of an older format (3), kept to test that this core refuses it. */
export const otherFormat = (kind: 'ruleset' | 'extension' | 'kit' | 'behaviors' | 'map' | 'scenario'): any =>
  parse(readFileSync(new URL(`./fixtures/format3/${kind}.yaml`, import.meta.url), 'utf8'));

/** The log entries of one type, without where they fell (`seq`, and the `cause` that points at one) or whatever else is dropped. */
export const entriesOf = (log: GameEvent[], type: string, drop: string[] = []): unknown[] =>
  log.filter((event) => event.t === type).map((event) => {
    const { seq: _seq, cause: _cause, ...rest } = event as GameEvent & { seq?: number; cause?: number };
    for (const key of drop) delete (rest as Record<string, unknown>)[key];
    return rest;
  });
