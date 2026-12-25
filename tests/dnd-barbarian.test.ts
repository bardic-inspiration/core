// The rules of `modules/barbarian.yaml`. Empty: #233 fills it.

import { describe, expect, it } from 'vitest';
import { readYaml } from '../src/load.ts';

describe('the barbarian module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('barbarian');
  });
});
