// Throwaway: intents all of whose effects hang on one `if` with no `else`, so that they may do nothing.
// @ts-nocheck
import { readFileSync, readdirSync } from 'node:fs'; import { parse } from 'yaml';
const D='rulesets/dnd-5e-2024/'; const seen=new Set<string>();
for(const f of readdirSync(D+'modules')) { const d=parse(readFileSync(D+'modules/'+f,'utf8')); const turn=new Set(Object.values(d.menus??{}).flat() as string[]);
 for(const [n,i] of Object.entries<any>(d.intents??{})) { const e=(i.effects??[]).filter((x:any)=>!(x.call==='refresh')&&!x.let&&!(x.call&&/^tell|fit|refresh/.test(x.call))&&!x.done&&!x.withdraw&&!x.observe);
  if(e.length && e.every((x:any)=>(x.if&&!x.else)||(x.each))) console.log(f.padEnd(26),n.padEnd(22),e.map((x:any)=>x.if?'IF '+String(x.if).replace(/\s+/g,' ').slice(0,150):'EACH '+String(x.in).replace(/\s+/g,' ').slice(0,100)).join(' ;; ')); } }
