// campaign: play missions at once in the port of the mission; before each end sell all nevenite; count same-day profit from employer fuel
import { create, open } from '/tmp/claude-0/s/709436638306/scratchpad/radar/previews/westerlund/game-systems.js';
const calm=(g)=>{if(g.w.fight)g.end({won:null});g.w.sys.me.meet=null;};
for (const bg of (process.argv[2]||'nmb.pilot,exu.officer').split(',')) { const g=create({seed:3}); g.act('story','begin',{bg,sandbox:false}); const x=g.x('test'); x.pay(null,'me',2e6,'t'); for(const p in g.w.places){const o=g.w.places[p].own;} 
 let out=[], tot=0; const have=()=>g.w.ships[g.w.me.ship].hold.nevenite||0;
 for(let i=0;i<14;i++){ calm(g); const v=g.view().story; if(v.end)break; if(!v.mission){ const l=g.view().run?.leads||[]; const q=l.find(k=>k.thread===v.waits)||l[0]; if(!q){g.days(1);continue;} x.halt(g.w.me.ship,q.at); g.w.sys.me.trip=null; g.drain(); calm(g); g.act('run','search'); calm(g); g.days(1); continue; }
  if(v.mission.at&&g.w.me.at!==v.mission.at){x.halt(g.w.me.ship,v.mission.at);g.w.sys.me.trip=null;g.drain();calm(g);} 
  const opts=v.mission.options.find(o=>o.open); const debt=()=>g.w.sys.story.state.debt+g.w.sys.story.fuel.reduce((n,q)=>n+(q.due?0:q.cr),0); const day=g.w.day, at=g.w.me.at, ship=g.w.me.ship, d0=debt(), h0=have(); const s=g.act('trade','sell',{good:'nevenite',kg:Math.floor(have())}); const e=g.act('story','end',{choice:opts?.i}); if(!e.ok){out.push([v.mission.id,e.why]);break;} calm(g);
  out.push({id:v.mission.id,soldBefore:s.ok?s.credits:s.why,kgBefore:h0,d0,d1:debt(),newShip:ship!==g.w.me.ship,kgAfter:Math.round(have()),nextAt:g.view().story.mission?.at===g.w.me.at?'HERE':'away',day}); if (s.ok) tot+=Math.min(s.credits,d0-0); g.days(1); }
 console.log(bg, 'fuel sums cancelled after sale, total', tot); for(const o of out) console.log(JSON.stringify(o)); }
