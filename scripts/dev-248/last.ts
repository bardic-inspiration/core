// @ts-nocheck
import { Match, bindSeats } from '../../src/index.ts'; import { loadProject } from '../../src/node.ts';
const p:any=loadProject('rulesets/dnd-5e-2024'); const [s,seed]=process.argv.slice(2); const m:any=new Match(p.registry,p.scenarios[s],Number(seed));
try { m.run(bindSeats(p.scenarios[s],p.behaviors)); console.log('fine', JSON.stringify(m.outcome)); } catch(e:any){ console.log(e.message); for(const x of m.log.slice(-28)) if(!['observe','withdraw'].includes(x.t)) console.log(JSON.stringify(x).slice(0,260)); }
