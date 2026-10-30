/* COMBAT system: live behavior consolidated from layered legacy files.
   Functions named X__Module are former wrapper layers, called in their original nesting order by X. */
function damageEnemy__Memory(e,amount,source=damageSource,x=p.x,y=p.y){if(!p.memoryPressureMark)return convergenceDamage(e,amount,source,x,y);const key=ringSource(source),marked=key&&key!=='BLK'&&!ringDamageFire&&time<(e.memoryMarkedUntil??-1),result=convergenceDamage(e,amount*(marked?1.25:1),source,x,y);if(result>0){if(key==='BLK')e.memoryMarkedUntil=time+2;else if(marked)e.memoryMarkedUntil=-1;}return result;}
function damageEnemy(e,amount,source=damageSource,x=p.x,y=p.y){
  if(e.indivisible&&source!=='cataclysm'){if(e.emerge>0)return 0;const key=ringSource(source),res=e.designResistance[key]??.35;if(e.shieldHP>0){e.shieldHP=Math.max(0,e.shieldHP-amount*(1-res)*(key==='CLR'?8*(p.designShieldPressure||1):1));e.shieldLastHit=time;if(!e.shieldHP){e.designVulnerableUntil=time+8;e.shieldBrokenUntil=Infinity;}return 0;}amount*=3;if(time>=e.designVulnerableUntil){e.shieldHP=e.shieldMax;e.designVulnerableUntil=Infinity;return 0;}const taken=Math.min(e.hp,amount*criticalFactor(key));e.hp-=taken;damagePending+=taken;weaponTotals[weaponIndex(source)]+=taken;if(e.hp<=0)designFinalDefeated=true;return taken;}
  const before=e.hp,result=damageEnemy__Memory(e,amount*(ringSource(source)==='CLR'&&findBlockingShield(e,x,y)?(p.designShieldPressure||1):1),source,x,y);if(before>0&&e.hp<=0&&(e.prime||e.bossKind>=0)&&designDeaths.length<24)designDeaths.push({x:e.x,y:e.y,life:.8,radius:40+e.r});return result;
 }
function ringManualCast(){}
function updateMoonCasts(dt){updateConvergenceSweeps(dt);updateConvergenceAutos(dt);}
function updateDps(dt){const before=displayDps;updateRelicDps(dt);displayDps=before+(dps-before)*(1-Math.exp(-dt/(dps>before?GAME.player.dpsRise:GAME.player.dpsFall)));}
function update__Nevenite(dt){update__base(dt);nvnUpdate(dt);}
function update(dt){
  if(!p||state!=='play'||drop>0)return update__Nevenite(dt);
  const o=liveOVR;o.speed=liveWorldSpeed();const real=dt/Math.max(.001,o.speed);o.ticking=true;o.x=p.x;o.y=p.y;
  try{update__Nevenite(dt);}finally{o.ticking=false;}
  o.clock+=real;o.breakAge+=real;
  const ratio=GAME.abilities.overdrive.rechargeRatio;if(o.active){o.elapsed=Math.min(o.capacity,o.elapsed+real*(chronoActive()?GAME.shared.chrono.scale:1));if(o.elapsed>=o.capacity-1e-8){o.active=false;o.recharge=0;o.breakAge=0;}}
  else if(!o.ready){o.recharge=Math.min(o.capacity*ratio,o.recharge+real);if(o.recharge>=o.capacity*ratio-1e-8)o.ready=true;}
  if(o.lastAim&&!chronoActive()&&!o.active)o.breakAge=0;o.lastAim=chronoActive();
 }
function receivePlayerDamage__base(raw,projectile=false){let reduction=Math.min(GAME.families.plating.percentCap,p.armorPercent||0);if(clrHolding&&ringRank('bastion3'))reduction+=.3;if(projectile&&ringRank('bastion2')&&p.ringMoving)reduction+=.15;let dealt=Math.max(raw*GAME.player.minDamage,(raw-(p.armor||0))*(1-Math.min(GAME.player.reductionCap,reduction)));if(p.phaseShield&&time<p.phaseShieldUntil){dealt*=.6;p.phaseShield=false;}if(p.shellHP>0){const n=Math.min(p.shellHP,dealt);p.shellHP-=n;dealt-=n;}p.hp-=dealt;ringLastPlayerHit=time;p.pain=Math.min(p.max*.3,(p.pain||0)+dealt);if(ringRank('reprisal1'))emitRingBullets(p.x,p.y,8,Math.random()*Math.PI*2,Math.PI*2,.6);if(projectile&&ringRank('reprisal3'))p.pathCd=Math.max(0,p.pathCd-1);if(ringRank('reprisal5'))for(const e of ringList(p.x,p.y,150)){const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1;e.knockX=dx/d*330;e.knockY=dy/d*330;e.knockTime=.35;}if(p.hp<=0&&ringRank('phase6')&&!p.secondDescent){p.secondDescent=true;p.hp=p.max*.35;p.dash=0;p.inv=2;hitCircle(p.x,p.y,210,600*combatScale(),'slice');pickupNotice='SECOND DESCENT / SIGNAL RESTORED';pickupNoticeUntil=elapsed+3;}return dealt;}
function receivePlayerDamage__Relic(raw,projectile=false){
  if(time<(p.failsafeUntil??-1))return 0;
  const dealt=receivePlayerDamage__base(raw,projectile),r=ringRank('phase1');
  if(r&&dealt>0&&p.hp>0&&time>=(p.failsafeReadyAt??-1)){
   const duration=1+.25*(r-1);p.failsafeUntil=time+duration;p.failsafeReadyAt=time+30;p.inv=Math.max(p.inv,duration);
   pickupNotice='FAILSAFE / '+duration.toFixed(2)+'s';pickupNoticeUntil=elapsed+1.2;
  }
  return dealt;
 }
function receivePlayerDamage(raw,projectile=false){if(time<(p.designImmuneUntil||-1))return 0;const r=designNode('utilityFailsafeShell'),hp=p.hp;if(projectile&&designNode('utilityGlancingImpact'))raw*=.9;const result=receivePlayerDamage__Relic(raw,projectile);if(r&&hp>p.hp&&time>=(p.designFailsafeReady||-1)){p.designImmuneUntil=time+1+(r-1)*.25;p.designFailsafeReady=time+30;}return result;}
function updateArsenal__base(dt){updateNabIntake(dt);updateExpansion(dt);updateDrone(dt);updateOrbital(dt);p.nabCd=Math.max(0,p.nabCd-liveCooldownDt(dt));p.over=Math.max(0,p.over-dt);p.vacuum=Math.max(0,p.vacuum-dt);if(nabFx){nabFx.life-=dt;if(nabFx.life<=0)nabFx=null}if(nab){nab.t+=dt;if(nab.stage==='flight'&&nab.t>=GAME.abilities.nab.flight){nab.stage='vortex';nab.t=0;captureNab();playWeaponSound('nabLand');shake=Math.max(shake,6)}else if(nab.stage==='vortex'){const tick=GAME.abilities.nab.captureTick;nab.captureTick=(nab.captureTick||0)+dt;if(nab.captureTick>=tick){nab.captureTick%=tick;captureNab();}if(nab.t>=GAME.abilities.nab.pullDuration)detonateNab()}}for(let i=powerups.length-1;i>=0;i--){const q=powerups[i];q.life-=dt;const dx=p.x-q.x,dy=p.y-q.y,d2=dx*dx+dy*dy;if(d2<75*75){q.x+=dx*dt*5;q.y+=dy*dt*5}if(d2<25*25){collectPowerup(q.type);recycle(powerups,i,powerupPool)}else if(q.life<=0)recycle(powerups,i,powerupPool)}}
function updateArsenal__Moon(dt){automaticBurstUsed=false;if(nab&&!namCores.includes(nab))namCores.push(nab);for(let i=namBursts.length-1;i>=0;i--){namBursts[i].life-=dt;if(namBursts[i].life<=0)namBursts.splice(i,1);}nabFx=null;nab=null;updateArsenal__base(dt);for(let i=namCores.length-1;i>=0;i--){const n=namCores[i];nab=n;n.t+=dt;if(n.stage==='flight'&&n.t>=GAME.abilities.nab.flight){n.stage='vortex';n.t=0;captureNab();playWeaponSound('nabLand');}else if(n.stage==='vortex'){const tick=GAME.abilities.nab.captureTick;n.captureTick=(n.captureTick||0)+dt;if(n.captureTick>=tick){n.captureTick%=tick;captureNab();}if(n.t>=GAME.abilities.nab.pullDuration){detonateNab();}}}nab=namCores[0]||null;nabFx=namBursts[0]||null;liveVortices=0;for(const core of namCores)if(core.stage==='vortex')liveVortices++;updateMoonCasts(dt);updateAbilityDock(dt);}
function updateArsenal__Refinement(dt){updateArsenal__Moon(dt);for(const q of aftermath)if(q.life>0)q.life=Math.max(0,q.life-dt);for(const s of sweepEchoes)if(!s.weighted){s.weighted=true;addAftermath('line',s.a.x,s.a.y,s.b.x,s.b.y,s.width,'#ff6b19',1);}if(strike&&!strike.weighted){strike.weighted=true;addAftermath('line',strike.a.x,strike.a.y,strike.b.x,strike.b.y,strike.width||p.sweepWidth,'#ff6b19',1);}}
function updateArsenal__Sculpt(dt){updateArsenal__Refinement(dt);updateAutomaticArsenal(dt);}
function updateArsenal(dt){updateArsenal__Sculpt(dt);rebuildRingCores();}
function acquireWeapon__base(key){if(!p||!WEAPON_KEYS.includes(key)||hasWeapon(key))return false;p.unlocked[key]=true;p.loadoutChosen=true;if(key==='SWP')p.autoSweep=!!rank('swpControl');if(key==='DRN')p.autoDrone=!!rank('drnControl');return true;}
function acquireWeapon__Sculpt(key){const ok=acquireWeapon__base(key);if(ok){if(key==='SWP'){p.castSweep=true;castSweepTimer=.3;}if(key==='NAM'){p.castNam=true;castNamTimer=.4;}if(key==='DRN'){p.autoDrone=true;if(rank('drnControl'))p.drnAutoPower*=1.35;}}return ok;}
function acquireWeapon__Ring(key){const result=acquireWeapon__Sculpt(key);if(result){if(ringRank('command1')&&!p.firstBlueprint){p.firstBlueprint=true;const card=RING_CARDS.find(u=>u.id===key+'_force');compoundTo(p,card,RARITIES[0]);p.familyRanks[card.key]=(p.familyRanks[card.key]||0)+1;}if(key==='SWP'){p.castSweep=true;p.autoSweep=!!ringRank('command3');castSweepTimer=.5;}if(key==='NAM'){p.castNam=true;castNamTimer=.6;}if(key==='DRN')p.autoDrone=true;if(ringRank('command4'))p.drnDuration=5+RING_WEAPONS.filter(hasWeapon).length*.75;}return result;}
function acquireWeapon(k){const ok=acquireWeapon__Ring(k);if(ok){p.castSweep=p.castNam=p.autoSweep=p.autoDrone=false;if(p.automation){p.autoTimers[k]=0;}openingDraftPending=false;}return ok;}
function drawWeaponAftermath(){drawConvergenceAftermath();ctx.save();ctx.lineWidth=1/cameraZoom;let budget=48;for(const t of designTraces){if(!budget--)break;ctx.globalAlpha=t.life*.35;ctx.strokeStyle='#abd8ed';ctx.beginPath();ctx.moveTo(t.a.x,t.a.y);ctx.lineTo(t.b.x,t.b.y);ctx.stroke();}ctx.restore();}
function collectConvergencePowerup__base(type){
 const def=GAME.powerups[type];if(!def)return;
 if(def.id==='mending')p.mendingUntil=convergenceClock+8;
 if(def.id==='overcharge')p.overUntil=convergenceClock+10;
 if(def.id==='magnet'){for(const g of gems){g.attract=true;g.flySpeed=Math.max(620,p.speed*1.8+200);unlinkRelicLoot(g);}p.vacuum=1;}
 if(def.id==='surge')p.surgeUntil=convergenceClock+6;
 pickupNotice=def.nick+' / '+({mending:'3% VIT PER SECOND',overcharge:'DAMAGE ×2',magnet:'ALL FRAGMENTS CONVERGE',surge:'MANUAL RECHARGE ×2'})[def.id];pickupNoticeUntil=elapsed+2.5;playWeaponSound('pickup');
}
function collectConvergencePowerup(type){const result=collectConvergencePowerup__base(type);if(type===2)for(const g of nvnLoot)g.attract=true;return result;}
function playWeaponSound__base(name){if(!audioCtx||!sound)return false;if(!audioMaster)warmSounds();const buffer=soundBank.get(name);if(!buffer)return false;const now=audioCtx.currentTime,gap=name==='drnBeam'?.09:name==='block'?.035:name==='spire'||name==='impact'?.18:name==='pickup'?.08:.025;if(now-(audioLast.get(name)??-Infinity)<gap)return false;for(let i=audioVoices.length-1;i>=0;i--)if(audioVoices[i].end<=now)releaseAudioVoice(audioVoices[i]);const priority=name==='block'||name==='drnBeam'?0:name==='spire'||name==='pickup'?1:2;if(name==='block'){let count=0;for(const v of audioVoices)if(v.name===name)count++;if(count>=GAME.presentation.blockVoices)return false}if(audioVoices.length>=GAME.presentation.audioVoices){let victim=null;for(const v of audioVoices)if(v.priority<priority&&(!victim||v.priority<victim.priority))victim=v;if(!victim)return false;releaseAudioVoice(victim,true)}const src=audioCtx.createBufferSource();src.buffer=buffer;if(name==='block'&&src.playbackRate)src.playbackRate.value=.99+Math.random()*.02;src.connect(audioMaster);const v={src,name,priority,end:now+buffer.duration,done:false};audioVoices.push(v);src.onended=()=>releaseAudioVoice(v);audioLast.set(name,now);src.start();return true}
const blockSoundCache=new Map(); // BLK volley sounds, one buffer per round count
function playWeaponSound(name){if(name==='block'&&audioCtx?.createBuffer){if(!audioMaster)warmSounds();const count=Math.min(8,p?.count||1);if(!blockSoundCache.has(count)){const buffer=synthesizeSound('block'),data=buffer.getChannelData(0);if(count>1)for(let i=0;i<data.length;i++){const t=i/audioCtx.sampleRate,envelope=(1-Math.exp(-t*500))*Math.exp(-t*45);let harmonics=0;for(let h=2;h<=count;h++)harmonics+=Math.sin(t*2*Math.PI*110*h)/h;data[i]=Math.max(-.95,Math.min(.95,data[i]+harmonics*envelope*.018));}blockSoundCache.set(count,buffer);}soundBank.set('block',blockSoundCache.get(count));}return playWeaponSound__base(name);}
function energyStrength(){return storedExperience<=0?0:Math.min(1,.008+.9*Math.pow(storedExperience/(storedExperience+6000),.8)+.1*Math.min(1,peakDps/Math.max(1,expectedDps())/20));}
function overScale(){return 1;}
function ringReveal(){return Math.max(0,Math.min(3,(RELIC.startZoom-cameraZoom)/(RELIC.startZoom-.42)*3));}

function updateAutomaticArsenal(){}
function updateConvergenceAutos(dt){for(const k of ['SWP','NAM'])if(autoEnabled(k)){p.autoTimers[k]-=dt;if(p.autoTimers[k]<=0){const ok=k==='SWP'?convergenceSweepVolley(false):castConvergenceNAM(false);p.autoTimers[k]=ok?p[ringTempo[k]]:.25;}}}
function weaponReach(){return 1;}
function boundArsenal(){return normalizeSiegeBuild(p);}
