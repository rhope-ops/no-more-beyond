/* COMBAT system: live behavior consolidated from layered legacy files.
   Functions named X__Module are former wrapper layers, called in their original nesting order by X. */
function damageEnemy__Memory(e,amount,source=damageSource,x=p.x,y=p.y){if(!p.memoryPressureMark)return convergenceDamage(e,amount,source,x,y);const key=ringSource(source),marked=key&&key!=='BLK'&&!ringDamageFire&&time<(e.memoryMarkedUntil??-1),result=convergenceDamage(e,amount*(marked?1.25:1),source,x,y);if(result>0){if(key==='BLK')e.memoryMarkedUntil=time+2;else if(marked)e.memoryMarkedUntil=-1;}return result;}
function damageEnemy(e,amount,source=damageSource,x=p.x,y=p.y){
  if(e.indivisible&&source!=='cataclysm'){if(e.emerge>0)return 0;const key=ringSource(source),res=e.designResistance[key]??.35;if(e.shieldHP>0){e.shieldHP=Math.max(0,e.shieldHP-amount*(1-res)*(key==='CLR'?8*(p.designShieldPressure||1):1));e.shieldLastHit=time;if(!e.shieldHP){e.designVulnerableUntil=time+8;e.shieldBrokenUntil=Infinity;}return 0;}amount*=3;if(time>=e.designVulnerableUntil){e.shieldHP=e.shieldMax;e.designVulnerableUntil=Infinity;return 0;}const taken=Math.min(e.hp,amount*criticalFactor(key));e.hp-=taken;damagePending+=taken;weaponTotals[weaponIndex(source)]+=taken;if(e.hp<=0)designFinalDefeated=true;return taken;}
  const before=e.hp,result=damageEnemy__Memory(e,amount*(ringSource(source)==='CLR'&&findBlockingShield(e,x,y)?(p.designShieldPressure||1):1),source,x,y);if(before>0&&e.hp<=0&&(e.prime||e.bossKind>=0)&&designDeaths.length<24)designDeaths.push({x:e.x,y:e.y,life:.8,radius:40+e.r});return result;
 }
function ringManualCast(){}
function updateMoonCasts(dt){updateConvergenceSweeps(dt);updateConvergenceAutos(dt);}
function updateDps(dt){const before=displayDps;updateRelicDps(dt);displayDps=before+(dps-before)*(1-Math.exp(-dt/(dps>before?.20:.625)));}
function update__Nevenite(dt){update__base(dt);nvnUpdate(dt);}
function update(dt){
  if(!p||state!=='play'||drop>0)return update__Nevenite(dt);
  const o=liveOVR;o.speed=liveWorldSpeed();const real=dt/Math.max(.001,o.speed);o.ticking=true;o.x=p.x;o.y=p.y;
  try{update__Nevenite(dt);}finally{o.ticking=false;}
  o.clock+=real;o.breakAge+=real;
  if(o.active){o.elapsed=Math.min(o.capacity,o.elapsed+real*(chronoActive()?.001:1));if(o.elapsed>=o.capacity-1e-8){o.active=false;o.recharge=0;o.breakAge=0;}}
  else if(!o.ready){o.recharge=Math.min(o.capacity*3,o.recharge+real);if(o.recharge>=o.capacity*3-1e-8)o.ready=true;}
  if(o.lastAim&&!chronoActive()&&!o.active)o.breakAge=0;o.lastAim=chronoActive();
 }
