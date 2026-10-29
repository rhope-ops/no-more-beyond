/* v29 / Convergence. Explicit cast provenance, finite drafts and formation counters. */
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
function autoEnabled(k){return !!p?.automation?.[k];}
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
function convergenceEligible(){return RING_CARDS.filter(u=>{
 if(runBans.has(u.key)||u.once&&runTaken.has(u.key))return false;
 if(u.unlock)return !hasWeapon(u.weapon);
 if(u.weapon&&!hasWeapon(u.weapon))return false;
 if(u.legendary&&roundElapsed()<CONVERGENCE.legendAt)return false;if(u.automation)return !autoEnabled(u.weapon);
 if(u.priority)return autoEnabled('SWP')&&!p.swpPriority;
 if(u.weaponLegend)return roundElapsed()>=CONVERGENCE.legendAt&&legendRank(u.id)<u.maxRanks;
 if(u.mythic)return roundElapsed()>=CONVERGENCE.mythicAt&&legendaryCount(u.weapon)>=2;
 if(u.hybrid)return roundElapsed()>=(ringRank('draft5')?420:480)&&u.weapons.every(k=>legendaryCount(k)>=1);
 if(u.family==='overflow')return !!p.masteredFamily;
 if(u.family)return (p.familyRanks[u.key]||0)<(u.family==='convergence'?6:siegeRankLimit(u));
 return true;
 });}
function convergenceWeight(u){if(u.unlock)return 1;if(u.automation)return 1.1;if(u.mythic)return .25;if(u.hybrid)return .4;if(u.weaponLegend)return .9*Math.min(3,1+weaponInvestment(u.weapon)*.2);return u.weapon?Math.min(3,1+weaponInvestment(u.weapon)*(ringRank('draft4')?.35:.2)):1.15;}
function convergenceDraw(excluded=new Set(),kind='any'){
 let pool=convergenceEligible().filter(u=>!excluded.has(u.key));
 if(kind==='shared')pool=pool.filter(u=>u.family&&!u.weapon);if(kind==='invested')pool=pool.filter(u=>u.family&&u.weapon&&weaponInvestment(u.weapon)>0);
 pool=pool.filter(u=>u.mythic?Math.random()<.018*(p.luck||1):u.hybrid?Math.random()<.05*(p.luck||1):u.legendary?Math.random()<.10*(p.luck||1):true);
 return pool.length?ringOffer(weightedRingChoice(pool)):null;
}
function buildConvergenceOffers(){
 const list=[],excluded=new Set(),available=convergenceEligible();
 const add=u=>{if(u&&!excluded.has(u.key)){list.push(ringOffer(u));excluded.add(u.key);}};
 if(!p.loadoutChosen){const pool=available.filter(u=>u.unlock);while(pool.length&&list.length<Math.max(p.cardChoices,ringRank('command1')?4:3)){const i=Math.floor(Math.random()*pool.length);add(pool.splice(i,1)[0]);}}
 else{
  const guaranteed=p.firstWeapon&&level-pendingUpgrades===p.firstWeaponLevel+1&&!p.autoGuaranteeResolved&&!runBans.has('auto_'+p.firstWeapon)&&!autoEnabled(p.firstWeapon);if(guaranteed)add(available.find(u=>u.id==='auto_'+p.firstWeapon));
  // Protected opportunities are paced by active time, never by inflated kill counts.
  const mythics=available.filter(u=>u.mythic),hybrids=available.filter(u=>u.hybrid),legends=available.filter(u=>u.weaponLegend);
  if(mythics.length&&roundElapsed()>=(ringRank('draft6')?480:540)&&level-(p.lastMythicOffer||-100)>=7){add(weightedRingChoice(mythics));}
  else if(hybrids.length&&roundElapsed()>=510&&level-(p.lastHybridOffer||-100)>=8)add(weightedRingChoice(hybrids));
  else if(legends.length&&level-(p.lastLegendOffer||-100)>=4)add(weightedRingChoice(legends));
  for(const kind of ['invested','shared','any','any','any','any']){if(list.length>=p.cardChoices)break;const u=convergenceDraw(excluded,kind)||convergenceDraw(excluded);if(u){list.push(u);excluded.add(u.key);}}
 }
 currentOffers=list;renderOffers();
}
function takeConvergenceOffer(u){
 if(!u||runBans.has(u.key)||u.once&&runTaken.has(u.key))return false;
 if(u.weaponLegend){if(legendRank(u.id)>=u.maxRanks)return false;p.legendRanks[u.id]=legendRank(u.id)+1;if(u.id==='shortDivision')p.pierce=Math.min(3,p.pierce+1);if(u.id==='longGoodbye')p.dashRange=Math.min(780,p.dashRange*1.4);if(u.id==='scorchedMeridian'){p.sweepFire=Math.max(48,p.sweepFire);p.fireDuration=Math.max(6,p.fireDuration);}if(u.id==='burningHalo'){p.drnFire=Math.max(35,p.drnFire);p.drnFireDuration=4;}}
 else if(u.automation){p.automation[u.weapon]=true;p.autoTimers[u.weapon]=.45;}
 else if(u.priority){p.swpPriority=true;p.priorityTimer=.5;}
 else if(u.mythic){p.mythics[u.weapon]=true;p.mythicCount++;if(u.weapon==='BLK'){p.blkMythic=true;p.damage*=1.5;}if(u.weapon==='SLC'){p.slcShadows=12;p.slicePower*=2;}if(u.weapon==='SWP'){p.swpMythic=true;p.swpAutoPower*=2;}if(u.weapon==='NAM'){p.namMythic=true;p.nabDamage*=2;p.nabPerUnit*=2;}if(u.weapon==='DRN'){p.drnMythic=true;p.drnCount=Math.min(24,p.drnCount*3);p.drnAutoLinks=Math.min(24,p.drnAutoLinks*3);p.drnDamage*=2;}if(u.weapon==='CLR'){p.clrMythic=true;p.pathDamage*=2;}}
 else if(u.hybrid)p[u.id]=true;
 else if(u.unlock){const first=!p.firstWeapon;acquireWeapon(u.weapon);if(first){p.firstWeapon=u.weapon;p.firstWeaponLevel=level-pendingUpgrades;p.autoGuaranteeResolved=false;}}
 else if(u.family){const limit=u.family==='convergence'?6:siegeRankLimit(u);if(u.family!=='overflow'&&(p.familyRanks[u.key]||0)>=limit)return false;compoundTo(p,u,u.tier);p.familyRanks[u.key]=(p.familyRanks[u.key]||0)+1;if(p.familyRanks[u.key]>=limit)p.masteredFamily=true;}
 else if(u.apply)u.apply();
 if(u.once)runTaken.add(u.key);
 runMutations.push({upgrade:u.name,rarity:u.tier.name});
 if(p.firstWeapon&&level-pendingUpgrades>p.firstWeaponLevel)p.autoGuaranteeResolved=true;
 for(const offer of currentOffers){if(offer.mythic)p.lastMythicOffer=level;if(offer.hybrid)p.lastHybridOffer=level;if(offer.weaponLegend)p.lastLegendOffer=level;}
 normalizeSiegeBuild(p);if(p.mythics.SLC)p.slcShadows=12;updateBank();return true;
}
function updateCastJobs(dt){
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
function convergenceSweepTarget(x,y){
 const dx=x-sweepAim.screenX,dy=y-sweepAim.screenY;
 if(Math.hypot(dx,dy)>=4){const wx=dy+dx/1.732,wy=dy-dx/1.732,d=Math.hypot(wx,wy)||1;sweepAim.ux=wx/d;sweepAim.uy=wy/d;sweepAim.ready=true;}
 if(!sweepAim.ready)return{x:drag.x,y:drag.y};
 const reach=p.sweepRange*overScale()*weaponReach();return ringExitPoint(drag.x,drag.y,drag.x+sweepAim.ux*reach,drag.y+sweepAim.uy*reach);
}
function queueConvergenceSweep(a,b,auto=false,power=1,refract=true){
 if(auto&&sweepEchoes.filter(s=>s.auto).length>=16)return false;if(sweepEchoes.length>=CONVERGENCE.sweepLimit){const victim=auto?-1:sweepEchoes.findIndex(s=>s.auto);if(victim<0)return false;sweepEchoes.splice(victim,1);}
 const aa=ringClampPoint({x:a.x,y:a.y},4),bb=ringExitPoint(aa.x,aa.y,b.x,b.y),s={a:aa,b:bb,t:0,last:0,width:p.sweepWidth*(auto?CONVERGENCE.swpGeometry:1),damage:sweepDamage()*castFactor(auto)*power,auto,fire:p.sweepFire*castFactor(auto),refract};sweepEchoes.push(s);return true;
}
function convergenceSweepVolley(manual=false){
 if(!hasWeapon('SWP')||manual&&laserEnergy<100)return 0;
 const count=Math.max(1,Math.min(12,p.swpCasts||1)),a=drag,end=sweeperTarget(mouse.x,mouse.y);let fired=0;
 if(manual){const dx=end.x-a.x,dy=end.y-a.y,d=Math.hypot(dx,dy)||1;if(d<18)return 0;
  for(let i=0;i<count;i++){const offset=(i-(count-1)/2)*p.sweepWidth*1.8;if(queueConvergenceSweep({x:a.x-dy/d*offset,y:a.y+dx/d*offset},{x:end.x-dy/d*offset,y:end.y+dx/d*offset},false))fired++;}
  if(p.swpMythic)for(const turn of [-.13,.13]){const mx=(a.x+end.x)/2,my=(a.y+end.y)/2,c=Math.cos(turn),s=Math.sin(turn),hx=dx*.5,hy=dy*.5;scheduleCast({type:'sweep',a:{x:mx-hx*c+hy*s,y:my-hx*s-hy*c},b:{x:mx+hx*c-hy*s,y:my+hx*s+hy*c},auto:false,delay:turn<0?.16:.32,power:1});}
  if(ringRank('vector4'))scheduleCast({type:'sweep',a:{x:(a.x+end.x)/2-dy*.5,y:(a.y+end.y)/2+dx*.5},b:{x:(a.x+end.x)/2+dy*.5,y:(a.y+end.y)/2-dx*.5},auto:false,delay:.1,power:.7});
  laserEnergy=0;ringManualCast('SWP');
 }else{
  randomSweepTargets.length=0;let seen=0;for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||!autoVisible(e))continue;seen++;if(randomSweepTargets.length<count)randomSweepTargets.push(e);else{const slot=Math.floor(Math.random()*seen);if(slot<count)randomSweepTargets[slot]=e;}}
  for(const e of randomSweepTargets){const r=p.sweepRange*CONVERGENCE.swpGeometry/2,angle=Math.random()*Math.PI*2,dx=Math.cos(angle)*r,dy=Math.sin(angle)*r;if(queueConvergenceSweep({x:e.x-dx,y:e.y-dy},{x:e.x+dx,y:e.y+dy},true)){fired++;if(p.swpMythic)for(const turn of [-.13,.13]){const c=Math.cos(turn),s=Math.sin(turn);scheduleCast({type:'sweep',a:{x:e.x-dx*c+dy*s,y:e.y-dx*s-dy*c},b:{x:e.x+dx*c-dy*s,y:e.y+dx*s+dy*c},auto:true,delay:turn<0?.23:.46,power:1});}}}randomSweepTargets.length=0;
 }
 if(fired){playWeaponSound('sweep');shake=Math.max(shake,manual?16:3);}return fired;
}
function updateConvergenceSweeps(dt){
 for(let i=sweepEchoes.length-1;i>=0;i--){const s=sweepEchoes[i];s.last=s.t;s.t+=dt/.12;
  if(s.last===0){hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,s.width,s.damage??sweepDamage(), 'sweep');if(s.fire>0)withCast({auto:s.auto},()=>addFire(s.a,s.b,s.width,p.fireDuration,s.fire));
   if(s.refract&&legendRank('refraction')){let picked=0;for(const e of shieldEnemies){if(e.shieldMax<=0||segmentDistSq(e.x,e.y,s.a.x,s.a.y,s.b.x,s.b.y)>(s.width+e.r)**2)continue;for(const target of selectConvergenceTargets('hp',3,p.sweepRange*(s.auto?.6:1),e.x,e.y).filter(t=>t!==e).slice(0,2))scheduleCast({type:'sweep',a:{x:e.x,y:e.y},b:{x:target.x,y:target.y},auto:s.auto,delay:.12+.1*picked++,power:.65});break;}}
   if(p.orbitalCage&&droneLife>0&&segmentDistSq(p.x,p.y,s.a.x,s.a.y,s.b.x,s.b.y)<wallRadius()**2)for(let j=0;j<2;j++)scheduleCast({type:'circle',x:p.x,y:p.y,radius:wallRadius()*(1.4+j*.45)*(s.auto?.7:1),damage:p.drnDamage*combatScale()*4*castFactor(s.auto),source:'drn',delay:.12+j*.18});
   if(p.tidalShear&&!s.auto)for(const n of namCores)if(n.stage==='vortex'&&segmentDistSq(n.b.x,n.b.y,s.a.x,s.a.y,s.b.x,s.b.y)<n.radius*n.radius){const old=nab;nab=n;const mass=n.damage+Math.pow(n.captured,p.massExponent)*8*n.perUnit;hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,s.width*1.6,mass,'nab');detonateNab();nab=namCores.includes(old)?old:namCores[0]||null;break;}
  }
  if(s.t>1.45)sweepEchoes.splice(i,1);
 }
}
function selectConvergenceTargets(kind,count,range,x=p.x,y=p.y){
 convergenceTargets.length=0;let ranged=false;const r2=range*range;
 if(kind==='ranged')for(const e of enemies)if(e.hp>0&&!e.captured&&e.emerge<=0&&(e.type===4||e.type>=6)&&(e.x-x)**2+(e.y-y)**2<=r2){ranged=true;break;}
 for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||ranged&&e.type!==4&&e.type<6)continue;const d2=(e.x-x)**2+(e.y-y)**2;if(d2>r2||kind==='hp'&&!autoVisible(e))continue;const score=kind==='hp'?e.hp:(kind==='ranged'&&!ranged&&ringRank('reson3')&&e.auraMask?1e12:0)-d2;let at=0;while(at<convergenceTargets.length){const q=convergenceTargets[at],other=kind==='hp'?q.hp:(kind==='ranged'&&!ranged&&ringRank('reson3')&&q.auraMask?1e12:0)-((q.x-x)**2+(q.y-y)**2);if(score>other)break;at++;}if(at>=count)continue;convergenceTargets.splice(at,0,e);if(convergenceTargets.length>count)convergenceTargets.pop();}
 return convergenceTargets;
}
function castConvergenceNAM(manual=false){
 if(!hasWeapon('NAM')||manual&&p.nabCd>0)return 0;const count=Math.min(12,p.namCasts||1),base=manual?nabTarget():null,range=p.nabRange*(manual?1:CONVERGENCE.namReach);let fired=0;const targets=[];
 for(let i=0;i<count&&namCores.length<SIEGE.coreLimit;i++){
  let q;if(manual){const angle=i*2.399,r=i?Math.min(p.nabRadius*.9,Math.sqrt(i)*p.nabRadius*.45):0;q={x:base.x+Math.cos(angle)*r,y:base.y+Math.sin(angle)*r};}
  else{const prior=p.nabRange;p.nabRange=range;q=denseNamTarget(0);p.nabRange=prior;}
  targets.push(q);const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d>range){q.x=p.x+dx/d*range;q.y=p.y+dy/d*range;}if(spawnConvergenceNAM(q,!manual))fired++;
 }
 if(fired){if(manual){p.nabCd=p.nabCooldown;p.accretionCharge=0;ringManualCast('NAM');}playWeaponSound('nabThrow');}return fired;
}
function spawnConvergenceNAM(end,auto=!!castContext?.auto,mass=0,cycle=0){
 if(namCores.length>=SIEGE.coreLimit||namCores.filter(n=>!!n.auto===auto).length>=16)return false;const boost=1+(p.accretionCharge||0),factor=castFactor(auto),radius=p.nabRadius*(auto?CONVERGENCE.namRadius:1),n={stage:'flight',a:{x:p.x,y:p.y},b:ringClampPoint({x:end.x,y:end.y},4),t:0,radius,baseRadius:radius,auto,damage:p.nabDamage*combatScale()*boost*factor,perUnit:p.nabPerUnit*combatScale()*boost*factor,captured:mass,cycle,firstUnit:null,linkedCapture:true,id:++nabCastId};namCores.push(n);nab=namCores[0];return true;
}
function detonateConvergenceNAM(){
 const n=nab;if(!n)return;captureNab();const damage=n.damage+Math.pow(n.captured,p.massExponent||.5)*8*n.perUnit;
 damageSpireCircle(n.b.x,n.b.y,n.radius,damage,'nab');
 // Captured, unprotected guaranteed kills need one accounting update, not a full
 // defense/weapon dispatch per probe. Survivors and defended targets use normal damage.
 const batchKills=!auraSources.length&&!shieldEnemies.length,critChance=Math.min(1,p.NAMCrit||0),random=Math.random;let batchDamage=0;
 for(let e=n.firstUnit;e;){const next=e.nabNext;e.nabNext=null;if(e.hp>0&&e.captured&&e.nabOwner===n.id){e.captured=false;e.nabOwner=0;if(batchKills&&damage>=e.hp){batchDamage+=e.hp;e.hp=0;if(critChance>0&&random()<critChance){p.resonance=Math.min(20,(p.resonance||0)+1);p.resonanceUntil=time+2;}}else damageEnemy(e,damage,'nab',n.b.x,n.b.y);e.lastHit='nab';e.hit=.15;if(e.hp>0){const dx=e.nabDirX,dy=e.nabDirY;e.x=n.b.x+dx*24;e.y=n.b.y+dy*24;e.knockX=dx*540;e.knockY=dy*540;e.knockTime=.65;markGridDirty(e);}}e=next;}
 damagePending+=batchDamage;weaponTotals[3]+=batchDamage;
 for(const e of ringList(n.b.x,n.b.y,n.radius+44)){if(e.emerge>0||(e.x-n.b.x)**2+(e.y-n.b.y)**2>(n.radius+e.r)**2)continue;damageEnemy(e,damage,'nab',n.b.x,n.b.y);e.lastHit='nab';if(e.hp>0&&e.bossKind<0){const dx=e.x-n.b.x,dy=e.y-n.b.y,d=Math.hypot(dx,dy)||1;e.knockX=dx/d*420;e.knockY=dy/d*420;e.knockTime=.5;}}
 const fx={x:n.b.x,y:n.b.y,radius:n.radius,life:.6};if(namBursts.length>=8)namBursts.shift();namBursts.push(fx);nabFx=fx;
 const i=namCores.indexOf(n);if(i>=0)namCores.splice(i,1);nab=namCores[0]||null;liveVortices=namCores.filter(q=>q.stage==='vortex').length;ringCoreCount=-1;
 if(p.namMythic&&(n.cycle||0)<2)scheduleCast({type:'namRepeat',x:n.b.x,y:n.b.y,radius:n.radius*1.12,auto:n.auto,damage:n.damage,perUnit:n.perUnit,mass:n.captured,cycle:(n.cycle||0)+1,delay:.2});
 if(ringRank('thermal6'))withCast(n,()=>{const oldSource=damageSource;damageSource='nab';for(let i=0;i<3;i++){const a=i*Math.PI*2/3;addFire(n.b,{x:n.b.x+Math.cos(a)*n.radius,y:n.b.y+Math.sin(a)*n.radius},22*(n.auto?.55:1),4,40*castFactor(n.auto));}damageSource=oldSource;});
 shake=Math.max(shake,n.auto?5:22);playWeaponSound('nabBoom');
}
function repeatConvergenceNAM(j){if(namCores.length>=SIEGE.coreLimit||namCores.filter(n=>!!n.auto===j.auto).length>=16)return;const n={stage:'vortex',a:{x:j.x,y:j.y},b:{x:j.x,y:j.y},t:1.45,radius:Math.min(j.radius,p.nabRadius*(j.auto?.55:1)*1.5),baseRadius:j.radius,auto:j.auto,damage:j.damage,perUnit:j.perUnit,captured:j.mass,cycle:j.cycle,firstUnit:null,linkedCapture:true,id:++nabCastId};namCores.push(n);const old=nab;nab=n;captureNab();nab=old||n;ringCoreCount=-1;}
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
function convergenceHunter(){
 if(!hasWeapon('DRN'))return false;const range=p.drnRange*1.7*CONVERGENCE.drnReach,targets=selectConvergenceTargets('ranged',Math.min(24,p.drnAutoLinks||1),range);if(!targets.length)return false;
 ringHunterRays.length=0;const half=Math.min(12,p.drnSpread||0)*Math.PI/180*.7,damage=p.drnDamage*5*combatScale()*castFactor(true);
 for(const e of targets){const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1,len=Math.min(range,d+25),ux=dx/d,uy=dy/d;ringHunterRays.push({x:p.x,y:p.y,bx:p.x+ux*len,by:p.y+uy*len,half});}
 // One bounded collision traversal for the complete sniper volley.
 for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0)continue;const dx=e.x-p.x,dy=e.y-p.y;let hits=0;for(const r of ringHunterRays){const x=r.bx-r.x,y=r.by-r.y,len=Math.hypot(x,y),dot=(dx*x+dy*y)/len,cross=Math.abs(dx*y-dy*x)/len;if(dot>=0&&dot<=len&&cross<=1.25+e.r+dot*Math.tan(half))hits++;}if(hits){damageEnemy(e,damage*hits,'drn',p.x,p.y);e.lastHit='drn';e.hit=.1;}}
 for(const r of ringHunterRays){damageSpireSegment(r.x,r.y,r.bx,r.by,2,damage,'drn');if(p.drnFire>0)withCast({auto:true},()=>{damageSource='drn';addFire({x:r.x,y:r.y},{x:r.bx,y:r.by},2,p.drnFireDuration,p.drnFire*castFactor(true));damageSource='block';});}
 drnAutoFx=.3;playWeaponSound('drnBeam');return true;
}
function convergencePrioritySweep(){const targets=selectConvergenceTargets('hp',Math.min(12,p.swpAutoLinks||4),RING.radius*2);if(!targets.length)return false;const amount=sweepDamage()*castFactor(true)/targets.length;swpAutoCount=targets.length;for(let i=0;i<targets.length;i++){const e=targets[i];swpAutoPoints[i*2]=e.x;swpAutoPoints[i*2+1]=e.y;damageEnemy(e,amount,'sweep');e.lastHit='sweep';if(p.sweepFire>0)withCast({auto:true},()=>addFire(e,e,p.sweepWidth*.6,p.fireDuration,p.sweepFire*castFactor(true)));}swpAutoFx=.28;return true;}
function updateConvergenceAutos(dt){
 let used=automaticBurstUsed;for(const k of convergenceAutos){if(!autoEnabled(k))continue;p.autoTimers[k]-=dt;if(p.autoTimers[k]>0||used)continue;let ok=false;
  if(k==='NAM')ok=castConvergenceNAM(false)>0;
  if(k==='SWP')ok=convergenceSweepVolley(false)>0;
  if(k==='DRN')ok=convergenceHunter();
  if(k==='CLR'){const target=selectConvergenceTargets('hp',1,p.pathRange*.65)[0];if(target){const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)||1;ok=fireConvergenceCLR(1,true,{x:dx/d,y:dy/d});}}
  p.autoTimers[k]=ok?(k==='DRN'?Math.max(.65,p.drnCooldown*.18):p[ringTempo[k]]):.25;if(ok)used=true;
 }
 if(autoEnabled('SWP')&&p.swpPriority){p.priorityTimer-=dt;if(p.priorityTimer<=0&&!used){const ok=convergencePrioritySweep();p.priorityTimer=ok?p.sweepCooldown*1.6:.3;if(ok)used=true;}}
 automaticBurstUsed=used;
}
function updateConvergenceDrone(dt){
 p.drnCd=Math.max(0,p.drnCd-liveCooldownDt(dt));if(droneLife<=0)return;const active=Math.min(dt,droneLife);droneLife=Math.max(0,droneLife-dt);droneAge+=active;droneAngle=(droneAngle+active*1.8)%(Math.PI*2);droneTick+=active;droneFireTick+=active;
 if(droneTick>=.1){const step=Math.min(.15,droneTick);droneTick%=.1;const r=wallRadius(),motion=Math.min(45,Math.hypot(p.x-(p.drnLastX??p.x),p.y-(p.drnLastY??p.y))+Math.abs(r-(p.drnLastRadius||0))),width=p.drnWidth+4+motion,damage=p.drnDamage*combatScale()*step*5*(1+.22*((p.drnCount||1)-1))*castFactor(false)*(ringRank('bastion6')&&p.memoryMovingTime>=1.5?2:1),rings=p.drnMythic?3:1;
  for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0)continue;const d=Math.hypot(e.x-p.x,e.y-p.y);let hits=0;for(let j=0;j<rings;j++)if(Math.abs(d-r*(1+j*.32))<=width+e.r)hits++;if(hits){damageEnemy(e,damage*hits,'drn',p.x,p.y);e.lastHit='drn';e.hit=.08;}}
  for(const h of hives.values())if(Math.abs(Math.hypot(h.r.x-p.x,h.r.y-p.y)-r)<width+h.r.r)hurtSpire(h,damage,'drn');
  if(legendRank('diffraction')){let returned=0;for(let i=hostile.length-1;i>=0;i--){const b=hostile[i],d=Math.hypot(b.x-p.x,b.y-p.y);if(Math.abs(d-r)>width+12)continue;recycle(hostile,i);if(returned++<4){const dx=b.vx,dy=b.vy,v=Math.hypot(dx,dy)||1;hitSegment(p.x,p.y,p.x-dx/v*p.drnRange,p.y-dy/v*p.drnRange,2,damage*3,'drn');}}}
  p.drnLastX=p.x;p.drnLastY=p.y;p.drnLastRadius=r;playWeaponSound('drnBeam');
 }
 if(p.drnFire>0&&droneFireTick>=.5){droneFireTick%=.5;damageSource='drn';for(let i=0;i<Math.min(6,p.drnCount);i++){const a=droneAngle+i*Math.PI*2/Math.min(6,p.drnCount),r=wallRadius();addFire({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r},{x:p.x+Math.cos(a+.45)*r,y:p.y+Math.sin(a+.45)*r},p.drnWidth,p.drnFireDuration,p.drnFire*castFactor(false));}damageSource='block';}
}
function fireConvergenceRifle(){
 const m=siegeMuzzle(),rail=p.vectorRailCharge?2.5:1,start=bullets.length;emitRingBullets(m.x,m.y,p.count,aim,Math.min(.5,.055*Math.max(0,p.count-1)),rail*(p.over>0?2:1));
 for(let i=start;i<bullets.length;i++){bullets[i].pierce=p.pierce+(rail>1?2:0);bullets[i].echo=false;}
 p.vectorRailCharge=false;p.rifleFlash=.045;
 if(p.blkMythic&&rifleEchoes.length<CONVERGENCE.echoLimit)rifleEchoes.push({due:convergenceClock+.35,angle:aim,count:p.count,spread:Math.min(.5,.055*Math.max(0,p.count-1)),damage:p.damage*combatScale()*rail*(p.over>0?2:1),pierce:p.pierce,width:p.blkWidth});
}
function updateRifleEchoes(real){
 convergenceClock+=real;for(let i=0;i<rifleEchoes.length;){const e=rifleEchoes[i];if(e.due>convergenceClock){i++;continue;}rifleEchoes.splice(i,1);const x=p.x-Math.sin(e.angle)*13,y=p.y+Math.cos(e.angle)*13,start=bullets.length;emitRingBullets(x,y,e.count,e.angle,e.spread,1);for(let j=start;j<bullets.length;j++){const b=bullets[j];b.damage=e.damage;b.pierce=e.pierce;b.echo=true;}p.echoAim=e.angle;p.echoFlash=.07;}
 p.echoFlash=Math.max(0,(p.echoFlash||0)-real);
}
function installConvergence(){
 GAME.version=29;SIEGE.coreLimit=32;GAME.shared.limits.powerups=4;GAME.powerups=[{id:'mending',nick:'MENDING',color:'#a8d8bd',duration:8},{id:'overcharge',nick:'OVERCHARGE',color:'#ead4a1',duration:10},{id:'magnet',nick:'MAGNET',color:'#8bcedd',duration:0},{id:'surge',nick:'REACTOR SURGE',color:'#b1badd',duration:6}];GAME.compoundDraft.weaponVariants=16;GAME.compoundDraft.legendaries=12;GAME.compoundDraft.hybrids=4;GAME.automation={damage:.25,NAM:{radius:.55,reach:.5},SWP:{geometry:.6},DRN:{reach:.7},CLR:{reach:.65,arc:.7}};GAME.progression.firstLegendary=240;GAME.progression.firstMythic=480;GAME.upgradeCaps.convergence=6;
 ringLimits.dashRange=780;ringLimits.blastRadius=220;convergenceCards();weaponInvestment=function(k){let n=(p.familyRanks[k+'_convergence']||0);for(const f of ['force','multi','precision'])n+=p.familyRanks[k+'_'+f]||0;for(const d of LEGEND_DEFS)if(d[0]===k)n+=legendRank(d[1]);return n+(autoEnabled(k)?1:0);};
 const startBase=start;start=function(){startBase();if(state!=='play')return;Object.assign(p,{automation:{},autoTimers:{SWP:0,NAM:0,DRN:0,CLR:0},legendRanks:{},mythics:{},firstWeapon:'',firstWeaponLevel:0,autoGuaranteeResolved:false,slcShadows:0,mobilitySlow:0,mobilityRadius:0,castSweep:false,castNam:false,autoSweep:false,autoDrone:false,blkMythic:false,swpPriority:false,priorityTimer:.5,mendingUntil:-1,surgeUntil:-1,drnLastX:0,drnLastY:0,drnLastRadius:0,vectorRailCharge:false});rifleEchoes.length=castJobs.length=primeUnits.length=formations.length=artilleryShells.length=0;convergenceClock=formationClock=0;shieldFieldClock=primeClock=0;shieldFieldGrid.clear();nextCommanderAt=70;openingDraftPending=false;sweepAim.ready=false;drnAim=false;nextPowerupDropAt=48;};$('start').onclick=start;$('again').onclick=start;
 const acquire=acquireWeapon;acquireWeapon=function(k){const ok=acquire(k);if(ok){p.castSweep=p.castNam=p.autoSweep=p.autoDrone=false;if(p.automation){p.autoTimers[k]=0;}openingDraftPending=false;}return ok;};
 const compound=compoundTo;compoundTo=function(s,u,t){const oldPierce=s.pierce;if(u.family==='convergence'){const m=t.power;s.dashCooldown=Math.max(.7,s.dashCooldown*Math.pow(.88,m));s.dashRange=Math.min(780,s.dashRange*(1+.1*m));s.slicePower*=1+.3*m;s.blastRadius=Math.min(220,s.blastRadius*(1+.09*m));}else if(u.family==='mobility'){s.baseMoveSpeed*=1+.065*t.power;s.mobilityRadius=s.mobilitySlow=0;}else compound(s,u,t);if(u.weapon==='BLK'&&u.family==='multi')s.pierce=oldPierce;};
 ringEligible=eligibleUpgrades=convergenceEligible;ringOfferWeight=convergenceWeight;ringDrawOffer=drawOffer=convergenceDraw;buildOffers=buildRingOffers=buildConvergenceOffers;takeOffer=takeRingOffer=takeConvergenceOffer;
 const rows=compoundRows;compoundRows=function(u,t){if(u.family==='convergence'){const s={...p};compoundTo(s,u,t);return [['dashCooldown','INTERVAL','s'],['dashRange','REACH',''],['blastRadius','BLAST RADIUS',''],['slicePower','BLAST POWER','×']].map(([key,label,end])=>({key,label,before:p[key].toFixed(key==='slicePower'||key==='dashCooldown'?2:0)+end,after:s[key].toFixed(key==='slicePower'||key==='dashCooldown'?2:0)+end}));}if(u.family==='mobility'){const n={...p};compoundTo(n,u,t);return[{key:'baseMoveSpeed',label:'MOVE SPEED',before:p.baseMoveSpeed.toFixed(0),after:n.baseMoveSpeed.toFixed(0)}];}return rows(u,t);};
 const desc=ringCardDescription;ringCardDescription=function(u){if(u.weaponLegend)return u.description+' RANK '+legendRank(u.id)+' / '+u.maxRanks;if(u.family==='convergence')return u.description+' '+(p.familyRanks[u.key]||0)+' / 6 INTEGRATIONS';return desc(u);};
 const rarity=ringRarity;ringRarity=rollRarity=function(){return RARITIES[Math.min(3,RARITIES.indexOf(rarity()))];};
 const cancel=cancelAim;cancelAim=function(){cancel();drnAim=false;};timeScale=()=>chronoActive()?GAME.shared.chrono.scale:1;
 sweeperTarget=convergenceSweepTarget;
 rightDown=function(e){if(!hasWeapon('SWP')||state!=='play'||drop>0||laserEnergy<100)return;cancelAim();mouse.down=false;laser=true;mouse.x=e.clientX;mouse.y=e.clientY;drag=ringClampPoint(mouseWorld(e.clientX,e.clientY),4);sweepAim.screenX=e.clientX;sweepAim.screenY=e.clientY;sweepAim.ready=false;};
 rightUp=function(e){mouse.x=e.clientX;mouse.y=e.clientY;const held=laser;laser=false;if(held&&state==='play'&&!developerPaused)convergenceSweepVolley(true);};
 deployDrone=function(manual=true){if(!hasWeapon('DRN')||state!=='play'||drop>0||p.drnCd>0)return false;drnAim=false;const active=droneLife>0;droneLife=p.drnDuration;if(!active){droneAge=droneAngle=droneTick=droneFireTick=0;p.drnLastX=p.x;p.drnLastY=p.y;p.drnLastRadius=0;}p.drnCd=p.drnCooldown;ringManualCast('DRN');playWeaponSound('drnLaunch');return true;};
 beginDroneAim=function(){if(state==='play'&&drop<=0&&hasWeapon('DRN')&&p.drnCd<=0){cancelAim();mouse.down=false;drnAim=true;}};
 throwNab=function(){nabAim=false;if(state==='play'&&!developerPaused)return castConvergenceNAM(true);};siegeNamVolley=castConvergenceNAM;spawnNam=spawnConvergenceNAM;detonateNab=detonateConvergenceNAM;fireCLR=fireConvergenceCLR;updateDrone=updateConvergenceDrone;triggerAutoDrone=convergenceHunter;triggerAutoSweep=convergencePrioritySweep;fireRingRifle=fireConvergenceRifle;
 updateMoonCasts=function(dt){updateConvergenceSweeps(dt);updateConvergenceAutos(dt);};
 updateOrbital=function(dt){swpAutoFx=Math.max(0,swpAutoFx-dt);drnAutoFx=Math.max(0,drnAutoFx-dt);if(clrBeam){clrBeam.life-=dt;if(clrBeam.life<=0)clrBeam=null;}if(clrHolding)clrWindup=Math.min(GAME.swarmTuning.clrCharge,clrWindup+dt/timeScale());};
 const slc=releaseSlice;releaseSlice=function(){const ax=p.x,ay=p.y,power=p.slicePower;p.slicePower*=castFactor(false);const ok=slc();p.slicePower=power;if(ok){if(legendRank('longGoodbye'))p.dash*=1-.35*Math.min(1,Math.hypot(p.x-ax,p.y-ay)/p.dashRange);if(legendRank('terminalBloom'))for(let j=0;j<2;j++)scheduleCast({type:'circle',x:p.x,y:p.y,radius:p.blastRadius*(1.35+j*.35),damage:GAME.abilities.slice.blastDamage*p.slicePower*combatScale()*.8*castFactor(false),source:'slice',delay:.16+j*.18});if(p.vectorRail)p.vectorRailCharge=true;}return ok;};
 ringManualCast=function(k){if(ringRank('command5')){for(const other of convergenceAutos)if(other!==k&&p.autoTimers)p.autoTimers[other]=Math.max(0,p.autoTimers[other]-1);if(k!=='SWP')p.priorityTimer=Math.max(0,(p.priorityTimer||0)-1);}};
 const pressure=updatePressure;updatePressure=function(dt){pressure(dt);if(state!=='play'||drop>0)return;const real=dt/timeScale();updateRifleEchoes(real);updateCastJobs(dt);updateConvergenceWorld(dt);updateConvergencePickups(dt);};
 const capture=captureNab;captureNab=function(){capture();const n=nab;if(!n||n.stage!=='vortex')return;if(legendRank('eventHorizon')){const r=Math.min(n.baseRadius*1.45,n.baseRadius*(1+Math.sqrt(n.captured)*.015));if(r>n.radius){n.radius=r;ringCoreCount=-1;}}if(legendRank('tidalLock'))for(let i=hostile.length-1;i>=0;i--){const b=hostile[i];if((b.x-n.b.x)**2+(b.y-n.b.y)**2<=n.radius**2){n.captured+=2;recycle(hostile,i);}}};
 const init=initPressureUI;initPressureUI=function(){init();initConvergenceUI();};
 installConvergenceEnemies();installConvergenceArt();
}
let beginDroneAim=()=>{};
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
 if(convergenceClock<p.surgeUntil){p.dash=Math.max(0,p.dash-dt);p.nabCd=Math.max(0,p.nabCd-liveCooldownDt(dt));p.drnCd=Math.max(0,p.drnCd-liveCooldownDt(dt));p.pathCd=Math.max(0,p.pathCd-liveCooldownDt(dt));laserEnergy=Math.min(100,laserEnergy+dt*100/p.sweepCooldown);}
}
