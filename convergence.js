/* v29 / Convergence. Explicit cast provenance, finite drafts and formation counters. */
function updateCastJobs(dt){
 // Steps run in the order the former wrapper layers ran.
 updateCastJobsBeforeDesign(dt);
 updateCastJobsBase(dt);
}

const CONVERGENCE={autoDamage:.25,namRadius:.55,namReach:.5,swpGeometry:.6,clrReach:.65,clrArc:.7,drnReach:.7,primeLimit:16,formationLimit:28,artilleryLimit:32,sweepLimit:48,echoLimit:128,legendAt:240,mythicAt:480};
const convergenceAutos=['SWP','NAM','DRN','CLR'],castJobs=[],rifleEchoes=[],primeUnits=[],formations=[],artilleryShells=[],convergenceTargets=[];
let drnAim=false,castContext=null,convergenceClock=0,formationClock=0,nextCommanderAt=75,openingDraftPending=false,castJobSerial=0;
const LEGEND_DEFS=[
 ['BLK','shortDivision','Short Division',3,'Rounds pierce one additional probe per rank. Each penetration increases damage by 25% per rank.'],
 ['BLK','stasisRounds','Stasis Rounds',3,'BLK stacks a short slowing effect. Each rank strengthens the slow; bosses resist it.'],
 ['SLC','longGoodbye','Long Goodbye',1,'SLC gains 40% reach. Completing a long slice recovers up to 35% of its cooldown.'],
 ['SLC','terminalBloom','Terminal Bloom',1,'Arrival triggers two additional expanding detonations beyond the first blast.'],
 ['SWP','scorchedMeridian','Scorched Meridian',1,'The incision burns for six seconds. Burning defensive fields cannot repair.'],
 ['SWP','refraction','Refraction',1,'A sweep striking an armored priority target pivots into two additional priority targets.'],
 ['NAM','tidalLock','Tidal Lock',1,'A live horizon captures hostile projectiles and converts them into explosive mass.'],
 ['NAM','eventHorizon','Event Horizon',1,'Captured mass expands the horizon, to 145% of the original capture radius.'],
 ['DRN','burningHalo','Burning Halo',1,'The deployed laser wall leaves damaging thermal traces as you move.'],
 ['DRN','diffraction','Diffraction',1,'The wall intercepts hostile rounds and returns precision lasers toward their sources.'],
 ['CLR','deltaP','Delta P',1,'Breaking a shield transfers fracture pressure into nearby shields and exposed units.'],
 ['CLR','seismicReturn','Seismic Return',1,'A reverse rupture returns from the far edge, striking the shield line from behind.']
];
const MYTHIC_DEFS=[
 ['BLK','postcognition','Postcognition','A spectral rifle replays your shots toward your previous cursor direction, 0.35 seconds behind you. Both rifles deal 150% damage.'],
 ['SLC','legion','Legion','Every manual SLC releases twelve shadows in random directions. Each explodes with your upgraded SLC arrival power.'],
 ['SWP','sunshard','Sunshard','Your selected corridor receives three devastating, angled orbital passes. Sweep damage doubles.'],
 ['NAM','singularity','Singularity','A core survives three collapses, retaining its mass and expanding between detonations. NAM damage doubles.'],
 ['DRN','lightcrown','Lightcrown','Three concentric moving laser walls surround you. Triple the drone formation and double its damage.'],
 ['CLR','culmination','Culmination','A full charge releases an advancing wall of overlapping ruptures, repeatedly breaking defensive lines.']
];
const HYBRID_DEFS=[
 ['vectorRail','Vector Rail',['BLK','SLC'],'SLC arrival charges your next manual BLK volley into a devastating penetrating rail barrage.'],
 ['eventGate','Event Gate',['NAM','CLR'],'Fire CLR through a live NAM to release a secondary rupture from its core, behind the shield line.'],
 ['orbitalCage','Orbital Cage',['SWP','DRN'],'A sweep crossing your deployed drone wall releases expanding laser fronts.'],
 ['tidalShear','Tidal Shear',['NAM','SWP'],'A manual sweep through a charging core releases its mass early as a gravity lance along your drawn line.']
];
function legendRank(id){return p?.legendRanks?.[id]||0;}
function legendaryCount(k){let n=0;for(const d of LEGEND_DEFS)if(d[0]===k&&legendRank(d[1]))n++;return n;}

function castFactor(auto=false){return (auto?CONVERGENCE.autoDamage:1)*(p.over>0?2:1);}
function chronoActive(){return !!(dashAim||nabAim||laser||drnAim||clrHolding||pathAim);}
function withCast(context,fn){const prior=castContext;castContext=context;try{return fn();}finally{castContext=prior;}}
function scheduleCast(job){if(castJobs.length>=64)return false;job.serial=++castJobSerial;castJobs.push(job);return true;}
function convergenceCards(){
 const old=RING_CARDS.filter(u=>u.unlock||u.family&&u.weapon!=='SLC'||u.id==='dysonSwarm');RING_CARDS.length=0;RING_CARDS.push(...old);
 const mobility=RING_CARDS.find(u=>u.id==='mobility');mobility.description='Increase your movement speed. Four meaningful integrations.';
 RING_CARDS.push({id:'SLC_convergence',key:'SLC_convergence',weapon:'SLC',name:'SLC Convergence',nick:'SLC / CONVERGENCE',family:'convergence',description:'Shorter cooldown, longer translation and a stronger, wider arrival explosion.'});
 for(const k of convergenceAutos)RING_CARDS.push({id:'auto_'+k,key:'auto_'+k,weapon:k,name:k+' Automation',nick:k+' / AUTOMATION',automation:true,once:true,description:'Unlock independent automatic '+k+' activations at 25% damage and reduced geometry. Manual controls and cooldown remain available.'});
 for(const [weapon,id,name,maxRanks,description] of LEGEND_DEFS)RING_CARDS.push({id,key:id,weapon,name,nick:name,legendary:true,weaponLegend:true,maxRanks,description});
 for(const [weapon,id,name,description] of MYTHIC_DEFS)RING_CARDS.push({id,key:id,weapon,name,nick:name,mythic:true,once:true,description});
 for(const [id,name,weapons,description] of HYBRID_DEFS)RING_CARDS.push({id,key:id,name,nick:name,weapons,hybrid:true,once:true,description});
 RING_CARDS.push({id:'swpPriority',key:'swpPriority',weapon:'SWP',name:'Priority Adjudication',nick:'SWP / PRIORITY',once:true,priority:true,description:'Add a separate automatic strike budget divided equally among the highest-health visible targets. Does not multiply with sweep count. Requires SWP Automation.'});
 for(const k of ['SWP','NAM','DRN','CLR'])WEAPON_INFO[k][2]=({SWP:'Hold RMB and point with a short drag; release a full-length orbital incision. The overlay shows its maximum path and width. Counters artillery formations.',NAM:'Hold Q to place a gravitational core. Release to capture a nearby clump and detonate its mass.',DRN:'Hold R to inspect your perimeter; release to deploy all drones as a moving laser wall. Counters encirclement.',CLR:'Double-click LMB and hold the second click to charge. Release a shield-breaking fan; BLK stops during charge.'})[k];
 WEAPON_INFO.SWP[1]='Hold RMB / point / release';
 for(const u of RING_CARDS)if(u.unlock)u.description=WEAPON_INFO[u.weapon][2];
}


function convergenceDraw(excluded=new Set(),kind='any'){
 let pool=eligibleUpgrades().filter(u=>!excluded.has(u.key));
 if(kind==='shared')pool=pool.filter(u=>u.family&&!u.weapon);if(kind==='invested')pool=pool.filter(u=>u.family&&u.weapon&&weaponInvestment(u.weapon)>0);
 pool=pool.filter(u=>u.mythic?Math.random()<.018*(p.luck||1):u.hybrid?Math.random()<.05*(p.luck||1):u.legendary?Math.random()<.10*(p.luck||1):true);
 return pool.length?ringOffer(weightedRingChoice(pool)):null;
}


function updateCastJobsBase(dt){
 for(let i=castJobs.length-1;i>=0;i--){const j=castJobs[i];j.delay-=dt;if(j.delay>0)continue;castJobs.splice(i,1);
  if(j.type==='circle')hitCircle(j.x,j.y,j.radius,j.damage,j.source);
  else if(j.type==='cone')hitCone(j.x,j.y,j.ux,j.uy,j.range,j.half,j.damage,'clr');
  else if(j.type==='sweep')queueConvergenceSweep(j.a,j.b,j.auto,j.power||1,false);
  else if(j.type==='namRepeat')repeatConvergenceNAM(j);
  if(j.type==='cone'){if(ringPulses.length>=32)ringPulses.shift();ringPulses.push({...j,life:.38,duration:.38});}
  if(j.type==='circle')addAftermath('blast',j.x,j.y,0,0,j.radius,'#8dd4dc',.55);
 }
}
// Cache the last intentional screen-space direction so camera/player motion cannot aim a held click.
const sweepAim={screenX:0,screenY:0,ux:1,uy:0,ready:false};




function selectConvergenceTargets(kind,count,range,x=p.x,y=p.y){
 convergenceTargets.length=0;let ranged=false;const r2=range*range;
 if(kind==='ranged')for(const e of enemies)if(e.hp>0&&!e.captured&&e.emerge<=0&&(e.type===4||e.type>=6)&&(e.x-x)**2+(e.y-y)**2<=r2){ranged=true;break;}
 for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||ranged&&e.type!==4&&e.type<6)continue;const d2=(e.x-x)**2+(e.y-y)**2;if(d2>r2||kind==='hp'&&!autoVisible(e))continue;const score=kind==='hp'?e.hp:(kind==='ranged'&&!ranged&&ringRank('reson3')&&e.auraMask?1e12:0)-d2;let at=0;while(at<convergenceTargets.length){const q=convergenceTargets[at],other=kind==='hp'?q.hp:(kind==='ranged'&&!ranged&&ringRank('reson3')&&q.auraMask?1e12:0)-((q.x-x)**2+(q.y-y)**2);if(score>other)break;at++;}if(at>=count)continue;convergenceTargets.splice(at,0,e);if(convergenceTargets.length>count)convergenceTargets.pop();}
 return convergenceTargets;
}




function fireConvergenceCLR(strength=1,auto=false,direction=null){
 if(!hasWeapon('CLR')||state!=='play'||drop>0||!auto&&p.pathCd>0)return false;
 const d=direction||clrDirection(),s=Math.max(.08,Math.min(1,strength)),range=p.pathRange*s*(auto?CONVERGENCE.clrReach:1),half=clrHalfAngle()*(auto?CONVERGENCE.clrArc:1),damage=p.pathDamage*combatScale()*(.35+.65*s)*castFactor(auto),x=p.x,y=p.y;
 hitCone(x,y,d.x,d.y,range,half,damage,'clr');clrBeam={a:{x,y},b:{x:x+d.x*range,y:y+d.y*range},ux:d.x,uy:d.y,range,half,width:p.pathWidth,life:.6,duration:.6,auto};
 if(!auto){p.pathCd=p.pathCooldown;ringManualCast('CLR');}
 const after=Math.min(12,p.clrAftershocks||0)+(p.clrMythic&&s>=.99?5:0);
 for(let j=0;j<after;j++)scheduleCast({type:'cone',x:x+d.x*range*(p.clrMythic?.08*j:0),y:y+d.y*range*(p.clrMythic?.08*j:0),ux:d.x,uy:d.y,range,half,damage:damage*(p.clrMythic?.85:.65)*(ringRank('reson5')?Math.min(2.2,1+(j+1)*.1):1),auto,delay:.17*(j+1)});
 if(legendRank('seismicReturn'))scheduleCast({type:'cone',x:x+d.x*range,y:y+d.y*range,ux:-d.x,uy:-d.y,range,half,damage:damage*.85,auto,delay:.28});
 if(p.eventGate)for(const n of namCores){if(n.stage!=='vortex'||!inCone(n.b.x,n.b.y,x,y,d.x,d.y,range,Math.cos(half)**2))continue;const bothAuto=auto||n.auto;scheduleCast({type:'cone',x:n.b.x,y:n.b.y,ux:d.x,uy:d.y,range:(bothAuto?p.pathRange*.65:range)*.7,half,damage:p.pathDamage*combatScale()*.8*castFactor(bothAuto),auto:bothAuto,delay:.12});break;}
 if(s>=.99&&ringRank('thermal5'))p.heatUntil=time+4;shake=Math.max(shake,auto?3:13);playWeaponSound('path');return true;
}


function updateConvergenceAutos(dt){
 let used=automaticBurstUsed;for(const k of convergenceAutos){if(!autoEnabled(k))continue;p.autoTimers[k]-=dt;if(p.autoTimers[k]>0||used)continue;let ok=false;
  if(k==='NAM')ok=castConvergenceNAM(false)>0;
  if(k==='SWP')ok=convergenceSweepVolley(false)>0;
  if(k==='DRN')ok=convergenceHunter();
  if(k==='CLR'){const target=selectConvergenceTargets('hp',1,p.pathRange*.65)[0];if(target){const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)||1;ok=fireConvergenceCLR(1,true,{x:dx/d,y:dy/d});}}
  p.autoTimers[k]=ok?(k==='DRN'?Math.max(.65,p.drnCooldown*.18):p[ringTempo[k]]):.25;if(ok)used=true;
 }
 if(autoEnabled('SWP')&&p.swpPriority){p.priorityTimer-=dt;if(p.priorityTimer<=0&&!used){const ok=triggerAutoSweep();p.priorityTimer=ok?p.sweepCooldown*1.6:.3;if(ok)used=true;}}
 automaticBurstUsed=used;
}



function installConvergence(){
 SIEGE.coreLimit=32;GAME.shared.limits.powerups=4;GAME.powerups=[{id:'mending',nick:'MENDING',color:'#a8d8bd',duration:8},{id:'overcharge',nick:'OVERCHARGE',color:'#ead4a1',duration:10},{id:'magnet',nick:'MAGNET',color:'#8bcedd',duration:0},{id:'surge',nick:'REACTOR SURGE',color:'#b1badd',duration:6}];GAME.compoundDraft.weaponVariants=16;GAME.compoundDraft.legendaries=12;GAME.compoundDraft.hybrids=4;GAME.automation={damage:.25,NAM:{radius:.55,reach:.5},SWP:{geometry:.6},DRN:{reach:.7},CLR:{reach:.65,arc:.7}};GAME.progression.firstLegendary=240;GAME.progression.firstMythic=480;GAME.upgradeCaps.convergence=6;
 ringLimits.dashRange=780;ringLimits.blastRadius=220;convergenceCards();
 $('start').onclick=start;$('again').onclick=start;
 const acquire=acquireWeapon;acquireWeapon=function(k){const ok=acquire(k);if(ok){p.castSweep=p.castNam=p.autoSweep=p.autoDrone=false;if(p.automation){p.autoTimers[k]=0;}openingDraftPending=false;}return ok;};
 
 ringDrawOffer=drawOffer=convergenceDraw;
 
 
 const rarity=ringRarity;ringRarity=rollRarity=function(){return RARITIES[Math.min(3,RARITIES.indexOf(rarity()))];};
 timeScale=()=>chronoActive()?GAME.shared.chrono.scale:1;
 
 
 
 
 
 siegeNamVolley=castConvergenceNAM;
 updateMoonCasts=function(dt){updateConvergenceSweeps(dt);updateConvergenceAutos(dt);};
 
 
 ringManualCast=function(k){if(ringRank('command5')){for(const other of convergenceAutos)if(other!==k&&p.autoTimers)p.autoTimers[other]=Math.max(0,p.autoTimers[other]-1);if(k!=='SWP')p.priorityTimer=Math.max(0,(p.priorityTimer||0)-1);}};
 
 
 
 installConvergenceEnemies();installConvergenceArt();
}

function maybeConvergencePowerup(e){
 if(roundElapsed()<nextPowerupDropAt||powerups.length>=4||e.captured)return false;
 const q=powerupPool.pop()||{};Object.assign(q,{x:e.nabOriginX??e.x,y:e.nabOriginY??e.y,type:Math.floor(Math.random()*4),life:40});powerups.push(q);
 nextPowerupDropAt=roundElapsed()+(roundElapsed()<180?48:34)+Math.random()*24;return true;
}
function collectConvergencePowerup(type){
 const def=GAME.powerups[type];if(!def)return;
 if(def.id==='mending')p.mendingUntil=convergenceClock+8;
 if(def.id==='overcharge')p.overUntil=convergenceClock+10;
 if(def.id==='magnet'){for(const g of gems){g.attract=true;g.flySpeed=Math.max(620,p.speed*1.8+200);unlinkRelicLoot(g);}p.vacuum=1;}
 if(def.id==='surge')p.surgeUntil=convergenceClock+6;
 pickupNotice=def.nick+' / '+({mending:'3% VIT PER SECOND',overcharge:'DAMAGE ×2',magnet:'ALL FRAGMENTS CONVERGE',surge:'MANUAL RECHARGE ×2'})[def.id];pickupNoticeUntil=elapsed+2.5;playWeaponSound('pickup');
}
function updateConvergencePickups(dt){
 const real=dt/timeScale();p.over=Math.max(0,(p.overUntil||-1)-convergenceClock);
 if(convergenceClock<p.mendingUntil)p.hp=Math.min(p.max,p.hp+p.max*.03*real);
 if(convergenceClock<p.surgeUntil){p.dash=Math.max(0,p.dash-dt);p.nabCd=Math.max(0,p.nabCd-liveCooldownDt(dt));p.drnCd=Math.max(0,p.drnCd-liveCooldownDt(dt));p.pathCd=Math.max(0,p.pathCd-liveCooldownDt(dt));laserEnergy=Math.min(swpCapacity(),laserEnergy+dt*100/p.sweepCooldown);}
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterConvergence(){if(state!=='play')return;Object.assign(p,{automation:{},autoTimers:{SWP:0,NAM:0,DRN:0,CLR:0},legendRanks:{},mythics:{},firstWeapon:'',firstWeaponLevel:0,autoGuaranteeResolved:false,slcShadows:0,mobilitySlow:0,mobilityRadius:0,castSweep:false,castNam:false,autoSweep:false,autoDrone:false,blkMythic:false,swpPriority:false,priorityTimer:.5,mendingUntil:-1,surgeUntil:-1,drnLastX:0,drnLastY:0,drnLastRadius:0,vectorRailCharge:false});rifleEchoes.length=castJobs.length=primeUnits.length=formations.length=artilleryShells.length=0;convergenceClock=formationClock=0;shieldFieldClock=primeClock=0;shieldFieldGrid.clear();nextCommanderAt=70;openingDraftPending=false;sweepAim.ready=false;drnAim=false;nextPowerupDropAt=48;}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterConvergence(){initConvergenceUI();}

/* updatePressure() steps from this module (formerly a wrapper layer); called in order by updatePressure(). */
function updatePressureAfterConvergence(dt){if(state!=='play'||drop>0)return;const real=dt/timeScale();updateRifleEchoes(real);updateCastJobs(dt);updateConvergenceWorld(dt);updateConvergencePickups(dt);}

/* cancelAim() steps from this module (formerly a wrapper layer); called in order by cancelAim(). */
function cancelAimAfterConvergence(){drnAim=false;}
