// Membership and slot consistency under repeated reuse. Order differences between
// full and dirty maintenance are recorded separately; they are not silently fixed.
__equivReset();fresh();equip();p.inv=1e9;
function assertGrid(){const seen=new Map();for(const [key,bucket]of enemyGrid){check(bucket.length>0,'empty bucket retained');for(let i=0;i<bucket.length;i++){const e=bucket[i];check(e.hp>0&&!e.captured&&e.emerge<=0,'ineligible grid member');check(e.gridBucket===bucket&&e.gridSlot===i&&e.gridKey===key,'membership backpointer/slot');check(key===Math.floor(e.x/32)*65536+Math.floor(e.y/32),'wrong cell key');seen.set(e,(seen.get(e)||0)+1);}}
 for(const e of enemies){const eligible=e.hp>0&&!e.captured&&e.emerge<=0;check((seen.get(e)||0)===(eligible?1:0),'missing/duplicate membership '+e.id);if(!eligible)check(!e.gridBucket,'ineligible backpointer');}
 check(dirtyGrid.length===0,'dirty list not drained');const live=new Set(enemies);check(enemyPool.every(e=>!live.has(e)),'active object in free list');}
function birth(){const e=makeEnemy();check(e,'birth failed');configureProbe(e,0,false);e.x=(Math.random()-.5)*1200;e.y=(Math.random()-.5)*1200;e.emerge=0;markGridDirty(e);return e;}
for(let i=0;i<240;i++)birth();rebuildEnemyGrid();assertGrid();
let births=240,deaths=0,moves=0,clears=0;
for(let i=0;i<12000;i++){
 const index=Math.floor(Math.random()*enemies.length),e=enemies[index],kind=i%9;
 if(kind<=3){e.x+=(Math.random()-.5)*300;e.y+=(Math.random()-.5)*300;markGridDirty(e);moves++;}
 else if(kind===4){e.captured=!e.captured;markGridDirty(e);}
 else if(kind===5){e.emerge=e.emerge>0?0:.5;markGridDirty(e);}
 else if(kind===6){e.hp=0;recycle(enemies,index,enemyPool);deaths++;birth();births++;}
 else if(kind===7){clearSpatialGrid();clears++;}
 else {e.x=Math.floor(e.x/32)*32+(i%2?-.000001:.000001);markGridDirty(e);}
 if(i%31===0)rebuildEnemyGrid();else updateDirtyGrid();assertGrid();
}
return {births,deaths,moves,clears,live:enemies.length,cells:enemyGrid.size,pooled:enemyPool.length,dirty:dirtyGrid.length};
