/* SWP missile artillery. Legacy save/node IDs remain owned by progression;
   incompatible orbital cards are held by drafting until their editor replacements exist. */
const swpMissiles=[],swpMissilePool=[],swpTargets=[];
let swpGlow=null;
const swpAim={x:0,y:0,radius:0,screenX:0,screenY:0,hold:false,tracking:false};
const swpSample={x:0,y:0};

function swpBlocked(){pickupNotice='BLOCKED: SWP';pickupNoticeUntil=elapsed+2;}
function rightDown(e){
 mouse.x=e.clientX;mouse.y=e.clientY;
 // A cancellation never also starts another weapon with the same input.
 if(laser||dashAim||nabAim||pathAim||drnAim||clrHolding){cancelAim();mouse.down=false;return;}
 if(mouse.down||!hasWeapon('SWP')||state!=='play'||developerPaused||drop>0||laserEnergy<swpCapacity())return;
 if(liveOVR.active){swpBlocked();return;}
 const q=mouseWorld(e.clientX,e.clientY),S=GAME.abilities.sweep,dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
 // Only an in-arena cursor is pulled back into range. Outside selections keep
 // their real geometry, including rejection and partial-boundary waste.
 if(q.x*q.x+q.y*q.y<=RING.radius**2&&d>S.range){q.x=p.x+dx*S.range/d;q.y=p.y+dy*S.range/d;}
 Object.assign(swpAim,{x:q.x,y:q.y,radius:S.footMin,screenX:e.clientX,screenY:e.clientY,hold:!!meta.settings.swpHoldRelease,tracking:false});
 laser=true;mouse.down=false;lastClrClick=-10;
}
function swpPointerMove(e){if(!laser||e.clientX===swpAim.screenX&&e.clientY===swpAim.screenY)return;swpAim.tracking=true;swpTrackCursor(e.clientX,e.clientY);}
// Tyler, Nov 4: the footprint outline always passes through the cursor, clamped between
// the faint min/max outlines. The centre stays fixed; the radius follows the cursor's
// ground point every frame, so it stays true while the player or camera moves.
// Until the cursor first moves, the minimum stays (Q109: immediate LMB = minimum footprint).
function swpTrackCursor(x=mouse.x,y=mouse.y){
 const S=GAME.abilities.sweep,q=mouseWorld(x,y);
 swpAim.radius=Math.max(S.footMin,Math.min(S.footMax,Math.hypot(q.x-swpAim.x,q.y-swpAim.y)));
}
function rightUp(e){mouse.x=e.clientX;mouse.y=e.clientY;if(laser&&swpAim.hold&&state==='play'&&!developerPaused)convergenceSweepVolley(true);}
function swpSides(radius){
 const S=GAME.abilities.sweep,t=(S.footMax-radius)/(S.footMax-S.footMin),steps=S.footSides;
 return steps[Math.min(steps.length-1,Math.floor(Math.max(0,t)*(steps.length-1)+1e-9))];
}
function swpPolygonPath(x,y,r,n){ctx.beginPath();for(let i=0;i<n;i++){const a=i*Math.PI*2/n;ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}ctx.closePath();}
function swpFootprintIntersects(x,y,r,n){
 if(x*x+y*y<=RING.radius**2)return true;
 // A convex polygon intersects the arena iff its interior contains the origin,
 // or one of its edges comes within the arena radius. No circle approximation.
 let contains=true;
 for(let i=0;i<n;i++){
  const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,ax=x+Math.cos(a)*r,ay=y+Math.sin(a)*r,bx=x+Math.cos(b)*r,by=y+Math.sin(b)*r;
  if((bx-ax)*-ay-(by-ay)*-ax<0)contains=false;
  if(segmentDistSq(0,0,ax,ay,bx,by)<=RING.radius**2)return true;
 }
 return contains;
}
function swpAimValid(){const a=swpAim;return Math.hypot(a.x-p.x,a.y-p.y)<=GAME.abilities.sweep.range+1e-8&&swpFootprintIntersects(a.x,a.y,a.radius,swpSides(a.radius));}
function swpRandomPoint(out,x,y,r,n){
 // Equal-area triangle fan, then uniform barycentric sampling within its triangle.
 const a=Math.floor(Math.random()*n)*Math.PI*2/n,b=a+Math.PI*2/n,u=Math.sqrt(Math.random()),v=Math.random();
 out.x=x+r*u*((1-v)*Math.cos(a)+v*Math.cos(b));out.y=y+r*u*((1-v)*Math.sin(a)+v*Math.sin(b));return out;
}
function convergenceSweepVolley(manual=false){
 const S=GAME.abilities.sweep;
 if(!manual||!laser||!hasWeapon('SWP')||state!=='play'||developerPaused||drop>0)return 0;
 if(liveOVR.active||laserEnergy<swpCapacity()||!swpAimValid()||swpMissiles.length+S.missiles>GAME.shared.limits.shotLimit){swpBlocked();return 0;}
 const a=swpAim,n=swpSides(a.radius),damage=sweepDamage();
 // Admit the entire payload before paying. No rerolls, enemy targeting or refunds
 // for samples outside the arena. One object also owns its terminal explosion.
 for(let i=0;i<S.missiles;i++){
  swpRandomPoint(swpSample,a.x,a.y,a.radius,n);
  const m=swpMissilePool.pop()||{};
  Object.assign(m,{x:swpSample.x,y:swpSample.y,age:0,damage,radius:S.blast,spent:false,surface:false,impactHeight:0,wasted:swpSample.x**2+swpSample.y**2>RING.radius**2,
   height:Math.max(GAME.fx.swp.arc,(H/2+Math.abs((swpSample.x-p.x+swpSample.y-p.y)*.5)*cameraZoom+GAME.fx.swp.arc)/cameraZoom)});
  swpMissiles.push(m);
 }
 laserEnergy=0;laser=false;mouse.down=false;lastClrClick=-10;sfx('swpFire');return S.missiles;
}
function sweepDamage(){return GAME.abilities.sweep.damage*combatScale()*(p.swpAutoPower||1);}
function swpCapacity(){return GAME.abilities.sweep.energy;}
function swpExplosion(m,surfaceHeight=0){
 m.spent=true;m.age=0;m.surface=surfaceHeight>0;m.impactHeight=surfaceHeight;
 if(m.wasted)return;
 if(!m.surface&&!liveOVR.active){hitCircle(m.x,m.y,m.radius,m.damage,'sweep');return;}
 // The contact explosion replaces the ground hit. The ordinary blast radius
 // and damage remain, but the bubble's interior receives none of that damage.
 ringListInto(swpTargets,m.x,m.y,m.radius);
 for(const e of swpTargets){if(e.hp<=0||e.captured||e.emerge>0||liveOVR.active&&liveBubbleContains(e.x-p.x,e.y-p.y)||(e.x-m.x)**2+(e.y-m.y)**2>=m.radius**2)continue;damageEnemy(e,m.damage,'sweep',m.x,m.y);e.lastHit='sweep';e.hit=.1;}
 for(const h of hives.values()){if(h.destroyed||liveOVR.active&&liveBubbleContains(h.r.x-p.x,h.r.y-p.y))continue;if((h.r.x-m.x)**2+(h.r.y-m.y)**2<(m.radius+h.r.r)**2)hurtSpire(h,m.damage,'sweep');}
 swpTargets.length=0;
}
function swpDomeHeight(x,y){
 const z=cameraZoom,dx=x-p.x,dy=y-p.y,sx=(dx-dy)*.866*z,sy=(dx+dy)*.5*z,R=liveBubbleRadiusPx(),r2=R*R-sx*sx-sy*sy;
 return r2>0?Math.sqrt(r2)/z:0;
}
function updateConvergenceSweeps(dt){
 const S=GAME.abilities.sweep;
 if(laser&&swpAim.tracking)swpTrackCursor();
 for(let i=swpMissiles.length-1;i>=0;i--){const m=swpMissiles[i];m.age+=dt;
  if(!m.spent){const height=m.height*Math.max(0,1-m.age/S.returnTime),dome=liveOVR.active?swpDomeHeight(m.x,m.y):0;
   if(dome>0&&height<=dome)swpExplosion(m,dome);
   else if(m.age>=S.returnTime)swpExplosion(m);
  }else if(m.age>=GAME.fx.swp.blastLife){swpMissilePool.push(m);swpMissiles[i]=swpMissiles[swpMissiles.length-1];swpMissiles.pop();}
 }
}
function resetOrbital(){
 if(!swpGlow){swpGlow=document.createElement('canvas');swpGlow.width=swpGlow.height=48;const g=swpGlow.getContext('2d'),r=g.createRadialGradient(24,24,0,24,24,24);r.addColorStop(0,'#ffffff');r.addColorStop(.16,GAME.palette.sys);r.addColorStop(1,'#41e6ff00');g.fillStyle=r;g.fillRect(0,0,48,48);}
 while(swpMissiles.length)swpMissilePool.push(swpMissiles.pop());laser=false;swpAim.radius=GAME.abilities.sweep.footMin;
 clrWindup=0;clrBeam=null;clrClickAt=-10;swpAutoFx=drnAutoFx=swpAutoCount=drnAutoCount=0;autoTargets.length=0;p.autoSweep=false;p.autoDrone=false;
 const SA=GAME.abilities.sweep.auto;p.swpAutoCooldown=SA.cooldown;p.swpAutoPower=1;p.swpAutoLinks=SA.links;p.drnAutoCooldown=3;p.drnAutoPower=1;p.drnAutoLinks=1;swpAutoTimer=0;drnAutoTimer=0;p.drnCount=1;
}
function drawOrbitalSweep(){
 if(!swpMissiles.length)return;
 const F=GAME.fx.swp,S=GAME.abilities.sweep;ctx.save();
 // Positions use the screenCamera transform, so missile height is independent
 // of ground foreshortening. Batched trails/cores have no per-missile gradients.
 ctx.strokeStyle=GAME.palette.sys;ctx.lineWidth=F.trail*2/cameraZoom;ctx.beginPath();
 for(const m of swpMissiles){if(m.spent)continue;const x=W/2+.866*(m.x-p.x-m.y+p.y),y=H/2+.5*(m.x-p.x+m.y-p.y),h=m.height*(1-Math.min(1,m.age/S.returnTime));ctx.moveTo(x,y-h-F.trailLength);ctx.lineTo(x,y-h);}
 ctx.stroke();
 let glows=0;ctx.globalAlpha=F.glow;
 for(const m of swpMissiles){if(m.spent||glows>=F.glowLimit)continue;const x=W/2+.866*(m.x-p.x-m.y+p.y),y=H/2+.5*(m.x-p.x+m.y-p.y)-m.height*(1-Math.min(1,m.age/S.returnTime));ctx.drawImage(swpGlow,x-6,y-6,12,12);glows++;}
 ctx.globalAlpha=1;ctx.fillStyle='#ffffff';ctx.beginPath();
 for(const m of swpMissiles){if(m.spent)continue;const x=W/2+.866*(m.x-p.x-m.y+p.y),y=H/2+.5*(m.x-p.x+m.y-p.y),h=m.height*(1-Math.min(1,m.age/S.returnTime));ctx.moveTo(x+F.core,y-h);ctx.arc(x,y-h,F.core,0,Math.PI*2);}
 ctx.fill();
 for(const m of swpMissiles){if(!m.spent||m.wasted)continue;const x=W/2+.866*(m.x-p.x-m.y+p.y),y=H/2+.5*(m.x-p.x+m.y-p.y)-m.impactHeight,t=m.age/F.blastLife,r=m.radius*(.4+.6*t);ctx.globalAlpha=(1-t)*F.glow;if(glows<F.glowLimit){ctx.drawImage(swpGlow,x-r*1.4,y-r*.8,r*2.8,r*1.6);glows++;}ctx.globalAlpha=(1-t)*F.overlay;ctx.strokeStyle=GAME.palette.sys;ctx.lineWidth=2/cameraZoom;ctx.beginPath();ctx.ellipse(x,y,r*1.225,r*.707,0,0,Math.PI*2);ctx.stroke();if(t<.35){ctx.globalAlpha=(1-t/.35)*F.glow;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(x,y,r*1.225,r*.707,0,0,Math.PI*2);ctx.fill();}}
 ctx.restore();
}
function drawConvergenceSweepPreview(){
 if(!laser||!p)return;
 const a=swpAim,S=GAME.abilities.sweep,F=GAME.fx.swp,valid=swpAimValid();ctx.save();ctx.lineWidth=1/cameraZoom;
 ctx.strokeStyle=GAME.palette.sys;ctx.globalAlpha=F.overlay*.35;
 swpPolygonPath(a.x,a.y,S.footMin,swpSides(S.footMin));ctx.stroke();swpPolygonPath(a.x,a.y,S.footMax,swpSides(S.footMax));ctx.stroke();
 ctx.globalAlpha=F.overlay;ctx.strokeStyle=valid?GAME.palette.sys:GAME.palette.bone;swpPolygonPath(a.x,a.y,a.radius,swpSides(a.radius));ctx.stroke();
 // Red is reserved for hostile danger (artillery telegraphs), so invalid and out-of-bounds use neutral bone.
 // Arena clipping changes only the preview stroke, never the samples or radius.
 ctx.save();ctx.beginPath();ctx.rect(-RING.radius-S.range,-RING.radius-S.range,(RING.radius+S.range)*2,(RING.radius+S.range)*2);ctx.arc(0,0,RING.radius,0,Math.PI*2,true);ctx.clip('evenodd');ctx.strokeStyle=GAME.palette.bone;ctx.setLineDash([6/cameraZoom,4/cameraZoom]);swpPolygonPath(a.x,a.y,a.radius,swpSides(a.radius));ctx.stroke();ctx.restore();
 ctx.globalAlpha=1;ctx.strokeStyle='#ffffff';ctx.beginPath();ctx.moveTo(a.x-5,a.y);ctx.lineTo(a.x+5,a.y);ctx.moveTo(a.x,a.y-5);ctx.lineTo(a.x,a.y+5);ctx.stroke();ctx.restore();
}
function updateOrbital(dt){swpAutoFx=Math.max(0,swpAutoFx-dt);drnAutoFx=Math.max(0,drnAutoFx-dt);if(clrBeam){clrBeam.life-=dt;if(clrBeam.life<=0)clrBeam=null;}if(clrHolding)clrWindup=Math.min(clrChargeTime(),clrWindup+dt/timeScale());}
