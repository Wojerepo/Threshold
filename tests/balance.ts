import { World } from '@threshold/sim'; import { FLOORS } from '@threshold/content'; import { Bot, playRun } from './bot.ts';
const N=+(process.argv[2]??6);
for (const f of FLOORS.values()) { const rs:ReturnType<typeof playRun>[]=[]; const t0=performance.now(); for(let s=1;s<=N;s++){ const w=new World(World.newSave('B',s*31)); const b=new Bot(w); rs.push(playRun(w,b,f.id)); } const av=(k:any)=>(rs.reduce((a:any,r:any)=>a+Number(r[k]),0)/N).toFixed(1);
 console.log(f.id.padEnd(16),'ext',av('extracted'),'deaths',av('deaths'),'rooms',av('rooms'),'srch',av('searched'),'val',av('value'),'kg',av('weight'),'sec',av('seconds'),'san',av('minSanity'),'food',av('endFood'),'wat',av('endWater'),((performance.now()-t0)/N).toFixed(0)+'ms'); }
