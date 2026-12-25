// The rules of `modules/spells-4.yaml`. Empty: #328 fills it.

import { describe, expect, it } from 'vitest';
import { readYaml } from '../src/load.ts';

describe('the spells-4 module', () => {
  it('is listed by the ruleset', () => {
    expect((readYaml('rulesets/dnd-5e-2024/ruleset.yaml') as { modules: string[] }).modules).toContain('spells-4');
  });
});
