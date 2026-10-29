/* v28 / Siege. Bounded boss simulation, earned progression and run controls. */
const SIEGE={bossLimit:4,coreLimit:16,shotLimit:1600,breachBatch:32,deathsPerFrame:768,critOverflow:.1};
const siegeBosses=[],siegeBreachBands=new Float64Array(8),siegeNamTargets=[];
const siegeLootNear=new Array(4096),siegeLootNearKeys=new Int32Array(4096);
let levelQueueActive=false,bindingUpgrade=false,settingsReturn='menu',siegeBossIndex=0;
let siegeXpIssued=0,siegeKillsAt=0,siegeKillRate=2,siegePressureClock=0,siegeBreachClock=0,siegeBossKills=0,siegeBreachBirths=0;
const siegeLevelCurve=[[0,1],[60,4],[180,10],[360,19],[540,29],[720,39],[900,50]];
function upgradeKeyLabel(){return (meta.settings.upgradeKey||'KeyC').replace(/^Key/,'').replace(/^Digit/,'');}
function captureUpgradeBinding(e){
 if(!bindingUpgrade)return false;e.preventDefault();if(e.repeat)return true;
 if(e.code==='Escape'){bindingUpgrade=false;$('setting-upgrade-key').textContent=upgradeKeyLabel();return true;}
 if(!/^(Key[A-Z]|F[12456789]|F1[012])$/.test(e.code)||['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyR'].includes(e.code)){$('setting-upgrade-key').textContent='CHOOSE AN UNUSED LETTER';return true;}
 meta.settings.upgradeKey=e.code;bindingUpgrade=false;saveMeta();$('setting-upgrade-key').textContent=upgradeKeyLabel();updateBank();updateSiegeControlCopy();return true;
}
function updateSiegeControlCopy(){
 const k=upgradeKeyLabel();$('foot').children[0]&&($('foot').children[0].textContent='WASD MOVE · LMB BLK · RMB POINT SWP · SPACE SLC · Q NAM · DOUBLE LMB + HOLD CLR · R DRN · '+k+' UPGRADES · TAB DAMAGE · ` DEV PAUSE · ESC SETTINGS');
 $('upgrade-bank').setAttribute('aria-label','Press '+k+' to choose all '+pendingUpgrades+' banked upgrades');
}
function openRunSettings(){settingsReturn=['play','pause'].includes(state)?'pause':'menu';if(settingsReturn==='pause'){state='settings';cancelAim();mouse.down=false;$('paused').classList.add('hidden');}openScreen('settings-screen');$('setting-upgrade-key').textContent=upgradeKeyLabel();$('setting-sound').checked=meta.settings.sound;$('setting-shake').checked=meta.settings.shake;$('setting-flourishes').checked=meta.settings.flourishes;}
function closeRunSettings(){bindingUpgrade=false;$('settings-screen').classList.add('hidden');if(settingsReturn==='pause'){state='pause';$('paused').classList.remove('hidden');}else goHome();sceneDirty=true;}
function skillPath(n){const list=[],seen=new Set();let q=n;while(q&&!seen.has(q.id)){seen.add(q.id);if(q===n||!rank(q.id))list.unshift(q);q=q.requires?SKILLS.find(x=>x.id===q.requires):null;}return list;}
function skillPathCost(n){return skillPath(n).reduce((sum,q)=>sum+skillCost(q),0);}
function buySiegeSkill(id){const n=SKILLS.find(q=>q.id===id);if(!n||state!=='menu'||rank(id)>=n.max)return false;const path=skillPath(n),cost=skillPathCost(n);if(meta.echoes<cost)return false;meta.echoes-=cost;for(const q of path)meta.skills[q.id]=rank(q.id)+1;saveMeta();renderSkills(id);return true;}
function showSiegeSkill(id){const n=SKILLS.find(q=>q.id===id)||SKILLS[0];for(const b of $('skill-wheel').children)if(b.skillId)b.setAttribute('aria-pressed',String(b.skillId===n.id));$('skill-name').textContent=n.name;$('skill-branch').textContent=n.branch.toUpperCase()+' / RANK '+rank(n.id)+' OF '+n.max;$('skill-desc').textContent=n.description;const path=skillPath(n);$('skill-prereq').textContent=path.length>1?'INCLUDES '+path.slice(0,-1).map(q=>q.name).join(' → '):n.requires?'Prerequisites integrated.':'Root / no prerequisite.';const b=$('buy-skill');b.textContent=rank(n.id)>=n.max?'MAXIMUM RANK':'INTEGRATE '+(path.length>1?'PATH':'NODE')+' / '+skillPathCost(n)+' ECHOES';b.disabled=state!=='menu'||rank(n.id)>=n.max||meta.echoes<skillPathCost(n);b.onclick=()=>buySiegeSkill(n.id);}
function resetSiegeSkills(){if(state!=='menu')return false;let refund=0;for(const n of SKILLS)for(let i=0;i<rank(n.id);i++)refund+=(n.cost??3+n.ring*3)+i*2;meta.echoes+=refund;meta.skills={};meta.refundNotice=refund;saveMeta();renderSkills();$('tree-refund').textContent=refund+' ECHOES RETURNED / TREE RESET';return refund;}

function siegeProgressAt(t){for(let i=1;i<siegeLevelCurve.length;i++){const a=siegeLevelCurve[i-1],b=siegeLevelCurve[i];if(t<=b[0]){const u=Math.max(0,(t-a[0])/(b[0]-a[0]));return{level:a[1]+(b[1]-a[1])*u,rate:(b[1]-a[1])/(b[0]-a[0]),kills:Math.max(2,siegeKillRate)};}}return{level:50,rate:11/180,kills:Math.max(2,siegeKillRate)};}
function updateSiegeProgress(dt){
 // Kill-rate telemetry is used only for breach pressure, never for XP rewards.
 siegePressureClock+=dt;if(siegePressureClock>=.5){const rate=(kills-siegeKillsAt)/siegePressureClock;siegeKillRate+=(rate-siegeKillRate)*(1-Math.exp(-siegePressureClock/2));siegeKillsAt=kills;siegePressureClock=0;}
}
function siegeEnemyXP(e){
 const reward=GAME.progression.killReward,t=Math.min(1,roundElapsed()/GAME.round.duration),weight=e.bossKind>=0?12:e.elite?1.8:e.type===2?1.25:1;
 const result=(reward.base+(reward.atEnd-reward.base)*t)*weight*(p.xpBonus||1)*(ringRank('assim4')&&Math.hypot((e.nabOriginX??e.x)-p.x,(e.nabOriginY??e.y)-p.y)>350?1.3:1);
 siegeXpIssued+=result;return result;
}
function siegeRankLimit(u){return GAME.upgradeCaps[u.key]??GAME.upgradeCaps[u.family]??Infinity;}
function siegeEligible(){return ringEligible().filter(u=>!u.family||(p.familyRanks[u.key]||0)<siegeRankLimit(u)).filter(u=>u.family!=='overflow'||p.masteredFamily);}
function normalizeSiegeBuild(s){
 s.count=Math.max(1,Math.min(8,Math.floor(s.count)));s.pierce=Math.max(1,Math.min(3,Math.floor(s.pierce)));
 for(const key in ringLimits)if(Number.isFinite(s[key]))s[key]=Math.min(s[key],ringLimits[key]);
 for(const k of RING_WEAPONS){const key=k+'Crit',extra=Math.max(0,(s[key]||0)-1);if(extra){s[k+'CritDamage']+=extra*SIEGE.critOverflow;s[key]=1;}}
 s.swpCasts=Math.min(12,s.swpCasts);s.namCasts=Math.min(12,s.namCasts);s.drnCount=Math.min(24,s.drnCount);s.drnAutoLinks=Math.min(24,s.drnAutoLinks);s.slcShadows=Math.min(24,s.slcShadows);s.clrAftershocks=Math.min(12,s.clrAftershocks);
}
function compoundSiege(s,u,tier){
 const m=tier.power,k=u.weapon,f=u.family;
 if(f==='overflow'){s.globalConvergence=(s.globalConvergence||1)*(1+.08*m);for(const weapon of RING_WEAPONS){s[ringPower[weapon]]*=1+.08*m;if(weapon==='NAM')s.nabPerUnit*=1+.08*m;}return;}
 if(f==='precision'){s[k+'Crit']+=.04*m;s[k+'CritDamage']+=1.05*m;}
 else if(f==='force'){const power=ringPower[k],width=ringWidth[k],reach=ringReach[k];s[power]*=1+.34*m;if(k==='NAM')s.nabPerUnit*=1+.34*m;s[width]*=1+.075*m;s[reach]*=1+.05*m;if(k==='SLC')s.blastRadius*=1+.06*m;if(k==='DRN')s.drnSpread=Math.min(12,s.drnSpread+1);}
 else if(f==='multi'){const key=ringCount[k],cap=k==='BLK'?8:k==='NAM'||k==='SWP'?12:k==='CLR'?12:24,add=1+Math.floor(RARITIES.indexOf(tier)/2),next=s[key]+add,overflow=Math.max(0,next-cap);s[key]=Math.min(cap,next);s[ringPower[k]]*=1+overflow*.12;const cd=ringTempo[k];s[cd]=Math.max(ringMinimum[k],s[cd]*Math.pow(.9,m));if(k==='DRN')s.drnAutoLinks=Math.min(24,s.drnAutoLinks+add);if(k==='BLK')s.pierce=Math.min(3,Math.max(s.pierce||1,1+Math.floor(((s.familyRanks?.BLK_multi||0)+1)/2)));}
 else if(f==='vitality'){s.max+=25*m;s.regen+=.45*m;s.hp=Math.min(s.max,s.hp+40*m);}
 else if(f==='plating'){s.armor+=.9*m;s.armorPercent=Math.min(.55,s.armorPercent+.035*m);}
 else if(f==='mobility'){s.baseMoveSpeed*=1+.065*m;s.mobilityRadius+=26*m;s.mobilitySlow=Math.min(.5,s.mobilitySlow+.035*m);}
 else if(f==='assimilation'){s.xpBonus+=.07*m;s.magnet+=38*m;}
 else if(f==='fortune'){s.luck+=.14*m;}
 // Reaching geometric bounds does not waste the adaptation.
 if(k)for(const key of [ringWidth[k],ringReach[k]])if(s[key]>ringLimits[key]){s[ringPower[k]]*=1+(s[key]/ringLimits[key]-1)*.4;s[key]=ringLimits[key];}
 normalizeSiegeBuild(s);
}
function criticalSiege(key){const c=(p[key+'Crit']??.05)+(ringRank('reson1')?(p.resonance||0)*.002:0),power=(p[key+'CritDamage']??2)+Math.max(0,c-1)*SIEGE.critOverflow;return Math.random()<Math.min(1,c)?power:1;}
function erodeCommandField(e,amount,key){
 const sanctum=e.ringSanctumSource,nullifier=e.ringNullSource?.nullWeapon===key?e.ringNullSource:null;let changed=false;
 for(let i=0;i<2;i++){const a=i?nullifier:sanctum;if(!a||i&&a===sanctum)continue;a.fieldLastHit=time;if(time<(a.fieldBrokenUntil??-1)||a.fieldHP<=0)continue;a.fieldHP=Math.max(0,(a.fieldHP??a.fieldMax??100)-amount*(i?1:.35));if(a.fieldHP===0){a.fieldBrokenUntil=time+5;a.fieldHP=0;auraEpoch++;changed=true;}}
 if(changed){e.auraEpoch=-1;auraAt(e);}
}
function drawSiegeAuraLabels(){if(!p)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.textAlign='center';ctx.font='600 10px NMB';let budget=signalQuiet?6:12;for(const e of auraSources){if(e.hp<=0||budget<=0)continue;const s=ringProject(e.x,e.y);if(s.x<0||s.x>W||s.y<0||s.y>H)continue;budget--;const broken=time<(e.fieldBrokenUntil??-1)||e.fieldHP<=0;if(e.siegeLabelBroken!==broken||!e.siegeLabel){e.siegeLabelBroken=broken;e.siegeLabel=auraName(e)+(broken?' / FRACTURED':'');e.siegeLabelWidth=ctx.measureText(e.siegeLabel).width+12;}ctx.fillStyle='#0b1a21df';ctx.fillRect(s.x-e.siegeLabelWidth/2,s.y-38,e.siegeLabelWidth,15);ctx.fillStyle=broken?'#9eaaa7':'#cbded7';ctx.fillText(e.siegeLabel,s.x,s.y-27);}ctx.restore();}

function siegeNamVolley(manual=false){
 if(!hasWeapon('NAM')||p.nabCd>0||namCores.length)return 0;
 const count=Math.max(1,Math.min(12,Math.floor(p.namCasts||1))),base=manual?nabTarget():null;siegeNamTargets.length=0;
 for(let i=0;i<count;i++){
  let q;if(manual){const a=i*2.399,r=i?Math.min(p.nabRadius*1.6,50+Math.sqrt(i)*p.nabRadius*.65):0;q={x:base.x+Math.cos(a)*r,y:base.y+Math.sin(a)*r};}
  else{q=denseNamTarget(i);if(siegeNamTargets.some(a=>(a.x-q.x)**2+(a.y-q.y)**2<36)){const a=i*2.399+time*.17,r=p.nabRange*(.35+.5*Math.sqrt((i+1)/count));q={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r};}}
  const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d>p.nabRange){q.x=p.x+dx/d*p.nabRange;q.y=p.y+dy/d*p.nabRange;}ringClampPoint(q,4);siegeNamTargets.push(q);spawnNam(q);namCores.at(-1).arc=i%2?1:-1;
 }
 p.nabCd=p.nabCooldown;castNamTimer=p.nabCooldown;if(manual){p.accretionCharge=0;ringManualCast('NAM');}playWeaponSound('nabThrow');return count;
}
function ringExitPoint(ax,ay,bx,by){const dx=bx-ax,dy=by-ay,a=dx*dx+dy*dy,r=RING.radius;if(a<1e-8)return{x:ax,y:ay};const b=ax*dx+ay*dy,c=ax*ax+ay*ay-r*r,disc=b*b-a*c;if(disc<0)return{x:bx,y:by};const t=Math.min(1,Math.max(0,(-b+Math.sqrt(disc))/a));return{x:ax+dx*t,y:ay+dy*t};}

function spawnSiegeBoss(kind=0,source=null){
 if(siegeBosses.filter(e=>e.hp>0).length>=SIEGE.bossLimit||enemies.length>=SWARM_LIMIT)return null;
 const n=enemies.length;makeEnemy(true,source);if(enemies.length===n)return null;const e=enemies.at(-1);e.bossKind=kind;e.elite=false;e.reflector=false;e.auraMask=0;e.ringAuraMask=0;e.ringImmune='';const def=GAME.bosses[kind];e.r=def.radius;e.hp=e.maxHp=def.hp*enemyHealthScale();e.speed=e.baseSpeed=def.speed;e.bossState='hunt';e.bossTimer=2;e.bossAngle=0;e.bossHit=false;e.bodyScale=1;e.giant=0;e.bossAttackId=0;
 if(source){e.x=source.x+80;e.y=source.y+65;e.hive=hives.get(hiveKey(source));e.emerge=1;e.crawlDuration=2.4;e.crawlSide=0;if(e.hive)e.hive.crawlers++;}
 siegeBosses.push(e);bossSpawned=true;pickupNotice=['BREAKER / HEAVY CONTACT','CROWN / SIEGE CONTACT','WEAVER / REPLICATION CONTACT'][kind];pickupNoticeUntil=elapsed+2.5;markGridDirty(e);return e;
}
function bossWarningDamage(e){if(p.inv>0||e.bossHit)return;let hit=false;
 if(e.bossKind===0)hit=(p.x-e.x)**2+(p.y-e.y)**2<(e.r*.65+p.radius)**2;
 else if(e.bossKind===1){const d=Math.hypot(p.x-e.x,p.y-e.y);hit=d>95-p.radius&&d<245+p.radius;}
 else for(let i=0;i<3;i++){const a=e.bossAngle+i*Math.PI*2/3,x=e.x+Math.cos(a)*350,y=e.y+Math.sin(a)*350;if(segmentDistSq(p.x,p.y,e.x,e.y,x,y)<(17+p.radius)**2)hit=true;}
 if(hit){receivePlayerDamage(e.bossKind===0?34:28);p.inv=.7;e.bossHit=true;shake=Math.max(shake,8);if(p.hp<=0)finish(false);}
}
function updateSiegeBosses(dt){
 for(let i=siegeBosses.length-1;i>=0;i--){const e=siegeBosses[i];if(e.hp<=0||e.bossKind<0){siegeBosses.splice(i,1);continue;}if(e.captured)continue;
  if(e.emerge>0){e.emerge=Math.max(0,e.emerge-dt/e.crawlDuration);if(e.emerge===0&&e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);continue;}
  const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1;e.hit=Math.max(0,e.hit-dt);e.bossTimer-=dt;markGridDirty(e);
  if(e.bossState==='hunt'){if(d>(e.bossKind===1?300:160)){e.x+=dx/d*e.speed*dt;e.y+=dy/d*e.speed*dt;resolveRocks(e,e.r*.6);}if(e.bossTimer<=0&&d<650){e.bossState='warn';e.bossTimer=GAME.bosses[e.bossKind].windup;e.bossAngle=Math.atan2(dy,dx);e.bossAX=e.x;e.bossAY=e.y;const q=ringExitPoint(e.x,e.y,e.x+dx/d*520,e.y+dy/d*520);e.bossBX=q.x;e.bossBY=q.y;e.bossHit=false;e.bossAttackId++;}}
  else if(e.bossState==='warn'&&e.bossTimer<=0){e.bossState='strike';e.bossTimer=e.bossKind===0?.4:.28;bossWarningDamage(e);if(e.bossKind===1){for(let j=0;j<12&&hostile.length<1800;j++){const a=j*Math.PI/6+e.bossAngle;hostile.push({x:e.x+Math.cos(a)*60,y:e.y+Math.sin(a)*60,vx:Math.cos(a)*190,vy:Math.sin(a)*190,life:5,age:0});}}if(e.bossKind===2){for(let j=0;j<28&&!designFinalBoss&&spawnBudget>0&&enemies.length<SWARM_LIMIT;j++){makeEnemy();const q=enemies.at(-1),a=j*2.399;Object.assign(q,{x:e.x+Math.cos(a)*80,y:e.y+Math.sin(a)*80,emerge:0});markGridDirty(q);spawnBudget--;}}}
  else if(e.bossState==='strike'){if(e.bossKind===0){const f=Math.max(0,Math.min(1,1-e.bossTimer/.4));e.x=e.bossAX+(e.bossBX-e.bossAX)*f;e.y=e.bossAY+(e.bossBY-e.bossAY)*f;}bossWarningDamage(e);if(e.bossTimer<=0){e.bossState='recover';e.bossTimer=e.bossKind===0?1.9:2.2;}}
  else if(e.bossState==='recover'&&e.bossTimer<=0){e.bossState='hunt';e.bossTimer=1.6;}
  if(d<e.r+p.radius&&p.inv<=0){receivePlayerDamage(24);p.inv=.65;if(p.hp<=0)finish(false);}
 }
}
function updateSiegeWorld(dt){
 if(state!=='play'||drop>0)return;updateSiegeBosses(dt);
 const t=roundElapsed(),at=[180,420,660,810];if(siegeBossIndex<at.length&&t>=at[siegeBossIndex]){
  const a=siegeBossIndex*2.399+1.4,r=700,q={x:Math.cos(a)*r,y:Math.sin(a)*r,r:46,h:290,seed:.98-siegeBossIndex*.011,spawnRole:'boss',bossKind:siegeBossIndex%3};rocks.push(q);awakenSpire(q);siegeBossIndex++;floorDirty=true;
 }
 siegeBreachClock+=dt;if(t<180||siegeBreachClock<.1)return;siegeBreachClock%=.1;
 const target=Math.min(SWARM_LIMIT,5000+Math.min(1,(t-180)/540)*Math.max(0,SWARM_LIMIT-5000)),live=[...hives.values()].filter(h=>!h.destroyed).length;
 if(enemies.length>=target||live>=7&&siegeKillRate<160&&enemies.length>target*.7)return;
 const n=Math.min(spawnBudget,SIEGE.breachBatch,Math.ceil((target-enemies.length)*.008+siegeKillRate*.1));
 for(let i=0;i<n&&enemies.length<SWARM_LIMIT;i++){makeEnemy();const e=enemies.at(-1),gate=Math.floor((t/13+i/5)%8),a=gate*Math.PI/4+(Math.random()-.5)*.4,r=RING.wall+80+Math.random()*380;e.x=Math.cos(a)*r;e.y=Math.sin(a)*r;e.breach=true;e.emerge=0;e.breachBorn=t;markGridDirty(e);siegeBreachBirths++;spawnBudget--;}
}

// Same pursuit, emitter, knockback and separation rules as the small-swarm path.
// Constants and spatial buckets are local to this loop; distant AI remains staggered.
function updateSiegeSwarm(dt){
 const list=enemies,player=p,px=player.x,py=player.y,t=time,tick=aiTick,grid=enemyGrid,rockMap=rockGrid,haveRocks=rockMap.size>0,sine=swarmSine,sqrt=Math.sqrt,floor=Math.floor,exp=Math.exp,mark=markGridDirty,pull=applyNabPull,live=liveVortices,shots=hostile,worldRadius=RING.radius;
 for(let i=tick%4;i<list.length;i+=4){
  const e=list[i];if(e.hp<=0||e.captured||e.bossKind>=0)continue;
  if(e.emerge>0){e.emerge=e.hive?.destroyed?0:Math.max(0,e.emerge-dt*4/e.crawlDuration);if(e.emerge===0){mark(e);if(e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);}continue;}
  let dx=px-e.x,dy=py-e.y,d2=dx*dx+dy*dy,stride=list.length>30000?(d2>1000000?32:d2>250000?16:d2>16384?8:4):(d2>1000000?16:d2>250000?8:4);if(i%stride!==tick%stride)continue;const step=dt*stride;
  if(e.knockTime>0){e.knockTime=Math.max(0,e.knockTime-step);e.x+=e.knockX*step;e.y+=e.knockY*step;const drag=exp(-step*3);e.knockX*=drag;e.knockY*=drag;}
  else{
   const d=sqrt(d2)||1;let ux=dx/d,uy=dy/d;const wave=sine[((t*5+e.phase)*325.949)&2047];let stutter=.7+(wave>0?wave:0)*.55;
   if(e.type===4&&d<400){const x=ux;ux=x*-.587785-uy*.809017;uy=x*.809017+uy*-.587785;}
   if(e.type===5)stutter*=sine[((t*3+e.phase)*325.949)&2047]>.6?1.7:.72;e.fire-=step;
   if(e.type===4&&e.fire<=0){e.fire=2.2;if(shots.length<1800)shots.push({x:e.x,y:e.y,vx:dx/d*210,vy:dy/d*210,life:5,age:0});}
   const sway=sine[((t*2+e.phase)*325.949)&2047]*14,speed=e.speed*stutter;e.x+=(ux*speed-uy*sway)*step;e.y+=(uy*speed+ux*sway)*step;
  }
  if(live&&pull(e,step))continue;
  const radius=e.r*.7;if(haveRocks){const bucket=rockMap.get(floor(e.x/128)*65536+floor(e.y/128));if(bucket)for(let k=0;k<bucket.length;k++){const r=bucket[k],rr=r.collisionRadius||0;if(rr<=0)continue;const x=e.x-r.x,y=e.y-r.y,d=x*x+y*y,min=rr+radius;if(d<min*min){const len=sqrt(d)||1;e.x=r.x+(d?x:1)/len*min;e.y=r.y+y/len*min;}}}
  const boundary=worldRadius-radius,rad2=e.x*e.x+e.y*e.y;if(rad2>boundary*boundary&&!e.breach){const scale=boundary/sqrt(rad2);e.x*=scale;e.y*=scale;}else if(e.breach&&rad2<boundary*boundary)e.breach=false;
  const bucket=grid.get(floor(e.x/32)*65536+floor(e.y/32));if(bucket&&bucket.length>1){const n=bucket.length;for(let k=0;k<2;k++){const other=bucket[(e.id+k*7)%n];if(other===e||other.hp<=0||other.captured)continue;const x=e.x-other.x,y=e.y-other.y,d=x*x+y*y,min=e.r+other.r+5;if(d>0&&d<min*min){const len=sqrt(d),force=(min-len)*step*4/len;e.x+=x*force;e.y+=y*force;}}}
  if(!e.gridBucket||e.x<e.cellX||e.x>=e.cellX+32||e.y<e.cellY||e.y>=e.cellY+32)mark(e);
  if(e.hit>0)e.hit=Math.max(0,e.hit-step);if(d2<(e.r+player.radius)**2&&player.inv<=0){receivePlayerDamage(e.giant?40:e.auraMask?32:e.elite?24:14);player.inv=.65+(ringRank('phase5')?.25:0);shake=12;playWeaponSound('hurt');if(player.hp<=0){finish(false);return false;}}
 }
 return true;
}

// Damage and disappearance are immediate. Loot and pool cleanup are amortized after
// extreme mass kills, preserving every crystal and settling all statistics at run end.
function settleSiegeDeaths(budget){
 const list=enemies,pool=enemyPool,gem=addGem,award=enemyXP,release=recycle;
 for(let i=list.length-1;i>=0&&budget>0;i--){const e=list[i];if(e.hp>0)continue;budget--;kills++;if(typeof nvnDrop==='function')nvnDrop(e);
  if(e.giant)giantCount=Math.max(0,giantCount-1);if(e.emerge>0&&e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);
  if(fxBudget>0)burst(e.x,e.y,e.type===2?'#cc9e79':'#93ac95',2);
  gem(e.lastHit==='nab'?(e.nabOriginX??e.x):e.x,e.lastHit==='nab'?(e.nabOriginY??e.y):e.y,award(e));
  const kind=e.bossKind,type=e.type;release(list,i,pool);
  if(kind>=0){watcherDefeated=true;pickupNotice=GAME.bosses[kind].nick.toUpperCase()+' / SILENCED';pickupNoticeUntil=elapsed+2;}
  else if(type===3){watcherDefeated=true;pickupNotice='THE WATCHER IS SILENT · KEEP ACCUMULATING';pickupNoticeUntil=elapsed+3;}
 }
}
function finishSiege(win){
 if(state==='end')return;settleSiegeDeaths(Infinity);finishRelic(win);$('endtitle').innerHTML='NO MORE<br><span>BEYOND.</span>';const last=meta.runs.at(-1);if(last){last.bosses=siegeBossKills;last.breaches=siegeBreachBirths;saveMeta();}
 const seconds=Math.max(1,roundElapsed()),order=[0,1,2,3,4,5].sort((a,b)=>weaponTotals[b]-weaponTotals[a]);
 $('summary').innerHTML+='<div class="result-extra"><span>'+siegeBossKills+' BOSSES ELIMINATED</span><span>'+siegeBreachBirths.toLocaleString()+' WALL BREACHES</span></div><section class="result-ledger"><header><b>ARSENAL / DAMAGE</b><span>AVG DPS</span><span>TOTAL</span></header>'+order.filter(i=>weaponTotals[i]>0||hasWeapon(ledgerNames[i])).map((i,n)=>'<div><b><small>'+String(n+1).padStart(2,'0')+'</small> '+ledgerNames[i]+'</b><span>'+formatDps(weaponTotals[i]/seconds)+'</span><strong>'+formatDps(weaponTotals[i])+'</strong></div>').join('')+'</section>';
 $('weapon-ledger').classList.add('hidden');ledgerVisible=false;
}
function initSiegeUI(){
 $('pause-settings').onclick=openRunSettings;$('open-settings').onclick=openRunSettings;$('settings-back').onclick=closeRunSettings;$('setting-upgrade-key').onclick=()=>{bindingUpgrade=true;$('setting-upgrade-key').textContent='PRESS A KEY / ESC CANCEL';};$('reset-skills').onclick=resetSiegeSkills;$('retire').onclick=()=>{if(state!=='pause')return;$('paused').classList.add('hidden');finish(false);const last=meta.runs.at(-1);if(last){last.retired=true;saveMeta();}$('endtag').textContent='SIGNAL RECALLED';};updateSiegeControlCopy();
 const basePause=togglePause;togglePause=function(){if(state==='settings'){closeRunSettings();return;}basePause();};$('pause').onclick=togglePause;$('resume').onclick=togglePause;
}
function installSiege(){
 updateCollisionRadii=function(){for(const r of rocks)r.collisionRadius=isSpentSpire(r)?0:spireHeight(r)<30?r.r*.28:r.r;};
 GAME.version=28;progressionAt=siegeProgressAt;GAME.progression.targetLevel=50;GAME.progression.bankHotkey='C';
 const load=loadMeta;loadMeta=function(){let old;try{old=JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');}catch{}load();meta.settings.upgradeKey=old?.settings?.upgradeKey||'KeyC';if(!old?.settings?.v28Audio){if(old?.settings?.musicVolume===undefined||old.settings.musicVolume===.65)meta.settings.musicVolume=.8;if(old?.settings?.effectsVolume===undefined||old.settings.effectsVolume===.8)meta.settings.effectsVolume=.55;meta.settings.v28Audio=true;}meta.version=28;};
 const startBase=start;start=function(){if(!siegeArtReady){$('start').disabled=true;$('start').innerHTML='PREPARING FIELD<small>Loading surface and optical geometry</small>';return;}startBase();if(state!=='play')return;siegeBosses.length=0;siegeBossIndex=siegeBossKills=siegeBreachBirths=0;siegeXpIssued=siegePressureClock=siegeBreachClock=0;siegeKillRate=2;siegeKillsAt=0;levelQueueActive=false;p.firing=p.running=false;p.gaitPhase=0;p.moveX=p.moveY=0;p.masteredFamily=false;p.globalConvergence=1;normalizeSiegeBuild(p);ringTerrain?.forEach((r,i)=>{if(!r.opening&&!r.ringRidge&&!r.spawnRole&&i%6===4)r.spawnRole='elite';});updateSiegeControlCopy();};$('start').onclick=start;$('again').onclick=start;
 const make=makeEnemy;makeEnemy=function(boss=false,source=null){if(!boss&&source?.spawnRole==='boss'){const h=hives.get(hiveKey(source));if(h&&h.broken&&!h.bossReleased){h.bossReleased=true;spawnSiegeBoss(source.bossKind||0,source);}return;}if(enemies.length>=SWARM_LIMIT)return;const n=enemies.length;make(boss,source);if(n===enemies.length)return;const e=enemies.at(-1);e.bossKind=-1;e.nabNext=null;e.breach=false;e.siegeLabel='';if(!e.auraMask){e.fieldHP=e.fieldMax=0;e.fieldBrokenUntil=-1;}if(source?.spawnRole==='elite'&&!e.elite){e.elite=true;e.hp*=4;e.maxHp=e.hp;e.r*=GAME.elites.scale;if(!e.ringTracked){e.ringTracked=true;ringEliteCasters.push(e);}if(auraSources.length<RING.auraLimit&&Math.random()<.25)assignAura(e);}return e;};
 // Existing boss objects are references into the enemy pool; release before re-use.
 const recycleBase=recycle;recycle=function(list,i,pool){const e=list[i];if(list===enemies&&e.bossKind>=0){if(e.hp<=0)siegeBossKills++;const j=siegeBosses.indexOf(e);if(j>=0)siegeBosses.splice(j,1);e.bossKind=-1;}recycleBase(list,i,pool);};
 const gemNear=closestRelicLoot;closestRelicLoot=function(x,y){const cx=Math.floor(x/64),cy=Math.floor(y/64),slot=(cx&63)*64+(cy&63),key=cx*65536+cy,old=siegeLootNear[slot];if(siegeLootNearKeys[slot]===key&&old?.siegeGemAlive)return old;const q=gemNear(x,y);siegeLootNearKeys[slot]=key;siegeLootNear[slot]=q;return q;};
 const gemAdd=addGem;addGem=function(...args){const n=gems.length;gemAdd(...args);if(gems.length>n)gems.at(-1).siegeGemAlive=true;};addNabGem=addGem;
 const gemRecycle=recycle;recycle=function(list,i,pool){if(list===gems)list[i].siegeGemAlive=false;gemRecycle(list,i,pool);};
 const lootReset=resetRelicLoot;resetRelicLoot=function(){lootReset();siegeLootNear.fill(null);siegeLootNearKeys.fill(0);};
 const shadow=addRingShadow;addRingShadow=function(...args){if(ringShadows.length>=64)return;return shadow(...args);};
 const pressure=updatePressure;updatePressure=function(dt){pressure(dt);if(state==='play'&&drop<=0){updateSiegeProgress(dt);for(const a of auraSources){if(time>=(a.fieldBrokenUntil??-1)&&time-a.fieldLastHit>4)a.fieldHP=Math.min(a.fieldMax,a.fieldHP+dt*a.fieldMax*.08);}}};
 enemyXP=siegeEnemyXP;criticalFactor=criticalSiege;queueNumber=()=>{};drawRingScreen=drawSiegeAuraLabels;compoundTo=compoundSiege;eligibleUpgrades=siegeEligible;boundArsenal=()=>normalizeSiegeBuild(p);
 const rows=compoundRows;compoundRows=function(u,tier){if(u.family==='overflow')return [{key:'globalConvergence',label:'ALL DAMAGE',before:(p.globalConvergence||1).toFixed(2)+'×',after:((p.globalConvergence||1)*(1+.08*tier.power)).toFixed(2)+'×'}];return rows(u,tier);};
 const oldEligible=ringEligible;ringEligible=function(){return oldEligible().filter(u=>!u.family||(p.familyRanks[u.key]||0)<siegeRankLimit(u)).filter(u=>u.family!=='overflow'||p.masteredFamily);};
 RING_CARDS.push({key:'convergence',id:'convergence',name:'Convergence',nick:'ALL / CONVERGENCE',family:'overflow',description:'All weapons gain 8–25.6% damage by rarity. Available after mastering an adaptation. Repeatable.'});
 const take=takeOffer;takeOffer=function(u){if(u.family&&u.family!=='overflow'&&(p.familyRanks[u.key]||0)>=siegeRankLimit(u))return false;const ok=take(u);if(ok&&u.family&&u.family!=='overflow'&&(p.familyRanks[u.key]||0)>=siegeRankLimit(u))p.masteredFamily=true;normalizeSiegeBuild(p);return ok;};
 const describe=ringCardDescription;ringCardDescription=function(u){if(u.family==='multi')return(u.weapon==='BLK'?'Additional compact rounds, low pierce and faster fire. Maximum 8 rounds per volley. ':u.weapon==='SLC'?'Random exploding shadows and faster SLC recovery. ':u.weapon==='CLR'?'More aftershocks and faster CLR recovery. ':'Additional simultaneous activations and faster recovery. ')+(p.familyRanks[u.key]||0)+' / '+siegeRankLimit(u)+' INTEGRATIONS';if(u.family==='precision')return 'Critical chance +'+(4*u.tier.power).toFixed(1)+' points and stronger critical damage. Finite ranks; chance over 100% converts at 10% efficiency.';if(u.family&&u.family!=='overflow')return describe(u)+' '+(p.familyRanks[u.key]||0)+' / '+siegeRankLimit(u)+' INTEGRATIONS';return describe(u);};
 showSkill=showSiegeSkill;canBuy=n=>state==='menu'&&rank(n.id)<n.max&&meta.echoes>=skillPathCost(n);buySkill=buySiegeSkill;finish=finishSiege;
 const oldCasts=updateMoonCasts;updateMoonCasts=function(dt){const enabled=p.castNam;p.castNam=false;oldCasts(dt);p.castNam=enabled;if(enabled){castNamTimer-=dt;if(castNamTimer<=0&&!automaticBurstUsed){const n=siegeNamVolley();if(n)automaticBurstUsed=true;else castNamTimer=.15;}}};
 const coreSpawn=spawnNam;spawnNam=function(q){if(namCores.length>=SIEGE.coreLimit)return false;return coreSpawn(q);};
 throwNab=function(){nabAim=false;if(developerPaused||state!=='play')return;siegeNamVolley(true);};
 const emit=emitRingBullets;emitRingBullets=function(x,y,count,angle,spread,power=1){const available=Math.max(0,SIEGE.shotLimit-bullets.length),n=bullets.length;emit(x,y,Math.min(16,count,available),angle,spread,power);for(let i=n;i<bullets.length;i++){const b=bullets[i];b.age=0;b.startX=x;b.startY=y;b.width=Math.min(2.5,p.blkWidth*.45);b.pierce=Math.min(3,p.pierce);}};
 const segment=hitSegment;hitSegment=function(ax,ay,bx,by,width,damage,kind){if(ax*ax+ay*ay<=RING.radius**2&&bx*bx+by*by>RING.radius**2){const q=ringExitPoint(ax,ay,bx,by);bx=q.x;by=q.y;}return segment(ax,ay,bx,by,width,damage,kind);};
 const awake=awakenSpire;awakenSpire=function(r,...args){const out=awake(r,...args),h=hives.get(hiveKey(r));if(h&&r.spawnRole==='boss'&&!h.siegeHull){h.hp=h.maxHp*=2;h.siegeHull=true;}return out;};
 const init=initPressureUI;initPressureUI=function(){init();initSiegeUI();installSiegeQA();};
 const ascend=beginCataclysm;beginCataclysm=function(){if(state==='play')settleSiegeDeaths(Infinity);return ascend();};
 installSiegeArt();
}
