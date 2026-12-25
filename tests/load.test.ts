// Reading the shipped rulesets for the tests: each file is parsed once, and each caller has a copy of its own. Each
// ruleset is compiled once, and shared.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { loadRuleset, readContent, readMaps, readYaml } from '../src/load.ts';
import { parsedFile, takeParsed } from '../src/yaml.ts';

it('gives each caller its own copy, and what the file holds now', () => {
  const dir = mkdtempSync(join(tmpdir(), 'core-load-'));
  try {
    const file = join(dir, 'sample.yaml');
    writeFileSync(file, 'list: [1]\n');
    (readYaml(file) as { list: number[] }).list.push(2);
    expect(readYaml(file)).toEqual({ list: [1] });
    writeFileSync(file, 'list: [3]\n');
    expect(readYaml(file)).toEqual({ list: [3] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('gives the maps of a ruleset by id, and none for a name with no folder', () => {
  expect(Object.keys(readMaps('checkers'))).toEqual(['board']);
  expect(readMaps('no-such-ruleset')).toEqual({});
});

it('shares each ruleset, and its content, with everyone who names the same extensions', () => {
  const plain = loadRuleset('dnd-5e-2024');
  expect(loadRuleset('dnd-5e-2024')).toBe(plain);
  expect(readContent(plain, 'dnd-5e-2024')).toBe(readContent(plain, 'dnd-5e-2024'));
  const extended = loadRuleset('dnd-5e-2024', ['second-wind']);
  expect(extended).not.toBe(plain);
  expect(plain.intents.has('secondWind')).toBe(false);
  expect(readContent(extended, 'dnd-5e-2024').registry).toBe(extended);
  // A test that changed it would change it for every test after.
  expect(() => { (plain.doc.kinds as Record<string, unknown>).extra = {}; }).toThrow(TypeError);
});

it('reads a file another thread parsed as that thread did, until the file changes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'core-load-'));
  try {
    const file = join(dir, 'sample.yaml');
    writeFileSync(file, 'a: 1\n');
    takeParsed(new Map([[file, { text: 'a: 1\n', doc: { a: 'given' } }]]));
    expect(parsedFile(file).doc).toEqual({ a: 'given' });
    writeFileSync(file, 'a: 2\n');
    expect(parsedFile(file).doc).toEqual({ a: 2 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
