/* Design Integration v33. Selected 24 October design; independent, bounded effects. */
let designFinalBoss=null,designFinalDefeated=false,designSpawningFinal=false,designWorldClock=0,designNodeSelection='',designReturn=null;
const designFragments=[],designTraces=[],designDeaths=[],designSnipers=[],designReflections=[];
function designNode(id){return rank(id)||0;}
function designSum(ids){return ids.reduce((n,id)=>n+designNode(id),0);}
function designWeaponRank(k){return p?.weaponRanks?.[k]||0;}
function designSteps(k){return Math.floor(designWeaponRank(k)/3);}
function designNamDuration(n){return 2+designSteps('NAM')*.33+(p?.designNamDuration||0);}
function designCharge(){return [1.5,1.17,.84,.5][Math.min(3,designSteps('CLR'))];}
function designCard(id){return RING_CARDS.find(u=>u.id===id);}
function designCardAllowed(u){
 if(!p||!u||runBans.has(u.key)||u.once&&runTaken.has(u.key))return false;
 if(u.unlock)return !hasWeapon(u.weapon);
 if(u.weapon&&!hasWeapon(u.weapon))return false;
 if(u.automation)return designWeaponRank(u.weapon)>=10&&!autoEnabled(u.weapon);
 if(u.weaponLegend)return roundElapsed()>=CONVERGENCE.legendAt&&legendRank(u.id)<u.maxRanks;
 if(u.id==='dysonSphere')return runTaken.has('dysonSwarm')&&roundElapsed()>=CONVERGENCE.mythicAt;
 if(u.mythic){const defs=LEGEND_DEFS.filter(d=>d[0]===u.weapon);return roundElapsed()>=CONVERGENCE.mythicAt&&!p.mythics[u.weapon]&&defs.length>0&&defs.every(d=>legendRank(d[1])>=d[3]);}
 if(u.id==='accumulationLegend')return (p.familyRanks.accumulation||0)>=5&&!p.collectionDoubled;
 if(u.id==='arenaCollection')return p.collectionDoubled&&!p.arenaCollection;
 if(u.legendary)return !runTaken.has(u.key);
 if(u.weapon)return designWeaponRank(u.weapon)<10;
 if(u.family==='overflow')return !!p.masteredFamily;
 return (p.familyRanks[u.key]||0)<({precision:10,accumulation:5,fortune:10,vitality:6,plating:5,mobility:4,assimilation:10}[u.family]??Infinity);
}
function designOffers(){
 const available=convergenceEligible(),list=[],seen=new Set();const add=u=>{if(u&&!seen.has(u.key)){list.push(ringOffer(u));seen.add(u.key);}};
 if(!p.loadoutChosen){const pool=available.filter(u=>u.unlock);while(pool.length&&list.length<p.cardChoices)add(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);}
 else {const special=available.filter(u=>u.mythic||u.weaponLegend||u.automation||u.legendary);
 const prior=p.draftEligibleKeys,newlyUnlocked=prior?special.filter(u=>!prior.includes(u.key)):[];
 // Banked levels are already counted in level. Pace by selections consumed instead.
 const draftIndex=level-pendingUpgrades;
 if(newlyUnlocked.length){add(weightedRingChoice(newlyUnlocked));p.lastSpecialDraft=draftIndex;}
 else if(special.length&&draftIndex-(p.lastSpecialDraft||0)>=3){add(weightedRingChoice(special));p.lastSpecialDraft=draftIndex;}
 while(list.length<p.cardChoices){const u=convergenceDraw(seen)||available.find(u=>!seen.has(u.key));if(!u)break;add(u);}}
 p.draftEligibleKeys=available.map(u=>u.key);
 for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}currentOffers=list;if(p.draftLevel!==level){p.draftLevel=level;p.draftRedrawn=false;}renderOffers();
}

function designCompound(s,u,t){
 const k=u.weapon,capstone=k&&((s.weaponRanks?.[k]||0)+1===10),m=t.power*(capstone?3:1),countGain=Math.round(t.power)*(capstone?3:1),f=u.family;
 if(k){const power=ringPower[k],reach=ringReach[k],width=ringWidth[k];
  if(f==='force'){s[power]*=1+.20*m;if(k==='NAM')s.nabPerUnit*=1+.20*m;s[reach]*=1+.045*m;if(k!=='SWP')s[width]*=1+.05*m;if(k==='SLC')s.blastRadius*=1+.04*m;}
  if(f==='multi'){if(k==='BLK')s.count=Math.min(8,s.count+countGain);else if(k==='NAM')s.namCasts=Math.min(12,s.namCasts+countGain);else if(k==='DRN')s.drnCount=Math.min(24,s.drnCount+countGain);else if(k==='CLR')s.clrAftershocks=Math.min(12,s.clrAftershocks+countGain);else s[power]*=1+.12*m;s[ringTempo[k]]=Math.max(ringMinimum[k],s[ringTempo[k]]*Math.pow(.94,m));}
 }else if(f==='precision'){s.sharedCrit=Math.min(1,(s.sharedCrit||.05)+.02*m);s.sharedCritDamage=(s.sharedCritDamage||2)+.20*m;for(const w of RING_WEAPONS){s[w+'Crit']=s.sharedCrit;s[w+'CritDamage']=s.sharedCritDamage;}}
 else if(f==='assimilation')s.xpBonus+=.07*m;
 else if(f==='accumulation'){const before=s.familyRanks?.accumulation||0;s.magnet=(s.collectionBase||120)*(1+2.4*(1-Math.exp(-(before+1)*.32)));}
 else if(f==='fortune')s.luck+=.12*m;
 else if(f==='mobility')s.baseMoveSpeed*=1+.065*m;
 else if(f==='vitality'){s.max+=25*m;s.regen+=.45*m;s.hp=Math.min(s.max,s.hp+40*m);}
 else if(f==='plating'){s.armor+=.9*m;s.armorPercent=Math.min(.55,s.armorPercent+.035*m);}
 else if(f==='overflow')for(const w of RING_WEAPONS){s[ringPower[w]]*=1+.08*m;if(w==='NAM')s.nabPerUnit*=1+.08*m;}
}
function designTake(u){
 if(!designCardAllowed(u))return false;
 if(u.weaponLegend){const old=legendRank(u.id);p.legendRanks[u.id]=old+1;if(u.id==='longGoodbye'&&!old){p.dashRange*=2;p.sliceCharges=2;p.sliceMaxCharges=2;}if(u.id==='eventHorizon')p.nabRadius*=old?1.5:2;}
 else if(u.id==='dysonSwarm'||u.id==='dysonSphere')p.cardChoices++;
 else if(u.id==='accumulationLegend'){p.collectionDoubled=true;p.magnet*=2;}
 else if(u.id==='arenaCollection'){p.arenaCollection=true;p.magnet=RING.radius*3;}
 else if(u.automation){p.automation[u.weapon]=true;p.autoTimers[u.weapon]=.1;}
 else if(u.mythic){p.mythics[u.weapon]=true;p.mythicCount++;if(u.weapon==='BLK'){p.blkMythic=true;p.damage*=1.5;}if(u.weapon==='SLC'){p.slcShadows=12;}if(u.weapon==='SWP'){p.swpMythic=true;p.swpAutoPower*=2;p.sweepRange*=2;}if(u.weapon==='NAM'){p.namMythic=true;p.nabDamage*=2;p.nabPerUnit*=2;}if(u.weapon==='DRN'){p.drnMythic=true;p.drnCount=Math.min(24,p.drnCount*3);p.drnDamage*=2;}if(u.weapon==='CLR')p.clrMythic=true;}
 else if(u.unlock){acquireWeapon(u.weapon);p.firstWeapon||=u.weapon;p.loadoutChosen=true;}
 else if(u.family){compoundTo(p,u,u.tier||RARITIES[0]);p.familyRanks[u.key]=(p.familyRanks[u.key]||0)+1;if(u.weapon){p.weaponRanks[u.weapon]++;if([3,6,9].includes(p.weaponRanks[u.weapon])&&u.weapon==='BLK')p.pierce++;if(p.weaponRanks[u.weapon]>=10)p.masteredFamily=true;}GAME.swarmTuning.clrCharge=designCharge();}
 p.rosterEpoch=(p.rosterEpoch||0)+1;if(u.once)runTaken.add(u.key);runMutations.push({upgrade:u.name,rarity:(u.tier||RARITIES[0]).name});updateBank();return true;
}
function designMilestoneRows(u,t){
 if(!u.family)return [];
 if(u.weapon){const k=u.weapon;return[{key:'rank',label:'WEAPON UPGRADE',before:designWeaponRank(k)+' / 10',after:(designWeaponRank(k)+1)+' / 10'},{key:'potency',label:'UPGRADE POTENCY',before:'STANDARD',after:designWeaponRank(k)===9?'CAPSTONE ×3':([2,5,8].includes(designWeaponRank(k))?'STAT + MILESTONE':'STAT INCREASE')}];}
 return[{key:'shared',label:'SHARED RANK',before:String(p.familyRanks[u.key]||0),after:String((p.familyRanks[u.key]||0)+1)}];
}
function designQueueFracture(e,b){
 const r=legendRank('shortDivision'),depth=[0,0,1,2][r],generation=b.generation||0;
 if(designFragments.length>=1600||!r||b.noFracture||b.fractured||generation>depth)return;
 b.fractured=true;const ids=[...(b.hits||[])];ids.push(e.id);
 designFragments.push({x:e.x,y:e.y,angle:Math.atan2(b.vy,b.vx),count:[0,2,3,5][r],damage:b.damage*[0,.25,.5,.75][r],generation:generation+1,ids,echo:b.echo,next:0});
}
function designFlushFragments(){
 let budget=120;while(designFragments.length&&budget>0&&bullets.length<SIEGE.shotLimit){const j=designFragments[0];while(j.next<j.count&&budget-->0&&bullets.length<SIEGE.shotLimit){const a=j.angle+(j.next-(j.count-1)/2)*.32,b=bulletPool.pop()||{hits:new Set()};b.liveOvr=liveOVR.active;b.liveExited=false;b.hits.clear();for(const id of j.ids)b.hits.add(id);Object.assign(b,{x:j.x,y:j.y,vx:Math.cos(a)*720,vy:Math.sin(a)*720,life:.5,damage:j.damage,pierce:0,width:p.blkWidth,generation:j.generation,echo:j.echo,fractured:false,noFracture:false,reflected:false,ricocheted:true,age:0,startX:j.x,startY:j.y});bullets.push(b);j.next++;}if(j.next>=j.count)designFragments.shift();else break;}
}
function designRicochet(b){if(!p||!designNode('blkRicochetLattice')||b.generation||b.ricocheted||b.reflected||b.hits.size<=b.pierce)return;let best=null,d2=250**2;for(const e of ringList(b.x,b.y,250)){const d=(e.x-b.x)**2+(e.y-b.y)**2;if(e.hp>0&&!b.hits.has(e.id)&&d<d2){best=e;d2=d;}}if(!best)return;const d=Math.sqrt(d2)||1;b.vx=(best.x-b.x)/d*720;b.vy=(best.y-b.y)/d*720;b.damage*=.35;b.life=.4;b.pierce=b.hits.size;b.ricocheted=true;b.noFracture=true;}
function designInsideHex(dx,dy,r){dx=Math.abs(dx);dy=Math.abs(dy);return dx<=r&&dy<=Math.sqrt(3)*r/2&&Math.sqrt(3)*dx+dy<=Math.sqrt(3)*r;}
function designShieldRank(){return legendRank('diffraction');}
function designIntercept(){
 if(!p)return;const manual=droneLife>0,micro=autoEnabled('DRN'),rank=designShieldRank(),radius=manual?wallRadius()*(p.drnMythic?1.64:1):wallRadius()*.55/(p.designOrbitRadius||1),enabled=manual&&time<(p.projectileNullUntil||0)||rank&&(manual||micro);
 if(!enabled)return;for(let i=hostile.length-1;i>=0;i--){const b=hostile[i],r=radius+6,inside=(b.x-p.x)**2+(b.y-p.y)**2<=r*r;if(!inside)continue;
  if(rank>=2){const d=Math.hypot(b.vx,b.vy)||1;designReflections.push({x:b.x,y:b.y,vx:-b.vx/d*460,vy:-b.vy/d*460,life:1.5,damage:p.drnDamage*combatScale()*(manual?1:.5),hits:new Set()});if(designReflections.length>1800)designReflections.shift();}recycle(hostile,i);
 }
}
function designDroneDamage(dt,micro=false){
 const r=wallRadius()*(micro?.55/(p.designOrbitRadius||1):1),count=Math.max(1,p.drnCount||1),rings=p.drnMythic&&!micro?3:1;
 const damage=p.drnDamage*combatScale()*dt*5*(micro?.5:1)*(micro?p.designMicroPower:p.designOrbitPower);
 for(const e of ringList(p.x,p.y,r*1.65+60)){if(e.hp<=0||e.captured||e.emerge>0)continue;let hits=0;for(let j=0;j<rings;j++){const rr=r*(1+j*.32),a=(micro?-time*2.5:droneAngle),theta=Math.atan2(e.y-p.y,e.x-p.x)-a,near=Math.abs(Math.atan2(Math.sin(theta*count),Math.cos(theta*count)))/count,dist=Math.hypot(e.x-p.x,e.y-p.y);if(Math.abs(dist-rr)<p.drnWidth+e.r+8&&near<Math.min(Math.PI/count,.15+e.r/Math.max(30,rr)))hits++;}if(hits)damageEnemy(e,damage*hits,'drn',p.x,p.y);}
}
function designUpdateDrone(dt){
 p.drnCd=Math.max(0,p.drnCd-liveCooldownDt(dt));if(droneLife>0){const was=droneLife,active=Math.min(dt,was);droneLife=Math.max(0,was-dt);droneAge+=active;droneAngle+=active*Math.PI*2/2;droneTick+=active;if(droneTick>=.05){designDroneDamage(droneTick);droneTick=0;}if(!droneLife&&designNode('drnConvergentOrbit')){hitCircle(p.x,p.y,wallRadius(),p.drnDamage*combatScale()*.35,'drn');p.designClosingLife=.3;}}
 if(autoEnabled('DRN')){p.microTick=(p.microTick||0)+dt;if(p.microTick>=.08){designDroneDamage(p.microTick,true);p.microTick=0;}}
 designIntercept();
}
function designHunter(){
 const target=selectConvergenceTargets('hp',1,p.drnRange*1.7)[0];if(!target)return false;const a=time*.5+((p.hunterIndex=(p.hunterIndex||0)+1)%Math.max(1,p.drnCount))*Math.PI*2/Math.max(1,p.drnCount),x=p.x+Math.cos(a)*28,y=p.y+Math.sin(a)*28,d=Math.hypot(target.x-x,target.y-y)||1;
 designSnipers.push({x,y,vx:(target.x-x)/d*1000,vy:(target.y-y)/d*1000,life:Math.min(1.5,(d+50)/1000),damage:p.drnDamage*5*combatScale()*p.designSniperPower,hits:new Set()});return true;
}
function designSWPPaths(a,b,auto=false,power=1,recast=true){
 const rank=legendRank('refraction'),n=p.swpMythic?12:[1,3,5,7][rank],dx=b.x-a.x,dy=b.y-a.y,range=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),secondary=p.swpMythic?1:[1,.333,.666,1][rank];let fired=0;
 for(let i=0;i<n;i++){const offset=i===0?0:((i+1)>>1)*(i%2?1:-1)*.038,aa=angle+offset,end={x:a.x+Math.cos(aa)*range,y:a.y+Math.sin(aa)*range},factor=power*(i?secondary:1);if(queueConvergenceSweep(a,end,auto,factor,false))fired++;if(designNode('swpIonTrace')){let trace=designTraces.find(t=>t.auto===auto&&Math.hypot(t.a.x-a.x,t.a.y-a.y)<2&&Math.hypot(t.b.x-end.x,t.b.y-end.y)<2);if(trace){trace.life=1;trace.power=factor*.15;}else if(designTraces.length<576)designTraces.push({a:{...a},b:end,auto,life:1,tick:0,power:factor*.15});}}
 if(recast)for(let j=0;j<designSteps('SWP');j++)scheduleCast({type:'designSweep',a:{...a},b:{...b},auto,power,delay:.15*(j+1)});
 return fired;
}
function designSweepVolley(manual=false){
 if(!hasWeapon('SWP')||manual&&laserEnergy<100)return 0;let fired=0;
 if(manual){const a={...drag},b=convergenceSweepTarget(mouse.x,mouse.y);if(Math.hypot(b.x-a.x,b.y-a.y)<18)return 0;fired=designSWPPaths(a,b,false);if(fired){laserEnergy=0;ringManualCast('SWP');}}
 else{const targets=randomSweepTargets;targets.length=0;const count=Math.min(12,p.swpCasts||1);let seen=0;for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||!autoVisible(e))continue;seen++;if(targets.length<count)targets.push(e);else{const slot=Math.floor(Math.random()*seen);if(slot<count)targets[slot]=e;}}for(const e of targets){const a=Math.random()*Math.PI*2,r=p.sweepRange*.6/2;fired+=designSWPPaths({x:e.x-Math.cos(a)*r,y:e.y-Math.sin(a)*r},{x:e.x+Math.cos(a)*r,y:e.y+Math.sin(a)*r},true);}}
 if(fired)playWeaponSound('sweep');return fired;
}
function designCLR(strength=1,auto=false,direction=null){
 if(auto||!hasWeapon('CLR')||state!=='play'||drop>0||p.pathCd>0)return false;
 const d=direction||clrDirection(),s=Math.max(.08,Math.min(1,strength)),range=p.pathRange*s,half=clrHalfAngle(),amount=p.pathDamage*combatScale()*(.35+.65*s)*castFactor(false),x=p.x,y=p.y;
 hitCone(x,y,d.x,d.y,range,half,amount,'clr');clrBeam={a:{x,y},b:{x:x+d.x*range,y:y+d.y*range},ux:d.x,uy:d.y,range,half,width:p.pathWidth,life:.6,duration:.6};p.pathCd=p.pathCooldown;
 const repeats=p.clrMythic?2:0;for(let i=0;i<Math.min(12,p.clrAftershocks||0)+repeats;i++)scheduleCast({type:'cone',x,y,ux:d.x,uy:d.y,range,half,damage:amount*(i<repeats?1:.65),auto:false,delay:.17*(i+1)});
 if(s>=.99&&designNode('clrPressureLance'))hitSegment(x,y,x+d.x*range*1.25,y+d.y*range*1.25,3,amount*.25,'clr');ringManualCast('CLR');playWeaponSound('path');return true;
}
function designSlice(){
 dashAim=false;if(state!=='play'||!p||drop>0)return false;
 if(designReturn&&time<designReturn.until&&designNode('slcReturnVector')){const q=ringStop(p.x,p.y,designReturn.a.x,designReturn.a.y,p.radius),a={x:p.x,y:p.y};p.x=q.x;p.y=q.y;hitSegment(a.x,a.y,p.x,p.y,p.dashWidth,GAME.abilities.slice.damage*p.slicePower*combatScale()*.25,'slice');designReturn=null;return true;}
 const charges=p.sliceCharges??1;if(charges<=0)return false;const a={x:p.x,y:p.y},q=dashTarget(),radius=p.blastRadius;let count=0;
 for(const e of ringList(q.x,q.y,radius+50))if(e.hp>0&&!e.captured&&e.emerge<=0&&(e.x-q.x)**2+(e.y-q.y)**2<radius**2)count++;
 p.x=q.x;p.y=q.y;resolveRocks(p,p.radius);const b={x:p.x,y:p.y};
 hitSegment(a.x,a.y,b.x,b.y,p.dashWidth,GAME.abilities.slice.damage*p.slicePower*combatScale()*p.designSliceRoute,'slice');
 hitCircle(b.x,b.y,radius,GAME.abilities.slice.blastDamage*p.slicePower*combatScale()*p.designSliceBlast*(1+(legendRank('terminalBloom')?count*.05:0)),'slice');
 p.sliceCharges=charges-1;if(!p.sliceRecharge)p.sliceRecharge=p.dashCooldown;p.sliceRecharge=Math.max(.10,p.sliceRecharge*(1-Math.min(.9,count*designSteps('SLC')*.01)));p.dash=p.sliceCharges>0?0:p.sliceRecharge;p.inv=.8;sliceEffect={a,b,life:.4,scale:1,blastRadius:radius};
 for(let i=0;i<(p.slcShadows||0)&&ringShadows.length<64;i++)addRingShadow(b.x,b.y);
 if(designNode('slcReturnVector'))designReturn={a,until:time+.6};refreshTerrain();ringManualCast('SLC');playWeaponSound('slice');return true;
}
function designRoster(r){
 if(r.mega)return [0,1,2,4,5,6,7];if(r.designRosterEpoch===p.rosterEpoch&&r.roster)return r.roster;
 const counters={1:'DRN',2:'CLR',4:'DRN',5:'DRN',6:'NAM',7:'SWP'},types=[1,2,4,5,6,7];
 types.sort((a,b)=>{const score=k=>(hasWeapon(counters[k])?0:15)+10-designWeaponRank(counters[k])+hash(k,r.seed||0);return score(b)-score(a);});
 r.designRosterEpoch=p.rosterEpoch;r.roster=[0,types[0],types[1]];return r.roster;
}
function designSource(){let source=null,d=Infinity;for(const h of hives.values()){if(h.r.finalSpire||h.r.spawnRole==='boss')continue;const x=(h.r.x-p.x)**2+(h.r.y-p.y)**2;if(h.broken&&x<d){source=h.r;d=x;}}if(!source){let r=rocks.find(r=>r.opening)||rocks.find(r=>!r.ringRidge);if(!r){r={x:700,y:0,r:35,h:220,seed:.4,opening:true};rocks.push(r);}if(r){awakenSpire(r);source=r;}}return source;}
function designSpawnFinal(){
 const r={x:0,y:0,r:150,h:560,seed:.999,finalSpire:true,mega:true,designBorn:time};rocks.push(r);awakenSpire(r);designSpawningFinal=true;
 const e=spawnSiegeBoss(1,r);designSpawningFinal=false;if(!e)return false;
 designFinalBoss=e;Object.assign(e,{indivisible:true,rankName:'INDIVISIBLE',r:80,bodyScale:2.3,x:0,y:0,emerge:1,crawlDuration:3,speed:34,baseSpeed:34,designBorn:time});
 const expected=Math.max(expectedDps(),dps,p.damage*combatScale()/Math.max(.018,p.rate));e.hp=e.maxHp=Math.max(100000,expected*35);e.shieldHP=e.shieldMax=e.maxHp*.55;e.shieldBrokenUntil=-1;e.auraRadius=240;
 e.designResistance={};const ranks=RING_WEAPONS.map(k=>designWeaponRank(k)),lo=Math.min(...ranks),hi=Math.max(...ranks);for(const k of RING_WEAPONS)e.designResistance[k]=k==='CLR'?.5:hi===lo?.35:.10+.70*(designWeaponRank(k)-lo)/(hi-lo);
 const extra=[AURA.ANCHOR,AURA.FRENZY,AURA.SANCTUM,AURA.NULL];for(let i=extra.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[extra[i],extra[j]]=[extra[j],extra[i]];}let mask=AURA.INTERDICT;for(let i=0,n=Math.floor(Math.random()*4);i<n;i++)mask|=extra[i];e.auraMask=mask;e.auraKey=RING_WEAPONS[Math.floor(Math.random()*6)];rebuildAuras();floorDirty=true;pickupNotice='INDIVISIBLE / BREAK THE SHIELD';pickupNoticeUntil=elapsed+4;return true;
}
function designUpdateWorld(dt){
 if(!designFinalBoss&&time>=nextCommanderAt){if(auraSources.filter(e=>e.hp>0&&e.bossKind<0).length<2){const candidate=enemies.find(e=>e.hp>0&&e.elite&&e.emerge<=0&&e.bossKind<0&&!e.auraMask);if(candidate){allowCommander=true;assignAura(candidate);allowCommander=false;}}nextCommanderAt=time+(time<240?75:55)+Math.random()*20;}

 shieldFieldClock-=dt;if(shieldFieldClock<=0){shieldFieldClock=.25;rebuildShieldFields();}
 for(const e of shieldEnemies){if(e.hp<=0||e.indivisible)continue;if(e.shieldHP<e.shieldMax&&time>=e.shieldBrokenUntil&&time-e.shieldLastHit>3)e.shieldHP=Math.min(e.shieldMax,e.shieldHP+e.shieldMax*.12*dt);}
 primeClock+=dt;if(primeClock>=.1){const d=primeClock;primeClock=0;for(let i=primeUnits.length-1;i>=0;i--){const e=primeUnits[i];if(e.hp<=0)primeUnits.splice(i,1);else reactPrime(e,d);}}
 for(let i=artilleryShells.length-1;i>=0;i--){const s=artilleryShells[i];s.life-=dt;if(s.life<=0&&!s.hit){s.hit=true;s.blast=.3;if(designInsideHex(p.x-s.x,p.y-s.y,s.radius+p.radius)&&p.inv<=0){receivePlayerDamage(27,true);p.inv=.6;if(p.hp<=0)finish(false);}}if(s.hit&&(s.blast-=dt)<=0)artilleryShells.splice(i,1);}
}
function designUpdateSpawns(dt){
 updateSiegeBosses(dt);if(designFinalBoss){const r=rocks.find(r=>r.finalSpire);if(r){const h=hives.get(hiveKey(r));if(h)h.rise=Math.min(GAME.spires.riseTime,(time-r.designBorn)*GAME.spires.riseTime/1.6);if(time-r.designBorn>3.4&&!r.designTransformed){r.designTransformed=true;r.r=0;r.h=0;if(h)for(const key of h.bodyCells||[]){const bucket=spireBodyGrid.get(key);if(bucket){const i=bucket.indexOf(r);if(i>=0)bucket.splice(i,1);}}floorDirty=true;}}return;}
 const t=roundElapsed(),at=[180,420,660,810];if(siegeBossIndex<at.length&&t>=at[siegeBossIndex]){const a=siegeBossIndex*2.399+1.4,q={x:Math.cos(a)*700,y:Math.sin(a)*700,r:40,h:270,seed:.98-siegeBossIndex*.011,spawnRole:'boss',bossKind:siegeBossIndex%3};rocks.push(q);awakenSpire(q);siegeBossIndex++;}
 if(t>=180&&!p.megaCreated){p.megaCreated=true;for(let i=0;i<6;i++){const a=i*Math.PI/3,q={x:Math.cos(a)*(RING.wall+180),y:Math.sin(a)*(RING.wall+180),r:110,h:460,seed:.81+i*.01,mega:true};rocks.push(q);awakenSpire(q);const h=hives.get(hiveKey(q));if(h){h.rise=4;h.broken=true;h.brokenAt=time-2;}}floorDirty=true;}
}
function designProjectileStep(list,dt){for(let i=list.length-1;i>=0;i--){const b=list[i],ox=b.x,oy=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;for(const e of ringList((ox+b.x)/2,(oy+b.y)/2,Math.hypot(b.x-ox,b.y-oy)+60)){if(e.hp<=0||e.captured||e.emerge>0||b.hits.has(e.id))continue;if(segmentDistSq(e.x,e.y,ox,oy,b.x,b.y)<(e.r+3)**2){damageEnemy(e,b.damage,'drn',ox,oy);b.hits.add(e.id);b.life=0;break;}}if(b.life<=0)list.splice(i,1);}}
function designPyramidNodes(){
 const out=[];for(const w of PYRAMID_DATA.weapons){const ids=new Map(w.nodes.map(n=>[n[0],w.key+n[3][0].toUpperCase()+n[3].slice(1)]));for(const n of w.nodes){const code=n[0],i=+code.slice(1),pre=i===4?[code[0]+'1',code[0]+'2']:i===5?[code[0]+'2',code[0]+'3']:i===6?[code[0]+'4',code[0]+'5']:[];out.push({id:ids.get(code),name:n[2],description:n[4],group:w.name,code,branch:'offense',ring:code==='P'?3:i<=3?0:i<=5?1:2,max:1,cost:code==='P'?30:i<=3?3:i<=5?8:15,requiresAll:pre.map(c=>ids.get(c)),requiresAny:code==='P'?[ids.get('A6'),ids.get('B6')]:[]});}}
 const ids=new Map(PYRAMID_DATA.utility.map(n=>[n[0],'utility'+n[3][0].toUpperCase()+n[3].slice(1)]));for(const n of PYRAMID_DATA.utility){const i=+n[0].slice(1),a=n[0][0],pre=i===4?[a+'1',a+'2']:i===5?[a+'2',a+'3']:i===6?[a+'4',a+'5']:[];out.push({id:ids.get(n[0]),name:n[2],description:n[4],group:'UTILITY',code:n[0],branch:'utility',ring:i<=3?0:i<=5?1:2,max:n[3]==='revision'||n[3]==='erasure'?10:n[3]==='failsafeShell'?5:1,cost:n[3]==='possibility'?8:i<=3?3:i<=5?8:15,requiresAll:pre.map(c=>ids.get(c)),requiresAny:[]});}return out;
}
function designRenderSkills(selected){
 const root=$('skill-wheel');root.replaceChildren();root.className='pyramid-overview';
 for(const group of [...RING_WEAPONS,'UTILITY']){const section=document.createElement('section');section.className='pyramid-group';const h=document.createElement('h3');h.textContent=group+' / '+(group==='UTILITY'?'PLAYER SYSTEMS':'TWO ROUTES · ONE APEX');section.append(h);
 const routes=document.createElement('div');routes.className='pyramid-routes';for(const route of group==='UTILITY'?['D','S','C']:['A','B']){const column=document.createElement('div');column.className='pyramid-route';const label=document.createElement('h4');label.textContent=({D:'DRAFTING',S:'SURVIVAL',C:'COLLECTION'})[route]||'ROUTE '+route;column.append(label);for(const node of SKILLS.filter(n=>n.group===group&&n.code[0]===route)){const b=document.createElement('button');b.className='pyramid-node'+(rank(node.id)?' owned':'');b.setAttribute('data-node',node.id);b.setAttribute('aria-label',node.name+'. '+rank(node.id)+' of '+node.max+'. '+node.description);b.textContent=node.code+'  '+node.name+'  '+rank(node.id)+'/'+node.max;b.onclick=()=>designShowSkill(node.id);column.append(b);}routes.append(column);}section.append(routes);const apex=SKILLS.find(n=>n.group===group&&n.code==='P');if(apex){const b=document.createElement('button');b.className='pyramid-apex'+(rank(apex.id)?' owned':'');b.textContent='SHARED APEX / '+apex.name+' '+rank(apex.id)+'/1';b.onclick=()=>designShowSkill(apex.id);section.append(b);}root.append(section);}
 designShowSkill(selected||designNodeSelection||SKILLS[0].id);memoryStatus();updateMetaStatus();
}
function designShowSkill(id){
 const n=SKILLS.find(n=>n.id===id)||SKILLS[0];designNodeSelection=n.id;const path=memoryPath(n),cost=path.reduce((s,n)=>s+skillCost(n),0);
 $('skill-branch').textContent=n.group+' / '+(['FOUNDATION','SPECIALIZATION','MASTERY','SHARED APEX'][n.ring]);$('skill-name').textContent=n.name;$('skill-desc').textContent=n.description;$('skill-condition').textContent=n.group==='UTILITY'?'PLAYER SYSTEM / NO WEAPON PAIRING':'ONLY '+n.group+' / PERMANENT';$('skill-rank').textContent='RANK '+rank(n.id)+' / '+n.max;$('skill-cost').textContent=cost+' ECHOES';$('skill-prereq').textContent=n.requiresAny.length?'Complete route A OR route B. The apex is purchased once.':n.requiresAll.length?'Requires '+n.requiresAll.map(id=>memoryNode(id).name).join(' + '):'Independent foundation.';$('skill-path').textContent=path.map(q=>q.name+' ('+skillCost(q)+')').join(' → ');const b=$('buy-skill');b.textContent=rank(n.id)>=n.max?'INTEGRATED':'INTEGRATE '+(path.length>1?'PATH':'NODE')+' / '+cost;b.disabled=state!=='menu'||rank(n.id)>=n.max||meta.echoes<cost;b.onclick=()=>buyMemorySkill(n.id);$('skill-cluster-title').textContent=n.group;$('skill-cluster-list').replaceChildren();
}
function designApplyNodes(){
 const n=designNode,sum=(...ids)=>designSum(ids);p.designSliceRoute=1+.15*n('slcRouteDamage')+.20*n('slcTraversal');p.designSliceBlast=1+.15*n('slcBlastDamage')+.15*n('slcImpact')+.20*n('slcTerminalForce');
 p.damage*=1+.15*n('blkDamage')+.15*n('blkImpact');p.designSlugSpeed=1+.15*n('blkSpeed')+.10*n('blkVelocity');p.pierce+=n('blkPierce');p.blkReach*=1+.15*n('blkRange')+.20*n('blkExtendedRange');p.blkWidth*=1+.10*n('blkWidth')+.15*n('blkCoverage');p.rate*=1-.05*sum('blkCycle','blkRapidCycle');
 p.dashRange*=1+.10*n('slcRange')+.15*n('slcReach');p.dashWidth*=1+.10*n('slcWidth');p.blastRadius*=1+.10*sum('slcBlastRadius','slcRadius');p.dashCooldown*=1-.05*sum('slcCooldown','slcRecovery');
 p.swpAutoPower*=1+.15*n('swpDamage')+.15*n('swpPower')+.20*n('swpIntensity')+.10*sum('swpYield','swpAutoCooldown')+.20*n('swpOutput');p.sweepRange*=1+.10*n('swpRange')+.15*sum('swpReach','swpExtendedRange');p.sweepCooldown*=1-.05*sum('swpCooldown','swpRecovery','swpAutoDamage');
 const mass=1+.10*sum('namMassDamage','namMassEfficiency')+.15*n('namCaptureMastery'),power=1+.15*sum('namDamage','namPressure')+.20*n('namTerminalCollapse');p.nabDamage*=power;p.nabPerUnit*=power*mass;p.nabRadius*=1+.10*sum('namRadius','namCaptureRadius');p.nabRange*=1+.15*n('namRange');p.nabCooldown*=1-.05*sum('namCooldown','namAutoCooldown');p.designNamDuration=.15*n('namDuration');
 p.designSniperPower=1+.15*sum('drnSniperDamage','drnSniperPower')+.20*n('drnSniperMastery');p.designSniperCycle=1-.05*sum('drnSniperCycle','drnSniperRecovery');p.drnRange*=1+.15*n('drnSniperRange');p.designOrbitPower=1+.15*sum('drnOrbitDamage','drnWallDamage','drnMicroDamage')+.20*n('drnOrbitMastery');p.designMicroPower=1+.15*n('drnMicroDamage');p.designOrbitRadius=1+.10*n('drnOrbitRadius');p.drnCooldown*=1-.05*n('drnCooldown');
 p.pathDamage*=1+.15*sum('clrDamage','clrPressureGain')+.20*sum('clrPeakPressure','clrProjection')+.10*n('clrReleaseDamage');p.designShieldPressure=1+.15*sum('clrShieldPressure','clrFractureGain');p.pathRange*=1+.15*sum('clrRange','clrReach');p.pathWidth*=1+.10*sum('clrArc','clrFront');p.pathCooldown*=1-.05*n('clrCooldown');
 p.cardChoices=3+n('utilityPossibility');p.rerolls=n('utilityRevision');p.banishes=n('utilityErasure');p.max*=1+.10*sum('utilityVitalFrame','utilityReinforcedFrame');p.regen+=.25*n('utilityRecoveryCycle');p.armor+=n('utilityPlatedFrame');p.xpBonus*=1+.05*sum('utilityAssimilationReserve','utilityExperienceReserve');p.magnet*=1+.10*n('utilityCollectionReach');p.collectionBase=p.magnet;p.baseMoveSpeed*=1+.05*n('utilityLightFrame');p.luck*=1+.10*n('utilityForesight');p.hp=p.max;
 GAME.abilities.nab.pullDuration=designNamDuration();
}
function designDrawDrone(){
 if(!p)return;const modes=[];if(hasWeapon('DRN')&&droneLife<=0)modes.push([28,time*.5,1,.8,false]);if(droneLife>0)modes.push([wallRadius(),droneAngle,p.drnMythic?3:1,1]);if(p.designClosingLife>0)modes.push([wallRadius()*p.designClosingLife/.3,droneAngle,1,1]);if(autoEnabled('DRN'))modes.push([wallRadius()*.55/(p.designOrbitRadius||1),-time*2.5,1,.62]);const z=1/cameraZoom;
 ctx.save();for(const [r,angle,rings,scale,laser=true] of modes){const count=Math.max(1,Math.min(24,p.drnCount||1));for(let j=0;j<rings;j++)for(let i=0;i<count;i++){const a=angle+i*Math.PI*2/count,rr=r*(1+j*.32),q=screenPoint(p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr),size=19*z*scale;ctx.fillStyle='#e2faff';ctx.beginPath();ctx.ellipse(q.x,q.y,8*z*scale,4*z*scale,0,0,Math.PI*2);ctx.fill();if(laser)siegeBeam(q.x,q.y-22*z*scale,q.x,q.y,2*z*scale);ctx.drawImage(siegeDroneBody,q.x-size/2,q.y-size/2-22*z*scale,size,size);}}ctx.restore();
}
function designHex(x,y,r){ctx.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3,qx=x+Math.cos(a)*r,qy=y+Math.sin(a)*r;if(!i)ctx.moveTo(qx,qy);else ctx.lineTo(qx,qy);}ctx.closePath();}
function designDrawArtillery(){ctx.save();for(const s of artilleryShells){if(!visible(s.x,s.y,100))continue;ctx.globalAlpha=s.hit?Math.max(0,s.blast/.3):.85;designHex(s.x,s.y,s.radius);ctx.fillStyle='#db18352b';ctx.fill();ctx.strokeStyle='#ff536b';ctx.lineWidth=2/cameraZoom;ctx.stroke();designHex(s.x,s.y,6/cameraZoom);ctx.stroke();}ctx.restore();}
function designDrawExtras(){
 if(!p)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 for(const list of [designSnipers,designReflections])for(const b of list){const q=ringProject(b.x,b.y),d=Math.hypot(b.vx,b.vy)||1,dx=.866*(b.vx-b.vy)/d,dy=.5*(b.vx+b.vy)/d;line(q.x-dx*22,q.y-dy*22,q.x,q.y,list===designSnipers?'#d3fdff':'#f8b0a5',2);}
 const late=Math.max(0,Math.min(1,(roundElapsed()-780)/90));if(late>0&&state==='play'){const radius=30+late*110;ctx.globalAlpha=late*.9;ctx.drawImage(energyHalo,W/2-radius,H/2-radius-8,radius*2,radius*2);if(late>=.66){ctx.globalAlpha=Math.min(1,(late-.6)*2.5);ctx.drawImage(energyHalo,W/2-65,H/2-73,130,130);}}
 if(designFinalBoss&&designFinalBoss.hp>0){const e=designFinalBoss;ctx.fillStyle='#130e1ee8';ctx.fillRect(W*.25,94,W*.5,44);ctx.font='600 14px NMB';ctx.textAlign='center';ctx.fillStyle='#ff8ca6';ctx.fillText('INDIVISIBLE / '+(e.shieldHP>0?'ADAPTIVE SHIELD':'VULNERABLE ×3'),W/2,112);ctx.fillStyle=e.shieldHP>0?'#df5f91':'#a9eee3';ctx.fillRect(W*.25+8,123,(W*.5-16)*Math.max(0,e.shieldHP>0?e.shieldHP/e.shieldMax:e.hp/e.maxHp),5);}
 for(const d of designDeaths){const q=ringProject(d.x,d.y);ctx.globalAlpha=Math.max(0,d.life/.8);for(let i=0;i<8;i++){const a=i*Math.PI/4,t=1-d.life/.8,x=q.x+Math.cos(a)*t*d.radius,y=q.y+Math.sin(a)*t*d.radius*.6;ctx.fillStyle=i%2?'#ff617b':'#943447';ctx.fillRect(x,y,5,8);}}
 ctx.restore();if(state==='play'){$('dps-value').textContent=formatDps(displayDps);if(roundElapsed()>=840){$('notice').textContent=designFinalBoss?'INDIVISIBLE / DISCHARGE LOCKED':'DISCHARGE IMMINENT';$('notice').style.opacity=String(.45+.55*(.5+.5*Math.sin((roundElapsed()-840)*(3+Math.min(60,roundElapsed()-840)*.22))));}}
}
function installDesignV33(){
 GAME.version=33;$('dps-tier').textContent='BASE';GAME.progression.targetLevel=100;GAME.progression.initialXp=12;GAME.swarmTuning.clrCharge=1.5;GAME.shared.xp.pickupRadius=120;GAME.ranks=['Standard','Numeral','Innumeral','Prime','Indivisible'];GAME.elites.nick='Numeral';GAME.elites.chance=.13;GAME.elites.maxChance=.32;
 const originalNodes=SKILLS.map(n=>({...n}));SKILLS.splice(0,SKILLS.length,...designPyramidNodes());GAME.progression.skillNodes=96;GAME.progression.skillClusters=7;GAME.progression.treeSchema=33;MEMORY.schema=33;
 const load=loadMeta;loadMeta=function(){let raw;try{raw=JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');}catch{}load();if(raw?.designSchema!==33){if(raw?.treeSchema!==26)meta.echoes+=memoryInvested(originalNodes,raw?.skills||{});meta.skills={};meta.memoryNotice=raw?'PYRAMIDS REBUILT / OLD NODE INVESTMENT REFUNDED':'';}meta.designSchema=33;meta.treeSchema=33;meta.version=33;saveMeta();};
 memoryStatus=function(){$('tree-refund').textContent=(meta.memoryNotice?meta.memoryNotice+' / ':'')+SKILLS.filter(n=>rank(n.id)>0).length+' / 96 INTEGRATED · '+memoryInvested(SKILLS,meta.skills)+' ECHOES INVESTED';};
 renderSkills=renderMemorySkills=designRenderSkills;showSkill=showMemorySkill=designShowSkill;memorySelected=SKILLS[0].id;
 const oldRank=ringRank;ringRank=function(id){return ({draft1:'utilityPossibility',draft2:'utilityRevision',draft3:'utilityErasure'})[id]?designNode(({draft1:'utilityPossibility',draft2:'utilityRevision',draft3:'utilityErasure'})[id]):0;};
 LEGEND_DEFS.splice(0,LEGEND_DEFS.length,...[
 ['BLK','shortDivision','Short Division',3,'Split into 2 / 3 / 5 children at 25% / 50% / 75% of parent damage. Children split 0 / 1 / 2 additional generations.'],['SLC','longGoodbye','Long Goodbye',1,'Double SLC range and add a second charge.'],['SLC','terminalBloom','Terminal Bloom',1,'SLC destination damage +5% per enemy inside its explosion radius.'],['SWP','refraction','Refraction',3,'3 / 5 / 7 paths. Additional paths deal 33.3% / 66.6% / 100% damage. Preview all paths.'],['NAM','tidalLock','Tidal Lock',1,'Capture hostile projectiles. Each increases size and subsequent damage by 1%.'],['NAM','eventHorizon','Event Horizon',2,'Double radius at rank 1; triple base radius at rank 2. Applies to Automation.'],['DRN','diffraction','Diffraction',2,'Inside either active orbit or micro-drone orbit: nullify incoming projectiles at rank 1; reflect at rank 2.'],['CLR','deltaP','Delta P',1,'Shield fracture pressure spreads to nearby shields and exposed units.']]);
 for(const d of MYTHIC_DEFS){if(d[0]==='SWP')d[3]='12 total paths, double maximum range and double SWP damage.';if(d[0]==='CLR')d[3]='CLR executes two additional times.';}
 HYBRID_DEFS.length=0;convergenceAutos.splice(0,convergenceAutos.length,'SWP','NAM','DRN');
 const acquireCards=RING_CARDS.filter(u=>u.unlock);RING_CARDS.length=0;RING_CARDS.push(...acquireCards);
 for(const k of RING_WEAPONS)for(const family of ['force','multi'])RING_CARDS.push({id:k+'_'+family,key:k+'_'+family,weapon:k,family,name:k+' '+(family==='force'?'Force':'Multiplicity'),description:'Improve '+k+'. Ten upgrades shared across its ordinary cards; milestones at 3/6/9 and ×3 capstone potency at 10.'});
 for(const [family,id,name] of [['precision','precision','Precision'],['vitality','vitality','Vitality'],['plating','plating','Plating'],['mobility','mobility','Mobility'],['assimilation','assimilation','Assimilation'],['accumulation','accumulation','Accumulation'],['fortune','precognition','Precognition'],['overflow','convergence','Convergence']])RING_CARDS.push({id,key:id,family,name,description:({precision:'Shared critical chance and damage for every weapon.',assimilation:'XP gain only.',accumulation:'Increase collection reach. Five upgrades unlock the range Legendary.',fortune:'Improve rarity weights. Ten ranks.',overflow:'Increase all weapon damage after mastering a weapon.'})[family]||name+' compound adaptation.'});
 for(const [weapon,id,name,maxRanks,description] of LEGEND_DEFS)RING_CARDS.push({id,key:id,weapon,name,description,maxRanks,legendary:true,weaponLegend:true});
 for(const [weapon,id,name,description] of MYTHIC_DEFS)RING_CARDS.push({id,key:id,weapon,name,description,mythic:true,once:true});
 for(const k of convergenceAutos){const id=({SWP:'swpAutomation',NAM:'namAutomation',DRN:'drnAutomation'})[k];RING_CARDS.push({id,key:id,weapon:k,name:k+' Automation',description:'One-rank Legendary after '+k+' upgrade 10. '+(k==='DRN'?'Persistent micro-drone ring at 50% damage.':k==='NAM'?'Target the densest nearby cluster at 25% source damage.':'Automatic enemy-position sweeps at 25% source damage.'),automation:true,legendary:true,once:true});}
 for(const [id,name,mythic,description] of [['dysonSwarm','Dyson Swarm',false,'Add one level-up choice.'],['dysonSphere','Dyson Sphere',true,'Requires Dyson Swarm. Add one further level-up choice.'],['accumulationLegend','Distant Accumulation',false,'Requires five Accumulation upgrades. Double pickup reach.'],['arenaCollection','Arena Accumulation',false,'Requires Distant Accumulation. Collect across the entire arena.']])RING_CARDS.push({id,key:id,name,mythic,legendary:!mythic,once:true,description});
 GAME.compoundDraft.families=['Force','Multiplicity','Precision','Vitality','Plating','Mobility','Assimilation','Accumulation','Precognition','Convergence','Automation'];GAME.compoundDraft.weaponVariants=12;GAME.compoundDraft.sharedVariants=8;GAME.compoundDraft.hybrids=0;GAME.compoundDraft.mythics=7;GAME.compoundDraft.legendaries=RING_CARDS.filter(u=>u.legendary).length;GAME.design={version:33,pyramids:6,weaponNodes:78,utilityNodes:18,shortDivision:{children:[2,3,5],parentDamage:[.25,.5,.75],extraGenerations:[0,1,2]},sunshard:{paths:12,range:2,damage:2},diffraction:{area:'inside orbit',modes:['manual','micro']}};
 compoundTo=designCompound;compoundRows=designMilestoneRows;convergenceEligible=ringEligible=eligibleUpgrades=()=>RING_CARDS.filter(designCardAllowed);buildOffers=buildConvergenceOffers=buildRingOffers=designOffers;takeOffer=takeRingOffer=takeConvergenceOffer=designTake;
 ringCardDescription=u=>u.description+(u.weaponLegend?' RANK '+legendRank(u.id)+' / '+u.maxRanks:u.weapon&&u.family?' '+designWeaponRank(u.weapon)+' / 10':'');convergenceCardRows=u=>[{label:u.mythic?'TRANSFORMATION':u.automation?'AUTOMATION':'UPGRADE',before:u.weaponLegend?String(legendRank(u.id)):'NOT INTEGRATED',after:u.weaponLegend?String(legendRank(u.id)+1):'INTEGRATE'}];
 weaponInvestment=k=>designWeaponRank(k);normalizeSiegeBuild=function(s){s.count=Math.max(1,Math.min(8,s.count||1));s.pierce=Math.max(1,Math.floor(s.pierce||1));};siegeRankLimit=u=>u.weapon?10:({precision:10,fortune:10,accumulation:5}[u.family]??Infinity);
 convergenceWeight=ringOfferWeight=function(u){return u.weapon?Math.min(3,1+designWeaponRank(u.weapon)*(designNode('utilityGuidedThought')?.35:.2)):1.15;};
 levelCost=l=>Math.round(12+1.5*(l-1)+.15*Math.pow(Math.max(0,l-1),1.3));
 const render=renderOffers;renderOffers=function(){render();if(!p||!designNode('utilityConsideration')||p.draftRedrawn)return;for(let i=0;i<currentOffers.length;i++){const slot=$('cards').children[i],b=document.createElement('button');b.className='banish-card';b.textContent='REDRAW THIS CARD / FREE';b.onclick=()=>{if(state!=='upgrade'||p.draftRedrawn)return;const pool=convergenceEligible().filter(u=>!currentOffers.some(o=>o.key===u.key));if(!pool.length)return;currentOffers[i]=ringOffer(weightedRingChoice(pool));p.draftRedrawn=true;renderOffers();};slot.append(b);}};
 const starting=start;start=function(){starting();if(state!=='play')return;Object.assign(p,{weaponRanks:Object.fromEntries(RING_WEAPONS.map(k=>[k,0])),sharedCrit:.05,sharedCritDamage:2,baseMoveSpeed:245,collectionBase:120,magnet:120,sliceCharges:1,sliceMaxCharges:1,sliceRecharge:0,designSliceRoute:1,designSliceBlast:1,designOrbitPower:1,designMicroPower:1,designSniperPower:1,designSniperCycle:1,designOrbitRadius:1,rosterEpoch:0,hunterTimer:.15,collectionTimer:0});designApplyNodes();designFinalBoss=null;designFinalDefeated=false;designReturn=null;designWorldClock=0;designFragments.length=designTraces.length=designDeaths.length=designSnipers.length=designReflections.length=0;need=levelCost(1);GAME.swarmTuning.clrCharge=designCharge();for(const k of RING_WEAPONS){p[k+'Crit']=p.sharedCrit;p[k+'CritDamage']=p.sharedCritDamage;}};$('start').onclick=start;$('again').onclick=start;
 criticalFactor=criticalSiege=()=>Math.random()<Math.min(1,p.sharedCrit||.05)?(p.sharedCritDamage||2):1;
 ringManualCast=()=>{};beginDroneAim=()=>{cancelAim();mouse.down=false;return deployDrone();};chronoActive=()=>!!(dashAim||nabAim||laser||clrHolding||pathAim);timeScale=()=>chronoActive()?GAME.shared.chrono.scale:1;
 deployDrone=function(){if(!hasWeapon('DRN')||state!=='play'||drop>0||p.drnCd>0)return false;drnAim=false;droneLife=(2+designSteps('DRN'))*2;droneAge=droneAngle=droneTick=0;p.drnCd=p.drnCooldown;p.projectileNullUntil=time+.25;designIntercept();playWeaponSound('drnLaunch');return true;};
 const wall=wallRadius;wallRadius=()=>wall()*(p?.designOrbitRadius||1);updateDrone=updateConvergenceDrone=designUpdateDrone;convergenceHunter=designHunter;releaseSlice=designSlice;fireCLR=fireConvergenceCLR=designCLR;convergenceSweepVolley=designSweepVolley;
 updateConvergenceAutos=function(dt){for(const k of ['SWP','NAM'])if(autoEnabled(k)){p.autoTimers[k]-=dt;if(p.autoTimers[k]<=0){const ok=k==='SWP'?designSweepVolley(false):castConvergenceNAM(false);p.autoTimers[k]=ok?p[ringTempo[k]]:.25;}}};
 const queue=queueConvergenceSweep;queueConvergenceSweep=function(a,b,auto=false,power=1){const damage=sweepDamage()*castFactor(auto)*power,aa=ringClampPoint({...a},4),bb=ringExitPoint(aa.x,aa.y,b.x,b.y);hitSegment(aa.x,aa.y,bb.x,bb.y,p.sweepWidth*(auto?.6:1),damage,'sweep');const n=sweepEchoes.length;queue(aa,bb,auto,power,false);if(sweepEchoes.length>n)sweepEchoes.at(-1).t=.001;return true;};
 const jobs=updateCastJobs;updateCastJobs=function(dt){for(let i=castJobs.length-1;i>=0;i--){const j=castJobs[i];if(j.type!=='designSweep')continue;j.delay-=dt;if(j.delay<=0){castJobs.splice(i,1);designSWPPaths(j.a,j.b,j.auto,j.power,false);}else j.delay+=dt;}jobs(dt);};
 const repeat=repeatConvergenceNAM;repeatConvergenceNAM=function(j){const before=namCores.length;repeat(j);if(namCores.length>before){const n=namCores.at(-1);n.b.x=j.x;n.b.y=j.y;n.t=0;}};
 const capture=captureNab;captureNab=function(){const n=nab;if(!n||n.stage!=='vortex')return;const tidal=p.legendRanks.tidalLock,horizon=p.legendRanks.eventHorizon;p.legendRanks.tidalLock=p.legendRanks.eventHorizon=0;try{capture();}finally{p.legendRanks.tidalLock=tidal;p.legendRanks.eventHorizon=horizon;}if(tidal){let caught=0;for(let i=hostile.length-1;i>=0;i--){const b=hostile[i];if((b.x-n.b.x)**2+(b.y-n.b.y)**2<=n.radius**2){caught++;recycle(hostile,i);}}if(caught){n.projectileGrowth=(n.projectileGrowth||0)+caught;n.radius=n.baseRadius*(1+n.projectileGrowth*.01);n.damage=(n.originalDamage??=n.damage)*(1+n.projectileGrowth*.01);n.perUnit=(n.originalPerUnit??=n.perUnit)*(1+n.projectileGrowth*.01);ringCoreCount=-1;}}};
 const detonate=detonateNab;detonateNab=function(){const n=nab;if(!n)return;const final=!p.namMythic||n.cycle>=2;detonate();if(final&&designNode('namTidalWake'))hitCircle(n.b.x,n.b.y,n.radius*1.25,(n.damage+Math.pow(n.captured,p.massExponent)*8*n.perUnit)*.20,'nab');};
 const emit=emitRingBullets;emitRingBullets=function(...args){const n=bullets.length;emit(...args);for(let i=n;i<bullets.length;i++){const b=bullets[i];b.pierce=p.pierce;b.generation=0;b.fractured=false;b.noFracture=false;b.ricocheted=false;b.vx*=p.designSlugSpeed||1;b.vy*=p.designSlugSpeed||1;}};
 hitRifle=function(e,b,x,y){if(b.reflected)return;const before=e.hp;damageEnemy(e,b.damage*(b.hits.size&&designNode('blkPenetrator')?1.2:1),'block',x,y);if(before>e.hp||lastShieldBlocked)designQueueFracture(e,b);};
 const hurt=damageEnemy;damageEnemy=function(e,amount,source=damageSource,x=p.x,y=p.y){
  if(e.indivisible&&source!=='cataclysm'){if(e.emerge>0)return 0;const key=ringSource(source),res=e.designResistance[key]??.35;if(e.shieldHP>0){e.shieldHP=Math.max(0,e.shieldHP-amount*(1-res)*(key==='CLR'?8*(p.designShieldPressure||1):1));e.shieldLastHit=time;if(!e.shieldHP){e.designVulnerableUntil=time+8;e.shieldBrokenUntil=Infinity;}return 0;}amount*=3;if(time>=e.designVulnerableUntil){e.shieldHP=e.shieldMax;e.designVulnerableUntil=Infinity;return 0;}const taken=Math.min(e.hp,amount*criticalFactor(key));e.hp-=taken;damagePending+=taken;weaponTotals[weaponIndex(source)]+=taken;if(e.hp<=0)designFinalDefeated=true;return taken;}
  const before=e.hp,result=hurt(e,amount*(ringSource(source)==='CLR'&&findBlockingShield(e,x,y)?(p.designShieldPressure||1):1),source,x,y);if(before>0&&e.hp<=0&&(e.prime||e.bossKind>=0)&&designDeaths.length<24)designDeaths.push({x:e.x,y:e.y,life:.8,radius:40+e.r});return result;
 };
 const receive=receivePlayerDamage;receivePlayerDamage=function(raw,projectile=false){if(time<(p.designImmuneUntil||-1))return 0;const r=designNode('utilityFailsafeShell'),hp=p.hp;if(projectile&&designNode('utilityGlancingImpact'))raw*=.9;const result=receive(raw,projectile);if(r&&hp>p.hp&&time>=(p.designFailsafeReady||-1)){p.designImmuneUntil=time+1+(r-1)*.25;p.designFailsafeReady=time+30;}return result;};
 initSpireHull=function(h){h.maxHp=h.hp=Infinity;h.pressure=0;h.lastDamage=-10;h.destroyed=false;indexSpireBody(h);};hurtSpire=()=>0;updateSpireHulls=()=>{};destroySpire=()=>false;drawSpireWear=()=>{};
 const make=makeEnemy;makeEnemy=function(boss=false,source=null){if(designFinalBoss||designSpawningFinal&&!boss)return;source||=boss?null:designSource();if(!boss&&!source)return;const n=enemies.length;make(boss,source);if(enemies.length===n)return;const e=enemies.at(-1);if(boss||e.bossKind>=0){e.rankName='PRIME';return e;}const roster=designRoster(source);let type=roundElapsed()<60&&Math.random()<.75?0:roster[Math.floor(Math.random()*roster.length)];if(roundElapsed()<GAME.probes[type].unlock)type=0;configureProbe(e,type,e.elite||source.mega&&Math.random()<.2,e.prime);if(type===6)e.fire=3.4-time%3.4;e.rankName=e.prime?'INNUMERAL':e.elite?'NUMERAL':'STANDARD';if(source.mega)e.breach=true;return e;};
 spawnConvergenceFormation=()=>null;updateConvergenceWorld=designUpdateWorld;updateSiegeWorld=designUpdateSpawns;
 const terrainBase=terrain;terrain=function(...args){const base=terrainBase(...args),keys=new Set(base.map(hiveKey));for(const h of hives.values())if(!h.r.designTransformed&&!keys.has(hiveKey(h.r))){base.push(h.r);keys.add(hiveKey(h.r));}return base;};
 const awake=awakenSpire;awakenSpire=function(r,...args){if(designFinalBoss)return;if(!r.mega&&!r.finalSpire&&!r.designSized){r.designSized=true;r.r*=.78;r.h*=.86;}return awake(r,...args);};
 const hivesUpdate=updateHives;updateHives=function(dt){if(!designFinalBoss)return hivesUpdate(dt);};
 const resolve=resolveRocks;resolveRocks=function(o,r){if(o!==p&&o.breach&&o.x*o.x+o.y*o.y>RING.radius**2)return;resolve(o,r);};
 const round=updateRound;updateRound=function(dt){runClock+=dt;if(designFinalDefeated){beginCataclysm();return true;}if(runClock>=900&&!designFinalBoss)designSpawnFinal();return false;};
 const catastrophe=beginCataclysm;beginCataclysm=function(){if(!designFinalDefeated)return false;$('upgrade-bank').classList.add('hidden');$('upgrade-bank').disabled=true;levelQueueActive=false;offerSerial++;return catastrophe();};
 const bank=openBank;openBank=function(){if(state==='finale'||state==='end'||designFinalDefeated)return false;return bank();};
 const update=updatePressure;updatePressure=function(dt){if(state==='play'&&drop<=0){p.designClosingLife=Math.max(0,(p.designClosingLife||0)-dt);designIntercept();if(p.sliceCharges<p.sliceMaxCharges){p.sliceRecharge=Math.max(0,(p.sliceRecharge||p.dashCooldown)-liveCooldownDt(dt));if(!p.sliceRecharge){p.sliceCharges++;p.sliceRecharge=p.sliceCharges<p.sliceMaxCharges?p.dashCooldown:0;}}p.dash=p.sliceCharges>0?0:p.sliceRecharge;GAME.swarmTuning.clrCharge=designCharge();GAME.abilities.nab.pullDuration=designNamDuration();p.hunterTimer-=dt;if(hasWeapon('DRN')&&p.hunterTimer<=0){designHunter();p.hunterTimer=Math.max(.35,p.drnCooldown*.18*p.designSniperCycle);}designFlushFragments();designProjectileStep(designSnipers,dt);designProjectileStep(designReflections,dt);
  for(let i=designDeaths.length-1;i>=0;i--)if((designDeaths[i].life-=dt)<=0)designDeaths.splice(i,1);
  for(let i=designTraces.length-1;i>=0;i--){const z=designTraces[i];z.life-=dt;z.tick+=dt;if(z.tick>=.1){hitSegment(z.a.x,z.a.y,z.b.x,z.b.y,p.sweepWidth,sweepDamage()*castFactor(z.auto)*z.power*z.tick,'sweep');z.tick=0;}if(z.life<=0)designTraces.splice(i,1);}
  if(designNode('utilityCollectionPulse')&&(p.collectionTimer+=dt)>=30){p.collectionTimer%=30;collectConvergencePowerup(2);if(p.arenaCollection)for(const g of gems)g.flySpeed=Math.max(g.flySpeed||0,1500);}if(p.arenaCollection)for(const g of gems){g.attract=true;g.flySpeed=Math.max(g.flySpeed||0,620*(designNode('utilityCrystalTransit')?1.2:1)*(designNode('utilityCollectionReach')?1.1:1));}
 }update(dt);};
 const smooth=updateDps;updateDps=function(dt){const before=displayDps;smooth(dt);displayDps=before+(dps-before)*(1-Math.exp(-dt/(dps>before?.20:.625)));};
 drawDrone=designDrawDrone;drawAutoDrone=()=>{};drawConvergenceDronePreview=()=>{};drawConvergenceArtillery=designDrawArtillery;drawReadyNotices=designDrawExtras;const aftermath=drawWeaponAftermath;drawWeaponAftermath=function(){aftermath();ctx.save();ctx.lineWidth=1/cameraZoom;let budget=48;for(const t of designTraces){if(!budget--)break;ctx.globalAlpha=t.life*.35;ctx.strokeStyle='#abd8ed';ctx.beginPath();ctx.moveTo(t.a.x,t.a.y);ctx.lineTo(t.b.x,t.b.y);ctx.stroke();}ctx.restore();};
 drawConvergenceSweepPreview=function(){if(!laser||!p)return;const a=drag,b=convergenceSweepTarget(mouse.x,mouse.y),angle=Math.atan2(b.y-a.y,b.x-a.x),range=Math.hypot(b.x-a.x,b.y-a.y),n=p.swpMythic?12:[1,3,5,7][legendRank('refraction')];ctx.save();ctx.lineWidth=1.5/cameraZoom;for(let i=0;i<n;i++){const offset=i===0?0:((i+1)>>1)*(i%2?1:-1)*.038,aa=angle+offset;ctx.strokeStyle=i?'#8dd3df99':'#e4fff5';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x+Math.cos(aa)*range,a.y+Math.sin(aa)*range);ctx.stroke();}ctx.restore();};
 drawConvergenceHostiles=function(){ctx.save();for(const kind of ['sniper','pulse','other']){ctx.beginPath();for(const b of hostile){if(!visible(b.x,b.y,40)||(b.kind==='sniper'?'sniper':b.kind==='pulse'?'pulse':'other')!==kind)continue;const d=Math.hypot(b.vx,b.vy)||1;if(kind==='pulse'){ctx.moveTo(b.x+3,b.y);ctx.arc(b.x,b.y,3,0,Math.PI*2);}else{const len=kind==='sniper'?27:9;ctx.moveTo(b.x-b.vx/d*len,b.y-b.vy/d*len);ctx.lineTo(b.x+b.vx/d*3,b.y+b.vy/d*3);}}ctx.strokeStyle=kind==='sniper'?'#ff5537':'#ffaf82';ctx.lineWidth=(kind==='sniper'?2.5:2)/cameraZoom;ctx.stroke();}ctx.restore();};
 drawConvergenceClone=function(){if(!p?.blkMythic||drop>0||!relicArt.pilot)return;const a=p.echoAim??aim,dir=relicPilotDirection(),scale=GAME.presentation.pilotScale*.24,q=screenPoint(p.x-Math.sin(a)*13,p.y+Math.cos(a)*13);ctx.save();ctx.translate(q.x,q.y);ctx.globalAlpha=.68;ctx.drawImage(relicArt.pilot,(dir%4)*256+76,Math.floor(dir/4)*384+168,100,58,-52*scale,-192*scale,100*scale,58*scale);ctx.restore();};
 const spire=spireStyle;spireStyle=function(r){const style=spire(r);if(r.mega)return {...style,color:'#ffffff'};const roster=r.roster;if(roster)return {...style,color:GAME.probes[roster[1]]?.color||style.color};return style;};
 const paint=draw;draw=function(){paint();};
 const init=initPressureUI;initPressureUI=function(){init();const legend=document.querySelector?.('.memory-legend');if(legend)legend.textContent='3 FOUNDATIONS → 2 SPECIALIZATIONS → 1 MASTERY → SHARED APEX';designQA();$('reset-skills').onclick=resetMemorySkills;$('upgrade-bank').disabled=false;};
 const sound=playWeaponSound,cache=new Map();playWeaponSound=function(name){if(name==='block'&&audioCtx?.createBuffer){if(!audioMaster)warmSounds();const count=Math.min(8,p?.count||1);if(!cache.has(count)){const buffer=synthesizeSound('block'),data=buffer.getChannelData(0);if(count>1)for(let i=0;i<data.length;i++){const t=i/audioCtx.sampleRate,envelope=(1-Math.exp(-t*500))*Math.exp(-t*45);let harmonics=0;for(let h=2;h<=count;h++)harmonics+=Math.sin(t*2*Math.PI*110*h)/h;data[i]=Math.max(-.95,Math.min(.95,data[i]+harmonics*envelope*.018));}cache.set(count,buffer);}soundBank.set('block',cache.get(count));}return sound(name);};
}

function designQA(){if(typeof location==='undefined'||location.hostname!=='terminal.local'||location.hash!=='#qa')return;const bar=$('ring-qa');if(!bar?.append)return;for(const [name,fn] of [
['QA / V33 SUNSHARD',()=>{start();drop=0;need=Infinity;p.inv=1e6;acquireWeapon('SWP');p.legendRanks.refraction=3;p.swpMythic=true;p.sweepRange*=2;laser=true;Object.assign(drag,{x:-120,y:0});Object.assign(sweepAim,{ux:1,uy:0,ready:true});mouse.x=W*.75;mouse.y=H*.55;draw();toggleDeveloperPause();}],
['QA / V33 DRN',()=>{start();drop=0;need=Infinity;p.inv=1e6;acquireWeapon('DRN');p.weaponRanks.DRN=9;p.automation.DRN=true;p.legendRanks.diffraction=2;p.drnCount=5;deployDrone();droneAngle=.5;draw();toggleDeveloperPause();}],
['QA / V33 INDIVISIBLE',()=>{start();drop=0;need=Infinity;p.inv=1e6;runClock=time=900;designSpawnFinal();designFinalBoss.emerge=0;time+=4;designUpdateSpawns(.01);cameraZoom=cameraTarget=.85;draw();toggleDeveloperPause();}]
]){const b=document.createElement('button');b.textContent=name;b.onclick=fn;bar.append(b);}}
