/* SWP missile artillery. Legacy save/node IDs remain owned by progression;
   incompatible orbital cards are held by drafting until their editor replacements exist. */
const swpMissiles=[],swpMissilePool=[],swpTargets=[];
let swpGlow=null,swpStamp=null;
// One salvo flies at a time (cooldown > flight); its arc is fixed at launch and never follows the character.
const swpSalvo={age:9,n:0,lx:0,ly:0,cx:0,cy:0,h:0};
const swpAim={x:0,y:0,radius:0,screenX:0,screenY:0,hold:false,tracking:false};
const swpSample={x:0,y:0};

// Permanent-node geometry (T25b): Long Meridian (cast range), Far Incision + Wide Bracket (max footprint),
// Blast Shaping (blast radius), Second Rack (+missiles), Fast Return (flight time). Base values: GAME.abilities.sweep.
// T54 passive counter-missiles (design.md §6 SWP, D36; the Administrator Nov 8: one connected safe patch). They come with SWP itself (no card).
// When a barrage field appears, the pool (GAME.abilities.sweep.counters.pool, + the Interceptor Rack gain once that node exists) launches at
// once and cancels one connected patch of sites starting from the site nearest the player; at least `minLand` sites still strike. Interceptors
// reach their sites within `travel` s of simulation time (offscreen, no explosion). The whole pool recovers together `recovery` s after use and
// reserves nothing. No interception during OVR (§6 OVR). Cancelled cells keep cell.cut = the age at which they turn amber, then green.
const swpCounter={left:-1,recover:0,launches:[]};
function swpCounterPool(){return GAME.abilities.sweep.counters.pool+Math.round(designGain('swpInterceptorRack'));}
function resetSwpCounters(){swpCounter.left=swpCounterPool();swpCounter.recover=0;swpCounter.launches.length=0;}
function updateSwpCounters(dt){if(swpCounter.left<0)swpCounter.left=swpCounterPool();if(swpCounter.recover>0&&(swpCounter.recover-=dt)<=0)swpCounter.left=swpCounterPool();
 for(const l of swpCounter.launches)l.t+=dt;while(swpCounter.launches.length&&swpCounter.launches[0].t>.3)swpCounter.launches.shift();}
function swpInterceptField(v){const C=GAME.abilities.sweep.counters;if(!p||!hasWeapon('SWP')||liveOVR.active||swpCounter.left<=0)return 0;
 const mine=[];for(const s of artilleryShells)if(s.volley===v.id&&!s.hit&&!(s.cut>=0))mine.push(s);const k=Math.min(swpCounter.left,mine.length-C.minLand);if(k<=0)return 0;
 const step=GAME.enemyCombat.artillery.hex*Math.sqrt(3),touch=(a,b)=>Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-step)<1,dist=s=>Math.hypot(s.x-p.x,s.y-p.y);
 let seed=mine[0];for(const s of mine)if(dist(s)<dist(seed))seed=s;const patch=[seed];
 // grow by the site that touches the most of the patch (nearest the player on a tie), so 3 sites form a touching triangle
 while(patch.length<k){let best=null,bs=0;for(const s of mine){if(patch.includes(s))continue;let t=0;for(const q of patch)if(touch(q,s))t++;if(t>bs||t&&t===bs&&dist(s)<dist(best)){bs=t;best=s;}}if(!best)break;patch.push(best);}
 for(const s of patch)s.cut=s.age+C.travel*(.5+.5*Math.random());
 swpCounter.left-=patch.length;swpCounter.recover=C.recovery;for(let i=0;i<patch.length&&swpCounter.launches.length<8;i++)swpCounter.launches.push({t:0,a:(Math.random()-.5)*.9});
 return patch.length;}
function swpRange(){return GAME.abilities.sweep.range*(1+designGain('swpLongMeridian'));}
function swpFootMax(){return GAME.abilities.sweep.footMax*(1+designGain('swpFarIncision')+designGain('swpWideBracket'));}
function swpBlast(){return (nvnEnhanced('SWP')?GAME.permanentNodes.roots.swpActivation.blast:GAME.abilities.sweep.blast)*(1+designGain('swpBlastShaping'));} // D24c: enhanced blast 18
function swpMissileCount(){return GAME.abilities.sweep.missiles+designGain('swpSecondRack');}
function swpReturnTime(){return GAME.abilities.sweep.returnTime*(1-designGain('swpFastReturn'));}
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
 const range=swpRange();if(q.x*q.x+q.y*q.y<=RING.radius**2&&d>range){q.x=p.x+dx*range/d;q.y=p.y+dy*range/d;}
 Object.assign(swpAim,{x:q.x,y:q.y,radius:S.footMin,screenX:e.clientX,screenY:e.clientY,hold:!!meta.settings.swpHoldRelease,tracking:false});
 laser=true;mouse.down=false;lastClrClick=-10;
}
function swpPointerMove(e){if(!laser||e.clientX===swpAim.screenX&&e.clientY===swpAim.screenY)return;swpAim.tracking=true;swpTrackCursor(e.clientX,e.clientY);}
// the Administrator, Nov 4: the footprint outline always passes through the cursor, clamped between
// the faint min/max outlines. The centre stays fixed; the radius follows the cursor's
// ground point every frame, so it stays true while the player or camera moves.
// Until the cursor first moves, the minimum stays (Q109: immediate LMB = minimum footprint).
function swpTrackCursor(x=mouse.x,y=mouse.y){
 const S=GAME.abilities.sweep,q=mouseWorld(x,y);
 swpAim.radius=Math.max(S.footMin,Math.min(swpFootMax(),Math.hypot(q.x-swpAim.x,q.y-swpAim.y)));
}
function rightUp(e){mouse.x=e.clientX;mouse.y=e.clientY;if(laser&&swpAim.hold&&state==='play'&&!developerPaused)convergenceSweepVolley(true);}
function swpSides(radius){
 const S=GAME.abilities.sweep,max=swpFootMax(),t=(max-radius)/(max-S.footMin),steps=S.footSides;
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
function swpAimValid(){const a=swpAim;return Math.hypot(a.x-p.x,a.y-p.y)<=swpRange()+1e-8&&swpFootprintIntersects(a.x,a.y,a.radius,swpSides(a.radius));}
function swpRandomPoint(out,x,y,r,n){
 // Equal-area triangle fan, then uniform barycentric sampling within its triangle.
 const a=Math.floor(Math.random()*n)*Math.PI*2/n,b=a+Math.PI*2/n,u=Math.sqrt(Math.random()),v=Math.random();
 out.x=x+r*u*((1-v)*Math.cos(a)+v*Math.cos(b));out.y=y+r*u*((1-v)*Math.sin(a)+v*Math.sin(b));return out;
}
function convergenceSweepVolley(manual=false){
 const S=GAME.abilities.sweep;
 if(!manual||!laser||!hasWeapon('SWP')||state!=='play'||developerPaused||drop>0)return 0;
 if(liveOVR.active||laserEnergy<swpCapacity()||!swpAimValid()||swpMissiles.length+swpMissileCount()>GAME.shared.limits.shotLimit){swpBlocked();return 0;}
 if(!nvnCan('SWP')){nvnFailure=.6;return 0;} // D24a: enhanced SWP pays; without enough NVN it does not fire
 const a=swpAim,n=swpSides(a.radius),damage=sweepDamage(),count=swpMissileCount(),blast=swpBlast(),due=swpReturnTime();swpCastId++;
 // Admit the entire payload before paying. No rerolls, enemy targeting or refunds
 // for samples outside the arena. One object also owns its terminal explosion.
 for(let i=0;i<count;i++){
  swpRandomPoint(swpSample,a.x,a.y,a.radius,n);
  const m=swpMissilePool.pop()||{};
  Object.assign(m,{x:swpSample.x,y:swpSample.y,age:0,due,damage,radius:blast,spent:false,bomblet:false,cast:swpCastId,wasted:swpSample.x**2+swpSample.y**2>RING.radius**2,
  });
  swpMissiles.push(m);
 }
 swpPlanSalvo(a);nvnPay('SWP');
 laserEnergy=0;laser=false;mouse.down=false;lastClrClick=-10;sfx('swpFire');return count;
}
function sweepDamage(){return GAME.abilities.sweep.damage*combatScale()*(p.swpAutoPower||1)*(nvnEnhanced('SWP')?GAME.permanentNodes.roots.swpActivation.damage:1);} // D24c: enhanced x2
function swpCapacity(){return GAME.abilities.sweep.energy;}
function swpExplosion(m){
 m.spent=true;m.age=0;
 if(m.wasted)return;
 if(!m.bomblet){swpScorchAt(m);swpCluster(m);}
 if(!liveOVR.active){hitCircle(m.x,m.y,m.radius,m.damage,'sweep');return;}
 // Falling missiles are exempt from the OVR bubble (the Administrator, Nov 4): they land at their site on time.
 // The ordinary blast radius and damage remain, but the bubble's interior receives none of that damage.
 ringListInto(swpTargets,m.x,m.y,m.radius);
 for(const e of swpTargets){if(e.hp<=0||e.captured||e.emerge>0||liveBubbleContains(e.x-p.x,e.y-p.y)||(e.x-m.x)**2+(e.y-m.y)**2>=m.radius**2)continue;damageEnemy(e,m.damage,'sweep',m.x,m.y);e.lastHit='sweep';e.hit=.1;}
 for(const h of hives.values()){if(h.destroyed||liveBubbleContains(h.r.x-p.x,h.r.y-p.y))continue;if((h.r.x-m.x)**2+(h.r.y-m.y)**2<(m.radius+h.r.r)**2)hurtSpire(h,m.damage,'sweep');}
 swpTargets.length=0;
}
// Scorch Trace node (T25b): each missile impact burns its blast area for a short time. One damage tick per enemy per
// tick however many zones overlap it, and a new cast replaces the previous cast's zones (refresh, not stack).
const swpScorch=[],swpScorchPool=[];let swpCastId=0,swpScorchClock=0,swpScorchTick=0;
function swpScorchAt(m){
 if(!designNode('swpScorchTrace'))return;const T=GAME.permanentNodes.effects.swpScorchTrace;
 for(let i=swpScorch.length-1;i>=0;i--)if(swpScorch[i].cast!==m.cast){swpScorchPool.push(swpScorch[i]);swpScorch[i]=swpScorch[swpScorch.length-1];swpScorch.pop();}
 if(swpScorch.length>=T.limit)return;const z=swpScorchPool.pop()||{};Object.assign(z,{x:m.x,y:m.y,r:m.radius,life:T.life,cast:m.cast,damage:m.damage*T.damage*T.tick/T.life});swpScorch.push(z);
}
function updateSwpScorch(dt){
 if(!swpScorch.length){swpScorchClock=0;return;}const T=GAME.permanentNodes.effects.swpScorchTrace;swpScorchClock+=dt;const tick=swpScorchClock>=T.tick;if(tick){swpScorchClock-=T.tick;swpScorchTick++;}
 for(let i=swpScorch.length-1;i>=0;i--){const z=swpScorch[i];
  if(tick){ringListInto(swpTargets,z.x,z.y,z.r);for(const e of swpTargets){if(e.emerge>0||e.swpScorchTick===swpScorchTick||(e.x-z.x)**2+(e.y-z.y)**2>=z.r*z.r)continue;if(liveOVR.active&&liveBubbleContains(e.x-p.x,e.y-p.y))continue;e.swpScorchTick=swpScorchTick;damageEnemy(e,z.damage,'sweep',z.x,z.y);}swpTargets.length=0;}
  z.life-=dt;if(z.life<=0){swpScorchPool.push(z);swpScorch[i]=swpScorch[swpScorch.length-1];swpScorch.pop();}}
}
// Cluster Warheads capstone (T25b): bomblets scatter inside the missile's blast and explode after a short delay.
// They are ordinary pooled missile objects, so they share the pool and the shot limit; no flight is drawn for them.
function swpCluster(m){
 if(!designNode('swpClusterWarheads'))return;const C=GAME.permanentNodes.effects.swpClusterWarheads,lim=GAME.shared.limits.shotLimit;
 for(let k=0;k<C.count&&swpMissiles.length<lim;k++){const a=Math.random()*Math.PI*2,r=m.radius*Math.sqrt(Math.random()),x=m.x+Math.cos(a)*r,y=m.y+Math.sin(a)*r,b=swpMissilePool.pop()||{};
  Object.assign(b,{x,y,age:0,due:C.delay,damage:m.damage*C.damage,radius:C.blast,spent:false,bomblet:true,cast:m.cast,wasted:x*x+y*y>RING.radius**2,tx:.866*(x-y),ty:.5*(x+y)});swpMissiles.push(b);}
}
function updateConvergenceSweeps(dt){
 if(laser&&swpAim.tracking)swpTrackCursor();
 swpSalvo.age+=dt;updateSwpScorch(dt);
 for(let i=swpMissiles.length-1;i>=0;i--){const m=swpMissiles[i];m.age+=dt;
  if(!m.spent){if(m.age>=m.due)swpExplosion(m);}
  else if(m.age>=GAME.fx.swp.blastLife){swpMissilePool.push(m);swpMissiles[i]=swpMissiles[swpMissiles.length-1];swpMissiles.pop();}
 }
}
function resetOrbital(){
 if(!swpGlow){swpGlow=document.createElement('canvas');swpGlow.width=swpGlow.height=48;const g=swpGlow.getContext('2d'),r=g.createRadialGradient(24,24,0,24,24,24);r.addColorStop(0,'#ffffff');r.addColorStop(.16,GAME.palette.sys);r.addColorStop(1,'#41e6ff00');g.fillStyle=r;g.fillRect(0,0,48,48);}
 if(!swpStamp)swpStamp=swpBakeStamps();swpSalvo.age=9;swpSalvo.n=0;
 while(swpMissiles.length)swpMissilePool.push(swpMissiles.pop());while(swpScorch.length)swpScorchPool.push(swpScorch.pop());laser=false;swpAim.radius=GAME.abilities.sweep.footMin;
 clrWindup=0;clrBeam=null;clrClickAt=-10;swpAutoFx=drnAutoFx=swpAutoCount=drnAutoCount=0;autoTargets.length=0;p.autoSweep=false;p.autoDrone=false;
 const SA=GAME.abilities.sweep.auto;p.swpAutoCooldown=SA.cooldown;p.swpAutoPower=1;p.swpAutoLinks=SA.links;p.drnAutoCooldown=3;p.drnAutoPower=1;p.drnAutoLinks=1;swpAutoTimer=0;drnAutoTimer=0;p.drnCount=1;
}
/* T16 flight. Iso "screen" units without the camera offset: ix=.866(x-y), iy=.5(x+y); heights subtract from iy.
   One ballistic arc runs from the backpack L to the footprint centre C with apex h, fixed at launch. The climb is
   cosmetic (s 0 → 1-enter in launch.ascent). The return starts at the re-entry point R (s = enter, kept above the
   top of the screen): R→Qc→C is that arc's remaining parabola, and each missile flies its own parabola
   R_i→Q_i→T_i with R_i = R + an across-track offset (tight bundle) and Q_i = Qc + fan·(T_i−C), so the bundle
   re-enters angled along the arc and fans out at once. Linear time in q = constant acceleration = ballistic. */
function swpHash(n){const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);}
function swpArcHeight(ly,cy,top,P){const sI=P.enter,f=4*sI*(1-sI),need=(ly+(cy-ly)*Math.max(sI,1-sI)-top)/f;return Math.max(P.apex/cameraZoom,need);} // apex is screen px (tuner scale); the arc always clears the top edge
function swpPlanSalvo(a){
 const F=GAME.fx.swp,P=F.path,L=F.launch,S=GAME.abilities.sweep,ox=.866*(p.x-p.y),oy=.5*(p.x+p.y),lx=ox-3,ly=oy-L.pack,cx=.866*(a.x-a.y),cy=.5*(a.x+a.y);
 const h=swpArcHeight(ly,cy,oy-H/2/cameraZoom-P.margin,P),sI=P.enter,d=1-sI,rx=lx+(cx-lx)*sI,ry=ly+(cy-ly)*sI-4*h*sI*d,vx=cx-lx,vy=cy-ly-4*h*(1-2*sI),qcx=rx+vx*d/2,qcy=ry+vy*d/2,vl=Math.hypot(vx,vy)||1;
 const count=swpMissileCount();Object.assign(swpSalvo,{age:0,n:count,lx,ly,cx,cy,h});
 for(let i=swpMissiles.length-count;i<swpMissiles.length;i++){const m=swpMissiles[i],tx=.866*(m.x-m.y),ty=.5*(m.x+m.y),j=(Math.random()-.5)*P.cone;
  m.tx=tx;m.ty=ty;m.rx=rx-vy/vl*j;m.ry=ry+vx/vl*j;m.qx=qcx+P.fan*(tx-cx);m.qy=qcy+P.fan*(ty-cy);m.flick=Math.random()*9;}
}
function swpBakeStamps(){
 const F=GAME.fx.swp,B=F.body,E=F.exhaust,sys=GAME.palette.sys,K=4,mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c;};
 // body: nose DOWN at the bottom; fins at the tail
 const span=B.width*(1+B.fins),bw=(span+2)*K,bh=(B.len+2)*K,body=mk(bw,bh),g=body.getContext('2d'),cx=bw/2,top=K,L=B.len*K,w=B.width*K/2,nl=L*B.nose,fin=L*.32,fs=span*K/2;
 const hull=()=>{g.beginPath();g.moveTo(cx-w,top);g.lineTo(cx+w,top);g.lineTo(cx+w,top+L-nl);g.lineTo(cx,top+L);g.lineTo(cx-w,top+L-nl);g.closePath();};
 const fins=()=>{g.beginPath();g.moveTo(cx-w,top+fin);g.lineTo(cx-fs,top-K*.2);g.lineTo(cx-w,top);g.closePath();g.moveTo(cx+w,top+fin);g.lineTo(cx+fs,top-K*.2);g.lineTo(cx+w,top);g.closePath();};
 g.lineJoin='round';g.strokeStyle=`rgba(5,7,10,${B.outline})`;g.lineWidth=K*.9;hull();g.stroke();fins();g.stroke();
 fins();g.fillStyle='#8fb1bf';g.fill();
 hull();const q=g.createLinearGradient(cx-w,0,cx+w,0);q.addColorStop(0,'#c9d6de');q.addColorStop(.45,'#ffffff');q.addColorStop(1,'#8ea3b0');g.fillStyle=q;g.fill();
 g.save();hull();g.clip();g.globalAlpha=B.band;g.fillStyle=sys;g.fillRect(cx-w,top+L-nl-L*.16,w*2,L*.11);g.restore();
 g.beginPath();g.moveTo(cx-w,top+L-nl);g.lineTo(cx,top+L);g.lineTo(cx+w,top+L-nl);g.closePath();g.fillStyle='#8df0ff';g.fill();
 g.fillStyle='#ffffff';g.beginPath();g.arc(cx,top+L-K*.5,K*.45,0,Math.PI*2);g.fill();
 // trail: flame at the bottom (meets the tail), exhaust fading upward. Three flicker variants, each pre-composited
 // with the body into ONE stamp so a missile is a single drawImage (no composite switches, no per-frame paths).
 const puff=mk(64,64),k=puff.getContext('2d'),r=k.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(214,224,230,.85)');r.addColorStop(.6,'rgba(170,184,194,.4)');r.addColorStop(1,'rgba(150,164,174,0)');k.fillStyle=r;k.fillRect(0,0,64,64);
 const frames=[],tw=Math.max(2,E.trailW*3)*K,cw=Math.max(tw,bw);let ch=0,nose=0;
 for(const fl of [1-E.flicker*.3,1,1+E.flicker*.3]){const th=Math.max(1,E.trail+E.flame)*K*fl,fy=th-E.flame*K*fl,over=E.flame*.35*K,c=mk(cw,th-over+bh),h=c.getContext('2d'),x0=(cw-tw)/2;
  const e=h.createLinearGradient(0,0,0,fy);e.addColorStop(0,'rgba(65,230,255,0)');e.addColorStop(1,'rgba(122,236,255,.6)');h.fillStyle=e;h.beginPath();h.moveTo(x0+tw/2-E.trailW*K*.15,0);h.lineTo(x0+tw/2+E.trailW*K*.15,0);h.lineTo(x0+tw/2+E.trailW*K/2,fy);h.lineTo(x0+tw/2-E.trailW*K/2,fy);h.closePath();h.fill();
  const f=h.createLinearGradient(0,fy,0,th);f.addColorStop(0,'rgba(255,255,255,.95)');f.addColorStop(.5,'rgba(179,245,255,.9)');f.addColorStop(1,'rgba(65,230,255,.2)');h.fillStyle=f;h.beginPath();h.moveTo(x0+tw/2-B.width*K*.42,th);h.quadraticCurveTo(x0+tw/2,th-E.flame*K*fl*.15,x0+tw/2+B.width*K*.42,th);h.lineTo(x0+tw/2,fy-K*.2);h.closePath();h.fill();
  // body top edge sits at the tail (stamp y = th-over-K, since the body canvas has a K margin above the tail)
  h.drawImage(body,(cw-bw)/2,th-over-K);frames.push(c);if(c.height>ch)ch=c.height;nose=c.height-K;}
 // anchor: nose tip of each frame, in stamp px; all frames are drawn at 1/K scale
 return {frames,puff,K,cw,anchors:frames.map(c=>c.height-K-(bh-K-L)),nose:1+B.len};
}
// one missile, nose at (x,y), heading (dx,dy): a single pre-composited stamp under a direct transform (base = the
// screenCamera matrix, read once per frame), culled when off view. No save/restore per missile.
const swpView={a:1,b:0,c:0,d:1,e:0,f:0,x0:0,x1:0,y0:0,y1:0};
function swpBeginMissiles(){const m=ctx.getTransform(),z=cameraZoom,pad=40;Object.assign(swpView,{a:m.a,b:m.b,c:m.c,d:m.d,e:m.e,f:m.f,x0:W/2-W/2/z-pad,x1:W/2+W/2/z+pad,y0:H/2-H/2/z-pad,y1:H/2+H/2/z+pad});}
function swpDrawMissile(x,y,dx,dy,flick){const V=swpView;if(x<V.x0||x>V.x1||y<V.y0||y>V.y1)return false;const T=swpStamp,i=flick<.33?0:flick<.66?1:2,img=T.frames[i],l=Math.hypot(dx,dy)||1,cs=dy/l,sn=-dx/l,k=1/T.K;
 // rotate so stamp +y (nose) points along (dx,dy): angle = atan2(dy,dx) - 90°
 ctx.setTransform(V.a*cs+V.c*sn,V.b*cs+V.d*sn,-V.a*sn+V.c*cs,-V.b*sn+V.d*cs,V.a*x+V.c*y+V.e,V.b*x+V.d*y+V.f);
 ctx.drawImage(img,-T.cw/2*k,-T.anchors[i]*k,T.cw*k,img.height*k);return true;}
function swpArcPoint(o,lx,ly,tx,ty,h,s){o.x=lx+(tx-lx)*s;o.y=ly+(ty-ly)*s-4*h*s*(1-s);o.dx=tx-lx;o.dy=ty-ly-4*h*(1-2*s);return o;}
const swpPt={x:0,y:0,dx:0,dy:0};
function drawOrbitalSweep(){
 const F=GAME.fx.swp,S=GAME.abilities.sweep,V=swpSalvo,L=F.launch;
 const aiming=laser&&p&&swpAimValid(),climbing=V.age<Math.max(L.ascent+.05,L.puffLife*1.3);
 if(!swpMissiles.length&&!aiming&&!climbing&&!swpScorch.length)return;
 if(!swpStamp)swpStamp=swpBakeStamps();
 const ox=W/2-.866*(p.x-p.y),oy=H/2-.5*(p.x+p.y),now=performance.now()/1000;ctx.save();
 if(swpScorch.length){const T=GAME.permanentNodes.effects.swpScorchTrace;ctx.fillStyle=GAME.palette.sys;for(const z of swpScorch){const x=ox+.866*(z.x-z.y),y=oy+.5*(z.x+z.y),k=z.life/T.life;ctx.globalAlpha=.16*k*(.8+.2*Math.sin(now*19+z.x));ctx.beginPath();ctx.ellipse(x,y,z.r*1.225,z.r*.707,0,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}
 if(aiming)swpDrawAimPreview(ox,oy,now);
 // launch: puff and flash at the backpack (stateless in salvo age, bounded by launch.puffs)
 if(climbing){const T=swpStamp,bx=ox+V.lx,by=oy+V.ly;ctx.globalAlpha=1;
  if(V.age<.12){ctx.globalAlpha=L.flash*(1-V.age/.12);ctx.globalCompositeOperation='lighter';ctx.drawImage(swpGlow,bx-14,by-14,28,28);ctx.globalCompositeOperation='source-over';}
  for(let i=0;i<L.puffs;i++){const life=L.puffLife*(.7+.6*swpHash(i*5.3)),k=V.age/life;if(k>=1)continue;const an=swpHash(i*2.1)*Math.PI*2,d=L.puffSize*(.6+k*1.4),r=L.puffSize*(.5+k*.9);ctx.globalAlpha=(1-k)*.9;ctx.drawImage(T.puff,bx+Math.cos(an)*d*.9-r,by+4+Math.sin(an)*d*.45+k*3-r,r*2,r*2);}
  ctx.globalAlpha=1;
  // cosmetic climb along the shared arc, already pitched toward the footprint
  const sOut=1-F.path.enter;swpBeginMissiles();
  for(let i=0;i<V.n;i++){const k=(V.age-i*.004)/L.ascent;if(k<0||k>=1)continue;swpArcPoint(swpPt,V.lx,V.ly,V.cx,V.cy,V.h,sOut*k);const j=(swpHash(i*9.1)-.5)*F.path.cone,l=Math.hypot(swpPt.dx,swpPt.dy)||1;
   swpDrawMissile(ox+swpPt.x-swpPt.dy/l*j,oy+swpPt.y+swpPt.dx/l*j,swpPt.dx,swpPt.dy,swpHash(i+Math.floor(now*24)));}
  ctx.setTransform(swpView.a,swpView.b,swpView.c,swpView.d,swpView.e,swpView.f);}
 // return: one stamp per visible missile, then capped additive glows at the flame
 swpBeginMissiles();let glows=0;
 for(const m of swpMissiles){if(m.spent||m.bomblet)continue;const q=Math.min(1,m.age/m.due),w=1-q;m.sx=ox+w*w*m.rx+2*w*q*m.qx+q*q*m.tx;m.sy=oy+w*w*m.ry+2*w*q*m.qy+q*q*m.ty;m.sdx=2*w*(m.qx-m.rx)+2*q*(m.tx-m.qx);m.sdy=2*w*(m.qy-m.ry)+2*q*(m.ty-m.qy);
  m.seen=swpDrawMissile(m.sx,m.sy,m.sdx,m.sdy,swpHash(m.flick+Math.floor(now*24)));}
 ctx.setTransform(swpView.a,swpView.b,swpView.c,swpView.d,swpView.e,swpView.f);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=F.exhaust.glow;
 for(const m of swpMissiles){if(m.spent||m.bomblet||!m.seen||glows>=F.glowLimit)continue;const l=Math.hypot(m.sdx,m.sdy)||1,k=swpStamp.nose-1;ctx.drawImage(swpGlow,m.sx-m.sdx/l*k-5,m.sy-m.sdy/l*k-5,10,10);glows++;}
 ctx.globalCompositeOperation='source-over';
 let rings=0;for(const m of swpMissiles){if(!m.spent||m.wasted||m.bomblet&&rings++>=F.glowLimit)continue;const x=ox+m.tx,y=oy+m.ty,t=m.age/F.blastLife,r=m.radius*(.4+.6*t);ctx.globalAlpha=(1-t)*F.glow;if(glows<F.glowLimit){ctx.drawImage(swpGlow,x-r*1.4,y-r*.8,r*2.8,r*1.6);glows++;}ctx.globalAlpha=(1-t)*F.overlay;ctx.strokeStyle=GAME.palette.sys;ctx.lineWidth=2/cameraZoom;ctx.beginPath();ctx.ellipse(x,y,r*1.225,r*.707,0,0,Math.PI*2);ctx.stroke();if(t<.35){ctx.globalAlpha=(1-t/.35)*F.glow;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(x,y,r*1.225,r*.707,0,0,Math.PI*2);ctx.fill();}}
 ctx.restore();
}
// Aim preview (the Administrator, Nov 4): ghost missiles loop in real time along the arc onto random spots in the footprint,
// each ending in a hollow mock blast. Spots re-roll every loop and are not the real impact sites.
function swpDrawAimPreview(ox,oy,now){
 const F=GAME.fx.swp,Pv=F.preview,P=F.path,a=swpAim,S=GAME.abilities.sweep,lx=.866*(p.x-p.y)-3,ly=.5*(p.x+p.y)-F.launch.pack,cx=.866*(a.x-a.y),cy=.5*(a.x+a.y),h=swpArcHeight(ly,cy,.5*(p.x+p.y)-H/2/cameraZoom-P.margin,P);
 const Lp=Pv.loop,fl=Lp*.78,ph=now%Lp,lp=Math.floor(now/Lp);
 if(Pv.arc>0){ctx.globalAlpha=Pv.arc*Pv.alpha;ctx.strokeStyle=GAME.palette.sys;ctx.lineWidth=1/cameraZoom;ctx.setLineDash([3/cameraZoom,5/cameraZoom]);ctx.lineDashOffset=-now*30/cameraZoom;ctx.beginPath();
  for(let i=0;i<=40;i++){swpArcPoint(swpPt,lx,ly,cx,cy,h,i/40);ctx.lineTo(ox+swpPt.x,oy+swpPt.y);}ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;}
 ctx.globalAlpha=Pv.alpha;const f=fl-.03*(Pv.count-1);
 for(let i=0;i<Pv.count;i++){const q=ph-i*.03;if(q<0)continue;const rr=Math.sqrt(swpHash(i*13+lp*7.3))*a.radius*.92,th=swpHash(i*5+lp*3.1)*Math.PI*2,gx=a.x+Math.cos(th)*rr,gy=a.y+Math.sin(th)*rr,tx=.866*(gx-gy),ty=.5*(gx+gy);
  if(q<f){swpArcPoint(swpPt,lx,ly,tx,ty,h,q/f);swpBeginMissiles();swpDrawMissile(ox+swpPt.x,oy+swpPt.y,swpPt.dx,swpPt.dy,.5);ctx.setTransform(swpView.a,swpView.b,swpView.c,swpView.d,swpView.e,swpView.f);continue;}
  const b=Math.min(1,(q-f)/(Lp-fl)),r=swpBlast()*(.4+b*.8),x=ox+tx,y=oy+ty;if(b>=1)continue;
  ctx.globalAlpha=Pv.alpha*(1-b);ctx.strokeStyle=GAME.palette.sys;ctx.lineWidth=1.4/cameraZoom;ctx.setLineDash([4/cameraZoom,3/cameraZoom]);ctx.beginPath();ctx.ellipse(x,y,r*1.225,r*.707,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
  ctx.strokeStyle='#ffffff';ctx.globalAlpha=Pv.alpha*.8*(1-b);ctx.beginPath();for(let k=0;k<6;k++){const an=k/6*Math.PI*2;ctx.moveTo(x+Math.cos(an)*r*.3,y+Math.sin(an)*r*.18);ctx.lineTo(x+Math.cos(an)*r*.8,y+Math.sin(an)*r*.48);}ctx.stroke();ctx.globalAlpha=Pv.alpha;}
 ctx.globalAlpha=1;
}
function drawConvergenceSweepPreview(){
 if(!laser||!p)return;
 const a=swpAim,S=GAME.abilities.sweep,F=GAME.fx.swp,valid=swpAimValid();ctx.save();ctx.lineWidth=1/cameraZoom;
 ctx.strokeStyle=GAME.palette.sys;ctx.globalAlpha=F.overlay*.35;
 swpPolygonPath(a.x,a.y,S.footMin,swpSides(S.footMin));ctx.stroke();const max=swpFootMax();swpPolygonPath(a.x,a.y,max,swpSides(max));ctx.stroke();
 ctx.globalAlpha=F.overlay;ctx.strokeStyle=valid?GAME.palette.sys:GAME.palette.bone;swpPolygonPath(a.x,a.y,a.radius,swpSides(a.radius));ctx.stroke();
 // Red is reserved for hostile danger (artillery telegraphs), so invalid and out-of-bounds use neutral bone.
 // Arena clipping changes only the preview stroke, never the samples or radius.
 ctx.save();ctx.beginPath();const reach=RING.radius+swpRange();ctx.rect(-reach,-reach,reach*2,reach*2);ctx.arc(0,0,RING.radius,0,Math.PI*2,true);ctx.clip('evenodd');ctx.strokeStyle=GAME.palette.bone;ctx.setLineDash([6/cameraZoom,4/cameraZoom]);swpPolygonPath(a.x,a.y,a.radius,swpSides(a.radius));ctx.stroke();ctx.restore();
 ctx.globalAlpha=1;ctx.strokeStyle='#ffffff';ctx.beginPath();ctx.moveTo(a.x-5,a.y);ctx.lineTo(a.x+5,a.y);ctx.moveTo(a.x,a.y-5);ctx.lineTo(a.x,a.y+5);ctx.stroke();ctx.restore();
}
function updateOrbital(dt){swpAutoFx=Math.max(0,swpAutoFx-dt);drnAutoFx=Math.max(0,drnAutoFx-dt);if(clrBeam){clrBeam.life-=dt;if(clrBeam.life<=0)clrBeam=null;}if(clrHolding)clrWindup=Math.min(clrChargeTime(),clrWindup+dt/timeScale());}
