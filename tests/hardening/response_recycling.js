__equivReset();fresh();equip();p.inv=1e9;
const cycles=240,perCycle=96,summary=[];let retired=0,siphoned=0;
function make(type=0,elite=false){const e=makeEnemy();check(e,'recycling fixture birth');configureProbe(e,type,elite);Object.assign(e,{x:p.x+30+(e.id%12)*10,y:p.y+(e.id%7)*9,emerge:0,hp:10000,maxHp:10000});markGridDirty(e);return e;}
function registries(){const active=new Set(enemies);for(const [name,list]of [['brains',responseBrains],['ranged',responseRanged],['shields',shieldEnemies],['primes',primeUnits]]){check(new Set(list).size===list.length,name+' duplicates');check(list.every(e=>active.has(e)&&e.hp>0),name+' inactive owner');}check(responseTelegraphs.length<=GAME.response.elite.limit,'telegraph active budget');check(responseTelegraphPool.length<=GAME.response.elite.limit,'telegraph free-list budget');check(new Set(responseTelegraphPool).size===responseTelegraphPool.length,'duplicate free telegraph');}
for(let round=0;round<cycles;round++){
 const brain=make(6),other=make(6),victim=make(0),initial=victim.response.internalNVN+victim.response.linkReserve;
 check(responseLink(brain,victim),'initial link');time+=.1;const n={siphoned:0,b:{x:victim.x,y:victim.y}};responseSiphon(victim,n,100);
 check(Math.abs(n.siphoned-initial)<1e-6,'lifetime reserve/fuel mismatch');siphoned+=n.siphoned;check(!responseOwner(victim),'depleted link retained');
 time+=GAME.response.nvn.siphonHold+GAME.response.conclave.recovery+GAME.response.nvn.regenDelay+1;
 check(responseLink(other,victim),'recovery failed');const again={siphoned:0,b:n.b};time+=.1;responseSiphon(victim,again,100);check(again.siphoned===0,'reused/relinked reserve minted fuel');
 const elite=make(4,true);elite.response.attackAt=time;responseEliteAttack(elite);const q=responseTelegraphs.at(-1),oldId=elite.id;check(q&&q.id===oldId,'committed telegraph missing');
 elite.hp=0;recycle(enemies,enemies.indexOf(elite),enemyPool);const replacement=make(0);check(replacement===elite&&replacement.id!==oldId,'identity fixture reuse');replacement.response.committed=true;
 const hp=p.hp;p.inv=0;updateResponseTelegraphs(q.life+.001);check(p.hp===hp,'recycled owner dealt stale telegraph damage');check(replacement.response.committed,'stale telegraph cleared new commitment');replacement.response.committed=false;
 updateResponseTelegraphs(GAME.response.elite.fade+.01);check(!responseTelegraphs.length,'old telegraph never retired');p.inv=1e9;
 while(enemies.length<perCycle)make(enemies.length%17===0?6:enemies.length%13===0?7:enemies.length%11===0?4:enemies.length%7===0?2:0);
 rebuildEnemyGrid();registries();
 for(const e of enemies)e.hp=0;retired+=enemies.length;settleSiegeDeaths(Infinity);check(!enemies.length,'death cleanup incomplete');updateDirtyGrid();
 check(!responseBrains.length&&!responseRanged.length&&!shieldEnemies.length&&!primeUnits.length,'recycled registry retained owner');check(!enemyGrid.size,'dead grid entry retained');
 check(nvnLoot.length<=NVN.limit&&gems.length<=GAME.shared.limits.loot,'loot admission budget');
 check(new Set(enemyPool).size===enemyPool.length,'duplicate recycled entity');check(enemyPool.every(e=>!e.response?.link&&!e.response?.head),'free entity retains linked ownership');
 if(round%20===0){summary.push({round,retired,pool:enemyPool.length,telegraphPool:responseTelegraphPool.length,gems:gems.length,nvn:nvnLoot.length});start();drop=0;equip();p.inv=1e9;}
}
return {cycles,retired,siphoned,entityPool:enemyPool.length,telegraphPool:responseTelegraphPool.length,summary};

