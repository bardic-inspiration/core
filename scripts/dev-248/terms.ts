// Throwaway: analyzeMatches over scenarios and seeds.
// @ts-nocheck
import { Match, bindSeats, analyzeMatches } from '../../src/index.ts';
import { loadProject } from '../../src/node.ts';
import { scenarioOf } from './arena.ts';
const p: any = loadProject('rulesets/dnd-5e-2024'); const [range,...names]=process.argv.slice(2); const [a,b]=range.split('-').map(Number); const suite:any[]=[]; let t=Date.now();
for(const name of names) for(let seed=a;seed<=b;seed++){ const sc=scenarioOf(p,name); const drivers:any=bindSeats(sc,p.behaviors); const m:any=new Match(p.registry,sc,seed); for(let d=m.advance();d;d=m.advance()){ const c=drivers[d.seat].choose(m.request()); m.submit(typeof c==='number'?c:c.index,typeof c==='number'?undefined:c.values); } suite.push({scenario:sc,log:m.log}); }
console.log('played',Date.now()-t); t=Date.now();
const r=analyzeMatches(p.registry,suite,p.behaviors); console.log('analyzed',Date.now()-t,'decisions',r.decisions);
for(const x of r.dominance) console.log(x.behavior.padEnd(11),x.intent.padEnd(10),x.term.padEnd(12),x.decisions,'flip',x.flipRate.toFixed(3),'share',x.varianceShare.toFixed(3),x.varianceShare>0.9?'DOMINANT':''); console.log('ignored',JSON.stringify(r.ignored)); console.log('prediction',JSON.stringify(r.prediction.slice(0,6)));
