// Run via tests/hardening/run.py --scenario pickup_flight.js --repeat --json PATH.
// Real owners, deterministic player motion; assertions describe collection outcomes.
const results={};
function resetFlight(){
 fresh();meta.skills={};Object.assign(p,{x:0,y:0,nvn:0,magnet:150,arenaCollection:false,vacuum:0,collectUntil:0});
 gems.length=0;gemCells.clear();resetRelicLootBase();nvnLoot.length=0;nvnCells.clear();
 dashAim=nabAim=laser=clrHolding=pathAim=false;liveOVR.active=false;liveOVR.ticking=false;
}
function testFlight(name,fn){resetFlight();fn();results[name]={pass:true};}
for(const kind of ['xp','nvn'])for(const mode of ['normal','chrono','ovr','chrono-ovr'])for(const speed of [220,1200]){
 testFlight(`${kind}-${mode}-run-${speed}`,()=>{
  p.speed=speed;dashAim=mode.includes('chrono');liveOVR.active=mode.includes('ovr');
  if(kind==='xp')addRelicGem(-149,0,7);else nvnDeposit(-149,0,7);
  const list=kind==='xp'?gems:nvnLoot,updateLoot=kind==='xp'?updateRelicLoot:nvnUpdate;
  const before=kind==='xp'?xp:p.nvn;
  // Enter the attraction radius before the player starts running away.
  updateLoot(0);check(list[0].attract,'not attracted');
  let tick=0,lastSpeed=0;
  for(;tick<30&&list.length;tick++){
   p.x+=p.speed*1.45/60;
   updateLoot(liveWorldSpeed()/60);
   if(list.length){check(list[0].flySpeed>=lastSpeed,'flight slowed');lastSpeed=list[0].flySpeed;}
  }
  check(!list.length,'pickup not collected within 0.5 elapsed seconds');
  check((kind==='xp'?xp:p.nvn)===before+7,'collection value changed');
  results[`${kind}-${mode}-run-${speed}-time`]={pass:true,seconds:tick/60};
 });
}
testFlight('full-pool-leaves-drops-at-source',()=>{
 p.nvn=NVN.capacity;p.arenaCollection=true;nvnDeposit(80,20,9);const g=nvnLoot[0];
 nvnUpdate(.2);check(g.x===80&&g.y===20&&!g.attract&&g.value===9,'full pool moved/destroyed a drop');
 collectConvergencePowerup(2);nvnUpdate(.2);check(g.x===80&&g.y===20&&!g.attract,'magnet moved full-pool drop');
 p.nvn-=9;for(let i=0;i<30&&nvnLoot.length;i++)nvnUpdate(1/60);
 check(!nvnLoot.length&&p.nvn===NVN.capacity,'did not resume after spending');
});
testFlight('full-during-flight-returns-surplus-to-source',()=>{
 p.magnet=300;nvnDeposit(250,0,9);const g=nvnLoot[0];nvnUpdate(.1);
 check(g.x<250&&g.x>16,'flight prerequisite');p.nvn=NVN.capacity;nvnUpdate(.1);
 check(g.x===250&&g.y===0&&!g.attract&&g.value===9,'mid-flight full pool stranded/lost surplus');
});
testFlight('partial-credit-conserves-value-and-drop-position',()=>{
 p.nvn=NVN.capacity-3;nvnDeposit(80,0,10);const g=nvnLoot[0];nvnUpdate(.2);
 check(p.nvn===NVN.capacity&&g.value===7&&g.x===80&&!g.attract,'partial credit lost fuel or drop site');
 p.nvn-=7;nvnUpdate(.2);check(!nvnLoot.length&&p.nvn===NVN.capacity,'surplus was duplicated/lost');
});
testFlight('pooled-drop-reinitializes-flight-and-source',()=>{
 nvnDeposit(10,0,1);const g=nvnLoot[0];nvnUpdate(.2);check(!nvnLoot.length,'pool prerequisite');
 nvnDeposit(90,40,2);check(nvnLoot[0]===g,'pool was not reused');
 check(g.flySpeed===0&&!g.attract&&g.dropX===90&&g.dropY===40,'stale pooled flight state');
});
testFlight('pickup-speed-never-falls-after-speed-loss-or-magnet',()=>{
 addRelicGem(900,0,1);const g=gems[0];g.attract=true;g.flySpeed=5000;p.speed=10;
 collectConvergencePowerup(2);check(g.flySpeed>=5000,'magnet slowed an in-flight crystal');updateRelicLoot(.01);
 check(g.flySpeed>5000,'crystal flight capped/slowed');
 nvnDeposit(900,0,1);const n=nvnLoot[0];n.attract=true;n.flySpeed=5000;nvnUpdate(.01);
 check(n.flySpeed>5000,'NVN flight capped/slowed');
});
testFlight('attraction-persists-outside-collection-radius',()=>{
 for(const kind of ['xp','nvn']){
  if(kind==='xp')addRelicGem(149,0,1);else nvnDeposit(149,0,1);
  const list=kind==='xp'?gems:nvnLoot,updateLoot=kind==='xp'?updateRelicLoot:nvnUpdate;
  updateLoot(0);p.x=-900;updateLoot(.01);check(list[0].attract&&list[0].x<149,'left-radius flight stopped');p.x=0;
 }
});
testFlight('locked-tick-clock-survives-mid-tick-aim-cancel',()=>{
 liveOVR.ticking=true;liveOVR.speed=.005; // update() sampled aim speed before cancellation.
 addRelicGem(80,0,1);nvnDeposit(80,0,1);
 updateRelicLoot(.005*.2);nvnUpdate(.005*.2);
 check(!gems.length&&!nvnLoot.length,'pickup re-sampled world speed after aim cancellation');
});
return results;
