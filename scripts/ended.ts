// The whole sweep behind tests/dnd-ended.ts, for one worker of several: `node --experimental-strip-types scripts/ended.ts <spells|items|gear|blocks|classes> <worker> <workers> [name]`.
import * as sub from '../tests/dnd-ended-subjects.ts';
import { CLASSES } from '../tests/dnd-party.ts';
const [what, n, of] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
const list: any = { spells: [sub.SPELLS, sub.spellFaults], items: [sub.ITEMS, sub.itemFaults], gear: [sub.GEAR, sub.itemFaults], blocks: [sub.BLOCKS, sub.blockFaults],
  classes: [CLASSES.flatMap((c) => [20].map((l) => [c, l])), ([c, l]: any) => sub.classFaults(c, l)] }[what];
for (const [i, s] of list[0].entries()) if (i % of === n && (!process.argv[5] || String(s).startsWith(process.argv[5]))) { const t = Date.now(); let f: string[]; try { f = list[1](s); } catch (e) { f = [s + ' SETUP ' + (e as Error).message.slice(0, 400)]; }
  console.log(`# ${s} ${Date.now() - t}ms ${f.length}`); const g: Record<string, string[]> = {}; for (const x of f) { const m = /^(.*?)(?: > (.*?))?: (?:(\S+) (\S+) \{.*?\}: )?(.*)$/s.exec(x)!; const k = m[3] ? `${m[3]} ${m[4]}: ${m[5]}` : m[5]; (g[k] ??= []).push(x); }
  for (const [k, xs] of Object.entries(g)) console.log(`  ${xs.length}x ${k.slice(0, 300)}  || ${xs[0].slice(0, 260)}`); }
