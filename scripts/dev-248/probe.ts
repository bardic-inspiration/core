// Throwaway: tries each offered intent on a branch, and prints those after which the creature is asked just the same again.
// @ts-nocheck
import { Match, bindSeats, UtilitySeat } from '../../src/index.ts';
import { loadProject } from '../../src/node.ts';
import { scenarioOf } from './arena.ts';
const p: any = loadProject('rulesets/dnd-5e-2024');
const [range, per, ...names] = process.argv.slice(2);
const [a,b]=range.split('-').map(Number);
const found=new Map<string,string>(), tried=new Set<string>(); let forks=0; let ms=0;
const key=(r:any)=>JSON.stringify(r);
for(const name of names) for(let seed=a;seed<=(b??a);seed++){
  const sc=scenarioOf(p,name); const m:any=new Match(p.registry, sc, seed); const seats:any=bindSeats(sc,p.behaviors); const seen=new Map<string,number>();
  for(let d=m.advance(); d; d=m.advance()){
    const req=m.request(); const agent=d.agent;
    if(seats[d.seat] instanceof UtilitySeat){
      const byIntent=new Map<string,number[]>(); req.options.forEach((o:any,i:number)=>(byIntent.get(o.intent)??byIntent.set(o.intent,[]).get(o.intent)!).push(i));
      let snap:any;
      for(const [intent,list] of byIntent){ const n=seen.get(agent+intent)??0; if(n>=Number(per)||intent==='move'||intent==='endTurn') continue; seen.set(agent+intent,n+1);
        const picks=[...new Set([list[0],list[list.length>>1],list[list.length-1]])];
        for(const pick of picks){ const t=Date.now(); snap??=m.snapshot(); const f:any=Match.restore(p.registry,sc,structuredClone(snap)); f.advance(); const before=key([f.request(),{...f.state,rng:0}]);
          tried.add(intent); forks++;
          try { let same=0; const give=()=>{f.submit(pick, req.options[pick].ranges?Object.fromEntries(Object.entries(req.options[pick].ranges).map(([k,r]:any)=>[k,r.min])):undefined);const n2=f.advance(); return n2&&n2.agent===agent&&key([f.request(),{...f.state,rng:0}])===before;}; let still=give(); for(;still&&same<12;same++) still=give(); if(still) { const k=intent; if(!found.has(k)) { found.set(k,`${name} seed ${seed} ${agent} ${JSON.stringify(req.options[pick].params)}`); console.log('SAME',k,found.get(k)); } } }
          catch(e:any){ console.log('ERR',name,seed,agent,intent,e.message.slice(0,300)); }
          ms+=Date.now()-t; } } }
    const c=seats[d.seat].choose(req); m.submit(typeof c==='number'?c:c.index, typeof c==='number'?undefined:c.values);
  }
}
console.log(`${forks} forks ${ms} ms; tried ${tried.size}: ${[...tried].sort().join(' ')}`);
