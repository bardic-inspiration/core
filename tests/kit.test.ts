// Standard pattern kit entry (`src/kit.ts`): parsed data from `kit/patterns.yaml`
// with no Node imports (INV-5), kept fresh against `kit/patterns.yaml`.

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { compile } from '../src/index.ts';
import { standardKit } from '../src/kit.ts';
import { readProject } from '../src/node.ts';
import { checkKitFresh, generateKit, KIT_FILE, KIT_SOURCE } from '../scripts/kit.ts';

describe('standardKit (kit entry)', () => {
  it('matches the parsed kit/patterns.yaml document', () => {
    const parsed = parse(readFileSync(KIT_SOURCE, 'utf8'));
    expect(standardKit).toEqual(parsed);
  });

  it('uses slots as a witness parameter only', () => {
    expect(standardKit.patterns).not.toHaveProperty('slots');
    expect(standardKit.patterns!.witness.params).toHaveProperty('slots');
  });

  it('compiles a ruleset using kit patterns identically to kit/patterns.yaml', () => {
    const ruleset = parse(readFileSync(fileURLToPath(new URL('../rulesets/dnd-5e-2024/ruleset.yaml', import.meta.url)), 'utf8'));
    const modules = Object.values(readProject(fileURLToPath(new URL('../rulesets/dnd-5e-2024', import.meta.url))).modules);
    const fromStandard = compile({ kit: standardKit, base: ruleset, modules });
    const fromYaml = compile({ kit: parse(readFileSync(KIT_SOURCE, 'utf8')), base: ruleset, modules });
    expect([...fromStandard.kinds.keys()]).toEqual([...fromYaml.kinds.keys()]);
    expect([...fromStandard.intents.keys()]).toEqual([...fromYaml.intents.keys()]);
    expect([...fromStandard.addresses.keys()]).toEqual([...fromYaml.addresses.keys()]);
  });

  it('bundles src/kit.ts for the browser with no Node built-ins or dynamic code (INV-5)', async () => {
    const result = await build({
      entryPoints: [KIT_FILE],
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      write: false,
      logLevel: 'silent',
    });
    const code = result.outputFiles[0].text;
    expect(code.length).toBeGreaterThan(500);
    expect(code).not.toMatch(/node:/);
    expect(code).not.toMatch(/\brequire\s*\(/);
    expect(code).not.toMatch(/\bnew\s+Function\b/);
    expect(code).not.toMatch(/\beval\s*\(/);
  });

  it('commits a fresh src/kit.ts matching kit/patterns.yaml', () => {
    expect(existsSync(KIT_FILE)).toBe(true);
    expect(checkKitFresh()).toBeNull();
    expect(readFileSync(KIT_FILE, 'utf8')).toBe(generateKit());
  });

  it('fails the freshness check when src/kit.ts is missing or stale', () => {
    const dir = mkdtempSync(join(tmpdir(), 'core-kit-'));
    try {
      const missing = join(dir, 'missing.ts');
      expect(checkKitFresh(missing)).toMatch(/missing/);

      const stale = join(dir, 'stale.ts');
      writeFileSync(stale, '// stale kit\n', 'utf8');
      expect(checkKitFresh(stale)).toMatch(/out of date/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
