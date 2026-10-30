/* SWP: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function rightDown(e){if(!hasWeapon('SWP')||state!=='play'||drop>0||laserEnergy<100)return;cancelAim();mouse.down=false;laser=true;mouse.x=e.clientX;mouse.y=e.clientY;drag=ringClampPoint(mouseWorld(e.clientX,e.clientY),4);sweepAim.screenX=e.clientX;sweepAim.screenY=e.clientY;sweepAim.ready=false;}
function rightUp(e){mouse.x=e.clientX;mouse.y=e.clientY;const held=laser;laser=false;if(held&&state==='play'&&!developerPaused)convergenceSweepVolley(true);}
function triggerAutoSweep(){const targets=selectConvergenceTargets('hp',Math.min(12,p.swpAutoLinks||4),RING.radius*2);if(!targets.length)return false;const amount=sweepDamage()*castFactor(true)/targets.length;swpAutoCount=targets.length;for(let i=0;i<targets.length;i++){const e=targets[i];swpAutoPoints[i*2]=e.x;swpAutoPoints[i*2+1]=e.y;damageEnemy(e,amount,'sweep');e.lastHit='sweep';if(p.sweepFire>0)withCast({auto:true},()=>addFire(e,e,p.sweepWidth*.6,p.fireDuration,p.sweepFire*castFactor(true)));}swpAutoFx=.28;return true;}
function sweeperTarget(x,y){
 const dx=x-sweepAim.screenX,dy=y-sweepAim.screenY;
 if(Math.hypot(dx,dy)>=4){const wx=dy+dx/1.732,wy=dy-dx/1.732,d=Math.hypot(wx,wy)||1;sweepAim.ux=wx/d;sweepAim.uy=wy/d;sweepAim.ready=true;}
 if(!sweepAim.ready)return{x:drag.x,y:drag.y};
 const reach=p.sweepRange*overScale()*weaponReach();return ringExitPoint(drag.x,drag.y,drag.x+sweepAim.ux*reach,drag.y+sweepAim.uy*reach);
}
function convergenceSweepVolley(manual=false){
 if(!hasWeapon('SWP')||manual&&laserEnergy<100)return 0;let fired=0;
 if(manual){const a={...drag},b=sweeperTarget(mouse.x,mouse.y);if(Math.hypot(b.x-a.x,b.y-a.y)<18)return 0;fired=designSWPPaths(a,b,false);if(fired){laserEnergy=Math.max(0,laserEnergy-100);ringManualCast('SWP');}}
 else{const targets=randomSweepTargets;targets.length=0;const count=Math.min(12,p.swpCasts||1);let seen=0;for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||!autoVisible(e))continue;seen++;if(targets.length<count)targets.push(e);else{const slot=Math.floor(Math.random()*seen);if(slot<count)targets[slot]=e;}}for(const e of targets){const a=Math.random()*Math.PI*2,r=p.sweepRange*.6/2;fired+=designSWPPaths({x:e.x-Math.cos(a)*r,y:e.y-Math.sin(a)*r},{x:e.x+Math.cos(a)*r,y:e.y+Math.sin(a)*r},true);}}
 if(fired)playWeaponSound('sweep');return fired;
}
function designSWPPaths(a,b,auto=false,power=1,recast=true){
 const rank=legendRank('refraction'),n=p.swpMythic?12:[1,3,5,7][rank],dx=b.x-a.x,dy=b.y-a.y,range=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),secondary=p.swpMythic?1:[1,.333,.666,1][rank];let fired=0;
 for(let i=0;i<n;i++){const offset=i===0?0:((i+1)>>1)*(i%2?1:-1)*.038,aa=angle+offset,end={x:a.x+Math.cos(aa)*range,y:a.y+Math.sin(aa)*range},factor=power*(i?secondary:1);if(queueConvergenceSweep(a,end,auto,factor,false))fired++;if(designNode('swpIonTrace')){let trace=designTraces.find(t=>t.auto===auto&&Math.hypot(t.a.x-a.x,t.a.y-a.y)<2&&Math.hypot(t.b.x-end.x,t.b.y-end.y)<2);if(trace){trace.life=1;trace.power=factor*.15;}else if(designTraces.length<576)designTraces.push({a:{...a},b:end,auto,life:1,tick:0,power:factor*.15});}}
 if(recast)for(let j=0;j<swpRecasts();j++)scheduleCast({type:'designSweep',a:{...a},b:{...b},auto,power,delay:.15*(j+1)});
 return fired;
}
function updateConvergenceSweeps(dt){
 for(let i=sweepEchoes.length-1;i>=0;i--){const s=sweepEchoes[i];s.last=s.t;s.t+=dt/.12;
  if(s.last===0){hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,s.width,s.damage??sweepDamage(), 'sweep');if(s.fire>0)withCast({auto:s.auto},()=>addFire(s.a,s.b,s.width,p.fireDuration,s.fire));
   if(s.refract&&legendRank('refraction')){let picked=0;for(const e of shieldEnemies){if(e.shieldMax<=0||segmentDistSq(e.x,e.y,s.a.x,s.a.y,s.b.x,s.b.y)>(s.width+e.r)**2)continue;for(const target of selectConvergenceTargets('hp',3,p.sweepRange*(s.auto?.6:1),e.x,e.y).filter(t=>t!==e).slice(0,2))scheduleCast({type:'sweep',a:{x:e.x,y:e.y},b:{x:target.x,y:target.y},auto:s.auto,delay:.12+.1*picked++,power:.65});break;}}
   if(p.orbitalCage&&droneLife>0&&segmentDistSq(p.x,p.y,s.a.x,s.a.y,s.b.x,s.b.y)<wallRadius()**2)for(let j=0;j<2;j++)scheduleCast({type:'circle',x:p.x,y:p.y,radius:wallRadius()*(1.4+j*.45)*(s.auto?.7:1),damage:p.drnDamage*combatScale()*4*castFactor(s.auto),source:'drn',delay:.12+j*.18});
   if(p.tidalShear&&!s.auto)for(const n of namCores)if(n.stage==='vortex'&&segmentDistSq(n.b.x,n.b.y,s.a.x,s.a.y,s.b.x,s.b.y)<n.radius*n.radius){const old=nab;nab=n;const mass=n.damage+Math.pow(n.captured,p.massExponent)*8*n.perUnit;hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,s.width*1.6,mass,'nab');detonateNab();nab=namCores.includes(old)?old:namCores[0]||null;break;}
  }
  if(s.t>1.45)sweepEchoes.splice(i,1);
 }
}
function spawnSweeps(a,b,count){const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;for(let i=0;i<count;i++){const offset=(i-(count-1)/2)*p.sweepWidth*1.4;sweepEchoes.push({a:{x:a.x-dy/len*offset,y:a.y+dx/len*offset},b:{x:b.x-dy/len*offset,y:b.y+dx/len*offset},t:0,last:0,width:p.sweepWidth});if(ringRank('vector4')||p.swpMythic){const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;sweepEchoes.push({a:{x:mx-dy/2,y:my+dx/2},b:{x:mx+dy/2,y:my-dx/2},t:0,last:0,width:p.sweepWidth});}}}
function sweepDamage(){return GAME.abilities.sweep.autoDamage*combatScale()*p.swpAutoPower*(1+.3*(p.sweepWidth/GAME.abilities.sweep.width-1))*(time<p.heatUntil?1.75:1);}
function orbitalOrigin(){return{x:W/2+(W*.52-W/2)/cameraZoom,y:H/2+(18-H/2)/cameraZoom}}
function resetOrbital(){
 // Steps run in the order the former wrapper layers ran.
 resetOrbitalBase();
 resetOrbitalAfterMoon();
}
function resetOrbitalBase(){clrWindup=0;clrBeam=null;clrClickAt=-10;swpAutoFx=drnAutoFx=swpAutoCount=drnAutoCount=0;autoTargets.length=0;p.autoSweep=!!rank('swpControl');p.autoDrone=!!rank('drnControl');p.swpAutoCooldown=18*(1-.1*rank('swpCycle'));p.swpAutoPower=1+.25*rank('swpCore');p.swpAutoLinks=4+rank('swpLinks');p.drnAutoCooldown=3*(1-.1*rank('drnAutoCycle'));p.drnAutoPower=1+.25*rank('drnAutoCore');p.drnAutoLinks=1+rank('drnAutoLinks');swpAutoTimer=p.autoSweep?.35:0;drnAutoTimer=p.autoDrone?.2:0}
function resetOrbitalAfterMoon(){p.drnCount=1+rank('drnAutoLinks');}
function drawOrbitalSweep(){
 if(!sweepEchoes.length&&!swpAutoFx)return;const o=orbitalOrigin(),z=1/cameraZoom;ctx.save();
 const budget=signalQuiet?8:18,step=Math.max(1,Math.ceil(sweepEchoes.length/budget));
 for(let i=0;i<sweepEchoes.length;i+=step){const s=sweepEchoes[i],t=Math.min(1,s.t),tail=Math.max(0,t-.2),a=screenPoint(s.a.x,s.a.y),b=screenPoint(s.b.x,s.b.y),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,lx=a.x+(b.x-a.x)*tail,ly=a.y+(b.y-a.y)*tail,fade=Math.max(0,1-(s.t-1)/.45);
  ctx.globalAlpha=fade;ctx.fillStyle='#4cafc416';ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(lx,ly);ctx.lineTo(x,y);ctx.closePath();ctx.fill();
  siegeBeam(o.x,o.y,x,y,Math.max(2.4*z,s.width*.35),.9);line(lx,ly,x,y,OPTICS.inner,4*z);line(lx,ly,x,y,OPTICS.hot,1.3*z);
  if(s.t<1.12){const size=28*z;ctx.drawImage(relicGlow,x-size,y-size*.5,size*2,size);}
  // A stationary emitter pivots its barrel. Its origin never translates with the sweep.
  ctx.save();ctx.translate(o.x,o.y);ctx.rotate(Math.atan2(y-o.y,x-o.x));ctx.fillStyle='#314953';ctx.strokeStyle=OPTICS.edge;ctx.lineWidth=z;ctx.fillRect(-8*z,-4*z,21*z,8*z);ctx.strokeRect(-8*z,-4*z,21*z,8*z);line(13*z,0,24*z,0,OPTICS.hot,2*z);ctx.restore();
 }
 if(swpAutoFx>0){ctx.globalAlpha=Math.min(1,swpAutoFx*5);for(let i=0;i<swpAutoCount;i++){const q=screenPoint(swpAutoPoints[i*2],swpAutoPoints[i*2+1]);siegeBeam(o.x,o.y,q.x,q.y,2.2*z);}}
 ctx.restore();
}
function drawConvergenceSweepPreview(){if(!laser||!p)return;const a=drag,b=sweeperTarget(mouse.x,mouse.y),angle=Math.atan2(b.y-a.y,b.x-a.x),range=Math.hypot(b.x-a.x,b.y-a.y),n=p.swpMythic?12:[1,3,5,7][legendRank('refraction')];ctx.save();ctx.lineWidth=1.5/cameraZoom;for(let i=0;i<n;i++){const offset=i===0?0:((i+1)>>1)*(i%2?1:-1)*.038,aa=angle+offset;ctx.strokeStyle=i?'#8dd3df99':'#e4fff5';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x+Math.cos(aa)*range,a.y+Math.sin(aa)*range);ctx.stroke();}ctx.restore();}
function drawRelicSweep(){
 if(!strike&&!sweepEchoes.length&&!swpAutoFx)return;const o=orbitalOrigin(),count=sweepEchoes.length+(strike?1:0),budget=signalQuiet?4:12,step=Math.max(1,Math.ceil(count/budget)),z=1/cameraZoom;ctx.save();
 for(let i=0;i<count;i+=step){const q=strike?(i===0?strike:sweepEchoes[i-1]):sweepEchoes[i],t=Math.min(1,q.t),a=screenPoint(q.a.x,q.a.y),b=screenPoint(q.b.x,q.b.y),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,fade=Math.max(0,Math.min(1,(1.35-q.t)*4)),width=Math.max(3*z,(q.width||p.sweepWidth)*.55);
  ctx.globalAlpha=fade;ctx.fillStyle='#1c8fac20';ctx.beginPath();ctx.moveTo(o.x,o.y);const lo=Math.max(0,t-.16);ctx.lineTo(a.x+(b.x-a.x)*lo,a.y+(b.y-a.y)*lo);ctx.lineTo(x,y);ctx.closePath();ctx.fill();
  // All prior-angle trails converge on one orbital origin: the emitter does not translate.
  for(let k=2;k>0;k--){const past=Math.max(0,t-k*.055);line(o.x,o.y,a.x+(b.x-a.x)*past,a.y+(b.y-a.y)*past,'#6ecfe31a',width*.7);}
  relicBeam(o.x,o.y,x,y,width,fade);line(a.x,a.y,x,y,'#152c3db0',Math.max(3*z,(q.width||p.sweepWidth)*1.3));line(a.x,a.y,x,y,'#83e1e5',1.6*z);ctx.drawImage(relicGlow,x-28*z,y-16*z,56*z,32*z);
  ctx.strokeStyle='#d6ffff';ctx.lineWidth=1.4*z;ctx.beginPath();ctx.moveTo(x-10*z,y);ctx.lineTo(x-4*z,y);ctx.moveTo(x+4*z,y);ctx.lineTo(x+10*z,y);ctx.stroke();
 }
 if(swpAutoFx>0)for(let i=0;i<swpAutoCount;i++){const s=screenPoint(swpAutoPoints[i*2],swpAutoPoints[i*2+1]),alpha=Math.min(1,swpAutoFx*8);relicBeam(o.x,o.y,s.x,s.y,3.4*z,alpha);ctx.globalAlpha=alpha;ctx.drawImage(relicGlow,s.x-18*z,s.y-18*z,36*z,36*z);}
 ctx.globalAlpha=1;ctx.strokeStyle='#bde8e5';ctx.lineWidth=z;ctx.strokeRect(o.x-4*z,o.y-4*z,8*z,8*z);ctx.restore();
}
function swpCapacity(){return 100*swpCharges();}
function swpCharges(){return milestoneValue('SWP','recurrence','charges',1);}
function swpRecasts(){return milestoneValue('SWP','generation','recasts',0);}
function queueSweepEcho(a,b,auto=false,power=1,refract=true){
 if(auto&&sweepEchoes.filter(s=>s.auto).length>=16)return false;if(sweepEchoes.length>=CONVERGENCE.sweepLimit){const victim=auto?-1:sweepEchoes.findIndex(s=>s.auto);if(victim<0)return false;sweepEchoes.splice(victim,1);}
 const aa=ringClampPoint({x:a.x,y:a.y},4),bb=ringExitPoint(aa.x,aa.y,b.x,b.y),s={a:aa,b:bb,t:0,last:0,width:p.sweepWidth*(auto?CONVERGENCE.swpGeometry:1),damage:sweepDamage()*castFactor(auto)*power,auto,fire:p.sweepFire*castFactor(auto),refract};sweepEchoes.push(s);return true;
}
function queueConvergenceSweep(a,b,auto=false,power=1){
 // Damage lands at once along the clamped path; the queued echo is drawn without a second hit.
 const damage=sweepDamage()*castFactor(auto)*power,aa=ringClampPoint({...a},4),bb=ringExitPoint(aa.x,aa.y,b.x,b.y);hitSegment(aa.x,aa.y,bb.x,bb.y,p.sweepWidth*(auto?.6:1),damage,'sweep');
 const n=sweepEchoes.length;queueSweepEcho(aa,bb,auto,power,false);if(sweepEchoes.length>n)sweepEchoes.at(-1).t=.001;return true;
}
function randomSweepVolley(count){if(!hasWeapon('SWP'))return false;randomSweepTargets.length=0;let seen=0;for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||!autoVisible(e))continue;seen++;if(randomSweepTargets.length<count)randomSweepTargets.push(e);else{const slot=Math.floor(Math.random()*seen);if(slot<count)randomSweepTargets[slot]=e;}}for(const target of randomSweepTargets){const range=p.sweepRange*weaponReach(),angle=Math.random()*Math.PI*2,dx=Math.cos(angle)*range/2,dy=Math.sin(angle)*range/2;spawnSweeps({x:target.x-dx,y:target.y-dy},{x:target.x+dx,y:target.y+dy},1);}const fired=randomSweepTargets.length>0;randomSweepTargets.length=0;return fired;}
function sweepBudget(){return GAME.abilities.sweep.autoDamage*combatScale()*overScale()*p.swpAutoPower*(rank('overclock')?1.5:1)*(p.sweepRange/GAME.abilities.sweep.range)*(p.sweepWidth/GAME.abilities.sweep.width)*weaponReach()*(time<p.heatUntil?1.75:1)}
function updateOrbital(dt){swpAutoFx=Math.max(0,swpAutoFx-dt);drnAutoFx=Math.max(0,drnAutoFx-dt);if(clrBeam){clrBeam.life-=dt;if(clrBeam.life<=0)clrBeam=null;}if(clrHolding)clrWindup=Math.min(GAME.swarmTuning.clrCharge,clrWindup+dt/timeScale());if(clrHolding&&ringRank('thermal1')&&time<p.thermalCouplerUntil)clrWindup=Math.min(GAME.swarmTuning.clrCharge,clrWindup+dt/timeScale()*.35);}
