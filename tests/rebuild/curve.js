// Injected by earned.py --curve only; never loaded by the game.
options=>{
 let seed=options.seed|0;
 Math.random=()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};
 meta.skills={};meta.settings.sound=false;meta.settings.deferUpgrades=false;sound=false;aiTick=0;enemyId=0;
 const windows=[],drafts=[],volleys=[],earlyTorrentGroups=[],birthBins=[],seen=new Set(),pendingBirths=new Map(),born=Array(8).fill(0),dead=Array(8).fill(0);
 let deposited=0,collected=0,spent=0,retiredNVN=0,expDropped=0,expCollected=0,spawnHP=0,hpDamage=0,firstSpawn=null,firstTorrent=null;
 let peakAlive=0,peakHostile=0,budgetTicks=0,initialNVN=0,next=30,previous=null;
 const birth=makeEnemy,death=nvnDrop,deposit=nvnDeposit,collect=nvnUpdate,pay=nvnPay,gem=addGem,absorb=absorbExperience,hit=receivePlayerDamage,volley=fireArtilleryVolley;
 // T12 retires uncollected fuel on expiry or oldest replacement; collection retires with zero value.
 const retire=typeof nvnRetire==='function'?nvnRetire:null;
 if(retire)nvnRetire=function(i){retiredNVN+=Math.max(0,nvnLoot[i].value);return retire(i);};
 function finalizeBirth(e){const record=pendingBirths.get(e.id);if(!record)return;pendingBirths.delete(e.id);born[e.type]++;const bin=Math.max(0,Math.floor((record.clock-1e-7)/15));(birthBins[bin]??=Array(8).fill(0))[e.type]++;spawnHP+=e.maxHp;if(firstSpawn===null||record.clock<firstSpawn)firstSpawn=record.clock;if(e.type===7){
   if(firstTorrent===null||record.clock<firstTorrent)firstTorrent=record.clock;
   if(record.clock<180){const source=e.hive?hiveKey(e.hive.r):null,last=earlyTorrentGroups.at(-1);if(last&&last.clock===record.clock&&last.source===source)last.count++;else earlyTorrentGroups.push({clock:record.clock,source,count:1});}
  }}
 function flushBirths(){for(const record of pendingBirths.values()){if(record.unit.id!==record.id)throw Error('birth recycled before observation');finalizeBirth(record.unit);}}
 makeEnemy=function(...args){const e=birth(...args);if(e&&!seen.has(e.id)){seen.add(e.id);pendingBirths.set(e.id,{unit:e,id:e.id,clock:runClock});}return e;};
 nvnDrop=function(e){finalizeBirth(e);dead[e.type]++;return death(e);};
 nvnDeposit=function(x,y,value,...args){if(value>0)deposited+=value;return deposit(x,y,value,...args);};
 nvnUpdate=function(dt){const n=p.nvn;collect(dt);collected+=Math.max(0,p.nvn-n);};
 nvnPay=function(key){const n=p.nvn,ok=pay(key);spent+=Math.max(0,n-p.nvn);return ok;};
 addGem=function(x,y,value){if(value>0)expDropped+=value;return gem(x,y,value);};
 absorbExperience=function(value){expCollected+=value;return absorb(value);};
 receivePlayerDamage=function(...args){const hp=p.hp,r=hit(...args);hpDamage+=Math.max(0,hp-p.hp);if(options.immortal)p.hp=p.max;return r;};
 fireArtilleryVolley=function(){const id=artilleryVolleyId,r=volley();if(id!==artilleryVolleyId){const v=artilleryVolleys.at(-1);volleys.push({clock:runClock,count:v.count,warning:v.warning,intelligence:v.intelligence});}return r;};
 function sample(){
  flushBirths();const living=Array(8).fill(0);for(const e of enemies)living[e.type]++;if(living.some((n,i)=>n!==born[i]-dead[i]))throw Error('final-family birth/death/live mismatch');
  const damage=weaponTotals.reduce((s,n)=>s+n,0),c=runClock;
  const distances=enemies.filter(e=>e.type===7&&e.hp>0&&e.emerge<=0).map(e=>Math.hypot(e.x-p.x,e.y-p.y)).sort((a,b)=>a-b);
  const current={clock:c,born:born.slice(),dead:dead.slice(),deposited,collected,spent,retiredNVN,expDropped,expCollected,spawnHP,damage,hpDamage};
  const d=previous?c-previous.clock:0;
  const row={...current,level,kills,alive:enemies.length,nvn:p.nvn,hp:p.hp,intelligence:RESPONSE.intelligence,liveHives:[...hives.values()].filter(h=>!h.destroyed).length,
   torrentDistanceMedian:distances.length?distances[Math.floor(distances.length/2)]:null,
   interval:d,spawnPerSecond:d?(born.reduce((s,n)=>s+n,0)-previous.born.reduce((s,n)=>s+n,0))/d:null,
   intervalBorn:previous?born.map((n,i)=>n-previous.born[i]):born.slice(),intervalDead:previous?dead.map((n,i)=>n-previous.dead[i]):dead.slice(),
   spawnedHpPerSecond:d?(spawnHP-previous.spawnHP)/d:null,dealtDps:d?(damage-previous.damage)/d:null};
  windows.push(row);previous=current;
  console.log('__progress '+JSON.stringify({seed:options.seed,clock:Math.round(c),level,kills,alive:enemies.length,hp:Math.round(p.hp)}));
  if(options.progress)console.log('NMB_CURVE_PROGRESS '+JSON.stringify({seed:options.seed,clock:c,alive:enemies.length,level,kills}));
 }
 try{
  start();sound=false;initialNVN=p.nvn;sample();let ticks=0;
  while(runClock<options.seconds-1e-8&&state!=='end'&&ticks<(options.seconds+30)/options.dt){
   if(state==='upgrade'){
    let index=0;if(options.policy==='focused'){
     let best=-Infinity;for(let j=0;j<currentOffers.length;j++){const card=currentOffers[j],score=card.weapon==='BLK'?(card.family==='force'?4:card.family==='recurrence'?3:2):card.unlock?1:0;if(score>best){best=score;index=j;}}
    }
    const button=currentOfferButtons[index];if(!button)throw Error('missing offered draft button');drafts.push({clock:runClock,id:currentOffers[index].id});button.click();continue;
   }
   if(state!=='play')throw Error('unexpected simulation state '+state);
   let target=null,distance=Infinity;for(const e of enemies){const d=(e.x-p.x)**2+(e.y-p.y)**2;if(e.hp>0&&e.emerge<=0&&d<distance){distance=d;target=e;}}
   if(target){const dx=target.x-p.x,dy=target.y-p.y;mouse.x=W/2+(dx-dy)*.866*cameraZoom;mouse.y=H/2+(dx+dy)*.5*cameraZoom;}
   mouse.down=true;const a=runClock*.15;keys.KeyD=Math.cos(a)>0;keys.KeyA=!keys.KeyD;keys.KeyS=Math.sin(a)>0;keys.KeyW=!keys.KeyS;
   if(options.movement==='loot'){
    let goal=target,best=Infinity;for(const g of gems)if(!g.attract){const d=(g.x-p.x)**2+(g.y-p.y)**2;if(d<best){best=d;goal=g;}}
    if(goal){const dx=goal.x-p.x,dy=goal.y-p.y,mx=(dx-dy)*.866,my=(dx+dy)*.5;keys.KeyD=mx>1;keys.KeyA=mx<-1;keys.KeyS=my>1;keys.KeyW=my<-1;}
   }

   if(options.slc&&drop<=0&&target&&p.sliceCharges>0&&nvnCan('SLC'))releaseSlice();
   const dt=Math.min(options.dt,Math.max(1e-8,options.seconds-runClock));__equivAdvance(dt*1000);elapsed+=dt;update(dt*liveWorldSpeed());flushBirths();updateCamera(dt);ticks++;
   peakAlive=Math.max(peakAlive,enemies.length);peakHostile=Math.max(peakHostile,hostile.length);if(enemies.length>=SWARM_LIMIT||hostile.length>=GAME.enemyCombat.hostileLimit)budgetTicks++;
   if(runClock>=next-1e-8){sample();next+=30;}
  }
  if(Math.abs(windows.at(-1).clock-runClock)>1e-8)sample();
  const fieldNVN=nvnLoot.reduce((s,g)=>s+g.value,0),ledgerError=initialNVN+collected-spent-p.nvn,dropLedgerError=deposited-collected-retiredNVN-fieldNVN;
  if(Math.abs(ledgerError)>1e-6||Math.abs(dropLedgerError)>1e-6)throw Error('NVN ledger mismatch');
  if(volleys.some(v=>firstTorrent===null||v.clock<firstTorrent))throw Error('volley before first Torrent birth');
  if(born.reduce((s,n)=>s+n,0)!==seen.size)throw Error('birth counts mismatch');
  if(born.some((n,i)=>n!==birthBins.reduce((sum,bin)=>sum+(bin?.[i]||0),0)))throw Error('birth time-bin mismatch');
  return {seed:options.seed,policy:options.policy,movement:options.movement||'loop',immortal:options.immortal,slc:options.slc,secondsRequested:options.seconds,clock:runClock,state,level,kills,firstSpawn,firstTorrent,peakAlive,peakHostile,budgetTicks,
   birthBinSeconds:15,birthBins:Array.from({length:Math.ceil(runClock/15)},(_,i)=>({from:i*15,to:Math.min(runClock,(i+1)*15),counts:birthBins[i]||Array(8).fill(0)})),earlyTorrentGroups,earlyTorrentBorn:earlyTorrentGroups.reduce((sum,g)=>sum+g.count,0),configuration:{spires:GAME.spires,probes:GAME.probes.map(e=>({id:e.id,nick:e.nick,unlock:e.unlock,weight:e.weight,hp:e.hp,speed:e.speed})),artillery:GAME.enemyCombat.artillery,orbitRange:GAME.enemyCombat.orbitRange,nvn:GAME.response.nvn,nevenite:GAME.nevenite,collection:GAME.permanentNodes.utility.collection},initialNVN,finalNVN:p.nvn,fieldNVN,deposited,collected,spent,retiredNVN,ledgerError,dropLedgerError,born,dead,spawnHP,expDropped,expCollected,hpDamage,owned:RING_WEAPONS.filter(hasWeapon),paths:p.pathRanks,drafts,volleys,windows};
 }finally{if(retire)nvnRetire=retire;makeEnemy=birth;nvnDrop=death;nvnDeposit=deposit;nvnUpdate=collect;nvnPay=pay;addGem=gem;absorbExperience=absorb;receivePlayerDamage=hit;fireArtilleryVolley=volley;}
}
