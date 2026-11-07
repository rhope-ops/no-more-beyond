/* Autonomous response, NVN reserves and linked defenses. O-37/O-38 values are
   provisional in GAME.response. No install-time wrappers; owner systems call these steps. */
const RESPONSE={eliteRun:null,elites:0,eliteAt:-1e9,run:null,score:0,tier:0,intelligence:0,integral:0,seconds:0,kills:0,killRate:0,vx:0,vy:0,x:0,y:0,spawn:0,event:0,think:0,cursor:0,brainCursor:0,frozen:false,average:0,bossAge:0,bossPulse:0,learning:0};
const responseBrains=[],responseRanged=[],responseTelegraphs=[],responseTelegraphPool=[],responseSiphonFX=[],responseSiphonPool=[];
// One private math cache per existing pooled enemy; it lives and is reused with that object.
// Cache records are initialized at spawn/recycle, not allocated per link or steering tick.
const responseMathKey=Symbol('response math');
// sfx's default {} otherwise allocates for every failed as well as successful link attempt.
const responseSfxOptions=Object.freeze({});
function responseMathFor(e){let m=e[responseMathKey];if(!m){m={id:-1,cos:0,sin:0,brains:NaN,growth:NaN,exponent:NaN,factor:0};e[responseMathKey]=m;}if(m.id!==e.id){m.id=e.id;m.cos=Math.cos(e.id*2.399);m.sin=Math.sin(e.id*2.399);m.brains=NaN;}return m;}
function responseGrowth(b){const C=GAME.response.conclave,m=b[responseMathKey]||responseMathFor(b),brains=b.response.brains;if(m.brains!==brains||m.growth!==C.brainGrowth||m.exponent!==C.growthExponent){m.brains=brains;m.growth=C.brainGrowth;m.exponent=C.growthExponent;m.factor=Math.pow(1+C.brainGrowth*(brains-1),C.growthExponent);}return m.factor;}
function resetResponse(){Object.assign(RESPONSE,{run:p,score:0,tier:0,intelligence:0,integral:0,seconds:0,kills,killRate:0,vx:0,vy:0,x:p.x,y:p.y,spawn:0,event:0,think:0,cursor:0,brainCursor:0,frozen:false,average:0,bossAge:0,bossPulse:0,learning:0});responseBrains.length=responseRanged.length=0;while(responseSiphonFX.length)responseSiphonPool.push(responseSiphonFX.pop());while(responseTelegraphs.length)responseTelegraphPool.push(responseTelegraphs.pop());}
function responseInitEnemy(e){
 if(e.response&&e.response.id===e.id)return;e.response||={};const C=GAME.response,N=C.nvn;
 responseMathFor(e);
 e.response.id=e.id;e.response.born=time;e.response.intelligence=RESPONSE.intelligence;e.response.link=null;e.response.linkId=-1;e.response.next=null;e.response.head=null;e.response.links=0;e.response.brains=1;e.response.recruit=0;e.response.recruitCursor=-1;e.response.recruitMember=0;e.response.depth=1;e.response.recruitAt=time;e.response.recoverAt=0;e.response.healthBonus=1;e.response.shieldVulnerability=undefined;
 e.response.internalNVN=(e.bossKind>=0||e.indivisible||e.type===3?N.bossInternal:e.elite||e.prime?N.eliteInternal:N.internal)*(.75+hash(Number.isFinite(e.id)?e.id:0,913)*.5);e.response.linkReserve=N.link;
 e.response.externalMax=e.type===6?N.conclave:e.bossKind>=0||e.indivisible||e.type===3?N.bossExternal:e.prime?N.primeExternal:e.elite?N.eliteExternal:0;e.response.externalNVN=e.response.externalMax;e.response.linkNVN=0;e.response.blockedUntil=-1;e.response.updated=time;e.response.siphonStamp=-1;e.response.visualAt=-1;e.response.attackAt=time+C.elite.interval;e.response.committed=false;e.response.turn=e.shieldAngle||0;
 if(e.type===6&&!responseBrains.includes(e)&&responseBrains.length<C.conclave.brainLimit)responseBrains.push(e);
 if((e.type===4||e.type===7)&&!responseRanged.includes(e)&&responseRanged.length<C.rangedLimit)responseRanged.push(e);
}
function responseOwner(e){if(!e.response)return null;const b=e.response.link;return b&&b.id===e.response.linkId&&b.hp>0?b:null;}
function responseUnlink(e){if(!e.response)return;const b=e.response.link&&e.response.link.id===e.response.linkId?e.response.link:null;if(b){let prev=null,q=b.response.head;for(let i=0;q&&i<GAME.response.conclave.capacityLimit;i++){if(q===e){if(prev)prev.response.next=q.response.next;else b.response.head=q.response.next;b.response.links=Math.max(0,b.response.links-1);break;}prev=q;q=q.response.next;}}
 if(b&&e.type===6)b.response.brains=Math.max(1,b.response.brains-e.response.brains);e.response.link=null;e.response.linkId=-1;e.response.next=null;e.response.linkNVN=0;if(e.response.healthBonus>1){e.maxHp/=e.response.healthBonus;e.hp=Math.min(e.hp,e.maxHp);e.response.healthBonus=1;}}
function responseCapacity(b){const C=GAME.response.conclave;return Math.min(C.capacityLimit,Math.floor((C.initial+Math.max(0,time-b.response.born)/C.ageSeconds)*responseGrowth(b)));}
function responseLink(b,e){
 sfx('conclaveLink',responseSfxOptions);const C=GAME.response.conclave;responseInitEnemy(b);responseInitEnemy(e);const B=b.response,E=e.response;
 if(b===e||b.hp<=0||e.hp<=0||time<E.recoverAt||e.elite||e.prime||e.bossKind>=0||e.indivisible||e.type===3||e.emerge>0||responseOwner(b))return false;
 // Reject already-owned targets before recomputing capacity, preserving admission order.
 const old=responseOwner(e);if(old===b||old&&old.response.links>=B.links)return false;
 if(B.links>=responseCapacity(b))return false;
 // b has no owner (guard above), so its owner chain cannot contain e.
 if(e.type===6&&(B.links<=E.links||E.depth+1>C.depth))return false;
 responseUnlink(e);E.link=b;E.linkId=b.id;E.next=B.head;B.head=e;B.links++;E.linkNVN=E.linkReserve;E.healthBonus=C.health;e.maxHp*=C.health;e.hp*=C.health;
 if(e.type===6){B.brains=Math.min(C.brainLimit,B.brains+E.brains);B.depth=Math.max(B.depth,E.depth+1);}
 return true;
}
function responseRefreshNVN(e){responseInitEnemy(e);if(responseOwner(e)===null&&e.response.link)responseUnlink(e);
 if(e.hp<=0){while(e.response.head)responseUnlink(e.response.head);return;}
 const from=Math.max(e.response.updated,e.response.blockedUntil),dt=Math.max(0,time-from);e.response.updated=time;if(!e.elite&&!e.prime&&e.bossKind<0&&!e.indivisible&&e.type!==3||time<=e.response.blockedUntil)return;
 if(e.prime||e.bossKind>=0||e.indivisible||e.type===3)e.response.externalNVN=e.response.externalMax;else e.response.externalNVN=Math.min(e.response.externalMax,e.response.externalNVN+GAME.response.nvn.regen*dt);
}
// Live elite/prime count and last spawn time for music (system-music.js reads them; no enemy-array polling).
// Keyed to the run's player object so pooled enemies from an earlier run never skew the count.
function responseEliteCount(e,on){const R=RESPONSE;if(R.eliteRun!==p){R.eliteRun=p;R.elites=0;R.eliteAt=-1e9;}const was=e.eliteCounted===p;if(on===was)return;e.eliteCounted=on?p:null;R.elites=Math.max(0,R.elites+(on?1:-1));if(on){R.eliteAt=time;}}
function responseRecycle(e){responseEliteCount(e,false);if(!e.response)return;responseUnlink(e);while(e.response.head)responseUnlink(e.response.head);const i=responseBrains.indexOf(e);if(i>=0)responseBrains.splice(i,1);const j=responseRanged.indexOf(e);if(j>=0)responseRanged.splice(j,1);e.response.id=-1;}
function responseSiphon(e,n,dt,network=false,depth=0){
 if(e.hp<=0||e.emerge>0||depth>GAME.response.conclave.depth)return;responseInitEnemy(e);const C=GAME.response.nvn;
 if(e.response.siphonStamp!==time){responseRefreshNVN(e);e.response.siphonStamp=time;const k=1+designGain('namDeepSiphon'),a=Math.min(e.response.internalNVN,C.internalRate*k*dt),b=Math.min(e.response.externalNVN,C.externalRate*k*dt),l=Math.min(e.response.linkNVN,C.externalRate*k*dt);e.response.internalNVN-=a;e.response.externalNVN-=b;e.response.linkNVN-=l;e.response.linkReserve=Math.max(0,e.response.linkReserve-l);n.siphoned=(n.siphoned||0)+a+b+l;
  if(b+l>0&&responseSiphonFX.length<GAME.response.conclave.drawLinks&&time-(e.response.visualAt||-1)>.15){e.response.visualAt=time;const f=responseSiphonPool.pop()||{};Object.assign(f,{x:e.x,y:e.y,tx:n.b?.x??e.x,ty:n.b?.y??e.y,age:0,life:.35});responseSiphonFX.push(f);}
  if(e.response.link&&e.response.linkNVN<=1e-8)responseUnlink(e);}
 const remaining=n.stage==='vortex'?Math.max(0,namPullDuration()-(n.t||0)):C.siphonHold,delay=e.prime||e.bossKind>=0||e.indivisible||e.type===3?0:C.regenDelay;e.response.blockedUntil=Math.max(e.response.blockedUntil,time+remaining+delay);e.response.recoverAt=Math.max(e.response.recoverAt,time+remaining+GAME.response.conclave.recovery);
 if(network&&e.type===6){let q=e.response.head;for(let i=0;q&&i<GAME.response.conclave.capacityLimit;i++){const next=q.response.next;responseSiphon(q,n,dt,true,depth+1);q=next;}}
}
function responseRecruit(b,dt){
 if(b.hp<=0){while(b.response.head)responseUnlink(b.response.head);return;}responseRefreshNVN(b);const R=b.response;if(time<R.recoverAt||responseOwner(b))return;
 const C=GAME.response.conclave,capacity=responseCapacity(b),speed=responseGrowth(b);R.recruit=Math.min(capacity,R.recruit+dt*C.linksPerSecond*speed);
 // Initial recruitment fills a formation quickly, but never scans the full swarm per brain.
 if(time-R.born<C.initialWindow)R.recruit=Math.max(R.recruit,C.initial);
 const cells=Math.ceil(C.range/32),side=cells*2+1,total=side*side,cx=Math.floor(b.x/32),cy=Math.floor(b.y/32);if(R.recruitCursor<0)R.recruitCursor=Math.floor(total/2);let checked=0;
 for(let i=0;i<C.cellScans&&checked<C.scan&&R.recruit>=1&&R.links<capacity;i++){const slot=(R.recruitCursor++)%total,x=cx+slot%side-cells,y=cy+Math.floor(slot/side)-cells,bucket=enemyGrid.get(x*65536+y);if(!bucket)continue;
  for(let j=0;j<bucket.length&&checked<C.scan&&R.recruit>=1&&R.links<capacity;j++){checked++;const e=bucket[(R.recruitMember++)%bucket.length];if((e.x-b.x)**2+(e.y-b.y)**2<=C.range*C.range&&responseLink(b,e))R.recruit--;}}

}
function updateResponse(dt){
 if(!p||state!=='play'||drop>0||developerPaused)return;if(RESPONSE.run!==p)resetResponse();const R=RESPONSE,C=GAME.response;
 const rawX=(p.x-R.x)/Math.max(.001,livePlayerDt(dt)),rawY=(p.y-R.y)/Math.max(.001,livePlayerDt(dt));R.vx+=(rawX-R.vx)*(1-Math.exp(-dt/C.velocityWindow));R.vy+=(rawY-R.vy)*(1-Math.exp(-dt/C.velocityWindow));R.x=p.x;R.y=p.y;
 if(!R.frozen&&!designFinalBoss){R.killRate+=(Math.max(0,kills-R.kills)/Math.max(.001,dt)-R.killRate)*(1-Math.exp(-dt/C.killWindow));R.kills=kills;
  const expectedKills=C.expectedKills*(1+roundElapsed()/C.killGrowthSeconds),target=Math.min(C.thresholds.at(-1)*C.scoreHeadroom,Math.sqrt(Math.max(0,dps/Math.max(1,expectedDps()))*Math.max(0,R.killRate/expectedKills)));
  R.score+=(target-R.score)*(1-Math.exp(-dt/(target>R.score?C.rise:C.fall)));let tier=0;while(tier<C.thresholds.length-1&&R.score>=C.thresholds[tier+1])tier++;if(tier>R.tier)NMBHUD.critical('AGGRESSION INCREASED',C.names[tier],true);R.tier=tier;R.intelligence=tier/(C.names.length-1);R.integral+=R.intelligence*dt;R.seconds+=dt;
  R.spawn+=dt*R.intelligence*C.extraSpawns*Math.pow(1+spawnScheduleClock()/C.spawnGrowthSeconds,C.spawnGrowthExponent);let source=null;if(R.spawn>=1){let count=0;for(const h of hives.values())if(h.broken&&!h.destroyed&&time-h.brokenAt>=spireDoorDelay(h.r)&&!h.r.finalSpire&&h.r.spawnRole!=='boss'&&Math.random()<1/++count)source=h.r;}
  for(let i=0;source&&R.spawn>=1&&i<C.birthsPerFrame&&spawnBudget>0&&enemies.length<SWARM_LIMIT&&(hives.get(hiveKey(source))?.crawlers||0)<GAME.shared.limits.crawlersPerHive;i++){makeEnemy(false,source);spawnBudget--;R.spawn--;}
  R.spawn=Math.min(R.spawn,C.birthsPerFrame);R.event+=dt;if(R.event>=C.eventInterval/(1+R.intelligence*C.eventFrequency)){R.event=0;responseSwarmEvent();}
 }
 // Bound maintenance independently from the swarm size; bosses get prompt regeneration.
 for(let i=0;i<C.maintenance&&enemies.length;i++){const e=enemies[(R.cursor++)%enemies.length];if(!e.response)responseInitEnemy(e);if(e.response.externalMax>0||e.response.link)responseRefreshNVN(e);}
 for(const e of bossTargets)if(e.hp>0)responseRefreshNVN(e);
 // Recruitment runs on each brain's existing staggered swarm update, not an
 // additional all-brains pass. Distant brains therefore cost less than nearby ones.
 updateResponseTelegraphs(dt);if(R.frozen)updateResponseBoss(dt);
 for(let i=responseSiphonFX.length-1;i>=0;i--){const f=responseSiphonFX[i];f.age+=dt;if(f.age>=f.life){responseSiphonFX.splice(i,1);responseSiphonPool.push(f);}}
}
function responseSwarmEvent(){const C=GAME.response;if(designFinalBoss)return;let source=null;for(const h of hives.values())if(h.broken&&!h.destroyed&&time-h.brokenAt>=spireDoorDelay(h.r)&&!h.r.finalSpire&&h.r.spawnRole!=='boss'){source=h.r;break;}if(!source)return;
 const types=C.eventTypes,start=Math.floor(Math.random()*types.length),size=Math.round(C.eventSize*(1+RESPONSE.intelligence*C.eventSizeGain));let type=null;for(let j=0;j<types.length;j++){const candidate=types[(start+j)%types.length];if((candidate!==7||roundElapsed()>=GAME.spires.earlyTorrents.until)&&spawnScheduleClock()>=GAME.probes[candidate].unlock){type=candidate;break;}}if(type===null)return;let born=0;for(let i=0;i<size&&spawnBudget>0&&enemies.length<SWARM_LIMIT;i++){if(i%3===0){let count=0;for(const h of hives.values())if(h.broken&&!h.destroyed&&time-h.brokenAt>=spireDoorDelay(h.r)&&!h.r.finalSpire&&h.r.spawnRole!=='boss'&&Math.random()<1/++count)source=h.r;}if((hives.get(hiveKey(source))?.crawlers||0)>=GAME.shared.limits.crawlersPerHive)continue;const e=makeEnemy(false,source);if(!e)continue;configureProbe(e,type,e.elite,e.prime);responseInitEnemy(e);spawnBudget--;born++;}
 if(born)NMBHUD.notice(type===7?'TORRENT SWARM':type===4?'LANCER SWARM':'SWARM SURGE',born+' CONTACTS','danger');
}
function responseProgress(){const C=GAME.response,R=RESPONSE,lo=C.thresholds[R.tier],hi=C.thresholds[R.tier+1];return hi==null?1:Math.max(0,Math.min(1,(R.score-lo)/(hi-lo)));}
function responseLabel(){const C=GAME.response,R=RESPONSE,percent=Math.round(responseProgress()*100),key=R.tier*101+percent;if(R.labelKey!==key){R.labelKey=key;R.label='AGGRESSION · '+C.names[R.tier]+' '+(R.tier===C.names.length-1?'MAX':percent+'%');}return R.label;}
function responseReward(){return 1+RESPONSE.intelligence*GAME.response.rewardBonus;}
function responseArenaRadius(){return RESPONSE.frozen&&RESPONSE.average>=GAME.response.boss.highIntelligence?RING.radius*(1-GAME.response.boss.contraction*Math.min(1,RESPONSE.bossAge/GAME.response.boss.deadline)):RING.radius;}
function responseShieldHalf(e){const C=GAME.response.shield;return (e.prime?C.primeDegrees:e.elite?C.eliteDegrees:C.normalDegrees)*Math.PI/360;}
function responseDamageFactor(e){return (responseOwner(e)?GAME.response.conclave.damage:1)*(e.prime||e.elite?GAME.response.elite.damageMultiplier:1);}
function responseArmorDamage(e,amount,key){const C=GAME.response,pen=key==='BLK'&&designNode('blkActivation')?1-GAME.permanentNodes.roots.blkActivation.armorPen:1,armor=Math.min(C.armorCap,(C.armor[e.type]||0)+(e.elite||e.prime?C.elite.armorBonus:0))*pen,counter=C.counters[e.type];return amount*(1-armor*(key===counter?.1:1));} // D24f: BMR's root ignores 10% of armor
function responseProtectedDamage(e,amount,key,source){
 responseInitEnemy(e);if(e.type!==6||e.response.links<=0)return amount;const reduction=Math.min(.9,e.response.links*.3),absorbed=amount*reduction;
 // Interception damages actual linked defenders; it is not an invisible extra health pool.
 let q=e.response.head;while(q&&q.hp<=0){responseUnlink(q);q=e.response.head;}if(q)damageEnemy(q,absorbed,source,e.x,e.y);
 return amount*(1-reduction);
}
// Scratch is consumed immediately by the swarm update, before any callback can move another unit.
const responseMove={x:0,y:0};
function responseFormation(e,brain,dt){const m=e[responseMathKey]||responseMathFor(e),C=GAME.response.conclave,f=Math.min(1,dt*C.fluidity);responseMove.x=e.x+(brain.x+m.cos*C.orbit-e.x)*f;responseMove.y=e.y+(brain.y+m.sin*C.orbit-e.y)*f;}
function responseDeferMove(e,dt){
 const R=e.response;if(RESPONSE.intelligence!==0||!R||R.id!==e.id||R.committed&&R.intelligence!==0||e.type===6||e.reflector||e.elite||e.prime||e.knockTime>0||e.formation)return false;
 const brain=responseOwner(e);if(!brain)return false;
 if(!R.committed)R.intelligence=RESPONSE.intelligence;responseFormation(e,brain,dt);return true;
}
function responseSteer(e,dt){
 responseInitEnemy(e);const R=e.response;if(!R.committed)R.intelligence=RESPONSE.intelligence;const I=R.intelligence,C=GAME.response;
 if(e.type===6&&time>=R.recruitAt){const elapsed=Math.min(2,time-R.recruitAt+C.conclave.thinkInterval);R.recruitAt=time+C.conclave.thinkInterval;responseRecruit(e,elapsed);}
 if(e.reflector){const angle=Math.atan2(p.y-e.y,p.x-e.x),turn=Math.atan2(Math.sin(angle-e.shieldAngle),Math.cos(angle-e.shieldAngle));e.shieldAngle+=Math.max(-C.shield.turn*(1+I*C.shield.intelligenceTurn)*dt,Math.min(C.shield.turn*(1+I*C.shield.intelligenceTurn)*dt,turn));}
 const brain=responseOwner(e);if(brain){responseFormation(e,brain,dt);e.x=responseMove.x;e.y=responseMove.y;}
 if(I>0&&e.bossKind<0){const d=Math.hypot(p.x-e.x,p.y-e.y)||1,sign=e.id%2?1:-1;
  if(e.type===0||e.type===1||e.type===5){e.x+=-(p.y-e.y)/d*e.speed*I*C.flank*sign*dt;e.y+=(p.x-e.x)/d*e.speed*I*C.flank*sign*dt;}
  if(e.type===1||e.type===5){const x=p.x+RESPONSE.vx*C.interceptLead*I-e.x,y=p.y+RESPONSE.vy*C.interceptLead*I-e.y,n=Math.hypot(x,y)||1;e.x+=(x/n-(p.x-e.x)/d)*e.speed*I*dt;e.y+=(y/n-(p.y-e.y)/d)*e.speed*I*dt;}
  if(e.type===4){const m=e[responseMathKey]||responseMathFor(e);e.x+=m.cos*e.speed*I*C.scatter*dt;e.y+=m.sin*e.speed*I*C.scatter*dt;}
  if(e.type===2&&I>.5){let ally=null,best=C.conclave.range*C.conclave.range;for(let i=0;i<Math.min(16,responseRanged.length);i++){const q=responseRanged[(e.id+i)%responseRanged.length],dd=(e.x-q.x)**2+(e.y-q.y)**2;if(q.hp>0&&dd<best){ally=q;best=dd;}}if(ally){const dx=p.x-ally.x,dy=p.y-ally.y,n=Math.hypot(dx,dy)||1,tx=ally.x+dx/n*C.screenDistance-e.x,ty=ally.y+dy/n*C.screenDistance-e.y,len=Math.hypot(tx,ty)||1;e.x+=tx/len*Math.min(len,e.speed*I*dt);e.y+=ty/len*Math.min(len,e.speed*I*dt);}}
 }
 if(e.elite||e.prime)responseEliteAttack(e);return I;
}
function responseEliteAttack(e){const C=GAME.response.elite;if(e.response.committed||time<e.response.attackAt||responseTelegraphs.length>=C.limit||(e.x-p.x)**2+(e.y-p.y)**2>C.range*C.range)return;
 const q=responseTelegraphPool.pop()||{};Object.assign(q,{owner:e,id:e.id,x:p.x+RESPONSE.vx*C.prediction,y:p.y+RESPONSE.vy*C.prediction,fromX:e.x,fromY:e.y,age:0,life:C.warning/(1+e.response.intelligence*C.speed),radius:e.type===2?C.slamRadius:C.radius,line:e.type===4,hit:false});responseTelegraphs.push(q);sfx('telegraph',responseSfxOptions);e.response.committed=true;e.response.attackAt=time+C.interval;
}
function updateResponseTelegraphs(dt){const C=GAME.response.elite;for(let i=responseTelegraphs.length-1;i>=0;i--){const q=responseTelegraphs[i];q.age+=dt;if(!q.hit&&q.age>=q.life){q.hit=true;const e=q.owner;if(e.id===q.id)e.response.committed=false;if(e.hp>0&&e.id===q.id){const hit=q.line?segmentDistSq(p.x,p.y,q.fromX,q.fromY,q.x,q.y)<=q.radius*q.radius:(p.x-q.x)**2+(p.y-q.y)**2<=q.radius*q.radius;if(hit&&p.inv<=0){receivePlayerDamage(C.damage*responseDamageFactor(e),true,q.fromX,q.fromY);p.inv=C.invulnerable;if(p.hp<=0)finish(false);}}}if(q.age>q.life+C.fade){responseTelegraphs.splice(i,1);responseTelegraphPool.push(q);}}}
function drawResponse(){const C=GAME.response.elite;ctx.save();ctx.strokeStyle=GAME.palette.danger;ctx.lineWidth=2/cameraZoom;let budget=GAME.response.conclave.drawLinks;
 if(RESPONSE.frozen&&RESPONSE.average>=GAME.response.boss.highIntelligence){const radius=RING.radius*(1-GAME.response.boss.contraction*Math.min(1,RESPONSE.bossAge/GAME.response.boss.deadline));ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();}
 for(const b of responseBrains){if(b.hp<=0)continue;for(let q=b.response.head;q&&budget>0;q=q.response.next){if(q.hp<=0||!visible(q.x,q.y,60))continue;budget--;ctx.globalAlpha=.6;ctx.strokeStyle=GAME.palette.nvn;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(q.x,q.y);ctx.stroke();}}
 ctx.strokeStyle=GAME.palette.nvn;for(const f of responseSiphonFX){const t=f.age/f.life,x=f.x+(f.tx-f.x)*t,y=f.y+(f.ty-f.y)*t;ctx.globalAlpha=1-t;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(f.tx-x)*.25,y+(f.ty-y)*.25);ctx.stroke();}
 ctx.strokeStyle=GAME.palette.danger;for(const q of responseTelegraphs){ctx.globalAlpha=q.hit?Math.max(0,1-(q.age-q.life)/C.fade):.4+.5*q.age/q.life;ctx.beginPath();if(q.line){ctx.moveTo(q.fromX,q.fromY);ctx.lineTo(q.x,q.y);}else{ctx.moveTo(q.x+q.radius,q.y);ctx.arc(q.x,q.y,q.radius,0,Math.PI*2);}ctx.stroke();ctx.strokeStyle=GAME.palette.dangerCore;ctx.lineWidth=.6/cameraZoom;ctx.stroke();ctx.strokeStyle=GAME.palette.danger;ctx.lineWidth=2/cameraZoom;}ctx.restore();}
function responseFreezeBoss(e){responseInitEnemy(e);const R=RESPONSE;R.frozen=true;R.average=R.seconds?R.integral/R.seconds:R.intelligence;R.bossAge=R.bossPulse=0;e.response.bossIntelligence=R.average;e.designResistance={};NMBHUD.critical('INDIVISIBLE','RUN INTELLIGENCE '+Math.round(R.average*100)+'%',true);}
function updateResponseBoss(dt){const R=RESPONSE,C=GAME.response.boss,e=designFinalBoss;if(!e||e.hp<=0)return;R.bossAge+=dt;if(R.average<C.highIntelligence)return;
 const t=Math.min(1,R.bossAge/C.deadline),radius=RING.radius*(1-C.contraction*t);if(p.x*p.x+p.y*p.y>radius*radius){const d=Math.hypot(p.x,p.y)||1;p.x*=radius/d;p.y*=radius/d;}
 R.bossPulse+=dt;if(R.bossAge>=C.grace&&R.bossPulse>=C.pulseInterval){R.bossPulse=0;playerDamageModel(p.max*C.damageFraction);NMBHUD.notice('ARENA DISCHARGE','UNAVOIDABLE DAMAGE','danger');if(p.hp<=0)finish(false);}
 if(R.bossAge>=C.deadline){NMBHUD.critical('SELF-DESTRUCTION','MISSION FAILED',true);finish(false);}
}
function responseOVRExplosion(){const C=GAME.response.ovr,R=liveBubbleRadiusPx(),z=cameraZoom;for(const e of enemies){if(e.hp<=0||e.emerge>0)continue;const dx=e.x-p.x,dy=e.y-p.y,x=(dx-dy)*.866*z,y=(dx+dy)*.5*z,d=x*x+y*y;if(d>=R*R*C.innerRatio*C.innerRatio&&d<=R*R*C.outerRatio*C.outerRatio)damageEnemy(e,C.damage*combatScale(),'ovr',p.x,p.y);}}
function drawResponseOverlay(){if(!p)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(W/2+viewShakeX,H/2+viewShakeY);ctx.scale(cameraZoom,cameraZoom);ctx.transform(.866,.5,-.866,.5,0,0);ctx.translate(-p.x,-p.y);drawResponse();ctx.restore();}
