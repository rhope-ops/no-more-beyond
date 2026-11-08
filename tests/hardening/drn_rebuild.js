// T31 owner contracts: Drone Array (design.md section 6 "DRN, Drone Array", O-44 values). Pure simulation steps, no timers.
const results={};
const DT=1/60;
function near(a,b,tol,msg){check(Math.abs(a-b)<=tol,msg+' (got '+a+', want '+b+')');}
function resetDrn(){
 __equivReset();fresh();equip();meta.skills={};p.x=p.y=0;p.inv=1e9;p.sharedCrit=0;p.DRNCrit=0;p.nvn=100;
 enemies.length=0;clearSpatialGrid();hostile.length=0;designSnipers.length=0;designReflections.length=0;artilleryShells.length=0;rocks.length=0;
 liveOVR.active=false;liveOVR.ready=true;droneLife=0;droneAge=0;p.drnCd=0;p.drnCount=1;p.designClosingLife=0;GAME.abilities.drone.spin=0; // geometry tests hold the polygon still; spin is tested on its own
 
 check(state==='play'&&hasWeapon('DRN'),'DRN equipped');
}
function testDrn(name,fn){resetDrn();const value=fn();results[name]={pass:true,...value};}
function tick(n=1,dt=DT,each){for(let i=0;i<n;i++){time+=dt;if(each)each(i);updateDirtyGrid();updateDrone(dt);}}
function foe(x,y,extra={}){const e=makeEnemy();check(e,'enemy admission');configureProbe(e,0,false);Object.assign(e,{x,y,emerge:0,hp:1e9,maxHp:1e9,speed:0,baseSpeed:0,r:12,fire:1e9,knockTime:0,elite:false,shieldHP:0,shieldMax:0,reflector:false},extra);markGridDirty(e);rebuildEnemyGrid();return e;}
function grow(){tick(Math.ceil(GAME.abilities.drone.grow/DT)+2);}
function enhance(){meta.skills.drnActivation=1;}
function linkMid(i=0){const n=droneVertices(),k=(i+1)%n;return [(drnVx[i]+drnVx[k])/2,(drnVy[i]+drnVy[k])/2];}
const D=GAME.abilities.drone;

testDrn('base-triangle-radius-150-closed',()=>{
 check(deployDrone(),'conventional deploy');grow();
 const n=droneVertices();check(n===3,'three drones');check(droneLinkCount(n)===3,'three links');near(wallRadius(),150,1e-9,'radius');
 const sides=[];for(let i=0;i<3;i++){near(Math.hypot(drnVx[i]-p.x,drnVy[i]-p.y),150,1e-9,'vertex on circle');const k=(i+1)%3;sides.push(Math.hypot(drnVx[i]-drnVx[k],drnVy[i]-drnVy[k]));}
 for(const s of sides)near(s,150*Math.sqrt(3),1e-6,'equal closed sides');
 p.x=500;p.y=-200;tick(1);droneVertices();for(let i=0;i<3;i++)near(Math.hypot(drnVx[i]-p.x,drnVy[i]-p.y),150,1e-9,'perfect following');
 p.drnCount=3;check(droneCount()===5&&droneLinkCount(5)===5,'polygon follows count');
 return {sides:sides.map(num)};
});
testDrn('polygon-turns-at-spin',()=>{
 GAME.abilities.drone.spin=1.6;time=0;const a0=droneAngle0();time=.5;const a1=droneAngle0();
 near(a1-a0,.8,1e-9,'polygon turned spin x 0.5 s');near(a0,GAME.abilities.drone.angle,1e-12,'starts at the base angle');GAME.abilities.drone.spin=0;return {};
});
testDrn('conventional-5s-up-10s-recharge-from-end',()=>{
 check(deployDrone(),'deploy');check(!deployDrone(),'no redeploy while up');let up=0;while(droneLife>0&&up<2000){tick(1);up++;}
 near(up*DT,5,DT+1e-9,'5 s deployment');near(p.drnCd,10,1e-9,'recharge starts at the end');
 let wait=0;while(p.drnCd>0&&wait<2000){check(!deployDrone(),'blocked during recharge');tick(1);wait++;}
 near(wait*DT,10,DT+1e-9,'10 s recharge');check(deployDrone(),'ready after recharge');
 return {up:num(up*DT),wait:num(wait*DT)};
});
testDrn('timing-follows-world-time',()=>{
 check(deployDrone(),'deploy');tick(60,DT*.25);near(droneLife,D.duration-15*DT,1e-9,'slowed dt advances deployment slowly');
 return {life:num(droneLife)};
});
testDrn('conventional-free-and-persistent-array',()=>{
 p.nvn=0;check(deployDrone(),'free without NVN');near(p.nvn,0,0,'no NVN spent');near(droneLife,5,1e-9,'5 s');
 resetDrn();meta.skills.drnPersistentArray=1;check(deployDrone(),'deploy');near(droneLife,5.75,1e-9,'Persistent Array +15%');
 return {life:num(droneLife)};
});
testDrn('enhanced-cost-drain-off-latch-cooldown',()=>{
 enhance();p.nvn=19;check(!deployDrone()&&droneLife<=0,'20 NVN activation required');p.nvn=100;check(deployDrone()&&drnEnhanced,'enhanced deploy');near(p.nvn,80,1e-9,'activation 20');
 tick(120);near(p.nvn,80-8,1e-6,'4 NVN per simulation second');
 tick(60,DT*.5);near(p.nvn,72-4*60*DT*.5,1e-6,'drain follows world time');
 resetDrn();enhance();meta.skills.drnLowDrain=1;p.nvn=100;deployDrone();tick(120);near(p.nvn,80-7.2,1e-6,'Low Drain 3.6/s');
 resetDrn();enhance();p.nvn=100;deployDrone();p.nvn=.5;let n=0;while(droneLife>0&&n<200){tick(1);n++;}
 check(droneLife===0&&p.nvn===0,'off latch at 0 NVN');near(p.drnCd,D.shutdownCooldown,1e-9,'1 s cooldown after shutdown');
 p.nvn=100;check(!deployDrone(),'blocked during 1 s cooldown');tick(60);near(p.drnCd,0,1e-9,'cooldown spent');check(deployDrone(),'reactivation');near(p.nvn,80,1e-9,'pays again');
 deployDrone();near(p.drnCd,D.shutdownCooldown,1e-9,'manual toggle off starts 1 s cooldown');check(droneLife===0,'toggled off');
 return {emptyTicks:n};
});
testDrn('damage-140-conventional-280-enhanced',()=>{
 const out={};
 for(const mode of ['conventional','enhanced']){
  resetDrn();if(mode==='enhanced')enhance();check(deployDrone(),'deploy');grow();const [x,y]=linkMid(0),e=foe(x,y),hp0=e.hp;
  tick(60);const dealt=hp0-e.hp,want=(mode==='enhanced'?D.enhancedDps:D.dps)*dronePerimeterScale();
  check(Math.abs(dealt/want-1)<=.05,mode+' DPS '+dealt+' vs '+want);out[mode]=num(dealt/want);
 }
 return out;
});
testDrn('hit-interval-0.1s-no-corner-double-hit',()=>{
 let hp,last=-1,hits=0;const gaps=[];
 deployDrone();grow();droneVertices();const f=foe(drnVx[0],drnVy[0]);hp=f.hp;
 for(let i=0;i<60;i++){tick(1);if(f.hp<hp){if(last>=0)gaps.push(time-last);last=time;hits++;hp=f.hp;}}
 check(hits===10,'10 hits in 1 s at a corner, got '+hits);for(const g of gaps)check(g>=D.hitInterval-1e-6,'interval '+g);
 return {hits};
});
testDrn('slow-25-percent-only-while-touching-and-enhanced',()=>{
 const out={};
 for(const mode of ['conventional','enhanced']){
  resetDrn();if(mode==='enhanced')enhance();check(deployDrone(),'deploy');grow();droneVertices();
  const a=0,k=1,tx=drnVx[k]-drnVx[a],ty=drnVy[k]-drnVy[a],tl=Math.hypot(tx,ty),ux=tx/tl,uy=ty/tl,speed=40;
  const [mx,my]=linkMid(0),e=foe(mx-ux*20,my-uy*20,{speed}),far=foe(mx*3,my*3+400,{speed});
  const x0=e.x,y0=e.y,fx=far.x,fy=far.y;
  tick(30,DT,()=>{for(const q of [e,far]){q.x+=ux*speed*DT;q.y+=uy*speed*DT;markGridDirty(q);}});
  const moved=Math.hypot(e.x-x0,e.y-y0)/Math.hypot(far.x-fx,far.y-fy);out[mode]=num(moved);
  if(mode==='enhanced')check(moved<.78&&moved>.72,'25% slow while touching: '+moved);else check(Math.abs(moved-1)<1e-9,'conventional never slows: '+moved);
  if(mode==='enhanced'){ // walk away along the link normal until clear: normal speed again
   e.x=far.x;e.y=far.y-600;markGridDirty(e);rebuildEnemyGrid();const bx=e.x,by=e.y;tick(10,DT,()=>{e.x+=ux*speed*DT;e.y+=uy*speed*DT;markGridDirty(e);});
   near(Math.hypot(e.x-bx,e.y-by),speed*DT*10,1e-9,'no slow after leaving');
  }
 }
 return out;
});
testDrn('enhanced-destroys-ordinary-rounds-not-artillery-or-inside',()=>{
 enhance();check(deployDrone(),'deploy');grow();droneVertices();
 const [mx,my]=linkMid(0),d=Math.hypot(mx,my),nx=mx/d,ny=my/d,v=300;
 artilleryCell({id:1},mx,my,5);check(artilleryShells.length===1,'artillery cell');
 hostile.push({x:mx+nx*20,y:my+ny*20,vx:-nx*v,vy:-ny*v,life:4,age:0,kind:'pulse'});          // crosses the link inward
 hostile.push({x:mx-nx*60,y:my-ny*60,vx:0,vy:0,life:4,age:0,kind:'pulse'});                    // born inside, never crosses
 hostile.push({x:mx-nx*60,y:my-ny*60,vx:-ny*50,vy:nx*50,life:4,age:0,kind:'pulse'});          // inside, travels along a chord without crossing
 tick(30,DT,()=>{for(const b of hostile){b.x+=b.vx*DT;b.y+=b.vy*DT;}});
 check(hostile.length===2,'only the crossing round was destroyed, left '+hostile.length);check(artilleryShells.length===1,'artillery cell untouched');
 resetDrn();check(deployDrone(),'conventional deploy');grow();const [cx,cy]=linkMid(0),c=Math.hypot(cx,cy);
 hostile.push({x:cx+cx/c*20,y:cy+cy/c*20,vx:-cx/c*v,vy:-cy/c*v,life:4,age:0,kind:'pulse'});
 tick(30,DT,()=>{for(const b of hostile){b.x+=b.vx*DT;b.y+=b.vy*DT;}});check(hostile.length===1,'conventional perimeter does not block rounds');
 return {};
});
testDrn('sniper-target-order-elite-ranged-nearest',()=>{
 cameraZoom=1;
 const near1=foe(80,0),ranged=foe(150,0,{type:4}),eliteLow=foe(100,10,{elite:true,hp:100}),eliteHighNear=foe(120,0,{elite:true,hp:500}),eliteHighFar=foe(160,0,{elite:true,hp:500});
 check(droneSniperTarget()===eliteHighFar,'highest-health elite, furthest breaks ties');eliteHighFar.hp=0;
 check(droneSniperTarget()===eliteHighNear,'highest remaining elite');eliteHighNear.hp=0;check(droneSniperTarget()===eliteLow,'any elite before ranged');eliteLow.hp=0;
 check(droneSniperTarget()===ranged,'ranged before ordinary');ranged.hp=0;
 const far=foe(200,0);check(droneSniperTarget()===near1,'nearest ordinary');near1.hp=0;check(droneSniperTarget()===far,'next ordinary');
 far.hp=0;const imm=foe(60,0,{invulnerable:99,immune:true,shieldHP:1e9});check(droneSniperTarget()===imm,'immune enemies are targetable');
 imm.hp=0;check(droneSniperTarget()===null,'no target');
 return {};
});
testDrn('sniper-pace-2.52s-with-no-cards',()=>{
 near(D.sniper.interval*(p.drnCooldown/D.cooldown)*.18*p.designSniperCycle,2.52,1e-9,'sniper interval');
 p.drnCooldown=D.cooldown*.5;near(D.sniper.interval*(p.drnCooldown/D.cooldown)*.18,1.26,1e-9,'Deploy Again scales it');
 return {};
});
testDrn('sniper-fires-free-and-follows-ovr',()=>{
 cameraZoom=1;
 foe(100,0);p.nvn=0;check(convergenceHunter()&&designSnipers.length===1&&p.nvn===0,'free passive shot, no NVN');
 designSnipers.length=0;deployDrone();check(convergenceHunter()&&designSnipers.length===1,'sniper fires beside the deployed perimeter');
 liveOVR.active=true;droneLife=0;designSnipers.length=0;liveOVR.active=false;check(convergenceHunter(),'sniper unaffected by an OVR cycle');
 return {};
});
testDrn('ovr-holds-sniper-and-docks-drones',()=>{
 cameraZoom=1;foe(100,0);designSnipers.length=0;
 liveOVR.active=true;tick(1);check(drnOvrAt>=0,'OVR start recorded for the drone collapse');
 p.hunterTimer=0;updatePressureBeforeDesign(DT);check(designSnipers.length===0,'no sniper shot during OVR');
 liveOVR.active=false;tick(1);check(drnOvrAt===-1,'collapse cleared after OVR');
 p.hunterTimer=0;updatePressureBeforeDesign(DT);check(designSnipers.length===1,'sniper resumes on its own after OVR');
 return {};
});
testDrn('ovr-stops-active-perimeter-and-needs-reactivation',()=>{
 enhance();check(deployDrone(),'deploy');const nvn=p.nvn;liveOVR.active=true;tick(1);check(droneLife===0&&!drnEnhanced,'perimeter stopped');near(p.nvn,nvn,1e-12,'drain stopped');
 check(!deployDrone(),'cannot activate during OVR');liveOVR.active=false;tick(30);check(droneLife===0,'does not resume');near(p.nvn,nvn,1e-12,'still no drain');
 p.drnCd=0;check(deployDrone(),'manual reactivation');
 resetDrn();check(deployDrone(),'conventional deploy');liveOVR.active=true;tick(1);check(droneLife===0,'conventional also stops');liveOVR.active=false;tick(5);check(droneLife===0,'does not resume');
 return {};
});
testDrn('kill-box-uses-polygon-and-convergent-orbit-pulses-once',()=>{
 check(deployDrone(),'deploy');grow();droneVertices();
 const a=Math.atan2(drnVy[0]-p.y,drnVx[0]-p.x),mid=a+Math.PI/3;
 check(droneInside(p.x,p.y),'centre inside');check(droneInside(p.x+Math.cos(a)*120,p.y+Math.sin(a)*120),'toward a vertex, inside');
 check(!droneInside(p.x+Math.cos(mid)*100,p.y+Math.sin(mid)*100),'toward an edge, 100 > apothem 75: outside the polygon');check(!droneInside(p.x+200,p.y),'outside circle');
 resetDrn();meta.skills.drnConvergentOrbit=1;check(deployDrone(),'deploy');grow();const e=foe(40,0),hp=e.hp;let n=0;while(droneLife>0&&n<1000){tick(1);n++;}
 const dealt=hp-e.hp;check(dealt>0,'closing pulse dealt damage');check(p.designClosingLife>0,'closing pulse presentation');
 const after=e.hp;tick(30);check(e.hp===after,'pulse fires once per activation');
 return {};
});
testDrn('legacy-card-hooks-do-not-crash',()=>{
 p.drnMythic=true;p.drnCount=24;const n=drnOrbits();check(Number.isFinite(n),'orbit milestone hook');check(deployDrone(),'deploy');grow();foe(10,0);tick(5);
 check(droneCount()<=D.drawLimit,'bounded');draw();return {orbits:n};
});
return results;
