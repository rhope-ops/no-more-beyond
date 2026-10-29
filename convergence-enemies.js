/* Formation AI stays on the swarm's staggered update path. Prime thinking is bounded. */
const shieldFieldGrid=new Map(),guardCandidates=[];let shieldFieldClock=0,primeClock=0,spawningEscort=false,allowCommander=false,ignoreConvergenceShield=false,lastShieldBlocked=false;
function isRangedProbe(e){return e.type===4||e.type===6||e.type===7;}
function configureProbe(e,type,elite=e.elite,prime=false){
 if(type===2&&shieldEnemies.length>=192&&!shieldEnemies.includes(e))type=0;const d=GAME.probes[type];if(!d||e.bossKind>=0)return e;
 e.type=type;e.elite=!!elite;e.prime=!!prime;e.rankName=prime?'PRIME':elite?'ELITE':'STANDARD';e.bodyScale=e.giant?e.bodyScale:1;
 const health=d.hp*enemyHealthScale()*(elite?GAME.elites.health:1)*(prime?2.3:1)*(e.giant===2?GAME.giants.colossusHp:e.giant===1?GAME.giants.monolithHp:1);
 e.hp=e.maxHp=health;e.r=d.radius*(elite?GAME.elites.scale:1)*(e.bodyScale||1);e.speed=e.baseSpeed=d.speed*(e.giant?.45:1);e.reflector=type===2;e.shieldAngle=Math.atan2(p.y-e.y,p.x-e.x);e.shieldMax=e.reflector?(320+d.hp*.5)*enemyHealthScale()*(prime?28:elite?18:1):0;e.shieldHP=e.shieldMax;e.shieldBrokenUntil=-1;e.shieldLastHit=-20;e.stasisUntil=-1;e.stasisStacks=0;e.formation=null;e.primeState='commit';e.primeReactAt=0;e.primeReadyAt=time+2;e.primeUntil=0;e.primeThreat=0;
 if(e.reflector&&!shieldEnemies.includes(e)&&shieldEnemies.length<192)shieldEnemies.push(e);
 if(prime&&primeUnits.length<CONVERGENCE.primeLimit)primeUnits.push(e);return e;
}
function rebuildShieldFields(){shieldFieldGrid.clear();for(let i=shieldEnemies.length-1;i>=0;i--){const e=shieldEnemies[i];if(e.hp<=0||!e.reflector){shieldEnemies.splice(i,1);continue;}if(e.shieldHP<=0||e.captured||e.emerge>0)continue;const cx=Math.floor(e.x/128),cy=Math.floor(e.y/128);for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++){const key=x*65536+y;let b=shieldFieldGrid.get(key);if(!b)shieldFieldGrid.set(key,b=[]);if(b.length<6)b.push(e);}}}
function findBlockingShield(e,x,y){
 if(ignoreConvergenceShield||!e.reflector&&shieldEnemies.length===0)return null;
 if(e.reflector&&e.shieldHP>0){const dx=x-e.x,dy=y-e.y,d=Math.hypot(dx,dy)||1;if((dx*Math.cos(e.shieldAngle)+dy*Math.sin(e.shieldAngle))/d>-.57)return e;}
 const near=shieldFieldGrid.get(Math.floor(e.x/128)*65536+Math.floor(e.y/128));if(!near)return null;
 const dx=e.x-x,dy=e.y-y,d2=dx*dx+dy*dy;if(d2<1)return null;
 for(const q of near){if(q===e||q.hp<=0||q.shieldHP<=0||q.captured)continue;const qx=q.x-x,qy=q.y-y,t=(qx*dx+qy*dy)/d2;if(t<=0||t>=1)continue;const front=(x-q.x)*Math.cos(q.shieldAngle)+(y-q.y)*Math.sin(q.shieldAngle);if(front<=0)continue;if(segmentDistSq(q.x,q.y,x,y,e.x,e.y)<(q.r+20)**2)return q;}return null;
}
function convergenceDamage(e,amount,source=damageSource,x=p.x,y=p.y){
 lastShieldBlocked=false;if(e.hp<=0||amount<=0)return 0;const key=ringSource(source);
 const bonus=(e.type===6&&key==='NAM'||(e.type===1||e.type===5)&&key==='DRN'||e.type===7&&key==='SWP')?(e.elite?1.2:1.65):1;amount*=bonus;
 const guard=source==='cataclysm'?null:findBlockingShield(e,x,y);
 if(guard){guard.shieldLastHit=time;guard.shieldFlash=.15;const pressure=amount*(key==='CLR'?8:1);guard.shieldHP=Math.max(0,guard.shieldHP-pressure);
  if(guard.shieldHP>0){lastShieldBlocked=true;return 0;}
  guard.shieldBrokenUntil=time+(guard.bossKind>=0?9:guard.prime?6:8);guard.shieldHP=0;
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
 for(let j=0;j<count&&hostile.length<1800;j++){const a=angle+(j-(count-1)/2)*.09;hostile.push({x:e.x,y:e.y,vx:Math.cos(a)*205,vy:Math.sin(a)*205,life:4,age:0,kind:'pulse',sourceId:e.id});}
}
function launchArtillery(e){
 if(artilleryShells.length>=CONVERGENCE.artilleryLimit)return false;const radius=e.elite?61:46,travel=1.65,dx=(p.moveX||0)*p.speed*.35,dy=(p.moveY||0)*p.speed*.35,q=ringClampPoint({x:p.x+dx,y:p.y+dy},radius);
 artilleryShells.push({ax:e.x,ay:e.y,x:q.x,y:q.y,radius,life:travel,duration:travel,sourceId:e.id,blast:0});return true;
}
function spawnConvergenceFormation(type,options={}){
 if(formations.length>=CONVERGENCE.formationLimit)return null;const t=roundElapsed(),angle=options.angle??Math.random()*Math.PI*2,r=options.range??(type===7?590:500),group={id:++castJobSerial,type,x:options.x??p.x+Math.cos(angle)*r,y:options.y??p.y+Math.sin(angle)*r,phase:Math.random()*Math.PI*2,born:time,nextSalvo:time+2,units:[],life:90};ringClampPoint(group,70);
 const count=options.count??(type===6?Math.min(42,16+Math.floor(t/35)):type===7?2+Math.min(5,Math.floor(t/180)):Math.min(260,45+Math.floor(t*.22)));
 for(let i=0;i<count&&enemies.length<SWARM_LIMIT&&spawnBudget>0;i++){
  const before=enemies.length;makeEnemy();if(enemies.length===before)break;const e=enemies.at(-1);configureProbe(e,type,options.elites?true:e.elite,false);
  const a=i*2.399,spread=type===7?50:22+Math.sqrt(i)*6;e.x=group.x+Math.cos(a)*spread;e.y=group.y+Math.sin(a)*spread;e.emerge=0;e.formation=group;e.fire=group.nextSalvo+e.id%4*.045-time;e.formationOffsetX=e.x-group.x;e.formationOffsetY=e.y-group.y;group.units.push(e);markGridDirty(e);spawnBudget--;
 }
 if(group.units.length){formations.push(group);return group;}return null;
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
function updateConvergenceSwarm(dt){
 const list=enemies,player=p,px=p.x,py=p.y,tick=aiTick,sqrt=Math.sqrt,mark=markGridDirty,resolve=resolveRocks,shots=hostile,now=time,sine=swarmSine,live=liveVortices,pull=applyNabPull;
 const huge=list.length>30000,dense=list.length>10000;
 for(let i=0;i<list.length;i++){
  const e=list[i];if(e.hp<=0||e.captured||e.bossKind>=0)continue;
  const dx=px-e.x,dy=py-e.y,d2=dx*dx+dy*dy,stride=huge?(d2>1000000?32:d2>250000?16:d2>30000?8:4):dense?(d2>1000000?16:d2>250000?8:4):d2>1000000?8:d2>250000?4:list.length>1000?2:1;
  if((e.id&(stride-1))!==(tick&(stride-1)))continue;const step=dt*stride;
  if(e.emerge>0){e.emerge=e.hive?.destroyed?0:Math.max(0,e.emerge-step/e.crawlDuration);if(e.emerge===0){mark(e);if(e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);}continue;}
  if(e.knockTime>0){e.knockTime=Math.max(0,e.knockTime-step);e.x+=e.knockX*step;e.y+=e.knockY*step;const drag=Math.exp(-step*3);e.knockX*=drag;e.knockY*=drag;}
  else{
   const d=sqrt(d2)||1;let ux=dx/d,uy=dy/d,stutter=.85+Math.max(0,sine[((now*5+e.phase)*325.949)&2047])*.3;
   if(e.prime&&e.primeState==='evade'){ux=e.evadeX;uy=e.evadeY;stutter=1.6;}
   else if(e.formation){const g=e.formation,fx=g.x+e.formationOffsetX-e.x,fy=g.y+e.formationOffsetY-e.y,fd=sqrt(fx*fx+fy*fy)||1;if(g.type===1){ux=dx/d+fx/fd*.35;uy=dy/d+fy/fd*.35;}else{ux=fx/fd;uy=fy/fd;stutter*=Math.min(1,fd/18);}}
   else if(e.type===4&&d<390||e.type===6&&d<330||e.type===7&&d<550){const sign=e.id%2?1:-1,tx=ux;ux=-uy*.85*sign-tx*.25;uy=tx*.85*sign-uy*.25;}
   if(e.type===1){const z=sine[((now*7+e.phase)*325.949)&2047]*.8,ox=ux;ux-=uy*z;uy+=ox*z;}if(e.type===1||e.type===5)stutter*=1.2;
   const speed=e.speed*(now<e.stasisUntil?e.stasisFactor:1);e.x+=ux*speed*stutter*step;e.y+=uy*speed*stutter*step;e.fire-=step;
   if(d<780&&e.fire<=0){
    if(e.type===4&&shots.length<1800){shots.push({x:e.x,y:e.y,vx:dx/d*205,vy:dy/d*205,life:4,age:0,kind:'sniper',sourceId:e.id});e.fire=2.8+(e.id%5)*.1;}
    else if(e.type===6){fireConclave(e);e.fire=e.formation?Math.max(.2,3.8-(time-e.formation.born)%3.8):3.4;}
    else if(e.type===7){if(launchArtillery(e))e.fire=4.7+(e.id%3)*.18;else e.fire=.35;}
   }
  }
  if(live&&pull(e,step))continue;
  resolve(e,e.r*.7);
  // A couple of stable neighbors, rather than an all-pairs repulsion pass.
  const b=e.gridBucket;if(b&&b.length>1){for(let k=0;k<2;k++){const q=b[(e.id+k*7)%b.length];if(q===e||q.hp<=0||q.captured)continue;const x=e.x-q.x,y=e.y-q.y,d=x*x+y*y,min=e.r+q.r+5;if(d>0&&d<min*min){const len=sqrt(d),force=(min-len)*step*4/len;e.x+=x*force;e.y+=y*force;}}}
  if(!e.gridBucket||e.x<e.cellX||e.x>=e.cellX+32||e.y<e.cellY||e.y>=e.cellY+32)mark(e);
  if(e.hit>0)e.hit=Math.max(0,e.hit-step);
  if(d2<(e.r+player.radius)**2&&player.inv<=0){receivePlayerDamage(e.giant?40:e.prime?28:e.elite?24:14);player.inv=.65+(ringRank('phase5')?.25:0);shake=10;if(player.hp<=0){finish(false);return false;}}
 }
 return true;
}
function installConvergenceEnemies(){
 Object.assign(GAME.probes[0],{weight:.52,hp:25});Object.assign(GAME.probes[1],{weight:.20,role:'Fast encirclement; DRN counter'});Object.assign(GAME.probes[2],{nick:'Bulwark',name:'Shield probe',weight:.10,unlock:45,hp:75,role:'Directional shield protects units behind; CLR rapidly fractures the shield'});GAME.probes[3].weight=0;GAME.probes[4].weight=.025;GAME.probes[5].weight=.08;
 GAME.probes.push({id:6,nick:'Conclave',name:'Barrage probe',weight:.025,unlock:35,radius:10,hp:44,speed:94,color:'#382e32',role:'Clumped synchronized angular barrages; NAM counter'},{id:7,nick:'Battery',name:'Artillery probe',weight:.008,unlock:65,radius:13,hp:100,speed:66,color:'#dc354b',role:'Scattered locked red artillery positions; SWP counter'});
 GAME.ranks=['Standard','Elite','Prime','Boss'];GAME.commandAuras.maximumSources=8;GAME.commandAuras.ordinaryGap=[75,95];GAME.commandAuras.ordinaryNearbyLimit=2;RING.auraLimit=8;
 const aura=assignAura;assignAura=function(e,mask=0){if(!mask&&!allowCommander)return false;if(!(e.bossKind>=0)&&mask&AURA.INTERDICT){mask&=~AURA.INTERDICT;if(!mask)return false;}return aura(e,mask);};
 const make=makeEnemy;makeEnemy=function(...args){const n=enemies.length;make(...args);if(enemies.length===n)return;const e=enemies.at(-1);e.prime=false;e.formation=null;e.stasisUntil=-1;e.stasisFactor=1;e.shieldHP=e.shieldMax=0;e.rankName=e.elite?'ELITE':'STANDARD';if(args[0])return e;
  const idx=shieldEnemies.indexOf(e);if(idx>=0)shieldEnemies.splice(idx,1);e.reflector=false;
  const prime=!spawningEscort&&roundElapsed()>150&&e.elite&&primeUnits.length<CONVERGENCE.primeLimit&&Math.random()<.08;configureProbe(e,e.type,e.elite,prime);return e;};
 const release=recycle;recycle=function(list,i,pool){if(list===enemies){const e=list[i];const pi=primeUnits.indexOf(e);if(pi>=0)primeUnits.splice(pi,1);const si=shieldEnemies.indexOf(e);if(si>=0)shieldEnemies.splice(si,1);e.formation=null;e.prime=false;e.reflector=false;}return release(list,i,pool);};
 shieldBlocks=function(e,source,x=p.x,y=p.y){return source!=='cataclysm'&&!!findBlockingShield(e,x,y);};ringNabImmune=function(e){auraAt(e);return e.bossKind>=0||e.type===2&&e.shieldHP>0||e.ringImmune==='NAM';};
 damageEnemy=convergenceDamage;hitRifle=function(e,b,x,y){if(b.reflected)return;const n=b.hits?.size||0,power=1+(legendRank('shortDivision')*.25)*n;damageEnemy(e,b.damage*power,'block',x,y);if(lastShieldBlocked){b.reflected=true;b.vx=-b.vx;b.vy=-b.vy;b.damage=0;b.life=.18;}};
 const boss=spawnSiegeBoss;spawnSiegeBoss=function(kind=0,source=null){const e=boss(kind,source);if(!e)return e;e.prime=false;e.reflector=true;e.shieldAngle=Math.atan2(p.y-e.y,p.x-e.x);e.shieldMax=e.shieldHP=e.maxHp*(kind===1?2.2:1.5);e.shieldLastHit=-20;e.shieldBrokenUntil=-1;shieldEnemies.push(e);allowCommander=true;aura(e,kind===2?AURA.INTERDICT|AURA.SANCTUM|(roundElapsed()>=600?AURA.NULL:0):roundElapsed()>=600?AURA.ANCHOR|AURA.SANCTUM|AURA.NULL:AURA.FRENZY|AURA.SANCTUM);allowCommander=false;e.elite=false;
  const count=Math.min(48,16+Math.floor(roundElapsed()/90)*4);spawningEscort=true;for(let i=0;i<count&&enemies.length<SWARM_LIMIT;i++){const n=enemies.length;makeEnemy();if(enemies.length===n)break;const q=enemies.at(-1);configureProbe(q,[0,1,2,4,6,7][i%6],true,i<Math.min(3,Math.floor(roundElapsed()/240))&&primeUnits.length<CONVERGENCE.primeLimit);const a=i*2.399,r=100+Math.sqrt(i)*20;q.x=e.x+Math.cos(a)*r;q.y=e.y+Math.sin(a)*r;q.emerge=0;markGridDirty(q);}spawningEscort=false;return e;};
 updateSiegeSwarm=updateConvergenceSwarm;
}
