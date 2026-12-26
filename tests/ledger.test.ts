// The 5e coverage ledger (rulesets/dnd-5e-2024/ledger.yaml): `check` holds it to its word.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { readProject } from '../src/node.ts';
import { checkLedger, coverageLines, readLedger, type Ledger } from '../scripts/ledger.ts';

const root = mkdtempSync(join(tmpdir(), 'ledger-'));
mkdirSync(join(root, 'tests'));
writeFileSync(join(root, 'tests', 'a.test.ts'), [
  "describe('x', () => {",
  "  it('holds', () => {});",
  "  it.each([['a', (n) => n]])('holds for %s', () => {});",
  "  it('holds the worg\\'s turn', () => {});",
  "  it.skip('is skipped', () => {});",
  "  // it('is commented out', () => {});",
  '});',
].join('\n'));
writeFileSync(join(root, 'b.test.ts'), "it('holds', () => {});\n");
afterAll(() => rmSync(root, { recursive: true, force: true }));

const unit = { id: 'core.a', chapter: 'Playing the Game', mode: 'combat', module: 'core', status: 'referee' };
const faultsOf = (...units: Record<string, unknown>[]) =>
  checkLedger({ format: 4, ruleset: { id: 'dnd-5e-2024' }, planned: ['bard'], units } as unknown as Ledger, { modules: ['core'], root });
const modelled = (tests: unknown) => ({ ...unit, status: 'modelled', tests });

describe('the ledger check', () => {
  it('passes each status with what it needs', () => {
    expect(faultsOf(
      unit,
      { ...modelled(['tests/a.test.ts::holds', 'tests/a.test.ts::holds for %s', "tests/a.test.ts::holds the worg's turn"]), id: 'core.b' },
      { ...unit, id: 'core.c', status: 'stubbed' },
      { ...unit, id: 'core.e', status: 'excluded', reason: 'open-ended' },
      { ...unit, id: 'bard.a', module: 'bard' },
    )).toEqual([]);
  });

  it.each([
    ['a unit still unbuilt', { ...unit, status: 'unbuilt' }, /unbuilt/],
    ['no status', { ...unit, status: undefined }, /status/],
    ['a status that is not one', { ...unit, status: 'done' }, /status/],
    ['a modelled unit with no test', modelled(undefined), /lists no test/],
    ['a modelled unit with an empty list of tests', modelled([]), /lists no test/],
    ['a test file that does not exist', modelled(['tests/no.test.ts::holds']), /does not exist/],
    ['a test name that does not exist', modelled(['tests/a.test.ts::fails']), /does not exist/],
    ['a skipped test', modelled(['tests/a.test.ts::is skipped']), /does not exist/],
    ['a commented-out test', modelled(['tests/a.test.ts::is commented out']), /does not exist/],
    ['a test outside tests/', modelled(['b.test.ts::holds']), /does not exist/],
    ['an excluded unit with no reason', { ...unit, status: 'excluded' }, /no reason/],
    ['an unknown module', { ...unit, module: 'artificer' }, /module/],
    ['no chapter', { ...unit, chapter: undefined }, /chapter/],
    ['a chapter the SRD does not have', { ...unit, chapter: 'Psionics' }, /chapter/],
    ['no mode', { ...unit, mode: undefined }, /mode/],
    ['no id', { ...unit, id: undefined }, /id/],
  ])('fails on %s', (_name, bad, message) => {
    expect(faultsOf(bad)).toEqual([expect.stringMatching(message)]);
  });

  it('fails on an id listed twice', () => {
    expect(faultsOf(unit, unit)).toEqual([expect.stringMatching(/twice/)]);
  });

  it('reports the share modelled, per chapter and per mode', () => {
    const lines = coverageLines({ units: [{ ...unit, status: 'unbuilt' }, { ...unit, id: 'core.b', status: 'modelled' }] } as Ledger).join('\n');
    expect(lines).toContain('Playing the Game: 1 of 2 modelled (50%)');
    expect(lines).toContain('combat: 1 of 2 modelled (50%)');
    expect(lines).toContain('unbuilt 1');
  });
});

describe('the ledger of dnd-5e-2024', () => {
  const ledger = readLedger('rulesets/dnd-5e-2024/ledger.yaml');

  it('has no fault', () => {
    expect(checkLedger(ledger, { modules: (readProject('rulesets/dnd-5e-2024').ruleset as { modules: string[] }).modules, root: '.' })).toEqual([]);
  });

  it('lists units in every chapter of the SRD', () => {
    const chapters = new Set(ledger.units.map((entry) => entry.chapter));
    expect(chapters.size).toBe(12);
  });
});
