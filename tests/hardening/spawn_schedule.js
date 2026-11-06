// Production spawn owners: clock boundaries, shared budgets and complete early groups.
const results={};
function checkNear(a,b,label){check(Math.abs(a-b)<1e-6,label+': '+a+' / '+b);}
function testSpawn(name,fn){fresh();hives.clear();spireBodyGrid.clear();rocks=[];nextKillEruption=Infinity;spawnBudget=GAME.shared.limits.birthsPerFrame;p.x=p.y=0;results[name]={pass:true,value:fn()};}
function clock(t){time=runClock=t;}
function needle(x=400,roster=[0,1,7]){
 const r={x,y:0,r:35,h:220,seed:.4+x*.0001};rocks.push(r);awakenSpire(r);r.roster=roster;r.designRosterEpoch=p.rosterEpoch;
 const h=hives.get(hiveKey(r));Object.assign(h,{rise:3,broken:true,brokenAt:-100,pulse:Infinity,hatchTimer:Infinity,pending:0,burst:0});return h;
}
testSpawn('clock-breakpoints-interpolation-and-late-identity',()=>{
 for(const [t,s] of [[0,0],[30,30],[60,60],[90,75],[180,120],[300,180],[450,390],[600,600],[900,900]])checkNear(spawnScheduleClock(t),s,'schedule '+t);
 const points=GAME.spires.schedule;try{GAME.spires.schedule=[[0,0],[60,30],[600,600]];checkNear(spawnScheduleClock(30),15,'live GAME override');}finally{GAME.spires.schedule=points;}
});
testSpawn('needle-pulse-reads-schedule-not-combat-age',()=>{
 const h=needle();clock(180);h.pulse=0;updateHives(0);
 checkNear(h.pulse,.3,'pulse interval at schedule 120');check(h.pending===85,'pulse batch at schedule 120');checkNear(swarmBirthScale,5,'density');
 clock(90);h.pulse=0;h.pending=0;updateHives(0);checkNear(h.pulse,.575,'pulse interval at schedule 75');check(h.pending===40,'pulse batch at schedule 75');
});
testSpawn('late-hatch-ramp-and-shared-budget-read-schedule',()=>{
 const h=needle();clock(450);h.hatchTimer=0;h.pending=100;updateHives(0);
 check(enemies.length===17&&h.crawlers===17&&h.pending===83&&spawnBudget===103,'hatch ramp/budget should use schedule 390');checkNear(h.hatchTimer,.08,'hatch interval changed');
});
testSpawn('response-birth-growth-reads-schedule',()=>{
 clock(180);Object.assign(RESPONSE,{run:p,score:6,tier:6,intelligence:1,spawn:0,event:-1000,kills:0});updateResponse(.01);
 checkNear(RESPONSE.spawn,.01*18*Math.pow(2,1.5),'response birth growth');
});
testSpawn('family-unlocks-read-schedule',()=>{
 const h=needle(400,[1,1,1]),unlock=GAME.probes[1].unlock;
 try{GAME.probes[1].unlock=100;clock(120);check(makeEnemy(false,h.r).type===0,'family unlocked at real time instead of schedule');clock(140);check(makeEnemy(false,h.r).type===1,'family did not unlock at schedule 100');}finally{GAME.probes[1].unlock=unlock;}
});
testSpawn('kill-awakening-and-scheduled-live-cap',()=>{
 const a=needle(300,[0,1,2]),b=needle(500,[0,1,2]);const r={x:100,y:0,r:35,h:220,seed:.9};rocks.push(r);clock(180);kills=25;nextKillEruption=25;
 updateHives(0);check(hives.size===3,'cap of three should admit third Needle');checkNear(nextKillEruption,105,'kill threshold changed');
 rocks.push({x:150,y:0,r:35,h:220,seed:.91});kills=1000;updateHives(0);check(hives.size===3,'live cap used real 180 instead of schedule 120');
 return {hives:hives.size,threshold:nextKillEruption};
});
testSpawn('no-random-torrents-until-normal-roster-resumes',()=>{
 const h=needle();const random=Math.random;Math.random=()=>.99999;
 try{for(const t of [89.9,90,150,179.9]){clock(t);const e=makeEnemy(false,h.r);check(e&&e.type!==7,'ordinary birth bypassed early group gate');}
  clock(180);const e=makeEnemy(false,h.r);check(e&&e.type===7,'normal roster did not resume at 180');
 }finally{Math.random=random;}
});
function hatch(h,t,budget=120){clock(t);spawnBudget=budget;h.hatchTimer=0;h.pending=6;const before=enemies.length;updateHives(0);return enemies.slice(before).filter(e=>e.type===7);}
testSpawn('complete-groups-one-needle-twenty-seconds-and-cap-27',()=>{
 const h=needle(),other=needle(500),groups=[];other.hatchTimer=Infinity;const random=Math.random;Math.random=()=>.99999;
 try{check(!hatch(h,89.99).length,'early birth');
  for(const t of [90,110,130,150,170]){
   const born=hatch(h,t);groups.push(born.length);
   check(born.length>=3&&born.length<=6,'partial/oversized group');check(born.every(e=>e.hive===h),'mixed source');
   if(t+19.99<180)check(!hatch(other,t+19.99).length,'cooldown not arena-wide');other.hatchTimer=Infinity;
  }
  check(groups.join(',')==='6,6,6,6,3'&&enemies.filter(e=>e.type===7).length===27,'cap did not preserve complete groups');
  check(!hatch(h,179.99).length,'cap bypass');
 }finally{Math.random=random;}
 return groups;
});
testSpawn('group-waits-for-budget-capacity-roster-and-open-door',()=>{
 const h=needle();check(!hatch(h,90,2).length,'partial shared-budget group');
 h.crawlers=GAME.shared.limits.crawlersPerHive-2;check(!hatch(h,90).length,'partial hive-budget group');
 h.crawlers=0;h.broken=false;h.rise=0;check(!hatch(h,90).length,'closed Needle emitted');h.broken=true;h.brokenAt=90;check(!hatch(h,90).length,'door delay bypass');
 h.brokenAt=-100;h.r.roster=[0,1,2];check(!hatch(h,90).length,'unannounced family');h.r.roster=[0,1,7];h.r.x=1e6;check(!hatch(h,90).length,'offscreen source admitted');h.r.x=400;
 h.crawlers=GAME.shared.limits.crawlersPerHive-3;const born=hatch(h,90);check(born.length===3&&spawnBudget===117,'capacity should admit exactly three');
});
testSpawn('swarm-events-cannot-create-early-torrents',()=>{
 needle();clock(150);const types=GAME.response.eventTypes;
 try{GAME.response.eventTypes=[7];responseSwarmEvent();check(!enemies.length,'Torrent-only event emitted before 180');
  GAME.response.eventTypes=[7,4];responseSwarmEvent();check(enemies.length>0&&enemies.every(e=>e.type===4),'event selection did not skip early Torrents');
 }finally{GAME.response.eventTypes=types;}
});
testSpawn('mega-needle-clock-and-boss-clock-stay-distinct',()=>{
 needle();clock(180);updateSiegeWorld(0);check(siegeBossIndex===1,'boss schedule slowed');check(!p.megaCreated,'Mega Needles ignored schedule clock');
 clock(300);updateSiegeWorld(0);check(p.megaCreated&&[...hives.values()].filter(h=>h.r.mega).length===6,'Mega schedule 180 not reached at real 300');
});
return results;
