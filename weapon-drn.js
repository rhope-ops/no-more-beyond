/* DRN: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function beginDroneAim(){cancelAim();mouse.down=false;return deployDrone();}
function buildDroneArt(){if(droneSprite)return;droneSprite=document.createElement('canvas');droneSprite.width=droneSprite.height=80;let g=droneSprite.getContext('2d');g.translate(40,40);for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);g.fillStyle='#516e78';g.fillRect(10,-4,21,8);g.fillStyle='#bcddd6';g.fillRect(24,-7,7,14);g.fillStyle='#75f8df';g.fillRect(30,-3,4,6);g.restore()}g.fillStyle='#152c36';g.strokeStyle='#a8ded7';g.lineWidth=2;g.beginPath();g.moveTo(0,-15);g.lineTo(15,0);g.lineTo(0,15);g.lineTo(-15,0);g.closePath();g.fill();g.stroke();g.fillStyle='#b9fff4';g.fillRect(-4,-4,8,8);landingScorch=document.createElement('canvas');landingScorch.width=landingScorch.height=200;g=landingScorch.getContext('2d');g.translate(100,100);g.fillStyle='#07070ae0';g.beginPath();for(let i=0;i<16;i++){let a=i*Math.PI/8,r=35+hash(i,91)*12;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill();for(let i=0;i<12;i++){let a=i*2.399;g.strokeStyle=i%3?'#492b26':'#b46738';g.lineWidth=i%3?2:1;g.beginPath();g.moveTo(Math.cos(a)*24,Math.sin(a)*24);g.lineTo(Math.cos(a+.1)*55,Math.sin(a+.1)*55);g.lineTo(Math.cos(a)*90,Math.sin(a)*90);g.stroke()}}
function designDroneDamage(dt,micro=false){
 const D=GAME.abilities.drone,H=D.hit,r=wallRadius()*(micro?D.micro.radius/(p.designOrbitRadius||1):1),count=Math.max(1,p.drnCount||1),rings=p.drnMythic&&!micro?D.mythicRings:1;
 const damage=p.drnDamage*combatScale()*dt*D.damageRate*(micro?D.micro.damage:1)*(micro?p.designMicroPower:p.designOrbitPower);
 const list=ringListInto(drnScratch,p.x,p.y,r*H.searchScale+H.searchPad),a=(micro?-time*D.micro.spin:droneAngle);
 for(let i=0;i<list.length;i++){const e=list[i];if(e.hp<=0||e.captured||e.emerge>0)continue;let hits=0;const theta=Math.atan2(e.y-p.y,e.x-p.x)-a,near=Math.abs(Math.atan2(Math.sin(theta*count),Math.cos(theta*count)))/count,dist=Math.hypot(e.x-p.x,e.y-p.y);for(let j=0;j<rings;j++){const rr=r*(1+j*D.ringStep);if(Math.abs(dist-rr)<p.drnWidth+e.r+H.pad&&near<Math.min(Math.PI/count,H.arc+e.r/Math.max(H.arcMinRadius,rr)))hits++;}if(hits)damageEnemy(e,damage*hits,'drn',p.x,p.y);}
 list.length=0;
}
function convergenceHunter(){
 const S=GAME.abilities.drone.sniper,target=selectConvergenceTargets('hp',1,p.drnRange*S.range)[0];if(!target)return false;const a=time*S.spin+((p.hunterIndex=(p.hunterIndex||0)+1)%Math.max(1,p.drnCount))*Math.PI*2/Math.max(1,p.drnCount),x=p.x+Math.cos(a)*S.orbit,y=p.y+Math.sin(a)*S.orbit,d=Math.hypot(target.x-x,target.y-y)||1;
 sfx('drnSniper');designSnipers.push(takeDroneProjectile(x,y,(target.x-x)/d*S.speed,(target.y-y)/d*S.speed,Math.min(S.maxLife,(d+S.lifePad)/S.speed),p.drnDamage*S.damage*combatScale()*p.designSniperPower));return true;
}
function designIntercept(){
 if(!p)return;const manual=droneLife>0,micro=autoEnabled('DRN'),rank=designShieldRank(),I=GAME.abilities.drone.intercept,radius=manual?wallRadius()*(p.drnMythic?I.mythicRadius:1):wallRadius()*GAME.abilities.drone.micro.radius/(p.designOrbitRadius||1),enabled=manual&&time<(p.projectileNullUntil||0)||rank&&(manual||micro);
 if(!enabled)return;for(let i=hostile.length-1;i>=0;i--){const b=hostile[i],r=radius+I.pad,inside=(b.x-p.x)**2+(b.y-p.y)**2<=r*r;if(!inside)continue;
  if(rank>=2){const d=Math.hypot(b.vx,b.vy)||1;const R=I.reflect;designReflections.push(takeDroneProjectile(b.x,b.y,-b.vx/d*R.speed,-b.vy/d*R.speed,R.life,p.drnDamage*combatScale()*(manual?1:R.autoDamage)));if(designReflections.length>R.limit)releaseDroneProjectile(designReflections.shift());}recycle(hostile,i);
 }
}
function updateDrone(dt){
 p.drnCd=Math.max(0,p.drnCd-liveCooldownDt(dt));if(droneLife>0){const was=droneLife,active=Math.min(dt,was);droneLife=Math.max(0,was-dt);droneAge+=active;const D=GAME.abilities.drone;droneAngle+=active*Math.PI*2/D.orbitPeriod;droneTick+=active;if(droneTick>=D.tick){designDroneDamage(droneTick);droneTick=0;sfx('drnLaser');}if(!droneLife&&designNode('drnConvergentOrbit')){hitCircle(p.x,p.y,wallRadius(),p.drnDamage*combatScale()*D.convergentOrbit.damage,'drn');p.designClosingLife=D.convergentOrbit.life;}}
 if(autoEnabled('DRN')){p.microTick=(p.microTick||0)+dt;if(p.microTick>=GAME.abilities.drone.micro.tick){designDroneDamage(p.microTick,true);p.microTick=0;}}
 designIntercept();
}
function drawAutoDrone(){}

function drawConvergenceDronePreview(){}

function drawDrone(){
 if(!p)return;const D=GAME.abilities.drone,modes=[];if(hasWeapon('DRN')&&droneLife<=0)modes.push([D.sniper.orbit,time*D.sniper.spin,1,.8,false]);if(droneLife>0)modes.push([wallRadius(),droneAngle,p.drnMythic?D.mythicRings:1,1]);if(p.designClosingLife>0)modes.push([wallRadius()*p.designClosingLife/D.convergentOrbit.life,droneAngle,1,1]);if(autoEnabled('DRN'))modes.push([wallRadius()*D.micro.radius/(p.designOrbitRadius||1),-time*D.micro.spin,1,D.micro.drawScale]);const z=1/cameraZoom;
 ctx.save();for(const [r,angle,rings,scale,laser=true] of modes){const count=Math.max(1,Math.min(D.drawLimit,p.drnCount||1));for(let j=0;j<rings;j++)for(let i=0;i<count;i++){const a=angle+i*Math.PI*2/count,rr=r*(1+j*D.ringStep),q=screenPoint(p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr),size=19*z*scale;ctx.fillStyle='#e2faff';ctx.beginPath();ctx.ellipse(q.x,q.y,8*z*scale,4*z*scale,0,0,Math.PI*2);ctx.fill();if(laser)siegeBeam(q.x,q.y-22*z*scale,q.x,q.y,2*z*scale);ctx.drawImage(siegeDroneBody,q.x-size/2,q.y-size/2-22*z*scale,size,size);}}ctx.restore();
}




function drnOrbits(){return milestoneValue('DRN','recurrence','orbits',2);}

function resetDrone(){entryHeard=false;const d=GAME.abilities.drone,N=d.nodes;droneLife=droneAge=droneAngle=droneTick=droneFireTick=0;p.drnDamage=d.damage*(1+N.core*rank('drnCore'))*(rank('overclock')?N.overclock:1);p.drnRange=d.range*(1+N.optics*rank('drnOptics'))*(1+N.horizon*rank('horizon'))*(rank('autonomy')?N.autonomy:1);p.drnWidth=d.width;p.drnCooldown=d.cooldown*(1-N.cycle*rank('drnCycle'))*(1-N.convergence*rank('convergence'));p.drnCd=0;p.drnDuration=d.duration;p.drnFire=rank('drnPyre')?N.pyre:0;p.drnFireDuration=N.fireDuration;buildDroneArt()}



function deployDrone(){if(!hasWeapon('DRN')||state!=='play'||drop>0||p.drnCd>0)return false;drnAim=false;droneLife=drnOrbits()*GAME.abilities.drone.orbitPeriod;droneAge=droneAngle=droneTick=0;p.drnCd=p.drnCooldown;p.projectileNullUntil=time+GAME.abilities.drone.intercept.nullTime;designIntercept();sfx('drnDeploy');return true;}
// Reused candidate buffer for orbit damage (it ran every tick over the whole orbit area and allocated a new array each time).
const drnScratch=[];

// Both DRN round types have the same state contract. The free list uses the
// existing reflection storage budget; it never limits live sniper admission.
const drnProjectilePool=[];
function droneProjectilePoolLimit(){const limit=GAME.abilities.drone.intercept.reflect.limit;return Number.isFinite(limit)?Math.max(0,Math.floor(limit)):0;}
function takeDroneProjectile(x,y,vx,vy,life,damage){
 const limit=droneProjectilePoolLimit();if(drnProjectilePool.length>limit)drnProjectilePool.length=limit;
 const b=drnProjectilePool.pop()||{hits:new Set()};b.hits.clear();
 b.x=x;b.y=y;b.vx=vx;b.vy=vy;b.life=life;b.damage=damage;return b;
}
function releaseDroneProjectile(b){
 b.hits.clear();const limit=droneProjectilePoolLimit();
 if(drnProjectilePool.length>limit)drnProjectilePool.length=limit;
 if(drnProjectilePool.length<limit)drnProjectilePool.push(b);
}
function resetDroneProjectiles(){
 while(designReflections.length)releaseDroneProjectile(designReflections.pop());
 while(designSnipers.length)releaseDroneProjectile(designSnipers.pop());
}
// ringList builds a full snapshot before damage. A DRN round stops at its first
// collision, so find that target in the identical cell/bucket order before
// invoking any callback. No candidate array or shared scratch is needed.
function droneProjectileTarget(b,ox,oy){
 const x=(ox+b.x)/2,y=(oy+b.y)/2,r=Math.hypot(b.x-ox,b.y-oy)+60;
 const ax=Math.floor((x-r)/32),bx=Math.floor((x+r)/32),ay=Math.floor((y-r)/32),by=Math.floor((y+r)/32);
 for(let xx=ax;xx<=bx;xx++)for(let yy=ay;yy<=by;yy++){
  const bucket=enemyGrid.get(xx*65536+yy);if(!bucket)continue;
  for(const e of bucket){if(!(e.hp>0)||e.captured||e.emerge>0||b.hits.has(e.id))continue;
   if(segmentDistSq(e.x,e.y,ox,oy,b.x,b.y)<(e.r+3)**2)return e;}
 }
 return null;
}
function designProjectileStep(list,dt){
 for(let i=list.length-1;i>=0;i--){
  const b=list[i],ox=b.x,oy=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;
  const e=droneProjectileTarget(b,ox,oy);if(e){damageEnemy(e,b.damage,'drn',ox,oy);b.hits.add(e.id);b.life=0;}
  if(b.life<=0){list.splice(i,1);releaseDroneProjectile(b);}
 }
}
