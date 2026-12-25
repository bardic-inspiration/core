// Reading the shipped rulesets for the tests: each file is parsed once, and each caller has a copy of its own.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { readMaps, readYaml } from '../src/load.ts';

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
