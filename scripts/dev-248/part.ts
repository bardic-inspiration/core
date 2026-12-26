// Throwaway: plays one scenario over some seeds as `npm run sim` does, and prints its records.
// @ts-nocheck
import { measure, shipped } from '../measure.ts';
const [scenario, a, b] = process.argv.slice(2);
for (const s of shipped()) if (s.ruleset === 'dnd-5e-2024' && s.scenario === scenario) for (let seed = Number(a); seed <= Number(b); seed++) console.log(JSON.stringify(measure(s.registry, s.loaded, s.behaviors, seed).record));
