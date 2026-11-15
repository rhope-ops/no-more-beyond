/* DRN, Drone Array (T31, design.md section 6): a free passive sniper plus a linked polygon perimeter of drones.
   Conventional perimeter (no DRN root): free, timed deployment, then recharge from the end. Enhanced perimeter (root owned, D24):
   toggled, NVN activation + drain, slows and destroys ordinary rounds. Path ranks and milestones come from drafting.js / GAME.paths.
   State: droneLife > 0 means the perimeter is up (Infinity while enhanced); droneAge drives the grow-in; p.drnCd is the recharge. */
function beginDroneAim(){cancelAim();mouse.down=false;return deployDrone();}
function buildDroneArt(){if(droneSprite)return;droneSprite=document.createElement('canvas');droneSprite.width=droneSprite.height=80;let g=droneSprite.getContext('2d');g.translate(40,40);for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);g.fillStyle='#516e78';g.fillRect(10,-4,21,8);g.fillStyle='#bcddd6';g.fillRect(24,-7,7,14);g.fillStyle='#75f8df';g.fillRect(30,-3,4,6);g.restore()}g.fillStyle='#152c36';g.strokeStyle='#a8ded7';g.lineWidth=2;g.beginPath();g.moveTo(0,-15);g.lineTo(15,0);g.lineTo(0,15);g.lineTo(-15,0);g.closePath();g.fill();g.stroke();g.fillStyle='#b9fff4';g.fillRect(-4,-4,8,8);landingScorch=document.createElement('canvas');landingScorch.width=landingScorch.height=200;g=landingScorch.getContext('2d');g.translate(100,100);g.fillStyle='#07070ae0';g.beginPath();for(let i=0;i<16;i++){let a=i*Math.PI/8,r=35+hash(i,91)*12;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill();for(let i=0;i<12;i++){let a=i*2.399;g.strokeStyle=i%3?'#492b26':'#b46738';g.lineWidth=i%3?2:1;g.beginPath();g.moveTo(Math.cos(a)*24,Math.sin(a)*24);g.lineTo(Math.cos(a+.1)*55,Math.sin(a+.1)*55);g.lineTo(Math.cos(a)*90,Math.sin(a)*90);g.stroke()}}
let drnEnhanced=false,drnStep=0,drnDt=1/60,drnOvrAt=-1; // drnOvrAt: real time (elapsed) when OVR started, -1 outside OVR
// Pooled geometry: one vertex per drone (capped by GAME.abilities.drone.drawLimit), links join neighbours.
const drnVx=new Float64Array(64),drnVy=new Float64Array(64);
// Effective drone count: the base array plus every drone a card adds beyond the legacy single drone (p.drnCount starts at 1).
function droneCount(){const D=GAME.abilities.drone;return Math.min(D.drawLimit,D.drones+Math.max(0,Math.floor(p?.drnCount||1)-1));}
// Polygon rotation now: GAME.abilities.drone.angle plus spin x simulation time (the Administrator, Nov 8: the turning triangle of the Node Previewer).
function droneAngle0(){const D=GAME.abilities.drone;return D.angle+(D.spin||0)*time;}
function droneLinkCount(n){return n>=3?n:n===2?1:0;}
function droneVertices(){
 const D=GAME.abilities.drone,n=droneCount(),r=wallRadius();
 const a0=droneAngle0();for(let i=0;i<n;i++){const a=a0+i*Math.PI*2/n;drnVx[i]=p.x+Math.cos(a)*r;drnVy[i]=p.y+Math.sin(a)*r;}
 return n;
}
// True when a point lies inside the closed polygon (Kill Box). Analytic: no arrays, no per-frame allocation.
function droneInside(x,y){
 const n=droneCount(),r=wallRadius();if(n<3||r<=0)return false;
 const dx=x-p.x,dy=y-p.y,sector=Math.PI*2/n,a=Math.atan2(dy,dx)-droneAngle0(),m=((a%sector)+sector)%sector-sector/2;
 return Math.hypot(dx,dy)*Math.cos(m)<=r*Math.cos(Math.PI/n);
}
// Sniper target order (design.md section 6): the elite with the highest current health (furthest breaks ties), then the nearest ranged
// enemy, then the nearest ordinary enemy. No immunity check. Returns an enemy or null; scans the enemy list once per shot.
function droneSniperTarget(){
 const S=GAME.abilities.drone.sniper,r2=(p.drnRange*S.range)**2;let elite=null,eliteD=0,ranged=null,rangedD=0,near=null,nearD=0;
 for(let i=0;i<enemies.length;i++){const e=enemies[i];if(!(e.hp>0)||e.captured||e.emerge>0)continue;
  const d2=(e.x-p.x)**2+(e.y-p.y)**2;if(d2>r2||!autoVisible(e))continue;
  if(e.elite){if(!elite||e.hp>elite.hp||e.hp===elite.hp&&d2>eliteD){elite=e;eliteD=d2;}}
  else if(e.type===4||e.type>=6){if(!ranged||d2<rangedD){ranged=e;rangedD=d2;}}
  else if(!near||d2<nearD){near=e;nearD=d2;}}
 return elite||ranged||near;
}
function convergenceHunter(){
 const S=GAME.abilities.drone.sniper,target=droneSniperTarget();if(!target)return false;const n=droneCount(),a=time*S.spin+((p.hunterIndex=(p.hunterIndex||0)+1)%n)*Math.PI*2/n,x=p.x+Math.cos(a)*S.orbit,y=p.y+Math.sin(a)*S.orbit,d=Math.hypot(target.x-x,target.y-y)||1;
 sfx('drnSniper');designSnipers.push(takeDroneProjectile(x,y,(target.x-x)/d*S.speed,(target.y-y)/d*S.speed,Math.min(S.maxLife,(d+S.lifePad)/S.speed),p.drnDamage*S.damage*combatScale()*p.designSniperPower));return true;
}
// Damage a touching enemy once per hit interval. A fresh touch hits at once; an enemy on two links in one step is visited once (drnSeenStep).
function droneTouch(e,dps,scale,slow,dt){
 if(e.drnSeenStep===drnStep)return;const D=GAME.abilities.drone,fresh=e.drnSeenStep!==drnStep-1;e.drnSeenStep=drnStep;
 if(slow>0){ // the swarm already moved this step: undo the slowed fraction of its last step (only while touching)
  if(!fresh){const mx=e.x-e.drnPX,my=e.y-e.drnPY,lim=e.speed*dt*D.slowStepLimit+1;if(mx*mx+my*my<=lim*lim){e.x-=mx*slow;e.y-=my*slow;markGridDirty(e);}}
  e.drnPX=e.x;e.drnPY=e.y;}
 e.drnAcc=fresh?D.hitInterval:e.drnAcc+dt;
 if(e.drnAcc>=D.hitInterval-1e-9){e.drnAcc=Math.min(e.drnAcc-D.hitInterval,D.hitInterval);damageEnemy(e,dps*scale*D.hitInterval,'drn',p.x,p.y);}
}
// Perimeter damage scale: card damage relative to the base, shared combat scaling and wall power cards.
function dronePerimeterScale(){const D=GAME.abilities.drone;return p.drnDamage/D.damage*combatScale()*(p.designOrbitPower||1);}
// Hit test through the 32-unit enemy grid around each link; no all-enemy scan, no allocation.
function dronePerimeterDamage(dt){
 const D=GAME.abilities.drone,n=droneVertices(),links=droneLinkCount(n),enhanced=drnEnhanced,dps=enhanced?D.enhancedDps:D.dps,scale=dronePerimeterScale(),slow=enhanced?D.slow:0,pad=p.drnWidth+D.searchPad;
 drnStep++;
 for(let i=0;i<links;i++){
  const ax=drnVx[i],ay=drnVy[i],k=(i+1)%n,bx=drnVx[k],by=drnVy[k],x0=Math.floor((Math.min(ax,bx)-pad)/32),x1=Math.floor((Math.max(ax,bx)+pad)/32),y0=Math.floor((Math.min(ay,by)-pad)/32),y1=Math.floor((Math.max(ay,by)+pad)/32);
  for(let xx=x0;xx<=x1;xx++)for(let yy=y0;yy<=y1;yy++){const bucket=enemyGrid.get(xx*65536+yy);if(!bucket)continue;
   for(let j=0;j<bucket.length;j++){const e=bucket[j];if(!(e.hp>0)||e.captured||e.emerge>0||e.drnSeenStep===drnStep)continue;
    if(segmentDistSq(e.x,e.y,ax,ay,bx,by)<(e.r+p.drnWidth)**2)droneTouch(e,dps,scale,slow,dt);}}
 }
}
// Enhanced links destroy ordinary hostile rounds that cross them (artillery shells and ground zones are separate lists and are not touched).
// A round is tested along the step it just made; rounds that start inside and never cross a link are not blocked.
function designIntercept(){
 if(!p||!(droneLife>0)||!drnEnhanced||!hostile.length)return;
 const n=droneVertices(),links=droneLinkCount(n),rank=designShieldRank(),R=GAME.abilities.drone.intercept.reflect,dt=drnDt;
 for(let i=hostile.length-1;i>=0;i--){const b=hostile[i],px=b.x-b.vx*dt,py=b.y-b.vy*dt;let hit=false;
  for(let l=0;l<links&&!hit;l++){const k=(l+1)%n;hit=segmentCross(px,py,b.x,b.y,drnVx[l],drnVy[l],drnVx[k],drnVy[k]);}
  if(!hit)continue;
  if(rank>=2){const d=Math.hypot(b.vx,b.vy)||1;designReflections.push(takeDroneProjectile(b.x,b.y,-b.vx/d*R.speed,-b.vy/d*R.speed,R.life,p.drnDamage*combatScale()));if(designReflections.length>R.limit)releaseDroneProjectile(designReflections.shift());}
  recycle(hostile,i);}
}
// Perimeter ends (timeout, shutdown, empty NVN, OVR): Convergent Orbit fires one closing pulse; the shutdown cooldown applies to the enhanced form only.
function endDronePerimeter(){
 const D=GAME.abilities.drone,was=drnEnhanced;
 if(designNode('drnConvergentOrbit')){hitCircle(p.x,p.y,wallRadius(),(was?D.enhancedDps:D.dps)*D.hitInterval*D.convergentOrbit.damage*dronePerimeterScale(),'drn');p.designClosingLife=D.convergentOrbit.life;}
 droneLife=0;drnEnhanced=false;if(was)p.drnCd=D.shutdownCooldown;
}
function updateDrone(dt){
 if(!p)return;const D=GAME.abilities.drone;drnDt=dt; // the passive sniper is timed in design.js (p.hunterTimer) and keeps running in every state
 if(liveOVR.active){if(drnOvrAt<0)drnOvrAt=elapsed;}else drnOvrAt=-1;
 if(droneLife<=0)drnEnhanced=false;
 if(droneLife<=0)p.drnCd=Math.max(0,p.drnCd-liveCooldownDt(dt)); // conventional recharge starts when deployment ends
 if(droneLife>0){
  if(liveOVR.active)endDronePerimeter(); // OVR stops the active perimeter and its drain; it needs manual reactivation
  else{
   droneAge+=dt;
   if(drnEnhanced){p.nvn=Math.max(0,(p.nvn||0)-D.drain*(1-designGain('drnLowDrain'))*dt);if(p.nvn<=1e-9){p.nvn=0;endDronePerimeter();}}
   else{droneLife-=dt;if(droneLife<=0)endDronePerimeter();}
   if(droneLife>0)dronePerimeterDamage(dt);
  }
 }
 designIntercept();
}
function drawDrone(){
 if(!p||!hasWeapon('DRN'))return;const D=GAME.abilities.drone,modes=[];
 // OVR: the drones collapse onto the player over D.ovrCollapse s, then stay docked (hidden) until OVR ends
 const dock=drnOvrAt<0?1:Math.max(0,1-(elapsed-drnOvrAt)/D.ovrCollapse);if(!dock)return;
 if(droneLife<=0)modes.push([D.sniper.orbit*dock,time*D.sniper.spin,.8*Math.max(.4,dock),false]);
 else modes.push([wallRadius(),droneAngle0(),1,true]);
 if(p.designClosingLife>0)modes.push([wallRadius()*p.designClosingLife/D.convergentOrbit.life,droneAngle0(),1,true]);
 // Visual Tuner fx-drn defaults (GAME.fx.drn): a deployed perimeter is a linked polygon (outer glow + shimmering dashed core); drones are faceted diamonds with a white eye hovering over a ground shadow.
 const F=GAME.fx.drn,P=GAME.palette,z=1/cameraZoom,shadow=new Path2D(),hull=new Path2D(),eye=new Path2D(),pts=[];ctx.save();
 for(const [r,angle,scale,linked] of modes){const count=droneCount(),h=F.hover*scale;pts.length=0;
  for(let i=0;i<count;i++){const a=angle+i*Math.PI*2/count,q=screenPoint(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r),x=q.x,y=q.y-h,s=scale;pts.push(x,y);
   shadow.moveTo(q.x+4*s,q.y);shadow.ellipse(q.x,q.y,4*s,1.6*s,0,0,Math.PI*2);hull.moveTo(x,y-6*s);hull.lineTo(x-3.5*s,y);hull.lineTo(x,y+4*s);hull.lineTo(x+3.5*s,y);hull.closePath();eye.rect(x-.8*s,y-1.6*s,1.6*s,1.6*s)}
  if(linked&&count>1){const link=new Path2D(),links=droneLinkCount(count);for(let i=0;i<links;i++){const k=(i+1)%count;link.moveTo(pts[i*2],pts[i*2+1]);link.lineTo(pts[k*2],pts[k*2+1])}// Node Previewer look (the Administrator, Nov 8): one additive dashed link, marching; NVN colour while enhanced
   ctx.globalCompositeOperation='lighter';ctx.strokeStyle=drnEnhanced?P.nvn:P.sys;ctx.globalAlpha=.5;ctx.lineWidth=F.linkW;ctx.setLineDash([6,5]);ctx.lineDashOffset=-elapsed*30;ctx.stroke(link);ctx.setLineDash([]);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
  if(F.glow>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=F.glow;for(let i=0;i<count;i++)ctx.drawImage(relicGlow,pts[i*2]-8*scale,pts[i*2+1]-8*scale,16*scale,16*scale);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1}}
 ctx.fillStyle='rgba(0,0,0,.35)';ctx.fill(shadow);ctx.fillStyle='#0b1418';ctx.fill(hull);ctx.strokeStyle=P.sys;ctx.lineWidth=1.2*z;ctx.lineJoin='miter';ctx.stroke(hull);ctx.fillStyle='#ffffff';ctx.fill(eye);ctx.restore();
}
// Legacy card hook: Recurrence's "orbits" milestone has no meaning for the perimeter; kept harmless (smoke and card tests read it).
function drnOrbits(){return milestoneValue('DRN','recurrence','orbits',2);}
function resetDrone(){entryHeard=false;drnOvrAt=-1;const d=GAME.abilities.drone;droneLife=droneAge=droneAngle=droneTick=droneFireTick=0;drnEnhanced=false;drnStep=0;p.drnDamage=d.damage;p.drnRange=d.range;p.drnWidth=d.width;p.drnCooldown=d.cooldown;p.drnCd=0;p.drnDuration=d.duration;p.drnFire=0;p.drnFireDuration=d.fireDuration;buildDroneArt();}
// R: deploy (conventional: free and timed; enhanced: pays the activation, drains NVN) or, while the enhanced perimeter is up, toggle it off.
function deployDrone(){
 if(!hasWeapon('DRN')||state!=='play'||drop>0||liveOVR.active)return false;const D=GAME.abilities.drone;drnAim=false;
 if(droneLife>0){if(!drnEnhanced)return false;endDronePerimeter();sfx('drnDeploy');return true;}
 if(p.drnCd>0)return false;
 const enhanced=nvnEnhanced('DRN');if(enhanced&&!nvnPay('DRN'))return false;
 drnEnhanced=enhanced;droneLife=enhanced?Infinity:D.duration*(1+designGain('drnPersistentArray'));droneAge=0;drnStep+=2;
 if(!enhanced)p.drnCd=p.drnCooldown; // held while deployed; counts down from the end of deployment
 sfx('drnDeploy');return true;
}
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
