// Actual late-run giant/boss factories and the live BMR collision loop, with
// unrelated world/attack clocks frozen and terrain removed for this component test.
__equivReset();fresh();time=runClock=700;cameraZoom=.4;p.inv=1e9;mouse.down=false;
const random=Math.random;try{
 Math.random=()=>.99;
 for(let i=0;i<350;i++){const e=makeEnemy();configureProbe(e,0,false,false);Object.assign(e,{x:2000+i,y:2000,emerge:0,hp:1e8,maxHp:1e8,speed:0,baseSpeed:0});markGridDirty(e);}
 Math.random=()=>0;const giant=makeEnemy();check(giant&&giant.giant===2,'actual colossus factory missing');configureProbe(giant,0,false,false);Object.assign(giant,{x:200,y:0,emerge:0,hp:1e8,maxHp:1e8,speed:0,baseSpeed:0});markGridDirty(giant);rebuildEnemyGrid();check(bossTargets.includes(giant)&&maxEnemyRadius>=giant.r,'large-target metadata missing');
 Math.random=random;rocks=[];rockGrid.clear();spireBodyGrid.clear();hives.clear();
 const saved={updatePressure,updateRound,updateArsenal,refreshTerrain,updateDistantHives,updateSpireHulls,updateHives,updateSiegeWorld,updateSiegeSwarm,hitRifle},hits=[];
 try{
 updatePressure=()=>{};updateRound=()=>false;updateArsenal=()=>{};refreshTerrain=()=>{};updateDistantHives=()=>{};updateSpireHulls=()=>{};updateHives=()=>{};updateSiegeWorld=()=>{};updateSiegeSwarm=()=>true;
 hitRifle=function(e,b,...args){hits.push(e.id);return saved.hitRifle(e,b,...args);};
 emitRingBullets(64,0,1,0,0);bullets.at(-1).pierce=0;update__base(1/60);check(hits.filter(id=>id===giant.id).length===1,'fallback missed/duplicated outside-cell giant');
 hits.length=0;emitRingBullets(145,0,1,0,0);bullets.at(-1).pierce=10;update__base(1/60);check(hits.filter(id=>id===giant.id).length===1,'grid plus fallback double-hit giant');
 }finally{updatePressure=saved.updatePressure;updateRound=saved.updateRound;updateArsenal=saved.updateArsenal;refreshTerrain=saved.refreshTerrain;updateDistantHives=saved.updateDistantHives;updateSpireHulls=saved.updateSpireHulls;updateHives=saved.updateHives;updateSiegeWorld=saved.updateSiegeWorld;updateSiegeSwarm=saved.updateSiegeSwarm;hitRifle=saved.hitRifle;}
 const oldId=giant.id;giant.x+=33;markGridDirty(giant);giant.hp=0;recycle(enemies,enemies.indexOf(giant),enemyPool);check(!bossTargets.includes(giant),'retired giant remains fallback target');
 Math.random=()=>.99;const reused=makeEnemy();check(reused===giant&&reused.id!==oldId,'giant identity not reused');configureProbe(reused,0,false,false);Object.assign(reused,{x:-64.000001,y:32,emerge:0});markGridDirty(reused);updateDirtyGrid();
 let count=0;for(const bucket of enemyGrid.values())for(const e of bucket)if(e===reused)count++;check(count===1&&reused.gridBucket[reused.gridSlot]===reused,'dirty old/new aliases duplicated reused object');check(!bossTargets.includes(reused),'ordinary replacement inherited giant fallback');
 return {retiredId:oldId,newId:reused.id,radius:giant.r,largeFallbacks:bossTargets.length,membership:count};
}finally{Math.random=random;}
