// The rules of `modules/sorcerer.yaml`. Empty: #242 fills it.

import { describe, expect, it } from 'vitest';
import { readYaml } from '../src/load.ts';

describe('the sorcerer module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('sorcerer');
  });
});
