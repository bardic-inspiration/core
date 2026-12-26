// Throwaway: how often each profile chooses each intent, all the monsters of a scenario bound to it.
// @ts-nocheck
import { Match, bindSeats } from '../../src/index.ts';
import { loadProject } from '../../src/node.ts';
import { scenarioOf } from './arena.ts';
const p: any = loadProject('rulesets/dnd-5e-2024'); const [name,range,seats,...profiles]=process.argv.slice(2); const [a,b]=range.split('-').map(Number);
for(const prof of profiles){ const n:any={}; let total=0, turns=0; const outs:any={};
  for(let seed=a;seed<=b;seed++){ const sc=scenarioOf(p,name); const bind=Object.fromEntries(seats.split(',').map(s=>[s,prof])); const drivers:any=bindSeats(sc,p.behaviors,bind); const m:any=new Match(p.registry,sc,seed);
    for(let d=m.advance();d;d=m.advance()){ const c=drivers[d.seat].choose(m.request()); const i=typeof c==='number'?c:c.index; if(seats.split(',').includes(d.seat)&&d.options.length>1&&d.options.some((o:any)=>o.intent==='endTurn')){ const k=d.options[i].intent; n[k]=(n[k]??0)+1; total++; } m.submit(i,typeof c==='number'?undefined:c.values); }
    const o=m.outcome??m.state.outcome; outs[o?.winner??'draw']=(outs[o?.winner??'draw']??0)+1; }
  console.log(prof.padEnd(11),JSON.stringify(outs),Object.entries(n).sort((x:any,y:any)=>y[1]-x[1]).slice(0,14).map(([k,v]:any)=>k+' '+(100*v/total).toFixed(1)).join('  ')); }
