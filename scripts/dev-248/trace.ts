// Throwaway: plays a scenario or `arena:<monster>,<behavior>,<count>` and prints turns, idle turns, loops, unscored intents. Drop before the PR.
// @ts-nocheck
// trace.ts <scenario> <seeds a-b> [--log] [--who id] [--top n]
import { Match, bindSeats, UtilitySeat } from '../../src/index.ts';
import { scoreRequest } from '../../src/runtime/request.ts';
import { loadProject, readProject } from '../../src/node.ts';
import { loadScenario } from '../../src/index.ts';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
const [name, range='1', ...f] = process.argv.slice(2);
const p: any = loadProject('rulesets/dnd-5e-2024');
const flag=(n:string)=>f.includes(n); const val=(n:string)=>{const i=f.indexOf(n);return i<0?undefined:f[i+1];};
const HEROES=['cleric','fighter','wizard','rogue','barbarian','paladin','monk','ranger','druid','bard','warlock','sorcerer'];
const BEH:any={cleric:'medic',fighter:'defender',wizard:'artillery',rogue:'skirmisher',barbarian:'reckless',paladin:'defender',monk:'hunter',ranger:'sniper',druid:'controller',bard:'controller',warlock:'artillery',sorcerer:'artillery'};
function arena(spec:string){ const [mon,beh,n]=spec.slice(6).split(','); const N=Number(n??2); const k=[...mon].reduce((a,c)=>a+c.charCodeAt(0),0); const hs=[0,1,2].map(i=>HEROES[(k+i*5)%12]);
 const at=[[2,4,2],[1,2,2],[1,6,2]], mt=[[12,7,2],[12,2,3],[10,4,2],[13,9,2]];
 return {format:4,scenario:{id:'arena'},ruleset:{id:p.registry.id,version:p.registry.version},map:'gatehouse',seats:{...Object.fromEntries(hs.map((h,i)=>['h'+i,{behavior:BEH[h]}])),m:{behavior:beh??'hunter'},referee:{referee:true}},
 entities:[...hs.map((h,i)=>({id:h,from:'hero-'+h,fields:{seat:'h'+i,side:'heroes',pos:at[i]}})),...Array.from({length:N},(_,i)=>({id:'m'+i,from:mon,fields:{seat:'m',side:'monsters',pos:mt[i]}}))],
 end:[{when:"!all.creature.exists(c, c.fighting && all.creature.exists(d, d.fighting && d.side != c.side))",outcome:{result:"'win'",winner:"all.creature.filter(c, c.fighting).map(c, c.side).first()",rounds:'game.round'}},{at:'round',when:'game.round > 8',outcome:{result:"'draw'",rounds:'game.round'}}],limits:{maxDecisions:3000}}; }
const sc = name.startsWith('arena:') ? loadScenario(p.registry, arena(name) as any, { content: p.content, maps: (readProject('rulesets/dnd-5e-2024') as any).maps }) : p.scenarios[name] ?? loadScenario(p.registry, parse(readFileSync(name,'utf8')), { content: p.content, maps: (readProject('rulesets/dnd-5e-2024') as any).maps });
const QUIET=new Set(['rollSave','keepDice','rerollDie','keepSummed','rerollSummed','keepDamage','savageReroll','finishOff','alertKeep','alertSwap','alertAccept','alertRefuse','holdReaction']);
const log=flag('--log'), who=val('--who'), top=Number(val('--top')??3);
const [a,b]=range.split('-').map(Number);
const unscored=new Map<string,number>(), freq:any={}, passes:any={}, passEx:string[]=[]; let ms=0, dec=0; const outs:any={}; const rounds:number[]=[]; const loops:string[]=[];
for(let seed=a;seed<=(b??a);seed++){
  const m:any=new Match(p.registry, sc, seed); const seats:any=bindSeats(sc,p.behaviors); 
  const t=Date.now(); let turnKey='', counts=new Map<string,number>(), n=0, done:any;
  for(let d=m.advance(); d; d=m.advance()){
    n++; const seat=seats[d.seat]; const req=m.request();
    const id=d.agent; const ent=m.state.entities[id];
    let c:any, sco:number[]=[];
    if(seat instanceof UtilitySeat){ sco=scoreRequest(seat.behavior, req); c=seat.choose(req);
      const sset=seat.behavior.scores as Map<string,any>, tset=seat.behavior.terms as any;
      for(const o of new Set(req.options.map((o:any)=>o.intent))) if(!has(sset,o)&&!has(tset,o)) unscored.set(o+' ('+seat.name+')',(unscored.get(o+' ('+seat.name+')')??0)+1);
    } else c=seat.choose(req);
    const idx=typeof c==='number'?c:c.index; const o=req.options[idx];
    const me=(req.reports?.me?.[0]??req.evidence?.reports?.me?.[0])?.fields; const round=m.state.globals?.round??m.state.game?.round;
    const show=(o:any)=>o.intent+(Object.keys(o.params).length?'('+Object.values(o.params).map((v:any)=>xy(v)).join(' ')+')':'');
    if(!(seat instanceof UtilitySeat)){ if(log&&!who) console.log(`r${round} [${d.seat}] ${show(o)}`);}
    else { const F=ent?.fields??{};
      (freq[id]??={})[o.intent]=((freq[id]??={})[o.intent]??0)+1;
      const key=id+'/'+round; if(key!==turnKey){turnKey=key;counts=new Map();} const sh=show(o); counts.set(sh,(counts.get(sh)??0)+1); if(counts.get(sh)===6) loops.push(`seed ${seed} r${round} ${id} ${sh}`);
      if(o.intent==='endTurn' && req.options.some((q:any)=>q.intent==='dodge'||q.intent==='attack'||q.intent==='useAttack') && ((F.action??0)>0||(F.attacksLeft??0)>0)){ (passes[id]??=0); passes[id]++; if(passEx.length<12) passEx.push(`seed ${seed} r${round} ${id} act=${F.action} atk=${F.attacksLeft} hp=${F.hp} pos=${xy(F.pos)}`); }
      if(log&&(!who||who===id)&&!QUIET.has(o.intent)){ const best=new Map<string,[number,string]>(); req.options.forEach((o:any,i:number)=>{const k=o.intent; if(!best.has(k)||best.get(k)![0]<sco[i]) best.set(k,[sco[i],show(o)]);});
        const alt=[...best.values()].sort((x,y)=>y[0]-x[0]).filter(x=>x[1]!==sh).slice(0,top).map(x=>`${x[1]}=${Math.round(x[0]*10)/10}`).join('  ');
        console.log(`r${round} ${id}@${xy(F.pos)} hp${F.hp} a${F.action} b${F.bonus} m${F.movement}: ${sh} =${Math.round(sco[idx]*10)/10}   | ${alt}`);} }
    m.submit(typeof c==='number'?c:c.index, typeof c==='number'?undefined:c.values);
  }
  ms+=Date.now()-t; dec+=n; const o=m.outcome??m.state.outcome; const k=`${o?.result}:${o?.winner??''}`; outs[k]=(outs[k]??0)+1; rounds.push(o?.rounds); 
}
function xy(v:any):string{return Array.isArray(v)?'['+v.map(xy).join(',')+']':v&&typeof v==='object'?('x' in v?`${v.x},${v.y},${v.z||0}`:JSON.stringify(v)):String(v);}
function has(m:any,k:string){return m instanceof Map?m.has(k):!!m&&k in m;}
const N=rounds.length;
console.log(`\n${name}: ${JSON.stringify(outs)} rounds ${(rounds.reduce((x,y)=>x+y,0)/N).toFixed(1)}  ${(ms/N).toFixed(0)} ms/match ${(ms/dec).toFixed(1)} ms/dec  ${(dec/N).toFixed(0)} dec`);
console.log('passes',JSON.stringify(passes)); for(const e of passEx.slice(0,8)) console.log('   ',e);
console.log('loops',loops.length,loops.slice(0,8).join(' ; '));
console.log('unscored',[...unscored].sort((x,y)=>y[1]-x[1]).map(x=>x.join(':')).join(', '));
if(!flag('--nofreq')) for(const [k,v] of Object.entries(freq)) console.log(k.padEnd(12),Object.entries(v as any).sort((x:any,y:any)=>y[1]-x[1]).map((x:any)=>x.join(':')).join(' '));
