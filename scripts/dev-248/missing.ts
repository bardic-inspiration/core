// Throwaway: which offered intents have no score. The test to write does the same. Drop before the PR.
// @ts-nocheck
import { loadProject } from '../../src/node.ts';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
const D='rulesets/dnd-5e-2024/';
let p:any; try { p = loadProject(D);} catch(e:any){ console.log(e.message.slice(0,5000)); process.exit(1); }
const b=p.behaviors.byName.get('company'); const has=(k:string)=>b.scores.has(k)||b.terms.has(k);
const docs:any=[['ruleset',parse(readFileSync(D+'ruleset.yaml','utf8'))],...readdirSync(D+'modules').map(f=>[f,parse(readFileSync(D+'modules/'+f,'utf8'))])];
const menus:any={}; for(const [,d] of docs) for(const [m,l] of Object.entries<any>(d.menus??{})) (menus[m]??=[]).push(...l);
const offered=new Map<string,Set<string>>();
const walk=(x:any,f:string)=>{ if(Array.isArray(x)) return x.forEach(y=>walk(y,f)); if(!x||typeof x!=='object') return; if(x.prompt) { const o=x.prompt.offer??[]; for(const m of ([] as any[]).concat(o)) for(const i of menus[m]??[m]) (offered.get(i)??offered.set(i,new Set()).get(i)!).add(f+':'+String(x.prompt.agent)); } for(const v of Object.values(x)) walk(v,f); };
for(const [f,d] of docs) walk(d,f);
const miss=[...offered].filter(([i])=>!has(i)); console.log('menus',Object.keys(menus).join(' '));
console.log(miss.map(([i,s])=>i+' <'+[...s].slice(0,2).join(',')+'>').join('\n'));
const extra=[...b.scores.keys(),...b.terms.keys()].filter((k:string)=>!offered.has(k)); console.log('scored but never offered:',extra.join(' '));
