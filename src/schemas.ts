// JSON Schemas for every authored document. Structure is refused here, before
// any name is resolved or expression parsed: unknown keys fail, so a typo can
// never be silently ignored (fail closed).
// Each document type's schema is its own file under schemas/.

import { behaviorSetSchema } from './schemas/behaviorSet.ts';
import { contentSchema } from './schemas/content.ts';
import { entityExportSchema } from './schemas/entityExport.ts';
import { extensionSchema } from './schemas/extension.ts';
import { kitSchema } from './schemas/kit.ts';
import { mapSchema } from './schemas/map.ts';
import { moduleSchema } from './schemas/module.ts';
import { rulesetSchema } from './schemas/ruleset.ts';
import { scenarioSchema } from './schemas/scenario.ts';
import type { Schema } from './schemas/shared.ts';

export type DocumentType = 'ruleset' | 'module' | 'extension' | 'kit' | 'behaviorSet' | 'map' | 'scenario' | 'content' | 'entityExport';

export const schemas: Record<DocumentType, Schema> = {
  ruleset: rulesetSchema,
  module: moduleSchema,
  extension: extensionSchema,
  kit: kitSchema,
  behaviorSet: behaviorSetSchema,
  map: mapSchema,
  scenario: scenarioSchema,
  content: contentSchema,
  entityExport: entityExportSchema,
};
