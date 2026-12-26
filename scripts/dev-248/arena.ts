// Throwaway: builds the scenarios the tools here play. Drop before the PR.
// @ts-nocheck
import { loadScenario } from '../../src/index.ts';
import { readProject } from '../../src/node.ts';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
const HEROES=['cleric','fighter','wizard','rogue','barbarian','paladin','monk','ranger','druid','bard','warlock','sorcerer'];
const BEH:any={cleric:'medic',fighter:'defender',wizard:'artillery',rogue:'skirmisher',barbarian:'reckless',paladin:'defender',monk:'hunter',ranger:'sniper',druid:'controller',bard:'controller',warlock:'artillery',sorcerer:'artillery'};
function arena(p:any,spec:string){ const [mon,beh,n]=spec.slice(6).split(','); const N=Number(n??2); const k=[...mon].reduce((a,c)=>a+c.charCodeAt(0),0); const hs=[0,1,2].map(i=>HEROES[(k+i*5)%12]);
 const at=[[2,4,2],[1,2,2],[1,6,2]], mt=[[12,7,2],[12,2,3],[10,4,2],[13,9,2]];
 return {format:4,scenario:{id:'arena'},ruleset:{id:p.registry.id,version:p.registry.version},map:'gatehouse',seats:{...Object.fromEntries(hs.map((h,i)=>['h'+i,{behavior:BEH[h]}])),m:{behavior:beh??'hunter'},referee:{referee:true}},
 entities:[...hs.map((h,i)=>({id:h,from:'hero-'+h,fields:{seat:'h'+i,side:'heroes',pos:at[i]}})),...Array.from({length:N},(_,i)=>({id:'m'+i,from:mon,fields:{seat:'m',side:'monsters',pos:mt[i]}}))],
 end:[{when:"!all.creature.exists(c, c.fighting && all.creature.exists(d, d.fighting && d.side != c.side))",outcome:{result:"'win'",winner:"all.creature.filter(c, c.fighting).map(c, c.side).first()",rounds:'game.round'}},{at:'round',when:'game.round > 8',outcome:{result:"'draw'",rounds:'game.round'}}],limits:{maxDecisions:3000}}; }
let maps:any;
export function scenarioOf(p:any,name:string){ maps??=(readProject('rulesets/dnd-5e-2024') as any).maps;
 return name.startsWith('arena:') ? loadScenario(p.registry, arena(p,name) as any, { content: p.content, maps }) : p.scenarios[name] ?? loadScenario(p.registry, parse(readFileSync(name,'utf8')), { content: p.content, maps }); }
