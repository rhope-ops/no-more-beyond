// Test-only probes. No card-description/preview formulas are used as measurements.
async function auditCards(cards) {
 const results=[];
 const value=(label,k,extra={})=>{
  const scalar={ 'CYCLE':p[ringTempo[k]],'CHARGE RECOVERY':p.dashCooldown,'FULL CHARGE':clrChargeTime(),
   'ROUND DAMAGE':p.damage*combatScale(),'ROUND WIDTH':Math.min(2.5,p.blkWidth*.45), 'TRAVEL RANGE':k==='BLK'?p.blkReach*720*.65:p.dashRange,
   'ROUTE DAMAGE':470*p.slicePower*combatScale()*p.designSliceRoute,'BLAST DAMAGE':280*p.slicePower*combatScale()*p.designSliceBlast,
   'PATH DAMAGE':sweepDamage(),'MAX RANGE':p.sweepRange,'BASE COLLAPSE':p.nabDamage*combatScale(),'MASS DAMAGE / UNIT':p.nabPerUnit*8*combatScale(),
   'CAPTURE RADIUS':p.nabRadius,'PULL DURATION':namPullDuration(),'SNIPER DAMAGE':p.drnDamage*5*combatScale()*p.designSniperPower,
   'MANUAL LASER / S':p.drnDamage*5*combatScale()*p.designOrbitPower,'SOURCE RANGE':p.drnRange,'MANUAL ORBITS':drnOrbits(),
   'FULL FAN DAMAGE':p.pathDamage*combatScale(),'FAN ANGLE':clrHalfAngle()*360/Math.PI,'FAN REACH':p.pathRange,
   'PROJECTILES':p.count,'CORES':p.namCasts,'DRONES':p.drnCount,'FOLLOW-UP RUPTURES':p.clrAftershocks,
   'MILESTONE / PIERCE':p.pierce,'REFUND / ENEMY':slcRefundPerEnemy()*100,'SAME-PATH RECASTS':swpRecasts(),
   'ROUTE WIDTH':p.dashWidth,'BLAST RADIUS':p.blastRadius,'THROW RANGE':p.nabRange,'LASER WIDTH':p.drnWidth,
   'ARRIVAL ECHOES':slcEchoes(),'NVN COST REDUCTION':(1-slcCostFactor())*100,
   'CRIT CHANCE':p.sharedCrit*100,'CRIT DAMAGE':p.sharedCritDamage,'MAX VITALITY':p.max,'REGEN / S':p.regen,
   'CURRENT VITALITY':p.hp,'FLAT GUARD':p.armor,'DAMAGE REDUCTION':p.armorPercent*100,'MOVE SPEED':p.baseMoveSpeed,
   'XP GAIN':p.xpBonus,'COLLECTION RADIUS':p.magnet,'RARITY WEIGHT BASE':p.luck,'ALL WEAPON DAMAGE':p.damage,
   'SLC RANGE':p.dashRange,'CHARGES':p.sliceMaxCharges,'SHADOWS / CAST':p.slcShadows,'LEVEL-UP CHOICES':p.cardChoices,
   'AUTOMATION':autoEnabled(k)?'ENABLED':'LOCKED','WEAPON':hasWeapon(k)?'EQUIPPED':'LOCKED',
   'COLLECTION':p.arenaCollection?'ENTIRE ARENA':'FINITE RADIUS'};
  return Object.hasOwn(extra,label)?extra[label]:scalar[label]??null;
 };
 function probes(card){
  const id=card.id,k=card.weapon,extra={};
  // Observe real cast products or damage calls; restore interception immediately.
  const record=(name,action)=>{const prior=window[name],seen=[];window[name]=function(...args){seen.push(args);return prior(...args);};try{action();}finally{window[name]=prior;}return seen;};
  if(id==='shortDivision'){
   const b={hits:new Set(),generation:0,vx:720,vy:0,damage:100};designFragments.length=0;designQueueFracture({id:-1,x:p.x+10,y:p.y},b);
   const j=designFragments[0];extra['CHILD PROJECTILES']=j?.count||0;extra['PARENT DAMAGE']=j?.damage||0;
   let depth=0;for(let g=1;g<=4;g++){designFragments.length=0;designQueueFracture({id:-1,x:0,y:0},{...b,hits:new Set(),fractured:false,generation:g});if(designFragments.length)depth=g;}
   extra['EXTRA GENERATIONS']=depth;
  }
  if(id==='refraction'||id==='sunshard'){
   sweepEchoes.length=0;designSWPPaths({x:p.x,y:p.y},{x:p.x+100,y:p.y},false,1,false);
   extra['TOTAL PATHS']=extra['PATHS']=sweepEchoes.length;extra['SECONDARY DAMAGE']=sweepEchoes[1]?sweepEchoes[1].damage/sweepEchoes[0].damage*100:0;
  }
  if(id==='postcognition'){
   bullets.length=rifleEchoes.length=0;fireRingRifle();const original=bullets.length;extra['REPLAY DELAY']=rifleEchoes[0]?rifleEchoes[0].due-convergenceClock:0;updateRifleEchoes(.34);extra['RIFLES']=original?bullets.length/original:0;extra['DAMAGE / RIFLE']=p.damage;
  }
  if(id==='terminalBloom'){
   const origin={x:p.x,y:p.y};enemies.length=0;enemyGrid.clear();targetRing(1);enemies.splice(1);
   const q=dashTarget();Object.assign(enemies[0],{x:q.x,y:q.y,r:1});enemyGrid.clear();markGridDirty(enemies[0]);rebuildEnemyGrid();
   const calls=record('hitCircle',()=>{p.sliceCharges=1;sliceCast();});extra['BLAST BONUS / ENEMY']=calls.length?(calls[0][3]/(280*p.slicePower*combatScale()*p.designSliceBlast)-1)*100:0;
   Object.assign(p,origin);
  }
  if(id==='tidalLock'){
   namCores.length=0;spawnNam({x:p.x+100,y:p.y},false);const n=namCores.at(-1);n.stage='vortex';const r=n.radius;hostile.length=0;hostile.push({x:n.b.x,y:n.b.y,vx:1,vy:0,life:3});nab=n;captureNab();extra['GROWTH / PROJECTILE']=(n.radius/r-1)*100;
  }
  if(id==='diffraction'){
   hostile.length=designReflections.length=0;droneLife=4;droneAge=1;p.projectileNullUntil=-1;hostile.push({x:p.x+5,y:p.y+5,vx:10,vy:0,life:3});designIntercept();extra['ORBIT INTERIOR']=designReflections.length?'REFLECT':hostile.length?'UNPROTECTED':'NULLIFY';
  }
  if(id==='deltaP'){
   enemies.length=shieldEnemies.length=castJobs.length=0;targetRing(3);
   const [guard,near,far]=enemies;for(const e of enemies){configureProbe(e,2,false);e.hp=e.maxHp=1e9;e.emerge=0;e.shieldAngle=Math.PI;}
   guard.x=p.x+100;guard.y=p.y;near.y=far.y=guard.y;far.x=guard.x+500;
   const fracture=distance=>{guard.shieldHP=1;near.shieldHP=far.shieldHP=10000;near.x=guard.x+distance;rebuildShieldFields();castJobs.length=0;damageEnemy(guard,100,'clr',guard.x-20,guard.y);return 10000-near.shieldHP;};
   const pressure=fracture(10);extra['TRANSFER PRESSURE']=pressure/(100*8)*100;
   if(pressure){let low=0,high=200;for(let i=0;i<18;i++){const mid=(low+high)/2;if(fracture(mid)>0)low=mid;else high=mid;}extra['TRANSFER RANGE']=Math.round((low+high)/2*100)/100;
    extra.transferEvidence={shieldRangeBracket:[low,high],exposedJob:plain(castJobs.find(j=>j.type==='circle'))};
   }else extra['TRANSFER RANGE']=0;

  }
  if(card.automation){
   extra['SOURCE DAMAGE']=0;
   if(autoEnabled(k)&&k==='SWP'){
    sweepEchoes.length=0;designSWPPaths({x:p.x,y:p.y},{x:p.x+100,y:p.y},false,1,false);const manual=sweepEchoes[0]?.damage;
    sweepEchoes.length=0;designSWPPaths({x:p.x,y:p.y},{x:p.x+100,y:p.y},true,1,false);extra['SOURCE DAMAGE']=manual?sweepEchoes[0].damage/manual*100:null;
   }
   if(autoEnabled(k)&&k==='DRN'){
    enemies.length=0;targetRing(1);droneAge=1;droneAngle=0;const e=enemies[0],radius=wallRadius();
    Object.assign(e,{x:p.x+radius,y:p.y});markGridDirty(e);rebuildEnemyGrid();
    const manual=record('damageEnemy',()=>designDroneDamage(.1,false))[0]?.[1];
    const a=-time*2.5;Object.assign(e,{x:p.x+Math.cos(a)*radius*.55,y:p.y+Math.sin(a)*radius*.55});markGridDirty(e);rebuildEnemyGrid();
    const micro=record('damageEnemy',()=>designDroneDamage(.1,true))[0]?.[1];extra['SOURCE DAMAGE']=manual&&micro?micro/manual*100:null;
   }
  }
  if(card.mythic){extra['DAMAGE']=p[ringPower[k]];if(k==='NAM'){
   namCores.length=castJobs.length=0;spawnNam({x:p.x+100,y:p.y},false);let collapses=0;
   while(namCores.length&&collapses<5){nab=namCores[0];nab.stage='vortex';detonateNab();collapses++;updateCastJobs(1);}
   extra['COLLAPSES / CORE']=collapses;
  }if(k==='DRN'){
   droneLife=4;let images=0;const original=ctx.drawImage;ctx.drawImage=function(img,...args){if(img===siegeDroneBody)images++;return original.call(this,img,...args);};
   try{drawDrone();}finally{ctx.drawImage=original;}extra['FORMATIONS']=images/Math.max(1,p.drnCount);extra['DRONES']=images;
  }if(k==='CLR'){
   castJobs.length=0;p.pathCd=0;p.nvn=1e6;designCLR(1);extra['EXECUTIONS']=1+castJobs.filter(j=>j.type==='cone').length;
  }}
  return extra;
 }
 for(const c of cards){
  const key=c.gameId?.replace(/_multi$/,'_generation')||(c.id.endsWith('_recurrence')?c.id.replace(/^BMR/,'BLK'):null);
  const def=RING_CARDS.find(u=>u.id===key);const tierIndices=c.kind==='ordinary'?[0,1,2,3,4,5]:[null];
  if(!def){for(let rank=1;rank<=c.maxRank;rank++)results.push({id:c.id,rank,tier:null,missing:true,active:c.active,goal:c.goal});continue;}
  for(const ti of tierIndices){
   fresh();if(!def.unlock)equip();p.inv=1e9;runClock=GAME.progression.firstLegendary+1;
   for(const w of RING_WEAPONS)for(const f of GAME.paths.order)p.pathRanks[w][f]=def.family===f&&w===def.weapon?0:10;
   p.masteredFamily=true;
   const take=id=>takeOffer({...RING_CARDS.find(u=>u.id===id),tier:RARITIES[4]});
   if(def.mythic&&def.weapon)for(const d of LEGEND_DEFS.filter(d=>d[0]===def.weapon))for(let i=0;i<d[3];i++)take(d[1]);
   if(def.id==='dysonSphere')take('dysonSwarm');
   if(def.id==='accumulationLegend'||def.id==='arenaCollection'){p.familyRanks.accumulation=5;p.collectionDoubled=false;if(def.id==='arenaCollection')take('accumulationLegend');}
   const limit=c.maxRank,initial={};
   for(let rank=1;rank<=limit;rank++){
    const spec=c.ranks.find(r=>r.rank===rank)||c.ranks[0];const tier=ti??spec?.tier??0;
    const rows=(spec?.tierRows?.[tier]||spec?.rows||[]);const labels=[...new Set(rows.map(r=>r.label))];
    const beforeExtra=probes(def);const before=Object.fromEntries(labels.map(l=>[l,value(l,def.weapon,beforeExtra)]));
    for(const l of labels)if(!Object.hasOwn(initial,l))initial[l]=before[l];
    // Cast probes must not consume readiness for the measured acquisition.
    p.nvn=1e6;p.pathCd=p.nabCd=p.drnCd=0;castJobs.length=sweepEchoes.length=0;
    const allowed=draftAllowed(def),taken=takeOffer({...def,tier:RARITIES[tier]});
    const afterExtra=probes(def);const after=Object.fromEntries(labels.map(l=>[l,value(l,def.weapon,afterExtra)]));
    results.push({id:c.id,gameId:def.id,rank,tier,allowed,taken,active:c.active,rows,before,after,initial:{...initial},
     rankText:spec?.text||'',path:def.family||null,rarity:RARITIES[tier].name,
     runtimeRank:def.weapon?pathRank(def.weapon,def.family):p.familyRanks[def.key]||legendRank(def.id),
     transferEvidence:afterExtra.transferEvidence,replayDelay:afterExtra['REPLAY DELAY'],stillEligible:draftAllowed(def)});
   }
   if(c.unbounded)results.push({id:c.id,rank:limit+1,tier:ti,continuation:true,allowed:draftAllowed(def),active:c.active});
  }
 }
 return results;
}
