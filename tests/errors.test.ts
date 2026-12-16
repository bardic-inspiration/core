// Error codes: every RuleError and every CompileError issue carries a code
// from the closed tables documented in docs/api.md.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  bindSeats, compile, compileBehaviors, compileExpression, fork, loadMap, Match, replay,
  CompileError, RuleError, type CompileErrorCode, type CompileIssue, type RuleErrorCode,
} from '../src/index.ts';
import { COMPILE_ERROR_CODES, RULE_ERROR_CODES } from '../src/compile/program.ts';
import { compileWith, loadScenario, tiny, tinyBehaviors, tinyScenario } from './helpers.ts';

const CLOSED_RULE_CODES = new Set<string>([
  'hidden',
  'missing',
  'invalid-value',
  'not-allowed',
  'no-option',
  'ambiguous-option',
  'no-decision',
  'cycle',
  'limit',
  'diverged',
  'expression',
  'no-space',
  'wrong-registry',
]);

const CLOSED_COMPILE_CODES = new Set<string>([
  'schema',
  'format',
  'version',
  'unknown',
  'duplicate',
  'type',
  'closed',
  'cycle',
  'invalid',
]);

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

function expectRuleError(fn: () => unknown, code: RuleErrorCode): RuleError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RuleError);
    const rule = error as RuleError;
    expect(CLOSED_RULE_CODES.has(rule.code)).toBe(true);
    expect(rule.code).toBe(code);
    return rule;
  }
  throw new Error(`expected RuleError(${code}), but nothing was thrown`);
}

function expectCompileError(fn: () => unknown, code?: CompileErrorCode): CompileIssue[] {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(CompileError);
    const issues = (error as CompileError).issues;
    expect(issues.length).toBeGreaterThan(0);
    for (const issue of issues) {
      expect(CLOSED_COMPILE_CODES.has(issue.code)).toBe(true);
      expect(typeof issue.path).toBe('string');
      expect(typeof issue.message).toBe('string');
    }
    if (code) expect(issues.some((issue) => issue.code === code)).toBe(true);
    return issues;
  }
  throw new Error(`expected CompileError(${code ?? 'any'}), but nothing was thrown`);
}

describe('closed error code tables', () => {
  it('exposes the exact closed RuleError code set', () => {
    expect(new Set<string>(RULE_ERROR_CODES)).toEqual(CLOSED_RULE_CODES);
  });

  it('exposes the exact closed CompileError code set', () => {
    expect(new Set<string>(COMPILE_ERROR_CODES)).toEqual(CLOSED_COMPILE_CODES);
  });

  it('every RuleError throw site in src/ passes a closed code', () => {
    const srcRoot = new URL('../src', import.meta.url).pathname;
    const files = sourceFiles(srcRoot);
    let sites = 0;
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const match of content.matchAll(/new RuleError\(([^,]+),/g)) {
        sites += 1;
        const literal = /^'([^']+)'$/.exec(match[1].trim());
        expect(literal, `expected literal RuleError code in ${file}: ${match[0]}`).not.toBeNull();
        expect(CLOSED_RULE_CODES.has(literal![1]), `unknown RuleError code ${literal![1]} in ${file}`).toBe(true);
      }
    }
    expect(sites).toBeGreaterThan(0);
  });
});

describe('RuleError codes', () => {
  it('uses hidden when reading hidden fields or globals from a seat view', () => {
    const doc = tiny();
    doc.globals.vault = { type: 'int', default: 7, visible: 'false' };
    doc.kinds.token.fields.secret = { type: 'int', default: 3, visible: 'self.owner == viewer' };
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const decision = match.advance()!;

    const behaviors = compileBehaviors(registry, tinyBehaviors({
      peeker: { scores: { bump: 'all.token.map(t, t.secret).sum()' } },
      thief: { scores: { bump: 'game.vault' } },
    }));
    expectRuleError(() => match.scores(behaviors.byName.get('peeker')!, decision.seat, decision.options), 'hidden');
    expectRuleError(() => match.scores(behaviors.byName.get('thief')!, decision.seat, decision.options), 'hidden');

    const expr = compileExpression(registry, 'game.vault');
    expectRuleError(() => expr.evaluate(match.state, scenario, { viewer: 'a' }), 'hidden');
  });

  it('uses missing for nonexistent entities, addresses, drivers, seats, intents, layers, and relations', () => {
    const doc = tiny();
    doc.space = { grid: 'square', width: 2, height: 2, layers: { ground: { type: 'int', default: 0, mutable: true } } };
    const registry = compileWith(doc);
    const sDoc = tinyScenario();
    sDoc.seats.ref = { referee: true };
    const scenario = loadScenario(registry, sDoc);
    const match = new Match(registry, scenario, 1);

    expectRuleError(() => match.step({}), 'missing');
    expectRuleError(() => match.author('ref', [{ set: { id: 't1', field: 'weight', value: 1 } }]), 'missing');
    expectRuleError(() => match.author('ref', [{ destroy: 'ghost' }]), 'missing');
    expectRuleError(() => match.author('ref', [{ ground: { at: [0, 0], layer: 'lava', value: 1 } }]), 'missing');
    expectRuleError(() => match.author('ref', [{ link: { rel: 'holds', from: 't1', to: 't2' } }]), 'missing');
    expectRuleError(() => match.adjudicate('ref', 't1', 'fly', {}), 'missing');
    expectRuleError(() => match.adjudicate('ref', 'nobody', 'bump', { token: 't1' }), 'missing');
    const expr = compileExpression(registry, 'game.turns');
    expectRuleError(() => expr.evaluate(match.state, scenario, { viewer: 'nobody' }), 'missing');
  });

  it('uses invalid-value for bad types, out-of-range rolls, and failed kind checks', () => {
    const doc = tiny();
    doc.intents.badRoll = {
      params: {},
      effects: [{ roll: { as: 'r', n: 1, d: 0 } }],
    };
    const registry = compileWith(doc);
    const sDoc = tinyScenario();
    sDoc.seats.ref = { referee: true };
    const scenario = loadScenario(registry, sDoc);
    const match = new Match(registry, scenario, 1);

    expectRuleError(() => match.author('ref', [{ set: { id: 't1', field: 'value', value: 'bad' } }]), 'invalid-value');
    expectRuleError(() => match.author('ref', [{ set: { id: 't1', field: 'value', value: -5 } }]), 'invalid-value');
    expectRuleError(() => match.adjudicate('ref', 't1', 'bump', { token: 'nope' }), 'invalid-value');
    const expr = compileExpression(registry, 'n + 1', { vars: { n: 'int' } });
    expectRuleError(() => expr.evaluate(match.state, scenario, { vars: { n: 'x' } }), 'invalid-value');

    match.adjudicate('ref', 't1', 'badRoll', {});
    expectRuleError(() => match.advance(), 'invalid-value');
  });

  it('uses not-allowed for non-referee calls, immutable layers, duplicate authored ids, and misplaced done', () => {
    const doc = tiny();
    doc.space = { grid: 'square', width: 2, height: 2, layers: { rock: { type: 'int', default: 0 } } };
    const registry = compileWith(doc);
    const sDoc = tinyScenario();
    sDoc.seats.ref = { referee: true };
    const scenario = loadScenario(registry, sDoc);
    const match = new Match(registry, scenario, 1);

    expectRuleError(() => match.author('a', [{ destroy: 't1' }]), 'not-allowed');
    expectRuleError(() => match.adjudicate('a', 't1', 'bump', { token: 't1' }), 'not-allowed');
    expectRuleError(() => match.author('ref', [{ ground: { at: [0, 0], layer: 'rock', value: 1 } }]), 'not-allowed');
    expectRuleError(() => match.author('ref', [{ create: { id: 't1', kind: 'token', fields: { owner: 'a', color: 'red' } } }]), 'not-allowed');

    const badDone = tiny();
    badDone.intents.bump.effects.push({ done: true });
    badDone.flow = [{ prompt: { agent: 'all.token.first()', offer: ['bump'], repeat: true } }];
    const doneReg = compileWith(badDone);
    const doneScen = tinyScenario();
    doneScen.seats.ref = { referee: true };
    const doneMatch = new Match(doneReg, loadScenario(doneReg, doneScen), 1);
    doneMatch.adjudicate('ref', 't1', 'bump', { token: 't1' });
    expectRuleError(() => doneMatch.advance(), 'not-allowed');
  });

  it('uses no-option when submitting an out-of-range option index or choosing with no match', () => {
    const registry = compileWith(tiny());
    const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
    match.advance();
    expectRuleError(() => match.submit(99), 'no-option');
    expectRuleError(() => match.choose({ intent: 'nope' }), 'no-option');
  });

  it('uses ambiguous-option when choosing by intent matches more than one option', () => {
    const registry = compileWith(tiny());
    const sDoc = tinyScenario();
    sDoc.entities.push({ id: 't3', kind: 'token', fields: { owner: 'a', color: 'blue' } });
    const match = new Match(registry, loadScenario(registry, sDoc), 1);
    match.advance();
    expectRuleError(() => match.choose({ intent: 'bump' }), 'ambiguous-option');
  });

  it('uses no-decision when no decision is pending or the match has ended', () => {
    const registry = compileWith(tiny());
    const sDoc = tinyScenario();
    sDoc.seats.ref = { referee: true };
    const scenario = loadScenario(registry, sDoc);
    const match = new Match(registry, scenario, 1);

    expectRuleError(() => match.submit(0), 'no-decision');
    expectRuleError(() => match.choose({ intent: 'bump' }), 'no-decision');
    expectRuleError(() => match.pick(2), 'no-decision');
    expectRuleError(() => match.request(), 'no-decision');
    expectRuleError(() => match.explain(), 'no-decision');

    match.run(bindSeats(scenario, compileBehaviors(registry, tinyBehaviors())));
    expectRuleError(() => match.choose({ intent: 'bump' }), 'no-decision');
    expectRuleError(() => match.author('ref', [{ destroy: 't1' }]), 'no-decision');
    expectRuleError(() => match.adjudicate('ref', 't1', 'bump', { token: 't1' }), 'no-decision');
  });

  it('uses cycle when a derived value depends on itself across entities', () => {
    const doc = tiny();
    doc.kinds.token.derived.a = { type: 'int', value: 'all.token.filter(t, t != self).first().a + 1' };
    const registry = compileWith(doc);
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const expr = compileExpression(registry, 'all.token.first().a');
    expectRuleError(() => expr.evaluate(match.state, scenario), 'cycle');
  });

  it('uses limit when the flow hits its step bound', () => {
    const doc = tiny();
    doc.flow = [{ while: 'true', do: [{ let: { x: '1' } }] }];
    const registry = compileWith(doc);
    const match = new Match(registry, loadScenario(registry, tinyScenario()), 1);
    expectRuleError(() => match.advance(), 'limit');
  });

  it('uses diverged when replay or fork disagrees with the log or the log is malformed', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const { log } = match.run(bindSeats(scenario, compileBehaviors(registry, tinyBehaviors())));

    expectRuleError(() => replay(registry, scenario, []), 'diverged');
    expectRuleError(() => replay(registry, scenario, log, { until: 9999 }), 'diverged');
    expectRuleError(() => fork(registry, scenario, log, 0), 'diverged');

    const tampered = structuredClone(log);
    const firstIntent = tampered.findIndex((e) => e.t === 'intent');
    (tampered[firstIntent] as { intent: string }).intent = 'nope';
    expectRuleError(() => replay(registry, scenario, tampered), 'diverged');
  });

  it('uses expression when expression evaluation fails at runtime', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const expr = compileExpression(registry, 'all.token.filter(t, false).first().value');
    expectRuleError(() => expr.evaluate(match.state, scenario), 'expression');
  });

  it('uses no-space when space functions run without a grid or off the map', () => {
    const registry = compileWith(tiny());
    const scenario = loadScenario(registry, tinyScenario());
    const match = new Match(registry, scenario, 1);
    const expr = compileExpression(registry, 'distance(cell(0, 0), cell(1, 1))');
    expectRuleError(() => expr.evaluate(match.state, scenario), 'no-space');

    const gridDoc = tiny();
    gridDoc.space = { grid: 'square', width: 2, height: 2, layers: { terrain: { type: 'int', default: 0, mutable: true } } };
    const gridReg = compileWith(gridDoc);
    const sDoc = tinyScenario();
    sDoc.seats.ref = { referee: true };
    const gridScenario = loadScenario(gridReg, sDoc);
    const gridMatch = new Match(gridReg, gridScenario, 1);
    const offMap = compileExpression(gridReg, 'cellAt(cell(5, 5)).terrain');
    expectRuleError(() => offMap.evaluate(gridMatch.state, gridScenario), 'no-space');
    expectRuleError(() => gridMatch.author('ref', [{ ground: { at: [5, 5], layer: 'terrain', value: 1 } }]), 'no-space');
  });

  it('uses wrong-registry when scoring with a behavior from another registry', () => {
    const regA = compileWith(tiny());
    const regB = compileWith(tiny());
    const scenario = loadScenario(regA, tinyScenario());
    const match = new Match(regA, scenario, 1);
    const decision = match.advance()!;
    const foreign = compileBehaviors(regB, tinyBehaviors()).byName.get('eager')!;
    expectRuleError(() => match.scores(foreign, decision.seat, decision.options), 'wrong-registry');
  });
});

describe('CompileError issue codes', () => {
  it('uses schema for JSON Schema failures', () => {
    const doc = tiny();
    doc.extra = true;
    const rulesetIssues = expectCompileError(() => compileWith(doc), 'schema');
    expect(rulesetIssues.some((i) => i.code === 'schema' && i.message.includes('extra'))).toBe(true);

    const extIssues = expectCompileError(() => compile({
      base: tiny(),
      extensions: [{ format: 3, extension: { id: 'e', version: '1.0.0' }, extends: { id: 'tiny', version: '1.0.0' }, mystery: true }],
    }), 'schema');
    expect(extIssues.some((i) => i.code === 'schema' && i.message.includes('mystery'))).toBe(true);

    const kitIssues = expectCompileError(() => compile({
      base: tiny(),
      kit: { format: 3, kit: { id: 'k', version: '1.0.0' }, patterns: {}, bogus: true },
    }), 'schema');
    expect(kitIssues.some((i) => i.code === 'schema' && i.message.includes('bogus'))).toBe(true);

    const registry = compileWith(tiny());
    const behIssues = expectCompileError(() => compileBehaviors(registry, { ...tinyBehaviors(), stray: true }), 'schema');
    expect(behIssues.some((i) => i.code === 'schema' && i.message.includes('stray'))).toBe(true);

    const mapIssues = expectCompileError(() => loadMap(registry, {
      format: 3, map: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, width: 2, height: 2, surprise: true,
    }), 'schema');
    expect(mapIssues.some((i) => i.code === 'schema' && i.message.includes('surprise'))).toBe(true);

    const scenIssues = expectCompileError(() => loadScenario(registry, { ...tinyScenario(), unexpected: true }), 'schema');
    expect(scenIssues.some((i) => i.code === 'schema' && i.message.includes('unexpected'))).toBe(true);
  });

  it('uses format for unsupported format versions across documents', () => {
    for (const badFormat of [1, 2]) {
      const doc = tiny();
      doc.format = badFormat;
      expectCompileError(() => compileWith(doc), 'format');

      expectCompileError(() => compile({
        base: tiny(),
        extensions: [{ format: badFormat, extension: { id: 'e', version: '1.0.0' }, extends: { id: 'tiny', version: '1.0.0' } }],
      }), 'format');

      expectCompileError(() => compile({
        base: tiny(),
        kit: { format: badFormat, kit: { id: 'k', version: '1.0.0' }, patterns: {} },
      }), 'format');

      const registry = compileWith(tiny());
      expectCompileError(() => loadScenario(registry, { ...tinyScenario(), format: badFormat }), 'format');
      expectCompileError(() => compileBehaviors(registry, { ...tinyBehaviors(), format: badFormat }), 'format');
      expectCompileError(() => loadMap(registry, { format: badFormat, map: { id: 'm' }, ruleset: { id: 'tiny', version: '1.0.0' }, width: 2, height: 2 }), 'format');
    }
  });

  it('uses version for ruleset or extension mismatches', () => {
    const registry = compileWith(tiny());
    expectCompileError(() => loadScenario(registry, { ...tinyScenario(), ruleset: { id: 'other', version: '1.0.0' } }), 'version');
    expectCompileError(() => compileBehaviors(registry, { ...tinyBehaviors(), ruleset: { id: 'tiny', version: '2.0.0' } }), 'version');
    expectCompileError(() => compileBehaviors(registry, { ...tinyBehaviors(), extensions: ['missing-ext'] }), 'version');
    expectCompileError(() => compile({
      base: tiny(),
      extensions: [{ format: 3, extension: { id: 'e', version: '1.0.0' }, extends: { id: 'other', version: '1.0.0' } }],
    }), 'version');
  });

  it('uses unknown for undeclared names across rulesets, behaviors, scenarios, and expressions', () => {
    const badType = tiny();
    badType.kinds.token.fields.value = 'integer';
    expectCompileError(() => compileWith(badType), 'unknown');

    const badField = tiny();
    badField.kinds.token.derived.double.value = 'self.valeu * 2';
    expectCompileError(() => compileWith(badField), 'unknown');

    const badVar = tiny();
    badVar.intents.bump.gate = 'other.value < 3';
    expectCompileError(() => compileWith(badVar), 'unknown');

    const badSignal = tiny();
    badSignal.intents.bump.effects[1].emit = 'bounced';
    expectCompileError(() => compileWith(badSignal), 'unknown');

    const registry = compileWith(tiny());
    expectCompileError(() => compileBehaviors(registry, tinyBehaviors({ b: { scores: { fly: 1 } } })), 'unknown');
    expectCompileError(() => bindSeats(loadScenario(registry, tinyScenario()), compileBehaviors(registry, tinyBehaviors()), { a: 'ghost' }), 'unknown');
    expectCompileError(() => compileExpression(registry, '1', { vars: { x: 'widget' } }), 'unknown');
  });

  it('uses duplicate for names or coordinates declared twice', () => {
    const dupKindEnum = tiny();
    dupKindEnum.enums.token = ['a'];
    expectCompileError(() => compileWith(dupKindEnum), 'duplicate');

    const dupMember = tiny();
    dupMember.kinds.token.derived.value = { type: 'int', value: '1' };
    expectCompileError(() => compileWith(dupMember), 'duplicate');

    const registry = compileWith(tiny());
    const dupScenario = tinyScenario();
    dupScenario.entities[1].id = 't1';
    expectCompileError(() => loadScenario(registry, dupScenario), 'duplicate');
  });

  it('uses type for expressions or values of the wrong type', () => {
    const badGate = tiny();
    badGate.intents.bump.gate = 'token.value + 1';
    expectCompileError(() => compileWith(badGate), 'type');

    const badDefault = tiny();
    badDefault.kinds.token.fields.value.default = 'one';
    expectCompileError(() => compileWith(badDefault), 'type');

    const badTable = tiny();
    badTable.tables = { odd: { a: 1, b: 'two' } };
    expectCompileError(() => compileWith(badTable), 'type');

    const registry = compileWith(tiny());
    expectCompileError(() => compileExpression(registry, 'game.turns', { expect: 'bool' }), 'type');
    const badScenario = tinyScenario();
    badScenario.entities[0].fields.value = 1.5;
    expectCompileError(() => loadScenario(registry, badScenario), 'type');
  });

  it('uses closed when an extension changes a path the base keeps closed', () => {
    const ext = {
      format: 3,
      extension: { id: 'sneaky', version: '1.0.0' },
      extends: { id: 'tiny', version: '1.0.0' },
      globals: { bonus: { type: 'int', default: 1 } },
    };
    expectCompileError(() => compileWith(tiny(), [ext]), 'closed');
  });

  it('uses invalid for other compiler checks', () => {
    const reserved = tiny();
    reserved.kinds.string = {};
    expectCompileError(() => compileWith(reserved), 'invalid');

    const badSyntax = tiny();
    badSyntax.intents.bump.gate = 'token.value <';
    expectCompileError(() => compileWith(badSyntax), 'invalid');

    const registry = compileWith(tiny());
    const failedCheck = tinyScenario();
    failedCheck.entities[0].fields.value = -1;
    expectCompileError(() => loadScenario(registry, failedCheck), 'invalid');
  });
});
