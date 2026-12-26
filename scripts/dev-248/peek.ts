// Throwaway: prints what a creature knows and all its options' scores at one decision of its turn. peek.ts <scenario> <seed> <who> <round> [nth] [intent regex]
// @ts-nocheck
import { Match, bindSeats, UtilitySeat } from '../../src/index.ts';
import { scoreRequest } from '../../src/runtime/request.ts';
import { loadProject } from '../../src/node.ts';
import { scenarioOf } from './arena.ts';
const p: any = loadProject('rulesets/dnd-5e-2024'); const [name,seed,who,round,nth='1',re='.',rep='me|known|contact']=process.argv.slice(2);
const sc=scenarioOf(p,name); const m:any=new Match(p.registry,sc,Number(seed)); const seats:any=bindSeats(sc,p.behaviors); let k=0;
for(let d=m.advance(); d; d=m.advance()){ const req=m.request();
  if(d.agent===who&&(m.state.globals?.round??m.state.game?.round)>=Number(round)&&req.options.some((o:any)=>o.intent==='endTurn')&&++k===Number(nth)){
    const r=req.reports??req.evidence?.reports; for(const [n,l] of Object.entries<any>(r)) if(new RegExp(`^(${rep})$`).test(n)) for(const x of l) console.log(n,JSON.stringify(x.fields??x));
    const s=scoreRequest(seats[d.seat].behavior,req); req.options.map((o:any,i:number)=>[s[i],o.intent+' '+JSON.stringify(o.params)]).filter((x:any)=>new RegExp(re).test(x[1])).sort((a:any,b:any)=>b[0]-a[0]).forEach((x:any)=>console.log(x.join('  '))); break; }
  const c=seats[d.seat].choose(req); m.submit(typeof c==='number'?c:c.index, typeof c==='number'?undefined:c.values); }
