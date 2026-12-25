// The rules of `modules/spells-3.yaml`. Empty: #327 fills it.

import { describe, expect, it } from 'vitest';
import { readYaml } from '../src/load.ts';

describe('the spells-3 module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('spells-3');
  });
});
