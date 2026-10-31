/* SWP: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function rightDown(e){if(!hasWeapon('SWP')||state!=='play'||drop>0||laserEnergy<GAME.abilities.sweep.energy)return;cancelAim();mouse.down=false;laser=true;mouse.x=e.clientX;mouse.y=e.clientY;drag=ringClampPoint(mouseWorld(e.clientX,e.clientY),GAME.abilities.sweep.wallInset);sweepAim.screenX=e.clientX;sweepAim.screenY=e.clientY;sweepAim.ready=false;}
function rightUp(e){mouse.x=e.clientX;mouse.y=e.clientY;const held=laser;laser=false;if(held&&state==='play'&&!developerPaused)convergenceSweepVolley(true);}
function triggerAutoSweep(){const targets=selectConvergenceTargets('hp',Math.min(GAME.abilities.sweep.autoLinkLimit,p.swpAutoLinks||GAME.abilities.sweep.auto.links),RING.radius*2);if(!targets.length)return false;const amount=sweepDamage()*castFactor(true)/targets.length;swpAutoCount=targets.length;for(let i=0;i<targets.length;i++){const e=targets[i];swpAutoPoints[i*2]=e.x;swpAutoPoints[i*2+1]=e.y;damageEnemy(e,amount,'sweep');e.lastHit='sweep';if(p.sweepFire>0)withCast({auto:true},()=>addFire(e,e,p.sweepWidth*GAME.abilities.sweep.fireWidth,p.fireDuration,p.sweepFire*castFactor(true)));}swpAutoFx=GAME.abilities.sweep.autoFx;return true;}
function sweeperTarget(x,y){
 const dx=x-sweepAim.screenX,dy=y-sweepAim.screenY;
 if(Math.hypot(dx,dy)>=GAME.abilities.sweep.aimDeadzone){const wx=dy+dx/1.732,wy=dy-dx/1.732,d=Math.hypot(wx,wy)||1;sweepAim.ux=wx/d;sweepAim.uy=wy/d;sweepAim.ready=true;}
 if(!sweepAim.ready)return{x:drag.x,y:drag.y};
 const reach=p.sweepRange*overScale()*weaponReach();return ringExitPoint(drag.x,drag.y,drag.x+sweepAim.ux*reach,drag.y+sweepAim.uy*reach);
}
function convergenceSweepVolley(manual=false){
 const SW=GAME.abilities.sweep;if(!hasWeapon('SWP')||manual&&laserEnergy<SW.energy)return 0;let fired=0;
 if(manual){const a={...drag},b=sweeperTarget(mouse.x,mouse.y);if(Math.hypot(b.x-a.x,b.y-a.y)<SW.minDrag)return 0;fired=designSWPPaths(a,b,false);if(fired){laserEnergy=Math.max(0,laserEnergy-SW.energy);ringManualCast('SWP');}}
 else{const targets=randomSweepTargets;targets.length=0;const count=Math.min(SW.autoCastLimit,p.swpCasts||1);let seen=0;for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||!autoVisible(e))continue;seen++;if(targets.length<count)targets.push(e);else{const slot=Math.floor(Math.random()*seen);if(slot<count)targets[slot]=e;}}for(const e of targets){const a=Math.random()*Math.PI*2,r=p.sweepRange*CONVERGENCE.swpGeometry/2;fired+=designSWPPaths({x:e.x-Math.cos(a)*r,y:e.y-Math.sin(a)*r},{x:e.x+Math.cos(a)*r,y:e.y+Math.sin(a)*r},true);}}
 if(fired)playWeaponSound('sweep');return fired;
}
function designSWPPaths(a,b,auto=false,power=1,recast=true){
 const R=GAME.legends.refraction,rank=legendRank('refraction'),n=p.swpMythic?R.mythicPaths:R.paths[rank],dx=b.x-a.x,dy=b.y-a.y,range=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),secondary=p.swpMythic?1:R.secondary[rank];let fired=0;
 for(let i=0;i<n;i++){const offset=i===0?0:((i+1)>>1)*(i%2?1:-1)*GAME.abilities.sweep.fanSpread,aa=angle+offset,end={x:a.x+Math.cos(aa)*range,y:a.y+Math.sin(aa)*range},factor=power*(i?secondary:1);if(queueConvergenceSweep(a,end,auto,factor,false))fired++;if(designNode('swpIonTrace')){let trace=designTraces.find(t=>t.auto===auto&&Math.hypot(t.a.x-a.x,t.a.y-a.y)<2&&Math.hypot(t.b.x-end.x,t.b.y-end.y)<2);const T=GAME.abilities.sweep.ionTrace;if(trace){trace.life=1;trace.power=factor*T.power;}else if(designTraces.length<T.limit)designTraces.push({a:{...a},b:end,auto,life:1,tick:0,power:factor*T.power});}}
 if(recast)for(let j=0;j<swpRecasts();j++)scheduleCast({type:'designSweep',a:{...a},b:{...b},auto,power,delay:GAME.abilities.sweep.recastDelay*(j+1)});
 return fired;
}
function updateConvergenceSweeps(dt){
 for(let i=sweepEchoes.length-1;i>=0;i--){const s=sweepEchoes[i];s.last=s.t;s.t+=dt/GAME.abilities.sweep.travel;
  if(s.last===0){hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,s.width,s.damage??sweepDamage(), 'sweep');if(s.fire>0)withCast({auto:s.auto},()=>addFire(s.a,s.b,s.width,p.fireDuration,s.fire));
   if(s.refract&&legendRank('refraction')){let picked=0;for(const e of shieldEnemies){if(e.shieldMax<=0||segmentDistSq(e.x,e.y,s.a.x,s.a.y,s.b.x,s.b.y)>(s.width+e.r)**2)continue;const R=GAME.legends.refraction;for(const target of selectConvergenceTargets('hp',R.targets+1,p.sweepRange*(s.auto?CONVERGENCE.swpGeometry:1),e.x,e.y).filter(t=>t!==e).slice(0,R.targets))scheduleCast({type:'sweep',a:{x:e.x,y:e.y},b:{x:target.x,y:target.y},auto:s.auto,delay:R.delay+R.stagger*picked++,power:R.power});break;}}
   if(p.orbitalCage&&droneLife>0&&segmentDistSq(p.x,p.y,s.a.x,s.a.y,s.b.x,s.b.y)<wallRadius()**2){const C=GAME.hybrids.orbitalCage;for(let j=0;j<C.rings;j++)scheduleCast({type:'circle',x:p.x,y:p.y,radius:wallRadius()*(C.radius+j*C.radiusStep)*(s.auto?C.autoScale:1),damage:p.drnDamage*combatScale()*C.damage*castFactor(s.auto),source:'drn',delay:C.delay+j*C.delayStep});}
   if(p.tidalShear&&!s.auto)for(const n of namCores)if(n.stage==='vortex'&&segmentDistSq(n.b.x,n.b.y,s.a.x,s.a.y,s.b.x,s.b.y)<n.radius*n.radius){const old=nab;nab=n;const mass=n.damage+Math.pow(n.captured,p.massExponent)*GAME.abilities.nab.massDamage*n.perUnit;hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,s.width*GAME.hybrids.tidalShear.width,mass,'nab');detonateNab();nab=namCores.includes(old)?old:namCores[0]||null;break;}
  }
  if(s.t>1+GAME.abilities.sweep.linger)sweepEchoes.splice(i,1);
 }
}

function sweepDamage(){const S=GAME.abilities.sweep;return S.autoDamage*combatScale()*p.swpAutoPower*(1+S.widthDamageBonus*(p.sweepWidth/S.width-1))*(time<p.heatUntil?S.heatDamage:1);}
function orbitalOrigin(){return{x:W/2+(W*.52-W/2)/cameraZoom,y:H/2+(18-H/2)/cameraZoom}}
function resetOrbital(){
 // Steps run in the order the former wrapper layers ran.
 resetOrbitalBase();
 resetOrbitalAfterMoon();
}
function resetOrbitalBase(){clrWindup=0;clrBeam=null;clrClickAt=-10;swpAutoFx=drnAutoFx=swpAutoCount=drnAutoCount=0;autoTargets.length=0;p.autoSweep=!!rank('swpControl');p.autoDrone=!!rank('drnControl');const SA=GAME.abilities.sweep.auto;p.swpAutoCooldown=SA.cooldown*(1-SA.cycleCut*rank('swpCycle'));p.swpAutoPower=1+SA.coreBonus*rank('swpCore');p.swpAutoLinks=SA.links+rank('swpLinks');p.drnAutoCooldown=3*(1-.1*rank('drnAutoCycle'));p.drnAutoPower=1+.25*rank('drnAutoCore');p.drnAutoLinks=1+rank('drnAutoLinks');swpAutoTimer=p.autoSweep?SA.firstDelay:0;drnAutoTimer=p.autoDrone?.2:0}
function resetOrbitalAfterMoon(){p.drnCount=1+rank('drnAutoLinks');}
function drawOrbitalSweep(){
 if(!sweepEchoes.length&&!swpAutoFx)return;const o=orbitalOrigin(),z=1/cameraZoom;ctx.save();
 const budget=signalQuiet?8:18,step=Math.max(1,Math.ceil(sweepEchoes.length/budget));
 for(let i=0;i<sweepEchoes.length;i+=step){const s=sweepEchoes[i],t=Math.min(1,s.t),tail=Math.max(0,t-.2),a=screenPoint(s.a.x,s.a.y),b=screenPoint(s.b.x,s.b.y),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,lx=a.x+(b.x-a.x)*tail,ly=a.y+(b.y-a.y)*tail,fade=Math.max(0,1-(s.t-1)/GAME.abilities.sweep.linger);
  ctx.globalAlpha=fade;ctx.fillStyle='#4cafc416';ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(lx,ly);ctx.lineTo(x,y);ctx.closePath();ctx.fill();
  siegeBeam(o.x,o.y,x,y,Math.max(2.4*z,s.width*.35),.9);line(lx,ly,x,y,OPTICS.inner,4*z);line(lx,ly,x,y,OPTICS.hot,1.3*z);
  if(s.t<1.12){const size=28*z;ctx.drawImage(relicGlow,x-size,y-size*.5,size*2,size);}
  // A stationary emitter pivots its barrel. Its origin never translates with the sweep.
  ctx.save();ctx.translate(o.x,o.y);ctx.rotate(Math.atan2(y-o.y,x-o.x));ctx.fillStyle='#314953';ctx.strokeStyle=OPTICS.edge;ctx.lineWidth=z;ctx.fillRect(-8*z,-4*z,21*z,8*z);ctx.strokeRect(-8*z,-4*z,21*z,8*z);line(13*z,0,24*z,0,OPTICS.hot,2*z);ctx.restore();
 }
 if(swpAutoFx>0){ctx.globalAlpha=Math.min(1,swpAutoFx*5);for(let i=0;i<swpAutoCount;i++){const q=screenPoint(swpAutoPoints[i*2],swpAutoPoints[i*2+1]);siegeBeam(o.x,o.y,q.x,q.y,2.2*z);}}
 ctx.restore();
}
function drawConvergenceSweepPreview(){if(!laser||!p)return;const a=drag,b=sweeperTarget(mouse.x,mouse.y),angle=Math.atan2(b.y-a.y,b.x-a.x),range=Math.hypot(b.x-a.x,b.y-a.y),n=p.swpMythic?GAME.legends.refraction.mythicPaths:GAME.legends.refraction.paths[legendRank('refraction')];ctx.save();ctx.lineWidth=1.5/cameraZoom;for(let i=0;i<n;i++){const offset=i===0?0:((i+1)>>1)*(i%2?1:-1)*GAME.abilities.sweep.fanSpread,aa=angle+offset;ctx.strokeStyle=i?'#8dd3df99':'#e4fff5';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x+Math.cos(aa)*range,a.y+Math.sin(aa)*range);ctx.stroke();}ctx.restore();}

function swpCapacity(){return GAME.abilities.sweep.energy*swpCharges();}
function swpCharges(){return milestoneValue('SWP','recurrence','charges',1);}
function swpRecasts(){return milestoneValue('SWP','generation','recasts',0);}
function queueSweepEcho(a,b,auto=false,power=1,refract=true){
 if(auto&&sweepEchoes.filter(s=>s.auto).length>=GAME.abilities.sweep.autoEchoLimit)return false;if(sweepEchoes.length>=CONVERGENCE.sweepLimit){const victim=auto?-1:sweepEchoes.findIndex(s=>s.auto);if(victim<0)return false;sweepEchoes.splice(victim,1);}
 const aa=ringClampPoint({x:a.x,y:a.y},GAME.abilities.sweep.wallInset),bb=ringExitPoint(aa.x,aa.y,b.x,b.y),s={a:aa,b:bb,t:0,last:0,width:p.sweepWidth*(auto?CONVERGENCE.swpGeometry:1),damage:sweepDamage()*castFactor(auto)*power,auto,fire:p.sweepFire*castFactor(auto),refract};sweepEchoes.push(s);return true;
}
function queueConvergenceSweep(a,b,auto=false,power=1){
 // Damage lands at once along the clamped path; the queued echo is drawn without a second hit.
 const damage=sweepDamage()*castFactor(auto)*power,aa=ringClampPoint({...a},GAME.abilities.sweep.wallInset),bb=ringExitPoint(aa.x,aa.y,b.x,b.y);hitSegment(aa.x,aa.y,bb.x,bb.y,p.sweepWidth*(auto?CONVERGENCE.swpGeometry:1),damage,'sweep');
 const n=sweepEchoes.length;queueSweepEcho(aa,bb,auto,power,false);if(sweepEchoes.length>n)sweepEchoes.at(-1).t=.001;return true;
}


function updateOrbital(dt){swpAutoFx=Math.max(0,swpAutoFx-dt);drnAutoFx=Math.max(0,drnAutoFx-dt);if(clrBeam){clrBeam.life-=dt;if(clrBeam.life<=0)clrBeam=null;}if(clrHolding)clrWindup=Math.min(GAME.swarmTuning.clrCharge,clrWindup+dt/timeScale());if(clrHolding&&ringRank('thermal1')&&time<p.thermalCouplerUntil)clrWindup=Math.min(GAME.swarmTuning.clrCharge,clrWindup+dt/timeScale()*.35);}
