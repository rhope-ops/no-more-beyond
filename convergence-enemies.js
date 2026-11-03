/* Formation AI stays on the swarm's staggered update path. Prime thinking is bounded. */
const shieldFieldGrid=new Map(),guardCandidates=[];let shieldFieldClock=0,primeClock=0,spawningEscort=false,allowCommander=false,ignoreConvergenceShield=false,lastShieldBlocked=false;

// Reconfiguration may be applied by several factory decorators. Preserve the
// first registration's order, remove duplicates, and retire demoted roles.
function syncProbeRegistration(list,e,active,limit){
 const first=list.indexOf(e);
 if(first<0){if(active&&list.length<limit)list.push(e);return;}
 for(let i=list.length-1;i>=first;i--)if(list[i]===e&&(!active||i!==first))list.splice(i,1);
}

function configureProbe(e,type,elite=e.elite,prime=false){
 if(type===2&&shieldEnemies.length>=192&&!shieldEnemies.includes(e))type=0;const d=GAME.probes[type];if(!d||e.bossKind>=0)return e;if(e.response)responseRecycle(e);
 e.type=type;e.elite=!!elite;e.prime=!!prime;responseEliteCount(e,e.elite||e.prime);e.rankName=prime?'PRIME':elite?'ELITE':'STANDARD';e.bodyScale=e.giant?e.bodyScale:1;
 const health=d.hp*enemyHealthScale()*(elite?GAME.elites.health:1)*(prime?2.3:1)*(e.giant===2?GAME.giants.colossusHp:e.giant===1?GAME.giants.monolithHp:1);
 e.hp=e.maxHp=health;e.r=d.radius*(elite?GAME.elites.scale:1)*(e.bodyScale||1);e.speed=e.baseSpeed=d.speed*(e.giant?.45:1);e.reflector=type===2;e.shieldAngle=Math.atan2(p.y-e.y,p.x-e.x);e.shieldMax=e.reflector?(320+d.hp*.5)*enemyHealthScale()*(prime?28:elite?18:1):0;e.shieldHP=e.shieldMax;e.shieldBrokenUntil=-1;e.shieldLastHit=-20;e.stasisUntil=-1;e.stasisStacks=0;e.formation=null;e.primeState='commit';e.primeReactAt=0;e.primeReadyAt=time+2;e.primeUntil=0;e.primeThreat=0;
 syncProbeRegistration(shieldEnemies,e,e.reflector,192);
 syncProbeRegistration(primeUnits,e,prime,CONVERGENCE.primeLimit);if(elite){e.speed*=GAME.response.elite.speedMultiplier;e.baseSpeed=e.speed;}if(e.response)e.response.id=-1;responseInitEnemy(e);return e;
}
function rebuildShieldFields(){shieldFieldGrid.clear();for(let i=shieldEnemies.length-1;i>=0;i--){const e=shieldEnemies[i];if(e.hp<=0||!e.reflector){shieldEnemies.splice(i,1);continue;}if(e.shieldHP<=0||e.captured||e.emerge>0)continue;const cx=Math.floor(e.x/128),cy=Math.floor(e.y/128);for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++){const key=x*65536+y;let b=shieldFieldGrid.get(key);if(!b)shieldFieldGrid.set(key,b=[]);if(b.length<6)b.push(e);}}}
function findBlockingShield(e,x,y){
 if(ignoreConvergenceShield||!e.reflector&&shieldEnemies.length===0)return null;
 if(e.reflector&&e.shieldHP>0){const dx=x-e.x,dy=y-e.y,d=Math.hypot(dx,dy)||1;if((dx*Math.cos(e.shieldAngle)+dy*Math.sin(e.shieldAngle))/d>Math.cos(responseShieldHalf(e)))return e;}
 const near=shieldFieldGrid.get(Math.floor(e.x/128)*65536+Math.floor(e.y/128));if(!near)return null;
 const dx=e.x-x,dy=e.y-y,d2=dx*dx+dy*dy;if(d2<1)return null;
 for(const q of near){if(q===e||q.hp<=0||q.shieldHP<=0||q.captured)continue;const qx=q.x-x,qy=q.y-y,t=(qx*dx+qy*dy)/d2;if(t<=0||t>=1)continue;const front=(x-q.x)*Math.cos(q.shieldAngle)+(y-q.y)*Math.sin(q.shieldAngle);if(front<=Math.hypot(x-q.x,y-q.y)*Math.cos(responseShieldHalf(q)))continue;if(segmentDistSq(q.x,q.y,x,y,e.x,e.y)<(q.r+20)**2)return q;}return null;
}
function convergenceDamage(e,amount,source=damageSource,x=p.x,y=p.y){
 lastShieldBlocked=false;if(e.hp<=0||amount<=0)return 0;const key=ringSource(source);
 const bonus=(e.type===6&&key==='NAM'||(e.type===1||e.type===5)&&key==='DRN'||e.type===7&&key==='SWP')?(e.elite?1.2:1.65):1;amount*=bonus;
 amount=responseArmorDamage(e,amount,key);amount=responseProtectedDamage(e,amount,key,source);const blocking=source==='cataclysm'?null:findBlockingShield(e,x,y),guard=blocking&&key!==(blocking.response?.shieldVulnerability??GAME.response.shield.vulnerabilities[blocking.type])?blocking:null;
 if(guard){guard.shieldLastHit=time;guard.shieldFlash=.15;const pressure=amount*(key==='CLR'?8*(p.designShieldPressure||1):1);guard.shieldHP=Math.max(0,guard.shieldHP-pressure);
  if(guard.shieldHP>0){lastShieldBlocked=true;sfx('bulwarkHit');return 0;}
  sfx('bulwarkBreak');
  guard.shieldBrokenUntil=time+(GAME.response.shield.broken);guard.shieldHP=0;
  addAftermath('blast',guard.x,guard.y,0,0,guard.r+28,'#9ed9dd',.4);
  if(legendRank('deltaP')&&key==='CLR'){
   // One-hop pressure only; never recursively propagates a fracture cascade.
   for(const other of shieldEnemies)if(other!==guard&&other.hp>0&&(other.x-guard.x)**2+(other.y-guard.y)**2<130**2){other.shieldHP=Math.max(0,other.shieldHP-pressure*.45);if(!other.shieldHP)other.shieldBrokenUntil=time+7;}
   scheduleCast({type:'circle',x:guard.x,y:guard.y,radius:100,damage:amount*.45,source:'clr',delay:.08});
  }
 }
 if(e.bossKind>=0&&e.shieldHP<=0)amount*=1.3;
 // Guaranteed kills in an unshielded, aura-free field need no overkill calculation.
 if(!auraSources.length&&!ringDamageFire&&amount>=e.hp){const dealt=e.hp;e.hp=0;damagePending+=dealt;weaponTotals[weaponIndex(source)]+=dealt;if((p[key+'Crit']||0)>0&&Math.random()<Math.min(1,p[key+'Crit'])){p.resonance=Math.min(20,(p.resonance||0)+1);p.resonanceUntil=time+2;}return dealt;}
 ignoreConvergenceShield=true;let result;try{result=ringDamage(e,amount,source,x,y);}finally{ignoreConvergenceShield=false;}
 if(key==='BLK'&&legendRank('stasisRounds')&&result>0){e.stasisStacks=Math.min(5,(time<e.stasisUntil?e.stasisStacks:0)+1);e.stasisUntil=time+1.8;e.stasisFactor=1-Math.min(.65,e.stasisStacks*.07*legendRank('stasisRounds'))*(e.bossKind>=0?.2:e.elite?.55:1);}
 return result;
}
function fireConclave(e){
 const d=Math.hypot(p.x-e.x,p.y-e.y)||1,angle=Math.atan2(p.y-e.y,p.x-e.x),count=e.elite?7:5;
 for(let j=0;j<count&&hostile.length<1800;j++){const a=angle+(j-(count-1)/2)*.09;hostile.push({x:e.x,y:e.y,vx:Math.cos(a)*205,vy:Math.sin(a)*205,life:4,age:0,kind:'pulse',sourceId:e.id,responseDamage:responseDamageFactor(e)});}
}

function reactPrime(e,dt){
 if(e.hp<=0||e.captured)return;e.primeUntil-=dt;
 if(e.primeState==='evade'){if(e.primeUntil<=0){e.primeState='commit';e.primeReadyAt=time+3.8;e.primeUntil=1.25;}return;}
 if(time<e.primeReadyAt||e.primeUntil>0)return;
 let threat=0,tx=0,ty=0;
 if(e.type===6){for(const n of namCores){if(n.stage!=='flight'||(e.x-n.b.x)**2+(e.y-n.b.y)**2>(n.radius+90)**2)continue;threat=n.id;tx=e.x-n.b.x;ty=e.y-n.b.y;break;}}
 else if(e.type===2&&clrHolding){const d=clrDirection();if(inCone(e.x,e.y,p.x,p.y,d.x,d.y,p.pathRange,Math.cos(clrHalfAngle())**2)){threat=1;tx=-d.y*(e.id%2?1:-1);ty=d.x*(e.id%2?1:-1);}}
 else if((e.type===1||e.type===5)&&droneLife>0&&Math.hypot(e.x-p.x,e.y-p.y)<wallRadius()+100){threat=2;tx=-(e.y-p.y);ty=e.x-p.x;}
 else if(e.type===7&&e.fire>2.5){threat=3;tx=-(e.y-p.y);ty=e.x-p.x;}
 if(!threat){e.primeThreat=0;return;}
 if(e.primeThreat!==threat){e.primeThreat=threat;e.primeReactAt=time+.3;return;}
 if(time<e.primeReactAt)return;const d=Math.hypot(tx,ty)||1;e.evadeX=tx/d;e.evadeY=ty/d;e.primeState='evade';e.primeUntil=.65;e.primeThreat=0;
}
function updateConvergenceWorld(dt){
 shieldFieldClock-=dt;if(shieldFieldClock<=0){shieldFieldClock=.25;rebuildShieldFields();}
 for(const e of shieldEnemies){if(e.hp<=0)continue;if(e.shieldHP<e.shieldMax&&time>=e.shieldBrokenUntil&&time-e.shieldLastHit>3)e.shieldHP=Math.min(e.shieldMax,(e.shieldHP||0)+e.shieldMax*.12*dt);}
 primeClock+=dt;if(primeClock>=.1){const step=primeClock;primeClock=0;for(let i=primeUnits.length-1;i>=0;i--){const e=primeUnits[i];if(e.hp<=0||!e.prime)primeUnits.splice(i,1);else reactPrime(e,step);}}
 for(let i=artilleryShells.length-1;i>=0;i--){const s=artilleryShells[i];s.life-=dt;if(s.life<=0&&!s.hit){s.hit=true;s.blast=.3;if((s.x-p.x)**2+(s.y-p.y)**2<(s.radius+p.radius)**2&&p.inv<=0){receivePlayerDamage(27,true);p.inv=.6;if(p.hp<=0)finish(false);}shake=Math.max(shake,5);}if(s.hit){s.blast-=dt;if(s.blast<=0)artilleryShells.splice(i,1);}}
 for(let i=formations.length-1;i>=0;i--){const g=formations[i];g.life-=dt;let live=0;for(let j=g.units.length-1;j>=0;j--){const e=g.units[j];if(e.hp<=0||e.formation!==g){g.units.splice(j,1);continue;}live++;}if(!live||g.life<=0){for(const e of g.units)e.formation=null;formations.splice(i,1);continue;}const dx=p.x-g.x,dy=p.y-g.y,d=Math.hypot(dx,dy)||1,target=g.type===7?560:g.type===6?340:0;if(d>target){const speed=g.type===7?30:g.type===6?46:85;g.x+=dx/d*dt*speed;g.y+=dy/d*dt*speed;}}
 formationClock+=dt;const interval=roundElapsed()<180?15:roundElapsed()<540?10:7;if(roundElapsed()>35&&formationClock>=interval){formationClock=0;const turn=Math.floor(roundElapsed()/interval)%3;if(turn===2){const groups=2+Math.min(4,Math.floor(roundElapsed()/180)),base=Math.random()*Math.PI*2;for(let j=0;j<groups;j++)spawnConvergenceFormation(7,{angle:base+j*.35,range:550+j%2*80});}else spawnConvergenceFormation(turn===0?6:1);}
 if(time>=nextCommanderAt){const live=auraSources.filter(e=>e.hp>0&&e.bossKind<0).length;if(live<2){const n=enemies.length;makeEnemy();if(enemies.length>n){const e=enemies.at(-1);configureProbe(e,Math.random()<.5?2:6,true);const a=Math.random()*Math.PI*2;e.x=p.x+Math.cos(a)*490;e.y=p.y+Math.sin(a)*490;e.emerge=0;allowCommander=true;assignAura(e);allowCommander=false;markGridDirty(e);}}nextCommanderAt=time+(time<240?75:55)+Math.random()*20;}
}

function installConvergenceEnemies(){
 Object.assign(GAME.probes[0],{weight:.52,hp:25});Object.assign(GAME.probes[1],{weight:.20,role:'Fast encirclement; DRN counter'});Object.assign(GAME.probes[2],{nick:'Bulwark',name:'Shield probe',weight:.10,unlock:45,hp:75,role:'Directional shield protects units behind; CLR rapidly fractures the shield'});GAME.probes[3].weight=0;GAME.probes[4].weight=.025;GAME.probes[5].weight=.08;
 GAME.probes.push({id:6,nick:'Conclave',name:'Barrage probe',weight:.025,unlock:35,radius:10,hp:44,speed:94,color:'#382e32',role:'Clumped synchronized angular barrages; NAM counter'},{id:7,nick:'Battery',name:'Artillery probe',weight:.008,unlock:65,radius:13,hp:100,speed:66,color:'#dc354b',role:'Scattered locked red artillery positions; SWP counter'});

 

 

 

 
}

/* recycle() steps from this module (formerly a wrapper layer); called in order by recycle(). */
function recycleBeforeConvergenceEnemies(list,i,pool){if(list===enemies){const e=list[i];responseRecycle(e);syncProbeRegistration(primeUnits,e,false,CONVERGENCE.primeLimit);syncProbeRegistration(shieldEnemies,e,false,192);e.formation=null;e.prime=false;e.reflector=false;}}


/* makeEnemy() step from this module: decorate the enemy just created. Called by makeEnemy() in index.html. */
function makeEnemyAfterConvergenceEnemies(e,boss,source){e.prime=false;e.formation=null;e.stasisUntil=-1;e.stasisFactor=1;e.shieldHP=e.shieldMax=0;e.rankName=e.elite?'ELITE':'STANDARD';if(boss)return;
  const idx=shieldEnemies.indexOf(e);if(idx>=0)shieldEnemies.splice(idx,1);e.reflector=false;
  const prime=!spawningEscort&&roundElapsed()>150&&e.elite&&primeUnits.length<CONVERGENCE.primeLimit&&Math.random()<.08;configureProbe(e,e.type,e.elite,prime);return;}
