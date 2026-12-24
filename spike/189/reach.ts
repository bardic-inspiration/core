// Spike for #189. Throwaway: where the worg stands when it bites, in the footprint variant.
// A Large worg anchored at its lowest corner reaches a scout 2 squares past its anchor on the far side.
import { fileURLToPath } from 'node:url';
import { Match, bindSeats } from '../../src/index.ts';
import { loadProject } from '../../src/node.ts';

const variant = process.argv[2] ?? 'footprint';
const project = loadProject(fileURLToPath(new URL(`./out/${variant}`, import.meta.url)), { behaviorSets: ['default'] });
const scenario = project.scenarios[process.argv[3] ?? 'worg-vs-scout'];
const offsets: Record<string, number> = {};
for (let seed = 1; seed <= 40; seed++) {
  const match = new Match(project.registry, scenario, seed);
  const seats = bindSeats(scenario, project.behaviors);
  for (;;) {
    if (!match.advance()) break;
    const before = JSON.parse(JSON.stringify(match.state)) as { entities: Record<string, { fields: { pos: { x: number; y: number } } }> };
    const seen = match.log.length;
    if (!match.step(seats)) break;
    const intent = match.log.slice(seen).find((e) => e.t === 'intent') as { intent?: string; agent?: string } | undefined;
    if (intent?.intent === 'attack' && intent.agent === 'worg') {
      const w = before.entities.worg.fields.pos, s = before.entities.scout.fields.pos;
      const key = `${s.x - w.x},${s.y - w.y}`;
      offsets[key] = (offsets[key] ?? 0) + 1;
    }
  }
}
console.log(variant, 'scout minus worg anchor at each bite:', JSON.stringify(Object.fromEntries(Object.entries(offsets).sort())));
